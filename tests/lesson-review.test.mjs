import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canReviewLesson, makeLessonReview, reviewCount, reviewSummary, reviewTarget, validReviewDate } from '../src/services/lessonReviewModel.ts'

const lesson = { userId:'u', id:'l1', occurrenceDate:'2026-09-19', subjectId:'history', subject:{nameUk:'Історія'}, teacher:'Учитель', lessonNumber:2, startTime:'08:50', endTime:'09:30' }
const now=new Date('2026-09-19T10:00:00'),target=reviewTarget(lesson)
const create=(draft={answers:2,praise:'',note:''})=>makeLessonReview(target,draft,undefined,now)
test('review requires a valid dated occurrence, not a weekly template',()=>{
  assert.equal(reviewTarget({...lesson,occurrenceDate:undefined}),undefined)
  assert.equal(validReviewDate('2026-02-29'),false)
  assert.equal(validReviewDate('2024-02-29'),true)
  assert.equal(validReviewDate('2026-09-31'),false)
  assert.equal(canReviewLesson({...target,startTime:'25:00'},now),false)
  assert.throws(()=>makeLessonReview({...target,date:'2026-09-20'},{answers:1,praise:'',note:''},undefined,now))
})
test('review editing preserves its historical subject, teacher and bell times',()=>{
  const saved=create()
  const edited=makeLessonReview({...target,subjectId:'new',teacher:'New',startTime:'23:00'}, {answers:3,praise:0,note:'Edited'},saved,now)
  assert.equal(edited.id,saved.id);assert.equal(edited.revision,2);assert.equal(edited.createdAt,saved.createdAt)
  assert.equal(edited.subjectId,'history');assert.equal(edited.teacher,'Учитель');assert.equal(edited.startTime,'08:50')
  assert.throws(()=>makeLessonReview({...target,userId:'foreign'},{answers:1,praise:0,note:''},saved,now))
  assert.throws(()=>makeLessonReview({...target,date:'2026-09-18'},{answers:1,praise:0,note:''},saved,now))
  assert.throws(()=>makeLessonReview({...target,startTime:'23:00'}, {answers:1,praise:0,note:''},{...saved,deletedAt:now.toISOString()},now),'recreating a removed review still checks the new target time')
})
test('blank and zero are distinct; no empty records or overlong notes',()=>{
  assert.throws(()=>create({answers:'',praise:'',note:'   '}))
  assert.throws(()=>create({answers:0,praise:'',note:'x'.repeat(2001)}))
  assert.equal(create({answers:'',praise:'',note:' note '}).note,'note')
  const onlyNote=create({answers:'',praise:'',note:'note'}),zero=create({answers:0,praise:0,note:''})
  const stats=reviewSummary([onlyNote,zero,{...create(),deletedAt:'removed'}],target.date,target.date)
  assert.equal(stats.rows.length,2);assert.equal(stats.answers,0);assert.equal(stats.answersRecorded,1);assert.equal(stats.praiseRecorded,1)
  assert.equal(stats.subjects[0].answersRecorded,1)
  assert.equal(reviewSummary([zero],'2026-09-20','2026-09-21').rows.length,0)
  assert.equal(reviewSummary([zero],target.date,target.date,'other').rows.length,0)
})
test('lesson review is unavailable before the lesson and snapshots the occurrence', () => {
  const target = reviewTarget(lesson)
  assert.ok(target)
  assert.equal(canReviewLesson(target, new Date('2026-09-19T08:49:59')), false)
  assert.equal(canReviewLesson(target, new Date('2026-09-19T08:50:00')), true)
  const row = makeLessonReview(target, { answers:'2', praise:1, note:'Хорошо объяснил тему' }, undefined, new Date('2026-09-19T09:31:00'))
  assert.deepEqual({answers:row.answers,praise:row.praise,subjectName:row.subjectName,revision:row.revision},{answers:2,praise:1,subjectName:'Історія',revision:1})
})
test('review counts are optional, bounded and summarized per subject', () => {
  assert.equal(reviewCount(''), undefined); assert.equal(reviewCount('0'), 0)
  assert.throws(() => reviewCount('-1')); assert.throws(() => reviewCount('1.5')); assert.throws(() => reviewCount('1001'))
  const target=reviewTarget(lesson); const first=makeLessonReview(target,{answers:2,praise:1,note:''},undefined,new Date('2026-09-19T09:00:00'))
  const second=makeLessonReview({...target,lessonId:'l2',lessonNumber:3,startTime:'09:40',endTime:'10:20'}, {answers:3,praise:0,note:''},undefined,new Date('2026-09-19T10:21:00'))
  const summary=reviewSummary([first,second],'2026-09-19','2026-09-19','history')
  assert.deepEqual({answers:summary.answers,praise:summary.praise,lessons:summary.subjects[0].lessons},{answers:5,praise:1,lessons:2})
})
