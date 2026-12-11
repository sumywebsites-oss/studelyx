import {useCallback,useEffect,useRef,useState} from 'react'

type Kind='camera'|'microphone'
type Session={token:number;stream?:MediaStream;audio?:AudioContext;timer?:ReturnType<typeof setInterval>}
type DeviceState={busy:boolean;stream?:MediaStream;error:string}
const idle=():DeviceState=>({busy:false,error:''})
const release=(session:Session)=>{
  session.token++
  session.stream?.getTracks().forEach(track=>{track.onended=null;track.stop()});session.stream=undefined
  clearInterval(session.timer);session.timer=undefined
  if(session.audio)void session.audio.close().catch(()=>{});session.audio=undefined
}

/** Local preview only: no recording, upload, peer connection or persisted device IDs. */
export function useLessonDevices(ru:boolean){
  const sessions=useRef<Record<Kind,Session>>({camera:{token:0},microphone:{token:0}}),alive=useRef(false)
  const [state,setState]=useState<Record<Kind,DeviceState>>({camera:idle(),microphone:idle()})
  const [devices,setDevices]=useState<MediaDeviceInfo[]>([]),[level,setLevel]=useState(0)
  const supported=!!navigator.mediaDevices?.getUserMedia
  const refresh=useCallback(async()=>{try{const list=await navigator.mediaDevices?.enumerateDevices();if(alive.current&&list)setDevices(list)}catch{/* Labels stay optional until permission is granted. */}},[])
  const stop=useCallback((kind:Kind)=>{release(sessions.current[kind]);if(alive.current){setState(s=>({...s,[kind]:idle()}));if(kind==='microphone')setLevel(0)}},[])
  const stopAll=useCallback(()=>{stop('camera');stop('microphone')},[stop])
  useEffect(()=>{
    alive.current=true;void refresh()
    const hidden=()=>{if(document.visibilityState==='hidden')stopAll()}
    document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',stopAll)
    navigator.mediaDevices?.addEventListener('devicechange',refresh)
    return()=>{alive.current=false;stopAll();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',stopAll);navigator.mediaDevices?.removeEventListener('devicechange',refresh)}
  },[refresh,stopAll])
  const start=async(kind:Kind,deviceId:string)=>{
    const session=sessions.current[kind];release(session);const token=session.token
    if(kind==='microphone')setLevel(0)
    setState(s=>({...s,[kind]:{busy:true,error:''}}))
    try{
      if(!supported)throw new DOMException('Media unavailable','NotSupportedError')
      const selected=deviceId?{deviceId:{exact:deviceId}}:{}
      const stream=await navigator.mediaDevices.getUserMedia(kind==='camera'?{video:{...selected,width:{ideal:640},height:{ideal:360}},audio:false}:{audio:{...selected,echoCancellation:true,noiseSuppression:true},video:false})
      if(!alive.current||session.token!==token){stream.getTracks().forEach(t=>t.stop());return}
      session.stream=stream
      for(const track of stream.getTracks())track.onended=()=>stop(kind)
      if(kind==='microphone'){
        const audio=new AudioContext();session.audio=audio
        const analyser=audio.createAnalyser();analyser.fftSize=512
        audio.createMediaStreamSource(stream).connect(analyser) // Never connect to speakers.
        const samples=new Uint8Array(analyser.fftSize)
        await audio.resume()
        if(!alive.current||session.token!==token)return
        session.timer=setInterval(()=>{analyser.getByteTimeDomainData(samples);let sum=0;for(const sample of samples)sum+=((sample-128)/128)**2;setLevel(Math.min(100,Math.round(Math.sqrt(sum/samples.length)*350)))},100)
      }
      setState(s=>({...s,[kind]:{busy:false,error:'',stream}}));void refresh()
    }catch(error){
      if(!alive.current||session.token!==token)return
      release(session)
      const name=error instanceof DOMException?error.name:''
      const message=name==='NotAllowedError'||name==='SecurityError'
        ?(ru?'Доступ запрещён. Разреши камеру или микрофон для Studelyx в настройках конфиденциальности Windows или браузера.':'Доступ заборонено. Дозволь камеру чи мікрофон для Studelyx у налаштуваннях приватності Windows або браузера.')
        :name==='NotFoundError'||name==='OverconstrainedError'
          ?(ru?'Устройство не найдено. Подключи его или выбери другое.':'Пристрій не знайдено. Підключи його або вибери інший.')
          :name==='NotReadableError'
            ?(ru?'Устройство занято или недоступно. Закрой другое приложение, использующее его, и повтори.':'Пристрій зайнятий або недоступний. Закрий інший застосунок, який його використовує, і повтори.')
            :(ru?'Не удалось запустить проверку устройства. Попробуй ещё раз в приложении или в браузере с HTTPS.':'Не вдалося запустити перевірку пристрою. Спробуй ще раз у застосунку або браузері з HTTPS.')
      setState(s=>({...s,[kind]:{busy:false,error:message}}))
    }
  }
  return{state,devices,level,supported,start,stop,stopAll}
}
