import { localMediaDb } from '../db/localMediaDb';
import {
  normalizeGreekSpeechText,
  type CoordinateVoiceMode,
} from '../data/glossary';

export type SoundEffect =
  | 'move'
  | 'capture'
  | 'check'
  | 'success'
  | 'gentle_nudge'
  | 'poof';

export interface SpeakOptions {
  audioKey?: string;
  englishEcho?: string;
  bilingualEcho?: boolean;
  coordinateMode?: CoordinateVoiceMode;
  speechRate?: number;
  style?: 'warm_coach' | 'excited_praise' | 'calm_empathy';
}

const DEFAULT_CLOUD_RUN_ORIGIN = 'https://mikros-skakistis-529727115032.us-east1.run.app';

export function resolveTtsEndpoint(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
  if (configured) return `${configured}/api/tts`;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app')) {
      return '/api/tts';
    }
  }
  return `${DEFAULT_CLOUD_RUN_ORIGIN}/api/tts`;
}

class GreekAudioEngine {
  private audioCtx: AudioContext | null = null;
  private currentAudioEl: HTMLAudioElement | null = null;
  private currentObjectUrl: string | null = null;
  private activeToken = 0;
  private muted = false;
  private lastSpokenText = '';
  private lastOptions: SpeakOptions = {};
  private speakingListeners = new Set<(speaking: boolean) => void>();
  private inFlightFetches = new Map<string, Promise<Blob | null>>();

  public onSpeakingChange(cb: (speaking: boolean) => void): () => void {
    this.speakingListeners.add(cb);
    return () => this.speakingListeners.delete(cb);
  }

