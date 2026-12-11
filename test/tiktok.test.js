import { test } from 'node:test';
import assert from 'node:assert/strict';
import { korisnikIz, komentarIz, brojTapkanjaIz, poklonIz } from '../src/tiktok.js';

test('korisnik iz novog (v3) i starog formata', () => {
  assert.deepEqual(
    korisnikIz({ displayId: 'pera_99', nickname: 'Pera', avatarThumb: { urlList: ['https://x/a.jpg'] } }),
    { kljuc: 'pera_99', ime: 'Pera', avatar: 'https://x/a.jpg' },
  );
  assert.deepEqual(korisnikIz({ uniqueId: 'mika', profilePicture: { url: ['u'] } }), { kljuc: 'mika', ime: 'mika', avatar: 'u' });
  assert.equal(korisnikIz(null), null);
  assert.equal(korisnikIz({}), null);
});

test('komentar i tapkanja', () => {
  assert.equal(komentarIz({ content: 'b' }), 'b');
  assert.equal(komentarIz({ comment: 'a' }), 'a');
  assert.equal(komentarIz(undefined), '');
  assert.equal(brojTapkanjaIz({ count: 15 }), 15);
  assert.equal(brojTapkanjaIz({ likeCount: 3 }), 3);
  assert.equal(brojTapkanjaIz({}), 0);
});

test('poklon: obična cena × količina, combo se broji tek na kraju', () => {
  assert.deepEqual(poklonIz({ gift: { name: 'Ruža', diamondCount: 1, type: 1 }, repeatCount: 3, repeatEnd: 0 }),
    { ime: 'Ruža', coins: 3, gotovo: false });
  assert.deepEqual(poklonIz({ gift: { name: 'Ruža', diamondCount: 1, type: 1 }, repeatCount: 7, repeatEnd: 1 }),
    { ime: 'Ruža', coins: 7, gotovo: true });
  assert.deepEqual(poklonIz({ gift: { name: 'Univerzum', diamondCount: 34999, type: 2 }, repeatCount: 1 }),
    { ime: 'Univerzum', coins: 34999, gotovo: true });
  assert.equal(poklonIz({}).coins, 0);
});

test('glas: srpski tekst se pre izgovora prebacuje u ćirilicu', async () => {
  const { uCirilicu, tekstZaGlas } = await import('../src/glas.js');
  assert.equal(uCirilicu('Dobro veče, Đorđe! Ljubljana, Njegoš, džem.'), 'Добро вече, Ђорђе! Љубљана, Његош, џем.');
  assert.equal(uCirilicu('A: Sena. B: Temza. C: Rajna. 100 poena!'), 'А: Сена. Б: Темза. Ц: Рајна. 100 поена!');
  assert.equal(tekstZaGlas('Sova', 'sr-RS-NicholasNeural'), 'Сова');
  assert.equal(tekstZaGlas('Sova', 'hr-HR-SreckoNeural'), 'Sova');
});
