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
  tiktokKorisnik: tekst('TIKTOK_KORISNIK', '').replace(/^@/, ''),

  nazivKviza: tekst('NAZIV_KVIZA', 'KVIZ VEČE'),
  imeVoditelja: tekst('IME_VODITELJA', 'Profesor Sova'),

  vremeZaOdgovor: broj('VREME_ZA_ODGOVOR', 20, { min: 5, max: 120 }),
  pauzaPosleOdgovora: broj('PAUZA_POSLE_ODGOVORA', 25, { min: 3, max: 300 }),
  pitanjaPoRundi: broj('PITANJA_PO_RUNDI', 10, { min: 1, max: 100 }),
  pauzaPosleRunde: broj('PAUZA_POSLE_RUNDE', 30, { min: 3, max: 600 }),

  poeniZaPrvog: broj('POENI_ZA_PRVOG', 100, { min: 1 }),
  poeniKorak: broj('POENI_KORAK', 10, { min: 0 }),
  poeniMinimum: broj('POENI_MINIMUM', 10, { min: 0 }),

  tapkanjaZaPoen: broj('TAPKANJA_ZA_POEN', 10, { min: 1 }),
  poenaZaTapkanje: broj('POENA_ZA_TAPKANJE', 1, { min: 0 }),
  poenaPoCoinu: broj('POENA_PO_COINU', 1, { min: 0 }),
  maksPoenaPoPoklonu: broj('MAKS_POENA_PO_POKLONU', 100, { min: 0 }),

  glas: tekst('GLAS', 'edge').toLowerCase(),
  glasIme: tekst('GLAS_IME', 'sr-RS-NicholasNeural'),
  glasBrzina: tekst('GLAS_BRZINA', '+0%'),
  glasVisina: tekst('GLAS_VISINA', '-4%'),
  azureKljuc: tekst('AZURE_KLJUC', ''),
  azureRegion: tekst('AZURE_REGION', 'westeurope'),

  port: broj('PORT', 3000, { min: 1, max: 65535 }),
  zahvaljujNaPoklonima: daNe('ZAHVALJUJ_NA_POKLONIMA', true),
};
