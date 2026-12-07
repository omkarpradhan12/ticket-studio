@echo off
setlocal
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  echo Creating Python virtual environment in .venv ...
  py -3.12 -m venv .venv >nul 2>&1
  if errorlevel 1 py -3.11 -m venv .venv >nul 2>&1
  if errorlevel 1 py -m venv .venv >nul 2>&1
  if errorlevel 1 python -m venv .venv >nul 2>&1
  if not exist ".venv\Scripts\python.exe" (
    echo Could not create .venv. Install Python with venv support and try again.
    pause
    exit /b 1
  )
)

call ".venv\Scripts\activate.bat"

python -c "import yt_dlp" >nul 2>&1
if errorlevel 1 (
  echo Installing dependencies from requirements.txt into .venv ...
  python -m pip install -r requirements.txt
)

powershell -NoProfile -Command "if (Test-NetConnection 127.0.0.1 -Port 8000 -InformationLevel Quiet -WarningAction SilentlyContinue) { exit 1 } else { exit 0 }" >nul
if errorlevel 1 (
  echo Port 8000 is already in use. Close the older Ticket Studio server window, then try again.
  pause
  exit /b 1
)

start "" /B powershell -NoProfile -Command "$url='http://127.0.0.1:8000'; $ready=$false; for($i=0;$i -lt 100 -and -not $ready;$i++){ $ready=Test-NetConnection 127.0.0.1 -Port 8000 -InformationLevel Quiet -WarningAction SilentlyContinue; if(-not $ready){Start-Sleep -Milliseconds 300} }; if($ready){Start-Process $url}"
python serve\serve.py

echo.
echo Ticket Studio server stopped.
pause
