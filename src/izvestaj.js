// Izveštaj posle live-a: ko je igrao, ko je pobedio, ko je poslao poklone i ko je najaktivniji.
// Pravi se lepa HTML stranica u "podaci/izvestaji" (otvara se dvoklikom) i vidi se na kontrolnoj tabli.
import fs from 'node:fs';
import path from 'node:path';

/** SVG grafikon broja gledalaca kroz vreme (crtice dole = pitanja gde je mnogo njih pogrešilo). */
function grafikon(tok, pitanja) {
  if (tok.length < 2) return '<p class="prazno">Premalo podataka (grafikon se pravi od podataka sa TikTok-a, jednom u minuti).</p>';
  const W = 860; const H = 250; const L = 44; const B = 28; const T = 28;
  const t0 = tok[0].t; const t1 = tok[tok.length - 1].t; const max = Math.max(5, ...tok.map((x) => x.n));
  const x = (t) => L + ((t - t0) / Math.max(1, t1 - t0)) * (W - L - 10);
  const y = (n) => T + (1 - n / max) * (H - T - B);
  const linija = tok.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.n).toFixed(1)}`).join(' ');
  const povrs = `${linija} L${x(t1).toFixed(1)},${H - B} L${L},${H - B} Z`;
  const sat = (t) => new Date(t).toLocaleTimeString('sr-RS', { hour: '2-digit', minute: '2-digit' });
  const oznake = [0, 0.25, 0.5, 0.75, 1].map((f) => { const t = t0 + f * (t1 - t0); return `<text x="${x(t)}" y="${H - 8}" text-anchor="${f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}">${sat(t)}</text>`; }).join('');
  const yOz = [0, 0.5, 1].map((f) => `<text x="${L - 6}" y="${y(max * f) + 4}" text-anchor="end">${Math.round(max * f)}</text><line x1="${L}" x2="${W - 10}" y1="${y(max * f)}" y2="${y(max * f)}" stroke="#eee"/>`).join('');
  const teska = pitanja.filter((p) => p.odgovora >= 3 && p.tacnih / p.odgovora < 0.25 && p.vreme >= t0 && p.vreme <= t1)
    .map((p) => `<line x1="${x(p.vreme)}" x2="${x(p.vreme)}" y1="${H - B}" y2="${H - B - 8}" stroke="#c0392b" stroke-width="2"><title>${esc(p.tekst)}</title></line>`).join('');
  const najvise = tok.reduce((a, b) => (b.n > a.n ? b : a));
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;font:12px Segoe UI,Arial;fill:#7a5a3a">${yOz}
<path d="${povrs}" fill="rgba(42,77,58,.15)"/><path d="${linija}" fill="none" stroke="#2a4d3a" stroke-width="2.5"/>
<circle cx="${x(najvise.t)}" cy="${y(najvise.n)}" r="5" fill="#c0392b"/><text x="${x(najvise.t)}" y="${y(najvise.n) - 9}" text-anchor="middle" style="fill:#c0392b;font-weight:700">${najvise.n} u ${sat(najvise.t)}</text>
${teska}${oznake}</svg><small>Crvena tačka = najviše gledalaca. Crvene crtice dole = preteška pitanja (manje od 25% tačnih) – pogledaj da li ljudi posle njih odlaze.</small>`;
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Izvestaj {
  constructor({ sat = { now: () => Date.now() } } = {}) {
    this.sat = sat;
    this.novi();
  }

  novi() {
    this.pocetak = this.sat.now();
    this.ljudi = {}; // kljuc -> { ime, komentara, tacnih, coina, pokloni: {ime: kom}, tapkanja, deljenja }
    this.pobednici = []; // { runda, ime, poeni }
    this.najviseGledalaca = 0;
    this.novihPratilaca = 0;
    this.tokGledalaca = []; // { t, n } jednom u minuti
    this.pitanja = []; // { tekst, vrsta, kategorija, autor, odgovora, tacnih, vreme }
    this.gradovi = [];
  }

  uzorakGledalaca(n) {
    this.tokGledalaca.push({ t: this.sat.now(), n: n || 0 });
    if (this.tokGledalaca.length > 1000) this.tokGledalaca.splice(0, this.tokGledalaca.length - 1000);
  }
  pitanje(p) { if (p?.tekst) this.pitanja.push(p); if (this.pitanja.length > 1000) this.pitanja.shift(); }

  _covek(k) {
    if (String(k.kljuc).startsWith('test:')) return { pokloni: {} }; // probni igrači ne ulaze u izveštaj
    let c = this.ljudi[k.kljuc];
    if (!c) {
      c = { ime: k.ime || k.kljuc, komentara: 0, coina: 0, pokloni: {}, tapkanja: 0, deljenja: 0 };
      this.ljudi[k.kljuc] = c;
    }
    if (k.ime) c.ime = k.ime;
    return c;
  }

  komentar(k) { if (k?.kljuc) this._covek(k).komentara += 1; }
  tapkanje(k, n) { if (k?.kljuc) this._covek(k).tapkanja += n; }
  deljenje(k) { if (k?.kljuc) this._covek(k).deljenja += 1; }
  pracenje() { this.novihPratilaca += 1; }
  gledaoci(n) { this.najviseGledalaca = Math.max(this.najviseGledalaca, n || 0); }
  poklon(k, ime, coins) {
    if (!k?.kljuc) return;
    const c = this._covek(k);
    c.coina += coins;
    c.pokloni[ime] = (c.pokloni[ime] || 0) + 1;
  }
  pobednikRunde(runda, p) { if (p) this.pobednici.push({ runda, ime: p.ime, poeni: p.runda }); }

  get imaPodataka() { return Object.keys(this.ljudi).length > 0; }

  podaci(igra) {
    const ljudi = Object.values(this.ljudi);
    const sumaCoina = ljudi.reduce((a, c) => a + c.coina, 0);
    return {
      pocetak: this.pocetak,
      kraj: this.sat.now(),
      ljudi: ljudi.length,
      komentara: ljudi.reduce((a, c) => a + c.komentara, 0),
      tapkanja: ljudi.reduce((a, c) => a + c.tapkanja, 0),
      deljenja: ljudi.reduce((a, c) => a + c.deljenja, 0),
      coina: sumaCoina,
      najviseGledalaca: this.najviseGledalaca,
      novihPratilaca: this.novihPratilaca,
      brojPitanja: igra?.ukupnoPitanja || 0,
      pobednici: this.pobednici,
      tabela: igra ? igra.tabela('ukupno', 10) : [],
      donatori: ljudi.filter((c) => c.coina > 0).sort((a, b) => b.coina - a.coina).slice(0, 15),
      aktivni: ljudi.filter((c) => c.komentara > 0).sort((a, b) => b.komentara - a.komentara).slice(0, 10),
      tokGledalaca: this.tokGledalaca,
      pitanja: this.pitanja,
      gradovi: this.gradovi,
    };
  }

  html(igra, naslov = 'Izveštaj sa live-a') {
    const d = this.podaci(igra);
    const vreme = (t) => new Date(t).toLocaleString('sr-RS', { dateStyle: 'medium', timeStyle: 'short' });
    const min = Math.max(0, Math.round((d.kraj - d.pocetak) / 60000));
    const procenat = (r) => Math.round((100 * r.tacnih) / Math.max(1, r.odgovora));
    const saOdg = d.pitanja.filter((p) => p.odgovora >= 3);
    const teska = saOdg.filter((p) => procenat(p) < 50).sort((a, b) => procenat(a) - procenat(b)).slice(0, 5);
    const laka = saOdg.filter((p) => procenat(p) >= 50).sort((a, b) => procenat(b) - procenat(a)).slice(0, 5);
    const kartica = (br, opis) => `<div class="k"><b>${br}</b><span>${opis}</span></div>`;
    const tabela = (redovi, kolone) => redovi.length
      ? `<table>${redovi.map((r, i) => `<tr><td>${i + 1}.</td>${kolone.map((f) => `<td>${f(r)}</td>`).join('')}</tr>`).join('')}</table>`
      : '<p class="prazno">Nema podataka.</p>';
    return `<!DOCTYPE html><html lang="sr"><head><meta charset="utf-8"><title>${esc(naslov)}</title>
<style>
body{font-family:Segoe UI,Arial,sans-serif;background:#f4ede2;color:#3e2410;margin:0;padding:24px}
.w{max-width:900px;margin:auto} h1{margin:0 0 4px} .pod{color:#7a5a3a;margin-bottom:20px}
.kartice{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin-bottom:22px}
.k{background:#fff;border-radius:12px;padding:14px;box-shadow:0 2px 6px rgba(0,0,0,.08)} .k b{display:block;font-size:30px;color:#2a4d3a} .k span{color:#7a5a3a}
section{background:#fff;border-radius:12px;padding:16px 20px;margin-bottom:16px;box-shadow:0 2px 6px rgba(0,0,0,.08)}
h2{margin:0 0 10px;font-size:20px} table{width:100%;border-collapse:collapse} td{padding:6px 8px;border-bottom:1px solid #eee}
td:first-child{width:36px;color:#999} .p{text-align:right;font-weight:700;color:#c0392b} .prazno{color:#999}
small{color:#8a6a4a}
</style></head><body><div class="w">
<h1>📊 ${esc(naslov)}</h1>
<div class="pod">${vreme(d.pocetak)} – ${vreme(d.kraj)} · trajanje oko ${min} min</div>
<div class="kartice">
${kartica(d.ljudi, 'ljudi je učestvovalo')}${kartica(d.coina, 'coina u poklonima')}${kartica(d.komentara, 'komentara')}
${kartica(d.brojPitanja, 'postavljenih pitanja')}${kartica(d.tapkanja, 'tapkanja')}${kartica(d.najviseGledalaca, 'najviše gledalaca odjednom')}
${kartica(d.deljenja, 'deljenja')}${kartica(d.novihPratilaca, 'novih pratilaca')}
</div>
<section><h2>👀 Gledaoci tokom live-a</h2>${grafikon(d.tokGledalaca, d.pitanja)}</section>
<section><h2>🧠 Najteža pitanja</h2>${tabela(teska, [(r) => esc(r.tekst), (r) => `<small>${r.tacnih}/${r.odgovora} tačno</small>`, (r) => `<span class="p">${procenat(r)}%</span>`])}</section>
<section><h2>😎 Najlakša pitanja</h2>${tabela(laka, [(r) => esc(r.tekst), (r) => `<small>${r.tacnih}/${r.odgovora} tačno</small>`, (r) => `<span class="p">${procenat(r)}%</span>`])}</section>
${d.gradovi.length ? `<section><h2>🗺️ Odakle su gledali</h2>${tabela(d.gradovi, [(r) => esc(r.grad), (r) => `<span class="p">${r.broj}</span>`])}</section>` : ''}
<section><h2>👑 Pobednici rundi</h2>${tabela(d.pobednici, [(r) => `Runda ${r.runda}`, (r) => esc(r.ime), (r) => `<span class="p">${r.poeni} p</span>`])}</section>
<section><h2>🏆 Ukupna tabela</h2>${tabela(d.tabela, [(r) => esc(r.ime), (r) => `<small>${r.tacnih} tačnih</small>`, (r) => `<span class="p">${r.poeni} p</span>`])}</section>
<section><h2>🎁 Pokloni (hvala!)</h2>${tabela(d.donatori, [(r) => esc(r.ime), (r) => `<small>${Object.entries(r.pokloni).map(([g, n]) => `${esc(g)}${n > 1 ? ` ×${n}` : ''}`).join(', ')}</small>`, (r) => `<span class="p">${r.coina} coina</span>`])}</section>
<section><h2>💬 Najaktivniji u komentarima</h2>${tabela(d.aktivni, [(r) => esc(r.ime), (r) => `<span class="p">${r.komentara}</span>`])}</section>
</div></body></html>`;
  }

  /** Čuva izveštaj kao HTML fajl i vraća putanju (ili null ako nema šta da se sačuva). */
  sacuvaj(folder, igra) {
    if (!this.imaPodataka) return null;
    try {
      fs.mkdirSync(folder, { recursive: true });
      const d = new Date(this.pocetak);
      const dd = (n) => String(n).padStart(2, '0');
      const ime = `izvestaj-${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}-${dd(d.getHours())}${dd(d.getMinutes())}.html`;
      const fajl = path.join(folder, ime);
      fs.writeFileSync(fajl, this.html(igra));
      return fajl;
    } catch (e) {
      console.error('[IZVEŠTAJ] Ne mogu da sačuvam izveštaj:', e.message);
      return null;
    }
  }

  // za zaštitu od pada (čuva se zajedno sa stanjem igre)
  uJson() {
    return { pocetak: this.pocetak, ljudi: this.ljudi, pobednici: this.pobednici, najviseGledalaca: this.najviseGledalaca, novihPratilaca: this.novihPratilaca, tokGledalaca: this.tokGledalaca, pitanja: this.pitanja, gradovi: this.gradovi };
  }

  izJson(d) {
    if (!d) return;
    Object.assign(this, {
      pocetak: d.pocetak || this.pocetak, ljudi: d.ljudi || {}, pobednici: d.pobednici || [],
      najviseGledalaca: d.najviseGledalaca || 0, novihPratilaca: d.novihPratilaca || 0,
      tokGledalaca: d.tokGledalaca || [], pitanja: d.pitanja || [], gradovi: d.gradovi || [],
    });
  }
}
