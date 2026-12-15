import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { Igra, poeniZaMesto } from '../src/igra.js';
import { prepoznajOdgovor, normalizuj, imeZaGovor } from '../src/tekst.js';
import { BankaPitanja, ucitajSvaPitanja, proveriPitanje } from '../src/pitanja.js';
import { KOREN } from '../src/config.js';

const CFG = {
  nazivKviza: 'KVIZ VEČE', imeVoditelja: 'Profesor Sova',
  vremeZaOdgovor: 20, pauzaPosleOdgovora: 25, pitanjaPoRundi: 3, pauzaPosleRunde: 30,
  poeniZaPrvog: 100, poeniKorak: 10, poeniMinimum: 10,
};

// Lažni sat: vreme teče samo kad mi kažemo.
function lazniSat() {
  let sada = 1_000_000; let sledeciId = 1; const tajmeri = new Map();
  return {
    now: () => sada,
    setTimeout: (fn, ms) => { const id = sledeciId++; tajmeri.set(id, { fn, kada: sada + ms }); return id; },
    clearTimeout: (id) => tajmeri.delete(id),
    pomeri(ms) {
      const cilj = sada + ms;
      for (;;) {
        const [id, t] = [...tajmeri.entries()].sort((a, b) => a[1].kada - b[1].kada)[0] || [];
        if (!t || t.kada > cilj) break;
        tajmeri.delete(id); sada = t.kada; t.fn();
      }
      sada = cilj;
    },
  };
}

function novaIgra(cfg = CFG) {
  const banka = new BankaPitanja({ folder: path.join(KOREN, 'pitanja'), fajlIskoriscenih: null });
  // testovi bodovanja računaju sa lakim pitanjima (težina 1 = bez množioca)
  for (const p of banka.sva) p.n = 1;
  const sat = lazniSat();
  const igra = new Igra({ config: cfg, banka, sat });
  const govor = []; igra.on('govor', (g) => govor.push(g));
  return { igra, sat, govor };
}
const k = (ime) => ({ kljuc: ime, ime });
const SL = ['a', 'b', 'c'];

test('poeni po redosledu: 100, 90, 80 … najmanje 10', () => {
  assert.deepEqual([1, 2, 3, 9, 10, 11, 50].map((m) => poeniZaMesto(m, CFG)), [100, 90, 80, 20, 10, 10, 10]);
});

test('prepoznavanje odgovora', () => {
  const o = ['Beograd', 'Niš', 'Novi Sad'];
  assert.equal(prepoznajOdgovor('a', o), 0);
  assert.equal(prepoznajOdgovor('B', o), 1);
  assert.equal(prepoznajOdgovor(' c) ', o), 2);
  assert.equal(prepoznajOdgovor('(C)', o), 2);
  assert.equal(prepoznajOdgovor('c!!', o), 2);
  assert.equal(prepoznajOdgovor('d', o), -1);
  assert.equal(prepoznajOdgovor('nis', o), 1);
  assert.equal(prepoznajOdgovor('NOVI SAD!', o), 2);
  assert.equal(prepoznajOdgovor('mislim da je a', o), -1);
  assert.equal(prepoznajOdgovor('', o), -1);
  assert.equal(prepoznajOdgovor('🔥', o), -1);
  assert.equal(normalizuj('Đurđevdan Čačak'), 'djurdjevdan cacak');
  assert.equal(imeZaGovor('___'), 'gledaoče');
  assert.equal(imeZaGovor('marko_99'), 'marko 99');
});

test('banka pitanja: sva ispravna, bez duplikata, dovoljno za više sati', () => {
  const { pitanja, greske } = ucitajSvaPitanja(path.join(KOREN, 'pitanja'));
  assert.deepEqual(greske, []);
  assert.ok(pitanja.length >= 500, `samo ${pitanja.length} pitanja`);
  assert.equal(new Set(pitanja.map((p) => p.id)).size, pitanja.length, 'ima duplikata');
  assert.ok(proveriPitanje({ p: 'x', o: ['a'], t: 5 }).length > 0);
});

