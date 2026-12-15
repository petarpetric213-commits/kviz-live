# KVIZ VEČE – uputstvo korak po korak

Program vodi kviz na TikTok LIVE-u:
- Profesor Sova čita pitanja naglas.
- Gledaoci odgovaraju u komentarima.
- Tabela se sama računa.
- Poeni se dobijaju **samo za tačne odgovore** i za tapkanje (20 tapkanja = 1 poen, najviše 25 poena po rundi). Pokloni i deljenje ne donose poene – tako traže pravila TikTok-a.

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
| `PAUZA_POSLE_ODGOVORA` | 12 | koliko dugo stoji tačan odgovor |
| `PITANJA_PO_RUNDI` | 7 | pitanja u jednoj rundi |
| `PAUZA_POSLE_RUNDE` | 20 | pauza sa pobednikom runde |
| `POENI_ZA_PRVOG` / `POENI_KORAK` | 50 / 5 | prvi tačan 50, drugi 45, treći 40… |
| `POENI_MINIMUM` | 5 | ni jedan tačan odgovor ne donosi manje od 5 |
| `CILJ_COINA` | 500 | zajednički cilj u coinima – kad se skupi, na ekranu je slavlje i Sova zahvali (bez poena; 0 = isključeno) |
| `GLAS_BRZINA` | +0% | brže priča: `+10%`, sporije: `-10%` |

Pravila se vide i na ekranu (tabla), pa gledaoci znaju koliko šta vredi.

**Lakše:** sva vremena i poene menjaš i **uživo, sa kontrolne table**, u kartici **⚙️ Podešavanja**: upišeš broj i klikneš **Sačuvaj**.
- Vreme važi od sledećeg pitanja, a poeni odmah.
- Sve se pamti i za sledeći live.
- Ekran sam pokazuje gledaocima nova pravila.

Samo TikTok ime, glas i Azure ključ menjaš u ovom fajlu. (Stari redovi `TAPKANJA_ZA_POEN`, `POENA_PO_COINU`, `POENA_ZA_DELJENJE`… ako ih imaš, više ništa ne rade – možeš ih ostaviti.) Posle toga ugasi program i ponovo pokreni `POKRENI.bat`.

## 3a. Novo u ovoj verziji (ukratko)

**🆕 Najnovije – da se ljudi vraćaju i manje posla za tebe:**
- **🔥 Dolasci zaredom**: kad neko dođe i napiše nešto, a bio je i juče, Sova ga pohvali („Marko je tu 5. dan zaredom!“), iskoči obaveštenje, a pored imena na tabeli stoji 🔥5.
- **🏅 Titule** po ukupnim poenima (pamte se zauvek): 📘 Znalac (300), 🎓 Profesor (1.500), 👑 Legenda (5.000). Znak stoji pored imena, a kad neko dobije novu titulu – konfete i Sova čestita.
- **🃏 Džoker** – zaslužuje se znanjem, ne poklonima: posle **3 tačna zaredom** igrač dobija džoker (najviše 2). Napiše **!dzoker** dok traje pitanje, **pre** odgovora, i ako pogodi – **duplo poena**. (Džoker 50/50 nismo stavili jer bi se netačan odgovor video svima na ekranu.)
- **✍️ Pitanja od gledalaca**: gledalac napiše `!pitanje Glavni grad Kanade? Otava / Toronto / Vankuver` (prvi odgovor je tačan). Na kontrolnoj tabli (sekcija „✍️ Pitanja od gledalaca“) klikneš ✅ Odobri – pitanje ulazi u kviz, a na ekranu piše „✍️ Pitanje šalje: Marko“. **Proveri da je tačan odgovor stvarno tačan!**
- **🗺️ Gradovi**: program prepoznaje gradove iz komentara („pozdrav iz Niša“). Na svakih 7 minuta iskoči „Najviše vas je iz: Beograd 12 · Niš 7 · Sarajevo 5“ i Sova to pročita.
- **✂️ Automatsko sečenje klipova**: posle live-a pokreni **ISECI_KLIPOVE.bat** (ili dugme „✂️ Iseci klipove“ na tabli). Program uzme OBS snimak i iseče svaki označeni trenutak u vertikalni klip (20 s pre i 10 s posle) u `podaci\klipovi\iseceni` – spremno za TikTok.
  - **Uslov:** u OBS-u pritisni **„Počni snimanje“** (Start Recording) kad počneš live.
  - Snimci se traže u folderu **Video** (Videos). Ako ti OBS snima negde drugde, upiši u `podesavanja.env`: `OBS_SNIMCI=D:\Snimci` (putanja je u OBS-u: Podešavanja → Izlaz → Putanja snimanja).
  - Koliko pre i posle: `KLIP_PRE=20`, `KLIP_POSLE=10`.
