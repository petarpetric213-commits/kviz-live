// Igre sa rečima: "Pogodi reč" (slova se otkrivaju polako) i "Pogodi državu" (tragovi jedan po jedan).
// Odgovor se piše u komentar (ceo, bez A/B/C). Reči i države su u folderu "igre".
import fs from 'node:fs';
import path from 'node:path';
import { normalizuj, promesaj } from './tekst.js';

/** Odgovor bez razmaka i kvačica, za poređenje ("Crna Gora" = "crnagora"). */
export function kljucOdgovora(s) {
  return normalizuj(s).replace(/\s+/g, '');
}

/**
 * Da li je komentar tačan odgovor. Važi ceo komentar ("hobotnica", "HOBOTNICA!!")
 * ili reč u rečenici ("to je hobotnica"), bez obzira na kvačice.
 */
export function pogodioRec(komentar, odgovori) {
  const n = normalizuj(komentar);
  if (!n || n.length > 60) return false;
  const bez = n.replace(/\s+/g, '');
  const reci = ` ${n} `;
  return odgovori.some((o) => {
    const k = kljucOdgovora(o);
    if (!k) return false;
    if (bez === k) return true;
    const sa = normalizuj(o);
    return sa.length >= 3 && reci.includes(` ${sa} `);
  });
}

/** Spil koji se meša i ne ponavlja dok se ne potroši. */
class Spil {
  constructor(lista) { this.lista = lista; this.red = []; }
  sledeci() {
    if (!this.lista.length) return null;
    if (!this.red.length) this.red = promesaj(this.lista);
    return this.red.pop();
  }
}

export class BankaIgara {
  constructor({ folder }) {
    this.greske = [];
    const reci = this._ucitaj(path.join(folder, 'reci.json'), 'reci');
    const drzave = this._ucitaj(path.join(folder, 'drzave.json'), 'drzave');
    this.reci = new Spil(reci.filter((x) => this._ispravno(x)));
    this.drzave = new Spil(drzave.filter((x) => this._ispravno(x)));
    this.emoji = new Spil(this._ucitaj(path.join(folder, 'emoji.json'), 'emoji').filter((x) => this._ispravno(x)));
    this.brojevi = new Spil(this._ucitaj(path.join(folder, 'brojevi.json'), 'brojevi')
      .filter((x) => x && typeof x.p === 'string' && Number.isFinite(x.n)));
    // brzi prsti: kratke reči iz banke reči
    this.brzeReci = new Spil(this.reci.lista.filter((x) => x.r.length >= 5 && x.r.length <= 12));
    this.brojac = 0;
  }

  get brojReci() { return this.reci.lista.length; }
  get brojDrzava() { return this.drzave.lista.length; }

  _ucitaj(fajl, kljuc) {
    try {
      if (!fs.existsSync(fajl)) return [];
      return JSON.parse(fs.readFileSync(fajl, 'utf8'))[kljuc] || [];
    } catch (e) {
      this.greske.push(`${path.basename(fajl)}: ${e.message}`);
      return [];
    }
  }

  _ispravno(x) {
    const ok = x && typeof x.r === 'string' && x.r.trim().length >= 2 && x.r.length <= 30
      && Array.isArray(x.tr) && x.tr.length >= 1 && x.tr.every((t) => typeof t === 'string' && t.length <= 120);
    if (!ok) this.greske.push(`neispravan red: ${JSON.stringify(x).slice(0, 60)}`);
    return ok;
  }

