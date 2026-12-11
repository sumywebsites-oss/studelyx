import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
import {settingsTransferPatch,type SettingsGroup} from './settingsTransferModel'
export async function importSelectedSettings(userId:string,input:unknown,selected:SettingsGroup[]) {
 const patch=settingsTransferPatch(input,selected)
 await db.transaction('rw',db.settings,async()=>{
  const settings=await db.settings.where('userId').equals(userId).first()
  if(!settings||useAppStore.getState().userId!==userId)throw new Error('Профіль змінено / Профиль изменён')
  if(await db.settings.update(settings.id,patch)!==1)throw new Error('Не вдалося зберегти / Не удалось сохранить')
  if(useAppStore.getState().userId!==userId)throw new Error('Профіль змінено / Профиль изменён')
 })
 await useAppStore.getState().selectUser(userId)
}
