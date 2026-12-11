import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {anatomyMuscles} from '../src/data/anatomyMuscles.generated.ts'
const root=new URL('../public/content/',import.meta.url)
const bytes=await readFile(new URL('anatomy-muscles-v1/muscles.glb',root)),manifest=JSON.parse(await readFile(new URL('anatomy-muscles-v1/manifest.json',root),'utf8'))
assert.deepEqual(manifest,anatomyMuscles);assert.equal(bytes.length,manifest.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256)
assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(8),bytes.length)
const size=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.subarray(20,20+size).toString()),bin=bytes.subarray(28+size)
assert.equal(manifest.parts.length,48);assert.equal(new Set(manifest.parts.map(p=>p.kind)).size,14)
assert.equal(new Set(manifest.parts.flatMap(p=>p.elements)).size,48);assert.equal(gltf.nodes.length,48)
assert.equal(gltf.buffers[0].uri,undefined);assert.equal(bin.length,gltf.buffers[0].byteLength)
let triangles=0
for(const part of manifest.parts){
 const node=gltf.nodes.find(n=>n.extras.anatomyId===part.id);assert.ok(node)
 for(const lang of ['uk','ru','en'])assert.ok(part.label[lang].length>10)
 assert.ok(part.sourceName.endsWith(' '+part.kind))
 const primitive=gltf.meshes[node.mesh].primitives[0],position=gltf.accessors[primitive.attributes.POSITION],normal=gltf.accessors[primitive.attributes.NORMAL],index=gltf.accessors[primitive.indices]
 assert.equal(position.count,normal.count);assert.equal(index.count%3,0);triangles+=index.count/3
 for(const accessor of [position,normal,index]){
   const view=gltf.bufferViews[accessor.bufferView],components=accessor.type==='VEC3'?3:1,stride=accessor.componentType===5123?2:4,start=(view.byteOffset??0)+(accessor.byteOffset??0),end=start+accessor.count*components*stride
   assert.ok(end<=bin.length&&end<=view.byteOffset+view.byteLength)
   for(let i=start;i<end;i+=stride){if(accessor.componentType===5126)assert.ok(Number.isFinite(bin.readFloatLE(i)));else assert.ok((stride===2?bin.readUInt16LE(i):bin.readUInt32LE(i))<position.count)}
 }
}
assert.equal(triangles,245904);assert.equal(triangles,manifest.triangles)
assert.equal(manifest.parts.find(p=>p.id==='FMA37665').kind,'coracobrachialis')
assert.equal(manifest.parts.find(p=>p.id==='FMA37668').kind,'brachialis')
assert.equal(manifest.parts.filter(p=>p.kind==='biceps brachii').length,4)
const bones=JSON.parse(await readFile(new URL('anatomy-skeleton-v1/manifest.json',root),'utf8'))
assert.equal(new Set([...bones.parts,...manifest.parts].map(p=>p.id)).size,247)
// Sanity-check common metric axes and body scale, not clinical accuracy.
for(let axis=0;axis<3;axis++){assert.ok(manifest.bounds.min[axis]>=bones.bounds.min[axis]-.25);assert.ok(manifest.bounds.max[axis]<=bones.bounds.max[axis]+.25)}
console.log('PASS muscle assets: 48 distinct parts / 14 named muscles, finite indexed geometry, SHA, exact labels/classification, disjoint skeleton IDs, shared body frame.')
