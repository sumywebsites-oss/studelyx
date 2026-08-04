@echo off
title Study8 Sync Server
cd /d "%~dp0"
if exist "GOOGLE-CLIENT-ID.txt" set /p "STUDY8_GOOGLE_CLIENT_ID="<"GOOGLE-CLIENT-ID.txt"
echo Study8 server: http://192.168.50.221:4178
echo Keep this window open while syncing the phone and computer.
if defined STUDY8_GOOGLE_CLIENT_ID (echo Google sign-in: enabled) else (echo Google sign-in: disabled - email/password still works)
echo.
npm run server
pause
