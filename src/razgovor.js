// Sova priča sa ljudima: pozdravlja one koji uđu na live i reaguje na komentare
// (pozdrave, pohvale, pitanja o pravilima). Ne prekida igru: server pita "imaš li
// nešto da kažeš?" samo kad je Sova slobodna, a i tada najviše jednom na ~17 s.
import { normalizuj, imeZaGovor, nasumicno } from './tekst.js';

const PRAVI_SAT = { now: () => Date.now() };

// reči koje Sova nikad ne izgovara (ni u imenu, ni u komentaru)
const RUZNE = [
  'jeb', 'jbg', 'jbt', 'pick', 'pice', 'picu', 'pizd', 'kurac', 'kurc', 'kurv', 'drk', 'sranj', 'govn', 'peder',
  'seks', 'sex', 'porn', 'fuck', 'shit', 'bitch', 'dick', 'cock', 'pussy', 'nigg', 'nude', 'sise',
  'cmar', 'supak', 'idiot', 'debil', 'kreten', 'glup', 'mamu ti', 'mater', 'balij', 'ustas', 'cetnik', 'siptar',
  'telegram', 'onlyfans', '18',
];

export function imaRuznih(tekst) {
  const n = ` ${normalizuj(tekst).replace(/\s+/g, '')} ${normalizuj(tekst)} `;
  return RUZNE.some((r) => n.includes(r.replace(/\s+/g, '')) || n.includes(r));
}

const POZDRAV = /^(e+ |hej+|hey|cao+|ciao|zdravo|pozdrav\w*|dobro (vece|jutro|dosli|dosao)|dobar dan|dobro vece|helo+|hello|hi+|halo+|selam|merhaba|zdravo svima|pozz+|poz)\b/;
const POHVALA = /\b(bravo|super|odlicn\w*|top|svaka cast|legend\w*|najbolj\w*|volim (te|vas|ovo|sovu)|extra|ekstra|carin\w*|sjajn\w*|genij\w*|kralj\w*|prelep\w*|lepo|zakon|mega|wow+|vau+)\b/;
const PRAVILA = /\b(kako (se )?(igra|igrati|igram|ovo radi|radi|ucestvuj\w*|odgovar\w*)|sta (da|treba|se) (pisem|pise|radi|kuca|ukucam)|pravila|kako da (igram|odgovorim|ucestvujem)|sta je ovo|kako ide ovo)\b/;
const SRCA = /^[\s\uFE0F\u200D❤🧡💛💚💙💜🤍🖤💖💗💓💞💕💘❣♥😍🥰😘👏🔥🙌💯✨⭐🌟]+$/u;

export class Razgovor {
  constructor({ config, sat = PRAVI_SAT, nedelja = null }) {
    this.config = config;
    this.nedelja = nedelja; // tabela nedelje (za "dobro došao nazad")
    this.sat = sat;
    this.pozdravljeni = new Set();
    this.noviZaPozdrav = []; // { ime, kada }
    this.reakcije = []; // { vrsta, ime, kljuc, kada }
    this.poslednjeOsobi = new Map(); // kljuc -> vreme poslednje reakcije
    this.poslednjeReceno = 0;
    this.razmakMs = 40_000; // Sova ćaska ređe – voditelj je glavni
  }

  /** Neko je ušao na live. */
  ulazak(k) {
    if (!this.config.pozdravljajNove || !k?.kljuc || this.pozdravljeni.has(k.kljuc)) return;
    this.pozdravljeni.add(k.kljuc);
    const ime = this._ime(k.ime);
    if (!ime) return;
    const poeni = this.nedelja ? this.nedelja.poeni(k.kljuc) : 0;
    const sampion = poeni > 0 && this.nedelja?.sampion()?.kljuc === k.kljuc;
    this.noviZaPozdrav.push({ ime, kada: this.sat.now(), poeni, sampion });
    if (this.noviZaPozdrav.length > 8) this.noviZaPozdrav.shift();
  }

  /** Komentar koji nije bio odgovor na pitanje. Vraća vrstu ako će Sova reagovati. */
  komentar(k, tekst) {
    if (!this.config.reagujNaKomentare || !k?.kljuc) return null;
    const sirovo = String(tekst ?? '').trim();
    if (!sirovo || sirovo.length > 120 || imaRuznih(sirovo)) return null;
    const n = normalizuj(sirovo);
    let vrsta = null;
    if (PRAVILA.test(n)) vrsta = 'pravila';
    else if (POZDRAV.test(n) || /^(cao|zdravo|pozdrav|hej|e)$/.test(n)) vrsta = 'pozdrav';
    else if (POHVALA.test(n) || SRCA.test(sirovo)) vrsta = 'pohvala';
    if (!vrsta) return null;
    const sada = this.sat.now();
    // ista osoba dobija reakciju najviše jednom u 10 minuta (osim pitanja o pravilima)
    const posl = this.poslednjeOsobi.get(k.kljuc);
    if (vrsta !== 'pravila' && posl != null && sada - posl < 10 * 60_000) return null;
    const ime = this._ime(k.ime);
    if (!ime && vrsta !== 'pravila') return null;
    // ko je pozdravio u komentaru ne treba posebno pozdravljati kad uđe
    if (vrsta === 'pozdrav') this.pozdravljeni.add(k.kljuc);
    this.reakcije = this.reakcije.filter((r) => r.kljuc !== k.kljuc);
    this.reakcije.push({ vrsta, ime: ime || 'prijatelju', kljuc: k.kljuc, kada: sada });
    if (this.reakcije.length > 6) this.reakcije.shift();
    return vrsta;
  }