- **📊 Izveštaj sa grafikonom**: dugme 📊 Izveštaj sada pokazuje **grafikon gledalaca** (kad ih je bilo najviše, kad su odlazili), **najteža i najlakša pitanja** i **odakle su ljudi gledali**.

**🆕 Režim domaćina – ti vodiš, Sova pomaže:**
- **🎤 Slušaj moj mikrofon** (kontrolna tabla na računaru, sekcija „🎙️ Režim domaćina“): čim progovoriš, **Sova se utiša**, ne ćaska, a zahvalnice sačeka dok ne završiš rečenicu. Kad ućutiš 1,5 s, Sova je opet normalna. Pregledač će pitati za mikrofon – klikni **Dozvoli**. Ako se Sova utišava i kad ćutiš (mikrofon čuje Sovu iz zvučnika), pomeri **Osetljivost** ulevo ili koristi slušalice. Radi samo na računaru, ne na telefonu.
- **💡 Šta da kažeš sad**: tabla ti stalno pokazuje predloge za taj trenutak (pročitaj pitanje, čestitaj ko je prvi pogodio, proglasi pobednika runde, zahvali podržavaocu, traži tapkanje…).
- Prekidač **„Režim domaćina (ti vodiš)“** (u „Sova i automatika“): Sova čita samo pitanja i rezultate i zahvaljuje – bez viceva, anketa i pozdrava. To ostaje tebi. TikTok mnogo više voli živog domaćina.

**🆕 Tapkanje:**
- **👆 20 tapkanja = 1 poen** (`TAPKANJA_ZA_POEN`), najviše **25 poena po rundi** po igraču (`TAPKANJE_POENA_PO_RUNDI`), da ne pobedi onaj ko samo tapka nego ko zna. Važi samo dok kviz traje.
- **👆 Tapkajte za sve** (`TAPKANJE_ZA_SVE=5000`): roze traka na vrhu ekrana se puni. Kad publika zajedno istapka 5.000 puta, **sledeće pitanje je DUPLO za sve** – konfete, Sova poludi i najavi. Sve se menja uživo u podešavanjima, grupa **„Tapkanje“** (0 = isključeno).
- ⚠ Nagrada za tapkanje je malo rizičnija po pravilima TikTok-a nego „samo tačni odgovori“. Ako dobiješ upozorenje zbog toga, stavi `TAPKANJA_ZA_POEN=0`.

