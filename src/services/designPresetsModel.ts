import type {DashboardLayoutDocument, DashboardLayoutTemplate, NavigationAppearance, UserSettings} from '../types/index.ts';
import {captureAppearance} from './appearanceThemesModel.ts';

const paths=['/','/subjects','/books','/answers','/schedule','/homework','/news','/favorites','/achievements','/community'];
export function captureNavigation(value:Partial<NavigationAppearance>):NavigationAppearance {
 const order=[...new Set([...(Array.isArray(value.navigationOrder)?value.navigationOrder:[]).filter(p=>paths.includes(p)),...paths])];
 const used=new Set<string>(),ids=new Set<string>();
 const groups=(Array.isArray(value.navigationGroups)?value.navigationGroups:[]).slice(0,20).flatMap(g=>{
  if(!g||typeof g.id!=='string'||!g.id||g.id.length>100||ids.has(g.id))return [];
  ids.add(g.id);
  const itemPaths=(Array.isArray(g.itemPaths)?g.itemPaths:[]).filter(p=>{if(!paths.includes(p)||used.has(p))return false;used.add(p);return true});
  return [{id:g.id.slice(0,100),name:typeof g.name==='string'?g.name.slice(0,80):'',itemPaths}];
 });
 if(!groups.length)groups.push({id:'study',name:'Studelyx',itemPaths:[]});
 groups[0].itemPaths.push(...order.filter(p=>!used.has(p)));
 return {navigationOrder:order,navigationGroups:groups,
  navigationHiddenPaths:paths.filter(p=>Array.isArray(value.navigationHiddenPaths)&&value.navigationHiddenPaths.includes(p)),
  navigationLabels:Object.fromEntries(paths.flatMap(p=>typeof value.navigationLabels?.[p]==='string'&&value.navigationLabels[p].trim()?[[p,value.navigationLabels[p].trim().slice(0,80)]]:[])),
  sidebarPosition:['left','right','top','bottom'].includes(value.sidebarPosition??'')?value.sidebarPosition!:'left',sidebarAutoHide:value.sidebarAutoHide===true};
}
export type DesignExtras=Pick<DashboardLayoutTemplate,'appearance'|'navigation'|'reducedMotion'>;
export function cleanDesignExtras(value:DesignExtras):DesignExtras {
 return {...(value.appearance?{appearance:captureAppearance(value.appearance)}:{}),...(value.navigation?{navigation:captureNavigation(value.navigation)}:{}),...(typeof value.reducedMotion==='boolean'?{reducedMotion:value.reducedMotion}:{})};
}
export function layoutSettings(layout:DashboardLayoutDocument):Partial<UserSettings> {
 return {dashboardWidgetOrder:layout.widgetOrder,dashboardHiddenWidgets:layout.hiddenWidgets,dashboardWidgetSizes:layout.widgetSizes,dashboardSectionOrder:layout.sectionOrder,dashboardHiddenSections:layout.hiddenSections,dashboardSectionSizes:layout.sectionSizes,dashboardPlacements:layout.placements,dashboardCanvas:layout.canvas};
}
