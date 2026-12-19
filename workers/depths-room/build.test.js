// Guard for pass 16 (Hour 8): gear max HP/PP (F7), PP restore (F36), boss tuning (F15), forge cap (F32).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_WEAPON_TIER,
  gearBonuses,
  effectiveMaxHp,
  effectiveMaxPp,
  clampToEffective,
  restorePp,
  generateFloor,
  makeHeroCombatant,
  publicCharacter,
  normalizeCharacter,
  applyPveVictory,
  applyPveDefeat,
  respawnAtEntry,
  retuneFloorBoss,
  BOSS_REV,
  PVP_LEVEL_GAP,
  reachableCellsForRoom,
  goodDoorSpot,
  spotReachesGoal,
  HERO_RADIUS,
  INTERACT_RANGE,
  publicFloor,
  solidRectsForRoom,
} from './game.js';

const hero = (over = {}) => ({
  id: 'T', name: 'Tester', level: 5, exp: 0, element: 'mars', maxHp: 100, hp: 100, maxPp: 40, pp: 40,
  atk: 10, def: 5, spd: 5, weaponTier: 2, weaponPath: 'aegis',
  equipment: [{ slot: 'charm', hp: 12 }, { slot: 'armor', def: 4 }],
  skills: [], djinn: [], loot: [], tames: [], team: [], quests: {}, gold: 0,
  deepestDepth: 1, depth: 1, roomIndex: 0, x: 0, y: 0, createdAt: 0, updatedAt: 0, ...over,
});

test('gear HP/PP bonuses apply to real max HP/PP everywhere (F7)', () => {
  const c = hero();
  const g = gearBonuses(c);
  assert.equal(g.hp, 8 + 12);
  assert.equal(g.def, 4 + 4);
  assert.equal(effectiveMaxHp(c), 120);
  assert.equal(effectiveMaxPp(c), 40);
  const pub = publicCharacter(c);
  assert.equal(pub.maxHp, 120);
  assert.equal(pub.hp, 100);
  assert.equal(pub.attackPower, 10); // aegis adds DEF and HP, not ATK
  assert.equal(pub.defensePower, 5 + 8);
  const fighter = makeHeroCombatant(c, 'A');
  assert.equal(fighter.maxHp, 120);
  assert.equal(fighter.def, 5 + 8);
  // A staff raises real max PP.
  const mage = hero({ weaponPath: 'staff', equipment: [] });
  assert.equal(effectiveMaxPp(mage), 48);
  assert.equal(publicCharacter(mage).maxPp, 48);
  // A battle win keeps HP/PP up to the real max (no clamp to the base max).
  const battle = { sides: { A: [{ id: 'T', hp: 115, pp: 38 }], B: [] }, enemyIds: [], reward: { exp: 0, gold: 0, drops: [] } };
  applyPveVictory(c, battle);
  assert.equal(c.hp, 115);
  assert.equal(c.pp, 38);
  // Removing the charm clamps HP to the new real max.
  c.equipment = [];
  clampToEffective(c);
  assert.equal(c.hp, 108);
  // Respawn heals to the real max.
  respawnAtEntry(c, true);
  assert.equal(c.hp, 108);
  assert.equal(c.pp, 40);
  // normalizeCharacter keeps saved HP/PP inside the real max.
  const norm = normalizeCharacter(hero({ hp: 999, pp: 999 }));
  assert.equal(norm.hp, effectiveMaxHp(norm));
  assert.equal(norm.pp, effectiveMaxPp(norm));
  // A 0-HP save stays at 0 (does not jump to full HP).
  const zero = normalizeCharacter(hero({ hp: 0, pp: 0 }));
  assert.equal(zero.hp, 0);
  assert.equal(zero.pp, 0);
  // Old uncapped forge tiers are capped at the new maximum.
  const capped = normalizeCharacter(hero({ weaponTier: 9 }));
  assert.equal(capped.weaponTier, MAX_WEAPON_TIER);
});

test('PP restore on floor clear or descend is 10% of real max (F36)', () => {
  const c = hero({ maxPp: 50, pp: 10, weaponTier: 0, weaponPath: 'blade', equipment: [] });
  assert.equal(restorePp(c), 5);
  assert.equal(c.pp, 15);
  c.pp = 49;
  assert.equal(restorePp(c), 1);
  assert.equal(c.pp, 50);
  c.pp = 50;
  assert.equal(restorePp(c), 0);
});

