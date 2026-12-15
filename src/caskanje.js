// Ono čime Sova popunjava tišinu: vicevi (za sve uzraste), zanimljivosti (proverene) i
// ankete za publiku. Slobodno dodaj svoje – svaka rečenica u navodnicima, iza nje zarez.

export const VICEVI = [
  'Zašto je knjiga iz matematike tužna? Zato što ima previše problema!',
  'Šta kaže nula osmici? Lep ti je kaiš!',
  'Učiteljica pita Pericu: Perice, pokaži Ameriku na karti. Perica pokaže. Bravo! A sad, deco, ko je otkrio Ameriku? Perica!',
  'Šta kaže jedan zid drugom zidu? Vidimo se na ćošku!',
  'Perica kasni u školu. Učiteljica pita: zašto kasniš? Perica kaže: pa piše na tabli, škola, uspori!',
  'Mama, u školi me zovu zaboravni! A ko te tako zove? Ko? Šta?',
  'Zašto ribe ne igraju tenis? Boje se mreže!',
  'Doktore, svi me ignorišu! Sledeći, molim!',
  'Doktore, mislim da sam nevidljiv! Ko je to rekao?',
  'Konobar, u mojoj supi je muva! Tiše, molim vas, i ostali će hteti!',
  'Zašto je matematičar uvek miran? Zna da svaki problem ima rešenje!',
  'Koji je najhladniji grad na svetu? Brrrrlin!',
  'Koja životinja najbolje računa? Hobotnica, ima osam krakova za brojanje!',
  'Zašto pčele zuje? Zato što ne znaju reči pesme!',
  'Zašto je kalendar uvek tužan? Dani su mu odbrojani!',
  'Šta kaže more obali? Ništa, samo maše!',
  'Koji je najbolji lek za tremu na kvizu? Odgovor C! Šalim se, nemojte me slušati!',
  'Moj komšija je toliko spor da ga na kvizu pitanja čekaju!',
  'Kaže sova sovi: što si budna danju? Igram kviz, šta ću!',
  'Tata pita Pericu: kad je Tesla bio tvojih godina, učio je po ceo dan! Perica kaže: a kad je bio tvojih godina, bio je slavan!',
  'Kako se zove medved koji nema zube? Gumeni meda!',
  'Zašto je kompjuter otišao kod doktora? Uhvatio je virus!',
  'Šta radi krava kad joj je dosadno? Gleda muuuvi!',
  'Perica, koliko je dva i dva? Četiri. Dobro je. Kako dobro, savršeno je!',
  'Kaže jaje kokoški: mama, a ko je bio prvi? Kokoška kaže: nemoj sad, pišem kviz!',
  'Zašto se banana namazala kremom za sunčanje? Da se ne bi oljuštila!',
  'Šta je crveno i ide gore-dole? Paradajz u liftu!',
  'Šta kaže olovka gumici? Ti stalno brišeš moj trud!',
  'Kako se zove dinosaurus koji spava? Dino-hrče!',
];

// samo kad je uključena "šaljiva Sova"
export const VICEVI_SALJIVI = [
  'Kaže Perica učiteljici: ja nisam kriv što ne znam, vi ste me to pitali! E, tako i vi meni u komentarima!',
  'Zašto sova ne igra karte? Zato što svi znaju da vara, majke mi! Ne ja, druga sova!',
  'Ovaj kviz je kao komšija: bučan, radoznao i uvek zna sve. Samo što komšija ne daje poene!',
]

export const ZANIMLJIVOSTI = [
  'Hobotnica ima tri srca i plavu krv!',
  'Med se nikad ne kvari. Arheolozi su našli med star hiljadama godina, i još je bio jestiv!',
  'Banana je, po botanici, bobica, a jagoda nije!',
  'Najkraći rat u istoriji trajao je oko 38 minuta, između Britanije i Zanzibara!',
  'Sove ne mogu da pomeraju oči, zato okreću glavu skoro skroz unazad!',
  'Ajfelova kula je leti viša i do 15 centimetara, jer se metal širi na toploti!',
  'Dan na Veneri traje duže od godine na Veneri!',
  'Ljudsko telo odraslog čoveka ima 206 kostiju, a beba ih ima skoro 300!',
  'Flamingosi su roze zbog hrane koju jedu, malih račića i algi!',
  'Dunav protiče kroz deset država i četiri prestonice, među njima i Beograd!',
  'Nikola Tesla je rođen 1856. godine u Smiljanu, i imao je preko 300 patenata!',
  'Mesec se svake godine udalji od Zemlje oko 4 centimetra!',
  'Svetlosti sa Sunca treba oko 8 minuta da stigne do nas!',
  'Svaka zebra ima svoje pruge, ne postoje dve iste!',
  'Koale spavaju i do 20 sati dnevno!',
  'Žirafa ima isto toliko vratnih pršljenova kao i čovek, samo sedam!',
  'Kolibri može da leti unazad!',
  'Jedna pčela za ceo život napravi samo oko dvanaestinu kašičice meda!',
  'Kineski zid se ne vidi golim okom iz svemira, to je samo mit!',
  'Na Islandu skoro da nema komaraca!',
  'U šahu postoji više mogućih partija nego atoma u vidljivom svemiru!',
  'Mona Liza nema obrve!',
  'Najmanja država na svetu je Vatikan!',
  'Rusija ima čak 11 vremenskih zona!',
  'Australija je šira od Meseca!',
  'Delfini spavaju sa jednim okom otvorenim!',
  'Pas razaznaje mirise desetine hiljada puta bolje od čoveka!',
  'Puževi imaju hiljade sitnih zuba!',
  'Srce plavog kita teži oko 180 kilograma!',
  'Mravi nemaju pluća, dišu kroz sitne otvore na telu!',
  'Kengur ne može lako da hoda unazad!',
  'Krokodili ne mogu da isplaze jezik!',
  'Sove imaju po tri kapka na svakom oku!',
  'Najviši vodopad na svetu je Anđeoski vodopad u Venecueli, visok skoro kilometar!',
  'Saturn je toliko lagan da bi, kad bi postojala dovoljno velika kada, plutao na vodi!',
];

