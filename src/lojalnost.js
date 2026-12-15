// Lojalnost gledalaca: koliko dana zaredom dolaze i titula po ukupnim poenima (svih vremena).
// Čuva se u "podaci/lojalnost.json" (ostaje i posle gašenja programa). Probni igrači se ne čuvaju.
import fs from 'node:fs';
import { normalizuj } from './tekst.js';

export const TITULE = [
  { od: 0, ime: 'Novajlija', ikona: '🐣' },
  { od: 300, ime: 'Znalac', ikona: '📘' },
  { od: 1500, ime: 'Profesor', ikona: '🎓' },
  { od: 5000, ime: 'Legenda', ikona: '👑' },
];

export function titulaZa(poeni) {
  let t = TITULE[0];
  for (const x of TITULE) if (poeni >= x.od) t = x;
  return t;
}

/** Datum "2026-12-15" po lokalnom vremenu. */
export function danas(datum = new Date()) {
  const dd = (n) => String(n).padStart(2, '0');
  return `${datum.getFullYear()}-${dd(datum.getMonth() + 1)}-${dd(datum.getDate())}`;
}
function juce(dan) {
  const [g, m, d] = dan.split('-').map(Number);
  return danas(new Date(g, m - 1, d - 1));
}

export class Lojalnost {
  constructor({ fajl = null, sat = { now: () => Date.now() } } = {}) {
    this.fajl = fajl;
    this.sat = sat;
    this.ljudi = {}; // kljuc -> { ime, dan, niz, dana, poeni, najavljeno }
    this.prijavljeno = new Map(); // kljuc -> koliko poena iz ove igre je već upisano
    try {
      if (fajl && fs.existsSync(fajl)) this.ljudi = JSON.parse(fs.readFileSync(fajl, 'utf8')).ljudi || {};
    } catch { this.ljudi = {}; }
  }

  _covek(k) {
    let c = this.ljudi[k.kljuc];
    if (!c) { c = { ime: k.ime || k.kljuc, dan: null, niz: 0, dana: 0, poeni: 0, najavljeno: null }; this.ljudi[k.kljuc] = c; }
    if (k.ime) c.ime = k.ime;
    return c;
  }

  /** Gledalac se pojavio (komentar, tapkanje, poklon…). Vraća broj dana zaredom. */
  poseta(k) {
    if (!k?.kljuc) return 0;
    const c = this._covek(k);
    const d = danas(new Date(this.sat.now()));
    if (c.dan === d) return c.niz;
    c.niz = c.dan === juce(d) ? c.niz + 1 : 1;
    c.dan = d;
    c.dana += 1;
    this._zakaziCuvanje();
    return c.niz;
  }

  /** Jednom dnevno: ako je gledalac tu 2+ dana zaredom, vraća broj dana (za pohvalu), inače 0. */
  zaNajavu(k) {
    const c = this.ljudi[k?.kljuc];
    const d = danas(new Date(this.sat.now()));
    if (!c || c.dan !== d || c.niz < 2 || c.najavljeno === d) return 0;
    c.najavljeno = d;
    this._zakaziCuvanje();
    return c.niz;
  }

  /** Upisuje nove poene iz igre; vraća spisak novih titula [{ ime, titula }]. */
  azuriraj(igraci) {
    const nove = [];
    for (const ig of igraci.values()) {
      const vec = this.prijavljeno.get(ig.kljuc) || 0;
      const novo = ig.ukupno - vec;
      if (novo < 0) { this.prijavljeno.set(ig.kljuc, ig.ukupno); continue; }
      if (novo === 0) continue;
      const c = this._covek(ig);
      const pre = titulaZa(c.poeni);
      c.poeni += novo;
      this.prijavljeno.set(ig.kljuc, ig.ukupno);
      const posle = titulaZa(c.poeni);
      if (posle.od > pre.od) nove.push({ kljuc: ig.kljuc, ime: c.ime, avatar: ig.avatar, titula: posle });
    }
    if (igraci.size) this._zakaziCuvanje();
    return nove;
  }

  zaboraviPrijavljeno() { this.prijavljeno.clear(); }

  /** Oznake za tabelu na ekranu. */
  oznake(kljuc) {
    const c = this.ljudi[kljuc];
    if (!c) return {};
    const d = danas(new Date(this.sat.now()));
    const t = titulaZa(c.poeni);
    return { dani: c.dan === d ? c.niz : 0, titula: t.od > 0 ? `${t.ikona} ${t.ime}` : null };
  }

  _zakaziCuvanje() {
    if (this._tajmer || !this.fajl) return;
    this._tajmer = setTimeout(() => { this._tajmer = null; this.sacuvaj(); }, 3000);
    this._tajmer.unref?.();
  }

  sacuvaj() {
    if (!this.fajl) return;
    try {
      const ljudi = Object.fromEntries(Object.entries(this.ljudi).filter(([k]) => !k.startsWith('test:')));
      fs.writeFileSync(this.fajl, JSON.stringify({ ljudi }));
    } catch (e) { console.error('[LOJALNOST] Ne mogu da sačuvam:', e.message); }
  }
}

