import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {anatomyOrgans} from '../src/data/anatomyOrgans.generated.ts'
import {anatomyNervous} from '../src/data/anatomyNervous.generated.ts'
const ids=new Set(),elements=new Set()
for(const layer of ['skeleton','muscles','organs','nervous']){
 const root=new URL('../public/content/anatomy-'+layer+'-v1/',import.meta.url)
 const pack=JSON.parse(await readFile(new URL('manifest.json',root),'utf8'))
 for(const part of pack.parts){assert.ok(!ids.has(part.id));ids.add(part.id);for(const element of part.elements){assert.ok(!elements.has(element),`Overlapping source geometry ${element}`);elements.add(element)}}
 if(layer==='skeleton'||layer==='muscles')continue
 assert.deepEqual(pack,layer==='organs'?anatomyOrgans:anatomyNervous)
 const bytes=await readFile(new URL(pack.asset,root))
 assert.equal(bytes.length,pack.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),pack.sha256)
 assert.ok(bytes.length<32*1024*1024);assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(8),bytes.length)
 const size=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.subarray(20,20+size).toString()),bin=bytes.subarray(28+size)
 assert.equal(gltf.nodes.length,pack.parts.length);assert.equal(gltf.buffers[0].uri,undefined)
 let triangles=0
 for(const part of pack.parts){
  const node=gltf.nodes.find(node=>node.extras.anatomyId===part.id);assert.ok(node)
  for(const lang of ['uk','ru','en'])assert.ok(part.label[lang])
  const primitive=gltf.meshes[node.mesh].primitives[0],pos=gltf.accessors[primitive.attributes.POSITION],normal=gltf.accessors[primitive.attributes.NORMAL],idx=gltf.accessors[primitive.indices]
  assert.equal(pos.count,normal.count);assert.equal(idx.count%3,0);triangles+=idx.count/3
  for(const a of [pos,normal,idx]){
   const view=gltf.bufferViews[a.bufferView],stride=a.componentType===5123?2:4,count=a.count*(a.type==='VEC3'?3:1),start=(view.byteOffset??0)+(a.byteOffset??0),end=start+count*stride
   assert.ok(end<=bin.length&&end<=view.byteOffset+view.byteLength)
   for(let i=start;i<end;i+=stride){if(a.componentType===5126)assert.ok(Number.isFinite(bin.readFloatLE(i)));else assert.ok((stride===2?bin.readUInt16LE(i):bin.readUInt32LE(i))<pos.count)}
  }
 }
 assert.equal(triangles,pack.triangles);assert.equal(pack.license,'CC-BY-4.0');assert.ok(pack.supplements[0].sha256)
}
assert.equal(anatomyOrgans.parts.length,21);assert.equal(anatomyOrgans.parts.filter(p=>p.variant==='male').length,3)
assert.equal(anatomyNervous.parts.length,12)
assert.match(anatomyNervous.parts.find(p=>p.id==='FMA7647').label.en,/fragment/)
assert.match(anatomyOrgans.parts.find(p=>p.id==='FMA7309').label.en,/bronchi and vessels/)
assert.deepEqual(anatomyOrgans.parts.find(p=>p.id==='FMA11338').elements,['FJ2599'])
console.log('PASS 21 organ structures / 12 nervous structures; SHA, finite indexed GLB, exact catalogs, no duplicate IDs or source meshes across all four layers; incomplete spinal cord labelled.')