**🆕 Profesionalni live:**
- **📱 Upravljanje sa telefona**: na kontrolnoj tabli (na računaru) gore je QR kod. Telefon mora biti na **istom WiFi-ju**. Skeniraj kod kamerom telefona → otvori se ista kontrolna tabla. Link ima tajni PIN (`KONTROLA_PIN`, program ga sam napravi) – bez PIN-a niko drugi iz mreže ne može da upravlja. Kad prvi put pokreneš, Windows može da pita za **Firewall → klikni „Allow / Dozvoli“** (privatna mreža), inače telefon ne može da se poveže.
- **⏳ Počinjemo uskoro** i **🏁 Kraj live-a** (sekcija **🎬 Scena**): odbrojavanje na ekranu dok se ljudi skupljaju (Sova najavljuje, kviz kreće sam kad istekne). Na kraju Sova se zahvali, a ekran pokaže pobednike, podržavaoca večeri i **kad je sledeći live** (upiši npr. „sutra u 20h“). Kad se TikTok live poveže, odbrojavanje kreće samo (`ODBROJAVANJE_MINUTA`, 0 = isključeno).
- **💬 Komande za gledaoce**: `!poeni` (moji poeni i mesto), `!rang` (top 3), `!pravila`, `!tim`, `!komande`. Sova odgovara glasom (svako najviše jednom u 30 s, da ne bude spama).
- **⚔️ Duel 1 na 1** posle svake runde: dva najbolja iz runde dobiju jedno pitanje – važi samo njihov **prvi** odgovor, pobednik dobija **duple poene**. Ostali **navijaju** pišući **1** ili **2** (vidi se traka navijača). Isključuje se prekidačem „Duel“.
- **🎬 Klipovi**: dugme **📍 Označi ovaj trenutak** (ili moderator napiše `!klip`). Program sam označi velike poklone, nizove, duele i kraj. Sve ide u `podaci\klipovi` sa vremenom od početka live-a – posle u snimku live-a samo premotaš i isečeš klip za TikTok.
- **🛡️ Moderacija**: zabranjene reči (komentar se ignoriše, ime postaje „Igrač“), blokirani gledaoci, i moderatori. Moderatori (tvoji TikTok moderatori i oni koje upišeš) mogu: `!preskoci`, `!pauza`, `!nastavi`, `!klip`, `!blokiraj ime`, `!odblokiraj ime`.
- **🥁 Zvuci**: aplauz, bubanj, ta-da, „uuu…“, boing, vau, fanfare – jedan klik i čuje se na live-u.
- **🏆 Veliko finale** jednom nedeljno (`FINALE_DAN=nedelja`): tog dana **svi poeni duplo**, zlatna traka na ekranu, a Sova ostalim danima najavljuje finale. `FINALE_DAN=` (prazno) isključuje.
- **🎙️ Ime domaćina** dole na tabli kad klikneš **Ja pričam** (`DOMACIN_IME`, `DOMACIN_TITULA`; prazno = tvoje TikTok ime).

**Ranije (runde, nove igre, tvoj glas besplatno):**
- **Runde se smenjuju** (`RUNDE=abc,reci,zabava`): 1. runda klasična **A/B/C**, 2. runda **🔤 Pogodi reč + 🌍 Pogodi državu**, 3. runda **🎉 Zabava**, pa opet ispočetka. Sova na početku svake runde najavi šta sledi. Ako hoćeš stari način, upiši `RUNDE=mesano`.
- **Nove igre u rundi Zabava:**
  - **✅ Tačno ili netačno** – Sova tvrdi nešto („Sova kaže: …“), ljudi pišu **T** ili **N**. Pola puta Sova laže 😄.
  - **🔢 Pogodi broj** – npr. „Koliko je visoka Ajfelova kula?“ Ljudi pišu broj, **5 najbližih** dobija poene.
  - **⚡ Brzi prsti** – reč je odmah cela na ekranu, ko je **prvi prepiše** u komentar, pobeđuje.
  - **😀 Pogodi iz emodžija** – na ekranu su emodžiji (npr. 🐝🍯), ljudi pogađaju reč.
- **⏳ Manje kašnjenje** (`KASNJENJE_STREAMA=5`): TikTok gledaoci vide sliku nekoliko sekundi kasnije. Zato se, kad sat istekne, odgovori primaju još 5 s („brojim poslednje odgovore“). Tako se odgovori ljudi više ne gube. Ako ti ljudi i dalje kasne, povećaj na 7–8 (menja se i uživo na tabli, grupa „Vreme“).
- **😈 Bezobrazna Sova** (prekidač na tabli ili `BEZOBRAZNA_SOVA=da`): šaljive fore tipa „ajde bre“, „majke mi“, „sto mu gromova“, „bruka i sramota“. **Prave psovke nisu ubačene namerno** – TikTok automatski kažnjava psovke u glasu (ograničenja, manji domet), a to ti ne treba.
- **🎤 Tvoj glas besplatno** – vidi poglavlje 8b.

