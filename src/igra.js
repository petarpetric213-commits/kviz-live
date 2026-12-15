// Logika kviza: faze, odbrojavanje, bodovanje, bonusi i tabela.
//
// Faze:  cekanje -> pitanje -> rezultat -> pitanje -> ... -> krajRunde -> pitanje ...
// Svaka promena se javlja događajem "stanje"; govor događajem "govor"; kratke poruke "obavestenje".
import { EventEmitter } from 'node:events';
import { prepoznajOdgovor, normalizuj, imeZaGovor } from './tekst.js';
import { pogodioRec, otkriveno, maska, brojIzKomentara } from './igre.js';
import { TIMOVI, TIM, timIzKomentara } from './timovi.js';
import * as R from './recenice.js';

const SLOVA = ['A', 'B', 'C', 'D'];
// igre u kojima se piše cela reč
const POGADJANJE = new Set(['rec', 'drzava', 'emoji', 'brzi']);
const MAX_DZOKERA = 2;
export const VRSTE_RUNDI = ['abc', 'reci', 'zabava', 'mesano'];
const ZABAVA = ['tn', 'broj', 'brzi', 'emoji'];

/** Tačno ili netačno: vraća 0 (tačno), 1 (netačno) ili -1. */
export function prepoznajTN(tekst) {
  const n = normalizuj(tekst);
  if (!n || n.split(' ').length > 2) return -1;
  const prva = n.split(' ')[0];
  if (/^(t|tacno|tacan|da|istina|true|yes|tacnooo+)$/.test(prva)) return 0;
  if (/^(n|netacno|netacan|ne|laz|false|no|neee+)$/.test(prva)) return 1;
  return -1;
}
// teža pitanja nose više poena
export const TEZINA_MNOZILAC = { 1: 1, 2: 1.5, 3: 2 };
const PRAVI_SAT = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (t) => clearTimeout(t),
};

export function poeniZaMesto(mesto, config) {
  // mesto: 1 = prvi tačan
  return Math.max(config.poeniMinimum, config.poeniZaPrvog - (mesto - 1) * config.poeniKorak);
}

export class Igra extends EventEmitter {
  constructor({ config, banka, igre = null, sat = PRAVI_SAT }) {
    super();
    this.config = config;
    this.banka = banka;
    this.igre = igre; // Pogodi reč / Pogodi državu (može i bez njih)
    this.timovi = new Map(); // id -> { ukupno, runda, clanova }
    this.sat = sat;
    this.igraci = new Map();
    this.pitanjaGledalaca = []; // odobrena pitanja gledalaca (idu pre banke)
    this.oznake = null; // (kljuc) => { dani, titula } – dolasci zaredom i titula (lojalnost.js)
    this.cekajGlas = false; // server uključi kad je glas uključen
    this.resetujSve();
  }

  // ------------------------------------------------------------------ upravljanje

  resetujSve() {
    this._otkaziTajmer();
    this._zakaziZatvaranjeGlasanja(null, 0);
    this.faza = 'cekanje';
    this.pauzirano = false;
    this.preostaloPrePauze = 0;
    this.runda = 1;
    this.pitanjeURundi = 0;
    this.ukupnoPitanja = 0;
    this.trenutno = null;
    this.pripremljeno = null;
    this.brojacFaza = (this.brojacFaza || 0) + 1; // stari "kreni" posle reseta ne važi
    this.cekaGlasSekundi = null;
    this.pobedniciRunde = [];
    this.poslednjiPobednikRunde = null;
    this.coinaZaCilj = 0; // coini skupljeni za trenutni cilj
    this.zapratili = new Set(); // ko je zapratio ove večeri (svako se broji jednom)
    this.dostignutoCiljeva = 0;
    this.zlatnoSeme = Math.floor(Math.random() * 1000);
    this.glasanje = null; // { opcije, glasovi, glasali } dok traje glasanje za oblast
    this.oblastRunde = null; // izglasana oblast za ovu rundu
    this.krajFaze = 0;
    this.trajanjeFaze = 0;
    this.igraci.clear();
    this.timovi.clear();
    this.poslednjiTimRunde = null;
    this.brojacIgara = 0;
    this._otkaziTik();
    this._javi();
  }

  /** Pokreće kviz (ili nastavlja ako je pauziran). */
  start() {
    if (this.pauzirano) return this.nastavi();
    if (this.faza !== 'cekanje') return;
    // kratko čekanje da se dobrodošlica izgovori, pa prvo pitanje
    this._fazaSaGovorom(R.dobrodoslica(this.config, this._finale()), 'uvod', 12);
    this._pripremiSledece();
  }

  pauziraj(tiho = false) {
    if (this.pauzirano || this.faza === 'cekanje') return;
    this.pauzirano = true;
    this.preostaloPrePauze = this.cekaGlasSekundi != null
      ? this.cekaGlasSekundi * 1000 // sat još nije ni krenuo (čekao se glas)
      : Math.max(0, this.krajFaze - this.sat.now());
    this.cekaGlasSekundi = null;
    this._otkaziTajmer();
    this._otkaziTik();
    this._zakaziZatvaranjeGlasanja(null, 0);
    if (!tiho) this.emit('govor', { tekst: R.pauza(), prioritet: 'visok', prekini: true });
    this._javi();
  }

  nastavi() {
    if (!this.pauzirano) return;
    this.pauzirano = false;
    this.krajFaze = this.sat.now() + this.preostaloPrePauze;
    this._zakaziKrajFaze(this.preostaloPrePauze);
    this._zakaziZatvaranjeGlasanja(this.faza, this.preostaloPrePauze);
    this._zakaziTik();
    this._javi();
  }

  /** Odmah završava trenutnu fazu (npr. preskoči čekanje ili zatvori pitanje ranije). */
  dalje() {
    if (this.faza === 'cekanje') return this.start();
    if (this.pauzirano) { this.pauzirano = false; }
    this._otkaziTajmer();
    if (this.faza === 'pitanje' && this.trenutno) this.trenutno.zatvara = true; // bez čekanja zakasnelih
    this._zavrsiFazu();
  }

  /** Izbacuje trenutno pitanje bez bodovanja i postavlja novo. */
  preskociPitanje() {
    if (this.faza !== 'pitanje') return;
    this.pauzirano = false;
    this._otkaziTajmer();
    this.pitanjeURundi = Math.max(0, this.pitanjeURundi - 1);
    this.ukupnoPitanja = Math.max(0, this.ukupnoPitanja - 1);
    this.emit('obavestenje', { tip: 'info', tekst: 'Pitanje preskočeno' });
    this._novoPitanje();
  }

  /** Novo pitanje umesto već izabranog (pripremljenog) – dugme "Promešaj pitanja". */
  promesajPitanja() {
    if (this.pripremljeno) {
      this._vratiUBanku(this.pripremljeno.p);
      this.pripremljeno = null;
      if (this.faza === 'uvod' || this.faza === 'rezultat') this._pripremiSledece();
    }
    this.emit('obavestenje', { tip: 'info', tekst: 'Pitanja promešana' });
    this._javi();
  }

