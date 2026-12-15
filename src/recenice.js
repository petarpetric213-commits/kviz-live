// Šta Profesor Sova govori. Svaka funkcija bira nasumičnu varijantu da ne zvuči isto.
import { nasumicno, imeZaGovor } from './tekst.js';

const SLOVA = ['A', 'B', 'C', 'D'];

export function dobrodoslica(config) {
  const timovi = config.timovi ? ' Napišite i ime svoje zemlje, Srbija, BiH, Hrvatska, Crna Gora, i igrate za svoj tim!' : '';
  const igre = config.igraNaSvakih > 0 ? ' Između pitanja pogađamo i reči i države!' : '';
  return `${nasumicno([
    `Dobro veče, dragi moji! Ja sam ${config.imeVoditelja} i počinje ${config.nazivKviza.toLowerCase()}! Odgovore pišete u komentarima, slovo A, B ili C. Ko prvi tačno odgovori, dobija najviše poena!`,
    `Dobro došli na ${config.nazivKviza.toLowerCase()}! ${config.imeVoditelja} vas pozdravlja. Pravila su prosta: napišite A, B ili C u komentarima. Što brže odgovorite, to više poena!`,
  ])}${igre}${timovi}`;
}

export function pitanje(br, tekstPitanja, opcije, poslednje, zlatno = false) {
  const uvod = zlatno
    ? nasumicno(['Zlatno pitanje! Duplo više poena!', 'Ovo je ZLATNO pitanje, vredi dupli poene!'])
    : poslednje
    ? nasumicno(['Poslednje pitanje u ovoj rundi!', 'I evo poslednjeg pitanja runde!'])
    : br === 1
      ? nasumicno(['Prvo pitanje!', 'Krećemo! Pitanje broj 1.', 'Pažnja, prvo pitanje!'])
      : nasumicno([`Pitanje broj ${br}.`, `Pitanje ${br}.`, `Idemo dalje, pitanje ${br}.`, `Pažnja, pitanje ${br}.`]);
  const ponudjeno = opcije.map((o, i) => `${SLOVA[i]}: ${o}`).join('. ');
  return `${uvod} ${tekstPitanja} ${ponudjeno}.`;
}

export function rezultat(tacnoSlovo, tacnoTekst, prvi, brojTacnih, poeniZaPrvog = 100) {
  if (prvi?.poeni) poeniZaPrvog = prvi.poeni;
  const odgovor = `Tačan odgovor je ${tacnoSlovo}, ${tacnoTekst}!`;
  if (!prvi) {
    return `${odgovor} ${nasumicno([
      'Ovog puta niko nije pogodio. Sledeće pitanje je vaše!',
      'Hmm, niko nije znao. Nema veze, idemo dalje!',
      'Teško je bilo, priznajem. Sledeće će biti lakše!',
    ])}`;
  }
  const ime = imeZaGovor(prvi.ime);
  const pohvala = nasumicno([
    `Najbrži odgovor je stigao od: ${ime}! ${poeniZaPrvog} poena!`,
    `Prvi tačan odgovor: ${ime}! Bravo, ${poeniZaPrvog} poena!`,
    `Svaka čast, ${ime}, ${poeniZaPrvog} poena za najbrži odgovor!`,
    `${ime} osvaja ${poeniZaPrvog} poena za najbrži odgovor!`,
  ]);
  const ostali = brojTacnih > 1 ? ` Ukupno tačnih odgovora: ${brojTacnih}.` : '';
  return `${odgovor} ${pohvala}${ostali}`;
}

export function krajRunde(runda, pobednik) {
  if (!pobednik) return `Kraj runde ${runda}! Niko nije osvojio poene, idemo u novu rundu!`;
  const ime = imeZaGovor(pobednik.ime);
  return nasumicno([
    `Kraj runde ${runda}! Pobednik runde je ${ime} sa ${pobednik.runda} poena! Aplauz! Nova runda počinje za par trenutaka.`,
    `I to je kraj runde ${runda}! Najviše poena u ovoj rundi ima ${ime}, čak ${pobednik.runda}! Bravo! Spremite se za novu rundu.`,
  ]);
}

export function hvalaNaPoklonu(ime, poklon) {
  const i = imeZaGovor(ime);
  return nasumicno([
    `Hvala ti ${i} na poklonu ${poklon}!`,
    `Stiže poklon ${poklon} od ${i}! Hvala ti puno!`,
    `Vau, ${i}, hvala ti na poklonu ${poklon}! Baš si divan!`,
  ]);
}

