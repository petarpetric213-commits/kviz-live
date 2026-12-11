// Banka pitanja: učitava sve fajlove iz foldera "pitanja", bira nasumično bez ponavljanja
// i pamti koja su pitanja već bila (i između dva live-a) u "podaci/iskorisceno.json".
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { promesaj } from './tekst.js';

/** Proverava jedno pitanje; vraća spisak grešaka (prazan = ispravno). */
export function proveriPitanje(p) {
  const greske = [];
  if (!p || typeof p !== 'object') return ['nije objekat'];
  if (typeof p.p !== 'string' || p.p.trim().length < 5) greske.push('nema teksta pitanja ("p")');
  if (!Array.isArray(p.o) || p.o.length !== 3) greske.push('mora imati tačno 3 ponuđena odgovora ("o")');
  else {
    if (p.o.some((o) => typeof o !== 'string' || !o.trim())) greske.push('prazan ponuđeni odgovor');
    const jedinstveni = new Set(p.o.map((o) => String(o).trim().toLowerCase()));
    if (jedinstveni.size !== p.o.length) greske.push('ponuđeni odgovori se ponavljaju');
    if (p.o.some((o) => String(o).length > 28)) greske.push('ponuđeni odgovor je predugačak (max 28 znakova)');
  }
  if (!Number.isInteger(p.t) || p.t < 0 || p.t > 2) greske.push('"t" mora biti 0, 1 ili 2 (indeks tačnog odgovora)');
  if (typeof p.p === 'string' && p.p.length > 110) greske.push('pitanje je predugačko (max 110 znakova)');
  if (p.n !== undefined && ![1, 2, 3].includes(p.n)) greske.push('"n" (težina) mora biti 1, 2 ili 3');
  if (p.z !== undefined && (typeof p.z !== 'string' || p.z.length > 170)) greske.push('"z" (zanimljivost) mora biti tekst do 170 znakova');
  return greske;
}

export function idPitanja(p) {
  return crypto.createHash('sha1').update(p.p.trim().toLowerCase()).digest('hex').slice(0, 12);
}

export function ucitajSvaPitanja(folder) {
  const svi = [];
  const greske = [];
  const fajlovi = fs.readdirSync(folder).filter((f) => f.endsWith('.json')).sort();
  for (const f of fajlovi) {
    let sadrzaj;
    try {
      sadrzaj = JSON.parse(fs.readFileSync(path.join(folder, f), 'utf8'));
    } catch (e) {
      greske.push(`${f}: fajl nije ispravan JSON (${e.message})`);
      continue;
    }
    const kategorija = sadrzaj.kategorija || path.basename(f, '.json');
    // fajlovi sa "novo": true imaju prednost – njihova pitanja idu prva
    const novo = sadrzaj.novo === true;
    (sadrzaj.pitanja || []).forEach((p, i) => {
      const g = proveriPitanje(p);
      if (g.length) greske.push(`${f} #${i + 1}: ${g.join(', ')}`);
      else svi.push({ ...p, k: p.k || kategorija, id: idPitanja(p), novo });
    });
  }
  return { pitanja: svi, greske, fajlovi };
}

export class BankaPitanja {
  constructor({ folder, fajlIskoriscenih }) {
    const { pitanja, greske } = ucitajSvaPitanja(folder);
    this.greske = greske;
    // izbaci duplikate (isto pitanje u dva fajla)
    const vidjeno = new Set();
    this.sva = pitanja.filter((p) => (vidjeno.has(p.id) ? false : (vidjeno.add(p.id), true)));
    this.fajlIskoriscenih = fajlIskoriscenih;
    this.iskorisceno = new Set();
    try {
      if (fajlIskoriscenih && fs.existsSync(fajlIskoriscenih)) {
        this.iskorisceno = new Set(JSON.parse(fs.readFileSync(fajlIskoriscenih, 'utf8')));
      }
    } catch {
      this.iskorisceno = new Set();
    }
    this.poslednjaKategorija = null;
  }

  get ukupno() { return this.sva.length; }
  get preostalo() { return this.sva.filter((p) => !this.iskorisceno.has(p.id)).length; }

  sacuvaj() {
    if (!this.fajlIskoriscenih) return;
    try {
      fs.mkdirSync(path.dirname(this.fajlIskoriscenih), { recursive: true });
      fs.writeFileSync(this.fajlIskoriscenih, JSON.stringify([...this.iskorisceno]));
    } catch (e) {
      console.error('[PITANJA] Ne mogu da sačuvam spisak iskorišćenih pitanja:', e.message);
    }
  }

  resetuj() {
    this.iskorisceno.clear();
    this.sacuvaj();
  }

  /** Vraća pitanje u banku (pripremljeno, a nije postavljeno – npr. posle mešanja). */
  vrati(id) {
    if (this.iskorisceno.delete(id)) this.sacuvaj();
  }

  /** Spisak oblasti sa brojem još neiskorišćenih pitanja. */
  kategorije() {
    const m = new Map();
    for (const p of this.sva) {
      const x = m.get(p.k) || { naziv: p.k, ukupno: 0, slobodno: 0 };
      x.ukupno += 1;
      if (!this.iskorisceno.has(p.id)) x.slobodno += 1;
      m.set(p.k, x);
    }
    return [...m.values()];
  }

  /** n nasumičnih oblasti za glasanje (samo one koje imaju dovoljno neiskorišćenih pitanja). */
  oblastiZaGlasanje(n = 3, najmanje = 5) {
    let k = this.kategorije().filter((x) => x.slobodno >= najmanje);
    if (k.length < n) k = this.kategorije().filter((x) => x.ukupno >= najmanje);
    return promesaj(k).slice(0, n).map((x) => x.naziv);
  }

  /**
   * Sledeće pitanje sa izmešanim ponuđenim odgovorima.
   * Vraća { id, tekst, opcije, tacan, kategorija, tezina, zanimljivost }.
   * kategorija (nije obavezna): oblast izglasana za ovu rundu.
   */
  sledece({ kategorija = null } = {}) {
    if (!this.sva.length) throw new Error('Nema nijednog ispravnog pitanja u folderu "pitanja".');
    let slobodna = this.sva.filter((p) => !this.iskorisceno.has(p.id));
    if (!slobodna.length) {
      console.log('[PITANJA] Sva pitanja su iskorišćena, krećem ispočetka.');
      this.iskorisceno.clear();
      slobodna = this.sva.slice();
    }
    if (kategorija) {
      const izOblasti = slobodna.filter((p) => p.k === kategorija);
      if (izOblasti.length) slobodna = izOblasti;
    }
    // nova pitanja idu prva (dok ih ima)
    const nova = slobodna.filter((p) => p.novo);
    if (nova.length) slobodna = nova;
    // izbegni istu kategoriju dva puta zaredom ako može (osim kad je oblast izglasana)
    const drugaKat = kategorija ? [] : slobodna.filter((p) => p.k !== this.poslednjaKategorija);
    const izbor = (drugaKat.length ? drugaKat : slobodna)[Math.floor(Math.random() * (drugaKat.length || slobodna.length))];

    this.iskorisceno.add(izbor.id);
    this.poslednjaKategorija = izbor.k;
    this.sacuvaj();

    const redosled = promesaj([0, 1, 2]);
    return {
      id: izbor.id,
      tekst: izbor.p,
      opcije: redosled.map((i) => izbor.o[i]),
      tacan: redosled.indexOf(izbor.t),
      kategorija: izbor.k,
      tezina: izbor.n || 1,
      zanimljivost: izbor.z || null,
    };
  }
}
