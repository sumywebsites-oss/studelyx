import type { CSSProperties } from 'react'
import type { DashboardCanvasSettings, DashboardItemId, DashboardItemStyle, DashboardLayoutDocument, DashboardPlacement, UserSettings } from '../types'
import { DASHBOARD_ITEM_IDS, DASHBOARD_SECTION_IDS, DASHBOARD_WIDGET_IDS, completeDashboardPlacements, normalizeDashboardOrder, resolveDashboardLayout, safeDashboardPlacement } from './dashboardLayout.ts'
import { dashboardCollectionFor, normalizeDashboardCollections, resolveDashboardCollections } from './dashboardCollections.ts'
import {normalizeDashboardBackground} from './dashboardBackground.ts'
import {normalizeCardAppearance} from './dashboardCardAppearance.ts'
import {normalizeCustomWidgets} from './dashboardCustomWidgets.ts'

import {normalizeDashboardItemStyle} from "./dashboardItemStyle.ts"
export {normalizeDashboardItemStyle} from "./dashboardItemStyle.ts"
import {normalizeBlockTemplates} from "./dashboardBlockTemplates.ts"

export function normalizeDashboardCanvas(value?: DashboardCanvasSettings): DashboardCanvasSettings {
  const styles: DashboardCanvasSettings['styles'] = {}
  for (const id of DASHBOARD_ITEM_IDS) {
    if (value?.styles?.[id] && typeof value.styles[id] === 'object') styles[id] = normalizeDashboardItemStyle(value.styles[id])
  }
  return { customWidgets:normalizeCustomWidgets(value?.customWidgets), blockTemplates:normalizeBlockTemplates(value?.blockTemplates), cards:normalizeCardAppearance(value?.cards), background: normalizeDashboardBackground(value?.background), headerWidgets: Array.isArray(value?.headerWidgets) ? [...new Set(value.headerWidgets.filter(id => DASHBOARD_WIDGET_IDS.includes(id)))] : ['weather', 'streak'], mode: value?.mode === 'free' ? 'free' : 'grid', layerOrder: normalizeDashboardOrder(value?.layerOrder, DASHBOARD_ITEM_IDS), styles, collections: normalizeDashboardCollections(value?.collections) }
}

/** Free mode permits intentional overlap. Grid mode protects anchored items first. */
export function resolveDashboardCanvas(ids: DashboardItemId[], placements: DashboardLayoutDocument['placements'], canvas: DashboardCanvasSettings) {
  if (canvas.collections?.length) return resolveDashboardCollections(ids, placements, canvas)
  if (canvas.mode === 'free') return Object.fromEntries(ids.map(id => [id, safeDashboardPlacement(id, placements?.[id])])) as Record<DashboardItemId, DashboardPlacement>
  return resolveDashboardLayout(ids, placements, new Set(ids.filter(id => canvas.styles[id]?.locked)))
}

export function dashboardItemVisualStyle(id: DashboardItemId, canvas: DashboardCanvasSettings, override?: DashboardItemStyle): CSSProperties {
  const style = normalizeDashboardItemStyle(override ?? canvas.styles[id])
  return {
    zIndex: canvas.layerOrder.indexOf(id) + 1,
    '--dashboard-z': canvas.layerOrder.indexOf(id) + 1,
    '--dashboard-rotation': `${canvas.mode === 'free' ? style.rotation : 0}deg`,
    '--dashboard-item-bg': style.background || 'var(--surface)',
    '--dashboard-bg-opacity': `${style.backgroundOpacity}%`,
    '--dashboard-border-opacity': `${style.borderOpacity}%`,
    '--dashboard-content-opacity': style.contentOpacity! / 100,
    '--dashboard-content-scale': style.contentScale! / 100,
    '--dashboard-item-blur': `${style.blur}px`,
    '--dashboard-item-shadow': `${style.shadow}px`,
    '--dashboard-shadow-color': style.shadow ? 'rgba(0,0,0,.25)' : 'transparent',
    '--dashboard-item-glow': `${style.glow}px`,
  } as CSSProperties
}

export function dashboardDocumentFromSettings(settings: Partial<UserSettings>): DashboardLayoutDocument {
  return {
    widgetOrder: normalizeDashboardOrder(settings.dashboardWidgetOrder, DASHBOARD_WIDGET_IDS),
    sectionOrder: normalizeDashboardOrder(settings.dashboardSectionOrder, DASHBOARD_SECTION_IDS),
    hiddenWidgets: (settings.dashboardHiddenWidgets ?? []).filter(id => DASHBOARD_WIDGET_IDS.includes(id)),
    hiddenSections: (settings.dashboardHiddenSections ?? []).filter(id => DASHBOARD_SECTION_IDS.includes(id)),
    widgetSizes: { ...settings.dashboardWidgetSizes }, sectionSizes: { ...settings.dashboardSectionSizes },
    placements: completeDashboardPlacements(settings.dashboardPlacements), canvas: normalizeDashboardCanvas(settings.dashboardCanvas),
  }
}

export function moveDashboardLayer(canvas: DashboardCanvasSettings, id: DashboardItemId, direction: 'front' | 'back' | 'up' | 'down'): DashboardCanvasSettings {
  if (canvas.collections?.length) {
    const seen = new Set<DashboardItemId>(), units: DashboardItemId[][] = []
    for (const item of canvas.layerOrder) {
      if (seen.has(item)) continue
      const c = dashboardCollectionFor(canvas,item), members = c ? canvas.layerOrder.filter(member=>c.items.includes(member)) : [item]
      members.forEach(member=>seen.add(member));units.push(members)
    }
    const index=units.findIndex(unit=>unit.includes(id))
    if(index<0)return canvas
    const [moving]=units.splice(index,1),target=direction==='front'?units.length:direction==='back'?0:Math.max(0,Math.min(units.length,index+(direction==='up'?1:-1)))
    units.splice(target,0,moving)
    return { ...canvas, layerOrder: units.flat() }
  }
  const order = [...canvas.layerOrder]
  const index = order.indexOf(id)
  if (index < 0) return canvas
  order.splice(index, 1)
  const target = direction === 'front' ? order.length : direction === 'back' ? 0 : Math.max(0, Math.min(order.length, index + (direction === 'up' ? 1 : -1)))
  order.splice(target, 0, id)
  return { ...canvas, layerOrder: order }
}

export const DASHBOARD_STYLE_PRESETS: Record<string, DashboardItemStyle> = {
  Solid: { backgroundOpacity: 100, borderOpacity: 100, contentOpacity: 100, blur: 0, shadow: 0, glow: 0 },
  Glass: { backgroundOpacity: 55, borderOpacity: 45, contentOpacity: 100, blur: 16, shadow: 12, glow: 0 },
  Transparent: { backgroundOpacity: 0, borderOpacity: 0, contentOpacity: 100, blur: 0, shadow: 0, glow: 0 },
  Minimal: { backgroundOpacity: 15, borderOpacity: 25, contentOpacity: 100, blur: 0, shadow: 0, glow: 0 },
}
