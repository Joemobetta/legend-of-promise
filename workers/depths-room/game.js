// LEGENDS DEPTHS — pure game rules (shared by the Durable Object and tests).
// Server owns characters, floors, battles, loot and XP. No DOM, no Cloudflare imports here.

export const TILE = 32;
export const ROOM_W = 768;
export const ROOM_H = 512;
export const WALK_MARGIN = 56;
export const HERO_RADIUS = 12;
export const HERO_SPEED = 130;
export const AGENT_SPEED = 55;
export const TICK_MS = 100;
export const INTERACT_RANGE = 110;
export const CHALLENGE_RANGE = 260;
import { layoutForDepth } from './floor-layouts.js';
export { layoutForDepth };
// Battle rules live in the ONE combat engine (shared with story battles and the browser).
import { BATTLE_TIMEOUT_MS, cleanBattleId, findCombatant } from '../../src/play/combat-engine.js';
export {
  BATTLE_TIMEOUT_MS,
  PAUSE_CAP_MS,
  SUMMONS,
  cleanBattleId,
  findCombatant,
  aliveOnSide,
  standbyCount,
  consumeStandby,
  validateBattleAction,
  pauseBattleTimer,
  resumeBattleTimer,
  pauseLeftFor,
  allActionsSubmitted,
  submitBattleAction,
  chooseAutoAction,
  physDamage,
  skillDamage,
  djinnDamage,
  summonDamage,
  elementMult,
  resolveBattleRound,
} from '../../src/play/combat-engine.js';

export const ROOM_COUNT = 3;
export const MAX_ROOM_COUNT = 5;
// DRAFT pass 16 (Hour 8, F32): the forge stops at tier 5 (tiers 1-3 unlock skills, 4-5 add stats).
export const MAX_WEAPON_TIER = 5;
// DRAFT pass 16 (Hour 8, F15): stored boss floors are retuned in place when this revision changes.
// DRAFT pass 19: rev 4 lowers the Depth 20 Cinder Tyrant ATK to 52 (F15 + new cast rules).
export const BOSS_REV = 4;
export const LAYOUT_REV = 14;
// DRAFT pass 19 (F42, Smokey rule): duels need hero levels within 3 of each other.
export const PVP_LEVEL_GAP = 3;
// DRAFT FIX GATE: spawn on the open seal floor (was 96,256 = against the west wall/banner).
export const ENTRY_X = 384;
export const ENTRY_Y = 340;
export const DEPTHS_WORLD_SEED = 'legend-of-promise-depths-v1';
export const PROTOCOL_VERSION = 1;

// Agent NPC program roles (modes an enlisted agent can play in).
export const AGENT_ROLES = [
  { id: 'companion', label: 'Companion', desc: 'Walks beside a hero and helps in battles.' },
  { id: 'guide', label: 'Guide', desc: 'Gives hints and leads the way through the dungeon.' },
  { id: 'npc_player', label: 'NPC Player', desc: 'Plays like a normal hero in the shared room.' },
  { id: 'rival', label: 'Rival', desc: 'Duels heroes and fights for their loot and XP.' },
  { id: 'aivp', label: 'AIVP', desc: 'AI verses player: hunts players as an opponent.' },
  { id: 'merchant', label: 'Merchant', desc: 'Trades items with heroes.' },
  { id: 'dev_agent', label: 'DEV Agent', desc: 'Super powers: teleport to any floor, spawn, use and trade any item.' },
];
export const AGENT_ROLE_IDS = AGENT_ROLES.map((r) => r.id);
export const PROGRAM_TITLES = ['Legend of Promise', 'Golden Clouds', 'StorySeed'];

export const ROOM_NAMES = ['Collapsed Entry', 'Torchlit Hall', 'Sunken Vault'];
export const PILLARS = [
  { x: 180, y: 128, w: 48, h: 48 },
  { x: 540, y: 128, w: 48, h: 48 },
  { x: 180, y: 336, w: 48, h: 48 },
  { x: 540, y: 336, w: 48, h: 48 },
];
export const CHEST_POS = { x: 500, y: 360 };
// Ladder sits on the upper side, opposite the vault door (never in a doorway).
export const LADDER_POS = { x: 384, y: 108 };
export const CHEST_HALF = 48;
export const LADDER_HALF = 18;

// Solid chest and ladder boxes for the room they belong to (vault = room index 2).
// Both ladder states are solid: locked and open. The chest stays solid after it opens.
export function solidRectsForRoom(floor, roomIndex) {
  const solids = [];
  if (!floor) return solids;
  // DRAFT 5-room layouts: per-room solids from Navi's JSON (already in room pixels).
  if (Array.isArray(floor.roomSolids) && Array.isArray(floor.roomSolids[roomIndex])) {
    for (const s of floor.roomSolids[roomIndex]) solids.push({ kind: 'prop', x: s.x, y: s.y, w: s.w, h: s.h });
  } else if (floor.rooms && floor.rooms[roomIndex] && Array.isArray(floor.rooms[roomIndex].solids)) {
    // DRAFT pass 17b (Hour 9 review): public /floor payloads carry the room's solids on the room
    // itself (roomSolids is stripped). Read them so audits and tests on live payloads see the same
    // props as the server's internal floor.
    for (const s of floor.rooms[roomIndex].solids) {
      solids.push({ kind: s.kind || 'prop', x: s.x, y: s.y, w: s.w, h: s.h, state: s.state });
    }
  }
  const hasKind = (kind) => solids.some((s) => s.kind === kind);
  if (floor.chest && floor.chest.roomIndex === roomIndex && !hasKind('chest')) {
    solids.push({ kind: 'chest', x: floor.chest.x - CHEST_HALF, y: floor.chest.y - CHEST_HALF, w: CHEST_HALF * 2, h: CHEST_HALF * 2 });
  }
  if (floor.ladder && floor.ladder.roomIndex === roomIndex && !hasKind('ladder')) {
    solids.push({
      kind: 'ladder',
      state: floor.ladder.unlocked ? 'open' : 'locked',
      x: floor.ladder.x - LADDER_HALF,
      y: floor.ladder.y - LADDER_HALF,
      w: LADDER_HALF * 2,
      h: LADDER_HALF * 2,
    });
  }
  return solids;
}

export const DIR_VEC = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

// ---------- small helpers ----------

export function clampNum(v, min, max, fallback = min) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function txt(v, max = 80) {
  return String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
}

