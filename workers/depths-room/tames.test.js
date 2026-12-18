// Guard for pass 12 (F5): hatching a Hollow Husk Egg must check the Tame roster BEFORE spending the egg.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TAME_SLOTS, hatchEgg } from './game.js';

const roster = (n) => Array.from({ length: n }, (_, i) => ({ id: `tame-${i}`, name: 'Baby Hollow Husk' }));
const eggs = (qty) => ({ id: 'tame-egg-husk', name: 'Hollow Husk Egg', qty });

test('full roster returns tame_roster_full and keeps every egg', () => {
  const ch = { level: 5, loot: [eggs(3)], tames: roster(TAME_SLOTS) };
  const res = hatchEgg(ch);
  assert.equal(res.ok, false);
  assert.equal(res.error, 'tame_roster_full');
  assert.equal(ch.loot[0].qty, 3, 'egg count must not change when the roster is full');
  assert.equal(ch.tames.length, TAME_SLOTS);
});

test('hatch spends one egg and adds a level-matched Tame', () => {
  const ch = { level: 5, loot: [eggs(2)], tames: roster(3) };
  const res = hatchEgg(ch);
  assert.equal(res.ok, true);
  assert.equal(res.event.kind, 'tame_join');
  assert.equal(ch.loot[0].qty, 1);
  assert.equal(ch.tames.length, 4);
  assert.equal(res.tame.level, 5);
  // Last egg: the stack is removed and the roster is now full.
  const ch2 = { level: 2, loot: [eggs(1)], tames: roster(3) };
  assert.equal(hatchEgg(ch2).ok, true);
  assert.equal(ch2.loot.length, 0);
  assert.equal(ch2.tames.length, 4);
  assert.equal(hatchEgg(ch2).error, 'item_not_owned');
  ch2.loot.push(eggs(1));
  assert.equal(hatchEgg(ch2).error, 'tame_roster_full');
  assert.equal(ch2.loot[0].qty, 1);
});

test('hatch without an egg fails cleanly', () => {
  const ch = { level: 5, loot: [], tames: roster(1) };
  assert.equal(hatchEgg(ch).error, 'item_not_owned');
  assert.equal(ch.tames.length, 1);
});
