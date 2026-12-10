// Pomoćne funkcije za tekst.

const MAPA = { č: 'c', ć: 'c', š: 's', ž: 'z', đ: 'dj', Č: 'c', Ć: 'c', Š: 's', Ž: 'z', Đ: 'dj' };

/** Mala slova, bez kvačica, bez interpunkcije i viška razmaka. */
export function normalizuj(s) {
  return String(s ?? '')
    .replace(/[čćšžđČĆŠŽĐ]/g, (c) => MAPA[c])
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Prepoznaje odgovor iz komentara.
 * Vraća indeks opcije (0, 1, 2…) ili -1 ako komentar nije odgovor.
 * Važi: samo slovo ("a", "B", "c)", "C!"), ili tačan tekst opcije ("dunav").
 */
export function prepoznajOdgovor(komentar, opcije) {
  const sirovo = String(komentar ?? '').trim();
  const slovo = sirovo.match(/^\(?([a-zA-Z])\)?[.!)]*$/);
  if (slovo) {
    const i = slovo[1].toLowerCase().charCodeAt(0) - 97;
    return i >= 0 && i < opcije.length ? i : -1;
  }
  const n = normalizuj(sirovo);
  if (!n) return -1;
  return opcije.findIndex((o) => normalizuj(o) === n);
}

export function nasumicno(niz) {
  return niz[Math.floor(Math.random() * niz.length)];
}

/** Fisher–Yates mešanje (vraća novi niz). */
export function promesaj(niz) {
  const a = niz.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Ime koje se izgovara: nadimak ako je čitljiv, inače korisničko ime. */
export function imeZaGovor(ime) {
  return String(ime ?? '')
    .replace(/[_.]+/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 30) || 'gledaoče';
}
