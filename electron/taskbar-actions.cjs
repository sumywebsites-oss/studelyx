// Jump List commands are a fixed allowlist, never arbitrary URLs or executable actions.
const ROUTES={focus:'/homework/focus',automation:'/settings?section=schedule&scheduleSection=auto-open',statistics:'/statistics',settings:'/settings',home:'/',schedule:'/schedule',homework:'/homework',books:'/books'};
function taskbarRoute(argv){
 const argument=Array.isArray(argv)?argv.find(v=>typeof v==='string'&&v.startsWith('--studelyx-page=')):undefined;
 const key=argument?.slice('--studelyx-page='.length);
 return Object.hasOwn(ROUTES,key)?ROUTES[key]:undefined;
}
function taskbarCategories(program,locale='uk'){
 const labels=locale.startsWith('ru')?['Фокус-режим','Автоматизация уроков','Статистика','Настройки','Открыть Studelyx','Расписание','Домашние задания','Учебники']:locale.startsWith('uk')?['Фокус-режим','Автоматизація уроків','Статистика','Налаштування','Відкрити Studelyx','Розклад','Домашні завдання','Підручники']:['Focus mode','Lesson automation','Statistics','Settings','Open Studelyx','Schedule','Homework','Textbooks'];
 return [{type:'tasks',items:Object.keys(ROUTES).map((key,i)=>({type:'task',title:labels[i],program,args:`--studelyx-page=${key}`,iconPath:program,iconIndex:0,description:`Studelyx · ${labels[i]}`}))}];
}
function installTaskbarActions(app,program,log=()=>{}){
 try{const result=app.setJumpList(taskbarCategories(program,app.getLocale()));if(result!=='ok')log('Jump List',result);return result}
 catch(error){log('Jump List',error.message);return 'error'}
}
module.exports={taskbarRoute,taskbarCategories,installTaskbarActions};
