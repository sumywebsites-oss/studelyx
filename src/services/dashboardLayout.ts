import type { CSSProperties } from "react";
import type { DashboardItemId, DashboardPlacement, DashboardSectionId, DashboardWidgetId, DashboardWidgetSize, UserSettings } from "../types";
import {CUSTOM_WIDGET_IDS} from './dashboardCustomWidgets.ts';

export const DASHBOARD_COLUMNS = 12;
export const DASHBOARD_ROW_HEIGHT = 76;
export const DASHBOARD_WIDGET_IDS: DashboardWidgetId[] = ["date", "time", "weather", "streak"];
export const DASHBOARD_SECTION_IDS: DashboardSectionId[] = ["lesson", "continue", "today", "academic", "homework", "stats", "recent", "favorites", ...CUSTOM_WIDGET_IDS];
export const DASHBOARD_ITEM_IDS: DashboardItemId[] = [...DASHBOARD_WIDGET_IDS, ...DASHBOARD_SECTION_IDS];
// Keep retired IDs in backups; display and edit a single materials hub.
export const DASHBOARD_ACTIVE_SECTIONS: DashboardSectionId[] = DASHBOARD_SECTION_IDS.filter(id => id !== 'recent' && id !== 'favorites');
export const DASHBOARD_ACTIVE_ITEMS: DashboardItemId[] = [...DASHBOARD_WIDGET_IDS, ...DASHBOARD_ACTIVE_SECTIONS];
export const DASHBOARD_MATERIAL_IDS: DashboardSectionId[] = ['stats', 'recent', 'favorites'];

export function dashboardSectionOrder(saved?: DashboardSectionId[]) {
  return normalizeDashboardOrder(saved?.map(id => DASHBOARD_MATERIAL_IDS.includes(id) ? 'stats' : id), DASHBOARD_ACTIVE_SECTIONS);
}

export function dashboardHiddenSections(saved: DashboardSectionId[] = []) {
  return saved.filter(id => DASHBOARD_ACTIVE_SECTIONS.includes(id) && (id !== 'stats' || DASHBOARD_MATERIAL_IDS.every(key => saved.includes(key))));
}

export function hasSavedDashboardLayout(values?: UserSettings["dashboardPlacements"]) {
  return DASHBOARD_ITEM_IDS.some((id) => {
    const value = values?.[id];
    return value && [value.x, value.y, value.w, value.h].every(Number.isFinite) && value.w > 0 && value.h > 0;
  });
}

/** A schema version alone is not a user-authored layout. Never rewrite saved positions here. */
export function dashboardDisplayMode(settings?: Pick<UserSettings, "dashboardLayoutMode" | "dashboardPlacements">): "compact" | "custom" {
  if (settings?.dashboardLayoutMode === "compact" || !hasSavedDashboardLayout(settings?.dashboardPlacements)) return "compact";
  return "custom";
}

export const DASHBOARD_MIN_HEIGHT: Record<DashboardItemId, number> = {
  custom1:2,custom2:2,custom3:2,custom4:2,custom5:2,custom6:2,
  date: 1,
  time: 1,
  weather: 1,
  streak: 1,
  lesson: 3,
  continue: 3,
  today: 4,
  academic: 2,
  homework: 2,
  stats: 4,
  recent: 3,
  favorites: 3,
};

export const DEFAULT_DASHBOARD_PLACEMENTS: Record<DashboardItemId, DashboardPlacement> = {
  custom1:{x:0,y:15,w:6,h:3},custom2:{x:6,y:15,w:6,h:3},custom3:{x:0,y:18,w:6,h:3},custom4:{x:6,y:18,w:6,h:3},custom5:{x:0,y:21,w:6,h:3},custom6:{x:6,y:21,w:6,h:3},
  date: { x: 0, y: 0, w: 3, h: 1 },
  time: { x: 3, y: 0, w: 3, h: 1 },
  weather: { x: 6, y: 0, w: 3, h: 1 },
  streak: { x: 9, y: 0, w: 3, h: 1 },
  lesson: { x: 0, y: 1, w: 6, h: 3 },
  continue: { x: 6, y: 1, w: 6, h: 3 },
  today: { x: 0, y: 4, w: 7, h: 4 },
  academic: { x: 7, y: 4, w: 5, h: 2 },
  homework: { x: 7, y: 6, w: 5, h: 2 },
  stats: { x: 0, y: 8, w: 12, h: 4 },
  recent: { x: 0, y: 12, w: 6, h: 3 },
  favorites: { x: 6, y: 12, w: 6, h: 3 },
};

