// Pretvaranje teksta u govor (mp3).
//   edge  – besplatan Microsoft Edge glas (bez naloga)
//   azure – zvanični Azure Speech (ključ u podešavanjima)
//   elevenlabs – tvoj sopstveni (klonirani) glas sa ElevenLabs-a (ključ i ID glasa u podešavanjima)
//   mojglas – BESPLATNO: Edge glas se na tvom računaru pretvara u tvoj glas (glas/pretvarac.py, OpenVoice)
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

// Srpski glasovi (sr-RS) čitaju ćirilicu; latinicu izgovaraju pogrešno.
// Zato se tekst pre izgovora prebacuje u ćirilicu (na ekranu ostaje latinica).
const DVOSLOVA = { lj: 'љ', Lj: 'Љ', LJ: 'Љ', nj: 'њ', Nj: 'Њ', NJ: 'Њ', 'dž': 'џ', 'Dž': 'Џ', 'DŽ': 'Џ' };
const SLOVA = {
  a: 'а', b: 'б', v: 'в', g: 'г', d: 'д', đ: 'ђ', e: 'е', ž: 'ж', z: 'з', i: 'и', j: 'ј', k: 'к', l: 'л', m: 'м',
  n: 'н', o: 'о', p: 'п', r: 'р', s: 'с', t: 'т', ć: 'ћ', u: 'у', f: 'ф', h: 'х', c: 'ц', č: 'ч', š: 'ш',
  q: 'к', w: 'в', x: 'кс', y: 'ј',
};
export function uCirilicu(tekst) {
  return String(tekst)
    .replace(/[LlNn][Jj]|[Dd][Žž]/g, (d) => DVOSLOVA[d] || DVOSLOVA[d[0] + d[1].toLowerCase()] || d)
    .replace(/[A-Za-zĐđŽžĆćČčŠš]/g, (c) => {
      const malo = SLOVA[c.toLowerCase()];
      if (!malo) return c;
      return c === c.toLowerCase() ? malo : malo.charAt(0).toUpperCase() + malo.slice(1);
    });
}

/** Tekst kakav ide u glas: za srpski (sr-*) u ćirilici. */
export function tekstZaGlas(tekst, glasIme) {
  return /^sr-/i.test(glasIme || '') ? uCirilicu(tekst) : String(tekst);
}

function procenat(v) { return Number(String(v).replace('%', '')) || 0; }
function saZnakom(n) { return `${n >= 0 ? '+' : ''}${Math.round(n)}%`; }

/**
 * Živahan glas: tekst se deli na rečenice i svaka dobija svoj ton – uzvici brže i više,
 * pitanja podignuto, obične rečenice malo menjaju visinu. Tako Sova ne zvuči monotono.
 */
export function zivahneRecenice(tekst, brzina, visina) {
  const delovi = String(tekst).match(/[^.!?…]+[.!?…]*\s*/g)?.map((x) => x.trim()).filter(Boolean) || [String(tekst)];
  const b = procenat(brzina);
  const v = procenat(visina);
  return delovi.map((d, i) => {
    const uzvik = d.endsWith('!');
    const pitanje = d.endsWith('?');
    const dodajB = uzvik ? 10 : pitanje ? 2 : 0;
    const dodajV = uzvik ? 14 : pitanje ? 10 : (i % 2 ? 4 : -3);
    return { tekst: d, brzina: saZnakom(b + dodajB), visina: saZnakom(v + dodajV) };
  });
}

async function edgeGovor(tekst, config) {
  if (config.zivahanGlas) {
    const delovi = zivahneRecenice(tekst, config.glasBrzina, config.glasVisina);
    if (delovi.length > 1 && delovi.length <= 12) {
      try {
        // najviše 4 rečenice istovremeno, pa se mp3 delovi spoje redom
        const rez = new Array(delovi.length);
        let sledeci = 0;
        const radnik = async () => {
          while (sledeci < delovi.length) {
            const i = sledeci++;
            rez[i] = await edgeJedno(delovi[i].tekst, config, delovi[i].brzina, delovi[i].visina);
            if (!rez[i] || rez[i].length < 200) throw new Error('prazan deo');
          }
        };
        await Promise.all([radnik(), radnik(), radnik(), radnik()]);
        return Buffer.concat(rez);
      } catch { /* ako deo ne uspe, cela rečenica jednim tonom */ }
    }
  }
  return edgeJedno(tekst, config, config.glasBrzina, config.glasVisina);
}

