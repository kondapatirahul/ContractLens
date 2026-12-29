@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 22.18 or 24 first.
 pause
 exit /b 1
)
echo Open http://127.0.0.1:4173 in your browser once the server starts.
node server.js
if errorlevel 1 pause
