export interface SettingsBlockRect { x: number; y: number; w: number; h: number }
export type SettingsScopeLayout = Record<string, SettingsBlockRect>
export interface SettingsLayoutTemplate { id: string; name: string; layout: SettingsScopeLayout }
export interface SettingsLayouts { version: 1; scopes: Record<string, SettingsScopeLayout>; templates?: Record<string, SettingsLayoutTemplate[]> }
export const SETTINGS_LAYOUT_WIDTH = 1000
export const SETTINGS_LAYOUT_MAX_Y = 30000
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const id = (v: string) => /^[a-z][a-z0-9-]{0,79}$/.test(v)
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
function validScope(blocks: unknown): blocks is SettingsScopeLayout {
 return object(blocks) && Object.keys(blocks).length <= 60 && Object.entries(blocks).every(([key, r]) => id(key) && object(r) && [r.x,r.y,r.w,r.h].every(finite) && (r.x as number)>=0 && (r.y as number)>=0 && (r.y as number)<=SETTINGS_LAYOUT_MAX_Y && (r.w as number)>=240 && (r.w as number)<=1000 && (r.x as number)+(r.w as number)<=1000 && (r.h as number)>=80 && (r.h as number)<=4000)
}
export function validSettingsTemplates(value: unknown): value is SettingsLayoutTemplate[] {
 if (!Array.isArray(value) || value.length > 20) return false
 const ids = new Set<string>()
 return value.every(item => {
  if (!object(item) || typeof item.id !== 'string' || !id(item.id) || ids.has(item.id) || typeof item.name !== 'string' || !item.name.trim() || item.name.length > 80 || !validScope(item.layout) || overlappingSettingsBlocks(item.layout)) return false
  ids.add(item.id); return true
 })
}
export function validSettingsLayouts(value: unknown): value is SettingsLayouts {
 if (!object(value) || value.version !== 1 || !object(value.scopes) || Object.keys(value.scopes).length > 40) return false
 if (!Object.entries(value.scopes).every(([scope, blocks]) => id(scope) && validScope(blocks))) return false
 return value.templates === undefined || (object(value.templates) && Object.keys(value.templates).length <= 40 && Object.entries(value.templates).every(([scope, items]) => id(scope) && validSettingsTemplates(items)))
}
const cleanScope = (blocks:SettingsScopeLayout):SettingsScopeLayout => Object.fromEntries(Object.entries(blocks).map(([id,r])=>[id,{x:r.x,y:r.y,w:r.w,h:r.h}]))
export const cleanSettingsTemplates = (items:SettingsLayoutTemplate[]):SettingsLayoutTemplate[] => items.map(item=>({id:item.id,name:item.name.trim(),layout:cleanScope(item.layout)}))
export function cleanSettingsLayouts(value: unknown): SettingsLayouts {
 if (!validSettingsLayouts(value)) return {version:1,scopes:{}}
 return {version:1,scopes:Object.fromEntries(Object.entries(value.scopes).map(([key,blocks])=>[key,cleanScope(blocks)])),...(value.templates?{templates:Object.fromEntries(Object.entries(value.templates).map(([scope,items])=>[scope,cleanSettingsTemplates(items)]))}:{})}
}
export function clampSettingsRect(rect: SettingsBlockRect): SettingsBlockRect {
 const safe = (v:number,fallback:number) => Number.isFinite(v) ? Math.round(v) : fallback
 const w=Math.max(240,Math.min(1000,safe(rect.w,1000)))
 return {x:Math.max(0,Math.min(1000-w,safe(rect.x,0))),y:Math.max(0,Math.min(SETTINGS_LAYOUT_MAX_Y,safe(rect.y,0))),w,h:Math.max(80,Math.min(4000,safe(rect.h,160)))}
}
export function overlappingSettingsBlocks(layout: SettingsScopeLayout): [string,string] | undefined {
 const entries=Object.entries(layout)
 for(let a=0;a<entries.length;a++)for(let b=a+1;b<entries.length;b++){
  const [aid,r]=entries[a], [bid,s]=entries[b]
  if(r.x<s.x+s.w && r.x+r.w>s.x && r.y<s.y+s.h && r.y+r.h>s.y)return [aid,bid]
 }
}
/** New controls remain reachable even when an older layout does not know them. */
export function completeSettingsLayout(saved: SettingsScopeLayout, defaults: SettingsScopeLayout): SettingsScopeLayout {
 const result:SettingsScopeLayout={}
 let bottom=0
 for(const key of Object.keys(defaults))if(saved[key]){result[key]=clampSettingsRect(saved[key]);bottom=Math.max(bottom,result[key].y+result[key].h+16)}
 for(const [key,r] of Object.entries(defaults))if(!result[key]){result[key]={...clampSettingsRect(r),x:0,y:bottom,w:1000};bottom+=result[key].h+16}
 return result
}

/** Two columns in visual order; long forms remain scrollable inside their cards. */
export function compactSettingsLayout(defaults: SettingsScopeLayout): SettingsScopeLayout {
 const entries = Object.entries(defaults).sort(([,a],[,b])=>a.y-b.y||a.x-b.x)
 const result:SettingsScopeLayout = {}
 let y = 0
 for(let index=0;index<entries.length;index+=2){
  const row = entries.slice(index,index+2)
  const height = Math.max(...row.map(([,r])=>Math.max(160,Math.min(560,r.h))))
  row.forEach(([key],column)=>{result[key]={x:column*520,y,w:row.length===1?1000:480,h:height}})
  y += height+16
 }
 return result
}
