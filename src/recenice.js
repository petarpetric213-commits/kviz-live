// Šta Profesor Sova govori. Svaka funkcija bira nasumičnu varijantu da ne zvuči isto.
import { nasumicno, imeZaGovor } from './tekst.js';

const SLOVA = ['A', 'B', 'C', 'D'];

const DANI = ['nedelja', 'ponedeljak', 'utorak', 'sreda', 'cetvrtak', 'petak', 'subota'];
const DANI_LEPO = { nedelja: 'nedelju', ponedeljak: 'ponedeljak', utorak: 'utorak', sreda: 'sredu', cetvrtak: 'četvrtak', petak: 'petak', subota: 'subotu' };
/** Da li je danas veliko finale (FINALE_DAN). */
export function jeFinale(config, datum = new Date()) {
  const dan = String(config.finaleDan || '').replace('č', 'c');
  return DANI.includes(dan) && DANI[datum.getDay()] === dan;
}
export function najavaFinala(config) {
  const dan = String(config.finaleDan || '').replace('č', 'c');
  if (!DANI.includes(dan)) return null;
  return nasumicno([
    `Ne zaboravite: u ${DANI_LEPO[dan]} je VELIKO FINALE! Svi poeni duplo! Zapratite da ne propustite!`,
    `Najava: ${DANI_LEPO[dan]} je dan velikog finala, duplo poena za svaki tačan odgovor! Dođite sa drugarima!`,
  ]);
}

