# Pretvarač glasa: besplatni Edge glas pretvara u TVOJ glas (OpenVoice V2, radi na tvom računaru).
#
# Kako radi: kviz napravi rečenicu Edge glasom (dobar srpski izgovor), pošalje je ovde,
# a OpenVoice joj promeni "boju glasa" da zvuči kao ti. Tvoj glas uči iz snimaka u folderu "moj-glas".
#
# Pokreće se sam iz POKRENI.bat kad je GLAS=mojglas. Ne treba internet (osim prvi put za model).
import io
import os
import sys
import glob
import json
import time
import threading
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

FOLDER = os.path.dirname(os.path.abspath(__file__))
KOREN = os.path.dirname(FOLDER)
sys.path.insert(0, FOLDER)

import numpy as np  # noqa: E402
import torch  # noqa: E402
import librosa  # noqa: E402
import soundfile  # noqa: E402
from openvoice import utils  # noqa: E402
from openvoice.models import SynthesizerTrn  # noqa: E402
from openvoice.mel_processing import spectrogram_torch  # noqa: E402

MODEL = os.path.join(FOLDER, 'model')
SNIMCI = os.path.join(KOREN, 'moj-glas')
PORT = int(os.environ.get('PRETVARAC_PORT', '3005'))
HF = 'https://huggingface.co/myshell-ai/OpenVoiceV2/resolve/main/converter/'

torch.set_num_threads(max(1, (os.cpu_count() or 2) - 1))


def preuzmi_model():
    os.makedirs(MODEL, exist_ok=True)
    for ime in ('config.json', 'checkpoint.pth'):
        cilj = os.path.join(MODEL, ime)
        if os.path.exists(cilj) and os.path.getsize(cilj) > 100:
            continue
        print(f'[GLAS] Preuzimam {ime} (samo prvi put, ~130 MB)...', flush=True)
        privremeno = cilj + '.deo'
        urllib.request.urlretrieve(HF + ime, privremeno)
        os.replace(privremeno, cilj)


class Pretvarac:
    def __init__(self):
        preuzmi_model()
        self.hps = utils.get_hparams_from_file(os.path.join(MODEL, 'config.json'))
        h = self.hps
        self.model = SynthesizerTrn(0, h.data.filter_length // 2 + 1, n_speakers=h.data.n_speakers, **h.model)
        stanje = torch.load(os.path.join(MODEL, 'checkpoint.pth'), map_location='cpu')
        self.model.load_state_dict(stanje['model'], strict=False)
        self.model.eval()
        self.brava = threading.Lock()
        self.izvor = []  # otisci Edge glasa (prosek je "odakle" pretvaramo)
        self.cilj = self.otisak_snimaka()

    def spektar(self, y):
        h = self.hps.data
        t = torch.FloatTensor(y).unsqueeze(0)
        return spectrogram_torch(t, h.filter_length, h.sampling_rate, h.hop_length, h.win_length, center=False)

    def otisak(self, y):
        with torch.no_grad():
            return self.model.ref_enc(self.spektar(y).transpose(1, 2)).unsqueeze(-1)

    def otisak_snimaka(self):
        fajlovi = []
        for ext in ('wav', 'mp3', 'flac', 'ogg', 'WAV', 'MP3'):
            fajlovi += glob.glob(os.path.join(SNIMCI, f'*.{ext}'))
        if not fajlovi:
            raise SystemExit(f'[GLAS] U folderu "{SNIMCI}" nema snimaka tvog glasa (mp3 ili wav). Vidi UPUTSTVO, poglavlje 8b.')
        sr = self.hps.data.sampling_rate
        delovi = []
        ukupno = 0.0
        for f in sorted(set(fajlovi)):
            try:
                y, _ = librosa.load(f, sr=sr)
            except Exception as e:  # noqa: BLE001
                print(f'[GLAS] Ne mogu da pročitam {os.path.basename(f)}: {e}', flush=True)
                continue
            y, _ = librosa.effects.trim(y, top_db=35)
            ukupno += len(y) / sr
            korak = sr * 10
            for i in range(0, max(1, len(y) - sr * 2), korak):
                deo = y[i:i + korak]
                if len(deo) > sr * 2:
                    delovi.append(self.otisak(deo))
        if not delovi:
            raise SystemExit('[GLAS] Snimci su prekratki ili ne mogu da se pročitaju. Treba bar 30 sekundi govora.')
        print(f'[GLAS] Naučio sam tvoj glas iz {ukupno:.0f} s snimka ({len(delovi)} delova).', flush=True)
        if ukupno < 30:
            print('[GLAS] Savet: snimi bar 1 minut za bolji rezultat.', flush=True)
        return torch.stack(delovi).mean(0)

    def pretvori(self, zvuk_bajtovi, tau=0.3):
        sr = self.hps.data.sampling_rate
        y, _ = librosa.load(io.BytesIO(zvuk_bajtovi), sr=sr)
        with self.brava, torch.no_grad():
            # otisak Edge glasa: prosek prvih 30 rečenica (posle toga je stabilan)
            if len(self.izvor) < 30:
                self.izvor.append(self.otisak(y))
            izvor = torch.stack(self.izvor).mean(0)
            spec = self.spektar(y)
            duzina = torch.LongTensor([spec.size(-1)])
            izlaz = self.model.voice_conversion(spec, duzina, sid_src=izvor, sid_tgt=self.cilj, tau=tau)[0][0, 0]
        a = izlaz.cpu().float().numpy()
        a = a / max(1e-3, float(np.abs(a).max())) * 0.9
        bafer = io.BytesIO()
        soundfile.write(bafer, a, sr, format='WAV', subtype='PCM_16')
        return bafer.getvalue()


PRETVARAC = None


class Obrada(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        self._odgovor(200, json.dumps({'spreman': PRETVARAC is not None}).encode(), 'application/json')

    def do_POST(self):
        if self.path != '/pretvori' or PRETVARAC is None:
            return self._odgovor(503, b'nije spreman', 'text/plain')
        duzina = int(self.headers.get('Content-Length') or 0)
        if duzina <= 0 or duzina > 20_000_000:
            return self._odgovor(400, b'los zahtev', 'text/plain')
        try:
            t0 = time.time()
            wav = PRETVARAC.pretvori(self.rfile.read(duzina))
            self._odgovor(200, wav, 'audio/wav', {'X-Trajalo-Ms': str(int((time.time() - t0) * 1000))})
        except Exception as e:  # noqa: BLE001
            print('[GLAS] Greška pri pretvaranju:', e, flush=True)
            self._odgovor(500, str(e).encode(), 'text/plain')

    def _odgovor(self, kod, telo, tip, dodatno=None):
        self.send_response(kod)
        self.send_header('Content-Type', tip)
        self.send_header('Content-Length', str(len(telo)))
        for k, v in (dodatno or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(telo)


def main():
    global PRETVARAC
    print('[GLAS] Učitavam pretvarač glasa...', flush=True)
    PRETVARAC = Pretvarac()
    # zagrevanje (prvo pretvaranje je sporije)
    tisina = io.BytesIO()
    soundfile.write(tisina, (np.random.randn(22050) * 0.01).astype('float32'), 22050, format='WAV')
    PRETVARAC.pretvori(tisina.getvalue())
    PRETVARAC.izvor.clear()
    print(f'[GLAS] Pretvarač glasa radi (port {PORT}).', flush=True)
    ThreadingHTTPServer(('127.0.0.1', PORT), Obrada).serve_forever()


if __name__ == '__main__':
    main()
