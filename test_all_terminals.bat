@echo off
TITLE AI Group Attendance - 1-Click Master Test Runner
COLOR 0B

echo ======================================================================
echo    AI GROUP ATTENDANCE MANAGEMENT SYSTEM - ALL TERMINAL TEST SUITES
echo ======================================================================
echo.

set ROOT_DIR=%~dp0
cd /d "%ROOT_DIR%"

:: Locate Python
set PY_CMD=python
if exist "%ROOT_DIR%ai-service\venv\Scripts\python.exe" (
    set PY_CMD="%ROOT_DIR%ai-service\venv\Scripts\python.exe"
)

echo [TERMINAL 1/3] Running Python AI Biometric Test Suite...
echo ----------------------------------------------------------------------
%PY_CMD% ai-service/test_ai_service.py
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] AI Service Unit Tests FAILED!
) else (
    echo [SUCCESS] AI Service Unit Tests PASSED!
)
echo.

echo [TERMINAL 2/3] Running SFace Model Benchmark ^& Accuracy Sweep...
echo ----------------------------------------------------------------------
%PY_CMD% ai-service/evaluation/evaluate_model.py
echo.

echo [TERMINAL 3/3] Running Node.js Backend ^& Security Test Suite...
echo ----------------------------------------------------------------------
cd /d "%ROOT_DIR%backend"
call npm test
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Backend Test Suite FAILED!
) else (
    echo [SUCCESS] Backend Test Suite PASSED!
)
echo.

echo ======================================================================
echo ALL TERMINAL TESTS FINISHED EXECUTION!
echo ======================================================================
pause
