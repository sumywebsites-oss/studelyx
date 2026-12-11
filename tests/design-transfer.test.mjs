import test from 'node:test';
import assert from 'node:assert/strict';
import {readDesignPackage,remapDesignAssets,designReferences} from '../src/services/designTransferModel.ts';
import {builtinDashboardTemplate} from '../src/services/dashboardTemplatesModel.ts';
import {captureAppearance} from '../src/services/appearanceThemesModel.ts';
const basic=()=>({kind:'studelyx-design',version:1,name:'Portable',layout:builtinDashboardTemplate('compact'),appearance:captureAppearance({accentColor:'#123456',fontFamily:'Montserrat'}),navigation:{sidebarPosition:'right',navigationLabels:{'/books':'Books'}},reducedMotion:true,assets:[]});
const withAudio=()=>{const p=basic();p.appearance.interfaceSoundSet.clips.success={fileId:'sound-asset-0',name:'tone.wav',duration:1};p.assets=[{id:'sound-asset-0',kind:'audio',data:'data:audio/wav;base64,UklGRg=='}];return p};
test('portable package preserves design scope and strips account/lesson data',()=>{
 const p=readDesignPackage({...basic(),userId:'secret',homework:[{text:'private'}],appearance:{...basic().appearance,lessonAutoOpenEnabled:true},navigation:{...basic().navigation,navigationOrder:['/settings?secret=1','/books'],navigationLabels:{'/books':'Books','/admin':'private'}}});
 assert.equal(p.appearance.accentColor,'#123456');assert.equal(p.navigation.sidebarPosition,'right');assert.equal(p.reducedMotion,true);
 assert.equal(p.userId,undefined);assert.equal(p.homework,undefined);assert.equal(p.appearance.lessonAutoOpenEnabled,undefined);assert.equal(p.navigation.navigationLabels['/admin'],undefined);
 assert.deepEqual(readDesignPackage(JSON.parse(JSON.stringify(p))),p);
});
test('reject versions, missing/duplicate/unreferenced resources and remote URLs',()=>{
 for(const p of [{...basic(),version:2},{...withAudio(),assets:[]},{...withAudio(),assets:[...withAudio().assets,...withAudio().assets]},{...basic(),assets:withAudio().assets},{...withAudio(),assets:[{...withAudio().assets[0],data:'https://example.invalid/audio.wav'}]}])assert.throws(()=>readDesignPackage(p));
});
test('remapping preserves shared resources without retaining old ownership IDs',()=>{
 const p=withAudio();p.appearance.homeAudio={enabled:false,volume:0,source:'custom',clip:{...p.appearance.interfaceSoundSet.clips.success}};
 assert.equal(designReferences(p).size,1);
 const mapped=remapDesignAssets(p,new Map([['sound-asset-0','new-local-id']]));
 assert.equal(mapped.appearance.homeAudio.clip.fileId,'new-local-id');assert.equal(mapped.appearance.interfaceSoundSet.clips.success.fileId,'new-local-id');
 assert.equal(p.appearance.homeAudio.clip.fileId,'sound-asset-0');assert.throws(()=>remapDesignAssets(p,new Map()));
});
test('reject broken custom font, logo, sound metadata and lost wallpaper instead of silently changing design',()=>{
 for(const patch of [{fontFamily:'Studelyx Custom',customFontData:undefined},{customLogoData:'https://example.invalid/logo.png'},{interfaceSoundSet:{clips:{success:{fileId:'x',name:'x',duration:99}}}},{homeAudio:{source:'custom'}}])assert.throws(()=>readDesignPackage({...basic(),appearance:{...basic().appearance,...patch}}));
 const p=basic();p.layout.canvas.background={kind:'video',mediaId:'wallpaper-x',poster:'bad'};assert.throws(()=>readDesignPackage(p));
});
