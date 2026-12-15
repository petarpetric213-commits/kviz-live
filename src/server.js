// Glavni program: web server za ekran i kontrolnu tablu, veza sa TikTok-om, glas i igra.
import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { config, KOREN, PODESIVO, PREKIDACI, GLASOVI, promeniPodesavanja, promeniTikTokIme, promeniPrekidac, promeniGlasProfil, promeniMuzikaYoutube, promeniSledeciLive, promeniModeraciju } from './config.js';
import { normalizuj, imeZaGovor } from './tekst.js';
import { Razgovor } from './razgovor.js';
import { BankaPitanja } from './pitanja.js';
import { BankaIgara } from './igre.js';
import { TIM } from './timovi.js';
import { TabelaNedelje } from './nedelja.js';
import { Izvestaj } from './izvestaj.js';
import { Lojalnost, Gradovi } from './lojalnost.js';
import { Igra } from './igra.js';
import { Glas, trajanjeMp3, vrstaZvuka } from './glas.js';
import { TikTok } from './tiktok.js';
import { TestBot } from './testbot.js';
import * as R from './recenice.js';

const JAVNO = path.join(KOREN, 'public');
const TIPOVI = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

// ---- muzika u pozadini: pesme iz foldera "muzika" (mp3, m4a, ogg, wav)
const MUZIKA = path.join(KOREN, 'muzika');
const VRSTE_MUZIKE = new Set(['.mp3', '.m4a', '.ogg', '.wav']);
let muzikaSledeca = 0; // povećava se dugmetom "Sledeća pesma"
function listaMuzike() {
  try {
    return fs.readdirSync(MUZIKA).filter((f) => VRSTE_MUZIKE.has(path.extname(f).toLowerCase())).sort();
  } catch { return []; }
}

// ------------------------------------------------------------------ delovi

const banka = new BankaPitanja({
  folder: path.join(KOREN, 'pitanja'),
  fajlIskoriscenih: path.join(KOREN, 'podaci', 'iskorisceno.json'),
});
if (banka.greske.length) {
  console.warn(`[PITANJA] ${banka.greske.length} neispravnih pitanja je preskočeno:`);
  banka.greske.slice(0, 10).forEach((g) => console.warn('   ', g));
}

const igre = new BankaIgara({ folder: path.join(KOREN, 'igre') });
if (igre.greske.length) console.warn(`[IGRE] ${igre.greske.length} neispravnih reči/država je preskočeno.`);
const igra = new Igra({ config, banka, igre });
const glas = new Glas(config);
const tiktok = new TikTok(config.tiktokKorisnik);
const nedelja = new TabelaNedelje({ fajl: path.join(KOREN, 'podaci', 'nedelja.json') });
const razgovor = new Razgovor({
  config,
  nedelja,
  kontekst: () => {
    const st = igra.stanje();
    return { faza: st.faza, pauzirano: st.pauzirano, tabela: st.tabelaUkupno, timovi: st.timovi, vlasnik: config.tiktokKorisnik, finale: st.finale };
  },
});
// dolasci zaredom i titule (svih vremena)
const lojalnost = new Lojalnost({ fajl: path.join(KOREN, 'podaci', 'lojalnost.json') });
igra.oznake = (kljuc) => lojalnost.oznake(kljuc);
const gradovi = new Gradovi();
function azurirajLojalnost() {
  for (const t of lojalnost.azuriraj(igra.igraci)) {
    igra.emit('obavestenje', { tip: 'titula', ime: t.ime, avatar: t.avatar, titula: `${t.titula.ikona} ${t.titula.ime}` });
    dodajGovor(R.novaTitula(t.ime, t.titula.ime), 'zahvalnica');
  }
}
// poeni se upisuju u tabelu nedelje na svakih 15 s i na kraju svake runde
setInterval(() => { azurirajLojalnost(); if (nedelja.azuriraj(igra.igraci)) javiStanje(); }, 15_000).unref();
// gradovi: na svakih 7 minuta, ako se skupilo dovoljno, ekran i Sova pokažu odakle su ljudi
setInterval(() => {
  const top = gradovi.top(10);
  izvestaj.gradovi = top;
  if (top.reduce((a, g) => a + g.broj, 0) < 3 || igra.faza === 'cekanje') return;
  igra.emit('obavestenje', { tip: 'gradovi', lista: top.slice(0, 3) });
  dodajGovor(R.gradovi(top), 'nizak');
}, 7 * 60_000).unref();
// grafikon gledalaca u izveštaju: jednom u minuti
setInterval(() => { if (gledaoci > 0 || igra.faza !== 'cekanje') izvestaj.uzorakGledalaca(gledaoci); }, 60_000).unref();
// komentar: prvo igra (odgovor A/B/C), a ako nije odgovor – Sova možda reaguje
// ------------------------------------------------------------------ moderacija i komande

const listaIz = (t) => String(t || '').split(',').map((x) => normalizuj(x)).filter(Boolean);
function blokiran(k) {
  const b = listaIz(config.blokirani);
  return b.includes(normalizuj(k.kljuc)) || b.includes(normalizuj(k.ime));
}
function imaZabranjenu(tekst) {
  const n = ` ${normalizuj(tekst)} `;
  return listaIz(config.zabranjeneReci).some((r) => n.includes(r));
}
function jeModerator(k) {
  if (k.mod) return true;
  // samo po korisničkom imenu (nadimak može svako da stavi); probni igrači imaju „test:“ ispred
  const kl = normalizuj(String(k.kljuc).replace(/^test:/, ''));
  return kl === normalizuj(config.tiktokKorisnik) || listaIz(config.moderatori).includes(kl);
}
/** Gledalac sa TikTok-a: null ako je blokiran; ružno ime se ne prikazuje. */
function filtriraj(k) {
  if (!k || blokiran(k)) return null;
  lojalnost.poseta(k);
  return imaZabranjenu(k.ime) ? { ...k, ime: 'Igrač' } : k;
}

