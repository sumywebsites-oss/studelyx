import { useLiveQuery } from 'dexie-react-hooks'
import { Capacitor } from '@capacitor/core'
import { Camera as NativeCamera } from '@capacitor/camera'
import { Camera as CameraIcon, FileText, Paperclip, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { db } from '../database/db'
import type { FileRecord, Language } from '../types'
import { Modal } from './Modal'

const MAX_ATTACHMENTS = 6
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024

function useObjectUrls(files: Array<{ blob: Blob; key: string }>) {
  const signature = files.map((file) => `${file.key}:${file.blob.size}:${file.blob.type}`).join('|')
  return useMemo(() => {
    const urls = files.map((file) => URL.createObjectURL(file.blob))
    return { urls, revoke: () => urls.forEach((url) => URL.revokeObjectURL(url)) }
    // The signature intentionally represents blob identity for this short-lived preview.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])
}

async function optimizeHomeworkImage(file: File) {
  if (!file.type.startsWith('image/')) throw new Error('Выберите изображение')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) { bitmap.close(); return file }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', .82))
  if (!blob) return file
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'homework'
  return new File([blob], `${baseName}.webp`, { type: 'image/webp', lastModified: Date.now() })
}

export function HomeworkAttachmentPicker({ language, files, onChange, existingCount = 0, onBusyChange }: { language: Language; files: File[]; onChange: (files: File[]) => void; existingCount?: number; onBusyChange?: (busy: boolean) => void }) {
  const preparing = useRef(false)
  const [busy, setBusy] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [error, setError] = useState('')
  const { urls, revoke } = useObjectUrls(files.map((file) => ({ blob: file, key: `${file.name}:${file.lastModified}` })))
  useEffect(() => revoke, [revoke])
  const ru = language === 'ru'
  const addFiles = async (incoming: File[]) => {
    if (preparing.current) return
    preparing.current = true; setBusy(true); onBusyChange?.(true)
    setError('')
    try {
      const available = Math.max(0, MAX_ATTACHMENTS - existingCount - files.length)
      if (incoming.length > available) throw new Error(ru ? 'Можно добавить ещё файлов: ' + available : 'Можна додати ще файлів: ' + available)
      const selected = incoming.slice(0, available)
      if (selected.some((file) => file.size > MAX_ATTACHMENT_BYTES)) throw new Error(ru ? 'Файл должен быть меньше 25 МБ' : 'Файл має бути меншим за 25 МБ')
      const prepared = await Promise.all(selected.map((file) => file.type.startsWith('image/') ? optimizeHomeworkImage(file) : Promise.resolve(file)))
      onChange([...files, ...prepared])
    } catch (reason) { setError(reason instanceof Error ? reason.message : (ru ? 'Не удалось обработать фото' : 'Не вдалося обробити фото')) }
    finally { preparing.current = false; setBusy(false); onBusyChange?.(false) }
  }
  const takePhoto = async () => {
    if (!Capacitor.isNativePlatform()) { setCameraOpen(true); return }
    setError('')
    try {
      const photo = await NativeCamera.takePhoto({ quality: 86, targetWidth: 1800, targetHeight: 1800, correctOrientation: true, saveToGallery: false, editable: 'no', includeMetadata: true })
      const source = photo.webPath ?? (photo.uri ? Capacitor.convertFileSrc(photo.uri) : '')
      if (!source) throw new Error(ru ? 'Камера не вернула снимок' : 'Камера не повернула знімок')
      const response = await fetch(source)
      if (!response.ok) throw new Error(ru ? 'Не удалось прочитать снимок' : 'Не вдалося прочитати знімок')
      const blob = await response.blob()
      const extension = photo.metadata?.format === 'png' ? 'png' : 'jpg'
      await addFiles([new File([blob], `homework-${Date.now()}.${extension}`, { type: blob.type || `image/${extension}`, lastModified: Date.now() })])
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason)
      if (!/cancel/i.test(message)) setError(message || (ru ? 'Не удалось сделать фото' : 'Не вдалося зробити фото'))
    }
  }
  return <div className="homework-attachment-picker span-2">
    <input ref={inputRef} hidden type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip" multiple onChange={(event) => { void addFiles(Array.from(event.target.files ?? [])); event.target.value = '' }} />
    <div className="attachment-picker-actions"><button type="button" className="secondary-button" onClick={() => void takePhoto()} disabled={busy || existingCount + files.length >= MAX_ATTACHMENTS}><CameraIcon size={16} />{ru ? 'Сфотографировать' : 'Сфотографувати'}</button><button type="button" className="secondary-button" onClick={() => inputRef.current?.click()} disabled={busy || existingCount + files.length >= MAX_ATTACHMENTS}><Paperclip size={16} />{ru ? 'Прикрепить файл' : 'Прикріпити файл'}</button><small>{existingCount + files.length}/{MAX_ATTACHMENTS}{busy ? (ru ? ' · Обработка…' : ' · Обробка…') : ''}</small></div>
    {files.length > 0 && <div className="attachment-draft-grid">{files.map((file, index) => <figure className={file.type.startsWith('image/') ? '' : 'file'} key={`${file.name}-${file.lastModified}-${index}`}>{file.type.startsWith('image/') ? <img src={urls[index]} alt={file.name} /> : <div className="attachment-file-preview"><FileText size={24} /><span>{file.name}</span><small>{formatSize(file.size)}</small></div>}<button type="button" disabled={busy} onClick={() => onChange(files.filter((_, itemIndex) => itemIndex !== index))} aria-label={ru ? 'Убрать вложение' : 'Прибрати вкладення'}><X size={14} /></button></figure>)}</div>}
    {error && <small className="form-error">{error}</small>}
    <small className="attachment-private-note">{ru ? 'До 6 файлов по 25 МБ. Фото сохраняется внутри Studelyx и не засоряет галерею.' : 'До 6 файлів по 25 МБ. Фото зберігається всередині Studelyx і не засмічує галерею.'}</small>
    <CameraCapture open={!Capacitor.isNativePlatform() && cameraOpen} language={language} onClose={() => setCameraOpen(false)} onCapture={(file) => { void addFiles([file]); setCameraOpen(false) }} />
  </div>
}

function CameraCapture({ open, language, onClose, onCapture }: { open: boolean; language: Language; onClose: () => void; onCapture: (file: File) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [error, setError] = useState('')
  const ru = language === 'ru'
  useEffect(() => {
    if (!open) return
    let cancelled = false
    setError('')
    void navigator.mediaDevices?.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }).then((stream) => {
      if (cancelled) { stream.getTracks().forEach((track) => track.stop()); return }
      streamRef.current = stream
      if (videoRef.current) { videoRef.current.srcObject = stream; void videoRef.current.play() }
    }).catch(() => setError(ru ? 'Камера недоступна. Разреши доступ или выбери изображение.' : 'Камера недоступна. Дозволь доступ або обери зображення.'))
    return () => { cancelled = true; streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null }
  }, [open, ru])
  const capture = () => {
    const video = videoRef.current
    if (!video?.videoWidth || !video.videoHeight) return
    const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale)
    canvas.getContext('2d', { alpha: false })?.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob((blob) => { if (blob) onCapture(new File([blob], `homework-${Date.now()}.webp`, { type: 'image/webp' })) }, 'image/webp', .84)
  }
  return <Modal open={open} onClose={onClose} title={ru ? 'Фото домашнего задания' : 'Фото домашнього завдання'} wide><div className="camera-capture"><div className="camera-preview">{!error && <video ref={videoRef} autoPlay muted playsInline />}{error && <div><CameraIcon size={30} /><p>{error}</p></div>}<span className="camera-frame" /></div><div className="camera-actions"><button type="button" className="secondary-button" onClick={onClose}>{ru ? 'Отмена' : 'Скасувати'}</button><button type="button" className="camera-shutter" onClick={capture} disabled={Boolean(error)} aria-label={ru ? 'Сделать снимок' : 'Зробити знімок'}><i /></button><span /></div></div></Modal>
}

