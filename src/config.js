// Čitanje podešavanja iz "podesavanja.env" (ili primera ako fajl još ne postoji).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

export const KOREN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const glavni = path.join(KOREN, 'podesavanja.env');
const primer = path.join(KOREN, 'podesavanja.primer.env');
const izvor = fs.existsSync(glavni) ? glavni : primer;
const ucitano = dotenv.parse(fs.readFileSync(izvor, 'utf8').replace(/^\uFEFF/, ''));

/**
 * Nadogradnja podešavanja: ko još ima stare podrazumevane vrednosti u podesavanja.env,
 * dobija nove (ono što je sam menjao ostaje kako je upisao).
 *  v2: manje poena za odgovore i tapkanje, više za poklone
 *  v3: brže runde, 50 tapkanja = 1 poen
 */
const NADOGRADNJE = [
  { verzija: 2, promene: {
    POENI_ZA_PRVOG: ['100', '50'], POENI_KORAK: ['10', '5'], POENI_MINIMUM: ['10', '5'],
    TAPKANJA_ZA_POEN: ['10', '20'], POENA_PO_COINU: ['1', '10'], MAKS_POENA_PO_POKLONU: ['100', '0'],
  } },
  { verzija: 3, promene: {
    VREME_ZA_ODGOVOR: ['20', '15'], PAUZA_POSLE_ODGOVORA: ['25', '12'], PITANJA_PO_RUNDI: ['10', '7'],
    PAUZA_POSLE_RUNDE: ['30', '20'], TAPKANJA_ZA_POEN: ['20', '50'],
  } },
];
const POSLEDNJA_VERZIJA = NADOGRADNJE[NADOGRADNJE.length - 1].verzija;
export const nadogradjeno = {};
if (izvor === glavni) {
  const bila = Number(ucitano.VERZIJA_BODOVANJA) || 1;
  for (const { verzija, promene } of NADOGRADNJE) {
    if (verzija <= bila) continue;
    for (const [env, [staro, novo]] of Object.entries(promene)) {
      if (String(ucitano[env] ?? '').trim() === staro) { ucitano[env] = novo; nadogradjeno[env] = novo; }
    }
  }
  if (bila < POSLEDNJA_VERZIJA) nadogradjeno.VERZIJA_BODOVANJA = String(POSLEDNJA_VERZIJA);
}


/**
 * Podešavanja koja se mogu menjati i uživo, sa kontrolne table.
 * env = ime u podesavanja.env, podr = podrazumevano, min/max = dozvoljeno.
 */
export const PODESIVO = {
  vremeZaOdgovor:      { env: 'VREME_ZA_ODGOVOR', podr: 15, min: 5, max: 120, grupa: 'Vreme', opis: 'Vreme za odgovor (sekundi)' },
  pauzaPosleOdgovora:  { env: 'PAUZA_POSLE_ODGOVORA', podr: 12, min: 3, max: 300, grupa: 'Vreme', opis: 'Bonus vreme posle tačnog odgovora (sekundi)' },
  pitanjaPoRundi:      { env: 'PITANJA_PO_RUNDI', podr: 7, min: 1, max: 100, grupa: 'Vreme', opis: 'Pitanja u jednoj rundi' },
  pauzaPosleRunde:     { env: 'PAUZA_POSLE_RUNDE', podr: 20, min: 3, max: 600, grupa: 'Vreme', opis: 'Pauza posle runde (sekundi)' },
  poeniZaPrvog:        { env: 'POENI_ZA_PRVOG', podr: 50, min: 1, max: 100000, grupa: 'Poeni za odgovor', opis: 'Poeni za prvi tačan odgovor' },
  poeniKorak:          { env: 'POENI_KORAK', podr: 5, min: 0, max: 100000, grupa: 'Poeni za odgovor', opis: 'Za koliko manje dobija svaki sledeći' },
  poeniMinimum:        { env: 'POENI_MINIMUM', podr: 5, min: 0, max: 100000, grupa: 'Poeni za odgovor', opis: 'Najmanje poena za tačan odgovor' },
  tapkanjaZaPoen:      { env: 'TAPKANJA_ZA_POEN', podr: 50, min: 1, max: 100000, grupa: 'Bonusi', opis: 'Koliko tapkanja treba' },
  poenaZaTapkanje:     { env: 'POENA_ZA_TAPKANJE', podr: 1, min: 0, max: 100000, grupa: 'Bonusi', opis: '… za koliko poena' },
  poenaPoCoinu:        { env: 'POENA_PO_COINU', podr: 10, min: 0, max: 1000, grupa: 'Bonusi', opis: 'Poena za 1 coin iz poklona', decimalno: true },
  maksPoenaPoPoklonu:  { env: 'MAKS_POENA_PO_POKLONU', podr: 0, min: 0, max: 1000000, grupa: 'Bonusi', opis: 'Najviše poena po poklonu (0 = bez ograničenja)' },
  ciljCoina:           { env: 'CILJ_COINA', podr: 500, min: 0, max: 1000000, grupa: 'Bonusi', opis: 'Cilj u coinima → super pitanje ×3 (0 = isključeno)' },
  poenaZaDeljenje:     { env: 'POENA_ZA_DELJENJE', podr: 5, min: 0, max: 100000, grupa: 'Bonusi', opis: 'Poena za deljenje (share) live-a (0 = isključeno)' },
  deljenjeRazmak:      { env: 'DELJENJE_RAZMAK', podr: 60, min: 0, max: 3600, grupa: 'Bonusi', opis: 'Ista osoba dobija poene za deljenje najviše jednom na svakih … sekundi' },
};

