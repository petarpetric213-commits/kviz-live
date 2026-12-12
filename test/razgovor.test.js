import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Razgovor, imaRuznih } from '../src/razgovor.js';

function napravi(cfg = {}) {
  let sada = 1_000_000;
  const sat = { now: () => sada };
  const r = new Razgovor({ config: { pozdravljajNove: true, reagujNaKomentare: true, poeniZaPrvog: 50, ...cfg }, sat });
  return { r, pomeri: (ms) => { sada += ms; } };
}
const k = (ime) => ({ kljuc: ime, ime });

test('pozdravlja nove, više njih zajedno, istu osobu samo jednom', () => {
  const { r, pomeri } = napravi();
  r.ulazak(k('Marko')); r.ulazak(k('Jelena')); r.ulazak(k('Marko'));
  const t = r.sledece();
  assert.match(t, /Marko/); assert.match(t, /Jelena/);
  pomeri(20_000);
  r.ulazak(k('Marko'));
  assert.equal(r.sledece(), null, 'Marko je već pozdravljen');
});

test('ne priča češće od jednom u ~40 s', () => {
  const { r, pomeri } = napravi();
  r.ulazak(k('Ana'));
  assert.ok(r.sledece());
  r.ulazak(k('Vuk'));
  pomeri(30_000); assert.equal(r.sledece(), null);
  pomeri(11_000); assert.match(r.sledece(), /Vuk/);
});

test('reaguje na pozdrav, pohvalu i pitanje o pravilima; ignoriše ostalo', () => {
  const { r, pomeri } = napravi();
  assert.equal(r.komentar(k('Sara'), 'ćao svima'), 'pozdrav');
  assert.match(r.sledece(), /Sara/);
  pomeri(41_000);
  assert.equal(r.komentar(k('Luka'), 'bravo sova!!'), 'pohvala');
  assert.match(r.sledece(), /Luka/);
  pomeri(41_000);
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
