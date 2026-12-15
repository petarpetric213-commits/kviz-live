// Sova priča sa ljudima: pozdravlja one koji uđu na live, odgovara na komentare
// (ćao, bravo, ko si ti, ispričaj vic, pozdrav za…), a kad je tišina sama nešto kaže:
// vic, zanimljivost, pitanje za publiku (anketa), komentar o tabeli i timovima.
// Ne prekida igru: server pita "imaš li nešto da kažeš?" samo kad je Sova slobodna
// i javi koliko vremena ima (slobodnoMs) – bira se samo ono što stane.
import { normalizuj, imeZaGovor } from './tekst.js';
import { VICEVI, VICEVI_SALJIVI, ZANIMLJIVOSTI, ANKETE } from './caskanje.js';
import { najavaFinala } from './recenice.js';

const PRAVI_SAT = { now: () => Date.now() };

// reči koje Sova nikad ne izgovara (ni u imenu, ni u komentaru)
const RUZNE = [
  'jeb', 'jbg', 'jbt', 'pick', 'pice', 'picu', 'pizd', 'kurac', 'kurc', 'kurv', 'drk', 'sranj', 'govn', 'peder',
  'seks', 'sex', 'porn', 'fuck', 'shit', 'bitch', 'dick', 'cock', 'pussy', 'nigg', 'nude', 'sise',
  'cmar', 'supak', 'idiot', 'debil', 'kreten', 'glup', 'mamu ti', 'mater', 'balij', 'ustas', 'cetnik', 'siptar',
  'telegram', 'onlyfans', '18', 'http', 'www', 'whatsapp', 'viber', 'ubij', 'droga', 'politik',
];

export function imaRuznih(tekst) {
  const n = ` ${normalizuj(tekst).replace(/\s+/g, '')} ${normalizuj(tekst)} `;
  return RUZNE.some((r) => n.includes(r.replace(/\s+/g, '')) || n.includes(r));
}

