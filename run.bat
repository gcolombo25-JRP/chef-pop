@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   Chef Pop - Local / Mobile Dev Server
echo ============================================

if not exist "node_modules" (
  echo [1/2] Installing dependencies...
  call npm.cmd install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

echo Starting Vite dev server... (Press Ctrl+C to stop)
echo  - PC:     http://localhost:5173/
echo  - Mobile: Open the Network URL below on the same Wi-Fi
echo.
call npm.cmd run dev -- --port 5173

if errorlevel 1 (
  echo.
  echo [ERROR] Dev server exited with an error.
  pause
)
endlocal
