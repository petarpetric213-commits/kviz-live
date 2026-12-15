// Čitanje podešavanja iz "podesavanja.env" (ili primera ako fajl još ne postoji).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

export const KOREN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const glavni = path.join(KOREN, 'podesavanja.env');
const primer = path.join(KOREN, 'podesavanja.primer.env');
const izvor = fs.existsSync(glavni) ? glavni : primer;
const ucitano = dotenv.parse(fs.readFileSync(izvor, 'utf8').replace(/^\uFEFF/, ''));

/**
 * Nadogradnja podešavanja: ko još ima stare podrazumevane vrednosti u podesavanja.env,
 * dobija nove (ono što je sam menjao ostaje kako je upisao).
 *  v2: manje poena za odgovore i tapkanje, više za poklone
 *  v3: brže runde, 50 tapkanja = 1 poen
 */
const NADOGRADNJE = [
  { verzija: 2, promene: {
    POENI_ZA_PRVOG: ['100', '50'], POENI_KORAK: ['10', '5'], POENI_MINIMUM: ['10', '5'],
    TAPKANJA_ZA_POEN: ['10', '20'], POENA_PO_COINU: ['1', '10'], MAKS_POENA_PO_POKLONU: ['100', '0'],
  } },
  { verzija: 3, promene: {
    VREME_ZA_ODGOVOR: ['20', '15'], PAUZA_POSLE_ODGOVORA: ['25', '12'], PITANJA_PO_RUNDI: ['10', '7'],
    PAUZA_POSLE_RUNDE: ['30', '20'], TAPKANJA_ZA_POEN: ['20', '50'],
  } },
];
const POSLEDNJA_VERZIJA = NADOGRADNJE[NADOGRADNJE.length - 1].verzija;
export const nadogradjeno = {};
if (izvor === glavni) {
  const bila = Number(ucitano.VERZIJA_BODOVANJA) || 1;
  for (const { verzija, promene } of NADOGRADNJE) {
    if (verzija <= bila) continue;
    for (const [env, [staro, novo]] of Object.entries(promene)) {
      if (String(ucitano[env] ?? '').trim() === staro) { ucitano[env] = novo; nadogradjeno[env] = novo; }
    }
  }
  if (bila < POSLEDNJA_VERZIJA) nadogradjeno.VERZIJA_BODOVANJA = String(POSLEDNJA_VERZIJA);
}


/**
 * Podešavanja koja se mogu menjati i uživo, sa kontrolne table.
 * env = ime u podesavanja.env, podr = podrazumevano, min/max = dozvoljeno.
 */