test('banka: mešanje ne kvari tačan odgovor, nema ponavljanja, pamti iskorišćena', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kviz-'));
  const fajl = path.join(dir, 'isk.json');
  const b = new BankaPitanja({ folder: path.join(KOREN, 'pitanja'), fajlIskoriscenih: fajl });
  const izvor = new Map(b.sva.map((p) => [p.id, p]));
  const vidjeno = new Set(); let prethodnaKat = null; let istaKat = 0;
  for (let i = 0; i < b.ukupno; i++) {
    const p = b.sledece();
    assert.ok(!vidjeno.has(p.id), 'ponovljeno pitanje'); vidjeno.add(p.id);
    assert.equal(p.opcije[p.tacan], izvor.get(p.id).o[izvor.get(p.id).t]);
    if (p.kategorija === prethodnaKat) istaKat++; prethodnaKat = p.kategorija;
  }
  assert.ok(istaKat < 10, `ista kategorija zaredom ${istaKat} puta`);
  assert.equal(b.preostalo, 0);
  b.sledece(); // posle svih kreće ispočetka bez greške
  const b2 = new BankaPitanja({ folder: path.join(KOREN, 'pitanja'), fajlIskoriscenih: fajl });
  assert.equal(b2.preostalo, b2.ukupno - 1);
  fs.rmSync(dir, { recursive: true });
});

test('tok igre: uvod → pitanje → rezultat → … → kraj runde → nova runda', () => {
  const { igra, sat, govor } = novaIgra();
  assert.equal(igra.faza, 'cekanje');
  igra.start();
  assert.equal(igra.faza, 'uvod');
  sat.pomeri(12_000);
  assert.equal(igra.faza, 'pitanje');
  assert.equal(igra.stanje().pitanje.tacan, null, 'tačan odgovor ne sme da se vidi tokom pitanja');
  sat.pomeri(20_000);
  assert.equal(igra.faza, 'rezultat');
  assert.equal(typeof igra.stanje().pitanje.tacan, 'number');
  sat.pomeri(25_000); assert.equal(igra.faza, 'pitanje'); assert.equal(igra.pitanjeURundi, 2);
  sat.pomeri(45_000); assert.equal(igra.pitanjeURundi, 3);
  sat.pomeri(45_000); assert.equal(igra.faza, 'krajRunde');
  sat.pomeri(30_000); assert.equal(igra.faza, 'pitanje'); assert.equal(igra.runda, 2); assert.equal(igra.pitanjeURundi, 1);
  assert.ok(govor.length >= 8);
});

test('bodovanje: redosled tačnih, samo prvi odgovor važi, netačan = 0', () => {
  const { igra, sat } = novaIgra();
  igra.start(); sat.pomeri(12_000);
  const t = igra.trenutno.tacan; const pogresno = (t + 1) % 3;
  igra.komentar(k('ana'), SL[t]);
  sat.pomeri(1000);
  igra.komentar(k('boris'), SL[pogresno]);
  igra.komentar(k('boris'), SL[t]);         // drugi pokušaj ne važi
  igra.komentar(k('ceca'), 'ćao svima');    // nije odgovor -> može kasnije
  igra.komentar(k('ceca'), igra.trenutno.opcije[t].toUpperCase()); // tekst opcije
  igra.komentar(k('ana'), SL[t]);           // ponovo -> ne važi
  const s = igra.stanje();
  assert.equal(s.pitanje.brojTacnih, 2);
  assert.equal(s.pitanje.ukupnoOdgovora, 3);
  const poeni = Object.fromEntries(s.tabela.map((r) => [r.ime, r.poeni]));
  assert.deepEqual(poeni, { ana: 100, ceca: 90 });
  // posle isteka vremena odgovori se ne računaju
  sat.pomeri(20_000);
  igra.komentar(k('dejan'), SL[t]);
  assert.equal(igra.stanje().pitanje.brojTacnih, 2);
});

