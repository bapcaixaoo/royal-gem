import type { GemType, GridPos } from '@royal-gem/shared';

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

interface ActiveFlyingGem {
  active: boolean;
  img: HTMLImageElement | null;
  fromX: number;
  fromY: number;
  ctrlX: number;
  ctrlY: number;
  toX: number;
  toY: number;
  elapsed: number;
  delay: number;
  duration: number;
  size: number;
}

const MAX_SPRITES = 24;
const MAX_PARTICLES = 90;
const MAX_FLYING_GEMS = 18;
const GEM_IMG_KEYS: ReadonlyArray<GemType> = [
  'ruby',
  'sapphire',
  'emerald',
  'diamond',
  'onyx',
  'pearl',
  'gold',
];

export class Vfx2DEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private manifest = new Map<string, VfxManifestItem>();
  private images = new Map<string, HTMLImageElement>();
  private gemImages = new Map<GemType, HTMLImageElement>();
  private sprites: ActiveSprite[] = [];
  private particles: ActiveParticle[] = [];
  private flyingGems: ActiveFlyingGem[] = [];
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
    for (let i = 0; i < MAX_FLYING_GEMS; i++) {
      this.flyingGems.push({
        active: false,
        img: null,
        fromX: 0,
        fromY: 0,
        ctrlX: 0,
        ctrlY: 0,
        toX: 0,
        toY: 0,
        elapsed: 0,
        delay: 0,
        duration: 0.42,
        size: 30,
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
    if (typeof Image !== 'undefined') {
      for (const g of GEM_IMG_KEYS) {
        const img = new Image();
        img.decoding = 'async';
        img.src = `/assets/gems/${g}.webp`;
        this.gemImages.set(g, img);
      }
    }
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

  public spawnFlyingGem(
    gem: GemType,
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    delayMs = 0
  ): void {
    if (typeof document !== 'undefined' && document.hidden) return;
    const img = this.gemImages.get(gem);
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const slot = this.flyingGems.find((g) => !g.active);
    if (!slot) return;

    const midX = (fromX + toX) * 0.5;
    const midY = Math.min(fromY, toY) - 48;
    const curveSide = toX >= fromX ? 28 : -28;

    slot.active = true;
    slot.img = img;
    slot.fromX = fromX;
    slot.fromY = fromY;
    slot.ctrlX = midX + curveSide;
    slot.ctrlY = midY;
    slot.toX = toX;
    slot.toY = toY;
    slot.elapsed = 0;
    slot.delay = delayMs / 1000;
    slot.duration = 0.38;
    slot.size = 32;
    this.ensureLoop();
  }

  public spawnGemFlightFromBoard(
    positions: ReadonlyArray<GridPos>,
    gems: ReadonlyArray<GemType>,
    toTarget: 'my-gems' | 'opp-gems'
  ): void {
    if (typeof document === 'undefined' || !this.canvas) return;
    const destEl = document.querySelector(`[data-dock-target="${toTarget}"]`);
    const destRect = destEl?.getBoundingClientRect();
    const toX = destRect ? destRect.left + destRect.width * 0.5 : this.width * 0.5;
    const toY = destRect
      ? destRect.top + destRect.height * 0.5
      : toTarget === 'my-gems'
      ? this.height - 64
      : 32;

    positions.forEach((pos, idx) => {
      const gem = gems[idx];
      if (!gem) return;
      const cell = document.querySelector(`[data-r="${pos[0]}"][data-c="${pos[1]}"]`);
      const rect = cell?.getBoundingClientRect();
      const fromX = rect ? rect.left + rect.width * 0.5 : this.width * 0.5;
      const fromY = rect ? rect.top + rect.height * 0.5 : this.height * 0.5;
      this.spawnFlyingGem(gem, fromX, fromY, toX, toY, idx * 55);
    });
  }

  public spawnTargetFlight(
    gem: GemType,
    fromTarget: 'my-gems' | 'opp-gems' | 'center',
    toTarget: 'my-gems' | 'opp-gems' | 'center'
  ): void {
    if (typeof document === 'undefined' || !this.canvas) return;
    const pointOf = (target: 'my-gems' | 'opp-gems' | 'center') => {
      if (target === 'center') return { x: this.width * 0.5, y: this.height * 0.42 };
      const el = document.querySelector(`[data-dock-target="${target}"]`);
      const r = el?.getBoundingClientRect();
      if (r) return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
      return {
        x: this.width * 0.5,
        y: target === 'my-gems' ? this.height - 64 : 32,
      };
    };
    const from = pointOf(fromTarget);
    const to = pointOf(toTarget);
    this.spawnFlyingGem(gem, from.x, from.y, to.x, to.y, 0);
  }

  public spawnSpriteAtCell(id: string, pos: GridPos, scale = 1.75): void {
    if (typeof document === 'undefined') {
      this.spawnSprite(id, undefined, undefined, scale);
      return;
    }
    const cell = document.querySelector(`[data-r="${pos[0]}"][data-c="${pos[1]}"]`);
    const rect = cell?.getBoundingClientRect();
    if (rect) {
      this.spawnSprite(id, rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, scale);
    } else {
      this.spawnSprite(id, undefined, undefined, scale);
    }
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

    // Draw curved flying gems
    for (let i = 0; i < this.flyingGems.length; i++) {
      const g = this.flyingGems[i];
      if (!g.active || !g.img) continue;
      if (g.delay > 0) {
        g.delay -= dt;
        anyActive = true;
        continue;
      }
      g.elapsed += dt;
      if (g.elapsed >= g.duration) {
        g.active = false;
        continue;
      }
      anyActive = true;
      const rawT = g.elapsed / g.duration;
      // Ease-out cubic for snappy tactile landing
      const t = 1 - Math.pow(1 - rawT, 3);
      const inv = 1 - t;
      const x = inv * inv * g.fromX + 2 * inv * t * g.ctrlX + t * t * g.toX;
      const y = inv * inv * g.fromY + 2 * inv * t * g.ctrlY + t * t * g.toY;
      const scale = 1 + Math.sin(rawT * Math.PI) * 0.32 - rawT * 0.25;
      const drawSize = g.size * scale;
      this.ctx.save();
      this.ctx.globalAlpha = 1 - Math.pow(rawT, 3) * 0.45;
      this.ctx.shadowColor = 'rgba(250, 204, 21, 0.55)';
      this.ctx.shadowBlur = 10;
      this.ctx.drawImage(g.img, x - drawSize * 0.5, y - drawSize * 0.5, drawSize, drawSize);
      this.ctx.restore();
    }

    if (anyActive) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  public disposeMatch(): void {
    this.stopLoop();
    for (let i = 0; i < this.sprites.length; i++) this.sprites[i].active = false;
    for (let i = 0; i < this.particles.length; i++) this.particles[i].active = false;
    for (let i = 0; i < this.flyingGems.length; i++) this.flyingGems[i].active = false;
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }
}

export const vfxEngine = new Vfx2DEngine();
