import {useEffect,useRef,useState} from 'react'
import {Camera,ExternalLink,Mic,ShieldCheck} from 'lucide-react'
import {Modal} from './Modal'
import {useLessonDevices} from '../hooks/useLessonDevices'
import type {Language} from '../types'
import './LessonDeviceCheck.css'

export function LessonDeviceCheck({language,joinUrl,subject,onClose,onJoin}:{language:Language;joinUrl:string;subject:string;onClose:()=>void;onJoin?:()=>void}){
  const ru=language==='ru',check=useLessonDevices(ru),video=useRef<HTMLVideoElement>(null)
  const [camera,setCamera]=useState(''),[microphone,setMicrophone]=useState('')
  const close=()=>{check.stopAll();onClose()}
  useEffect(()=>{const element=video.current;if(!element)return;element.srcObject=check.state.camera.stream??null;return()=>{element.srcObject=null}},[check.state.camera.stream])
  return <Modal open wide className="lesson-device-dialog" title={ru?'Подключение к уроку':'Підключення до уроку'} onClose={close}>
    <div className="lesson-device-body">
      <p className="lesson-device-subject">{subject}</p>
      <p className="lesson-device-hint">{ru?'Можно войти сразу или сначала проверить камеру и микрофон. Проверка необязательна.':'Можна увійти відразу або спочатку перевірити камеру й мікрофон. Перевірка необов’язкова.'}</p>
      <p className="lesson-device-privacy"><ShieldCheck size={18}/><span>{ru?'Проверка только на этом устройстве. Видео и звук не записываются и не отправляются. При закрытии окна или переходе к уроку устройства выключаются.':'Перевірка лише на цьому пристрої. Відео й звук не записуються та не надсилаються. При закритті вікна або переході до уроку пристрої вимикаються.'}</span></p>
      {!check.supported&&<p role="alert">{ru?'В этом окружении доступ к устройствам недоступен. Урок можно открыть без проверки.':'У цьому середовищі доступ до пристроїв недоступний. Урок можна відкрити без перевірки.'}</p>}
      <div className="lesson-device-grid">
        <section aria-label={ru?'Проверка камеры':'Перевірка камери'}>
          <h3><Camera size={18}/>{ru?'Камера':'Камера'}</h3>
          <label>{ru?'Устройство':'Пристрій'}<select value={camera} disabled={check.state.camera.busy} onChange={e=>{setCamera(e.target.value);if(check.state.camera.stream)void check.start('camera',e.target.value)}}><option value="">{ru?'Камера по умолчанию':'Камера за замовчуванням'}</option>{check.devices.filter(d=>d.kind==='videoinput'&&d.deviceId).map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||`Камера ${i+1}`}</option>)}</select></label>
          <div className="lesson-camera-preview" data-active={!!check.state.camera.stream}><video ref={video} autoPlay muted playsInline aria-label={ru?'Предпросмотр камеры':'Попередній перегляд камери'}/>{!check.state.camera.stream&&<span><Camera size={32}/>{ru?'Камера выключена':'Камеру вимкнено'}</span>}</div>
          <button className="secondary-button" disabled={!check.supported} onClick={()=>check.state.camera.stream||check.state.camera.busy?check.stop('camera'):void check.start('camera',camera)}>{check.state.camera.busy?(ru?'Отменить включение камеры':'Скасувати ввімкнення камери'):check.state.camera.stream?(ru?'Выключить камеру':'Вимкнути камеру'):(ru?'Включить камеру':'Увімкнути камеру')}</button>
          {check.state.camera.error&&<p role="alert" className="form-error">{check.state.camera.error}</p>}
        </section>
        <section aria-label={ru?'Проверка микрофона':'Перевірка мікрофона'}>
          <h3><Mic size={18}/>{ru?'Микрофон':'Мікрофон'}</h3>
          <label>{ru?'Устройство':'Пристрій'}<select value={microphone} disabled={check.state.microphone.busy} onChange={e=>{setMicrophone(e.target.value);if(check.state.microphone.stream)void check.start('microphone',e.target.value)}}><option value="">{ru?'Микрофон по умолчанию':'Мікрофон за замовчуванням'}</option>{check.devices.filter(d=>d.kind==='audioinput'&&d.deviceId).map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||`${ru?'Микрофон':'Мікрофон'} ${i+1}`}</option>)}</select></label>
          <div className="lesson-mic-preview"><Mic size={32}/><p>{check.state.microphone.stream?(ru?'Скажи несколько слов — шкала должна двигаться.':'Скажи кілька слів — шкала має рухатися.'):(ru?'Микрофон выключен':'Мікрофон вимкнено')}</p><meter aria-label={ru?'Уровень микрофона':'Рівень мікрофона'} min={0} max={100} value={check.level}/><small>{ru?'Звук не воспроизводится в динамиках, чтобы не было эха.':'Звук не відтворюється в динаміках, щоб не було луни.'}</small></div>
          <button className="secondary-button" disabled={!check.supported} onClick={()=>check.state.microphone.stream||check.state.microphone.busy?check.stop('microphone'):void check.start('microphone',microphone)}>{check.state.microphone.busy?(ru?'Отменить включение микрофона':'Скасувати ввімкнення мікрофона'):check.state.microphone.stream?(ru?'Выключить микрофон':'Вимкнути мікрофон'):(ru?'Проверить микрофон':'Перевірити мікрофон')}</button>
          {check.state.microphone.error&&<p role="alert" className="form-error">{check.state.microphone.error}</p>}
        </section>
      </div>
      <p className="lesson-device-hint">{ru?'Проверка не меняет настройки Teams, Zoom или Meet. При входе выбери нужные устройства в самом сервисе.':'Перевірка не змінює налаштування Teams, Zoom або Meet. Під час входу вибери потрібні пристрої в самому сервісі.'}</p>
    </div>
    <footer className="lesson-device-footer"><button className="secondary-button" onClick={close}>{ru?'Отмена':'Скасувати'}</button><a className="primary-button" href={joinUrl} target="_blank" rel="noopener noreferrer" onClick={()=>{onJoin?.();close()}}>{ru?'Войти в урок':'Увійти в урок'}<ExternalLink size={16}/></a></footer>
  </Modal>
}
