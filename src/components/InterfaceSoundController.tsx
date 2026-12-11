import { useEffect, useRef } from "react";
import type { InterfaceTone } from "../services/interfaceSounds";
import { InterfaceAudio } from '../services/interfaceAudio';
import { isInterfaceTone, type SoundSet } from '../services/soundSets';

type InterfaceSoundControllerProps = {
  enabled: boolean;
  volume: number;
  userId?: string;
  soundSet?: SoundSet;
};

const INTERACTIVE_SELECTOR = [
  "button",
  "a",
  "summary",
  "select",
  "[role='button']",
  "input[type='checkbox']",
  "input[type='radio']",
  "input[type='range']",
].join(",");

const DRAG_SELECTOR = [
  "[draggable='true']",
  ".navigation-drag-handle",
  ".lesson-grip",
  ".drag-handle",
].join(",");

export function InterfaceSoundController({
  enabled,
  volume,
  userId,
  soundSet,
}: InterfaceSoundControllerProps) {
  const lastSoundRef = useRef<Partial<Record<InterfaceTone, number>>>({});
  const hoveredRef = useRef<HTMLElement | null>(null);
  const pointerPressedRef = useRef(false);
  const lastHoverRef = useRef(0);
  const serializedSet = JSON.stringify(soundSet);

  useEffect(() => {
    const player = new InterfaceAudio(userId);
    const selectedSet = serializedSet ? JSON.parse(serializedSet) as SoundSet : undefined;
    const play = (tone: InterfaceTone) => {
      const nowMs = performance.now();
      const cooldown = tone === "hover" || tone === "menuHover" ? 90 : 42;
      if (nowMs - (lastSoundRef.current[tone] ?? -Infinity) < cooldown) return;
      lastSoundRef.current[tone] = nowMs;

      void player.play(tone, volume, selectedSet).catch(() => { /* Browser audio can be unavailable. */ });
    };

    const eligibleTarget = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return null;
      const element = target.closest<HTMLElement>(INTERACTIVE_SELECTOR);
      if (
        !element ||
        element.matches(":disabled") ||
        element.getAttribute("aria-disabled") === "true"
      ) {
        return null;
      }
      return element;
    };

    const onPointerDown = (event: PointerEvent) => {
      pointerPressedRef.current = true;
      if (!enabled) return;
      if (event.button !== 0) return;
      const element = eligibleTarget(event.target);
      if (!element) return;
      if (element.closest('[data-sound-click="off"]')) return;
      const isToggle = element.matches(
        "select,input[type='checkbox'],input[type='radio'],input[type='range']",
      );
      if (isToggle) play("toggle");
      else if (element.closest("nav,.sidebar,.mobile-bottom-nav")) play("digital");
      else if (element.classList.contains("secondary-button") || element.classList.contains("icon-button")) play("soft");
      else play("click");
    };
    const onPointerOver = (event: PointerEvent) => {
      if (!enabled || pointerPressedRef.current) return;
      const element = eligibleTarget(event.target);
      if (!element || hoveredRef.current === element) return;
      if (element.closest('.dashboard-calendar-grid,[data-sound-hover="off"]')) return;
      const now = performance.now();
      if (now - lastHoverRef.current < 150) return;
      lastHoverRef.current = now;
      hoveredRef.current = element;
      play(element.closest("nav,.sidebar,.mobile-bottom-nav") ? "menuHover" : "hover");
    };
    const onPointerUp = () => { pointerPressedRef.current = false; };
    const onPointerOut = (event: PointerEvent) => {
      const element = eligibleTarget(event.target);
      if (!element || element.contains(event.relatedTarget as Node | null)) return;
      if (hoveredRef.current === element) hoveredRef.current = null;
    };
    const onDragStart = (event: DragEvent) => {
      if (!enabled) return;
      if (event.target instanceof Element && event.target.closest(DRAG_SELECTOR)) {
        play("move");
      }
    };
    const onDrop = () => { if (enabled) play("drop"); };
    const onSemanticSound = (event: Event) => {
      const detail = (event as CustomEvent<{ tone?: InterfaceTone; force?: boolean;userId?:string }>).detail;
      if(detail?.userId && detail.userId!==userId)return;
      if (isInterfaceTone(detail?.tone) && (enabled || detail.force)) play(detail.tone);
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointerup", onPointerUp, true);
    document.addEventListener("pointercancel", onPointerUp, true);
    document.addEventListener("pointerover", onPointerOver, true);
    document.addEventListener("pointerout", onPointerOut, true);
    document.addEventListener("dragstart", onDragStart, true);
    document.addEventListener("drop", onDrop, true);
    window.addEventListener("studelyx:sound", onSemanticSound);
    return () => {
      player.dispose();
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointerup", onPointerUp, true);
      document.removeEventListener("pointercancel", onPointerUp, true);
      document.removeEventListener("pointerover", onPointerOver, true);
      document.removeEventListener("pointerout", onPointerOut, true);
      document.removeEventListener("dragstart", onDragStart, true);
      document.removeEventListener("drop", onDrop, true);
      window.removeEventListener("studelyx:sound", onSemanticSound);
    };
  }, [enabled, volume, userId, serializedSet]);

  return null;
}
