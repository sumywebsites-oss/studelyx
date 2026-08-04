@echo off
title StudyFlow Android Builder
set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
set "ANDROID_HOME=C:\Users\danyk\AppData\Local\Android\Sdk"
cd /d "%~dp0"
call npm run build:android
if errorlevel 1 goto failed
cd android
call gradlew.bat assembleDebug
if errorlevel 1 goto failed
cd ..
copy /Y "android\app\build\outputs\apk\debug\app-debug.apk" "StudyFlow-1.4-full-with-books.apk" >nul
echo.
echo APK ready: %CD%\StudyFlow-1.4-full-with-books.apk
pause
exit /b 0
:failed
echo.
echo Build failed. Keep this window open and copy the error message.
pause
exit /b 1