  resetujPoene() {
    for (const ig of this.igraci.values()) { ig.ukupno = 0; ig.runda = 0; ig.tacnih = 0; }
    this.igraci.clear();
    this.timovi.clear();
    this.pobedniciRunde = [];
    this._javi();
  }

  // ------------------------------------------------------------------ događaji sa TikTok-a

  /** korisnik: { kljuc, ime, avatar } */
  /** Vraća true ako je komentar bio odgovor na pitanje (tada Sova ne "ćaska" o njemu). */
  komentar(korisnik, tekst) {
    if (this.glasanje && this.faza === 'krajRunde' && !this.pauzirano && korisnik?.kljuc) {
      const m = /^\s*([123])\s*[.!]*\s*$/.exec(String(tekst ?? ''));
      if (!m) return false;
      const g = this.glasanje;
      if (g.zatvoreno) return true;
      const izbor = Number(m[1]) - 1;
      const pre = g.glasali.get(korisnik.kljuc);
      if (pre === izbor) return true;
      if (pre !== undefined) g.glasovi[pre]--; // predomislio se
      g.glasali.set(korisnik.kljuc, izbor);
      g.glasovi[izbor]++;
      this._javi();
      return true;
    }
    if (!korisnik?.kljuc) return false;
    if (this.faza === 'duel' && this.duel && !this.pauzirano) return this._duelKomentar(korisnik, tekst);
    const t = this.trenutno;
    const pitanjeTraje = this.faza === 'pitanje' && !this.pauzirano && t;
    if (pitanjeTraje && POGADJANJE.has(t.vrsta)) {
      if (this._pogadjanje(korisnik, tekst)) return true;
    }
    if (pitanjeTraje && t.vrsta === 'broj') {
      if (this._procena(korisnik, tekst)) return true;
    }
    // ulazak u tim (ne dok se pogađa država – tada je ime zemlje odgovor)
    if (this.config.timovi && !(pitanjeTraje && t.vrsta === 'drzava')) {
      const tim = timIzKomentara(tekst);
      if (tim) { this._uTim(korisnik, tim); return true; }
    }
    if (!pitanjeTraje || (t.vrsta && t.vrsta !== 'tn')) return false;
    const izbor = t.vrsta === 'tn' ? prepoznajTN(tekst) : prepoznajOdgovor(tekst, t.opcije);
    if (izbor < 0) return false;
    if (t.odgovorili.has(korisnik.kljuc)) return true; // važi samo prvi odgovor

    t.odgovorili.add(korisnik.kljuc);
    t.brojOdgovora[izbor]++;
    const ig = this._igrac(korisnik);
    if (izbor !== t.tacan) { this._javi(); return true; }

    this._tacno(ig, t);
    this._javi();
    return true;
  }

  /** Upisuje tačan odgovor: poeni igraču i njegovom timu. */
  _tacno(ig, t) {
    const mesto = t.tacni.length + 1;
    const dzoker = t.dzokeri?.has(ig.kljuc) ? 2 : 1;
    const poeni = Math.round(poeniZaMesto(mesto, this.config) * (t.mnozilac || 1) * dzoker);
    ig.ukupno += poeni;
    ig.runda += poeni;
    ig.tacnih += 1;
    if (ig.tim) {
      const tim = this._tim(ig.tim);
      tim.ukupno += poeni;
      tim.runda += poeni;
    }
    t.tacni.push({
      kljuc: ig.kljuc, ime: ig.ime, avatar: ig.avatar, poeni, mesto, tim: ig.tim || null,
      sekundi: Math.max(0, (this.sat.now() - t.pocetak) / 1000),
    });
    return poeni;
  }

  /** Pogodi broj: važi prva procena svake osobe; poeni se dele na kraju (najbliži dobija najviše). */
  _procena(korisnik, tekst) {
    const t = this.trenutno;
    const n = brojIzKomentara(tekst);
    if (n === null) return false;
    if (t.odgovorili.has(korisnik.kljuc)) return true;
    t.odgovorili.add(korisnik.kljuc);
    const ig = this._igrac(korisnik);
    (t.procene ||= []).push({ kljuc: ig.kljuc, broj: n, vreme: this.sat.now() });
    if (t.odgovorili.size % 3 === 1) this._javi();
    return true;
  }

  /** Pogodi broj – kraj: rang po udaljenosti od tačnog broja, prvih 5 dobija poene. */
  _bodujProcene(t) {
    const lista = (t.procene || [])
      .map((x) => ({ ...x, razlika: Math.abs(x.broj - t.odgovor) }))
      .sort((a, b) => a.razlika - b.razlika || a.vreme - b.vreme)
      .slice(0, 5);
    for (const x of lista) {
      const ig = this.igraci.get(x.kljuc);
      if (!ig) continue;
      this._tacno(ig, t);
      t.tacni[t.tacni.length - 1].procena = x.broj;
    }
    return lista;
  }

  /** Pogodi reč / državu: piše se cela reč, može više puta dok ne pogodi. */
  _pogadjanje(korisnik, tekst) {
    const t = this.trenutno;
    if (t.odgovorili.has(korisnik.kljuc)) {
      // već pogodio – ponovljena tačna reč se samo "proguta" (ne ide u ćaskanje)
      return pogodioRec(tekst, t.odgovori);
    }
    const n = normalizuj(tekst);
    if (!n || n.split(' ').length > 4) return false;
    t.pokusaja = (t.pokusaja || 0) + 1;
    if (!pogodioRec(tekst, t.odgovori)) {
      if (t.pokusaja % 5 === 1) this._javi();
      return false;
    }
    t.odgovorili.add(korisnik.kljuc);
    const ig = this._igrac(korisnik);
    const prvi = t.tacni.length === 0;
    const poeni = this._tacno(ig, t);
    if (prvi) {
      // posle prvog pogotka otkrivanje staje, a ostali imaju još malo vremena
      t.zamrznuto = true;
      const ostaje = Math.max(3, Number(this.config.vremePosleTacnog) || 8);
      if (this.cekaGlasSekundi != null) this.cekaGlasSekundi = Math.min(this.cekaGlasSekundi, ostaje);
      else if (this.krajFaze - this.sat.now() > ostaje * 1000) {
        this.krajFaze = this.sat.now() + ostaje * 1000;
        this.trajanjeFaze = ostaje;
        this._zakaziKrajFaze(ostaje * 1000);
      }
      let rec = R.pogodioPrvi(ig.ime, poeni, ostaje);
      if (this.config.bezobraznaSova && Math.random() < 0.4) rec = `${R.zacinPogodak(ig.ime)} ${rec}`;
      this.emit('govor', { tekst: rec, prioritet: 'visok' });
      this.emit('obavestenje', { tip: 'pogodio', ime: ig.ime, avatar: ig.avatar, poeni });
    }
    this._javi();
    return true;
  }

