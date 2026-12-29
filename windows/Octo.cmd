@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo [Octo] Node.js 22.18+ is required. Please install from https://nodejs.org
  pause
  exit /b 1
)
node windows\launch.mjs
