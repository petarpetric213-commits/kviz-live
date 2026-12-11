# KVIZ VEČE – uputstvo korak po korak

Program vodi kviz na TikTok LIVE-u:
- Profesor Sova čita pitanja naglas.
- Gledaoci odgovaraju u komentarima.
- Tabela se sama računa.
- Tapkanje i pokloni donose bonus poene.

Sve radi na tvom računaru i **besplatno je**: glas je besplatni Microsoft Edge glas, a Azure ti ne treba osim kao rezerva.

---

## 1. Šta treba instalirati (jednom)

| Program | Zašto | Gde |
|---|---|---|
| **Node.js (LTS)** | pokreće kviz | https://nodejs.org → zeleno dugme „LTS“ → Next, Next… Finish |
| **OBS Studio** | šalje sliku i zvuk kviza na TikTok | https://obsproject.com → Windows |
| **Claude desktop** (preporuka) | da Claude iz ovog chata može da ti pomogne direktno na računaru | https://claude.ai/download |

## 2. Preuzimanje kviza na računar

1. Uloguj se na GitHub u browseru.
2. Otvori repozitorijum **kviz-live**.
3. Klikni zeleno dugme **Code**, pa **Download ZIP**.
4. Raspakuj ZIP na primer u `C:\kviz-live`. Folder treba da sadrži `POKRENI.bat`, `INSTALIRAJ.bat` i ostale fajlove.
5. Dva puta klikni na **`INSTALIRAJ.bat`**. Sačekaj da piše **GOTOVO**.

> Ako Windows kaže „Windows protected your PC“: klikni **More info → Run anyway**. To su naši fajlovi.

## 3. Podešavanja

Dva puta klikni **`PODESAVANJA.bat`** i otvoriće se Notepad. Najbitnije:

```
TIKTOK_KORISNIK=balkanclipper     ← tvoje TikTok korisničko ime, bez @
```

Sačuvaj (Ctrl+S) i zatvori. Ostalo već stoji kako smo se dogovorili:

| Podešavanje | Sada | Šta znači |
|---|---|---|
| `VREME_ZA_ODGOVOR` | 15 | sekundi za odgovor |
| `PAUZA_POSLE_ODGOVORA` | 12 | koliko dugo stoji tačan odgovor (vreme za tapkanje i poklone) |
| `PITANJA_PO_RUNDI` | 7 | pitanja u jednoj rundi |
| `PAUZA_POSLE_RUNDE` | 20 | pauza sa pobednikom runde |
| `POENI_ZA_PRVOG` / `POENI_KORAK` | 50 / 5 | prvi tačan 50, drugi 45, treći 40… |
| `POENI_MINIMUM` | 10 | ni jedan tačan odgovor ne donosi manje od 10 |
| `TAPKANJA_ZA_POEN` | 50 | 50 tapkanja = +1 poen |
| `CILJ_COINA` | 500 | kad gledaoci zajedno pošalju 500 coina, sledeće pitanje vredi 3× (0 = isključeno) |
| `POENA_PO_COINU` | 10 | 1 coin = 10 poena (Ruža = +10), odmah, i bez tačnog odgovora |
| `MAKS_POENA_PO_POKLONU` | 0 | najviše poena za jedan poklon (0 = bez ograničenja) |
| `POENA_ZA_DELJENJE` | 5 | poena kad neko podeli (share) live (0 = isključeno) |
| `DELJENJE_RAZMAK` | 60 | ista osoba dobija poene za deljenje najviše jednom u 60 sekundi (da ne bi spamovali) |
| `GLAS_BRZINA` | +0% | brže priča: `+10%`, sporije: `-10%` |

Sva ova pravila se vide i na ekranu (donja traka i tabla), pa gledaoci znaju koliko šta vredi.

**Lakše:** sva vremena i poene menjaš i **uživo, sa kontrolne table**, u kartici **⚙️ Podešavanja**: upišeš broj i klikneš **Sačuvaj**.
- Vreme važi od sledećeg pitanja, a poeni odmah.
- Sve se pamti i za sledeći live.
- Ekran sam pokazuje gledaocima nova pravila.

Samo TikTok ime, glas i Azure ključ menjaš u ovom fajlu. Posle toga ugasi program i ponovo pokreni `POKRENI.bat`.

