// Automatsko sečenje klipova: uzme snimke iz OBS-a i iseče svaki označeni trenutak
// (dugme „📍 Označi ovaj trenutak“, !klip, veliki pokloni, duel…) u kratak vertikalni klip za TikTok.
// Pokretanje: ISECI_KLIPOVE.bat (ili dugme na kontrolnoj tabli).
// Klipovi idu u podaci/klipovi/iseceni.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const KOREN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FOLDER_KLIPOVA = path.join(KOREN, 'podaci', 'klipovi');
const IZLAZ = path.join(FOLDER_KLIPOVA, 'iseceni');
const VIDEO = /\.(mkv|mp4|mov|flv|ts)$/i;

/** Iz imena OBS snimka ("2026-12-15 20-01-33.mkv") vadi vreme početka snimanja. */
export function vremeIzImena(ime) {
  const m = /(\d{4})-(\d{2})-(\d{2})[ _T](\d{2})-(\d{2})-(\d{2})/.exec(ime);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : null;
}

/** Koji klip iz kog snimka: [{ snimak, od (s), trajanje (s), oznaka }]. Isti trenutak se ne seče dvaput. */
export function planiraj(oznake, snimci, { pre = 20, posle = 10 } = {}) {
  const plan = [];
  const sortirano = [...oznake].sort((a, b) => a.t - b.t);
  let poslednji = -Infinity;
  for (const o of sortirano) {
    if (o.t - poslednji < 5000) continue; // dve oznake u 5 s = jedan klip
    const s = snimci.find((x) => o.t >= x.pocetak && o.t <= x.pocetak + x.trajanje * 1000);
    if (!s) continue;
    const pozicija = (o.t - s.pocetak) / 1000;
    const od = Math.max(0, pozicija - pre);
    const trajanje = Math.min(pozicija + posle, s.trajanje) - od;
    if (trajanje < 3) continue;
    plan.push({ snimak: s, od, trajanje, oznaka: o });
    poslednji = o.t;
  }
  return plan;
}

function ffmpegPutanja() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  try {
    const p = spawnSync(process.execPath, ['-e', "import('ffmpeg-static').then(m => process.stdout.write(m.default || ''))"], { cwd: KOREN, encoding: 'utf8' }).stdout;
    if (p && fs.existsSync(p)) return p;
  } catch { /* nema paketa */ }
  return 'ffmpeg';
}

/** Trajanje (s) i veličina snimka iz ispisa ffmpeg-a. */
function infoSnimka(ffmpeg, fajl) {
  const r = spawnSync(ffmpeg, ['-hide_banner', '-i', fajl], { encoding: 'utf8' });
  const izlaz = `${r.stderr || ''}`;
  const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(izlaz);
  const v = /Video:.*?(\d{3,5})x(\d{3,5})/.exec(izlaz);
  return {
    trajanje: d ? (+d[1]) * 3600 + (+d[2]) * 60 + parseFloat(d[3]) : 0,
    sirina: v ? +v[1] : 0, visina: v ? +v[2] : 0,
    greska: r.error ? r.error.message : null,
  };
}

function ucitajOznake() {
  if (!fs.existsSync(FOLDER_KLIPOVA)) return [];
  const sve = [];
  for (const f of fs.readdirSync(FOLDER_KLIPOVA)) {
    if (!f.endsWith('.jsonl')) continue;
    for (const red of fs.readFileSync(path.join(FOLDER_KLIPOVA, f), 'utf8').split('\n')) {
      try { const o = JSON.parse(red); if (o.t) sve.push(o); } catch { /* prazan red */ }
    }
  }
  return sve;
}

function folderSnimaka() {
  const iz = process.env.OBS_SNIMCI || procitajPodesavanje('OBS_SNIMCI');
  if (iz) return iz;
  return path.join(os.homedir(), 'Videos');
}

function procitajPodesavanje(kljuc) {
  try {
    const t = fs.readFileSync(path.join(KOREN, 'podesavanja.env'), 'utf8');
    const m = new RegExp(`^${kljuc}=(.*)$`, 'm').exec(t);
    return m ? m[1].trim() : '';
  } catch { return ''; }
}

