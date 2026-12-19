// Floor reachability audit (DRAFT, Hour 1). Uses the same walk model as the server repair
// (reachableCellsForRoom in game.js: solids + pillars, HERO_RADIUS, INTERACT_RANGE).
// Local: fresh generated floors 1..50 — reachability, determinism, repair idempotency, shared layout untouched.
// Live:  node workers/depths-room/check-reach.mjs https://legend-of-promise.pages.dev
//        checks stored floors 1..20 through /api/lop/depths/floor?depth=N.
import { pathToFileURL } from 'node:url';
import { generateFloor, layoutForDepth, repairFloorReachability, reachableCellsForRoom, INTERACT_RANGE, goodDoorSpot, spotReachesGoal, HERO_RADIUS, ENTRY_Y } from './game.js';

export function auditFloor(floor) {
  const issues = [];
  for (const rm of floor.rooms || []) {
    const i = rm.index;
    const { cells, east } = reachableCellsForRoom(floor, i);
    if (!cells.length) { issues.push(`room ${i + 1}: no reachable ground`); continue; }
    if (rm.doorEast && !east) issues.push(`room ${i + 1}: east door unreachable`);
    const near = (px, py) => cells.some((c) => Math.hypot(c.x - px, c.y - py) <= INTERACT_RANGE);
    for (const e of floor.enemies || []) {
      if (e.alive === false || e.hp === 0 || e.roomIndex !== i) continue;
      if (!near(e.x, e.y)) issues.push(`room ${i + 1}: enemy ${e.id} @${Math.round(e.x)},${Math.round(e.y)} unreachable`);
    }
    for (const key of ['chest', 'ladder']) {
      const o = floor[key];
      if (o && o.roomIndex === i && !near(o.x, o.y)) issues.push(`room ${i + 1}: ${key} unreachable`);
    }
    if (i > 0) {
      // DRAFT pass 17 (F66): a room needs at least one door landing that reaches its east exit (or the
      // chest / ladder in the last room), or the hero can be dropped into a sealed pocket forever.
      const room = floor.rooms[i];
      const spot = goodDoorSpot(room, floor, room.bounds.minX + HERO_RADIUS + 10, ENTRY_Y);
      if (!spotReachesGoal(floor, i, spot)) issues.push(`room ${i + 1}: no safe west landing`);
    }
  }
  return issues;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  let bad = 0;
  for (let d = 1; d <= 50; d++) {
    const f = generateFloor(d);
    const iss = auditFloor(f);
    if (iss.length) { bad += iss.length; console.log(`local depth ${d}: ${iss.join(' | ')}`); }
    if (JSON.stringify(generateFloor(d)) !== JSON.stringify(f)) { bad += 1; console.log(`local depth ${d}: NOT deterministic`); }
    const clone = structuredClone(f);
    if (repairFloorReachability(clone)) { bad += 1; console.log(`local depth ${d}: repair is not idempotent`); }
    if (JSON.stringify(clone) !== JSON.stringify(f)) { bad += 1; console.log(`local depth ${d}: idempotent repair still changed data`); }
    const layout = layoutForDepth(d);
    if (layout) {
      const before = JSON.stringify(layout.rooms.map((r) => r.solids || []));
      generateFloor(d);
      if (JSON.stringify(layout.rooms.map((r) => r.solids || [])) !== before) { bad += 1; console.log(`local depth ${d}: shared layout mutated`); }
    }
  }
  console.log(`LOCAL fresh floors 1-50: ${bad} issues`);
  const BASE = (process.argv[2] || '').replace(/\/$/, '');
  if (BASE) {
    let liveBad = 0;
    for (let d = 1; d <= 20; d++) {
      const res = await fetch(`${BASE}/api/lop/depths/floor?depth=${d}`);
      const data = await res.json();
      const iss = auditFloor(data.floor || {});
      if (iss.length) { liveBad += iss.length; console.log(`live depth ${d}: ${iss.join(' | ')}`); }
    }
    console.log(`LIVE stored floors 1-20: ${liveBad} issues`);
    bad += liveBad;
  }
  process.exit(bad ? 1 : 0);
}
