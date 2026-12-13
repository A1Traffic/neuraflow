@echo off
setlocal
cd /d "%~dp0"

set "PYTHON_CMD="
if exist "C:\Users\T100\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe" (
  set "PYTHON_CMD=C:\Users\T100\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
)
if not defined PYTHON_CMD (
  where py >nul 2>nul && set "PYTHON_CMD=py -3"
)
if not defined PYTHON_CMD (
  where python >nul 2>nul && set "PYTHON_CMD=python"
)

if not defined PYTHON_CMD (
  echo Python not found. Install Python or run the site through any local web server.
  pause
  exit /b 1
)

echo.
echo  Gut Service: http://127.0.0.1:8080/
echo  Photos folder: assets\gallery
echo  Videos folder: assets\videos
echo  Press Ctrl+C to stop the server.
echo.

start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:8080/'"
%PYTHON_CMD% -m http.server 8080
endlocal