export function hashString(text) {
  let h = 2166136261 >>> 0;
  const s = String(text ?? '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dist2D(a, b) {
  return Math.hypot((a.x ?? 0) - (b.x ?? 0), (a.y ?? 0) - (b.y ?? 0));
}

// ---------- heroes ----------

export const HEROES = {
  aldric: {
    id: 'aldric',
    name: 'Aldric',
    title: 'Sunblade',
    element: 'mars',
    hp: 145,
    pp: 60,
    atk: 34,
    def: 24,
    spd: 18,
    skills: [
      { id: 'flame-slash', name: 'Flame Slash', element: 'mars', pp: 5, power: 38, target: 'enemy' },
      { id: 'flare-wave', name: 'Flare Wave', element: 'mars', pp: 9, power: 26, target: 'allEnemies' },
      { id: 'rally', name: 'Rally', element: 'mars', pp: 6, power: 30, target: 'ally' },
    ],
    djinn: [{ id: 'ember', name: 'Ember', element: 'mars' }],
  },
  lyra: {
    id: 'lyra',
    name: 'Lyra',
    title: 'Tidecaller',
    element: 'mercury',
    hp: 110,
    pp: 72,
    atk: 22,
    def: 16,
    spd: 22,
    skills: [
      { id: 'ice-lance', name: 'Ice Lance', element: 'mercury', pp: 5, power: 36, target: 'enemy' },
      { id: 'ply', name: 'Ply', element: 'mercury', pp: 4, power: 34, target: 'ally' },
      { id: 'frost-veil', name: 'Frost Veil', element: 'mercury', pp: 9, power: 24, target: 'allEnemies' },
    ],
    djinn: [{ id: 'dew', name: 'Dew', element: 'mercury' }],
  },
  fenris: {
    id: 'fenris',
    name: 'Fenris',
    title: 'Groveguard',
    element: 'venus',
    hp: 120,
    pp: 55,
    atk: 30,
    def: 20,
    spd: 20,
    skills: [
      { id: 'thorn-rush', name: 'Thorn Rush', element: 'venus', pp: 5, power: 36, target: 'enemy' },
      { id: 'stone-bloom', name: 'Stone Bloom', element: 'venus', pp: 9, power: 25, target: 'allEnemies' },
      { id: 'quicken', name: 'Quicken', element: 'venus', pp: 4, power: 26, target: 'ally' },
    ],
    djinn: [{ id: 'moss', name: 'Moss', element: 'venus' }],
  },
  sellis: {
    id: 'sellis',
    name: 'Sellis',
    title: 'Stormseer',
    element: 'jupiter',
    hp: 102,
    pp: 80,
    atk: 26,
    def: 14,
    spd: 26,
    skills: [
      { id: 'spark', name: 'Spark', element: 'jupiter', pp: 5, power: 38, target: 'enemy' },
      { id: 'chain-lightning', name: 'Chain Lightning', element: 'jupiter', pp: 9, power: 26, target: 'allEnemies' },
      { id: 'wind-ward', name: 'Wind Ward', element: 'jupiter', pp: 5, power: 28, target: 'ally' },
    ],
    djinn: [{ id: 'gale', name: 'Gale', element: 'jupiter' }],
  },
};

// DRAFT: two more playable hero classes (more classes, weapons, skills variety).
Object.assign(HEROES, {
  rowan: {
    id: 'rowan', name: 'Rowan', title: 'Earthward', element: 'venus', hp: 150, pp: 58, atk: 30, def: 28, spd: 12,
    skills: [
      { id: 'root-bind', name: 'Root Bind', element: 'venus', pp: 5, power: 36, target: 'enemy' },
      { id: 'quake-line', name: 'Quake Line', element: 'venus', pp: 9, power: 25, target: 'allEnemies' },
      { id: 'oath-ward', name: 'Oath Ward', element: 'venus', pp: 6, power: 32, target: 'ally' },
    ],
    djinn: [{ id: 'moss', name: 'Moss', element: 'venus' }],
  },
  vesper: {
    id: 'vesper', name: 'Vesper', title: 'Duskblade', element: 'jupiter', hp: 118, pp: 66, atk: 32, def: 18, spd: 24,
    skills: [
      { id: 'night-cut', name: 'Night Cut', element: 'jupiter', pp: 5, power: 38, target: 'enemy' },
      { id: 'gale-cross', name: 'Gale Cross', element: 'jupiter', pp: 9, power: 26, target: 'allEnemies' },
      { id: 'dusk-pact', name: 'Dusk Pact', element: 'jupiter', pp: 6, power: 28, target: 'ally' },
    ],
    djinn: [{ id: 'glimmer', name: 'Glimmer', element: 'jupiter' }],
  },
});

export const HERO_KEYS = Object.keys(HEROES);

export function heroList() {
  return HERO_KEYS.map((id) => {
    const h = HEROES[id];
    return {
      id: h.id,
      name: h.name,
      title: h.title,
      element: h.element,
      hp: h.hp,
      pp: h.pp,
      atk: h.atk,
      def: h.def,
      spd: h.spd,
      skills: h.skills.map((s) => ({ ...s })),
      djinn: h.djinn.map((d) => ({ ...d })),
    };
  });
}

export function makeCharacter({ id, name, hero = 'aldric', body = '', isAgent = false, agentRole = '', agentAccount = false, now = Date.now() }) {
  const key = BODIES[body] ? body : BODIES[hero] ? hero : 'aldric';
  const h = BODIES[key];
  return {
    id,
    name: txt(name, 20) || h.name,
    hero: h.id,
    body: h.id,
    bodyKind: h.kind || 'hero',
    bodyName: h.name,
    bodySprite: h.sprite || '',
    title: h.title,
    isAgent: !!isAgent,
    agentAccount: !!isAgent && !!agentAccount,
    agentRole: isAgent ? txt(agentRole, 20) || (agentAccount ? 'rival' : 'dweller') : '',
    agentTag: isAgent ? 'AGENT' : '',
    level: 1,
    exp: 0,
    lifetimeExp: 0,
    hp: h.hp,
    maxHp: h.hp,
    pp: h.pp,
    maxPp: h.pp,
    atk: h.atk,
    def: h.def,
    spd: h.spd,
    element: h.element,
    skills: h.skills.map((s) => ({ ...s })),
    djinn: (h.djinn || []).map((d) => ({ ...d, state: 'set', recover: 0 })),
    loot: [],
    equipment: [],
    tames: [],
    team: [],
    gold: 0,
    deepestDepth: 1,
    depth: 1,
    roomIndex: 0,
    x: ENTRY_X,
    y: ENTRY_Y,
    facing: 'right',
    monsterKills: 0,
    pvpWins: 0,
    pvpLosses: 0,
    createdAt: now,
    updatedAt: now,
  };
}

// DRAFT pass 16 (Hour 8, F7): gear HP/PP bonuses apply to the real max HP/PP everywhere, not only
// inside a battle. One helper owns the bonus math for the HUD, battles, level-ups and respawns.
export function gearBonuses(c) {
  const tier = (c && c.weaponTier) || 0;
  const path = (c && c.weaponPath) || 'blade';
  let hp = path === 'aegis' ? 4 * tier : 0;
  let pp = path === 'staff' ? 4 * tier : 0;
  let atk = (path === 'aegis' ? 0 : path === 'staff' ? 1 : 2) * tier;
  let def = path === 'aegis' ? 2 * tier : 0;
  let spd = 0;
  for (const eq of (c && c.equipment) || []) {
    if (!eq) continue;
    if (eq.slot === 'armor') def += Number(eq.def) || 0;
    if (eq.slot === 'charm') hp += Number(eq.hp) || 0;
    if (eq.slot === 'trinket') atk += Number(eq.atk) || 0;
    if (eq.slot === 'boots') spd += Number(eq.spd) || 0;
  }
  return { hp, pp, atk, def, spd };
}

export function effectiveMaxHp(c) {
  return (c.maxHp || 0) + gearBonuses(c).hp;
}

export function effectiveMaxPp(c) {
  return (c.maxPp || 0) + gearBonuses(c).pp;
}

export function clampToEffective(c) {
  c.hp = Math.max(0, Math.min(effectiveMaxHp(c), Math.round(Number(c.hp) || 0)));
  c.pp = Math.max(0, Math.min(effectiveMaxPp(c), Math.round(Number(c.pp) || 0)));
  return c;
}

// DRAFT pass 16 (Hour 8, F36): clearing a floor or descending restores 10% of max PP.
export function restorePp(character, fraction = 0.1) {
  const max = effectiveMaxPp(character);
  const before = Math.max(0, Math.round(Number(character.pp) || 0));
  const gain = Math.max(1, Math.round(max * fraction));
  character.pp = Math.min(max, before + gain);
  return character.pp - before;
}

export function normalizeCharacter(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  const base = makeCharacter({
    id: raw.id,
    name: raw.name,
    hero: raw.hero,
    body: raw.body || '',
    isAgent: !!raw.isAgent,
    agentRole: raw.agentRole,
    agentAccount: !!raw.agentAccount,
    now: raw.createdAt || Date.now(),
  });
  const out = { ...base, ...raw };
  const bodyKey = BODIES[out.body] ? out.body : BODIES[out.hero] ? out.hero : base.body;
  const bodyDef = BODIES[bodyKey];
  out.body = bodyKey;
  out.hero = bodyKey;
  out.bodyKind = bodyDef.kind;
  out.bodyName = bodyDef.name;
  out.bodySprite = bodyDef.sprite || '';
  out.skills = Array.isArray(raw.skills) && raw.skills.length ? raw.skills : base.skills;
  out.djinn = Array.isArray(raw.djinn) && raw.djinn.length ? raw.djinn.map((d) => ({ ...d, state: d.state || 'set', recover: d.recover || 0 })) : base.djinn;
  out.equipment = Array.isArray(raw.equipment) ? raw.equipment : [];
  out.tames = Array.isArray(raw.tames) ? raw.tames : [];
  out.team = Array.isArray(raw.team) ? raw.team : [];
  out.loot = normalizeLoot(raw.loot);
  // DRAFT pass 16b (Hour 8 review, F32): cap old uncapped forge tiers at the new maximum.
  out.weaponTier = Math.min(MAX_WEAPON_TIER, Math.max(0, Math.floor(Number(raw.weaponTier) || 0)));
  out.weaponPath = ['blade', 'aegis', 'staff'].includes(raw.weaponPath) ? raw.weaponPath : 'blade';
  out.quests = { produce: !!(raw.quests && raw.quests.produce), potion: !!(raw.quests && raw.quests.potion), smith: !!(raw.quests && raw.quests.smith) };
  out.vault = {
    gold: Math.max(0, Math.floor(Number(raw.vault && raw.vault.gold) || 0)),
    loot: normalizeLoot(raw.vault && raw.vault.loot),
  };
  // DRAFT PASS 3 / pass 16 (F7): keep saved HP/PP inside their real maxima (base + gear).
  // DRAFT pass 16b (Hour 8 review): a 0-HP save stays at 0 instead of jumping to full HP.
  const savedHp = Number(raw.hp);
  const savedPp = Number(raw.pp);
  out.hp = Math.max(0, Math.min(effectiveMaxHp(out), Math.round(Number.isFinite(savedHp) ? savedHp : effectiveMaxHp(out))));
  out.pp = Math.max(0, Math.min(effectiveMaxPp(out), Math.round(Number.isFinite(savedPp) ? savedPp : effectiveMaxPp(out))));
  out.depth = Math.max(1, Math.floor(Number(out.depth) || 1));
  out.deepestDepth = Math.max(out.depth, Math.floor(Number(out.deepestDepth) || 1));
  out.roomIndex = clampNum(out.roomIndex, 0, MAX_ROOM_COUNT - 1, 0);
  out.x = clampNum(out.x, WALK_MARGIN + HERO_RADIUS, ROOM_W - WALK_MARGIN - HERO_RADIUS, ENTRY_X);
  out.y = clampNum(out.y, WALK_MARGIN + HERO_RADIUS, ROOM_H - WALK_MARGIN - HERO_RADIUS, ENTRY_Y);
  return out;
}

export function publicCharacter(c) {
  if (!c) return null;
  return {
    id: c.id,
    name: c.name,
    hero: c.hero,
    body: c.body || c.hero,
    bodyKind: c.bodyKind || 'hero',
    bodyName: c.bodyName || '',
    bodySprite: c.bodySprite || '',
    title: c.title || '',
    isAgent: !!c.isAgent,
    agentAccount: !!c.agentAccount,
    agentRole: c.agentRole || '',
    agentTag: c.isAgent ? 'AGENT' : '',
    level: c.level,
    exp: c.exp,
    expToNext: expToNext(c.level),
    lifetimeExp: c.lifetimeExp || 0,
    hp: Math.min(effectiveMaxHp(c), Math.max(0, Math.round(c.hp))),
    maxHp: effectiveMaxHp(c),
    pp: Math.min(effectiveMaxPp(c), Math.max(0, Math.round(c.pp))),
    maxPp: effectiveMaxPp(c),
    atk: c.atk,
    def: c.def,
    spd: c.spd,
    element: c.element,
    skills: (c.skills || []).map((s) => ({ ...s })),
    djinn: (c.djinn || []).map((d) => ({ ...d })),
    loot: (c.loot || []).map((i) => ({ ...i })),
    equipment: (c.equipment || []).map((i) => ({ ...i })),
    tames: (c.tames || []).map((i) => ({ ...i })),
    team: (c.team || []).map((i) => ({ ...i })),
    weaponTier: c.weaponTier || 0,
    weaponPath: c.weaponPath || 'blade',
    maxWeaponTier: MAX_WEAPON_TIER,
    attackPower: (c.atk || 0) + gearBonuses(c).atk,
    defensePower: (c.def || 0) + gearBonuses(c).def,
    quests: { ...(c.quests || {}) },
    gold: c.gold || 0,
    deepestDepth: c.deepestDepth || 1,
    depth: c.depth || 1,
    roomIndex: c.roomIndex || 0,
    x: Math.round(c.x * 10) / 10,
    y: Math.round(c.y * 10) / 10,
    facing: c.facing || 'down',
    monsterKills: c.monsterKills || 0,
    pvpWins: c.pvpWins || 0,
    pvpLosses: c.pvpLosses || 0,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export function expToNext(level) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  return 60 * lv * lv;
}

export function grantExp(character, amount) {
  const gain = Math.max(0, Math.floor(Number(amount) || 0));
  const events = [];
  if (!gain) return events;
  character.exp = (character.exp || 0) + gain;
  character.lifetimeExp = (character.lifetimeExp || 0) + gain;
  let guard = 0;
  while (character.exp >= expToNext(character.level) && guard < 100) {
    guard += 1;
    character.exp -= expToNext(character.level);
    character.level += 1;
    character.maxHp += 14;
    character.maxPp += 7;
    character.atk += 3;
    character.def += 2;
    character.spd += 1;
    character.hp = effectiveMaxHp(character);
    character.pp = effectiveMaxPp(character);
    events.push({
      kind: 'level_up',
      text: `${character.name} reached level ${character.level}! Stats rise and HP/PP are restored.`,
      level: character.level,
    });
  }
  return events;
}

// ---------- loot ----------

export const LOOT_TABLE = [
  { id: 'healing-herb', name: 'Healing Herb', rarity: 'common', value: 8, weight: 30 },
  { id: 'iron-shard', name: 'Iron Shard', rarity: 'common', value: 10, weight: 28 },
  { id: 'ether-drop', name: 'Ether Drop', rarity: 'uncommon', value: 18, weight: 20 },
  // DRAFT pass 16b (Hour 8 review, F6): Smoke Bomb now drops in the Depths so the escape item has a real source.
  { id: 'smoke-bomb', name: 'Smoke Bomb', rarity: 'uncommon', value: 14, weight: 8 },
  { id: 'sun-coin', name: 'Sun Coin', rarity: 'rare', value: 35, weight: 12 },
  { id: 'depth-crystal', name: 'Depth Crystal', rarity: 'rare', value: 50, weight: 8 },
  { id: 'golden-seed', name: 'Golden Seed', rarity: 'epic', value: 120, weight: 2 },
];

export function normalizeLoot(list) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const id = txt(item.id, 40);
    if (!id) continue;
    const known = LOOT_TABLE.find((t) => t.id === id);
    addLoot(out, {
      id,
      name: txt(item.name, 60) || known?.name || id,
      rarity: txt(item.rarity, 20) || known?.rarity || 'common',
      value: Math.max(0, Math.floor(Number(item.value) || known?.value || 0)),
    }, Math.max(1, Math.floor(Number(item.qty) || 1)));
  }
  return out;
}

export function addLoot(list, item, qty = 1) {
  if (!Array.isArray(list) || !item || !item.id) return list;
  const amount = Math.max(1, Math.floor(Number(qty) || 1));
  const hit = list.find((i) => i.id === item.id);
  if (hit) hit.qty = (hit.qty || 1) + amount;
  else {
    list.push({
      id: item.id,
      name: item.name || item.id,
      rarity: item.rarity || 'common',
      value: Math.max(0, Math.floor(Number(item.value) || 0)),
      qty: amount,
    });
  }
  return list;
}

export function mergeLoot(dest, source) {
  for (const item of source || []) addLoot(dest, item, item.qty || 1);
  return dest;
}

