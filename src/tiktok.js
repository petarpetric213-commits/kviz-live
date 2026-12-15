// Veza sa TikTok LIVE-om: komentari, tapkanja (lajkovi) i pokloni.
// Pretvara TikTok podatke u jednostavan oblik: { kljuc, ime, avatar }.
import { EventEmitter } from 'node:events';
import { TikTokLiveConnection, WebcastEvent, ControlEvent, UserOfflineError } from 'tiktok-live-connector';

export function korisnikIz(user) {
  if (!user) return null;
  const kljuc = user.uniqueId || user.displayId || user.userId || user.id;
  if (!kljuc) return null;
  const avatar = user.profilePicture?.url?.[0]
    || user.profilePicture?.urls?.[0]
    || user.avatarThumb?.urlList?.[0]
    || user.avatarThumb?.url?.[0]
    || null;
  return { kljuc: String(kljuc), ime: user.nickname || String(kljuc), avatar };
}

export function komentarIz(data) {
  return String(data?.comment ?? data?.content ?? '');
}

export function brojTapkanjaIz(data) {
  return Number(data?.likeCount ?? data?.count ?? 0) || 0;
}

/**
 * Vraća { ime, coins, gotovo } za poklon.
 * gotovo=false znači da je niz (combo) još u toku – takav događaj se preskače,
 * a broji se tek kad niz završi (repeatEnd), sa konačnim brojem ponavljanja.
 */
// najčešći TikTok pokloni na srpskom (ostali ostaju kako ih TikTok šalje)
const PREVOD_POKLONA = {
  rose: 'Ruža', 'finger heart': 'Srce', 'heart me': 'Srce', 'ice cream cone': 'Sladoled', doughnut: 'Krofna',
  perfume: 'Parfem', hat: 'Šešir', 'hand hearts': 'Srce rukama', 'heart': 'Srce', 'love you': 'Volim te',
  lion: 'Lav', universe: 'Univerzum', galaxy: 'Galaksija', 'sports car': 'Sportski auto', 'corgi': 'Kuca',
  'cap': 'Kapa', 'sunglasses': 'Naočare', 'coffee': 'Kafa', 'cake': 'Torta', 'balloon': 'Balon',
  'mirror': 'Ogledalo', 'butterfly': 'Leptir', 'swan': 'Labud', 'train': 'Voz', 'rocket': 'Raketa',
};

export function poklonIz(data) {
  const g = data?.giftDetails || data?.gift || data?.extendedGiftInfo || {};
  const tip = Number(g.giftType ?? g.type ?? 0);
  const cena = Number(g.diamondCount ?? data?.extendedGiftInfo?.diamond_count ?? 0) || 0;
  const kolicina = Math.max(1, Number(data?.repeatCount ?? 1) || 1);
  const engleski = g.giftName || g.name || data?.extendedGiftInfo?.name || 'poklon';
  const ime = PREVOD_POKLONA[String(engleski).toLowerCase()] || engleski;
  const gotovo = !(tip === 1 && !data?.repeatEnd);
  return { ime, coins: cena * kolicina, gotovo };
}

export class TikTok extends EventEmitter {
  constructor(korisnickoIme) {
    super();
    this.korisnickoIme = korisnickoIme;
    this.status = korisnickoIme ? 'nije povezano' : 'isključeno (nema TIKTOK_KORISNIK)';
    this.veza = null;
    this.zaustavljeno = false;
    this.pokusaj = 0;
  }

  /** Menja TikTok ime uživo i odmah pokušava da se poveže. */
  async promeniIme(korisnickoIme) {
    if (this.veza || this.ponovo) {
      this.zaustavljeno = true;
      clearTimeout(this.ponovo);
      this.ponovo = null;
      const stara = this.veza;
      this.veza = null;
      stara?.removeAllListeners();
      try { await stara?.disconnect(); } catch { /* ignore */ }
    }
    this.korisnickoIme = korisnickoIme;
    this.pokusaj = 0;
    if (!korisnickoIme) return this._postaviStatus('isključeno (nema TIKTOK_KORISNIK)');
    this._postaviStatus('nije povezano');
    return this.pokreni();
  }

  _postaviStatus(s) {
    this.status = s;
    this.emit('status', s);
  }

  async pokreni() {
    if (!this.korisnickoIme) return;
    this.zaustavljeno = false;
    await this._povezi();
  }

  async zaustavi() {
    this.zaustavljeno = true;
    clearTimeout(this.ponovo);
    try { await this.veza?.disconnect(); } catch { /* ignore */ }
    this._postaviStatus('zaustavljeno');
  }