/** lista: [{ ime }] – više ljudi je poslalo poklone u isto vreme */
export function hvalaNaPoklonimaVise(lista) {
  const prvih = lista.slice(0, 4).map((x) => imeZaGovor(x.ime));
  const ostali = lista.length > 4 ? ' i svima ostalima' : '';
  return `Hvala vam na poklonima, ${prvih.join(', ')}${ostali}! Vi ste najbolja publika!`;
}

export function pauza() {
  return 'Kratka pauza, odmah se vraćamo!';
}

export function ciljDostignut(cilj) {
  return nasumicno([
    `Bravo! Zajedno ste skupili ${cilj} coina! Hvala svima od srca!`,
    `Cilj od ${cilj} coina je ispunjen! Hvala vam, vi ste najbolja publika!`,
  ]);
}

export function niz(ime, broj, bonus) {
  const i = imeZaGovor(ime);
  return nasumicno([
    `${i} je u nizu, ${broj} tačna za redom! Bonus ${bonus} poena!`,
    `Neverovatno, ${i} ima ${broj} tačna odgovora zaredom! Plus ${bonus} bonus poena!`,
  ]);
}

export function zanimljivost(z) {
  return `Da li ste znali? ${z}`;
}

export function glasanje(oblasti) {
  const [a, b, c] = oblasti;
  return nasumicno([
    `Vi birate oblast sledeće runde! Napišite jedan za ${a}, dva za ${b} ili tri za ${c}!`,
    `Glasanje! Koja oblast sledeća? Jedan je ${a}, dva je ${b}, tri je ${c}. Pišite broj u komentarima!`,
  ]);
}

export function pobedilaOblast(oblast, glasova) {
  if (!glasova) return `Niko nije glasao, pa biram ja: ${oblast}!`;
  return nasumicno([
    `Izglasali ste: ${oblast}!`,
    `Pobedila je oblast ${oblast}! Idemo!`,
  ]);
}

// ---------------------------------------------------------------- Pogodi reč / Pogodi državu

export function pitanjeIgra(vrsta, prviTrag, odgovor, zlatno = false) {
  const slova = [...odgovor].filter((c) => c !== ' ').length;
  const zl = zlatno ? 'I to zlatna, duplo poena! ' : '';
  if (vrsta === 'drzava') {
    return `${nasumicno([
      'Igra: pogodi državu!',
      'A sad malo geografije! Pogodi državu!',
      'Pažnja, putujemo! Koja je ovo država?',
      'Pogađamo državu! Pišite ime države u komentarima!',
    ])} ${zl}Prvi trag: ${prviTrag}`;
  }
  return `${nasumicno([
    `Igra: pogodi reč! Ima ${slova} slova.`,
    `Pogodi reč! Reč ima ${slova} slova, pišite celu reč u komentarima!`,
    `Vreme je za reč! ${slova} slova. Ko će prvi?`,
    `Ajmo, pogađamo reč od ${slova} slova!`,
  ])} ${zl}Trag: ${prviTrag}`;
}

export function noviTrag(trag, broj) {
  return `${nasumicno([`Novi trag:`, `Trag broj ${broj}:`, `Pomažem vam:`, `Evo još jednog traga:`])} ${trag}`;
}

export function pogodioPrvi(ime, poeni, sekundi) {
  const i = imeZaGovor(ime);
  return nasumicno([
    `${i} je pogodio! ${poeni} poena! Ostali imaju još ${sekundi} sekundi!`,
    `Bravo, ${i}! Imamo prvi pogodak! Još ${sekundi} sekundi za ostale!`,
    `Pogodak od ${i}! Brzo, ostalo je ${sekundi} sekundi!`,
  ]);
}

export function rezultatIgra(vrsta, odgovor, prvi, brojTacnih) {
  const sta = vrsta === 'drzava' ? 'Tražena država je' : 'Tražena reč je';
  const rec = odgovor.charAt(0) + odgovor.slice(1).toLowerCase();
  if (!prvi) {
    return `${sta} ${rec}! ${nasumicno([
      'Niko nije pogodio, ova je bila zeznuta!',
      'Ovog puta niste uspeli, sledeća je vaša!',
      'Hmm, bila je teška. Idemo dalje!',
    ])}`;
  }
  const ostali = brojTacnih > 1 ? ` Pogodilo vas je ukupno ${brojTacnih}.` : '';
  return `${sta} ${rec}! Prvi je pogodio ${imeZaGovor(prvi.ime)}.${ostali}`;
}

// ---------------------------------------------------------------- timovi

export function timRunde(ime, poeni) {
  return nasumicno([
    `Najbolji tim runde je ${ime} sa ${poeni} poena!`,
    `Među timovima ovu rundu je dobio tim ${ime}, ${poeni} poena!`,
    `A od timova, rundu nosi ${ime}! Svaka čast!`,
  ]);
}
