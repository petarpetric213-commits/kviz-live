@echo off
chcp 65001 >nul
cd /d "%~dp0"
title KVIZ - instalacija tvog glasa (besplatno)
echo ==============================================================
echo   TVOJ GLAS - besplatni pretvarac glasa (OpenVoice)
echo   Ovo se radi SAMO JEDNOM. Treba internet i oko 10-20 minuta.
echo ==============================================================
echo.

rem 1) Python (ako ga nema, instalira se preko winget-a)
set PY=
py -3.11 --version >nul 2>nul && set PY=py -3.11
if "%PY%"=="" py -3.12 --version >nul 2>nul && set PY=py -3.12
if "%PY%"=="" py -3.10 --version >nul 2>nul && set PY=py -3.10
if "%PY%"=="" (
  echo Instaliram Python 3.11 ...
  winget install -e --id Python.Python.3.11 --accept-package-agreements --accept-source-agreements
  py -3.11 --version >nul 2>nul && set PY=py -3.11
)
if "%PY%"=="" (
  echo.
  echo [GRESKA] Python nije pronadjen. Instaliraj ga sa https://www.python.org/downloads/
  echo          ^(verzija 3.11, oznaci "Add python.exe to PATH"^), pa pokreni ovaj fajl ponovo.
  pause
  exit /b 1
)

rem 2) Posebno okruzenje samo za glas (ne dira nista drugo na racunaru)
if not exist glas\venv\Scripts\python.exe (
  echo Pravim okruzenje za glas...
  %PY% -m venv glas\venv || goto greska
)
echo Instaliram delove (torch je velik, ~200 MB, sacekaj)...
glas\venv\Scripts\python.exe -m pip install --upgrade pip >nul
glas\venv\Scripts\python.exe -m pip install torch --index-url https://download.pytorch.org/whl/cpu || goto greska
glas\venv\Scripts\python.exe -m pip install librosa soundfile numpy || goto greska

rem 3) Model (OpenVoice V2, ~130 MB)
glas\venv\Scripts\python.exe -c "import sys; sys.path.insert(0, 'glas'); import pretvarac; pretvarac.preuzmi_model()" || goto greska

if not exist moj-glas mkdir moj-glas
echo.
echo ==============================================================
echo   GOTOVO!
echo   1. U folder "moj-glas" stavi snimke SVOG glasa (mp3 ili wav),
echo      ukupno 1-3 minuta, bez muzike i buke.
echo   2. U podesavanja.env stavi:  GLAS=mojglas
echo   3. Pokreni kviz (POKRENI.bat). Otvorice se i prozor
echo      "Pretvarac glasa" - NE ZATVARAJ ga dok traje live.
echo ==============================================================
start "" explorer "%~dp0moj-glas"
pause
exit /b 0

:greska
echo.
echo [GRESKA] Instalacija nije uspela. Proveri internet i pokreni ovaj fajl ponovo.
pause
exit /b 1
