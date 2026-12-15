import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lojalnost, Gradovi, gradIzKomentara, titulaZa } from '../src/lojalnost.js';

test('dolasci zaredom: dan za danom raste, preskočen dan kreće od 1, pohvala jednom dnevno', () => {
  let sada = new Date(2026, 11, 14, 20).getTime();
  const l = new Lojalnost({ sat: { now: () => sada } });
  const k = { kljuc: 'marko', ime: 'Marko' };
  assert.equal(l.poseta(k), 1);
  assert.equal(l.zaNajavu(k), 0);
  sada += 24 * 3600e3; assert.equal(l.poseta(k), 2);
  assert.equal(l.zaNajavu(k), 2);
  assert.equal(l.zaNajavu(k), 0, 'samo jednom dnevno');
  assert.equal(l.oznake('marko').dani, 2);
  sada += 2 * 24 * 3600e3; assert.equal(l.poseta(k), 1);
});

test('titule po ukupnim poenima, nova titula se javi jednom', () => {
  const l = new Lojalnost();
  const ig = { kljuc: 'ana', ime: 'Ana', ukupno: 200 };
  const igraci = new Map([['ana', ig]]);
  assert.deepEqual(l.azuriraj(igraci), []);
  ig.ukupno = 350;
  const nove = l.azuriraj(igraci);
  assert.equal(nove[0].titula.ime, 'Znalac');
  assert.deepEqual(l.azuriraj(igraci), []);
  assert.equal(l.oznake('ana').titula, '📘 Znalac');
  assert.equal(titulaZa(6000).ime, 'Legenda');
});

test('gradovi iz komentara', () => {
  assert.equal(gradIzKomentara('Pozdrav iz Niša'), 'Niš');
  assert.equal(gradIzKomentara('iz Beograda'), 'Beograd');
  assert.equal(gradIzKomentara('ja sam iz Banja Luke'), 'Banja Luka');
  assert.equal(gradIzKomentara('idem u bar sutra'), null);
  assert.equal(gradIzKomentara('a'), null);
  const g = new Gradovi();
  g.komentar({ kljuc: '1' }, 'Niš'); g.komentar({ kljuc: '2' }, 'iz Niša'); g.komentar({ kljuc: '3' }, 'Sarajevo');
  g.komentar({ kljuc: '1' }, 'Niš'); // ista osoba se broji jednom
  assert.deepEqual(g.top(), [{ grad: 'Niš', broj: 2 }, { grad: 'Sarajevo', broj: 1 }]);
});
