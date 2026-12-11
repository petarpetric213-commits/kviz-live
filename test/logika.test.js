import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { Igra, poeniZaMesto, poeniZaPoklon } from '../src/igra.js';
import { prepoznajOdgovor, normalizuj, imeZaGovor } from '../src/tekst.js';
import { BankaPitanja, ucitajSvaPitanja, proveriPitanje } from '../src/pitanja.js';
import { KOREN } from '../src/config.js';

const CFG = {
  nazivKviza: 'KVIZ VEČE', imeVoditelja: 'Profesor Sova',
  vremeZaOdgovor: 20, pauzaPosleOdgovora: 25, pitanjaPoRundi: 3, pauzaPosleRunde: 30,
  poeniZaPrvog: 100, poeniKorak: 10, poeniMinimum: 10,
  tapkanjaZaPoen: 10, poenaZaTapkanje: 1, poenaPoCoinu: 1, maksPoenaPoPoklonu: 100,
  poenaZaDeljenje: 5, deljenjeRazmak: 60,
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

test('poklon: 1 coin = 1 poen, najviše 100', () => {
  assert.equal(poeniZaPoklon(1, CFG), 1);
  assert.equal(poeniZaPoklon(30, CFG), 30);
  assert.equal(poeniZaPoklon(5000, CFG), 100);
  assert.equal(poeniZaPoklon(5000, { ...CFG, maksPoenaPoPoklonu: 0 }), 5000);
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

test('tapkanje: 10 tapkanja = 1 poen, ostatak se pamti', () => {
  const { igra } = novaIgra();
  const ob = []; igra.on('obavestenje', (o) => ob.push(o));
  igra.tapkanje(k('mia'), 7);
  assert.equal(igra.tabela().length, 0);
  igra.tapkanje(k('mia'), 5);   // 12 -> 1 poen, ostaje 2
  igra.tapkanje(k('mia'), 28);  // 30 -> 3 poena
  assert.equal(igra.tabela()[0].poeni, 4);
  assert.equal(ob.filter((o) => o.tip === 'tapkanje').length, 2);
  igra.tapkanje(k('mia'), 0); igra.tapkanje(k('mia'), -5); igra.tapkanje(null, 10);
  assert.equal(igra.tabela()[0].poeni, 4);
});

test('poklon dodaje poene i radi i između pitanja', () => {
  const { igra } = novaIgra();
  assert.equal(igra.poklon(k('luka'), 'Ruža', 1), 1);
  assert.equal(igra.poklon(k('luka'), 'Lav', 29999), 100);
  assert.equal(igra.tabela()[0].poeni, 101);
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

test('deljenje: +5 poena, ista osoba najviše jednom u 60 s, 0 = isključeno', () => {
  const { igra, sat } = novaIgra();
  assert.equal(igra.deljenje(k('maja')), 5);
  assert.equal(igra.deljenje(k('maja')), 0, 'spam deljenje se ne računa');
  assert.equal(igra.deljenje(k('nina')), 5, 'druga osoba može');
  sat.pomeri(59_000);
  assert.equal(igra.deljenje(k('maja')), 0);
  sat.pomeri(1_000);
  assert.equal(igra.deljenje(k('maja')), 5);
  assert.equal(igra.tabela()[0].poeni, 10);
  const { igra: bez } = novaIgra({ ...CFG, poenaZaDeljenje: 0 });
  assert.equal(bez.deljenje(k('maja')), 0);
  assert.equal(bez.tabela().length, 0);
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

test('cilj u coinima: kad se skupi, sledeće pitanje vredi 3×', () => {
  const { igra, sat, govor } = novaIgra({ ...CFG, ciljCoina: 100 });
  igra.start(); sat.pomeri(12_000);
  igra.poklon(k('Ana'), 'Ruža', 60);
  assert.equal(igra.stanje().cilj.skupljeno, 60);
  igra.poklon(k('Vuk'), 'Šešir', 50);
  const st = igra.stanje();
  assert.equal(st.cilj.dostignuto, 1);
  assert.equal(st.cilj.skupljeno, 10, 'višak ide u sledeći cilj');
  assert.ok(st.cilj.sledeceSuper);
  assert.ok(govor.some((g) => g.prioritet === 'zahvalnica' && /coina/.test(g.tekst)));
  sat.pomeri(CFG.vremeZaOdgovor * 1000); sat.pomeri(CFG.pauzaPosleOdgovora * 1000);
  const t = igra.trenutno;
  assert.equal(t.mnozilac, 3);
  igra.komentar(k('Pera'), 'abc'[t.tacan]);
  assert.equal(igra.trenutno.tacni[0].poeni, CFG.poeniZaPrvog * 3);
  assert.equal(igra.stanje().cilj.sledeceSuper, false);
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
  const { igra } = novaIgra();
  igra.poklon(k('marko'), 'Ruža', 5);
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