  _tim(id) {
    let t = this.timovi.get(id);
    if (!t) { t = { ukupno: 0, runda: 0, clanova: 0 }; this.timovi.set(id, t); }
    return t;
  }

  /** Gledalac bira tim. Promena tima je dozvoljena najviše jednom u 10 minuta. */
  _uTim(korisnik, id) {
    const ig = this._igrac(korisnik);
    if (ig.tim === id) return;
    const sada = this.sat.now();
    if (ig.tim && ig.timOd && sada - ig.timOd < 10 * 60_000) return;
    if (ig.tim) this._tim(ig.tim).clanova = Math.max(0, this._tim(ig.tim).clanova - 1);
    ig.tim = id;
    ig.timOd = sada;
    this._tim(id).clanova += 1;
    this.emit('tim', { ime: ig.ime, tim: id, clanova: this._tim(id).clanova });
    this.emit('obavestenje', { tip: 'tim', ime: ig.ime, avatar: ig.avatar, tim: id, timIme: TIM[id].ime });
    this._javi();
  }

  /** Tabela timova (samo timovi koji imaju članove ili poene). */
  tabelaTimova(polje = 'ukupno') {
    return TIMOVI
      .map((d) => ({ id: d.id, ime: d.ime, kratko: d.kratko, boja: d.boja, ...(this.timovi.get(d.id) || { ukupno: 0, runda: 0, clanova: 0 }) }))
      .filter((x) => x.clanova > 0 || x.ukupno > 0)
      .sort((a, b) => b[polje] - a[polje] || b.clanova - a.clanova);
  }

  // Pokloni i deljenje NE donose poene (pravila TikTok-a): pokloni dobijaju samo zahvalnicu i slavlje.
  // Tapkanje donosi malo poena (TAPKANJA_ZA_POEN, sa granicom po rundi) i puni zajednički cilj
  // „tapkajte za sve“: kad se napuni, sledeće pitanje je duplo za SVE.

  /** Tapkanje (lajkovi). */
  tapkanje(korisnik, broj) {
    if (!korisnik?.kljuc || !(broj > 0)) return;
    const ig = this._igrac(korisnik);
    ig.tapkanja += broj;
    let promena = false;
    if (this.faza !== 'cekanje' && !this.pauzirano) {
      const n = Number(this.config.tapkanjaZaPoen) || 0;
      if (n > 0) {
        ig.tapOstatak = (ig.tapOstatak || 0) + broj;
        let p = Math.floor(ig.tapOstatak / n);
        ig.tapOstatak -= p * n;
        const max = Number(this.config.tapkanjePoenaPoRundi) || 0;
        if (max > 0) p = Math.min(p, Math.max(0, max - (ig.tapRunda || 0)));
        if (p > 0) {
          ig.ukupno += p; ig.runda += p; ig.tapRunda = (ig.tapRunda || 0) + p;
          if (ig.tim) { const tim = this._tim(ig.tim); tim.ukupno += p; tim.runda += p; }
          promena = true;
        }
      }
      const cilj = Number(this.config.tapkanjeZaSve) || 0;
      if (cilj > 0 && !this.duploZaSve) {
        this.tapZaSve = (this.tapZaSve || 0) + broj;
        promena = true;
        if (this.tapZaSve >= cilj) {
          this.tapZaSve = 0;
          this.duploZaSve = true;
          this.emit('obavestenje', { tip: 'tapSvi', cilj });
          this.emit('govor', { tekst: R.tapZaSve(cilj), prioritet: 'zahvalnica' });
        }
      }
    }
    if (promena) this._javi();
    // ekran: Sova uradi nešto smešno na tapkanje (najviše jednom u 4 s)
    this.tapkanjaZaEkran = (this.tapkanjaZaEkran || 0) + broj;
    const sad = this.sat.now();
    if (this.tapkanjaZaEkran >= 15 && sad - (this.poslednjiTapEkran || 0) >= 4000) {
      this.emit('obavestenje', { tip: 'tap', broj: this.tapkanjaZaEkran });
      this.tapkanjaZaEkran = 0;
      this.poslednjiTapEkran = sad;
    }
  }

  /** Poklon: coins = ukupna vrednost (cena × količina). Bez poena – samo hvala i zajednički cilj. */
  poklon(korisnik, imePoklona, coins) {
    if (!korisnik?.kljuc || !(coins > 0)) return 0;
    const ig = this._igrac(korisnik);
    const pre = this.podrzavalac();
    ig.coins = (ig.coins || 0) + coins;
    const posle = this.podrzavalac();
    // novi podržavalac večeri (najviše coina): slika gore na ekranu i Sova mu zahvali
    if (posle && posle.kljuc === ig.kljuc && pre?.kljuc !== ig.kljuc) {
      this.emit('obavestenje', { tip: 'podrzavalac', ime: ig.ime, avatar: ig.avatar, coins: ig.coins });
      this.emit('govor', { tekst: R.noviPodrzavalac(ig.ime, Boolean(pre)), prioritet: 'zahvalnica' });
    }
    this.emit('obavestenje', { tip: 'poklon', ime: ig.ime, avatar: ig.avatar, poklon: imePoklona, coins });
    this.emit('poklon', { ime: ig.ime, poklon: imePoklona, coins });
    this._dodajZaCilj(coins);
    this._javi();
    return 0;
  }

  /** Podržavalac večeri: ko je ove večeri poslao najviše coina (samo zahvalnica, bez poena). */
  podrzavalac() {
    let naj = null;
    for (const i of this.igraci.values()) {
      if ((i.coins || 0) > 0 && (!naj || i.coins > naj.coins)) naj = i;
    }
    return naj ? { kljuc: naj.kljuc, ime: naj.ime, avatar: naj.avatar, coins: naj.coins } : null;
  }

  /** Praćenje (follow): obaveštenje na ekranu i hvala (bez poena). Vraća true ako je nov pratilac. */
  pracenje(korisnik) {
    if (!korisnik?.kljuc || this.zapratili.has(korisnik.kljuc)) return false;
    this.zapratili.add(korisnik.kljuc);
    const ig = this._igrac(korisnik);
    this.emit('obavestenje', { tip: 'pracenje', ime: ig.ime, avatar: ig.avatar });
    this.emit('pracenje', { ime: ig.ime });
    this._javi();
    return true;
  }

  /** Deljenje (share): bez poena. */
  deljenje() {
    return 0;
  }

  // ------------------------------------------------------------------ stanje za ekran

  tabela(polje = 'ukupno', n = 10) {
    return [...this.igraci.values()]
      .filter((i) => i[polje] > 0)
      .sort((a, b) => b[polje] - a[polje] || a.redosled - b.redosled)
      .slice(0, n)
      .map((i) => ({ ime: i.ime, avatar: i.avatar, poeni: i[polje], tacnih: i.tacnih, dzokera: i.dzokera || 0, ...(this.oznake?.(i.kljuc) || {}) }));
  }

