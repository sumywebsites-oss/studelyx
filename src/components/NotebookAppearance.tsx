import { useState, type CSSProperties } from 'react'
import Cropper, { type Area } from 'react-easy-crop'
import { ImagePlus, X } from 'lucide-react'
import { normalizeCover, normalizePaper, type NotebookCover, type NotebookPaper } from '../services/notebookPagesModel'
import { prepareAttachedImage } from '../services/imageAttachments'
import { Modal } from './Modal'
import { Switch } from './Switch'

export function paperStyle(value?: NotebookPaper): CSSProperties {
  const paper = normalizePaper(value)
  return { '--paper-step': `${paper.spacing}px`, '--paper-grid': `${paper.spacing / 2}px` } as CSSProperties
}
export function paperClass(value?: NotebookPaper) {
  const p = normalizePaper(value)
  return `notebook-paper paper-${p.pattern} paper-${p.tone}${p.margin ? ' paper-margin' : ''}`
}
export function PaperControls({ value, onChange, ru }: { value?: NotebookPaper; onChange: (value: NotebookPaper) => void; ru: boolean }) {
  const p = normalizePaper(value)
  return <div className="notebook-paper-controls">
    <div className="notebook-patterns" role="group" aria-label={ru ? 'Разлиновка' : 'Лініювання'}>
      {(['grid', 'ruled', 'slant', 'dots', 'blank'] as const).map((pattern, i) => <button type="button" key={pattern} aria-pressed={p.pattern === pattern} onClick={() => onChange({ ...p, pattern })}>
        <span aria-hidden="true" className={paperClass({ ...p, pattern })} style={paperStyle({ ...p, spacing: 20 })}/>
        {ru ? ['Клетка', 'Линия', 'Косая линия', 'Точки', 'Чистый лист'][i] : ['Клітинка', 'Лінія', 'Коса лінія', 'Крапки', 'Чистий аркуш'][i]}
      </button>)}
    </div>
    <div className="notebook-control-row"><label><span>{ru ? 'Шаг разлиновки' : 'Крок лініювання'}</span><select aria-label={ru ? 'Шаг разлиновки' : 'Крок лініювання'} value={p.spacing} onChange={e => onChange({ ...p, spacing: Number(e.target.value) })}>{[20, 28, 36].map((n, i) => <option key={n} value={n}>{ru ? ['Мелкий', 'Обычный', 'Крупный'][i] : ['Дрібний', 'Звичайний', 'Великий'][i]}</option>)}</select></label>
      <label><span>{ru ? 'Бумага' : 'Папір'}</span><select aria-label={ru ? 'Бумага' : 'Папір'} value={p.tone} onChange={e => onChange({ ...p, tone: e.target.value as NotebookPaper['tone'] })}><option value="white">{ru ? 'Белая' : 'Білий'}</option><option value="cream">{ru ? 'Тёплая' : 'Теплий'}</option><option value="dark">{ru ? 'Тёмная' : 'Темний'}</option></select></label>
      <label className="notebook-switch"><Switch checked={p.margin} onChange={e => onChange({ ...p, margin: e.target.checked })}/><span>{ru ? 'Поле слева' : 'Поле ліворуч'}</span></label>
    </div>
  </div>
}

export function NotebookCoverPreview({ cover, title, small = false }: { cover?: NotebookCover; title: string; small?: boolean }) {
  const c = normalizeCover(cover)
  return <div className={`notebook-cover cover-${c.style}${small ? ' cover-small' : ''}`} style={{ '--cover-color': c.color } as CSSProperties}>
    {c.image && <img src={c.image} alt=""/>}
    <div className="notebook-cover-label"><small>STUDELYX / NOTES</small><strong>{title || '…'}</strong>{c.caption && <span>{c.caption}</span>}</div>
  </div>
}