  _zakaziPonovo(sekundi, razlog) {
    if (this.zaustavljeno) return;
    clearTimeout(this.ponovo);
    this._postaviStatus(`${razlog} – pokušavam ponovo za ${sekundi} s`);
    this.ponovo = setTimeout(() => this._povezi(), sekundi * 1000);
  }

  async _povezi() {
    if (this.zaustavljeno) return;
    this.pokusaj += 1;
    this._postaviStatus(`povezujem se na @${this.korisnickoIme}…`);

    if (this.veza) {
      const stara = this.veza;
      this.veza = null;
      stara.removeAllListeners();
      try { await stara.disconnect(); } catch { /* ignore */ }
    }
    const veza = new TikTokLiveConnection(this.korisnickoIme, { enableExtendedGiftInfo: true });
    this.veza = veza;

    veza.on(WebcastEvent.CHAT, (data) => {
      const k = korisnikIz(data.user);
      if (k) {
        // moderator tvog live-a (značka moderatora) – sme da koristi !preskoci, !pauza…
        k.mod = Boolean(data.userIdentity?.isModeratorOfAnchor
          || (data.user?.badgeList || []).some((b) => b?.sceneType === 1 || b?.badgeSceneType === 1));
        this.emit('komentar', k, komentarIz(data));
      }
    });
    veza.on(WebcastEvent.LIKE, (data) => {
      const k = korisnikIz(data.user);
      const n = brojTapkanjaIz(data);
      if (k && n > 0) this.emit('tapkanje', k, n);
    });
    veza.on(WebcastEvent.GIFT, (data) => {
      const k = korisnikIz(data.user);
      const p = poklonIz(data);
      if (k && p.gotovo && p.coins > 0) this.emit('poklon', k, p.ime, p.coins);
    });
    veza.on(WebcastEvent.SHARE, (data) => {
      const k = korisnikIz(data.user);
      if (k) this.emit('deljenje', k);
    });
    veza.on(WebcastEvent.MEMBER, (data) => {
      const k = korisnikIz(data.user);
      if (k) this.emit('ulazak', k);
    });
    veza.on(WebcastEvent.FOLLOW, (data) => {
      const k = korisnikIz(data.user);
      if (k) this.emit('pracenje', k);
    });
    veza.on(WebcastEvent.ROOM_USER, (data) => {
      const n = Number(data?.viewerCount ?? data?.total ?? data?.totalUser ?? 0);
      if (n) this.emit('gledaoci', n);
    });
    veza.on(WebcastEvent.STREAM_END, () => {
      this.emit('krajLiva');
      this._zakaziPonovo(60, 'live je završen');
    });
    veza.on(ControlEvent.DISCONNECTED, () => {
      if (this.veza === veza) this._zakaziPonovo(10, 'veza je prekinuta');
    });
    veza.on(ControlEvent.ERROR, (e) => {
      const opis = `${e?.info || ''} ${e?.exception?.message || ''}`.trim();
      if (/isn't online|offline|not live/i.test(opis)) return; // normalno dok live nije pokrenut
      console.error('[TIKTOK] Greška:', opis);
    });

    try {
      await veza.connect();
      if (this.veza !== veza) { try { await veza.disconnect(); } catch { /* ignore */ } return; } // ime je u međuvremenu promenjeno
      this.pokusaj = 0;
      this._postaviStatus(`povezano na @${this.korisnickoIme}`);
      this.emit('povezano');
    } catch (e) {
      if (this.veza !== veza) return; // stari pokušaj (ime je promenjeno)
      const poruka = String(e?.message || e);
      const offline = e instanceof UserOfflineError || /offline|not live|isn't online|LIVE has ended/i.test(poruka);
      if (offline) {
        this.emit('nijeUzivo');
        this._zakaziPonovo(20, `@${this.korisnickoIme} trenutno nije uživo`);
      } else {
        const greske = e?.requestErrs || e?.config?.requestErrs || e?.errors || [];
        const detalji = greske.map((x) => `${x?.message || x}${x?.exception?.message ? ` (${x.exception.message})` : ''}`);
        console.error('[TIKTOK] Povezivanje nije uspelo:', poruka);
        for (const d of detalji) console.error('[TIKTOK]   -', d);
        if (/Room ID/i.test(poruka)) {
          console.error('[TIKTOK] TikTok ne prikazuje live sobu za ovaj nalog. Proveri: da li je live upaljen,');
          console.error('[TIKTOK] da li se live vidi na tiktok.com/@' + this.korisnickoIme + '/live u browseru (bez logovanja),');
          console.error('[TIKTOK] i da li je live ograničen ("LIVE visibility restricted").');
        }
        this._zakaziPonovo(Math.min(60, 10 * this.pokusaj), 'povezivanje nije uspelo');
      }
    }
  }
}
