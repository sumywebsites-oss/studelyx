import type {Book, GradeEntry, Homework, ScheduleLesson, Subject} from '../types/index.ts'
import {homeworkOverdue, homeworkRemaining} from './homeworkOverview.ts'
import {weightedGradeAverage} from './grades.ts'
export function subjectOverview(subject:Subject, data:{books:Book[];homework:Homework[];grades:GradeEntry[];lessons:ScheduleLesson[]}, now=new Date()) {
 const books=data.books.filter(row=>row.subjectId===subject.id),tasks=data.homework.filter(row=>row.subjectId===subject.id),grades=data.grades.filter(row=>row.subjectId===subject.id)
 return {subject,debts:tasks.filter(row=>homeworkOverdue(row,now)).length,remaining:tasks.filter(homeworkRemaining).length,average:weightedGradeAverage(grades),gradeCount:grades.length,progress:books.length?Math.round(books.reduce((sum,book)=>sum+Math.max(0,Math.min(100,book.progress||0)),0)/books.length):0,teachers:[...new Set(data.lessons.filter(row=>row.subjectId===subject.id&&row.isActive).map(row=>row.teacher?.trim()).filter(Boolean))]}
}
export type SubjectSort='name'|'debts'|'grades'|'progress'
export function sortSubjectOverviews(rows:ReturnType<typeof subjectOverview>[],sort:SubjectSort,ru:boolean) {
 return [...rows].sort((a,b)=>{
  const score=sort==='debts'?b.debts-a.debts:sort==='grades'?(Number(b.gradeCount>0)-Number(a.gradeCount>0)||b.average-a.average):sort==='progress'?b.progress-a.progress:0
  return score||(ru?a.subject.nameRu:a.subject.nameUk).localeCompare(ru?b.subject.nameRu:b.subject.nameUk)
 })
}