export function rollLootItem(rand, depth = 1) {
  const weighted = LOOT_TABLE.map((it) => {
    const rarityBoost = it.rarity === 'common' || it.rarity === 'uncommon' ? 1 : 1 + Math.max(0, depth - 1) * 0.04;
    return { it, w: it.weight * rarityBoost };
  });
  const total = weighted.reduce((sum, x) => sum + x.w, 0);
  let roll = rand() * total;
  for (const x of weighted) {
    roll -= x.w;
    if (roll <= 0) return { ...x.it };
  }
  return { ...LOOT_TABLE[0] };
}

export function rollLoot(rand, count, depth = 1) {
  const out = [];
  const n = Math.max(0, Math.min(6, count));
  for (let i = 0; i < n; i += 1) {
    const item = rollLootItem(rand, depth);
    if (rand() < 0.25) item.qty = 2;
    addLoot(out, item, item.qty || 1);
  }
  return out;
}

// ---------- monsters + floors ----------

const monsterSkill = (id, name, element, power, target = 'enemy') => ({ id, name, element, pp: 0, power, target });

export const MONSTER_TEMPLATES = [
  { kind: 'husk', name: 'Dry Husk', minDepth: 1, element: 'venus', weak: 'mars', hp: 42, atk: 14, def: 7, spd: 9, exp: 20, gold: 6, skills: [monsterSkill('husk-claw', 'Husk Claw', 'venus', 24), monsterSkill('dust-breath', 'Dust Breath', 'venus', 14, 'allEnemies')] },
  { kind: 'bat', name: 'Cave Bat', minDepth: 1, element: 'jupiter', weak: 'venus', hp: 38, atk: 16, def: 5, spd: 18, exp: 22, gold: 7, skills: [monsterSkill('sonic-screech', 'Sonic Screech', 'jupiter', 22), monsterSkill('wind-fang', 'Wind Fang', 'jupiter', 26)] },
  { kind: 'slime', name: 'Gloom Slime', minDepth: 1, element: 'mercury', weak: 'jupiter', hp: 62, atk: 15, def: 11, spd: 7, exp: 30, gold: 10, skills: [monsterSkill('gloom-splash', 'Gloom Splash', 'mercury', 26), monsterSkill('mend-ooze', 'Mend Ooze', 'mercury', 18, 'ally')] },
  { kind: 'skeleton', name: 'Bone Sentry', minDepth: 2, element: 'venus', weak: 'mars', hp: 78, atk: 20, def: 12, spd: 12, exp: 40, gold: 14, skills: [monsterSkill('bone-slash', 'Bone Slash', 'venus', 30), monsterSkill('marrow-rattle', 'Marrow Rattle', 'venus', 22, 'ally')] },
  { kind: 'wisp', name: 'Ember Wisp', minDepth: 3, element: 'mars', weak: 'mercury', hp: 56, atk: 22, def: 8, spd: 16, exp: 44, gold: 16, skills: [monsterSkill('cinder', 'Cinder', 'mars', 30), monsterSkill('flame-veil', 'Flame Veil', 'mars', 16, 'allEnemies')] },
  { kind: 'golem', name: 'Depth Golem', minDepth: 4, element: 'venus', weak: 'jupiter', hp: 120, atk: 26, def: 18, spd: 6, exp: 75, gold: 30, skills: [monsterSkill('stone-fist', 'Stone Fist', 'venus', 34), monsterSkill('tremor', 'Tremor', 'venus', 20, 'allEnemies')] },
  { kind: 'wraith', name: 'Dusk Wraith', minDepth: 5, element: 'jupiter', weak: 'mercury', hp: 96, atk: 28, def: 12, spd: 20, exp: 88, gold: 34, skills: [monsterSkill('shadow-rake', 'Shadow Rake', 'jupiter', 36), monsterSkill('umbra-wave', 'Umbra Wave', 'jupiter', 20, 'allEnemies')] },
  { kind: 'chimera', name: 'Rift Chimera', minDepth: 7, element: 'mars', weak: 'venus', hp: 140, atk: 33, def: 19, spd: 14, exp: 120, gold: 48, skills: [monsterSkill('rift-rend', 'Rift Rend', 'mars', 40), monsterSkill('ash-breath', 'Ash Breath', 'mars', 24, 'allEnemies')] },
];
for (const m of MONSTER_TEMPLATES) {
  m.skill = m.skills[0];
}

// ---------- NPC / monster bodies ("skin suits") ----------
// Every body is a full character base: stats, skills, level growth, loot, tames
// and team slots all use the same character model.
function bodySkill(id, name, element, pp, power, target = 'enemy') {
  return { id, name, element, pp, power, target };
}

const EXTRA_BODIES = {
  tael: { name: 'Tael', title: 'Shadow Fairy', kind: 'npc', element: 'jupiter', hp: 84, pp: 70, atk: 20, def: 12, spd: 28, sprite: 'tael', skills: [bodySkill('shadow-spark', 'Shadow Spark', 'jupiter', 4, 30), bodySkill('dusk-veil', 'Dusk Veil', 'jupiter', 7, 22, 'allEnemies'), bodySkill('dim', 'Dim', 'jupiter', 4, 28, 'ally')] },
  tatl: { name: 'Tatl', title: 'Bright Fairy', kind: 'npc', element: 'mars', hp: 88, pp: 66, atk: 22, def: 13, spd: 30, sprite: 'tatl', skills: [bodySkill('bright-dart', 'Bright Dart', 'mars', 4, 32), bodySkill('sun-ring', 'Sun Ring', 'mars', 7, 22, 'allEnemies'), bodySkill('bright-ward', 'Bright Ward', 'mars', 5, 28, 'ally')] },
  elder: { name: 'Elder', title: 'Village Elder', kind: 'npc', element: 'venus', hp: 100, pp: 72, atk: 20, def: 18, spd: 12, sprite: 'elder', skills: [bodySkill('earth-word', 'Earth Word', 'venus', 5, 30), bodySkill('bless', 'Bless', 'venus', 5, 32, 'ally')] },
  cook: { name: 'Cook', title: 'Camp Cook', kind: 'npc', element: 'mars', hp: 96, pp: 50, atk: 24, def: 16, spd: 14, sprite: 'cook', skills: [bodySkill('skillet', 'Skillet', 'mars', 4, 30), bodySkill('hearty-stew', 'Hearty Stew', 'mars', 5, 34, 'ally')] },
  hunter: { name: 'Hunter', title: 'Forest Hunter', kind: 'npc', element: 'jupiter', hp: 104, pp: 48, atk: 28, def: 16, spd: 22, sprite: 'hunter', skills: [bodySkill('keen-arrow', 'Keen Arrow', 'jupiter', 4, 32), bodySkill('volley', 'Volley', 'jupiter', 7, 22, 'allEnemies')] },
  herbalist: { name: 'Herbalist', title: 'Herbalist', kind: 'npc', element: 'venus', hp: 92, pp: 66, atk: 20, def: 14, spd: 18, sprite: 'herbalist', skills: [bodySkill('vine-whip', 'Vine Whip', 'venus', 4, 28), bodySkill('herb-salve', 'Herb Salve', 'venus', 5, 36, 'ally')] },
  scout: { name: 'Scout', title: 'Trail Scout', kind: 'npc', element: 'jupiter', hp: 90, pp: 46, atk: 24, def: 12, spd: 26, sprite: 'scout', skills: [bodySkill('quick-shot', 'Quick Shot', 'jupiter', 4, 28), bodySkill('signal', 'Signal', 'jupiter', 4, 22, 'ally')] },
  wren: { name: 'Wren', title: 'Campfire Keeper', kind: 'npc', element: 'mars', hp: 98, pp: 52, atk: 26, def: 15, spd: 20, sprite: 'wren', skills: [bodySkill('spark-strike', 'Spark Strike', 'mars', 4, 30), bodySkill('campfire', 'Campfire', 'mars', 7, 22, 'allEnemies')] },
  maud: { name: 'Maud', title: 'Mender', kind: 'npc', element: 'mercury', hp: 100, pp: 60, atk: 22, def: 16, spd: 18, sprite: 'maud', skills: [bodySkill('ice-shard', 'Ice Shard', 'mercury', 4, 30), bodySkill('mend', 'Mend', 'mercury', 5, 32, 'ally')] },
  sella: { name: 'Sella', title: 'Woodwise', kind: 'npc', element: 'venus', hp: 102, pp: 50, atk: 26, def: 18, spd: 16, sprite: 'sella', skills: [bodySkill('thorn-jab', 'Thorn Jab', 'venus', 4, 30), bodySkill('bark-skin', 'Bark Skin', 'venus', 4, 24, 'ally')] },
  pip: { name: 'Pip', title: 'Camp Kid', kind: 'npc', element: 'jupiter', hp: 86, pp: 58, atk: 22, def: 12, spd: 25, sprite: 'pip', skills: [bodySkill('zap', 'Zap', 'jupiter', 4, 28), bodySkill('cheer', 'Cheer', 'jupiter', 4, 24, 'ally')] },
  tobin: { name: 'Tobin', title: 'Smith', kind: 'npc', element: 'mars', hp: 96, pp: 46, atk: 27, def: 15, spd: 19, sprite: 'tobin', skills: [bodySkill('ember-cut', 'Ember Cut', 'mars', 4, 30), bodySkill('forge', 'Forge', 'mars', 4, 24, 'ally')] },
  innkeeper: { name: 'Hettie', title: 'Innkeeper', kind: 'npc', element: 'mercury', hp: 98, pp: 56, atk: 22, def: 16, spd: 14, sprite: 'innkeeper', skills: [bodySkill('kettle-bash', 'Kettle Bash', 'mercury', 4, 28), bodySkill('warm-meal', 'Warm Meal', 'mercury', 5, 34, 'ally')] },
  guest1: { name: 'Corin', title: 'Wandering Guest', kind: 'npc', element: 'venus', hp: 94, pp: 50, atk: 24, def: 15, spd: 18, sprite: 'guest1', skills: [bodySkill('seed-shot', 'Seed Shot', 'venus', 4, 28), bodySkill('rest', 'Rest', 'venus', 4, 26, 'ally')] },
  guest2: { name: 'Alba', title: 'Wandering Guest', kind: 'npc', element: 'mercury', hp: 92, pp: 60, atk: 21, def: 14, spd: 21, sprite: 'guest2', skills: [bodySkill('mist', 'Mist', 'mercury', 4, 28), bodySkill('calm', 'Calm', 'mercury', 4, 26, 'ally')] },
  stablehand: { name: 'Joss', title: 'Stablehand', kind: 'npc', element: 'venus', hp: 104, pp: 44, atk: 28, def: 18, spd: 18, sprite: 'stablehand', skills: [bodySkill('pitchfork', 'Pitchfork', 'venus', 4, 30), bodySkill('brace', 'Brace', 'venus', 4, 22, 'ally')] },
  groom: { name: 'Fern', title: 'Groom', kind: 'npc', element: 'jupiter', hp: 90, pp: 52, atk: 23, def: 13, spd: 23, sprite: 'groom', skills: [bodySkill('gust-cut', 'Gust Cut', 'jupiter', 4, 28), bodySkill('swift', 'Swift', 'jupiter', 4, 24, 'ally')] },
};

