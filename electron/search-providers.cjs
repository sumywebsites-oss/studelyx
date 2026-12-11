// Shared allowlist for Lens and the future study browser. No renderer-provided URLs.
const DEFAULT_PROVIDER='google';
const providers=Object.freeze([
  {id:'google',name:'Google',base:'https://www.google.com/search?q='},
  {id:'bing',name:'Bing',base:'https://www.bing.com/search?q='},
  {id:'duckduckgo',name:'DuckDuckGo',base:'https://duckduckgo.com/?q='},
  {id:'ecosia',name:'Ecosia',base:'https://www.ecosia.org/search?q='},
  {id:'qwant',name:'Qwant',base:'https://www.qwant.com/?q='},
  {id:'startpage',name:'Startpage',base:'https://www.startpage.com/sp/search?query='},
  {id:'yahoo',name:'Yahoo',base:'https://search.yahoo.com/search?p='},
  {id:'wikipedia',name:'Wikipedia',base:'https://en.wikipedia.org/w/index.php?search='},
  {id:'brave',name:'Brave Search',base:'https://search.brave.com/search?q='},
].map(Object.freeze));
const isSearchProvider=id=>typeof id==='string'&&providers.some(provider=>provider.id===id);
function searchBase(provider,language){
  if(provider.id!=='wikipedia')return provider.base;
  const code=['ru','uk','en'].includes(language)?language:'en';
  return 'https://'+code+'.wikipedia.org/w/index.php?search=';
}
const searchProviders=language=>providers.map(p=>({id:p.id,name:p.name,host:new URL(searchBase(p,language)).hostname}));
function buildSearchUrl(text,provider=DEFAULT_PROVIDER,language){
  if(!isSearchProvider(provider)||typeof text!=='string'||!text.trim()||text.length>1500)throw Error('invalid-search');
  return searchBase(providers.find(item=>item.id===provider),language)+encodeURIComponent(text.trim());
}
const DEFAULT_VISUAL_PROVIDER='bing';
const visualProviders=Object.freeze([
  {id:'bing',name:'Bing',url:'https://www.bing.com/visualsearch',method:'paste'},
  {id:'tineye',name:'TinEye',url:'https://tineye.com/',method:'paste'},
  {id:'google',name:'Google Lens',url:'https://images.google.com/',method:'file'},
].map(Object.freeze));
const findVisualProvider=id=>visualProviders.find(item=>item.id===id);
module.exports={DEFAULT_VISUAL_PROVIDER,visualProviders,findVisualProvider,DEFAULT_PROVIDER,isSearchProvider,searchProviders,buildSearchUrl};