- **⭐ Podržavalac večeri**: ko pošalje najviše poklona te večeri, njegova slika i ime stoje gore u traci (gde ih TikTok dugmad ne pokrivaju). Kad se promeni prvo mesto, Sova mu zahvali i padnu konfete. Ne donosi poene – samo zahvalnica (po pravilima TikTok-a).
- **💖 Hvala za praćenje**: kad neko zaprati, na ekranu iskoči „💖 Ime te prati · hvala!“, a gore u traci piše koliko je novih pratilaca večeras. Sova zahvali (više ljudi odjednom u jednoj rečenici, da ne priča stalno). Prekidač „Hvala za praćenje“ na tabli; dugme „💖 Neko je zapratio“ za probu.
- **🦉 Sova pravi ludorije**: kad neko **zaprati** – Sova zaigra (ples i mahanje krilima). Kad stigne **poklon** – skoči uvis i zavrti se, oči se vrte. Za **veliki poklon** (99+ coina) – **disko ludilo** (šareno, triput se zavrti). Na **tapkanje** – poskakuje, okrene se ili se zbuni, a lete srca. Probaj dugmićima „💖 Neko je zapratio“, „🎁 poklon“ i „👆 Tapkanje“ na tabli.
- **🎵 Muzika u pozadini** (podrazumevano isključena): tiho, ispod Sove. Dok Sova priča, muzika se sama još utiša. Dve mogućnosti:
  1. ubaci svoje pesme (mp3) u folder **`muzika`** – sviraju nasumično;
  2. ili na kontrolnoj tabli nalepi **YouTube link** (pesma, plejlista ili miks) i klikni **Sačuvaj link**.
  Uključi prekidač **„Muzika u pozadini“**. Jačina: podešavanja, grupa **„Muzika“** (3–8 % = jedva se čuje). Dugme **⏭ Sledeća pesma**. Za YouTube treba internet, a neki snimci ne dozvoljavaju puštanje van YouTube-a – tada probaj drugi link.
  **⚠ Pazi:** TikTok automatski prepoznaje tuđu muziku i zbog toga **utišava ili ograničava live** – i kad je tiho. Najsigurnije: muzika bez autorskih prava (npr. YouTube Audio Library, oznaka „No attribution required“).
- **🎤 6 veselih „hajp“ glasova** – biraš ih na kontrolnoj tabli (**Glas Sove** → izaberi → odmah se čuje proba, dugme **▶ Probaj glas**): Nikola, Sofija (srpski), Goran, Vesna (bosanski), Srećko, Gabrijela (hrvatski). Stari mirni glas je „Nikola – miran“.
- **Živahan glas** (prekidač): svaka rečenica dobija svoj ton – uzvici brže i više, pitanja podignuto. Sova manje zvuči kao robot.

**Ranije:**
- **🔤 Pogodi reč** i **🌍 Pogodi državu**: svako 3. pitanje u rundi (`IGRA_NA_SVAKIH`). Na tabli su prazna polja za slova, a Sova čita tragove. Slova i tragovi se otkrivaju polako. Gledaoci pišu **celu reč** u komentar i mogu da pokušavaju više puta. Kad neko pogodi, ostali imaju još 8 s. Ima 250 reči i 97 država (folder `igre`, možeš dodati svoje).
- **🏳️ Timovi po zemljama**: gledalac napiše „Srbija“, „BiH“, „Hrvatska“, „Crna Gora“, „Makedonija“, „Slovenija“ ili „Dijaspora“ i igra za taj tim. Svaki tačan odgovor donosi poene i timu. Timovi se vide u traci pri vrhu ekrana. Posle runde Sova proglasi najbolji tim. Tim se može promeniti najranije posle 10 minuta.
- **Sova mnogo više priča** (ali nikad dok ljudi razmišljaju o pitanju i nikad preko pitanja). Kad je tišina, sama priča **viceve**, **zanimljivosti**, komentariše **tabelu i timove** i pravi **ankete** („Burek ili pica?“ – prebroji glasove; „Iz kog grada gledate?“ – pročita neke odgovore). Odgovara i na komentare: „ko si ti / jesi li bot“ (iskreno kaže da je AI sova i ko vodi live), „ispričaj vic“, „pozdrav za Marka“, „pozdrav iz Niša“, „kako si“, „dosadno“, „laku noć“, „hvala“. Ne ponavlja iste rečenice i ne čita psovke ni linkove.
- **🤖 Oznaka „AI voditelj · live vodi @tvoje_ime“** stalno se vidi na ekranu. TikTok traži da se jasno vidi da je glas/voditelj AI – ovo smanjuje šansu za ograničenja.
- **Tvoj glas** (ElevenLabs) – vidi poglavlje 8a.

