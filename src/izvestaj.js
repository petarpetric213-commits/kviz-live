// Izveštaj posle live-a: ko je igrao, ko je pobedio, ko je poslao poklone i ko je najaktivniji.
// Pravi se lepa HTML stranica u "podaci/izvestaji" (otvara se dvoklikom) i vidi se na kontrolnoj tabli.
import fs from 'node:fs';
import path from 'node:path';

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
  }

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
      pitanja: igra?.ukupnoPitanja || 0,
      pobednici: this.pobednici,
      tabela: igra ? igra.tabela('ukupno', 10) : [],
      donatori: ljudi.filter((c) => c.coina > 0).sort((a, b) => b.coina - a.coina).slice(0, 15),
      aktivni: ljudi.filter((c) => c.komentara > 0).sort((a, b) => b.komentara - a.komentara).slice(0, 10),
    };
  }

  html(igra, naslov = 'Izveštaj sa live-a') {
    const d = this.podaci(igra);
    const vreme = (t) => new Date(t).toLocaleString('sr-RS', { dateStyle: 'medium', timeStyle: 'short' });
    const min = Math.max(0, Math.round((d.kraj - d.pocetak) / 60000));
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
${kartica(d.pitanja, 'postavljenih pitanja')}${kartica(d.tapkanja, 'tapkanja')}${kartica(d.najviseGledalaca, 'najviše gledalaca odjednom')}
${kartica(d.deljenja, 'deljenja')}${kartica(d.novihPratilaca, 'novih pratilaca')}
</div>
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
    return { pocetak: this.pocetak, ljudi: this.ljudi, pobednici: this.pobednici, najviseGledalaca: this.najviseGledalaca, novihPratilaca: this.novihPratilaca };
  }

  izJson(d) {
    if (!d) return;
    Object.assign(this, {
      pocetak: d.pocetak || this.pocetak, ljudi: d.ljudi || {}, pobednici: d.pobednici || [],
      najviseGledalaca: d.najviseGledalaca || 0, novihPratilaca: d.novihPratilaca || 0,
    });
  }
}
