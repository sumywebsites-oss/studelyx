import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {anatomySkeleton as catalog} from '../src/data/anatomySkeleton.generated.ts'
import {loadAnatomyAsset} from '../src/services/anatomyAsset.ts'

const root=new URL('../public/content/anatomy-skeleton-v1/',import.meta.url)
const model=await readFile(new URL('skeleton.glb',root)),manifest=JSON.parse(await readFile(new URL('manifest.json',root),'utf8'))
assert.deepEqual(catalog,manifest)
assert.equal(model.length,manifest.bytes)
assert.equal(createHash('sha256').update(model).digest('hex'),manifest.sha256)
assert.equal(model.readUInt32LE(0),0x46546c67);assert.equal(model.readUInt32LE(4),2);assert.equal(model.readUInt32LE(8),model.length)
const jsonBytes=model.readUInt32LE(12),gltf=JSON.parse(model.subarray(20,20+jsonBytes).toString('utf8')),bin=model.subarray(28+jsonBytes)
assert.equal(gltf.buffers.length,1);assert.equal(gltf.buffers[0].byteLength,bin.length);assert.ok(!gltf.buffers[0].uri)
assert.equal(manifest.parts.length,199);assert.equal(gltf.nodes.length,199)
assert.equal(new Set(manifest.parts.map(p=>p.id)).size,199)
let triangles=0
for(const part of manifest.parts){
 for(const lang of ['uk','ru','en'])assert.ok(part.label[lang])
 const node=gltf.nodes.find(node=>node.extras.anatomyId===part.id);assert.ok(node)
 const primitive=gltf.meshes[node.mesh].primitives[0],position=gltf.accessors[primitive.attributes.POSITION],normal=gltf.accessors[primitive.attributes.NORMAL],index=gltf.accessors[primitive.indices]
 assert.equal(position.count,normal.count);assert.equal(index.count%3,0);triangles+=index.count/3
 for(const accessor of [position,normal,index]){
  const view=gltf.bufferViews[accessor.bufferView],components=accessor.type==='VEC3'?3:1,bytes=accessor.componentType===5123?2:4
  const begin=(view.byteOffset??0)+(accessor.byteOffset??0),end=begin+accessor.count*components*bytes
  assert.ok(end<=bin.length);assert.ok(end<=view.byteOffset+view.byteLength)
  for(let offset=begin;offset<end;offset+=bytes){
   if(accessor.componentType===5126)assert.ok(Number.isFinite(bin.readFloatLE(offset)))
   else assert.ok((bytes===2?bin.readUInt16LE(offset):bin.readUInt32LE(offset))<position.count)
  }
 }
}
assert.equal(triangles,manifest.triangles)
const fetchOriginal=globalThis.fetch
try{
 globalThis.fetch=async()=>new Response(model)
 const progress=[];assert.equal((await loadAnatomyAsset('fixture',manifest,new AbortController().signal,v=>progress.push(v))).byteLength,model.length)
 assert.equal(progress.at(-1),100)
 globalThis.fetch=async()=>new Response(model.subarray(0,100))
 await assert.rejects(loadAnatomyAsset('fixture',manifest,new AbortController().signal,()=>{}),/Incomplete/)
 globalThis.fetch=async()=>new Response(Buffer.concat([model,Buffer.from([0])]))
 await assert.rejects(loadAnatomyAsset('fixture',manifest,new AbortController().signal,()=>{}),/Unexpected/)
 const corrupt=Buffer.from(model);corrupt[corrupt.length-1]^=1;globalThis.fetch=async()=>new Response(corrupt)
 await assert.rejects(loadAnatomyAsset('fixture',manifest,new AbortController().signal,()=>{}),/checksum/)
}finally{globalThis.fetch=fetchOriginal}
console.log('PASS anatomy assets: catalog/GLB identity, 199 unique meshes, finite geometry/index bounds, checksum, byte limits and rejected corrupt/truncated assets.')