export function NotebookCoverEditor({ value, title, onChange, ru }: { value?: NotebookCover; title: string; onChange: (value: NotebookCover) => void; ru: boolean }) {
  const c = normalizeCover(value)
  const [source, setSource] = useState<string>(), [error, setError] = useState(''), [loading, setLoading] = useState(false)
  const upload = async (file?: File) => {
    if (!file) return
    setError(''); setLoading(true)
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error(ru ? 'Выбери PNG, JPEG или WebP до 12 МБ.' : 'Вибери PNG, JPEG або WebP до 12 МБ.')
      setSource(await prepareAttachedImage(file))
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setLoading(false) }
  }
  return <div className="notebook-cover-editor">
    <NotebookCoverPreview cover={c} title={title}/>
    <div className="notebook-cover-fields">
      <label><span>{ru ? 'Обложка' : 'Обкладинка'}</span><select aria-label={ru ? 'Обложка' : 'Обкладинка'} value={c.style} onChange={e => onChange({ ...c, style: e.target.value as NotebookCover['style'] })}><option value="classic">{ru ? 'Классическая' : 'Класична'}</option><option value="waves">{ru ? 'Волны' : 'Хвилі'}</option><option value="botanical">{ru ? 'Ботаника' : 'Ботаніка'}</option></select></label>
      <label className="notebook-cover-color"><span>{ru ? 'Цвет обложки' : 'Колір обкладинки'}</span><input type="color" value={c.color} onChange={e => onChange({ ...c, color: e.target.value })}/></label>
      <label><span>{ru ? 'Подпись · предмет, имя или класс' : 'Підпис · предмет, ім’я або клас'}</span><input maxLength={100} value={c.caption} onChange={e => onChange({ ...c, caption: e.target.value })}/></label>
      <label className="notebook-cover-upload"><span><ImagePlus size={16}/>{loading ? (ru ? 'Подготовка…' : 'Підготовка…') : (ru ? 'Своё изображение' : 'Власне зображення')}</span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={loading} onChange={e => { void upload(e.target.files?.[0]); e.target.value = '' }}/><small>PNG, JPEG, WebP · ≤ 12 {ru ? 'МБ' : 'МБ'}</small></label>
      {c.image && <button type="button" className="secondary-button" onClick={() => onChange({ ...c, image: undefined })}><X size={14}/>{ru ? 'Убрать изображение' : 'Прибрати зображення'}</button>}
      {error && <p role="alert" className="form-error">{error}</p>}
    </div>
    {source && <CoverCrop source={source} ru={ru} onClose={() => setSource(undefined)} onApply={image => { onChange({ ...c, image }); setSource(undefined) }}/>} 
  </div>
}

function CoverCrop({ source, ru, onClose, onApply }: { source: string; ru: boolean; onClose: () => void; onApply: (image: string) => void }) {
  const [crop, setCrop] = useState({ x: 0, y: 0 }), [zoom, setZoom] = useState(1), [area, setArea] = useState<Area>(), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const apply = async () => {
    if (!area || busy) return
    setBusy(true); setError('')
    try {
      const image = new Image(); image.src = source; await image.decode()
      const canvas = document.createElement('canvas'); canvas.width = 480; canvas.height = 640
      const context = canvas.getContext('2d'); if (!context) throw new Error('Canvas unavailable')
      context.fillStyle = '#ffffff'; context.fillRect(0, 0, 480, 640)
      context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, 480, 640)
      onApply(canvas.toDataURL('image/jpeg', .85))
    } catch { setError(ru ? 'Не удалось подготовить обложку.' : 'Не вдалося підготувати обкладинку.') } finally { setBusy(false) }
  }
  return <Modal open title={ru ? 'Кадрирование обложки' : 'Кадрування обкладинки'} onClose={() => { if (!busy) onClose() }}><div className="notebook-crop-content"><div className="notebook-crop-stage"><Cropper image={source} crop={crop} zoom={zoom} aspect={3 / 4} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={(_, pixels) => setArea(pixels)}/></div><label>{ru ? 'Масштаб обложки' : 'Масштаб обкладинки'}<input type="range" min="1" max="3" step=".05" value={zoom} onChange={e => setZoom(Number(e.target.value))}/></label><p>{ru ? 'Перемести изображение внутри рамки.' : 'Перемісти зображення всередині рамки.'}</p>{error && <p role="alert">{error}</p>}<footer><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>{ru ? 'Отмена' : 'Скасувати'}</button><button type="button" className="primary-button" disabled={!area || busy} onClick={() => void apply()}>{ru ? 'Применить обложку' : 'Застосувати обкладинку'}</button></footer></div></Modal>
}