function tekst(ime, podrazumevano) {
  const v = process.env[ime] ?? ucitano[ime];
  return v === undefined || v === '' ? podrazumevano : String(v).trim();
}

function broj(ime, podrazumevano, { min = -Infinity, max = Infinity } = {}) {
  const v = Number(tekst(ime, ''));
  if (!Number.isFinite(v)) return podrazumevano;
  return Math.min(max, Math.max(min, v));
}

function daNe(ime, podrazumevano) {
  const v = tekst(ime, '').toLowerCase();
  if (['da', 'yes', 'true', '1'].includes(v)) return true;
  if (['ne', 'no', 'false', '0'].includes(v)) return false;
  return podrazumevano;
}

export const config = {
  izvorPodesavanja: path.basename(izvor),
  putanjaPodesavanja: izvor,
  tiktokKorisnik: tekst('TIKTOK_KORISNIK', '').replace(/^@/, ''),

  nazivKviza: tekst('NAZIV_KVIZA', 'KVIZ VEČE'),
  imeVoditelja: tekst('IME_VODITELJA', 'Profesor Sova'),

  ...Object.fromEntries(Object.entries(PODESIVO).map(([k, d]) => [k, broj(d.env, d.podr, d)])),

  glas: tekst('GLAS', 'edge').toLowerCase(),
  glasIme: tekst('GLAS_IME', 'sr-RS-NicholasNeural'),
  glasBrzina: tekst('GLAS_BRZINA', '+0%'),
  glasVisina: tekst('GLAS_VISINA', '-4%'),
  azureKljuc: tekst('AZURE_KLJUC', ''),
  azureRegion: tekst('AZURE_REGION', 'westeurope'),

  port: broj('PORT', 3000, { min: 1, max: 65535 }),
  zahvaljujNaPoklonima: daNe('ZAHVALJUJ_NA_POKLONIMA', true),
  pozdravljajNove: daNe('POZDRAVLJAJ_NOVE', true),
  reagujNaKomentare: daNe('REAGUJ_NA_KOMENTARE', true),
  glasanjeZaOblast: daNe('GLASANJE_ZA_OBLAST', true),
  samKreni: daNe('SAM_KRENI', true),
};

if (Object.keys(nadogradjeno).length) upisiRedove(nadogradjeno);

/**
 * Menja podešavanja uživo (sa kontrolne table) i upisuje ih u podesavanja.env.
 * izmene: { vremeZaOdgovor: 30, ... }. Vraća spisak promenjenih ključeva.
 */
export function promeniPodesavanja(izmene) {
  const promenjeno = [];
  for (const [k, v] of Object.entries(izmene || {})) {
    const d = PODESIVO[k];
    if (!d) continue;
    let n = Number(String(v).replace(',', '.'));
    if (!Number.isFinite(n)) continue;
    n = Math.min(d.max, Math.max(d.min, d.decimalno ? Math.round(n * 100) / 100 : Math.round(n)));
    if (config[k] !== n) { config[k] = n; promenjeno.push(k); }
  }
  if (promenjeno.length) sacuvajUFajl(promenjeno);
  return promenjeno;
}

// prekidači koji se menjaju uživo sa kontrolne table (da/ne)
export const PREKIDACI = {
  pozdravljajNove: { env: 'POZDRAVLJAJ_NOVE', opis: 'Pozdravljaj nove', pomoc: 'kad neko uđe na live' },
  reagujNaKomentare: { env: 'REAGUJ_NA_KOMENTARE', opis: 'Reaguj na komentare', pomoc: 'ćao, bravo, kako se igra…' },
  samKreni: { env: 'SAM_KRENI', opis: 'Sam kreni kad upališ live', pomoc: 'kviz kreće ~20 s posle početka live-a, a staje kad se live završi' },
  glasanjeZaOblast: { env: 'GLASANJE_ZA_OBLAST', opis: 'Glasanje za oblast', pomoc: 'posle runde ljudi pišu 1, 2 ili 3' },
};

export function promeniPrekidac(kljuc, vrednost) {
  const d = PREKIDACI[kljuc];
  if (!d) return false;
  config[kljuc] = Boolean(vrednost);
  upisiRedove({ [d.env]: config[kljuc] ? 'da' : 'ne' });
  return true;
}

/** Upisuje TikTok ime (sa kontrolne table) i čuva ga u podesavanja.env. */
export function promeniTikTokIme(ime) {
  const novo = String(ime || '').trim().replace(/^@+/, '').replace(/[^A-Za-z0-9._]/g, '').slice(0, 40);
  config.tiktokKorisnik = novo;
  upisiRedove({ TIKTOK_KORISNIK: novo });
  return novo;
}

function sacuvajUFajl(kljucevi) {
  upisiRedove(Object.fromEntries(kljucevi.map((k) => [PODESIVO[k].env, config[k]])));
}

function upisiRedove(redovi) {
  try {
    let tekstFajla = fs.existsSync(glavni) ? fs.readFileSync(glavni, 'utf8') : fs.readFileSync(primer, 'utf8');
    tekstFajla = tekstFajla.replace(/^\uFEFF/, '');
    for (const [env, vrednost] of Object.entries(redovi)) {
      const red = `${env}=${vrednost}`;
      const re = new RegExp(`^${env}=.*$`, 'm');
      tekstFajla = re.test(tekstFajla) ? tekstFajla.replace(re, red) : `${tekstFajla.replace(/\s*$/, '')}\n${red}\n`;
    }
    fs.writeFileSync(glavni, tekstFajla);
    config.izvorPodesavanja = path.basename(glavni);
    config.putanjaPodesavanja = glavni;
  } catch (e) {
    console.error('[PODEŠAVANJA] Ne mogu da sačuvam podesavanja.env:', e.message);
  }
}