export function dobrodoslica(config, finale = false) {
  const timovi = config.timovi ? ' Napišite i ime svoje zemlje, Srbija, BiH, Hrvatska, Crna Gora, i igrate za svoj tim!' : '';
  const runde = String(config.runde || 'mesano').split(',').map((x) => x.trim());
  const igre = runde.some((x) => x === 'reci' || x === 'zabava')
    ? ' Runde se smenjuju: klasična pitanja, pogađanje reči i država, pa zabavne igre, tačno ili netačno, pogodi broj, brzi prsti i emodži!'
    : config.igraNaSvakih > 0 ? ' Između pitanja pogađamo i reči i države!' : '';
  return `${nasumicno([
    `Dobro veče, dragi moji! Ja sam ${config.imeVoditelja} i počinje ${config.nazivKviza.toLowerCase()}! Odgovore pišete u komentarima, slovo A, B ili C. Ko prvi tačno odgovori, dobija najviše poena!`,
    `Dobro došli na ${config.nazivKviza.toLowerCase()}! ${config.imeVoditelja} vas pozdravlja. Pravila su prosta: napišite A, B ili C u komentarima. Što brže odgovorite, to više poena!`,
  ])}${finale ? ' Večeras je VELIKO FINALE, svi poeni su DUPLO!' : ''}${igre}${timovi}`;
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

export function hvalaNaPracenju(imena) {
  const ko = imena.slice(0, 3).map(imeZaGovor);
  const ostali = imena.length > 3 ? ' i svima ostalima' : '';
  if (ko.length === 1) {
    return nasumicno([
      `${ko[0]}, hvala ti što si zapratio! Dobrodošao u ekipu!`,
      `Hvala na praćenju, ${ko[0]}! Sad si naš, nema nazad!`,
      `${ko[0]} je zapratio! Hvala ti, legendo!`,
    ]);
  }
  return nasumicno([
    `Hvala na praćenju, ${ko.join(', ')}${ostali}! Ekipa raste!`,
    `${ko.join(', ')}${ostali}, hvala što ste zapratili! Dobrodošli!`,
  ]);
}

export function pauza() {
  return 'Kratka pauza, odmah se vraćamo!';
}

export function noviPodrzavalac(ime, bioJe) {
  const ko = imeZaGovor(ime);
  return bioJe
    ? nasumicno([
      `Uuu, imamo novog podržavaoca večeri! ${ko} je preuzeo prvo mesto! Hvala ti, legendo!`,
      `${ko} je sada podržavalac večeri, slika ti je gore na ekranu! Hvala ti od srca!`,
      `Promena na vrhu! Novi podržavalac večeri je ${ko}! Ajmo aplauz!`,
    ])
    : nasumicno([
      `${ko} je prvi podržavalac večeri, slika ti je gore na ekranu! Hvala ti puno!`,
      `Imamo podržavaoca večeri, to je ${ko}! Hvala ti, ti si car!`,
    ]);
}

export function tapZaSve(cilj) {
  return nasumicno([
    `Uuu, istapkali ste ${cilj} puta! Sledeće pitanje je DUPLO za sve! Bravo, publiko!`,
    `Tapkanje je uspelo! ${cilj} tapkanja! Sledeće pitanje nosi duple poene za svakoga!`,
    `Ekran se pregrejao od tapkanja! Sledeće pitanje je duplo za sve vas!`,
  ]);
}

export function ciljDostignut(cilj) {
  return nasumicno([
    `Bravo! Zajedno ste skupili ${cilj} coina! Hvala svima od srca!`,
    `Cilj od ${cilj} coina je ispunjen! Hvala vam, vi ste najbolja publika!`,
  ]);
}

export function dobioDzoker(imena) {
  const i = imena.slice(0, 3).map(imeZaGovor).join(', ');
  return nasumicno([
    `${i} ${imena.length > 1 ? 'dobijaju' : 'dobija'} DŽOKER! Napišite uzvičnik džoker na nekom pitanju i taj odgovor vredi duplo!`,
    `Džoker za: ${i}! Kucaj uzvičnik džoker pre odgovora i poeni su duplo!`,
  ]);
}
export function koristiDzoker(ime) {
  const i = imeZaGovor(ime);
  return nasumicno([`${i} igra na džoker! Ako pogodi – duplo poena!`, `Uuu, ${i} baca džoker na sto! Sad ili nikad!`, `Džoker! ${i} rizikuje za duple poene!`]);
}
export function pitanjeOdGledaoca(autor) {
  const i = imeZaGovor(autor);
  return nasumicno([`Ovo pitanje nam šalje ${i}!`, `Pitanje od gledaoca – hvala, ${i}!`, `Pitanje smišlja ${i} – da vidimo ko zna!`]);
}
export function nizDolazaka(ime, dana) {
  const i = imeZaGovor(ime);
  return nasumicno([`${i} je tu ${dana}. dan zaredom! Svaka čast na vernosti!`, `Pozdrav za ${i}, ${dana} dana zaredom na kvizu! Legenda!`, `${i}, ${dana}. dan zaredom! Ti si pravi stalni gost!`]);
}
export function novaTitula(ime, titula) {
  const i = imeZaGovor(ime);
  return nasumicno([`Čestitamo! ${i} dobija titulu ${titula}!`, `${i} je sada ${titula}! Aplauz!`, `Nova titula: ${i} postaje ${titula}!`]);
}
export function gradovi(lista) {
  const t = lista.slice(0, 3).map((g) => `${g.grad} ${g.broj}`).join(', ');
  return nasumicno([`Najviše vas je iz: ${t}! Pozdrav svima!`, `Gradovi večeras: ${t}! Ko će da ih prestigne?`]);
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
  if (vrsta === 'emoji') {
    return `${nasumicno([
      'Pogodi reč iz emodžija! Pogledajte tablu!',
      'Emodži zagonetka! Šta znače ove sličice na tabli?',
      'Gledajte tablu! Koju reč kriju ovi emodžiji?',
    ])} ${zl}Reč ima ${slova} slova.`;
  }
  if (vrsta === 'brzi') {
    return `${nasumicno(['Brzi prsti!', 'Ko je najbrži na tastaturi?', 'Brzi prsti, spremni?'])} ${zl}Ko prvi napiše reč: ${odgovor.toLowerCase()}!`;
  }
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
  if (vrsta === 'brzi') {
    if (!prvi) return 'Niko nije stigao da napiše? Pa šta radite, ljudi!';
    return `Najbrži prsti na Balkanu: ${imeZaGovor(prvi.ime)}!${brojTacnih > 1 ? ` Stiglo vas je ${brojTacnih}.` : ''}`;
  }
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

// ---------------------------------------------------------------- nove igre i runde

export function pitanjeTN(br, tekstPitanja, predlog, zlatno = false) {
  const uvod = zlatno ? 'Zlatno pitanje, duplo poena!' : nasumicno(['Tačno ili netačno?', 'Da vidimo da li me hvatate u laži!', 'Pažnja, Sova tvrdi nešto!', 'Tačno ili netačno, pišite T ili N!']);
  return `${uvod} ${tekstPitanja} Sova kaže: ${predlog}! Tačno ili netačno?`;
}

export function rezultatTN(bilaTacno, pravi, prvi, brojTacnih) {
  const sta = bilaTacno
    ? `Tačno! ${pravi} je pravi odgovor!`
    : `Netačno! Lagao sam vas, ${nasumicno(['hehe', 'izvinite', 'priznajem'])}! Pravi odgovor je ${pravi}.`;
  if (!prvi) return `${sta} Niko nije pogodio!`;
  return `${sta} Prvi je bio ${imeZaGovor(prvi.ime)}!${brojTacnih > 1 ? ` Tačnih: ${brojTacnih}.` : ''}`;
}

export function pitanjeBroj(tekstPitanja, zlatno = false) {
  const uvod = nasumicno(['Pogodi broj!', 'Procena! Napišite broj!', 'Ko je najbliži, pobeđuje!']);
  return `${uvod} ${zlatno ? 'Zlatno, duplo poena! ' : ''}${tekstPitanja} Napišite broj u komentarima, najbliži dobija najviše poena!`;
}

export function rezultatBroj(odgovor, jedinica, najblizi, brojProcena) {
  const broj = `${odgovor}${jedinica ? ` ${jedinica}` : ''}`;
  if (!najblizi) return `Tačan odgovor je ${broj}! Niko nije ni probao, ajde bre!`;
  const tacno = najblizi.broj === odgovor;
  const ko = imeZaGovor(najblizi.ime);
  return tacno
    ? `Tačan odgovor je ${broj}! ${ko} je pogodio u dlaku! Neverovatno! ${najblizi.poeni} poena!`
    : `Tačan odgovor je ${broj}! Najbliži je bio ${ko}, rekao je ${najblizi.broj}! ${brojProcena > 4 ? `Stiglo je ${brojProcena} procena, top pet dobija poene!` : ''}`;
}

export function najavaRunde(tip, runda) {
  const r = `Runda ${runda}:`;
  if (tip === 'reci') return `${r} ${nasumicno(['pogađamo reči i države! Pišite cele reči!', 'reči i države! Pazite na tragove!'])}`;
  if (tip === 'zabava') return `${r} ${nasumicno(['zabavna runda! Tačno ili netačno, pogodi broj, brzi prsti i emodži zagonetke!', 'mešamo sve! Biće svega i svačega!'])}`;
  if (tip === 'abc') return `${r} ${nasumicno(['klasika, A, B ili C!', 'pitanja sa tri odgovora, A, B ili C!'])}`;
  return `${r} idemo!`;
}

// Šaljiva (malo bezobrazna) Sova – samo blage šale, bez pravih psovki
export function zacinNiko() {
  return nasumicno([
    'Ajde bre, ljudi, pa to zna i moja baba!',
    'Majke mi, ovo je bilo lako!',
    'Do đavola, nijedan! Sramota!',
    'Kog vraga radite, gledate telefon umesto kviza? A, da, gledate telefon!',
    'Sto mu gromova, pa nemojte me bruke!',
    'Jao, bre, idem da plačem u ćošak.',
    'E, ovo ću da zapamtim. Bruka i sramota!',
  ]);
}

export function zacinPogodak(ime) {
  const i = imeZaGovor(ime);
  return nasumicno([
    `${i}, pa ti si mašina, bre!`,
    `Ma, ${i}, sigurno si guglao! Šalim se, svaka čast!`,
    `${i}, majke mi, ti si genije!`,
    `Ej, ${i}, polako, ostavi nešto i drugima!`,
  ]);
}

export function probaGlasa() {
  return nasumicno([
    'Ajmo ljudi, evo me! Ovako sad zvučim! Ko je spreman za kviz? Pišite u komentarima!',
    'Dobro veče, dragi moji! Sova je tu i vrela je atmosfera! Ajmo, ajmo, ajmo!',
    'Halo, halo! Da li me čujete? Ako me čujete, napišite jedan u komentarima!',
  ]);
}

export function uskoro(minuta, naziv) {
  const kad = minuta >= 2 ? `${minuta} minuta` : minuta === 1 ? 'jedan minut' : 'par sekundi';
  return nasumicno([
    `Dobro veče, ekipo! ${naziv} počinje za ${kad}! Pozovite drugare, podelite live i napišite odakle gledate!`,
    `Ajmo ljudi, dobro došli! Za ${kad} krećemo sa kvizom! Dok čekamo, napišite iz kog ste grada!`,
  ]);
}

export function uskoroMinut() {
  return nasumicno([
    'Još samo jedan minut do kviza! Zagrejte prste i pozovite drugare!',
    'Minut do početka! Ko je spreman, neka napiše jedan!',
  ]);
}

export function krajLiva(top, podrzavalac, sledeci) {
  const [prvi, drugi, treci] = top;
  let t = 'To je to za večeras, ekipo! ';
  if (prvi) t += `Pobednik večeri je ${imeZaGovor(prvi.ime)} sa ${prvi.poeni} poena! `;
  if (drugi) t += `Drugi je ${imeZaGovor(drugi.ime)}${treci ? `, treći ${imeZaGovor(treci.ime)}` : ''}! `;
  if (podrzavalac) t += `Veliko hvala podržavaocu večeri, ${imeZaGovor(podrzavalac.ime)}! `;
  t += sledeci ? `Vidimo se ${sledeci}! Zapratite da ne propustite! Laku noć!` : 'Zapratite da ne propustite sledeći kviz! Laku noć!';
  return t;
}

export function najavaDuela(a, b) {
  return nasumicno([
    `A posle pauze, DUEL! ${imeZaGovor(a)} protiv ${imeZaGovor(b)}! Navijajte!`,
    `Spremite se za duel: ${imeZaGovor(a)} protiv ${imeZaGovor(b)}! Ko će odneti duple poene?`,
  ]);
}

export function duel(a, b, tekst, opcije) {
  const uvod = nasumicno([
    `DUEL! ${imeZaGovor(a)} protiv ${imeZaGovor(b)}! Samo njih dvojica odgovaraju, a vi navijajte, napišite jedan ili dva!`,
    `Vreme je za duel! Levo ${imeZaGovor(a)}, desno ${imeZaGovor(b)}! Publika, jedan ili dva, za koga navijate?`,
  ]);
  return `${uvod} Pitanje: ${tekst} ${opcije.map((o, i) => `${'ABC'[i]}: ${o}.`).join(' ')}`;
}

export function duelRezultat(slovo, odgovor, pobednik, bonus) {
  return pobednik
    ? nasumicno([
      `Tačan odgovor je ${slovo}, ${odgovor}! Duel dobija ${imeZaGovor(pobednik)}! Plus ${bonus} poena! Šampionski!`,
      `${slovo}, ${odgovor}! ${imeZaGovor(pobednik)} je brži i pobeđuje u duelu! ${bonus} poena ide pravo na tabelu!`,
    ])
    : `Tačan odgovor je ${slovo}, ${odgovor}! Niko nije pogodio, duel je nerešen! Ajde bre, momci!`;
}
