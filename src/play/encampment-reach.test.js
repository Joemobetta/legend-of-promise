// Guard for the Hour 2 early-game fixes: camp reachability (east bridge/spring on foot),
// quest helper reach, clean display names, and the Promise #001 objective/journal states.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, chooseCommand } from './combat-engine.js';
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
  STORY_ENEMIES,
  DARK_ENCOUNTERS,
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

  // Claim the Ruined Meadery chest (D4-8): step 1 of 3 done, the Rift Chimera boss is next.
  s.map = 'D4-8';
  s.flags.dark_chest_claimed = true;
  addItem(s, 'hollow-husk-egg', 1);
  obj = objectiveFor(s);
  assert.equal(obj.eyebrow, 'DARK WORLD');
  assert.equal(obj.title, TEXT.darkBossObjective);
  assert.equal(obj.sub, TEXT.darkBossHint);
  j = journalFor(s);
  assert.equal(j.find((e) => e.id === 'p3').status, 'Active');
  assert.equal(j.find((e) => e.id === 'p4').status, 'Active');
  // Back in the light world with only the chest claim: the quest is NOT finished (boss still up).
  s.map = 'L4-5';
  const half = normalizeState(JSON.parse(JSON.stringify(s)));
  assert.equal(half.flags.dark_quest_done, false);
  assert.equal(objectiveFor(half).eyebrow, 'DARK PORTAL');

  // Defeat the Rift Chimera (D4-12): the dark objective points back to the portal.
  s.map = 'D4-12';
  s.flags.dark_boss_defeated = true;
  obj = objectiveFor(s);
  assert.equal(obj.eyebrow, 'DARK WORLD');
  assert.equal(obj.title, TEXT.darkReturnObjective);
  assert.equal(obj.sub, TEXT.darkReturnHint);
  j = journalFor(s);
  // Still in the dark, so the meadery step waits for the return to the light.
  assert.equal(j.find((e) => e.id === 'p3').status, 'Active');
  assert.match(j.find((e) => e.id === 'p3').text, /Return through the portal/);
  assert.equal(j.find((e) => e.id === 'p4').status, 'Done');
  assert.equal(j.find((e) => e.id === 'p4').text, 'You defeated the Rift Chimera at Shadow Gravewool Commons.');

  // Back in the light world with the claim and the boss: the quest is finished.
  s.map = 'L4-5';
  const done = normalizeState(JSON.parse(JSON.stringify(s)));
  assert.equal(done.flags.dark_quest_done, true);
  s.flags.dark_quest_done = true;
  obj = objectiveFor(s);
  assert.equal(obj.eyebrow, 'DARK WORLD — DONE');
  assert.equal(obj.title, TEXT.darkDoneTitle);
  assert.equal(obj.done, true);
  j = journalFor(s);
  assert.equal(j.find((e) => e.id === 'p2').status, 'Done');
  assert.equal(j.find((e) => e.id === 'p3').status, 'Done');
  assert.match(j.find((e) => e.id === 'p3').text, /Hollow Husk Egg/);
  assert.equal(j.find((e) => e.id === 'p4').status, 'Done');

  // Re-entering the dark world after finishing keeps the quest done.
  s.map = 'D4-8';
  obj = objectiveFor(s);
  assert.equal(obj.eyebrow, 'DARK WORLD — DONE');
  j = journalFor(s);
  assert.equal(j.find((e) => e.id === 'p2').status, 'Done');
  assert.equal(j.find((e) => e.id === 'p3').status, 'Done');
  assert.equal(j.find((e) => e.id === 'p4').status, 'Done');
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

  // The claim table owns the D4-8 chest.
  assert.equal(CHEST_CLAIMS['D4-8'].flag, 'dark_chest_claimed');
  assert.equal(CHEST_CLAIMS['D4-8'].item, 'hollow-husk-egg');
  // A save with claim + boss back in the light world normalizes to done; claim alone does not.
  const back = createState();
  back.map = 'L4-5';
  back.flags.dark_chest_claimed = true;
  back.flags.dark_boss_defeated = true;
  delete back.flags.dark_quest_done;
  const norm = normalizeState(JSON.parse(JSON.stringify(back)));
  assert.equal(norm.flags.dark_quest_done, true);
  const claimOnly = createState();
  claimOnly.map = 'L4-5';
  claimOnly.flags.dark_chest_claimed = true;
  delete claimOnly.flags.dark_quest_done;
  assert.equal(normalizeState(JSON.parse(JSON.stringify(claimOnly))).flags.dark_quest_done, false);
  const inDark = createState();
  inDark.map = 'D4-8';
  inDark.flags.dark_chest_claimed = true;
  inDark.flags.dark_boss_defeated = true;
  assert.equal(normalizeState(JSON.parse(JSON.stringify(inDark))).flags.dark_quest_done, false);
  // Old saves that already finished the one-step quest keep dark_quest_done.
  const oldDone = createState();
  oldDone.map = 'L4-5';
  oldDone.flags.opening_done = true;
  oldDone.flags.portal_open = true;
  oldDone.flags.dark_chest_claimed = true;
  oldDone.flags.dark_quest_done = true;
  delete oldDone.flags.dark_boss_defeated;
  const oldNorm = normalizeState(JSON.parse(JSON.stringify(oldDone)));
  assert.equal(oldNorm.flags.dark_quest_done, true);
  // An old finished save has no phantom active Rift Chimera step in the journal.
  const oldJ = journalFor(oldNorm);
  assert.equal(oldJ.some((e) => e.id === 'p4'), false);
  assert.equal(oldJ.find((e) => e.id === 'p3').status, 'Done');
});

