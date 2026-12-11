// Windows can accept a request without presenting a banner (quiet hours, policy,
// notification centre). Never confuse dispatch with a confirmed `show` event.
function deliverNotification(notification, timeoutMs=4000) {
  return new Promise(resolve=>{
    let timer,finished=false;
    const done=result=>{if(finished)return;finished=true;clearTimeout(timer);notification.removeListener('show',shown);notification.removeListener('failed',failed);resolve(result)};
    const shown=()=>done({shown:true,delivery:'shown'});
    const failed=(_event,error)=>done({shown:false,delivery:'failed',reason:'failed',error:String(error||'Windows notification failed')});
    notification.once('show',shown);notification.once('failed',failed);
    timer=setTimeout(()=>done({shown:true,delivery:'unconfirmed'}),timeoutMs);
    try{notification.show()}catch(error){failed(null,error)}
  });
}
module.exports={deliverNotification};
