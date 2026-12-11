function normalizeTrayLesson(value,now=Date.now()){
 if(!value||!['lesson','next'].includes(value.phase)||typeof value.title!=='string'||!Number.isFinite(value.start)||!Number.isFinite(value.end)||value.end<=value.start||value.end-value.start>86400000||Math.abs(value.start-now)>8*86400000)return null;
 return {phase:value.phase,title:value.title.replace(/[\r\n\t]/g,' ').slice(0,100),start:value.start,end:value.end,updatedAt:now};
}
module.exports={normalizeTrayLesson};