test('poeni samo za tačne odgovore: tapkanje, poklon i deljenje ne donose poene', () => {
  const { igra } = novaIgra();
  const ob = []; igra.on('obavestenje', (o) => ob.push(o));
  const hvala = []; igra.on('poklon', (x) => hvala.push(x));
  igra.tapkanje(k('mia'), 500);
  assert.equal(igra.poklon(k('luka'), 'Lav', 29999), 0);
  assert.equal(igra.deljenje(k('maja')), 0);
  assert.equal(igra.tabela().length, 0, 'niko nema poene');
  assert.ok(!ob.some((o) => o.tip === 'tapkanje' || o.tip === 'deljenje'));
  const p = ob.find((o) => o.tip === 'poklon');
  assert.equal(p.ime, 'luka'); assert.equal(p.poeni, undefined, 'na ekranu nema poena za poklon');
  assert.deepEqual(hvala, [{ ime: 'luka', poklon: 'Lav', coins: 29999 }], 'Sova i dalje zahvaljuje');
});

test('pauza čuva preostalo vreme; preskoči i reset rade', () => {
  const { igra, sat } = novaIgra();
  igra.start(); sat.pomeri(12_000); sat.pomeri(5_000);
  igra.pauziraj();
  assert.equal(igra.stanje().preostaloMs, 15_000);
  sat.pomeri(100_000);
  assert.equal(igra.faza, 'pitanje');
  igra.komentar(k('x'), 'a'); // za vreme pauze se ne računa
  assert.equal(igra.stanje().pitanje.ukupnoOdgovora, 0);
  igra.nastavi();
  sat.pomeri(14_999); assert.equal(igra.faza, 'pitanje');
  sat.pomeri(1); assert.equal(igra.faza, 'rezultat');
  sat.pomeri(25_000);
  const staro = igra.trenutno.id; const br = igra.pitanjeURundi;
  igra.preskociPitanje();
  assert.notEqual(igra.trenutno.id, staro);
  assert.equal(igra.pitanjeURundi, br);
  igra.poklon(k('z'), 'Ruža', 5);
  igra.resetujPoene();
  assert.equal(igra.tabela().length, 0);
  igra.dalje(); assert.equal(igra.faza, 'rezultat');
  igra.resetujSve(); assert.equal(igra.faza, 'cekanje');
});

test('pobednik runde i rang runde', () => {
  const { igra, sat } = novaIgra();
  igra.start(); sat.pomeri(12_000);
  for (let i = 0; i < 3; i++) {
    const t = igra.trenutno.tacan;
    igra.komentar(k('pera'), SL[t]);
    igra.komentar(k('zika'), SL[t]);
    sat.pomeri(45_000);
  }
  assert.equal(igra.faza, 'krajRunde');
  const s = igra.stanje();
  assert.equal(s.pobednikRunde.ime, 'pera');
  // 3 pitanja po 100 + zlatno pitanje (još 100) + bonus za niz od 3 tačna (50)
  assert.equal(s.pobednikRunde.runda, 450);
  sat.pomeri(30_000);
  assert.equal(igra.stanje().tabelaRunde.length, 0, 'poeni runde se nuluju');
  assert.equal(igra.tabela()[0].poeni, 450, 'ukupni poeni ostaju');
});

test('promena podešavanja uživo važi od sledećeg pitanja', () => {
  const cfg = { ...CFG };
  const { igra, sat } = novaIgra(cfg);
  igra._zlatnoBr = () => 0; // bez zlatnog pitanja u ovom testu
  igra.start(); sat.pomeri(12_000);
  cfg.vremeZaOdgovor = 40; cfg.poeniZaPrvog = 200;
  sat.pomeri(20_000); assert.equal(igra.faza, 'rezultat', 'tekuće pitanje zadržava staro vreme');
  sat.pomeri(25_000); assert.equal(igra.faza, 'pitanje');
  igra.komentar(k('a'), SL[igra.trenutno.tacan]);
  assert.equal(igra.tabela()[0].poeni, 200);
  sat.pomeri(39_000); assert.equal(igra.faza, 'pitanje');
  sat.pomeri(1_000); assert.equal(igra.faza, 'rezultat');
});

