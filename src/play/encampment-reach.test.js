// Guard for the Hour 2 early-game fixes: camp reachability (east bridge/spring on foot),
// quest helper reach, clean display names, and the Promise #001 objective/journal states.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAPS,
  TEXT,
  NPC_PLACEHOLDER_LINES,
  INSTANCE_NPC_TEXT,
  HOTSPOT_HINTS,
  addItem,
  createState,
  normalizeState,
  objectiveFor,
  journalFor,
  worldCells,
  ITEMS,
  CHEST_CLAIMS,
  saveSummary,
  saveSummaryLine,
} from './data.js';

const map = MAPS.encampment;

function walk(x, y) {
  const feet = [[0, 0], [-8, -4], [8, -4], [-8, 4], [8, 4]];
  for (const [fx, fy] of feet) {
    const px = x + fx;
    const py = y + fy;
    const inBounds = px >= 10 && px <= 1910 && py >= 10 && py <= 1270;
    const inExtra = (map.extraWalk || []).some((r) => px >= r.x1 + 5 && px <= r.x2 - 5 && py >= r.y1 + 5 && py <= r.y2 - 5);
    if (!inBounds && !inExtra) return false;
    for (const r of map.blocked) if (px > r.x - 14 && px < r.x + r.w + 14 && py > r.y - 14 && py < r.y + r.h + 14) return false;
    for (const c of map.blockedCircles || []) if (Math.hypot(px - c.x, py - c.y) < c.r + 12) return false;
  }
  for (const n of map.npcs) if (!n.fairy && Math.hypot(x - n.x, y - (n.y + 2)) < 34) return false;
  return true;
}

function reachableCells() {
  const step = 4;
  const cols = 1920 / step;
  const rows = 1280 / step;
  const seen = new Uint8Array(cols * rows);
  const start = [Math.round(map.spawn.x / step), Math.round(map.spawn.y / step)];
  const queue = [start];
  seen[start[1] * cols + start[0]] = 1;
  const cells = [];
  while (queue.length) {
    const [cx, cy] = queue.pop();
    cells.push([cx * step, cy * step]);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const id = ny * cols + nx;
      if (seen[id]) continue;
      seen[id] = 1;
      if (walk(nx * step, ny * step)) queue.push([nx, ny]);
    }
  }
  return cells;
}

const cells = reachableCells();

test('encampment east half is reachable on foot from the spawn', () => {
  const maxX = Math.max(...cells.map((c) => c[0]));
  assert.ok(maxX >= 1880, `east camp unreachable: max reachable x = ${maxX}`);
  const eastBank = cells.some(([x, y]) => x >= 1700 && x <= 1860 && Math.hypot(x - 1822, y - 836) <= 68);
  assert.ok(eastBank, 'spring bank has no reachable standing spot');
  const exit = map.hotspots.find((h) => h.id === 'deep-forest').autoExit;
  assert.ok(cells.some(([x, y]) => x >= exit.x1 && x <= exit.x2 && y >= exit.y1 && y <= exit.y2), 'deep-forest exit unreachable');
  const south = map.hotspots.find((h) => h.id === 'south-path').autoExit;
  assert.ok(cells.some(([x, y]) => x >= south.x1 && x <= south.x2 && y >= south.y1 && y <= south.y2), 'south-path exit unreachable');
});

test('every encampment NPC and hotspot is in reach of a reachable tile', () => {
  for (const npc of map.npcs) {
    if (npc.fairy) continue;
    const ok = cells.some(([x, y]) => Math.hypot(x - npc.x, y - (npc.y + 4)) <= 98 && walk(x, y));
    assert.ok(ok, `NPC ${npc.id} cannot be talked to on foot`);
  }
  for (const hs of map.hotspots) {
    if (hs.kind === 'exit' && hs.autoExit) continue;
    const ok = cells.some(([x, y]) => Math.hypot(x - hs.x, y - hs.y) <= (hs.radius || 44) + 22 && walk(x, y));
    assert.ok(ok, `hotspot ${hs.id} cannot be used on foot`);
  }
  assert.ok(map.hotspots.some((h) => h.kind === 'spring' && h.requiresFlag === 'promise_001_started'), 'spring hotspot missing');
});

