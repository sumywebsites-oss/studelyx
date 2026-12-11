import {readFileSync,readdirSync} from 'node:fs'
import {resolve,basename} from 'node:path'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const root=resolve(require.resolve('pdfjs-dist/package.json'),'..')
const {version}=JSON.parse(readFileSync(resolve(root,'package.json'),'utf8'))
const prefix=`pdfjs/${version}/`
const files=new Map(['wasm','iccs','standard_fonts','cmaps'].flatMap(folder=>readdirSync(resolve(root,folder)).map(name=>[prefix+folder+'/'+name,resolve(root,folder,name)])))
const mime=name=>name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':'application/octet-stream'

/** Ship the matching PDF.js decoders/fonts in every target, including offline builds. */
export function pdfjsAssets(){return {
  name:'studelyx-pdfjs-assets',
  configureServer(server){server.middlewares.use((req,res,next)=>{
    const pathname=new URL(req.url||'/', 'http://localhost').pathname.replace(/^\//,'')
    const file=files.get(pathname)
    if(!file)return next()
    res.setHeader('Content-Type',mime(basename(file)));res.end(readFileSync(file))
  })},
  generateBundle(){for(const [fileName,path] of files)this.emitFile({type:'asset',fileName,source:readFileSync(path)})},
}}