test('sat faze kreće tek kad je glas spreman (tekst i glas zajedno)', () => {
  const { igra, sat, govor } = novaIgra();
  igra.cekajGlas = true;
  igra.start();
  sat.pomeri(3_000); // glas za dobrodošlicu se pravio 3 s
  govor.at(-1).kreni();
  sat.pomeri(11_900); assert.equal(igra.faza, 'uvod', 'uvod traje punih 12 s od trenutka kad glas krene');
  sat.pomeri(200); assert.equal(igra.faza, 'pitanje');
  sat.pomeri(5_000);
  govor.at(-1).kreni();
  assert.equal(igra.stanje().preostaloMs, 20_000, 'vreme za odgovor se računa od početka čitanja');
  govor.at(-1).kreni(); // drugi poziv ne menja ništa
  sat.pomeri(19_000); assert.equal(igra.faza, 'pitanje');
  // ako glas nikad ne stigne, igra ipak ide dalje (rezerva)
  sat.pomeri(1_000); assert.equal(igra.faza, 'rezultat');
  sat.pomeri(35_000); assert.equal(igra.faza, 'pitanje');
  // pauza dok se čeka glas: posle nastavka ostaje puno vreme
  igra.pauziraj(); sat.pomeri(60_000);
  igra.nastavi(); assert.equal(igra.stanje().preostaloMs, 20_000);
});

test('cilj u coinima: samo slavlje, bez super pitanja', () => {
  const { igra, sat, govor } = novaIgra({ ...CFG, ciljCoina: 100 });
  igra._zlatnoBr = () => 0;
  igra.start(); sat.pomeri(12_000);
  igra.poklon(k('Ana'), 'Ruža', 60);
  assert.equal(igra.stanje().cilj.skupljeno, 60);
  igra.poklon(k('Vuk'), 'Šešir', 50);
  const st = igra.stanje();
  assert.equal(st.cilj.dostignuto, 1);
  assert.equal(st.cilj.skupljeno, 10, 'višak ide u sledeći cilj');
  const g = govor.find((x) => x.prioritet === 'zahvalnica' && /coina/.test(x.tekst));
  assert.ok(g && !/poen|super/i.test(g.tekst));
  sat.pomeri(CFG.vremeZaOdgovor * 1000); sat.pomeri(CFG.pauzaPosleOdgovora * 1000);
  const t = igra.trenutno;
  assert.equal(t.mnozilac, 1);
  igra.komentar(k('Pera'), 'abc'[t.tacan]);
  assert.equal(igra.trenutno.tacni[0].poeni, CFG.poeniZaPrvog);
});

test('tabela na ekranu je po rundi, ukupno se čuva posebno', () => {
  const { igra, sat } = novaIgra();
  igra.start(); sat.pomeri(12_000);
  igra.komentar(k('Ana'), 'abc'[igra.trenutno.tacan]);
  for (let i = 0; i < CFG.pitanjaPoRundi; i++) { sat.pomeri(CFG.vremeZaOdgovor * 1000); sat.pomeri(CFG.pauzaPosleOdgovora * 1000); }
  assert.equal(igra.faza, 'krajRunde');
  assert.equal(igra.stanje().pobedniciVeceri[0].ime, 'Ana');
  sat.pomeri(CFG.pauzaPosleRunde * 1000);
  const st = igra.stanje();
  assert.equal(st.tabela.length, 0, 'nova runda kreće od nule');
  assert.equal(st.tabelaUkupno[0].ime, 'Ana');
});