- **Usklađeno sa pravilima TikTok-a**: poeni samo za tačne odgovore. Pokloni i deljenje **ne donose poene** (Sova i dalje zahvali na poklonu i poklon se vidi na ekranu). Nema više „super pitanja ×3“ za coine.
- **🎙️ Ja pričam** (kontrolna tabla): Sova odmah ućuti i kviz stane dok ti pričaš. Kad završiš, klikni **✅ Gotovo, Sova nastavlja**. Pričaj što više – TikTok voli živog voditelja.
- **Zlatno pitanje** (×2) jednom u rundi.
- **Težina pitanja**: 🟢 lako, 🟡 srednje (×1,5), 🔴 teško (×2) – vidi se na ekranu.
- **Niz tačnih**: svaki 3. tačan odgovor zaredom donosi bonus 🔥.
- **„Da li ste znali?“** zanimljivost posle mnogih pitanja, **zvuci** (otkucaji, ding, fanfare) i **konfete** za pobednika runde.
- **Glasanje za oblast**: posle runde gledaoci pišu **1, 2 ili 3** i biraju oblast sledeće runde (prekidač na tabli).
- **Tabela nedelje** i **🏆 Šampion nedelje** (pamti se cela nedelja, od ponedeljka); Sova pozdravlja one koji se vraćaju.
- **Nova pitanja idu prva**, a dugme **🔀 Promešaj pitanja** menja sledeće pitanje ako ti se ne sviđa.
- **Sam kreni**: kviz kreće ~20 s posle početka live-a i pauzira se kad se live završi.
- **Zaštita od pada**: ako program padne, sam se ponovo pokrene za 3 s i poeni ostaju.
- **Izveštaj posle live-a** u folderu `podaci\izvestaji` (ko je igrao, ko je slao poklone, pobednici runda); dugme **📊 Izveštaj** ga prikazuje odmah.
- **Probna dugmad**: „🔴 Probno: live počeo“ i „⬛ Probno: live završen“ proveravaju automatiku bez pravog live-a.

## 4. Pokretanje i proba (bez TikTok-a)

1. Dva puta klikni **`POKRENI.bat`**. Otvoriće se crni prozor (ne zatvaraj ga) i **kontrolna tabla** u browseru (`http://localhost:3000/kontrola.html`).
2. Na kontrolnoj tabli klikni **🤖 Uključi probne igrače**, pa **▶ Pokreni kviz**.
3. Probni igrači sami odgovaraju i šalju poklone, pa vidiš kako sve izgleda.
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
- Pitanja ima **preko 2500** (od toga 2030 novih, koja idu prva). To je više od **25 sati** live-a bez ponavljanja.
- Rezultati svake runde se čuvaju u folderu `podaci` (`rezultati-DATUM.json`).

### Pravila za gledaoce (ovo Sova sama objašnjava)
- Odgovor se piše u komentar: **A**, **B** ili **C** (može i ceo odgovor, npr. „Sena“).
- Kod **Pogodi reč / državu** piše se cela reč (kvačice nisu bitne: „sargarepa“ = „šargarepa“). Može više pokušaja.
- Ime zemlje (Srbija, BiH…) u komentaru = ulazak u tim te zemlje.
- Važi samo **prvi** odgovor svake osobe na jedno pitanje.
- Prvi tačan dobija 50, drugi 45, treći 40… najmanje 5. Netačan donosi 0.
- Poeni se dobijaju **samo za tačne odgovore** (plus zlatno pitanje i niz tačnih) i malo za tapkanje. Pokloni i deljenje ne donose poene. Za poklon Sova pročita ko je poslao i zahvali se, a poklon se vidi pri vrhu ekrana.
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

