// Shared offline OBJ -> indexed GLB conversion. No code from assets is executed.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import JSZip from 'jszip'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
export async function buildAnatomyPack({parts,source,output,modulePath,exportName,id,sourceUrl,sourceVersion,color,asset='muscles.glb',generator='scripts/build-anatomy-muscles.mjs',additionalSources=[]}) {
  const all=parts.flatMap(part=>part.elements)
  if(!parts.length||parts.some(part=>!part.elements.length)||new Set(parts.map(p=>p.id)).size!==parts.length)throw Error('Empty or duplicated parts')
  if(new Set(all).size!==all.length)throw Error('Overlapping elements: '+JSON.stringify([...new Set(all.filter((id,i)=>all.indexOf(id)!==i))].map(id=>({id,parts:parts.filter(p=>p.elements.includes(id)).map(p=>p.id)}))))
  const archive=await readFile(source),zip=await JSZip.loadAsync(archive),files=new Map()
  for(const entry of Object.values(zip.files))if(!entry.dir){const name=entry.name.split('/').at(-1);if(files.has(name))throw Error('Ambiguous OBJ '+name);files.set(name,entry)}
  const supplements=[]
  for(const extra of additionalSources){
    const data=await readFile(extra.path),other=await JSZip.loadAsync(data)
    supplements.push({url:extra.url,sha256:createHash('sha256').update(data).digest('hex')})
    // Shared FJ identifiers use the primary archive. Supplements only supply
    // explicitly selected elements absent from that archive.
    for(const entry of Object.values(other.files))if(!entry.dir&&!files.has(entry.name.split('/').at(-1)))files.set(entry.name.split('/').at(-1),entry)
  }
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
    const positions=[],normals=[]
    for(const element of part.elements){
      const entry=files.get(element+'.obj');if(!entry)throw Error('Missing OBJ '+element)
      const object=new OBJLoader().parse(await entry.async('string'))
      object.traverse(child=>{
        if(!child.isMesh)return
        let geometry=child.geometry;if(geometry.index)geometry=geometry.toNonIndexed();if(!geometry.attributes.normal)geometry.computeVertexNormals()
        const pos=geometry.attributes.position.array,norm=geometry.attributes.normal.array
        // Identical coordinates to skeleton: millimetres/z-up -> metres/y-up.
        // Do not centre each layer separately; they share anatomical landmarks.
        for(let i=0;i<pos.length;i+=3){positions.push(pos[i]/1000,pos[i+2]/1000,-pos[i+1]/1000);normals.push(norm[i],norm[i+2],-norm[i+1])}
        geometry.dispose();for(const mat of Array.isArray(child.material)?child.material:[child.material])mat.dispose()
      })
    }
    if(!positions.length||positions.length%9||positions.some(v=>!Number.isFinite(v))||normals.some(v=>!Number.isFinite(v)))throw Error('Invalid geometry '+part.id)
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
    for(let i=0;i<positions.length;i++){const k=i%3,v=positions[i];min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);bounds.min[k]=Math.min(bounds.min[k],v);bounds.max[k]=Math.max(bounds.max[k],v)}
    const raw=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(positions,3)).setAttribute('normal',new Float32BufferAttribute(normals,3)),compact=mergeVertices(raw,1e-6)
    const pos=compact.attributes.position,norm=compact.attributes.normal,index=compact.index
    const position=append(pos.array,5126,'VEC3',pos.count,min,max),normal=append(norm.array,5126,'VEC3',norm.count)
    const indices=append(index.array,index.array instanceof Uint16Array?5123:5125,'SCALAR',index.count,undefined,undefined,34963)
    meshes.push({name:part.id,primitives:[{attributes:{POSITION:position,NORMAL:normal},indices,material:0}]})
    nodes.push({name:part.id,mesh:meshes.length-1,extras:{anatomyId:part.id}});triangles+=positions.length/9;raw.dispose();compact.dispose()
  }
  const attribution='BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International'
  const gltf={asset:{version:'2.0',generator:'Studelyx BodyParts3D pack converter',copyright:attribution},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,materials:[{name:id,pbrMetallicRoughness:{baseColorFactor:[...color,1],metallicFactor:0,roughnessFactor:.7},doubleSided:true}],buffers:[{byteLength:offset}],bufferViews,accessors}
  const json=Buffer.from(JSON.stringify(gltf)),pad=Buffer.alloc((4-json.length%4)%4,32),bin=Buffer.concat(chunks),header=Buffer.alloc(12),jh=Buffer.alloc(8),bh=Buffer.alloc(8)
  header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+pad.length+bin.length,8)
  jh.writeUInt32LE(json.length+pad.length);jh.writeUInt32LE(0x4e4f534a,4);bh.writeUInt32LE(bin.length);bh.writeUInt32LE(0x004e4942,4)
  const glb=Buffer.concat([header,jh,json,pad,bh,bin]),sha256=data=>createHash('sha256').update(data).digest('hex')
  const manifest={id,version:1,sourceVersion,asset,bytes:glb.length,sha256:sha256(glb),triangles,bounds,attribution,license:'CC-BY-4.0',sourceLicense:'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html',sourceUrl,sourceSha256:sha256(archive),...(supplements.length?{supplements}:{}),changes:'Selected anatomical elements; OBJ converted to indexed GLB with vertex deduplication (1e-6 m); original reduced-resolution geometry retained; millimetres/z-up converted to metres/y-up in the common skeleton frame.',parts}
  await mkdir(output,{recursive:true});await writeFile(output+'/'+asset,glb);await writeFile(output+'/manifest.json',JSON.stringify(manifest,null,2)+'\n')
  await writeFile(modulePath,'// Generated by '+generator+'. Do not hand-edit.\nexport const '+exportName+' = '+JSON.stringify(manifest,null,2)+' as const\n')
  return {parts:parts.length,elements:all.length,triangles,bytes:glb.length,sha256:manifest.sha256,bounds}
}