test('zlatno pitanje: jednom u rundi, nikad prvo, dupli poeni', () => {
  const { igra, sat } = novaIgra({ ...CFG, pitanjaPoRundi: 5, ciljCoina: 0 });
  igra.start(); sat.pomeri(12_000);
  const posebna = [];
  for (let i = 0; i < 5; i++) {
    posebna.push(igra.trenutno.posebno);
    sat.pomeri(CFG.vremeZaOdgovor * 1000); sat.pomeri(CFG.pauzaPosleOdgovora * 1000);
  }
  assert.equal(posebna.filter((x) => x === 2).length, 1);
  assert.equal(posebna[0], 1);
});

test('teža pitanja nose više poena, niz od 3 tačna daje bonus', () => {
  const { igra, sat, govor } = novaIgra({ ...CFG, pitanjaPoRundi: 10, ciljCoina: 0 });
  igra.zlatnoSeme = 0; // zlatno pitanje na poziciji 2 + (5 % 9) = 7
  igra.start(); sat.pomeri(12_000);
  igra.trenutno.tezina = 3; igra.trenutno.mnozilac = 2;
  igra.komentar(k('Ana'), SL[igra.trenutno.tacan]);
  assert.equal(igra.trenutno.tacni[0].poeni, 200);
  for (let i = 0; i < 2; i++) {
    sat.pomeri(CFG.vremeZaOdgovor * 1000); sat.pomeri(CFG.pauzaPosleOdgovora * 1000);
    igra.komentar(k('Ana'), SL[igra.trenutno.tacan]);
  }
  const pre = igra.igraci.get('Ana').ukupno;
  sat.pomeri(CFG.vremeZaOdgovor * 1000);
  assert.equal(igra.igraci.get('Ana').ukupno - pre, 50, 'bonus za niz = pola poena za prvog');
  assert.ok(/za redom|zaredom/.test(govor.at(-1).tekst));
});

test('glasanje za oblast: 1/2/3 u komentarima, izglasana oblast važi celu rundu', () => {
  const { igra } = novaIgra({ ...CFG, glasanjeZaOblast: true, pitanjaPoRundi: 3 });
  igra.start();
  igra.dalje();
  for (let i = 0; i < 3; i++) { igra.dalje(); igra.dalje(); }
  assert.equal(igra.faza, 'krajRunde');
  const g = igra.stanje().glasanje;
  assert.ok(g && g.opcije.length === 3);
  assert.equal(igra.komentar(k('a'), '2'), true);
  igra.komentar(k('b'), '2');
  igra.komentar(k('c'), '1');
  igra.komentar(k('c'), '2'); // predomislio se
  assert.deepEqual(igra.stanje().glasanje.glasovi, [0, 3, 0]);
  assert.equal(igra.komentar(k('d'), 'ćao'), false);
  igra.dalje();
  assert.equal(igra.oblastRunde, g.opcije[1]);
  for (let i = 0; i < 3; i++) {
    assert.equal(igra.trenutno.kategorija, g.opcije[1]);
    igra.dalje(); if (i < 2) igra.dalje();
  }
});

test('tabela nedelje: sabira poene, pamti između pokretanja, nova nedelja kreće od nule', async () => {
  const { TabelaNedelje } = await import('../src/nedelja.js');
  const fs = await import('node:fs');
  const os = await import('node:os');
  const fajl = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ned-')), 'nedelja.json');
  let sada = new Date(2026, 11, 9, 20).getTime(); // sreda
  const sat = { now: () => sada };
  const t = new TabelaNedelje({ fajl, sat });
  const igraci = new Map([['m', { kljuc: 'm', ime: 'Marko', ukupno: 100 }]]);
  t.azuriraj(igraci);
  igraci.get('m').ukupno = 150;
  t.azuriraj(igraci);
  assert.equal(t.poeni('m'), 150);
  const t2 = new TabelaNedelje({ fajl, sat });
  assert.equal(t2.poeni('m'), 150);
  assert.equal(t2.sampion().ime, 'Marko');
  sada = new Date(2026, 11, 14, 20).getTime(); // ponedeljak
  const t3 = new TabelaNedelje({ fajl, sat });
  assert.equal(t3.poeni('m'), 0);
  assert.equal(t3.prosla.ime, 'Marko');
});

