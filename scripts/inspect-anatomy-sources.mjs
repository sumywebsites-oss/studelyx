// Read-only source audit for the next anatomy layer. Never invents or publishes
// meshes; availability in a source archive is not a completed application module.
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import JSZip from 'jszip'
const root=new URL('../tests/artifacts/',import.meta.url)
const tsv=async name=>(await readFile(new URL('anatomy-metadata/'+name,root),'utf8')).trim().split(/\r?\n/).slice(1).map(row=>row.split('\t'))
const [names,elements]=await Promise.all([tsv('isa_parts_list_e.txt'),tsv('isa_element_parts.txt')])
const families=['deltoid','trapezius','biceps brachii','triceps brachii','brachialis','coracobrachialis','pectoralis major','serratus anterior','latissimus dorsi','rectus abdominis','gluteus maximus','gluteus medius','rectus femoris','gastrocnemius','soleus','tibialis anterior']
const candidates=names.flatMap(([id,,name])=>{
  const family=families.find(family=>name.endsWith(' '+family))
  if(!family||!(/\b(right|left)\b/.test(name)))return []
  return [{id,name,family,elements:[...new Set(elements.filter(row=>row[0]===id).map(row=>row[2]))]}]
})
const missingBones=names.filter(([, ,name])=>/\b(coccyx|malleus|incus|stapes)\b/.test(name)).map(([id,,name])=>({id,name}))
const report={source:'BodyParts3D 4.0 ISA, official DBCLS archive',license:'CC-BY-4.0',sourceUrl:'https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/isa_BP3D_4.0_obj_99.zip',sourceLicense:'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html',verifiedArchive:false,missingBoneCandidates:missingBones,families:families.map(family=>{
  const parts=candidates.filter(p=>p.family===family),all=parts.flatMap(p=>p.elements)
  return {family,catalogEntries:parts.length,uniqueElements:new Set(all).size,overlappingReferences:all.length-new Set(all).size}
}),candidates}
if(process.argv.includes('--verify')){
  const archive=await readFile(new URL('anatomy-source/bodyparts3d-4.0-isa-99.zip',root))
  const zip=await JSZip.loadAsync(archive),entries=new Map()
  for(const entry of Object.values(zip.files))if(!entry.dir){const key=entry.name.split('/').at(-1);if(entries.has(key))throw Error('Ambiguous source file: '+key);entries.set(key,entry)}
  if(candidates.some(p=>!p.elements.length))throw Error('Unmapped candidate')
  // Inflate selected elements sequentially, not the entire archive in memory.
  let faces=0
  for(const id of new Set(candidates.flatMap(p=>p.elements))){
    const entry=entries.get(id+'.obj');if(!entry)throw Error('Missing source geometry: '+id)
    const obj=await entry.async('string'),vertices=(obj.match(/^v /gm)||[]).length,count=(obj.match(/^f /gm)||[]).length
    if(!vertices||!count)throw Error('Empty source geometry: '+id)
    faces+=count
  }
  Object.assign(report,{verifiedArchive:true,archiveBytes:archive.length,sourceSha256:createHash('sha256').update(archive).digest('hex'),selectedFaces:faces})
}
console.log(JSON.stringify(report,null,2))
