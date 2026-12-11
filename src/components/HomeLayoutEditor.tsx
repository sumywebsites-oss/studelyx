import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Clock3,
  CloudSun,
  Eye,
  EyeOff,
  Flame,
  GraduationCap,
  Grid3X3,
  Heart,
  History,
  LibraryBig,
  Layers,
  Maximize2,
  Magnet,
  MousePointer2,
  Move,
  PanelLeftClose,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
} from "lucide-react";
import { ControlMorphIcon } from './ControlMorphIcon';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ComponentType, type ReactNode, type RefObject, type PointerEvent as ReactPointerEvent } from "react";
import type {
  DashboardItemId,
  DashboardCanvasSettings,
  DashboardItemStyle,
  DashboardLayoutDocument,
  DashboardLayoutRevision,
  DashboardPlacement,
  DashboardSectionId,
  DashboardWidgetId,
  DashboardWidgetSize,
  Language,
} from "../types";
import { DASHBOARD_COLUMNS, DASHBOARD_ACTIVE_ITEMS, DASHBOARD_ACTIVE_SECTIONS, DASHBOARD_ITEM_IDS, DASHBOARD_MATERIAL_IDS, DASHBOARD_MIN_HEIGHT, DASHBOARD_ROW_HEIGHT, DASHBOARD_WIDGET_IDS, completeDashboardPlacements, dashboardHiddenSections, dashboardSectionOrder, dashboardPlacementSize, dashboardPlacementStyle } from "../services/dashboardLayout";
import { DASHBOARD_STYLE_PRESETS, dashboardItemVisualStyle, moveDashboardLayer, normalizeDashboardCanvas, normalizeDashboardItemStyle, resolveDashboardCanvas } from "../services/dashboardCanvas";
import { DashboardPage } from "../pages/DashboardPage";
import { DashboardCollectionPanel } from './DashboardCollectionPanel';
import { DashboardTemplates } from './DashboardTemplates';
import { DashboardBackgroundEditor } from './DashboardBackgroundEditor';
import { DashboardCardStyles } from './DashboardCardStyles';
import { DashboardGuides } from './DashboardGuides';
import { snapDashboardRect, type CanvasGuide, type GuideRect } from '../services/dashboardGuides';
import { MAX_CANVAS_DOCUMENT_LENGTH } from '../services/dashboardBackground';
import {DashboardBlockTemplates} from "./DashboardBlockTemplates";
import { dashboardBounds, dashboardCollectionFor, dashboardSurfaceItems, dashboardUnitLocked, dashboardUnitMembers, dashboardUnitMinimum, dashboardUnitMaximum, transformDashboardUnit, dissolveDashboardCollection } from '../services/dashboardCollections';
import { Modal } from "./Modal";
import "./HomeLayoutEditor.css";
import {CUSTOM_WIDGET_IDS,customWidgetVisible,isCustomWidget,safeWidgetUrl} from '../services/dashboardCustomWidgets';
import {observeDashboardViewport} from '../services/dashboardViewport';

const WIDGETS = DASHBOARD_WIDGET_IDS;
const SECTIONS = DASHBOARD_ACTIVE_SECTIONS;
const ALL_ITEMS = DASHBOARD_ITEM_IDS;
const MAX_ROWS = 18;

export type HomeLayoutValue = DashboardLayoutDocument;
export interface LayoutEditorController {save:()=>Promise<void>;discard:()=>void}

interface Props extends Omit<HomeLayoutValue, "placements"> {
  open: boolean;
  embedded?: boolean;
  showTitle?: boolean;
  language: Language;
  onClose: () => void;
  placements?: Partial<Record<DashboardItemId, DashboardPlacement>>;
  onSave: (value: HomeLayoutValue) => void | Promise<void>;
  profileId?: string;
  revisions?: DashboardLayoutRevision[];
  renderLibrary?: (current:HomeLayoutValue,onLoad:(value:HomeLayoutValue)=>void,disabled:boolean)=>ReactNode;
  navigationEditor?:ReactNode;
  externalDirty?:boolean;
  onDiscard?:()=>HomeLayoutValue|undefined;
  externalSaveBar?:boolean;
  motion?:{value:boolean;onChange:(value:boolean)=>void};
  controllerRef?:RefObject<LayoutEditorController|null>;
  onDirtyChange?:(value:boolean)=>void;
}

interface PointerAction {
  id: DashboardItemId;
  mode: "move" | "resize";
  startX: number;
  startY: number;
  placement: DashboardPlacement;
  placements: Record<DashboardItemId, DashboardPlacement>;
  members: DashboardItemId[];
  canvasWidth: number;
  zoom: number;
  pointerId: number;
  captureTarget: Element;
  anchors: GuideRect[];
  limits: GuideRect;
  minimum: {w:number;h:number};
  magnetic: boolean;
}

interface EditorSnapshot {
  widgetOrder: DashboardWidgetId[];
  sectionOrder: DashboardSectionId[];
  hiddenWidgets: DashboardWidgetId[];
  hiddenSections: DashboardSectionId[];
  placements: Record<DashboardItemId, DashboardPlacement>;
  canvas: DashboardCanvasSettings;
}

interface EditorCopy {
  title: string;
  editor: string;
  preview: string;
  elements: string;
  widgets: string;
  cards: string;
  hidden: string;
  inspector: string;
  position: string;
  size: string;
  hide: string;
  restore: string;
  reset: string;
  cancel: string;
  save: string;
  saving: string;
  saveError: string;
  hint: string;
  empty: string;
  snap: string;
  changed: string;
  undo: string;
  redo: string;
}