test('banka: nova pitanja idu prva, izglasana oblast se poštuje', () => {
  const b = new BankaPitanja({ folder: path.join(KOREN, 'pitanja'), fajlIskoriscenih: null });
  b.sva.forEach((p, i) => { p.novo = i < 5; });
  const nova = new Set(b.sva.slice(0, 5).map((p) => p.id));
  for (let i = 0; i < 5; i++) assert.ok(nova.has(b.sledece().id));
  const oblast = b.kategorije()[0].naziv;
  for (let i = 0; i < 4; i++) assert.equal(b.sledece({ kategorija: oblast }).kategorija, oblast);
});

test('glasanje se zatvara 7 s pre kraja pauze i prvo pitanje se priprema unapred', () => {
  const { igra, sat } = novaIgra({ ...CFG, glasanjeZaOblast: true, pitanjaPoRundi: 3 });
  const pripremljeno = []; igra.on('pripremi', (t) => pripremljeno.push(t));
  igra.start(); igra.dalje();
  for (let i = 0; i < 3; i++) { igra.dalje(); igra.dalje(); }
  assert.equal(igra.faza, 'krajRunde');
  igra.komentar(k('a'), '3');
  const trajanje = igra.trajanjeFaze;
  sat.pomeri((trajanje - 7) * 1000 + 10);
  assert.equal(igra.stanje().glasanje.pobednik, igra.stanje().glasanje.opcije[2]);
  assert.ok(pripremljeno.at(-1).startsWith('Izglasali') || pripremljeno.at(-1).startsWith('Pobedila'));
  igra.komentar(k('b'), '1'); // kasno – ne računa se
  assert.deepEqual(igra.stanje().glasanje.glasovi, [0, 0, 1]);
  sat.pomeri(7000);
  assert.equal(igra.faza, 'pitanje');
  assert.equal(igra.trenutno.kategorija, igra.oblastRunde);
});

test('zaštita od pada: poeni, runda i pobednici se vraćaju posle ponovnog pokretanja', () => {
  const { igra, sat } = novaIgra();
  igra.start(); sat.pomeri(12_000);
  igra.komentar(k('marko'), SL[igra.trenutno.tacan]);
  igra.runda = 3;
  igra.pobedniciRunde.push({ runda: 2, ime: 'Ana', poeni: 300 });
  const sacuvano = JSON.parse(JSON.stringify(igra.zaCuvanje()));
  const { igra: nova } = novaIgra();
  assert.equal(nova.vrati(sacuvano), true);
  assert.equal(nova.runda, 3);
  assert.equal(nova.tabela()[0].ime, 'marko');
  assert.equal(nova.tabela()[0].poeni, igra.tabela()[0].poeni);
  assert.equal(nova.stanje().pobedniciVeceri[0].ime, 'Ana');
});

test('izveštaj: pokloni, aktivni i pobednici; probni igrači se ne broje', async () => {
  const { Izvestaj } = await import('../src/izvestaj.js');
  const iz = new Izvestaj();
  iz.komentar(k('ana')); iz.komentar(k('ana')); iz.komentar({ kljuc: 'test:bot', ime: 'bot' });
  iz.poklon(k('marko'), 'Ruža', 1); iz.poklon(k('marko'), 'Lav', 29999);
  iz.pobednikRunde(1, { ime: 'ana', runda: 200 });
  const d = iz.podaci(null);
  assert.equal(d.ljudi, 2);
  assert.equal(d.coina, 30000);
  assert.equal(d.donatori[0].ime, 'marko');
  assert.equal(d.aktivni[0].komentara, 2);
  assert.match(iz.html(null), /Pobednici rundi/);
});