  private emitSpeaking(val: boolean): void {
    this.speakingListeners.forEach((cb) => cb(val));
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    try {
      if (!this.audioCtx) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (Ctx) {
          this.audioCtx = new Ctx();
        }
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
    } catch {
      // Ignore unlock error on restricted contexts
    }
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    if (val) this.stopSpeech();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public stopSpeech(): void {
    this.activeToken += 1;
    if (this.currentAudioEl) {
      this.currentAudioEl.pause();
      this.currentAudioEl.src = '';
      this.currentAudioEl = null;
    }
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.emitSpeaking(false);
  }

  public playSfx(effect: SoundEffect): void {
    if (this.muted || typeof window === 'undefined') return;
    this.unlock();
    const ctx = this.audioCtx;
    if (!ctx) return;

    const now = ctx.currentTime;
    try {
      if (effect === 'move') {
        this.playWoodTap(ctx, now, 210, 0.06, 0.18);
      } else if (effect === 'capture') {
        this.playWoodTap(ctx, now, 150, 0.08, 0.24);
        this.playWoodTap(ctx, now + 0.03, 310, 0.05, 0.12);
      } else if (effect === 'check') {
        this.playTone(ctx, now, 523.25, 0.12, 0.14, 'triangle');
        this.playTone(ctx, now + 0.11, 659.25, 0.16, 0.14, 'triangle');
      } else if (effect === 'success') {
        this.playTone(ctx, now, 523.25, 0.12, 0.14, 'sine');
        this.playTone(ctx, now + 0.1, 659.25, 0.12, 0.14, 'sine');
        this.playTone(ctx, now + 0.2, 783.99, 0.22, 0.16, 'sine');
      } else if (effect === 'gentle_nudge') {
        this.playTone(ctx, now, 329.63, 0.12, 0.12, 'sine');
        this.playTone(ctx, now + 0.11, 293.66, 0.15, 0.1, 'sine');
      } else if (effect === 'poof') {
        this.playTone(ctx, now, 440, 0.09, 0.1, 'sine');
        this.playTone(ctx, now + 0.07, 260, 0.14, 0.08, 'sine');
      }
    } catch {
      // Ignore Web Audio glitch
    }
  }

  private playWoodTap(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    duration: number,
    gainVal: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, startTime + duration);
    gain.gain.setValueAtTime(gainVal, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  private playTone(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    duration: number,
    gainVal: number,
    type: OscillatorType
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(gainVal, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  public async replayLast(): Promise<void> {
    if (this.lastSpokenText) {
      await this.speak(this.lastSpokenText, this.lastOptions);
    }
  }

  private async fetchAndCacheTts(
    cacheKey: string,
    spokenText: string,
    style: string
  ): Promise<Blob | null> {
    const existing = this.inFlightFetches.get(cacheKey);
    if (existing) return existing;

    const promise = (async () => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const resp = await fetch(resolveTtsEndpoint(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: spokenText, style }),
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (!resp.ok) return null;
        const contentType = resp.headers.get('content-type') || 'audio/wav';
        if (!contentType.startsWith('audio/')) return null;

        const blob = await resp.blob();
        if (blob.size <= 100) return null;

        await localMediaDb.ttsCache
          .put({
            cacheKey,
            mimeType: contentType,
            blob,
            createdAt: Date.now(),
          })
          .catch(() => {});

        return blob;
      } catch {
        return null;
      } finally {
        this.inFlightFetches.delete(cacheKey);
      }
    })();

    this.inFlightFetches.set(cacheKey, promise);
    return promise;
  }

  public async speak(text: string, options: SpeakOptions = {}): Promise<void> {
    this.lastSpokenText = text;
    this.lastOptions = options;
    if (this.muted || !text.trim()) return;

    this.unlock();
    this.stopSpeech();
    const token = this.activeToken;

    const coordMode = options.coordinateMode ?? 'en_letter';
    const rate = options.speechRate ?? 1.0;
    const style = options.style ?? 'warm_coach';

    // Tier 2: Check local Parent Voice Studio override first!
    if (options.audioKey) {
      try {
        const parentClip = await localMediaDb.parentVoices.get(options.audioKey);
        if (parentClip && token === this.activeToken) {
          await this.playBlob(parentClip.blob, rate, token);
          return;
        }
      } catch {
        // Continue to Tier 1
      }
    }

    const spokenText = normalizeGreekSpeechText(
      options.bilingualEcho && options.englishEcho
        ? `${text} (${options.englishEcho})`
        : text,
      coordMode
    ).replace(/\s+/g, ' ');

    // Tier 1: Local persistent IndexedDB cache (0 network calls & 0 billing on every replay!)
    const cacheKey = `v1:${style}:${spokenText}`;
    try {
      const cached = await localMediaDb.ttsCache.get(cacheKey);
      if (cached && token === this.activeToken) {
        await this.playBlob(cached.blob, rate, token);
        return;
      }
    } catch {
      // Proceed to fetch
    }

    if (typeof navigator !== 'undefined' && navigator.onLine !== false) {
      const blob = await this.fetchAndCacheTts(cacheKey, spokenText, style);
      if (blob && token === this.activeToken) {
        await this.playBlob(blob, rate, token);
        return;
      }
    }

    // Tier 3: Instant offline browser Web Speech API fallback (el-GR)
    if (token === this.activeToken) {
      this.speakWebSpeech(spokenText, rate, token);
    }
  }

  private playBlob(blob: Blob, rate: number, token: number): Promise<void> {
    return new Promise((resolve) => {
      if (token !== this.activeToken) {
        resolve();
        return;
      }
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.playbackRate = rate;
      this.currentAudioEl = audio;
      this.currentObjectUrl = url;
      this.emitSpeaking(true);

      const cleanup = () => {
        if (this.currentAudioEl === audio) {
          this.currentAudioEl = null;
        }
        if (this.currentObjectUrl === url) {
          URL.revokeObjectURL(url);
          this.currentObjectUrl = null;
        }
        if (token === this.activeToken) {
          this.emitSpeaking(false);
        }
        resolve();
      };

      audio.onended = cleanup;
      audio.onerror = cleanup;
      audio.play().catch(cleanup);
    });
  }

  private speakWebSpeech(text: string, rate: number, token: number): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'el-GR';
      utter.rate = Math.max(0.8, Math.min(1.15, rate * 0.96));
      utter.pitch = 1.05;
      const voices = window.speechSynthesis.getVoices();
      const greekVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('el')) ||
        voices.find((v) => v.name.toLowerCase().includes('greek'));
      if (greekVoice) utter.voice = greekVoice;

      utter.onstart = () => {
        if (token === this.activeToken) this.emitSpeaking(true);
      };
      utter.onend = () => {
        if (token === this.activeToken) this.emitSpeaking(false);
      };
      utter.onerror = () => {
        if (token === this.activeToken) this.emitSpeaking(false);
      };
      window.speechSynthesis.speak(utter);
    } catch {
      this.emitSpeaking(false);
    }
  }
}

export const greekAudio = new GreekAudioEngine();
