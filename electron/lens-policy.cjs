// Selection coordinates are normalized to the displayed screenshot, not OS DPI.
function cropRect(selection, size) {
  if (!selection || !['x','y','width','height'].every(k=>typeof selection[k]==='number'&&Number.isFinite(selection[k]))) throw Error('invalid-selection');
  const {x,y,width,height}=selection;
  if(x<0||y<0||width<=0||height<=0||x+width>1.000001||y+height>1.000001)throw Error('invalid-selection');
  const left=Math.floor(x*size.width),top=Math.floor(y*size.height);
  const right=Math.min(size.width,Math.ceil((x+width)*size.width)),bottom=Math.min(size.height,Math.ceil((y+height)*size.height));
  if(right-left<8||bottom-top<8)throw Error('selection-too-small');
  return {x:left,y:top,width:right-left,height:bottom-top};
}
function searchUrl(text,confirmed,provider,language) {
  if(confirmed!==true)throw Error('invalid-search');
  return require('./search-providers.cjs').buildSearchUrl(text,provider,language);
}
module.exports={cropRect,searchUrl};
