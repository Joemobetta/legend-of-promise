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
export const BATTLE_TIMEOUT_MS = 45000;
import { layoutForDepth } from './floor-layouts.js';
export { layoutForDepth };

export const ROOM_COUNT = 3;
export const MAX_ROOM_COUNT = 5;
export const LAYOUT_REV = 14;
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
  }
  if (floor.chest && floor.chest.roomIndex === roomIndex) {
    solids.push({ kind: 'chest', x: floor.chest.x - CHEST_HALF, y: floor.chest.y - CHEST_HALF, w: CHEST_HALF * 2, h: CHEST_HALF * 2 });
  }
  if (floor.ladder && floor.ladder.roomIndex === roomIndex) {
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

export const SUMMONS = {
  mars: [
    { name: 'Ember Seed', cost: 1, power: 38 },
    { name: 'Sunflare', cost: 2, power: 78 },
  ],
  mercury: [
    { name: 'Tidecaller', cost: 1, power: 36 },
    { name: 'Frost Serpent', cost: 2, power: 74 },
  ],
  venus: [
    { name: 'Seedling', cost: 1, power: 36 },
    { name: 'Bloom Titan', cost: 2, power: 74 },
  ],
  jupiter: [
    { name: 'Gust', cost: 1, power: 34 },
    { name: 'Storm Crown', cost: 2, power: 72 },
  ],
};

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
  out.weaponTier = Math.max(0, Math.floor(Number(raw.weaponTier) || 0));
  out.weaponPath = ['blade', 'aegis', 'staff'].includes(raw.weaponPath) ? raw.weaponPath : 'blade';
  out.quests = { produce: !!(raw.quests && raw.quests.produce), potion: !!(raw.quests && raw.quests.potion), smith: !!(raw.quests && raw.quests.smith) };
  out.vault = {
    gold: Math.max(0, Math.floor(Number(raw.vault && raw.vault.gold) || 0)),
    loot: normalizeLoot(raw.vault && raw.vault.loot),
  };
  // DRAFT PASS 3: keep saved HP/PP inside their maxima.
  out.hp = Math.max(0, Math.min(out.maxHp, Math.round(Number(out.hp) || out.maxHp)));
  out.pp = Math.max(0, Math.min(out.maxPp, Math.round(Number(out.pp) || out.maxPp)));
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
    hp: c.hp,
    maxHp: c.maxHp,
    pp: c.pp,
    maxPp: c.maxPp,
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
    attackPower: (c.atk || 0) + (c.weaponPath === 'aegis' ? 0 : c.weaponPath === 'staff' ? 1 : 2) * (c.weaponTier || 0),
    defensePower: (c.def || 0) + (c.weaponPath === 'aegis' ? 2 * (c.weaponTier || 0) : 0) + (c.equipment || []).reduce((n, e) => n + (e && e.slot === 'armor' ? Number(e.def) || 0 : 0), 0),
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
    character.hp = character.maxHp;
    character.pp = character.maxPp;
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


// DRAFT: drop JSON solids that seal the path between room doors (Floor 13 arena side blocks left no gap).
export function pruneRoomSolids(solids) {
  const R = HERO_RADIUS;
  if (!Array.isArray(solids) || !solids.length) return solids;
  const minX = WALK_MARGIN + R, maxX = ROOM_W - WALK_MARGIN - R, minY = WALK_MARGIN + R, maxY = ROOM_H - WALK_MARGIN - R;
  const step = 8;
  const cols = Math.floor((maxX - minX) / step) + 1, rows = Math.floor((maxY - minY) / step) + 1;
  const connected = (list) => {
    const cellBlocked = (c, r) => {
      const x = minX + c * step, y = minY + r * step;
      for (const sd of list) if (x + R > sd.x && x - R < sd.x + sd.w && y + R > sd.y && y - R < sd.y + sd.h) return true;
      return false;
    };
    const sc = Math.round((ENTRY_X - minX) / step), sr = Math.round((ENTRY_Y - minY) / step);
    if (sc < 0 || sr < 0 || sc >= cols || sr >= rows) return true;
    const seen = new Uint8Array(cols * rows);
    const q = [sc + sr * cols]; seen[q[0]] = 1;
    let left = false, right = false;
    for (let qi = 0; qi < q.length; qi += 1) {
      const c = q[qi] % cols, r = (q[qi] / cols) | 0;
      if (c <= 0) left = true;
      if (c >= cols - 1) right = true;
      if (left && right) return true;
      for (const [dc, dr] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nc = c + dc, nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const ni = nc + nr * cols;
        if (seen[ni]) continue;
        seen[ni] = 1;
        if (cellBlocked(nc, nr)) continue;
        q.push(ni);
      }
    }
    return false;
  };
  let out = solids.slice();
  let guard = 0;
  while (!connected(out) && out.length && guard < 4) {
    // Remove the lowest solid first: bottom blocks are the usual door-path seal.
    out.sort((a, b) => (b.y + b.h) - (a.y + a.h));
    out.shift();
    guard += 1;
  }
  return out;
}

// DRAFT HOUR-1 FIX: keep generated and stored floors playable.
// Navi's layout JSON can put a spawn point outside the walk box (clamped under a wide prop)
// or put solids across a door lane. That leaves a living monster farther than INTERACT_RANGE
// from any ground the hero can stand on, so the floor can never clear and the chest/ladder
// stay locked. This pass repairs a floor in place and returns true when it changed anything:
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

export function repairFloorReachability(floor) {
  if (!floor || !Array.isArray(floor.rooms) || !Array.isArray(floor.enemies)) return false;
  const R = HERO_RADIUS;
  const STEP = REACH_STEP;
  const REACH = INTERACT_RANGE - 10;
  let changed = false;
  const layoutSolids = (i) => (Array.isArray(floor.roomSolids) && Array.isArray(floor.roomSolids[i]) ? floor.roomSolids[i] : null);
  const reachFor = (i) => {
    const room = floor.rooms[i];
    const b = room.bounds;
    const solids = solidRectsForRoom(floor, i);
    const minX = b.minX + R, maxX = b.maxX - R, minY = b.minY + R, maxY = b.maxY - R;
    if (maxX < minX || maxY < minY) return { cells: [], east: false };
    const cols = Math.floor((maxX - minX) / STEP) + 1;
    const rows = Math.floor((maxY - minY) / STEP) + 1;
    const xAt = (c) => minX + c * STEP;
    const yAt = (r) => minY + r * STEP;
    const blocked = (x, y) => {
      for (const s of solids) if (x + R > s.x && x - R < s.x + s.w && y + R > s.y && y - R < s.y + s.h) return true;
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
      // Rooms after the first are entered from the west door at any y the hero crossed at.
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols && c * STEP <= 24; c += 1) push(c, r);
      }
    }
    for (let h = 0; h < q.length; h += 1) {
      const k = q[h];
      const c = k % cols, r = (k - c) / cols;
      push(c + 1, r); push(c - 1, r); push(c, r + 1); push(c, r - 1);
    }
    const cells = [];
    let east = false;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (!seen[r * cols + c]) continue;
        const x = xAt(c), y = yAt(r);
        cells.push({ x, y });
        if (maxX - x <= 24) east = true;
      }
    }
    return { cells, east };
  };
  const dropLowestSolid = (i) => {
    const list = layoutSolids(i);
    if (!list || !list.length) return false;
    const pts = [];
    if (floor.chest && floor.chest.roomIndex === i) pts.push(floor.chest);
    if (floor.ladder && floor.ladder.roomIndex === i) pts.push(floor.ladder);
    const nearPt = (s, p, pad = 54) => s.x < p.x + pad && s.x + s.w > p.x - pad && s.y < p.y + pad && s.y + s.h > p.y - pad;
    let pick = null;
    for (let k = 0; k < list.length; k += 1) {
      const s = list[k];
      if (pts.some((p) => nearPt(s, p))) continue;
      if (!pick || s.y + s.h > pick.s.y + pick.s.h || (s.y + s.h === pick.s.y + pick.s.h && s.h > pick.s.h)) pick = { s, k };
    }
    if (!pick) return false;
    list.splice(pick.k, 1);
    return true;
  };
  for (let i = 0; i < floor.rooms.length; i += 1) {
    const room = floor.rooms[i];
    let reach = reachFor(i);
    let guard = 0;
    while ((!reach.cells.length || (room.doorEast && !reach.east)) && guard < 8) {
      if (!dropLowestSolid(i)) break;
      changed = true;
      guard += 1;
      reach = reachFor(i);
    }
    for (const key of ['chest', 'ladder']) {
      const obj = floor[key];
      if (!obj || obj.roomIndex !== i) continue;
      let tries = 0;
      while (reach.cells.length && !cellsNear(reach.cells, obj.x, obj.y, REACH) && tries < 6) {
        if (!dropLowestSolid(i)) break;
        changed = true;
        tries += 1;
        reach = reachFor(i);
      }
    }
    if (!reach.cells.length) continue;
    const roomEnemies = floor.enemies.filter((e) => e.roomIndex === i);
    for (const e of roomEnemies) {
      if (e.alive === false || e.hp === 0) continue;
      if (cellsNear(reach.cells, e.x, e.y, REACH)) continue;
      let best = null;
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
    const bossHp = Math.round(bossT.hp * hpScale * 1.9);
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
      atk: Math.round(bossT.atk * atkScale * 1.1),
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

export function tryMove(character, dx, dy, room, floor = null) {
  let moved = false;
  const r = HERO_RADIUS;
  if (dx) {
    const nx = clampNum(character.x + dx, room.bounds.minX + r, room.bounds.maxX - r, character.x);
    if (!blockedAt(room, nx, character.y, r, floor) && nx !== character.x) {
      character.x = nx;
      moved = true;
    }
  }
  if (dy) {
    const ny = clampNum(character.y + dy, room.bounds.minY + r, room.bounds.maxY - r, character.y);
    if (!blockedAt(room, character.x, ny, r, floor) && ny !== character.y) {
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

// ---------- battle engine (LOP Standard Golden Sun rules) ----------

const OTHER_SIDE = { A: 'B', B: 'A' };

function cleanBattleId(v) {
  return String(v ?? '').replace(/[^a-zA-Z0-9_.:-]/g, '').slice(0, 80);
}

export function makeHeroCombatant(c, side) {
  // Weapon paths (DRAFT): blade = +2 ATK/tier; aegis = +2 DEF +4 HP/tier; staff = +1 ATK +4 PP/tier.
  // Each forged tier unlocks one weapon skill (tier 1, 2, 3).
  const tier = c.weaponTier || 0;
  const path = c.weaponPath || 'blade';
  const atkBonus = (path === 'aegis' ? 0 : path === 'staff' ? 1 : 2) * tier;
  const defBonus = path === 'aegis' ? 2 * tier : 0;
  const hpBonus = path === 'aegis' ? 4 * tier : 0;
  const ppBonus = path === 'staff' ? 4 * tier : 0;
  // Equipment slots (beyond weapon paths): armor DEF, charm HP, trinket ATK, boots SPD.
  let equipDef = 0;
  let equipHp = 0;
  let equipAtk = 0;
  let equipSpd = 0;
  for (const eq of c.equipment || []) {
    if (eq && eq.slot === 'armor') equipDef += Number(eq.def) || 0;
    if (eq && eq.slot === 'charm') equipHp += Number(eq.hp) || 0;
    if (eq && eq.slot === 'trinket') equipAtk += Number(eq.atk) || 0;
    if (eq && eq.slot === 'boots') equipSpd += Number(eq.spd) || 0;
  }
  const maxHp = c.maxHp + hpBonus + equipHp;
  const maxPp = c.maxPp + ppBonus;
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
    atk: c.atk + atkBonus + equipAtk,
    def: c.def + defBonus + equipDef,
    spd: c.spd + equipSpd,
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

export function findCombatant(battle, id) {
  if (!battle || !id) return null;
  for (const side of ['A', 'B']) {
    const hit = (battle.sides[side] || []).find((c) => c.id === id);
    if (hit) return hit;
  }
  return null;
}

export function aliveOnSide(battle, side) {
  return (battle.sides[side] || []).filter((c) => c.alive && c.hp > 0);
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
    expiresAt: battle.expiresAt,
    timerPaused: !!battle.timerPausedAt,
    sides: {
      A: battle.sides.A.map((c) => ({ ...c, skills: c.skills.map((s) => ({ ...s })), djinn: c.djinn.map((d) => ({ ...d })) })),
      B: battle.sides.B.map((c) => ({ ...c, skills: c.skills.map((s) => ({ ...s })), djinn: c.djinn.map((d) => ({ ...d })) })),
    },
    log: battle.log.slice(-40),
  };
}

export function standbyCount(battle, side, element) {
  let count = 0;
  for (const c of battle.sides[side] || []) {
    for (const d of c.djinn || []) {
      if (d.element === element && d.state === 'standby') count += 1;
    }
  }
  return count;
}

export function consumeStandby(battle, side, element, cost) {
  let remaining = cost;
  for (const c of battle.sides[side] || []) {
    for (const d of c.djinn || []) {
      if (remaining <= 0) break;
      if (d.element === element && d.state === 'standby') {
        d.state = 'recovering';
        d.recover = 2;
        remaining -= 1;
      }
    }
  }
  return cost - remaining;
}

export function validateBattleAction(battle, actor, raw) {
  if (!actor || !actor.alive || actor.hp <= 0) return { error: 'actor_not_alive' };
  const action = raw && typeof raw === 'object' ? raw : {};
  const type = String(action.type || '');
  const foes = aliveOnSide(battle, OTHER_SIDE[actor.side]);
  const allies = aliveOnSide(battle, actor.side);
  const pickFoe = (id) => foes.find((c) => c.id === cleanBattleId(id)) || null;
  const pickAlly = (id) => {
    const hit = allies.find((c) => c.id === cleanBattleId(id));
    if (hit) return hit;
    return allies.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] || null;
  };
  if (type === 'attack') {
    const target = pickFoe(action.targetId);
    if (!target) return { error: 'invalid_target' };
    return { type: 'attack', targetId: target.id };
  }
  if (type === 'defend') return { type: 'defend' };
  // DRAFT LOP Standard: END TURN passes without acting. No hidden auto-guard;
  // only an explicit DEFEND guards.
  if (type === 'end_turn') return { type: 'end_turn' };
  if (type === 'skill') {
    const skill = (actor.skills || []).find((s) => s.id === action.skillId);
    if (!skill) return { error: 'unknown_skill' };
    if (actor.pp < skill.pp) return { error: 'not_enough_pp' };
    if (skill.target === 'allEnemies') return { type: 'skill', skillId: skill.id };
    if (skill.target === 'ally') {
      const target = pickAlly(action.targetId);
      if (!target) return { error: 'invalid_target' };
      return { type: 'skill', skillId: skill.id, targetId: target.id };
    }
    const target = pickFoe(action.targetId);
    if (!target) return { error: 'invalid_target' };
    return { type: 'skill', skillId: skill.id, targetId: target.id };
  }
  if (type === 'djinn') {
    const djinn = (actor.djinn || []).find((d) => d.id === action.djinnId);
    if (!djinn) return { error: 'unknown_djinn' };
    if (djinn.state !== 'set') return { error: 'djinn_not_set' };
    const target = pickFoe(action.targetId);
    if (!target) return { error: 'invalid_target' };
    return { type: 'djinn', djinnId: djinn.id, targetId: target.id };
  }
  if (type === 'dset') {
    const djinn = (actor.djinn || []).find((d) => d.id === action.djinnId);
    if (!djinn) return { error: 'unknown_djinn' };
    if (djinn.state !== 'standby') return { error: 'djinn_not_standby' };
    return { type: 'dset', djinnId: djinn.id };
  }
  if (type === 'summon') {
    const element = String(action.element || '');
    const tiers = SUMMONS[element];
    if (!tiers) return { error: 'unknown_summon' };
    const tier = tiers.find((t) => t.cost === Number(action.cost));
    if (!tier) return { error: 'unknown_summon' };
    if (standbyCount(battle, actor.side, element) < tier.cost) return { error: 'not_enough_standby' };
    return { type: 'summon', element: tier.element || element, cost: tier.cost, name: tier.name, power: tier.power };
  }
  if (type === 'run') {
    if (battle.kind === 'pvp') return { error: 'cannot_flee_pvp' };
    return { type: 'run' };
  }
  if (type === 'item') {
    const itemId = cleanBattleId(action.itemId).slice(0, 40);
    if (!itemId) return { error: 'unknown_item' };
    const itemName = String(action.itemName || '').slice(0, 60);
    const itemKind = battleItemKind(itemId, itemName);
    if (itemKind === 'run') {
      if (battle.kind === 'pvp') return { error: 'cannot_flee_pvp' };
      return { type: 'item', itemId, itemName, itemKind: 'run' };
    }
    const target = pickAlly(action.targetId);
    if (!target) return { error: 'invalid_target' };
    return { type: 'item', itemId, itemName, itemKind, power: battleItemPower(itemId, itemName), targetId: target.id };
  }
  return { error: 'unknown_action' };
}

// Battle items: any carried loot can be used. Herbs heal, ethers restore PP, smoke/bombs flee.
export function battleItemKind(itemId, itemName = '') {
  const key = `${itemId || ''} ${itemName || ''}`.toLowerCase();
  if (/smoke|bomb|flee|escape/.test(key)) return 'run';
  if (/ether|mana|dew|tonic|elixir/.test(key)) return 'pp';
  return 'heal';
}

export function battleItemPower(itemId, itemName = '') {
  const kind = battleItemKind(itemId, itemName);
  if (kind === 'pp') return 25;
  if (itemId === 'healing-herb') return 40;
  if (kind === 'heal') return 30;
  return 0;
}

// DRAFT: visible turn timer pause for menus. The timer stops while a hero reads
// a submenu, and resumes where it left off when the menu closes.
export function pauseBattleTimer(battle, now = Date.now()) {
  if (!battle || battle.phase !== 'collect' || battle.timerPausedAt) return;
  battle.timerPausedAt = now;
}

export function resumeBattleTimer(battle, now = Date.now()) {
  if (!battle || !battle.timerPausedAt) return;
  const held = Math.max(0, now - battle.timerPausedAt);
  battle.expiresAt = (battle.expiresAt || now) + held;
  battle.timerPausedAt = null;
}

export function allActionsSubmitted(battle) {
  if (!battle || battle.phase !== 'collect') return false;
  for (const side of ['A', 'B']) {
    for (const c of battle.sides[side] || []) {
      if (!c.alive || c.hp <= 0) continue;
      if (!battle.pending[c.id]) return false;
    }
  }
  return true;
}

export function submitBattleAction(battle, actorId, raw) {
  if (!battle || battle.phase !== 'collect') return { error: 'battle_not_collecting' };
  const actor = findCombatant(battle, actorId);
  if (!actor) return { error: 'not_in_battle' };
  if (!actor.alive || actor.hp <= 0) return { error: 'actor_not_alive' };
  if (battle.pending[actor.id]) return { error: 'already_submitted' };
  const checked = validateBattleAction(battle, actor, raw);
  if (checked.error) return { error: checked.error };
  battle.pending[actor.id] = checked;
  return { ok: true, action: checked };
}

export function chooseAutoAction(battle, actor, rand = Math.random) {
  if (!actor || !actor.alive) return null;
  const foes = aliveOnSide(battle, OTHER_SIDE[actor.side]);
  if (!foes.length) return null;
  const randomFoe = () => foes[Math.floor(rand() * foes.length)] || foes[0];
  if (actor.isMonster) {
    const useSkill = actor.skills && actor.skills[0] && actor.pp >= actor.skills[0].pp && rand() < 0.3;
    if (useSkill) {
      const skill = actor.skills[0];
      return { type: 'skill', skillId: skill.id, targetId: randomFoe().id };
    }
    return { type: 'attack', targetId: randomFoe().id };
  }
  const allies = aliveOnSide(battle, actor.side);
  const hurt = allies.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  const healSkill = (actor.skills || []).find((s) => s.target === 'ally' && s.pp <= actor.pp);
  if (hurt && hurt.hp / hurt.maxHp < 0.42 && healSkill && rand() < 0.8) {
    return { type: 'skill', skillId: healSkill.id, targetId: hurt.id };
  }
  const offensive = (actor.skills || []).filter((s) => s.target !== 'ally' && s.pp <= actor.pp);
  if (offensive.length && rand() < 0.5) {
    const skill = offensive[Math.floor(rand() * offensive.length)];
    if (skill.target === 'allEnemies') return { type: 'skill', skillId: skill.id };
    return { type: 'skill', skillId: skill.id, targetId: randomFoe().id };
  }
  return { type: 'attack', targetId: randomFoe().id };
}

export function physDamage(attacker, target, rand = Math.random) {
  const base = attacker.atk * 1.1 - target.def * 0.5;
  return Math.max(1, Math.round(base * (0.9 + rand() * 0.2)));
}

export function skillDamage(attacker, target, skill, rand = Math.random) {
  const base = skill.power + attacker.atk * 0.4 - target.def * 0.3;
  return Math.max(1, Math.round(base * elementMult(skill.element || attacker.element, target) * (0.9 + rand() * 0.2)));
}

export function djinnDamage(attacker, target, djinn, rand = Math.random) {
  const base = 26 + attacker.atk * 0.6 - target.def * 0.35;
  return Math.max(1, Math.round(base * elementMult(djinn.element, target) * (0.9 + rand() * 0.2)));
}

export function summonDamage(attacker, target, power, element, rand = Math.random) {
  const base = power + attacker.atk * 0.3 - target.def * 0.25;
  return Math.max(1, Math.round(base * elementMult(element, target) * (0.9 + rand() * 0.2)));
}

export function elementMult(element, target) {
  return target && target.weak && target.weak === element ? 1.5 : 1;
}

function pushLog(battle, events, text, extra = {}) {
  battle.log.push(text);
  if (battle.log.length > 80) battle.log = battle.log.slice(-80);
  events.push({ kind: 'log', text, ...extra });
}

function hitTarget(battle, events, target, amount) {
  const final = target.defending ? Math.max(1, Math.floor(amount * 0.5)) : amount;
  target.hp = Math.max(0, target.hp - final);
  events.push({ kind: 'damage', targetId: target.id, targetName: target.name, amount: final, hp: target.hp, maxHp: target.maxHp });
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    events.push({ kind: 'defeat', targetId: target.id, targetName: target.name });
  }
  return final;
}

function battleEnd(battle) {
  const aAlive = aliveOnSide(battle, 'A').length > 0;
  const bAlive = aliveOnSide(battle, 'B').length > 0;
  if (!aAlive && !bAlive) return 'draw';
  if (!bAlive) return 'A';
  if (!aAlive) return 'B';
  return null;
}

function applyBattleAction(battle, actor, action, events, rand) {
  const foes = aliveOnSide(battle, OTHER_SIDE[actor.side]);
  const allies = aliveOnSide(battle, actor.side);
  const pickFoe = (id) => foes.find((c) => c.id === id) || foes[0] || null;
  const pickAlly = (id) => allies.find((c) => c.id === id) || allies.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] || null;
  if (action.type === 'attack') {
    const target = pickFoe(action.targetId);
    if (!target) return;
    pushLog(battle, events, `${actor.name} attacks ${target.name}!`, { actorId: actor.id });
    const dmg = physDamage(actor, target, rand);
    const final = hitTarget(battle, events, target, dmg);
    pushLog(battle, events, `${target.name} takes ${final} damage.`, { actorId: actor.id, targetId: target.id });
  } else if (action.type === 'skill') {
    const skill = (actor.skills || []).find((s) => s.id === action.skillId);
    if (!skill || actor.pp < skill.pp) return;
    actor.pp -= skill.pp;
    pushLog(battle, events, `${actor.name} calls ${skill.name}!`, { actorId: actor.id });
    if (skill.target === 'allEnemies') {
      for (const target of foes.slice()) {
        if (!target.alive) continue;
        const final = hitTarget(battle, events, target, skillDamage(actor, target, skill, rand));
        pushLog(battle, events, `${target.name} takes ${final} damage.`, { actorId: actor.id, targetId: target.id });
      }
    } else if (skill.target === 'ally') {
      const target = pickAlly(action.targetId);
      if (target) {
        const heal = Math.round(skill.power + actor.atk * 0.4);
        const before = target.hp;
        target.hp = Math.min(target.maxHp, target.hp + heal);
        const gained = target.hp - before;
        events.push({ kind: 'heal', targetId: target.id, targetName: target.name, amount: gained, hp: target.hp, maxHp: target.maxHp });
        pushLog(battle, events, `${target.name} recovers ${gained} HP.`, { actorId: actor.id, targetId: target.id });
      }
    } else {
      const target = pickFoe(action.targetId);
      if (target) {
        const final = hitTarget(battle, events, target, skillDamage(actor, target, skill, rand));
        pushLog(battle, events, `${target.name} takes ${final} damage.`, { actorId: actor.id, targetId: target.id });
      }
    }
  } else if (action.type === 'djinn') {
    const djinn = (actor.djinn || []).find((d) => d.id === action.djinnId);
    if (!djinn || djinn.state !== 'set') return;
    djinn.state = 'standby';
    pushLog(battle, events, `${actor.name} unleashes ${djinn.name}!`, { actorId: actor.id });
    const target = pickFoe(action.targetId);
    if (target) {
      const final = hitTarget(battle, events, target, djinnDamage(actor, target, djinn, rand));
      pushLog(battle, events, `${target.name} takes ${final} damage.`, { actorId: actor.id, targetId: target.id });
    }
  } else if (action.type === 'dset') {
    const djinn = (actor.djinn || []).find((d) => d.id === action.djinnId);
    if (!djinn || djinn.state !== 'standby') return;
    djinn.state = 'set';
    pushLog(battle, events, `${actor.name} sets ${djinn.name}.`, { actorId: actor.id });
  } else if (action.type === 'summon') {
    const tiers = SUMMONS[action.element] || [];
    const tier = tiers.find((t) => t.cost === action.cost);
    if (!tier || standbyCount(battle, actor.side, action.element) < tier.cost) return;
    consumeStandby(battle, actor.side, action.element, tier.cost);
    pushLog(battle, events, `${actor.name} summons ${tier.name}!`, { actorId: actor.id });
    for (const target of foes.slice()) {
      if (!target.alive) continue;
      const final = hitTarget(battle, events, target, summonDamage(actor, target, tier.power, action.element, rand));
      pushLog(battle, events, `${target.name} takes ${final} damage.`, { actorId: actor.id, targetId: target.id });
    }
  } else if (action.type === 'item') {
    const target = pickAlly(action.targetId);
    if (!target) return;
    const kind = action.itemKind || battleItemKind(action.itemId, action.itemName);
    const label = action.itemName || action.itemId;
    if (kind === 'pp') {
      const gain = Math.min(target.maxPp - target.pp, action.power || 25);
      target.pp = Math.max(0, Math.min(target.maxPp, target.pp + gain));
      events.push({ kind: 'heal', targetId: target.id, targetName: target.name, amount: gain, pp: target.pp, maxPp: target.maxPp });
      pushLog(battle, events, `${actor.name} uses ${label}. ${target.name} recovers ${gain} PP.`, { actorId: actor.id, targetId: target.id });
    } else {
      const heal = action.power || 30;
      const before = target.hp;
      target.hp = Math.min(target.maxHp, target.hp + heal);
      const gained = target.hp - before;
      events.push({ kind: 'heal', targetId: target.id, targetName: target.name, amount: gained, hp: target.hp, maxHp: target.maxHp });
      pushLog(battle, events, `${actor.name} uses ${label}. ${target.name} recovers ${gained} HP.`, { actorId: actor.id, targetId: target.id });
    }
  } else if (action.type === 'defend') {
    actor.defending = true;
    pushLog(battle, events, `${actor.name} guards.`, { actorId: actor.id });
  } else if (action.type === 'end_turn') {
    // Pass without acting: no guard bonus and no damage reduction.
    pushLog(battle, events, `${actor.name} ends the turn and waits.`, { actorId: actor.id });
  }
}

export function resolveBattleRound(battle, rand = Math.random, now = Date.now()) {
  const events = [];
  if (!battle || battle.phase !== 'collect') return { events, ended: battle.phase === 'ended', winnerSide: battle.winnerSide || null };
  for (const side of ['A', 'B']) {
    for (const c of battle.sides[side] || []) c.defending = false;
  }
  const entries = [];
  for (const side of ['A', 'B']) {
    for (const c of battle.sides[side] || []) {
      if (!c.alive) continue;
      const action = battle.pending[c.id];
      if (action) entries.push({ actor: c, action });
    }
  }
  entries.sort((a, b) => b.actor.spd + rand() * 3 - (a.actor.spd + rand() * 3));
  const escape = entries.find((e) => e.action.type === 'run' || (e.action.type === 'item' && e.action.itemKind === 'run'));
  if (escape && battle.kind === 'pve') {
    pushLog(battle, events, `${escape.actor.name} escapes from the battle!`, { actorId: escape.actor.id, escaped: true });
    battle.phase = 'ended';
    battle.endedAt = now;
    battle.winnerSide = null;
    battle.escaped = true;
    battle.pending = {};
    return { events, ended: true, winnerSide: null, escaped: true };
  }
  for (const entry of entries) {
    if (!entry.actor.alive) continue;
    applyBattleAction(battle, entry.actor, entry.action, events, rand);
    const end = battleEnd(battle);
    if (end) {
      battle.winnerSide = end === 'draw' ? null : end;
      battle.phase = 'ended';
      battle.endedAt = now;
      const winnerName = end === 'A' ? (battle.sides.A.find((c) => c.alive)?.name || 'Side A') : end === 'B' ? (battle.sides.B.find((c) => c.alive)?.name || 'Side B') : 'No one';
      pushLog(battle, events, end === 'draw' ? 'Both sides fall.' : `${winnerName} wins the battle!`, { ended: true });
      battle.pending = {};
      return { events, ended: true, winnerSide: battle.winnerSide };
    }
  }
  for (const side of ['A', 'B']) {
    for (const c of battle.sides[side] || []) {
      for (const d of c.djinn || []) {
        if (d.state === 'recovering') {
          d.recover = (d.recover || 1) - 1;
          if (d.recover <= 0) d.state = 'set';
        }
      }
      c.defending = false;
    }
  }
  battle.pending = {};
  battle.round = (battle.round || 1) + 1;
  battle.expiresAt = now + BATTLE_TIMEOUT_MS;
  battle.timerPausedAt = null;
  return { events, ended: false, winnerSide: null };
}

// ---------- battle results ----------

export function respawnAtEntry(character, fullHeal = true) {
  character.depth = Math.max(1, character.depth || 1);
  character.roomIndex = 0;
  character.x = ENTRY_X;
  character.y = ENTRY_Y;
  character.facing = 'right';
  if (fullHeal) {
    character.hp = character.maxHp;
    character.pp = character.maxPp;
  }
  character.updatedAt = Date.now();
  return character;
}

export function applyPveVictory(character, battle) {
  const hero = findCombatant(battle, character.id);
  if (hero) {
    character.hp = Math.min(character.maxHp, Math.max(1, Math.round(hero.hp)));
    character.pp = Math.min(character.maxPp, Math.max(0, Math.round(hero.pp)));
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
    if (character.tames.length < 4) {
      const tame = { id: `tame-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`, name: 'Baby Hollow Husk', kind: 'husk', element: 'venus', level: Math.max(1, character.level || 1), joinedAt: Date.now() };
      character.tames.push(tame);
      events.push({ kind: 'tame_join', text: `A rare Baby Hollow Husk joins ${character.name} as a Tame!` });
    }
  }
  character.updatedAt = Date.now();
  return { rewards: { exp: reward.exp || 0, gold: reward.gold || 0, loot: reward.drops || [] }, events };
}

export function applyPveDefeat(character) {
  respawnAtEntry(character, true);
  return {
    events: [
      {
        kind: 'defeat',
        text: `${character.name} falls, keeps all loot and XP, and wakes at the floor entrance.`,
      },
    ],
  };
}

export function applyPvpVictory(battle, winnerSide, winner, loser) {
  const winnerC = findCombatant(battle, winner.id);
  const loserC = findCombatant(battle, loser.id);
  const events = [];
  if (winnerC) {
    winner.hp = Math.min(winner.maxHp, Math.max(1, Math.round(winnerC.hp)));
    winner.pp = Math.min(winner.maxPp, Math.max(0, Math.round(winnerC.pp)));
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
