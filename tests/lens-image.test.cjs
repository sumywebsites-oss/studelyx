const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {imageDimensions,readLensImage,MAX_BYTES}=require('../electron/lens-image.cjs');
function png(w,h){const b=Buffer.alloc(33);Buffer.from([137,80,78,71,13,10,26,10]).copy(b);b.writeUInt32BE(13,8);b.write('IHDR',12);b.writeUInt32BE(w,16);b.writeUInt32BE(h,20);return b}
function jpeg(w,h){const b=Buffer.alloc(25);b[0]=255;b[1]=216;b[2]=255;b[3]=192;b.writeUInt16BE(17,4);b[6]=8;b.writeUInt16BE(h,7);b.writeUInt16BE(w,9);return b}
test('PNG/JPEG signatures and dimensions are bounded before native decode',()=>{
 assert.deepEqual(imageDimensions(png(1000,800)),{width:1000,height:800});assert.deepEqual(imageDimensions(jpeg(1200,800)),{width:1200,height:800});
 for(const value of [Buffer.from('<svg>not a raster image</svg>'),Buffer.alloc(40),png(100000,100000),png(6000,6000),png(0,8),jpeg(0,300),Buffer.from([255,216,255,192])])assert.throws(()=>imageDimensions(value));
 const malformed=jpeg(100,100);malformed.writeUInt16BE(999,4);assert.throws(()=>imageDimensions(malformed));
});
test('file read uses a bounded local regular file and never accepts oversized content',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'studelyx-lens-file-test-')),valid=path.join(dir,'fixture.png'),huge=path.join(dir,'huge.png');
 await fs.writeFile(valid,png(100,200));assert.deepEqual(await readLensImage(valid),png(100,200));
 const handle=await fs.open(huge,'w');await handle.truncate(MAX_BYTES+1);await handle.close();await assert.rejects(readLensImage(huge),/image-too-large/);await assert.rejects(readLensImage(dir));
 // These are only the two exact synthetic files created by this test.
 await fs.unlink(valid);await fs.unlink(huge);await fs.rmdir(dir);
});
