@echo off
TITLE AI Group Attendance - 1-Click Master Terminal Launcher
COLOR 0A

echo ======================================================================
echo    AI GROUP ATTENDANCE MANAGEMENT SYSTEM - ALL TERMINALS LAUNCHER
echo ======================================================================
echo.
echo Launching all 3 system services in dedicated terminal windows...
echo.

set ROOT_DIR=%~dp0
cd /d "%ROOT_DIR%"

:: 1. Launch Python FastAPI AI Service Terminal (Port 8000)
echo [1/3] Starting Python YuNet + SFace AI Service on port 8000...
start "AI-SERVICE (Python FastAPI :8000)" cmd /k "cd /d "%ROOT_DIR%ai-service" && if exist venv\Scripts\python.exe ( venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000 ) else ( python -m uvicorn main:app --reload --port 8000 )"

timeout /t 2 /nobreak >nul

:: 2. Launch Node.js Express Backend Terminal (Port 5000)
echo [2/3] Starting Node.js Express Backend on port 5000...
start "BACKEND (Node.js Express :5000)" cmd /k "cd /d "%ROOT_DIR%backend" && npm run dev"

timeout /t 2 /nobreak >nul

:: 3. Launch React Vite Frontend Terminal (Port 5173)
echo [3/3] Starting React Vite Frontend on port 5173...
start "FRONTEND (React Vite :5173)" cmd /k "cd /d "%ROOT_DIR%frontend" && npm run dev"

timeout /t 3 /nobreak >nul

:: Open Browser
echo.
echo Opening http://localhost:5173 in default browser...
start http://localhost:5173

echo.
echo ======================================================================
echo All 3 terminals are now RUNNING!
echo   - AI Service:   http://127.0.0.1:8000/docs
echo   - Backend API:  http://127.0.0.1:5000/api
echo   - Frontend Web: http://localhost:5173
echo ======================================================================
echo.
pause