const poslednjaKomanda = new Map();
let poslednjaKomandaSvi = 0;
/** !komande. Vraća true ako je komentar bio komanda. */
function komandaIzKomentara(k, tekst) {
  const m = /^\s*[!/]([a-zčćšđž]+)\s*(.*)$/i.exec(tekst);
  if (!m) return false;
  const kom = normalizuj(m[1]);
  const arg = m[2].trim();
  // moderatorske
  if (jeModerator(k)) {
    const mod = {
      preskoci: () => igra.preskociPitanje(),
      pauza: () => igra.pauziraj(),
      nastavi: () => igra.nastavi(),
      blokiraj: () => { if (arg) { promeniModeraciju({ blokirani: `${config.blokirani}, ${arg.replace(/^@/, '')}` }); dodajGovor(`${imeZaGovor(arg.replace(/^@/, ''))} je blokiran.`, 'nizak'); } },
      odblokiraj: () => {
        const n = normalizuj(arg.replace(/^@/, ''));
        promeniModeraciju({ blokirani: config.blokirani.split(',').filter((x) => normalizuj(x) !== n).join(',') });
      },
      klip: () => oznaciKlip(`Moderator ${k.ime}: ${arg || 'dobar trenutak'}`),
    }[kom];
    if (mod) { console.log(`[MODERATOR] ${k.ime}: !${kom} ${arg}`); mod(); javiStanje(); return true; }
  }
  // džoker (zarađen znanjem) – radi uvek, bez čekanja
  if (kom === 'dzoker' || kom === 'joker') {
    const t = igra.dzoker(k);
    if (t) dodajGovor(t, 'zahvalnica');
    return true;
  }
  if (kom === 'pitanje') return predloziPitanje(k, arg);
  if (!config.komandeGledalaca) return false;
  const odgovori = {
    poeni: () => {
      const ig = igra.igraci.get(k.kljuc);
      if (!ig || !ig.ukupno) return `${imeZaGovor(k.ime)}, još nemaš poena! Odgovori na sledeće pitanje i kreni!`;
      const mesto = igra.tabela('ukupno', 1000).findIndex((r) => r.ime === ig.ime) + 1;
      return `${imeZaGovor(k.ime)}, imaš ${ig.ukupno} poena i ${mesto}. si na tabeli!`;
    },
    rang: () => {
      const t = igra.tabela('ukupno', 3);
      return t.length ? `Prva trojka: ${t.map((r, i) => `${i + 1}. ${imeZaGovor(r.ime)}, ${r.poeni}`).join('; ')}!` : 'Tabela je još prazna, svi su na nuli!';
    },
    pravila: () => `Pravila su prosta: odgovor pišeš u komentarima. Za A, B, C pitanja napiši slovo, za igre pogađanja celu reč. Ko je prvi tačan, dobija najviše poena!${config.tapkanjaZaPoen > 0 ? ` I tapkanje po ekranu donosi poen na svakih ${config.tapkanjaZaPoen} tapkanja!` : ''}`,
    tim: () => {
      const ig = igra.igraci.get(k.kljuc);
      return ig?.tim ? `${imeZaGovor(k.ime)}, ti igraš za tim ${TIM[ig.tim]?.ime || ig.tim}!` : `${imeZaGovor(k.ime)}, napiši ime svoje zemlje, na primer Srbija ili BiH, i igraš za taj tim!`;
    },
    komande: () => 'Komande su: uzvičnik poeni, uzvičnik rang, uzvičnik tim, uzvičnik pravila, uzvičnik džoker i uzvičnik pitanje – pošalji svoje pitanje za kviz!',
  };
  odgovori.pomoc = odgovori.komande;
  const fn = odgovori[kom];
  if (!fn) return false;
  const sad = Date.now();
  // svako najviše jednom u 30 s, Sova najviše jednom u 4 s
  if (sad - (poslednjaKomanda.get(k.kljuc) || 0) < 30_000 || sad - poslednjaKomandaSvi < 4000) return true;
  poslednjaKomanda.set(k.kljuc, sad);
  poslednjaKomandaSvi = sad;
  dodajGovor(fn(), 'nizak');
  return true;
}

// ------------------------------------------------------------------ pitanja od gledalaca
// "!pitanje Glavni grad Kanade? Otava / Toronto / Vankuver" (prvi odgovor je tačan).
// Pitanje čeka da ga domaćin odobri na kontrolnoj tabli, pa ulazi u kviz sa imenom autora.
const predlozena = []; // { id, kljuc, ime, tekst, opcije }
let secenje = { radi: false, poruka: '' }; // automatsko sečenje klipova (src/seci.js)
let brojacPredloga = 0;
const poslednjiPredlog = new Map();
function predloziPitanje(k, arg) {
  const sad = Date.now();
  const odgovor = (t) => { if (sad - (poslednjiPredlog.get(`odg:${k.kljuc}`) || 0) > 30_000) { poslednjiPredlog.set(`odg:${k.kljuc}`, sad); dodajGovor(t, 'nizak'); } };
  const m = /^(.{8,160}\?)\s*(.+)$/.exec(arg);
  const opcije = m ? m[2].split('/').map((x) => x.trim()).filter(Boolean) : [];
  if (!m || opcije.length !== 3 || opcije.some((o) => o.length > 40) || new Set(opcije.map(normalizuj)).size !== 3) {
    odgovor(`${imeZaGovor(k.ime)}, pitanje se šalje ovako: uzvičnik pitanje, pa pitanje sa upitnikom, pa tačan odgovor i dva netačna odvojena kosom crtom.`);
    return true;
  }
  if (/https?:|www\.|\.com/i.test(arg) || imaZabranjenu(arg)) return true;
  if (predlozena.some((p) => p.kljuc === k.kljuc) || sad - (poslednjiPredlog.get(k.kljuc) || 0) < 120_000 || predlozena.length >= 30) {
    odgovor(`${imeZaGovor(k.ime)}, tvoje pitanje već čeka – strpljenja!`);
    return true;
  }
  poslednjiPredlog.set(k.kljuc, sad);
  predlozena.push({ id: ++brojacPredloga, kljuc: k.kljuc, ime: k.ime, tekst: m[1].trim(), opcije });
  odgovor(`Hvala, ${imeZaGovor(k.ime)}! Tvoje pitanje čeka odobrenje.`);
  javiStanje();
  return true;
}

function komentar(k, tekst) {
  k = filtriraj(k);
  if (!k) return;
  izvestaj.komentar(k);
  if (imaZabranjenu(tekst)) return; // ružan komentar: ne čita se i ne računa
  const dana = lojalnost.zaNajavu(k);
  if (dana) {
    igra.emit('obavestenje', { tip: 'dolazak', ime: k.ime, avatar: k.avatar, dani: dana });
    dodajGovor(R.nizDolazaka(k.ime, dana), 'nizak');
  }
  gradovi.komentar(k, tekst);
  if (komandaIzKomentara(k, tekst)) return;
  if (!igra.komentar(k, tekst)) razgovor.komentar(k, tekst);
}

