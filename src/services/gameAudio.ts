import type { InterfaceTone } from './interfaceSounds';
export type GameSoundPreset = 'minecraft' | 'half-life' | 'cs';
const mc: Record<InterfaceTone,string> = {
 welcome:'pling.ogg',
 hover:'wood_click.ogg',menuHover:'wood_click.ogg',click:'click.ogg',soft:'wood_click.ogg',digital:'click.ogg',tick:'wood_click.ogg',toggle:'pop.ogg',move:'chestopen.ogg',drop:'chestclosed.ogg',open:'chestopen.ogg',close:'chestclosed.ogg',transition:'pop.ogg',confirm:'orb.ogg',success:'orb.ogg',error:'bass.ogg',notification:'pling.ogg',achievement:'levelup.ogg',task:'levelup.ogg',homeworkAdded:'orb.ogg',taskReopened:'pop.ogg',save:'orb.ogg',remove:'chestclosed.ogg',submitted:'levelup.ogg',focusComplete:'pling.ogg',
};
const hl: Record<InterfaceTone,string> = {
 welcome:'blip2.wav',
 hover:'blip1.wav',menuHover:'blip1.wav',click:'button9.wav',soft:'button10.wav',digital:'button11.wav',tick:'blip1.wav',toggle:'lightswitch2.wav',move:'button3.wav',drop:'button9.wav',open:'button3.wav',close:'button10.wav',transition:'blip2.wav',confirm:'button9.wav',success:'acquired.wav',error:'button11.wav',notification:'bell1.wav',achievement:'acquired.wav',task:'acquired.wav',homeworkAdded:'blip2.wav',taskReopened:'button10.wav',save:'button9.wav',remove:'button11.wav',submitted:'acquired.wav',focusComplete:'bell1.wav',
};
const cs: Record<InterfaceTone,string> = {
 welcome:'button16.wav',
 hover:'button15.wav',menuHover:'button15.wav',click:'button14.wav',soft:'button16.wav',digital:'button17.wav',tick:'button15.wav',toggle:'button18.wav',move:'button16.wav',drop:'button14.wav',open:'button14.wav',close:'button19.wav',transition:'button16.wav',confirm:'weapon_confirm.wav',success:'weapon_confirm.wav',error:'button19.wav',notification:'bell1.wav',achievement:'weapon_confirm.wav',task:'weapon_confirm.wav',homeworkAdded:'button17.wav',taskReopened:'button19.wav',save:'weapon_confirm.wav',remove:'button19.wav',submitted:'weapon_confirm.wav',focusComplete:'bell1.wav',
};
const maps = { minecraft:mc, 'half-life':hl, cs };
export function gameSoundPath(preset:string,tone:InterfaceTone) {
 const map=Object.hasOwn(maps,preset)?maps[preset as GameSoundPreset]:undefined;return map && Object.hasOwn(map,tone) ? `audio/games/${preset}/${map[tone]}` : undefined;
}
export const AMBIENT_TRACKS = [
 {id:'minecraft-rain',name:'Minecraft · Rain',path:'audio/games/minecraft/rain1.ogg'},
 {id:'half-life-lab',name:'Half-Life · Laboratory',path:'audio/games/half-life/labdrone1.wav'},
 {id:'half-life-night',name:'Half-Life · Crickets',path:'audio/games/half-life/crickets.wav'},
 {id:'cs-water',name:'CS · Water',path:'audio/games/cs/water_gently_lapping.wav'},
] as const;