test('no map name, hotspot label or World Map place name shows draft or placeholder text', () => {
  const bad = [];
  for (const [id, m] of Object.entries(MAPS)) {
    if (/\(draft|placeholder|pending/i.test(m.name)) bad.push(`map ${id}: ${m.name}`);
    for (const h of m.hotspots || []) if (/\(draft|placeholder|pending/i.test(h.label)) bad.push(`hotspot ${id}/${h.id}: ${h.label}`);
  }
  for (const here of ['L4-5', 'D4-5']) {
    for (const t of worldCells({ map: here, discovered: { [here]: true } }).tiles) {
      if (t.poi && /\(draft|placeholder|pending/i.test(t.poi.name)) bad.push(`world cell ${t.id}: ${t.poi.name}`);
    }
  }
  const blob = JSON.stringify([TEXT, NPC_PLACEHOLDER_LINES, INSTANCE_NPC_TEXT, HOTSPOT_HINTS]);
  if (/\(draft|placeholder|pending\./i.test(blob)) bad.push('dialogue text has draft/placeholder');
  assert.deepEqual(bad, []);
  assert.equal(MAPS['L4-8'].name, 'Southwood Path');
  assert.ok(MAPS['L4-8'].hotspots.every((h) => h.label === 'Southwood Path'));
});

test('Promise #001 objective and journal move through every stage', () => {
  const s = createState();
  assert.equal(objectiveFor(s).title, 'A quiet morning in the camp.');
  s.flags.opening_done = true;
  addItem(s, 'warm-seed-loaf', 1);
  assert.equal(objectiveFor(s).title, TEXT.objectiveLoafDelivery);
  assert.match(objectiveFor(s).sub, /campfire/);
  assert.deepEqual(journalFor(s).map((e) => e.title), ['Warm Seed-loaf']);

  s.flags.promise_001_started = true;
  let obj = objectiveFor(s);
  assert.equal(obj.eyebrow, 'PROMISE #001');
  assert.equal(obj.checklist.length, 3);
  assert.ok(obj.checklist.every((c) => !c.done));
  assert.equal(journalFor(s)[0].checklist.length, 3);

  s.flags.got_spring_water = true;
  assert.equal(objectiveFor(s).checklist[0].done, true);
  assert.equal(objectiveFor(s).checklist[1].done, false);

  s.flags.got_oven_ash = true;
  s.flags.asked_maud = true;
  s.flags.promise_001_done = true;
  obj = objectiveFor(s);
  assert.equal(obj.eyebrow, 'PROMISE #001 — KEPT');
  assert.equal(obj.title, TEXT.objectiveLoaf);
  assert.match(obj.sub, /forest path/);
  assert.equal(journalFor(s)[0].status, 'Kept');

  // Portal opened before the promise is finished still takes priority on light maps.
  const early = createState();
  early.flags.opening_done = true;
  early.flags.promise_001_started = true;
  early.flags.portal_open = true;
  assert.equal(objectiveFor(early).eyebrow, 'DARK PORTAL');
  assert.equal(objectiveFor(early).title, 'The portal is open.');
  assert.ok(journalFor(early).some((e) => e.title === 'Dark portal'));

  s.flags.portal_open = true;
  s.map = 'L4-8';
  assert.equal(objectiveFor(s).eyebrow, 'DARK PORTAL');
  s.map = 'D4-5';
  assert.equal(objectiveFor(s).title, TEXT.darkObjective);
  assert.deepEqual(journalFor(s).map((e) => e.title), ['Promise #001', 'Dark portal']);
});

test('dark-world quest step and meadery chest claim move objective and journal', () => {
  const s = createState();
  s.flags.opening_done = true;
  s.flags.promise_001_done = true;
  s.flags.portal_open = true;
  s.map = 'D4-5';
  let obj = objectiveFor(s);
  assert.equal(obj.eyebrow, 'DARK WORLD');
  assert.equal(obj.title, TEXT.darkObjective);
  let j = journalFor(s);
  assert.equal(j.find((e) => e.id === 'p2').status, 'Crossed');
  assert.equal(j.some((e) => e.id === 'p3'), false);

  // Claim the Ruined Meadery chest (D4-8).
  s.map = 'D4-8';
  s.flags.dark_chest_claimed = true;
  addItem(s, 'hollow-husk-egg', 1);
  obj = objectiveFor(s);
  assert.equal(obj.eyebrow, 'DARK WORLD');
  assert.equal(obj.title, TEXT.darkChestObjective);
  assert.equal(obj.sub, TEXT.darkChestHint);
  j = journalFor(s);
  assert.equal(j.find((e) => e.id === 'p3').status, 'Active');
  assert.match(j.find((e) => e.id === 'p3').text, /Return through the portal/);

  // Back in the light world with the claim kept: the quest is finished.
  s.map = 'L4-5';
  s.flags.dark_quest_done = true;
  obj = objectiveFor(s);
  assert.equal(obj.eyebrow, 'DARK WORLD — DONE');
  assert.equal(obj.title, TEXT.darkDoneTitle);
  assert.equal(obj.done, true);
  j = journalFor(s);
  assert.equal(j.find((e) => e.id === 'p2').status, 'Done');
  assert.equal(j.find((e) => e.id === 'p3').status, 'Done');
  assert.match(j.find((e) => e.id === 'p3').text, /Hollow Husk Egg/);

  // Re-entering the dark world after finishing keeps the quest done.
  s.map = 'D4-8';
  obj = objectiveFor(s);
  assert.equal(obj.eyebrow, 'DARK WORLD — DONE');
  j = journalFor(s);
  assert.equal(j.find((e) => e.id === 'p2').status, 'Done');
  assert.equal(j.find((e) => e.id === 'p3').status, 'Done');
});

test('meadery chest reward and flag survive save normalization; old saves get the new flag', () => {
  assert.ok(ITEMS['hollow-husk-egg']);
  assert.equal(ITEMS['hollow-husk-egg'].name, 'Hollow Husk Egg');
  assert.ok(TEXT.chestOpen.length >= 1 && TEXT.chestEmpty && TEXT.chestLocked);
  const s = createState();
  assert.equal(s.flags.dark_chest_claimed, false);
  s.flags.dark_chest_claimed = true;
  addItem(s, 'hollow-husk-egg', 1);
  const loaded = normalizeState(JSON.parse(JSON.stringify(s)));
  assert.equal(loaded.flags.dark_chest_claimed, true);
  assert.ok(loaded.items.some((i) => i.id === 'hollow-husk-egg' && i.qty === 1));
  const old = createState();
  delete old.flags.dark_chest_claimed;
  assert.equal(normalizeState(JSON.parse(JSON.stringify(old))).flags.dark_chest_claimed, false);

  // The claim table owns the D4-8 chest; a save with the claim in the light world normalizes to done.
  assert.equal(CHEST_CLAIMS['D4-8'].flag, 'dark_chest_claimed');
  assert.equal(CHEST_CLAIMS['D4-8'].item, 'hollow-husk-egg');
  assert.equal(CHEST_CLAIMS['D4-9'], undefined);
  const back = createState();
  back.map = 'L4-5';
  back.flags.dark_chest_claimed = true;
  delete back.flags.dark_quest_done;
  const norm = normalizeState(JSON.parse(JSON.stringify(back)));
  assert.equal(norm.flags.dark_quest_done, true);
  const inDark = createState();
  inDark.map = 'D4-8';
  inDark.flags.dark_chest_claimed = true;
  assert.equal(normalizeState(JSON.parse(JSON.stringify(inDark))).flags.dark_quest_done, false);
});

// DRAFT Hour 10 (F67): title Continue summary.
test('saveSummary gives place, level, objective and saved time for the title Continue line', () => {
  const now = 1_800_000_000_000;
  const s = createState();
  const fresh = saveSummary(JSON.parse(JSON.stringify(s)), now - 20_000, now);
  assert.equal(fresh.place, 'Forest Encampment');
  assert.equal(fresh.level, 1);
  assert.equal(fresh.objective, 'A quiet morning in the camp.');
  assert.equal(fresh.when, 'just now');
  assert.equal(saveSummaryLine(fresh), 'Lv 1 · Forest Encampment — A quiet morning in the camp. · saved just now');
  assert.equal(saveSummaryLine(null), '');

  assert.equal(saveSummary(JSON.parse(JSON.stringify(s)), now - 5 * 60_000, now).when, '5 min ago');
  assert.equal(saveSummary(JSON.parse(JSON.stringify(s)), now - 3 * 3600_000, now).when, '3 h ago');
  assert.equal(saveSummary(JSON.parse(JSON.stringify(s)), now - 2 * 86400_000, now).when, '2 d ago');
  assert.equal(saveSummary(JSON.parse(JSON.stringify(s)), 0, now).when, 'just now');
});

test('saveSummary follows progress (objective, level, and dark map name)', () => {
  const now = 1_800_000_000_000;
  const s = createState();
  s.flags.opening_done = true;
  s.level = 4;
  s.map = 'D4-8';
  const dark = saveSummary(JSON.parse(JSON.stringify(s)), now, now);
  assert.equal(dark.level, 4);
  // Long story map names keep only the part before " — " in the title line.
  assert.match(MAPS['D4-8'].name, / — /);
  assert.equal(dark.place, MAPS['D4-8'].name.split(' — ')[0]);
  s.map = 'D4-12';
  const longest = saveSummary(JSON.parse(JSON.stringify(s)), now, now);
  assert.equal(longest.place, 'Shadow Gravewool Commons');
  assert.ok(saveSummaryLine(longest).length < 120, saveSummaryLine(longest));
  s.map = 'D4-8';
  assert.equal(dark.objective, objectiveFor(normalizeState(JSON.parse(JSON.stringify(s)))).title);
  s.flags.promise_001_kept = true;
  s.flags.dark_chest_claimed = true;
  s.flags.dark_quest_done = true;
  const done = saveSummary(JSON.parse(JSON.stringify(s)), now, now);
  assert.match(done.objective, /./);
  assert.equal(done.objective, objectiveFor(normalizeState(JSON.parse(JSON.stringify(s)))).title);
  // Unknown map ids fall back to the real camp name.
  const odd = createState();
  odd.map = 'nowhere';
  assert.equal(saveSummary(JSON.parse(JSON.stringify(odd)), now, now).place, 'Forest Encampment');
});
