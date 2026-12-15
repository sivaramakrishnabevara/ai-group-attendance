@echo off
setlocal
title AI Group Attendance - Service Status Check

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT_DIR%\scripts\check-status.ps1"
set "EXIT_CODE=%ERRORLEVEL%"

echo.
if "%~1"=="" pause
exit /b %EXIT_CODE%