  stanje() {
    const t = this.trenutno;
    const sada = this.sat.now();
    const prikaziTacan = this.faza === 'rezultat' || this.faza === 'krajRunde';
    return {
      faza: this.faza,
      pauzirano: this.pauzirano,
      preostaloMs: this.pauzirano ? this.preostaloPrePauze : Math.max(0, this.krajFaze - sada),
      trajanjeMs: this.trajanjeFaze * 1000,
      runda: this.runda,
      pitanjeURundi: this.pitanjeURundi,
      pitanjaPoRundi: this.config.pitanjaPoRundi,
      ukupnoPitanja: this.ukupnoPitanja,
      pitanje: t && this.faza !== 'cekanje' && this.faza !== 'uvod'
        ? {
          vrsta: t.vrsta || 'abc',
          zatvara: Boolean(t.zatvara) && this.faza === 'pitanje',
          ...(POGADJANJE.has(t.vrsta) ? this._prikazIgre(t, prikaziTacan) : {}),
          ...(t.vrsta === 'tn' ? { predlog: t.predlog, pravi: prikaziTacan ? t.pravi : null } : {}),
          ...(t.vrsta === 'broj' ? { odgovor: prikaziTacan ? t.odgovor : null, jedinica: t.jedinica } : {}),
          tekst: t.tekst,
          opcije: t.opcije,
          kategorija: t.kategorija,
          tacan: prikaziTacan ? t.tacan : null,
          brojOdgovora: t.brojOdgovora,
          ukupnoOdgovora: POGADJANJE.has(t.vrsta) ? (t.pokusaja || 0) : t.odgovorili.size,
          tacni: t.tacni.slice(0, 5),
          brojTacnih: t.tacni.length,
          mnozilac: t.mnozilac || 1,
          posebno: t.posebno || 1,
          duploZaSve: Boolean(t.duploZaSve),
          autor: t.autor || null,
          tezina: t.tezina || 1,
          zanimljivost: prikaziTacan ? t.zanimljivost || null : null,
        }
        : null,
      // na ekranu je tabela runde (posle svake runde kreće od nule)
      tabela: this.tabela('runda', 10),
      tabelaUkupno: this.tabela('ukupno', 10),
      tabelaRunde: this.tabela('runda', 3),
      pobedniciVeceri: this.pobedniciRunde.slice(-4),
      novihPratilaca: this.zapratili.size,
      duel: this._stanjeDuela(),
      finale: this._finale(),
      podrzavalac: (({ kljuc, ...pv } = {}) => (pv.ime ? pv : null))(this.podrzavalac() || undefined),
      tapkanje: {
        zaPoen: Number(this.config.tapkanjaZaPoen) || 0,
        zaSve: Number(this.config.tapkanjeZaSve) > 0
          ? { skupljeno: this.tapZaSve || 0, cilj: Number(this.config.tapkanjeZaSve), spremno: Boolean(this.duploZaSve) }
          : null,
      },
      cilj: this.config.ciljCoina > 0
        ? { skupljeno: this.coinaZaCilj, cilj: this.config.ciljCoina, dostignuto: this.dostignutoCiljeva }
        : null,
      pobednikRunde: this.faza === 'krajRunde' ? this.poslednjiPobednikRunde : null,
      glasanje: this.glasanje && this.faza === 'krajRunde'
        ? { opcije: this.glasanje.opcije, glasovi: this.glasanje.glasovi, ukupno: this.glasanje.glasali.size, pobednik: this.glasanje.pobednik || null }
        : null,
      oblastRunde: this.oblastRunde,
      tipRunde: this._tipRunde(this.runda),
      timovi: this.config.timovi ? this.tabelaTimova('ukupno') : null,
      timRunde: this.faza === 'krajRunde' ? this.poslednjiTimRunde : null,
      brojIgraca: this.igraci.size,
      podesavanja: {
        nazivKviza: this.config.nazivKviza,
        imeVoditelja: this.config.imeVoditelja,
        poeniZaPrvog: this.config.poeniZaPrvog,
        poeniKorak: this.config.poeniKorak,
        vlasnik: this.config.tiktokKorisnik || '',
        igre: Boolean(this.igre && this.config.igraNaSvakih > 0),
      },
      preostaloPitanjaUBanci: this.banka.preostalo,
      ukupnoPitanjaUBanci: this.banka.ukupno,
    };
  }

  // ------------------------------------------------------------------ zaštita od pada

  /** Sve što treba da preživi pad programa (poeni, runda, pobednici, cilj). */
  zaCuvanje() {
    return {
      vreme: this.sat.now(),
      runda: this.runda,
      ukupnoPitanja: this.ukupnoPitanja,
      pobedniciRunde: this.pobedniciRunde,
      coinaZaCilj: this.coinaZaCilj,
      dostignutoCiljeva: this.dostignutoCiljeva,
      timovi: Object.fromEntries(this.timovi),
      igraci: [...this.igraci.values()].map((ig) => ({ ...ig, poslednjeDeljenje: null })),
    };
  }

  /** Vraća sačuvano stanje (posle pada). Igra čeka start, ali poeni i runda ostaju. */
  vrati(d) {
    if (!d || !Array.isArray(d.igraci)) return false;
    this.runda = Math.max(1, Number(d.runda) || 1);
    this.ukupnoPitanja = Number(d.ukupnoPitanja) || 0;
    this.pobedniciRunde = Array.isArray(d.pobedniciRunde) ? d.pobedniciRunde : [];
    this.coinaZaCilj = Number(d.coinaZaCilj) || 0;
    this.dostignutoCiljeva = Number(d.dostignutoCiljeva) || 0;
    this.igraci.clear();
    for (const ig of d.igraci) if (ig?.kljuc) this.igraci.set(ig.kljuc, ig);
    this.timovi.clear();
    for (const [id, x] of Object.entries(d.timovi || {})) {
      if (TIM[id] && x) this.timovi.set(id, { ukupno: Number(x.ukupno) || 0, runda: 0, clanova: Number(x.clanova) || 0 });
    }
    this._javi();
    return true;
  }

  // ------------------------------------------------------------------ unutrašnje

  _igrac(k) {
    let ig = this.igraci.get(k.kljuc);
    if (!ig) {
      ig = {
        kljuc: k.kljuc, ime: k.ime || k.kljuc, avatar: k.avatar || null,
        ukupno: 0, runda: 0, tacnih: 0, tapkanja: 0, coins: 0,
        poslednjeDeljenje: null,
        redosled: this.igraci.size,
      };
      this.igraci.set(k.kljuc, ig);
    } else {
      if (k.ime) ig.ime = k.ime;
      if (k.avatar) ig.avatar = k.avatar;
    }
    return ig;
  }

