@echo off
setlocal
title Studelyx Android Builder
cd /d "%~dp0..\.."
if not defined JAVA_HOME if exist "%ProgramFiles%\Android\Android Studio\jbr" set "JAVA_HOME=%ProgramFiles%\Android\Android Studio\jbr"
if not defined ANDROID_HOME if exist "%LOCALAPPDATA%\Android\Sdk" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
call npm run android:apk
if errorlevel 1 goto failed
set "APK_NAME=Studelyx-1.0-Beta-debug.apk"
copy /Y "android\app\build\outputs\apk\debug\app-debug.apk" "%APK_NAME%" >nul
if errorlevel 1 goto failed
echo.
echo APK ready: "%CD%\%APK_NAME%"
pause
exit /b 0
:failed
echo.
echo Build failed. Keep this window open and copy the error message.
pause
exit /b 1