// DRAFT pass 19: the other 8 story chests (L4-9..12, D4-9..12) open once for existing items and gold.
test('8 new story chests use CHEST_CLAIMS, open once, and give existing items and gold only', () => {
  const ids = ['L4-9', 'L4-10', 'L4-11', 'L4-12', 'D4-9', 'D4-10', 'D4-11', 'D4-12'];
  const s = createState();
  assert.equal(s.gold, 0);
  const flags = new Set();
  for (const id of ids) {
    assert.ok(MAPS[id], `map ${id} exists`);
    const c = CHEST_CLAIMS[id];
    assert.ok(c, `chest claim for ${id}`);
    assert.ok(c.flag && !flags.has(c.flag), `unique flag for ${id}`);
    flags.add(c.flag);
    assert.equal(s.flags[c.flag], false, `${c.flag} starts false`);
    assert.ok(c.gold > 0, `${id} gives gold`);
    assert.ok(Array.isArray(c.loot) && c.loot.length >= 1, `${id} gives loot`);
    for (const l of c.loot) assert.ok(ITEMS[l.id], `${l.id} is an existing item`);
    assert.ok(c.lines.length >= 1 && c.toast && c.empty);
    // Old saves get the new flags as false.
    const old = createState();
    delete old.flags[c.flag];
    assert.equal(normalizeState(JSON.parse(JSON.stringify(old))).flags[c.flag], false);
  }
  assert.equal(flags.size, 8);
  assert.ok(CHEST_CLAIMS['D4-8'], 'the hour-7 meadery chest stays in the table');
  // Gold survives save normalization.
  s.gold = 125;
  assert.equal(normalizeState(JSON.parse(JSON.stringify(s))).gold, 125);
});