  /**
   * Prelazak u fazu koju Sova najavljuje. Kad je glas uključen (cekajGlas), sat faze
   * kreće tek kad glas bude spreman (server pozove kreni) – tekst, sat i glas idu zajedno.
   * Ako glas ne stigne, faza ipak teče (rezerva od 10 s).
   */
  _fazaSaGovorom(tekst, faza, sekundi) {
    const token = ++this.brojacFaza;
    this._postaviFazu(faza, this.cekajGlas ? sekundi + 10 : sekundi);
    let pokrenuto = !this.cekajGlas;
    this.cekaGlasSekundi = pokrenuto ? null : sekundi;
    const kreni = (trajanjeGlasa = 0) => {
      if (pokrenuto || token !== this.brojacFaza || this.pauzirano || this.faza !== faza) return;
      pokrenuto = true;
      let s = this.cekaGlasSekundi ?? sekundi;
      // faza ne sme da prekine Sovu usred rečenice; posle čitanja pitanja ostaje bar 5 s za odgovor
      if (trajanjeGlasa > 0) s = Math.max(s, Math.ceil(trajanjeGlasa) + (faza === 'pitanje' || faza === 'duel' ? 5 : 1));
      this.cekaGlasSekundi = null;
      this._postaviFazu(faza, s);
    };
    this.emit('govor', { tekst, prioritet: 'visok', prekini: true, kreni });
  }

  /** Niz tačnih zaredom: svaki 3., 6., 9.… tačan za redom donosi bonus. Vraća najduži novi niz. */
  _obradiNizove(t) {
    const tacni = new Set(t.tacni.map((x) => x.kljuc));
    const bonus = Math.max(1, Math.round(this.config.poeniZaPrvog / 2));
    let najbolji = null;
    for (const ig of this.igraci.values()) {
      if (!tacni.has(ig.kljuc)) { ig.niz = 0; continue; }
      ig.niz = (ig.niz || 0) + 1;
      if (ig.niz % 3 !== 0) continue;
      ig.ukupno += bonus;
      ig.runda += bonus;
      if ((ig.dzokera || 0) < MAX_DZOKERA) { ig.dzokera = (ig.dzokera || 0) + 1; ig.noviDzoker = true; }
      this.emit('obavestenje', { tip: 'niz', ime: ig.ime, avatar: ig.avatar, poeni: bonus, niz: ig.niz });
      if (!najbolji || ig.niz > najbolji.broj) najbolji = { ime: ig.ime, broj: ig.niz, bonus };
    }
    return najbolji;
  }

  _dodajZaCilj(coins) {
    const cilj = this.config.ciljCoina;
    if (!(cilj > 0)) return;
    this.coinaZaCilj += coins;
    if (this.coinaZaCilj < cilj) return;
    // cilj dostignut (višak ide u sledeći cilj)
    this.coinaZaCilj -= cilj;
    if (this.coinaZaCilj >= cilj) this.coinaZaCilj = cilj - 1;
    this.dostignutoCiljeva += 1;
    this.emit('obavestenje', { tip: 'cilj', cilj, broj: this.dostignutoCiljeva });
    this.emit('govor', { tekst: R.ciljDostignut(cilj), prioritet: 'zahvalnica' });
  }


  _postaviFazu(faza, sekundi) {
    this._zakaziZatvaranjeGlasanja(faza, sekundi * 1000);
    this.faza = faza;
    this.trajanjeFaze = sekundi;
    this.krajFaze = this.sat.now() + sekundi * 1000;
    this._zakaziKrajFaze(sekundi * 1000);
    this._zakaziTik();
    this._javi();
  }

  // ---- otkrivanje slova i tragova (Pogodi reč / državu): provera svake sekunde

  _zakaziTik() {
    this._otkaziTik();
    if (this.faza !== 'pitanje' || this.pauzirano || !POGADJANJE.has(this.trenutno?.vrsta)) return;
    this._tikTajmer = this.sat.setTimeout(() => { this._tikTajmer = null; this._tik(); }, 1000);
  }

  _otkaziTik() {
    if (this._tikTajmer) { this.sat.clearTimeout(this._tikTajmer); this._tikTajmer = null; }
  }

  _tik() {
    const t = this.trenutno;
    if (this.faza !== 'pitanje' || this.pauzirano || !POGADJANJE.has(t?.vrsta)) return;
    if (!t.zamrznuto && this.cekaGlasSekundi == null && this.trajanjeFaze > 0) {
      const napredak = 1 - (this.krajFaze - this.sat.now()) / (this.trajanjeFaze * 1000);
      const o = otkriveno(t, napredak);
      const noviTrag = o.tragova > t.otkriveno.tragova;
      if (noviTrag || o.slova > t.otkriveno.slova) {
        t.otkriveno = { tragova: Math.max(o.tragova, t.otkriveno.tragova), slova: Math.max(o.slova, t.otkriveno.slova) };
        if (noviTrag) this.emit('govor', { tekst: R.noviTrag(t.tragovi[t.otkriveno.tragova - 1], t.otkriveno.tragova), prioritet: 'visok' });
        this._javi();
      }
    }
    this._zakaziTik();
  }

  _prikazIgre(t, prikaziTacan) {
    const slova = prikaziTacan ? t.redOtkrivanja.length : t.otkriveno.slova;
    return {
      maska: maska(t, slova),
      tragovi: t.tragovi.slice(0, prikaziTacan ? t.tragovi.length : t.otkriveno.tragova),
      ukupnoTragova: t.tragovi.length,
      odgovor: prikaziTacan ? t.odgovor : null,
    };
  }

  _zakaziKrajFaze(ms) {
    this._otkaziTajmer();
    this.tajmer = this.sat.setTimeout(() => { this.tajmer = null; this._zavrsiFazu(); }, ms);
  }

  /** Glasanje se zatvara ~7 s pre kraja pauze, da bi glas za prvo pitanje nove runde stigao da se napravi. */
  _zakaziZatvaranjeGlasanja(faza, ms) {
    if (this._glasTajmer) { this.sat.clearTimeout(this._glasTajmer); this._glasTajmer = null; }
    if (faza !== 'krajRunde' || !this.glasanje || this.glasanje.zatvoreno || ms <= 8000) return;
    this._glasTajmer = this.sat.setTimeout(() => { this._glasTajmer = null; this._zatvoriGlasanje(); }, ms - 7000);
  }

  _zatvoriGlasanje() {
    const g = this.glasanje;
    if (!g || g.zatvoreno || this.faza !== 'krajRunde') return;
    g.zatvoreno = true;
    const max = Math.max(...g.glasovi);
    const najbolje = g.opcije.filter((_, i) => g.glasovi[i] === max);
    g.pobednik = najbolje[Math.floor(Math.random() * najbolje.length)];
    g.najava = R.pobedilaOblast(g.pobednik, max);
    g.max = max;
    try {
      const p = this.banka.sledece({ kategorija: g.pobednik });  // prvo pitanje runde je uvek A/B/C
      const tekst = R.pitanje(1, p.tekst, p.opcije, this._poslednje(1), false);
      this.pripremljeno = { p, br: 1, tekst, poslednje: this._poslednje(1), zlatno: false };
      this.emit('pripremi', `${g.najava} ${tekst}`);
    } catch { this.pripremljeno = null; }
    this._javi();
  }