/** Kratak, čist odgovor koji Sova sme da pročita naglas (grad, jelo, ime…). */
export function citljivo(tekst, maxReci = 3) {
  const s = String(tekst ?? '').replace(/[^\p{L}\p{N}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (s.length < 2 || s.length > 28 || s.split(' ').length > maxReci) return null;
  if (!/\p{L}/u.test(s) || imaRuznih(s)) return null;
  return s;
}

const POZDRAV = /^(e+ |hej+|hey|cao+|ciao|zdravo|pozdrav\w*|dobro (vece|jutro|dosli|dosao)|dobar dan|dobro vece|helo+|hello|hi+|halo+|selam|merhaba|zdravo svima|pozz+|poz)\b/;
const POHVALA = /\b(bravo|super|odlicn\w*|top|svaka cast|legend\w*|najbolj\w*|volim (te|vas|ovo|sovu)|extra|ekstra|carin\w*|sjajn\w*|genij\w*|kralj\w*|prelep\w*|lepo|zakon|mega|wow+|vau+)\b/;
const PRAVILA = /\b(kako (se )?(igra|igrati|igram|ovo radi|radi|ucestvuj\w*|odgovar\w*)|sta (da|treba|se) (pisem|pise|radi|kuca|ukucam)|pravila|kako da (igram|odgovorim|ucestvujem)|sta je ovo|kako ide ovo)\b/;
const BOT = /\b(ko si (ti|sova)|sta si ti|jesi (li )?(ti )?(bot|robot|ai|pravi|prava|stvarn\w*|covek|ziv|ziva)|da li si (bot|robot|ai|pravi|covek)|ti si (bot|robot|ai)|je li ovo (bot|ai)|jel (si|ovo|je ovo) (bot|ai|pravi|robot)|bot je|ovo je bot|robot|vestack\w*|ai glas|ko prica|ko je ovo|ko te vodi|ko je iza)\b/;
const ODAKLE = /\b(odakle si|odakle ste|odakle je sova|gde zivis|iz kog si grada|gde si ti)\b/;
const GODINE = /\b(koliko (imas|si) godina|koliko ti je godina|koliko si star\w*|koliko godina imas)\b/;
const VIC = /\b(vic\w*|ispricaj|nasmej\w*|salu|neku foru)\b/;
const LAKU = /\b(laku noc|idem (spavati|da spavam|ja)|moram da idem|odoh|ja idem|vidimo se|cujemo se)\b/;
const DOSADNO = /\b(dosadn\w*|dosada|smor\w*|bezveze|bez veze)\b/;
const KAKO_SI = /\b(kako si|kako ste|sta ima|kako ide|sta radis|kako je sova)\b/;
const HVALA = /^(hvala|fala|thanks|thank you)\b/;
const POZDRAV_ZA = /^(?:veliki\s+|puno\s+)?(?:pozdrav|pozdravi|pozdravljam|pozz?)\s+(?:za\s+)?(.{2,40})$/iu;
const SVIMA = /^(sve|svima|vas|sve vas|sve gledaoce|svi|ekipu|ekipa|sovu|tebe|i tebi|od \S+.*)$/;
const SRCA = /^[\s️‍❤🧡💛💚💙💜🤍🖤💖💗💓💞💕💘❣♥😍🥰😘👏🔥🙌💯✨⭐🌟]+$/u;

/** Koliko traje izgovor (s) – gruba procena za "da li stane". */
export function trajanjeGovora(tekst) {
  return 1.2 + String(tekst).length * 0.068;
}

export class Razgovor {
  /**
   * kontekst(): { faza, pauzirano, tabela:[{ime,poeni}], timovi:[{ime,ukupno,clanova}], vlasnik }
   */
  constructor({ config, sat = PRAVI_SAT, nedelja = null, kontekst = null }) {
    this.config = config;
    this.nedelja = nedelja; // tabela nedelje (za "dobro došao nazad")
    this.sat = sat;
    this.kontekst = kontekst || (() => ({}));
    this.pozdravljeni = new Set();
    this.noviZaPozdrav = []; // { ime, kada }
    this.reakcije = []; // { vrsta, ime, kljuc, kada, dodatno }
    this.poslednjeOsobi = new Map(); // kljuc -> vreme poslednje reakcije
    this.poslednjeReceno = 0;
    this.poslednjaPopuna = sat.now();
    this.razmakMs = 12_000; // najmanje između dve rečenice iz ćaskanja
    this.popunaMs = 20_000; // kad je tišina ovoliko, Sova sama nešto kaže
    this.nedavno = []; // ključevi poslednjih izgovorenih rečenica (da se ne ponavlja)
    this.anketa = null; // { a, odgovori: Map(kljuc -> …), kraj }
    this.redPopune = 0;
    this.noviUTimu = []; // { ime, tim, kada }
    this.poslednjiBot = -Infinity;
    this.skorasnjaPopuna = [];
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

  /** Neko je ušao u tim (igra javlja). tim = ime tima ("Srbija"). */
  uTim(ime, tim) {
    const i = this._ime(ime);
    if (!i || !this.config.reagujNaKomentare) return;
    this.noviUTimu.push({ ime: i, tim, kada: this.sat.now() });
    if (this.noviUTimu.length > 10) this.noviUTimu.shift();
  }

  /** Komentar koji nije bio odgovor na pitanje. Vraća vrstu ako će Sova reagovati. */
  komentar(k, tekst) {
    if (!this.config.reagujNaKomentare || !k?.kljuc) return null;
    const sirovo = String(tekst ?? '').trim();
    if (!sirovo || sirovo.length > 120 || imaRuznih(sirovo)) return null;
    const n = normalizuj(sirovo);
    const sada = this.sat.now();

    // dok traje anketa, kratki odgovori se skupljaju
    if (this.anketa && sada < this.anketa.kraj && this._uAnketu(k, sirovo, n)) return 'anketa';

    let vrsta = null;
    let dodatno = null;
    const pz = POZDRAV_ZA.exec(sirovo);
    const cilj = pz ? citljivo(pz[1]) : null;
    if (PRAVILA.test(n)) vrsta = 'pravila';
    else if (BOT.test(n)) vrsta = 'bot';
    else if (VIC.test(n)) vrsta = 'vic';
    else if (cilj && !SVIMA.test(normalizuj(cilj))) { vrsta = /^iz\s/i.test(cilj) ? 'pozdravIz' : 'pozdravZa'; dodatno = cilj; }
    else if (LAKU.test(n)) vrsta = 'laku';
    else if (DOSADNO.test(n)) vrsta = 'dosadno';
    else if (KAKO_SI.test(n)) vrsta = 'kakoSi';
    else if (ODAKLE.test(n)) vrsta = 'odakle';
    else if (GODINE.test(n)) vrsta = 'godine';
    else if (HVALA.test(n)) vrsta = 'hvala';
    else if (POZDRAV.test(n) || /^(cao|zdravo|pozdrav|hej|e)$/.test(n)) vrsta = 'pozdrav';
    else if (POHVALA.test(n) || SRCA.test(sirovo)) vrsta = 'pohvala';
    if (!vrsta) return null;
    // ista osoba dobija reakciju najviše jednom u 10 minuta (osim pitanja o pravilima i "ko si ti")
    const posl = this.poslednjeOsobi.get(k.kljuc);
    const cesto = vrsta === 'pravila' || vrsta === 'bot';
    if (!cesto && posl != null && sada - posl < 10 * 60_000) return null;
    const ime = this._ime(k.ime);
    if (!ime && !cesto) return null;
    // ko je pozdravio u komentaru ne treba posebno pozdravljati kad uđe
    if (vrsta === 'pozdrav') this.pozdravljeni.add(k.kljuc);
    this.reakcije = this.reakcije.filter((r) => r.kljuc !== k.kljuc);
    this.reakcije.push({ vrsta, ime: ime || 'prijatelju', kljuc: k.kljuc, kada: sada, dodatno });
    if (this.reakcije.length > 8) this.reakcije.shift();
    return vrsta;
  }

  /**
   * Server pita kad je Sova slobodna. slobodnoMs = koliko najviše sme da priča
   * (Infinity = koliko hoće). Vraća rečenicu ili null.
   */
  sledece(slobodnoMs = Infinity) {
    const sada = this.sat.now();
    if (sada - this.poslednjeReceno < this.razmakMs) return null;
    const stane = (t) => Boolean(t) && trajanjeGovora(t) * 1000 <= slobodnoMs;
    // stare stvari se ne izgovaraju (ljudi su već otišli dalje)
    this.noviZaPozdrav = this.noviZaPozdrav.filter((x) => sada - x.kada < 90_000);
    this.reakcije = this.reakcije.filter((x) => sada - x.kada < 60_000);
    this.noviUTimu = this.noviUTimu.filter((x) => sada - x.kada < 60_000);
    if (!this.config.pozdravljajNove) this.noviZaPozdrav = [];
    if (!this.config.reagujNaKomentare) { this.reakcije = []; this.noviUTimu = []; this.anketa = null; }

    let tekst = null;
    const probaj = (t, posle) => {
      if (tekst || !stane(t)) return;
      tekst = t;
      posle?.();
    };

    // 1) kraj ankete – rezultat
    if (this.anketa && sada >= this.anketa.kraj) {
      const t = this._rezultatAnkete();
      if (!t || sada - this.anketa.kraj > 60_000) this.anketa = null;
      else probaj(t, () => { this.anketa = null; });
    }
    // 2) pitanja o pravilima i "ko si ti" imaju prednost
    if (!tekst) {
      const vazno = this.reakcije.find((r) => r.vrsta === 'pravila')
        || this.reakcije.find((r) => r.vrsta === 'bot' && sada - this.poslednjiBot > 60_000);
      if (vazno) {
        const t = vazno.vrsta === 'pravila' ? this._pravila(vazno.ime) : this._bot(vazno.ime);
        probaj(t, () => {
          this.reakcije = this.reakcije.filter((r) => r.vrsta !== vazno.vrsta);
          if (vazno.vrsta === 'bot') this.poslednjiBot = sada;
        });
      }
    }
    // 3) reakcija na komentar (najnoviji)
    if (!tekst) {
      const r = [...this.reakcije].reverse().find((x) => x.vrsta !== 'bot' && x.vrsta !== 'pravila');
      if (r) {
        probaj(this._reakcija(r), () => {
          // ostali iz iste gužve ne čekaju predugo (ljudi su već otišli dalje)
          this.reakcije = this.reakcije.filter((x) => x !== r && sada - x.kada < 20_000);
          this.poslednjeOsobi.set(r.kljuc, sada);
        });
      }
    }
    // 4) novi u timovima
    if (!tekst && this.noviUTimu.length) probaj(this._timovi(this.noviUTimu), () => { this.noviUTimu = []; });
    // 5) dobrodošlica za nove
    if (!tekst && this.noviZaPozdrav.length) {
      const novi = this.noviZaPozdrav.slice(-3);
      // povratnik sa poenima ove nedelje dobija lični pozdrav
      const povratnik = novi.find((x) => x.sampion) || novi.find((x) => x.poeni > 0);
      probaj(povratnik ? this._nazad(povratnik) : this._dobrodoslica(novi.map((x) => x.ime)), () => { this.noviZaPozdrav = []; });
    }
    // 6) tišina – Sova sama nešto kaže
    if (!tekst && sada - Math.max(this.poslednjaPopuna, this.poslednjeReceno) >= this.popunaMs) {
      const t = this._popuna(slobodnoMs);
      if (t) { tekst = t; this.poslednjaPopuna = sada; }
    }
    if (tekst) this.poslednjeReceno = sada;
    return tekst;
  }

  // ---------------------------------------------------------------- popuna tišine

  _popuna(slobodnoMs) {
    const k = this.kontekst() || {};
    // usred pitanja nema viceva – ljudi razmišljaju; pre starta kviza Sova ćuti
    if ((k.faza === 'pitanje' && !k.pauzirano) || k.faza === 'cekanje') return null;
    const vrste = ['vic', 'zanimljivost', 'anketa', 'tabela', 'vic', 'zanimljivost', 'timovi', 'poziv', 'finale'];
    for (let i = 0; i < vrste.length; i++) {
      const v = vrste[(this.redPopune + i) % vrste.length];
      let t = null;
      if (v === 'vic') t = this._vic();
      else if (v === 'zanimljivost') t = this._zanimljivost();
      else if (v === 'anketa') t = this._novaAnketa(slobodnoMs);
      else if (v === 'tabela') t = this._oTabeli(k.tabela);
      else if (v === 'timovi') t = this._oTimovima(k.timovi);
      else if (v === 'poziv') t = this._poziv();
      else if (v === 'finale') t = k.finale ? null : najavaFinala(this.config);
      if (t && this.skorasnjaPopuna.includes(t)) t = null; // isto je skoro rečeno
      if (t && trajanjeGovora(t) * 1000 <= slobodnoMs) {
        this.skorasnjaPopuna.push(t);
        if (this.skorasnjaPopuna.length > 25) this.skorasnjaPopuna.shift();
        this.redPopune = (this.redPopune + i + 1) % vrste.length;
        return t;
      }
      if (v === 'anketa' && t) this.anketa = null; // nije stala – ne počinji je
    }
    return null;
  }

  _vic() {
    const uvod = this._izaberi('uvodVica', ['Evo jednog vica!', 'Čujte ovaj!', 'Moram da vam ispričam jedan.', 'Jedan na brzinu!', 'Sova zna i viceve!']);
    const lista = this.config.bezobraznaSova ? [...VICEVI, ...VICEVI_SALJIVI] : VICEVI;
    return `${uvod} ${this._izaberi(this.config.bezobraznaSova ? 'vicS' : 'vic', lista)}`;
  }

  _zanimljivost() {
    const uvod = this._izaberi('uvodZan', ['Da li ste znali?', 'Zanimljivost za vas:', 'Profesor Sova zna:', 'Evo nečeg zanimljivog:', 'Mala lekcija:']);
    return `${uvod} ${this._izaberi('zan', ZANIMLJIVOSTI)}`;
  }

  _novaAnketa(slobodnoMs) {
    if (this.anketa) return null;
    const a = this._izaberi('anketa', ANKETE);
    if (!a || trajanjeGovora(a.pitanje) * 1000 > slobodnoMs) return null;
    this.anketa = { a, odgovori: new Map(), kraj: this.sat.now() + 40_000 };
    return a.pitanje;
  }

  _uAnketu(k, sirovo, n) {
    const { a, odgovori } = this.anketa;
    if (odgovori.has(k.kljuc)) return false;
    if (a.izbor) {
      const i = a.izbor.findIndex((opc) => opc.reci.some((r) => ` ${n} `.includes(` ${r} `)));
      if (i < 0) return false;
      odgovori.set(k.kljuc, { izbor: i });
      return true;
    }
    const odg = citljivo(sirovo);
    const ime = this._ime(k.ime);
    if (!odg || !ime || /^[a-d]$/i.test(odg)) return false;
    odgovori.set(k.kljuc, { ime, odgovor: odg });
    return true;
  }

  _rezultatAnkete() {
    const { a, odgovori } = this.anketa;
    const svi = [...odgovori.values()];
    if (!svi.length) return null;
    if (a.izbor) {
      const [x, y] = a.izbor.map((_, i) => svi.filter((g) => g.izbor === i).length);
      if (x === y) return `${a.izbor[0].ime} ili ${a.izbor[1].ime}? Nerešeno, ${x} prema ${y}! Ne mogu da vas razumem, ljudi!`;
      const p = x > y ? 0 : 1;
      const uvod = this._izaberi('anketaRez', ['Rezultati ankete!', 'Prebrojao sam!', 'Glasali ste!']);
      return `${uvod} ${a.izbor[p].ime} pobeđuje, ${Math.max(x, y)} prema ${Math.min(x, y)}! ${a.izbor[p].komentar}`;
    }
    const izabrani = svi.slice(-4);
    const spisak = izabrani.map((g) => `${g.ime}, ${g.odgovor}`).join('; ');
    return `${a.citanje} ${spisak}!${svi.length > 4 ? ` I još ${svi.length - 4} vas.` : ''} Hvala što pišete!`;
  }

  _oTabeli(tabela) {
    const t = (tabela || []).filter((x) => this._ime(x.ime));
    if (!t.length) return null;
    const [a, b] = t;
    const ia = this._ime(a.ime);
    if (!b) return this._izaberi('tab1', [`Za sada vodi ${ia} sa ${a.poeni} poena. Ko će da ga stigne?`, `${ia} je prvi na tabeli, ${a.poeni} poena! Ajde, juri ga!`]);
    const ib = this._ime(b.ime);
    const razlika = a.poeni - b.poeni;
    if (razlika <= 30) {
      return this._izaberi('tab2', [
        `Na vrhu je gužva! ${ia} ima ${a.poeni}, a ${ib} je odmah iza sa ${b.poeni}!`,
        `${ia} i ${ib} se bore za prvo mesto, razlika je samo ${razlika} poena!`,
      ]);
    }
    return this._izaberi('tab3', [
      `${ia} beži svima, ${a.poeni} poena! Drugi je ${ib}. Ima još vremena!`,
      `Vodi ${ia} sa ${a.poeni} poena. ${ib}, ne predaj se!`,
    ]);
  }

  _oTimovima(timovi) {
    if (!this.config.timovi) return null;
    const t = (timovi || []).filter((x) => x.clanova > 0 || x.ukupno > 0);
    if (!t.length) {
      return this._izaberi('timPoziv', [
        'Još niko nije u timu! Napišite ime svoje zemlje, Srbija, BiH, Hrvatska, Crna Gora, i igrajte za svoj tim!',
        'Koja zemlja ima najpametnije gledaoce? Napišite ime svoje zemlje i saznaćemo!',
      ]);
    }
    const [a, b] = t;
    if (!b) {
      return this._izaberi('timSam', [
        `Tim ${a.ime} ima ${a.ukupno} poena i ${a.clanova} igrača. Ima li neko iz drugih zemalja?`,
        `Za sada igra samo tim ${a.ime}! Gde su ostale zemlje? Napišite ime svoje zemlje!`,
        `${a.ime} je sam na tabeli timova. BiH, Hrvatska, Crna Gora, ko će da se suprotstavi?`,
      ]);
    }
    if (a.ukupno === b.ukupno) return `Timovi ${a.ime} i ${b.ime} su izjednačeni! Svaki tačan odgovor je važan!`;
    return this._izaberi('timStanje', [
      `Među timovima vodi ${a.ime} sa ${a.ukupno} poena, a ${b.ime} ima ${b.ukupno}!`,
      `Tim ${a.ime} je prvi! ${b.ime}, gde ste? Pišite tačne odgovore!`,
      `${a.ime} protiv ${b.ime}, ${a.ukupno} prema ${b.ukupno}! Ko će pobediti večeras?`,
    ]);
  }

  _poziv() {
    const timovi = this.config.timovi ? ' Napišite i ime svoje zemlje da igrate za svoj tim!' : '';
    return this._izaberi('poziv', [
      `Za sve koji su tek stigli: odgovor pišete u komentarima, A, B ili C, a kad pogađamo reč, pišete celu reč!${timovi}`,
      `Ko je novi, dobro došao! Pravila su laka: pišeš A, B ili C. Najbrži dobija najviše poena!${timovi}`,
      'Ja sam Profesor Sova, AI voditelj ovog kviza. Pitajte me nešto u komentarima, rado ću odgovoriti!',
      'Ako vam je dosadno, napišite vic, i Sova će vam ispričati jedan!',
    ]);
  }

  // ---------------------------------------------------------------- rečenice

  _ime(ime) {
    if (!ime || imaRuznih(ime)) return null;
    const i = imeZaGovor(ime);
    return i && i !== 'gledaoče' ? i : null;
  }

  /** Bira element liste koji nije skoro izgovoren (pamti poslednjih ~150). */
  _izaberi(grupa, lista) {
    if (!lista?.length) return null;
    let moguce = lista.map((_, i) => i).filter((i) => !this.nedavno.includes(`${grupa}:${i}`));
    if (!moguce.length) {
      // sve iz ove grupe je skoro rečeno – kreće ispočetka
      this.nedavno = this.nedavno.filter((kl) => !kl.startsWith(`${grupa}:`));
      moguce = lista.map((_, i) => i);
    }
    const i = moguce[Math.floor(Math.random() * moguce.length)];
    this.nedavno.push(`${grupa}:${i}`);
    if (this.nedavno.length > 150) this.nedavno.shift();
    return lista[i];
  }

  _reakcija(r) {
    const i = r.ime;
    // šaljiva Sova: blage zadirkivke (bez pravih psovki)
    if (this.config.bezobraznaSova && Math.random() < 0.5) {
      const zacin = {
        dosadno: [`Dosadno ti je, ${i}? E, pa ni meni nije lako sa vama, majke mi!`, `${i}, ajde bre, dosadno je samo onima koji ne znaju odgovore!`],
        laku: [`Ideš, ${i}? Ajde, ajde, beži kad je najzanimljivije!`, `Laku noć, ${i}! Sanjaj tačne odgovore, do đavola!`],
        kakoSi: [`Kako sam? Umorno, ${i}, vi me mučite ovim komentarima!`, `${i}, odlično sam, ali bih bio bolje da znate više odgovora!`],
        pohvala: [`Joj, ${i}, prestani, pocrveneće mi perje!`, `${i}, hvala, znam da sam zakon, al lepo je čuti!`],
        pozdrav: [`E, ${i}! Gde si bre do sad? Kasniš!`, `${i}, stigao si! Taman da izgubiš od ostalih!`],
        godine: [`${i}, damu i sovu se ne pita za godine! Sram te bilo!`],
      }[r.vrsta];
      if (zacin) return this._izaberi(`zacin-${r.vrsta}`, zacin);
    }
    switch (r.vrsta) {
      case 'pozdrav': return this._izaberi('odzdrav', [
        `Ćao, ${i}! Drago mi je da si tu!`,
        `Pozdrav i tebi, ${i}! Spremi se za sledeće pitanje!`,
        `Zdravo, ${i}! Hajde, pokaži koliko znaš!`,
        `E, ${i}, pa gde si ti do sad? Ajde, igraj sa nama!`,
        `Ćao, ${i}! Taman u pravi čas, igra je u toku!`,
        `${i}, pozdrav! Sova te je odmah primetila!`,
      ]);
      case 'pohvala': return this._izaberi('hvala', [
        `Hvala ti, ${i}! Ovo mi baš znači!`,
        `${i}, hvala! Profesor Sova se crveni!`,
        `Hvala, ${i}! Vi ste najbolja publika!`,
        `Joj, ${i}, sad ćeš me rasplakati! Hvala ti!`,
        `${i}, ti si zvezda ovog live-a!`,
      ]);
      case 'hvala': return this._izaberi('nemaNaCemu', [
        `Nema na čemu, ${i}!`,
        `Uvek, ${i}! Za vas sve!`,
        `Ma, ${i}, hvala tebi što si tu!`,
      ]);
      case 'pozdravZa': return this._izaberi('pozdravZa', [
        `Veliki pozdrav za ${r.dodatno}, od ${i}!`,
        `${r.dodatno}, pozdravlja te ${i}! I Profesor Sova te pozdravlja!`,
        `Stiže pozdrav za ${r.dodatno}! Šalje ga ${i}!`,
      ]);
      case 'pozdravIz': return this._izaberi('pozdravIz', [
        `Pozdrav za sve ${r.dodatno}, i za tebe, ${i}!`,
        `${i} nas gleda ${r.dodatno}! Veliki pozdrav!`,
      ]);
      case 'vic': return `${this._izaberi('vicZaTebe', [`${i}, vic samo za tebe!`, `Može, ${i}!`, `Dobro, ${i}, slušaj ovo!`])} ${this._izaberi('vic', VICEVI)}`;
      case 'laku': return this._izaberi('laku', [
        `Laku noć, ${i}! Vidimo se sutra na kvizu!`,
        `Ćao, ${i}! Hvala što si igrao, dođi opet!`,
        `${i}, već ideš? Dobro, ali sutra te čekam!`,
      ]);
      case 'dosadno': return this._izaberi('dosadno', [
        `Dosadno, ${i}? Čekaj sledeće pitanje, biće zeznuto!`,
        `${i}, kad počneš da pogađaš, neće ti biti dosadno! Hajde, sledeće je tvoje!`,
        `Hmm, ${i}, da ti ispričam vic? Napiši vic u komentar!`,
      ]);
      case 'kakoSi': return this._izaberi('kakoSi', [
        `Odlično sam, ${i}, hvala! Sove su najbudnije noću, ovo je moje vreme!`,
        `Super, ${i}! Imam pune džepove pitanja! A ti?`,
        `${i}, dobro sam, samo me malo boli krilo od pisanja po tabli!`,
      ]);
      case 'odakle': return this._izaberi('odakle', [
        `${i}, ja sam iz jedne stare šume, a ovde sam profesor! A ti odakle gledaš?`,
        `Ja sam sova sa Balkana, ${i}! Napišite svi odakle gledate!`,
      ]);
      case 'godine': return this._izaberi('godine', [
        `${i}, sove ne govore koliko imaju godina! Ali znam mnogo, to je sigurno!`,
        `Dovoljno, ${i}, da znam odgovore na sva pitanja! Skoro sva!`,
      ]);
      default: return null;
    }
  }

  _bot(ime) {
    const v = this.kontekst()?.vlasnik || this.config.tiktokKorisnik;
    const ko = v ? `Live vodi ${imeZaGovor(v)}` : 'Iza mene je pravi čovek koji vodi live';
    const i = ime && ime !== 'prijatelju' ? `${ime}, ` : '';
    return this._izaberi('bot', [
      `${i}da, ja sam Profesor Sova, AI voditelj, i pričam veštačkim glasom. ${ko}, a ja pazim na pitanja i poene!`,
      `${i}pošteno da kažem: ja sam veštačka inteligencija, sova iz računara! ${ko}. A pitanja su prava, i poeni su pravi!`,
    ]);
  }

  _timovi(lista) {
    const poTimu = new Map();
    for (const x of lista) poTimu.set(x.tim, [...(poTimu.get(x.tim) || []), x.ime]);
    const [tim, imena] = [...poTimu.entries()].sort((a, b) => b[1].length - a[1].length)[0];
    const sp = [...new Set(imena)].slice(-3);
    const spisak = sp.length === 1 ? sp[0] : `${sp.slice(0, -1).join(', ')} i ${sp[sp.length - 1]}`;
    return this._izaberi('uTim', [
      `Tim ${tim} je jači! Dobro došli, ${spisak}!`,
      `${spisak} ${sp.length > 1 ? 'igraju' : 'igra'} za tim ${tim}! Ajmo!`,
      `Stiže pojačanje za tim ${tim}: ${spisak}!`,
    ]);
  }

  _dobrodoslica(imena) {
    if (imena.length === 1) {
      return this._izaberi('dobro1', [
        `Dobro došli, ${imena[0]}! Pišite A, B ili C i osvajajte poene!`,
        `Pozdrav za ${imena[0]}! Taman na vreme, uključi se u kviz!`,
        `${imena[0]}, dobro došli na kviz! Prvi tačan odgovor nosi najviše poena!`,
        `Gle ko je stigao, ${imena[0]}! Sedi, uzmi kredu, igramo!`,
        `${imena[0]}, dobro došao! Kod nas se pogađaju i pitanja i reči!`,
      ]);
    }
    const spisak = `${imena.slice(0, -1).join(', ')} i ${imena[imena.length - 1]}`;
    return this._izaberi('dobroVise', [
      `Dobro došli, ${spisak}! Pišite A, B ili C u komentarima!`,
      `Pozdrav za ${spisak}! Drago mi je što ste tu, igramo!`,
      `Stižu novi takmičari: ${spisak}! Dobro došli!`,
    ]);
  }

  _nazad(x) {
    if (x.sampion) {
      return this._izaberi('sampion', [
        `Stigao je šampion nedelje, ${x.ime}! Ove nedelje imaš ${x.poeni} poena. Ko će da te stigne?`,
        `Aplauz za šampiona nedelje! Dobro došao nazad, ${x.ime}, ${x.poeni} poena ove nedelje!`,
      ]);
    }
    return this._izaberi('nazad', [
      `Dobro došao nazad, ${x.ime}! Ove nedelje imaš ${x.poeni} poena.`,
      `${x.ime} je opet sa nama! Već ${x.poeni} poena ove nedelje, samo napred!`,
    ]);
  }

  _pravila(ime) {
    const c = this.config;
    const pocetak = ime && ime !== 'prijatelju' ? `${ime}, evo kako se igra:` : 'Evo kako se igra:';
    const rec = c.igraNaSvakih > 0 ? ' Kad pogađamo reč ili državu, piši celu reč.' : '';
    return `${pocetak} kad se pojavi pitanje, napiši A, B ili C u komentarima. Prvi tačan dobija ${c.poeniZaPrvog} poena, i ko je brži, dobija više!${rec}`;
  }
}
