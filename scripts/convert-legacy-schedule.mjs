// Offline conversion only. Never imports a file into a profile or overwrites the source.
import {readFile, writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {subjects as catalog} from '../src/data/seed.ts'
import {validateSchedulePackage, MAX_PACKAGE_BYTES} from '../shared/schedulePackage.ts'

export function convertLegacySchedule(input, subjects = catalog) {
  const fail = message => {throw new Error(message)}
  if(!input || input.version!==2 || input.app || input.format) fail('Expected an old schedule-only v2 export, not a full backup.')
  const keys=['version','schedules','scheduleLessons','bellSchedules','bellPeriods','scheduleExceptions','schoolCalendar','schoolEvents']
  if(Object.keys(input).some(key=>!keys.includes(key)))fail('Unknown top-level fields: automatic conversion stopped to avoid losing data.')
  for(const key of keys.slice(1))if(!Array.isArray(input[key]) || input[key].some(row=>!row || typeof row!=='object' || Array.isArray(row)))fail('Invalid table: '+key)
  if(input.schedules.length!==1 || !input.schedules[0].active)fail('Select exactly one active timetable before conversion.')
  if(input.scheduleExceptions.length)fail('One-off replacements or actual times require a separate migration; they will not be silently discarded.')
  if(input.schoolEvents.some(e=>e.type==='personal'))fail('The file contains private events; a schedule package cannot carry them.')
  const lessons=input.scheduleLessons, periods=input.bellPeriods, templates=input.bellSchedules, owner=input.schedules[0].userId
  if(keys.slice(1).some(key=>input[key].some(row=>row.userId!==owner)))fail('Mixed profile owners in the old file.')
  if(lessons.some(l=>l.scheduleId!==input.schedules[0].id || l.isActive===false))fail('Mixed or inactive lessons require manual review.')
  if(lessons.some(l=>l.meal || l.mealNote || l.materials?.length || l.replaceSubjectMaterials || l.subgroupId || l.weekType))fail('Additional lesson settings require manual review; conversion stopped.')
  const active=templates.filter(t=>t.active)
  if(active.length!==1)fail('Exactly one active bell template is required.')
  const bellMap=new Map(templates.map((b,i)=>[b.id,'b'+i]))
  if(bellMap.size!==templates.length || periods.some(p=>!bellMap.has(p.templateId)))fail('Duplicate templates or orphan bell periods.')
  const used=[...new Set(lessons.map(l=>l.subjectId))]
  const subjectMap=new Map(used.map((id,i)=>[id,'s'+i]))
  const safeUrl=value=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password}catch{return false}}
  let promotedNotes=0
  const convertedLessons=lessons.map(l=>{
    let url=l.onlineUrl || ''
    if(l.note?.trim()) {
      const note=l.note.trim()
      if(!safeUrl(note) || (url && url!==note))fail('A lesson has a non-link note. Preserve that note manually before conversion.')
      if(!url){url=note;promotedNotes++}
    }
    return {day:l.dayOfWeek,number:l.lessonNumber,subject:subjectMap.get(l.subjectId),teacher:l.teacher??'',room:l.classroom??'',color:l.color,url,materials:[]}
  }).sort((a,b)=>a.day-b.day||a.number-b.number)
  const result=validateSchedulePackage({
    format:'studelyx-schedule',version:3,kind:'schedule',createdAt:new Date().toISOString(),appVersion:'1.0.5-RC1',title:input.schedules[0].name||'Мій розклад',
    subjects:used.map(id=>{const s=subjects.find(s=>s.id===id);if(!s)fail('Unknown subject requires a name mapping: '+id);return {key:subjectMap.get(id),name:s.nameUk,color:s.color}}),
    bells:templates.map(b=>({key:bellMap.get(b.id),name:b.nameUk||b.nameRu,shift:b.shift,periods:periods.filter(p=>p.templateId===b.id).map(p=>({number:p.lessonNumber,start:p.startTime,end:p.endTime})).sort((a,b)=>a.number-b.number)})),
    activeBell:bellMap.get(active[0].id),lessons:convertedLessons,books:[],
    calendar:input.schoolCalendar.map(c=>{if(c.bellScheduleId&&!bellMap.has(c.bellScheduleId))fail('Unknown calendar bell template.');return {date:c.date,type:c.type,title:c.title??'',bell:c.bellScheduleId?bellMap.get(c.bellScheduleId):''}}),
    events:input.schoolEvents.map(e=>({title:e.title,start:e.startDate,end:e.endDate,type:e.type,...(e.startTime?{startTime:e.startTime}:{}),...(e.endTime?{endTime:e.endTime}:{})})),
  })
  const onlineWithoutUrl=lessons.filter((l,i)=>l.online&&!l.onlineUrl&&!l.note?.trim()).length
  return {package:result,summary:{lessons:result.lessons.length,subjects:result.subjects.length,bellTemplates:result.bells.length,bellPeriods:periods.length,calendarDays:result.calendar.length,events:result.events.length,promotedNotes,onlineWithoutUrl}}
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const [source,output]=process.argv.slice(2)
  if(!source||!output||resolve(source)===resolve(output))throw Error('Usage: node scripts/convert-legacy-schedule.mjs INPUT.json NEW-OUTPUT.json')
  const bytes=await readFile(source)
  if(bytes.length>MAX_PACKAGE_BYTES)throw Error('Schedule file is too large.')
  const {package:value,summary}=convertLegacySchedule(JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,'')))
  await writeFile(output,JSON.stringify(value,null,2)+'\n',{encoding:'utf8',flag:'wx'})
  console.log(JSON.stringify({output:resolve(output),...summary,note:'v3 restores the online flag only when a lesson URL exists. Source file and current profile are unchanged.'},null,2))
}