export function HomeLayoutEditor(props: Props) {
  const ru = props.language === "ru";
  const uk = props.language === "uk";
  const [widgetOrder, setWidgetOrder] = useState(props.widgetOrder);
  const [sectionOrder, setSectionOrder] = useState(props.sectionOrder);
  const [hiddenWidgets, setHiddenWidgets] = useState(props.hiddenWidgets);
  const [hiddenSections, setHiddenSections] = useState(props.hiddenSections);
  const [placements, setPlacements] = useState(() => editorPlacements(props));
  const [canvas, setCanvas] = useState(() => normalizeDashboardCanvas(props.canvas));
  const [recoveredDraft, setRecoveredDraft] = useState(() => readEditorDraft(props.profileId));
  const [draftError, setDraftError] = useState(false);
  const [zoomMode, setZoomMode] = useState<number | 'fit'>('fit');
  const [stageWidth, setStageWidth] = useState(600);
  // Use the actual Home content width, not the narrower settings/editor pane.
  const [canvasWidth, setCanvasWidth] = useState(900);
  const [previewHeight, setPreviewHeight] = useState(0);
  const zoom = zoomMode === 'fit' ? Math.max(.1, Math.min(1, stageWidth / canvasWidth)) : zoomMode;
  const [selected, setSelected] = useState<DashboardItemId | null>(null);
  const [styleTarget,setStyleTarget] = useState<'collection'|'member'>('collection');
  const [picked, setPicked] = useState<DashboardItemId[]>([]);
  const [preview, setPreview] = useState(false);
  const [mobileProperties, setMobileProperties] = useState(false);
  const [mobileElements, setMobileElements] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [magnetic, setMagnetic] = useState(() => { try { return localStorage.getItem('studelyx-editor-magnets') !== 'off'; } catch { return true; } });
  const [guides, setGuides] = useState<CanvasGuide[]>([]);
  const [saving, setSaving] = useState(false);
  const [navigationOpen,setNavigationOpen]=useState(false);
  const [saveError, setSaveError] = useState("");
  const savingRef = useRef(false);
  const draftToFlushRef = useRef<{ key: string; value: string } | null>(null);
  const [, setHistoryRevision] = useState(0);
  const canvasRef = useRef<HTMLDivElement>(null);
  const stageWrapRef = useRef<HTMLElement>(null);
  const pointerAction = useRef<PointerAction | null>(null);
  const historyRef = useRef<{ past: EditorSnapshot[]; future: EditorSnapshot[] }>({ past: [], future: [] });
  const wasOpenRef = useRef(props.open);

  const copy: EditorCopy = ru ? {
    title: "Редактор главного экрана", editor: "Редактор", preview: "Предпросмотр", elements: "Элементы", widgets: "Виджеты", cards: "Карточки", hidden: "Скрытые", inspector: "Параметры", position: "Положение", size: "Размер", hide: "Убрать с экрана", restore: "Добавить", reset: "Сбросить", cancel: "Отмена", save: "Сохранить", saving: "Сохранение…", saveError: "Не удалось сохранить главный экран. Ваши изменения остались в редакторе. Попробуйте ещё раз.", hint: "Выберите блок, затем перетащите его или потяните за угол.", empty: "Выберите элемент на холсте", snap: "Сетка", changed: "Есть несохранённые изменения", undo: "Отменить", redo: "Повторить",
  } : uk ? {
    title: "Редактор головного екрана", editor: "Редактор", preview: "Перегляд", elements: "Елементи", widgets: "Віджети", cards: "Картки", hidden: "Приховані", inspector: "Параметри", position: "Положення", size: "Розмір", hide: "Прибрати з екрана", restore: "Додати", reset: "Скинути", cancel: "Скасувати", save: "Зберегти", saving: "Збереження…", saveError: "Не вдалося зберегти головний екран. Ваші зміни залишилися в редакторі. Спробуйте ще раз.", hint: "Оберіть блок, потім перетягніть його або потягніть за кут.", empty: "Оберіть елемент на полотні", snap: "Сітка", changed: "Є незбережені зміни", undo: "Скасувати дію", redo: "Повторити дію",
  } : {
    title: "Home screen editor", editor: "Editor", preview: "Preview", elements: "Elements", widgets: "Widgets", cards: "Cards", hidden: "Hidden", inspector: "Properties", position: "Position", size: "Size", hide: "Remove from screen", restore: "Add", reset: "Reset", cancel: "Cancel", save: "Save", saving: "Saving…", saveError: "Could not save the Home screen. Your changes are still in the editor. Please try again.", hint: "Select a block, then drag it or pull its corner.", empty: "Select an item on the canvas", snap: "Grid", changed: "Unsaved changes", undo: "Undo", redo: "Redo",
  };

  const meta = useMemo(() => ({
    ...(Object.fromEntries(CUSTOM_WIDGET_IDS.map(id=>[id,[BookOpen,canvas.customWidgets?.find(w=>w.id===id)?.title||(ru?'Моя карточка':uk?'Моя картка':'My card')]])) as unknown as Pick<EditorMeta,typeof CUSTOM_WIDGET_IDS[number]>),
    date: [CalendarDays, ru ? "Дата" : uk ? "Дата" : "Date"],
    time: [Clock3, ru ? "Время" : uk ? "Час" : "Time"],
    weather: [CloudSun, ru ? "Погода" : uk ? "Погода" : "Weather"],
    streak: [Flame, ru ? "Серия" : uk ? "Серія" : "Streak"],
    lesson: [Clock3, ru ? "Следующий урок" : uk ? "Наступний урок" : "Next lesson"],
    continue: [BookOpen, ru ? "Продолжить чтение" : uk ? "Продовжити читання" : "Continue reading"],
    today: [CalendarDays, ru ? "Сегодняшние уроки" : uk ? "Сьогоднішні уроки" : "Today's lessons"],
    academic: [GraduationCap, ru ? "Учебный год" : uk ? "Навчальний рік" : "Academic year"],
    homework: [CheckCircle2, ru ? "Ближайшее задание" : uk ? "Найближче завдання" : "Next homework"],
    stats: [LibraryBig, ru ? "Мои материалы" : uk ? "Мої матеріали" : "My materials"],
    recent: [History, ru ? "Последние материалы" : uk ? "Останні матеріали" : "Recent materials"],
    favorites: [Heart, ru ? "Недавно сохранённое" : uk ? "Нещодавно збережене" : "Recently saved"],
  } as EditorMeta), [ru, uk,canvas.customWidgets]);
  function labelCustom(){return ru?'Моя карточка':uk?'Моя картка':'My card'}

  useEffect(() => {
    if (!props.open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    setWidgetOrder(props.widgetOrder);
    setSectionOrder(props.sectionOrder);
    setHiddenWidgets(props.hiddenWidgets);
    setHiddenSections(props.hiddenSections);
    setPlacements(editorPlacements({ widgetOrder: props.widgetOrder, sectionOrder: props.sectionOrder, hiddenWidgets: props.hiddenWidgets, hiddenSections: props.hiddenSections, placements: props.placements, canvas: props.canvas }));
    setCanvas(normalizeDashboardCanvas(props.canvas));
    setRecoveredDraft(readEditorDraft(props.profileId));
    setSelected(null);
    setPicked([]);
    setPreview(false);
    setSaveError("");
    historyRef.current = { past: [], future: [] };
    setHistoryRevision((value) => value + 1);
  }, [props.open, props.widgetOrder, props.sectionOrder, props.hiddenWidgets, props.hiddenSections, props.placements, props.canvas, props.profileId]);

  useEffect(() => {
    const stage = stageWrapRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(() => {
      const style = getComputedStyle(stage);
      const width = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      // Hidden tabs/panels must not replace the last useful canvas scale with zero.
      if (width > 0) setStageWidth(width);
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [props.open]);

  useEffect(() => observeDashboardViewport(width => setCanvasWidth(Math.max(preview ? 1 : 721, width))), [preview]);
  useLayoutEffect(() => {
    if (!preview) return;
    const layout = canvasRef.current?.querySelector<HTMLElement>('.dashboard-freeform-layout');
    if (!layout) return;
    const measure = () => setPreviewHeight(layout.offsetHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(layout);
    measure();
    return () => observer.disconnect();
  }, [preview]);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const action = pointerAction.current;
      if (!action || event.pointerId !== action.pointerId) return;
      const columnWidth = Math.max(1, action.canvasWidth / DASHBOARD_COLUMNS);
      const rawX = (event.clientX - action.startX) / columnWidth;
      const rawY = (event.clientY - action.startY) / (DASHBOARD_ROW_HEIGHT * action.zoom);
      const original = action.placement, width = action.canvasWidth / action.zoom;
      const proposed = action.mode === 'move' ? {x:original.x+rawX,y:original.y+rawY} : {w:original.w+rawX,h:original.h+rawY};
      const changed = transformDashboardUnit(action.id,action.members,action.placements,canvas,proposed);
      const geometry = dashboardBounds(action.members,changed), rect = guideRect(geometry,width);
      const aligned = magnetic && action.magnetic && !event.altKey ? snapDashboardRect({rect,others:action.anchors,bounds:action.limits,mode:action.mode,threshold:7/action.zoom,minimum:action.minimum}) : {rect,guides:[],snapped:{x:false,y:false}};
      const dx = snapToGrid && !event.altKey ? Math.round(rawX) : rawX;
      const dy = snapToGrid && !event.altKey ? Math.round(rawY) : rawY;
      const maxRows = Math.max(MAX_ROWS,original.y+original.h);
      const target = action.mode === 'move' ? {
        x:aligned.snapped.x?(aligned.rect.x-4)/(width/DASHBOARD_COLUMNS):clamp(original.x+dx,0,DASHBOARD_COLUMNS-original.w),
        y:aligned.snapped.y?(aligned.rect.y-4)/DASHBOARD_ROW_HEIGHT:clamp(original.y+dy,0,maxRows-original.h),
      } : {
        w:aligned.snapped.x?(aligned.rect.w+8)/(width/DASHBOARD_COLUMNS):clamp(original.w+dx,2,DASHBOARD_COLUMNS-original.x),
        h:aligned.snapped.y?(aligned.rect.h+8)/DASHBOARD_ROW_HEIGHT:clamp(original.h+dy,1,maxRows-original.y),
      };
      setGuides(aligned.guides);
      setPlacements(completeDashboardPlacements({...action.placements,...transformDashboardUnit(action.id,action.members,action.placements,canvas,target)}));
    };
    const onUp = (event: PointerEvent) => {
      const action = pointerAction.current;
      if (!action || action.pointerId !== event.pointerId) return;
      if (action.captureTarget.hasPointerCapture(action.pointerId)) action.captureTarget.releasePointerCapture(action.pointerId);
      pointerAction.current = null;
      setGuides([]);
      const visible = [...widgetOrder, ...dashboardSectionOrder(sectionOrder)].filter((id) => !hiddenWidgets.includes(id as DashboardWidgetId) && !dashboardHiddenSections(hiddenSections).includes(id as DashboardSectionId) && !canvas.headerWidgets?.includes(id as DashboardWidgetId));
      setPlacements((current) => event.type === 'pointercancel' ? action.placements : { ...current, ...resolveDashboardCanvas(visible, current, canvas) });
      document.body.classList.remove("dashboard-layout-dragging");
      window.dispatchEvent(new CustomEvent("studelyx:sound", { detail: { tone: "drop" } }));
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    const cancel = (event: KeyboardEvent) => {
      if(event.key!=='Escape'||!pointerAction.current)return;
      event.preventDefault();event.stopImmediatePropagation();
      const action=pointerAction.current;pointerAction.current=null;
      if(action.captureTarget.hasPointerCapture(action.pointerId))action.captureTarget.releasePointerCapture(action.pointerId);
      setPlacements(action.placements);setGuides([]);document.body.classList.remove('dashboard-layout-dragging');
    };
    window.addEventListener('keydown',cancel,true);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener('keydown',cancel,true);
    };
  }, [hiddenSections, hiddenWidgets, sectionOrder, snapToGrid, widgetOrder, canvas, magnetic]);

  useEffect(() => () => {
    const action = pointerAction.current;
    if (action?.captureTarget.hasPointerCapture(action.pointerId)) action.captureTarget.releasePointerCapture(action.pointerId);
    pointerAction.current = null;
    document.body.classList.remove('dashboard-layout-dragging');
  }, []);

  const hidden = new Set<DashboardItemId>([...hiddenWidgets, ...dashboardHiddenSections(hiddenSections)]);
  const visibleItems = [...widgetOrder, ...dashboardSectionOrder(sectionOrder)].filter((id) => customWidgetVisible(id,canvas.customWidgets) && !hidden.has(id) && !canvas.headerWidgets?.includes(id as DashboardWidgetId));
  const surfaceItems = dashboardSurfaceItems(visibleItems, canvas);
  const selectedCollection = selected ? dashboardCollectionFor(canvas, selected) : undefined;
  const collectionAppearance = selectedCollection && selectedCollection.kind!=='group' && styleTarget==='collection';
  // Inspect a member without changing the saved first card or runtime selection.
  const previewCanvas = !preview && styleTarget === 'member' && selectedCollection && selected
    ? {...canvas, collections: canvas.collections?.map(group => group.id === selectedCollection.id ? {...group, activeItem: selected} : group)}
    : canvas;
  const selectedMembers = selected ? dashboardUnitMembers(selected, visibleItems, canvas) : [];
  const selectedGeometry = selected ? dashboardBounds(selectedMembers.length ? selectedMembers : [selected], placements) : undefined;
  const canvasRows = Math.max(12, ...visibleItems.map((id) => placements[id].y + placements[id].h + 1));
  const initialSnapshot = JSON.stringify({ widgetOrder: props.widgetOrder, sectionOrder: props.sectionOrder, hiddenWidgets: props.hiddenWidgets, hiddenSections: props.hiddenSections, placements: editorPlacements(props), canvas: normalizeDashboardCanvas(props.canvas) });
  const currentSnapshot = JSON.stringify({ widgetOrder, sectionOrder, hiddenWidgets, hiddenSections, placements, canvas });
  const dirty = currentSnapshot !== initialSnapshot || !!props.externalDirty;
  const layoutDirty=currentSnapshot!==initialSnapshot;
  const onDirtyChange=props.onDirtyChange;
  useEffect(()=>{onDirtyChange?.(layoutDirty)},[layoutDirty,onDirtyChange]);
  draftToFlushRef.current = dirty && props.profileId ? { key: editorDraftKey(props.profileId), value: currentSnapshot } : null;

  useEffect(() => {
    const flush = () => {
      const draft = draftToFlushRef.current;
      if (draft) { try { localStorage.setItem(draft.key, draft.value); } catch { /* Explicit Apply remains available if local storage is full. */ } }
    };
    window.addEventListener('pagehide', flush);
    return () => { window.removeEventListener('pagehide', flush); flush(); };
  }, []);

  useEffect(() => {
    if (!props.open || !props.profileId || !dirty || saving) return;
    const timer = window.setTimeout(() => {
      try { localStorage.setItem(editorDraftKey(props.profileId!), currentSnapshot); setDraftError(false); }
      catch { setDraftError(true); }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [currentSnapshot, dirty, props.open, props.profileId, saving]);

  const snapshot = (): EditorSnapshot => ({ widgetOrder: [...widgetOrder], sectionOrder: [...sectionOrder], hiddenWidgets: [...hiddenWidgets], hiddenSections: [...hiddenSections], placements: Object.fromEntries(ALL_ITEMS.map((id) => [id, { ...placements[id] }])) as Record<DashboardItemId, DashboardPlacement>, canvas: normalizeDashboardCanvas(canvas) });
  const restoreSnapshot = (value: EditorSnapshot) => {
    setWidgetOrder(value.widgetOrder); setSectionOrder(value.sectionOrder); setHiddenWidgets(value.hiddenWidgets); setHiddenSections(value.hiddenSections); setPlacements(editorPlacements(value)); setCanvas(normalizeDashboardCanvas(value.canvas));
    setSelected((current) => current && customWidgetVisible(current,value.canvas.customWidgets) && ![...value.hiddenWidgets, ...value.hiddenSections].includes(current) ? current : null);
    setPicked([]);
  };
  const checkpoint = () => {
    historyRef.current.past.push(snapshot());
    if (historyRef.current.past.length > 40) historyRef.current.past.shift();
    historyRef.current.future = [];
    setHistoryRevision((value) => value + 1);
  };
  const undo = () => {
    const previous = historyRef.current.past.pop();
    if (!previous) return;
    historyRef.current.future.unshift(snapshot());
    restoreSnapshot(previous);
    setHistoryRevision((value) => value + 1);
  };
  const redo = () => {
    const next = historyRef.current.future.shift();
    if (!next) return;
    historyRef.current.past.push(snapshot());
    restoreSnapshot(next);
    setHistoryRevision((value) => value + 1);
  };

  const startPointerAction = (event: ReactPointerEvent, id: DashboardItemId, mode: "move" | "resize") => {
    if (savingRef.current || preview || event.button !== 0 || !canvasRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.ctrlKey || event.metaKey) { setPicked(current => current.includes(id) ? current.filter(item => item !== id) : [...current,id]); setSelected(id); return; }
    if (dashboardUnitLocked(id, canvas)) { setSelected(id); return; }
    checkpoint();
    setPicked([]);
    setSelected(id);
    event.currentTarget.setPointerCapture(event.pointerId);
    const members = dashboardUnitMembers(id, visibleItems, canvas);
    const width=canvasRef.current.getBoundingClientRect().width/zoom, box=dashboardBounds(members,placements), minimum=dashboardUnitMinimum(id,visibleItems,placements,canvas);
    const seen=new Set<DashboardItemId>(),anchors:GuideRect[]=[];
    for(const other of surfaceItems){
      if(members.includes(other)||seen.has(other))continue;
      const unit=dashboardUnitMembers(other,visibleItems,canvas);unit.forEach(item=>seen.add(item));
      if(canvas.mode==='free'&&(dashboardCollectionFor(canvas,other)?.style?.rotation||unit.some(item=>canvas.styles[item]?.rotation)))continue;
      anchors.push(guideRect(dashboardBounds(unit,placements),width));
    }
    setGuides([]);
    pointerAction.current = { id, mode, startX: event.clientX, startY: event.clientY, placement: box, placements: completeDashboardPlacements(placements), members, canvasWidth: width*zoom, zoom, pointerId: event.pointerId, captureTarget: event.currentTarget, anchors, limits:{x:4,y:4,w:width-8,h:canvasRows*DASHBOARD_ROW_HEIGHT-8},minimum:{w:minimum.w*width/DASHBOARD_COLUMNS-8,h:minimum.h*DASHBOARD_ROW_HEIGHT-8},magnetic:canvas.mode!=='free'||!(dashboardCollectionFor(canvas,id)?.style?.rotation||members.some(item=>canvas.styles[item]?.rotation)) };
    document.body.classList.add("dashboard-layout-dragging");
    window.dispatchEvent(new CustomEvent("studelyx:sound", { detail: { tone: "move" } }));
  };
  const hide = (id: DashboardItemId) => {
    checkpoint();
    const members = dashboardCollectionFor(canvas,id)?.items ?? [id];
    setHiddenWidgets(current=>[...new Set([...current,...members.filter(item=>WIDGETS.includes(item as DashboardWidgetId)) as DashboardWidgetId[]])]);
    setHiddenSections(current=>[...new Set([...current,...members.filter(item=>!WIDGETS.includes(item as DashboardWidgetId)).flatMap(item=>item==='stats'?DASHBOARD_MATERIAL_IDS:[item as DashboardSectionId])])]);
    setSelected(null);setPicked([]);
  };
  const restore = (id: DashboardItemId) => {
    checkpoint();
    const members = dashboardCollectionFor(canvas,id)?.items ?? [id];
    setHiddenWidgets(current=>current.filter(item=>!members.includes(item)));
    setHiddenSections(current=>current.filter(item=>!members.includes(item)&&!(members.includes('stats')&&DASHBOARD_MATERIAL_IDS.includes(item))));
    setPlacements(current => ({ ...current, ...resolveDashboardCanvas([...new Set([...visibleItems, ...members])], current, canvas) }));
    setSelected(id);
  };
  const updateSelected = (change: Partial<DashboardPlacement>) => {
    if (!selected || dashboardUnitLocked(selected,canvas)) return;
    checkpoint();
    setPlacements((current) => {
      const changed = completeDashboardPlacements(transformDashboardUnit(selected,visibleItems,current,canvas,change));
      return { ...changed, ...resolveDashboardCanvas(visibleItems, changed, canvas) };
    });
  };
  const addCustomWidget=()=>{
    const id=CUSTOM_WIDGET_IDS.find(key=>!canvas.customWidgets?.some(w=>w.id===key));if(!id)return;checkpoint();
    setCanvas(c=>({...c,customWidgets:[...(c.customWidgets??[]),{id,title:labelCustom(),text:'',url:''}]}));
    setSectionOrder(order=>[...new Set([...order,id])]);setHiddenSections(h=>h.filter(x=>x!==id));
    setPlacements(p=>({...p,[id]:{x:0,y:Math.max(0,...visibleItems.map(key=>p[key].y+p[key].h)),w:6,h:3}}));setSelected(id);setMobileProperties(true);setMobileElements(false);
  };
  const editCustomWidget=(change:Partial<{title:string;text:string;url:string}>)=>{checkpoint();setCanvas(c=>({...c,customWidgets:c.customWidgets?.map(w=>w.id===selected?{...w,...change}:w)}))};
  const removeCustomWidget = () => {
    if (!selected || !isCustomWidget(selected) || !confirm(label('Удалить свою карточку с её текстом и ссылкой? До сохранения действие можно отменить.', 'Видалити свою картку з її текстом і посиланням? До збереження дію можна скасувати.', 'Delete this custom card, including its text and link? You can undo before saving.'))) return;
    checkpoint();
    const id = selected, group = dashboardCollectionFor(canvas, id);
    const base = group?.items.length === 2 ? dissolveDashboardCollection(canvas, placements, group.id) : {canvas, placements};
    const styles = {...base.canvas.styles}; delete styles[id];
    setCanvas(normalizeDashboardCanvas({...base.canvas, styles, customWidgets: base.canvas.customWidgets?.filter(w => w.id !== id), collections: base.canvas.collections?.map(c => ({...c, items: c.items.filter(item => item !== id)}))}));
    setPlacements(completeDashboardPlacements(base.placements));
    setSectionOrder(order => order.filter(item => item !== id));
    setHiddenSections(items => items.filter(item => item !== id));
    setSelected(null); setPicked([]);
  };
  const reset = () => {
    checkpoint();
    setWidgetOrder(WIDGETS);
    setSectionOrder(SECTIONS);
    setHiddenWidgets([]);
    setHiddenSections([]);
    setPlacements(completeDashboardPlacements());
    setCanvas(normalizeDashboardCanvas());
    setPicked([]);
    setSelected(null);
  };
  const discard = () => {
    if (savingRef.current) return;
    const original=props.onDiscard?.()??props;
    setSaveError("");
    setWidgetOrder(original.widgetOrder);
    setSectionOrder(original.sectionOrder);
    setHiddenWidgets(original.hiddenWidgets);
    setHiddenSections(original.hiddenSections);
    setPlacements(editorPlacements(original));
    setCanvas(normalizeDashboardCanvas(original.canvas));
    setPicked([]);
    clearDraft();
    setSelected(null);
    setPreview(false);
    historyRef.current = { past: [], future: [] };
    setHistoryRevision((value) => value + 1);
    if (!props.embedded) props.onClose();
  };
  const widgetSizes = Object.fromEntries(WIDGETS.map((id) => [id, dashboardPlacementSize(placements[id])])) as Partial<Record<DashboardWidgetId, DashboardWidgetSize>>;
  const sectionSizes = Object.fromEntries(SECTIONS.map((id) => [id, dashboardPlacementSize(placements[id])])) as Partial<Record<DashboardSectionId, DashboardWidgetSize>>;
  const label = (r: string, u: string, e: string) => ru ? r : uk ? u : e;
  const clearDraft = () => {
    draftToFlushRef.current = null;
    try { if (props.profileId) localStorage.removeItem(editorDraftKey(props.profileId)); setRecoveredDraft(null); setDraftError(false); }
    catch { setDraftError(true); }
  };
  const selectElement=(id:DashboardItemId)=>{setSelected(id);setStyleTarget('member');setMobileElements(false);setMobileProperties(true)};
  const selectCollection=(id:DashboardItemId)=>{setSelected(id);setStyleTarget('collection')};
  const changeMode = (mode: DashboardCanvasSettings['mode']) => {
    checkpoint();
    const next = { ...canvas, mode };
    setCanvas(next);
    setSnapToGrid(mode === 'grid');
    setPlacements(current => ({ ...current, ...resolveDashboardCanvas(visibleItems, current, next) }));
  };
  const changeStyle = (id: DashboardItemId, change: DashboardItemStyle) => {
    checkpoint();
    setCanvas(current => ({ ...current, styles: { ...current.styles, [id]: normalizeDashboardItemStyle({ ...current.styles[id], ...change }) } }));
  };
  const changeAppearance = (id:DashboardItemId, change:DashboardItemStyle) => {
    if(!collectionAppearance||!selectedCollection){changeStyle(id,change);return}
    checkpoint();setCanvas(c=>({...c,styles:{...c.styles,...Object.fromEntries(selectedCollection.items.map(member=>[member,{...c.styles[member],...('locked' in change?{locked:change.locked}:{}),...('detail' in change?{detail:change.detail}:{})}]))},collections:c.collections?.map(group=>group.id===selectedCollection.id?{...group,style:normalizeDashboardItemStyle({...(!group.style&&group.background?{background:group.background.color,backgroundOpacity:group.background.opacity}:{}),...group.style,...change})}:group)}));
  };
  const changeLayer = (id: DashboardItemId, direction: 'front' | 'back' | 'up' | 'down') => {
    checkpoint();
    setCanvas(current => moveDashboardLayer(current, id, direction));
  };
  const changeCollection = (nextCanvas: DashboardCanvasSettings, nextPlacements: Partial<Record<DashboardItemId,DashboardPlacement>>) => {
    checkpoint();const normalized=normalizeDashboardCanvas(nextCanvas);setCanvas(normalized);
    setPlacements({...completeDashboardPlacements(nextPlacements),...resolveDashboardCanvas(visibleItems,nextPlacements,normalized)});
  };
  const loadRevision = (layout: DashboardLayoutDocument) => {
    checkpoint();
    restoreSnapshot({ widgetOrder: layout.widgetOrder, sectionOrder: layout.sectionOrder, hiddenWidgets: layout.hiddenWidgets, hiddenSections: layout.hiddenSections, placements: completeDashboardPlacements(layout.placements), canvas: normalizeDashboardCanvas(layout.canvas) });
  };

  const save = async () => {
    if (savingRef.current || !dirty) return;
    if(canvas.customWidgets?.some(w=>w.url.trim()&&!safeWidgetUrl(w.url))){setSaveError(label('Исправь ссылку своей карточки: нужен полный адрес https:// или http://','Виправ посилання своєї картки: потрібна повна адреса https:// або http://','Fix the custom card URL: use https:// or http://'));return}
    savingRef.current = true;
    setSaving(true);
    setSaveError("");
    try {
      const savedCanvas = normalizeDashboardCanvas(canvas);
      const normalized = { ...placements, ...resolveDashboardCanvas(visibleItems, placements, savedCanvas) };
      await props.onSave({ widgetOrder, hiddenWidgets, widgetSizes, sectionOrder, hiddenSections, sectionSizes, placements: normalized, canvas: savedCanvas });
      setCanvas(savedCanvas);
      setPlacements(normalized);
      clearDraft();
      historyRef.current = { past: [], future: [] };
      setHistoryRevision((value) => value + 1);
      if (!props.embedded) props.onClose();
    } catch {
      setSaveError(copy.saveError);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  useLayoutEffect(()=>{
    const ref=props.controllerRef;if(!ref)return;
    const controller={save,discard};ref.current=controller;
    return()=>{if(ref.current===controller)ref.current=null};
  });
  const content = <div className={`home-studio${preview ? " is-preview" : ""}${props.embedded ? " is-embedded" : ""}`} style={{'--home-editor-ui-scale': 1 / zoom} as CSSProperties} data-mobile-properties={mobileProperties && !preview} data-mobile-elements={mobileElements && !preview} aria-busy={saving} onKeyDown={event => {
    if (saving || preview || !(event.ctrlKey || event.metaKey) || (event.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')) return;
    if (event.key.toLowerCase() === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); }
    else if (event.key.toLowerCase() === 'y') { event.preventDefault(); redo(); }
  }}>
      <header className="home-studio-toolbar" inert={saving}>
        <div className="home-toolbar-group home-toolbar-design" aria-label={label('Оформление холста','Оформлення полотна','Canvas design')}>
        {props.renderLibrary?props.renderLibrary({widgetOrder,hiddenWidgets,widgetSizes,sectionOrder,hiddenSections,sectionSizes,placements,canvas},loadRevision,saving):<DashboardTemplates profileId={props.profileId} language={props.language} current={{widgetOrder,hiddenWidgets,widgetSizes,sectionOrder,hiddenSections,sectionSizes,placements,canvas}} onLoad={loadRevision} disabled={saving}/>}
        <DashboardBackgroundEditor key={props.profileId} profileId={props.profileId} value={canvas.background} language={props.language} disabled={saving} onChange={background=>{if(JSON.stringify(background)===JSON.stringify(canvas.background))return;checkpoint();setCanvas(current=>({...current,background}));}}/>
        <DashboardCardStyles key={'cards-'+props.profileId} value={canvas.cards} language={props.language} disabled={saving} profileId={props.profileId} motion={props.motion} onChange={cards=>{if(JSON.stringify(cards)===JSON.stringify(canvas.cards))return;checkpoint();setCanvas(current=>({...current,cards}));}}/>
        {props.navigationEditor&&<button type="button" className="home-studio-snap canvas-menu-trigger" aria-haspopup="dialog" onClick={()=>setNavigationOpen(true)}><PanelLeftClose size={16}/>{label('Меню','Меню','Menu')}</button>}
        </div>
        <div className="home-toolbar-group home-toolbar-content">
        <button type="button" className="home-studio-snap" disabled={(canvas.customWidgets?.length??0)>=6} onClick={addCustomWidget}><Plus size={15}/>{label('Своя карточка','Своя картка','Custom card')}</button>
        <button type="button" className="home-studio-snap" onClick={()=>{const el=stageWrapRef.current?.querySelector('details');if(el){el.open=true;el.scrollIntoView({block:'nearest'})}}}>{label('Шапка и виджеты','Шапка й віджети','Header and widgets')}</button>
        </div>
        <div className="home-toolbar-group home-toolbar-view">
        <div className="home-editor-view-switch"><button type="button" className={!preview ? "active" : ""} onClick={() => setPreview(false)}><MousePointer2 size={15} />{copy.editor}</button><button type="button" className={preview ? "active" : ""} onClick={() => { setSelected(null); setPreview(true); }}><Eye size={15} />{copy.preview}</button></div>
        <button type="button" className={`home-studio-snap${snapToGrid ? " active" : ""}`} aria-pressed={snapToGrid} onClick={() => setSnapToGrid((value) => !value)}><ControlMorphIcon kind="grid" active={snapToGrid} size={15} reduced={props.motion?.value} />{copy.snap}</button>
        <button type="button" className={`home-studio-snap${magnetic ? ' active' : ''}`} aria-pressed={magnetic} title={label('Края, центры, размеры и равные промежутки. Alt — без привязки. Поворот блока отключает его направляющие.','Краї, центри, розміри й рівні проміжки. Alt — без прив’язки. Поворот блока вимикає його напрямні.','Edges, centres, sizes and equal spacing. Alt bypasses snapping. Rotated blocks do not use guides.')} onClick={()=>setMagnetic(value=>{try{localStorage.setItem('studelyx-editor-magnets',value?'off':'on')}catch{/* Session setting still works. */}return !value})}><Magnet size={15}/>{label('Магниты','Магніти','Magnets')}</button>
        <select className="home-studio-mode" aria-label={label('Режим размещения', 'Режим розміщення', 'Placement mode')} value={canvas.mode} onChange={event => changeMode(event.target.value as DashboardCanvasSettings['mode'])}><option value="grid">{label('Без наложений', 'Без накладань', 'No overlap')}</option><option value="free">{label('Свободно · слои', 'Вільно · шари', 'Free · layers')}</option></select>
        <select className="home-studio-zoom" aria-label={label('Масштаб холста', 'Масштаб полотна', 'Canvas zoom')} value={zoomMode} onChange={event => setZoomMode(event.target.value === 'fit' ? 'fit' : Number(event.target.value))}><option value="fit">{label('По ширине', 'За шириною', 'Fit width')} · {Math.round(Math.min(1, stageWidth / canvasWidth) * 100)}%</option>{[.25, .5, .75, 1, 1.25, 1.5].map(value => <option key={value} value={value}>{value * 100}%</option>)}</select>
        {!preview && <><button type="button" className="home-studio-mobile-elements" aria-pressed={mobileElements} onClick={() => {setMobileElements(value => !value);setMobileProperties(false);}}><ControlMorphIcon kind="layers" active={mobileElements} size={15} reduced={props.motion?.value}/>{mobileElements ? label('К холсту', 'До полотна', 'Canvas') : copy.elements}</button><button type="button" className="home-studio-mobile-properties" aria-pressed={mobileProperties} onClick={() => {setMobileProperties(value => !value);setMobileElements(false);}}><ControlMorphIcon kind="properties" active={mobileProperties} size={15} reduced={props.motion?.value}/>{mobileProperties ? label('К холсту', 'До полотна', 'Canvas') : label('Свойства и группы', 'Властивості та групи', 'Properties and groups')}</button></>}
        </div>
      </header>
      {props.navigationEditor&&<Modal open={navigationOpen} title={label('Меню на холсте','Меню на полотні','Canvas menu')} className="canvas-navigation-dialog" onClose={()=>setNavigationOpen(false)}><p className="canvas-navigation-hint">{label('Выбери пункт на макете, затем настрой его справа. Меню сохранится вместе с холстом.','Обери пункт на макеті, потім налаштуй його праворуч. Меню збережеться разом із полотном.','Select a menu item, then edit it in the inspector. Save the canvas to save the menu.')}</p>{props.navigationEditor}<footer className="design-library-footer"><button type="button" className="primary-button" onClick={()=>setNavigationOpen(false)}>{label('К холсту','До полотна','Back to canvas')}</button></footer></Modal>}
      {(recoveredDraft || draftError) && <div className="home-studio-draft-notice" role="status">
        <span>{draftError ? label('Черновик не удалось записать. Сохраните макет перед выходом.', 'Не вдалося записати чернетку. Збережіть макет перед виходом.', 'Draft could not be stored. Save the layout before leaving.') : label('Найден локальный черновик. Он ещё не применён к главной.', 'Знайдено локальну чернетку. Її ще не застосовано до головної.', 'A local draft was found. It has not been applied to Home.')}</span>
        {recoveredDraft && <><button type="button" disabled={saving} onClick={() => { checkpoint(); restoreSnapshot(recoveredDraft); setRecoveredDraft(null); }}>{label('Восстановить черновик', 'Відновити чернетку', 'Restore draft')}</button><button type="button" disabled={saving} onClick={clearDraft}>{label('Убрать черновик', 'Прибрати чернетку', 'Dismiss draft')}</button></>}
      </div>}
      <div className="home-studio-workspace" inert={saving}>
        {!preview && <aside className="home-studio-elements"><h3>{copy.elements}</h3><ElementGroup title={copy.widgets} items={WIDGETS} hidden={hidden} selected={selected} meta={meta} onSelect={selectElement} onRestore={restore} /><ElementGroup title={copy.cards} items={SECTIONS.filter(id=>customWidgetVisible(id,canvas.customWidgets))} hidden={hidden} selected={selected} meta={meta} onSelect={selectElement} onRestore={restore} />
          <small>{label('До 6 карточек: текст и ссылка','До 6 карток: текст і посилання','Up to 6 cards: text and link')}</small><div className="home-studio-layers"><h3><Layers size={14} />{label('Слои · сверху вниз', 'Шари · згори вниз', 'Layers · top first')}</h3>{[...canvas.layerOrder].reverse().filter(id => visibleItems.includes(id)).map(id => <div key={id} className={selected === id ? 'selected' : ''}>
            <button type="button" onClick={() => selectElement(id)}>{meta[id][1]}</button>
            <button type="button" aria-label={`${label('Поднять', 'Підняти', 'Raise')} ${meta[id][1]}`} onClick={() => changeLayer(id, 'up')}><ChevronUp size={13} /></button>
            <button type="button" aria-label={`${label('Опустить', 'Опустити', 'Lower')} ${meta[id][1]}`} onClick={() => changeLayer(id, 'down')}><ChevronDown size={13} /></button>
            <button type="button" aria-pressed={Boolean(canvas.styles[id]?.locked)} aria-label={`${label('Закрепить', 'Закріпити', 'Lock')} ${meta[id][1]}`} onClick={() => changeStyle(id, { locked: !canvas.styles[id]?.locked })}><ControlMorphIcon kind="lock" active={Boolean(canvas.styles[id]?.locked)} size={13} reduced={props.motion?.value} /></button>
          </div>)}</div>
        </aside>}
        <main className="home-studio-stage-wrap" ref={stageWrapRef} title={copy.hint} onPointerDown={(event) => event.target === event.currentTarget && setSelected(null)}>
          <details className="home-studio-header-dock" open={preview || undefined}>
            <summary>{label('Шапка и виджеты', 'Шапка й віджети', 'Header and widgets')}<ChevronDown size={15}/></summary>
            <p>{label('Выберите виджеты для шапки. Их прежние позиции на холсте сохранятся.', 'Оберіть віджети для шапки. Їхні попередні позиції на полотні збережуться.', 'Choose header widgets. Their canvas positions are kept for returning.')}</p>
            {!preview && <div className="home-studio-dock-options">{WIDGETS.map(id => <button type="button" key={id} disabled={!!dashboardCollectionFor(canvas,id)} title={dashboardCollectionFor(canvas,id)?label('Сначала разберите объединение','Спочатку розберіть об’єднання','Dissolve the collection first'):undefined} aria-pressed={canvas.headerWidgets?.includes(id)??false} onClick={() => { checkpoint(); setCanvas(c => ({...c,headerWidgets:c.headerWidgets?.includes(id)?c.headerWidgets.filter(w=>w!==id):[...(c.headerWidgets??[]),id]})); setHiddenWidgets(h=>h.filter(w=>w!==id)); setSelected(null); }}>{meta[id][1]}</button>)}</div>}
            {!preview&&<div className="home-header-order">{(canvas.headerWidgets??[]).map((id,index)=><div key={id}><button type="button" onClick={()=>selectElement(id)}>{meta[id][1]}</button>{[-1,1].map(delta=><button type="button" key={delta} disabled={index+delta<0||index+delta>=(canvas.headerWidgets?.length??0)} aria-label={`${delta<0?label('Левее','Лівіше','Earlier'):label('Правее','Правіше','Later')}: ${meta[id][1]}`} onClick={()=>{checkpoint();const ids=[...(canvas.headerWidgets??[])];[ids[index],ids[index+delta]]=[ids[index+delta],ids[index]];setCanvas(c=>({...c,headerWidgets:ids}))}}>{delta<0?'←':'→'}</button>)}</div>)}</div>}<div inert><DashboardPage embeddedPreview headerOnly layoutOverride={{ widgetOrder, sectionOrder, hiddenWidgets, hiddenSections, widgetSizes, sectionSizes, placements, canvas }}/></div>
          </details>
          <div className="home-studio-stage-frame" style={{ width: `${canvasWidth * zoom}px`, height: `${Math.max(canvasRows * DASHBOARD_ROW_HEIGHT, preview ? previewHeight : 0) * zoom}px` }}><div className="home-studio-stage" ref={canvasRef} data-canvas-mode={canvas.mode} style={{ width: `${canvasWidth}px`, height: `${Math.max(canvasRows * DASHBOARD_ROW_HEIGHT, preview ? previewHeight : 0)}px`, transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
            <div className={preview ? 'home-studio-live-preview' : 'home-studio-live-content'} inert><DashboardPage embeddedPreview editingCanvas={!preview} layoutOverride={{ widgetOrder, sectionOrder, hiddenWidgets, hiddenSections, widgetSizes, sectionSizes, placements, canvas: previewCanvas }} /></div>
            {!preview && selectedCollection?.kind==='group' && selectedMembers.some(id=>visibleItems.includes(id)) && <div className="home-studio-group-outline" style={dashboardPlacementStyle(dashboardBounds(selectedMembers,placements))}><span>{selectedCollection.name}</span></div>}
            {!preview && surfaceItems.map((id) => {
              const placement = placements[id];
              const [, title] = meta[id];
              const collection = dashboardCollectionFor(canvas,id), isSelected = selected===id || Boolean(collection && selected && collection.items.includes(selected));
              return <article className={`home-studio-item home-studio-item-overlay${isSelected ? " selected" : ""}${dashboardUnitLocked(id,canvas) ? " is-locked" : ""}${picked.includes(id)?' is-multi-selected':''}`} aria-label={title} data-item-id={id} style={{ ...dashboardPlacementStyle(placement), ...dashboardItemVisualStyle(id, canvas,collection?.kind!=='group'?collection?.style:undefined) }} tabIndex={0} onKeyDown={(event) => {
                if (dashboardUnitLocked(id,canvas) || event.target !== event.currentTarget) return;
                if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
                event.preventDefault(); checkpoint();
                const horizontal = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
                const vertical = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
                setPlacements((current) => {
                  const placement = dashboardBounds(dashboardUnitMembers(id,visibleItems,canvas),current);
                  const next = event.shiftKey
                    ? {
                        ...placement,
                        w: Math.max(2, Math.min(DASHBOARD_COLUMNS - placement.x, placement.w + horizontal)),
                        h: Math.max(DASHBOARD_MIN_HEIGHT[id], Math.min(Math.max(MAX_ROWS, placement.y + placement.h) - placement.y, placement.h + vertical)),
                      }
                    : { ...placement, x: placement.x + horizontal, y: placement.y + vertical };
                  const changed = completeDashboardPlacements(transformDashboardUnit(id,visibleItems,current,canvas,next));
                  return { ...changed, ...resolveDashboardCanvas(visibleItems, changed, canvas) };
                });
              }} onPointerDown={(event) => startPointerAction(event, id, "move")} onClick={(event) => { event.stopPropagation(); selectCollection(id); }} key={id}>
                {!preview && isSelected && <><button type="button" className="home-studio-hide" title={copy.hide} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); hide(id); }}><EyeOff size={15} /></button>{!dashboardUnitLocked(id,canvas) && <button type="button" className="home-studio-resize" aria-label={copy.size} onPointerDown={(event) => startPointerAction(event, id, "resize")}><Maximize2 size={14} /></button>}<span className="home-studio-selection-label"><Move size={12} />{collection?.name||title}</span></>}
              </article>;
            })}
            {!preview&&<DashboardGuides guides={guides} zoom={zoom}/>}
          </div></div>
        </main>
        {!preview && <aside className="home-studio-inspector"><h3>{copy.inspector}</h3><DashboardBlockTemplates canvas={canvas} placements={placements} selected={selected} title={id=>meta[id][1]} language={props.language} onChange={next=>changeCollection(next,placements)} onApply={result=>{changeCollection(result.canvas,result.placements);setHiddenWidgets(current=>current.filter(id=>!result.items.includes(id)));setHiddenSections(current=>current.filter(id=>!result.items.includes(id)));setSelected(result.items[0])}}/><DashboardCollectionPanel canvas={canvas} placements={placements} ids={visibleItems} selected={selected} picked={picked} onPick={setPicked} onSelect={selectCollection} onChange={changeCollection} title={id=>meta[id][1]} language={props.language}/>{selected ? <><SelectedInspector placement={selectedGeometry!} minHeight={dashboardUnitMinimum(selected,visibleItems,placements,canvas).h} maxHeight={dashboardUnitMaximum(selected,visibleItems,placements,canvas).h} locked={dashboardUnitLocked(selected,canvas)||!!canvas.headerWidgets?.includes(selected as DashboardWidgetId)} title={selectedCollection?.name||meta[selected][1]} copy={copy} onChange={updateSelected} onHide={() => hide(selected)} />{selectedCollection&&selectedCollection.kind!=='group'&&<label className="home-studio-style-target">{label('Оформление','Оформлення','Appearance')}<select aria-label={label('Что оформляем','Що оформлюємо','Appearance target')} value={styleTarget} onChange={e=>setStyleTarget(e.target.value as 'collection'|'member')}><option value="collection">{label('Весь стек / контейнер','Увесь стек / контейнер','Entire stack / container')}</option><option value="member">{meta[selected][1]}</option></select></label>}{selected&&isCustomWidget(selected)&&<section className="home-custom-fields"><h4>{label('Содержимое карточки','Вміст картки','Card content')}</h4><label>{label('Название','Назва','Title')}<input aria-label={label('Название своей карточки','Назва своєї картки','Custom card title')} maxLength={80} value={canvas.customWidgets?.find(w=>w.id===selected)?.title??''} onChange={e=>editCustomWidget({title:e.target.value})}/></label><label>{label('Текст','Текст','Text')}<textarea aria-label={label('Текст своей карточки','Текст своєї картки','Custom card text')} maxLength={4000} rows={6} value={canvas.customWidgets?.find(w=>w.id===selected)?.text??''} onChange={e=>editCustomWidget({text:e.target.value})}/></label><label>URL<input aria-label="URL" type="url" value={canvas.customWidgets?.find(w=>w.id===selected)?.url??''} onChange={e=>editCustomWidget({url:e.target.value})}/></label>{canvas.customWidgets?.find(w=>w.id===selected)?.url&&!safeWidgetUrl(canvas.customWidgets.find(w=>w.id===selected)?.url)&&<p role="alert">{label('Нужна полная ссылка https:// или http://','Потрібне повне посилання https:// або http://','Use a full https:// or http:// URL')}</p>}<small>{label('Текст и ссылка входят в экспорт шаблона. Не записывай здесь пароли.','Текст і посилання входять до експорту шаблону. Не записуй тут паролі.','Text and links are included in template exports. Do not store passwords here.')}</small><button type="button" className="secondary-button danger-soft" onClick={removeCustomWidget}><Trash2 size={14}/>{label('Удалить свою карточку','Видалити свою картку','Delete custom card')}</button></section>}<CanvasInspector reduced={props.motion?.value} style={normalizeDashboardItemStyle(collectionAppearance?(selectedCollection?.style??(selectedCollection?.background?{background:selectedCollection.background.color,backgroundOpacity:selectedCollection.background.opacity}:{})):canvas.styles[selected])} free={canvas.mode === 'free'} label={label} onStyle={change => changeAppearance(selected, change)} onLayer={direction => changeLayer(selected, direction)} /></> : <div className="home-studio-empty"><MousePointer2 size={24} /><p>{copy.empty}</p></div>}<section className="home-studio-hidden"><h4>{copy.hidden}<span>{DASHBOARD_ACTIVE_ITEMS.filter((id) => customWidgetVisible(id,canvas.customWidgets)&&hidden.has(id)).length}</span></h4>{DASHBOARD_ACTIVE_ITEMS.filter((id) => customWidgetVisible(id,canvas.customWidgets)&&hidden.has(id)).map((id) => { const [Icon, title] = meta[id]; return <button type="button" onClick={() => restore(id)} key={id}><Icon size={14} /><span>{title}</span><Plus size={14} /></button>; })}</section>
          <div className="home-studio-revisions"><h4>{label('Предыдущие макеты', 'Попередні макети', 'Previous layouts')}</h4><p>{label('Восстановление открывает черновик. Главная изменится только после сохранения.', 'Відновлення відкриває чернетку. Головна зміниться лише після збереження.', 'Restoring opens a draft. Home changes only after saving.')}</p>{props.revisions?.slice(0, 10).map((revision, index) => <button type="button" key={`${revision.savedAt}-${index}`} onClick={() => loadRevision(revision.layout)}><History size={13} />{index === 0 ? label('Последний рабочий', 'Останній робочий', 'Last working') : `#${index + 1}`} · {new Date(revision.savedAt).toLocaleString()}</button>)}</div>
        </aside>}
      </div>
      {saveError && <p className="home-studio-save-error" role="alert">{saveError}</p>}
      <footer className="home-studio-footer">
        <button type="button" className="secondary-button" onClick={reset} disabled={saving}><RotateCcw size={15} />{copy.reset}</button>
        <div className="home-studio-history">
          <button type="button" className="icon-button" onClick={undo} disabled={saving || !historyRef.current.past.length} title={copy.undo} aria-label={copy.undo}><Undo2 size={15} /></button>
          <button type="button" className="icon-button" onClick={redo} disabled={saving || !historyRef.current.future.length} title={copy.redo} aria-label={copy.redo}><Redo2 size={15} /></button>
        </div>
        {!props.externalSaveBar && <><span className={dirty ? "dirty" : ""}>{dirty ? copy.changed : ""}</span>
        <button type="button" className="secondary-button" onClick={discard} disabled={saving}>{copy.cancel}</button>
        <button type="button" className="primary-button" disabled={!dirty || saving} onClick={() => void save()}><Save size={15} />{saving ? copy.saving : copy.save}</button></>}
      </footer>
    </div>
  ;
  if (props.embedded) return <section className="home-studio-embedded">{props.showTitle !== false && <header><Grid3X3 size={19} /><div><strong>{copy.title}</strong><small>{copy.hint}</small></div></header>}{content}</section>;
  return <Modal open={props.open} onClose={() => { if (!savingRef.current) props.onClose(); }} title={copy.title} wide className="home-editor-dialog home-studio-dialog">{content}</Modal>;
}

type EditorMeta = Record<DashboardItemId, readonly [ComponentType<{ size?: number }>, string]>;

function editorPlacements(value: Pick<Props, 'placements' | 'widgetOrder' | 'sectionOrder' | 'hiddenWidgets' | 'hiddenSections' | 'canvas'>) {
  const hidden = new Set([...value.hiddenWidgets, ...dashboardHiddenSections(value.hiddenSections)]);
  const visible = [...value.widgetOrder, ...dashboardSectionOrder(value.sectionOrder)].filter(id => customWidgetVisible(id,value.canvas?.customWidgets)&&!hidden.has(id) && !normalizeDashboardCanvas(value.canvas).headerWidgets?.includes(id as DashboardWidgetId));
  return { ...completeDashboardPlacements(value.placements), ...resolveDashboardCanvas(visible, value.placements ?? {}, normalizeDashboardCanvas(value.canvas)) };
}

function ElementGroup({ title, items, hidden, selected, meta, onSelect, onRestore }: { title: string; items: DashboardItemId[]; hidden: Set<DashboardItemId>; selected: DashboardItemId | null; meta: EditorMeta; onSelect: (id: DashboardItemId) => void; onRestore: (id: DashboardItemId) => void }) {
  return <section><h4>{title}</h4>{items.map((id) => { const [Icon, name] = meta[id]; const isHidden = hidden.has(id); return <button type="button" className={`${selected === id ? "active" : ""}${isHidden ? " hidden" : ""}`} onClick={() => isHidden ? onRestore(id) : onSelect(id)} key={id}><Icon size={15} /><span>{name}</span>{isHidden ? <Plus size={14} /> : <Eye size={13} />}</button>; })}</section>;
}

function SelectedInspector({ placement, minHeight, maxHeight=24, locked, title, copy, onChange, onHide }: { placement: DashboardPlacement; minHeight: number; maxHeight?:number; locked: boolean; title: string; copy: EditorCopy; onChange: (value: Partial<DashboardPlacement>) => void; onHide: () => void }) {
  return <div className="home-studio-properties"><strong>{title}</strong><fieldset disabled={locked}><label>{copy.position}<span><NumberField value={placement.x + 1} min={1} max={13 - placement.w} prefix="X" onChange={(value) => onChange({ x: value - 1 })} /><NumberField value={placement.y + 1} min={1} max={Math.max(MAX_ROWS, placement.y + placement.h) - placement.h + 1} prefix="Y" onChange={(value) => onChange({ y: value - 1 })} /></span></label><label>{copy.size}<span><NumberField value={placement.w} min={2} max={12 - placement.x} prefix="W" onChange={(w) => onChange({ w })} /><NumberField value={placement.h} min={minHeight} max={Math.min(maxHeight,Math.max(MAX_ROWS, placement.y + placement.h) - placement.y)} prefix="H" onChange={(h) => onChange({ h })} /></span></label></fieldset><button type="button" className="home-studio-property-hide" onClick={onHide}><PanelLeftClose size={15} />{copy.hide}</button></div>;
}

function NumberField({ value, min, max, prefix, onChange }: { value: number; min: number; max: number; prefix: string; onChange: (value: number) => void }) {
  return <label className="home-studio-number"><span>{prefix}</span><input type="number" aria-label={prefix} value={Number(value.toFixed(2))} min={min} max={max} step={.01} onChange={(event) => onChange(clamp(Number(event.target.value), min, max))} /></label>;
}

function CanvasInspector({ style, free, label, onStyle, onLayer, reduced }: { reduced?: boolean; style: DashboardItemStyle; free: boolean; label: (r: string, u: string, e: string) => string; onStyle: (style: DashboardItemStyle) => void; onLayer: (direction: 'front' | 'back') => void }) {
  const rotationTitle = label('Поворот', 'Поворот', 'Rotation');
  const fields = [
    ['backgroundOpacity', label('Непрозрачность фона', 'Непрозорість фону', 'Background opacity'), 100],
    ['borderOpacity', label('Непрозрачность рамки', 'Непрозорість рамки', 'Border opacity'), 100],
    ['contentOpacity', label('Непрозрачность текста', 'Непрозорість тексту', 'Content opacity'), 100],
    ['blur', label('Размытие фона', 'Розмиття фону', 'Backdrop blur'), 24],
    ['shadow', label('Тень', 'Тінь', 'Shadow'), 40],
    ['glow', label('Свечение', 'Світіння', 'Glow'), 30],
  ] as const;
  return <div className="home-studio-appearance">
    <label>{label('Детализация', 'Деталізація', 'Detail')}<select aria-label={label('Детализация', 'Деталізація', 'Detail')} value={style.detail??'auto'} onChange={e=>onStyle({detail:e.target.value as DashboardItemStyle['detail']})}>{(['auto','minimal','normal','detailed'] as const).map((value,index)=><option key={value} value={value}>{[label('Автоматически','Автоматично','Automatic'),label('Минимальная','Мінімальна','Minimal'),label('Обычная','Звичайна','Normal'),label('Подробная','Докладна','Detailed')][index]}</option>)}</select><small>{label('Подробности появляются, когда хватает места. На узком блоке они автоматически сокращаются.','Подробиці з’являються, коли вистачає місця. У вузькому блоці вони автоматично скорочуються.','Details appear when space allows and reduce in small blocks.')}</small></label>
    <button type="button" aria-pressed={Boolean(style.locked)} onClick={() => onStyle({ locked: !style.locked })}><ControlMorphIcon kind="lock" active={Boolean(style.locked)} size={14} reduced={reduced} />{style.locked ? label('Разблокировать', 'Розблокувати', 'Unlock') : label('Заблокировать', 'Заблокувати', 'Lock')}</button>
    <div className="home-studio-layer-actions"><button type="button" onClick={() => onLayer('front')}>{label('На передний план', 'На передній план', 'Bring to front')}</button><button type="button" onClick={() => onLayer('back')}>{label('На задний план', 'На задній план', 'Send to back')}</button></div>
    <label>{label('Масштаб содержимого','Масштаб вмісту','Content scale')}<span><input type="range" aria-label={label('Масштаб содержимого','Масштаб вмісту','Content scale')} min={75} max={150} step={5} value={style.contentScale??100} onChange={event=>onStyle({contentScale:Number(event.target.value)})}/><output>{style.contentScale??100}%</output></span><small>{label('Меняет размер текста и значков внутри, не положение и размеры карточки.','Змінює розмір тексту та значків усередині, не положення й розміри картки.','Scales text and icons inside the card without changing its position or size.')}</small><button type="button" onClick={()=>onStyle({contentScale:100})}>100%</button></label>
    <label>{rotationTitle}<input type="number" aria-label={rotationTitle} min={-15} max={15} step={1} value={style.rotation} disabled={!free || style.locked} onChange={event => onStyle({ rotation: Number(event.target.value) })} /></label>
    <div className="home-studio-rotation-actions"><button type="button" disabled={!free || style.locked} onClick={() => onStyle({ rotation: (style.rotation ?? 0) - 1 })}>−1°</button><button type="button" disabled={!free || style.locked} onClick={() => onStyle({ rotation: 0 })}>0°</button><button type="button" disabled={!free || style.locked} onClick={() => onStyle({ rotation: (style.rotation ?? 0) + 1 })}>+1°</button></div>
    {!free && <p>{label('Поворот и наложение включаются в свободном режиме.', 'Поворот і накладання вмикаються у вільному режимі.', 'Rotation and overlap are enabled in free mode.')}</p>}
    <div className="home-studio-presets">{Object.entries(DASHBOARD_STYLE_PRESETS).map(([name, preset]) => <button type="button" onClick={() => onStyle(preset)} key={name}>{name}</button>)}</div>
    <label>{label('Цвет фона', 'Колір фону', 'Background color')}<input type="color" aria-label={label('Цвет фона', 'Колір фону', 'Background color')} value={style.background || '#172134'} onChange={event => onStyle({ background: event.target.value })} /><button type="button" onClick={() => onStyle({ background: '' })}>{label('Из темы', 'З теми', 'Use theme')}</button></label>
    {fields.map(([key, title, max]) => <label key={key}>{title}<span><input type="range" aria-label={title} min={0} max={max} value={style[key]} onChange={event => onStyle({ [key]: Number(event.target.value) })} /><output>{style[key]}{max === 100 ? '%' : 'px'}</output></span></label>)}
  </div>;
}

const editorDraftKey = (profileId: string) => `studelyx-home-editor-draft-v3:${profileId}`;
function readEditorDraft(profileId?: string): EditorSnapshot | null {
  if (!profileId) return null;
  try {
    const raw = localStorage.getItem(editorDraftKey(profileId));
    if (!raw || raw.length > MAX_CANVAS_DOCUMENT_LENGTH) return null;
    const draft = JSON.parse(raw) as EditorSnapshot;
    if (!draft || !Array.isArray(draft.widgetOrder) || !Array.isArray(draft.sectionOrder) || !Array.isArray(draft.hiddenWidgets) || !Array.isArray(draft.hiddenSections) || !draft.placements) return null;
    return {
      widgetOrder: [...new Set([...draft.widgetOrder.filter(id => WIDGETS.includes(id)), ...WIDGETS])],
      sectionOrder: [...new Set([...draft.sectionOrder.filter(id => SECTIONS.includes(id)), ...SECTIONS])],
      hiddenWidgets: draft.hiddenWidgets.filter(id => WIDGETS.includes(id)), hiddenSections: draft.hiddenSections.filter(id => SECTIONS.includes(id) || DASHBOARD_MATERIAL_IDS.includes(id)),
      placements: completeDashboardPlacements(draft.placements), canvas: normalizeDashboardCanvas(draft.canvas),
    };
  } catch { return null; }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function guideRect(p:DashboardPlacement,width:number):GuideRect {
  return {x:p.x*width/DASHBOARD_COLUMNS+4,y:p.y*DASHBOARD_ROW_HEIGHT+4,w:p.w*width/DASHBOARD_COLUMNS-8,h:p.h*DASHBOARD_ROW_HEIGHT-8};
}
