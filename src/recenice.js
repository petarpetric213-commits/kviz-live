// Šta Profesor Sova govori. Svaka funkcija bira nasumičnu varijantu da ne zvuči isto.
import { nasumicno, imeZaGovor } from './tekst.js';

const SLOVA = ['A', 'B', 'C', 'D'];

export function dobrodoslica(config) {
  return nasumicno([
    `Dobro veče, dragi moji! Ja sam ${config.imeVoditelja} i počinje ${config.nazivKviza.toLowerCase()}! Odgovore pišete u komentarima, slovo A, B ili C. Ko prvi tačno odgovori, dobija najviše poena!`,
    `Dobro došli na ${config.nazivKviza.toLowerCase()}! ${config.imeVoditelja} vas pozdravlja. Pravila su prosta: napišite A, B ili C u komentarima. Što brže odgovorite, to više poena!`,
  ]);
}

export function pitanje(br, tekstPitanja, opcije, poslednje) {
  const uvod = poslednje
    ? nasumicno(['Poslednje pitanje u ovoj rundi!', 'I evo poslednjeg pitanja runde!'])
    : nasumicno([`Pitanje broj ${br}.`, `Pitanje ${br}.`, `Idemo dalje, pitanje ${br}.`, `Pažnja, pitanje ${br}.`]);
  const ponudjeno = opcije.map((o, i) => `${SLOVA[i]}: ${o}`).join('. ');
  return `${uvod} ${tekstPitanja} ${ponudjeno}.`;
}

export function rezultat(tacnoSlovo, tacnoTekst, prvi, brojTacnih, poeniZaPrvog = 100) {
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
    `Hvala ti ${i} na poklonu! Plus ${poeni} poena za tebe!`,
    `${i}, hvala na poklonu ${poklon}! Dobijaš ${poeni} poena!`,
    `Vau, ${i}, hvala ti! ${poeni} poena ide na tvoj račun!`,
  ]);
}

export function hvalaNaPoklonimaVise(imena) {
  const spisak = imena.slice(0, 3).map(imeZaGovor).join(', ');
  return `Hvala na poklonima: ${spisak}! Bonus poeni su upisani!`;
}

export function pauza() {
  return 'Kratka pauza, odmah se vraćamo!';
}