## 8a. Tvoj sopstveni glas (ElevenLabs)

Sova može da priča **tvojim glasom**. To se radi na sajtu ElevenLabs („kloniranje glasa“). **To se plaća**, a besplatan plan nema kloniranje.

1. Otvori **https://elevenlabs.io**, napravi nalog i uzmi plan koji ima **Instant Voice Cloning** (najjeftiniji je „Starter“).
2. Levo klikni **Voices → Add a new voice → Instant Voice Clone**.
3. Snimi ili ubaci **1–3 minuta svog čistog glasa** (bez muzike i buke; pričaj normalno, kao na live-u). Potvrdi da je to tvoj glas.
4. Kad je glas napravljen, otvori ga i kopiraj **Voice ID** (niz slova i brojeva).
5. Gore desno klikni na svoj profil → **API Keys → Create API key** i kopiraj ključ.
6. Otvori `podesavanja.env` (ili **PODESAVANJA.bat**) i upiši:
   ```
   GLAS=elevenlabs
   ELEVENLABS_KLJUC=tvoj_ključ
   ELEVENLABS_GLAS=tvoj_voice_id
   ```
7. Ponovo pokreni program. Na kontrolnoj tabli kod „Glas“ piše **Tvoj glas (ElevenLabs)**.

Važno:
- **Ključ nikome ne šalji, ni meni u chat.** Upiši ga samo u `podesavanja.env`.
- ElevenLabs naplaćuje po broju **slova** koja Sova izgovori. Sova sada mnogo priča, pa se krediti brzo troše. Prati potrošnju na sajtu. Ako krediti nestanu, Sova **sama pređe na besplatan Edge glas** i live ide dalje.
- Ako želiš da štediš, smanji priču: isključi „Reaguj na komentare“ ili „Pozdravljaj nove“ na tabli.
- I sa tvojim glasom ostaje oznaka **„AI voditelj“** na ekranu – TikTok traži da se zna kad je glas napravljen veštačkom inteligencijom.
- Ako izgovor nije dobar, probaj `ELEVENLABS_MODEL=eleven_v3` (novi model, bolje zna srpski).

## 8b. Tvoj glas BESPLATNO (na tvom računaru)
Ovo ne košta ništa: Sova i dalje pravi rečenicu besplatnim Edge glasom, a mali program na tvom računaru je **prepravi da zvuči kao ti** (boja glasa). Koristi besplatan model OpenVoice (licenca MIT).

1. Dvaput klikni **`INSTALIRAJ_MOJ_GLAS.bat`** (u folderu kviza). Sam instalira Python i sve što treba i preuzme model (~1 GB ukupno, traje 10–20 min). Ovo se radi **samo jednom**.
2. Snimi **sebe** na telefonu: 1–3 minuta, mirno pričaj (pročitaj bilo šta naglas), u tihoj sobi, bez muzike. Prebaci snimak (mp3, wav, m4a pretvori u mp3) u folder **`moj-glas`** u folderu kviza. Može i više snimaka.
3. U `podesavanja.env` upiši: **`GLAS=mojglas`**
4. Pokreni **POKRENI.bat** kao i uvek. Otvoriće se i mali prozor **„Pretvarač glasa – ne zatvaraj“**. Neka ostane otvoren (može minimizovan).

Važno:
- Koristi **samo svoj glas** (ne tuđi bez dozvole).
- Na običnom računaru pretvaranje traje oko 1–3 sekunde po rečenici. Program to sam sačeka, pitanje se pokaže kad je glas spreman.
- Ako pretvarač ne radi ili je prozor zatvoren, Sova **sama pređe na običan Edge glas** – live ide dalje.
- Sličnost zavisi od snimka: što čistiji snimak, to bolje. Naglasak ostaje Edge-ov (srpski), menja se boja glasa.
- Oznaka **„AI voditelj“** ostaje na ekranu.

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

