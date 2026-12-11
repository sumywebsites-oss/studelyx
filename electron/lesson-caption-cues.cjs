const normalize = text => text.normalize('NFKC').toLowerCase().replaceAll('ё','е').replace(/[’ʼ]/g,"'").replace(/\s+/gu,' ').trim();
const words = text => normalize(text).match(/[\p{L}\p{N}']+/gu) || [];
function captionCues(text, names = '') {
  const line = normalize(text);
  const tokens = words(line).join(' ');
  const named = names.split(',').map(name=>words(name).join(' ')).filter(Boolean).some(name=>{
    const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const at=new RegExp('(?:^|[^\\p{L}\\p{N}])'+escaped+'(?=$|[^\\p{L}\\p{N}])','u');
    return at.test(line) && (new RegExp('^'+escaped+'\\s*[,!?]','u').test(line) || /(?:ответь|ответите|ты здесь|відпові|ти тут|твоя черга|твой ответ|your turn|are you there|can you answer)/u.test(line));
  });
  const excluded=/(?:^| )(?:не|ні|если|якщо|if|not|never|don't|dont|said|сказал|сказала|сказав|сказала)(?: |$)/u.test(tokens);
  const command=/(?:^| )(?:поднимите (?:пожалуйста )?(?:руки|руку)|підніміть (?:будь ласка )?(?:руки|руку)|raise (?:your |both )?hands?)(?: |$)/u.test(tokens);
  const individual=/(?:^| )(?:подними руку|підніми руку)(?: |$)/u.test(tokens);
  return {named,raise:!excluded && (command || (named && individual))};
}

// Ignore the caption already on screen at attachment and wait for a stable reading.
function createCaptionTracker() {
  let previous, processed=true, lastName=-Infinity, lastHand=-Infinity;
  return (text,names,now)=>{
    if(typeof text!=='string'){previous=undefined;processed=true;return {}}
    const line=normalize(text.slice(0,800));
    if(previous===undefined){previous=line;return {}}
    if(line!==previous){previous=line;processed=false;return {}}
    if(processed||!line)return {};
    processed=true;
    const cues=captionCues(line,names);
    const named=cues.named&&now-lastName>=30000,raise=cues.raise&&now-lastHand>=30000;
    if(named)lastName=now;
    if(raise)lastHand=now;
    return {named,raise};
  };
}
module.exports={captionCues,createCaptionTracker};

