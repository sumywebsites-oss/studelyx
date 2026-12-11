import { db } from '../database/db'
import { isHomeworkView } from './homeworkPresentation'

export async function saveHomeworkView(userId: string, settingsId: string, value: unknown) {
  if (!isHomeworkView(value)) throw new Error('Невідомий вигляд ДЗ / Неизвестный вид ДЗ')
  await db.transaction('rw', db.settings, async () => {
    const settings = await db.settings.get(settingsId)
    if (!settings || settings.userId !== userId) throw new Error('Налаштування профілю не знайдено / Настройки профиля не найдены')
    // Update one field only; concurrent theme/layout changes must remain intact.
    if (await db.settings.update(settings.id, { homeworkView: value }) !== 1) throw new Error('Не вдалося зберегти вигляд / Не удалось сохранить вид')
  })
}