test('duel posle runde: dvojica najboljih, važi prvi odgovor, publika navija, pobednik dobija bonus', () => {
  const { igra, sat } = novaIgra({ ...CFG, duel: true });
  const obavestenja = []; igra.on('obavestenje', (o) => obavestenja.push(o));
  igra.start(); sat.pomeri(12_000);
  for (let i = 0; i < 3; i++) {
    const t = igra.trenutno.tacan;
    igra.komentar(k('pera'), SL[t]);
    igra.komentar(k('zika'), SL[t]);
    igra.komentar(k('mika'), SL[(t + 1) % 3]);
    sat.pomeri(45_000);
  }
  assert.equal(igra.faza, 'krajRunde');
  sat.pomeri(30_000);
  assert.equal(igra.faza, 'duel');
  const d = igra.stanje().duel;
  assert.deepEqual([d.a.ime, d.b.ime], ['pera', 'zika']);
  assert.equal(d.tacan, null, 'tačan se ne vidi tokom duela');
  const t = igra.duel.p.tacan;
  igra.komentar(k('mika'), SL[t]);           // nije duelista – ne računa se kao odgovor
  igra.komentar(k('mika'), '2');             // navija za drugog
  igra.komentar(k('mika'), '1');             // samo jednom
  igra.komentar(k('ana'), '1');
  igra.komentar(k('zika'), SL[(t + 1) % 3]); // netačno
  igra.komentar(k('zika'), SL[t]);           // drugi pokušaj ne važi
  igra.komentar(k('pera'), SL[t]);
  assert.deepEqual(igra.stanje().duel.navijaci, [1, 1]);
  const pre = igra.tabela().find((r) => r.ime === 'pera').poeni;
  sat.pomeri(2_000);
  assert.equal(igra.faza, 'duelRezultat');
  const s = igra.stanje().duel;
  assert.equal(s.pobednik, 'a'); assert.equal(s.tacan, t);
  assert.equal(igra.tabela().find((r) => r.ime === 'pera').poeni, pre + 200);
  assert.ok(obavestenja.some((o) => o.tip === 'duel' && o.ime === 'pera'));
  sat.pomeri(25_000);
  assert.equal(igra.faza, 'pitanje'); assert.equal(igra.runda, 2);
  assert.equal(igra.stanje().duel, null);
});

test('duel isključen ili samo jedan igrač: nema duela', () => {
  const { igra, sat } = novaIgra({ ...CFG, duel: true });
  igra.start(); sat.pomeri(12_000);
  for (let i = 0; i < 3; i++) { igra.komentar(k('pera'), SL[igra.trenutno.tacan]); sat.pomeri(45_000); }
  sat.pomeri(30_000);
  assert.equal(igra.faza, 'pitanje'); assert.equal(igra.runda, 2);
});

test('veliko finale: na izabrani dan poeni su duplo', () => {
  const danas = ['nedelja', 'ponedeljak', 'utorak', 'sreda', 'cetvrtak', 'petak', 'subota'][new Date(1_000_000).getDay()];
  const { igra, sat, govor } = novaIgra({ ...CFG, finaleDan: danas });
  igra.start();
  assert.ok(igra.stanje().finale);
  assert.match(govor.map((g) => g.tekst ?? g).join(' '), /FINALE/i);
  sat.pomeri(12_000);
  igra.komentar(k('pera'), SL[igra.trenutno.tacan]);
  assert.equal(igra.tabela()[0].poeni, 200);
  const drugi = novaIgra({ ...CFG, finaleDan: danas === 'nedelja' ? 'sreda' : 'nedelja' });
  drugi.igra.start(); drugi.sat.pomeri(12_000);
  drugi.igra.komentar(k('pera'), SL[drugi.igra.trenutno.tacan]);
  assert.equal(drugi.igra.tabela()[0].poeni, 100);
  assert.ok(!drugi.igra.stanje().finale);
});

