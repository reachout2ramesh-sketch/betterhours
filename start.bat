@echo off
setlocal
cd /d "%~dp0"
title Better Hours V3

where py >nul 2>nul
if errorlevel 1 (
  echo Python Launcher was not found.
  echo Install Python 3.11 or newer from https://www.python.org/downloads/
  echo During setup, enable "Add python.exe to PATH" and install the Python Launcher.
  pause
  exit /b 1
)

if not exist ".venv\Scripts\python.exe" (
  echo Creating the private Better Hours environment...
  py -3 -m venv .venv
  if errorlevel 1 goto setup_failed
)

echo Installing or checking project packages...
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -r requirements.txt
if errorlevel 1 goto setup_failed

echo.
echo Better Hours V3 is starting at http://127.0.0.1:5000
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:5000'"
".venv\Scripts\python.exe" app.py
pause
exit /b 0

:setup_failed
echo.
echo Setup could not finish. Check your internet connection and Python installation.
pause
exit /b 1