test('boss tuning: Depth 10 and Depth 20 bosses are beatable at arrival level (F15)', () => {
  const d10 = generateFloor(10, 12345).enemies.find((e) => e.isBoss);
  const d20 = generateFloor(20, 12345).enemies.find((e) => e.isBoss);
  assert.ok(d10 && d20);
  assert.ok(d10.maxHp <= 350, `D10 boss HP ${d10.maxHp}`);
  assert.ok(d10.atk <= 48, `D10 boss ATK ${d10.atk}`);
  assert.ok(d20.atk <= 55, `D20 boss ATK ${d20.atk}`);
  assert.ok(d20.maxHp >= 500, `D20 boss HP ${d20.maxHp}`);
});

test('Depth 20 Cinder Tyrant is tuned for a Lv 10 hero: ATK about 52, bossRev 4 (F15 follow-up)', () => {
  const d20 = generateFloor(20, 12345, { level: 10 }).enemies.find((e) => e.isBoss);
  assert.ok(d20 && d20.isBoss);
  assert.ok(Math.abs(d20.atk - 52) <= 2, `D20 boss ATK ${d20.atk} (expected about 52)`);
  assert.equal(BOSS_REV, 4);
});

test('defeat rule (F35): half HP at the floor entrance, gear/gold/items kept, rule in the message', () => {
  const c = hero({ hp: 0, pp: 2, gold: 250, loot: [{ id: 'herb', qty: 3 }], roomIndex: 3, x: 900, y: 900 });
  c.weaponTier = 3;
  const res = applyPveDefeat(c);
  assert.equal(c.hp, Math.ceil(effectiveMaxHp(c) / 2));
  assert.equal(c.pp, effectiveMaxPp(c));
  assert.equal(c.roomIndex, 0, 'wakes at the floor entrance (camp room)');
  assert.equal(c.gold, 250, 'gold is kept');
  assert.equal(c.weaponTier, 3, 'gear is kept');
  assert.equal(c.loot.length, 1, 'items are kept');
  const text = res.events[0].text;
  assert.match(text, /half HP/);
  assert.match(text, /no item loss/i);
  // PvP level bracket constant and default battle row.
  assert.equal(PVP_LEVEL_GAP, 3);
  assert.equal(makeHeroCombatant(hero(), 'A').row, 'back');
});

test('forge cap constant is 5 (F32)', () => {
  assert.equal(MAX_WEAPON_TIER, 5);
});

test('stored boss floors retune in place and keep progress (F15)', () => {
  const floor = generateFloor(10, 12345);
  const boss = floor.enemies.find((e) => e.isBoss);
  // Simulate an old stored floor: old stats and no bossRev.
  boss.maxHp = 383; boss.hp = 383; boss.atk = 52; boss.def = 37;
  delete floor.bossRev;
  const other = floor.enemies.find((e) => !e.isBoss);
  other.alive = false; other.hp = 0;
  assert.equal(retuneFloorBoss(floor, 12345), true);
  assert.equal(floor.bossRev, BOSS_REV);
  assert.ok(boss.maxHp <= 350, `retuned D10 HP ${boss.maxHp}`);
  assert.ok(boss.atk <= 48, `retuned D10 ATK ${boss.atk}`);
  assert.equal(boss.hp, boss.maxHp);
  assert.equal(other.alive, false, 'other floor progress is kept');
  assert.equal(retuneFloorBoss(floor, 12345), false, 'second call is a no-op');
  // A dead boss stays at 0 HP after retune.
  const deadFloor = generateFloor(10, 12345);
  const deadBoss = deadFloor.enemies.find((e) => e.isBoss);
  deadBoss.alive = false; deadBoss.hp = 0; delete deadFloor.bossRev;
  assert.equal(retuneFloorBoss(deadFloor, 12345), true);
  assert.equal(deadBoss.hp, 0);
  assert.equal(deadBoss.alive, false);
});

