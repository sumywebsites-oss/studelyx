function setupOverlayMicrophone({txt,$}){
  const mic=$('mic'), feedback=$('feedback'), query=$('query');
  const sampleRate=16000;
  const picker=$('mic-settings'), panel=$('mic-panel'), devices=$('input-device');
  let active=null, listing=0;
  function preferredDevice(){
    try{return localStorage.getItem('voice-input')||'default'}catch{return 'default'}
  }
  function closePicker(){
    if(panel.hidden)return;
    listing++;panel.hidden=true;picker.setAttribute('aria-expanded','false');
    void window.tray.voice('cancel').catch(()=>{});
  }
  async function openPicker(){
    if(!panel.hidden){closePicker();return}
    if(active)cancel();
    const version=++listing;
    panel.hidden=false;picker.setAttribute('aria-expanded','true');
    feedback.textContent='';
    const defaultLabel=txt('По умолчанию в Windows','За замовчуванням у Windows','Windows default');
    devices.replaceChildren(new Option(defaultLabel,'default'));
    devices.disabled=true;
    let stream;
    try{
      await window.tray.voice('begin');
      if(version!==listing)return;
      let inputs=await navigator.mediaDevices.enumerateDevices();
      if(version!==listing)return;
      if(!inputs.some(d=>d.kind==='audioinput'&&d.label)){
        stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
        if(version!==listing)return;
        inputs=await navigator.mediaDevices.enumerateDevices();
      }
      if(version!==listing)return;
      for(const input of inputs.filter(d=>d.kind==='audioinput'&&d.deviceId&&!['default','communications'].includes(d.deviceId))){
        devices.add(new Option(input.label||txt('Микрофон','Мікрофон','Microphone')+' '+devices.length,input.deviceId));
      }
      const preferred=preferredDevice();
      if([...devices.options].some(option=>option.value===preferred))devices.value=preferred;
      else if(preferred!=='default'){
        const missing=new Option(txt('Сохранённый микрофон отключён','Збережений мікрофон відключено','Saved microphone disconnected'),preferred,true,true);
        missing.disabled=true;devices.add(missing);
      }
    }catch{
      if(version===listing)feedback.textContent=txt('Не удалось получить список микрофонов. Проверьте доступ в Windows.','Не вдалося отримати список мікрофонів. Перевірте доступ у Windows.','Could not list microphones. Check microphone access in Windows.');
    }finally{
      stream?.getTracks().forEach(track=>track.stop());
      if(version===listing){
        void window.tray.voice('cancel').catch(()=>{});
        devices.disabled=false;devices.focus();
      }
    }
  }
  picker.onclick=openPicker;
  devices.onchange=()=>{try{localStorage.setItem('voice-input',devices.value)}catch{}closePicker();mic.focus()};
  function closePanels(){closePicker();cancel()}
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!panel.hidden){e.preventDefault();e.stopImmediatePropagation();closePicker();picker.focus()}
  },true);

  function refresh(){
    const label=active?.phase==='listening'
      ?txt('Завершить запись','Завершити запис','Finish recording')
      :active?txt('Отменить голосовой ввод','Скасувати голосове введення','Cancel voice input')
      :txt('Голосовой ввод','Голосове введення','Voice input');
    const deviceLabel=txt('Выбрать микрофон','Обрати мікрофон','Choose microphone');
    picker.title=deviceLabel;picker.setAttribute('aria-label',deviceLabel);$('device-label').textContent=txt('Микрофон','Мікрофон','Microphone');
    mic.title=label;mic.setAttribute('aria-label',label);
    mic.setAttribute('aria-pressed',String(!!active));
  }
  function release(session){
    clearTimeout(session.timer);
    session.stream?.getTracks().forEach(track=>track.stop());
    if(session.node){session.node.port.onmessage=null;session.node.disconnect()}
    if(session.context&&session.context.state!=='closed')void session.context.close().catch(()=>{});
  }
  function cancel(){
    if(!active)return;
    const session=active;active=null;
    release(session);void window.tray.voice('cancel').catch(()=>{});
    feedback.textContent='';refresh();
  }
  function failed(session,error){
    if(active!==session)return;
    cancel();
    const access=error?.name==='NotAllowedError', missing=['NotFoundError','OverconstrainedError'].includes(error?.name);
    feedback.textContent=access?txt('Разрешите доступ к микрофону в настройках Windows.','Дозвольте доступ до мікрофона у налаштуваннях Windows.','Allow microphone access in Windows settings.')
      :missing?txt('Микрофон не найден. Выберите другой стрелкой рядом с микрофоном.','Мікрофон не знайдено. Оберіть інший стрілкою поруч із мікрофоном.','Microphone unavailable. Choose another using the arrow beside the microphone.')
      :txt('Не удалось распознать речь. Попробуйте ещё раз или включите диктовку Windows.','Не вдалося розпізнати мовлення. Спробуйте ще раз або увімкніть диктування Windows.','Could not recognize speech. Try again or use Windows voice typing.');
    $('windows-voice').hidden=false;
  }
  async function finish(session){
    if(active!==session||session.phase!=='listening')return;
    release(session);
    if(!session.hasSpeech||session.length<sampleRate/4){
      cancel();
      feedback.textContent=txt('Речи не слышно. Попробуйте ещё раз.','Мовлення не чути. Спробуйте ще раз.','No speech heard. Try again.');
      return;
    }
    session.phase='transcribing';refresh();
    feedback.textContent=txt('Распознаю речь…','Розпізнаю мовлення…','Transcribing…');
    const samples=new Int16Array(session.length);
    let offset=0;
    for(const chunk of session.chunks){samples.set(chunk,offset);offset+=chunk.length}
    try{
      const text=await window.tray.voice('transcribe',samples.buffer);
      if(active!==session)return;
      if(text){
        const prefix=query.value.trimEnd();
        query.value=(prefix?prefix+' '+text:text).slice(0,query.maxLength);
        query.dispatchEvent(new Event('input',{bubbles:true}));
      }
      feedback.textContent=text?'':txt('Речь не распознана. Попробуйте ещё раз.','Мовлення не розпізнано. Спробуйте ще раз.','No words recognized. Try again.');
      active=null;refresh();query.focus({preventScroll:true});
    }catch(error){failed(session,error)}
  }
  async function start(){
    const session={phase:'starting',length:0,chunks:[],lastSpeech:0,voiced:0,hasSpeech:false};
    closePicker();active=session;refresh();
    $('windows-voice').hidden=true;
    feedback.textContent=txt('Подключаю микрофон…','Підключаю мікрофон…','Opening microphone…');
    try{
      await window.tray.voice('begin');
      if(active!==session)return;
      const device=preferredDevice();
      const stream=await navigator.mediaDevices.getUserMedia({audio:{...(device==='default'?{}:{deviceId:{exact:device}}),channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
      if(active!==session){stream.getTracks().forEach(track=>track.stop());return}
      session.stream=stream;
      session.context=new AudioContext({sampleRate});
      await session.context.audioWorklet.addModule('overlay-audio-worklet.js');
      if(active!==session)return;
      const source=session.context.createMediaStreamSource(stream);
      const node=new AudioWorkletNode(session.context,'overlay-pcm',{channelCount:1,channelCountMode:'explicit'});
      session.node=node;
      node.port.onmessage=({data})=>{
        if(active!==session||session.phase!=='listening')return;
        session.chunks.push(data);session.length+=data.length;
        let sum=0;
        for(const value of data)sum+=value*value;
        if(Math.sqrt(sum/data.length)>100){
          session.voiced+=data.length;session.lastSpeech=session.length;
          if(session.voiced>=sampleRate*.12)session.hasSpeech=true;
        }
        if(session.length>=sampleRate*14||(!session.hasSpeech&&session.length>sampleRate*6)
          ||(session.hasSpeech&&session.length-session.lastSpeech>sampleRate*1.25))void finish(session);
      };
      source.connect(node);node.connect(session.context.destination);
      await session.context.resume();
      if(active!==session)return;
      session.phase='listening';refresh();
      feedback.textContent=txt('Слушаю… Нажмите микрофон, чтобы закончить.','Слухаю… Натисніть мікрофон, щоб завершити.','Listening… Click the microphone to finish.');
      session.timer=setTimeout(()=>void finish(session),14500);
    }catch(error){failed(session,error)}
  }
  mic.onclick=()=>{if(!active)void start();else if(active.phase==='listening')void finish(active);else cancel()};
  window.tray.onHidden(closePanels);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)closePanels()});
  return {cancel:closePanels,refresh};
}