const bezcudnih = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'dj').replace(/Đ/g, 'Dj')
  .replace(/[^a-zA-Z0-9 -]/g, '').trim().replace(/\s+/g, '-').slice(0, 40);

export function iseci({ log = console.log } = {}) {
  const ffmpeg = ffmpegPutanja();
  const folder = folderSnimaka();
  const pre = Number(process.env.KLIP_PRE || procitajPodesavanje('KLIP_PRE')) || 20;
  const posle = Number(process.env.KLIP_POSLE || procitajPodesavanje('KLIP_POSLE')) || 10;
  const oznake = ucitajOznake();
  if (!oznake.length) { log('Nema označenih trenutaka (podaci/klipovi). Označi ih tokom live-a.'); return { iseceno: 0 }; }
  if (!fs.existsSync(folder)) { log(`Ne postoji folder sa snimcima: ${folder}\nUpiši OBS_SNIMCI=putanja u podesavanja.env (u OBS-u: Podešavanja → Izlaz → Putanja snimanja).`); return { iseceno: 0 }; }
  const sad = Date.now();
  const snimci = [];
  for (const f of fs.readdirSync(folder)) {
    if (!VIDEO.test(f)) continue;
    const pun = path.join(folder, f);
    const st = fs.statSync(pun);
    if (sad - st.mtimeMs < 30_000) { log(`Preskačem ${f} (još se snima).`); continue; }
    const pocetak = vremeIzImena(f) || st.birthtimeMs || st.ctimeMs;
    // samo snimci koji mogu da sadrže neku oznaku (brzo, bez otvaranja svih fajlova)
    if (!oznake.some((o) => o.t >= pocetak && o.t <= st.mtimeMs + 5000)) continue;
    const info = infoSnimka(ffmpeg, pun);
    if (info.greska) { log(`⚠ Ne mogu da pokrenem ffmpeg (${info.greska}). Pokreni AZURIRAJ.bat da se instalira.`); return { iseceno: 0 }; }
    if (!info.trajanje) continue;
    snimci.push({ fajl: pun, ime: f, pocetak, trajanje: info.trajanje, sirina: info.sirina, visina: info.visina });
  }
  if (!snimci.length) { log(`U folderu ${folder} nema OBS snimka iz vremena označenih trenutaka.\nU OBS-u uključi „Počni snimanje“ zajedno sa live-om.`); return { iseceno: 0 }; }
  fs.mkdirSync(IZLAZ, { recursive: true });
  let iseceno = 0;
  for (const k of planiraj(oznake, snimci, { pre, posle })) {
    const d = new Date(k.oznaka.t);
    const dd = (n) => String(n).padStart(2, '0');
    const ime = `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}_${dd(d.getHours())}${dd(d.getMinutes())}${dd(d.getSeconds())}_${bezcudnih(k.oznaka.opis) || 'klip'}.mp4`;
    const izlaz = path.join(IZLAZ, ime);
    if (fs.existsSync(izlaz)) continue;
    // vertikalno 1080×1920: ako je snimak položen, iseče se sredina
    const polozen = k.snimak.sirina > k.snimak.visina;
    const vf = polozen ? 'crop=ih*9/16:ih,scale=1080:1920' : 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2';
    log(`✂️  ${ime}`);
    const r = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-ss', k.od.toFixed(2), '-i', k.snimak.fajl, '-t', k.trajanje.toFixed(2),
      '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', izlaz], { encoding: 'utf8' });
    if (r.status === 0) iseceno += 1;
    else { log(`   ⚠ greška: ${(r.stderr || r.error?.message || '').trim().slice(0, 200)}`); try { fs.unlinkSync(izlaz); } catch { /* nema */ } }
  }
  log(iseceno ? `Gotovo! Isečeno klipova: ${iseceno}. Folder: ${IZLAZ}` : 'Nema novih klipova za sečenje (svi su već isečeni).');
  return { iseceno, folder: IZLAZ };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) iseci();
