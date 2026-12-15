import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { Igra } from '../src/igra.js';
import { BankaPitanja } from '../src/pitanja.js';
import { BankaIgara, pogodioRec, otkriveno, maska, napraviPitanje, kljucOdgovora } from '../src/igre.js';
import { timIzKomentara } from '../src/timovi.js';
import { KOREN } from '../src/config.js';

const CFG = {
  nazivKviza: 'KVIZ VEČE', imeVoditelja: 'Profesor Sova',
  vremeZaOdgovor: 20, pauzaPosleOdgovora: 10, pitanjaPoRundi: 4, pauzaPosleRunde: 20,
  poeniZaPrvog: 100, poeniKorak: 10, poeniMinimum: 10,
  igraNaSvakih: 2, vremeZaRec: 30, vremePosleTacnog: 8, timovi: true,
};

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
  for (const p of banka.sva) p.n = 1;
  const igre = new BankaIgara({ folder: path.join(KOREN, 'igre') });
  const sat = lazniSat();
  const igra = new Igra({ config: cfg, banka, igre, sat });
  const govor = []; igra.on('govor', (g) => govor.push(g));
  return { igra, sat, govor, igre };
}
const k = (ime) => ({ kljuc: ime, ime });

test('banke reči i država: ispravne, bez ponavljanja, trag ne otkriva odgovor', () => {
  const b = new BankaIgara({ folder: path.join(KOREN, 'igre') });
  assert.equal(b.greske.length, 0, b.greske.join('\n'));
  assert.ok(b.brojReci >= 200, `reči: ${b.brojReci}`);
  assert.ok(b.brojDrzava >= 80, `države: ${b.brojDrzava}`);
  const videno = new Set();
  for (const x of [...b.reci.lista, ...b.drzave.lista]) {
    const kl = kljucOdgovora(x.r);
    assert.ok(!videno.has(kl), `duplikat ${x.r}`);
    videno.add(kl);
    for (const t of x.tr) assert.ok(!kljucOdgovora(t).includes(kl), `${x.r}: trag otkriva odgovor`);
  }
  // spil: prvih N izvlačenja bez ponavljanja
  const izvuceno = new Set();
  for (let i = 0; i < 100; i++) izvuceno.add(b.sledece().id);
  assert.equal(izvuceno.size, 100);
});

test('prepoznavanje pogođene reči', () => {
  const o = ['CRNA GORA', 'montenegro'];
  assert.ok(pogodioRec('crna gora', o));
  assert.ok(pogodioRec('CRNAGORA!!', o));
  assert.ok(pogodioRec('mislim da je crna gora', o));
  assert.ok(pogodioRec('Montenegro', o));
  assert.ok(!pogodioRec('crna', o));
  assert.ok(!pogodioRec('gora', o));
  assert.ok(pogodioRec('šargarepa', ['ŠARGAREPA']));
  assert.ok(pogodioRec('sargarepa', ['ŠARGAREPA']));
  assert.ok(!pogodioRec('sargarep', ['ŠARGAREPA']));
});

test('otkrivanje: tragovi i slova idu postepeno, a reč se nikad ne otkrije cela', () => {
  const r = napraviPitanje('rec', { r: 'HOBOTNICA', tr: ['Živi u moru'] });
  assert.deepEqual(otkriveno(r, 0), { tragova: 1, slova: 0 });
  assert.equal(otkriveno(r, 0.2).slova, 0);
  assert.ok(otkriveno(r, 0.5).slova >= 1);
  const kraj = otkriveno(r, 1).slova;
  assert.ok(kraj >= 3 && kraj <= r.odgovor.length - 2, `kraj ${kraj}`);
  assert.equal(maska(r, 0), '_________');
  assert.equal(maska(r, kraj).replace(/_/g, '').length, kraj);

  const d = napraviPitanje('drzava', { r: 'CRNA GORA', tr: ['a', 'b', 'c'] });
  assert.equal(otkriveno(d, 0).tragova, 1);
  assert.equal(otkriveno(d, 0.4).tragova, 2);
  assert.equal(otkriveno(d, 0.75).tragova, 3);
  assert.equal(otkriveno(d, 0.5).slova, 0);
  assert.equal(maska(d, 0), '____ ____');
});

