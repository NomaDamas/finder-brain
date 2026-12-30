@echo off
rem Starts the viewer with the Node that ships inside Dazzi, so nothing else has to be installed.
cd /d "%~dp0"
if not exist server.mjs (
  echo Unzip the whole folder first, then double-click start.bat inside it.
  goto stopped
)
set "NODE="
for /d %%D in ("%LOCALAPPDATA%\Programs\*") do if exist "%%D\Dazzi.exe" set "NODE=%%D\resources\tools\node\node.exe"
if defined DAZZI_APP set "NODE=%DAZZI_APP%\resources\tools\node\node.exe"
if not exist "%NODE%" (
  echo Dazzi was not found. Install it from https://dazziapp.com/download/ and open it once.
  goto stopped
)
"%NODE%" server.mjs
:stopped
if not defined NO_OPEN pause
