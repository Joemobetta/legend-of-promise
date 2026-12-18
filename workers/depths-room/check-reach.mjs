// Floor reachability audit (DRAFT, Hour 1).
// Local: checks fresh generated floors 1..50 for unreachable enemies / sealed east doors and checks
// that generation is deterministic and the repair is idempotent.
// Live:  node workers/depths-room/check-reach.mjs https://legend-of-promise.pages.dev
//        checks stored floors 1..20 through /api/lop/depths/floor?depth=N.
import { generateFloor, layoutForDepth } from './game.js';

const BASE = (process.argv[2] || '').replace(/\/$/, '');
const R = 12; // HERO_RADIUS
const RANGE = 110; // INTERACT_RANGE
const STEP = 4;

function analyze(floor) {
  const issues = [];
  for (const rm of floor.rooms || []) {
    const b = rm.bounds;
    const solids = rm.solids || [];
    const blocked = (x, y) => {
      if (x < b.minX + R || x > b.maxX - R || y < b.minY + R || y > b.maxY - R) return true;
      for (const s of solids) if (x + R > s.x && x - R < s.x + s.w && y + R > s.y && y - R < s.y + s.h) return true;
      return false;
    };
    const minX = b.minX + R, minY = b.minY + R;
    const cols = Math.floor((b.maxX - R - minX) / STEP) + 1;
    const rows = Math.floor((b.maxY - R - minY) / STEP) + 1;
    const seen = new Set();
    const q = [];
    const push = (i, j) => {
      if (i < 0 || j < 0 || i >= cols || j >= rows) return;
      const k = i + ',' + j;
      if (seen.has(k)) return;
      if (blocked(minX + i * STEP, minY + j * STEP)) return;
      seen.add(k);
      q.push([i, j]);
    };
    if (rm.index === 0) {
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (Math.hypot(minX + i * STEP - 384, minY + j * STEP - 340) <= 70) push(i, j);
    } else {
      for (let i = 0; i < cols && i * STEP <= 30; i++) for (let j = 0; j < rows; j++) push(i, j);
    }
    for (let h = 0; h < q.length; h++) {
      const [i, j] = q[h];
      push(i + 1, j); push(i - 1, j); push(i, j + 1); push(i, j - 1);
    }
    let east = false;
    for (let j = 0; j < rows; j++) for (let i = cols - 1; i >= 0 && (cols - 1 - i) * STEP <= 30; i--) if (seen.has(i + ',' + j)) east = true;
    if (rm.doorEast && !east) issues.push(`room ${rm.index}: east door unreachable`);
    const cells = [...seen].map((k) => k.split(',').map(Number));
    const reach = (px, py) => cells.some(([i, j]) => Math.hypot(minX + i * STEP - px, minY + j * STEP - py) <= RANGE);
    for (const e of floor.enemies || []) {
      if (e.alive === false || e.roomIndex !== rm.index) continue;
      if (!reach(e.x, e.y)) issues.push(`room ${rm.index}: enemy ${e.id} @${Math.round(e.x)},${Math.round(e.y)} unreachable`);
    }
    const pts = [floor.chest, floor.ladder].filter((p) => p && (p.roomIndex ?? floor.rooms.indexOf(p)) >= 0);
    for (const p of pts) {
      const ri = p.roomIndex ?? (floor.rooms || []).findIndex((r) => r.roomId === p.roomId || r.id === p.roomId);
      if (ri === rm.index && !reach(p.x, p.y)) issues.push(`room ${rm.index}: ${p === floor.chest ? 'chest' : 'ladder'} unreachable`);
    }
  }
  return issues;
}

let bad = 0;
for (let d = 1; d <= 50; d++) {
  const f = generateFloor(d);
  const iss = analyze(f);
  if (iss.length) { bad += iss.length; console.log(`local depth ${d}: ${iss.join(' | ')}`); }
  const again = JSON.stringify(generateFloor(d));
  if (again !== JSON.stringify(f)) { bad += 1; console.log(`local depth ${d}: NOT deterministic`); }
  const layout = layoutForDepth(d);
  if (layout) {
    const before = JSON.stringify(layout.rooms.map((r) => r.solids || []));
    generateFloor(d);
    if (JSON.stringify(layout.rooms.map((r) => r.solids || [])) !== before) { bad += 1; console.log(`local depth ${d}: shared layout mutated`); }
  }
}
console.log(`LOCAL fresh floors 1-50: ${bad} issues`);

if (BASE) {
  let liveBad = 0;
  for (let d = 1; d <= 20; d++) {
    const res = await fetch(`${BASE}/api/lop/depths/floor?depth=${d}`);
    const data = await res.json();
    const iss = analyze(data.floor || {});
    if (iss.length) { liveBad += iss.length; console.log(`live depth ${d}: ${iss.join(' | ')}`); }
  }
  console.log(`LIVE stored floors 1-20: ${liveBad} issues`);
  bad += liveBad;
}
process.exit(bad ? 1 : 0);
