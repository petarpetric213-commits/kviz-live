@echo off
chcp 65001 >nul
rem radi iz kopije u TEMP-u, jer se ovaj fajl menja tokom azuriranja
if not "%~1"=="--iz-tempa" (
  copy /y "%~f0" "%TEMP%\kviz-azuriraj.bat" >nul
  "%TEMP%\kviz-azuriraj.bat" --iz-tempa "%~dp0"
  exit /b
)
set CILJ=%~2
cd /d "%CILJ%"
title KVIZ - azuriranje

echo.
echo ============================================
echo   KVIZ - azuriranje na najnoviju verziju
echo ============================================
echo   Tvoja podesavanja, poeni i izvestaji OSTAJU.
echo   Pre azuriranja zatvori crni prozor programa.
echo.

set REPO=petarpetric213-commits/kviz-live
set ZIP=%TEMP%\kviz-azuriranje.zip
set RASP=%TEMP%\kviz-azuriranje

if exist "%ZIP%" del /q "%ZIP%"
if exist "%RASP%" rmdir /s /q "%RASP%"

echo [1/3] Skidam najnoviju verziju sa GitHub-a...
curl.exe -L --fail --silent --show-error -o "%ZIP%" "https://github.com/%REPO%/archive/refs/heads/main.zip"
if errorlevel 1 goto greskaSkidanje

echo [2/3] Raspakujem i menjam fajlove programa...
mkdir "%RASP%"
tar -xf "%ZIP%" -C "%RASP%"
if errorlevel 1 goto greskaRaspakivanje
set IZVOR=
for /d %%D in ("%RASP%\*") do set IZVOR=%%D
if "%IZVOR%"=="" goto greskaRaspakivanje

rem podesavanja.env, podaci (poeni, izvestaji) i node_modules se ne diraju
robocopy "%IZVOR%" "%CILJ%." /E /NFL /NDL /NJH /NJS /NP /XD node_modules podaci .git /XF podesavanja.env >nul
if errorlevel 8 goto greskaKopiranje

echo [3/3] Proveravam delove programa...
call npm install --no-audit --no-fund --loglevel=error
if errorlevel 1 goto greskaInstalacija

del /q "%ZIP%" >nul 2>nul
rmdir /s /q "%RASP%" >nul 2>nul

echo.
echo ============================================
echo   GOTOVO! Program je azuriran.
echo   Sada pokreni POKRENI.bat
echo ============================================
echo.
pause
exit /b 0

:greskaSkidanje
echo.
echo [GRESKA] Ne mogu da skinem novu verziju.
echo  - Proveri internet.
echo  - Repo na GitHub-u mora biti javan (Public), inace azuriranje ne radi.
echo.
pause
exit /b 1

:greskaRaspakivanje
echo.
echo [GRESKA] Skinuti fajl ne moze da se raspakuje. Pokusaj ponovo.
echo.
pause
exit /b 1

:greskaKopiranje
echo.
echo [GRESKA] Fajlovi nisu mogli da se zamene. Da li je program jos upaljen?
echo  Zatvori crni prozor programa pa pokreni AZURIRAJ.bat ponovo.
echo.
pause
exit /b 1

:greskaInstalacija
echo.
echo [GRESKA] npm install nije uspeo. Proveri internet pa pokreni AZURIRAJ.bat ponovo.
echo.
pause
exit /b 1