test('Pogodi reč u kvizu: drugo pitanje je igra, prvi pogodak skraćuje vreme, poeni idu i timu', () => {
  const { igra, sat, govor } = novaIgra();
  igra.start();
  sat.pomeri(12_000); // uvod
  assert.equal(igra.stanje().pitanje.vrsta, 'abc');
  // tim
  assert.equal(igra.komentar(k('ana'), 'Srbija'), true);
  assert.equal(igra.komentar(k('bojan'), 'bih'), true);
  sat.pomeri(20_000); // kraj prvog pitanja
  sat.pomeri(10_000); // rezultat
  const st = igra.stanje();
  assert.equal(st.faza, 'pitanje');
  assert.notEqual(st.pitanje.vrsta, 'abc');
  const t = igra.trenutno;
  assert.match(st.pitanje.maska, /^[_ ]+$/);
  assert.equal(st.pitanje.tragovi.length, 1);
  assert.equal(st.pitanje.odgovor, null);
  // pogrešno pa tačno
  assert.equal(igra.komentar(k('ana'), 'nesto pogresno'), false);
  sat.pomeri(5_000);
  igra.komentar(k('ana'), t.odgovor.toLowerCase());
  assert.equal(igra.trenutno.tacni.length, 1);
  assert.ok(igra.stanje().preostaloMs <= 8000);
  assert.ok(govor.some((g) => /pogodi|Pogod|Bravo/.test(g.tekst)));
  const slovaPre = igra.trenutno.otkriveno.slova;
  igra.komentar(k('bojan'), t.odgovor);
  assert.equal(igra.trenutno.tacni.length, 2);
  assert.ok(igra.trenutno.tacni[1].poeni < igra.trenutno.tacni[0].poeni);
  sat.pomeri(7_000);
  assert.equal(igra.trenutno.otkriveno.slova, slovaPre, 'posle pogotka nema novih slova');
  sat.pomeri(1_500);
  const r = igra.stanje();
  assert.equal(r.faza, 'rezultat');
  assert.equal(r.pitanje.odgovor, t.odgovor);
  assert.equal(r.pitanje.maska, t.odgovor);
  const timovi = Object.fromEntries(r.timovi.map((x) => [x.id, x]));
  assert.equal(timovi.srb.ukupno, igra.trenutno.tacni[0].poeni);
  assert.equal(timovi.bih.ukupno, igra.trenutno.tacni[1].poeni);
  assert.equal(r.timovi[0].id, 'srb');
});

test('Pogodi reč: bez pogotka otkrivaju se tragovi i slova, pa kraj', () => {
  const { igra, sat, govor } = novaIgra({ ...CFG, igraNaSvakih: 1 });
  igra.start();
  sat.pomeri(12_000);
  // prvo pitanje runde je uvek A/B/C
  assert.equal(igra.stanje().pitanje.vrsta, 'abc');
  sat.pomeri(30_000);
  let p = igra.stanje().pitanje;
  assert.notEqual(p.vrsta, 'abc');
  // tražimo državu (ima 3 traga) – preskačemo dok ne naiđe
  for (let i = 0; i < 4 && p.vrsta !== 'drzava'; i++) { igra.preskociPitanje(); p = igra.stanje().pitanje; }
  assert.equal(p.vrsta, 'drzava');
  const pre = govor.length;
  sat.pomeri(25_000);
  p = igra.stanje().pitanje;
  assert.equal(p.tragovi.length, p.ukupnoTragova);
  assert.ok(govor.slice(pre).filter((g) => /trag|Pomažem/i.test(g.tekst)).length >= 2);
  assert.ok(p.maska.includes('_'));
  sat.pomeri(6_000);
  assert.equal(igra.stanje().faza, 'rezultat');
  assert.match(govor.at(-1).tekst, /Tražena država je/);
});

test('timovi: prepoznavanje, promena tek posle 10 min, država se ne meša sa timom', () => {
  assert.equal(timIzKomentara('Srbija'), 'srb');
  assert.equal(timIzKomentara('tim BiH!!'), 'bih');
  assert.equal(timIzKomentara('🇭🇷'), 'hrv');
  assert.equal(timIzKomentara('crna gora'), 'mne');
  assert.equal(timIzKomentara('srbija i hrvatska'), null);
  assert.equal(timIzKomentara('volim da gledam ovaj kviz iz srbije svako vece'), null);
  assert.equal(timIzKomentara('a'), null);

  const { igra, sat } = novaIgra();
  igra.komentar(k('ana'), 'srbija');
  igra.komentar(k('ana'), 'hrvatska');
  assert.equal(igra.igraci.get('ana').tim, 'srb');
  sat.pomeri(11 * 60_000);
  igra.komentar(k('ana'), 'hrvatska');
  assert.equal(igra.igraci.get('ana').tim, 'hrv');
  const t = Object.fromEntries(igra.tabelaTimova().map((x) => [x.id, x.clanova]));
  assert.deepEqual(t, { hrv: 1 });
});

