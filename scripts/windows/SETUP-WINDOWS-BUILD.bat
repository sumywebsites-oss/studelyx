@echo off
setlocal
title Studelyx Windows Setup
cd /d "%~dp0..\.."
call npm ci
if errorlevel 1 exit /b 1
call npm run windows:build -- --publish never
exit /b %errorlevel%