// ------------------------------------------------------------------ oznake za klipove
// Vreme dobrih trenutaka (ručno dugmetom ili samo: disko, niz, novi podržavalac…) – posle
// live-a lako nađeš šta da isečeš za TikTok video. Čuva se u podaci/klipovi/DATUM.txt
const FOLDER_KLIPOVA = path.join(KOREN, 'podaci', 'klipovi');
let pocetakLiva = null;
const oznake = [];
function oznaciKlip(opis) {
  const sad = Date.now();
  if (!pocetakLiva) pocetakLiva = sad;
  const s = Math.round((sad - pocetakLiva) / 1000);
  const dva = (n) => String(n).padStart(2, '0');
  const uLivu = `${dva(Math.floor(s / 3600))}:${dva(Math.floor(s / 60) % 60)}:${dva(s % 60)}`;
  const d = new Date(sad);
  const sat = `${dva(d.getHours())}:${dva(d.getMinutes())}:${dva(d.getSeconds())}`;
  const o = { sat, uLivu, opis: String(opis).slice(0, 120) };
  oznake.push(o);
  if (oznake.length > 200) oznake.shift();
  try {
    fs.mkdirSync(FOLDER_KLIPOVA, { recursive: true });
    const dan = `${d.getFullYear()}-${dva(d.getMonth() + 1)}-${dva(d.getDate())}`;
    fs.appendFileSync(path.join(FOLDER_KLIPOVA, `${dan}.txt`), `${sat}   (od početka live-a ${uLivu})   ${o.opis}\n`);
    // tačno vreme za automatsko sečenje (ISECI_KLIPOVE.bat)
    fs.appendFileSync(path.join(FOLDER_KLIPOVA, `${dan}.jsonl`), `${JSON.stringify({ t: sad, opis: o.opis })}\n`);
  } catch (e) { console.error('[KLIP] Ne mogu da sačuvam oznaku:', e.message); }
  console.log(`[KLIP] ${sat} (live ${uLivu}) ${o.opis}`);
  javiStanje();
}
const izvestaj = new Izvestaj();
const FAJL_STANJA = path.join(KOREN, 'podaci', 'stanje.json');
const FOLDER_IZVESTAJA = path.join(KOREN, 'podaci', 'izvestaji');

// ---- zaštita od pada: poeni, runda i izveštaj se čuvaju na 10 s; posle pada (ili ponovnog
// pokretanja u roku od 3 sata) sve se vraća kako je bilo
function sacuvajStanje() {
  try {
    fs.mkdirSync(path.dirname(FAJL_STANJA), { recursive: true });
    fs.writeFileSync(FAJL_STANJA, JSON.stringify({ igra: igra.zaCuvanje(), izvestaj: izvestaj.uJson() }));
  } catch (e) { console.error('[ZAŠTITA] Ne mogu da sačuvam stanje:', e.message); }
}
try {
  if (fs.existsSync(FAJL_STANJA)) {
    const d = JSON.parse(fs.readFileSync(FAJL_STANJA, 'utf8'));
    if (d?.igra && Date.now() - d.igra.vreme < 3 * 3600_000 && d.igra.igraci?.length && igra.vrati(d.igra)) {
      izvestaj.izJson(d.izvestaj);
      console.log(`[ZAŠTITA] Vraćeni poeni od malopre: ${d.igra.igraci.length} igrača, runda ${igra.runda}.`);
    }
  }
} catch (e) { console.error('[ZAŠTITA] Sačuvano stanje nije moglo da se učita:', e.message); }
let promenjeno = false;
igra.on('stanje', () => { promenjeno = true; });
setInterval(() => { if (promenjeno) { promenjeno = false; sacuvajStanje(); } }, 10_000).unref();

const bot = new TestBot(igra, { komentar, ulazak: (k) => razgovor.ulazak(k) });
let gledaoci = 0;

// ------------------------------------------------------------------ web server

// ---- kontrola sa telefona: sa drugih uređaja u mreži komande rade samo uz PIN
function lokalno(req) {
  const a = req.socket?.remoteAddress || '';
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}
function pinIzZahteva(req) {
  try { return new URL(req.url || '/', 'http://x').searchParams.get('pin') || ''; } catch { return ''; }
}
function adreseUMrezi() {
  const lista = [];
  for (const mreza of Object.values(os.networkInterfaces())) {
    for (const a of mreza || []) {
      if (a.family === 'IPv4' && !a.internal && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) lista.push(a.address);
    }
  }
  return lista;
}
function linkZaTelefon() {
  const [ip] = adreseUMrezi();
  return config.kontrolaSaTelefona && ip ? `http://${ip}:${config.port}/kontrola.html?pin=${config.kontrolaPin}` : null;
}

