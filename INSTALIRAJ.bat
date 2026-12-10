@echo off
chcp 65001 >nul
cd /d "%~dp0"
title KVIZ - instalacija

echo.
echo ============================================
echo   KVIZ - instalacija potrebnih delova
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 goto nemaNode

node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)"
if errorlevel 1 goto staraVerzija

echo [1/3] Node.js je instaliran:
node -v
echo.
echo [2/3] Skidam potrebne biblioteke, sacekaj minut...
call npm install --no-audit --no-fund
if errorlevel 1 goto greskaInstalacija

if not exist podesavanja.env (
  copy podesavanja.primer.env podesavanja.env >nul
  echo       Napravljen fajl podesavanja.env
)

echo.
echo [3/3] Proveravam da li sve radi...
call npm test >nul 2>nul
if errorlevel 1 goto greskaTest

echo.
echo ============================================
echo   GOTOVO! Sve je instalirano i provereno.
echo   Sada pokreni POKRENI.bat
echo ============================================
echo.
pause
exit /b 0

:nemaNode
echo Node.js NIJE instaliran.
echo Otvaram stranicu nodejs.org - skini i instaliraj LTS verziju,
echo kliktaj Next do kraja, pa ponovo pokreni INSTALIRAJ.bat
start "" https://nodejs.org/
pause
exit /b 1

:staraVerzija
echo Imas staru verziju Node.js - treba verzija 20 ili novija.
echo Otvaram nodejs.org - instaliraj LTS verziju pa pokreni ovo ponovo.
start "" https://nodejs.org/
pause
exit /b 1

:greskaInstalacija
echo.
echo GRESKA pri skidanju biblioteka. Proveri internet pa pokusaj ponovo.
pause
exit /b 1

:greskaTest
echo.
echo Provera nije prosla. Pokreni "npm test" u ovom folderu i posalji gresku Claude-u.
pause
exit /b 1
