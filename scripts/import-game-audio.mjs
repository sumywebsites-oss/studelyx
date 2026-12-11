// Extract only reviewed audio entries; never execute archive content or trust its paths.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
import {homedir} from 'node:os';
import JSZip from 'jszip';
import {createExtractorFromData} from 'node-unrar-js';
const downloads=resolve(process.argv[2] || resolve(homedir(),'Downloads')),out=resolve('public/audio/games');
const mc='Minecraft Sound Pack 1.17 - Sound Effects';
const selections=[
 [`${mc}.zip`,'minecraft', ['random/click.ogg','random/wood_click.ogg','random/pop.ogg','random/orb.ogg','random/levelup.ogg','random/chestopen.ogg','random/chestclosed.ogg','note/bass.ogg','note/pling.ogg','ambient/weather/rain1.ogg'].map(p=>`${mc}/${p}`)],
 ['PC _ Computer - Half-Life - Miscellaneous - Buttons.zip','half-life',['button3.wav','button9.wav','button10.wav','button11.wav','blip1.wav','blip2.wav','bell1.wav','lightswitch2.wav']],
 ['PC _ Computer - Half-Life - Black Mesa - HEV Assistant.zip','half-life',['fvox/acquired.wav']],
 ['PC _ Computer - Half-Life - Miscellaneous - Ambience.zip','half-life',['ambience/labdrone1.wav','ambience/crickets.wav']],
 ['soundcsgo.rar','cs',['sound/buttons/button14.wav','sound/buttons/button15.wav','sound/buttons/button16.wav','sound/buttons/button17.wav','sound/buttons/button18.wav','sound/buttons/button19.wav','sound/buttons/bell1.wav','sound/buttons/weapon_confirm.wav','sound/ambient/nature/water_gently_lapping.wav']],
];
const manifest=[];
for(const [archive,pack,entries] of selections){
 const bytes=await readFile(resolve(downloads,archive));
 const extracted=new Map();
 if(archive.endsWith('.rar')){
  const extractor=await createExtractorFromData({data:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)});
  for(const item of extractor.extract({files:entries}).files) if(item.extraction) extracted.set(item.fileHeader.name,Buffer.from(item.extraction));
 } else { const zip=await JSZip.loadAsync(bytes); for(const entry of entries){const file=zip.file(entry);if(!file)throw Error(`Missing ${entry}`);extracted.set(entry,await file.async('nodebuffer'));} }
 await mkdir(resolve(out,pack),{recursive:true});
 for(const entry of entries){const audio=extracted.get(entry);if(!audio||audio.length>2*1024*1024)throw Error(`Invalid audio ${entry}`);
  const target=resolve(out,pack,basename(entry));if(!target.startsWith(out+'/')&&!target.startsWith(out+'\\'))throw Error('Invalid target');
  await writeFile(target,audio);manifest.push({pack,archive,entry,file:`${pack}/${basename(entry)}`,bytes:audio.length});}
}
await writeFile(resolve(out,'provenance.json'),JSON.stringify({source:'User-provided archives; no redistribution license supplied. Review rights before public release.',files:manifest},null,2));
console.log(`Extracted ${manifest.length} selected audio files (${manifest.reduce((s,m)=>s+m.bytes,0)} bytes). Original archives unchanged.`);
