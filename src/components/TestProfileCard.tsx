import {useState} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {useNavigate} from 'react-router-dom'
import {ArrowLeft,FlaskConical,Play,Plus} from 'lucide-react'
import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
import {createTestProfile} from '../services/testProfile'
import type {Language,User} from '../types'
import './TestProfileCard.css'

export function TestProfileCard({language}:{language:Language}){
 const ru=language==='ru',uid=useAppStore(s=>s.userId)!,navigate=useNavigate(),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const result=useLiveQuery(async()=>({user:await db.users.get(uid),demo:await db.users.filter(u=>u.testProfile?.ownerId===uid).last()}),[uid])
 const open=async(create=false)=>{if(busy)return;setBusy(true);setError('');try{const id=create?await createTestProfile(uid,language):result?.demo?.id;if(id&&useAppStore.getState().userId===uid){await useAppStore.getState().selectUser(id);navigate('/')}}catch(reason){setError(String(reason))}finally{setBusy(false)}}
 return <section className="test-profile-card card" data-testid="test-profile-card"><h3><FlaskConical size={20}/>{ru?'Заполненный тестовый профиль':'Заповнений тестовий профіль'}</h3><p>{ru?'Отдельные примеры: расписание на неделю, две смены звонков, 12 ДЗ разных статусов, PDF, тетради, оценки, свои ответы и итоги уроков. Твои учебные данные не копируются и не меняются.':'Окремі приклади: розклад на тиждень, дві зміни дзвінків, 12 ДЗ різних статусів, PDF, зошити, оцінки, власні відповіді й підсумки уроків. Твої навчальні дані не копіюються й не змінюються.'}</p><small>{ru?'Это обычный локальный профиль с пометкой «Тест». Внешние аккаунты не подключаются, напоминания изначально выключены. Общие настройки Windows, например папка загрузок, остаются общими.':'Це звичайний локальний профіль із позначкою «Тест». Зовнішні акаунти не підключаються, нагадування спочатку вимкнені. Загальні налаштування Windows, як-от папка завантажень, залишаються спільними.'}</small>
  {result?.user?.testProfile?<p>{ru?'Ты уже в тестовом профиле. Для нового примера вернись в основной.':'Ти вже в тестовому профілі. Для нового прикладу повернися до основного.'}</p>:<div className="settings-actions">{result?.demo&&<button type="button" className="primary-button" disabled={busy} onClick={()=>void open()}><Play size={16}/>{ru?'Продолжить тест':'Продовжити тест'}</button>}<button type="button" className="secondary-button" disabled={busy||!result} onClick={()=>void open(true)}><Plus size={16}/>{busy?(ru?'Подготовка…':'Підготовка…'):result?.demo?(ru?'Создать новый пример':'Створити новий приклад'):(ru?'Создать тестовый профиль':'Створити тестовий профіль')}</button></div>}
  {error&&<p role="alert">{error}</p>}
 </section>
}
export function TestProfileBanner({user,language}:{user?:User;language:Language}){
 const navigate=useNavigate(),[error,setError]=useState(''),ru=language==='ru'
 if(!user?.testProfile)return null
 const back=async()=>{try{const parent=await db.users.get(user.testProfile!.ownerId);if(parent&&!parent.testProfile)await useAppStore.getState().selectUser(parent.id);else useAppStore.getState().logout();navigate('/')}catch(reason){setError(String(reason))}}
 return <aside className="test-profile-banner" aria-label={ru?'Тестовый профиль':'Тестовий профіль'}><FlaskConical size={18}/><span>{ru?'Тестовый профиль · примеры можно изменять':'Тестовий профіль · приклади можна змінювати'}</span><button type="button" className="secondary-button" onClick={()=>void back()}><ArrowLeft size={16}/>{ru?'Вернуться в свой профиль':'Повернутися до свого профілю'}</button>{error&&<p role="alert">{error}</p>}</aside>
}
