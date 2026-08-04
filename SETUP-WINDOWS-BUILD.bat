@echo off
setlocal
cd /d "%~dp0"

title StudyFlow Windows Setup

echo ==========================================
echo   StudyFlow - настройка сборки для Windows
echo ==========================================
echo.

if not exist "package.json" (
  echo ОШИБКА: package.json не найден.
  echo Положи этот файл в корень проекта Study8,
  echo рядом с папками src, android, dist и node_modules.
  pause
  exit /b 1
)

echo [1/5] Установка Electron и electron-builder...
call npm install --save-dev electron electron-builder
if errorlevel 1 goto :error

echo [2/5] Создание electron\main.cjs...
if not exist "electron" mkdir "electron"

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$content = @'
const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 650,
    title: 'StudyFlow',
    backgroundColor: '#151922',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
'@; Set-Content -Path 'electron\main.cjs' -Value $content -Encoding UTF8"
if errorlevel 1 goto :error

echo [3/5] Обновление package.json...
node -e "const fs=require('fs');const p=JSON.parse(fs.readFileSync('package.json','utf8'));p.main='electron/main.cjs';p.scripts=p.scripts||{};p.scripts['windows:dev']='tsc -b && vite build --base ./ && electron .';p.scripts['windows:build']='tsc -b && vite build --base ./ && electron-builder --win nsis';p.build={...(p.build||{}),appId:'com.studyflow.app',productName:'StudyFlow',directories:{...((p.build||{}).directories||{}),output:'release-windows'},files:['dist/**/*','electron/**/*','package.json'],win:{...((p.build||{}).win||{}),target:'nsis',artifactName:'StudyFlow-Setup-${version}.${ext}'},nsis:{...((p.build||{}).nsis||{}),oneClick:false,allowToChangeInstallationDirectory:true,createDesktopShortcut:true,createStartMenuShortcut:true,shortcutName:'StudyFlow'}};fs.writeFileSync('package.json',JSON.stringify(p,null,2)+'\n');"
if errorlevel 1 goto :error

echo [4/5] Проверка настроек...
call npm run
if errorlevel 1 goto :error

echo [5/5] Сборка установщика Windows...
call npm run windows:build
if errorlevel 1 goto :error

echo.
echo ==========================================
echo   ГОТОВО
echo ==========================================
echo.
echo Установщик находится в папке:
echo   release-windows
echo.
echo Имя файла примерно:
echo   StudyFlow-Setup-1.5.0.exe
echo.
pause
exit /b 0

:error
echo.
echo ==========================================
echo   СБОРКА НЕ УДАЛАСЬ
echo ==========================================
echo.
echo Пришли скрин ошибки из этого окна.
pause
exit /b 1