/**
 * Ankete: izbor = dve opcije (Sova prebroji glasove), bez izbora = Sova pročita nekoliko odgovora.
 * reci = šta ljudi pišu (bez kvačica, malim slovima).
 */
export const ANKETE = [
  { pitanje: 'Anketa! Burek ili pica? Pišite u komentarima, prebrojaću!', izbor: [
    { ime: 'Burek', reci: ['burek', 'bureka', 'pita'], komentar: 'Svaka čast, tradicija je tradicija!' },
    { ime: 'Pica', reci: ['pica', 'pizza', 'picu'], komentar: 'Italijani bi bili ponosni!' }] },
  { pitanje: 'Pitanje za vas: kafa ili čaj? Pišite, brojim!', izbor: [
    { ime: 'Kafa', reci: ['kafa', 'kafu', 'kava', 'kavu', 'coffee'], komentar: 'Zato ste tako budni!' },
    { ime: 'Čaj', reci: ['caj', 'cajevi', 'tea'], komentar: 'Mudro, kao sova!' }] },
  { pitanje: 'Leto ili zima? Napišite šta više volite!', izbor: [
    { ime: 'Leto', reci: ['leto', 'ljeto'], komentar: 'More, sunce, sladoled!' },
    { ime: 'Zima', reci: ['zima', 'zimu'], komentar: 'Sneg i topla soba, razumem vas!' }] },
  { pitanje: 'Mačke ili psi? Pišite u komentarima!', izbor: [
    { ime: 'Psi', reci: ['psi', 'pas', 'kuce', 'kuca', 'pse', 'psa'], komentar: 'Najverniji prijatelji!' },
    { ime: 'Mačke', reci: ['macke', 'macka', 'mace', 'maca', 'macku'], komentar: 'Mačke će biti zadovoljne, ako ih uopšte zanima!' }] },
  { pitanje: 'More ili planina? Gde biste sad najradije bili?', izbor: [
    { ime: 'More', reci: ['more', 'moru', 'plaza'], komentar: 'Čujem talase odavde!' },
    { ime: 'Planina', reci: ['planina', 'planinu', 'planine'], komentar: 'Svež vazduh i šuma, sovi se to sviđa!' }] },
  { pitanje: 'Slatko ili slano? Šta biste sad pojeli?', izbor: [
    { ime: 'Slatko', reci: ['slatko', 'cokolada', 'kolac'], komentar: 'Mali slatkiši vole kviz!' },
    { ime: 'Slano', reci: ['slano', 'cips', 'kokice'], komentar: 'Kokice uz kviz, savršeno!' }] },
  { pitanje: 'Jutro ili noć? Kad ste najpametniji?', izbor: [
    { ime: 'Noć', reci: ['noc', 'nocu', 'vece', 'uvece'], komentar: 'Kao prave sove!' },
    { ime: 'Jutro', reci: ['jutro', 'ujutru', 'ujutro'], komentar: 'Rani ustajete, svaka čast!' }] },
  { pitanje: 'Napišite iz kog grada nas gledate! Pročitaću neke!', citanje: 'Gledate nas sa svih strana! Evo:' },
  { pitanje: 'Koje vam je omiljeno jelo? Napišite, pročitaću!', citanje: 'Ogladneo sam! Pišete:' },
  { pitanje: 'Koja vam je omiljena životinja? Pišite u komentarima!', citanje: 'Pravi zoološki vrt! Evo:' },
  { pitanje: 'Napišite jednom rečju kako vam je danas bilo!', citanje: 'Evo kako ste:' },
  { pitanje: 'Koji vam je omiljeni sport? Napišite!', citanje: 'Pravi sportisti! Pišete:' },
];
