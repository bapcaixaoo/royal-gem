import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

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
});
