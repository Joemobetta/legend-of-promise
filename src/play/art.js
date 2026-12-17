// Art loading and sprite helpers for the Legend of Promise playable slice.
import { ART, FACE_ROW } from './data.js';
import { flipSprite, makeSprite } from './engine/gfx.js';

export const images = {};
export const npcs = {};
const npcImages = {};

// Approved chibi redo sheets. Wren, Maud, Elder, Cook, Hunter, Stablehand and
// Guest2 use 6x4 walk sheets (rows = down/up/left/right, columns = walk frames;
// frame 0 is idle). The rest use 4-cell row sheets in down/up/left/right order.
const NPC_SHEETS = {
  elder: { src: '/assets/play/npcs/enc-elder-walk.png', walk: true },
  cook: { src: '/assets/play/npcs/enc-cook-walk.png', walk: true },
  hunter: { src: '/assets/play/npcs/enc-hunter-walk.png', walk: true },
  herbalist: { src: '/assets/play/npcs/enc-herbalist.png' },
  scout: { src: '/assets/play/npcs/enc-scout.png' },
  tatl: { src: '/assets/play/npcs/tatl.png' },
  tael: { src: '/assets/play/npcs/tael.png' },
  wren: { src: '/assets/play/npcs/wren-walk.png', walk: true },
  maud: { src: '/assets/play/npcs/maud-walk.png', walk: true },
  sella: { src: '/assets/play/npcs/sella.png' },
  pip: { src: '/assets/play/npcs/pip.png' },
  tobin: { src: '/assets/play/npcs/tobin.png' },
  innkeeper: { src: '/assets/play/npcs/hettie.png' },
  guest1: { src: '/assets/play/npcs/corin.png' },
  guest2: { src: '/assets/play/npcs/alba-walk.png', walk: true },
  stablehand: { src: '/assets/play/npcs/joss-walk.png', walk: true },
  groom: { src: '/assets/play/npcs/fern.png' },
};
const NPC_DIR_COL = { down: 0, up: 1, left: 2, right: 3 };

// Directional 16x16 placeholder patterns from the Solara engine.
const DOWN = [
  '................',
  '.....HHHHHH.....',
  '....HHHHHHHH....',
  '....HSSSSSSH....',
  '....HSESSESH....',
  '....HSSSSSSH....',
  '.....SSSSSS.....',
  '....CCCCCCCC....',
  '...CCCCCCCCCC...',
  '...CSCCCCCCSC...',
  '...CCCCCCCCCC...',
  '....CCCCCCCC....',
  '....CCCCCCCC....',
  '....CCC..CCC....',
  '....BBB..BBB....',
  '....BBB..BBB....',
];

const UP = [
  '................',
  '.....HHHHHH.....',
  '....HHHHHHHH....',
  '....HHHHHHHH....',
  '....HHHHHHHH....',
  '....HHHHHHHH....',
  '.....HHHHHH.....',
  '....CCCCCCCC....',
  '...CCCCCCCCCC...',
  '...CSCCCCCCSC...',
  '...CCCCCCCCCC...',
  '....CCCCCCCC....',
  '....CCCCCCCC....',
  '....CCC..CCC....',
  '....BBB..BBB....',
  '....BBB..BBB....',
];

const SIDE = [
  '................',
  '.....HHHHHH.....',
  '....HHHHHHHH....',
  '....HHSSSSHH....',
  '....HHESSSHH....',
  '....HHSSSSHH....',
  '.....SSSSS......',
  '....CCCCCCC.....',
  '....CCCCCCCC....',
  '....CCCCCCSC....',
  '....CCCCCCC.....',
  '....CCCCCCC.....',
  '....CCCCCCC.....',
  '....CC.CCC......',
  '....BB.BBB......',
  '....BB.BBB......',
];