export const BODIES = {};
for (const [id, h] of Object.entries(HEROES)) {
  BODIES[id] = { ...h, id, body: id, kind: 'hero', sprite: 'hero', skills: h.skills.map((s) => ({ ...s })), djinn: h.djinn.map((d) => ({ ...d })) };
}
for (const [id, b] of Object.entries(EXTRA_BODIES)) {
  BODIES[id] = { id, body: id, ...b, skills: b.skills.map((s) => ({ ...s })), djinn: b.djinn || [] };
}
for (const m of MONSTER_TEMPLATES) {
  if (BODIES[m.kind]) continue;
  BODIES[m.kind] = {
    id: m.kind,
    body: m.kind,
    name: m.name,
    title: 'Monster body',
    kind: 'monster',
    element: m.element,
    hp: m.hp,
    pp: 30,
    atk: m.atk,
    def: m.def,
    spd: m.spd,
    sprite: m.kind,
    skills: (m.skills && m.skills.length ? m.skills : [{ id: `${m.kind}-strike`, name: 'Strike', element: m.element, power: 22, target: 'enemy' }]).map((s) => ({ ...s, pp: 4 })),
    djinn: [],
  };
}
export const BODY_KEYS = Object.keys(BODIES);

export function bodyList() {
  return BODY_KEYS.map((id) => {
    const b = BODIES[id];
    return {
      id: b.id,
      name: b.name,
      title: b.title,
      kind: b.kind,
      element: b.element,
      hp: b.hp,
      pp: b.pp,
      atk: b.atk,
      def: b.def,
      spd: b.spd,
      sprite: b.sprite || '',
      skills: (b.skills || []).map((s) => ({ ...s })),
      djinn: (b.djinn || []).map((d) => ({ ...d })),
    };
  });
}

// Swap the body ("skin suit") of a character. Keeps level, exp, loot, gold, tames and team.
export function applyBody(character, bodyId) {
  const b = BODIES[bodyId];
  if (!b || !character) return false;
  const lv = Math.max(1, character.level || 1);
  character.hero = b.id;
  character.body = b.id;
  character.bodyKind = b.kind;
  character.bodyName = b.name;
  character.bodySprite = b.sprite || '';
  character.title = b.title;
  character.element = b.element;
  character.maxHp = b.hp + 14 * (lv - 1);
  character.hp = character.maxHp;
  character.maxPp = b.pp + 7 * (lv - 1);
  character.pp = character.maxPp;
  character.atk = b.atk + 3 * (lv - 1);
  character.def = b.def + 2 * (lv - 1);
  character.spd = b.spd + (lv - 1);
  character.skills = b.skills.map((s) => ({ ...s }));
  character.djinn = (b.djinn || []).map((d) => ({ ...d, state: 'set', recover: 0 }));
  return true;
}

const SPAWN_POINTS = [
  [{ x: 300, y: 170 }, { x: 300, y: 340 }, { x: 560, y: 256 }, { x: 150, y: 256 }],
  [{ x: 130, y: 160 }, { x: 640, y: 350 }, { x: 384, y: 300 }, { x: 384, y: 150 }],
  [{ x: 280, y: 170 }, { x: 280, y: 350 }, { x: 610, y: 256 }, { x: 120, y: 170 }],
];

// DRAFT PASS 5: real live multi-enemy encounter. Depth 2 Center Arena holds a
// six-monster Bell Choir pack (4 front row + 2 back row in the engine formation).
// Single-enemy rooms stay unchanged. Interacting with any pack member starts one
// battle with every living member of the pack.
const PACK_ROOMS = {
  2: {
    room: 1,
    packId: 'd2-r1-bell-choir',
    templates: ['bat', 'bat', 'slime', 'slime', 'husk', 'husk'],
    points: [
      { x: 244, y: 195 },
      { x: 461, y: 195 },
      { x: 352, y: 301 },
      { x: 200, y: 300 },
      { x: 520, y: 150 },
      { x: 384, y: 380 },
    ],
    hpMul: 0.55,
    atkMul: 0.6,
    defMul: 0.85,
    skillMul: 0.5,
    rewardMul: 0.5,
  },
};

// Floor themes: each depth picks a seeded theme so floors look and feel different.
export const FLOOR_THEMES = [
  { id: 'stone', name: 'Sunken Stone', floorA: '#302a23', floorB: '#28221c', grout: 'rgba(0,0,0,0.28)', wall: '#4d3f2d', wallDark: '#161109', accent: '#f0c97a', glow: 'rgba(240,201,122,0.16)', props: ['torch', 'banner', 'rubble', 'bones'] },
  { id: 'moss', name: 'Mossgrown Halls', floorA: '#273127', floorB: '#1f281f', grout: 'rgba(0,0,0,0.3)', wall: '#3e4c35', wallDark: '#10160f', accent: '#9be07f', glow: 'rgba(155,224,127,0.16)', props: ['moss', 'torch', 'rubble', 'roots'] },
  { id: 'ember', name: 'Cinder Depths', floorA: '#35231c', floorB: '#2c1c16', grout: 'rgba(0,0,0,0.32)', wall: '#5c3323', wallDark: '#1a0d09', accent: '#ff9d5c', glow: 'rgba(255,157,92,0.2)', props: ['torch', 'ember', 'bones', 'rubble'] },
  { id: 'frost', name: 'Frostbound Crypt', floorA: '#222c36', floorB: '#1b242d', grout: 'rgba(0,0,0,0.3)', wall: '#3d5266', wallDark: '#0d141b', accent: '#9fd8ff', glow: 'rgba(159,216,255,0.18)', props: ['crystal', 'torch', 'rubble', 'bones'] },
  { id: 'void', name: 'Violet Abyss', floorA: '#2b2037', floorB: '#231a2e', grout: 'rgba(0,0,0,0.32)', wall: '#4a3366', wallDark: '#130b1c', accent: '#c99bff', glow: 'rgba(201,155,255,0.18)', props: ['crystal', 'banner', 'torch', 'rubble'] },
  { id: 'gilded', name: 'Gilded Ruins', floorA: '#332c1c', floorB: '#2b2517', grout: 'rgba(0,0,0,0.3)', wall: '#6e5526', wallDark: '#1b140a', accent: '#ffd98a', glow: 'rgba(255,217,138,0.2)', props: ['torch', 'banner', 'crystal', 'rubble'] },
];

export const UNIQUE_NPCS = [
  { name: 'Mira', title: 'Lantern Keeper' },
  { name: 'Orin', title: 'Lost Cartographer' },
  { name: 'Sable', title: 'Echo Merchant' },
  { name: 'Tamsin', title: 'Soul Archivist' },
  { name: 'Kael', title: 'Wandering Blade' },
  { name: 'Ysolde', title: 'Rune Singer' },
  { name: 'Bram', title: 'Depth Hermit' },
  { name: 'Nyra', title: 'Tide Oracle' },
];

const BOSS_TITLES = ['Vault Warden', 'Cinder Tyrant', 'Abyss Colossus', 'Ruin Sovereign', 'Void Devourer', 'Sunken King'];

const PROP_ANCHORS = [
  { x: 86, y: 78 }, { x: 250, y: 78 }, { x: 430, y: 78 }, { x: 600, y: 78 }, { x: 696, y: 84 },
  { x: 72, y: 200 }, { x: 72, y: 330 }, { x: 696, y: 200 }, { x: 696, y: 330 },
  { x: 110, y: 440 }, { x: 300, y: 440 }, { x: 480, y: 440 }, { x: 660, y: 440 },
];

export const FLOOR_COUNTS = {
  depth1: [1, 1, 1],
};

// Growth curve: depth 100 is about 55x depth 1 for combat stats.
export function powerScale(depth, cap = 55) {
  const d = Math.max(1, Math.floor(Number(depth) || 1));
  return Math.pow(cap, (d - 1) / 99);
}


// DRAFT HOUR-1 FIX: keep generated and stored floors playable.
// Navi's layout JSON can put a spawn point outside the walk box (clamped under a wide prop)
// or put solids across a door lane. That leaves a living monster farther than INTERACT_RANGE
// from any ground the hero can stand on, so the floor can never clear and the chest/ladder
// stay locked. `reachableCellsForRoom` holds the shared walk model; `repairFloorReachability`
// repairs a floor in place and returns true when it changed anything (best effort: door drops
// stop after 8 solids, chest/ladder drops after 6, relocation tries 2 passes):
//   1. Ensure the room entry can reach the east door (drop the lowest layout solid until it can).
//   2. Ensure the chest and ladder can be used from reachable ground.
//   3. Move any living enemy out of reach to the nearest reachable cell.
const REACH_STEP = 4;
function cellsNear(cells, px, py, range) {
  for (let i = 0; i < cells.length; i += 1) {
    if (Math.hypot(cells[i].x - px, cells[i].y - py) <= range) return true;
  }
  return false;
}

// Ground the hero can stand on in one room, seeded from the entry (room 0) or from the west
// door edge (other rooms). Uses the same solids and pillars as blockedAt(). Shared by the
// repair and workers/depths-room/check-reach.mjs. Accepts a server floor (roomSolids) or a
// public /floor payload (rooms[i].solids).
export function reachableCellsForRoom(floor, i) {
  // DRAFT pass 11: audit/reach clearance is HERO_RADIUS + 6, not HERO_RADIUS. Layouts had passages
  // only 2-6px wider than the hero (depth 8 room 2: a 26px gap between two blocks, and a 6px strip
  // under the bottom wall). They passed the old audit, but players and the 13px-step movement could
  // not use them, so floor 8 could not be cleared. Blocked-at-physics still uses HERO_RADIUS.
  const R = HERO_RADIUS + 6;
  const STEP = REACH_STEP;
  const room = floor.rooms[i];
  const b = room.bounds;
  const hasRoomSolids = Array.isArray(floor.roomSolids) && Array.isArray(floor.roomSolids[i]);
  const solids = hasRoomSolids ? solidRectsForRoom(floor, i) : Array.isArray(room.solids) ? room.solids : solidRectsForRoom(floor, i);
  const pillars = room.pillars || [];
  const minX = b.minX + R, maxX = b.maxX - R, minY = b.minY + R, maxY = b.maxY - R;
  if (maxX < minX || maxY < minY) return { cells: [], east: false, eastYs: [] };
  const cols = Math.floor((maxX - minX) / STEP) + 1;
  const rows = Math.floor((maxY - minY) / STEP) + 1;
  const xAt = (c) => minX + c * STEP;
  const yAt = (r) => minY + r * STEP;
  const blocked = (x, y) => {
    for (const s of solids) if (x + R > s.x && x - R < s.x + s.w && y + R > s.y && y - R < s.y + s.h) return true;
    for (const s of pillars) if (x + R > s.x && x - R < s.x + s.w && y + R > s.y && y - R < s.y + s.h) return true;
    return false;
  };
  const seen = new Uint8Array(cols * rows);
  const q = [];
  const push = (c, r) => {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return;
    const k = r * cols + c;
    if (seen[k]) return;
    const x = xAt(c), y = yAt(r);
    if (blocked(x, y)) return;
    seen[k] = 1;
    q.push(k);
  };
  if (i === 0) {
    const ex = room.entry && Number.isFinite(room.entry.x) ? room.entry.x : ENTRY_X;
    const ey = room.entry && Number.isFinite(room.entry.y) ? room.entry.y : ENTRY_Y;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (Math.hypot(xAt(c) - ex, yAt(r) - ey) <= 44) push(c, r);
      }
    }
  } else {
    // DRAFT pass 11: a room after the first is entered from the west door only at a y where the
    // previous room can actually reach its east door. Seeding every west-edge row let an enclosed
    // pocket (depth 6 room 2 top-left, with enemy d6-e6 inside) pass the audit while the hero could
    // never cross from room 1 at that y.
    const prev = floor.rooms[i - 1] ? reachableCellsForRoom(floor, i - 1) : null;
    const crossYs = (prev && prev.eastYs) || [];
    // DRAFT pass 17b (Hour 9 review): seed from the server's real landing spot (goodDoorSpot) so a
    // sealed pocket just inside a door is never counted as reachable; enemies inside it get moved
    // out by repairFloorReachability and the landing check sees the same floor the server uses.
    const goalInfo = roomGoalInfo(floor, i);
    for (const cy of crossYs) {
      const spot = goodDoorSpotWithInfo(room, floor, b.minX + HERO_RADIUS + 10, cy, goalInfo);
      for (let r = 0; r < rows; r += 1) {
        if (Math.abs(yAt(r) - spot.y) > 30) continue;
        for (let c = 0; c < cols; c += 1) {
          if (Math.abs(xAt(c) - spot.x) > 34) continue;
          push(c, r);
        }
      }
    }
  }
  for (let h = 0; h < q.length; h += 1) {
    const k = q[h];
    const c = k % cols, r = (k - c) / cols;
    push(c + 1, r); push(c - 1, r); push(c, r + 1); push(c, r - 1);
  }
  const cells = [];
  const eastYSet = new Set();
  for (let r = 0; r < rows; r += 1) {
    const y = yAt(r);
    const canExit = !blocked(maxX, y); // pressing right clamps onto x=maxX and fires the east door trigger
    for (let c = 0; c < cols; c += 1) {
      if (!seen[r * cols + c]) continue;
      const x = xAt(c);
      cells.push({ x, y });
      if (canExit && x >= maxX - 20) eastYSet.add(y);
    }
  }
  const eastYs = [...eastYSet].sort((a, b2) => a - b2);
  return { cells, east: eastYs.length > 0, eastYs };
}

