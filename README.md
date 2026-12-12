# KVIZ VEČE – kviz za TikTok LIVE

Profesor Sova (animirana sova sa glasom) postavlja pitanja. Gledaoci odgovaraju u komentarima (A, B, C).
Prvi tačan dobija najviše poena, drugi malo manje…; poeni se dobijaju samo za tačne odgovore. Sve ide uživo na tabli.

**Kratko:** `INSTALIRAJ.bat` → `PODESAVANJA.bat` (upiši TikTok ime) → `POKRENI.bat` → u OBS dodaj Browser izvor `http://localhost:3000/ekran.html` (1080×1920).

Celo uputstvo: **[UPUTSTVO.md](UPUTSTVO.md)**

| Fajl / folder | Šta je |
|---|---|
| `POKRENI.bat` | pokreće kviz i otvara kontrolnu tablu |
| `INSTALIRAJ.bat` | instalira sve potrebno (jednom) |
| `PODESAVANJA.bat` | otvara podešavanja u Notepad-u |
| `pitanja/` | 505 pitanja u 10 kategorija (možeš dodati svoja) |
| `public/` | izgled: `ekran.html` (za OBS) i `kontrola.html` (za tebe) |
| `src/` | program (logika kviza, TikTok veza, glas) |
| `test/` | automatske provere (`npm test`) |
