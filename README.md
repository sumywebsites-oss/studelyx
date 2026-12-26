[![Studelyx · Расписание, задания и учебники](docs/github/cover.svg)](https://studelyx.web.app/)

<p align="center">
  <a href="https://studelyx.web.app/"><b>Официальный сайт</b></a>　·　
  <a href="https://study8-503812.web.app/"><b>Открыть в браузере</b></a>　·　
  <a href="https://github.com/sumywebsites-oss/studelyx/releases">Все загрузки</a>　·　
  <a href="CHANGELOG.md">Что нового</a>　·　
  <a href="https://send.monobank.ua/jar/32Q4cw4XoP">♡ Поддержать разработчика</a>
</p>

## Начать со Studelyx

Утром открой расписание и подключись к уроку. После занятия добавь фотографию задания, открой нужную страницу учебника и запусти таймер фокуса. Можно начать с локального профиля и подключить синхронизацию позже.

**[Скачать Studelyx 1.0.5 RC3 UI12 для Windows x64](https://github.com/sumywebsites-oss/studelyx/releases/download/windows-rust/Studelyx-Install-v3-1.0.5-RC3-UI12-x64.exe)** · [Контрольная сумма](https://github.com/sumywebsites-oss/studelyx/releases/download/windows-rust/Studelyx-Install-v3-1.0.5-RC3-UI12-x64.exe.sha256)

Это предварительный выпуск для Windows 10 и 11. Для Android 8 и новее доступна [сборка 16 (APK)](https://github.com/sumywebsites-oss/studelyx/releases/download/windows-rust/Studelyx-1.0.5-RC3-UI12-build16.apk) · [Контрольная сумма](https://github.com/sumywebsites-oss/studelyx/releases/download/windows-rust/Studelyx-1.0.5-RC3-UI12-build16.apk.sha256). Сведения о новых версиях и ссылки для загрузки есть на [сайте](https://studelyx.web.app/#download-app).

![Расписание и учебники на главной странице Studelyx](docs/github/home.jpg)

| В течение дня | Что можно сделать |
| --- | --- |
| До уроков | Импортировать расписание с фотографии, проверить время и поставить напоминание |
| На занятии | Найти материал, открыть PDF, записать заметку и сохранить страницу |
| После уроков | Добавить домашнее задание, проверить сроки и выделить время на работу |
| На другом устройстве | Войти в аккаунт и выбрать, какие данные переносить |

## Обновления и помощь

- [Журнал изменений](CHANGELOG.md) объединяет выпуски 1.0.5 и показывает подготовку к RC4 отдельно.
- [Сообщить об ошибке](https://github.com/sumywebsites-oss/studelyx/issues) можно без паролей, кодов входа и снимков с личными данными.
- [Поддержать разработчика через monobank](https://send.monobank.ua/jar/32Q4cw4XoP) можно добровольно. Для использования Studelyx это не требуется.

### Ветки разработки

| [alpha](https://github.com/sumywebsites-oss/studelyx/tree/alpha) | [beta](https://github.com/sumywebsites-oss/studelyx/tree/beta) | [rc](https://github.com/sumywebsites-oss/studelyx/tree/rc) | [releases](https://github.com/sumywebsites-oss/studelyx/tree/releases) |
| --- | --- | --- | --- |
| Первые эксперименты | Проверка функций | Кандидаты на выпуск | Подготовленные выпуски |

Ветки созданы от общей базы исходников. Установщики и их версии опубликованы в [GitHub Releases](https://github.com/sumywebsites-oss/studelyx/releases). В этой части репозитория доступна ранняя сборка с Electron. Ветка пока не содержит исходников оболочки Windows на Rust из UI12.

## Локальный запуск

Установите Node.js 22.13 или новее и выполните в каталоге проекта.

```sh
npm ci
npm run dev
```

Откройте [localhost:5173](http://localhost:5173). Эта команда запускает интерфейс и локальный сервер синхронизации. Для установки веб-приложения на телефон по сети нужен HTTPS.

| Задача | Команда |
| --- | --- |
| Собрать веб-версию | `npm run build` |
| Запустить собранную версию с локальным сервером | `npm run server` |
| Запустить веб-панель администратора для разработки | `npm run admin:dev` |
| Собрать отладочный APK на Windows с Android SDK и JDK | `npm run android:apk` |

Библиотеку можно наполнить собственными PDF. Для собственного Firebase-проекта задайте веб-конфигурацию в `src/services/firebase.ts` и положите клиентский файл Android в `android/app/google-services.json`. О подключении телефона к личному серверу и переносе данных читайте в [руководстве по синхронизации](docs/LOCAL-SYNC.md).

Для сборки Windows соберите [модуль калькулятора](native/calculator-engine/README.md). Файлы для локальной диктовки, версии и контрольные суммы перечислены в [описании голосового модуля](electron/native/overlay-speech/NOTICE.txt).

### Для разработчиков

[Локальная синхронизация](docs/LOCAL-SYNC.md) · [Облачный сервер](docs/development/CLOUD-DEPLOY.md) · [Microsoft Teams](docs/development/MICROSOFT_TEAMS_SETUP.md) · [Сборка для тестирования Google Play](docs/development/PLAY-PUBLISHING.md)

Сценарии сборки для Windows лежат в [scripts/windows](scripts/windows).

---

© 2026 Studelyx Team. Права на сторонние библиотеки и материалы принадлежат их авторам.