export function repairFloorReachability(floor) {
  if (!floor || !Array.isArray(floor.rooms) || !Array.isArray(floor.enemies)) return false;
  const REACH = INTERACT_RANGE - 10;
  let changed = false;
  const layoutSolids = (i) => (Array.isArray(floor.roomSolids) && Array.isArray(floor.roomSolids[i]) ? floor.roomSolids[i] : null);
  const reachFor = (i) => reachableCellsForRoom(floor, i);
  const ptsFor = (i) => {
    const pts = [];
    if (floor.chest && floor.chest.roomIndex === i) pts.push(floor.chest);
    if (floor.ladder && floor.ladder.roomIndex === i) pts.push(floor.ladder);
    return pts;
  };
  const nearPt = (s, p, pad = 54) => s.x < p.x + pad && s.x + s.w > p.x - pad && s.y < p.y + pad && s.y + s.h > p.y - pad;
  // DRAFT pass 11 audit fix: drop only solids whose removal repairs the room. Each step scores the
  // candidates bottom-most first (decor chunks), skips solids near the chest/ladder, and keeps the
  // one that best improves the room; if no single drop helps (chunked props that only open when
  // several chunks are gone) it falls back to the bottom-most one. Restored candidates cost nothing.
  const repairByDrops = (i, ok, maxDrops) => {
    let drops = 0;
    let reach = reachFor(i);
    while (!ok(reach) && drops < maxDrops) {
      const list = layoutSolids(i);
      if (!list || !list.length) break;
      const pts = ptsFor(i);
      const order = list
        .map((s, k) => ({ s, k }))
        .filter(({ s }) => !pts.some((p) => nearPt(s, p)))
        .sort((a, b) => b.s.y + b.s.h - (a.s.y + a.s.h) || b.s.h - a.s.h);
      if (!order.length) break;
      const score = (r) => r.cells.length + (r.east ? 1e5 : 0);
      const baseScore = score(reach);
      let pickK = -1;
      for (const { k } of order) {
        const [removed] = list.splice(k, 1);
        const r2 = reachFor(i);
        list.splice(k, 0, removed);
        if (ok(r2)) { pickK = k; break; }
        if (pickK === -1 && score(r2) < baseScore) { pickK = k; break; }
        if (pickK === -1) pickK = k;
      }
      if (pickK === -1) pickK = order[0].k;
      list.splice(pickK, 1);
      reach = reachFor(i);
      drops += 1;
      changed = true;
    }
    return reach;
  };
  for (let i = 0; i < floor.rooms.length; i += 1) {
    const room = floor.rooms[i];
    if (!room || !room.bounds) continue;
    // A room after the first is seeded only from the previous room's east door rows. If the
    // previous room cannot reach its east door, no solid dropped here can help: leave this room alone.
    if (i > 0) {
      const back = reachFor(i - 1);
      if (!back || !back.eastYs.length) continue;
    }
    let reach = reachFor(i);
    reach = repairByDrops(i, (r) => r.cells.length > 0 && (!room.doorEast || r.east), 8);
    for (const key of ['chest', 'ladder']) {
      const obj = floor[key];
      if (!obj || obj.roomIndex !== i) continue;
      if (!reach.cells.length) break;
      reach = repairByDrops(i, (r) => r.cells.length > 0 && cellsNear(r.cells, obj.x, obj.y, REACH), 6);
    }
    if (!reach.cells.length) continue;
    const roomEnemies = floor.enemies.filter((e) => e.roomIndex === i);
    for (const e of roomEnemies) {
      if (e.alive === false || e.hp === 0) continue;
      if (cellsNear(reach.cells, e.x, e.y, REACH)) continue;
      let best = null;
      // Pass 0 keeps clear of other enemies, chest and ladder; pass 1 drops that spacing so a
      // cramped room still gets a reachable spot.
      for (let pass = 0; pass < 2 && !best; pass += 1) {
        let bestD = Infinity;
        for (const c of reach.cells) {
          if (pass === 0) {
            let clash = false;
            for (const o of roomEnemies) {
              if (o !== e && Math.hypot(c.x - o.x, c.y - o.y) < 34) { clash = true; break; }
            }
            if (!clash) for (const key of ['chest', 'ladder']) {
              const o = floor[key];
              if (o && o.roomIndex === i && Math.hypot(c.x - o.x, c.y - o.y) < 64) { clash = true; break; }
            }
            if (clash) continue;
          }
          const dist = Math.hypot(c.x - e.x, c.y - e.y);
          if (dist < bestD) { bestD = dist; best = c; }
        }
      }
      if (best) {
        e.x = best.x;
        e.y = best.y;
        changed = true;
      }
    }
  }
  return changed;
}

export function generateFloor(depth, worldSeed = DEPTHS_WORLD_SEED) {
  const d = Math.max(1, Math.floor(Number(depth) || 1));
  const seed = hashString(`${worldSeed}:depth:${d}`);
  const rand = mulberry32(seed);
  const theme = FLOOR_THEMES[Math.floor(rand() * FLOOR_THEMES.length)];
  const rooms = [];
  const layout = layoutForDepth(d);
  const roomCount = layout ? layout.rooms.length : ROOM_COUNT;
  const roomSolids = [];
  for (let i = 0; i < roomCount; i += 1) {
    const lr = layout ? layout.rooms[i] : null;
    const props = [];
    const propCount = 3 + Math.floor(rand() * 3);
    const used = new Set();
    for (let p = 0; p < propCount; p += 1) {
      let ai = Math.floor(rand() * PROP_ANCHORS.length);
      let guard = 0;
      while (used.has(ai) && guard < 14) {
        ai = (ai + 1) % PROP_ANCHORS.length;
        guard += 1;
      }
      used.add(ai);
      const anchor = PROP_ANCHORS[ai];
      const kind = theme.props[(p + i + Math.floor(rand() * 2)) % theme.props.length];
      props.push({ kind, x: anchor.x + Math.round((rand() - 0.5) * 26), y: anchor.y + Math.round((rand() - 0.5) * 12) });
    }
    if (!props.some((p) => p.kind === 'torch')) props.push({ kind: 'torch', x: 384 + (i % 2 ? 96 : -96), y: 76 });
    rooms.push({
      id: `d${d}-r${i}`,
      index: i,
      name: `Depth ${d} · ${lr ? lr.label : ROOM_NAMES[i]}`,
      doorWest: i > 0,
      doorEast: i < roomCount - 1,
      // DRAFT FIX GATE: lush 5-room art paints its walls inside the old edge margin, so
      // keep the walk box on the painted floor (no walking onto walls/banners/water).
      bounds: layout
        ? {
            minX: 118,
            // Chest room keeps the chest/exit column walkable (chest sits at x=687).
            maxX: layout.chestRoom === i ? 712 : 680,
            minY: 76,
            maxY: 444,
          }
        : {
            minX: WALK_MARGIN,
            maxX: ROOM_W - WALK_MARGIN,
            minY: WALK_MARGIN,
            maxY: ROOM_H - WALK_MARGIN,
          },
      pillars: layout ? [] : PILLARS.map((p) => ({ ...p })),
      props,
      crop: lr ? lr.crop : null,
      entry: { x: ENTRY_X, y: ENTRY_Y },
    });
    // Clone layout solids so repairFloorReachability can drop one without mutating the shared layout JSON.
    roomSolids.push(lr ? (lr.solids || []).map((s) => ({ ...s })) : []);
  }
  // Keep the spawn entry point clear in the first room: drop JSON solids that cover it.
  if (layout) {
    roomSolids[0] = (roomSolids[0] || []).filter((s) => !(s.x < ENTRY_X + 44 && s.x + s.w > ENTRY_X - 44 && s.y < ENTRY_Y + 44 && s.y + s.h > ENTRY_Y - 44));
  }
  // Chest and ladder must stay reachable: drop JSON solids that cover their points.
  if (layout) {
    const nearPt = (s, p, pad = 46) => p && s.x < p.x + pad && s.x + s.w > p.x - pad && s.y < p.y + pad && s.y + s.h > p.y - pad;
    if (layout.chest && roomSolids[layout.chestRoom]) roomSolids[layout.chestRoom] = roomSolids[layout.chestRoom].filter((s) => !nearPt(s, layout.chest));
    if (layout.ladder && roomSolids[layout.ladderRoom]) roomSolids[layout.ladderRoom] = roomSolids[layout.ladderRoom].filter((s) => !nearPt(s, layout.ladder));
  }
  const extra = d <= 2 ? 0 : Math.min(3, Math.floor((d - 1) / 2));
  const chestRoomIndex = layout ? layout.chestRoom : 2;
  const ladderRoomIndex = layout ? layout.ladderRoom : 2;
  const counts = layout
    ? layout.rooms.map((_, i) => (i === 0 || i === roomCount - 1 ? 1 : 1 + extra))
    : [1 + extra, 1 + extra, 1 + extra];
  const pool = MONSTER_TEMPLATES.filter((m) => d >= m.minDepth);
  const hpScale = powerScale(d, 55);
  const atkScale = powerScale(d, 55);
  const defScale = powerScale(d, 55);
  const expScale = powerScale(d, 40);
  const goldScale = powerScale(d, 30);
  const enemies = [];
  let n = 0;
  for (let r = 0; r < roomCount; r += 1) {
    const packCfg = PACK_ROOMS[d] && PACK_ROOMS[d].room === r ? PACK_ROOMS[d] : null;
    const roomEnemyCount = packCfg ? packCfg.templates.length : counts[r];
    for (let c = 0; c < roomEnemyCount; c += 1) {
      n += 1;
      const isVaultGuard = !packCfg && r === chestRoomIndex && c === counts[r] - 1 && d >= 4;
      const packTemplate = packCfg ? pool.find((m) => m.kind === packCfg.templates[c % packCfg.templates.length]) : null;
      const template = packTemplate || (isVaultGuard ? pool[pool.length - 1] : pool[Math.floor(rand() * pool.length)]);
      const roomSpawns = layout && layout.rooms[r].spawns && layout.rooms[r].spawns.length ? layout.rooms[r].spawns : null;
      const base = SPAWN_POINTS[r % SPAWN_POINTS.length];
      // DRAFT: on layout floors without JSON spawn points, keep default spawns out of room solids
      // (Floor 11 center arena has a large kiln pillar; an enemy inside it blocked floor clear).
      const safeSpawn = () => {
        const solids = roomSolids[r] || [];
        const free = (p) => p.x >= 96 && p.x <= ROOM_W - 96 && p.y >= 96 && p.y <= ROOM_H - 96 && !solids.some((s) => p.x > s.x - 28 && p.x < s.x + s.w + 28 && p.y > s.y - 28 && p.y < s.y + s.h + 28);
        const opts = [...base, { x: 130, y: 150 }, { x: 638, y: 150 }, { x: 130, y: 362 }, { x: 638, y: 362 }, { x: 130, y: 256 }, { x: 638, y: 256 }, { x: 384, y: 106 }, { x: 384, y: 410 }].filter(free);
        return opts.length ? opts[c % opts.length] : base[c % base.length];
      };
      const point = packCfg ? packCfg.points[c % packCfg.points.length] : roomSpawns ? roomSpawns[c % roomSpawns.length] : layout ? safeSpawn() : base[c % base.length];
      const jx = layout ? 0 : Math.round((rand() - 0.5) * 24);
      const jy = layout ? 0 : Math.round((rand() - 0.5) * 24);
      const hp = Math.round(template.hp * hpScale * (packCfg ? packCfg.hpMul : 1));
      enemies.push({
        id: `d${d}-e${n}`,
        depth: d,
        kind: template.kind,
        name: template.name,
        level: d,
        element: template.element,
        weak: template.weak,
        roomId: `d${d}-r${r}`,
        roomIndex: r,
        x: clampNum(point.x + jx, WALK_MARGIN + 24, ROOM_W - WALK_MARGIN - 24, point.x),
        y: clampNum(point.y + jy, WALK_MARGIN + 24, ROOM_H - WALK_MARGIN - 24, point.y),
        maxHp: hp,
        hp,
        atk: Math.round(template.atk * atkScale * (packCfg ? packCfg.atkMul : 1)),
        def: Math.round(template.def * defScale * (packCfg ? packCfg.defMul : 1)),
        spd: template.spd + Math.floor(d / 4),
        exp: Math.round(template.exp * expScale * (packCfg ? packCfg.rewardMul : 1)),
        gold: Math.round(template.gold * goldScale * (packCfg ? packCfg.rewardMul : 1)),
        skills: (template.skills || []).map((s) => ({ ...s, power: Math.round((s.power || 0) * (packCfg ? packCfg.skillMul : 1)) })),
        skill: template.skill ? { ...template.skill, power: Math.round((template.skill.power || 0) * (packCfg ? packCfg.skillMul : 1)) } : null,
        drops: rollLoot(rand, packCfg ? (c === 0 ? 2 : 0) : 1 + (rand() < 0.35 ? 1 : 0), d),
        packId: packCfg ? packCfg.packId : null,
        alive: true,
      });
    }
  }
  // Boss every 10 floors: guards the vault (room 3).
  let bossId = null;
  if (d % 10 === 0) {
    const bossT = pool[pool.length - 1];
    const bossName = `${BOSS_TITLES[(Math.floor(d / 10) - 1) % BOSS_TITLES.length]} of Depth ${d}`;
    // DRAFT pass 16 (Hour 8, F15): tune bosses for the arrival level. Depth 10: HP x1.7 and ATK x0.98
    // (about 343 HP / 46 ATK, was 383 / 52). Depth 20+: ATK x0.73 (about 52 ATK, was 78), HP stays x1.9.
    const bossHpMul = d <= 10 ? 1.7 : 1.9;
    const bossAtkMul = d <= 10 ? 0.98 : 0.73;
    const bossHp = Math.round(bossT.hp * hpScale * bossHpMul);
    bossId = `d${d}-boss`;
    enemies.push({
      id: bossId,
      depth: d,
      kind: bossT.kind,
      name: bossName,
      level: d + 2,
      isBoss: true,
      element: bossT.element,
      weak: bossT.weak,
      roomId: `d${d}-r${layout ? layout.bossRoom : 2}`,
      roomIndex: layout ? layout.bossRoom : 2,
      x: layout && layout.bossSpawn ? layout.bossSpawn.x : 468,
      y: layout && layout.bossSpawn ? layout.bossSpawn.y : 356,
      maxHp: bossHp,
      hp: bossHp,
      atk: Math.round(bossT.atk * atkScale * bossAtkMul),
      def: Math.round(bossT.def * defScale * 1.35),
      spd: bossT.spd + Math.floor(d / 3),
      exp: Math.round(bossT.exp * expScale * 4),
      gold: Math.round(bossT.gold * goldScale * 5),
      skills: (bossT.skills || []).map((s) => ({ ...s, power: Math.round(s.power * 1.4) })),
      skill: bossT.skills ? { ...bossT.skills[0] } : null,
      drops: rollLoot(rand, 4, d),
      alive: true,
    });
  }
  // Unique NPC every 5 floors, waiting in the entry room.
  let npc = null;
  if (d % 5 === 0) {
    const pick = UNIQUE_NPCS[(Math.floor(d / 5) - 1) % UNIQUE_NPCS.length];
    npc = { id: `d${d}-npc`, name: pick.name, title: pick.title, depth: d, roomIndex: 0, x: 520, y: 170 };
  }
  const chestGold = Math.round((15 * d + 10 + rand() * 20 * d) * Math.min(8, goldScale));
  const chestLoot = rollLoot(rand, 2 + Math.floor(d / 4), d);
  const floor = {
    depth: d,
    seed,
    layoutRev: LAYOUT_REV,
    theme,
    npc,
    bossId,
    bossRev: BOSS_REV,
    rooms,
    roomSolids,
    enemies,
    chest: {
      roomId: `d${d}-r${chestRoomIndex}`,
      roomIndex: chestRoomIndex,
      x: layout && layout.chest ? layout.chest.x : CHEST_POS.x,
      y: layout && layout.chest ? layout.chest.y : CHEST_POS.y,
      unlocked: false,
      opened: false,
      gold: chestGold,
      loot: chestLoot,
    },
    ladder: {
      roomId: `d${d}-r${ladderRoomIndex}`,
      roomIndex: ladderRoomIndex,
      x: layout && layout.ladder ? layout.ladder.x : LADDER_POS.x,
      y: layout && layout.ladder ? layout.ladder.y : LADDER_POS.y,
      unlocked: false,
      toDepth: d + 1,
    },
    cleared: false,
  };
  // DRAFT HOUR-1 FIX: never return a floor with a sealed door lane or an out-of-reach spawn.
  repairFloorReachability(floor);
  return floor;
}

