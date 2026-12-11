import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import { createExtractorFromData } from 'node-unrar-js';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
const root = resolve(process.argv[2] || resolve(homedir(), 'Downloads'));
for (const name of ['Minecraft Sound Pack 1.17 - Sound Effects.zip',
 'PC _ Computer - Half-Life - Miscellaneous - Buttons.zip',
 'PC _ Computer - Half-Life - Miscellaneous - Items.zip',
 'PC _ Computer - Half-Life - Black Mesa - HEV Assistant.zip',
 'PC _ Computer - Half-Life - Miscellaneous - Ambience.zip', 'soundcsgo.rar']) {
 const data = await readFile(resolve(root, name));
 const entries = name.endsWith('.rar') ? [...(await createExtractorFromData({data:data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)})).getFileList().fileHeaders].map(e=>e.name)
 : Object.keys((await JSZip.loadAsync(data)).files);
 console.log(name, entries.length);
 console.log(entries.filter(e=>/\.(ogg|wav|mp3)$/i.test(e) && (name.includes('Minecraft') ? /\/(random|note|ui|weather)\//i.test(e) : name.endsWith('.rar') ? /\/ui\//i.test(e) : name.includes('Buttons') ? true : /suitchargeok|smallmedkit|acquired|bell|beep|blip|labdrone|crickets/i.test(e))).slice(0,100).join('\n'));
}
