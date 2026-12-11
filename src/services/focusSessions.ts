import { db } from '../database/db'
import {emitInterfaceSound} from './interfaceSounds'
import { homeworkRemaining } from './homeworkOverview'
import { homeworkTitle } from './homeworkModel'
import { FOCUS_LEASE_MS, nextFocusTask, settleFocus, type FocusSession } from './focusModel'
import { createFocusWorld, focusWorld, type FocusPresentation } from './focusStrategy'

// A fresh document gets a fresh owner. Leases also protect against simultaneous tabs.
export const focusOwner = crypto.randomUUID()
export type FocusAction = 'pause' | 'resume' | 'complete' | 'skip' | 'finish'

/** Explicitly delete only finished history in this profile. Never touch tasks or a running timer. */
export async function deleteFocusHistory(userId: string, ids?: string[]) {
  return db.transaction('rw', db.focusSessions, async () => {
    const rows = await db.focusSessions.where('userId').equals(userId).toArray()
    const targets = rows.filter(row => row.phase === 'finished' && !row.activeUserId && (!ids || ids.includes(row.id)))
    await db.focusSessions.bulkDelete(targets.map(row => row.id))
    return targets.length
  })
}

/** An explicit append, never replacement or implicit completion of a saved queue. */
export async function appendFocusTask(userId:string,snapshot:FocusSession,homeworkId:string,now=Date.now()){
 return db.transaction('rw',[db.focusSessions,db.homework],async()=>{
  const session=await db.focusSessions.get(snapshot.id),item=await db.homework.get(homeworkId)
  if(!session||session.userId!==userId||session.activeUserId!==userId||session.revision!==snapshot.revision)throw Error('Черга вже змінилася. Відкрий її знову / Очередь уже изменилась.')
  if(!item||item.userId!==userId||!homeworkRemaining(item))throw Error('Завдання вже недоступне для виконання / Задание уже недоступно.')
  if(session.owner&&session.owner!==focusOwner&&session.leaseUntil>now)throw Error('Черга відкрита в іншому вікні / Очередь открыта в другом окне.')
  if(session.queue.some(t=>t.homeworkId===homeworkId))return session
  if(session.queue.length>=200)throw Error('У черзі вже 200 завдань / В очереди уже 200 заданий.')
  const updated={...session,revision:session.revision+1,queue:[...session.queue,{homeworkId,title:homeworkTitle(item),subjectId:item.subjectId,result:'pending' as const,workMs:0}]}
  if (updated.strategy) updated.strategy = focusWorld(updated.queue, updated.strategy, updated.startedAt)
  await db.focusSessions.put(updated)
  return updated
 })
}

export async function startFocusSession(userId: string, ids: string[], now = Date.now(), options: { presentation?: FocusPresentation; regionsPerCountry?: number } = {}) {
  return db.transaction('rw', [db.focusSessions, db.homework, db.users], async () => {
    if (!await db.users.get(userId)) throw new Error('Профіль недоступний / Профиль недоступен')
    const existing = await db.focusSessions.where('activeUserId').equals(userId).first()
    if (existing) return existing // Never silently replace an unfinished queue.
    const unique = [...new Set(ids)]
    if (!unique.length || unique.length > 200) throw new Error('Оберіть від 1 до 200 завдань / Выберите от 1 до 200 заданий')
    const items = await db.homework.bulkGet(unique)
    if (items.some(item => !item || item.userId !== userId || !homeworkRemaining(item))) throw new Error('Список змінився. Оновіть чергу / Список изменился. Обновите очередь')
    const queue = items.map(item => ({ homeworkId: item!.id, title: homeworkTitle(item!), subjectId: item!.subjectId, result: 'pending' as const, workMs: 0 }))
    const session: FocusSession = { id: crypto.randomUUID(), userId, activeUserId: userId, revision: 0,
      phase: 'working', queue, currentId: queue[0].homeworkId, startedAt: now, lastTickAt: now,
      workMs: 0, breakMs: 0, currentBreakMs: 0, awayMs: 0, breaks: 0, owner: focusOwner, leaseUntil: now + FOCUS_LEASE_MS }
    await db.homework.update(session.currentId!, { status: 'progress' })
    session.presentation = options.presentation === 'strategy' ? 'strategy' : 'classic'
    if (session.presentation === 'strategy') session.strategy = createFocusWorld(queue, now, options.regionsPerCountry)
    await db.focusSessions.add(session)
    return session
  })
}

function assertFocusControl(saved: FocusSession | undefined, userId: string, snapshot: FocusSession, now: number): asserts saved is FocusSession {
  if (!saved || saved.userId !== userId || saved.revision !== snapshot.revision) throw Error('Сесія змінилася або недоступна / Сессия изменилась или недоступна')
  if (saved.owner && saved.owner !== focusOwner && saved.leaseUntil > now) throw Error('Сесія відкрита в іншому вікні / Сессия открыта в другом окне')
}

export async function setFocusPresentation(userId: string, snapshot: FocusSession, presentation: FocusPresentation, now = Date.now()) {
  return db.transaction('rw', db.focusSessions, async () => {
    const saved = await db.focusSessions.get(snapshot.id)
    assertFocusControl(saved, userId, snapshot, now)
    const updated = { ...saved, presentation: presentation === 'strategy' ? 'strategy' as const : 'classic' as const, revision: saved.revision + 1 }
    if (updated.presentation === 'strategy') updated.strategy = focusWorld(saved.queue, saved.strategy, saved.startedAt)
    await db.focusSessions.put(updated)
    return updated
  })
}

/** Selecting a province starts a real pending task and settles the previous
 * timer first. It never completes, skips or resubmits the previous assignment. */
