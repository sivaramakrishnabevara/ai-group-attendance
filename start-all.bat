@echo off
setlocal
title AI Group Attendance - One-Click Startup

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT_DIR%\scripts\start-all.ps1" -RootDir "%ROOT_DIR%" %*
set "EXIT_CODE=%ERRORLEVEL%"

echo.
if "%EXIT_CODE%" NEQ "0" (
    echo [ERROR] Startup encountered an issue. Check "%ROOT_DIR%\logs\startup.log" for details.
)
if "%~1"=="" pause
exit /b %EXIT_CODE%
