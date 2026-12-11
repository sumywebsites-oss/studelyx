// Reproducible asset conversion, not runtime code. Input: official BodyParts3D
// 4.0 PART-OF 99% OBJ archive and its two TSV catalogs. No third-party code runs.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import JSZip from 'jszip'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

const source = resolve('tests/artifacts/anatomy-source/bodyparts3d-4.0-partof-99.zip')
const metadata = resolve('tests/artifacts/anatomy-metadata')
const output = resolve('public/content/anatomy-skeleton-v1')
const tsv = async name => (await readFile(resolve(metadata, name), 'utf8')).trim().split(/\r?\n/).slice(1).map(line => line.split('\t'))
const names = await tsv('partof_parts_list_e.txt')
const elements = await tsv('partof_element_parts.txt')
const ordinals = ['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth']
const pair = { right: ['праворуч', 'справа'], left: ['ліворуч', 'слева'] }
const simple = {
  'frontal bone': ['Лобова кістка','Лобная кость','skull','flat'], 'occipital bone': ['Потилична кістка','Затылочная кость','skull','flat'],
  'parietal bone': ['Тім’яна кістка','Теменная кость','skull','flat'], 'temporal bone': ['Скронева кістка','Височная кость','skull','irregular'],
  'sphenoid bone': ['Клиноподібна кістка','Клиновидная кость','skull','irregular'], ethmoid: ['Решітчаста кістка','Решётчатая кость','skull','irregular'],
  vomer: ['Леміш','Сошник','skull','flat'], mandible: ['Нижня щелепа','Нижняя челюсть','skull','irregular'],
  maxilla: ['Верхня щелепа','Верхняя челюсть','skull','irregular'], 'zygomatic bone': ['Вилична кістка','Скуловая кость','skull','irregular'],
  'lacrimal bone': ['Слізна кістка','Слёзная кость','skull','flat'], 'nasal bone': ['Носова кістка','Носовая кость','skull','flat'],
  'palatine bone': ['Піднебінна кістка','Нёбная кость','skull','irregular'], 'inferior nasal concha': ['Нижня носова раковина','Нижняя носовая раковина','skull','irregular'],
  'hyoid bone': ['Під’язикова кістка','Подъязычная кость','skull','irregular'],
  sternum: ['Грудина','Грудина','chest','flat'], sacrum: ['Крижі','Крестец','spine','irregular'],
  atlas: ['Атлант · C1','Атлант · C1','spine','irregular'], axis: ['Осьовий хребець · C2','Осевой позвонок · C2','spine','irregular'],
  clavicle: ['Ключиця','Ключица','arms','long'], scapula: ['Лопатка','Лопатка','arms','flat'],
  humerus: ['Плечова кістка','Плечевая кость','arms','long'], radius: ['Променева кістка','Лучевая кость','arms','long'], ulna: ['Ліктьова кістка','Локтевая кость','arms','long'],
  'hip bone': ['Тазова кістка','Тазовая кость','pelvis','irregular'], femur: ['Стегнова кістка','Бедренная кость','legs','long'],
  tibia: ['Великогомілкова кістка','Большеберцовая кость','legs','long'], fibula: ['Малогомілкова кістка','Малоберцовая кость','legs','long'], patella: ['Надколінок','Надколенник','legs','sesamoid'],
  scaphoid: ['Човноподібна кістка зап’ястка','Ладьевидная кость запястья','hands','short'], lunate: ['Півмісяцева кістка','Полулунная кость','hands','short'],
  triquetral: ['Тригранна кістка','Трёхгранная кость','hands','short'], pisiform: ['Горохоподібна кістка','Гороховидная кость','hands','sesamoid'],
  trapezium: ['Кістка-трапеція','Кость-трапеция','hands','short'], trapezoid: ['Трапецієподібна кістка','Трапециевидная кость','hands','short'],
  capitate: ['Головчаста кістка','Головчатая кость','hands','short'], hamate: ['Гачкувата кістка','Крючковидная кость','hands','short'],
  talus: ['Надп’яткова кістка','Таранная кость','feet','short'], calcaneus: ['П’яткова кістка','Пяточная кость','feet','short'],
  'cuboid bone': ['Кубоподібна кістка','Кубовидная кость','feet','short'],
  'medial cuneiform bone': ['Присередня клиноподібна кістка','Медиальная клиновидная кость','feet','short'],
  'intermediate cuneiform bone': ['Проміжна клиноподібна кістка','Промежуточная клиновидная кость','feet','short'],
  'lateral cuneiform bone': ['Бічна клиноподібна кістка','Латеральная клиновидная кость','feet','short'],
}
function describe(name) {
  const side = /\bright\b/.test(name) ? 'right' : /\bleft\b/.test(name) ? 'left' : null
  const bare = name.replace(/^(right|left) /, '')
  let result = simple[bare], kind = bare
  let m
  if (!result && (m = bare.match(/^(\w+) (cervical|thoracic|lumbar) vertebra$/))) {
    const number = ordinals.indexOf(m[1]) + 1
    if (!number) return null
    const zone = { cervical: ['Шийний хребець','Шейный позвонок','C'], thoracic: ['Грудний хребець','Грудной позвонок','T'], lumbar: ['Поперековий хребець','Поясничный позвонок','L'] }[m[2]]
    result = [zone[0]+' · '+zone[2]+number, zone[1]+' · '+zone[2]+number, 'spine', 'irregular']; kind = 'vertebra'
  }
  if (!result && (m = bare.match(/^(\w+) rib$/)) && ordinals.includes(m[1])) { const n = ordinals.indexOf(m[1])+1; result = ['Ребро '+n,'Ребро '+n,'chest','flat']; kind='rib' }
  if (!result && (m = bare.match(/^(\w+) (metacarpal|metatarsal) bone$/)) && ordinals.includes(m[1])) { const n=ordinals.indexOf(m[1])+1; result=m[2]==='metacarpal'?['П’ясткова кістка '+n,'Пястная кость '+n,'hands','long']:['Плеснова кістка '+n,'Плюсневая кость '+n,'feet','long']; kind=m[2] }
  if (!result && (m = name.match(/^navicular bone of (right|left) foot$/))) { result=['Човноподібна кістка стопи','Ладьевидная кость стопы','feet','short']; kind='navicular' }
  if (!result && (m = name.match(/^(proximal|middle|distal) phalanx of (right|left) (.+)$/))) {
    const finger = { thumb:1,'index finger':2,'middle finger':3,'ring finger':4,'little finger':5,'big toe':1,'second toe':2,'third toe':3,'fourth toe':4,'little toe':5 }[m[3]]
    if (!finger) return null
    const level = { proximal:['Проксимальна','Проксимальная'],middle:['Середня','Средняя'],distal:['Дистальна','Дистальная'] }[m[1]]
    const foot = m[3].endsWith('toe')
    result=[`${level[0]} фаланга · ${foot?'стопа':'кисть'} · ${finger}`,`${level[1]} фаланга · ${foot?'стопа':'кисть'} · ${finger}`,foot?'feet':'hands','long']; kind='phalanx'
  }
  if (!result) return null
  const [uk,ru,region,type]=result
  return { label: { uk:uk+(side?' · '+pair[side][0]:''),ru:ru+(side?' · '+pair[side][1]:''),en:name },region,type,kind,side }
}