export const PODESIVO = {
  muzikaJacina:        { env: 'MUZIKA_JACINA', podr: 6, min: 0, max: 50, grupa: 'Muzika', opis: 'Jačina muzike u pozadini (%) – 3 do 8 je "jedva se čuje"' },
  odbrojavanje:        { env: 'ODBROJAVANJE_MINUTA', podr: 2, min: 0, max: 30, grupa: 'Vreme', opis: 'Ekran „Počinjemo uskoro“ kad upališ live (minuta, 0 = odmah kviz)' },
  vremeZaOdgovor:      { env: 'VREME_ZA_ODGOVOR', podr: 15, min: 5, max: 120, grupa: 'Vreme', opis: 'Vreme za odgovor (sekundi)' },
  kasnjenjeStreama:    { env: 'KASNJENJE_STREAMA', podr: 5, min: 0, max: 20, grupa: 'Vreme', opis: 'Kašnjenje live-a: posle isteka sata odgovori se primaju još (sekundi)' },
  pauzaPosleOdgovora:  { env: 'PAUZA_POSLE_ODGOVORA', podr: 12, min: 3, max: 300, grupa: 'Vreme', opis: 'Pauza posle tačnog odgovora (sekundi)' },
  pitanjaPoRundi:      { env: 'PITANJA_PO_RUNDI', podr: 7, min: 1, max: 100, grupa: 'Vreme', opis: 'Pitanja u jednoj rundi' },
  pauzaPosleRunde:     { env: 'PAUZA_POSLE_RUNDE', podr: 20, min: 3, max: 600, grupa: 'Vreme', opis: 'Pauza posle runde (sekundi)' },
  poeniZaPrvog:        { env: 'POENI_ZA_PRVOG', podr: 50, min: 1, max: 100000, grupa: 'Poeni za odgovor', opis: 'Poeni za prvi tačan odgovor' },
  poeniKorak:          { env: 'POENI_KORAK', podr: 5, min: 0, max: 100000, grupa: 'Poeni za odgovor', opis: 'Za koliko manje dobija svaki sledeći' },
  poeniMinimum:        { env: 'POENI_MINIMUM', podr: 5, min: 0, max: 100000, grupa: 'Poeni za odgovor', opis: 'Najmanje poena za tačan odgovor' },
  igraNaSvakih:        { env: 'IGRA_NA_SVAKIH', podr: 3, min: 0, max: 20, grupa: 'Igre', opis: 'Svako koje pitanje je Pogodi reč / državu (0 = bez igara)' },
  vremeZaRec:          { env: 'VREME_ZA_REC', podr: 35, min: 10, max: 180, grupa: 'Igre', opis: 'Vreme za pogađanje reči i države (sekundi)' },
  vremePosleTacnog:    { env: 'VREME_POSLE_TACNOG', podr: 8, min: 3, max: 60, grupa: 'Igre', opis: 'Posle prvog pogotka ostali imaju još (sekundi)' },
  tapkanjaZaPoen:      { env: 'TAPKANJA_ZA_POEN', podr: 20, min: 0, max: 10000, grupa: 'Tapkanje', opis: 'Koliko tapkanja = 1 poen (0 = tapkanje ne daje poene)' },
  tapkanjePoenaPoRundi: { env: 'TAPKANJE_POENA_PO_RUNDI', podr: 25, min: 0, max: 100000, grupa: 'Tapkanje', opis: 'Najviše poena od tapkanja po igraču u jednoj rundi (0 = bez granice)' },
  tapkanjeZaSve:       { env: 'TAPKANJE_ZA_SVE', podr: 5000, min: 0, max: 10000000, grupa: 'Tapkanje', opis: 'Kad publika zajedno istapka ovoliko, sledeće pitanje je DUPLO za sve (0 = isključeno)' },
  ciljCoina:           { env: 'CILJ_COINA', podr: 500, min: 0, max: 1000000, grupa: 'Pokloni', opis: 'Zajednički cilj u coinima – samo slavlje na ekranu, bez poena (0 = isključeno)' },
};

function tekst(ime, podrazumevano) {
  const v = process.env[ime] ?? ucitano[ime];
  return v === undefined || v === '' ? podrazumevano : String(v).trim();
}

function broj(ime, podrazumevano, { min = -Infinity, max = Infinity } = {}) {
  const t = tekst(ime, '').trim();
  const v = Number(t.replace(',', '.'));
  if (t === '' || !Number.isFinite(v)) return podrazumevano;
  return Math.min(max, Math.max(min, v));
}

function daNe(ime, podrazumevano) {
  const v = tekst(ime, '').toLowerCase();
  if (['da', 'yes', 'true', '1'].includes(v)) return true;
  if (['ne', 'no', 'false', '0'].includes(v)) return false;
  return podrazumevano;
}

