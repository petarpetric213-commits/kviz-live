@echo off
chcp 65001 >nul
cd /d "%~dp0"
title KVIZ - secenje klipova
echo Secem oznacene trenutke iz OBS snimaka u vertikalne klipove za TikTok...
echo (OBS mora da snima tokom live-a: dugme "Pocni snimanje")
echo.
if not exist node_modules call npm install --no-audit --no-fund --loglevel=error
node src\seci.js
echo.
if exist podaci\klipovi\iseceni start "" "podaci\klipovi\iseceni"
pause