// Edge ponekad prekine vezu – jednom se proba ponovo pre nego što se odustane
async function edgeJedno(tekst, config, brzina, visina) {
  try {
    return await edgeJednom(tekst, config, brzina, visina);
  } catch {
    return edgeJednom(tekst, config, brzina, visina);
  }
}

async function edgeJednom(tekst, config, brzina, visina) {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 10000, synthesisTimeoutMs: 20000 });
  try {
    await tts.setMetadata(config.glasIme, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(xml(tekstZaGlas(tekst, config.glasIme)), { rate: brzina, pitch: visina });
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
    + `${xml(tekstZaGlas(tekst, config.glasIme))}</prosody></voice></speak>`;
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

async function elevenGovor(tekst, config) {
  if (!config.elevenKljuc || !config.elevenGlas) throw new Error('ELEVENLABS_KLJUC ili ELEVENLABS_GLAS nije upisan u podesavanja.env');
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(config.elevenGlas)}?output_format=mp3_44100_64`;
  const odgovor = await fetch(url, {
    method: 'POST',
    headers: { 'xi-api-key': config.elevenKljuc, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    // ElevenLabs čita latinicu (bez prebacivanja u ćirilicu)
    body: JSON.stringify({
      text: String(tekst),
      model_id: config.elevenModel || 'eleven_multilingual_v2',
      voice_settings: { stability: 0.5, similarity_boost: 0.8 },
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!odgovor.ok) {
    const opis = odgovor.status === 401 ? 'pogrešan ELEVENLABS_KLJUC'
      : odgovor.status === 404 ? 'pogrešan ELEVENLABS_GLAS (ID glasa)'
        : odgovor.status === 402 || odgovor.status === 429 ? 'potrošeni krediti ili previše zahteva'
          : `greška ${odgovor.status}`;
    throw new Error(`ElevenLabs: ${opis}`);
  }
  return Buffer.from(await odgovor.arrayBuffer());
}

/** Edge glas pa pretvarač (glas/pretvarac.py) koji ga pretvori u tvoj glas. Vraća WAV. */
async function mojGlas(tekst, config) {
  const edge = await edgeGovor(tekst, config);
  if (!edge || edge.length < 500) throw new Error('prazan Edge zvuk');
  const odgovor = await fetch(`http://127.0.0.1:${config.pretvaracPort || 3005}/pretvori`, {
    method: 'POST', body: edge, headers: { 'Content-Type': 'audio/mpeg' }, signal: AbortSignal.timeout(15000),
  });
  if (!odgovor.ok) throw new Error(`pretvarač glasa: greška ${odgovor.status}`);
  return Buffer.from(await odgovor.arrayBuffer());
}

export class Glas {
  constructor(config) {
    this.config = config;
    this.nacin = ['edge', 'azure', 'elevenlabs', 'mojglas', 'bez'].includes(config.glas) ? config.glas : 'edge';
    this.kes = new Map();
    this.uToku = new Map();
    this.uzastopneGreske = 0;
    this.poslednjaGreska = null;
  }

  get ukljucen() { return this.nacin !== 'bez'; }

  /** Vraća mp3 Buffer ili null (ako je glas isključen ili nije uspeo). */
  async izgovori(tekst) {
    if (!this.ukljucen || !tekst) return null;
    if (this.kes.has(tekst)) return this.kes.get(tekst);
    // isti tekst se već pravi (npr. unapred pripremljeno pitanje) – sačekaj taj isti rezultat
    if (this.uToku.has(tekst)) return this.uToku.get(tekst);
    const obecanje = this._napravi(tekst).finally(() => this.uToku.delete(tekst));
    this.uToku.set(tekst, obecanje);
    return obecanje;
  }