export function HomeworkAttachmentGallery({ attachmentIds, language, onDelete }: { attachmentIds: string[]; language: Language; onDelete?: (fileId: string) => void | Promise<void> }) {
  const safeIds = Array.isArray(attachmentIds) ? attachmentIds : []
  const files = useLiveQuery(async () => (await Promise.all(safeIds.map((id) => db.files.get(id)))).filter((file): file is FileRecord => Boolean(file?.data instanceof Blob)), [safeIds.join('|')]) ?? []
  const [selected, setSelected] = useState<FileRecord | null>(null)
  const { urls, revoke } = useObjectUrls(files.map((file) => ({ blob: file.data, key: file.id })))
  useEffect(() => revoke, [revoke])
  const selectedIndex = selected ? files.findIndex((file) => file.id === selected.id) : -1
  const ru = language === 'ru'
  if (!files.length) return null
  return <>
    <div className="homework-photo-strip">{files.map((file, index) => <button className={file.type.startsWith('image/') ? '' : 'file'} key={file.id} onClick={() => setSelected(file)}>{file.type.startsWith('image/') ? <img src={urls[index]} alt={file.name} /> : <><FileText size={20} /><small>{file.name}</small></>}</button>)}</div>
    <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.name ?? (ru ? 'Вложение' : 'Вкладення')} wide><div className="homework-photo-viewer">{selectedIndex >= 0 && selected?.type.startsWith('image/') && <img src={urls[selectedIndex]} alt={selected?.name} />}{selectedIndex >= 0 && selected && !selected.type.startsWith('image/') && <div className="homework-file-viewer"><FileText size={42} /><strong>{selected.name}</strong><small>{formatSize(selected.size)}</small><a className="primary-button" href={urls[selectedIndex]} download={selected.name}><Paperclip size={15} />{ru ? 'Сохранить файл' : 'Зберегти файл'}</a></div>}{selected && onDelete && <button className="secondary-button danger-soft" onClick={async () => { await onDelete(selected.id); setSelected(null) }}><Trash2 size={15} />{ru ? 'Удалить вложение' : 'Видалити вкладення'}</button>}</div></Modal>
  </>
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`
}
