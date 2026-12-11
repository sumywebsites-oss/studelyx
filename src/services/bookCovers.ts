import type { Book } from '../types'

export function bookCoverSource(book: Book) {
  if (book.coverImage) return book.coverImage
  if (!book.coverUrl) return undefined
  if (/^(?:https?:|data:|blob:)/i.test(book.coverUrl)) return book.coverUrl
  return new URL(book.coverUrl.replace(/^\.?\//, ''), document.baseURI).href
}

export async function createPdfCoverImage(blob: Blob) {
  const [pdfjs, { default: pdfWorker }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) })
  try {
    const pdf = await loadingTask.promise
    const page = await pdf.getPage(1)
    const original = page.getViewport({ scale: 1 })
    const isSpread = original.width / original.height > 1.12
    const targetSourceWidth = isSpread ? original.width / 2 : original.width
    const scale = Math.min(2, 420 / targetSourceWidth)
    const viewport = page.getViewport({ scale })
    const rendered = document.createElement('canvas')
    rendered.width = Math.ceil(viewport.width)
    rendered.height = Math.ceil(viewport.height)
    const context = rendered.getContext('2d', { alpha: false })
    if (!context) return undefined
    await page.render({ canvas: rendered, canvasContext: context, viewport }).promise
    if (!isSpread) return rendered.toDataURL('image/webp', .86)

    const halfWidth = Math.floor(rendered.width / 2)
    const leftScore = coverDetailScore(context, 0, halfWidth, rendered.height)
    const rightScore = coverDetailScore(context, halfWidth, rendered.width - halfWidth, rendered.height)
    const sourceX = rightScore > leftScore * 1.12 ? halfWidth : 0
    const cover = document.createElement('canvas')
    cover.width = halfWidth
    cover.height = rendered.height
    const coverContext = cover.getContext('2d', { alpha: false })
    if (!coverContext) return undefined
    coverContext.drawImage(rendered, sourceX, 0, halfWidth, rendered.height, 0, 0, halfWidth, rendered.height)
    return cover.toDataURL('image/webp', .88)
  } catch {
    return undefined
  } finally {
    await loadingTask.destroy()
  }
}

function coverDetailScore(context: CanvasRenderingContext2D, x: number, width: number, height: number) {
  const step = Math.max(3, Math.floor(Math.min(width, height) / 70))
  const pixels = context.getImageData(x, 0, width, height).data
  let score = 0
  for (let py = step; py < height - step; py += step) {
    for (let px = step; px < width - step; px += step) {
      const offset = (py * width + px) * 4
      const r = pixels[offset]; const g = pixels[offset + 1]; const b = pixels[offset + 2]
      const darkness = 255 - (r + g + b) / 3
      const color = Math.max(r, g, b) - Math.min(r, g, b)
      score += darkness * .65 + color * .8
    }
  }
  return score
}
