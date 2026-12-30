@echo off
setlocal

REM Stop QinComic local stack: app 3456, API 4000 (+ portal 3000 neu con sot)
for %%P in (3456 4000 3000) do (
  for /f "tokens=5" %%a in ('netstat -ano ^| findstr /C:":%%P " ^| findstr LISTENING') do (
    if not "%%a"=="0" (
      echo [QinComic] Tat process cu tren port %%P ^(PID %%a^)
      taskkill /PID %%a /F >nul 2>&1
    )
  )
)

ping 127.0.0.1 -n 2 >nul
