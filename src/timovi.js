// Timovi po zemljama: gledalac napiše ime svoje zemlje i ulazi u njen tim.
// Svaki tačan odgovor člana donosi poene i timu. Na ekranu se vidi koja zemlja vodi.
import { normalizuj } from './tekst.js';

export const TIMOVI = [
  { id: 'srb', ime: 'Srbija', kratko: 'SRB', boja: '#c6363c' },
  { id: 'hrv', ime: 'Hrvatska', kratko: 'HRV', boja: '#1f4e9c' },
  { id: 'bih', ime: 'Bosna i Hercegovina', kratko: 'BIH', boja: '#b88a00' },
  { id: 'mne', ime: 'Crna Gora', kratko: 'MNE', boja: '#8c6d1f' },
  { id: 'mkd', ime: 'Makedonija', kratko: 'MKD', boja: '#e8601c' },
  { id: 'slo', ime: 'Slovenija', kratko: 'SLO', boja: '#2b9a4a' },
  { id: 'dij', ime: 'Dijaspora', kratko: 'DIJ', boja: '#8a5cd6' },
];
export const TIM = Object.fromEntries(TIMOVI.map((t) => [t.id, t]));

const RECI = {
  srb: ['srbija', 'srbije', 'srbiju', 'srb', 'serbia', 'srbijo', 'tim srbija'],
  hrv: ['hrvatska', 'hrvatske', 'hrvatsku', 'hrv', 'croatia', 'tim hrvatska'],
  bih: ['bih', 'bosna', 'bosne', 'bosnu', 'bosna i hercegovina', 'bosnia', 'hercegovina', 'tim bih', 'tim bosna'],
  mne: ['crna gora', 'crne gore', 'crnu goru', 'cg', 'montenegro', 'mne', 'tim crna gora'],
  mkd: ['makedonija', 'makedonije', 'makedoniju', 'severna makedonija', 'mkd', 'macedonia', 'tim makedonija'],
  slo: ['slovenija', 'slovenije', 'sloveniju', 'slo', 'slovenia', 'tim slovenija'],
  dij: ['dijaspora', 'dijaspore', 'dijasporu', 'iz dijaspore', 'tim dijaspora'],
};
const ZASTAVE = { srb: '🇷🇸', hrv: '🇭🇷', bih: '🇧🇦', mne: '🇲🇪', mkd: '🇲🇰', slo: '🇸🇮' };

/**
 * Prepoznaje tim iz kratkog komentara ("srbija", "BiH!", "tim hrvatska", 🇷🇸).
 * Duže rečenice se ne računaju (da "volim srbiju i hrvatsku" ne bi ništa menjalo).
 */
export function timIzKomentara(tekst) {
  const sirovo = String(tekst || '').trim();
  if (!sirovo || sirovo.length > 40) return null;
  for (const [id, z] of Object.entries(ZASTAVE)) if (sirovo.includes(z)) return id;
  const n = normalizuj(sirovo);
  if (!n || n.split(' ').length > 4) return null;
  let nadjeno = null;
  for (const [id, reci] of Object.entries(RECI)) {
    if (reci.some((r) => n === r || ` ${n} `.includes(` ${r} `))) {
      if (nadjeno && nadjeno !== id) return null;
      nadjeno = id;
    }
  }
  return nadjeno;
}
