// Šta Profesor Sova govori. Svaka funkcija bira nasumičnu varijantu da ne zvuči isto.
import { nasumicno, imeZaGovor } from './tekst.js';

const SLOVA = ['A', 'B', 'C', 'D'];

export function dobrodoslica(config) {
  return nasumicno([
    `Dobro veče, dragi moji! Ja sam ${config.imeVoditelja} i počinje ${config.nazivKviza.toLowerCase()}! Odgovore pišete u komentarima, slovo A, B ili C. Ko prvi tačno odgovori, dobija najviše poena!`,
    `Dobro došli na ${config.nazivKviza.toLowerCase()}! ${config.imeVoditelja} vas pozdravlja. Pravila su prosta: napišite A, B ili C u komentarima. Što brže odgovorite, to više poena!`,
  ]);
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

export function pozivNaBonus(config) {
  const recenice = [
    `Dok čekamo sledeće pitanje, tapkajte ekran! Svakih ${config.tapkanjaZaPoen} tapkanja donosi poen.`,
    `Mala pauza! Ko tapka ekran, skuplja dodatne poene za tabelu.`,
    `Sledeće pitanje stiže uskoro. Tapkanje ekrana vam donosi bonus poene!`,
  ];
  if (config.poenaPoCoinu > 0) {
    const p = Math.round(config.poenaPoCoinu * 100) / 100;
    const ruza = p === 1 ? 'jedan poen' : `${p} poena`;
    recenice.push(
      `Pošaljite poklon i odmah dobijate poene, i bez tačnog odgovora! Jedna ruža je ${ruza}!`,
      `Pokloni donose najviše poena! Svaki coin je ${ruza}, odmah na vašem računu!`,
      `Želite na vrh tabele? Pošaljite poklon! Svaki coin vredi ${ruza}!`,
    );
  }
  if (config.poenaZaDeljenje > 0) {
    recenice.push(
      `Podelite live sa drugarima! Deljenje vam donosi ${config.poenaZaDeljenje} poena.`,
      `Ko podeli live, dobija ${config.poenaZaDeljenje} bonus poena! Što više drugara, to bolji kviz!`,
    );
  }
  return nasumicno(recenice);
}

export function krajRunde(runda, pobednik) {
  if (!pobednik) return `Kraj runde ${runda}! Niko nije osvojio poene, idemo u novu rundu!`;
  const ime = imeZaGovor(pobednik.ime);
  return nasumicno([
    `Kraj runde ${runda}! Pobednik runde je ${ime} sa ${pobednik.runda} poena! Aplauz! Nova runda počinje za par trenutaka.`,
    `I to je kraj runde ${runda}! Najviše poena u ovoj rundi ima ${ime}, čak ${pobednik.runda}! Bravo! Spremite se za novu rundu.`,
  ]);
}

export function hvalaNaPoklonu(ime, poklon, poeni) {
  const i = imeZaGovor(ime);
  return nasumicno([
    `Hvala ti ${i} na poklonu ${poklon}! Plus ${poeni} poena za tebe!`,
    `Stiže poklon ${poklon} od ${i}! Hvala ti puno! Dobijaš ${poeni} poena!`,
    `Vau, ${i}, hvala ti na poklonu ${poklon}! ${poeni} poena ide na tvoj račun!`,
  ]);
}

/** lista: [{ ime, poeni }] – više ljudi je poslalo poklone u isto vreme */
export function hvalaNaPoklonimaVise(lista) {
  const prvih = lista.slice(0, 4).map((x) => `${imeZaGovor(x.ime)}, plus ${x.poeni}`);
  const ostali = lista.length > 4 ? ' i svima ostalima' : '';
  return `Hvala vam na poklonima! ${prvih.join('! ')}${ostali}! Poeni su upisani!`;
}

export function pauza() {
  return 'Kratka pauza, odmah se vraćamo!';
}

export function superPitanje() {
  return nasumicno([
    'Ovo je SUPER PITANJE, vredi trostruke poene!',
    'Super pitanje! Tačan odgovor sada nosi tri puta više poena!',
  ]);
}

export function ciljDostignut(cilj) {
  return nasumicno([
    `Bravo! Zajedno ste skupili ${cilj} coina! Hvala svima! Sledeće pitanje vredi TROSTRUKE poene!`,
    `Cilj od ${cilj} coina je ispunjen! Hvala vam! Spremite se, sledeće pitanje je SUPER pitanje, tri puta više poena!`,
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
