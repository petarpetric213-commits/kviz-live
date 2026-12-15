// Probni igrači: glume gledaoce (odgovaraju, tapkaju, šalju poklone) da bi sve moglo da se isproba bez TikTok-a.
const IMENA = [
  'Sara', 'marko_bg', 'jelena_ns', 'Dragan', 'ana.kv', 'nikola_07', 'milica', 'stefan.p',
  'Teodora', 'luka_ni', 'Ivana', 'pfk.bgd', 'mina.su', 'Vuk', 'kaća_99', 'Đorđe',
];
const POKLONI = [
  { ime: 'Ruža', coins: 1 }, { ime: 'TikTok', coins: 1 }, { ime: 'Srce', coins: 5 },
  { ime: 'Krafna', coins: 30 }, { ime: 'Šešir', coins: 99 },
];

export class TestBot {
  constructor(igra, { komentar, ulazak } = {}) {
    this.igra = igra;
    // komentari idu kroz server (da i Sova može da reaguje na njih)
    this.komentar = komentar || ((k, t) => igra.komentar(k, t));
    this.ulazak = ulazak || (() => {});
    this.tajmeri = new Set();
    this.radi = false;
    this.poslednjePitanje = null;
    this.onStanje = () => this._naStanje();
  }

  nasumicanIgrac(ime) {
    const i = ime && String(ime).trim() ? String(ime).trim().slice(0, 24) : IMENA[Math.floor(Math.random() * IMENA.length)];
    return { kljuc: `test:${i}`, ime: i, avatar: null };
  }

  pokreni() {
    if (this.radi) return;
    this.radi = true;
    this.igra.on('stanje', this.onStanje);
    this._ponavljaj(() => {
      const k = this.nasumicanIgrac();
      this.igra.tapkanje(k, 3 + Math.floor(Math.random() * 15));
    }, 1500);
    this._ponavljaj(() => {
      if (Math.random() < 0.5) {
        const p = POKLONI[Math.floor(Math.random() * POKLONI.length)];
        this.igra.poklon(this.nasumicanIgrac(), p.ime, p.coins);
      } else if (Math.random() < 0.5) {
        this.igra.deljenje(this.nasumicanIgrac());
      }
    }, 9000);
    // neko uđe na live, ponekad napiše pozdrav ili pohvalu
    this._ponavljaj(() => {
      if (Math.random() < 0.6) this.ulazak(this.nasumicanIgrac());
      if (Math.random() < 0.35) {
        const t = ['ćao svima', 'pozdrav iz Niša', 'bravo sova', '❤️❤️', 'kako se igra?', 'super kviz', 'zdravo',
          'jesi li ti bot?', 'ispričaj vic', 'pozdrav za Milana', 'kako si sova', 'Srbija', 'BiH', 'Hrvatska', 'Crna Gora',
          'burek', 'pica', 'kafa', 'Beograd', 'laku noć'];
        this.komentar(this.nasumicanIgrac(), t[Math.floor(Math.random() * t.length)]);
      }
    }, 7000);
    this._naStanje();
  }

  zaustavi() {
    this.radi = false;
    this.igra.off('stanje', this.onStanje);
    for (const t of this.tajmeri) { clearTimeout(t); clearInterval(t); }
    this.tajmeri.clear();
  }

  /** Pogodi reč / državu: probni igrači pišu pogrešne reči, a neko na kraju pogodi. */
  _pogadjaj(igraci, ms) {
    const t0 = this.igra.trenutno;
    const POGRESNO = ['kuca', 'macka', 'auto', 'sunce', 'Francuska', 'Italija', 'jabuka', 'more', 'skola'];
    for (const ime of igraci) {
      const kasnjenje = 2000 + Math.random() * Math.max(1000, ms * 0.8);
      const t = setTimeout(() => {
        this.tajmeri.delete(t);
        if (this.igra.trenutno !== t0) return;
        const pogodi = Math.random() < 0.45 && this.igra.trenutno.otkriveno?.slova > 0;
        this.komentar(this.nasumicanIgrac(ime), pogodi ? t0.odgovor.toLowerCase() : POGRESNO[Math.floor(Math.random() * POGRESNO.length)]);
      }, kasnjenje);
      this.tajmeri.add(t);
    }
  }