export const config = {
  izvorPodesavanja: path.basename(izvor),
  putanjaPodesavanja: izvor,
  tiktokKorisnik: tekst('TIKTOK_KORISNIK', '').replace(/^@/, ''),

  nazivKviza: tekst('NAZIV_KVIZA', 'KVIZ VEČE'),
  imeVoditelja: tekst('IME_VODITELJA', 'Profesor Sova'),

  ...Object.fromEntries(Object.entries(PODESIVO).map(([k, d]) => [k, broj(d.env, d.podr, d)])),

  glas: tekst('GLAS', 'edge').toLowerCase(),
  // profil glasa (bira se i uživo na kontrolnoj tabli); "rucno" = koriste se GLAS_IME/BRZINA/VISINA
  glasProfil: tekst('GLAS_PROFIL', 'nikola').toLowerCase(),
  zivahanGlas: daNe('GLAS_ZIVAHNO', true),
  glasIme: tekst('GLAS_IME', 'sr-RS-NicholasNeural'),
  glasBrzina: tekst('GLAS_BRZINA', '+0%'),
  glasVisina: tekst('GLAS_VISINA', '-4%'),
  azureKljuc: tekst('AZURE_KLJUC', ''),
  azureRegion: tekst('AZURE_REGION', 'westeurope'),
  elevenKljuc: tekst('ELEVENLABS_KLJUC', ''),
  elevenGlas: tekst('ELEVENLABS_GLAS', ''),
  elevenModel: tekst('ELEVENLABS_MODEL', 'eleven_multilingual_v2'),
  pretvaracPort: broj('PRETVARAC_PORT', 3005, { min: 1, max: 65535 }),

  port: broj('PORT', 3000, { min: 1, max: 65535 }),
  zahvaljujNaPoklonima: daNe('ZAHVALJUJ_NA_POKLONIMA', true),
  zahvaljujNaPracenju: daNe('ZAHVALJUJ_NA_PRACENJU', true),
  // muzika u pozadini: pesme iz foldera "muzika" ili YouTube link (podrazumevano isključeno)
  muzika: daNe('MUZIKA', false),
  // moderacija (zarezom odvojeno): reči zbog kojih se komentar ignoriše, blokirani gledaoci, tvoji moderatori
  zabranjeneReci: tekst('ZABRANJENE_RECI', ''),
  blokirani: tekst('BLOKIRANI', ''),
  moderatori: tekst('MODERATORI', ''),
  komandeGledalaca: daNe('KOMANDE_GLEDALACA', true),
  duel: daNe('DUEL', true),
  // nedeljno VELIKO FINALE: tog dana svi poeni duplo (ponedeljak…nedelja, "ne" = isključeno)
  finaleDan: tekst('FINALE_DAN', 'nedelja').toLowerCase(),
  // tvoje ime i titula na ekranu (kad pričaš uživo)
  domacinIme: tekst('DOMACIN_IME', ''),
  domacinTitula: tekst('DOMACIN_TITULA', 'domaćin'),
  sledeciLive: tekst('SLEDECI_LIVE', 'sutra u 20h'),
  // kontrolna tabla sa telefona (isti WiFi); PIN štiti od drugih u mreži
  kontrolaSaTelefona: daNe('KONTROLA_SA_TELEFONA', true),
  kontrolaPin: tekst('KONTROLA_PIN', ''),
  muzikaYoutube: tekst('MUZIKA_YOUTUBE', ''),
  pozdravljajNove: daNe('POZDRAVLJAJ_NOVE', true),
  reagujNaKomentare: daNe('REAGUJ_NA_KOMENTARE', true),
  glasanjeZaOblast: daNe('GLASANJE_ZA_OBLAST', true),
  samKreni: daNe('SAM_KRENI', true),
  timovi: daNe('TIMOVI', true),
  // redosled rundi: abc (A/B/C), reci (Pogodi reč i državu), zabava (tačno/netačno, broj, brzi prsti, emodži),
  // mesano (A/B/C sa igrom na svakih IGRA_NA_SVAKIH pitanja)
  runde: tekst('RUNDE', 'abc,reci,zabava'),
  bezobraznaSova: daNe('BEZOBRAZNA_SOVA', false),
  rezimDomacina: daNe('REZIM_DOMACINA', false),
};

if (Object.keys(nadogradjeno).length) upisiRedove(nadogradjeno);

/**
 * Gotovi glasovi Sove (besplatni Edge). Brži i viši od podrazumevanog = veseliji, "hajp" voditelj.
 * Srpski glasovi čitaju ćirilicu (program sam prebacuje), bosanski i hrvatski čitaju latinicu.
 */
