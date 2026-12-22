@echo off
setlocal
cd /d "%~dp0"
set "HOST=127.0.0.1"
set "PORT=3000"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 LTS from https://nodejs.org/ and reopen this file.
  pause
  exit /b 1
)
node -e "if (Number(process.versions.node.split('.')[0]) < 24) process.exit(1)"
if errorlevel 1 (
  echo This launcher expects Node.js 24 or later. Update Node.js first.
  pause
  exit /b 1
)
if not exist "node_modules\vite\package.json" (
  echo Installing packages for the first run...
  call npm.cmd ci
  if errorlevel 1 goto problem
)
call npm.cmd run build:web
if errorlevel 1 goto problem
echo Opening Foldnote - keep this terminal open while using the app.
start "" /b cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:3000"
node server/index.js
if errorlevel 1 goto problem
exit /b 0
:problem
echo Setup failed. Read the message above and see the troubleshooting guide.
pause
exit /b 1