  /** Pitanje tražene vrste: rec, drzava, emoji, broj, brzi. Bez vrste: naizmenično reč i država. */
  sledece(vrsta = null) {
    if (vrsta === 'emoji') { const x = this.emoji.sledeci(); if (x) return napraviPitanje('emoji', x); }
    if (vrsta === 'brzi') { const x = this.brzeReci.sledeci(); if (x) return napraviPitanje('brzi', x); }
    if (vrsta === 'broj') {
      const x = this.brojevi.sledeci();
      if (x) {
        return {
          id: `broj:${x.n}:${x.p.length}`, vrsta: 'broj', tekst: x.p, odgovor: x.n, jedinica: x.j || '',
          kategorija: 'Pogodi broj', tezina: 1, opcije: [], tragovi: [], redOtkrivanja: [],
        };
      }
    }
    if (vrsta === 'rec') { const x = this.reci.sledeci(); if (x) return napraviPitanje('rec', x); }
    if (vrsta === 'drzava') { const x = this.drzave.sledeci(); if (x) return napraviPitanje('drzava', x); }
    const redom = this.brojac++ % 2 === 0 ? ['rec', 'drzava'] : ['drzava', 'rec'];
    for (const vrsta of redom) {
      const x = vrsta === 'rec' ? this.reci.sledeci() : this.drzave.sledeci();
      if (x) return napraviPitanje(vrsta, x);
    }
    return null;
  }
}

/** Od reda iz banke pravi pitanje sa redosledom otkrivanja slova. */
export function napraviPitanje(vrsta, x) {
  const odgovor = x.r.trim().toUpperCase();
  const pozicije = [...odgovor].map((c, i) => (c === ' ' ? -1 : i)).filter((i) => i >= 0);
  return {
    id: `${vrsta}:${kljucOdgovora(odgovor)}`,
    vrsta,
    tekst: { rec: 'Pogodi reč!', drzava: 'Pogodi državu!', emoji: 'Pogodi iz emodžija!', brzi: 'Brzi prsti!' }[vrsta],
    odgovor,
    odgovori: [odgovor, ...(x.alt || [])],
    tragovi: vrsta === 'brzi' ? [] : x.tr.slice(0, 4),
    kategorija: { rec: x.k || 'Pogodi reč', drzava: 'Pogodi državu', emoji: 'Pogodi iz emodžija', brzi: 'Brzi prsti' }[vrsta],
    tezina: 1,
    // slova se otkrivaju ovim redom (nasumično)
    redOtkrivanja: promesaj(pozicije),
    opcije: [],
  };
}

/**
 * Koliko je tragova i slova otkriveno, za napredak 0..1 (koliko je vremena prošlo).
 *  - tragovi: ravnomerno kroz prvih ~70% vremena
 *  - slova (reč): od 25% vremena, do ~55% slova pred kraj
 *  - slova (država): tek u poslednjoj trećini, do ~35% slova
 */
export function otkriveno(p, napredak) {
  const n = Math.max(0, Math.min(1, napredak));
  if (p.vrsta === 'brzi') return { tragova: 0, slova: p.redOtkrivanja.length };
  const tr = p.tragovi.length;
  const tragova = tr <= 1 ? tr : Math.min(tr, 1 + Math.floor((n * (tr - 1)) / 0.7 + 1e-9));
  const ukupnoSlova = p.redOtkrivanja.length;
  const [od, doKraja, deo] = p.vrsta === 'drzava' ? [0.6, 0.92, 0.35] : [0.25, 0.9, 0.55];
  const max = Math.max(0, Math.min(ukupnoSlova - 2, Math.floor(ukupnoSlova * deo)));
  let slova = 0;
  if (n >= od && max > 0) slova = Math.min(max, 1 + Math.floor(((n - od) / (doKraja - od)) * max));
  return { tragova, slova };
}

/** Broj iz komentara ("1.000", "oko 330m", "8 849"). Vraća broj ili null. */
export function brojIzKomentara(tekst) {
  const s = String(tekst ?? '').trim();
  if (s.length > 30) return null;
  const m = /(\d[\d .,]*)/.exec(s);
  if (!m) return null;
  let d = m[1].trim().replace(/\s+/g, '');
  // 1.000 i 1,000 su hiljade; 42,5 je decimalni
  if (/^\d{1,3}([.,]\d{3})+$/.test(d)) d = d.replace(/[.,]/g, '');
  else d = d.replace(',', '.');
  const n = Number(d);
  return Number.isFinite(n) ? n : null;
}

/** Prikaz reči: otkrivena slova, "_" za skrivena, razmak ostaje razmak. */
export function maska(p, slova) {
  const vidljiva = new Set(p.redOtkrivanja.slice(0, slova));
  return [...p.odgovor].map((c, i) => (c === ' ' ? ' ' : vidljiva.has(i) ? c : '_')).join('');
}
