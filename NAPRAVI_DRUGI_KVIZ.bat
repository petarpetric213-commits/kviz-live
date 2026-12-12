@echo off
chcp 65001 >nul
cd /d "%~dp0"
title KVIZ - pravim drugi kviz

rem Pravi drugu kopiju kviza u C:\kviz-live2 (port 3001) sa svojim podesavanjima, nalogom i poenima.
set CILJ=C:\kviz-live2

echo.
echo ============================================
echo   DRUGI KVIZ - za drugi TikTok nalog
echo ============================================
echo   Pravim kopiju u: %CILJ%
echo   Drugi kviz radi na portu 3001:
echo     kontrolna tabla  http://localhost:3001/kontrola.html
echo     ekran            http://localhost:3001/ekran.html
echo.

if /i "%~dp0"=="%CILJ%\" goto vecJeDrugi

where node >nul 2>nul
if errorlevel 1 goto nemaNode

if exist "%CILJ%\POKRENI.bat" (
  echo Drugi kviz vec postoji - samo menjam fajlove programa na ovu verziju.
  echo Njegova podesavanja, nalog i poeni OSTAJU.
  echo.
)

echo [1/3] Kopiram program...
rem podaci (poeni), podesavanja.env i .git se NE kopiraju - drugi kviz ima svoje
robocopy "%~dp0." "%CILJ%" /E /NFL /NDL /NJH /NJS /NP /XD podaci .git /XF podesavanja.env >nul
if errorlevel 8 goto greskaKopiranje
if not exist "%CILJ%\podaci" mkdir "%CILJ%\podaci"

echo [2/3] Pravim podesavanja drugog kviza (port 3001, prazno TikTok ime)...
if not exist "%CILJ%\podesavanja.env" (
  copy "%CILJ%\podesavanja.primer.env" "%CILJ%\podesavanja.env" >nul
  node -e "const f=process.argv[1];const fs=require('fs');let t=fs.readFileSync(f,'utf8');t=t.replace(/^PORT=.*$/m,'PORT=3001').replace(/^TIKTOK_KORISNIK=.*$/m,'TIKTOK_KORISNIK=');fs.writeFileSync(f,t);" "%CILJ%\podesavanja.env"
  if errorlevel 1 goto greskaPodesavanja
)

echo [3/3] Proveravam delove programa...
pushd "%CILJ%"
call npm install --no-audit --no-fund --loglevel=error
set KOD=%errorlevel%
popd
if not "%KOD%"=="0" goto greskaInstalacija

echo.
echo ============================================
echo   GOTOVO! Drugi kviz je u %CILJ%
echo ============================================
echo   1. Otvori folder %CILJ% i pokreni POKRENI.bat
echo   2. Na kontrolnoj tabli (port 3001) upisi DRUGO TikTok ime
echo   3. Uputstvo "Dva lajva" je u UPUTSTVO.md (deo 12)
echo.
start "" explorer "%CILJ%"
pause
exit /b 0

:vecJeDrugi
echo Ovo je vec drugi kviz. Pokreni NAPRAVI_DRUGI_KVIZ.bat iz prvog foldera (C:\kviz-live).
pause
exit /b 1

:nemaNode
echo Node.js nije instaliran - prvo pokreni INSTALIRAJ.bat.
pause
exit /b 1

:greskaKopiranje
echo.
echo [GRESKA] Fajlovi nisu mogli da se kopiraju. Ako drugi kviz radi, zatvori njegov crni prozor pa probaj ponovo.
pause
exit /b 1

:greskaPodesavanja
echo.
echo [GRESKA] Ne mogu da napravim podesavanja. Otvori %CILJ%\podesavanja.env i rucno upisi PORT=3001
pause
exit /b 1

:greskaInstalacija
echo.
echo [GRESKA] npm install nije uspeo. Proveri internet pa pokreni NAPRAVI_DRUGI_KVIZ.bat ponovo.
pause
exit /b 1