const server = http.createServer((req, res) => {
  let putanja = decodeURIComponent((req.url || '/').split('?')[0]);
  // sa telefona: kontrolna tabla samo uz tačan PIN (ekran i ostalo bez PIN-a)
  if (!lokalno(req) && (putanja === '/' || putanja === '/kontrola.html' || putanja === '/izvestaj') && pinIzZahteva(req) !== config.kontrolaPin) {
    res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end('<h2 style="font-family:sans-serif">🔒 Pogrešan PIN. Otvori link koji piše na kontrolnoj tabli na računaru.</h2>');
  }
  if (putanja === '/') putanja = '/kontrola.html';
  if (putanja === '/telefon-qr.svg') {
    const link = linkZaTelefon();
    if (!link || !lokalno(req)) { res.writeHead(404); return res.end(); }
    return QRCode.toString(link, { type: 'svg', margin: 1, width: 220 }, (err, svg) => {
      if (err) { res.writeHead(500); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
      res.end(svg);
    });
  }
  if (putanja === '/izvestaj') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(izvestaj.html(igra, 'Izveštaj – ovaj live'));
  }
  const izMuzike = putanja.startsWith('/muzika/');
  const koren = izMuzike ? MUZIKA : JAVNO;
  const fajl = path.normalize(path.join(koren, izMuzike ? putanja.slice('/muzika'.length) : putanja));
  if (!fajl.startsWith(koren + path.sep) || (izMuzike && !VRSTE_MUZIKE.has(path.extname(fajl).toLowerCase()))) { res.writeHead(403); return res.end(); }
  fs.readFile(fajl, (err, sadrzaj) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Nije pronađeno'); }
    res.writeHead(200, { 'Content-Type': TIPOVI[path.extname(fajl).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(sadrzaj);
  });
});

const wss = new WebSocketServer({ server, path: '/ws' });
// greške porta prijavljuje server.on('error') ispod (lepa poruka umesto pada)
wss.on('error', () => {});

function posalji(ws, poruka) {
  if (ws.readyState === 1) ws.send(JSON.stringify(poruka));
}
function svima(poruka) {
  const tekst = JSON.stringify(poruka);
  for (const ws of wss.clients) if (ws.readyState === 1) ws.send(tekst);
}

function paketStanja() {
  const stanje = igra.stanje();
  stanje.jaPricam = jaPricam;
  stanje.nedelja = { top: nedelja.top(5).map(({ ime, avatar, poeni }) => ({ ime, avatar, poeni })), prosla: nedelja.prosla };
  return {
    tip: 'stanje',
    stanje,
    server: {
      tiktok: tiktok.status,
      tiktokKorisnik: config.tiktokKorisnik,
      glas: glas.nacin,
      glasGreska: glas.poslednjaGreska,
      glasProfil: config.glasProfil,
      telefon: linkZaTelefon(),
      predlozenaPitanja: predlozena.map(({ id, ime, tekst, opcije }) => ({ id, ime, tekst, opcije })),
      pitanjaGledalacaURedu: igra.pitanjaGledalaca.length,
      secenje,
      domacinGovori,
      domacin: { ime: config.domacinIme || config.tiktokKorisnik || '', titula: config.domacinTitula },
      klipovi: oznake.slice(-8).reverse(),
      moderacija: { zabranjene: config.zabranjeneReci, blokirani: config.blokirani, moderatori: config.moderatori },
      scena: scenaZaEkran(),
      sledeciLive: config.sledeciLive,
      muzika: {
        ukljucena: config.muzika,
        jacina: config.muzikaJacina,
        youtube: config.muzikaYoutube,
        pesme: listaMuzike(),
        sledeca: muzikaSledeca,
      },
      glasovi: GLASOVI.map(({ id, naziv }) => ({ id, naziv })),
      gledaoci,
      testBot: bot.radi,
      prekidaci: Object.entries(PREKIDACI).map(([kljuc, d]) => ({ kljuc, opis: d.opis, pomoc: d.pomoc, vrednost: Boolean(config[kljuc]) })),
      podesavanja: config.izvorPodesavanja,
      greskePitanja: banka.greske.length,
    },
    // podešavanja koja kontrolna tabla može da menja uživo
    podesivo: Object.fromEntries(Object.entries(PODESIVO).map(([k, d]) => [k, { ...d, vrednost: config[k] }])),
    // tačan odgovor za kontrolnu tablu (ekran ga ne prikazuje dok se ne otkrije)
    kontrola: {
      tacan: igra.duel ? igra.duel.p.tacan : igra.trenutno && igra.faza !== 'cekanje' ? igra.trenutno.tacan ?? null : null,
      odgovor: igra.trenutno && igra.faza !== 'cekanje' ? igra.trenutno.odgovor || null : null,
    },
  };
}

// stanje se šalje najviše ~7 puta u sekundi
let zakazanoStanje = null;
// Dok se pravi glas za novo pitanje/rezultat, ekran se ne menja (najduže 3 s),
// da bi se tekst pojavio u istom trenutku kad Sova počne da čita.
let zadrzanoDo = 0;
let cekaKreni = null; // pokreće sat faze kad glas krene
let zadrzavanjeTajmer = null;
// ekran čeka glas najviše ovoliko; ako Edge kasni duže, faza ipak kreće
const MAKS_CEKANJE_GLASA = 8000;
let trajanjeZaKreni = 0; // koliko traje glas koji pokreće fazu (da faza ne prekine Sovu usred rečenice)
function zadrziStanje(kreni) {
  zadrzanoDo = Date.now() + MAKS_CEKANJE_GLASA;
  cekaKreni = kreni || null;
  clearTimeout(zadrzavanjeTajmer);
  clearTimeout(zakazanoStanje); // već zakazano slanje bi otkrilo novu fazu pre glasa
  zakazanoStanje = null;
  zadrzavanjeTajmer = setTimeout(pustiStanje, MAKS_CEKANJE_GLASA);
}
function pustiStanje() {
  if (!zadrzanoDo) return;
  zadrzanoDo = 0;
  const kreni = cekaKreni;
  cekaKreni = null;
  const trajanje = trajanjeZaKreni;
  trajanjeZaKreni = 0;
  if (kreni) kreni(trajanje); // sat faze kreće sada – zajedno sa tekstom i glasom
  clearTimeout(zadrzavanjeTajmer);
  clearTimeout(zakazanoStanje);
  zakazanoStanje = null;
  svima(paketStanja());
}

function javiStanje() {
  if (zadrzanoDo) return; // pošalje se čim glas bude spreman
  if (zakazanoStanje) return;
  zakazanoStanje = setTimeout(() => { zakazanoStanje = null; svima(paketStanja()); }, 140);
}

wss.on('connection', (ws, req) => {
  // komande primamo samo sa ovog računara ili uz tačan PIN (telefon)
  const smeKomande = lokalno(req) || pinIzZahteva(req) === config.kontrolaPin;
  posalji(ws, paketStanja());
  ws.on('message', (sirovo) => {
    if (!smeKomande) return;
    let p;
    try { p = JSON.parse(String(sirovo)); } catch { return; }
    obradiKomandu(p);
  });
});

// ------------------------------------------------------------------ govor (red čekanja)

const red = [];
let radi = false;
let govoriDo = 0;
let brojacGovora = 0;

let generacija = 0;
let stigloNovo = null; // javlja redu da je stiglo novo pitanje dok se pravi zahvalnica // raste sa svakim novim pitanjem/rezultatom

/**
 * prioritet: 'visok' (pitanje, rezultat…), 'zahvalnica' (pokloni – nikad se ne preskače,
 * ali ne prekida pitanje; izgovori se odmah posle), 'nizak' (preskače se kad je Sova zauzeta).
 */
// "Ja pričam": voditelj priča uživo – Sova ćuti, a kviz stoji dok voditelj ne pritisne ponovo
let jaPricam = false;
let pauziranoZbogPrice = false;
function postaviJaPricam(v) {
  v = Boolean(v);
  if (v === jaPricam) return javiStanje();
  if (v) {
    red.length = 0;
    generacija += 1;
    pauziranoZbogPrice = !igra.stanje().pauzirano && igra.faza !== 'cekanje';
    if (pauziranoZbogPrice) igra.pauziraj();
    jaPricam = true;
    svima({ tip: 'tisina' });
  } else {
    jaPricam = false;
    if (pauziranoZbogPrice && igra.pauzirano) igra.nastavi();
    pauziranoZbogPrice = false;
  }
  javiStanje();
}

// Mikrofon domaćina (kontrolna tabla sluša mikrofon): dok domaćin priča, Sova se utiša na ekranu,
// ne ćaska, a zahvalnice sačekaju (najviše 8 s) da domaćin završi rečenicu.
let domacinGovori = false;
let domacinTajmer = null;
function postaviDomacinGlas(v) {
  v = Boolean(v);
  clearTimeout(domacinTajmer);
  // osigurač: ako tabla nestane usred priče, ne ostaje zauvek „priča“
  if (v) domacinTajmer = setTimeout(() => postaviDomacinGlas(false), 60_000);
  if (v === domacinGovori) return;
  domacinGovori = v;
  svima({ tip: 'domacinGlas', v });
  javiStanje();
}
function cekajDomacina(maxMs) {
  if (!domacinGovori) return Promise.resolve();
  const do_ = Date.now() + maxMs;
  return new Promise((r) => {
    const t = setInterval(() => { if (!domacinGovori || Date.now() > do_) { clearInterval(t); r(); } }, 150);
  });
}

function dodajGovor(tekst, prioritet = 'visok', prekini = false, kreni = null) {
  if (!tekst) return;
  if (jaPricam) { if (kreni) kreni(); return; } // voditelj priča – Sova ćuti
  if (prioritet === 'nizak' && (config.rezimDomacina || domacinGovori)) return; // ćaskanje vodi domaćin
  if (prekini) {
    // novo pitanje/rezultat: sve što još čeka u redu je zastarelo (osim zahvalnica)
    for (let i = red.length - 1; i >= 0; i--) if (red[i].prioritet !== 'zahvalnica') red.splice(i, 1);
    generacija += 1;
    if (glas.ukljucen) zadrziStanje(kreni);
    else if (kreni) kreni();
    red.unshift({ tekst, prioritet, prekini, generacija });
    if (stigloNovo) stigloNovo();
    return obradiRed();
  }
  if (prioritet === 'nizak') {
    const zauzeto = govoriDo - Date.now() > 3000 || red.some((g) => g.prioritet === 'visok');
    if (zauzeto) return; // nevažne rečenice se preskaču kad je Sova zauzeta
  } else {
    // važna rečenica izbacuje nevažne koje još čekaju
    for (let i = red.length - 1; i >= 0; i--) if (red[i].prioritet === 'nizak') red.splice(i, 1);
  }
  red.push({ tekst, prioritet, prekini, generacija });
  obradiRed();
}

async function obradiRed() {
  if (radi) return;
  radi = true;
  try {
    while (red.length) {
      if (!red[0].prekini) await cekajDomacina(8000);
      if (!red.length) break;
      const g = red.shift();
      const gen = generacija;
      // dok se pravi glas za zahvalnicu, novo pitanje ne sme da čeka: ono ide prvo,
      // a zahvalnica odmah posle njega
      const audio = g.prioritet === 'zahvalnica'
        ? await Promise.race([glas.izgovori(g.tekst), new Promise((r) => { stigloNovo = () => r('novo'); })])
        : await glas.izgovori(g.tekst);
      stigloNovo = null;
      if (audio === 'novo' || (g.prioritet === 'zahvalnica' && gen !== generacija && red[0]?.prekini)) {
        red.splice(red[0]?.prekini ? 1 : 0, 0, g);
        continue;
      }
      // dok se glas pravio, već je stiglo novo pitanje/rezultat – ovo je zastarelo
      if (g.generacija !== generacija && g.prioritet !== 'zahvalnica') continue;
      const trajanje = audio ? trajanjeMp3(audio) : Math.min(12, 1.2 + g.tekst.length * 0.065);
      govoriDo = (g.prekini ? Date.now() : Math.max(govoriDo, Date.now())) + trajanje * 1000;
      svima({
        tip: 'govor',
        id: ++brojacGovora,
        tekst: g.tekst,
        prioritet: g.prioritet,
        prekini: Boolean(g.prekini),
        audio: audio ? audio.toString('base64') : null,
        vrsta: audio ? vrstaZvuka(audio) : null,
        trajanje,
      });
      if (g.prekini) { trajanjeZaKreni = trajanje; pustiStanje(); }
    }
  } finally {
    radi = false;
  }
}

// Sova ćaska (pozdravi, reakcije, vicevi…) samo kad je potpuno slobodna i igra nije u ključnom
// trenutku. Vraća koliko ms sme da priča (0 = ne sme), da rečenica ne bi bila prekinuta novim pitanjem.
function slobodnoZaPricu() {
  if (jaPricam || config.rezimDomacina || domacinGovori || radi || red.length || zadrzanoDo || govoriDo > Date.now() - 800) return 0;
  const st = igra.stanje();
  if (st.pauzirano || st.faza === 'cekanje') return Infinity;
  // ne priča u poslednjih 6 s pitanja ni dok se otkriva rezultat
  if (st.faza === 'rezultat' && st.trajanjeMs - st.preostaloMs < 1500) return 0;
  const rezerva = st.faza === 'pitanje' ? 6000 : 1500;
  return Math.max(0, st.preostaloMs - rezerva);
}
setInterval(() => {
  const slobodno = slobodnoZaPricu();
  if (slobodno < 2500) return;
  const tekst = razgovor.sledece(slobodno);
  if (tekst) dodajGovor(tekst, 'nizak');
}, 1000).unref();

// zahvalnice na poklonima se skupljaju par sekundi pa se izgovore zajedno
let pokloniZaZahvalnicu = [];
let zahvalnicaTajmer = null;
function zakaziZahvalnicu(ime, poklon, coins) {
  if (!config.zahvaljujNaPoklonima) return;
  pokloniZaZahvalnicu.push({ ime, poklon, coins });
  if (zahvalnicaTajmer) return;
  zahvalnicaTajmer = setTimeout(() => {
    zahvalnicaTajmer = null;
    const lista = pokloniZaZahvalnicu;
    pokloniZaZahvalnicu = [];
    // zbir po osobi (ista osoba može poslati više poklona za redom)
    const poOsobi = new Map();
    for (const p of lista) {
      const x = poOsobi.get(p.ime) || { ime: p.ime, coins: 0, poklon: p.poklon };
      x.coins += p.coins || 0;
      x.poklon = p.poklon;
      poOsobi.set(p.ime, x);
    }
    const osobe = [...poOsobi.values()].sort((a, b) => b.coins - a.coins);
    const tekst = osobe.length === 1
      ? R.hvalaNaPoklonu(osobe[0].ime, osobe[0].poklon)
      : R.hvalaNaPoklonimaVise(osobe);
    dodajGovor(tekst, 'zahvalnica');
  }, 2500);
}

// hvala za praćenje: skupi sve koji zaprate u ~8 s i zahvali im jednom rečenicom
let pratiociZaHvalu = [];
let pracenjeTajmer = null;
function zakaziHvaluZaPracenje(ime) {
  if (!config.zahvaljujNaPracenju) return;
  pratiociZaHvalu.push(ime);
  if (pracenjeTajmer) return;
  pracenjeTajmer = setTimeout(() => {
    pracenjeTajmer = null;
    const imena = [...new Set(pratiociZaHvalu)];
    pratiociZaHvalu = [];
    if (imena.length) dodajGovor(R.hvalaNaPracenju(imena), 'zahvalnica');
  }, 8000);
}

// ------------------------------------------------------------------ povezivanje delova

igra.on('stanje', javiStanje);
igra.on('pracenje', ({ ime }) => zakaziHvaluZaPracenje(ime));
igra.cekajGlas = glas.ukljucen;
igra.on('govor', ({ tekst, prioritet, prekini, kreni }) => dodajGovor(tekst, prioritet, prekini, kreni));
// glas za sledeće pitanje se pravi unapred (ide u keš), pa kasnije kreće bez čekanja
igra.on('pripremi', (tekst) => { glas.izgovori(tekst).catch(() => {}); });
igra.on('pitanjeGotovo', (p) => izvestaj.pitanje(p));
igra.on('obavestenje', (o) => {
  svima({ tip: 'obavestenje', obavestenje: o });
  // samo označi dobre trenutke za klipove
  if (o.tip === 'poklon' && o.coins >= 99) oznaciKlip(`Veliki poklon (${o.poklon}, ${o.coins} coina) od ${o.ime} – disko Sova`);
  else if (o.tip === 'niz' && o.niz >= 6) oznaciKlip(`${o.ime} – niz od ${o.niz} tačnih`);
  else if (o.tip === 'podrzavalac') oznaciKlip(`${o.ime} – novi podržavalac večeri`);
  else if (o.tip === 'cilj') oznaciKlip('Ispunjen zajednički cilj – konfete');
  else if (o.tip === 'tapSvi') oznaciKlip(`Publika istapkala ${o.cilj} – duplo pitanje za sve`);
  else if (o.tip === 'duel') oznaciKlip(`Duel: ${o.tekst || ''}`);
});
igra.on('tim', ({ ime, tim }) => razgovor.uTim(ime, TIM[tim]?.ime || tim));
igra.on('poklon', ({ ime, poklon, coins }) => zakaziZahvalnicu(ime, poklon, coins));
igra.on('krajRunde', ({ runda, tabela, pobednik }) => {
  nedelja.azuriraj(igra.igraci);
  izvestaj.pobednikRunde(runda, pobednik);
  sacuvajStanje();
  try {
    const dan = new Date().toISOString().slice(0, 10);
    const fajl = path.join(KOREN, 'podaci', `rezultati-${dan}.json`);
    let sve = [];
    if (fs.existsSync(fajl)) sve = JSON.parse(fs.readFileSync(fajl, 'utf8'));
    sve.push({ vreme: new Date().toISOString(), runda, tabela });
    fs.writeFileSync(fajl, JSON.stringify(sve, null, 2));
  } catch (e) {
    console.error('[REZULTATI] Ne mogu da sačuvam rezultate:', e.message);
  }
});

tiktok.on('status', (s) => { console.log(`[TIKTOK] ${s}`); javiStanje(); });
tiktok.on('komentar', komentar);
tiktok.on('ulazak', (k) => { k = filtriraj(k); if (k) razgovor.ulazak(k); });
tiktok.on('tapkanje', (k, n) => { k = filtriraj(k); if (k) { izvestaj.tapkanje(k, n); igra.tapkanje(k, n); } });
tiktok.on('poklon', (k, ime, coins) => { k = filtriraj(k); if (k) { izvestaj.poklon(k, ime, coins); igra.poklon(k, ime, coins); } });
tiktok.on('deljenje', (k) => { izvestaj.deljenje(k); igra.deljenje(k); });
tiktok.on('pracenje', (k) => { izvestaj.pracenje(); k = filtriraj(k); if (k) igra.pracenje(k); });
tiktok.on('gledaoci', (n) => { gledaoci = n; izvestaj.gledaoci(n); javiStanje(); });

// ---- scene: "Počinjemo uskoro" (odbrojavanje pre kviza) i "Kraj live-a"
let scena = { vrsta: 'kviz' };
let scenaTajmeri = [];
function ocistiScenu() { scenaTajmeri.forEach(clearTimeout); scenaTajmeri = []; }
function scenaZaEkran() {
  return scena.vrsta === 'uskoro' ? { ...scena, preostaloMs: Math.max(0, scena.do - Date.now()) } : scena;
}
function scenaUskoro(minuta) {
  ocistiScenu();
  clearTimeout(autoStartTajmer); autoStartTajmer = null;
  const ms = Math.max(10, Math.round(minuta * 60)) * 1000;
  scena = { vrsta: 'uskoro', do: Date.now() + ms, sledeci: config.sledeciLive };
  dodajGovor(R.uskoro(Math.round(minuta), config.nazivKviza), 'visok', true);
  if (ms > 75_000) scenaTajmeri.push(setTimeout(() => dodajGovor(R.uskoroMinut(), 'visok'), ms - 60_000));
  if (ms > 20_000) scenaTajmeri.push(setTimeout(() => dodajGovor('Deset sekundi! Spremite prste!', 'visok'), ms - 12_000));
  scenaTajmeri.push(setTimeout(() => {
    scena = { vrsta: 'kviz' };
    if (igra.faza === 'cekanje') igra.start();
    else if (igra.pauzirano) igra.nastavi();
    javiStanje();
  }, ms));
  javiStanje();
}
function scenaKraj() {
  ocistiScenu();
  clearTimeout(autoStartTajmer); autoStartTajmer = null;
  if (igra.faza !== 'cekanje' && !igra.pauzirano) igra.pauziraj(true);
  const top = igra.tabela('ukupno', 5);
  const podrzavalac = igra.podrzavalac();
  scena = {
    vrsta: 'kraj',
    top,
    pobednici: igra.pobedniciRunde.slice(-6),
    podrzavalac: podrzavalac ? { ime: podrzavalac.ime, avatar: podrzavalac.avatar } : null,
    pratilaca: igra.zapratili.size,
    sledeci: config.sledeciLive,
  };
  dodajGovor(R.krajLiva(top, podrzavalac, config.sledeciLive), 'visok', true);
  oznaciKlip('Kraj live-a – proglašenje pobednika');
  javiStanje();
}
function scenaKviz() {
  ocistiScenu();
  scena = { vrsta: 'kviz' };
  if (igra.faza === 'cekanje') igra.start();
  else if (igra.pauzirano) igra.nastavi();
  javiStanje();
}

// ---- sam kreni kad se upali live, pauziraj kad se live završi
let autoStartTajmer = null;
let pauziranoZbogLiva = false;
let liveTraje = false;
tiktok.on('povezano', () => {
  if (!liveTraje) pocetakLiva = Date.now();
  liveTraje = true;
  if (!config.samKreni) return;
  if (igra.pauzirano && pauziranoZbogLiva) {
    pauziranoZbogLiva = false;
    console.log('[LIVE] Live je ponovo uživo – nastavljam kviz.');
    return igra.nastavi();
  }
  if (igra.faza === 'cekanje' && config.odbrojavanje > 0 && scena.vrsta === 'kviz') {
    console.log(`[LIVE] Live je počeo – ekran „Počinjemo uskoro“, kviz kreće za ${config.odbrojavanje} min.`);
    return scenaUskoro(config.odbrojavanje);
  }
  if (igra.faza === 'cekanje' && !autoStartTajmer) {
    console.log('[LIVE] Live je počeo – kviz kreće za 20 sekundi.');
    autoStartTajmer = setTimeout(() => {
      autoStartTajmer = null;
      if (config.samKreni && igra.faza === 'cekanje') igra.start();
    }, 20_000);
  }
});
function liveJeGotov() {
  clearTimeout(autoStartTajmer);
  autoStartTajmer = null;
  if (!liveTraje) return;
  liveTraje = false;
  if (config.samKreni && igra.faza !== 'cekanje' && !igra.pauzirano) {
    igra.pauziraj();
    pauziranoZbogLiva = true;
    console.log('[LIVE] Live je završen – kviz je pauziran (nastaviće se kad opet upališ live).');
  }
  nedelja.azuriraj(igra.igraci);
  const fajl = izvestaj.sacuvaj(FOLDER_IZVESTAJA, igra);
  if (fajl) {
    console.log(`[IZVEŠTAJ] Izveštaj sa live-a je sačuvan: ${fajl}`);
    izvestaj.novi(); gradovi.novi();
  }
  sacuvajStanje();
}
tiktok.on('krajLiva', liveJeGotov);
tiktok.on('nijeUzivo', liveJeGotov);

function obradiKomandu(p) {
  switch (p.komanda) {
    case 'start': clearTimeout(autoStartTajmer); autoStartTajmer = null; pauziranoZbogLiva = false; ocistiScenu(); scena = { vrsta: 'kviz' }; return igra.start();
    case 'scenaUskoro': return scenaUskoro(Math.min(30, Math.max(0.2, Number(p.minuta) || 2)));
    case 'scenaKraj': return scenaKraj();
    case 'scenaKviz': return scenaKviz();
    case 'oznaciKlip': return oznaciKlip(String(p.opis || 'Označeno ručno'));
    case 'moderacija': promeniModeraciju(p); return javiStanje();
    case 'zvuk': return svima({ tip: 'zvuk', vrsta: String(p.vrsta || '') });
    case 'sledeciLive': promeniSledeciLive(p.tekst); return javiStanje();
    case 'pauza': pauziranoZbogLiva = false; return igra.pauziraj();
    case 'nastavi': pauziranoZbogLiva = false; if (jaPricam) return postaviJaPricam(false); return igra.nastavi();
    case 'jaPricam': return postaviJaPricam(p.v);
    case 'domacinGlas': return postaviDomacinGlas(p.v);
    case 'seciKlipove': {
      if (secenje.radi) return javiStanje();
      secenje = { radi: true, poruka: '✂️ Sečem klipove…' };
      javiStanje();
      const ch = spawn(process.execPath, [path.join(KOREN, 'src', 'seci.js')], { cwd: KOREN });
      let izlaz = '';
      ch.stdout.on('data', (d) => { izlaz += d; });
      ch.stderr.on('data', (d) => { izlaz += d; });
      ch.on('close', () => {
        const redovi = izlaz.trim().split('\n').filter(Boolean);
        secenje = { radi: false, poruka: redovi.slice(-3).join(' · ') || 'Gotovo.' };
        console.log(`[KLIPOVI] ${secenje.poruka}`);
        javiStanje();
      });
      ch.on('error', (e) => { secenje = { radi: false, poruka: `Greška: ${e.message}` }; javiStanje(); });
      return undefined;
    }
    case 'odobriPitanje': case 'odbijPitanje': {
      const i = predlozena.findIndex((x) => x.id === Number(p.id));
      if (i < 0) return javiStanje();
      const [pr] = predlozena.splice(i, 1);
      if (p.komanda === 'odobriPitanje') {
        igra.dodajPitanjeGledaoca({ tekst: pr.tekst, opcije: pr.opcije, tacan: 0, autor: pr.ime });
        dodajGovor(`${imeZaGovor(pr.ime)}, tvoje pitanje je odobreno i stiže uskoro!`, 'nizak');
      }
      return javiStanje();
    }
    case 'dalje': return igra.dalje();
    case 'preskoci': return igra.preskociPitanje();
    case 'resetPoena': nedelja.azuriraj(igra.igraci); azurirajLojalnost(); lojalnost.zaboraviPrijavljeno(); nedelja.zaboraviPrijavljeno(); return igra.resetujPoene();
    case 'resetSve': bot.zaustavi(); nedelja.azuriraj(igra.igraci); azurirajLojalnost(); lojalnost.zaboraviPrijavljeno(); nedelja.zaboraviPrijavljeno(); igra.resetujSve(); izvestaj.novi(); gradovi.novi(); return sacuvajStanje();
    case 'sacuvajIzvestaj': {
      const fajl = izvestaj.sacuvaj(FOLDER_IZVESTAJA, igra);
      if (fajl) console.log(`[IZVEŠTAJ] Sačuvan: ${fajl}`);
      return undefined;
    }
    case 'promesaj': return igra.promesajPitanja();
    case 'resetPitanja': banka.resetuj(); return javiStanje();
    case 'reci': return dodajGovor(String(p.tekst || '').slice(0, 400), 'visok');
    case 'testBotStart': bot.pokreni(); return javiStanje();
    case 'testBotStop': bot.zaustavi(); return javiStanje();
    case 'testKomentar': return komentar(bot.nasumicanIgrac(p.ime), String(p.tekst || ''));
    case 'testTapkanje': return igra.tapkanje(bot.nasumicanIgrac(p.ime), Number(p.broj) || 30);
    case 'testPracenje': return igra.pracenje(bot.nasumicanIgrac(p.ime));
    case 'testUlazak': return razgovor.ulazak(bot.nasumicanIgrac(p.ime));
    case 'prekidac':
      if (promeniPrekidac(p.kljuc, p.vrednost)) console.log(`[PODEŠAVANJA] ${PREKIDACI[p.kljuc].opis}: ${config[p.kljuc] ? 'uključeno' : 'isključeno'}`);
      return javiStanje();
    // probni početak/kraj live-a (proverava "sam kreni" i izveštaj bez pravog live-a)
    case 'glasProfil':
      if (promeniGlasProfil(p.id)) {
        glas.kes.clear();
        console.log(`[GLAS] Novi glas: ${config.glasProfil}`);
        dodajGovor(R.probaGlasa(), 'visok');
      }
      return javiStanje();
    case 'muzikaSledeca': muzikaSledeca += 1; return javiStanje();
    case 'muzikaYoutube':
      if (!promeniMuzikaYoutube(p.link)) console.log('[MUZIKA] To nije YouTube link.');
      return javiStanje();
    case 'probaGlasa': return dodajGovor(R.probaGlasa(), 'visok');
    case 'testLiveStart': return tiktok.emit('povezano');
    case 'testLiveKraj': return tiktok.emit('krajLiva');
    case 'podesavanja': {
      const promenjeno = promeniPodesavanja(p.izmene);
      if (promenjeno.length) console.log(`[PODEŠAVANJA] Promenjeno: ${promenjeno.map((k) => `${PODESIVO[k].env}=${config[k]}`).join(', ')}`);
      return javiStanje();
    }
    case 'tiktokIme': {
      const ime = promeniTikTokIme(p.ime);
      console.log(`[TIKTOK] Ime promenjeno na: ${ime ? '@' + ime : '(prazno)'} – sačuvano u podesavanja.env`);
      tiktok.promeniIme(ime).catch(() => {});
      return javiStanje();
    }
    case 'testPoklon': return igra.poklon(bot.nasumicanIgrac(p.ime), p.poklon || 'Ruža', Number(p.coins) || 1);
    default: return undefined;
  }
}

// ------------------------------------------------------------------ start

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`\n[GREŠKA] Port ${config.port} je zauzet. Program je verovatno već pokrenut u drugom prozoru.`);
    console.error('Zatvori drugi crni prozor programa (ili promeni PORT u podesavanja.env) pa pokušaj ponovo.\n');
    process.exit(2); // 2 = ne pokušavaj ponovo (POKRENI.bat)
  } else {
    console.error('[GREŠKA] Server:', e.message);
  }
  process.exit(1);
});