/** Shared renderer/import/editor bounds, in the existing 12-column / 76px grid.
 * Generous maxima preserve useful large calendars and lists without unbounded cards. */
export const DASHBOARD_MAX_HEIGHT: Record<DashboardItemId,number> = {
  custom1:18,custom2:18,custom3:18,custom4:18,custom5:18,custom6:18,
  date:18,time:12,weather:14,streak:12,lesson:18,continue:18,today:24,academic:12,homework:24,stats:24,recent:24,favorites:24,
};

function overlaps(left: DashboardPlacement, right: DashboardPlacement) {
  return left.x < right.x + right.w && left.x + left.w > right.x && left.y < right.y + right.h && left.y + left.h > right.y;
}

export function safeDashboardPlacement(id: DashboardItemId, value?: Partial<DashboardPlacement>): DashboardPlacement {
  const fallback = DEFAULT_DASHBOARD_PLACEMENTS[id];
  const width = Math.max(2, Math.min(DASHBOARD_COLUMNS, Number.isFinite(value?.w) ? Number(value?.w) : fallback.w));
  return {
    x: Math.max(0, Math.min(DASHBOARD_COLUMNS - width, Number.isFinite(value?.x) ? Number(value?.x) : fallback.x)),
    y: Math.max(0, Number.isFinite(value?.y) ? Number(value?.y) : fallback.y),
    w: width,
    h: Math.min(DASHBOARD_MAX_HEIGHT[id],Math.max(DASHBOARD_MIN_HEIGHT[id], Number.isFinite(value?.h) ? Number(value?.h) : fallback.h)),
  };
}

/** Resolves collisions without compacting intentional gaps or mutating saved layouts. */
export function resolveDashboardLayout(ids: DashboardItemId[], values?: Partial<Record<DashboardItemId, DashboardPlacement>>, fixedIds = new Set<DashboardItemId>()) {
  const result = {} as Record<DashboardItemId, DashboardPlacement>;
  const placed: DashboardPlacement[] = [];
  const ordered = ids.map((id, order) => ({ id, order, placement: safeDashboardPlacement(id, values?.[id]) }))
    .sort((a, b) => Number(fixedIds.has(b.id)) - Number(fixedIds.has(a.id)) || a.placement.y - b.placement.y || a.placement.x - b.placement.x || a.order - b.order);
  for (const item of ordered) {
    const placement = { ...item.placement };
    let blockers = placed.filter((other) => overlaps(placement, other));
    while (blockers.length) {
      placement.y = Math.max(...blockers.map((other) => other.y + other.h));
      blockers = placed.filter((other) => overlaps(placement, other));
    }
    result[item.id] = placement;
    placed.push(placement);
  }
  // A row with no card starting in it may still be occupied by a taller card.
  // Keep compact defaults in the template instead of shifting resolved cards:
  // editor, save and render must produce the same result on repeated calls.
  return result;
}

export function completeDashboardPlacements(values?: Partial<Record<DashboardItemId, DashboardPlacement>>) {
  return Object.fromEntries(DASHBOARD_ITEM_IDS.map((id) => [id, safeDashboardPlacement(id, values?.[id])])) as Record<DashboardItemId, DashboardPlacement>;
}

export function normalizeDashboardOrder<T extends DashboardItemId>(saved: T[] | undefined, defaults: T[]) {
  return [...(saved ?? []), ...defaults].filter((id, index, all) => defaults.includes(id) && all.indexOf(id) === index);
}

export function dashboardPlacementStyle(value: DashboardPlacement): CSSProperties {
  const geometry = {
    left: `calc(${(value.x / DASHBOARD_COLUMNS) * 100}% + 4px)`,
    top: `${value.y * DASHBOARD_ROW_HEIGHT + 4}px`,
    width: `calc(${(value.w / DASHBOARD_COLUMNS) * 100}% - 8px)`,
    height: `${value.h * DASHBOARD_ROW_HEIGHT - 8}px`,
  };
  return { ...geometry, '--dashboard-x': geometry.left, '--dashboard-y': geometry.top, '--dashboard-w': geometry.width, '--dashboard-h': geometry.height } as CSSProperties;
}

export function dashboardPlacementSize(value: DashboardPlacement): DashboardWidgetSize {
  if (value.w <= 3) return "small";
  if (value.w >= 9) return "large";
  return "normal";
}
