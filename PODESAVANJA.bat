@echo off
cd /d "%~dp0"
if not exist podesavanja.env copy podesavanja.primer.env podesavanja.env >nul
start "" notepad podesavanja.env