  _otkaziTajmer() {
    if (this.tajmer) { this.sat.clearTimeout(this.tajmer); this.tajmer = null; }
  }

  _zavrsiFazu() {
    switch (this.faza) {
      case 'uvod': return this._novoPitanje();
      case 'pitanje': {
        // TikTok live kasni nekoliko sekundi: gledaoci vide pitanje kasnije, pa im se
        // posle isteka sata odgovori primaju još malo ("brojim poslednje odgovore")
        const k = Number(this.config.kasnjenjeStreama) || 0;
        const t = this.trenutno;
        if (t && !t.zatvara && k > 0) {
          t.zatvara = true;
          this.krajFaze = this.sat.now() + k * 1000;
          this._zakaziKrajFaze(k * 1000);
          this._javi();
          return undefined;
        }
        return this._otkrijOdgovor();
      }
      case 'rezultat':
        if (this.pitanjeURundi >= this.config.pitanjaPoRundi) return this._krajRunde();
        return this._novoPitanje();
      case 'krajRunde': {
        const najava = this._zavrsiGlasanje();
        if (this.duelisti) { this.najavaPosleDuela = najava; return this._pocniDuel(); }
        return this._novaRunda(najava);
      }
      case 'duel': return this._zavrsiDuel();
      case 'duelRezultat': return this._novaRunda(this.najavaPosleDuela);
      default:
        return undefined;
    }
  }

  /**
   * Bira sledeće pitanje unapred (dok traje uvod ili bonus vreme), da bi glas
   * bio napravljen pre nego što se pitanje pojavi – tekst i glas tada kreću zajedno.
   */
  _pripremiSledece() {
    try {
      const novaRunda = this.faza === 'rezultat' && this.pitanjeURundi >= this.config.pitanjaPoRundi;
      // posle runde se glasa za oblast – prvo pitanje nove runde se bira tek posle glasanja
      if (novaRunda && this.config.glasanjeZaOblast && this._glasaSeZa(this.runda + 1)) { this.pripremljeno = null; return; }
      const br = novaRunda ? 1 : this.pitanjeURundi + 1;
      const runda = novaRunda ? this.runda + 1 : this.runda;
      const zlatno = br === this._zlatnoBr(runda);
      const p = this._izaberiPitanje(br, novaRunda ? null : this.oblastRunde, runda);
      const tekst = this._tekstPitanja(p, br, zlatno);
      this.pripremljeno = { p, br, tekst, poslednje: this._poslednje(br), zlatno };
      this.emit('pripremi', tekst);
    } catch {
      this.pripremljeno = null;
    }
  }

  /** Na kom mestu u rundi je zlatno pitanje (nikad prvo; 0 = nema ga u kratkim rundama). */
  _zlatnoBr(runda) {
    const n = this.config.pitanjaPoRundi;
    if (n < 3) return 0;
    return 2 + ((runda * 5 + this.zlatnoSeme) % (n - 1));
  }

  /** Redosled rundi iz podešavanja (RUNDE=abc,reci,zabava). */
  _rundeRedom() {
    const lista = String(this.config.runde || 'mesano').split(',').map((x) => x.trim().toLowerCase()).filter((x) => VRSTE_RUNDI.includes(x));
    return lista.length ? lista : ['mesano'];
  }

  _tipRunde(runda) {
    const l = this._rundeRedom();
    const tip = l[(Math.max(1, runda) - 1) % l.length];
    // bez banke igara reči i zabava ne mogu – ide klasika
    return !this.igre && tip !== 'abc' ? 'mesano' : tip;
  }

  /** Glasanje za oblast ima smisla samo pred rundom sa A/B/C pitanjima. */
  _glasaSeZa(runda) {
    const tip = this._tipRunde(runda);
    return tip === 'abc' || tip === 'mesano';
  }

  /**
   * Bira pitanje po vrsti runde:
   *  abc – samo A/B/C; reci – Pogodi reč i Pogodi državu naizmenično;
   *  zabava – Tačno/netačno, Pogodi broj, Brzi prsti, Pogodi iz emodžija;
   *  mesano – A/B/C, a svako N-to pitanje je igra (IGRA_NA_SVAKIH).
   */
  _izaberiPitanje(br, kategorija, runda = this.runda) {
    const tip = this._tipRunde(runda);
    if ((tip === 'abc' || tip === 'mesano') && this.pitanjaGledalaca.length && br > 1) return this.pitanjaGledalaca.shift();
    if (tip === 'reci') {
      const p = this.igre.sledece(br % 2 === 1 ? 'rec' : 'drzava');
      if (p) return p;
    } else if (tip === 'zabava') {
      const v = ZABAVA[(br - 1) % ZABAVA.length];
      if (v === 'tn') return this._tnPitanje(kategorija);
      const p = this.igre.sledece(v);
      if (p) return p;
    } else if (tip === 'mesano') {
      const n = Number(this.config.igraNaSvakih) || 0;
      if (this.igre && n > 0 && br > 1 && br % n === 0) {
        const p = this.igre.sledece();
        if (p) return p;
      }
    }
    return this.banka.sledece({ kategorija });
  }

  /** Tačno ili netačno: A/B/C pitanje + odgovor koji "Sova tvrdi" (pola puta tačan). */
  _tnPitanje(kategorija) {
    const p = this.banka.sledece({ kategorija });
    const tacno = Math.random() < 0.5;
    const pogresni = p.opcije.filter((_, i) => i !== p.tacan);
    const predlog = tacno ? p.opcije[p.tacan] : pogresni[Math.floor(Math.random() * pogresni.length)];
    return {
      ...p, vrsta: 'tn', predlog, pravi: p.opcije[p.tacan], opcije: ['TAČNO', 'NETAČNO'], tacan: tacno ? 0 : 1,
    };
  }

  _vratiUBanku(p) {
    if (p && (!p.vrsta || p.vrsta === 'tn')) this.banka.vrati(p.id);
  }

  _trajanje(p) {
    if (POGADJANJE.has(p.vrsta)) return p.vrsta === 'brzi' ? Math.min(20, this.config.vremeZaRec) : this.config.vremeZaRec;
    if (p.vrsta === 'broj') return this.config.vremeZaOdgovor + 5;
    return this.config.vremeZaOdgovor;
  }

  _tekstPitanja(p, br, zlatno) {
    if (POGADJANJE.has(p.vrsta)) return R.pitanjeIgra(p.vrsta, p.tragovi[0], p.odgovor, zlatno);
    if (p.vrsta === 'tn') return R.pitanjeTN(br, p.tekst, p.predlog, zlatno);
    if (p.vrsta === 'broj') return R.pitanjeBroj(p.tekst, zlatno);
    const tekst = R.pitanje(br, p.tekst, p.opcije, this._poslednje(br), zlatno);
    return p.autor ? `${R.pitanjeOdGledaoca(p.autor)} ${tekst}` : tekst;
  }

