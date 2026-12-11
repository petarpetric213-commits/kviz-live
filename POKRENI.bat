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

rem program sam otvara kontrolnu tablu u browseru kad se pokrene
set OTVORI_KONTROLU=da

node src/server.js
echo.
echo Program je ugasen.
pause