test('tapkanje: 20 tapkanja = 1 poen (sa granicom po rundi), cilj za sve daje duplo sledeće pitanje', () => {
  const { igra, sat, govor } = novaIgra({ ...CFG, tapkanjaZaPoen: 20, tapkanjePoenaPoRundi: 5, tapkanjeZaSve: 300 });
  igra.tapkanje(k('pera'), 100);
  assert.equal(igra.tabela().length, 0, 'pre starta tapkanje ne daje poene');
  igra.start(); sat.pomeri(12_000);
  igra.tapkanje(k('pera'), 15);
  igra.tapkanje(k('pera'), 10);              // 25 -> 1 poen, ostatak 5
  assert.equal(igra.tabela()[0].poeni, 1);
  igra.tapkanje(k('pera'), 200);             // granica 5 po rundi
  assert.equal(igra.tabela()[0].poeni, 5);
  assert.equal(igra.stanje().tapkanje.zaSve.skupljeno, 225);
  igra.tapkanje(k('mika'), 80);              // 305 >= 300 -> duplo za sve
  assert.ok(igra.stanje().tapkanje.zaSve.spremno);
  assert.ok(govor.some((g) => /DUPLO|duple|duplo/.test(g.tekst ?? g)));
  sat.pomeri(45_000);                        // sledeće pitanje
  assert.equal(igra.faza, 'pitanje');
  assert.ok(igra.stanje().pitanje.duploZaSve);
  const t = igra.trenutno.tacan;
  igra.komentar(k('ana'), SL[t]);
  assert.equal(igra.tabela().find((r) => r.ime === 'ana').poeni, 200 * (igra.trenutno.posebno || 1));
  assert.ok(!igra.stanje().tapkanje.zaSve.spremno, 'duplo važi samo za jedno pitanje');
});

test('džoker: zarađuje se nizom od 3 tačna, duplira poene na jednom pitanju', () => {
  const { igra, sat, govor } = novaIgra({ ...CFG, pitanjaPoRundi: 10 });
  igra.start(); sat.pomeri(12_000);
  assert.match(igra.dzoker(k('pera')) || 'nema', /nema/);
  for (let i = 0; i < 3; i++) { igra.komentar(k('pera'), SL[igra.trenutno.tacan]); sat.pomeri(45_000); }
  assert.equal(igra.tabela()[0].dzokera, 1);
  assert.ok(govor.some((g) => /DŽOKER|Džoker/.test(g.tekst ?? g)));
  const posebno = igra.trenutno.posebno || 1;
  assert.ok(igra.dzoker(k('pera')));
  assert.equal(igra.dzoker(k('pera')), null, 'dva puta na istom pitanju ne može');
  const pre = igra.tabela()[0].poeni;
  igra.komentar(k('pera'), SL[igra.trenutno.tacan]);
  assert.equal(igra.tabela()[0].poeni - pre, 100 * posebno * 2);
  assert.equal(igra.tabela()[0].dzokera, 0);
});

test('pitanje gledaoca: ide pre banke, sa imenom autora, tačan odgovor ostaje tačan', () => {
  const { igra, sat, govor } = novaIgra();
  igra.dodajPitanjeGledaoca({ tekst: 'Glavni grad Kanade?', opcije: ['Otava', 'Toronto', 'Vankuver'], tacan: 0, autor: 'mika' });
  igra.start(); sat.pomeri(12_000);
  assert.notEqual(igra.trenutno.tekst, 'Glavni grad Kanade?', 'prvo pitanje runde je iz banke');
  sat.pomeri(45_000);
  assert.equal(igra.trenutno.tekst, 'Glavni grad Kanade?');
  assert.equal(igra.trenutno.opcije[igra.trenutno.tacan], 'Otava');
  assert.ok(govor.some((g) => /mika/.test(g.tekst ?? g)));
});
