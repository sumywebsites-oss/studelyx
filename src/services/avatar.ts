const AVATAR_SIZE = 384

export interface AvatarCropSettings {
  x: number
  y: number
  width: number
  height: number
  rotation?: number
  flipHorizontal?: boolean
  flipVertical?: boolean
}

export async function prepareAvatarImage(file: File, crop?: AvatarCropSettings) {
  if (!file.type.startsWith('image/')) throw new Error('Unsupported image')

  if (file.type === 'image/gif') {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  const image = await loadImage(file)
  const sourceWidth = 'naturalWidth' in image ? image.naturalWidth : image.width
  const sourceHeight = 'naturalHeight' in image ? image.naturalHeight : image.height
  
  const canvas = document.createElement('canvas')
  canvas.width = AVATAR_SIZE
  canvas.height = AVATAR_SIZE
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) throw new Error('Canvas unavailable')

  if (!crop) {
    const cropSize = Math.min(sourceWidth, sourceHeight)
    const sourceX = (sourceWidth - cropSize) / 2
    const sourceY = (sourceHeight - cropSize) / 2
    context.drawImage(image, sourceX, sourceY, cropSize, cropSize, 0, 0, AVATAR_SIZE, AVATAR_SIZE)
  } else {
    const { x, y, width, height, rotation = 0, flipHorizontal = false, flipVertical = false } = crop
    const radians = (rotation * Math.PI) / 180
    const bBoxWidth = Math.abs(Math.cos(radians) * sourceWidth) + Math.abs(Math.sin(radians) * sourceHeight)
    const bBoxHeight = Math.abs(Math.sin(radians) * sourceWidth) + Math.abs(Math.cos(radians) * sourceHeight)

    context.scale(AVATAR_SIZE / width, AVATAR_SIZE / height)
    context.translate(-x, -y)
    context.translate(bBoxWidth / 2, bBoxHeight / 2)
    context.rotate(radians)
    context.scale(flipHorizontal ? -1 : 1, flipVertical ? -1 : 1)
    context.translate(-sourceWidth / 2, -sourceHeight / 2)
    context.drawImage(image, 0, 0)
  }

  if ('close' in image && typeof image.close === 'function') image.close()
  return canvas.toDataURL('image/jpeg', 0.84)
}

async function loadImage(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(file) } catch { /* Fall back to an image element. */ }
  }
  return await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => { URL.revokeObjectURL(url); resolve(image) }
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image decode failed')) }
    image.src = url
  })
}