**Svoje reči i države** dodaješ u `igre\reci.json` i `igre\drzave.json`:
```json
{ "r": "HOBOTNICA", "tr": ["Živi u moru i ima osam krakova"], "k": "Životinje" }
```
- `r` = reč (velikim slovima), `tr` = tragovi (za države 3 traga, od težeg ka lakšem), `k` = kategorija.
- Trag ne sme da sadrži samu reč.
- Vicevi, zanimljivosti i ankete su u `src\caskanje.js`.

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

## 12. Dva lajva na jednom računaru (dva TikTok naloga)

Svaki live mora da ima **svoj kviz** (svoje TikTok ime, poene i podešavanja). Zato pravimo drugu kopiju:

1. U folderu `C:\kviz-live` dvoklik na **`NAPRAVI_DRUGI_KVIZ.bat`**. Napravi `C:\kviz-live2` (port **3001**).
2. Pokreni oba: `C:\kviz-live\POKRENI.bat` i `C:\kviz-live2\POKRENI.bat` (dva crna prozora – ne zatvaraj ih).
3. Na tabli prvog (`http://localhost:3000`) upiši prvo TikTok ime, a na tabli drugog (`http://localhost:3001`) drugo ime.
4. **Slika i zvuk – da se dve Sove ne mešaju:**
   - **Live 1 ide kroz OBS**: Browser izvor `http://localhost:3000/ekran.html`, ✅ *Control audio via OBS*, i u OBS-u **utišaj Desktop Audio** (da OBS ne hvata zvuk celog računara).
   - **Live 2 ide kroz TikTok LIVE Studio**: otvori `http://localhost:3001/ekran.html` u posebnom prozoru **Edge-a** (samo taj jedan tab, klikni „Klikni ovde da se čuje glas“ ako se pojavi). U LIVE Studio dodaj **Window capture** (snimak prozora) tog Edge prozora, a za zvuk izaberi **zvuk aplikacije – samo Edge**. Ako tvoja verzija LIVE Studio nudi izvor sa web adresom (Link/Web), može i direktno adresa.
   - **Ne** dodaji „Desktop audio“ (zvuk celog računara) ni u jedan program – tada bi se čule obe Sove na oba lajva.
   - Ekran prvog kviza ne otvaraj u browseru (čulo bi se duplo). Ovo ćemo zajedno proveriti na tvom računaru pre prvog duplog live-a.
5. Live 1 preko OBS-a traži **stream key** (Settings → Stream → Custom). Ključ upisuješ samo ti, nikome ga ne šalji.
6. Računar: dva lajva troše duplo procesora i interneta – za upload je dobro bar **10 Mbit/s**.

> ⚠️ TikTok može da ograniči naloge koji stalno emituju isti automatski sadržaj. Neka se dva lajva razlikuju
> (drugo ime kviza u `NAZIV_KVIZA`, druga podešavanja) i ne puštaj ih danonoćno.

Ažuriranje drugog kviza: ponovo pokreni `NAPRAVI_DRUGI_KVIZ.bat` iz prvog foldera (ili `AZURIRAJ.bat` u `C:\kviz-live2`). Poeni i nalog drugog kviza ostaju.

## 13. Ažuriranje (AZURIRAJ.bat)

1. Zatvori crni prozor programa.
2. Dvoklik na **`AZURIRAJ.bat`** – skine najnoviju verziju sa GitHub-a i zameni fajlove programa.
3. Tvoja podešavanja (`podesavanja.env`), poeni, tabela nedelje i izveštaji **ostaju**.

> Radi samo ako je repozitorijum **javan**: na GitHub-u otvori **kviz-live → Settings → (dole) Danger Zone → Change visibility → Public**.
> Isto važi i za **deda-mraz-live**. U fajlovima nema nikakvih šifri, ključeva ni ličnih podataka (ključeve upisuješ samo u `podesavanja.env`, koji se ne šalje na GitHub).

## 14. Deda Mraz live (poseban program)

Trka irvasa je poseban program u repozitorijumu **deda-mraz-live** (folder `C:\deda-mraz-live`, port **3002**).
Uputstvo je u njegovom fajlu `UPUTSTVO.md`.