export const GLASOVI = [
  { id: 'nikola', naziv: 'Nikola – srpski, muški (hajp)', ime: 'sr-RS-NicholasNeural', brzina: '+16%', visina: '+8%' },
  { id: 'sofija', naziv: 'Sofija – srpski, ženski (hajp)', ime: 'sr-RS-SophieNeural', brzina: '+14%', visina: '+10%' },
  { id: 'goran', naziv: 'Goran – bosanski, muški (hajp)', ime: 'bs-BA-GoranNeural', brzina: '+16%', visina: '+7%' },
  { id: 'vesna', naziv: 'Vesna – bosanski, ženski (hajp)', ime: 'bs-BA-VesnaNeural', brzina: '+14%', visina: '+9%' },
  { id: 'srecko', naziv: 'Srećko – hrvatski, muški (hajp)', ime: 'hr-HR-SreckoNeural', brzina: '+16%', visina: '+8%' },
  { id: 'gabrijela', naziv: 'Gabrijela – hrvatski, ženski (hajp)', ime: 'hr-HR-GabrijelaNeural', brzina: '+14%', visina: '+10%' },
  { id: 'nikola-miran', naziv: 'Nikola – miran (stari glas)', ime: 'sr-RS-NicholasNeural', brzina: '+0%', visina: '-4%' },
];

function primeniProfil(id) {
  const g = GLASOVI.find((x) => x.id === id);
  if (!g) return false;
  config.glasProfil = g.id;
  config.glasIme = g.ime;
  config.glasBrzina = g.brzina;
  config.glasVisina = g.visina;
  return true;
}
if (config.glasProfil !== 'rucno') primeniProfil(config.glasProfil);

// PIN za kontrolu sa telefona: ako nije upisan, napravi se jednom i sačuva
if (!/^\d{4,8}$/.test(config.kontrolaPin)) {
  config.kontrolaPin = String(1000 + Math.floor(Math.random() * 9000));
  if (izvor === glavni) upisiRedove({ KONTROLA_PIN: config.kontrolaPin });
}

/** Menja glas uživo (sa kontrolne table) i pamti ga u podesavanja.env. */
export function promeniGlasProfil(id) {
  if (!primeniProfil(String(id || ''))) return false;
  upisiRedove({ GLAS_PROFIL: config.glasProfil });
  return true;
}

/**
 * Menja podešavanja uživo (sa kontrolne table) i upisuje ih u podesavanja.env.
 * izmene: { vremeZaOdgovor: 30, ... }. Vraća spisak promenjenih ključeva.
 */
export function promeniPodesavanja(izmene) {
  const promenjeno = [];
  for (const [k, v] of Object.entries(izmene || {})) {
    const d = PODESIVO[k];
    if (!d) continue;
    let n = Number(String(v).replace(',', '.'));
    if (!Number.isFinite(n)) continue;
    n = Math.min(d.max, Math.max(d.min, d.decimalno ? Math.round(n * 100) / 100 : Math.round(n)));
    if (config[k] !== n) { config[k] = n; promenjeno.push(k); }
  }
  if (promenjeno.length) sacuvajUFajl(promenjeno);
  return promenjeno;
}

// prekidači koji se menjaju uživo sa kontrolne table (da/ne)
export const PREKIDACI = {
  pozdravljajNove: { env: 'POZDRAVLJAJ_NOVE', opis: 'Pozdravljaj nove', pomoc: 'kad neko uđe na live' },
  reagujNaKomentare: { env: 'REAGUJ_NA_KOMENTARE', opis: 'Reaguj na komentare', pomoc: 'ćao, bravo, kako se igra…' },
  samKreni: { env: 'SAM_KRENI', opis: 'Sam kreni kad upališ live', pomoc: 'kviz kreće ~20 s posle početka live-a, a staje kad se live završi' },
  timovi: { env: 'TIMOVI', opis: 'Timovi po zemljama', pomoc: 'gledalac napiše Srbija, BiH, Hrvatska… i igra za tu zemlju' },
  duel: { env: 'DUEL', opis: 'Duel 1 na 1 posle runde', pomoc: 'dva najbolja iz runde igraju jedno pitanje, publika navija (1 ili 2)' },
  komandeGledalaca: { env: 'KOMANDE_GLEDALACA', opis: 'Komande za gledaoce', pomoc: '!poeni, !rang, !pravila, !tim, !komande – Sova odgovori' },
  muzika: { env: 'MUZIKA', opis: 'Muzika u pozadini', pomoc: 'tiho, ispod Sove (pesme iz foldera „muzika“ ili YouTube link) – pazi na autorska prava!' },
  zahvaljujNaPracenju: { env: 'ZAHVALJUJ_NA_PRACENJU', opis: 'Hvala za praćenje', pomoc: 'Sova zahvali kad neko zaprati (više ljudi odjednom u jednoj rečenici)' },
  zivahanGlas: { env: 'GLAS_ZIVAHNO', opis: 'Živahan glas', pomoc: 'Sova menja ton: uzvici glasnije i brže, pitanja podignuto – manje monotono' },
  rezimDomacina: { env: 'REZIM_DOMACINA', opis: 'Režim domaćina (ti vodiš)', pomoc: 'Sova čita samo pitanja i rezultate i zahvaljuje – bez ćaskanja, viceva i pozdrava; ostalo pričaš ti' },
  bezobraznaSova: { env: 'BEZOBRAZNA_SOVA', opis: 'Šaljiva (bezobrazna) Sova', pomoc: 'blage šale tipa „ajde bre“, „majke mi“, „do đavola“ – bez pravih psovki' },
  glasanjeZaOblast: { env: 'GLASANJE_ZA_OBLAST', opis: 'Glasanje za oblast', pomoc: 'posle runde ljudi pišu 1, 2 ili 3' },
};