  /** Odobreno pitanje gledaoca ulazi u red (ide pre pitanja iz banke). */
  dodajPitanjeGledaoca({ tekst, opcije, tacan = 0, autor }) {
    const red = [0, 1, 2].sort(() => Math.random() - 0.5);
    this.pitanjaGledalaca.push({
      id: `g:${Date.now()}:${Math.random()}`, tekst, autor, opcije: red.map((i) => opcije[i]), tacan: red.indexOf(tacan),
      kategorija: 'Pitanje gledaoca', tezina: 1, zanimljivost: null,
    });
    this._javi();
  }

  /** !dzoker: na ovom pitanju igrač dobija duple poene ako odgovori tačno. Vraća tekst za Sovu (ili null). */
  dzoker(korisnik) {
    const t = this.trenutno;
    const ig = this.igraci.get(korisnik?.kljuc);
    if (!ig) return null;
    if (t?.dzokeri?.has(ig.kljuc)) return null; // već igra na džoker na ovom pitanju
    if (!(ig.dzokera > 0)) return `${imeZaGovor(ig.ime)}, nemaš džoker. Džoker se dobija za tri tačna odgovora zaredom!`;
    if (this.faza !== 'pitanje' || this.pauzirano || !t) return `${imeZaGovor(ig.ime)}, džoker se koristi dok traje pitanje!`;
    t.dzokeri ||= new Set();
    if (t.dzokeri.has(ig.kljuc)) return null;
    if (t.odgovorili?.has(ig.kljuc) || t.tacni.some((x) => x.kljuc === ig.kljuc)) return `${imeZaGovor(ig.ime)}, džoker se koristi PRE odgovora!`;
    ig.dzokera -= 1;
    t.dzokeri.add(ig.kljuc);
    this.emit('obavestenje', { tip: 'dzoker', ime: ig.ime, avatar: ig.avatar });
    this._javi();
    return R.koristiDzoker(ig.ime);
  }

  _poslednje(br) {
    return br === this.config.pitanjaPoRundi && this.config.pitanjaPoRundi > 1;
  }

  /** Zatvara glasanje: oblast sa najviše glasova važi za celu sledeću rundu. Vraća najavu. */
  _zavrsiGlasanje() {
    if (this.glasanje && !this.glasanje.zatvoreno) this._zatvoriGlasanje();
    const g = this.glasanje;
    this.glasanje = null;
    this.oblastRunde = null;
    if (!g?.pobednik) return null;
    this.oblastRunde = g.pobednik;
    this.emit('obavestenje', { tip: 'oblast', oblast: g.pobednik, glasova: g.max });
    return g.najava;
  }

  _novoPitanje(najava = null) {
    const pr = this.pripremljeno;
    this.pripremljeno = null;
    this.pitanjeURundi += 1;
    const p = pr ? pr.p : this._izaberiPitanje(this.pitanjeURundi, this.oblastRunde);
    // nova runda druge vrste – Sova je najavi
    if (this.pitanjeURundi === 1 && this._rundeRedom().length > 1) {
      najava = `${najava ? `${najava} ` : ''}${R.najavaRunde(this._tipRunde(this.runda), this.runda)}`;
    }
    this.ukupnoPitanja += 1;
    const zlatno = this.pitanjeURundi === this._zlatnoBr(this.runda);
    const posebno = zlatno ? 2 : 1;
    const duploZaSve = Boolean(this.duploZaSve);
    this.duploZaSve = false;
    const mnozilac = posebno * (TEZINA_MNOZILAC[p.tezina] || 1) * (this._finale() ? 2 : 1) * (duploZaSve ? 2 : 1);
    this.trenutno = {
      ...p,
      mnozilac,
      duploZaSve,
      posebno,
      pocetak: this.sat.now(),
      odgovorili: new Set(),
      brojOdgovora: p.opcije.map(() => 0),
      tacni: [],
      pokusaja: 0,
      otkriveno: POGADJANJE.has(p.vrsta) ? otkriveno(p, 0) : { tragova: 0, slova: 0 },
      zamrznuto: false,
    };
    // pripremljen tekst važi ako se broj pitanja i "poslednje u rundi" nisu promenili
    const zlatnoUGovoru = zlatno;
    let tekst = pr && pr.br === this.pitanjeURundi && pr.poslednje === this._poslednje(this.pitanjeURundi) && pr.zlatno === zlatnoUGovoru
      ? pr.tekst
      : this._tekstPitanja(p, this.pitanjeURundi, zlatnoUGovoru);
    if (najava) tekst = `${najava} ${tekst}`;
    this._fazaSaGovorom(tekst, 'pitanje', this._trajanje(p));
  }

  _otkrijOdgovor() {
    const t = this.trenutno;
    this._otkaziTik();
    const prvi = t.tacni[0] || null;
    let tekst;
    if (POGADJANJE.has(t.vrsta)) tekst = R.rezultatIgra(t.vrsta, t.odgovor, prvi, t.tacni.length);
    else if (t.vrsta === 'tn') tekst = R.rezultatTN(t.tacan === 0, t.pravi, prvi, t.tacni.length);
    else if (t.vrsta === 'broj') {
      const rang = this._bodujProcene(t);
      tekst = R.rezultatBroj(t.odgovor, t.jedinica, rang[0] ? { ime: this.igraci.get(rang[0].kljuc)?.ime, broj: rang[0].broj, poeni: t.tacni[0]?.poeni } : null, t.odgovorili.size);
    } else tekst = R.rezultat(SLOVA[t.tacan], t.opcije[t.tacan], prvi, t.tacni.length, this.config.poeniZaPrvog);
    if (this.config.bezobraznaSova && !t.tacni.length && Math.random() < 0.7) tekst += ` ${R.zacinNiko()}`;
    const najboljiNiz = this._obradiNizove(t);
    if (najboljiNiz) tekst += ` ${R.niz(najboljiNiz.ime, najboljiNiz.broj, najboljiNiz.bonus)}`;
    const dobiliDzoker = [...this.igraci.values()].filter((ig) => ig.noviDzoker);
    for (const ig of dobiliDzoker) ig.noviDzoker = false;
    if (dobiliDzoker.length) tekst += ` ${R.dobioDzoker(dobiliDzoker.map((ig) => ig.ime))}`;
    this.emit('pitanjeGotovo', {
      tekst: t.tekst, vrsta: t.vrsta || 'abc', kategorija: t.kategorija, autor: t.autor || null,
      odgovora: POGADJANJE.has(t.vrsta) ? (t.pokusaja || 0) : t.odgovorili.size,
      tacnih: t.tacni.length, vreme: this.sat.now(),
    });
    // zanimljivost ide u istu rečenicu (ne može da se izgubi u redu čekanja)
    if (t.zanimljivost && !najboljiNiz && Math.random() < 0.75) {
      tekst += ` ${R.zanimljivost(t.zanimljivost)}`;
    }
    this._fazaSaGovorom(tekst, 'rezultat', this.config.pauzaPosleOdgovora);
    this._pripremiSledece();
  }

