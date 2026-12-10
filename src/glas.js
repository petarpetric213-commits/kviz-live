// Pretvaranje teksta u govor (mp3).
//   edge  – besplatan Microsoft Edge glas (bez naloga)
//   azure – zvanični Azure Speech (ključ u podešavanjima)
//   bez   – bez zvuka
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

function xml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function edgeGovor(tekst, config) {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 10000, synthesisTimeoutMs: 20000 });
  try {
    await tts.setMetadata(config.glasIme, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(xml(tekst), { rate: config.glasBrzina, pitch: config.glasVisina });
    return await new Promise((resolve, reject) => {
      const delovi = [];
      audioStream.on('data', (d) => delovi.push(d));
      audioStream.on('error', reject);
      audioStream.on('close', () => resolve(Buffer.concat(delovi)));
    });
  } finally {
    try { tts.close(); } catch { /* već zatvoreno */ }
  }
}

async function azureGovor(tekst, config) {
  if (!config.azureKljuc) throw new Error('AZURE_KLJUC nije upisan u podesavanja.env');
  const jezik = config.glasIme.split('-').slice(0, 2).join('-');
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${jezik}">`
    + `<voice name="${xml(config.glasIme)}"><prosody rate="${xml(config.glasBrzina)}" pitch="${xml(config.glasVisina)}">`
    + `${xml(tekst)}</prosody></voice></speak>`;
  const odgovor = await fetch(`https://${config.azureRegion}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': config.azureKljuc,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'kviz-live',
    },
    body: ssml,
    signal: AbortSignal.timeout(20000),
  });
  if (!odgovor.ok) {
    const opis = odgovor.status === 401 ? 'pogrešan AZURE_KLJUC ili AZURE_REGION' : `greška ${odgovor.status}`;
    throw new Error(`Azure: ${opis}`);
  }
  return Buffer.from(await odgovor.arrayBuffer());
}

export class Glas {
  constructor(config) {
    this.config = config;
    this.nacin = ['edge', 'azure', 'bez'].includes(config.glas) ? config.glas : 'edge';
    this.kes = new Map();
    this.uzastopneGreske = 0;
    this.poslednjaGreska = null;
  }

  get ukljucen() { return this.nacin !== 'bez'; }

  /** Vraća mp3 Buffer ili null (ako je glas isključen ili nije uspeo). */
  async izgovori(tekst) {
    if (!this.ukljucen || !tekst) return null;
    if (this.kes.has(tekst)) return this.kes.get(tekst);
    try {
      let audio;
      if (this.nacin === 'azure') {
        audio = await azureGovor(tekst, this.config);
      } else {
        try {
          audio = await edgeGovor(tekst, this.config);
          if (!audio || audio.length < 500) throw new Error('prazan zvuk');
        } catch (e) {
          // rezerva: ako je upisan Azure ključ, probaj Azure umesto Edge-a
          if (!this.config.azureKljuc) throw e;
          console.error(`[GLAS] Edge nije uspeo (${e?.message || e}), koristim Azure rezervu.`);
          audio = await azureGovor(tekst, this.config);
        }
      }
      if (!audio || audio.length < 500) throw new Error('prazan zvuk');
      this.uzastopneGreske = 0;
      this.poslednjaGreska = null;
      if (this.kes.size > 300) this.kes.delete(this.kes.keys().next().value);
      this.kes.set(tekst, audio);
      return audio;
    } catch (e) {
      this.uzastopneGreske += 1;
      this.poslednjaGreska = e?.message || String(e);
      console.error(`[GLAS] Nije uspelo (${this.nacin}): ${this.poslednjaGreska}`);
      if (this.nacin === 'edge' && this.uzastopneGreske === 3) {
        console.error('[GLAS] Edge glas ne radi. Ako se ponavlja, upiši AZURE_KLJUC u podesavanja.env (koristiće se automatski kao rezerva).');
      }
      return null;
    }
  }
}

/** Procena trajanja mp3 (48 kbit/s) u sekundama. */
export function trajanjeMp3(buffer) {
  return buffer ? (buffer.length * 8) / 48000 : 0;
}
