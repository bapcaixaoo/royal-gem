import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BOARD_CELL_THEME,
  CARD_THEME,
  GEM_META,
  ROYAL_THEME,
} from '../client/src/constants.js';

const REPO_ROOT = path.resolve(process.cwd());
const ASSETS_DIR = path.join(REPO_ROOT, 'client/public/assets');
const AUDIO_DIR = path.join(ASSETS_DIR, 'audio');
const VFX_MANIFEST = path.join(ASSETS_DIR, 'vfx/vfx-manifest.json');
const ASSETS_MANIFEST = path.join(ASSETS_DIR, 'assets-manifest.json');

const EMOJI_REGEX = /\p{Extended_Pictographic}/u;

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

describe('Assets, Audio iOS Compatibility, Emoji & Render Config Audit', () => {
  it('all manifest assets exist, have valid WebP/MP3 magic headers, and total <= 3.5 MB', () => {
    expect(fs.existsSync(ASSETS_MANIFEST)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(ASSETS_MANIFEST, 'utf8'));
    expect(manifest.totalCompressedBytes).toBeLessThanOrEqual(3.5 * 1024 * 1024);

    let diskTotal = 0;
    for (const file of walkFiles(ASSETS_DIR)) {
      const stat = fs.statSync(file);
      expect(stat.size).toBeGreaterThan(0);
      diskTotal += stat.size;
    }
    expect(diskTotal).toBeLessThanOrEqual(3.5 * 1024 * 1024);

    for (const item of manifest.assets) {
      const rel = item.path.replace(/^\/assets\//, '');
      const full = path.join(ASSETS_DIR, rel);
      expect(fs.existsSync(full)).toBe(true);
      const buf = fs.readFileSync(full);
      expect(buf.length).toBeGreaterThan(0);
      if (full.endsWith('.webp')) {
        // WebP magic: RIFF....WEBP
        expect(buf.subarray(0, 4).toString('ascii')).toBe('RIFF');
        expect(buf.subarray(8, 12).toString('ascii')).toBe('WEBP');
      } else if (full.endsWith('.mp3')) {
        // MP3 magic: ID3 tag or MPEG sync frame (0xFF 0xFB/F3/F2/FA)
        const isId3 = buf.subarray(0, 3).toString('ascii') === 'ID3';
        const isSync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
        expect(isId3 || isSync).toBe(true);
      }
    }
  });

  it('has 100% .mp3 audio in client/public/assets/audio/ and ZERO .ogg or .wav anywhere in assets/', () => {
    const audioFiles = fs.readdirSync(AUDIO_DIR);
    expect(audioFiles.length).toBeGreaterThanOrEqual(18);
    for (const f of audioFiles) {
      expect(f.endsWith('.mp3')).toBe(true);
    }
    const allAssets = walkFiles(ASSETS_DIR);
    const forbidden = allAssets.filter((f) => /\.(ogg|wav)$/i.test(f));
    expect(forbidden).toEqual([]);
  });

  it('validates vfx-manifest.json grids divide cleanly', () => {
    expect(fs.existsSync(VFX_MANIFEST)).toBe(true);
    const items = JSON.parse(fs.readFileSync(VFX_MANIFEST, 'utf8'));
    expect(items.length).toBe(12);
    for (const item of items) {
      expect(item.width % item.cols).toBe(0);
      expect(item.height % item.rows).toBe(0);
      expect(item.frameW).toBe(item.width / item.cols);
      expect(item.frameH).toBe(item.height / item.rows);
      expect(fs.existsSync(path.join(ASSETS_DIR, 'vfx', item.file))).toBe(true);
    }
  });

  it('contains 0 Unicode emoji, 0 pixelfx_raw refs, and 0 external CDN URLs in source files', () => {
    const sourceDirs = [
      path.join(REPO_ROOT, 'shared/src'),
      path.join(REPO_ROOT, 'server/src'),
      path.join(REPO_ROOT, 'client/src'),
    ];
    for (const dir of sourceDirs) {
      for (const file of walkFiles(dir)) {
        if (!/\.(ts|tsx|css|html)$/.test(file)) continue;
        const content = fs.readFileSync(file, 'utf8');
        expect(EMOJI_REGEX.test(content), `Found emoji in ${file}`).toBe(false);
        expect(content.includes('pixelfx_raw'), `Found pixelfx_raw in ${file}`).toBe(false);
        expect(content.includes('https://cdn.'), `Found external CDN in ${file}`).toBe(false);
        expect(content.includes('fonts.googleapis.com'), `Found external font in ${file}`).toBe(false);
      }
    }
  });

  it('validates render.yaml and ensures root package.json has no sharp or ffmpeg-static', () => {
    const rootPkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
    const allDeps = { ...(rootPkg.dependencies ?? {}), ...(rootPkg.devDependencies ?? {}) };
    expect(allDeps.sharp).toBeUndefined();
    expect(allDeps['ffmpeg-static']).toBeUndefined();
    expect(rootPkg.workspaces).not.toContain('scripts');

    const renderYaml = fs.readFileSync(path.join(REPO_ROOT, 'render.yaml'), 'utf8');
    expect(renderYaml).toContain('plan: free');
    expect(renderYaml).toContain('healthCheckPath: /healthz');
  });

  it('removes mobile 2-tab switching and renders CardMarket + GemBoard5x5 simultaneously on 100dvh', () => {
    const clientSrc = path.join(REPO_ROOT, 'client/src');
    const forbidden = ['mobileTab', 'setMobileTab', 'mobile-tabs', 'tab-hidden'];
    for (const file of walkFiles(clientSrc)) {
      if (!/\.(ts|tsx|css)$/.test(file)) continue;
      const content = fs.readFileSync(file, 'utf8');
      for (const token of forbidden) {
        expect(content.includes(token), `Found forbidden 2-tab token "${token}" in ${file}`).toBe(false);
      }
    }

    const appTsx = fs.readFileSync(path.join(clientSrc, 'App.tsx'), 'utf8');
    expect(appTsx).toContain('<CardMarket');
    expect(appTsx).toContain('<GemBoard5x5');

    const themeCss = fs.readFileSync(path.join(clientSrc, 'styles/theme.css'), 'utf8');
    expect(themeCss).toContain('100dvh');
    expect(themeCss).toContain('clamp(50px, 8.6dvh, 76px)');
    expect(themeCss).toContain('min(calc(100vw - 28px), 40dvh)');
    expect(themeCss).toContain('overscroll-behavior: none');
    expect(themeCss).toContain('touch-action: manipulation');
    expect(themeCss).toContain('-webkit-tap-highlight-color: transparent');
  });

  it('defines distinct color themes for all 7 gems, 7 card bonuses, 4 royals, and verifies new board-game artwork', () => {
    const gems = ['ruby', 'sapphire', 'emerald', 'diamond', 'onyx', 'pearl', 'gold'] as const;
    expect(new Set(gems.map((g) => GEM_META[g].color)).size).toBe(7);
    expect(new Set(gems.map((g) => GEM_META[g].shapeIcon)).size).toBe(7);
    expect(new Set(gems.map((g) => BOARD_CELL_THEME[g].bg)).size).toBe(7);

    const cardBonuses = ['ruby', 'sapphire', 'emerald', 'diamond', 'onyx', 'copy_color', 'none'] as const;
    expect(new Set(cardBonuses.map((b) => CARD_THEME[b].bgGradient)).size).toBe(7);
    expect(new Set(cardBonuses.map((b) => CARD_THEME[b].accent)).size).toBe(7);

    const royalIds = ['royal_queen', 'royal_duke', 'royal_chancellor', 'royal_emperor'] as const;
    expect(new Set(royalIds.map((id) => ROYAL_THEME[id].portraitIcon)).size).toBe(4);
    expect(new Set(royalIds.map((id) => ROYAL_THEME[id].accent)).size).toBe(4);

    const manifest = JSON.parse(fs.readFileSync(ASSETS_MANIFEST, 'utf8'));
    const manifestPaths = new Set(manifest.assets.map((a: { path: string }) => a.path));
    const newIcons = [
      'chess_queen',
      'chess_king',
      'chess_bishop',
      'chess_rook',
      'cards_fan',
      'tokens_stack',
      'sword',
      'dice_shield',
    ];
    for (const icon of newIcons) {
      const rel = `/assets/ui/${icon}.webp`;
      const full = path.join(ASSETS_DIR, 'ui', `${icon}.webp`);
      expect(manifestPaths.has(rel), `Missing ${rel} in assets-manifest.json`).toBe(true);
      expect(fs.existsSync(full), `Missing ${full} on disk`).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }
  });
});
