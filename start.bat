@echo off
cd /d "%~dp0"
if not exist node_modules call npm install --omit=dev
set PORT=3001
start "" http://localhost:3001
node server.js
pause