## 4. Pokretanje i proba (bez TikTok-a)

1. Dva puta klikni **`POKRENI.bat`**. Otvoriće se crni prozor (ne zatvaraj ga) i **kontrolna tabla** u browseru (`http://localhost:3000/kontrola.html`).
2. Na kontrolnoj tabli klikni **🤖 Uključi probne igrače**, pa **▶ Pokreni kviz**.
3. Probni igrači sami odgovaraju, tapkaju i šalju poklone, pa vidiš kako sve izgleda.
4. Pre pravog live-a: **Isključi probne igrače**, pa **Obriši poene**.

## 5. OBS – slika i zvuk kviza

1. Otvori OBS. Ako pita za čarobnjaka (Auto-Configuration Wizard), izaberi „Optimize for streaming“.
2. Podesi vertikalan ekran: **Settings → Video**:
   - Base (Canvas) Resolution: **1080x1920**
   - Output (Scaled) Resolution: **1080x1920**
   - FPS: **30**
3. Dodaj kviz: u delu **Sources** klikni **+** → **Browser**, nazovi ga „Kviz“. Upiši:
   - URL: `http://localhost:3000/ekran.html`
   - Width: **1080**, Height: **1920**
   - ✅ **Control audio via OBS** (da bi se Sova čula na live-u)
   - ✅ **Refresh browser when scene becomes active**
4. Klikni OK. Kviz treba da popuni ceo ekran.
5. U **Audio Mixer**-u treba da se vidi „Kviz“ i da poskakuje kad Sova priča. Mikrofon (Mic/Aux) slobodno isključi ikonicom zvučnika: ne treba ti.

> ⚠️ Ekran (`ekran.html`) otvori **samo u OBS-u**. Ako ga otvoriš i u browseru, Sova se čuje duplo. Kontrolna tabla ima svoj pregled bez zvuka, njega slobodno gledaj.

## 6. Kako ide na TikTok – dve mogućnosti

### A) Stream key (najbolje, ako ga TikTok ponudi tvom nalogu)
1. Na tiktok.com (ili u LIVE Studio/LIVE Center) potraži **LIVE → Stream key / Server URL**.
2. U OBS-u: **Settings → Stream** → Service: **Custom**. Server = Server URL, Stream Key = ključ.
3. Klikni **Start Streaming**, pa na TikTok-u pokreni LIVE.

### B) Bez stream key-a: TikTok LIVE Studio
1. Instaliraj **TikTok LIVE Studio** sa tiktok.com/studio i uloguj se.
2. U OBS-u klikni **Start Virtual Camera**.
3. U LIVE Studio dodaj izvor **Camera → OBS Virtual Camera** i postavi vertikalni (portrait) raspored.
4. Zvuk: u LIVE Studio dodaj zvuk aplikacije ili računara („Desktop/Application audio“), da se Sova čuje.

Ovo ćemo zajedno proveriti i namestiti ujutru, zavisno od toga šta tvoj nalog nudi.

## 7. Tokom live-a

- **Kontrolna tabla** je samo za tebe. Tu vidiš:
  - tačan odgovor unapred,
  - status TikTok veze (mora da piše **povezano na @…**),
  - broj gledalaca i tabelu.
- Dugmad:
  - **Pauza / Nastavi**: zaustavlja sat (npr. kad ti treba minut).
  - **Dalje odmah**: odmah prelazi na sledeći deo (zatvara pitanje ili preskače čekanje).
  - **Zameni pitanje**: izbacuje loše ili preteško pitanje i postavlja drugo, bez bodovanja.
  - **Obriši poene**: nula za sve, kviz ide dalje.
  - **Novi kviz od početka**: sve se resetuje i čeka „Pokreni kviz“.
  - **Ponovo sva pitanja**: program pamti koja su pitanja bila, pa ih ne ponavlja ni na sledećem live-u. Ovo ga „zaboravlja“.
- **Sova da kaže nešto**: upišeš tekst (npr. „Pozdrav za sve iz Niša!“) i Sova ga izgovori.
- Ako TikTok veza pukne, program se sam ponovo povezuje. Kviz za to vreme normalno radi.
- Pitanja ima **505**. To je oko **6 sati** live-a bez ponavljanja.
- Rezultati svake runde se čuvaju u folderu `podaci` (`rezultati-DATUM.json`).