  /** Pogodi broj: probni igrači pišu procene oko tačnog broja. */
  _procenjuj(igraci, ms) {
    const t0 = this.igra.trenutno;
    for (const ime of igraci) {
      const t = setTimeout(() => {
        this.tajmeri.delete(t);
        if (this.igra.trenutno !== t0) return;
        const procena = Math.max(1, Math.round(t0.odgovor * (0.5 + Math.random())));
        this.komentar(this.nasumicanIgrac(ime), String(procena));
      }, 1500 + Math.random() * Math.max(1000, ms * 0.8));
      this.tajmeri.add(t);
    }
  }

  /** Duel: dvojica odgovaraju (češće tačno), publika navija 1 ili 2. */
  _duel(d, ms) {
    this.poslednjiDuel = d;
    for (const x of [d.a, d.b]) {
      const t = setTimeout(() => {
        this.tajmeri.delete(t);
        if (this.igra.duel !== d) return;
        const izbor = Math.random() < 0.6 ? d.p.tacan : (d.p.tacan + 1) % 3;
        this.komentar({ kljuc: x.kljuc, ime: x.ime, avatar: x.avatar }, 'ABC'[izbor]);
      }, 3000 + Math.random() * Math.max(2000, ms * 0.6));
      this.tajmeri.add(t);
    }
    for (let i = 0; i < 10; i++) {
      const t = setTimeout(() => {
        this.tajmeri.delete(t);
        if (this.igra.duel !== d) return;
        this.komentar(this.nasumicanIgrac(), Math.random() < 0.55 ? '1' : '2');
      }, 1000 + Math.random() * Math.max(2000, ms * 0.8));
      this.tajmeri.add(t);
    }
  }

  _ponavljaj(fn, ms) {
    const t = setInterval(fn, ms);
    this.tajmeri.add(t);
  }

  _naStanje() {
    if (!this.radi) return;
    const s = this.igra.stanje();
    if (s.faza === 'duel' && this.igra.duel && this.poslednjiDuel !== this.igra.duel) return this._duel(this.igra.duel, s.preostaloMs);
    if (s.faza !== 'pitanje' || !s.pitanje) return;
    const kljucPitanja = `${s.runda}-${s.pitanjeURundi}-${s.pitanje.tekst}`;
    if (kljucPitanja === this.poslednjePitanje) return;
    this.poslednjePitanje = kljucPitanja;
    const tacan = this.igra.trenutno.tacan;
    const slova = ['A', 'B', 'C'];
    const igraci = [...IMENA].sort(() => Math.random() - 0.5).slice(0, 5 + Math.floor(Math.random() * 8));
    const vrsta = this.igra.trenutno.vrsta;
    if (vrsta === 'broj') return this._procenjuj(igraci, s.preostaloMs);
    if (vrsta && vrsta !== 'tn' && vrsta !== 'abc') return this._pogadjaj(igraci, s.preostaloMs);
    const tn = vrsta === 'tn';
    for (const ime of igraci) {
      const kasnjenje = 1500 + Math.random() * (s.preostaloMs - 2000);
      const t = setTimeout(() => {
        this.tajmeri.delete(t);
        const pogodi = Math.random() < 0.65;
        if (tn) {
          const izbor = pogodi ? tacan : 1 - tacan;
          this.komentar(this.nasumicanIgrac(ime), Math.random() < 0.7 ? ['T', 'N'][izbor] : ['tačno', 'netačno'][izbor]);
          return;
        }
        const izbor = pogodi ? tacan : (tacan + 1 + Math.floor(Math.random() * 2)) % 3;
        const tekst = Math.random() < 0.8 ? slova[izbor] : this.igra.trenutno?.opcije[izbor] ?? slova[izbor];
        this.komentar(this.nasumicanIgrac(ime), tekst);
      }, Math.max(300, kasnjenje));
      this.tajmeri.add(t);
    }
  }
}
