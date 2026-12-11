export type PaperPattern = 'grid' | 'ruled' | 'slant' | 'dots' | 'blank'
export interface NotebookPaper {
  pattern: PaperPattern
  spacing: number
  tone: 'white' | 'cream' | 'dark'
  margin: boolean
}
export interface NotebookPageMeta { id: string; title: string; bookmarked?: boolean; paper?: NotebookPaper; ink?: import('./notebookInkModel').NotebookStroke[]; textStyle?: import('./notebookInkModel').NotebookTextStyle; layers?:import('./notebookInkModel').NotebookLayer[]; runs?:import('./notebookInkModel').NotebookTextRun[] }
export interface DeletedNotebookPage { text: string; meta: NotebookPageMeta; index: number; deletedAt: string }
export interface NotebookCover { style: 'classic' | 'waves' | 'botanical'; color: string; caption: string; image?: string }
export interface NotebookPages {
  pages: string[]
  pageMeta?: NotebookPageMeta[]
  deletedPages?: DeletedNotebookPage[]
  paper?: NotebookPaper
}
export const DEFAULT_PAPER: NotebookPaper = { pattern: 'grid', spacing: 28, tone: 'cream', margin: true }
export const DEFAULT_COVER: NotebookCover = { style: 'classic', color: '#46657b', caption: '' }
export function normalizePaper(paper?: Partial<NotebookPaper>): NotebookPaper {
  return {
    pattern: ['grid', 'ruled', 'slant', 'dots', 'blank'].includes(paper?.pattern ?? '') ? paper!.pattern! : DEFAULT_PAPER.pattern,
    spacing: [20, 28, 36].includes(paper?.spacing ?? 0) ? paper!.spacing! : DEFAULT_PAPER.spacing,
    tone: ['white', 'cream', 'dark'].includes(paper?.tone ?? '') ? paper!.tone! : DEFAULT_PAPER.tone,
    margin: typeof paper?.margin === 'boolean' ? paper.margin : DEFAULT_PAPER.margin,
  }
}
export function normalizeCover(cover?: Partial<NotebookCover>): NotebookCover {
  return {
    style: ['classic', 'waves', 'botanical'].includes(cover?.style ?? '') ? cover!.style! : 'classic',
    color: /^#[0-9a-f]{6}$/i.test(cover?.color ?? '') ? cover!.color! : DEFAULT_COVER.color,
    caption: typeof cover?.caption === 'string' ? cover.caption.slice(0, 100) : '',
    image: typeof cover?.image === 'string' && cover.image.length <= 800000 && /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(cover.image) ? cover.image : undefined,
  }
}
/** Parallel metadata keeps existing string[] pages and old backups readable. */
export function pageMetadata(value: NotebookPages): NotebookPageMeta[] {
  const used = new Set<string>()
  return value.pages.map((_, index) => {
    const old = value.pageMeta?.[index]
    let id = typeof old?.id === 'string' && old.id ? old.id : `legacy-page-${index}`
    while (used.has(id)) id += '-copy'
    used.add(id)
    return { id, title: typeof old?.title === 'string' ? old.title.slice(0, 100) : '', bookmarked: old?.bookmarked === true, paper: old?.paper ? normalizePaper(old.paper) : undefined, ink: old?.ink, textStyle: old?.textStyle, layers:old?.layers,runs:old?.runs }
  })
}
export type PageAction =
  | { type: 'add'; after: number }
  | { type: 'duplicate' | 'delete'; id: string }
  | { type: 'move'; id: string; direction: -1 | 1 }
  | { type: 'restore'; id: string }
  | { type: 'edit'; id: string; text?: string; meta?: Partial<Omit<NotebookPageMeta, 'id'>> }
  | { type: 'paper'; paper: NotebookPaper }

export function changeNotebookPages(value: NotebookPages, action: PageAction, newId = () => crypto.randomUUID(), now = () => new Date().toISOString()): NotebookPages {
  const pages = [...value.pages], pageMeta = pageMetadata(value), deletedPages = [...(value.deletedPages ?? [])]
  const index = 'id' in action ? pageMeta.findIndex(p => p.id === action.id) : -1
  if (['add', 'duplicate', 'restore'].includes(action.type) && pages.length >= 500) throw new Error('Максимум 500 страниц / Максимум 500 сторінок')
  if (action.type === 'add') {
    const at = Math.max(0, Math.min(pages.length, action.after + 1))
    pages.splice(at, 0, ''); pageMeta.splice(at, 0, { id: newId(), title: '' })
  } else if (action.type === 'restore') {
    const at = deletedPages.findIndex(p => p.meta.id === action.id)
    if (at < 0) throw new Error('Страница уже изменена / Сторінку вже змінено')
    const [restored] = deletedPages.splice(at, 1), position = Math.min(pages.length, restored.index)
    pages.splice(position, 0, restored.text)
    pageMeta.splice(position, 0, { ...restored.meta, id: pageMeta.some(p => p.id === restored.meta.id) ? newId() : restored.meta.id })
  } else if (action.type !== 'paper') {
    if (index < 0) throw new Error('Страница уже изменена / Сторінку вже змінено')
    if (action.type === 'duplicate') {
      pages.splice(index + 1, 0, pages[index]); pageMeta.splice(index + 1, 0, { ...pageMeta[index], id: newId() })
    } else if (action.type === 'delete') {
      deletedPages.push({ text: pages[index], meta: pageMeta[index], index, deletedAt: now() })
      pages.splice(index, 1); pageMeta.splice(index, 1)
    } else if (action.type === 'move') {
      const to = index + action.direction
      if (to >= 0 && to < pages.length) { [pages[index], pages[to]] = [pages[to], pages[index]]; [pageMeta[index], pageMeta[to]] = [pageMeta[to], pageMeta[index]] }
    } else if (action.type === 'edit') {
      if (action.text !== undefined) {
        if (action.text.length > 100000) throw new Error('Слишком большой текст / Завеликий текст')
        pages[index] = action.text
      }
      pageMeta[index] = { ...pageMeta[index], ...action.meta, id: pageMeta[index].id }
      pageMeta[index].title = pageMeta[index].title.slice(0, 100)
    }
  }
  return { pages, pageMeta, deletedPages, paper: normalizePaper(action.type === 'paper' ? action.paper : value.paper) }
}