### Pravila za gledaoce (ovo Sova sama objašnjava)
- Odgovor se piše u komentar: **A**, **B** ili **C** (može i ceo odgovor, npr. „Sena“).
- Važi samo **prvi** odgovor svake osobe na jedno pitanje.
- Prvi tačan dobija 50, drugi 45, treći 40… najmanje 5. Netačan donosi 0.
- **1 coin iz poklona = 10 poena** (odmah, i bez tačnog odgovora; Sova pročita ko je poslao i zahvali se, a poklon se vidi velikim slovima pri vrhu ekrana), **50 tapkanja = +1 poen**, **deljenje live-a = +5 poena** (jednom u minuti po osobi). Ovo važi stalno, a posebno se ističe dok stoji tačan odgovor.
- Na tabeli i obaveštenjima se vidi **TikTok ime (nadimak)** svakog gledaoca. Prva tri imaju medalje 🥇🥈🥉.

## 8. Glas – Edge (besplatno) i Azure (rezerva)

- Podrazumevano je `GLAS=edge`: besplatno, bez naloga.
- Ako Edge glas nekad prestane da radi (u crnom prozoru piše `[GLAS] Nije uspelo`), upiši Azure ključ. Program će ga **sam** koristiti kao rezervu:
  1. Na https://portal.azure.com napravi besplatan nalog (traži karticu samo radi provere).
  2. **Create a resource → Speech** → Pricing tier **Free F0**, Region **West Europe**.
  3. Otvori resurs → **Keys and Endpoint** → kopiraj **KEY 1**.
  4. U `podesavanja.env` upiši `AZURE_KLJUC=tvoj_ključ` i `AZURE_REGION=westeurope`.
- Free F0 = 500.000 znakova mesečno besplatno. To je otprilike 25–30 sati kviza.
- **Ključ nikome ne šalji, ni u chat.** Upiši ga samo u `podesavanja.env` (taj fajl se nigde ne šalje).

## 9. Dodavanje svojih pitanja

Pitanja su u folderu `pitanja`. Svaki fajl je jedna kategorija:

```json
{
  "kategorija": "Moja kategorija",
  "pitanja": [
    { "p": "Koji je glavni grad Srbije?", "o": ["Beograd", "Niš", "Novi Sad"], "t": 0 }
  ]
}
```

- `p` = pitanje (najviše 110 znakova).
- `o` = tačno 3 odgovora (svaki najviše 28 znakova).
- `t` = koji je tačan: 0 = prvi, 1 = drugi, 2 = treći.
- Redosled odgovora se svaki put meša sam, pa tačan ne mora da bude uvek prvi.
- Neispravno pitanje se preskače, a kontrolna tabla javlja da postoji greška.

## 10. Kad nešto ne radi

| Problem | Rešenje |
|---|---|
| `Node.js NIJE instaliran` | instaliraj Node LTS (korak 1), restartuj računar, ponovo INSTALIRAJ.bat |
| `Port 3000 je zauzet` | program je već otvoren u drugom crnom prozoru: zatvori ga |
| TikTok: `trenutno nije uživo` | normalno je dok ne pokreneš LIVE; program sam pokušava ponovo |
| TikTok: `isključeno (nema TIKTOK_KORISNIK)` | upiši korisničko ime u podesavanja.env (korak 3) |
| U OBS-u nema zvuka | Browser source → ✅ Control audio via OBS; u Audio Mixer-u „Kviz“ nije utišan |
| Na ekranu piše „Nema veze sa programom“ | crni prozor programa je zatvoren: pokreni POKRENI.bat |
| U browseru dugme „Klikni za zvuk“ | to je samo browser; u OBS-u se ne pojavljuje |
| Sova ćuti, a tekst se vidi | glas ne radi: pogledaj poruku `[GLAS]` u crnom prozoru, upiši Azure ključ |

## 11. Claude na tvom računaru

Da Claude iz ovog chata može da radi direktno na tvom računaru:
1. Instaliraj **Claude desktop** (https://claude.ai/download) i uloguj se istim nalogom.
2. U aplikaciji: **Settings → Claude Code → Remote Control**. Dodaj folder `C:\kviz-live`.
3. Javi se u chat. Claude traži dozvolu za taj folder, a ti potvrdiš.
