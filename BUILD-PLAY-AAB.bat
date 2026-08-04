@echo off
title Study8 Play Internal Sharing Builder
set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
set "ANDROID_HOME=C:\Users\danyk\AppData\Local\Android\Sdk"
cd /d "%~dp0"
call npm run build:android:play
if errorlevel 1 goto failed
cd android
call gradlew.bat bundleDebug
if errorlevel 1 goto failed
cd ..
copy /Y "android\app\build\outputs\bundle\debug\app-debug.aab" "Study8-1.0-play-debug.aab" >nul
echo.
echo AAB ready for Google Play Internal App Sharing:
echo %CD%\Study8-1.0-play-debug.aab
echo.
echo This lightweight build starts without bundled PDF textbooks.
pause
exit /b 0
:failed
echo.
echo Build failed. Keep this window open and copy the error message.
pause
exit /b 1
