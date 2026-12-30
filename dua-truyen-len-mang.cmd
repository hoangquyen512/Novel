@echo off
setlocal
cd /d "%~dp0apps\api"

where node >nul 2>&1
if errorlevel 1 set "PATH=%~dp0.node-portable\node-v22.18.0-win-x64;%PATH%"
where node >nul 2>&1
if errorlevel 1 (
  echo Khong tim thay Node.js.
  pause
  exit /b 1
)

if not exist ".env.online" (
  >".env.online" echo # Dan dong postgresql://... cua Neon xuong duoi, luu lai roi dong Notepad.
  echo Dang mo Notepad. Dan dong postgresql://... cua Neon, luu lai roi dong Notepad.
  start /wait notepad ".env.online"
)

call npm run -s push:online -- %*
echo.
pause