  _krajRunde() {
    const [pobednik] = [...this.igraci.values()]
      .filter((i) => i.runda > 0)
      .sort((a, b) => b.runda - a.runda || a.redosled - b.redosled);
    this.poslednjiPobednikRunde = pobednik
      ? { ime: pobednik.ime, avatar: pobednik.avatar, runda: pobednik.runda, ukupno: pobednik.ukupno }
      : null;
    if (pobednik) this.pobedniciRunde.push({ runda: this.runda, ime: pobednik.ime, poeni: pobednik.runda });
    this.emit('krajRunde', { runda: this.runda, tabela: this.tabela('ukupno', 50), pobednik: this.poslednjiPobednikRunde });
    let tekst = R.krajRunde(this.runda, this.poslednjiPobednikRunde);
    // najbolji tim runde
    const [timR] = this.config.timovi ? this.tabelaTimova('runda').filter((x) => x.runda > 0) : [];
    this.poslednjiTimRunde = timR ? { id: timR.id, ime: timR.ime, poeni: timR.runda } : null;
    if (timR) tekst += ` ${R.timRunde(timR.ime, timR.runda)}`;
    // duel 1 na 1: dva najbolja iz ove runde (posle pauze runde)
    const dvojica = [...this.igraci.values()].filter((i) => i.runda > 0)
      .sort((a, b) => b.runda - a.runda || a.redosled - b.redosled).slice(0, 2);
    this.duelisti = this.config.duel && dvojica.length === 2 ? dvojica.map(({ kljuc, ime, avatar }) => ({ kljuc, ime, avatar })) : null;
    if (this.duelisti) tekst += ` ${R.najavaDuela(this.duelisti[0].ime, this.duelisti[1].ime)}`;
    for (const x of this.timovi.values()) x.runda = 0;
    this.glasanje = null;
    const oblasti = this.config.glasanjeZaOblast && this._glasaSeZa(this.runda + 1) ? (this.banka.oblastiZaGlasanje?.(3, this.config.pitanjaPoRundi) || []) : [];
    if (oblasti.length === 3) {
      this.glasanje = { opcije: oblasti, glasovi: [0, 0, 0], glasali: new Map() };
      // pitanje izabrano pre glasanja se vraća u banku – nova runda kreće iz izglasane oblasti
      if (this.pripremljeno) { this._vratiUBanku(this.pripremljeno.p); this.pripremljeno = null; }
      tekst += ` ${R.glasanje(oblasti)}`;
    }
    // uz glasanje malo duža pauza, da ljudi stignu da glasaju
    this._fazaSaGovorom(tekst, 'krajRunde', this.config.pauzaPosleRunde + (this.glasanje ? 8 : 0));
  }

  // ------------------------------------------------------------------ duel 1 na 1

  _finale() { return R.jeFinale(this.config, new Date(this.sat.now())); }

  _novaRunda(najava) {
    this.runda += 1;
    this.pitanjeURundi = 0;
    this.duel = null;
    this.najavaPosleDuela = null;
    for (const ig of this.igraci.values()) { ig.runda = 0; ig.tapRunda = 0; }
    return this._novoPitanje(najava);
  }

  _pocniDuel() {
    const [a, b] = this.duelisti;
    this.duelisti = null;
    const p = this.banka.sledece({});
    this.duel = {
      a: { ...a, odgovor: null }, b: { ...b, odgovor: null }, p,
      navijaci: [0, 0], navijali: new Set(), pobednik: null, bonus: 0, pocetak: this.sat.now(),
    };
    const sekundi = this.config.vremeZaOdgovor + (Number(this.config.kasnjenjeStreama) || 0);
    this._fazaSaGovorom(R.duel(a.ime, b.ime, p.tekst, p.opcije), 'duel', sekundi);
  }

  /** U duelu odgovaraju samo dvojica (važi prvi odgovor), ostali navijaju pišući 1 ili 2. */
  _duelKomentar(korisnik, tekst) {
    const d = this.duel;
    const strana = korisnik.kljuc === d.a.kljuc ? 'a' : korisnik.kljuc === d.b.kljuc ? 'b' : null;
    if (strana) {
      const x = d[strana];
      if (x.odgovor !== null) return true;
      const izbor = prepoznajOdgovor(tekst, d.p.opcije);
      if (izbor < 0) return false;
      x.odgovor = izbor;
      if (izbor === d.p.tacan && !d.pobednik) d.pobednik = strana;
      // pobednik je poznat (ili su obojica odgovorila) – kraj za 2 s
      if (d.pobednik || (d.a.odgovor !== null && d.b.odgovor !== null)) {
        const ms = 2000;
        if (this.krajFaze - this.sat.now() > ms) { this.krajFaze = this.sat.now() + ms; this._zakaziKrajFaze(ms); }
      }
      this._javi();
      return true;
    }
    const m = /^\s*([12])\s*[!.]*\s*$/.exec(String(tekst ?? ''));
    if (!m || d.navijali.has(korisnik.kljuc)) return Boolean(m);
    d.navijali.add(korisnik.kljuc);
    d.navijaci[Number(m[1]) - 1]++;
    this._javi();
    return true;
  }

  _zavrsiDuel() {
    const d = this.duel;
    const pob = d.pobednik ? d[d.pobednik] : null;
    if (pob) {
      d.bonus = Math.round(this.config.poeniZaPrvog * 2);
      const ig = this.igraci.get(pob.kljuc);
      if (ig) {
        ig.ukupno += d.bonus;
        if (ig.tim) this._tim(ig.tim).ukupno += d.bonus;
      }
      this.emit('obavestenje', { tip: 'duel', ime: pob.ime, avatar: pob.avatar, poeni: d.bonus, tekst: `${d.a.ime} protiv ${d.b.ime} – pobedio ${pob.ime}` });
    }
    const tekst = R.duelRezultat(SLOVA[d.p.tacan], d.p.opcije[d.p.tacan], pob?.ime || null, d.bonus);
    this._fazaSaGovorom(tekst, 'duelRezultat', this.config.pauzaPosleOdgovora);
  }

  _stanjeDuela() {
    const d = this.duel;
    if (!d || (this.faza !== 'duel' && this.faza !== 'duelRezultat')) return null;
    const kraj = this.faza === 'duelRezultat';
    const igrac = (x) => ({
      ime: x.ime, avatar: x.avatar, odgovorio: x.odgovor !== null,
      odgovor: kraj && x.odgovor !== null ? x.odgovor : null,
    });
    return {
      a: igrac(d.a), b: igrac(d.b), tekst: d.p.tekst, opcije: d.p.opcije,
      tacan: kraj ? d.p.tacan : null, pobednik: kraj ? d.pobednik : null, bonus: d.bonus, navijaci: d.navijaci,
    };
  }

  _javi() {
    this.emit('stanje');
  }
}