const parts=names.flatMap(([id,,name])=>{const description=describe(name);return description?[{id,sourceName:name,...description,elements:elements.filter(row=>row[0]===id).map(row=>row[2])}]:[]})
if(parts.length<180)throw Error('Unexpectedly incomplete skeleton selection: '+parts.length)
const allElements=parts.flatMap(part=>part.elements)
if(new Set(allElements).size!==allElements.length)throw Error('Overlapping source parts: would draw duplicate anatomy')
if(parts.some(part=>!part.elements.length))throw Error('Missing source mapping')
if(process.argv.includes('--inspect')) { console.log(JSON.stringify({parts:parts.length,elements:allElements.length,regions:Object.fromEntries([...new Set(parts.map(p=>p.region))].map(region=>[region,parts.filter(p=>p.region===region).length]))})); process.exit(0) }
const archiveBuffer=await readFile(source), zip=await JSZip.loadAsync(archiveBuffer)
const chunks=[],accessors=[],bufferViews=[],meshes=[],nodes=[]
let offset=0,triangles=0
const append=(array,componentType,type,count,min,max,target=34962)=>{
  const data=Buffer.from(array.buffer,array.byteOffset,array.byteLength)
  const view=bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length,target})-1
  chunks.push(data);offset+=data.length
  const padding=(4-offset%4)%4;if(padding){chunks.push(Buffer.alloc(padding));offset+=padding}
  return accessors.push({bufferView:view,componentType,count,type,...(min?{min,max}:{})})-1
}
const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]}
for(const part of parts){
  const coordinates=[], normals=[]
  for(const element of part.elements){
    const entries=Object.values(zip.files).filter(entry=>entry.name.split('/').at(-1)===element+'.obj')
    if(entries.length!==1)throw Error('Missing/ambiguous OBJ: '+element)
    const object=new OBJLoader().parse(await entries[0].async('string'))
    object.traverse(child=>{if(!child.isMesh)return;let geometry=child.geometry;if(geometry.index)geometry=geometry.toNonIndexed();if(!geometry.attributes.normal)geometry.computeVertexNormals();
      const pos=geometry.attributes.position.array,norm=geometry.attributes.normal.array
      for(let i=0;i<pos.length;i+=3){
        // Original millimetres, z-up -> metres, y-up. No invented geometry.
        const v=[pos[i]/1000,pos[i+2]/1000,-pos[i+1]/1000]
        coordinates.push(...v);normals.push(norm[i],norm[i+2],-norm[i+1])
        for(let k=0;k<3;k++){bounds.min[k]=Math.min(bounds.min[k],v[k]);bounds.max[k]=Math.max(bounds.max[k],v[k])}
      }
      geometry.dispose()
    })
  }
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
  for(let i=0;i<coordinates.length;i++) { const k=i%3;min[k]=Math.min(min[k],coordinates[i]);max[k]=Math.max(max[k],coordinates[i]) }
  if(!coordinates.length||coordinates.some(v=>!Number.isFinite(v)))throw Error('Invalid geometry '+part.id)
  const raw=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(coordinates,3)).setAttribute('normal',new Float32BufferAttribute(normals,3))
  const compact=mergeVertices(raw,1e-6),pos=compact.attributes.position,norm=compact.attributes.normal,index=compact.index
  const position=append(pos.array,5126,'VEC3',pos.count,min,max)
  const normal=append(norm.array,5126,'VEC3',norm.count)
  const indices=append(index.array,index.array instanceof Uint16Array?5123:5125,'SCALAR',index.count,undefined,undefined,34963)
  meshes.push({name:part.id,primitives:[{attributes:{POSITION:position,NORMAL:normal},indices,material:0}]})
  raw.dispose();compact.dispose()
  nodes.push({name:part.id,mesh:meshes.length-1,extras:{anatomyId:part.id}})
  triangles+=coordinates.length/9
}
const attribution='BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International'
const gltf={asset:{version:'2.0',generator:'Studelyx BodyParts3D skeleton converter',copyright:attribution},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,materials:[{name:'Bone',pbrMetallicRoughness:{baseColorFactor:[.82,.76,.65,1],metallicFactor:0,roughnessFactor:.62},doubleSided:true}],buffers:[{byteLength:offset}],bufferViews,accessors}
const json=Buffer.from(JSON.stringify(gltf)),pad=Buffer.alloc((4-json.length%4)%4,32),bin=Buffer.concat(chunks)
const header=Buffer.alloc(12),jh=Buffer.alloc(8),bh=Buffer.alloc(8)
header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+json.length+pad.length+8+bin.length,8)
jh.writeUInt32LE(json.length+pad.length);jh.writeUInt32LE(0x4e4f534a,4);bh.writeUInt32LE(bin.length);bh.writeUInt32LE(0x004e4942,4)
const glb=Buffer.concat([header,jh,json,pad,bh,bin]),sha256=buffer=>createHash('sha256').update(buffer).digest('hex')
const manifest={id:'bodyparts3d-skeleton',version:1,sourceVersion:'BodyParts3D 4.0 / PART-OF / obj_99',asset:'skeleton.glb',bytes:glb.length,sha256:sha256(glb),triangles,bounds,attribution,license:'CC-BY-4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',sourceLicense:'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html',sourceUrl:'https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/partof_BP3D_4.0_obj_99.zip',sourceSha256:sha256(archiveBuffer),changes:'Selected skeletal elements; OBJ converted to GLB, millimetres/z-up converted to metres/y-up; original reduced-resolution geometry retained.',parts}
await mkdir(output,{recursive:true})
await writeFile(resolve(output,'skeleton.glb'),glb)
await writeFile(resolve(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n')
await writeFile(resolve('src/data/anatomySkeleton.generated.ts'),'// Generated by scripts/build-anatomy-skeleton.mjs. Do not hand-edit.\nexport const anatomySkeleton = '+JSON.stringify(manifest,null,2)+' as const\n')
console.log(JSON.stringify({parts:parts.length,elements:allElements.length,triangles,bytes:glb.length,sha256:manifest.sha256,bounds}))
