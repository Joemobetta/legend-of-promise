// Guard for pass 12 (Hour 4): every Home Base interactable must sit on open ground that is easy to
// reach on foot from the town spawn, and every vendor sprite must stand on a free tile.
// Uses the same collision rule as the game (townSolidAt) on a 2px flood fill, so narrow seams that a
// coarse grid misses are measured honestly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_GRID, TOWN_TILE, TOWN_POINTS, TOWN_NPC, TOWN_VENDOR_POS, townSolidAt } from './layouts.js';

const W = Math.ceil((TOWN_GRID[0].length * TOWN_TILE) / 2);
const H = Math.ceil((TOWN_GRID.length * TOWN_TILE) / 2);
const STEP = 2;
const SPAWN = { x: 480, y: 520 };

function floodFromSpawn() {
  const seen = new Uint8Array(W * H);
  const start = Math.round(SPAWN.y / STEP) * W + Math.round(SPAWN.x / STEP);
  assert.equal(townSolidAt(SPAWN.x, SPAWN.y), false, 'town spawn must be on free ground');
  seen[start] = 1;
  const q = [start];
  for (let h = 0; h < q.length; h += 1) {
    const k = q[h];
    const c = k % W;
    const r = (k - c) / W;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= W || nr >= H) continue;
      const nk = nr * W + nc;
      if (seen[nk] || townSolidAt(nc * STEP, nr * STEP)) continue;
      seen[nk] = 1;
      q.push(nk);
    }
  }
  return seen;
}

function reach(seen, px, py, rad) {
  let cells = 0;
  let nearest = Infinity;
  const c0 = Math.max(0, Math.floor((px - rad) / STEP));
  const c1 = Math.min(W - 1, Math.ceil((px + rad) / STEP));
  const r0 = Math.max(0, Math.floor((py - rad) / STEP));
  const r1 = Math.min(H - 1, Math.ceil((py + rad) / STEP));
  for (let r = r0; r <= r1; r += 1) {
    for (let c = c0; c <= c1; c += 1) {
      if (!seen[r * W + c]) continue;
      const d = Math.hypot(c * STEP - px, r * STEP - py);
      if (d <= rad) {
        cells += 1;
        if (d < nearest) nearest = d;
      }
    }
  }
  return { cells, nearest };
}

test('every Home Base interact point is easy to reach on foot', () => {
  const seen = floodFromSpawn();
  const points = [
    ['house door', TOWN_POINTS.houseDoor, 52],
    ['produce seller', TOWN_NPC.produce.interact, 60],
    ['potion seller', TOWN_NPC.potion.interact, 64],
    ['blacksmith', TOWN_NPC.smith.interact, 68],
    ['depths gate', TOWN_POINTS.depthsGate, 52],
  ];
  for (const [name, pt, rad] of points) {
    const r = reach(seen, pt.x, pt.y, rad);
    assert.ok(r.cells >= 100, `${name}: only ${r.cells} reachable cells in prompt range ${rad}px`);
    assert.ok(r.nearest <= 8, `${name}: nearest reachable cell is ${Math.round(r.nearest)}px away`);
  }
});

test('vendor sprites stand on free ground', () => {
  for (const [key, pos] of Object.entries(TOWN_VENDOR_POS)) {
    assert.equal(townSolidAt(pos.x, pos.y), false, `${key} vendor sprite at (${pos.x},${pos.y}) stands on a blocked tile`);
  }
});