export async function selectFocusTask(userId: string, snapshot: FocusSession, homeworkId: string, now = Date.now()) {
  return db.transaction('rw', [db.focusSessions, db.homework], async () => {
    const saved = await db.focusSessions.get(snapshot.id)
    assertFocusControl(saved, userId, snapshot, now)
    if (saved.activeUserId !== userId || saved.phase === 'finished') throw Error('Кампанію вже завершено / Кампания уже завершена')
    const entry = saved.queue.find(t => t.homeworkId === homeworkId), item = await db.homework.get(homeworkId)
    if (!entry || entry.result !== 'pending' || !item || item.userId !== userId || !homeworkRemaining(item)) throw Error('Завдання вже недоступне / Задание уже недоступно')
    const updated = settleFocus(saved.owner !== focusOwner && saved.phase === 'working' ? { ...saved, phase: 'suspended', pauseReason: 'interrupted' } : saved, now)
    updated.currentId = homeworkId; updated.phase = 'working'; updated.pauseReason = undefined
    updated.owner = focusOwner; updated.leaseUntil = now + FOCUS_LEASE_MS; updated.revision += 1
    await db.homework.update(homeworkId, { status: 'progress' })
    await db.focusSessions.put(updated)
    return updated
  })
}

export async function changeFocus(userId: string, snapshot: FocusSession, action: FocusAction, now = Date.now()) {
  const result = await db.transaction('rw', [db.focusSessions, db.homework], async () => {
    const saved = await db.focusSessions.get(snapshot.id)
    if (!saved || saved.userId !== userId || !saved.activeUserId) throw new Error('Сесія вже завершена або недоступна / Сессия уже завершена или недоступна')
    if (saved.revision !== snapshot.revision || saved.currentId !== snapshot.currentId) throw new Error('Сесію змінено в іншому вікні. Повторіть дію / Сессия изменена в другом окне. Повторите действие')
    if (saved.owner && saved.owner !== focusOwner && saved.leaseUntil > now) throw new Error('Сесія відкрита в іншому вікні. Зупиніть її там або зачекайте 25 с / Сессия открыта в другом окне. Остановите её там или подождите 25 с')
    // A different document must never assume the time before takeover was work.
    let session = settleFocus(saved.owner !== focusOwner && saved.phase === 'working'
      ? { ...saved, phase: 'suspended', pauseReason: 'interrupted' } : saved, now)
    if (action === 'pause') {
      if (session.phase !== 'working') throw new Error('Роботу вже призупинено / Работа уже приостановлена')
      session.phase = 'break'; session.breaks += 1; session.currentBreakMs = 0
    } else if (action === 'resume') {
      if (session.phase === 'working') return session
      const task = session.currentId ? await db.homework.get(session.currentId) : undefined
      if (!task || task.userId !== userId || !homeworkRemaining(task)) throw new Error('Завдання видалено або вже не потребує виконання. Пропустіть його / Задание удалено или уже не требует выполнения. Пропустите его')
      await db.homework.update(task.id, { status: 'progress' })
      session.phase = 'working'; session.pauseReason = undefined
    } else if (action === 'complete' || action === 'skip') {
      const entry = session.queue.find(task => task.homeworkId === session.currentId)
      if (!entry || entry.result !== 'pending') throw new Error('Поточне завдання змінилося / Текущее задание изменилось')
      if (action === 'complete') {
        const task = await db.homework.get(entry.homeworkId)
        if (!task || task.userId !== userId || !homeworkRemaining(task)) throw new Error('Завдання вже змінено. Пропустіть його / Задание уже изменено. Пропустите его')
        // Local completion only: no Teams submission or source metadata changes.
        await db.homework.update(task.id, { status: 'done', debtDisposition: undefined })
      }
      entry.result = action === 'complete' ? 'done' : 'skipped'
      // Changed future tasks are omitted, never resurrected or marked as completed.
      for (const pending of session.queue.filter(task => task.result === 'pending')) {
        const item = await db.homework.get(pending.homeworkId)
        if (!item || item.userId !== userId || !homeworkRemaining(item)) pending.result = 'skipped'
      }
      session.currentId = nextFocusTask(session)?.homeworkId
      session.phase = session.currentId ? 'ready' : 'finished'
    } else session.phase = 'finished'
    if (session.phase === 'finished') {
      session.endedAt = now; session.activeUserId = undefined
      session.owner = undefined; session.leaseUntil = 0
    } else { session.owner = focusOwner; session.leaseUntil = now + FOCUS_LEASE_MS }
    session = { ...session, revision: session.revision + 1 }
    await db.focusSessions.put(session)
    return session
  })
  if(result.phase==='finished')emitInterfaceSound('focusComplete',userId)
  else if(action==='complete')emitInterfaceSound('task',userId)
  return result
}

export async function checkpointFocus(userId: string, release = false, now = Date.now()) {
  await db.transaction('rw', [db.focusSessions, db.homework], async () => {
    const saved = await db.focusSessions.where('activeUserId').equals(userId).first()
    if (!saved || saved.owner !== focusOwner) return
    const task = saved.currentId ? await db.homework.get(saved.currentId) : undefined
    const taskChanged = saved.phase === 'working' && (!task || task.userId !== userId || !homeworkRemaining(task))
    const session = settleFocus(taskChanged ? { ...saved, phase: 'suspended', pauseReason: 'task-changed' } : saved, now)
    if (release) {
      if (session.phase === 'working') { session.phase = 'suspended'; session.pauseReason = 'interrupted' }
      session.owner = undefined; session.leaseUntil = 0
    } else session.leaseUntil = now + FOCUS_LEASE_MS
    // Heartbeats don't invalidate a visible action; phase transitions do.
    if (session.phase !== saved.phase) session.revision += 1
    await db.focusSessions.put(session)
  })
}
