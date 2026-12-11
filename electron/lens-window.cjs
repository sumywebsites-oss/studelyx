const path=require('node:path');
const {writeFile}=require('node:fs/promises');
const {cropOutline}=require('./lens-outline.cjs');
const {pathToFileURL}=require('node:url');
const {localOcr}=require('./lens-ocr.cjs');
const {cropRect,searchUrl}=require('./lens-policy.cjs');
const {readLensImage}=require('./lens-image.cjs');
const {DEFAULT_PROVIDER,isSearchProvider,searchProviders,DEFAULT_VISUAL_PROVIDER,findVisualProvider,visualProviders}=require('./search-providers.cjs');

function createLensWindow({electron,getState,getScope,saveSearchProvider=()=>{},saveVisualProvider=()=>{},hideForCapture=()=>{},recognize=localOcr,readImage=readLensImage,platform=process.platform,pause=ms=>new Promise(r=>setTimeout(r,ms))}) {
  const {BrowserWindow,screen,desktopCapturer,nativeImage,ipcMain,clipboard,shell}=electron;
  const supported=platform==='win32'&&!!(BrowserWindow&&screen&&desktopCapturer&&nativeImage&&clipboard);
  if(!supported)return {supported:false,show:async()=>false,sync(){},dispose(){},theme(){}};
  const page=path.join(__dirname,'lens.html'),url=pathToFileURL(page).href,channels=[];
  let win=null,scope='',generation=0,contentRevision=0,frame=null,crop=null,abort=null,expiry=null,palette={},reducedMotion=false,colorScheme='dark';
  let state={phase:'welcome',languages:[],error:'',text:''};
  let provider=DEFAULT_PROVIDER,visualProvider=DEFAULT_VISUAL_PROVIDER;
  const displays=()=>screen.getAllDisplays().map((d,i)=>({id:String(d.id),name:d.label||`Display ${i+1}`,width:d.bounds.width,height:d.bounds.height}));
  function valid(epoch){return generation===epoch&&win&&!win.isDestroyed()&&scope&&scope===getScope()&&getState().profileReady}
  // Palette, OCR and provider updates can reuse the same encoded bitmap.
  const previews=new WeakMap();
  function previewUrl(image){
    if(!image)return '';
    if(!previews.has(image))previews.set(image,image.toDataURL());
    return previews.get(image);
  }
  function payload(){return {...state,contentRevision,searchProvider:provider,searchProviders:searchProviders(getState().language),visualProvider,visualProviders:visualProviders.map(({id,name,method})=>({id,name,method})),canOpenFile:!!electron.dialog?.showOpenDialog,language:getState().language,palette,reducedMotion,colorScheme,displays:displays(),image:previewUrl(['selecting','cropping'].includes(state.phase)?frame:crop)}}
  function publish(){if(win&&!win.isDestroyed())win.webContents.send('studelyx:lens:state',payload())}
  function clear(){generation++;contentRevision++;abort?.abort();abort=null;clearTimeout(expiry);expiry=null;frame=null;crop=null;state={phase:'welcome',languages:state.languages,ocrReady:state.ocrReady,error:'',text:''}}
  function close(){const previous=win;win=null;scope='';clear();if(previous&&!previous.isDestroyed())previous.destroy()}
  function sync(){if(win&&(!getState().profileReady||scope!==getScope()))close()}
  electron.powerMonitor?.on('lock-screen',close);
  screen.on?.('display-removed',close);
  function trusted(event){sync();if(!win||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||event.senderFrame.url!==url)throw Error('untrusted-lens-request')}
  function normalBounds(){
    const area=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    const width=Math.min(880,area.width),height=Math.min(720,area.height);
    win.setBounds({x:area.x+Math.round((area.width-width)/2),y:area.y+Math.round((area.height-height)/2),width,height});
    win.setResizable(true);
  }
  async function show(){
    sync();if(!getState().profileReady||!getScope())return false;
    if(win){win.show();win.focus();return true}
    scope=getScope();clear();const epoch=generation;
    visualProvider=findVisualProvider(getState().lensVisualProvider)?.id||DEFAULT_VISUAL_PROVIDER;
    provider=isSearchProvider(getState().lensSearchProvider)?getState().lensSearchProvider:DEFAULT_PROVIDER;
    win=new BrowserWindow({width:880,height:720,frame:false,show:false,skipTaskbar:true,alwaysOnTop:true,backgroundColor:'#101821',title:'Studelyx Lens · Beta',webPreferences:{preload:path.join(__dirname,'lens-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,partition:'studelyx-lens'}});
    const opened=win;opened.setMenu(null);opened.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    opened.webContents.on('will-navigate',e=>e.preventDefault());opened.webContents.on('will-attach-webview',e=>e.preventDefault());
    opened.webContents.session.setPermissionRequestHandler((_w,_p,cb)=>cb(false));
    opened.on('closed',()=>{if(win===opened){win=null;scope='';clear()}});
    try {
      await opened.loadFile(page);if(!valid(epoch))return false;
      normalBounds();publish();opened.show();opened.focus();
      const controller=new AbortController();abort=controller;
      const result=await recognize({action:'languages'},{signal:controller.signal});
      if(valid(epoch)){state.languages=Array.isArray(result.languages)?result.languages:[];state.ocrReady=result.ok===true;publish()}
      return true;
    }catch{if(valid(epoch))close();return false}
  }
  async function capture(displayId){
    if(!['welcome','preview'].includes(state.phase))throw Error('busy');
    const display=screen.getAllDisplays().find(d=>String(d.id)===displayId);if(!display)throw Error('display-unavailable');
    const languages=state.languages,ocrReady=state.ocrReady;clear();state={phase:'capturing',languages,ocrReady,error:'',text:''};
    const epoch=generation;win.hide();hideForCapture();
    try{
      await pause(180);if(!valid(epoch))return;
      const scale=Math.min(display.scaleFactor||1,4096/Math.max(display.bounds.width,display.bounds.height));
      const sources=await desktopCapturer.getSources({types:['screen'],thumbnailSize:{width:Math.round(display.bounds.width*scale),height:Math.round(display.bounds.height*scale)},fetchWindowIcons:false});
      if(!valid(epoch))return;
      const source=sources.find(s=>s.display_id===String(display.id));
      if(!source||source.thumbnail.isEmpty())throw Error('capture-failed');
      // Normalize DPI to bitmap pixels. Never infer the display from source order.
      frame=nativeImage.createFromBuffer(source.thumbnail.toPNG());
      if(frame.isEmpty())throw Error('capture-failed');
      state.phase='selecting';win.setResizable(false);win.setBounds(display.bounds);publish();win.show();win.focus();
      expiry=setTimeout(close,180000);
    }catch{if(valid(epoch)){frame=null;state.phase='welcome';state.error='capture-failed';normalBounds();publish();win.show();win.focus()}}
  }
  function select(rect){
    if(!['selecting','cropping'].includes(state.phase)||!frame)throw Error('no-capture');
    crop=rect?.kind==='outline' ? cropOutline(frame,rect.points,nativeImage) : frame.crop(cropRect(rect,frame.getSize()));
    frame=null;clearTimeout(expiry);
    contentRevision++;state.phase='preview';state.text='';state.error='';normalBounds();publish();return contentRevision;
  }
  function recrop(){
    if(state.phase!=='preview'||!crop)throw Error('no-selection');
    frame=crop;crop=null;state.phase='cropping';state.error='';publish();
  }
  function cancelSelection(){
    if(state.phase==='cropping'){crop=frame;frame=null;state.phase='preview';state.error=''}
    else if(state.phase==='selecting')clear();
    else throw Error('no-selection');
    normalBounds();publish();
  }
  async function openFile(){
    if(!['welcome','preview'].includes(state.phase))throw Error('busy');
    if(!electron.dialog?.showOpenDialog)throw Error('file-unavailable');
    const previous=state;state={...state,phase:'importing',error:''};const epoch=generation;publish();
    try{
      const choice=await electron.dialog.showOpenDialog(win,{title:'Studelyx Lens · PNG / JPEG',properties:['openFile','dontAddToRecent'],filters:[{name:'PNG / JPEG',extensions:['png','jpg','jpeg']}]});
      if(!valid(epoch))return;
      if(choice.canceled||!choice.filePaths?.length){state=previous;publish();return}
      const bytes=await readImage(choice.filePaths[0]);if(!valid(epoch))return;
      let image=nativeImage.createFromBuffer(bytes);if(image.isEmpty())throw Error('invalid-image');
      const size=image.getSize();if(Math.max(size.width,size.height)>4096)image=image.resize({width:Math.max(1,Math.round(size.width*4096/Math.max(size.width,size.height)))});
      clear();crop=image;state.phase='preview';publish();
    }catch(error){if(valid(epoch)){state={...previous,error:error.message==='image-too-large'?'image-too-large':'invalid-image'};publish()}}
  }
  async function ocr(language){
    if(state.phase!=='preview'||!crop)throw Error('no-selection');
    if(!state.languages.some(l=>l.tag===language))throw Error('language-unavailable');
    const epoch=++generation;abort?.abort();abort=new AbortController();state.phase='recognizing';state.error='';publish();
    let image=crop;const size=crop.getSize();if(Math.max(size.width,size.height)>2600)image=crop.resize({width:Math.round(size.width*2600/Math.max(size.width,size.height))});
    const png=image.toPNG();if(png.length>16000000){state.phase='preview';state.error='image-too-large';publish();return}
    try{
      const result=await recognize({action:'recognize',language,image:png.toString('base64')},{signal:abort.signal});
      if(!valid(epoch))return;
      contentRevision++;state.phase='preview';state.text=typeof result.text==='string'?result.text.slice(0,20000):'';
      state.error=result.ok?(state.text?'':'no-text'):(['ocr-timeout','language-unavailable'].includes(result.error)?result.error:'ocr-unavailable');publish();
    }catch{if(valid(epoch)){state.phase='preview';state.error='ocr-unavailable';publish()}}
  }
  function handle(name,fn){const channel='studelyx:lens:'+name;channels.push(channel);ipcMain.handle(channel,(event,input)=>{trusted(event);return fn(input)})}
  handle('state',payload);
  handle('capture',capture);
  handle('select',select);
  handle('open-file',openFile);
  handle('recrop',recrop);
  handle('cancel-selection',cancelSelection);
  handle('ocr',ocr);
  handle('provider',id=>{
    if(!['welcome','preview'].includes(state.phase))throw Error('busy');
    if(!isSearchProvider(id))throw Error('invalid-search-provider');
    try{saveSearchProvider(id)}catch{throw Error('search-provider-save-failed')}
    provider=id;publish();
  });
  handle('visual-provider',id=>{
    if(!['welcome','preview','selecting','cropping'].includes(state.phase))throw Error('busy');
    if(!findVisualProvider(id))throw Error('invalid-search-provider');
    try{saveVisualProvider(id)}catch{throw Error('search-provider-save-failed')}
    visualProvider=id;publish();
  });
  handle('close',close);
  handle('clear',()=>{clear();normalBounds();publish()});
  handle('copy-image',()=>{if(state.phase!=='preview'||!crop)throw Error('no-selection');clipboard.writeImage(crop)});
  handle('visual-search',async input=>{
    const revision=typeof input==='number'?input:input?.revision;
    const engine=findVisualProvider(typeof input==='number'?DEFAULT_VISUAL_PROVIDER:input?.provider);
    if(!engine||engine.id!==visualProvider)throw Error('invalid-search-provider');
    if(state.phase!=='preview'||!crop||revision!==contentRevision)throw Error('no-selection');
    const epoch=generation;
    const current=()=>valid(epoch)&&revision===contentRevision&&state.phase==='preview'&&visualProvider===engine.id;
    if(engine.method==='file'){
      const choice=await electron.dialog.showSaveDialog(win,{defaultPath:'Studelyx-Lens.png',filters:[{name:'PNG',extensions:['png']}],properties:['showOverwriteConfirmation','dontAddToRecent']});
      if(choice.canceled||!choice.filePath||!current())return;
      try{await writeFile(choice.filePath,crop.toPNG())}catch{throw Error('visual-save-failed')}
      if(!current())return;
    }else clipboard.writeImage(crop);
    try{await shell.openExternal(engine.url)}catch{throw Error(engine.method==='file'?'visual-file-browser-failed':'visual-browser-failed')}
    if(current())win.hide();
  });
  handle('copy-text',text=>{if(state.phase!=='preview'||typeof text!=='string'||!text.trim()||text.length>20000)throw Error('invalid-text');clipboard.writeText(text)});
  handle('search',async input=>{if(state.phase!=='preview'||!crop)throw Error('no-selection');if(input?.provider!==provider)throw Error('invalid-search-provider');await shell.openExternal(searchUrl(input?.text,input?.confirmed,input?.provider,getState().language))});
  return {supported,show,sync,theme(value,reduce=false,scheme='dark'){palette=value;reducedMotion=reduce;colorScheme=scheme;publish()},dispose(){close();electron.powerMonitor?.removeListener('lock-screen',close);screen.removeListener?.('display-removed',close);for(const channel of channels)ipcMain.removeHandler(channel)}};
}
module.exports={createLensWindow};