test('door landings never drop the hero into a sealed pocket (F66)', () => {
  // Fresh floors 1-50: every crossing height from the previous room lands in a component that
  // reaches the room's east exit (or the chest / ladder in the last room).
  for (let d = 1; d <= 50; d += 1) {
    const floor = generateFloor(d);
    for (let i = 1; i < floor.rooms.length; i += 1) {
      const room = floor.rooms[i];
      const prev = reachableCellsForRoom(floor, i - 1);
      for (const cy of prev.eastYs) {
        const spot = goodDoorSpot(room, floor, room.bounds.minX + HERO_RADIUS + 10, cy);
        assert.ok(spotReachesGoal(floor, i, spot), `depth ${d} room ${i + 1} landing at y ${cy} is trapped`);
      }
    }
  }
  // Depth 8 room 3 (index 2) has a sealed top-left pocket: crossing at y=144 must land in the open
  // area below the props instead of inside the pocket.
  const d8 = generateFloor(8);
  const r3 = d8.rooms[2];
  const spot = goodDoorSpot(r3, d8, r3.bounds.minX + HERO_RADIUS + 10, 144);
  assert.ok(spotReachesGoal(d8, 2, spot), 'depth 8 room 3 landing reaches the east door');
  assert.ok(spot.y >= 390, `depth 8 room 3 landing y ${spot.y} is outside the pocket`);
});

test('every living enemy on fresh floors 1-50 is within interact range of a reachable cell (F66)', () => {
  for (let d = 1; d <= 50; d += 1) {
    const floor = generateFloor(d);
    const reachByRoom = new Map();
    for (const e of floor.enemies) {
      if (e.alive === false || e.hp === 0) continue;
      if (!reachByRoom.has(e.roomIndex)) reachByRoom.set(e.roomIndex, reachableCellsForRoom(floor, e.roomIndex));
      const reach = reachByRoom.get(e.roomIndex);
      const ok = reach.cells.some((c) => Math.hypot(c.x - e.x, c.y - e.y) <= INTERACT_RANGE);
      assert.ok(ok, `depth ${d} enemy ${e.id} at ${Math.round(e.x)},${Math.round(e.y)} is unreachable`);
    }
  }
});

test('pocket enemies in Depth 8/12/16/17 room 3 are moved out and reachable (F66 review)', () => {
  for (const d of [8, 12, 16, 17]) {
    const floor = generateFloor(d);
    const room = floor.rooms[2];
    const reach = reachableCellsForRoom(floor, 2);
    assert.ok(reach.east, `depth ${d} room 3 reaches its east door`);
    for (const e of floor.enemies.filter((x) => x.alive !== false && x.hp !== 0 && x.roomIndex === 2)) {
      const ok = reach.cells.some((c) => Math.hypot(c.x - e.x, c.y - e.y) <= INTERACT_RANGE);
      assert.ok(ok, `depth ${d} room 3 enemy ${e.id} at ${Math.round(e.x)},${Math.round(e.y)} is outside the reachable area`);
      assert.ok(e.x > 236 || e.y > 156, `depth ${d} room 3 enemy ${e.id} is out of the top-left pocket (${Math.round(e.x)},${Math.round(e.y)})`);
    }
  }
});

test('public /floor payloads (roomSolids stripped, rooms[].solids kept) match the internal floor (F66 review)', () => {
  const internal = generateFloor(8);
  const pub = publicFloor(internal);
  assert.equal(pub.roomSolids, undefined);
  assert.deepStrictEqual(solidRectsForRoom(pub, 2).map((s) => [s.kind, s.x, s.y, s.w, s.h]), solidRectsForRoom(internal, 2).map((s) => [s.kind, s.x, s.y, s.w, s.h]));
  const a = goodDoorSpot(internal.rooms[2], internal, 140, 144);
  const b = goodDoorSpot(pub.rooms[2], pub, 140, 144);
  assert.deepStrictEqual(b, a);
  assert.ok(spotReachesGoal(pub, 2, b), 'public payload landing is good');
  assert.ok(b.y >= 390, `public payload landing y ${b.y} is outside the pocket`);
  assert.equal(reachableCellsForRoom(pub, 2).cells.length, reachableCellsForRoom(internal, 2).cells.length);
});
