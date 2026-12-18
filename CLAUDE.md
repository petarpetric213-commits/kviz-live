# KVIZ VEČE – beleške za Claude (pročitaj prvo)

## Korisnik
- Piše na srpskom i često je umoran ili nervozan. Odgovaraj smireno, na srpskom, kratko, korak po korak.
- Ima Windows računar sa Node.js i OBS-om. Ažurira ili preko AZURIRAJ.bat, ili skine ZIP sa GitHub-a.
  - AZURIRAJ.bat kopira robocopy /E bez /PURGE i čuva podaci, node_modules, .git i podesavanja.env.
  - Posle kopiranja pokreće npm install.
- TikTok nalog: @balkancliip. Kad nije za računarom, šalji slike ili video, a ne komande.
- Ima i repo Deda Mraz live (poseban program, trka irvasa). Na njemu trenutno nema posla.

## Pravila (uvek)
- **Tajne:** nikad ne traži ključeve u chatu (Azure, ElevenLabs, TikTok). Korisnik ih upisuje sam u podesavanja.env.
- **TikTok provere:** ne savetuj zaobilaženje (novi nalozi, VPN i slično). Žalbe moraju biti iskrene.
- **Poeni:** SAMO za tačne odgovore. Tapkanje, pokloni i praćenje NIKAD ne donose poene, samo zahvalnicu i šou. Nagrada za tapkanje je uklonjena posle ograničenja vidljivosti live-a 18.12.2026. (Integrity and Authenticity); ne vraćati je.
- **Oznaka „AI voditelj“** mora uvek da ostane na ekranu.
- **Muzika:** upozori na tuđu muziku (utišavanje ili ograničenje live-a). Muzika je podrazumevano isključena i tako treba da ostane.
- **Igre:** ne kopiraj tuđe igre (npr. „kvizograd“). Opšti žanrovi po našem dizajnu su u redu.
- **Git:**
  - Bez PR-a, osim ako korisnik ne traži.
  - Bez imena modela u commitima i kodu.
  - Radi na `main`, šalji sa `git push origin main`.

## Arhitektura
- Node ESM, HTTP i WebSocket `/ws`. TikTok veza preko tiktok-live-connector 2.6.0. Glas preko msedge-tts (Edge, besplatno), Azure, ElevenLabs ili „mojglas“ (glas/pretvarac.py).
- `src/server.js`: glavni server, komande sa kontrolne table, scene, moderacija, komande gledalaca, klipovi, link i QR za telefon (PIN).
- `src/igra.js`: tok igre.
  - Faze: cekanje → uvod → pitanje → rezultat → krajRunde → duel → duelRezultat.
  - Poeni, niz tačnih, zlatno pitanje, finale (duplo poena).
  - Podržavalac večeri, praćenje, tapkanje.
- `src/config.js`: vrednosti iz podesavanja.env.
  - PODESIVO: brojevi koji se menjaju uživo.
  - PREKIDACI: uključeno/isključeno.
  - `upisiRedove()` čuva izmene u podesavanja.env.
- `src/recenice.js`: rečenice koje Sova izgovara.
- `src/razgovor.js` i `caskanje.js`: Sova priča sa gledaocima.
- `src/igre.js`: Pogodi reč i Pogodi državu (folder igre).
- `timovi.js`, `nedelja.js`, `izvestaj.js`, `testbot.js`: probni igrači.
- `public/ekran.html|css|js`: ekran za OBS (1080×1920).
- `public/kontrola.html`: kontrolna tabla, radi i na telefonu.
- Testovi: `npm test` (node:test, lažni sat u test/logika.test.js). Trenutno 51 prolazi.
- Ručna proba:
  - pokretanje: `GLAS=bez TIKTOK_KORISNIK= node src/server.js`;
  - provera ekrana Playwright-om;
  - posle probe obriši podaci/*.json i podaci/klipovi i vrati podesavanja.env.

## Šta je urađeno (do 15. 12. 2026)
- **Kviz:**
  - Runde se smenjuju: abc, reci, zabava. Igre: tačno/netačno, pogodi broj, brzi prsti, emoji.
  - Zlatno pitanje, težina pitanja, niz tačnih.
  - Glasanje za oblast, tabela nedelje, timovi po zemljama.
- **Sova:**
  - Priča sa gledaocima, „bezobrazna Sova“ (blage šale).
  - 6 hajp glasova i živahan glas.
  - Ludorije na praćenje, poklon i tapkanje.
- **Gledaoci:** zahvalnica za praćenje, podržavalac večeri.
- **Ostalo:**
  - Muzika u pozadini (isključena).
  - Manje kašnjenje (KASNJENJE_STREAMA).
  - Auto-start i pauza kad live počne ili završi, zaštita od pada, izveštaj posle live-a.
- **Profesionalni live (commit bac9cc9):**
  - telefon (QR i PIN), ekrani „Počinjemo uskoro“ i „Kraj live-a“;
  - komande gledalaca (!poeni !rang !pravila !tim !komande);
  - duel 1 na 1 posle runde (publika navija pišući 1/2);
  - oznake za klipove (podaci/klipovi), moderacija i komande moderatora;
  - tabla zvukova, veliko finale (FINALE_DAN), ime domaćina na ekranu.
- **Tapkanje (commit a7efbac):** bilo je 20 tapkanja = 1 poen i „tapkajte za sve“; UKLONJENO posle ograničenja vidljivosti. Tapkanje sada daje samo Sovine ludorije i broji se u izveštaju.
- **Režim domaćina:**
  - kontrola sluša mikrofon (domacinGlas): Sova se utiša na ekranu, ne ćaska, zahvalnice čekaju;
  - podsetnici „Šta da kažeš sad“;
  - prekidač REZIM_DOMACINA gasi ćaskanje Sove.

- **Lojalnost i ostalo (src/lojalnost.js, src/seci.js):**
  - dolasci zaredom (🔥N) i titule po poenima svih vremena (podaci/lojalnost.json);
  - džoker !dzoker (zarađuje se nizom od 3 tačna, duplo poena na jednom pitanju);
  - !pitanje od gledalaca, odobrava se na tabli;
  - gradovi iz komentara (svakih 7 min);
  - sečenje klipova iz OBS snimka (ffmpeg-static, opciono; oznake u podaci/klipovi/*.jsonl);
  - izveštaj sa SVG grafikonom gledalaca i najtežim pitanjima.

## Otvorene stvari
- Korisnik treba na svom računaru da proba:
  - upravljanje sa telefona (Windows Firewall → Allow);
  - pretvarač za svoj glas (mojglas);
  - YouTube muziku.
- **TikTok restrikcije:**
  - Korisnik strimuje preko OBS-a sa kategorijom „Gaming“, jer za Ćaskanje i Zabavu TikTok traži kameru telefona.
  - Savet: jasan naslov „KVIZ“, da se korisnik javlja uživo (dugme Ja pričam), bez tuđe muzike.
  - Kad dobije restrikciju, neka pošalje sliku poruke (Status naloga / LIVE Centar) da napišemo iskrenu žalbu.
