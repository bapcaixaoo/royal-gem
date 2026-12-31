import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import ffmpegPath from 'ffmpeg-static';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const SHARED_ASSETS = path.resolve(REPO_ROOT, '../../shared_assets');
const OUT_ROOT = path.join(REPO_ROOT, 'client/public/assets');
const MAX_TOTAL_BYTES = 3.5 * 1024 * 1024;

if (!ffmpegPath) {
  throw new Error('ffmpeg-static binary path not found.');
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function toSlug(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
}

const imageEntries = [
  // Gems
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (Red)/pieceRed_border00.png', dest: 'gems/ruby.webp', w: 96, h: 96, q: 82, cat: 'gems' },
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (Blue)/pieceBlue_border01.png', dest: 'gems/sapphire.webp', w: 96, h: 96, q: 82, cat: 'gems' },
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (Green)/pieceGreen_border02.png', dest: 'gems/emerald.webp', w: 96, h: 96, q: 82, cat: 'gems' },
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (White)/pieceWhite_border03.png', dest: 'gems/diamond.webp', w: 96, h: 96, q: 82, cat: 'gems' },
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (Black)/pieceBlack_border04.png', dest: 'gems/onyx.webp', w: 96, h: 96, q: 82, cat: 'gems' },
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (Purple)/piecePurple_border05.png', dest: 'gems/pearl.webp', w: 96, h: 96, q: 82, cat: 'gems' },
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (Yellow)/pieceYellow_border06.png', dest: 'gems/gold.webp', w: 96, h: 96, q: 82, cat: 'gems' },
  { src: 'kenney_2D_raw/kenney_puzzle-pack-2/PNG/Coins/coin_01.png', dest: 'gems/gold_coin.webp', w: 64, h: 64, q: 82, cat: 'gems' },

  // Chips
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Chips/chipRedWhite_border.png', dest: 'chips/ruby.webp', w: 64, h: 64, q: 82, cat: 'chips' },
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Chips/chipBlue_border.png', dest: 'chips/sapphire.webp', w: 64, h: 64, q: 82, cat: 'chips' },
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Chips/chipGreen_border.png', dest: 'chips/emerald.webp', w: 64, h: 64, q: 82, cat: 'chips' },
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Chips/chipWhite_border.png', dest: 'chips/diamond.webp', w: 64, h: 64, q: 82, cat: 'chips' },
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Chips/chipBlackWhite_border.png', dest: 'chips/onyx.webp', w: 64, h: 64, q: 82, cat: 'chips' },

  // Card backs
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Cards/cardBack_green3.png', dest: 'cards/back_t1.webp', w: 140, h: 200, q: 82, cat: 'cards' },
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Cards/cardBack_blue3.png', dest: 'cards/back_t2.webp', w: 140, h: 200, q: 82, cat: 'cards' },
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Cards/cardBack_red3.png', dest: 'cards/back_t3.webp', w: 140, h: 200, q: 82, cat: 'cards' },
  { src: 'kenney_2D_raw/kenney_boardgame-pack/PNG/Cards/cardBack_red5.png', dest: 'cards/back_royal.webp', w: 140, h: 200, q: 82, cat: 'cards' },
];

// 34 board-game icons
const boardGameIcons = [
  'crown_a', 'crown_b', 'suit_diamonds', 'suit_hearts', 'suit_clubs', 'suit_spades',
  'hexagon', 'rhombus', 'card_add', 'cards_stack', 'cards_shuffle',
  'arrow_rotate', 'arrow_clockwise', 'hand_token', 'hand_card', 'lock_closed',
  'award', 'book_open', 'hourglass', 'pouch', 'token_add', 'token_give',
  'token_remove', 'shield',
  'chess_queen', 'chess_king', 'chess_bishop', 'chess_rook',
  'cards_fan', 'tokens_stack', 'sword', 'dice_shield',
  'tag_1', 'tag_2', 'tag_3', 'tag_4', 'tag_5', 'tag_6', 'tag_7', 'tag_8', 'tag_9', 'tag_10',
];
for (const icon of boardGameIcons) {
  imageEntries.push({
    src: `kenney_2D_raw/kenney_board-game-icons/PNG/Double (128px)/${icon}.png`,
    dest: `ui/${toSlug(icon)}.webp`,
    w: 64,
    h: 64,
    q: 84,
    cat: 'ui',
  });
}

// 16 base game icons
const baseIcons = [
  'trophy', 'star', 'audioOn', 'audioOff', 'multiplayer', 'singleplayer',
  'home', 'return', 'information', 'checkmark', 'cross', 'warning',
  'share2', 'gear', 'arrowLeft', 'arrowRight',
];
for (const icon of baseIcons) {
  imageEntries.push({
    src: `kenney_2D_raw/kenney_game-icons-expansion/Game icons (base)/PNG/White/2x/${icon}.png`,
    dest: `ui/${toSlug(icon)}.webp`,
    w: 64,
    h: 64,
    q: 84,
    cat: 'ui',
  });
}

// 4 expansion game icons
const expansionIcons = ['diamond', 'coin', 'userRobot', 'flag'];
for (const icon of expansionIcons) {
  imageEntries.push({
    src: `kenney_2D_raw/kenney_game-icons-expansion/PNG/White/2x/${icon}.png`,
    dest: `ui/${toSlug(icon)}.webp`,
    w: 64,
    h: 64,
    q: 84,
    cat: 'ui',
  });
}

// 6 emote pings
const emotes = ['emote_faceHappy', 'emote_idea', 'emote_exclamation', 'emote_star', 'emote_laugh', 'emote_drops'];
for (const emote of emotes) {
  imageEntries.push({
    src: `kenney_2D_raw/kenney_emotes-pack/PNG/Vector/Style 2/${emote}.png`,
    dest: `ui/${toSlug(emote)}.webp`,
    w: 96,
    h: 96,
    q: 85,
    cat: 'ui',
  });
}

// 12 VFX sprite sheets (keep native pixel dimensions so cols*rows divides cleanly)
const vfxEntries = [
  { id: 'gem_pickup', src: 'px_vfx2/effects/ui/gem-pickup/lit/grid/sprite-sheet.png', file: 'gem_pickup.webp', cols: 8, rows: 2, frameCount: 14, fps: 18 },
  { id: 'card_reveal', src: 'px_vfx2/effects/ui/card-reveal-flash/lit/grid/sprite-sheet.png', file: 'card_reveal.webp', cols: 8, rows: 2, frameCount: 13, fps: 18 },
  { id: 'board_refill', src: 'px_vfx2/effects/ui/respawn-shimmer/lit/grid/sprite-sheet.png', file: 'board_refill.webp', cols: 8, rows: 2, frameCount: 14, fps: 18 },
  { id: 'buy_ruby', src: 'px_vfx1/sheets/fire/fire_nova.png', file: 'buy_ruby.webp', cols: 10, rows: 1, frameCount: 10, fps: 16 },
  { id: 'buy_sapphire', src: 'px_vfx1/sheets/water/water_nova.png', file: 'buy_sapphire.webp', cols: 10, rows: 1, frameCount: 10, fps: 16 },
  { id: 'buy_emerald', src: 'px_vfx1/sheets/nature/nature_nova.png', file: 'buy_emerald.webp', cols: 10, rows: 1, frameCount: 10, fps: 16 },
  { id: 'buy_diamond', src: 'px_vfx1/sheets/ice/ice_nova.png', file: 'buy_diamond.webp', cols: 10, rows: 1, frameCount: 10, fps: 16 },
  { id: 'buy_onyx', src: 'px_vfx1/sheets/shadow/shadow_nova.png', file: 'buy_onyx.webp', cols: 10, rows: 1, frameCount: 10, fps: 16 },
  { id: 'royal_claim', src: 'px_vfx1/sheets/holy/holy_nova.png', file: 'royal_claim.webp', cols: 10, rows: 1, frameCount: 10, fps: 16 },
  { id: 'privilege_use', src: 'px_vfx1/sheets/arcane/arcane_sigil.png', file: 'privilege_use.webp', cols: 8, rows: 1, frameCount: 8, fps: 16 },
  { id: 'victory_complete', src: 'px_vfx2/effects/ui/quest-complete/lit/grid/sprite-sheet.png', file: 'victory_complete.webp', cols: 8, rows: 2, frameCount: 14, fps: 16 },
  { id: 'victory_stars', src: 'px_vfx2/effects/ui/star-burst-pickup/lit/grid/sprite-sheet.png', file: 'victory_stars.webp', cols: 8, rows: 2, frameCount: 12, fps: 18 },
];

// 18 Audio SFX -> MP3 (mono, iOS Safari compatible)
const audioEntries = [
  { id: 'gem_select_1', src: 'kenney_2D_raw/kenney_boardgame-pack/Bonus/chipsCollide1.ogg', bitrate: '64k' },
  { id: 'gem_select_2', src: 'kenney_2D_raw/kenney_boardgame-pack/Bonus/chipsCollide2.ogg', bitrate: '64k' },
  { id: 'gem_take', src: 'kenney_2D_raw/kenney_boardgame-pack/Bonus/chipsCollide3.ogg', bitrate: '64k' },
  { id: 'card_buy', src: 'kenney_2D_raw/kenney_boardgame-pack/Bonus/cardPlace1.ogg', bitrate: '64k' },
  { id: 'card_reserve', src: 'kenney_2D_raw/kenney_boardgame-pack/Bonus/cardSlide1.ogg', bitrate: '64k' },
  { id: 'card_flip', src: 'kenney_2D_raw/kenney_boardgame-pack/Bonus/cardSlide2.ogg', bitrate: '64k' },
  { id: 'board_refill', src: 'kenney_2D_raw/kenney_boardgame-pack/Bonus/dieShuffle1.ogg', bitrate: '64k' },
  { id: 'royal_claim', src: 'kenney_raw/kenney_rpg-audio/Audio/handleCoins.ogg', bitrate: '64k' },
  { id: 'privilege_gain', src: 'kenney_raw/kenney_rpg-audio/Audio/bookFlip1.ogg', bitrate: '64k' },
  { id: 'privilege_use', src: 'kenney_raw/kenney_rpg-audio/Audio/bookOpen.ogg', bitrate: '64k' },
  { id: 'steal_gem', src: 'kenney_raw/kenney_rpg-audio/Audio/metalClick.ogg', bitrate: '64k' },
  { id: 'extra_turn', src: 'kenney_raw/kenney_interface-sounds/Audio/maximize_006.ogg', bitrate: '64k' },
  { id: 'ui_confirm', src: 'kenney_raw/kenney_interface-sounds/Audio/confirmation_001.ogg', bitrate: '64k' },
  { id: 'ui_error', src: 'kenney_raw/kenney_interface-sounds/Audio/error_001.ogg', bitrate: '64k' },
  { id: 'emote_ping', src: 'kenney_raw/kenney_interface-sounds/Audio/pluck_001.ogg', bitrate: '64k' },
  { id: 'ui_click', src: 'kenney_raw/kenney_ui-audio/Audio/click1.ogg', bitrate: '64k' },
  { id: 'match_win', src: 'SFX_raw/zd_victory_fanfare.wav', bitrate: '80k' },
  { id: 'match_lose', src: 'SFX_raw/zd_defeat_sting.wav', bitrate: '80k' },
];

async function run() {
  ensureDir(OUT_ROOT);
  const manifestAssets = [];
  const categoryStats = {};

  function record(cat, relPath, rawBytes, compressedBytes) {
    manifestAssets.push({ path: relPath, category: cat, rawBytes, compressedBytes });
    if (!categoryStats[cat]) {
      categoryStats[cat] = { count: 0, rawBytes: 0, compressedBytes: 0 };
    }
    categoryStats[cat].count += 1;
    categoryStats[cat].rawBytes += rawBytes;
    categoryStats[cat].compressedBytes += compressedBytes;
  }

  // 1. Images
  for (const item of imageEntries) {
    const srcPath = path.join(SHARED_ASSETS, item.src);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Missing source image: ${srcPath}`);
    }
    const outPath = path.join(OUT_ROOT, item.dest);
    ensureDir(path.dirname(outPath));
    const rawBytes = fs.statSync(srcPath).size;
    await sharp(srcPath)
      .resize(item.w, item.h, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: item.q, alphaQuality: 90, effort: 4 })
      .toFile(outPath);
    const compressedBytes = fs.statSync(outPath).size;
    record(item.cat, `/assets/${item.dest}`, rawBytes, compressedBytes);
  }

  // 2. VFX Sprite-sheets
  const vfxDir = path.join(OUT_ROOT, 'vfx');
  ensureDir(vfxDir);
  const vfxManifest = [];
  for (const item of vfxEntries) {
    const srcPath = path.join(SHARED_ASSETS, item.src);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Missing source VFX: ${srcPath}`);
    }
    const meta = await sharp(srcPath).metadata();
    const width = meta.width;
    const height = meta.height;
    if (!width || !height) {
      throw new Error(`Could not read dimensions for ${item.src}`);
    }
    if (width % item.cols !== 0 || height % item.rows !== 0) {
      throw new Error(
        `VFX grid mismatch for ${item.id}: ${width}x${height} not divisible by ${item.cols}x${item.rows}`
      );
    }
    const frameW = width / item.cols;
    const frameH = height / item.rows;
    const outPath = path.join(vfxDir, item.file);
    const rawBytes = fs.statSync(srcPath).size;
    await sharp(srcPath)
      .webp({ quality: 88, alphaQuality: 95, effort: 4 })
      .toFile(outPath);
    const compressedBytes = fs.statSync(outPath).size;
    record('vfx', `/assets/vfx/${item.file}`, rawBytes, compressedBytes);
    vfxManifest.push({
      id: item.id,
      file: item.file,
      src: `/assets/vfx/${item.file}`,
      width,
      height,
      cols: item.cols,
      rows: item.rows,
      frameCount: item.frameCount,
      frameW,
      frameH,
      fps: item.fps,
    });
  }
  const vfxManifestPath = path.join(vfxDir, 'vfx-manifest.json');
  fs.writeFileSync(vfxManifestPath, JSON.stringify(vfxManifest, null, 2));

  // 3. Audio SFX -> MP3
  const audioDir = path.join(OUT_ROOT, 'audio');
  ensureDir(audioDir);
  for (const item of audioEntries) {
    const srcPath = path.join(SHARED_ASSETS, item.src);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Missing source audio: ${srcPath}`);
    }
    const outFile = `${item.id}.mp3`;
    const outPath = path.join(audioDir, outFile);
    const rawBytes = fs.statSync(srcPath).size;

    // Trim trailing silence gently; fall back to untrimmed if result is too tiny
    try {
      execFileSync(
        ffmpegPath,
        [
          '-y',
          '-loglevel', 'error',
          '-i', srcPath,
          '-af', 'areverse,silenceremove=start_periods=1:start_silence=0.05:start_threshold=-45dB,areverse',
          '-ac', '1',
          '-ar', '44100',
          '-b:a', item.bitrate,
          outPath,
        ],
        { stdio: 'pipe' }
      );
      if (!fs.existsSync(outPath) || fs.statSync(outPath).size < 500) {
        throw new Error('Trimmed output too small, retrying without trim');
      }
    } catch {
      execFileSync(
        ffmpegPath,
        [
          '-y',
          '-loglevel', 'error',
          '-i', srcPath,
          '-ac', '1',
          '-ar', '44100',
          '-b:a', item.bitrate,
          outPath,
        ],
        { stdio: 'pipe' }
      );
    }
    const compressedBytes = fs.statSync(outPath).size;
    record('audio', `/assets/audio/${outFile}`, rawBytes, compressedBytes);
  }

  // Ensure zero .ogg or .wav left in audio dir
  for (const f of fs.readdirSync(audioDir)) {
    if (!f.endsWith('.mp3')) {
      fs.unlinkSync(path.join(audioDir, f));
    }
  }

  // Calculate totals
  const totalRawBytes = manifestAssets.reduce((s, a) => s + a.rawBytes, 0);
  const totalCompressedBytes = manifestAssets.reduce((s, a) => s + a.compressedBytes, 0);

  const manifest = {
    generatedAt: new Date().toISOString(),
    totalCount: manifestAssets.length,
    totalRawBytes,
    totalCompressedBytes,
    limitBytes: MAX_TOTAL_BYTES,
    categories: categoryStats,
    assets: manifestAssets,
  };
  fs.writeFileSync(path.join(OUT_ROOT, 'assets-manifest.json'), JSON.stringify(manifest, null, 2));

  // Print table
  console.log('\n=== ROYAL GEM DUEL ASSET COMPRESSION SUMMARY ===');
  console.log('Category'.padEnd(12) + 'Count'.padEnd(8) + 'Before (KB)'.padEnd(14) + 'After (KB)'.padEnd(14) + 'Ratio');
  console.log('-'.repeat(58));
  for (const [cat, st] of Object.entries(categoryStats)) {
    const beforeKB = (st.rawBytes / 1024).toFixed(1);
    const afterKB = (st.compressedBytes / 1024).toFixed(1);
    const ratio = st.rawBytes > 0 ? ((1 - st.compressedBytes / st.rawBytes) * 100).toFixed(1) + '%' : '0%';
    console.log(cat.padEnd(12) + String(st.count).padEnd(8) + beforeKB.padEnd(14) + afterKB.padEnd(14) + ratio);
  }
  console.log('-'.repeat(58));
  const totalBeforeMB = (totalRawBytes / (1024 * 1024)).toFixed(2);
  const totalAfterMB = (totalCompressedBytes / (1024 * 1024)).toFixed(2);
  const totalAfterKB = (totalCompressedBytes / 1024).toFixed(1);
  console.log(
    'TOTAL'.padEnd(12) +
    String(manifestAssets.length).padEnd(8) +
    `${(totalRawBytes / 1024).toFixed(1)} (${totalBeforeMB} MB) -> ${totalAfterKB} KB (${totalAfterMB} MB)`
  );

  if (totalCompressedBytes > MAX_TOTAL_BYTES) {
    throw new Error(`Total assets ${totalAfterMB} MB exceed limit 3.50 MB!`);
  }
  console.log(`PASS: ${manifestAssets.length} assets compressed cleanly (${totalAfterMB} MB <= 3.50 MB).\n`);
}

run().catch((err) => {
  console.error('sync-assets failed:', err);
  process.exit(1);
});
