import { db } from '../database/db';
import { useAppStore } from '../store/useAppStore';
import { isInterfaceTone, normalizeSoundSet, type SoundSet, type SoundPreset } from './soundSets';
import type { InterfaceTone } from './interfaceSounds';
import { gameSoundPath } from './gameAudio';

const tones: Record<InterfaceTone, [number, number, number, OscillatorType, number]> = {
  welcome: [392, 587.33, .44, 'sine', .62],
  hover: [390, 430, .032, 'sine', .28], menuHover: [330, 370, .038, 'sine', .24],
  click: [520, 460, .045, 'sine', 1], soft: [410, 360, .055, 'sine', .55], digital: [720, 560, .03, 'square', .32],
  tick: [610, 600, .022, 'triangle', .48], toggle: [430, 680, .075, 'sine', 1], move: [300, 410, .09, 'triangle', .8],
  drop: [620, 470, .11, 'sine', 1], open: [360, 660, .11, 'sine', .75], close: [610, 340, .09, 'sine', .62],
  transition: [330, 520, .13, 'triangle', .46], confirm: [480, 760, .12, 'sine', .9], success: [530, 880, .16, 'sine', .9],
  error: [260, 150, .18, 'sawtooth', .55], notification: [720, 960, .16, 'sine', .85],
  achievement: [520, 1040, .23, 'triangle', .85], task: [460, 820, .14, 'sine', .82],
  homeworkAdded: [440, 620, .12, 'triangle', .7], taskReopened: [620, 440, .12, 'triangle', .6],
  save: [580, 880, .1, 'sine', .75], remove: [380, 230, .1, 'sine', .55],
  submitted: [520, 1080, .28, 'triangle', .85], focusComplete: [440, 880, .3, 'sine', .8],
};
export function toneParameters(tone: InterfaceTone, preset: SoundPreset) {
  const [start, end, duration, type, gain] = tones[tone];
  // Original synthesis: these presets contain no samples taken from games.
  if (preset === 'pixel') return { start: Math.round(start / 80) * 80, end: Math.round(end / 80) * 80, duration: duration * 1.4, type: 'square' as OscillatorType, gain: gain * .45, stepped: true };
  if (preset === 'tactical') return { start: start * .7, end: end * .55, duration: duration * .7, type: 'triangle' as OscillatorType, gain: gain * .8, stepped: false };
  if (preset === 'laboratory') return { start: start * 1.25, end: end * 1.4, duration: duration * 1.1, type: 'sine' as OscillatorType, gain: gain * .65, stepped: true };
  return { start, end, duration, type, gain, stepped: false };
}

/** One owner per controller/preview. Disposing invalidates pending reads and stops every source. */
export class InterfaceAudio {
  private context?: AudioContext;
  private disposed = false;
  private active = new Set<AudioScheduledSourceNode>();
  private cache = new Map<string, Promise<AudioBuffer>>();
  private sequence = new Map<InterfaceTone, number>();
  private userId?: string;
  constructor(userId?: string) { this.userId = userId; }
  private valid() { return !this.disposed && (!this.userId || useAppStore.getState().userId === this.userId); }
  async play(tone: InterfaceTone, volume: number, input?: SoundSet): Promise<'played' | 'muted' | 'fallback'> {
    if (!this.valid() || !isInterfaceTone(tone) || !Number.isFinite(volume) || volume <= 0) return 'muted';
    const context = this.context ??= new AudioContext();
    const token = (this.sequence.get(tone) ?? 0) + 1; this.sequence.set(tone, token);
    if (context.state === 'suspended') await context.resume();
    if (!this.valid()) return 'muted';
    const set = normalizeSoundSet(input), clip = set.clips[tone];
    let buffer: AudioBuffer | undefined, fallback = false;
    if (clip && this.userId) {
      try {
        let pending = this.cache.get(clip.fileId);
        if (!pending) {
          if (this.cache.size >= 24) this.cache.clear();
          pending = (async () => {
            const file = await db.files.get(clip.fileId);
            if (!file || file.userId !== this.userId || !file.size || file.size > 2 * 1024 * 1024 || !this.valid()) throw Error('Sound unavailable');
            const audio = await context.decodeAudioData(await file.data.arrayBuffer());
            if (audio.duration <= 0 || audio.duration > 5) throw Error('Invalid sound duration');
            return audio;
          })();
          this.cache.set(clip.fileId, pending);
        }
        buffer = await pending;
      } catch { this.cache.delete(clip.fileId); fallback = true; }
    } else {
      const path = gameSoundPath(set.preset, tone);
      if (path) try {
        let pending = this.cache.get(path);
        if (!pending) {
          pending = (async () => {
            const response = await fetch(`${import.meta.env.BASE_URL}${path}`);
            if (!response.ok) throw Error('Sound unavailable');
            const audio = await context.decodeAudioData(await response.arrayBuffer());
            if (audio.duration <= 0 || audio.duration > 5) throw Error('Invalid game sound');
            return audio;
          })();
          this.cache.set(path, pending);
        }
        buffer = await pending;
      } catch { this.cache.delete(path); fallback = true; }
    }
    if (!this.valid() || this.sequence.get(tone) !== token) return 'muted';
    while (this.active.size >= 4) {
      const oldest = this.active.values().next().value!;
      try { oldest.stop(); } catch { /* Already stopped. */ }
      this.active.delete(oldest);
    }
    const gain = context.createGain(), now = context.currentTime;
    let source: AudioScheduledSourceNode;
    let stopAt: number | undefined;
    if (buffer) {
      const sample = context.createBufferSource(); sample.buffer = buffer; source = sample;
      const level = Math.min(1, volume / 100) * (clip ? .65 : tone === 'hover' || tone === 'menuHover' ? .16 : .5);
      gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(level, now + .005);
      gain.gain.setValueAtTime(level, now + Math.max(.005, buffer.duration - .01)); gain.gain.linearRampToValueAtTime(0, now + buffer.duration);
    } else {
      const oscillator = context.createOscillator(); source = oscillator;
      const config = toneParameters(tone, set.preset);
      oscillator.type = config.type; oscillator.frequency.setValueAtTime(config.start, now);
      if (tone === 'welcome') {
        oscillator.frequency.setValueAtTime(config.end, now + config.duration * .48);
      } else if (config.stepped) {
        oscillator.frequency.setValueAtTime(Math.sqrt(config.start * config.end), now + config.duration * .35);
        oscillator.frequency.setValueAtTime(config.end, now + config.duration * .7);
      } else oscillator.frequency.exponentialRampToValueAtTime(config.end, now + config.duration);
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(.0002, Math.min(.16, volume / 1000) * config.gain), now + .006);
      if (tone === 'welcome') {
        gain.gain.exponentialRampToValueAtTime(.0001, now + config.duration * .47);
        gain.gain.exponentialRampToValueAtTime(Math.max(.0002, Math.min(.16, volume / 1000) * config.gain * .75), now + config.duration * .51);
      }
      gain.gain.exponentialRampToValueAtTime(.0001, now + config.duration);
      stopAt = now + config.duration + .01;
    }
    source.connect(gain); gain.connect(context.destination); this.active.add(source);
    source.onended = () => { source.disconnect(); gain.disconnect(); this.active.delete(source); };
    source.start(now);
    if (stopAt !== undefined) source.stop(stopAt);
    return fallback ? 'fallback' : 'played';
  }
  dispose() {
    this.disposed = true; this.cache.clear();
    for (const source of this.active) { try { source.stop(); source.disconnect(); } catch { /* Already stopped. */ } }
    this.active.clear();
    if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => {});
  }
}
