@echo off
rem BLACK SOULS II VR community server (world_server.py - coop_server.py beside it): one world everyone shares.
rem Keep this window open while it runs. Its world and settings are kept beside it (world.json, world_server.json, backups).
chcp 65001 >nul
cd /d "%~dp0"
rem A Python that really runs: "where python" also finds Windows' own shortcut in WindowsApps, which runs nothing (it
rem prints a line and gives 9009) - each is tried with an empty program first
set "PY="
python -c "" >nul 2>nul && set "PY=python"
if not defined PY py -3 -c "" >nul 2>nul && set "PY=py -3"
if not defined PY (
  echo Python 3 is needed ^(neither python nor py -3 runs^): https://www.python.org/downloads/
  pause
  exit /b 1
)
%PY% world_server.py %*
pause
