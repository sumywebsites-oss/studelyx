import { version } from 'pdfjs-dist'

export function pdfDocumentOptions(url: string) {
  const assets=new URL(`${import.meta.env.BASE_URL}pdfjs/${version}/`,document.baseURI).href
  return {url,wasmUrl:assets+'wasm/',iccUrl:assets+'iccs/',standardFontDataUrl:assets+'standard_fonts/',cMapUrl:assets+'cmaps/',cMapPacked:true}
}
