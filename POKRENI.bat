@echo off
chcp 65001 >nul
cd /d "%~dp0"
title KVIZ - NE ZATVARAJ OVAJ PROZOR DOK TRAJE LIVE

if not exist node_modules (
  echo Prvo pokrecem instalaciju...
  call INSTALIRAJ.bat
) else (
  echo Proveravam da li su delovi programa azurni...
  call npm install --no-audit --no-fund --loglevel=error >nul 2>nul
)
if not exist podesavanja.env copy podesavanja.primer.env podesavanja.env >nul

rem Tvoj glas (GLAS=mojglas): pretvarac glasa radi u posebnom prozoru
findstr /b /i "GLAS=mojglas" podesavanja.env >nul 2>nul
if not errorlevel 1 (
  if exist glas\venv\Scripts\python.exe (
    echo Pokrecem pretvarac glasa (tvoj glas^)...
    start "Pretvarac glasa - ne zatvaraj" /min glas\venv\Scripts\python.exe glas\pretvarac.py
  ) else (
    echo [GLAS] Pretvarac glasa nije instaliran - pokreni INSTALIRAJ_MOJ_GLAS.bat. Do tada Sova prica obicnim glasom.
  )
)

rem program sam otvara kontrolnu tablu u browseru kad se pokrene
set OTVORI_KONTROLU=da

rem Zastita od pada: ako program naleti na gresku, sam se ponovo pokrece (poeni ostaju).
:petlja
node src/server.js
set KOD=%errorlevel%
set OTVORI_KONTROLU=ne
if "%KOD%"=="1" (
  echo.
  echo [ZASTITA] Program je pao - ponovo ga pokrecem za 3 sekunde, poeni ostaju...
  timeout /t 3 /nobreak >nul
  goto petlja
)
echo.
echo Program je ugasen.
pause
