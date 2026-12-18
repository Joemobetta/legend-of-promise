// DRAFT LOP Standard (Navi combat-engine camera): Golden Sun side/diagonal battlefield.
// Horizon + scenery upper part, lush receding ground plane lower part.
// Never: arch doorway/tunnel, top-down diamond tile grid, back wall filling screen.
// Deterministic procedural art so it can be drawn on any viewport (portrait or landscape).

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function ridge(ctx, W, baseY, amp, color, seed, step = 26) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let x = 0; x <= W + step; x += step) {
    const k = x / W;
    const y =
      baseY -
      amp * (0.55 +
        0.45 * Math.sin(k * 5.1 + seed) * Math.sin(k * 2.3 + seed * 1.7) +
        0.25 * (hash(Math.floor(x / step) + seed) - 0.5));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, baseY + 4);
  ctx.lineTo(0, baseY + 4);
  ctx.closePath();
  ctx.fill();
}

function pine(ctx, x, baseY, h, dark, light) {
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(x, baseY - h);
  ctx.lineTo(x + h * 0.34, baseY);
  ctx.lineTo(x - h * 0.34, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.moveTo(x, baseY - h);
  ctx.lineTo(x + h * 0.16, baseY - h * 0.35);
  ctx.lineTo(x - h * 0.05, baseY - h * 0.3);
  ctx.closePath();
  ctx.fill();
}

export function drawGoldenArena(ctx, W, H, t = 0, img = null) {
  const horizon = H * (W > H ? 0.42 : 0.34);
  const groundH = H - horizon;
  ctx.save();

  // DRAFT PASS 4: Navi's painted lush forest-ruin arena (cover-crop, horizon upper,
  // ground plane lower, edge pillars/braziers only; no arch, no tile grid, no back wall).
  if (img && img.complete && img.naturalWidth) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(W / iw, H / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (W - dw) / 2;
    // Keep the painted horizon near the engine horizon line on both portrait and landscape.
    const srcHorizon = ih * 0.3 * scale;
    const dy = Math.max(H - dh, Math.min(0, horizon - srcHorizon));
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.imageSmoothingEnabled = false;
    const topShade = ctx.createLinearGradient(0, 0, 0, 64);
    topShade.addColorStop(0, 'rgba(8,12,24,0.42)');
    topShade.addColorStop(1, 'rgba(8,12,24,0)');
    ctx.fillStyle = topShade;
    ctx.fillRect(0, 0, W, 64);
    const botShade = ctx.createLinearGradient(0, H - 150, 0, H);
    botShade.addColorStop(0, 'rgba(6,10,12,0)');
    botShade.addColorStop(0.55, 'rgba(6,10,12,0.3)');
    botShade.addColorStop(1, 'rgba(5,8,10,0.7)');
    ctx.fillStyle = botShade;
    ctx.fillRect(0, H - 150, W, 150);
    ctx.restore();
    return;
  }

  // 1. Sky: deep blue to warm dawn cream at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#1d3b70');
  sky.addColorStop(0.45, '#4f86ba');
  sky.addColorStop(0.8, '#b7d2de');
  sky.addColorStop(1, '#f4e3b0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon + 2);

  // Sun glow upper right.
  const sunX = W * 0.72;
  const sunY = horizon * 0.34;
  const sunR = Math.max(W, horizon) * 0.42;
  const sun = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, sunR);
  sun.addColorStop(0, 'rgba(255,246,205,0.98)');
  sun.addColorStop(0.18, 'rgba(255,228,150,0.55)');
  sun.addColorStop(1, 'rgba(255,228,150,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, horizon);

  // Drifting clouds.
  for (let i = 0; i < 6; i += 1) {
    const speed = 5 + i * 1.3;
    const span = W + 180;
    const cx = ((i * 173 + t * speed) % span) - 90;
    const cy = horizon * (0.16 + 0.1 * (i % 4));
    const cw = 44 + (i % 3) * 18;
    const ch = 9 + (i % 2) * 3;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.62)' : 'rgba(255,246,226,0.5)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.55, cy + ch * 0.35, cw * 0.68, ch * 0.85, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - cw * 0.5, cy + ch * 0.4, cw * 0.55, ch * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Distant mountain ridges (two layers) and far ruin silhouettes on the horizon.
  ridge(ctx, W, horizon + 2, horizon * 0.22, '#7d9cb8', 1.3, 34);
  ridge(ctx, W, horizon + 3, horizon * 0.15, '#54738f', 3.9, 26);
  // Far watchtower + floating ruin shards at the sides only (scenery depth, never a center doorway).
  const towerX = W * 0.16;
  ctx.fillStyle = '#4b6382';
  ctx.fillRect(towerX - 7, horizon - horizon * 0.2, 14, horizon * 0.2);
  ctx.beginPath();
  ctx.moveTo(towerX - 11, horizon - horizon * 0.2);
  ctx.lineTo(towerX, horizon - horizon * 0.265);
  ctx.lineTo(towerX + 11, horizon - horizon * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,232,170,0.7)';
  ctx.fillRect(towerX - 2, horizon - horizon * 0.155, 4, 5);
  // Floating sky-island silhouette on the right.
  const islX = W * 0.82;
  const islY = horizon * 0.28;
  ctx.fillStyle = '#41587a';
  ctx.beginPath();
  ctx.ellipse(islX, islY, W * 0.07, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(islX - W * 0.045, islY + 2);
  ctx.lineTo(islX, islY + 15);
  ctx.lineTo(islX + W * 0.035, islY + 2);
  ctx.closePath();
  ctx.fill();

  // 3. Horizon mist band + distant tree line.
  const mist = ctx.createLinearGradient(0, horizon - 18, 0, horizon + 16);
  mist.addColorStop(0, 'rgba(244,236,210,0)');
  mist.addColorStop(0.5, 'rgba(244,236,210,0.55)');
  mist.addColorStop(1, 'rgba(244,236,210,0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, horizon - 18, W, 34);
  const treeCount = Math.max(18, Math.round(W / 13));
  for (let i = 0; i < treeCount; i += 1) {
    const x = (i / (treeCount - 1)) * (W + 30) - 15;
    const h = 16 + hash(i * 3.1 + 2) * 20;
    pine(ctx, x, horizon + 3 + (i % 2), h, '#2c5449', '#3d6b52');
  }

  // 4. Ground plane: lush grass/earth receding from the horizon to the camera.
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, '#8ab55d');
  g.addColorStop(0.22, '#74a64f');
  g.addColorStop(0.55, '#5a9146');
  g.addColorStop(1, '#3b6f39');
  ctx.fillStyle = g;
  ctx.fillRect(0, horizon, W, groundH + 2);

  // Warm light pools on the field (from the side torches and the dawn sun).
  const pool = (x, y, r, alpha) => {
    const rg = ctx.createRadialGradient(x, y, 2, x, y, r);
    rg.addColorStop(0, `rgba(255,222,140,${alpha})`);
    rg.addColorStop(1, 'rgba(255,222,140,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  pool(W * 0.12, horizon + groundH * 0.34, W * 0.42, 0.2);
  pool(W * 0.88, horizon + groundH * 0.42, W * 0.42, 0.16);
  pool(W * 0.55, horizon + groundH * 0.12, W * 0.5, 0.12);

  // Soft perspective terraces (curved, organic; not a tile grid).
  ctx.strokeStyle = 'rgba(38,74,40,0.22)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 6; i += 1) {
    const p = Math.pow(i / 6, 1.55);
    const y = horizon + p * groundH;
    ctx.beginPath();
    ctx.ellipse(W * 0.5, horizon - 6, W * (0.28 + p * 0.72), p * groundH * 0.92, 0, 0.12, Math.PI - 0.12);
    ctx.stroke();
  }

  // Diagonal worn path / stone clearing where the rows stand (irregular flagstones).
  const pathPts = [
    [0.1, 0.2], [0.2, 0.26], [0.32, 0.32], [0.44, 0.4], [0.56, 0.48], [0.68, 0.56],
    [0.8, 0.64], [0.9, 0.72], [0.98, 0.82], [0.82, 0.86], [0.68, 0.74], [0.54, 0.62],
    [0.4, 0.52], [0.26, 0.44], [0.14, 0.36], [0.06, 0.3],
  ];
  ctx.fillStyle = 'rgba(168,160,128,0.42)';
  ctx.beginPath();
  pathPts.forEach(([px, py], i) => {
    const x = px * W;
    const y = horizon + py * groundH;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fill();
  // Scattered flat flagstones along the diagonal clearing.
  for (let i = 0; i < 26; i += 1) {
    const k = i / 26;
    const px = 0.12 + k * 0.8 + (hash(i * 2.7) - 0.5) * 0.16;
    const py = 0.2 + k * 0.58 + (hash(i * 5.3 + 1) - 0.5) * 0.13;
    const x = px * W;
    const y = horizon + py * groundH;
    const depth = 0.45 + py * 1.2;
    const rx = (10 + hash(i * 1.9) * 16) * depth;
    const ry = (3.2 + hash(i * 4.1) * 3.4) * depth;
    ctx.fillStyle = i % 3 ? 'rgba(196,188,158,0.72)' : 'rgba(178,172,146,0.66)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (hash(i) - 0.5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(92,84,64,0.34)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // moss on some slabs
    if (i % 4 === 0) {
      ctx.fillStyle = 'rgba(86,130,66,0.5)';
      ctx.beginPath();
      ctx.ellipse(x - rx * 0.3, y - ry * 0.2, rx * 0.42, ry * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Grass tufts, flowers, pebbles and dew sparkles (denser near the camera).
  const tuftN = Math.round(W * 0.34);
  for (let i = 0; i < tuftN; i += 1) {
    const py = hash(i * 7.3 + 0.5);
    const x = hash(i * 3.7 + 4) * W;
    const y = horizon + (0.08 + py * 0.92) * groundH;
    const scale = 0.5 + py * 1.15;
    const sway = Math.sin(t * 1.3 + i * 0.7) * 1.6 * scale;
    ctx.strokeStyle = i % 9 === 0 ? '#e9e3a0' : i % 3 === 0 ? '#3f7a3c' : '#6ba651';
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + sway * 0.4, y - 4 * scale, x + sway, y - 8 * scale);
    ctx.moveTo(x + 2 * scale, y);
    ctx.quadraticCurveTo(x + 2 * scale + sway, y - 3 * scale, x + 4 * scale + sway, y - 6 * scale);
    ctx.stroke();
    if (i % 11 === 0) {
      ctx.fillStyle = i % 2 ? '#f3e9ff' : '#ffe9a8';
      ctx.beginPath();
      ctx.arc(x + sway, y - 9 * scale, 1.4 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Tiny glowing blue crystals near the lower-left / right edges (ruin flavor).
  for (let i = 0; i < 6; i += 1) {
    const x = i < 3 ? W * (0.08 + i * 0.045) : W * (0.86 + (i - 3) * 0.035);
    const y = horizon + groundH * (0.66 + (i % 3) * 0.07);
    const glow = 0.35 + 0.25 * Math.sin(t * 2 + i * 1.7);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, 14);
    rg.addColorStop(0, `rgba(130,210,255,${glow})`);
    rg.addColorStop(1, 'rgba(130,210,255,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bfe8ff';
    ctx.beginPath();
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x + 3.5, y + 2);
    ctx.lineTo(x - 3.5, y + 2);
    ctx.closePath();
    ctx.fill();
  }

  // 5. Ruined stone pillars + torches at the far left/right edges only (frame the field; no arch).
  const drawPillar = (px, mirror) => {
    const ph = Math.min(groundH * 0.46, 132);
    const pw = Math.max(14, W * 0.045);
    const baseY = horizon + groundH * 0.1;
    // shadow
    ctx.fillStyle = 'rgba(20,36,24,0.4)';
    ctx.beginPath();
    ctx.ellipse(px, baseY + 4, pw * 1.15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // column
    const col = ctx.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0);
    col.addColorStop(0, mirror ? '#6f6a5a' : '#9a917b');
    col.addColorStop(0.55, '#857c68');
    col.addColorStop(1, mirror ? '#9a917b' : '#6a6353');
    ctx.fillStyle = col;
    ctx.fillRect(px - pw / 2, baseY - ph, pw, ph);
    // base + capital
    ctx.fillStyle = '#a39a83';
    ctx.fillRect(px - pw * 0.72, baseY - 8, pw * 1.44, 9);
    ctx.fillRect(px - pw * 0.66, baseY - ph - 8, pw * 1.32, 9);
    // stone cracks and vines
    ctx.strokeStyle = 'rgba(40,34,24,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px - pw * 0.2, baseY - ph + 14);
    ctx.lineTo(px + pw * 0.15, baseY - ph * 0.55);
    ctx.lineTo(px - pw * 0.1, baseY - ph * 0.3);
    ctx.stroke();
    ctx.strokeStyle = '#4f7d3f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - pw * 0.5, baseY - ph + 4);
    ctx.quadraticCurveTo(px - pw * 0.2, baseY - ph * 0.7, px - pw * 0.42, baseY - ph * 0.35);
    ctx.stroke();
    // torch bowl
    const bowlY = baseY - ph - 12;
    ctx.fillStyle = '#4a4033';
    ctx.beginPath();
    ctx.moveTo(px - pw * 0.42, bowlY);
    ctx.lineTo(px + pw * 0.42, bowlY);
    ctx.lineTo(px + pw * 0.28, bowlY - 8);
    ctx.lineTo(px - pw * 0.28, bowlY - 8);
    ctx.closePath();
    ctx.fill();
    // animated flame + glow
    const fl = 1 + Math.sin(t * 9 + px) * 0.18 + Math.sin(t * 15 + px * 0.7) * 0.08;
    const fg = ctx.createRadialGradient(px, bowlY - 16, 1, px, bowlY - 16, 42);
    fg.addColorStop(0, 'rgba(255,205,100,0.55)');
    fg.addColorStop(1, 'rgba(255,205,100,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(px, bowlY - 16, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8f2a';
    ctx.beginPath();
    ctx.ellipse(px, bowlY - 18, 6.2, 13 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd45a';
    ctx.beginPath();
    ctx.ellipse(px, bowlY - 15, 3.4, 8 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawPillar(W * 0.055, false);
  drawPillar(W * 0.945, true);
  // Broken ruin block at the left edge, behind the pillar.
  ctx.fillStyle = '#7b7462';
  ctx.fillRect(W * 0.1, horizon + groundH * 0.02, W * 0.075, groundH * 0.07);
  ctx.fillStyle = '#938b75';
  ctx.fillRect(W * 0.1, horizon + groundH * 0.02, W * 0.075, 4);

  // 6. Drifting pollen / fireflies (time-animated, subtle).
  for (let i = 0; i < 12; i += 1) {
    const bx = hash(i * 9.1) * W;
    const by = horizon + (0.15 + hash(i * 4.7) * 0.8) * groundH;
    const x = bx + Math.sin(t * 0.7 + i * 1.3) * 14;
    const y = by + Math.cos(t * 0.9 + i * 0.9) * 7;
    ctx.fillStyle = `rgba(255,240,170,${0.25 + 0.25 * Math.sin(t * 2 + i)})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft vignette at the very top/bottom so DOM HUD text stays readable.
  const topShade = ctx.createLinearGradient(0, 0, 0, 64);
  topShade.addColorStop(0, 'rgba(8,12,24,0.5)');
  topShade.addColorStop(1, 'rgba(8,12,24,0)');
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, W, 64);
  const botShade = ctx.createLinearGradient(0, H - 140, 0, H);
  botShade.addColorStop(0, 'rgba(6,10,12,0)');
  botShade.addColorStop(0.55, 'rgba(6,10,12,0.34)');
  botShade.addColorStop(1, 'rgba(5,8,10,0.72)');
  ctx.fillStyle = botShade;
  ctx.fillRect(0, H - 140, W, 140);

  ctx.restore();
}
