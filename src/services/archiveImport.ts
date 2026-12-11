import JSZip from 'jszip'
import { createExtractorFromData } from 'node-unrar-js/esm/index.esm.js'
import unrarWasmUrl from 'node-unrar-js/esm/js/unrar.wasm?url'

const MAX_ARCHIVE_SIZE = 650 * 1024 * 1024
const MAX_PDF_COUNT = 250

export type ArchiveImportErrorCode = 'format' | 'large' | 'empty' | 'encrypted' | 'multivolume' | 'damaged'

export class ArchiveImportError extends Error {
  readonly code: ArchiveImportErrorCode

  constructor(code: ArchiveImportErrorCode) {
    super(code)
    this.code = code
  }
}

export interface ArchivePdf {
  name: string
  data: Uint8Array
}

export async function extractPdfsFromArchive(
  archive: File,
  onStart: (total: number) => void,
  onPdf: (pdf: ArchivePdf, index: number, total: number) => Promise<void>,
) {
  if (!archive.size || archive.size > MAX_ARCHIVE_SIZE) throw new ArchiveImportError(archive.size ? 'large' : 'empty')
  const extension = archive.name.split('.').pop()?.toLocaleLowerCase()
  if (extension === 'zip') return extractZip(archive, onStart, onPdf)
  if (extension === 'rar') return extractRar(archive, onStart, onPdf)
  throw new ArchiveImportError('format')
}

async function extractZip(archive: File, onStart: (total: number) => void, onPdf: (pdf: ArchivePdf, index: number, total: number) => Promise<void>) {
  let zip: JSZip
  try { zip = await JSZip.loadAsync(archive) }
  catch { throw new ArchiveImportError('damaged') }
  const entries = Object.values(zip.files).filter((entry) => !entry.dir && entry.name.toLocaleLowerCase().endsWith('.pdf'))
  validateEntries(entries.length)
  onStart(entries.length)
  for (let index = 0; index < entries.length; index += 1) {
    const data = await entries[index].async('uint8array')
    if (!isPdf(data)) continue
    await onPdf({ name: cleanArchiveName(entries[index].name), data }, index, entries.length)
  }
}

async function extractRar(archive: File, onStart: (total: number) => void, onPdf: (pdf: ArchivePdf, index: number, total: number) => Promise<void>) {
  try {
    const [wasmBinary, data] = await Promise.all([fetch(unrarWasmUrl).then((response) => response.arrayBuffer()), archive.arrayBuffer()])
    const extractor = await createExtractorFromData({ wasmBinary, data })
    const listing = extractor.getFileList()
    if (listing.arcHeader.flags.volume) throw new ArchiveImportError('multivolume')
    if (listing.arcHeader.flags.headerEncrypted) throw new ArchiveImportError('encrypted')
    const names = [...listing.fileHeaders]
      .filter((header) => !header.flags.directory && header.name.toLocaleLowerCase().endsWith('.pdf'))
      .map((header) => {
        if (header.flags.encrypted) throw new ArchiveImportError('encrypted')
        return header.name
      })
    validateEntries(names.length)
    onStart(names.length)
    const result = extractor.extract({ files: names })
    let index = 0
    for (const file of result.files) {
      const currentIndex = index
      index += 1
      if (!file.extraction || !isPdf(file.extraction)) continue
      await onPdf({ name: cleanArchiveName(file.fileHeader.name), data: file.extraction }, currentIndex, names.length)
    }
  } catch (reason) {
    if (reason instanceof ArchiveImportError) throw reason
    const code = reason instanceof Error && /PASSWORD|ENCRYPT/i.test(`${reason.name} ${reason.message}`) ? 'encrypted' : 'damaged'
    throw new ArchiveImportError(code)
  }
}

function validateEntries(count: number) {
  if (!count) throw new ArchiveImportError('empty')
  if (count > MAX_PDF_COUNT) throw new ArchiveImportError('large')
}

function isPdf(data: Uint8Array) {
  return data.byteLength >= 5 && data[0] === 0x25 && data[1] === 0x50 && data[2] === 0x44 && data[3] === 0x46 && data[4] === 0x2d
}

function cleanArchiveName(name: string) {
  return name.replaceAll('\\', '/').trim() || 'book.pdf'
}