test('čuvanje i vraćanje timova', () => {
  const { igra } = novaIgra();
  igra.komentar(k('ana'), 'srbija');
  igra._tim('srb').ukupno = 77;
  const d = JSON.parse(JSON.stringify(igra.zaCuvanje()));
  const { igra: druga } = novaIgra();
  druga.vrati(d);
  assert.equal(druga.tabelaTimova()[0].ukupno, 77);
  assert.equal(druga.igraci.get('ana').tim, 'srb');
});

test('trajanje mp3: broji okvire (Edge 48 kbit/s i ElevenLabs 64 kbit/s)', async () => {
  const { trajanjeMp3 } = await import('../src/glas.js');
  // MPEG2 Layer III, 48 kbit/s, 24 kHz: okvir 144 bajta, 0,024 s
  const edge = Buffer.alloc(144 * 100);
  for (let i = 0; i < 100; i++) { edge[i * 144] = 0xff; edge[i * 144 + 1] = 0xf3; edge[i * 144 + 2] = 0x64; }
  assert.ok(Math.abs(trajanjeMp3(edge) - 2.4) < 0.01, `edge ${trajanjeMp3(edge)}`);
  // MPEG1 Layer III, 64 kbit/s, 44,1 kHz: okvir 208 bajtova, 1152/44100 s
  const el = Buffer.alloc(208 * 200);
  for (let i = 0; i < 200; i++) { el[i * 208] = 0xff; el[i * 208 + 1] = 0xfb; el[i * 208 + 2] = 0x50; }
  const ocekivano = (200 * 1152) / 44100;
  assert.ok(Math.abs(trajanjeMp3(el) - ocekivano) < 0.01, `eleven ${trajanjeMp3(el)} != ${ocekivano}`);
});

test('runde se smenjuju: A/B/C, pa reči, pa zabava (tačno/netačno, broj, brzi prsti, emodži)', () => {
  const { igra } = novaIgra({ ...CFG, runde: 'abc,reci,zabava' });
  assert.deepEqual([1, 2, 3, 4].map((r) => igra._tipRunde(r)), ['abc', 'reci', 'zabava', 'abc']);
  assert.equal(igra._glasaSeZa(1), true);
  assert.equal(igra._glasaSeZa(2), false);
  assert.deepEqual([1, 2, 3].map((b) => igra._izaberiPitanje(b, null, 1).vrsta || 'abc'), ['abc', 'abc', 'abc']);
  assert.deepEqual([1, 2, 3, 4].map((b) => igra._izaberiPitanje(b, null, 2).vrsta), ['rec', 'drzava', 'rec', 'drzava']);
  assert.deepEqual([1, 2, 3, 4].map((b) => igra._izaberiPitanje(b, null, 3).vrsta), ['tn', 'broj', 'brzi', 'emoji']);
  const tn = igra._izaberiPitanje(1, null, 3);
  assert.deepEqual(tn.opcije, ['TAČNO', 'NETAČNO']);
  assert.equal(tn.predlog === tn.pravi, tn.tacan === 0);
  // nepoznata vrsta runde u podešavanjima → klasično mešano
  const { igra: i2 } = novaIgra({ ...CFG, runde: 'nesto' });
  assert.equal(i2._tipRunde(1), 'mesano');
});

