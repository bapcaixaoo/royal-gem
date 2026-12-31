export type SfxId =
  | 'gem_select_1'
  | 'gem_select_2'
  | 'gem_take'
  | 'card_buy'
  | 'card_reserve'
  | 'card_flip'
  | 'board_refill'
  | 'royal_claim'
  | 'privilege_gain'
  | 'privilege_use'
  | 'steal_gem'
  | 'extra_turn'
  | 'ui_confirm'
  | 'ui_error'
  | 'emote_ping'
  | 'ui_click'
  | 'match_win'
  | 'match_lose';

const ALL_SFX: ReadonlyArray<SfxId> = [
  'gem_select_1',
  'gem_select_2',
  'gem_take',
  'card_buy',
  'card_reserve',
  'card_flip',
  'board_refill',
  'royal_claim',
  'privilege_gain',
  'privilege_use',
  'steal_gem',
  'extra_turn',
  'ui_confirm',
  'ui_error',
  'emote_ping',
  'ui_click',
  'match_win',
  'match_lose',
];

const MUTE_SFX_KEY = 'rgd_mute_sfx_v1';
const MUTE_BGM_KEY = 'rgd_mute_bgm_v1';

class AudioManagerImpl {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SfxId, AudioBuffer>();
  private loading = new Map<SfxId, Promise<AudioBuffer | null>>();
  private activeSources = new Set<AudioBufferSourceNode>();
  private clackTimers = new Set<ReturnType<typeof setTimeout>>();
  private lastPlayed = new Map<SfxId, number>();
  private unlocked = false;
  public sfxMuted = false;
  public bgmMuted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.sfxMuted = window.localStorage.getItem(MUTE_SFX_KEY) === '1';
        this.bgmMuted = window.localStorage.getItem(MUTE_BGM_KEY) === '1';
      } catch {
        // ignore storage errors
      }
    }
  }

  public bindUnlockListeners(): () => void {
    if (typeof window === 'undefined') return () => {};
    const unlock = () => {
      this.unlock();
    };
    const onVisibility = () => {
      if (!document.hidden && this.ctx && this.ctx.state !== 'running') {
        this.ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true, once: false });
    window.addEventListener('touchend', unlock, { passive: true, once: false });
    window.addEventListener('click', unlock, { passive: true, once: false });
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('click', unlock);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.unlocked && this.ctx) {
      try {
        // Silent buffer unlock required for iOS Safari WebKit
        const buf = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.ctx.destination);
        src.start(0);
        this.unlocked = true;
      } catch {
        // ignore
      }
      // Preload core SFX lazily after first gesture
      this.preloadCore();
    }
  }

  private preloadCore(): void {
    const core: SfxId[] = ['gem_select_1', 'gem_select_2', 'gem_take', 'card_buy', 'ui_click'];
    for (const id of core) {
      this.loadBuffer(id);
    }
  }

  public preloadAll(): void {
    for (const id of ALL_SFX) {
      this.loadBuffer(id);
    }
  }

  private loadBuffer(id: SfxId): Promise<AudioBuffer | null> {
    const existing = this.buffers.get(id);
    if (existing) return Promise.resolve(existing);
    const pending = this.loading.get(id);
    if (pending) return pending;

    const p = (async () => {
      if (!this.ctx || typeof fetch === 'undefined') return null;
      try {
        const res = await fetch(`/assets/audio/${id}.mp3`);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const decoded = await this.ctx.decodeAudioData(arr);
        this.buffers.set(id, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loading.delete(id);
      }
    })();
    this.loading.set(id, p);
    return p;
  }

  public play(id: SfxId, opts?: { volume?: number; playbackRate?: number }): void {
    if (this.sfxMuted || typeof window === 'undefined') return;
    const now = performance.now();
    const prev = this.lastPlayed.get(id) ?? 0;
    if (now - prev < 50) return; // 50ms throttle
    this.lastPlayed.set(id, now);

    this.unlock();
    if (!this.ctx) return;

    const startPlayback = (buf: AudioBuffer) => {
      if (!this.ctx || this.sfxMuted) return;
      try {
        const src = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        src.buffer = buf;
        src.playbackRate.value = opts?.playbackRate ?? 1.0;
        gain.gain.value = opts?.volume ?? 0.65;
        src.connect(gain);
        gain.connect(this.ctx.destination);
        this.activeSources.add(src);
        src.onended = () => {
          this.activeSources.delete(src);
          try {
            src.disconnect();
            gain.disconnect();
          } catch {
            // ignore
          }
        };
        src.start(0);
      } catch {
        // ignore playback errors
      }
    };

    const cached = this.buffers.get(id);
    if (cached) {
      startPlayback(cached);
    } else {
      this.loadBuffer(id).then((buf) => {
        if (buf) startPlayback(buf);
      });
    }
  }

  public playSpiralClacks(count: number): void {
    if (this.sfxMuted || typeof window === 'undefined') return;
    const steps = Math.min(8, Math.max(1, count));
    for (let i = 0; i < steps; i++) {
      const tid = setTimeout(() => {
        this.clackTimers.delete(tid);
        this.play(i % 2 === 0 ? 'gem_select_1' : 'gem_select_2', {
          volume: 0.45,
          playbackRate: 0.85 + i * 0.08,
        });
      }, i * 50);
      this.clackTimers.add(tid);
    }
  }

  public toggleSfxMute(): boolean {
    this.sfxMuted = !this.sfxMuted;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTE_SFX_KEY, this.sfxMuted ? '1' : '0');
      } catch {
        // ignore
      }
    }
    return this.sfxMuted;
  }

  public toggleBgmMute(): boolean {
    this.bgmMuted = !this.bgmMuted;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTE_BGM_KEY, this.bgmMuted ? '1' : '0');
      } catch {
        // ignore
      }
    }
    return this.bgmMuted;
  }

  public vibrate(ms: number | number[]): void {
    if (typeof navigator === 'undefined') return;
    try {
      navigator.vibrate?.(ms);
    } catch {
      // iOS Safari safely ignores vibrate
    }
  }

  public disposeMatch(): void {
    for (const tid of this.clackTimers) {
      clearTimeout(tid);
    }
    this.clackTimers.clear();
    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeSources.clear();
  }
}

export const audioManager = new AudioManagerImpl();
