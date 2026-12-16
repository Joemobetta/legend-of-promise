// Drawing helpers: pixel sprites from text patterns, JRPG windows, text and bars.
export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Build a sprite from rows of characters and a color palette. '.' is transparent.
export function makeSprite(rows, palette, scale = 1) {
  const height = rows.length;
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const color = palette[ch];
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    });
  });
  return canvas;
}

export function flipSprite(sprite) {
  const canvas = document.createElement('canvas');
  canvas.width = sprite.width;
  canvas.height = sprite.height;
  const ctx = canvas.getContext('2d');
  ctx.translate(sprite.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(sprite, 0, 0);
  return canvas;
}

export function drawWindow(ctx, x, y, w, h, options = {}) {
  const { fill = '#141a2f', border = '#e9d8a6', accent = '#7c6a3f', alpha = 0.94 } = options;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 5.5, y + 5.5, w - 11, h - 11);
  ctx.fillStyle = border;
  for (const [cx, cy] of [
    [x + 3, y + 3],
    [x + w - 5, y + 3],
    [x + 3, y + h - 5],
    [x + w - 5, y + h - 5],
  ]) {
    ctx.fillRect(cx, cy, 2, 2);
  }
  ctx.restore();
}

export function drawText(ctx, text, x, y, options = {}) {
  const {
    size = 14,
    color = '#f6f0df',
    align = 'left',
    baseline = 'top',
    weight = 'normal',
    shadow = true,
    font = FONT,
  } = options;
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (shadow) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillText(text, x + 1, y + 1);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function wrapText(ctx, text, maxWidth, font = `15px ${FONT}`) {
  ctx.save();
  ctx.font = font;
  const lines = [];
  for (const paragraph of String(text).split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    lines.push(line);
  }
  ctx.restore();
  return lines;
}

export function drawBar(ctx, x, y, w, h, value, max, color, back = '#0b0f1d') {
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  const ratio = max > 0 ? clamp(value / max, 0, 1) : 0;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.round(w * ratio), h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}