// ---------------------------------------------------------------- gradovi iz komentara
const GRADOVI = [
  'Beograd', 'Novi Sad', 'Niš', 'Kragujevac', 'Subotica', 'Zrenjanin', 'Pančevo', 'Čačak', 'Kraljevo', 'Novi Pazar',
  'Smederevo', 'Leskovac', 'Valjevo', 'Kruševac', 'Vranje', 'Šabac', 'Užice', 'Sombor', 'Požarevac', 'Pirot',
  'Zaječar', 'Kikinda', 'Sremska Mitrovica', 'Jagodina', 'Vršac', 'Bor', 'Prokuplje', 'Loznica', 'Ćuprija', 'Paraćin',
  'Inđija', 'Ruma', 'Obrenovac', 'Lazarevac', 'Aranđelovac', 'Gornji Milanovac', 'Negotin', 'Kosovska Mitrovica', 'Priština',
  'Sarajevo', 'Banja Luka', 'Tuzla', 'Zenica', 'Mostar', 'Bijeljina', 'Brčko', 'Doboj', 'Prijedor', 'Trebinje',
  'Bihać', 'Cazin', 'Travnik', 'Zvornik', 'Istočno Sarajevo', 'Foča', 'Gradiška', 'Livno', 'Goražde', 'Visoko',
  'Zagreb', 'Split', 'Rijeka', 'Osijek', 'Zadar', 'Pula', 'Slavonski Brod', 'Karlovac', 'Varaždin', 'Šibenik',
  'Sisak', 'Vukovar', 'Dubrovnik', 'Vinkovci', 'Bjelovar', 'Čakovec',
  'Podgorica', 'Nikšić', 'Bar', 'Budva', 'Herceg Novi', 'Pljevlja', 'Bijelo Polje', 'Cetinje', 'Kotor', 'Berane', 'Ulcinj', 'Tivat', 'Rožaje',
  'Skoplje', 'Bitola', 'Kumanovo', 'Prilep', 'Tetovo', 'Ohrid', 'Štip', 'Strumica', 'Veles', 'Gostivar',
  'Ljubljana', 'Maribor', 'Celje', 'Kranj', 'Koper',
  'Beč', 'Minhen', 'Berlin', 'Frankfurt', 'Štutgart', 'Hamburg', 'Keln', 'Diseldorf', 'Cirih', 'Bazel', 'Ženeva', 'Linc', 'Grac', 'Salcburg',
  'Pariz', 'London', 'Stokholm', 'Malme', 'Geteborg', 'Oslo', 'Kopenhagen', 'Amsterdam', 'Brisel', 'Rim', 'Milano', 'Trst',
  'Čikago', 'Njujork', 'Toronto', 'Sidnej', 'Melburn',
];
// dodatni načini pisanja
const DRUGI_NAZIVI = {
  bg: 'Beograd', beogradu: 'Beograd', ns: 'Novi Sad', nisa: 'Niš', nisu: 'Niš', sarajeva: 'Sarajevo', sarajevu: 'Sarajevo',
  'banjaluka': 'Banja Luka', 'banja luke': 'Banja Luka', zagreba: 'Zagreb', zagrebu: 'Zagreb', becu: 'Beč', bec: 'Beč', beca: 'Beč', wien: 'Beč', vienna: 'Beč',
  munchen: 'Minhen', minhenu: 'Minhen', zurich: 'Cirih', ciriha: 'Cirih', podgorice: 'Podgorica', skopje: 'Skoplje', skopja: 'Skoplje', skoplja: 'Skoplje',
  splita: 'Split', splitu: 'Split', 'novog sada': 'Novi Sad', 'novom sadu': 'Novi Sad', kragujevca: 'Kragujevac', tuzle: 'Tuzla', mostara: 'Mostar',
  stuttgart: 'Štutgart', koln: 'Keln', dusseldorf: 'Diseldorf', paris: 'Pariz', chicago: 'Čikago', 'new york': 'Njujork', stockholm: 'Stokholm',
};
const MAPA = new Map([
  ...GRADOVI.map((g) => [normalizuj(g), g]),
  ...Object.entries(DRUGI_NAZIVI).map(([k, v]) => [normalizuj(k), v]),
]);

/** Prepoznaje grad u kratkom komentaru ("Pozdrav iz Niša", "Beograd", "iz bg"). */
export function gradIzKomentara(tekst) {
  const n = normalizuj(tekst);
  if (!n || n.length > 60) return null;
  const reci = n.split(/[^a-z0-9]+/).filter(Boolean);
  if (reci.length > 7) return null;
  for (let duz = 3; duz >= 1; duz--) {
    for (let i = 0; i + duz <= reci.length; i++) {
      const deo = reci.slice(i, i + duz).join(' ');
      // i padeži: "iz Beograda", "u Zagrebu"
      const g = MAPA.get(deo) || (/[au]$/.test(deo) && deo.length > 4 ? MAPA.get(deo.slice(0, -1)) : null);
      if (g && !(g === 'Bar' && reci.length > 2)) return g;
    }
  }
  return null;
}

export class Gradovi {
  constructor() { this.ko = new Map(); } // kljuc -> grad

  komentar(k, tekst) {
    if (!k?.kljuc) return null;
    const g = gradIzKomentara(tekst);
    if (g) this.ko.set(k.kljuc, g);
    return g;
  }

  top(n = 5) {
    const broj = {};
    for (const g of this.ko.values()) broj[g] = (broj[g] || 0) + 1;
    return Object.entries(broj).map(([grad, b]) => ({ grad, broj: b })).sort((a, b) => b.broj - a.broj).slice(0, n);
  }

  novi() { this.ko.clear(); }
}
