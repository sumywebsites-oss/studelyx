const fs=require('node:fs/promises');
const MAX_BYTES=20*1024*1024,MAX_PIXELS=24000000;
function checkDimensions(width,height){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<8||height<8||width>16000||height>16000||width*height>MAX_PIXELS)throw Error('image-too-large');
  return {width,height};
}
// Bound decoded pixels before passing compressed files to the native decoder.
function imageDimensions(bytes){
  if(bytes.length<24||bytes.length>MAX_BYTES)throw Error('invalid-image');
  if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR')return checkDimensions(bytes.readUInt32BE(16),bytes.readUInt32BE(20));
  if(bytes[0]===0xff&&bytes[1]===0xd8){
    let offset=2;
    while(offset<bytes.length){
      if(bytes[offset++]!==0xff)throw Error('invalid-image');
      while(bytes[offset]===0xff)offset++;
      const marker=bytes[offset++];
      if(marker===0xda||marker===0xd9)break;
      if(marker===0x01||marker>=0xd0&&marker<=0xd7)continue;
      if(offset+2>bytes.length)break;
      const length=bytes.readUInt16BE(offset);
      if(length<2||offset+length>bytes.length)throw Error('invalid-image');
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){
        if(length<8)throw Error('invalid-image');
        return checkDimensions(bytes.readUInt16BE(offset+5),bytes.readUInt16BE(offset+3));
      }
      offset+=length;
    }
  }
  throw Error('invalid-image');
}
async function readLensImage(file){
  const handle=await fs.open(file,'r');
  try{
    const info=await handle.stat();if(!info.isFile()||info.size>MAX_BYTES)throw Error('image-too-large');
    const buffer=Buffer.alloc(Math.min(MAX_BYTES+1,info.size+1));let used=0;
    while(used<buffer.length){const {bytesRead}=await handle.read(buffer,used,buffer.length-used,null);if(!bytesRead)break;used+=bytesRead}
    if(used!==info.size)throw Error('invalid-image');
    const image=buffer.subarray(0,used);imageDimensions(image);return image;
  }finally{await handle.close()}
}
module.exports={imageDimensions,readLensImage,MAX_BYTES,MAX_PIXELS};