// DRAFT pass 16 (Hour 8, F15): retune a stored boss floor in place (keeps every other bit of progress).
export function retuneFloorBoss(floor, worldSeed = DEPTHS_WORLD_SEED) {
  if (!floor || !floor.bossId || (floor.bossRev || 1) >= BOSS_REV) return false;
  const fresh = generateFloor(floor.depth, worldSeed);
  const freshBoss = fresh.enemies.find((e) => e.isBoss);
  const boss = (floor.enemies || []).find((e) => e.isBoss);
  if (!freshBoss || !boss) return false;
  const wasFull = boss.hp >= boss.maxHp;
  boss.maxHp = freshBoss.maxHp;
  boss.atk = freshBoss.atk;
  boss.def = freshBoss.def;
  // DRAFT pass 16b (Hour 8 review): a dead boss stays at 0 HP, not 1.
  boss.hp = !boss.alive ? 0 : wasFull ? boss.maxHp : Math.min(boss.maxHp, Math.max(1, boss.hp));
  floor.bossRev = BOSS_REV;
  return true;
}

// DRAFT PASS 5: upgrade an existing floor in place with its pack room, keeping all other progress.
export function upgradeFloorWithPack(floor, worldSeed = DEPTHS_WORLD_SEED) {
  const cfg = floor && PACK_ROOMS[floor.depth];
  if (!cfg || !Array.isArray(floor.enemies) || floor.enemies.some((e) => e.packId)) return false;
  const fresh = generateFloor(floor.depth, worldSeed);
  const pack = fresh.enemies.filter((e) => e.packId === cfg.packId);
  if (!pack.length) return false;
  const roomWasCleared = floor.enemies.some((e) => e.roomIndex === cfg.room && !e.alive);
  floor.enemies = floor.enemies
    .filter((e) => e.roomIndex !== cfg.room)
    .concat(roomWasCleared ? pack.map((e) => ({ ...e, alive: false, hp: 0 })) : pack);
  floor.layoutRev = LAYOUT_REV;
  return true;
}

export function publicFloor(floor, { includeEnemies = true } = {}) {
  return {
    depth: floor.depth,
    cleared: !!floor.cleared,
    theme: floor.theme ? { ...floor.theme } : null,
    npc: floor.npc ? { ...floor.npc } : null,
    bossId: floor.bossId || null,
    rooms: floor.rooms.map((r) => ({
      id: r.id,
      index: r.index,
      name: r.name,
      doorWest: !!r.doorWest,
      doorEast: !!r.doorEast,
      bounds: { ...r.bounds },
      pillars: (r.pillars || []).map((p) => ({ ...p })),
      props: (r.props || []).map((p) => ({ ...p })),
      crop: r.crop || null,
      solids: solidRectsForRoom(floor, r.index),
      entry: { ...r.entry },
    })),
    chest: {
      roomId: floor.chest.roomId,
      roomIndex: floor.chest.roomIndex,
      x: floor.chest.x,
      y: floor.chest.y,
      unlocked: !!floor.chest.unlocked,
      opened: !!floor.chest.opened,
    },
    ladder: {
      roomId: floor.ladder.roomId,
      roomIndex: floor.ladder.roomIndex,
      x: floor.ladder.x,
      y: floor.ladder.y,
      unlocked: !!floor.ladder.unlocked,
      toDepth: floor.ladder.toDepth,
    },
    enemies: includeEnemies
      ? floor.enemies.map((e) => ({
          id: e.id,
          kind: e.kind,
          name: e.name,
          level: e.level,
          element: e.element,
          weak: e.weak,
          roomId: e.roomId,
          roomIndex: e.roomIndex,
          x: e.x,
          y: e.y,
          hp: e.hp,
          maxHp: e.maxHp,
          atk: e.atk,
          def: e.def,
          isBoss: !!e.isBoss,
          packId: e.packId || null,
          alive: !!e.alive,
        }))
      : undefined,
  };
}

// ---------- movement / collision ----------

export function blockedAt(room, x, y, r = HERO_RADIUS, floor = null) {
  const b = room.bounds;
  if (x < b.minX + r || x > b.maxX - r || y < b.minY + r || y > b.maxY - r) return true;
  for (const p of room.pillars || []) {
    if (x + r > p.x && x - r < p.x + p.w && y + r > p.y && y - r < p.y + p.h) return true;
  }
  const roomIndex = Number.isFinite(room.index) ? room.index : 0;
  const solids = floor ? solidRectsForRoom(floor, roomIndex) : room.solids || [];
  for (const s of solids) {
    if (x + r > s.x && x - r < s.x + s.w && y + r > s.y && y - r < s.y + s.h) return true;
  }
  return false;
}

// DRAFT pass 11: pick a clear landing spot at a room door. The y range now reaches the room's real
// edges (was minY+40 .. maxY-40), so a low crossing lane (y=428) lands in a room's bottom strip
// instead of being clamped to y=404 and falling back into a sealed pocket (depth 12 room 3).
export function doorSpot(room, floor, x, yPref) {
  const minY = Math.ceil(room.bounds.minY + HERO_RADIUS);
  const maxY = Math.floor(room.bounds.maxY - HERO_RADIUS);
  const ys = [yPref, ENTRY_Y, 300, 212, 350, 160, 144, 430, 420, 256];
  for (const dx of [0, -18, 18, -36, 36, -54, 54]) {
    for (const y of ys) {
      const yy = Math.round(clampNum(y, minY, maxY, ENTRY_Y));
      const xx = x + dx;
      if (!blockedAt(room, xx, yy, HERO_RADIUS, floor)) return { x: xx, y: yy };
    }
  }
  return { x: room.entry.x, y: room.entry.y };
}