  async _napravi(tekst) {
    try {
      let audio;
      if (this.nacin === 'azure') {
        audio = await azureGovor(tekst, this.config);
      } else if (this.nacin === 'mojglas') {
        try {
          audio = await mojGlas(tekst, this.config);
        } catch (e) {
          // pretvarač ne radi (nije pokrenut ili je pao) – live ide dalje sa običnim Edge glasom
          if (!this._javioMojGlas) console.error(`[GLAS] Tvoj glas ne radi (${e?.message || e}) – koristim običan Edge glas. Da li je otvoren prozor "Pretvarač glasa"?`);
          this._javioMojGlas = true;
          this.poslednjaGreska = e?.message || String(e);
          audio = await edgeGovor(tekst, this.config);
          if (audio && audio.length >= 500) return audio;
        }
      } else if (this.nacin === 'elevenlabs') {
        try {
          audio = await elevenGovor(tekst, this.config);
          if (!audio || audio.length < 500) throw new Error('prazan zvuk');
        } catch (e) {
          // rezerva: ako tvoj glas ne radi (npr. potrošeni krediti), live ide dalje sa Edge glasom
          console.error(`[GLAS] ${e?.message || e} – ovaj put koristim besplatan Edge glas.`);
          this.poslednjaGreska = e?.message || String(e);
          audio = await edgeGovor(tekst, this.config);
          if (audio && audio.length >= 500) return audio; // rezervni glas se ne pamti – sledeći put se opet proba tvoj glas
        }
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

// MPEG audio tabele (Layer III)
const BITRATE_V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BITRATE_V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const FREKVENCIJE = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

/** Vrsta zvuka za pregledač (WAV od pretvarača, inače mp3). */
export function vrstaZvuka(buffer) {
  return buffer && buffer.length > 12 && buffer.toString('latin1', 0, 4) === 'RIFF' ? 'audio/wav' : 'audio/mpeg';
}

/** Trajanje zvuka u sekundama: WAV iz zaglavlja, mp3 brojanjem okvira (Edge, Azure, ElevenLabs). */
export function trajanjeMp3(buffer) {
  if (!buffer || !buffer.length) return 0;
  if (vrstaZvuka(buffer) === 'audio/wav') {
    const bajtaUSekundi = buffer.readUInt32LE(28) || 44100;
    return Math.max(0, buffer.length - 44) / bajtaUSekundi;
  }
  let i = 0;
  // ID3 oznaka na početku
  if (buffer.length > 10 && buffer.toString('latin1', 0, 3) === 'ID3') {
    i = 10 + ((buffer[6] & 0x7f) << 21 | (buffer[7] & 0x7f) << 14 | (buffer[8] & 0x7f) << 7 | (buffer[9] & 0x7f));
  }
  let sekundi = 0;
  let okvira = 0;
  while (i + 4 <= buffer.length) {
    if (buffer[i] !== 0xff || (buffer[i + 1] & 0xe0) !== 0xe0) { i += 1; continue; }
    const verzija = (buffer[i + 1] >> 3) & 3; // 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5
    const sloj = (buffer[i + 1] >> 1) & 3; // 1 = Layer III
    const bIndeks = (buffer[i + 2] >> 4) & 15;
    const fIndeks = (buffer[i + 2] >> 2) & 3;
    const dopuna = (buffer[i + 2] >> 1) & 1;
    if (verzija === 1 || sloj !== 1 || bIndeks === 0 || bIndeks === 15 || fIndeks === 3) { i += 1; continue; }
    const bitrate = (verzija === 3 ? BITRATE_V1 : BITRATE_V2)[bIndeks] * 1000;
    const frekv = FREKVENCIJE[verzija][fIndeks];
    const uzoraka = verzija === 3 ? 1152 : 576;
    const duzina = Math.floor(((uzoraka / 8) * bitrate) / frekv) + dopuna;
    if (duzina < 4) { i += 1; continue; }
    sekundi += uzoraka / frekv;
    okvira += 1;
    i += duzina;
  }
  return okvira > 0 ? sekundi : (buffer.length * 8) / 48000;
}
