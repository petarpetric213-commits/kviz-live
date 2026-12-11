// Tabela nedelje: poeni svih igrača se sabiraju od ponedeljka do nedelje i čuvaju
// u "podaci/nedelja.json" (ostaju i kad se program ugasi). Nova nedelja = nova tabela.
import fs from 'node:fs';
import path from 'node:path';

/** Oznaka nedelje, npr. "2026-12-07" (datum ponedeljka te nedelje, lokalno vreme). */
export function oznakaNedelje(datum = new Date()) {
  const d = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate());
  const pomak = (d.getDay() + 6) % 7; // ponedeljak = 0
  d.setDate(d.getDate() - pomak);
  const dd = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`;
}

export class TabelaNedelje {
  constructor({ fajl, sat = { now: () => Date.now() } }) {
    this.fajl = fajl;
    this.sat = sat;
    this.nedelja = oznakaNedelje(new Date(sat.now()));
    this.igraci = {}; // kljuc -> { ime, avatar, poeni }
    this.prosla = null; // šampion prošle nedelje { ime, poeni }
    try {
      if (fajl && fs.existsSync(fajl)) {
        const d = JSON.parse(fs.readFileSync(fajl, 'utf8'));
        if (d.nedelja === this.nedelja) { this.igraci = d.igraci || {}; this.prosla = d.prosla || null; } else {
          this.prosla = this._sampionIz(d.igraci || {});
        }
      }
    } catch { this.igraci = {}; }
    this.prijavljeno = new Map(); // kljuc -> koliko je poena tog igrača već upisano
  }

  _sampionIz(igraci) {
    const [prvi] = Object.values(igraci).sort((a, b) => b.poeni - a.poeni);
    return prvi && prvi.poeni > 0 ? { ime: prvi.ime, poeni: prvi.poeni } : null;
  }

  _proveriNedelju() {
    const n = oznakaNedelje(new Date(this.sat.now()));
    if (n === this.nedelja) return;
    this.prosla = this._sampionIz(this.igraci);
    this.nedelja = n;
    this.igraci = {};
  }

  /** Upisuje nove poene igrača iz igre (Map kljuc -> igrač sa poljem "ukupno"). */
  azuriraj(igraci) {
    this._proveriNedelju();
    let promena = false;
    for (const ig of igraci.values()) {
      const vec = this.prijavljeno.get(ig.kljuc) || 0;
      const novo = ig.ukupno - vec;
      if (novo <= 0) { if (novo < 0) this.prijavljeno.set(ig.kljuc, ig.ukupno); continue; }
      const z = this.igraci[ig.kljuc] || { ime: ig.ime, avatar: null, poeni: 0 };
      z.ime = ig.ime;
      if (ig.avatar) z.avatar = ig.avatar;
      z.poeni += novo;
      this.igraci[ig.kljuc] = z;
      this.prijavljeno.set(ig.kljuc, ig.ukupno);
      promena = true;
    }
    if (promena) this.sacuvaj();
    return promena;
  }

  /** Poeni su obrisani u igri (reset) – ono što je upisano ostaje u nedelji. */
  zaboraviPrijavljeno() { this.prijavljeno.clear(); }

  poeni(kljuc) {
    this._proveriNedelju();
    return this.igraci[kljuc]?.poeni || 0;
  }

  top(n = 5) {
    this._proveriNedelju();
    return Object.entries(this.igraci)
      .map(([kljuc, z]) => ({ kljuc, ...z }))
      .filter((z) => z.poeni > 0)
      .sort((a, b) => b.poeni - a.poeni)
      .slice(0, n);
  }

  sampion() { return this.top(1)[0] || null; }

  sacuvaj() {
    if (!this.fajl) return;
    try {
      fs.mkdirSync(path.dirname(this.fajl), { recursive: true });
      fs.writeFileSync(this.fajl, JSON.stringify({ nedelja: this.nedelja, igraci: this.igraci, prosla: this.prosla }));
    } catch (e) {
      console.error('[NEDELJA] Ne mogu da sačuvam tabelu nedelje:', e.message);
    }
  }
}
