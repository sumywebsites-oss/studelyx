import { Check, Circle, FlipHorizontal, RotateCcw, RotateCw, Square, ZoomIn, ZoomOut } from 'lucide-react'
import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import Cropper from 'react-easy-crop'
import { prepareAvatarImage } from '../services/avatar'
import type { Language } from '../types'
import { Modal } from './Modal'

export function AvatarCropper({ file, language, initialShape, onClose, onSave }: {
  file?: File
  language: Language
  onClose: () => void
  initialShape?: 'circle' | 'square'
  onSave: (image: string, shape: 'circle' | 'square') => void
}) {
  const [previewUrl, setPreviewUrl] = useState('')
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [cropSize, setCropSize] = useState(260)
  const [shape, setShape] = useState<'circle' | 'square'>(initialShape ?? 'circle')
  const [flip, setFlip] = useState({ horizontal: false, vertical: false })
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<{ x: number, y: number, width: number, height: number } | null>(null)
  const [saving, setSaving] = useState(false)
  const ru = language === 'ru'
  
  const isGif = file?.type === 'image/gif'

  useEffect(() => {
    if (!file) { setPreviewUrl(''); return }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setRotation(0)
    setCropSize(260)
    setShape(initialShape ?? 'circle')
    setFlip({ horizontal: false, vertical: false })
    return () => URL.revokeObjectURL(url)
  }, [file, initialShape])

  const onCropComplete = useCallback((_croppedArea: any, croppedPixels: any) => {
    setCroppedAreaPixels(croppedPixels)
  }, [])

  const save = async () => {
    if (!file || saving) return
    if (!isGif && !croppedAreaPixels) return
    setSaving(true)
    try { 
      onSave(await prepareAvatarImage(file, isGif ? undefined : {
        ...croppedAreaPixels!,
        rotation,
        flipHorizontal: flip.horizontal,
        flipVertical: flip.vertical
      }), shape) 
    }
    finally { setSaving(false) }
  }
  const reset = () => { setZoom(1); setRotation(0); setCropSize(260); setCrop({ x: 0, y: 0 }); setFlip({ horizontal: false, vertical: false }) }

  return <Modal open={Boolean(file)} onClose={onClose} title={ru ? 'Настроить изображение' : 'Налаштувати зображення'} wide>
    <div className="avatar-cropper">
      <div className={`avatar-crop-preview${isGif ? ' is-gif' : ''}`} style={{ '--avatar-backdrop': previewUrl ? `url(${previewUrl})` : 'none' } as CSSProperties}>
        {previewUrl && (isGif ? (
          <div className="avatar-gif-preview"><img src={previewUrl} alt="Avatar preview" /><small>GIF · {ru ? 'анимация сохранится' : 'анімація збережеться'}</small></div>
        ) : (
          <div className="avatar-crop-stage" style={{ transform: flip.horizontal ? 'scaleX(-1)' : 'none' }}>
            <Cropper
              image={previewUrl}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={1}
              cropShape={shape === 'circle' ? 'round' : 'rect'}
              cropSize={{ width: cropSize, height: cropSize }}
              showGrid={false}
              onCropChange={setCrop}
              onCropComplete={onCropComplete}
              onZoomChange={setZoom}
              onRotationChange={setRotation}
            />
          </div>
        ))}
      </div>
      
      {!isGif && (
        <div className="avatar-crop-toolbar">
          <div className="avatar-shape-switch" role="group" aria-label={ru ? 'Форма аватара' : 'Форма аватара'}>
            <button className={shape === 'circle' ? 'active' : ''} onClick={() => setShape('circle')}><Circle size={16} />{ru ? 'Круг' : 'Коло'}</button>
            <button className={shape === 'square' ? 'active' : ''} onClick={() => setShape('square')}><Square size={16} />{ru ? 'Квадрат' : 'Квадрат'}</button>
          </div>
          <label className="avatar-crop-size"><span>{ru ? 'Размер рамки' : 'Розмір рамки'}<strong>{cropSize}px</strong></span><input type="range" min={170} max={350} step={10} value={cropSize} onChange={(event) => setCropSize(Number(event.target.value))} /></label>
          <div className="avatar-crop-controls">
            <button className="icon-button" onClick={() => setZoom(z => Math.max(1, z - 0.2))} title={ru ? 'Уменьшить' : 'Зменшити'}><ZoomOut size={18} /></button>
            <input type="range" min={1} max={3} step={0.1} value={zoom} onChange={e => setZoom(Number(e.target.value))} />
            <button className="icon-button" onClick={() => setZoom(z => Math.min(3, z + 0.2))} title={ru ? 'Увеличить' : 'Збільшити'}><ZoomIn size={18} /></button>
            <i />
            <button className="icon-button" onClick={() => setRotation(r => r - 90)} title={ru ? 'Повернуть влево' : 'Повернути вліво'}><RotateCcw size={18} /></button>
            <button className="icon-button" onClick={() => setRotation(r => r + 90)} title={ru ? 'Повернуть вправо' : 'Повернути вправо'}><RotateCw size={18} /></button>
            <i />
            <button className={`icon-button${flip.horizontal ? ' active' : ''}`} onClick={() => setFlip(f => ({ ...f, horizontal: !f.horizontal }))} title={ru ? 'Отразить' : 'Віддзеркалити'}><FlipHorizontal size={18} /></button>
          </div>
        </div>
      )}

      <div className="avatar-crop-actions">
        <button className="secondary-button" onClick={reset}><RotateCcw size={15} />{ru ? 'Сбросить' : 'Скинути'}</button>
        <button className="secondary-button" onClick={onClose}>{ru ? 'Отмена' : 'Скасувати'}</button>
        <button className="primary-button" onClick={save} disabled={saving}><Check size={15} />{saving ? (ru ? 'Сохраняем…' : 'Зберігаємо…') : (ru ? 'Применить' : 'Застосувати')}</button>
      </div>
    </div>
  </Modal>
}
