import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
import {cleanSettingsLayouts,cleanSettingsTemplates,validSettingsLayouts,validSettingsTemplates,overlappingSettingsBlocks,type SettingsScopeLayout,type SettingsLayoutTemplate} from './settingsLayoutModel'

export async function saveSettingsScopeLayout(userId:string,scope:string,next:SettingsScopeLayout|null,expected:SettingsScopeLayout|undefined,templates?:{next:SettingsLayoutTemplate[];expected:SettingsLayoutTemplate[]}){
 if(!validSettingsLayouts({version:1,scopes:{[scope]:next??{}}}))throw Error('Некорректный макет / Некоректний макет')
 if(next&&overlappingSettingsBlocks(next))throw Error('Блоки пересекаются / Блоки перетинаються')
 if(templates&&!validSettingsTemplates(templates.next))throw Error('Некорректный шаблон / Некоректний шаблон')
 await db.transaction('rw',db.settings,async()=>{
  if(useAppStore.getState().userId!==userId)throw Error('Профиль изменился / Профіль змінився')
  const settings=await db.settings.where('userId').equals(userId).first()
  if(!settings)throw Error('Профиль не найден / Профіль не знайдено')
  const layouts=cleanSettingsLayouts(settings.settingsLayouts)
  if(JSON.stringify(layouts.scopes[scope])!==JSON.stringify(expected))throw Error('Макет изменён в другом окне. Отмени черновик и открой редактор заново. / Макет змінено в іншому вікні. Скасуй чернетку й відкрий редактор знову.')
  if(templates){
   if(JSON.stringify(layouts.templates?.[scope]??[])!==JSON.stringify(templates.expected))throw Error('Шаблоны изменены в другом окне. Открой редактор заново. / Шаблони змінено в іншому вікні. Відкрий редактор знову.')
   layouts.templates={...layouts.templates,[scope]:cleanSettingsTemplates(templates.next)}
  }
  if(next)layouts.scopes[scope]=next;else delete layouts.scopes[scope]
  if(!validSettingsLayouts(layouts))throw Error('Слишком много макетов / Забагато макетів')
  await db.settings.update(settings.id,{settingsLayouts:layouts})
  if(useAppStore.getState().userId!==userId)throw Error('Профиль изменился / Профіль змінився')
 })
}
