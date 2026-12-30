@echo off
setlocal
cd /d "%~dp0"

set "APP_NAME=QinComic"
set "PORT=3456"
set "API_PORT=4000"
set "WEB_ORIGIN=http://localhost:3456"

REM Prefer system Node, then repo portable, then LocalAppData portable
where node >nul 2>&1
if not errorlevel 1 goto :have_node

if exist "%~dp0.node-portable\node-v22.18.0-win-x64\node.exe" (
  set "PATH=%~dp0.node-portable\node-v22.18.0-win-x64;%PATH%"
  goto :have_node
)

if exist "%LOCALAPPDATA%\node-portable\node-v22.16.0-win-x64\node.exe" (
  set "PATH=%LOCALAPPDATA%\node-portable\node-v22.16.0-win-x64;%PATH%"
  goto :have_node
)

echo [%APP_NAME%] Khong tim thay Node.js.
echo Cai Node hoac chay install.bat.
pause
exit /b 1

:have_node
if not exist "node_modules\" (
  echo [%APP_NAME%] Chua co node_modules. Dang npm install...
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)

if exist "%~dp0stop-dev.cmd" call "%~dp0stop-dev.cmd"

echo.
echo [%APP_NAME%] Dang mo lai API + app (tat ca qua :%PORT%)...
echo   App    http://localhost:%PORT%
echo   API    http://localhost:%API_PORT%/api/v1  ^(proxy /api/v1^)
echo Powered by Qin · 2026 Produced by QinQin
echo Cua so nay giu app. Ctrl+C dung app. API nam o cua so rieng.
echo.

start "QinComic API" cmd /k "cd /d %~dp0apps\api && title QinComic API && set WEB_ORIGIN=%WEB_ORIGIN%&& set CORS_ORIGIN=http://localhost:%PORT%,http://127.0.0.1:%PORT%&& npm run start:dev"

set "HOST=0.0.0.0"
set "PORT=%PORT%"
set "IDENTITY_API_ORIGIN=http://127.0.0.1:%API_PORT%"
node server.js