export function promeniPrekidac(kljuc, vrednost) {
  const d = PREKIDACI[kljuc];
  if (!d) return false;
  config[kljuc] = Boolean(vrednost);
  upisiRedove({ [d.env]: config[kljuc] ? 'da' : 'ne' });
  return true;
}

/** YouTube link za muziku u pozadini (sa kontrolne table), čuva se u podesavanja.env. */
export function promeniMuzikaYoutube(link) {
  const novo = String(link || '').trim().slice(0, 300);
  if (novo && !/^https:\/\/(www\.|m\.|music\.)?(youtube\.com|youtu\.be)\//i.test(novo)) return false;
  config.muzikaYoutube = novo;
  upisiRedove({ MUZIKA_YOUTUBE: novo });
  return true;
}

/** Moderacija sa kontrolne table: liste odvojene zarezom. */
export function promeniModeraciju({ zabranjene, blokirani, moderatori } = {}) {
  const lista = (t) => String(t ?? '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean).join(', ').slice(0, 3000);
  if (zabranjene !== undefined) config.zabranjeneReci = lista(zabranjene);
  if (blokirani !== undefined) config.blokirani = lista(blokirani);
  if (moderatori !== undefined) config.moderatori = lista(moderatori);
  upisiRedove({ ZABRANJENE_RECI: config.zabranjeneReci, BLOKIRANI: config.blokirani, MODERATORI: config.moderatori });
}

/** Kad je sledeći live (piše se na ekranu za kraj). */
export function promeniSledeciLive(t) {
  config.sledeciLive = String(t || '').replace(/[\r\n]/g, ' ').trim().slice(0, 60);
  upisiRedove({ SLEDECI_LIVE: config.sledeciLive });
}

/** Upisuje TikTok ime (sa kontrolne table) i čuva ga u podesavanja.env. */
export function promeniTikTokIme(ime) {
  const novo = String(ime || '').trim().replace(/^@+/, '').replace(/[^A-Za-z0-9._]/g, '').slice(0, 40);
  config.tiktokKorisnik = novo;
  upisiRedove({ TIKTOK_KORISNIK: novo });
  return novo;
}

function sacuvajUFajl(kljucevi) {
  upisiRedove(Object.fromEntries(kljucevi.map((k) => [PODESIVO[k].env, config[k]])));
}

function upisiRedove(redovi) {
  try {
    let tekstFajla = fs.existsSync(glavni) ? fs.readFileSync(glavni, 'utf8') : fs.readFileSync(primer, 'utf8');
    tekstFajla = tekstFajla.replace(/^\uFEFF/, '');
    for (const [env, vrednost] of Object.entries(redovi)) {
      const red = `${env}=${vrednost}`;
      const re = new RegExp(`^${env}=.*$`, 'm');
      tekstFajla = re.test(tekstFajla) ? tekstFajla.replace(re, red) : `${tekstFajla.replace(/\s*$/, '')}\n${red}\n`;
    }
    fs.writeFileSync(glavni, tekstFajla);
    config.izvorPodesavanja = path.basename(glavni);
    config.putanjaPodesavanja = glavni;
  } catch (e) {
    console.error('[PODEŠAVANJA] Ne mogu da sačuvam podesavanja.env:', e.message);
  }
}
