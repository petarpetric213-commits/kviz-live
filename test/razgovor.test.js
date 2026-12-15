import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Razgovor, imaRuznih } from '../src/razgovor.js';

function napravi(cfg = {}, kontekst = () => ({ faza: 'rezultat' })) {
  let sada = 1_000_000;
  const sat = { now: () => sada };
  const r = new Razgovor({ config: { pozdravljajNove: true, reagujNaKomentare: true, poeniZaPrvog: 50, timovi: true, igraNaSvakih: 3, ...cfg }, sat, kontekst });
  return { r, pomeri: (ms) => { sada += ms; } };
}
const k = (ime) => ({ kljuc: ime, ime });

test('pozdravlja nove, više njih zajedno, istu osobu samo jednom', () => {
  const { r, pomeri } = napravi();
  r.ulazak(k('Marko')); r.ulazak(k('Jelena')); r.ulazak(k('Marko'));
  const t = r.sledece();
  assert.match(t, /Marko/); assert.match(t, /Jelena/);
  pomeri(15_000);
  r.ulazak(k('Marko'));
  assert.equal(r.sledece(), null, 'Marko je već pozdravljen');
});

test('ne priča češće od jednom u ~12 s', () => {
  const { r, pomeri } = napravi();
  r.ulazak(k('Ana'));
  assert.ok(r.sledece());
  r.ulazak(k('Vuk'));
  pomeri(8_000); assert.equal(r.sledece(), null);
  pomeri(5_000); assert.match(r.sledece(), /Vuk/);
});

test('reaguje na pozdrav, pohvalu i pitanje o pravilima; ignoriše ostalo', () => {
  const { r, pomeri } = napravi();
  assert.equal(r.komentar(k('Sara'), 'ćao svima'), 'pozdrav');
  assert.match(r.sledece(), /Sara/);
  pomeri(13_000);
  assert.equal(r.komentar(k('Luka'), 'bravo sova!!'), 'pohvala');
  assert.match(r.sledece(), /Luka/);
  pomeri(13_000);
  assert.equal(r.komentar(k('Iva'), 'kako se igra?'), 'pravila');
  assert.match(r.sledece(), /A, B ili C/);
  assert.equal(r.komentar(k('Pera'), 'koliko je sati'), null);
  assert.equal(r.komentar(k('Pera'), '❤️❤️🔥'), 'pohvala');
});

test('psovke i ružna imena se ne izgovaraju', () => {
  const { r } = napravi();
  assert.ok(imaRuznih('jebote'));
  assert.ok(imaRuznih('P I Z D A'));
  assert.ok(!imaRuznih('Peđa iz Niša'));
  assert.equal(r.komentar(k('Mika'), 'ćao jbt'), null);
  r.ulazak(k('kurac123'));
  assert.equal(r.sledece(), null);
});

test('prekidači isključeni = Sova ćuti', () => {
  const { r } = napravi({ pozdravljajNove: false, reagujNaKomentare: false });
  r.ulazak(k('Ana'));
  assert.equal(r.komentar(k('Ana'), 'zdravo'), null);
  assert.equal(r.sledece(), null);
});

test('nove vrste komentara: ko si ti (iskreno AI), vic, pozdrav za, laku noć', () => {
  const { r, pomeri } = napravi({ tiktokKorisnik: 'balkancliip' });
  assert.equal(r.komentar(k('Ana'), 'jesi li ti bot?'), 'bot');
  const t = r.sledece();
  assert.match(t, /AI|veštačk/);
  assert.match(t, /balkancliip/);
  pomeri(13_000);
  assert.equal(r.komentar(k('Bojan'), 'ispricaj vic'), 'vic');
  assert.match(r.sledece(), /Bojan/);
  pomeri(13_000);
  assert.equal(r.komentar(k('Cica'), 'Pozdrav za Marka i Jovanu'), 'pozdravZa');
  assert.match(r.sledece(), /Marka i Jovanu/);
  pomeri(13_000);
  assert.equal(r.komentar(k('Dule'), 'pozdrav iz Niša'), 'pozdravIz');
  assert.match(r.sledece(), /iz Niša/);
  pomeri(13_000);
  assert.equal(r.komentar(k('Eva'), 'laku noc svima'), 'laku');
  assert.match(r.sledece(), /Eva/);
  // pozdrav za nekog sa ružnom rečju ili linkom se ne čita
  assert.equal(r.komentar(k('Fica'), 'pozdrav za www.nesto.com'), null);
  assert.equal(r.komentar(k('Gaga'), 'pozdrav svima'), 'pozdrav');
});

test('tišina: Sova sama priča (vic, zanimljivost, anketa…), ne ponavlja se i ne priča usred pitanja', () => {
  let faza = 'pitanje';
  const { r, pomeri } = napravi({}, () => ({ faza, tabela: [{ ime: 'Ana', poeni: 120 }, { ime: 'Vuk', poeni: 100 }], timovi: [{ ime: 'Srbija', ukupno: 50, clanova: 3 }] }));
  pomeri(21_000);
  assert.equal(r.sledece(), null, 'usred pitanja nema popune');
  faza = 'rezultat';
  const receno = [];
  for (let i = 0; i < 16; i++) {
    const t = r.sledece();
    assert.ok(t, `popuna ${i}`);
    receno.push(t);
    if (r.anketa) r.anketa = null; // bez odgovora – anketa se ne čita
    pomeri(21_000);
  }
  assert.equal(new Set(receno).size, receno.length, 'nijedna rečenica se ne ponavlja');
  // kad nema mesta (malo vremena), ništa dugačko
  assert.equal(r.sledece(1500), null);
});

test('anketa: skuplja odgovore i čita rezultat', () => {
  const { r, pomeri } = napravi();
  r.anketa = { a: { pitanje: 'Burek ili pica?', izbor: [
    { ime: 'Burek', reci: ['burek'], komentar: 'Tradicija!' }, { ime: 'Pica', reci: ['pica'], komentar: 'Italija!' }] }, odgovori: new Map(), kraj: 1_000_000 + 40_000 };
  assert.equal(r.komentar(k('a'), 'BUREK!!'), 'anketa');
  assert.equal(r.komentar(k('b'), 'burek naravno'), 'anketa');
  assert.equal(r.komentar(k('c'), 'pica'), 'anketa');
  assert.equal(r.komentar(k('a'), 'pica'), null, 'samo jedan glas po osobi');
  pomeri(41_000);
  assert.match(r.sledece(), /Burek pobeđuje, 2 prema 1/);

  r.anketa = { a: { pitanje: 'Odakle gledate?', citanje: 'Evo:' }, odgovori: new Map(), kraj: 1_000_000 + 41_000 + 40_000 };
  r.komentar(k('Marko'), 'Novi Sad');
  r.komentar(k('Jelena'), 'Beč 🇦🇹');
  r.komentar(k('Pera'), 'jebiga');
  pomeri(41_000);
  const t = r.sledece();
  assert.match(t, /Marko, Novi Sad/);
  assert.match(t, /Jelena, Beč/);
  assert.doesNotMatch(t, /Pera/);
});

test('ulazak u tim: Sova pozdravi nove članove tima', () => {
  const { r } = napravi();
  r.uTim('Ana', 'Srbija'); r.uTim('Vuk', 'Srbija');
  const t = r.sledece();
  assert.match(t, /Srbija/); assert.match(t, /Ana/); assert.match(t, /Vuk/);
});
