const {cropRect}=require('./lens-policy.cjs');

function cropOutline(frame,points,nativeImage){
  const normalized=n=>Number.isFinite(n)&&n>=0&&n<=1;
  if(!Array.isArray(points)||points.length<3||points.length>512||
      !points.every(p=>normalized(p?.x)&&normalized(p?.y)))throw Error('invalid-selection');
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const x=Math.min(...xs),y=Math.min(...ys),size=frame.getSize();
  const region=cropRect({x,y,width:Math.max(...xs)-x,height:Math.max(...ys)-y},size);
  const vertices=points.map(p=>({x:p.x*size.width-region.x,y:p.y*size.height-region.y}));
  const {width,height}=region,bitmap=frame.crop(region).toBitmap();
  let visiblePixels=0;
  // Scan through pixel centres. Whiten everything outside each even-odd span.
  for(let row=0;row<height;row++){
    const scan=row+0.5,crossings=[];
    let a=vertices.at(-1);
    for(const b of vertices){
      if((a.y>scan)!==(b.y>scan))crossings.push(a.x+(scan-a.y)*(b.x-a.x)/(b.y-a.y));
      a=b;
    }
    crossings.sort((left,right)=>left-right);
    const offset=row*width*4;
    let end=0;
    for(let i=0;i+1<crossings.length;i+=2){
      const left=Math.max(0,Math.ceil(crossings[i]-0.5));
      const right=Math.min(width,Math.ceil(crossings[i+1]-0.5));
      bitmap.fill(255,offset+end*4,offset+left*4);
      visiblePixels+=right-left;
      end=right;
    }
    bitmap.fill(255,offset+end*4,offset+width*4);
  }
  if(visiblePixels<32)throw Error('selection-too-small');
  return nativeImage.createFromBitmap(bitmap,{width,height});
}
module.exports={cropOutline};