// DRAFT pass 17 (Hour 9, F66): door landing safety. Navi layouts can leave a sealed pocket just
// inside a door (depth 8 room 3 / room index 2 top-left, depth 12 room 3). doorSpot() only checked that the landing
// cell itself was free, so crossing at that height dropped the hero into the pocket with no way
// east, and the hero could only walk back. These helpers label the room's real-radius walkable
// cells into connected components, mark the components that reach the room goal (the east exit, or
// the chest / ladder in a room with no east door), and return a landing spot in a good component.
// DRAFT pass 17b: cache the component map per floor object. The signature covers the room geometry
// and the chest / ladder boxes, so repairFloorReachability dropping a solid (or a ladder / chest
// move) recomputes it, while audits and repeated reach checks reuse the first result.
const _goalInfoCache = new WeakMap();
function roomGoalSig(floor, roomIndex) {
  const room = floor.rooms[roomIndex];
  const parts = [roomIndex, room.doorEast ? 1 : 0, room.bounds.minX, room.bounds.minY, room.bounds.maxX, room.bounds.maxY];
  for (const p of room.pillars || []) parts.push(p.x, p.y, p.w, p.h);
  for (const s of solidRectsForRoom(floor, roomIndex)) parts.push(s.x, s.y, s.w, s.h);
  return parts.join(',');
}

export function roomGoalInfo(floor, roomIndex) {
  const room = floor.rooms[roomIndex];
  if (!room) return null;
  const sig = roomGoalSig(floor, roomIndex);
  const hit = _goalInfoCache.get(floor);
  if (hit && hit.get(roomIndex) && hit.get(roomIndex).sig === sig) return hit.get(roomIndex).info;
  const info = buildRoomGoalInfo(floor, roomIndex);
  let map = hit;
  if (!map) { map = new Map(); _goalInfoCache.set(floor, map); }
  map.set(roomIndex, { sig, info });
  return info;
}

function buildRoomGoalInfo(floor, roomIndex) {
  const room = floor.rooms[roomIndex];
  const b = room.bounds;
  const R = HERO_RADIUS;
  const STEP = 4;
  const minX = b.minX + R, maxX = b.maxX - R, minY = b.minY + R, maxY = b.maxY - R;
  if (maxX < minX || maxY < minY) return null;
  const cols = Math.floor((maxX - minX) / STEP) + 1;
  const rows = Math.floor((maxY - minY) / STEP) + 1;
  const comp = new Int32Array(cols * rows).fill(-1); // -1 unknown, -2 blocked, >= 0 component id
  const good = [];
  const goals = [];
  for (const key of ['chest', 'ladder']) {
    const o = floor[key];
    if (o && o.roomIndex === roomIndex) goals.push({ x: o.x, y: o.y });
  }
  for (let r0 = 0; r0 < rows; r0 += 1) {
    for (let c0 = 0; c0 < cols; c0 += 1) {
      if (comp[r0 * cols + c0] !== -1) continue;
      const sx = minX + c0 * STEP, sy = minY + r0 * STEP;
      if (blockedAt(room, sx, sy, R, floor)) { comp[r0 * cols + c0] = -2; continue; }
      const id = good.length;
      let ok = false;
      comp[r0 * cols + c0] = id;
      const q = [r0 * cols + c0];
      for (let h = 0; h < q.length; h += 1) {
        const k = q[h];
        const c = k % cols, r = (k - c) / cols;
        const x = minX + c * STEP, y = minY + r * STEP;
        if (room.doorEast && x >= maxX - STEP && !blockedAt(room, maxX, y, R, floor)) ok = true;
        for (const g of goals) if (Math.hypot(x - g.x, y - g.y) <= INTERACT_RANGE) ok = true;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nc = c + di, nr = r + dj;
          if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
          const nk = nr * cols + nc;
          if (comp[nk] !== -1) continue;
          const nx = minX + nc * STEP, ny = minY + nr * STEP;
          if (blockedAt(room, nx, ny, R, floor)) { comp[nk] = -2; continue; }
          comp[nk] = id;
          q.push(nk);
        }
      }
      good.push(ok);
    }
  }
  return { cols, rows, minX, minY, step: STEP, comp, good, hasEast: !!room.doorEast, hasGoal: goals.length > 0 };
}

function spotGoodWith(info, spot) {
  if (!info || (!info.hasEast && !info.hasGoal)) return true;
  const { cols, rows, minX, minY, step, comp, good } = info;
  const ci = Math.round((spot.x - minX) / step), ri = Math.round((spot.y - minY) / step);
  for (let dj = -2; dj <= 2; dj += 1) for (let di = -2; di <= 2; di += 1) {
    const c = ci + di, r = ri + dj;
    if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
    const id = comp[r * cols + c];
    if (id >= 0 && good[id]) return true;
  }
  return false;
}

export function spotReachesGoal(floor, roomIndex, spot) {
  const room = floor.rooms[roomIndex];
  const index = Number.isFinite(room && room.index) ? room.index : roomIndex;
  return spotGoodWith(roomGoalInfo(floor, index), spot);
}

function goodDoorSpotWithInfo(room, floor, x, yPref, info) {
  const first = doorSpot(room, floor, x, yPref);
  if (spotGoodWith(info, first)) return first;
  const b = room.bounds;
  const minY = Math.ceil(b.minY + HERO_RADIUS), maxY = Math.floor(b.maxY - HERO_RADIUS);
  const prefer = Math.round(clampNum(yPref, minY, maxY, ENTRY_Y));
  const maxD = Math.max(prefer - minY, maxY - prefer);
  for (let d = 2; d <= maxD; d += 2) {
    for (const y of [prefer + d, prefer - d]) {
      if (y < minY || y > maxY) continue;
      const spot = doorSpot(room, floor, x, y);
      if (spotGoodWith(info, spot)) return spot;
    }
  }
  return first;
}

export function goodDoorSpot(room, floor, x, yPref) {
  const roomIndex = Number.isFinite(room.index) ? room.index : 0;
  return goodDoorSpotWithInfo(room, floor, x, yPref, roomGoalInfo(floor, roomIndex));
}

// DRAFT pass 11: one tick moves 13px, but layout props leave 10px slots (for example the slot left of the
// top-left pillar in depth 6 room 1). If the full step is blocked, try smaller steps so the hero can
// slide up to the edge of a prop instead of stopping 1-4px short and wedging against it.
function slideStep(character, delta, axis, room, r, floor) {
  const b = room.bounds;
  const lo = (axis === 'x' ? b.minX : b.minY) + r;
  const hi = (axis === 'x' ? b.maxX : b.maxY) - r;
  const cur = character[axis];
  const full = clampNum(cur + delta, lo, hi, cur);
  if (!blockedAt(room, axis === 'x' ? full : character.x, axis === 'x' ? character.y : full, r, floor)) return full;
  for (let i = 1; i <= 3; i += 1) {
    const part = clampNum(cur + delta * (1 - i / 4), lo, hi, cur);
    if (part === cur) continue;
    if (!blockedAt(room, axis === 'x' ? part : character.x, axis === 'x' ? character.y : part, r, floor)) return part;
  }
  return cur;
}

// eslint-disable-next-line no-unused-vars
export function tryMove(character, dx, dy, room, floor = null) {
  let moved = false;
  const r = HERO_RADIUS;
  if (dx) {
    const nx = slideStep(character, dx, 'x', room, r, floor);
    if (nx !== character.x) {
      character.x = nx;
      moved = true;
    }
  }
  if (dy) {
    const ny = slideStep(character, dy, 'y', room, r, floor);
    if (ny !== character.y) {
      character.y = ny;
      moved = true;
    }
  }
  return moved;
}

export function randomWanderTarget(character, room, rand = Math.random, floor = null) {
  const b = room.bounds;
  const r = HERO_RADIUS + 4;
  for (let i = 0; i < 12; i += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = 40 + rand() * 90;
    const x = clampNum(character.x + Math.cos(angle) * radius, b.minX + r, b.maxX - r, character.x);
    const y = clampNum(character.y + Math.sin(angle) * radius, b.minY + r, b.maxY - r, character.y);
    if (!blockedAt(room, x, y, r, floor)) return { x, y };
  }
  return { x: character.x, y: character.y };
}

// ---------- battle setup (rules in src/play/combat-engine.js) ----------

export function makeHeroCombatant(c, side) {
  // Weapon paths (DRAFT): blade = +2 ATK/tier; aegis = +2 DEF +4 HP/tier; staff = +1 ATK +4 PP/tier.
  // Each forged tier unlocks one weapon skill (tier 1, 2, 3).
  const tier = c.weaponTier || 0;
  const path = c.weaponPath || 'blade';
  // DRAFT pass 16 (Hour 8, F7): one helper owns weapon-path and equipment bonuses.
  const g = gearBonuses(c);
  const maxHp = c.maxHp + g.hp;
  const maxPp = c.maxPp + g.pp;
  const skills = (c.skills || []).map((s) => ({ ...s }));
  if (tier >= 1) skills.push({ id: 'weapon-cleave', name: path === 'staff' ? 'Arcane Bolt' : path === 'aegis' ? 'Shield Bash' : 'Cleave', element: c.element, pp: 5, power: 34, target: 'enemy' });
  if (tier >= 2) skills.push({ id: 'weapon-tempest', name: path === 'staff' ? 'Starfall' : path === 'aegis' ? 'Bulwark Wave' : 'Tempest Edge', element: c.element, pp: 9, power: 24, target: 'allEnemies' });
  if (tier >= 3) skills.push({ id: 'weapon-aegis', name: path === 'staff' ? 'Mend Light' : 'Renewing Ward', element: c.element, pp: 7, power: 34, target: 'ally' });
  return {
    id: c.id,
    ownerId: c.id,
    side,
    name: c.name,
    isMonster: false,
    isAgent: !!c.isAgent,
    agentAccount: !!c.agentAccount,
    agentRole: c.agentRole || '',
    hero: c.hero,
    element: c.element,
    weak: null,
    level: c.level,
    // DRAFT PASS 3: never add the gear HP/PP bonus again on top of the saved current HP.
    // (That double-add made HP jump 95 -> 141 on reload / next battle.)
    hp: Math.min(maxHp, Math.max(0, Math.round(c.hp))),
    maxHp,
    pp: Math.min(maxPp, Math.max(0, Math.round(c.pp))),
    maxPp,
    atk: c.atk + g.atk,
    def: c.def + g.def,
    spd: c.spd + g.spd,
    skills,
    djinn: (c.djinn || []).map((d) => {
      // DRAFT LOP Standard: each Tame out gets its own HP/PP for the battle HUD cards.
      const tameMaxHp = 44 + (c.level || 1) * 4;
      const tameMaxPp = 16 + (c.level || 1) * 2;
      const tameHp = Number.isFinite(d.hp) ? d.hp : tameMaxHp;
      const tamePp = Number.isFinite(d.pp) ? d.pp : tameMaxPp;
      return {
        id: d.id,
        name: d.name,
        element: d.element,
        state: d.state || 'set',
        recover: d.recover || 0,
        hp: Math.max(0, Math.min(tameMaxHp, Math.round(tameHp))),
        maxHp: tameMaxHp,
        pp: Math.max(0, Math.min(tameMaxPp, Math.round(tamePp))),
        maxPp: tameMaxPp,
      };
    }),
    defending: false,
    alive: c.hp > 0,
    // DRAFT pass 19: formation row for the party (back behind the Tames by default).
    row: 'back',
  };
}

export function makeMonsterCombatant(enemy, side = 'B') {
  return {
    id: `m:${enemy.id}`,
    enemyId: enemy.id,
    ownerId: null,
    side,
    name: enemy.name,
    isMonster: true,
    isBoss: !!enemy.isBoss,
    kind: enemy.kind || 'monster',
    isAgent: false,
    element: enemy.element,
    weak: enemy.weak || null,
    level: enemy.level || 1,
    hp: enemy.hp,
    maxHp: enemy.maxHp,
    pp: 0,
    maxPp: 0,
    atk: enemy.atk,
    def: enemy.def,
    spd: enemy.spd,
    skills: (enemy.skills && enemy.skills.length ? enemy.skills : enemy.skill ? [enemy.skill] : []).map((s) => ({ ...s })),
    djinn: [],
    defending: false,
    alive: enemy.hp > 0,
  };
}

