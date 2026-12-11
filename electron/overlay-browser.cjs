const {createHash}=require('node:crypto');

function createOverlayBrowser({WebContentsView},win,scope){
  const partition='studelyx-web-'+createHash('sha256').update(scope).digest('hex');
  const view=new WebContentsView({webPreferences:{partition,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,devTools:false,disableDialogs:true}});
  const contents=view.webContents;
  const session=contents.session;
  let target='',phase='loading',closed=false;
  const isWeb=url=>{try{return ['https:','http:'].includes(new URL(url).protocol)}catch{return false}};
  function send(){
    if(closed||win.isDestroyed())return;
    const address=contents.getURL();
    win.webContents.send('studelyx:overlay:browser',{phase,host:new URL(isWeb(address)?address:target).host,back:contents.navigationHistory.canGoBack()});
  }
  function bounds(rect){
    if(closed||!rect)return;
    const [w,h]=win.getContentSize();
    const clamp=(value,max)=>Math.min(max,Math.max(0,Math.round(value)));
    if(!['x','y','width','height'].every(key=>Number.isFinite(rect[key])))return;
    const x=clamp(rect.x,w),y=clamp(rect.y,h);
    view.setBounds({x,y,width:clamp(rect.width,w-x),height:clamp(rect.height,h-y)});
  }
  function navigate(url){
    target=url;phase='loading';view.setVisible(false);send();
    void contents.loadURL(url).catch(error=>{
      if(closed||error.code==='ERR_ABORTED'||target!==url)return;
      phase='error';view.setVisible(false);send();
    });
  }
  function close(){
    if(closed)return;
    closed=true;
    session.removeListener('will-download',cancelDownload);
    if(!win.isDestroyed()){
      win.contentView.removeChildView(view);
      win.webContents.send('studelyx:overlay:browser',{phase:'closed'});
      win.webContents.focus();
    }
    if(!contents.isDestroyed())contents.close();
  }
  const cancelDownload=event=>event.preventDefault();
  session.on('will-download',cancelDownload);
  session.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  session.setPermissionCheckHandler(()=>false);
  contents.setWindowOpenHandler(({url})=>{
    if(isWeb(url))navigate(url);
    return {action:'deny'};
  });
  for(const event of ['will-navigate','will-redirect']){
    contents.on(event,(e,url)=>{if(!isWeb(typeof url==='string'?url:e.url))e.preventDefault()});
  }
  contents.on('did-navigate',(_event,url)=>{if(isWeb(url)){target=url;send()}});
  contents.on('did-navigate-in-page',(_event,url,main)=>{if(main&&isWeb(url)){target=url;send()}});
  contents.on('did-finish-load',()=>{
    if(closed||phase==='error')return;
    phase='ready';view.setVisible(true);send();
  });
  contents.on('did-fail-load',(_event,code,_message,url,main)=>{
    if(!closed&&main&&code!==-3){if(isWeb(url))target=url;phase='error';view.setVisible(false);send()}
  });
  contents.on('before-input-event',(event,input)=>{
    if(input.type==='keyDown'&&input.key==='Escape'){event.preventDefault();close()}
  });
  win.contentView.addChildView(view);view.setVisible(false);
  return {get closed(){return closed},bounds,navigate,close,back(){if(contents.navigationHistory.canGoBack()){phase='loading';contents.navigationHistory.goBack()}},retry(){if(target)navigate(target)}};
}
module.exports={createOverlayBrowser};
