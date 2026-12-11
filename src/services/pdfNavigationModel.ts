export type PdfChapter={id:string;title:string;page:number}
export type PdfNavigationSettings={anchor?:{pdfPage:number;printedPage:number};chapters:PdfChapter[]}
export function validatePdfNavigation(value:PdfNavigationSettings,pages:number):PdfNavigationSettings{
 const page=(n:number)=>Number.isInteger(n)&&n>=1&&n<=pages
 if(!Number.isInteger(pages)||pages<1)throw Error('PDF ещё не готов / PDF ще не готовий')
 if(value.anchor&&(!page(value.anchor.pdfPage)||!Number.isInteger(value.anchor.printedPage)||value.anchor.printedPage<1||value.anchor.printedPage>100000))throw Error('Проверь номер страницы / Перевір номер сторінки')
 if(!Array.isArray(value.chapters)||value.chapters.length>500||new Set(value.chapters.map(c=>c.id)).size!==value.chapters.length||value.chapters.some(c=>!c.id||c.id.length>100||!c.title.trim()||c.title.trim().length>160||!page(c.page)))throw Error('Некорректный параграф / Некоректний параграф')
 return {...(value.anchor?{anchor:{...value.anchor}}:{}),chapters:value.chapters.map(c=>({...c,title:c.title.trim()}))}
}
export function printedLabel(pdfPage:number,anchor:PdfNavigationSettings['anchor'],labels:string[]|null){
 if(anchor){const n=pdfPage-anchor.pdfPage+anchor.printedPage;return n>0?String(n):null}
 return labels?.[pdfPage-1]?.trim()||null
}
export function resolvePrintedPage(label:string,pages:number,anchor:PdfNavigationSettings['anchor'],labels:string[]|null){
 const value=label.trim();if(!value)return undefined
 if(anchor){if(!/^[1-9]\d*$/.test(value))return undefined;const n=Number(value)+anchor.pdfPage-anchor.printedPage;return Number.isSafeInteger(n)&&n>=1&&n<=pages?n:undefined}
 const matches=(labels??[]).flatMap((s,i)=>s.trim().toLocaleLowerCase()===value.toLocaleLowerCase()?[i+1]:[])
 return matches.length===1?matches[0]:undefined
}