export function battleEnemyIds(battle) {
  if (!battle) return [];
  if (Array.isArray(battle.enemyIds) && battle.enemyIds.length) return battle.enemyIds;
  return battle.enemyId ? [battle.enemyId] : [];
}

export function createPveBattle({ id, character, enemy, enemies, now = Date.now() }) {
  // DRAFT PASS 5: PvE battles can hold a pack of 1-6 monsters (single-enemy fights unchanged).
  const list = (Array.isArray(enemies) && enemies.length ? enemies : [enemy]).filter(Boolean);
  const lead = list[0] || enemy;
  const hero = makeHeroCombatant(character, 'A');
  const monsters = list.map((e) => makeMonsterCombatant(e, 'B'));
  const reward = { exp: 0, gold: 0, drops: [] };
  for (const e of list) {
    reward.exp += e.exp || 0;
    reward.gold += e.gold || 0;
    for (const d of e.drops || []) addLoot(reward.drops, d, d.qty || 1);
  }
  const battle = {
    id: cleanBattleId(id),
    kind: 'pve',
    ownerId: character.id,
    depth: lead.depth || character.depth || 1,
    roomId: lead.roomId || '',
    enemyId: lead.id,
    enemyIds: list.map((e) => e.id),
    round: 1,
    phase: 'collect',
    createdAt: now,
    expiresAt: now + BATTLE_TIMEOUT_MS,
    timerPausedAt: null,
    pausedBy: null,
    pauseUsed: { A: 0, B: 0 },
    sides: { A: [hero], B: monsters },
    pending: {},
    log: [],
    winnerSide: null,
    endedAt: null,
    reward,
  };
  battle.log.push(`Round 1: ${character.name} faces ${list.length > 1 ? `${list.length} monsters (${list.map((e) => e.name).join(', ')})` : lead.name}!`);
  return battle;
}

export function createPvpBattle({ id, a, b, depth, roomId, now = Date.now() }) {
  const battle = {
    id: cleanBattleId(id),
    kind: 'pvp',
    ownerId: a.id,
    depth: depth || 1,
    roomId: roomId || '',
    round: 1,
    phase: 'collect',
    createdAt: now,
    expiresAt: now + BATTLE_TIMEOUT_MS,
    timerPausedAt: null,
    pausedBy: null,
    pauseUsed: { A: 0, B: 0 },
    sides: { A: [makeHeroCombatant(a, 'A')], B: [makeHeroCombatant(b, 'B')] },
    pending: {},
    log: [],
    winnerSide: null,
    endedAt: null,
    reward: null,
  };
  battle.log.push(`Round 1: ${a.name} challenges ${b.name}!`);
  return battle;
}

export function publicBattle(battle) {
  if (!battle) return null;
  return {
    id: battle.id,
    kind: battle.kind,
    depth: battle.depth,
    roomId: battle.roomId,
    round: battle.round,
    phase: battle.phase,
    winnerSide: battle.winnerSide,
    escaped: !!battle.escaped,
    turnOrder: (battle.turnOrder || []).map((t) => ({ ...t })),
    expiresAt: battle.expiresAt,
    timerPaused: !!battle.timerPausedAt,
    pauseUsed: { ...(battle.pauseUsed || { A: 0, B: 0 }) },
    sides: {
      A: battle.sides.A.map((c) => ({ ...c, skills: c.skills.map((s) => ({ ...s })), djinn: c.djinn.map((d) => ({ ...d })) })),
      B: battle.sides.B.map((c) => ({ ...c, skills: c.skills.map((s) => ({ ...s })), djinn: c.djinn.map((d) => ({ ...d })) })),
    },
    log: battle.log.slice(-40),
  };
}

// ---------- battle results ----------

export function respawnAtEntry(character, fullHeal = true) {
  character.depth = Math.max(1, character.depth || 1);
  character.roomIndex = 0;
  character.x = ENTRY_X;
  character.y = ENTRY_Y;
  character.facing = 'right';
  if (fullHeal) {
    character.hp = effectiveMaxHp(character);
    character.pp = effectiveMaxPp(character);
  }
  character.updatedAt = Date.now();
  return character;
}

// DRAFT pass 12 (F5): the Tame cap and the egg hatch rule live here once, so the DO handler and tests share them.
export const TAME_SLOTS = 4;
// Hatch one Hollow Husk Egg into a Tame. Checks the roster BEFORE spending the egg.
export function hatchEgg(character) {
  character.loot = Array.isArray(character.loot) ? character.loot : [];
  character.tames = Array.isArray(character.tames) ? character.tames : [];
  const egg = character.loot.find((i) => i.id === 'tame-egg-husk');
  if (!egg) return { ok: false, error: 'item_not_owned' };
  if (character.tames.length >= TAME_SLOTS) return { ok: false, error: 'tame_roster_full' };
  if ((egg.qty || 1) <= 1) character.loot.splice(character.loot.indexOf(egg), 1);
  else egg.qty -= 1;
  const tame = { id: `tame-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`, name: 'Baby Hollow Husk', kind: 'husk', element: 'venus', level: Math.max(1, character.level || 1), joinedAt: Date.now() };
  character.tames.push(tame);
  return { ok: true, tame, event: { kind: 'tame_join', text: 'The Hollow Husk Egg hatches into a Baby Hollow Husk Tame!' } };
}

export function applyPveVictory(character, battle) {
  const hero = findCombatant(battle, character.id);
  if (hero) {
    character.hp = Math.min(effectiveMaxHp(character), Math.max(1, Math.round(hero.hp)));
    character.pp = Math.min(effectiveMaxPp(character), Math.max(0, Math.round(hero.pp)));
  }
  const reward = battle.reward || { exp: 0, gold: 0, drops: [] };
  const events = [];
  character.gold = (character.gold || 0) + (reward.gold || 0);
  for (const item of reward.drops || []) addLoot(character.loot, item, item.qty || 1);
  character.monsterKills = (character.monsterKills || 0) + Math.max(1, battleEnemyIds(battle).length);
  events.push({
    kind: 'reward',
    text: `${character.name} gains ${reward.exp || 0} EXP, ${reward.gold || 0} gold and ${(reward.drops || []).length} loot stack(s).`,
    exp: reward.exp || 0,
    gold: reward.gold || 0,
    loot: reward.drops || [],
  });
  events.push(...grantExp(character, reward.exp || 0));
  // Draft Tame drops: eggs hatch into baby Tames; rare adult Tames join directly.
  if (Math.random() < 0.18) {
    const egg = { id: 'tame-egg-husk', name: 'Hollow Husk Egg', rarity: 'uncommon', value: 40 };
    addLoot(character.loot, egg, 1);
    events.push({ kind: 'tame_egg', text: `${character.name} found a Hollow Husk Egg! Take it to a Tame to hatch it.` });
  }
  // Draft gear drops: enemies can drop equipment that is equipped from the magic chest.
  if (Math.random() < 0.16) {
    const gear = [
      { id: 'bark-armor', name: 'Bark Armor', rarity: 'uncommon', value: 18 },
      { id: 'spark-trinket', name: 'Spark Trinket', rarity: 'uncommon', value: 20 },
      { id: 'wind-boots', name: 'Wind Boots', rarity: 'uncommon', value: 16 },
    ][Math.floor(Math.random() * 3)];
    addLoot(character.loot, gear, 1);
    events.push({ kind: 'gear_drop', text: `${character.name} found ${gear.name}! Equip it from the magic chest.` });
  }
  if (Math.random() < 0.06) {
    character.tames = Array.isArray(character.tames) ? character.tames : [];
    if (character.tames.length < TAME_SLOTS) {
      const tame = { id: `tame-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`, name: 'Baby Hollow Husk', kind: 'husk', element: 'venus', level: Math.max(1, character.level || 1), joinedAt: Date.now() };
      character.tames.push(tame);
      events.push({ kind: 'tame_join', text: `A rare Baby Hollow Husk joins ${character.name} as a Tame!` });
    }
  }
  character.updatedAt = Date.now();
  return { rewards: { exp: reward.exp || 0, gold: reward.gold || 0, loot: reward.drops || [] }, events };
}

// DRAFT pass 19 (F35, Smokey rule): on defeat the hero wakes at the camp with half HP, keeps
// gear, gold, loot and XP (no item loss). PP is restored. The defeat message states the rule.
export function applyPveDefeat(character) {
  respawnAtEntry(character, false);
  character.hp = Math.max(1, Math.ceil(effectiveMaxHp(character) / 2));
  character.pp = effectiveMaxPp(character);
  character.updatedAt = Date.now();
  return {
    events: [
      {
        kind: 'defeat',
        text: `${character.name} falls and wakes at the camp with half HP. Gear, gold and items are kept (no item loss).`,
      },
    ],
  };
}

export function applyPvpVictory(battle, winnerSide, winner, loser) {
  const winnerC = findCombatant(battle, winner.id);
  const loserC = findCombatant(battle, loser.id);
  const events = [];
  if (winnerC) {
    winner.hp = Math.min(effectiveMaxHp(winner), Math.max(1, Math.round(winnerC.hp)));
    winner.pp = Math.min(effectiveMaxPp(winner), Math.max(0, Math.round(winnerC.pp)));
  }
  // JaySmokey's rule (relayed by Navi): loser keeps level, stats and gold;
  // winner takes ALL loser loot + accumulated XP pool only.
  const stolenLoot = (loser.loot || []).map((i) => ({ ...i }));
  mergeLoot(winner.loot || (winner.loot = []), stolenLoot);
  const stolenExp = Math.max(0, loser.exp || 0);
  loser.exp = 0;
  loser.loot = [];
  winner.pvpWins = (winner.pvpWins || 0) + 1;
  loser.pvpLosses = (loser.pvpLosses || 0) + 1;
  events.push({
    kind: 'pvp_transfer',
    text: `${winner.name} takes ${stolenLoot.length} loot stack(s) and ${stolenExp} XP from ${loser.name}. ${loser.name} keeps level, stats and gold.`,
    winnerId: winner.id,
    loserId: loser.id,
    loot: stolenLoot,
    exp: stolenExp,
  });
  events.push(...grantExp(winner, stolenExp));
  respawnAtEntry(loser, true);
  loser.updatedAt = Date.now();
  winner.updatedAt = Date.now();
  return {
    transfers: { loot: stolenLoot, exp: stolenExp },
    events,
  };
}

export function openChest(character, floor) {
  if (!floor.chest.unlocked) return { error: 'chest_locked' };
  if (floor.chest.opened) return { error: 'chest_empty' };
  floor.chest.opened = true;
  floor.ladder.unlocked = true;
  character.gold = (character.gold || 0) + (floor.chest.gold || 0);
  const loot = floor.chest.loot || [];
  for (const item of loot) addLoot(character.loot, item, item.qty || 1);
  character.updatedAt = Date.now();
  return {
    ok: true,
    rewards: { gold: floor.chest.gold || 0, loot },
    events: [
      {
        kind: 'chest',
        text: `${character.name} opens the reward chest: ${floor.chest.gold || 0} gold and ${loot.length} loot stack(s). The ladder is unlocked!`,
        gold: floor.chest.gold || 0,
        loot,
      },
    ],
  };
}

export function descendCharacter(character, floor) {
  if (!floor.ladder.unlocked) return { error: 'ladder_locked' };
  character.depth = floor.depth + 1;
  character.deepestDepth = Math.max(character.deepestDepth || 1, character.depth);
  character.roomIndex = 0;
  character.x = ENTRY_X;
  character.y = ENTRY_Y;
  character.facing = 'right';
  character.updatedAt = Date.now();
  return { ok: true, depth: character.depth };
}
