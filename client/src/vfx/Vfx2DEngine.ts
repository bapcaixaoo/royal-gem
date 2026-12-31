interface VfxManifestItem {
  id: string;
  file: string;
  src: string;
  width: number;
  height: number;
  cols: number;
  rows: number;
  frameCount: number;
  frameW: number;
  frameH: number;
  fps: number;
}

interface ActiveSprite {
  active: boolean;
  meta: VfxManifestItem | null;
  img: HTMLImageElement | null;
  x: number;
  y: number;
  scale: number;
  elapsed: number;
  duration: number;
}

interface ActiveParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  elapsed: number;
  life: number;
}

const MAX_SPRITES = 24;
const MAX_PARTICLES = 90;

export class Vfx2DEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private manifest = new Map<string, VfxManifestItem>();
  private images = new Map<string, HTMLImageElement>();
  private sprites: ActiveSprite[] = [];
  private particles: ActiveParticle[] = [];
  private rafId: number | null = null;
  private lastTs = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private loaded = false;

  constructor() {
    for (let i = 0; i < MAX_SPRITES; i++) {
      this.sprites.push({
        active: false,
        meta: null,
        img: null,
        x: 0,
        y: 0,
        scale: 1,
        elapsed: 0,
        duration: 0.6,
      });
    }
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        color: '#2DD4BF',
        elapsed: 0,
        life: 0.5,
      });
    }
  }

  public attach(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    if (!this.loaded) {
      this.loaded = true;
      this.loadManifest();
    }
  }

  public detach(): void {
    this.stopLoop();
    this.canvas = null;
    this.ctx = null;
  }

  public resize(): void {
    if (!this.canvas || typeof window === 'undefined') return;
    this.dpr = Math.min(1.75, window.devicePixelRatio || 1);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    if (this.ctx) {
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
  }

  private async loadManifest(): Promise<void> {
    if (typeof fetch === 'undefined') return;
    try {
      const res = await fetch('/assets/vfx/vfx-manifest.json');
      if (!res.ok) return;
      const items = (await res.json()) as VfxManifestItem[];
      for (const item of items) {
        this.manifest.set(item.id, item);
        const img = new Image();
        img.decoding = 'async';
        img.src = item.src;
        this.images.set(item.id, img);
      }
    } catch {
      // ignore offline load failures
    }
  }

  public spawnSprite(id: string, x?: number, y?: number, scale = 1.6): void {
    if (typeof document !== 'undefined' && document.hidden) return;
    const meta = this.manifest.get(id);
    const img = this.images.get(id);
    if (!meta || !img || !img.complete || img.naturalWidth === 0) return;

    const slot = this.sprites.find((s) => !s.active);
    if (!slot) return;

    slot.active = true;
    slot.meta = meta;
    slot.img = img;
    slot.x = x ?? this.width * 0.5;
    slot.y = y ?? this.height * 0.45;
    slot.scale = scale;
    slot.elapsed = 0;
    slot.duration = meta.frameCount / Math.max(1, meta.fps);
    this.ensureLoop();
  }

  public spawnBurst(x: number, y: number, color: string, count = 16): void {
    if (typeof document !== 'undefined' && document.hidden) return;
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      const angle = (Math.PI * 2 * spawned) / count + (Math.random() - 0.5) * 0.4;
      const speed = 75 + Math.random() * 140;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 25;
      p.size = 3 + Math.random() * 3.5;
      p.color = color;
      p.elapsed = 0;
      p.life = 0.42 + Math.random() * 0.28;
      spawned += 1;
    }
    if (spawned > 0) this.ensureLoop();
  }

  public spawnVictoryShow(): void {
    const cx = this.width * 0.5;
    const cy = this.height * 0.36;
    this.spawnSprite('victory_complete', cx, cy, 2.2);
    this.spawnSprite('victory_stars', cx - 75, cy + 30, 1.8);
    this.spawnSprite('victory_stars', cx + 75, cy + 30, 1.8);
    this.spawnBurst(cx, cy, '#FACC15', 24);
    this.spawnBurst(cx - 70, cy + 15, '#2DD4BF', 16);
    this.spawnBurst(cx + 70, cy + 15, '#38BDF8', 16);
  }

  private ensureLoop(): void {
    if (this.rafId !== null || typeof requestAnimationFrame === 'undefined') return;
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private tick = (ts: number): void => {
    this.rafId = null;
    if (!this.ctx || (typeof document !== 'undefined' && document.hidden)) {
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    this.ctx.clearRect(0, 0, this.width, this.height);
    let anyActive = false;

    // Draw particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.elapsed += dt;
      if (p.elapsed >= p.life) {
        p.active = false;
        continue;
      }
      anyActive = true;
      p.vy += 240 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const alpha = 1 - p.elapsed / p.life;
      this.ctx.globalAlpha = alpha;
      this.ctx.fillStyle = p.color;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.globalAlpha = 1;

    // Draw sprite-sheet VFX
    for (let i = 0; i < this.sprites.length; i++) {
      const s = this.sprites[i];
      if (!s.active || !s.meta || !s.img) continue;
      s.elapsed += dt;
      if (s.elapsed >= s.duration) {
        s.active = false;
        continue;
      }
      anyActive = true;
      const frameIdx = Math.min(
        s.meta.frameCount - 1,
        Math.floor((s.elapsed / s.duration) * s.meta.frameCount)
      );
      const col = frameIdx % s.meta.cols;
      const row = Math.floor(frameIdx / s.meta.cols);
      const sx = col * s.meta.frameW;
      const sy = row * s.meta.frameH;
      const dw = s.meta.frameW * s.scale;
      const dh = s.meta.frameH * s.scale;
      this.ctx.drawImage(
        s.img,
        sx,
        sy,
        s.meta.frameW,
        s.meta.frameH,
        s.x - dw * 0.5,
        s.y - dh * 0.5,
        dw,
        dh
      );
    }

    if (anyActive) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  public disposeMatch(): void {
    this.stopLoop();
    for (let i = 0; i < this.sprites.length; i++) this.sprites[i].active = false;
    for (let i = 0; i < this.particles.length; i++) this.particles[i].active = false;
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }
}

export const vfxEngine = new Vfx2DEngine();