const NPC_PALETTES = {
  gran: { H: '#d8d4d8', S: '#f0c8a0', E: '#2a2030', C: '#6b5b7a', B: '#4a3a2a' },
  tobin: { H: '#7a5a3a', S: '#f2c79b', E: '#231a2a', C: '#c98a3a', B: '#4a3322' },
  wren: { H: '#a8603a', S: '#f6d3ae', E: '#2a2030', C: '#4d7a45', B: '#5a3d2a' },
  maud: { H: '#cfcfd6', S: '#e6b98f', E: '#2a2030', C: '#7a5a8a', B: '#4a3a52' },
  pip: { H: '#d9a44a', S: '#f6d3ae', E: '#2a2030', C: '#4b94c2', B: '#4a3322' },
  sella: { H: '#2f2f40', S: '#c98f66', E: '#1e1a26', C: '#7a5a37', B: '#3a2a1a' },
  stablehand: { H: '#8a5a2b', S: '#eec39c', E: '#231a2a', C: '#6f7f4a', B: '#3b2c1e' },
  groom: { H: '#3a2a4a', S: '#e8b88a', E: '#231a2a', C: '#7a5a37', B: '#3a2a2a' },
  innkeeper: { H: '#cfcfd6', S: '#e6b98f', E: '#2a2030', C: '#8f3b2d', B: '#4a3322' },
  guest1: { H: '#e0c56f', S: '#f6d3ae', E: '#2a2030', C: '#584a74', B: '#5a3d2a' },
  guest2: { H: '#2f2f40', S: '#c98f66', E: '#1e1a26', C: '#3b6840', B: '#4a3624' },
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

// Add a 1 px dark outline around a sprite so NPCs match the LOP outline rule.
function outlined(sprite) {
  const pad = 1;
  const canvas = document.createElement('canvas');
  canvas.width = sprite.width + pad * 2;
  canvas.height = sprite.height + pad * 2;
  const ctx = canvas.getContext('2d');
  const sil = document.createElement('canvas');
  sil.width = canvas.width;
  sil.height = canvas.height;
  const sctx = sil.getContext('2d');
  sctx.drawImage(sprite, pad, pad);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = '#0b0b10';
  sctx.fillRect(0, 0, sil.width, sil.height);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx || dy) ctx.drawImage(sil, dx, dy);
    }
  }
  ctx.drawImage(sprite, pad, pad);
  return canvas;
}

function buildNpcSprites() {
  for (const [key, palette] of Object.entries(NPC_PALETTES)) {
    const side = outlined(makeSprite(SIDE, palette, 2));
    npcs[key] = {
      down: outlined(makeSprite(DOWN, palette, 2)),
      up: outlined(makeSprite(UP, palette, 2)),
      left: side,
      right: outlined(flipSprite(makeSprite(SIDE, palette, 2))),
    };
  }
}

export async function loadArt() {
  const entries = await Promise.all(
    Object.entries(ART).map(async ([key, src]) => [key, await loadImage(src)])
  );
  for (const [key, img] of entries) images[key] = img;
  await Promise.all(
    Object.entries(NPC_SHEETS).map(async ([key, sheet]) => {
      npcImages[key] = await loadImage(sheet.src);
    })
  );
  buildNpcSprites();
  return images;
}

// Draw one cell of a sprite sheet. x/y/width/height are in canvas coordinates.
export function drawCell(ctx, img, col, row, cw, ch, x, y, w, h, flip = false) {
  if (!img) return;
  const sx = col * cw;
  const sy = row * ch;
  if (flip) {
    ctx.save();
    ctx.translate(Math.round(x + w), Math.round(y));
    ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, cw, ch, 0, 0, Math.round(w), Math.round(h));
    ctx.restore();
  } else {
    ctx.drawImage(img, sx, sy, cw, ch, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
}

export function drawDirectionalSprite(ctx, img, cols, row, col, x, y, size, flip = false) {
  drawCell(ctx, img, col, row, img.width / cols, img.height / 4, x, y, size, size, flip);
}

export function hasWalkSheet(key) {
  return Boolean(NPC_SHEETS[key]?.walk);
}

export function drawNpc(ctx, key, facing, x, y, size, frame = 0) {
  const sheet = NPC_SHEETS[key];
  const img = npcImages[key];
  if (sheet && img) {
    ctx.imageSmoothingEnabled = false;
    const left = Math.round(x - size / 2);
    const top = Math.round(y - (30 / 32) * size);
    if (sheet.walk) {
      const row = FACE_ROW[facing] ?? 0;
      drawCell(ctx, img, frame % 6, row, 32, 32, left, top, size, size);
    } else {
      const col = NPC_DIR_COL[facing] ?? 0;
      drawCell(ctx, img, col, 0, 32, 32, left, top, size, size);
    }
    return;
  }
  // Gran has no approved redo sheet yet, so keep the outlined placeholder.
  const set = npcs[key];
  if (!set) return;
  const sprite = set[facing] || set.down;
  // Outlined sprites are 34x34 for a 32x32 body; keep the feet on the baseline.
  const scale = size / 32;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, Math.round(x - 16 * scale - scale), Math.round(y - 30 * scale - scale), Math.round(sprite.width * scale), Math.round(sprite.height * scale));
}

export { FACE_ROW };
