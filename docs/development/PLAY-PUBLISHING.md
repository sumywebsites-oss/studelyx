# Studelyx: закрытая публикация в Google Play

Для варианта «приложение доступно только тому, у кого есть ссылка» используется **Google Play Internal App Sharing**.

Готовый файл для загрузки: `Studelyx-1.0-play-debug.aab`.

## Почему это отдельная сборка

- Play-сборка не содержит встроенные PDF-учебники.
- У нового пользователя библиотека сначала пустая; книги можно добавить в «Мастерской» или загрузить самому.
- Обычная `Studelyx-1.0-Beta-debug.apk` со встроенными учебниками остаётся без изменений и подходит для ручной установки.
- Это также снижает риск претензий Google Play к правам на распространение издательских PDF.

## Что необходимо сделать один раз

1. Включить двухэтапную аутентификацию Google-аккаунта.
2. Зарегистрировать аккаунт разработчика Google Play. Оплату и подтверждение личности выполняет только владелец аккаунта.
3. В Google Cloud открыть существующий проект Studelyx и настроить Google Auth Platform.
4. Создать Web OAuth Client ID. Его значение записать одной строкой в `GOOGLE-CLIENT-ID.txt` рядом с `START-STUDELYX-SERVER.bat`.
5. Создать Android OAuth Client для пакета `ua.study8.app` и SHA-1 сертификата устанавливаемой сборки.

## Загрузка по закрытой ссылке

1. Открыть Play Console.
2. Выбрать приложение Studelyx.
3. Открыть «Тестирование и выпуск» → «Внутренний доступ к приложениям» (Internal app sharing).
4. Загрузить `Studelyx-1.0-play-debug.aab`.
5. Скопировать созданную Google Play ссылку и отправить её только нужным людям.

Ссылка Internal App Sharing действует 60 дней и допускает до 100 загрузок. На телефоне тестера нужно один раз включить внутренний доступ к приложениям в настройках Google Play. Для постоянного доступа лучше использовать «Внутреннее тестирование»: до 100 заранее указанных Google-аккаунтов и отдельная ссылка вступления.

После первой загрузки Internal App Sharing Google переподписывает приложение. В Play Console нужно скопировать SHA-1 сертификата Internal App Sharing и создать для него ещё один Android OAuth Client с тем же package name `ua.study8.app`. Иначе Google-вход будет работать у APK, но не у версии, установленной по Play-ссылке.

## Повторная сборка

Запустить `scripts\windows\BUILD-PLAY-AAB.bat` либо выполнить:

```powershell
npm run android:aab:play
```

Полная локальная APK по-прежнему собирается через `scripts\windows\BUILD-ANDROID-APK.bat`.

Официальные справки:

- Internal App Sharing: https://support.google.com/googleplay/android-developer/answer/9844679
- Internal testing: https://support.google.com/googleplay/android-developer/answer/9845334
- Требования к новым личным аккаунтам: https://support.google.com/googleplay/android-developer/answer/14151465
