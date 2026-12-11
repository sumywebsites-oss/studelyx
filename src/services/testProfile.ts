import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
import {createUserProfile} from './setup'
import {defaultSchedulePreferences} from './scheduleModel'
import {makeLessonReview} from './lessonReviewModel'
import type {HomeworkStatus,Language,ScheduleLesson} from '../types'

const dateAt=(offset:number,now:Date)=>{const date=new Date(now);date.setDate(date.getDate()+offset);return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`}
export async function createTestProfile(ownerId:string,language:Language){
 const owner=await db.users.get(ownerId)
 if(!owner||owner.testProfile||useAppStore.getState().userId!==ownerId)throw Error('Сначала открой свой основной профиль / Спочатку відкрий свій основний профіль')
 const ru=language==='ru',now=new Date(),stamp=now.toISOString(),today=dateAt(0,now)
 // Self-authored offline sample. It contains no private book or lesson data.
 const {PDFDocument,rgb}=await import('pdf-lib'),pdf=await PDFDocument.create()
 for(let i=0;i<5;i++){
  const page=pdf.addPage([500,700]);page.drawText(i===0?'Studelyx demo textbook':i===1?'Introduction and contents':'Chapter '+(i-1),{x:45,y:625,size:23})
  page.drawText(i<2?'Front matter - no printed page number':'Try highlighting, drawing and adding a note.',{x:45,y:580,size:14})
  if(i===1)page.drawText('Chapter 1: PDF sheet 3 / printed page 1',{x:45,y:530,size:14})
  if(i>=2){page.drawRectangle({x:45,y:160,width:410,height:330,borderColor:rgb(.65,.72,.8),borderWidth:1});page.drawText(String(i-1),{x:245,y:28,size:12})}
 }
 const bytes=await pdf.save(),data=new Blob([Uint8Array.from(bytes).buffer],{type:'application/pdf'})
 return db.transaction('rw',db.tables,async()=>{
  if(useAppStore.getState().userId!==ownerId||!(await db.users.get(ownerId)))throw Error('Профиль изменился / Профіль змінився')
  const uid=await createUserProfile({name:ru?'Тестовый профиль':'Тестовий профіль',grade:8,classLetter:'Тест',language,theme:'dark',includeBooks:false,includeSources:false})
  await db.users.update(uid,{testProfile:{ownerId,seedVersion:1},publicProfile:false})
  await db.settings.update('settings-'+uid,{fontFamily:'Inter',interfaceSounds:false,schedulePreferences:{...defaultSchedulePreferences,days:[1,2,3,4,5,6,7],bellView:'cards'},showSaturday:true})
  const fileId=crypto.randomUUID(),bookId=crypto.randomUUID()
  await db.files.add({id:fileId,userId:uid,name:'Studelyx-demo.pdf',type:'application/pdf',data,size:data.size,createdAt:stamp})
  await db.books.add({id:bookId,userId:uid,subjectId:'algebra',titleRu:'Демо-учебник · Алгебра',titleUk:'Демо-підручник · Алгебра',author:'Studelyx · тестовые материалы',year:now.getFullYear(),publisher:'Studelyx',grade:8,color:'#7669f3',descriptionRu:'Два вступительных листа и три страницы для проверки нумерации, параграфов и пометок.',descriptionUk:'Два вступні аркуші й три сторінки для перевірки нумерації, параграфів і позначок.',sourceType:'local',fileId,pageCount:5,currentPage:3,progress:60,createdAt:stamp})
  await db.notebooks.bulkAdd([
   {id:crypto.randomUUID(),userId:uid,subjectId:'algebra',title:ru?'Алгебра · пробная тетрадь':'Алгебра · пробний зошит',kind:'digital',pages:[ru?'Пиши прямо на странице.\nПопробуй ручку, линейку, заливку, слои и отмену.':'Пиши просто на сторінці.\nСпробуй ручку, лінійку, заливку, шари й скасування.',''],fileIds:[],paper:{pattern:'grid',spacing:28,tone:'cream',margin:true},pageMeta:[{id:crypto.randomUUID(),title:ru?'Конспект':'Конспект',bookmarked:true},{id:crypto.randomUUID(),title:ru?'Черновик':'Чернетка'}],createdAt:stamp,updatedAt:stamp},
   {id:crypto.randomUUID(),userId:uid,subjectId:'algebra',title:ru?'Печатная тетрадь · PDF':'Друкований зошит · PDF',kind:'printed',pages:[],fileIds:[fileId],createdAt:stamp,updatedAt:stamp},
   {id:crypto.randomUUID(),userId:uid,subjectId:'biology',title:ru?'Биология · заметки':'Біологія · нотатки',kind:'digital',pages:[ru?'Строение клетки\nЗдесь можно записать свой конспект.':'Будова клітини\nТут можна записати свій конспект.'],fileIds:[],paper:{pattern:'ruled',spacing:28,tone:'white',margin:true},createdAt:stamp,updatedAt:stamp}
  ])
  const subjects=['algebra','geometry','biology','english'],lessons:ScheduleLesson[]=[]
  for(let day=1;day<=7;day++)for(let n=1;n<=4;n++)lessons.push({id:crypto.randomUUID(),userId:uid,scheduleId:'main-'+uid,dayOfWeek:day,lessonNumber:n,subjectId:subjects[(day+n-2)%4],teacher:ru?'Пример учителя '+n:'Приклад учителя '+n,classroom:String(20+n),bellPeriodId:`regular-${uid}-${n}`,color:['#7669f3','#4a9dcc','#3cae83','#d6a34a'][n-1],note:ru?'Тестовый урок — можно менять':'Тестовий урок — можна змінювати',online:false,onlineUrl:'',meal:n===2,mealNote:n===2?(ru?'Обед после урока':'Обід після уроку'):'',isActive:true,...(subjects[(day+n-2)%4]==='algebra'?{materials:[{id:crypto.randomUUID(),title:ru?'Демо-учебник':'Демо-підручник',bookId,page:3}]}:{})})
  await db.scheduleLessons.bulkAdd(lessons)
  const states:HomeworkStatus[]=['pending','progress','done','archived']
  await db.homework.bulkAdd(Array.from({length:12},(_,i)=>({id:crypto.randomUUID(),userId:uid,subjectId:subjects[i%4],title:(ru?'Пробное задание ':'Пробне завдання ')+(i+1),description:ru?'Выполни пример, проверь очередь Focus и измени статус.':'Виконай приклад, перевір чергу Focus і зміни статус.',assignedDate:dateAt(-4,now),dueDate:dateAt(i<4?-2:i<8?0:1,now),status:states[i%4],attachments:[],personalNote:'',exercise:String(i+1),...(i%4===0?{bookId,page:3,paragraphs:'§ 1'}:{})})))
  await db.grades.bulkAdd(Array.from({length:6},(_,i)=>({id:crypto.randomUUID(),userId:uid,subjectId:subjects[i%4],value:8+i%5,date:dateAt(-i,now),note:ru?'Демо-оценка':'Демо-оцінка',kind:'classwork' as const,createdAt:stamp})))
  for(let i=1;i<=3;i++){const date=dateAt(-i,now),day=new Date(date+'T12:00:00').getDay()||7,lesson=lessons.find(l=>l.dayOfWeek===day)!
   await db.lessonReviews.add(makeLessonReview({userId:uid,lessonId:lesson.id,date,subjectId:lesson.subjectId,subjectName:lesson.subjectId,teacher:lesson.teacher,lessonNumber:1,startTime:'08:30',endTime:'09:15'},{answers:i,praise:1,note:ru?'Пример итога урока':'Приклад підсумку уроку'},undefined,now))}
  await db.schoolEvents.add({id:crypto.randomUUID(),userId:uid,title:ru?'Пробная контрольная':'Пробна контрольна',startDate:dateAt(2,now),endDate:dateAt(2,now),type:'exam',color:'#d6a34a',createdAt:stamp})
  await db.answers.add({id:crypto.randomUUID(),userId:uid,subjectId:'algebra',bookId,exercise:'1',page:3,conditionRu:'Реши: x + 2 = 5',conditionUk:'Розв’яжи: x + 2 = 5',answer:'x = 3',stepsRu:['Вычитаем 2 из обеих частей.','x = 5 − 2 = 3.'],stepsUk:['Віднімаємо 2 з обох частин.','x = 5 − 2 = 3.'],explanationRu:'Пробный ответ для проверки редактора.',explanationUk:'Пробна відповідь для перевірки редактора.',createdAt:stamp})
  await db.moods.add({id:crypto.randomUUID(),userId:uid,date:today,mood:4,note:ru?'Тестовый день':'Тестовий день',createdAt:stamp,updatedAt:stamp})
  if(useAppStore.getState().userId!==ownerId)throw Error('Профиль изменился / Профіль змінився')
  return uid
 })
}
