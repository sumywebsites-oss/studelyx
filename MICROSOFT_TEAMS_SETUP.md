# Подключение Microsoft Teams к StudyFlow

StudyFlow получает только классы, задания, сроки и статус сдачи через Microsoft Graph. Пароль Microsoft не передаётся приложению, а видеозвонки продолжают открываться в официальном Microsoft Teams.

## Что должен сделать администратор школы

1. Открыть [Microsoft Entra — регистрации приложений](https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade) и создать регистрацию `StudyFlow`.
2. Выбрать тип аккаунтов **Accounts in any organizational directory** для использования в разных школах или только каталог своей школы.
3. В разделе **Authentication** включить **Allow public client flows**. Секрет приложения создавать не нужно.
4. В **API permissions → Microsoft Graph → Delegated permissions** добавить:
   - `User.Read`
   - `EduRoster.ReadBasic`
   - `EduAssignments.ReadBasic`
5. Администратор Microsoft 365 должен предоставить согласие организации для образовательных разрешений.
6. Скопировать **Application (client) ID**. Если приложение однокаталожное, также скопировать **Directory (tenant) ID**.

## Что сделать в StudyFlow

1. Открыть **Настройки → Microsoft Teams → Настройка приложения Microsoft**.
2. Вставить Client ID.
3. Оставить каталог `organizations` для многокаталожной регистрации либо вставить Tenant ID школы.
4. Нажать **Сохранить**, затем **Подключить школьный аккаунт**.
5. Ввести показанный одноразовый код на официальной странице Microsoft.
6. Нажать **Обновить задания** в карточке Teams или кнопку **Teams** во вкладке «Домашние задания».

Поддерживаются только школьные/рабочие учётные записи Microsoft 365 Education. Личные аккаунты Microsoft образовательный Graph API не поддерживает.