// DRAFT pass 19 (F4/F14/F37): dark-world enemies on D4-6..D4-12 and the Rift Chimera boss.
test('dark world has one encounter on each map D4-6..D4-12 with an existing-name enemy', () => {
  const ids = ['D4-6', 'D4-7', 'D4-8', 'D4-9', 'D4-10', 'D4-11', 'D4-12'];
  const s = createState();
  let exp = 0;
  for (const id of ids) {
    const def = DARK_ENCOUNTERS[id];
    assert.ok(def, `dark encounter on ${id}`);
    const map = MAPS[id];
    assert.ok(map.encounter, `${id} map has an encounter`);
    assert.equal(map.encounter.enemy, def.enemy);
    assert.equal(map.encounter.flag, def.flag);
    assert.equal(map.encounter.stay, true);
    assert.equal(s.flags[def.flag], false, `${def.flag} starts false`);
    const enemy = STORY_ENEMIES[def.enemy];
    assert.ok(enemy, `${def.enemy} is in STORY_ENEMIES`);
    assert.ok(enemy.hp > 0 && enemy.atk > 0 && enemy.exp > 0);
    assert.ok(ITEMS[enemy.drop], `${def.enemy} drops an existing item`);
    // The trigger spot is inside the map's walk area (or on a passable grid cell).
    const e = map.encounter;
    if (map.gridWalk) {
      const c = Math.floor(e.x / map.gridWalk.tile);
      const r = Math.floor(e.y / map.gridWalk.tile);
      assert.equal(map.gridWalk.solid[r * map.gridWalk.cols + c], 0, `${id} encounter cell is passable`);
    } else {
      // Non-grid tiles: the trigger spot must pass the same feet-box walk test world.js uses.
      const b = map.bounds;
      const feet = [[0, 0], [-8, -4], [8, -4], [-8, 4], [8, 4]];
      const ok = feet.every(([fx, fy]) => {
        const px = e.x + fx;
        const py = e.y + fy;
        const inBounds = px >= b.x1 + 10 && px <= b.x2 - 10 && py >= b.y1 + 10 && py <= b.y2 - 10;
        const inExtra = (map.extraWalk || []).some((r) => px >= r.x1 + 5 && px <= r.x2 - 5 && py >= r.y1 + 5 && py <= r.y2 - 5);
        if (!inBounds && !inExtra) return false;
        for (const r of map.blocked || []) if (px > r.x - 14 && px < r.x + r.w + 14 && py > r.y - 14 && py < r.y + r.h + 14) return false;
        for (const c of map.blockedCircles || []) if (Math.hypot(px - c.x, py - c.y) < c.r + 12) return false;
        return true;
      });
      assert.ok(ok, `${id} encounter spot is walkable`);
    }
    if (id !== 'D4-12') exp += enemy.exp;
  }
  // The 6 regular dark fights give exactly enough EXP to reach Lv 10 (6 * 45 = 270) before the boss.
  assert.equal(exp, 270 + 2);
  // Rift Chimera is the boss: tuned for a Lv 10 story hero and casts with skill.power / AoE.
  const boss = STORY_ENEMIES['rift-chimera'];
  assert.equal(boss.name, 'Rift Chimera');
  assert.equal(MAPS['D4-12'].encounter.winFlag, 'dark_boss_defeated');
  assert.equal(boss.isBoss, true);
  assert.ok(boss.hp >= 110 && boss.hp <= 160, `boss HP ${boss.hp}`);
  assert.ok(boss.atk >= 20 && boss.atk <= 27, `boss ATK ${boss.atk}`);
  const rend = boss.skills.find((k) => k.name === 'Rift Rend');
  const breath = boss.skills.find((k) => k.name === 'Ash Breath');
  assert.ok(rend && rend.power === 30 && rend.target === 'enemy');
  assert.ok(breath && breath.power === 16 && breath.target === 'allEnemies');
  assert.equal(MAPS['D4-6'].encounter.enemy, 'corpse-husk');
  assert.equal(s.flags.dark_boss_defeated, false);
});

// DRAFT pass 19: the dark fights and the Rift Chimera boss are winnable with basic attacks at the
// level a hero reaches on the way (6 dark fights give 272 EXP -> Lv 10 at the boss).
test('dark fights are winnable at arrival level and a Lv 10 hero beats the Rift Chimera without items', () => {
  const stats = (lv) => ({
    hero: { id: 'hero', name: 'Hero', hp: 58 + 12 * (lv - 1), maxHp: 58 + 12 * (lv - 1), pp: 12 + 4 * (lv - 1), maxPp: 12 + 4 * (lv - 1), atk: 9 + 2 * (lv - 1), def: 3 + (lv - 1), agi: 6 + (lv - 1), level: lv },
    miri: { id: 'miri', name: 'Miri', hp: 42 + 8 * (lv - 1), maxHp: 42 + 8 * (lv - 1), atk: 7 + 2 * (lv - 1), def: 2 + (lv - 1), agi: 8 + (lv - 1), mult: 0.65, auto: true, level: lv },
  });
  const runs = [['corpse-husk', 1], ['cave-bat', 2], ['gloom-slime', 4], ['bone-sentry', 5], ['ember-wisp', 6], ['depth-golem', 8], ['rift-chimera', 10]];
  for (const [id, lv] of runs) {
    const e = STORY_ENEMIES[id];
    const st = stats(lv);
    let wins = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      const s = createBattle({ mode: 'story', seed, runChance: 1, shieldChance: 0, heroes: [{ ...st.hero }, { ...st.miri }], items: [],
        enemies: [{ id: e.id, name: e.name, hp: e.hp, maxHp: e.maxHp, atk: e.atk, def: e.def, agi: e.spd, level: e.level, exp: e.exp, mult: e.mult, skills: e.skills, pp: 20 }] });
      let guard = 0;
      while (s.phase === 'choosing' && guard < 60) { guard += 1; chooseCommand(s, { command: 'ATTACK', targetId: e.id }); }
      if (s.phase === 'victory') wins += 1;
    }
    assert.ok(wins >= 18, `${id} at Lv ${lv}: ${wins}/20 wins with basic attacks`);
  }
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
