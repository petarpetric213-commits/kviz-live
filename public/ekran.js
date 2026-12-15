// Ekran kviza (ovo se ubacuje u OBS kao "Browser" izvor, 1080 x 1920).
(() => {
  const params = new URLSearchParams(location.search);
  const ZVUK = params.get('zvuk') !== '0';
  const MEDALJE = ['🥇', '🥈', '🥉'];
  let poslednjiTik = null;
  let poslednjaFaza = null;
  if (params.get('providno') === '1') document.body.classList.add('providno');

  const $ = (id) => document.getElementById(id);
  const scena = $('scena');
  const SLOVA = ['A', 'B', 'C', 'D'];
  const BOJE = ['#e8313a', '#2f7de1', '#e08a00', '#2fa36b', '#8b5cf6', '#d9467a', '#0f8fa3', '#b45309'];

  // ---------------------------------------------------------------- skaliranje na prozor
  function skaliraj() {
    const s = Math.min(window.innerWidth / 1080, window.innerHeight / 1920);
    scena.style.transform = `scale(${s})`;
    scena.style.left = `${(window.innerWidth - 1080 * s) / 2}px`;
    scena.style.top = `${(window.innerHeight - 1920 * s) / 2}px`;
  }
  window.addEventListener('resize', skaliraj);
  skaliraj();

  // ---------------------------------------------------------------- pomoćno
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function bojaZa(ime) {
    let h = 0;
    for (const c of String(ime)) h = (h * 31 + c.codePointAt(0)) >>> 0;
    return BOJE[h % BOJE.length];
  }
  function avatarHtml(ime, avatar, klasa = 'av') {
    const slovo = esc([...String(ime || '?').trim()][0] || '?').toUpperCase();
    const pozadina = bojaZa(ime);
    if (avatar) {
      return `<img class="${klasa}" src="${esc(avatar)}" referrerpolicy="no-referrer" alt=""
        onerror="this.outerHTML='<div class=&quot;${klasa}&quot; style=&quot;background:${pozadina}&quot;>${slovo}</div>'">`;
    }
    return `<div class="${klasa}" style="background:${pozadina}">${slovo}</div>`;
  }
  function sekunde(s) { return s.toFixed(1).replace('.', ','); }

  // ---------------------------------------------------------------- stanje i crtanje
  let stanje = null;
  let serverInfo = {};
  let domacinGovori = false;
  let trenutniAudio = null;
  let primljeno = 0;
  let poslednjePitanje = null;
  let prethodniPoeni = new Map();

  // ---------------------------------------------------------------- duel
  function crtajDuel(d, kraj) {
    const igrac = (x, strana, i) => {
      const navijaci = d.navijaci[i];
      const status = kraj
        ? (x.odgovor === null ? 'nije odgovorio' : `rekao ${'ABC'[x.odgovor]}${x.odgovor === d.tacan ? ' ✅' : ' ❌'}`)
        : (x.odgovorio ? '✍️ odgovorio!' : '🤔 razmišlja…');
      return `${avatarHtml(x.ime, x.avatar)}<div style="min-width:0"><b>${esc(x.ime)}</b><small>${status} · 📣 ${navijaci}</small></div>`;
    };
    const k = JSON.stringify(d) + kraj;
    if ($('tablaDuel').dataset.k === k) return;
    $('tablaDuel').dataset.k = k;
    $('duelA').innerHTML = igrac(d.a, 'a', 0);
    $('duelB').innerHTML = igrac(d.b, 'b', 1);
    $('duelA').className = `duelIgrac${kraj && d.pobednik === 'a' ? ' pobednik' : kraj && d.pobednik ? ' gubitnik' : ''}`;
    $('duelB').className = `duelIgrac${kraj && d.pobednik === 'b' ? ' pobednik' : kraj && d.pobednik ? ' gubitnik' : ''}`;
    $('duelPitanje').textContent = d.tekst;
    $('duelPitanje').style.fontSize = d.tekst.length > 70 ? '28px' : '34px';
    $('duelOpcije').innerHTML = d.opcije.map((o, i) => `<div class="${kraj && i === d.tacan ? 'tacna' : ''}">${'ABC'[i]}) ${esc(o)}</div>`).join('');
    const ukupno = d.navijaci[0] + d.navijaci[1];
    const traka = `<div class="navijaci"><i style="width:${ukupno ? (100 * d.navijaci[0]) / ukupno : 50}%"></i><i style="flex:1"></i></div>`;
    $('duelUputstvo').innerHTML = kraj
      ? (d.pobednik ? `🏆 <b>${esc(d[d.pobednik].ime)}</b> pobeđuje! +${d.bonus} poena` : 'Nerešeno – niko nije pogodio!')
      : `Odgovaraju samo njih dvojica · publika navija: napiši <b>1</b> (${esc(d.a.ime)}) ili <b>2</b> (${esc(d.b.ime)})${traka}`;
  }

  // ---------------------------------------------------------------- scene: počinjemo uskoro / kraj
  let scenaKljuc = '';
  let scenaDo = 0;
  function crtajScenu(sc) {
    const vrsta = sc?.vrsta || 'kviz';
    $('scenaSloj').className = vrsta === 'kviz' ? '' : vrsta;
    if (vrsta === 'uskoro') {
      scenaDo = performance.now() + (sc.preostaloMs || 0);
      $('scNaziv').textContent = stanje?.podesavanja?.nazivKviza || 'KVIZ VEČE';
    }
    if (vrsta === 'kraj') {
      const k = JSON.stringify(sc);
      if (k === scenaKljuc) return;
      scenaKljuc = k;
      $('scTop').innerHTML = (sc.top || []).slice(0, 3).map((r, i) => `<div class="red"><span>${['🥇', '🥈', '🥉'][i]} ${avatarHtml(r.ime, r.avatar)}</span><span>${esc(r.ime)}</span><b>${r.poeni}</b></div>`).join('')
        || '<div class="red"><span>Večeras bez pobednika – vidimo se sledeći put!</span></div>';
      $('scPodr').innerHTML = sc.podrzavalac ? `⭐ Podržavalac večeri: ${avatarHtml(sc.podrzavalac.ime, sc.podrzavalac.avatar)}<b>${esc(sc.podrzavalac.ime)}</b>` : '';
      $('scSledeci').textContent = sc.sledeci || 'uskoro';
      konfete(5000);
    } else scenaKljuc = '';
  }
  setInterval(() => {
    if ($('scenaSloj').className !== 'uskoro') return;
    const s = Math.max(0, Math.ceil((scenaDo - performance.now()) / 1000));
    $('scSat').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }, 250);

  function prikaziSloj(id) {
    for (const s of document.querySelectorAll('.sloj')) s.classList.toggle('vidljiv', s.id === id);
  }

  function crtaj() {
    const s = stanje;
    if (!s) return;
    const p = s.podesavanja;
    document.body.dataset.faza = s.pauzirano ? 'pauza' : s.faza;
    $('pauzaNaslov').textContent = s.jaPricam ? '🎙️ Voditelj priča' : '☕ Kratka pauza';
    $('pauzaTekst').textContent = s.jaPricam ? 'Pišite u komentarima, čitam vas! Kviz se nastavlja uskoro.' : 'Odmah se vraćamo!';

    $('nazivKviza').textContent = p.nazivKviza;
    $('aiVlasnik').textContent = p.vlasnik ? `@${p.vlasnik}` : 'čovek iza kamere';
    $('pravIgre').style.display = p.igre ? '' : 'none';
    $('pravTimovi').style.display = s.timovi ? '' : 'none';
    crtajTimove(s);
    $('imeVoditelja').textContent = p.imeVoditelja;
    $('pravPrvi').textContent = p.poeniZaPrvog;
    $('pravDrugi').textContent = Math.max(0, p.poeniZaPrvog - p.poeniKorak);

    // poklon traka pri vrhu: pokloni NE donose poene – samo hvala
    const tp = s.tapkanje || {};
    const zs = tp.zaSve;
    const pravilo = zs?.spremno ? '🔥 <b class="tap">Sledeće pitanje DUPLO za sve!</b>'
      : zs ? `👆 Tapkajte za sve: <b class="tap">${zs.skupljeno} / ${zs.cilj}</b> = duplo pitanje${tp.zaPoen ? ` · ${tp.zaPoen} tap = 1 poen` : ''}`
        : tp.zaPoen ? `🧠 Tačan odgovor = poeni · 👆 <b class="tap">${tp.zaPoen} tapkanja = 1 poen</b>` : 'Poeni se dobijaju samo za tačne odgovore 🧠';
    if ($('ptPravilo').dataset.k !== pravilo) { $('ptPravilo').dataset.k = pravilo; $('ptPravilo').innerHTML = pravilo; }
    $('ptTapTraka').classList.toggle('vidljiv', Boolean(zs));
    $('ptTapTraka').classList.toggle('spremno', Boolean(zs?.spremno));
    if (zs) $('ptTapPopuna').style.width = `${Math.min(100, (100 * zs.skupljeno) / zs.cilj)}%`;
    // desno u traci: naizmenično zajednički cilj i šampion nedelje
    const cilj = s.cilj;
    const sn = s.nedelja?.top?.[0];
    const podr = s.podrzavalac;
    // podržavalac večeri se vidi duplo češće
    const prat = s.novihPratilaca || 0;
    const izbori = [podr && 'pv', cilj && 'cilj', prat > 0 && 'prat', podr && 'pv', sn && 'sn'].filter(Boolean);
    const sad = izbori.length ? izbori[Math.floor(Date.now() / 6000) % izbori.length] : null;
    let desno = '';
    if (sad === 'prat') {
      desno = `<span class="cilj">💖 Novi pratioci: ${prat}<b>hvala što pratite!</b></span>`;
    } else if (sad === 'pv') {
      desno = `${avatarHtml(podr.ime, podr.avatar)}<span>⭐ Podržavalac večeri<b>${esc(podr.ime)}</b></span>`;
    } else if (sad === 'sn') {
      desno = `${avatarHtml(sn.ime, sn.avatar)}<span>🏆 Šampion nedelje<b>${esc(sn.ime)} · ${sn.poeni}</b></span>`;
    } else if (sad === 'cilj') {
      desno = `<span class="cilj">🎯 Zajedno: ${cilj.skupljeno} / ${cilj.cilj}<b>hvala svima! ❤️</b></span>`;
    }
    if ($('ptDesno').dataset.k !== desno) { $('ptDesno').dataset.k = desno; $('ptDesno').innerHTML = desno; }
    $('ptCiljTraka').classList.toggle('vidljiv', Boolean(cilj));
    if (cilj) $('ptCiljPopuna').style.width = `${Math.min(100, (100 * cilj.skupljeno) / cilj.cilj)}%`;

    // rang lista je po rundi; pobednici prethodnih rundi ostaju zapisani
    $('rangNaslov').textContent = s.faza === 'cekanje' || s.faza === 'uvod' ? 'Rang lista' : `Rang lista · runda ${s.runda}`;
    const pv = s.pobedniciVeceri || [];
    $('pobedniciVeceri').classList.toggle('vidljiv', pv.length > 0 && !s.glasanje);
    const pvHtml = pv.length ? `👑 <b>Pobednici večeri</b><div>${pv.map((x) => `R${x.runda}: ${esc(x.ime)}`).join(' · ')}</div>` : '';
    if ($('pobedniciVeceri').dataset.k !== pvHtml) { $('pobedniciVeceri').dataset.k = pvHtml; $('pobedniciVeceri').innerHTML = pvHtml; }

    // brojač pitanja
    if (s.faza === 'pitanje' || s.faza === 'rezultat') {
      $('rundaTekst').textContent = `Runda ${s.runda}${{ reci: ' · reči', zabava: ' · zabava', abc: ' · ABC' }[s.tipRunde] || ' · pitanje'}`;
      $('pitanjeTekst').textContent = `${s.pitanjeURundi} / ${s.pitanjaPoRundi}`;
    } else if (s.faza === 'krajRunde') {
      $('rundaTekst').textContent = `Runda ${s.runda}`;
      $('pitanjeTekst').textContent = 'kraj';
    } else if (s.duel) {
      $('rundaTekst').textContent = `Runda ${s.runda}`;
      $('pitanjeTekst').textContent = 'DUEL';
    } else {
      $('rundaTekst').textContent = 'Kviz';
      $('pitanjeTekst').textContent = 'uskoro';
    }

    // tabla
    document.body.classList.toggle('finale', Boolean(s.finale));
    document.body.classList.toggle('jaPricam', Boolean(s.jaPricam));
    const dom = serverInfo.domacin || {};
    $('domacin').classList.toggle('ima', Boolean(dom.ime));
    $('domacinIme').textContent = dom.ime ? (dom.ime.startsWith('@') || !/^[\w.]+$/.test(dom.ime) ? dom.ime : `@${dom.ime}`) : '';
    $('domacinTitula').textContent = dom.titula || '';
    crtajScenu(serverInfo.scena);

    if (s.pauzirano) prikaziSloj('tablaPauza');
    else if (s.duel) prikaziSloj('tablaDuel');
    else if (s.faza === 'pitanje' || s.faza === 'rezultat') prikaziSloj('tablaPitanje');
    else if (s.faza === 'krajRunde') prikaziSloj('tablaRunda');
    else prikaziSloj('tablaUvod');

    if (s.pitanje) crtajPitanje(s, p);
    if (s.faza === 'krajRunde') crtajKrajRunde(s);
    if (s.duel) crtajDuel(s.duel, s.faza === 'duelRezultat');

    // zvuci i konfete na promenu faze
    const kljucFaze = `${s.faza}:${s.runda}:${s.pitanjeURundi}`;
    if (kljucFaze !== poslednjaFaza) {
      const bilo = poslednjaFaza;
      poslednjaFaza = kljucFaze;
      if (bilo !== null && !s.pauzirano) {
        if (s.faza === 'rezultat' || s.faza === 'duelRezultat') zvuk('ding');
        else if (s.faza === 'duel') zvuk('bubanj');
        else if (s.faza === 'krajRunde') { zvuk('fanfare'); if (s.pobednikRunde) konfete(5000); }
      }
    }

    crtajPrve(s);
    crtajRang(s);
  }

  const BOJE_TIMOVA = {};
  function crtajTimove(s) {
    const traka = $('poklonTraka');
    // timovi i traka „tapkajte za sve“ se smenjuju (po 9 s); kad je duplo spremno, vidi se tapkanje
    const tp = s.tapkanje || {};
    const tap = tp.zaSve?.spremno || ((tp.zaSve || tp.zaPoen) && Math.floor(Date.now() / 9000) % 2 === 1);
    traka.classList.toggle('timovi', Boolean(s.timovi) && !tap);
    if (!s.timovi) return;
    const t = s.timovi.slice(0, 4);
    const html = t.length
      ? `<div class="tNaslov">TIMOVI<small>napiši svoju zemlju</small></div>` + t.map((x, i) =>
        `<div class="tim${i === 0 && x.ukupno > 0 ? ' prvi' : ''}"><span class="oz" style="background:${x.boja}">${esc(x.kratko)}</span><b>${x.ukupno}</b><small>${x.clanova}👤</small></div>`).join('')
      : `<div class="tNaslov">TIMOVI</div><div class="tPoziv">Napiši ime svoje zemlje: <b>Srbija</b>, <b>BiH</b>, <b>Hrvatska</b>, <b>Crna Gora</b>…</div>`;
    const el = $('ptTimovi');
    if (el.dataset.k !== html) { el.dataset.k = html; el.innerHTML = html; }
    for (const x of s.timovi) BOJE_TIMOVA[x.id] = x.boja;
  }

  function crtajIgru(q) {
    const slova = [...q.maska];
    const zn = slova.filter((c) => c !== ' ').length;
    const vel = Math.max(40, Math.min(84, Math.floor(920 / Math.max(1, slova.length)) - 8));
    const html = slova.map((c) => c === ' '
      ? `<div class="pl razmak" style="width:${Math.round(vel / 2)}px;height:${vel}px"></div>`
      : `<div class="pl ${c === '_' ? 'prazno' : 'otkriveno'}" style="width:${vel}px;height:${Math.round(vel * 1.12)}px;font-size:${Math.round(vel * 0.62)}px">${c === '_' ? '' : esc(c)}</div>`).join('');
    const el = $('slova');
    if (el.dataset.k !== q.maska) {
      // animiraju se samo nova slova
      const staro = el.dataset.k || '';
      el.dataset.k = q.maska;
      el.innerHTML = html;
      if (staro.length === q.maska.length) {
        [...el.children].forEach((d, i) => { if (staro[i] === q.maska[i]) d.style.animation = 'none'; });
      }
    }
    const tr = q.tragovi || [];
    const thtml = tr.map((t, i) => (q.vrsta === 'emoji' && i === 0
      ? `<div class="emodzi">${esc(t)}</div>`
      : `<div class="trag${i < tr.length - 1 && tr.length > 1 && q.vrsta !== 'emoji' ? ' star' : ''}"><i>${q.vrsta === 'drzava' ? `Trag ${i + 1}:` : '💡'}</i>${esc(t)}</div>`)).join('')
      || (q.vrsta === 'brzi' ? '<div class="trag"><i>⚡</i>Prvi ko napiše ovu reč pobeđuje!</div>' : '');
    if ($('tragovi').dataset.k !== thtml) { $('tragovi').dataset.k = thtml; $('tragovi').innerHTML = thtml; }
    const naziv = { drzava: '🌍 Pogodi državu', emoji: '😀 Pogodi iz emodžija', brzi: '⚡ Brzi prsti' }[q.vrsta] || `🔤 Pogodi reč · ${esc(q.kategorija)}`;
    $('kategorija').innerHTML = `${naziv} · ${zn} slova`;
  }

  function crtajPitanje(s, p) {
    const q = s.pitanje;
    const tabla = $('tabla');
    const igra = ['rec', 'drzava', 'emoji', 'brzi'].includes(q.vrsta);
    tabla.classList.toggle('tn', q.vrsta === 'tn');
    tabla.classList.toggle('brojIgra', q.vrsta === 'broj');
    tabla.classList.toggle('igra', igra);
    const kljucPitanja = igra ? `${q.vrsta}:${q.kategorija}:${q.tragovi?.[0]}:${q.maska.length}` : q.tekst;
    if (igra) crtajIgru(q);
    if (kljucPitanja !== poslednjePitanje) {
      poslednjePitanje = kljucPitanja;
      if (igra) {
        const sloj = $('tablaPitanje');
        sloj.classList.remove('vidljiv'); void sloj.offsetWidth; sloj.classList.add('vidljiv');
      }
    }
    if (!igra && $('opcije').dataset.k !== q.tekst) {
      $('opcije').dataset.k = q.tekst;
      const tez = q.tezina === 3 ? '<span class="tez t3">🔴 TEŠKO ×2</span>' : q.tezina === 2 ? '<span class="tez t2">🟡 SREDNJE ×1,5</span>' : '<span class="tez t1">🟢 LAKO</span>';
      const oznaka = q.autor ? `✍️ Pitanje šalje: <b>${esc(q.autor)}</b>` : q.vrsta === 'tn' ? '✅ Tačno ili netačno?' : q.vrsta === 'broj' ? '🔢 Pogodi broj' : `${q.kategorija ? `${s.oblastRunde === q.kategorija ? '🗳️' : '✎'} ${esc(q.kategorija)}` : ''} ${tez}`;
      $('kategorija').innerHTML = oznaka;
      $('pitanje').innerHTML = esc(q.tekst) + (q.vrsta === 'tn' ? `<div class="predlog">Sova kaže: <b>${esc(q.predlog)}</b></div>` : '');
      const duz = q.tekst.length + (q.vrsta === 'tn' ? 25 : 0);
      $('pitanje').style.fontSize = duz > 80 ? '40px' : duz > 55 ? '44px' : duz > 36 ? '47px' : '50px';
      if (q.vrsta === 'broj') {
        $('opcije').innerHTML = `<div class="brojKutija" id="brojKutija">?</div>`;
      } else {
        const SL = q.vrsta === 'tn' ? ['T', 'N'] : SLOVA;
        $('opcije').innerHTML = q.opcije.map((o, i) => `
        <div class="opcija o${i}" data-i="${i}" style="font-size:${o.length > 16 ? 30 : o.length > 11 ? 34 : 38}px">
          <span class="slovo">${SL[i]})</span><span>${esc(o)}</span><span class="broj">0</span>
        </div>`).join('');
      }
      const sloj = $('tablaPitanje');
      sloj.classList.remove('vidljiv'); void sloj.offsetWidth; sloj.classList.add('vidljiv');
    }
    const otkriveno = igra || q.vrsta === 'broj' ? q.odgovor !== null && q.odgovor !== undefined : q.tacan !== null && q.tacan !== undefined;
    if (q.vrsta === 'broj' && $('brojKutija')) {
      $('brojKutija').textContent = otkriveno ? `${Number(q.odgovor) >= 10000 ? Number(q.odgovor).toLocaleString('sr-RS') : q.odgovor} ${q.jedinica || ''}` : `? ${q.jedinica || ''}`;
    }
    tabla.classList.toggle('otkriveno', otkriveno);
    const m = q.posebno || 1;
    tabla.classList.toggle('super', m > 1);
    const dz = Boolean(q.duploZaSve);
    $('mnozilac').classList.toggle('vidljiv', m > 1 || dz);
    $('mnozilac').classList.toggle('zlatno', m === 2 || dz);
    $('mnozilac').textContent = [m === 3 ? '⭐ SUPER PITANJE ×3' : m === 2 ? '🏅 ZLATNO PITANJE ×2' : '', dz ? '👆 DUPLO ZA SVE ×2' : ''].filter(Boolean).join(' · ');
    for (const el of document.querySelectorAll('.opcija')) {
      const i = Number(el.dataset.i);
      el.classList.toggle('tacna', otkriveno && i === q.tacan);
      el.querySelector('.broj').textContent = `${q.brojOdgovora[i] || 0}`;
    }
    const u = $('uputstvo');
    if (q.vrsta === 'tn' && !otkriveno && !q.zatvara) {
      u.className = '';
      u.innerHTML = `Napiši <b>T</b> (tačno) ili <b>N</b> (netačno) · odgovora: <b>${q.ukupnoOdgovora}</b>`;
    } else if (q.vrsta === 'tn' && otkriveno) {
      u.className = '';
      u.innerHTML = q.tacan === 0 ? `✅ Tačno! Pogodilo: <b>${q.brojTacnih}</b>` : `❌ Netačno! Pravi odgovor: <b>${esc(q.pravi || '')}</b>`;
    } else if (q.vrsta === 'broj' && !otkriveno && !q.zatvara) {
      u.className = '';
      u.innerHTML = `Napiši <b>broj</b> u komentarima · najbliži dobija najviše poena · procena: <b>${q.ukupnoOdgovora}</b>`;
    } else if (q.vrsta === 'broj' && otkriveno) {
      u.className = '';
      u.innerHTML = q.tacni?.[0] ? `🎯 Najbliži: <b>${esc(q.tacni[0].ime)}</b> (${q.tacni[0].procena})` : 'Niko nije pogađao 😮';
    } else if (!otkriveno && q.zatvara) {
      u.className = 'bonusPoruka';
      u.textContent = '⏳ Vreme je isteklo – brojim poslednje odgovore!';
    } else if (igra) {
      u.className = '';
      if (otkriveno) u.innerHTML = q.brojTacnih ? `Pogodilo vas je <b>${q.brojTacnih}</b>! Sledeće stiže uskoro ✏️` : 'Ovog puta niko nije pogodio 😮';
      else if (q.brojTacnih) u.innerHTML = `⚡ Prvi je pogodio! Brzo, još malo vremena · pogodilo: <b>${q.brojTacnih}</b>`;
      else u.innerHTML = `Napiši <b>celu ${q.vrsta === 'drzava' ? 'državu' : 'reč'}</b> u komentarima · prvi tačan <b>${Math.round(p.poeniZaPrvog * (q.mnozilac || 1))}</b> poena · pokušaja: <b>${q.ukupnoOdgovora}</b>`;
    } else if (otkriveno && q.zanimljivost) {
      u.className = 'zanimljivost';
      u.textContent = `💡 Da li ste znali? ${q.zanimljivost}`;
    } else if (otkriveno) {
      u.className = '';
      u.textContent = 'Sledeće pitanje stiže uskoro – spremite se! ✏️';
    } else {
      u.className = '';
      const drugi = Math.max(0, p.poeniZaPrvog - p.poeniKorak);
      const mm = q.mnozilac || 1;
      u.innerHTML = `Napiši <b>A</b>, <b>B</b> ili <b>C</b> u komentarima · prvi tačan <b>${Math.round(p.poeniZaPrvog * mm)}</b>, drugi <b>${Math.round(drugi * mm)}</b>… · odgovora: <b>${q.ukupnoOdgovora}</b>`;
    }
  }

  function crtajKrajRunde(s) {
    $('rundaNaslov').textContent = `🏆 Kraj runde ${s.runda}!`;
    const pb = s.pobednikRunde ? { ...s.pobednikRunde } : null;
    // ako je pobednik u međuvremenu tapkao, prikaži iste poene kao na podijumu
    if (pb && s.tabelaRunde?.[0]?.ime === pb.ime) pb.runda = s.tabelaRunde[0].poeni;
    $('pobednik').innerHTML = pb
      ? `${esc(pb.ime)}<small>pobednik runde sa ${pb.runda} poena</small>`
      : `Nema pobednika<small>niko nije osvojio poene u ovoj rundi</small>`;
    const t = s.tabelaRunde || [];
    const red = [1, 0, 2].filter((i) => t[i]);
    $('podijum').innerHTML = red.map((i) => `
      <div class="stub m${i + 1}"><div class="ime">${i + 1}. ${esc(t[i].ime)}</div><div class="p">${t[i].poeni} p</div></div>`).join('');
  }

  function crtajPrve(s) {
    const lista = $('listaPrvih');
    const tacni = s.pitanje && (s.faza === 'pitanje' || s.faza === 'rezultat') ? s.pitanje.tacni.slice(0, 3) : [];
    const gl = s.glasanje;
    const ned = (s.nedelja?.top || []).slice(0, 4);
    const kljuc = JSON.stringify([tacni.map((t) => [t.ime, t.poeni]), gl, tacni.length ? null : ned]) + s.faza;
    if (lista.dataset.kljuc === kljuc) return;
    lista.dataset.kljuc = kljuc;
    $('ceduljice').querySelector('.cedNaslov').textContent = gl ? '🗳️ Glasanje' : (!tacni.length && ned.length && s.faza !== 'pitanje' && s.faza !== 'rezultat') ? '🏆 Tabela nedelje' : 'Prvi tačni';
    if (gl) {
      const ukupno = Math.max(1, gl.glasovi.reduce((a, b) => a + b, 0));
      lista.innerHTML = (gl.pobednik
        ? `<div class="ced glasNaslov"><div class="pin"></div>✅ Pobedila oblast!</div>`
        : `<div class="ced glasNaslov"><div class="pin"></div>Napiši u komentar: <b>1</b>, <b>2</b> ili <b>3</b></div>`)
        + gl.opcije.map((o, i) => `
        <div class="glas${gl.pobednik === o ? ' pobeda' : gl.pobednik ? ' gubi' : ''}"><span class="gBr">${i + 1}</span><span class="gIme">${esc(o)}</span>
          <i style="width:${Math.round((100 * gl.glasovi[i]) / ukupno)}%"></i><b>${gl.glasovi[i]}</b></div>`).join('');
      return;
    }
    if (!tacni.length && ned.length && s.faza !== 'pitanje' && s.faza !== 'rezultat') {
      lista.innerHTML = ned.map((t, i) => `
      <div class="ced"><div class="pin"></div>
        <div class="r">${MEDALJE[i] || `${i + 1}.`}</div>
        ${avatarHtml(t.ime, t.avatar)}
        <div class="ime"><div>${esc(t.ime)}</div><small>${i === 0 ? 'šampion nedelje' : 'ove nedelje'}</small></div>
        <div class="p">${t.poeni}</div>
      </div>`).join('');
      return;
    }
    if (!tacni.length) {
      const poruka = s.faza === 'rezultat' ? 'Niko nije pogodio 😮' : s.faza === 'pitanje' ? 'Ko će biti prvi? ⚡' : 'Ovde se kače najbrži!';
      lista.innerHTML = `<div class="ced prazna"><div class="pin"></div>${poruka}</div>`;
      return;
    }
    lista.innerHTML = tacni.map((t) => `
      <div class="ced"><div class="pin"></div>
        <div class="r">${t.mesto}.</div>
        ${avatarHtml(t.ime, t.avatar)}
        <div class="ime"><div>${esc(t.ime)}</div><small>${t.procena !== undefined ? `rekao ${esc(String(t.procena))}` : `za ${sekunde(t.sekundi)} s`}</small></div>
        <div class="p">+${t.poeni}</div>
      </div>`).join('');
  }

  // značke pored imena: titula, dani zaredom, džoker
  function znacke(r) {
    let z = '';
    if (r.titula) z += ` <i class="zn" title="${esc(r.titula)}">${esc(r.titula.split(' ')[0])}</i>`;
    if (r.dani >= 2) z += ` <i class="zn vatra">🔥${r.dani}</i>`;
    if (r.dzokera > 0) z += ` <i class="zn">🃏${r.dzokera > 1 ? r.dzokera : ''}</i>`;
    return z;
  }
  function crtajRang(s) {
    const t = s.tabela || [];
    const nove = new Map();
    let html = '';
    for (let i = 0; i < 10; i++) {
      const r = t[i];
      if (r) {
        const promena = prethodniPoeni.has(r.ime) && prethodniPoeni.get(r.ime) !== r.poeni;
        nove.set(r.ime, r.poeni);
        html += `<div class="red${i < 3 ? ' z' : ''}${promena ? ' novo' : ''}"><span class="n">${MEDALJE[i] || `${i + 1}.`}</span><span class="i">${esc(r.ime)}${znacke(r)}</span><b>${r.poeni}</b></div>`;
      } else {
        html += `<div class="red"><span class="n">${i + 1}.</span><span class="i">…</span></div>`;
      }
    }
    prethodniPoeni = nove;
    const el = $('rangLista');
    if (el.dataset.html !== html) {
      el.dataset.html = html;
      el.innerHTML = html;
      setTimeout(() => el.querySelectorAll('.novo').forEach((x) => x.classList.remove('novo')), 1500);
    }
  }

  // ---------------------------------------------------------------- sat (odbrojavanje)
  const OBIM = 2 * Math.PI * 44;
  function tikSata() {
    requestAnimationFrame(tikSata);
    const s = stanje;
    if (!s) return;
    const proteklo = s.pauzirano ? 0 : performance.now() - primljeno;
    const ostalo = Math.max(0, s.preostaloMs - proteklo);
    const sek = Math.ceil(ostalo / 1000);
    const deo = s.trajanjeMs > 0 ? Math.min(1, ostalo / s.trajanjeMs) : 0;
    const aktivan = ['pitanje', 'rezultat', 'krajRunde', 'uvod', 'duel', 'duelRezultat'].includes(s.faza);
    const zatvara = s.faza === 'pitanje' && s.pitanje?.zatvara;
    $('satBroj').textContent = aktivan ? (s.pauzirano ? '⏸' : zatvara ? '⏳' : String(sek)) : '–';
    $('satOpis').textContent = s.pauzirano ? 'pauza'
      : zatvara ? 'brojim…'
      : s.faza === 'pitanje' || s.faza === 'duel' ? 'sekundi'
        : s.faza === 'duelRezultat' ? 'pauza'
        : s.faza === 'rezultat' ? 'pauza'
          : s.faza === 'krajRunde' ? 'odmor'
            : s.faza === 'uvod' ? 'počinje' : 'čekamo';
    $('satNapredak').style.strokeDashoffset = String(OBIM * (1 - (aktivan && !zatvara ? deo : 0)));
    const hitno = s.faza === 'pitanje' && !s.pauzirano && !zatvara && sek <= 5 && ostalo > 0;
    $('sat').classList.toggle('hitno', hitno);
    if (hitno && sek !== poslednjiTik) zvuk('tik');
    poslednjiTik = hitno ? sek : null;
  }
  $('satNapredak').style.strokeDasharray = String(OBIM);
  requestAnimationFrame(tikSata);

  // ---------------------------------------------------------------- zvučni efekti (WebAudio, bez fajlova)
  function ton(frek, pocetak, trajanje, jacina = 0.18, tip = 'sine') {
    const t0 = audioCtx.currentTime + pocetak;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = tip; o.frequency.value = frek;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(jacina, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + trajanje);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t0); o.stop(t0 + trajanje + 0.05);
  }
  // šum (bubanj, činela): kratak filtrirani šum
  function sum(pocetak, trajanje, jacina, frek) {
    const t0 = audioCtx.currentTime + pocetak;
    const n = Math.floor(audioCtx.sampleRate * trajanje);
    const buf = audioCtx.createBuffer(1, n, audioCtx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const src = audioCtx.createBufferSource(); src.buffer = buf;
    const f = audioCtx.createBiquadFilter(); f.type = frek > 3000 ? 'highpass' : 'lowpass'; f.frequency.value = frek;
    const g = audioCtx.createGain(); g.gain.value = jacina;
    src.connect(f); f.connect(g); g.connect(audioCtx.destination);
    src.start(t0);
  }
  // ton koji klizi (boing, "vau", tužni trombon)
  function klizi(od, doFrek, pocetak, trajanje, jacina = 0.15, tip = 'sine') {
    const t0 = audioCtx.currentTime + pocetak;
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
    o.type = tip; o.frequency.setValueAtTime(od, t0); o.frequency.exponentialRampToValueAtTime(doFrek, t0 + trajanje);
    g.gain.setValueAtTime(jacina, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + trajanje);
    o.connect(g); g.connect(audioCtx.destination); o.start(t0); o.stop(t0 + trajanje + 0.05);
  }
  function aplauz(pocetak, trajanje) {
    const n = Math.floor(audioCtx.sampleRate * trajanje);
    const buf = audioCtx.createBuffer(1, n, audioCtx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const pljesak = Math.random() < 0.004 ? 1 : 0;
      d[i] = (Math.random() * 2 - 1) * (0.25 + pljesak) * Math.min(1, (n - i) / (n * 0.4));
    }
    const src = audioCtx.createBufferSource();
    const f = audioCtx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.6;
    const g = audioCtx.createGain(); g.gain.value = 0.22;
    src.buffer = buf; src.connect(f); f.connect(g); g.connect(audioCtx.destination);
    src.start(audioCtx.currentTime + pocetak);
  }
  function zvuk(vrsta) {
    if (!ZVUK) return;
    pripremiAudio();
    if (!audioCtx || audioCtx.state !== 'running') return;
    try {
      if (vrsta === 'tik') ton(1250, 0, 0.06, 0.12, 'square');
      else if (vrsta === 'ding') { ton(1046, 0, 0.5, 0.2); ton(1568, 0.09, 0.7, 0.16); }
      else if (vrsta === 'niz') { ton(784, 0, 0.18, 0.14, 'triangle'); ton(988, 0.1, 0.18, 0.14, 'triangle'); ton(1175, 0.2, 0.35, 0.14, 'triangle'); }
      else if (vrsta === 'aplauz') aplauz(0, 3.5);
      else if (vrsta === 'bubanj') { for (let i = 0; i < 18; i++) sum(i * 0.055, 0.05, 0.16, 900); sum(1.0, 0.9, 0.3, 5000); ton(110, 1.0, 0.6, 0.3, 'triangle'); }
      else if (vrsta === 'tuga') { [[392, 0], [370, 0.45], [349, 0.9]].forEach(([fr, t]) => ton(fr, t, 0.42, 0.16, 'sawtooth')); klizi(330, 250, 1.35, 1.1, 0.16); }
      else if (vrsta === 'boing') klizi(180, 720, 0, 0.45, 0.22, 'square');
      else if (vrsta === 'vau') { klizi(500, 1800, 0, 0.35, 0.12); klizi(1800, 700, 0.4, 0.6, 0.12); }
      else if (vrsta === 'tadaa') { ton(784, 0, 0.12, 0.18, 'triangle'); ton(1046, 0.14, 0.9, 0.2, 'triangle'); ton(1318, 0.14, 0.9, 0.12, 'triangle'); }
      else if (vrsta === 'fanfare') {
        [[523, 0], [659, 0.14], [784, 0.28], [1046, 0.46]].forEach(([fr, t]) => ton(fr, t, t === 0.46 ? 0.9 : 0.2, 0.16, 'triangle'));
        aplauz(0.5, 2.6);
      }
    } catch { /* zvuk nije presudan */ }
  }
  window.__zvuk = zvuk;

  // ---------------------------------------------------------------- konfete
  let konfeteDo = 0;
  let delici = [];
  function konfete(ms = 4000) {
    const boje = ['#ffe27a', '#ff6b6b', '#7dff9b', '#9fdcff', '#ff9fc4', '#ffb02e'];
    for (let i = 0; i < 220; i++) {
      delici.push({ x: Math.random() * 1080, y: -40 - Math.random() * 600, vx: (Math.random() - .5) * 5, vy: 4 + Math.random() * 6,
        r: Math.random() * 6.28, vr: (Math.random() - .5) * .3, w: 12 + Math.random() * 12, h: 6 + Math.random() * 8, c: boje[i % boje.length] });
    }
    const pocetak = !konfeteDo || konfeteDo < performance.now();
    konfeteDo = performance.now() + ms;
    if (pocetak) requestAnimationFrame(crtajKonfete);
  }
  function crtajKonfete() {
    const cv = $('konfete'); const g = cv.getContext('2d');
    g.clearRect(0, 0, 1080, 1920);
    const nove = performance.now() < konfeteDo;
    delici = delici.filter((d) => d.y < 1980);
    for (const d of delici) {
      d.x += d.vx; d.y += d.vy; d.r += d.vr; d.vy += 0.05;
      g.save(); g.translate(d.x, d.y); g.rotate(d.r); g.fillStyle = d.c; g.fillRect(-d.w / 2, -d.h / 2, d.w, d.h); g.restore();
    }
    if (delici.length || nove) requestAnimationFrame(crtajKonfete);
    else g.clearRect(0, 0, 1080, 1920);
  }
  window.__konfete = konfete;

  // ---------------------------------------------------------------- obaveštenja (bonusi)
  const aktivnaObav = new Map();
  // pokloni se prikazuju velikim slovima u traci pri vrhu, jedan po jedan
  const redPoklona = [];
  let poklonPrikaz = null;
  function prikaziPoklon(o) {
    // ista osoba šalje više poklona za redom → saberi u jedan prikaz
    const isti = (poklonPrikaz && poklonPrikaz.ime === o.ime && poklonPrikaz.poklon === o.poklon) ? poklonPrikaz
      : redPoklona.find((x) => x.ime === o.ime && x.poklon === o.poklon);
    if (isti) {
      isti.komada += 1;
      if (isti === poklonPrikaz) { crtajPoklon(isti); produziPoklon(); }
      return;
    }
    redPoklona.push({ ...o, komada: 1 });
    if (!poklonPrikaz) sledeciPoklon();
  }
  function crtajPoklon(x) {
    $('ptNovi').innerHTML = `${avatarHtml(x.ime, x.avatar)}
      <div class="ptIme"><b>${esc(x.ime)}</b><small>🎁 poklon: ${esc(x.poklon || 'poklon')}${x.komada > 1 ? ` ×${x.komada}` : ''}</small></div>
      <div class="ptPoeni">❤️ Hvala!</div>`;
  }
  let poklonTajmer = null;
  function produziPoklon() {
    clearTimeout(poklonTajmer);
    poklonTajmer = setTimeout(() => {
      $('poklonTraka').classList.remove('novi');
      poklonPrikaz = null;
      setTimeout(sledeciPoklon, 400);
    }, redPoklona.length ? 3500 : 5500);
  }
  function sledeciPoklon() {
    if (poklonPrikaz || !redPoklona.length) return;
    poklonPrikaz = redPoklona.shift();
    crtajPoklon(poklonPrikaz);
    const t = $('poklonTraka');
    t.classList.remove('novi'); void t.offsetWidth; t.classList.add('novi');
    produziPoklon();
  }

  // ---------------------------------------------------------------- Sova pravi ludorije
  // praćenje = ples, poklon = ludilo (veliki poklon = disko ludilo), tapkanje = nešto smešno
  const TRIKOVI = {
    ples: { klasa: 'trikPles', ms: 2600, jacina: 2, emodzi: ['💃', '🕺', '💖', '🎶'] },
    ludilo: { klasa: 'trikLudilo', ms: 3200, jacina: 3, emodzi: ['🎁', '⭐', '🤩', '🔥', '💥'] },
    disko: { klasa: 'trikDisko', ms: 5200, jacina: 4, emodzi: ['🪩', '💎', '🔥', '🤑', '👑', '🎉'] },
    skok: { klasa: 'trikSkok', ms: 1500, jacina: 1, emodzi: ['❤️', '👆', '💕'] },
    zbunjen: { klasa: 'trikZbunjen', ms: 1800, jacina: 1, emodzi: ['😵‍💫', '❤️', '💫'] },
    okret: { klasa: 'trikOkret', ms: 1300, jacina: 1, emodzi: ['❤️', '🌀', '👆'] },
  };
  let trikDo = 0; let trikJacina = 0; let trikTajmer = null;
  function sovaTrik(ime) {
    const t = TRIKOVI[ime];
    const el = $('sova');
    if (!t || !el) return;
    // slabiji trik ne prekida jači
    if (performance.now() < trikDo && t.jacina < trikJacina) return;
    for (const x of Object.values(TRIKOVI)) el.classList.remove(x.klasa);
    void el.getBoundingClientRect();
    el.classList.add(t.klasa);
    trikDo = performance.now() + t.ms; trikJacina = t.jacina;
    clearTimeout(trikTajmer);
    trikTajmer = setTimeout(() => el.classList.remove(t.klasa), t.ms);
    letiEmodzi(t.emodzi, t.jacina * 6);
  }
  function letiEmodzi(lista, n) {
    const scena = $('scena');
    for (let i = 0; i < n; i++) {
      const e = document.createElement('div');
      e.className = 'leti';
      e.textContent = lista[i % lista.length];
      e.style.left = `${60 + Math.random() * 360}px`;
      e.style.bottom = `${380 + Math.random() * 200}px`;
      e.style.setProperty('--dx', `${(Math.random() - 0.5) * 260}px`);
      e.style.animationDelay = `${Math.random() * 0.8}s`;
      e.style.fontSize = `${40 + Math.random() * 40}px`;
      scena.appendChild(e);
      setTimeout(() => e.remove(), 3200);
    }
  }
  window.__sovaTrik = sovaTrik;

  function obavestenje(o) {
    if (o.tip === 'info') return;
    if (o.tip === 'tap') return sovaTrik(['skok', 'zbunjen', 'okret'][Math.floor(Math.random() * 3)]);
    if (o.tip === 'poklon') { sovaTrik(o.coins >= 99 ? 'disko' : 'ludilo'); return prikaziPoklon(o); }
    if (o.tip === 'pracenje') sovaTrik('ples');
    if (o.tip === 'cilj') return konfete(4500);
    if (o.tip === 'tapSvi') { konfete(3500); zvuk('tadaa'); sovaTrik('ludilo'); }
    if (o.tip === 'duel') { konfete(3500); sovaTrik('ludilo'); }
    if (!['niz', 'tim', 'pogodio', 'podrzavalac', 'pracenje', 'duel', 'tapSvi', 'dolazak', 'titula', 'dzoker', 'gradovi'].includes(o.tip)) return;
    const kljuc = `${o.tip}:${o.ime}`;
    const box = $('obavestenja');
    let st = aktivnaObav.get(kljuc);
    if (st) {
      st.poeni += o.poeni || 0;
      clearTimeout(st.tajmer);
      clearTimeout(st.tajmer2);
      st.el.classList.remove('odlazi');
    } else {
      st = { poeni: o.poeni || 0, el: document.createElement('div') };
      st.el.className = 'obav';
      box.appendChild(st.el);
      aktivnaObav.set(kljuc, st);
      while (box.children.length > 2) {
        const prvi = box.firstElementChild;
        for (const [k, v] of aktivnaObav) if (v.el === prvi) { clearTimeout(v.tajmer); clearTimeout(v.tajmer2); aktivnaObav.delete(k); }
        prvi.remove();
      }
    }
    if (o.tip === 'dolazak') {
      st.el.classList.add('roze');
      st.el.innerHTML = `${avatarHtml(o.ime, o.avatar)}<span>🔥 ${esc(o.ime)} · ${o.dani}. dan zaredom!</span>`;
    } else if (o.tip === 'titula') {
      st.el.classList.add('zlatna');
      st.el.innerHTML = `${avatarHtml(o.ime, o.avatar)}<span>${esc(o.ime)} postaje <b>${esc(o.titula)}</b>!</span>`;
      konfete(2500);
    } else if (o.tip === 'dzoker') {
      st.el.innerHTML = `${avatarHtml(o.ime, o.avatar)}<span>🃏 ${esc(o.ime)} igra na DŽOKER – duplo!</span>`;
    } else if (o.tip === 'gradovi') {
      st.el.classList.add('zlatna');
      st.el.innerHTML = `<span>🗺️ Najviše vas je iz: ${o.lista.map((g) => `<b>${esc(g.grad)}</b> ${g.broj}`).join(' · ')}</span>`;
    } else if (o.tip === 'tapSvi') {
      st.el.classList.add('zlatna');
      st.el.innerHTML = `<span>👆 ${o.cilj} tapkanja! Sledeće pitanje DUPLO za sve!</span>`;
    } else if (o.tip === 'duel') {
      st.el.classList.add('zlatna');
      st.el.innerHTML = `${avatarHtml(o.ime, o.avatar)}<span>⚔️ ${esc(o.ime)} dobija duel!</span><b>+${o.poeni}</b>`;
    } else if (o.tip === 'pracenje') {
      st.el.classList.add('roze');
      st.el.innerHTML = `${avatarHtml(o.ime, o.avatar)}<span>💖 ${esc(o.ime)} te prati · hvala!</span>`;
    } else if (o.tip === 'podrzavalac') {
      st.el.classList.add('zlatna');
      st.el.innerHTML = `${avatarHtml(o.ime, o.avatar)}<span>⭐ ${esc(o.ime)} · podržavalac večeri!</span>`;
      konfete(2500);
    } else if (o.tip === 'tim') {
      st.el.innerHTML = `${avatarHtml(o.ime, o.avatar)}<span>${esc(o.ime)} igra za tim <b>${esc(o.timIme)}</b></span>`;
    } else {
      const opis = o.tip === 'pogodio' ? '🎯 pogodio prvi!' : `🔥 niz od ${o.niz} tačnih!`;
      st.el.innerHTML = `${avatarHtml(o.ime, o.avatar)}<span>${esc(o.ime)} · ${opis}</span><b>+${st.poeni}</b>`;
    }
    st.tajmer = setTimeout(() => {
      st.el.classList.add('odlazi');
      st.tajmer2 = setTimeout(() => { st.el.remove(); aktivnaObav.delete(kljuc); }, 500);
    }, o.tip === 'tim' || o.tip === 'pracenje' ? 4000 : o.tip === 'podrzavalac' || o.tip === 'gradovi' ? 8000 : 5000);
    if (o.tip !== 'tim' && o.tip !== 'pracenje') zvuk(o.tip === 'pogodio' ? 'ding' : 'niz');
  }

  // ---------------------------------------------------------------- govor, balon i kljun
  const red = [];
  let trenutniGovor = null;
  let trenutniPrekid = null;
  let audioCtx = null;
  let analizator = null;
  let nivo = 0;
  let govoriDo = 0;
  let sakrijBalon = null;

  function prilagodiTekst() {
    const el = $('balonTekst');
    const kutija = $('balon');
    let v = 36;
    el.style.fontSize = `${v}px`;
    while (v > 20 && el.scrollHeight > kutija.clientHeight - 40) { v -= 2; el.style.fontSize = `${v}px`; }
  }

  function prikaziBalon(tekst) {
    clearTimeout(sakrijBalon);
    $('balonTekst').textContent = tekst;
    $('balon').classList.remove('skriven');
    prilagodiTekst();
  }

  // brojači za proveru (window.__kvizDebug() u konzoli)
  const debug = { primljeno: 0, odsvirano: 0 };
  window.__kvizDebug = () => ({ ...debug, uRedu: red.length });

  function dodajGovor(g) {
    debug.primljeno++;
    // novo pitanje/rezultat: Sova odmah prekida staru rečenicu i čita novo
    if (g.prekini) {
      // zahvalnice za poklone se nikad ne gube: ponove se odmah posle pitanja
      const zahvalnice = red.filter((x) => x.prioritet === 'zahvalnica');
      const prekinuta = trenutniGovor?.prioritet === 'zahvalnica' ? trenutniGovor : null;
      red.length = 0;
      if (trenutniGovor && trenutniPrekid) trenutniPrekid();
      red.push(g);
      if (prekinuta) red.push(prekinuta);
      red.push(...zahvalnice);
      if (!trenutniGovor) sledeciGovor();
      return;
    }
    // nova važna rečenica izbacuje nevažne koje još čekaju, da Sova ne kasni za ekranom
    if (g.prioritet !== 'nizak') {
      for (let i = red.length - 1; i >= 0; i--) if (red[i].prioritet === 'nizak') red.splice(i, 1);
    }
    red.push(g);
    if (!trenutniGovor) sledeciGovor();
  }

  function zavrsiGovor() {
    trenutniGovor = null;
    $('sova').classList.remove('prica');
    sakrijBalon = setTimeout(() => $('balon').classList.add('skriven'), 7000);
    setTimeout(sledeciGovor, 350);
  }

  function pripremiAudio() {
    if (audioCtx) return;
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      analizator = audioCtx.createAnalyser();
      analizator.fftSize = 512;
      analizator.connect(audioCtx.destination);
    } catch { audioCtx = null; }
  }

  function sledeciGovor() {
    if (trenutniGovor || !red.length) return;
    const g = red.shift();
    trenutniGovor = g;
    prikaziBalon(g.tekst);
    $('sova').classList.add('prica');

    if (!g.audio || !ZVUK) {
      // bez zvuka: kljun se pomera onoliko koliko bi trajao govor
      govoriDo = performance.now() + g.trajanje * 1000;
      let gotovoBez = false;
      const krajBez = () => { if (!gotovoBez) { gotovoBez = true; clearTimeout(tBez); trenutniPrekid = null; govoriDo = 0; zavrsiGovor(); } };
      const tBez = setTimeout(krajBez, g.trajanje * 1000);
      trenutniPrekid = krajBez;
      return;
    }
    pripremiAudio();
    const audio = new Audio(`data:${g.vrsta || 'audio/mpeg'};base64,${g.audio}`);
    audio.volume = domacinGovori ? 0.25 : 1;
    trenutniAudio = audio;
    let gotovo = false;
    let osigurac = null;
    const kraj = () => {
      if (gotovo) return;
      gotovo = true;
      clearTimeout(osigurac);
      trenutniPrekid = null;
      try { audio.pause(); } catch { /* već stao */ }
      govoriDo = 0;
      zavrsiGovor();
    };
    trenutniPrekid = kraj;
    audio.addEventListener('playing', () => { debug.odsvirano++; });
    audio.addEventListener('ended', kraj);
    audio.addEventListener('error', kraj);
    osigurac = setTimeout(kraj, (g.trajanje + 4) * 1000); // osigurač
    if (audioCtx && analizator) {
      try { audioCtx.createMediaElementSource(audio).connect(analizator); } catch { /* bez analize */ }
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    }
    govoriDo = performance.now() + g.trajanje * 1000;
    audio.play().catch(() => {
      $('zvukDugme').style.display = 'block';
      kraj();
    });
  }

  $('zvukDugme').addEventListener('click', () => {
    pripremiAudio();
    audioCtx?.resume();
    $('zvukDugme').style.display = 'none';
  });

  // animacija kljuna, treptanje
  const buf = new Uint8Array(512);
  function animiraj() {
    requestAnimationFrame(animiraj);
    let cilj = 0;
    if (trenutniGovor) {
      if (analizator && trenutniGovor.audio && ZVUK) {
        analizator.getByteTimeDomainData(buf);
        let suma = 0;
        for (let i = 0; i < buf.length; i++) { const x = (buf[i] - 128) / 128; suma += x * x; }
        cilj = Math.min(1, Math.sqrt(suma / buf.length) * 6);
      } else if (performance.now() < govoriDo) {
        const t = performance.now() / 1000;
        cilj = 0.35 + 0.35 * Math.abs(Math.sin(t * 11)) * (0.6 + 0.4 * Math.sin(t * 3.1));
      }
    }
    nivo += (cilj - nivo) * 0.35;
    const k = $('kljunDonji');
    k.setAttribute('transform', `translate(0 ${(nivo * 16).toFixed(1)}) translate(235 304) scale(1 ${(1 + nivo * 1.4).toFixed(2)}) translate(-235 -304)`);
    const o = nivo * 6;
    $('obrvaL').setAttribute('transform', `translate(0 ${(-o).toFixed(1)})`);
    $('obrvaD').setAttribute('transform', `translate(0 ${(-o).toFixed(1)})`);
  }
  requestAnimationFrame(animiraj);

  function trepni() {
    const kapci = document.querySelectorAll('#sovaKapci ellipse');
    kapci.forEach((e) => e.setAttribute('ry', '54'));
    setTimeout(() => kapci.forEach((e) => e.setAttribute('ry', '0')), 130);
    setTimeout(trepni, 2500 + Math.random() * 4000);
  }
  setTimeout(trepni, 2000);

  // ---------------------------------------------------------------- veza sa programom
  let ws = null;
  let vezaTajmer = null;
  // ---------------------------------------------------------------- muzika u pozadini
  // Tiho, ispod Sove. Dok Sova priča, muzika se još utiša (da se Sova jasno čuje).
  const muz = { podesavanja: null, audio: null, red: [], sledeca: 0, yt: null, ytLink: '', ytSpreman: false };
  function ytId(link) {
    try {
      const u = new URL(link);
      const lista = u.searchParams.get('list');
      let video = u.searchParams.get('v');
      if (u.hostname.endsWith('youtu.be')) video = u.pathname.slice(1);
      if (!video && u.pathname.startsWith('/live/')) video = u.pathname.split('/')[2];
      return { video, lista };
    } catch { return {}; }
  }
  function zeljenaJacina() {
    const p = muz.podesavanja;
    if (!p?.ukljucena || !ZVUK) return 0;
    const j = Math.max(0, Math.min(100, Number(p.jacina) || 0));
    return trenutniGovor ? j * 0.45 : j;
  }
  function sledecaPesma() {
    const p = muz.podesavanja;
    if (!p?.pesme?.length) return;
    if (!muz.red.length) muz.red = [...p.pesme].sort(() => Math.random() - 0.5);
    const pesma = muz.red.shift();
    if (!muz.audio) {
      muz.audio = new Audio();
      muz.audio.addEventListener('ended', sledecaPesma);
      muz.audio.addEventListener('error', () => setTimeout(sledecaPesma, 1500));
    }
    muz.audio.src = `/muzika/${encodeURIComponent(pesma)}`;
    muz.audio.volume = zeljenaJacina() / 100;
    muz.audio.play().catch(() => { $('zvukDugme').style.display = 'block'; });
  }
  function ugasiFajlove() { if (muz.audio) { muz.audio.pause(); muz.audio.removeAttribute('src'); } }
  function ugasiYoutube() {
    try { muz.yt?.destroy(); } catch { /* nema */ }
    muz.yt = null; muz.ytLink = ''; muz.ytSpreman = false;
    $('muzikaYt')?.remove();
  }
  function pokreniYoutube(link) {
    ugasiYoutube();
    muz.ytLink = link;
    const { video, lista } = ytId(link);
    if (!video && !lista) return;
    const div = document.createElement('div');
    div.id = 'muzikaYt';
    div.style.cssText = 'position:absolute;left:-9999px;top:0;width:200px;height:200px;';
    const unutra = document.createElement('div');
    unutra.id = 'muzikaYtPlejer';
    div.appendChild(unutra);
    document.body.appendChild(div);
    const napravi = () => {
      muz.yt = new YT.Player('muzikaYtPlejer', {
        width: 200, height: 200,
        videoId: video || undefined,
        playerVars: { autoplay: 1, loop: 1, controls: 0, ...(lista ? { listType: 'playlist', list: lista } : { playlist: video }) },
        events: {
          onReady: (e) => { muz.ytSpreman = true; e.target.setVolume(zeljenaJacina()); e.target.playVideo(); },
          onError: () => { setTimeout(() => { try { muz.yt?.nextVideo(); } catch { /* */ } }, 2000); },
        },
      });
    };
    if (window.YT?.Player) napravi();
    else {
      window.onYouTubeIframeAPIReady = napravi;
      if (!document.getElementById('ytApi')) {
        const sk = document.createElement('script');
        sk.id = 'ytApi'; sk.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(sk);
      }
    }
  }
  function podesiMuziku(p) {
    const pre = muz.podesavanja;
    muz.podesavanja = p;
    const youtube = p.ukljucena && p.youtube ? p.youtube : '';
    if (youtube) {
      ugasiFajlove();
      if (youtube !== muz.ytLink) pokreniYoutube(youtube);
      else if (pre && p.sledeca !== pre.sledeca && muz.ytSpreman) { try { muz.yt.nextVideo(); } catch { /* */ } }
      return;
    }
    if (muz.ytLink) ugasiYoutube();
    if (!p.ukljucena || !p.pesme?.length || !ZVUK) { ugasiFajlove(); return; }
    const preskoci = pre && p.sledeca !== pre.sledeca;
    if (preskoci || !muz.audio || !muz.audio.getAttribute('src') || (muz.audio.paused && !muz.audio.ended)) {
      if (preskoci || !muz.audio?.getAttribute('src')) sledecaPesma();
      else muz.audio.play().catch(() => {});
    }
  }
  // jačina se prati stalno (utišavanje dok Sova priča)
  setInterval(() => {
    const j = zeljenaJacina();
    if (muz.audio && muz.audio.getAttribute('src')) muz.audio.volume = Math.min(1, j / 100);
    if (muz.ytSpreman) { try { muz.yt.setVolume(Math.round(j)); } catch { /* */ } }
  }, 250);
  window.__muzika = muz;

  function povezi() {
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => { clearTimeout(vezaTajmer); $('veza').style.display = 'none'; };
    ws.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.tip === 'stanje') {
        stanje = m.stanje;
        serverInfo = m.server || {};
        primljeno = performance.now();
        if (m.server?.muzika) podesiMuziku(m.server.muzika);
        crtaj();
      } else if (m.tip === 'govor') {
        dodajGovor(m);
      } else if (m.tip === 'domacinGlas') {
        // domaćin priča u mikrofon – Sova se utiša (ne prekida se)
        domacinGovori = Boolean(m.v);
        if (trenutniAudio) trenutniAudio.volume = domacinGovori ? 0.25 : 1;
      } else if (m.tip === 'tisina') {
        red.length = 0;
        if (trenutniGovor && trenutniPrekid) trenutniPrekid();
        $('balon').classList.add('skriven');
      } else if (m.tip === 'zvuk') {
        zvuk(m.vrsta);
      } else if (m.tip === 'obavestenje') {
        obavestenje(m.obavestenje || {});
      }
    };
    ws.onclose = () => {
      clearTimeout(vezaTajmer);
      vezaTajmer = setTimeout(() => { $('veza').style.display = 'block'; }, 3000);
      setTimeout(povezi, 1500);
    };
  }
  povezi();
  setInterval(() => crtaj(), 3000); // naizmenični prikaz u poklon traci
})();