  /** Server pita kad je Sova slobodna. Vraća rečenicu ili null. */
  sledece() {
    const sada = this.sat.now();
    if (sada - this.poslednjeReceno < this.razmakMs) return null;
    // stare stvari se ne izgovaraju (ljudi su već otišli dalje)
    this.noviZaPozdrav = this.noviZaPozdrav.filter((x) => sada - x.kada < 90_000);
    this.reakcije = this.reakcije.filter((x) => sada - x.kada < 60_000);
    if (!this.config.pozdravljajNove) this.noviZaPozdrav = [];
    if (!this.config.reagujNaKomentare) this.reakcije = [];

    let tekst = null;
    const pravila = this.reakcije.find((r) => r.vrsta === 'pravila');
    if (pravila) {
      this.reakcije = this.reakcije.filter((r) => r.vrsta !== 'pravila');
      tekst = this._pravila(pravila.ime);
    } else if (this.reakcije.length) {
      const r = this.reakcije.pop();
      this.reakcije = [];
      this.poslednjeOsobi.set(r.kljuc, sada);
      tekst = r.vrsta === 'pozdrav' ? this._odzdrav(r.ime) : this._hvala(r.ime);
    } else if (this.noviZaPozdrav.length) {
      const novi = this.noviZaPozdrav.splice(0).slice(-3);
      // povratnik sa poenima ove nedelje dobija lični pozdrav
      const povratnik = novi.find((x) => x.sampion) || novi.find((x) => x.poeni > 0);
      tekst = povratnik ? this._nazad(povratnik) : this._dobrodoslica(novi.map((x) => x.ime));
    }
    if (tekst) this.poslednjeReceno = sada;
    return tekst;
  }

  // ---------------------------------------------------------------- rečenice

  _ime(ime) {
    if (!ime || imaRuznih(ime)) return null;
    const i = imeZaGovor(ime);
    return i && i !== 'gledaoče' ? i : null;
  }

  _dobrodoslica(imena) {
    if (imena.length === 1) {
      return nasumicno([
        `Dobro došli, ${imena[0]}! Pišite A, B ili C i osvajajte poene!`,
        `Pozdrav za ${imena[0]}! Taman na vreme, uključi se u kviz!`,
        `${imena[0]}, dobro došli na kviz! Prvi tačan odgovor nosi najviše poena!`,
      ]);
    }
    const spisak = `${imena.slice(0, -1).join(', ')} i ${imena[imena.length - 1]}`;
    return nasumicno([
      `Dobro došli, ${spisak}! Pišite A, B ili C u komentarima!`,
      `Pozdrav za ${spisak}! Drago mi je što ste tu, igramo!`,
    ]);
  }

  _nazad(x) {
    if (x.sampion) {
      return nasumicno([
        `Stigao je šampion nedelje, ${x.ime}! Ove nedelje imaš ${x.poeni} poena. Ko će da te stigne?`,
        `Aplauz za šampiona nedelje! Dobro došao nazad, ${x.ime}, ${x.poeni} poena ove nedelje!`,
      ]);
    }
    return nasumicno([
      `Dobro došao nazad, ${x.ime}! Ove nedelje imaš ${x.poeni} poena.`,
      `${x.ime} je opet sa nama! Već ${x.poeni} poena ove nedelje, samo napred!`,
    ]);
  }

  _odzdrav(ime) {
    return nasumicno([
      `Ćao, ${ime}! Drago mi je da si tu!`,
      `Pozdrav i tebi, ${ime}! Spremi se za sledeće pitanje!`,
      `Zdravo, ${ime}! Hajde, pokaži koliko znaš!`,
    ]);
  }

  _hvala(ime) {
    return nasumicno([
      `Hvala ti, ${ime}! Ovo mi baš znači!`,
      `${ime}, hvala! Profesor Sova se crveni!`,
      `Hvala, ${ime}! Vi ste najbolja publika!`,
    ]);
  }

  _pravila(ime) {
    const c = this.config;
    const pocetak = ime && ime !== 'prijatelju' ? `${ime}, evo kako se igra:` : 'Evo kako se igra:';
    return `${pocetak} kad se pojavi pitanje, napiši A, B ili C u komentarima. Prvi tačan dobija ${c.poeniZaPrvog} poena, i ko je brži, dobija više!`;
  }
}