test('tačno/netačno, pogodi broj i brzi prsti u igri', () => {
  const { igra, sat, govor } = novaIgra({ ...CFG, runde: 'zabava', kasnjenjeStreama: 0 });
  igra.start();
  sat.pomeri(12_000);
  let s = igra.stanje();
  assert.equal(s.pitanje.vrsta, 'tn');
  assert.ok(s.pitanje.predlog);
  const t = igra.trenutno;
  igra.komentar(k('ana'), t.tacan === 0 ? 'T' : 'netačno');
  igra.komentar(k('bojan'), t.tacan === 0 ? 'N' : 'tacno');
  assert.equal(t.tacni.length, 1);
  assert.equal(t.tacni[0].ime, 'ana');
  sat.pomeri(20_000);
  assert.equal(igra.stanje().faza, 'rezultat');
  sat.pomeri(10_000);
  // pogodi broj: najbliži dobija najviše
  s = igra.stanje();
  assert.equal(s.pitanje.vrsta, 'broj');
  const b = igra.trenutno;
  igra.komentar(k('ana'), String(Math.round(b.odgovor * 2)));
  igra.komentar(k('bojan'), `oko ${b.odgovor}`);
  igra.komentar(k('ceca'), String(Math.round(b.odgovor * 1.2) + 1));
  sat.pomeri(25_000);
  const r = igra.stanje();
  assert.equal(r.faza, 'rezultat');
  assert.equal(r.pitanje.odgovor, b.odgovor);
  assert.equal(b.tacni[0].ime, 'bojan');
  assert.equal(b.tacni[0].procena, b.odgovor);
  assert.equal(b.tacni[1].ime, 'ceca');
  assert.ok(b.tacni[0].poeni > b.tacni[2].poeni);
  assert.ok(govor.some((g) => g.tekst.includes(String(b.odgovor))));
  sat.pomeri(10_000);
  // brzi prsti: reč je odmah cela na tabli
  s = igra.stanje();
  assert.equal(s.pitanje.vrsta, 'brzi');
  assert.ok(!s.pitanje.maska.includes('_'));
  igra.komentar(k('ceca'), igra.trenutno.odgovor);
  assert.equal(igra.trenutno.tacni[0].ime, 'ceca');
});

test('kašnjenje streama: posle sata odgovori se primaju još nekoliko sekundi', () => {
  const { igra, sat } = novaIgra({ ...CFG, runde: 'abc', kasnjenjeStreama: 5 });
  igra.start();
  sat.pomeri(12_000);
  const t = igra.trenutno;
  sat.pomeri(20_000);
  const s = igra.stanje();
  assert.equal(s.faza, 'pitanje');
  assert.equal(s.pitanje.zatvara, true);
  assert.equal(igra.komentar(k('ana'), 'ABC'[t.tacan]), true);
  assert.equal(t.tacni.length, 1, 'zakasneli odgovor se računa');
  sat.pomeri(5_000);
  assert.equal(igra.stanje().faza, 'rezultat');
});

test('podržavalac večeri: najviše coina, Sova zahvali samo kad se promeni prvi', () => {
  const { igra, govor } = novaIgra();
  assert.equal(igra.podrzavalac(), null);
  igra.poklon(k('ana'), 'Ruža', 5);
  assert.equal(igra.podrzavalac().ime, 'ana');
  assert.equal(govor.filter((g) => /podržavaoca|podržavalac/.test(g.tekst)).length, 1);
  igra.poklon(k('ana'), 'Ruža', 5);
  igra.poklon(k('bojan'), 'Srce', 8);
  assert.equal(igra.podrzavalac().ime, 'ana');
  assert.equal(govor.filter((g) => /podržavaoca|podržavalac/.test(g.tekst)).length, 1);
  igra.poklon(k('bojan'), 'Srce', 8);
  assert.equal(igra.podrzavalac().ime, 'bojan');
  assert.equal(igra.stanje().podrzavalac.coins, 16);
  assert.equal(igra.stanje().podrzavalac.kljuc, undefined);
  assert.equal(govor.filter((g) => /podržavaoca|podržavalac/.test(g.tekst)).length, 2);
  assert.equal(igra.igraci.get('bojan').ukupno, 0, 'poklon ne daje poene');
});

test('živahan glas: uzvici i pitanja dobijaju drugačiji ton', async () => {
  const { zivahneRecenice } = await import('../src/glas.js');
  const d = zivahneRecenice('Dobro veče! Ko je spreman? Počinjemo sada.', '+14%', '+6%');
  assert.deepEqual(d.map((x) => x.tekst), ['Dobro veče!', 'Ko je spreman?', 'Počinjemo sada.']);
  assert.deepEqual(d.map((x) => x.visina), ['+14%', '+11%', '+4%']);
  assert.deepEqual(d.map((x) => x.brzina), ['+20%', '+14%', '+12%']);
});

test('praćenje: obaveštenje i brojanje, svako se računa jednom, bez poena', () => {
  const { igra } = novaIgra();
  const obav = []; igra.on('obavestenje', (o) => obav.push(o));
  const prat = []; igra.on('pracenje', (p) => prat.push(p.ime));
  assert.equal(igra.pracenje(k('ana')), true);
  assert.equal(igra.pracenje(k('ana')), false);
  igra.pracenje(k('bojan'));
  assert.deepEqual(prat, ['ana', 'bojan']);
  assert.equal(obav.filter((o) => o.tip === 'pracenje').length, 2);
  assert.equal(igra.stanje().novihPratilaca, 2);
  assert.equal(igra.igraci.get('ana').ukupno, 0);
});