server.listen(config.port, config.kontrolaSaTelefona ? '0.0.0.0' : '127.0.0.1', () => {
  const adresa = `http://localhost:${config.port}`;
  console.log('');
  console.log('==============================================================');
  console.log(`  ${config.nazivKviza} – program radi!`);
  console.log('==============================================================');
  console.log(`  Kontrolna tabla:  ${adresa}/kontrola.html`);
  console.log(`  Ekran za OBS:     ${adresa}/ekran.html`);
  if (linkZaTelefon()) console.log(`  Sa telefona:      ${linkZaTelefon()}  (isti WiFi)`);
  console.log(`  Pitanja:          ${banka.ukupno} (još neiskorišćenih: ${banka.preostalo})`);
  console.log(`  Igre:             ${igre.brojReci} reči i ${igre.brojDrzava} država (svako ${config.igraNaSvakih}. pitanje)`);
  console.log(`  Glas:             ${glas.nacin}${glas.nacin === 'edge' ? ' (besplatan Edge glas)' : ''}`);
  console.log(`  TikTok:           ${config.tiktokKorisnik ? '@' + config.tiktokKorisnik : 'nije upisan – radi samo probni režim'}`);
  console.log(`  Podešavanja:      ${config.putanjaPodesavanja}`);
  console.log('  Za gašenje programa zatvori ovaj prozor (ili Ctrl+C).');
  console.log('==============================================================');
  console.log('');
  tiktok.pokreni();
  if (process.env.OTVORI_KONTROLU === 'da') otvoriUBrowseru(`${adresa}/kontrola.html`);
});

function otvoriUBrowseru(url) {
  try {
    const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
      : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
    spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true }).on('error', () => {}).unref();
  } catch { /* nije bitno – adresa je ispisana gore */ }
}

function ugasi() {
  console.log('\nGasim program…');
  nedelja.azuriraj(igra.igraci);
  sacuvajStanje();
  const fajl = izvestaj.sacuvaj(FOLDER_IZVESTAJA, igra);
  if (fajl) console.log(`Izveštaj sa live-a: ${fajl}`);
  bot.zaustavi();
  tiktok.zaustavi().finally(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGINT', ugasi);
process.on('SIGTERM', ugasi);
process.on('unhandledRejection', (e) => console.error('[GREŠKA]', e?.message || e));
// neočekivana greška: sačuvaj sve i izađi – POKRENI.bat odmah pokreće program ponovo, a poeni ostaju
process.on('uncaughtException', (e) => {
  console.error('[GREŠKA] Program je naleteo na grešku:', e?.stack || e);
  try { sacuvajStanje(); nedelja.azuriraj(igra.igraci); lojalnost.azuriraj(igra.igraci); lojalnost.sacuvaj(); } catch { /* ignore */ }
  process.exit(1);
});
