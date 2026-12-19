// Legend of Promise — first playable slice data.
// Art from Navi (LOP Standard drafts); text from Navi's 20:47 UTC text pack.
// Engine: Solara (src/play/engine), adapted for Legend of Promise.

import { WORLD100 } from './world100.js';
import { INSTANCE_V2 } from './instances-v2.js';
import { INSTANCE_V2_EXTRA } from './instances-v2-extra.js';
import { INSTANCE_V2_MORE } from './instances-v2-more.js';
import { buildNestedWorld } from './world-tree.js';

const ALL_INSTANCES = { ...INSTANCE_V2.instances, ...INSTANCE_V2_EXTRA.instances, ...INSTANCE_V2_MORE.instances };

export const TITLE_ID = 'legend-of-promise';
export const WORLD_W = 1920;
export const WORLD_H = 1280;
export const SAVE_KEY = 'legend-of-promise.save.v1';
export const SETTINGS_KEY = 'legend-of-promise.settings.v1';

export const ART = {
  title: '/assets/play/title.webp',
  encampment: '/assets/play/encampment.webp',
  elderTent: '/assets/play/elder-tent.webp',
  tileForest: '/assets/play/tiles/forest-instance.webp',
  heroDown: '/assets/play/hero-walk-legs.png',
  heroUp: '/assets/play/hero-up.png',
  companion: '/assets/play/companion.png',
  heroBattle: '/assets/play/hero-battle.png',
  heroLyra: '/assets/play/lop-hero-lyra-battle-64.png',
  heroFenris: '/assets/play/lop-hero-fenris-battle-64.png',
  heroSellis: '/assets/play/lop-hero-sellis-battle-64.png',
  compBattle: '/assets/play/companion-battle.png',
  huskBattle: '/assets/play/husk-battle.png',
  babyHusk: '/assets/play/lop-baby-husk-opponent-64.png',
  gloomSlime: '/assets/play/lop-gloom-slime-sprite.png',
  gloomSlimeAnim: '/assets/play/lop-gloom-slime-battle-anim-64-v2.png',
  boneSentry: '/assets/play/lop-bone-sentry-battle-anim-64.png',
  depthGolem: '/assets/play/lop-depth-golem-battle-anim-64.png',
  dryHusk: '/assets/play/lop-dry-husk-battle-anim-64-v2.png',
  emberWisp: '/assets/play/lop-ember-wisp-battle-anim-64.png',
  emberWispTame: '/assets/play/lop-baby-ember-wisp-tame-64.png',
  caveBat: '/assets/play/lop-cave-bat-battle-anim-64-v2.png',
  huskEgg: '/assets/play/lop-baby-husk-tame-egg-64.png',
  battleBackdrop: '/assets/play/battle-backdrop.webp',
  battleArenaForest: '/assets/play/lop-battle-arena-forest-ruin.webp',
  battleArena: '/assets/play/battle-arena.webp',
  bridgeTown: '/assets/play/lop-home-base-bridge-town.webp',
  floorLush1: '/assets/play/lop-depths-floor-01.webp',
  floorLush2: '/assets/play/lop-depths-floor-02.webp',
  floorLush3: '/assets/play/lop-depths-floor-03.webp',
  floorLush5: '/assets/play/lop-depths-floor-05.webp',
  floorLush6: '/assets/play/lop-depths-floor-06.webp',
  floorLush7: '/assets/play/lop-depths-floor-07.webp',
  floorLush8: '/assets/play/lop-depths-floor-08.webp',
  floorLush9: '/assets/play/lop-depths-floor-09.webp',
  floorLush10: '/assets/play/lop-depths-floor-10.webp',
  floorLush11: '/assets/play/lop-depths-floor-11.webp',
  floorLush12: '/assets/play/lop-depths-floor-12.webp',
  floorLush13: '/assets/play/lop-depths-floor-13.webp',
  floorLush14: '/assets/play/lop-depths-floor-14.webp',
  floorLush15: '/assets/play/lop-depths-floor-15.webp',
  floorLush16: '/assets/play/lop-depths-floor-16.webp',
  floorLush17: '/assets/play/lop-depths-floor-17.webp',
  floorLush18: '/assets/play/lop-depths-floor-18.webp',
  floorLush19: '/assets/play/lop-depths-floor-19.webp',
  floorLush20: '/assets/play/lop-depths-floor-20.webp',
  floorLush21: '/assets/play/lop-depths-floor-21.webp',
  floorLush22: '/assets/play/lop-depths-floor-22.webp',
  floorLush23: '/assets/play/lop-depths-floor-23.webp',
  floorLush24: '/assets/play/lop-depths-floor-24.webp',
  floorLush25: '/assets/play/lop-depths-floor-25.webp',
  floorLush26: '/assets/play/lop-depths-floor-26.webp',
  floorLush27: '/assets/play/lop-depths-floor-27.webp',
  floorLush28: '/assets/play/lop-depths-floor-28.webp',
  floorLush29: '/assets/play/lop-depths-floor-29.webp',
  floorLush30: '/assets/play/lop-depths-floor-30.webp',
  floorLush31: '/assets/play/lop-depths-floor-31.webp',
  floorLush32: '/assets/play/lop-depths-floor-32.webp',
  floorLush33: '/assets/play/lop-depths-floor-33.webp',
  floorLush34: '/assets/play/lop-depths-floor-34.webp',
  floorLush35: '/assets/play/lop-depths-floor-35.webp',
  magicChest: '/assets/play/lop-magic-chest-32.png',
  fx: '/assets/play/fx.png',
};

export const PALETTE = {
  tunicGreen: '#3B6840',
  capeGold: '#C59F3F',
  purple: '#584A74',
  leather: '#7A5A37',
  magicBlue: '#4B94C2',
};

export const TEXT = {
  subtitle: 'A seed, a village, a promise kept.',
  loadEmpty: 'No saved journey yet.',
  opening: [
    'The forest camp wakes under the promise-tree — quietly, and together.',
    'North, past the deep forest, something hums in the air.',
  ],
  granOpening: [
    'There you are. Smell that? Seed-loaf, still warm.',
    "Take it to Wren at the herb garden, west side of camp, before it cools. She's been out there since dawn.",
  ],
  granIdle: ["Festival won't plan itself, love."],
  wrenOpening: [
    "Oh! Loaf delivery. Gran still thinks I'm wasting away.",
    "Two years. Dad planted this garden the spring before… you know.",
    "Wouldn't it be something if it bloomed before the festival?",
  ],
  wrenChoices: ["Then we'll make it bloom.", "I'll help. Promise."],
  wrenAfterChoice: [
    '…You mean that. Okay! Then we need spring water, not well water. And ash.',
    'Cold spring water is by the east bridge. Tobin saves oven ash — he\'s by the cook fire.',
    'And ask Elder Maud why gardens… slip. She\'s at the tent path north of the promise-tree.',
  ],
  wrenNoLoaf: ["Gran usually sends a warm loaf down with news. Ask her by the campfire, south of the promise-tree."],
  wrenIdle: ['Water alone just makes mud. Ash too. Trust the process.'],
  wrenWaiting: [
    "Water alone just makes mud. Ash too. Trust the process.",
    'Spring water, oven ash, and an answer from Elder Maud. Then we keep our promise.',
  ],
  maudOpening: [
    'Some promises just… slip, child. Like a knot in old twine.',
    'The shrine stays shut till festival, same as always. Run along.',
  ],
  maudIdle: ['The shrine stays shut till festival, same as always. Run along.'],
  tobinOpening: ['Ash? For Wren\'s garden?', 'Ash feeds gardens, loaf feeds people. Same fire.'],
  tobinIdle: ['Ash feeds gardens, loaf feeds people. Same fire.'],
  sella: ['Mind the sparks. If it bends, I can mend it — tools, mostly.'],
  pip: ["I pinned every festival notice myself. Twice. One blew away. It's fine."],
  spring: ['Cold spring water, clear as glass. You fill a flask for Wren.'],
  promiseKept: ['Promise #001 kept.'],
  objectiveLoaf: 'Find the mage clearing north of the camp.',
  objectiveLoafHint: 'Leave camp by the south path, then walk north through the forest path to the mage clearing.',
  objectiveLoafDelivery: "Take Gran's warm seed-loaf to Wren by the garden.",
  objectiveLoafDeliveryHint: 'Gran is by the campfire, south of the promise-tree. Wren tends the herb garden on the west side of camp.',
  darkObjective: 'Explore the dark world.',
  darkObjectiveHint: 'Follow the shadowed path south from the portal and find what waits in the dark forest.',
  // DRAFT pass 15 (Hour 7): dark-world quest step and the meadery chest claim.
  darkChestObjective: 'The ruined meadery chest is open.',
  darkChestHint: 'Return through the portal to the light world.',
  // DRAFT pass 19 (F4/F14/F37): short system objectives for the dark-world boss step.
  darkBossObjective: 'Defeat the Rift Chimera.',
  darkBossHint: 'Follow the dark road south to Shadow Gravewool Commons.',
  darkReturnObjective: 'The Rift Chimera is defeated.',
  darkReturnHint: 'Return through the portal to the light world.',
  darkDoneTitle: 'You brought the meadery find back to the light.',
  darkDoneHint: 'The dark portal is still open in the mage clearing.',
  chestFound: 'You open the chest.',
  chestLocked: 'The old chest is bound with iron rings. Its lid will not move yet.',
  chestOpen: ['The iron rings give way. Inside lies a Hollow Husk Egg, still warm.', 'You take the Hollow Husk Egg.'],
  chestEmpty: 'The chest is empty now.',
  promiseTitle: "Promise #001 — Help Wren's garden bloom before the festival.",
  plazaHint: 'Fallowmere',
  options: ['Music', 'Sound', 'Text Speed', 'Screen Shake', 'Controls', 'Back'],
};

export const ITEMS = {
  'warm-seed-loaf': { name: 'Warm Seed-loaf', desc: "Still warm from Gran's oven." },
  'spring-water': { name: 'Spring Water', desc: "Cold spring water for Wren's garden." },
  'oven-ash': { name: 'Oven Ash', desc: "Saved from Tobin's oven." },
  'dry-husk': { name: 'Dry Husk', desc: 'A hollow husk from the forest edge.' },
  'hollow-husk-egg': { name: 'Hollow Husk Egg', desc: 'A warm egg found in the ruined meadery chest.' },
  'healing-herb': { name: 'Healing Herb', desc: 'Restores 40 HP.' },
};

// DRAFT pass 15 follow-up (Hour 7 review): one table owns each claimable story chest.
// Adding a chest is a data edit: map id -> flag, reward, lines, toast and empty-chest line.
// DRAFT pass 19 (Smokey approval): the other 8 story chests (L4-9..12, D4-9..12) open once for
// existing items and gold only (no new art, no new prose).
const herbChest = (flag, gold, herbs) => ({
  flag,
  gold,
  loot: [{ id: 'healing-herb', qty: herbs }],
  lines: [TEXT.chestFound, `You find Healing Herb x${herbs} and ${gold} gold.`],
  toast: `Healing Herb x${herbs} and ${gold} gold added.`,
  empty: TEXT.chestEmpty,
});

export const CHEST_CLAIMS = {
  'D4-8': {
    flag: 'dark_chest_claimed',
    item: 'hollow-husk-egg',
    qty: 1,
    lines: TEXT.chestOpen,
    toast: 'Hollow Husk Egg added to Items.',
    empty: TEXT.chestEmpty,
  },
  'L4-9': herbChest('chest_l4_9', 20, 2),
  'L4-10': herbChest('chest_l4_10', 25, 2),
  'L4-11': herbChest('chest_l4_11', 30, 3),
  'L4-12': herbChest('chest_l4_12', 35, 3),
  'D4-9': herbChest('chest_d4_9', 40, 3),
  'D4-10': herbChest('chest_d4_10', 45, 2),
  'D4-11': herbChest('chest_d4_11', 50, 3),
  'D4-12': herbChest('chest_d4_12', 60, 3),
};

export const HERO = {
  name: 'Hero',
  level: 1,
  exp: 0,
  hp: 58,
  maxHp: 58,
  pp: 12,
  maxPp: 12,
  atk: 9,
  def: 3,
  spd: 6,
};

export const COMPANION = {
  name: 'Miri',
  level: 1,
  exp: 0,
  hp: 42,
  maxHp: 42,
  pp: 10,
  maxPp: 10,
  atk: 7,
  def: 2,
  spd: 8,
};

export const ENEMY = {
  id: 'hollow-husk',
  name: 'Hollow Husk',
  level: 1,
  hp: 14,
  maxHp: 14,
  atk: 4,
  def: 1,
  spd: 3,
  exp: 6,
  drop: 'dry-husk',
};

// DRAFT pass 19 (F4/F14/F37): story battle enemies for the dark world. Existing monster names,
// drops and art only. The 6 regular dark fights give 272 EXP in all, so a hero who wins them
// arrives at the Rift Chimera at Lv 10 (the level the boss is tuned for).
export const STORY_ENEMIES = {
  'hollow-husk': { ...ENEMY, sprite: 'husk', mult: 1.15 },
  'corpse-husk': { id: 'corpse-husk', name: 'Corpse Husk', level: 3, hp: 38, maxHp: 38, atk: 8, def: 2, spd: 4, exp: 36, drop: 'dry-husk', sprite: 'husk', mult: 1 },
  'cave-bat': { id: 'cave-bat', name: 'Cave Bat', level: 4, hp: 36, maxHp: 36, atk: 9, def: 2, spd: 9, exp: 40, drop: 'dry-husk', sprite: 'bat', mult: 1 },
  'gloom-slime': { id: 'gloom-slime', name: 'Gloom Slime', level: 4, hp: 48, maxHp: 48, atk: 9, def: 4, spd: 3, exp: 42, drop: 'healing-herb', sprite: 'slime', mult: 1 },
  'bone-sentry': { id: 'bone-sentry', name: 'Bone Sentry', level: 5, hp: 54, maxHp: 54, atk: 10, def: 5, spd: 5, exp: 44, drop: 'healing-herb', sprite: 'skeleton', mult: 1 },
  'ember-wisp': { id: 'ember-wisp', name: 'Ember Wisp', level: 5, hp: 46, maxHp: 46, atk: 11, def: 3, spd: 7, exp: 50, drop: 'healing-herb', sprite: 'wisp', mult: 1,
    skills: [{ id: 'cinder', name: 'Cinder', power: 14, target: 'enemy' }] },
  'depth-golem': { id: 'depth-golem', name: 'Depth Golem', level: 6, hp: 72, maxHp: 72, atk: 12, def: 6, spd: 2, exp: 60, drop: 'healing-herb', sprite: 'golem', mult: 1 },
  // Dark-world boss (F37): tuned so a Lv 10 story hero wins (about 166 HP / 27 ATK with Miri).
  'rift-chimera': { id: 'rift-chimera', name: 'Rift Chimera', level: 10, isBoss: true, hp: 132, maxHp: 132, atk: 24, def: 10, spd: 12, exp: 120, drop: 'healing-herb', dropQty: 2, sprite: 'husk', mult: 1,
    skills: [{ id: 'rift-rend', name: 'Rift Rend', power: 30, target: 'enemy' }, { id: 'ash-breath', name: 'Ash Breath', power: 16, target: 'allEnemies' }] },
};

// DRAFT pass 19: one dark-world encounter on each map D4-6..D4-12. Flags keep each fight one-time.
export const DARK_ENCOUNTERS = {
  'D4-6': { enemy: 'corpse-husk', flag: 'dark_enc_d4_6' },
  'D4-7': { enemy: 'cave-bat', flag: 'dark_enc_d4_7' },
  'D4-8': { enemy: 'gloom-slime', flag: 'dark_enc_d4_8' },
  'D4-9': { enemy: 'bone-sentry', flag: 'dark_enc_d4_9' },
  'D4-10': { enemy: 'ember-wisp', flag: 'dark_enc_d4_10' },
  'D4-11': { enemy: 'depth-golem', flag: 'dark_enc_d4_11' },
  'D4-12': { enemy: 'rift-chimera', flag: 'dark_enc_d4_12', winFlag: 'dark_boss_defeated', boss: true },
};

export const EXP_BASE = 6;

export const DEFAULTS = {
  music: true,
  sound: true,
  textSpeed: 'normal',
  screenShake: true,
};

export const SPEED_MS = { slow: 32, normal: 16, fast: 5 };

export function defaultSettings() {
  return { ...DEFAULTS };
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings();
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
}

export function createState() {
  return {
    version: 1,
    map: 'encampment',
    x: 950,
    y: 1120,
    facing: 'up',
    discovered: { 'L4-7': true },
    hood: 'down',
    level: HERO.level,
    exp: 0,
    hp: HERO.hp,
    maxHp: HERO.maxHp,
    pp: HERO.pp,
    maxPp: HERO.maxPp,
    atk: HERO.atk,
    def: HERO.def,
    spd: HERO.spd,
    companion: { ...COMPANION },
    items: [{ id: 'healing-herb', qty: 2 }],
    gold: 0,
    flags: {
      opening_done: false,
      promise_001_started: false,
      got_spring_water: false,
      got_oven_ash: false,
      asked_maud: false,
      husk_first_battle_done: false,
      promise_001_done: false,
      mage_defeated: false,
      portal_open: false,
      dark_chest_claimed: false,
      dark_quest_done: false,
      // DRAFT pass 19: dark-world encounters (D4-6..D4-12), boss, and the 8 new chest claims.
      dark_enc_d4_6: false,
      dark_enc_d4_7: false,
      dark_enc_d4_8: false,
      dark_enc_d4_9: false,
      dark_enc_d4_10: false,
      dark_enc_d4_11: false,
      dark_enc_d4_12: false,
      dark_boss_defeated: false,
      chest_l4_9: false,
      chest_l4_10: false,
      chest_l4_11: false,
      chest_l4_12: false,
      chest_d4_9: false,
      chest_d4_10: false,
      chest_d4_11: false,
      chest_d4_12: false,
    },
  };
}

// Make older or partial saves safe to load.
export function normalizeState(raw) {
  const base = createState();
  if (!raw || typeof raw !== 'object') return base;
  const s = { ...base, ...raw };
  s.flags = { ...base.flags, ...(raw.flags || {}) };
  s.discovered = { ...base.discovered, ...(raw.discovered || {}) };
  s.companion = { ...base.companion, ...(raw.companion || {}) };
  s.items = Array.isArray(raw.items) ? raw.items.filter((i) => i && ITEMS[i.id]) : base.items;
  s.gold = Math.max(0, Math.floor(Number(s.gold) || 0));
  if (!MAPS[s.map]) {
    s.map = base.map;
    s.x = base.x;
    s.y = base.y;
    s.facing = base.facing;
  }
  // DRAFT pass 19: the dark quest is finished when the meadery claim AND the Rift Chimera win are back
  // in the light world. Saves that already finished the old one-step quest keep dark_quest_done.
  if (s.flags.dark_chest_claimed && s.flags.dark_boss_defeated && !String(s.map).startsWith('D')) s.flags.dark_quest_done = true;
  s.hood = s.hood === 'up' ? 'up' : 'down';
  return s;
}

export function addItem(state, id, qty = 1) {
  if (!ITEMS[id]) return;
  const hit = state.items.find((item) => item.id === id);
  if (hit) hit.qty += qty;
  else state.items.push({ id, qty });
}

export function removeItem(state, id, qty = 1) {
  const idx = state.items.findIndex((item) => item.id === id);
  if (idx < 0) return false;
  state.items[idx].qty -= qty;
  if (state.items[idx].qty <= 0) state.items.splice(idx, 1);
  return true;
}

export function itemQty(state, id) {
  return state.items.find((item) => item.id === id)?.qty || 0;
}

export function hasItem(state, id) {
  return itemQty(state, id) > 0;
}

export function promiseReady(state) {
  const f = state.flags;
  return f.got_spring_water && f.got_oven_ash && f.asked_maud;
}

export function promiseChecklist(state) {
  const f = state.flags;
  return [
    { label: 'Spring water — spring by the east bridge', done: !!f.got_spring_water },
    { label: 'Oven ash — Tobin by the cook fire', done: !!f.got_oven_ash },
    { label: 'An answer from Elder Maud — tent path north', done: !!f.asked_maud },
  ];
}

export function objectiveFor(state) {
  const f = state.flags;
  if (!f.opening_done) {
    return {
      eyebrow: 'FOREST CAMP',
      title: 'A quiet morning in the camp.',
      sub: '',
      done: false,
      checklist: [],
    };
  }
  const inDark = String(state.map || '').startsWith('D');
  if (f.dark_quest_done) {
    return {
      eyebrow: 'DARK WORLD — DONE',
      title: TEXT.darkDoneTitle,
      sub: TEXT.darkDoneHint,
      done: true,
      checklist: [],
    };
  }
  if (f.portal_open && inDark) {
    if (f.dark_chest_claimed && f.dark_boss_defeated) {
      return {
        eyebrow: 'DARK WORLD',
        title: TEXT.darkReturnObjective,
        sub: TEXT.darkReturnHint,
        done: false,
        checklist: [],
      };
    }
    if (f.dark_chest_claimed) {
      // DRAFT pass 19: after the meadery chest the dark quest moves to the Rift Chimera boss.
      return {
        eyebrow: 'DARK WORLD',
        title: TEXT.darkBossObjective,
        sub: TEXT.darkBossHint,
        done: false,
        checklist: [],
      };
    }
    return {
      eyebrow: 'DARK WORLD',
      title: TEXT.darkObjective,
      sub: TEXT.darkObjectiveHint,
      done: false,
      checklist: [],
    };
  }
  if (f.portal_open) {
    if (f.dark_chest_claimed && f.dark_boss_defeated) {
      return {
        eyebrow: 'DARK WORLD — DONE',
        title: TEXT.darkDoneTitle,
        sub: TEXT.darkDoneHint,
        done: true,
        checklist: [],
      };
    }
    return {
      eyebrow: 'DARK PORTAL',
      title: 'The portal is open.',
      sub: 'Walk through the portal in the mage clearing to cross into the dark world.',
      done: false,
      checklist: [],
    };
  }
  if (f.promise_001_done) {
    return {
      eyebrow: 'PROMISE #001 — KEPT',
      title: TEXT.objectiveLoaf,
      sub: 'Head north through the forest path to the mage clearing.',
      done: false,
      checklist: [],
    };
  }
  if (f.promise_001_started) {
    return {
      eyebrow: 'PROMISE #001',
      title: TEXT.promiseTitle,
      sub: '',
      done: false,
      checklist: promiseChecklist(state),
    };
  }
  if (hasItem(state, 'warm-seed-loaf')) {
    return {
      eyebrow: 'OBJECTIVE',
      title: TEXT.objectiveLoafDelivery,
      sub: TEXT.objectiveLoafDeliveryHint,
      done: false,
      checklist: [],
    };
  }
  return {
    eyebrow: 'OBJECTIVE',
    title: TEXT.objectiveLoaf,
    sub: f.opening_done ? TEXT.objectiveLoafHint : '',
    done: false,
    checklist: [],
  };
}

export function journalFor(state) {
  const f = state.flags;
  const list = [];
  if (!f.opening_done) {
    list.push({ id: 'p1', title: 'Forest Encampment', text: 'A quiet morning in the camp.', status: 'Starting' });
    return list;
  }
  if (f.promise_001_done) {
    list.push({ id: 'p1', title: 'Promise #001', text: "Help Wren's garden bloom before the festival.", status: 'Kept' });
  } else if (f.promise_001_started) {
    list.push({
      id: 'p1',
      title: 'Promise #001',
      text: "Help Wren's garden bloom before the festival.",
      status: 'Active',
      checklist: promiseChecklist(state),
    });
  } else if (hasItem(state, 'warm-seed-loaf')) {
    list.push({ id: 'p1', title: 'Warm Seed-loaf', text: TEXT.objectiveLoafDelivery, status: 'Active' });
  } else {
    list.push({ id: 'p1', title: 'Current task', text: TEXT.objectiveLoaf, status: 'Active' });
  }
  const inDark = String(state.map || '').startsWith('D');
  const questDone = !!f.dark_quest_done;
  if (f.portal_open) {
    list.push({
      id: 'p2',
      title: 'Dark portal',
      text: questDone
        ? 'You crossed into the dark world and came back through the portal.'
        : inDark
          ? 'You crossed into the dark world. The way back is the portal in the Shadow Mage clearing.'
          : 'The mage clearing portal is open. Cross to the dark world.',
      status: questDone ? 'Done' : inDark ? 'Crossed' : 'Active',
    });
  }
  if (f.dark_chest_claimed) {
    // DRAFT pass 19: the meadery step closes when the hero is back in the light (or the quest is done).
    const claimedDone = questDone || !inDark;
    list.push({
      id: 'p3',
      title: 'The Ruined Meadery',
      text: claimedDone
        ? 'You opened the old chest in the dark world and brought a Hollow Husk Egg back to the light.'
        : 'You opened the old chest. Return through the portal to the light world.',
      status: claimedDone ? 'Done' : 'Active',
    });
  }
  // DRAFT pass 19: step 2 of the dark quest — the Rift Chimera boss at Shadow Gravewool Commons.
  // Old finished saves (dark_quest_done without the boss flag) do not show a phantom active step.
  if (f.portal_open && (f.dark_boss_defeated || (f.dark_chest_claimed && !questDone))) {
    list.push({
      id: 'p4',
      title: 'The Rift Chimera',
      text: f.dark_boss_defeated
        ? 'You defeated the Rift Chimera at Shadow Gravewool Commons.'
        : 'Defeat the Rift Chimera at Shadow Gravewool Commons.',
      status: f.dark_boss_defeated ? 'Done' : 'Active',
    });
  }
  return list;
}

// ---------- Maps ----------

// Forest encampment (Navi draft, 2026-12-16). Walkable ground is the union of
// extraWalk rects (paths, clearings, bridge, garden); blocked rects/circles
// carve out tents, huts, well, fire, furniture, stream and garden beds.
const MAP_ENCAMPMENT = {
  id: 'encampment',
  name: 'Forest Encampment',
  image: 'encampment',
  spawn: { x: 950, y: 1120, facing: 'up' },
  bounds: { x1: 0, y1: 0, x2: 1, y2: 1 },
  extraWalk: [
    { x1: 850, y1: 285, x2: 1085, y2: 440 }, // elder tent front path
    { x1: 690, y1: 410, x2: 900, y2: 520 }, // path bend left of promise-tree
    { x1: 675, y1: 470, x2: 800, y2: 730 }, // path left of promise-tree
    { x1: 1040, y1: 405, x2: 1200, y2: 690 }, // path right of promise-tree
    { x1: 760, y1: 650, x2: 1190, y2: 860 }, // central fire clearing
    { x1: 860, y1: 800, x2: 1040, y2: 1280 }, // south path
    { x1: 320, y1: 590, x2: 780, y2: 730 }, // west lane past the well
    { x1: 550, y1: 435, x2: 760, y2: 640 }, // mid-left tent clearing
    { x1: 225, y1: 355, x2: 600, y2: 510 }, // top-left hut yard
    { x1: 120, y1: 575, x2: 410, y2: 690 }, // far-left tent yard
    { x1: 235, y1: 790, x2: 440, y2: 885 }, // bottom-left hut yard
    { x1: 350, y1: 790, x2: 850, y2: 1060 }, // herb garden
    { x1: 750, y1: 830, x2: 900, y2: 930 }, // garden to south path link
    { x1: 1130, y1: 665, x2: 1530, y2: 905 }, // training clearing
    { x1: 1170, y1: 560, x2: 1500, y2: 705 }, // right-top hut yard
    { x1: 1450, y1: 755, x2: 1660, y2: 885 }, // bridge approach west
    { x1: 1555, y1: 785, x2: 1800, y2: 875 }, // bridge over stream
    { x1: 1740, y1: 735, x2: 1905, y2: 855 }, // east forest path
  ],
  blocked: [
    { x: 700, y: 15, w: 530, h: 250 }, // elder tent upper canvas
    { x: 700, y: 250, w: 220, h: 104 }, // elder tent canvas left of flap (widened gap for walkable corridor)
    { x: 1030, y: 250, w: 196, h: 104 }, // elder tent canvas right of flap (widened gap for walkable corridor)
    { x: 240, y: 232, w: 245, h: 170 }, // top-left hut
    { x: 500, y: 302, w: 245, h: 188 }, // mid-left tent (canvas to bottom, Navi report #2)
    { x: 122, y: 390, w: 290, h: 215 }, // far-left tent (canvas top + west, Navi report #2)
    { x: 84, y: 648, w: 256, h: 180 }, // bottom-left hut
    { x: 1152, y: 432, w: 185, h: 222 }, // right tent (canvas to bottom, Navi report #2)
    { x: 1362, y: 392, w: 205, h: 170 }, // right-top hut
    { x: 838, y: 722, w: 72, h: 48 }, // campfire bench (left)
    { x: 1024, y: 718, w: 74, h: 48 }, // campfire bench (right)
    { x: 1585, y: 0, w: 240, h: 782 }, // stream north of bridge
    { x: 1580, y: 862, w: 180, h: 96 }, // stream south of bridge (just below the bridge)
    { x: 1480, y: 946, w: 170, h: 100 }, // stream bend (middle)
    { x: 1336, y: 1034, w: 190, h: 110 }, // stream bend (lower)
    { x: 1155, y: 660, w: 195, h: 34 }, // training clearing fence
    { x: 1460, y: 678, w: 82, h: 68 }, // weapon rack (north)
    { x: 1424, y: 842, w: 90, h: 42 }, // sword rack (south, base)
    { x: 1310, y: 846, w: 120, h: 66 }, // log pile
    { x: 452, y: 842, w: 100, h: 78 }, // garden bed
    { x: 582, y: 834, w: 122, h: 86 }, // garden bed
    { x: 668, y: 818, w: 112, h: 62 }, // garden bed
    { x: 518, y: 878, w: 110, h: 86 }, // garden bed
    { x: 484, y: 912, w: 122, h: 96 }, // garden bed
    { x: 614, y: 924, w: 116, h: 92 }, // garden bed
    { x: 710, y: 900, w: 95, h: 50 }, // garden bench
    { x: 578, y: 792, w: 58, h: 52 }, // beehive
    { x: 378, y: 858, w: 78, h: 72 }, // garden tool rack
  ],
  blockedCircles: [
    { x: 950, y: 610, r: 115 }, // promise-tree trunk and low canopy
    { x: 960, y: 745, r: 58 }, // campfire ring
    { x: 572, y: 655, r: 84 }, // well (roof blocked, Navi report #2)
    { x: 1310, y: 714, r: 16 }, // training dummy (north)
    { x: 1380, y: 800, r: 18 }, // axe stump
    { x: 1268, y: 836, r: 20 }, // stump
    { x: 470, y: 938, r: 20 }, // garden planter
  ],
  npcs: [
    { id: 'maud', name: 'Elder Maud', x: 1040, y: 395, facing: 'down', sprite: 'maud' },
    { id: 'gran', name: 'Gran', x: 1076, y: 786, facing: 'left', sprite: 'elder' },
    { id: 'tobin', name: 'Tobin', x: 1125, y: 730, facing: 'left', sprite: 'tobin' },
    { id: 'wren', name: 'Wren', x: 378, y: 988, facing: 'right', sprite: 'wren' },
    { id: 'pip', name: 'Pip', x: 878, y: 1080, facing: 'right', sprite: 'pip' },
    { id: 'sella', name: 'Sella', x: 1220, y: 796, facing: 'left', sprite: 'sella' },
    { id: 'hunter', name: 'Hunter', x: 1435, y: 635, facing: 'down', sprite: 'hunter' },
    { id: 'herbalist', name: 'Herbalist', x: 430, y: 980, facing: 'right', sprite: 'herbalist' },
    { id: 'scout', name: 'Scout', x: 1398, y: 660, facing: 'down', sprite: 'scout' },
    { id: 'tatl', name: 'Tatl', x: 1090, y: 690, facing: 'down', sprite: 'tatl', fairy: true },
    { id: 'tael', name: 'Tael', x: 830, y: 690, facing: 'down', sprite: 'tael', fairy: true },
  ],
  hotspots: [
    {
      id: 'elder-tent-door',
      kind: 'door',
      label: 'Enter the elder tent',
      x: 975,
      y: 330,
      radius: 64,
      to: 'elder-tent',
      spawn: { x: 224, y: 300, facing: 'up' },
      outside: { x: 975, y: 360, facing: 'down' },
      // Painted door only: no separate door sprite (Navi report #2).
    },
    {
      id: 'south-path',
      kind: 'exit',
      label: 'To the light world',
      x: 950,
      y: 1250,
      radius: 56,
      to: 'L4-8',
      toX: 765,
      toY: 64,
      toFacing: 'down',
      autoExit: { x1: 880, y1: 1230, x2: 1020, y2: 1280 },
    },
    {
      id: 'deep-forest',
      kind: 'exit',
      label: 'Into the deep forest',
      x: 1850,
      y: 795,
      radius: 50,
      to: 'L5-7',
      toX: 64,
      toY: 545,
      toFacing: 'right',
      autoExit: { x1: 1868, y1: 750, x2: 1920, y2: 850 },
    },
    {
      id: 'spring',
      kind: 'spring',
      label: 'Draw spring water',
      x: 1822,
      y: 836,
      radius: 46,
      requiresFlag: 'promise_001_started',
      doneFlag: 'got_spring_water',
    },
  ],
  fires: [{ x: 960, y: 742, size: 92, period: 140 }],
  lanterns: [
    { x: 700, y: 648, size: 30, offset: 0 },
    { x: 1128, y: 628, size: 30, offset: 80 },
    { x: 882, y: 322, size: 30, offset: 40 },
    { x: 1482, y: 892, size: 28, offset: 120 },
  ],
  streamGlints: [
    { x: 1652, y: 150, o: 0.0 },
    { x: 1700, y: 255, o: 0.3 },
    { x: 1722, y: 370, o: 0.6 },
    { x: 1700, y: 505, o: 0.15 },
    { x: 1676, y: 618, o: 0.45 },
    { x: 1702, y: 722, o: 0.75 },
    { x: 1686, y: 912, o: 0.2 },
    { x: 1590, y: 962, o: 0.55 },
    { x: 1478, y: 998, o: 0.85 },
    { x: 1388, y: 1022, o: 0.35 },
  ],
  battleBackdrop: { image: 'encampment', sx: 260, sy: 760, sw: 900, sh: 480 },
};

const MAP_ELDER_TENT = {
  id: 'elder-tent',
  name: 'Elder Tent',
  image: 'elderTent',
  kind: 'interior',
  worldW: 448,
  worldH: 384,
  // Spawn moved up from y=322, clear of the bottom exit trigger zone (Navi playtest 08:51).
  spawn: { x: 224, y: 300, facing: 'up' },
  bounds: { x1: 46, y1: 82, x2: 404, y2: 376 },
  extraWalk: [{ x1: 180, y1: 288, x2: 268, y2: 384 }],
  blocked: [
    { x: 62, y: 88, w: 128, h: 104 }, // bed
    { x: 46, y: 186, w: 62, h: 74 }, // barrel and stool
    { x: 168, y: 176, w: 128, h: 76 }, // low table and rug center
    { x: 280, y: 96, w: 116, h: 62 }, // shelves
    { x: 300, y: 190, w: 104, h: 66 }, // brazier
    { x: 60, y: 300, w: 96, h: 62 }, // crates bottom-left
    { x: 300, y: 302, w: 96, h: 64 }, // crates bottom-right
    { x: 196, y: 58, w: 56, h: 64 }, // center post
  ],
  // DRAFT: no NPC inside the tent. The Elder stands outside in camp only (Navi report #7 duplicate Elder).
  npcs: [],
  hotspots: [
    {
      id: 'exit-elder-tent',
      kind: 'exit',
      label: 'Leave the elder tent',
      x: 224,
      y: 366,
      radius: 54, // E prompt shows from the spawn point too (Navi report #3)
      to: 'encampment',
      toX: 975,
      toY: 360,
      toFacing: 'down',
      autoExit: { x1: 186, y1: 354, x2: 262, y2: 384 },
    },
  ],
  fires: [],
  lanterns: [
    { x: 116, y: 118, size: 22, offset: 0 },
    { x: 356, y: 120, size: 22, offset: 70 },
  ],
};

// ---------- World tile instances (Navi WORLD-100 + expanded instance template) ----------
// Each tile is its own large playable instance (48x36 subtiles of 32px = 1536x1152).
// Expanded forest template art is the only tile-instance art Navi has sent so far.
// Other biomes use it with a biome colour grade until Navi sends their templates.
export const TILE_W = 1536;
export const TILE_H = 1152;

// Walkable strips follow the dirt paths painted on the expanded forest template
// (1536x1152): north path, west path, centre clearing, bridge and east path,
// camp clearing, and the south path that runs to the camp gate.
const TILE_EXTRA = [
  { x1: 610, y1: 440, x2: 900, y2: 610 }, // centre clearing
  { x1: 695, y1: 0, x2: 835, y2: 520 }, // north path to top edge
  { x1: 0, y1: 468, x2: 360, y2: 598 }, // west path, left part
  { x1: 300, y1: 520, x2: 660, y2: 632 }, // west path, clearing part
  { x1: 850, y1: 450, x2: 1040, y2: 575 }, // wooden bridge
  { x1: 1010, y1: 490, x2: 1536, y2: 630 }, // east path to right edge
  { x1: 770, y1: 900, x2: 910, y2: 1152 }, // south path, bottom part
  { x1: 770, y1: 880, x2: 1130, y2: 1000 }, // south path bend to camp gate
  { x1: 1060, y1: 760, x2: 1470, y2: 1040 }, // camp clearing
];
const TILE_BLOCKED = [
  { x: 1168, y: 648, w: 128, h: 112 }, // white tent
  { x: 1298, y: 700, w: 124, h: 112 }, // blue tent
  { x: 1326, y: 760, w: 124, h: 122 }, // tan tent
];
const TILE_CIRCLES = [
  { x: 1190, y: 850, r: 38 }, // campfire ring
];
const BIOME_NAMES = {
  snow: 'Snowfield',
  mountain: 'Mountain Pass',
  forest: 'Forest',
  plains: 'Plains',
  crystal: 'Crystal Field',
  volcano: 'Volcano',
  desert: 'Desert',
  forest_clearing: 'Forest Clearing',
  swamp: 'Swamp',
  deep_forest: 'Deep Forest',
  path: 'Forest Path',
  forest_encampment: 'Forest Encampment',
};
const BIOME_TINTS = {
  snow: 'rgba(215, 235, 255, 0.20)',
  mountain: 'rgba(140, 140, 165, 0.18)',
  forest: '',
  plains: 'rgba(255, 240, 150, 0.08)',
  crystal: 'rgba(110, 220, 255, 0.20)',
  volcano: 'rgba(255, 80, 30, 0.24)',
  desert: 'rgba(255, 196, 90, 0.20)',
  forest_clearing: '',
  swamp: 'rgba(40, 85, 45, 0.28)',
  deep_forest: '',
  path: '',
  forest_encampment: '',
};

function biomeBase(biome) {
  return biome.startsWith('shadow_') ? biome.slice(7) : biome;
}
function biomeLabel(biome) {
  const name = BIOME_NAMES[biomeBase(biome)] || biomeBase(biome).replace(/_/g, ' ');
  return biome.startsWith('shadow_') ? 'Shadow ' + name : name;
}
function tintFor(biome, region) {
  const bt = BIOME_TINTS[biomeBase(biome)] || '';
  if (region !== 'dark') return bt || null;
  const shadow = 'rgba(22, 8, 44, 0.60)';
  return bt ? shadow + '|' + bt : shadow;
}

// ---------- Navi instance grid collision / exits ----------
// 48x36 engine cell grid (32px per cell). Navi's 40x36 grids are centred:
// 4 solid padding columns on the left and right. Exits/NPCs/chest use padded cells.
const GRID_COLS = 48;
const GRID_ROWS = 36;
const GRID_TILE = 32;

function passableInstanceChar(ch, legend) {
  if (ch === '.' || ch === 'p' || ch === '=' || ch === 'G') return true;
  const d = String((legend && legend[ch]) || '').toLowerCase();
  return /walkable|passable/.test(d) && !/solid/.test(d);
}

function buildInstanceGrid(inst) {
  const raw = Array.isArray(inst.grid) ? inst.grid : [];
  const w0 = raw[0] ? raw[0].length : (inst.size_subtiles?.[0] || GRID_COLS);
  const h0 = raw.length || inst.size_subtiles?.[1] || GRID_ROWS;
  const padX = Math.max(0, Math.floor((GRID_COLS - w0) / 2));
  const padY = Math.max(0, Math.floor((GRID_ROWS - h0) / 2));
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const tile = GRID_TILE;
  const solid = new Uint8Array(cols * rows).fill(1);
  const grid = [];
  const legend = inst.legend || {};
  for (let r = 0; r < rows; r++) {
    if (!raw.length || r < padY || r >= padY + h0) {
      grid.push('#'.repeat(cols));
      continue;
    }
    const line = String(raw[r - padY] || '').padEnd(w0, '#');
    const rowStr = '#'.repeat(padX) + line + '#'.repeat(Math.max(0, cols - padX - w0));
    grid.push(rowStr);
    for (let c = 0; c < cols; c++) {
      if (passableInstanceChar(rowStr[c], legend)) solid[r * cols + c] = 0;
    }
  }
  return { cols, rows, tile, padX, padY, w0, h0, grid, solid };
}

function findPassableNear(g, c0, r0, maxR = 24) {
  for (let rad = 0; rad <= maxR; rad++) {
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== rad) continue;
        const c = c0 + dc;
        const r = r0 + dr;
        if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) continue;
        if (!g.solid[r * g.cols + c]) return { c, r };
      }
    }
  }
  return { c: c0, r: r0 };
}

// Curated display names for hand-built tiles (tiles with a v2 instance keep their
// cleaned instance name instead; see makeTileMap).
const PLACE_NAMES = {
  'L4-5': 'Mage Ambush Clearing',
  'L4-6': 'North Forest Path',
  'L4-8': 'Southwood Path',
  'D4-5': 'Shadow Mage Ambush Clearing',
  'D4-6': 'Shadow Forest Path',
  'D4-7': 'Shadow Forest Encampment',
  'L5-7': 'Deep Forest Path',
  'D5-7': 'Shadow Deep Forest Path',
};

export function cleanPlaceName(name) {
  return String(name || '')
    .replace(/\s*\((?:draft|placeholder)[^)]*\)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeTileMap(tile, region) {
  const dark = region === 'dark';
  const hotspots = [];
  if (tile.id === 'L4-5' || tile.id === 'D4-5') {
    if (tile.id === 'L4-5') {
      hotspots.push({
        id: 'portal-light', kind: 'portal', label: 'Enter the dark portal',
        x: 650, y: 520, radius: 46, requiresFlag: 'portal_open',
        to: 'D4-5', toX: 700, toY: 590, toFacing: 'down',
      });
    } else {
      hotspots.push({
        id: 'portal-dark', kind: 'portal', label: 'Return to the light world',
        x: 650, y: 520, radius: 46,
        to: 'L4-5', toX: 700, toY: 590, toFacing: 'down',
      });
    }
  } else if (tile.poi) {
    hotspots.push({
      id: 'poi', kind: 'poi', label: cleanPlaceName(tile.poi.name), x: 1090, y: 900, radius: 54, poi: tile.poi,
    });
  }
  const map = {
    id: tile.id,
    name: tile.poi ? tile.poi.name : biomeLabel(tile.biome) + ' ' + tile.id,
    image: 'tileForest',
    kind: 'tile',
    tile,
    regionDark: dark,
    darkAmbient: dark,
    tint: tintFor(tile.biome, region),
    biome: tile.biome,
    worldW: TILE_W,
    worldH: TILE_H,
    imageWalk: true,
    dark: false,
    spawn: { x: 765, y: 300, facing: 'up' },
    bounds: { x1: 0, y1: 0, x2: TILE_W, y2: TILE_H },
    extraWalk: TILE_EXTRA,
    blocked: TILE_BLOCKED,
    blockedCircles: TILE_CIRCLES,
    npcs: [],
    hotspots,
    fires: [],
    lanterns: [],
  };
  if (tile.id === 'L4-5') {
    map.portal = { x: 650, y: 520, dark: false };
    map.mageSpot = { x: 760, y: 575, radius: 58 };
  } else if (tile.id === 'D4-5') {
    map.portal = { x: 650, y: 520, dark: true };
  }
  // Navi built giant instances (v2 zip + later JSONs): wire name, grid collision,
  // grid exits, NPC event, quest, chest and encounter tables onto the 48x36 engine tile.
  const inst = ALL_INSTANCES[tile.id];
  if (inst) {
    const draftName = String(inst.name_draft || '').replace(/\s*\([^)]*placeholder[^)]*\)\s*$/i, '').replace(/\s*\(draft[^)]*\)\s*$/i, '').trim();
    const prefix = dark && !/^(shadow|dark|bloodfall)/i.test(draftName) ? 'Shadow ' : '';
    map.name = prefix + draftName;
    const g = buildInstanceGrid(inst);
    map.gridWalk = g;
    map.imageWalk = false;
    map.extraWalk = [];
    map.blocked = [];
    map.blockedCircles = [];
    map.exitDefs = {};
    map.exitCells = {};
    for (const [dir, ex] of Object.entries(inst.exits || {})) {
      if (!ex || !Array.isArray(ex.at)) continue;
      const at = [ex.at[0] + g.padX, ex.at[1] + g.padY];
      map.exitDefs[dir] = { ...ex, rawAt: ex.at, at };
      const deltas = dir === 'north' || dir === 'south' ? [[-1, 0], [0, 0], [1, 0]] : [[0, -1], [0, 0], [0, 1]];
      for (const [dc, dr] of deltas) {
        const cc = at[0] + dc;
        const rr = at[1] + dr;
        if (cc < 0 || rr < 0 || cc >= g.cols || rr >= g.rows) continue;
        if (g.solid[rr * g.cols + cc]) continue;
        map.exitCells[cc + ',' + rr] = dir;
      }
    }
    const sp = findPassableNear(g, Math.floor(g.cols / 2), Math.floor(g.rows / 2));
    map.spawn = { x: (sp.c + 0.5) * g.tile, y: (sp.r + 0.5) * g.tile, facing: 'up' };
    map.instance = {
      id: inst.id,
      seed: inst.seed,
      gridSize: inst.size_subtiles,
      gridStored: true,
      gridApplied: true,
      gridPad: [g.padX, g.padY],
      gridCells: [g.cols, g.rows],
      exits: inst.exits,
      doors: inst.doors || [],
      quest: inst.quest || null,
      chest: inst.chest || null,
      encounters: inst.encounters || null,
      npcEvent: inst.npc_event || null,
      qa: inst.qa_bfs_reachable || null,
      gridSource: inst.id === 'L4-10' || inst.id === 'D4-10' ? 'rebuilt from Navi layout message (pending JSON)' : 'Navi v2 instance JSON',
    };
    // Put the generic tile POI prompt on walkable grid ground near the map spawn.
    for (const hs of map.hotspots) {
      if (hs.kind === 'poi') { hs.x = map.spawn.x; hs.y = map.spawn.y; }
    }
    // Grid chest hotspot: solid cell, interact from an adjacent walkable cell.
    if (inst.chest && Array.isArray(inst.chest.at)) {
      const cx = (inst.chest.at[0] + g.padX + 0.5) * g.tile;
      const cy = (inst.chest.at[1] + g.padY + 0.5) * g.tile;
      map.hotspots.push({ id: 'chest', kind: 'chest', label: 'Inspect chest', x: cx, y: cy, radius: 44, chest: inst.chest });
    }
    // NPC placement follows Navi npc_event.at grid cell (centred/padded).
    const instNpcs = {
      'L4-9': { id: 'herbalist-apprentice', name: 'Sorrelwood Herbalist Apprentice', facing: 'down', sprite: 'herbalist' },
      'D4-9': { id: 'cursed-herbalist', name: 'Cursed Sorrelwood Herbalist', facing: 'down', sprite: 'herbalist' },
      'D4-8': { id: 'cursed-brewer', name: 'Cursed Honeywharf Brewer', facing: 'down', sprite: 'cook' },
      'L4-10': { id: 'teahouse-apprentice', name: "Cobblebrook Teahouse Keeper's Apprentice", facing: 'down', sprite: 'wren' },
      'D4-10': { id: 'teahouse-shade', name: 'Teahouse Apprentice Shade', facing: 'down', sprite: 'wren' },
      'L4-11': { id: 'sunmill-miller', name: 'Sunmill Miller', facing: 'down', sprite: 'cook' },
      'D4-11': { id: 'bloodmill-miller-shade', name: 'Bloodmill Miller Shade', facing: 'down', sprite: 'cook' },
      'L4-12': { id: 'thistlemoor-shepherd-guide', name: 'Thistlemoor Shepherd Guide', facing: 'down', sprite: 'stablehand' },
      'D4-12': { id: 'gravewool-shepherd-shade', name: 'Gravewool Shepherd Shade', facing: 'down', sprite: 'stablehand' },
    };
    if (instNpcs[tile.id]) {
      const npc = { ...instNpcs[tile.id] };
      const cell = inst.npc_event && Array.isArray(inst.npc_event.at) ? inst.npc_event.at : null;
      if (cell) {
        const cc = cell[0] + g.padX;
        const rr = cell[1] + g.padY;
        // 'N' marks Navi's owner-occupied NPC cell: place the NPC there, not nearby.
        const placed = g.solid[rr * g.cols + cc] && g.grid[rr]?.[cc] !== 'N'
          ? findPassableNear(g, cc, rr, 4)
          : { c: cc, r: rr };
        npc.x = (placed.c + 0.5) * g.tile;
        npc.y = (placed.r + 0.5) * g.tile;
      } else {
        npc.x = map.spawn.x;
        npc.y = map.spawn.y;
      }
      map.npcs = [npc];
    }
  }
  // DRAFT Navi report #7 fixes for tile maps.
  if (tile.id === 'L4-8') {
    // The shared forest-instance painting has a painted campfire and villager figures at the
    // bottom-right. The old Dungeon 42 POI hotspot sat on top of them (1090,900). Move the
    // placeholder POI to the rocky cliff at the top-right, away from the painted camp.
    for (const hs of map.hotspots) {
      if (hs.kind === 'poi') { hs.x = 1040; hs.y = 235; hs.radius = 40; }
    }
    // Walking north from L4-8 now goes straight to L4-6 Forest Path (then north to L4-5 Mage
    // Ambush Clearing) instead of bouncing back into the camp, so the mage clearing is reachable.
    map.tile = {
      ...tile,
      connections: (tile.connections || []).map((c) => (c.dir === 'north' ? { ...c, to: 'L4-6' } : c)),
    };
  }
  // One display name per map: cleaned instance name if the tile has an instance, curated
  // name for hand-built tiles, cleaned POI name otherwise. POI prompt and World Map read it.
  map.name = cleanPlaceName(map.name);
  if (!map.instance && PLACE_NAMES[tile.id]) map.name = PLACE_NAMES[tile.id];
  for (const hs of map.hotspots) {
    if (hs.kind === 'poi') hs.label = map.name;
  }
  // Guaranteed first main-world encounter outside the camp: tall-grass / forest path tiles
  // trigger the existing Hollow Husk battle once (Navi report #7: zero battles in the forest).
  const encBiomes = new Set(['deep_forest', 'path', 'forest', 'plains', 'forest_clearing', 'snow', 'mountain']);
  if (!map.gridWalk && tile.id !== 'L4-7' && encBiomes.has(tile.biome) && !map.encounter) {
    map.encounter = { x: 765, y: 470, radius: 46, enemy: 'hollow-husk', flag: 'husk_first_battle_done' };
  }
  // DRAFT pass 19 (F4/F14/F37): one dark-world encounter per map D4-6..D4-12. D4-12 is the
  // Rift Chimera boss. Grid maps trigger a few tiles south of the north entry so the spot sits
  // on the walked path; hand-built dark tiles use the standard path spot.
  const darkEnc = DARK_ENCOUNTERS[tile.id];
  if (darkEnc) {
    if (map.gridWalk) {
      const g = map.gridWalk;
      const ex = inst && inst.exits && inst.exits.north && Array.isArray(inst.exits.north.at) ? inst.exits.north.at : null;
      const spot = ex
        ? findPassableNear(g, ex[0] + g.padX, ex[1] + g.padY + 3, 10)
        : findPassableNear(g, Math.floor(g.cols / 2), Math.floor(g.rows / 2), 24);
      map.encounter = {
        id: `${tile.id}-enc`, x: (spot.c + 0.5) * g.tile, y: (spot.r + 0.5) * g.tile, radius: 34,
        enemy: darkEnc.enemy, flag: darkEnc.flag, winFlag: darkEnc.winFlag || null, stay: true,
      };
    } else {
      map.encounter = {
        id: `${tile.id}-enc`, x: 765, y: 470, radius: 46,
        enemy: darkEnc.enemy, flag: darkEnc.flag, winFlag: darkEnc.winFlag || null, stay: true,
      };
    }
  }
  return map;
}

// Append the row 10-12 chain tiles (L4-10..L4-12, D4-10..D4-12) and link
// each pair north<->south along column x=4. West/east neighbours are not in
// WORLD100 yet, so those edge exits wait for future tiles.
const EXTRA_TILE_CHAINS = [
  { list: 'light_tiles', from: 'L4-9', ids: ['L4-10', 'L4-11', 'L4-12'], biome: 'deep_forest' },
  { list: 'dark_tiles', from: 'D4-9', ids: ['D4-10', 'D4-11', 'D4-12'], biome: 'shadow_deep_forest' },
];
for (const chain of EXTRA_TILE_CHAINS) {
  const arr = WORLD100[chain.list];
  const addConn = (fromId, dir, toId) => {
    const tile = arr.find((t) => t.id === fromId);
    if (!tile) return;
    if (!Array.isArray(tile.connections)) tile.connections = [];
    if (!tile.connections.some((c) => c.dir === dir && c.to === toId)) tile.connections.push({ dir, to: toId });
  };
  let prev = chain.from;
  chain.ids.forEach((id, i) => {
    let tile = arr.find((t) => t.id === id);
    if (!tile) {
      tile = { id, x: 4, y: 10 + i, biome: chain.biome, poi: null, connections: [] };
      arr.push(tile);
    }
    addConn(prev, 'south', id);
    addConn(id, 'north', prev);
    prev = id;
  });
}

const TILE_MAPS = {};
for (const t of WORLD100.light_tiles) {
  if (t.id !== 'L4-7') TILE_MAPS[t.id] = makeTileMap(t, 'light');
}
for (const t of WORLD100.dark_tiles) TILE_MAPS[t.id] = makeTileMap(t, 'dark');

export function tileIdForMap(mapId) {
  if (mapId === 'encampment' || mapId === 'elder-tent') return 'L4-7';
  return TILE_MAPS[mapId] ? mapId : null;
}

export function worldCells(state) {
  const tid = tileIdForMap(state.map) || 'L4-7';
  const region = tid.startsWith('D') ? 'dark' : 'light';
  const list = [...(region === 'dark' ? WORLD100.dark_tiles : WORLD100.light_tiles)].sort((a, b) => a.y - b.y || a.x - b.x);
  const disc = state.discovered || {};
  return {
    region,
    tiles: list.map((t) => ({
      id: t.id,
      x: t.x,
      y: t.y,
      biome: biomeLabel(t.biome),
      biomeKey: biomeBase(t.biome),
      poi: t.poi ? { type: t.poi.type.replace(/^shadow_/, ''), name: TILE_MAPS[t.id]?.name || cleanPlaceName(t.poi.name) } : null,
      current: t.id === tid,
      discovered: !!disc[t.id],
    })),
  };
}

export const MAPS = {
  ...TILE_MAPS,
  encampment: MAP_ENCAMPMENT,
  'elder-tent': MAP_ELDER_TENT,
};

// Nested instance tree (draft, world-v3 plan): re-parents the legacy WORLD100
// draft tiles and maps into world > continent > region > place > building.
export const NESTED_WORLD = buildNestedWorld({
  lightTiles: WORLD100.light_tiles,
  darkTiles: WORLD100.dark_tiles,
  instances: ALL_INSTANCES,
  maps: MAPS,
});

// Short one-liners for map NPCs that have no quest handler.
export const NPC_PLACEHOLDER_LINES = {
  hunter: 'Keep to the paths after dark. The husks get bold near the old road.',
  herbalist: "These beds were Wren's father's. She's kept them alive ever since.",
  scout: 'Cold spring water runs by the east bridge. Best water in the camp.',
  tatl: 'Hey! Keep up, hero. The mage clearing is north of camp — and it feels wrong.',
  tael: '...The portal hums. I can hear it from here.',
  default: 'They nod, and turn back to their work.',
};

// Curated two-line dialogue for v2 instance NPCs (replaces raw draft event notes).
// Directions match tile.connections (north/south) for each instance tile.
export const INSTANCE_NPC_TEXT = {
  'L4-9': ['The river bridge is east. Mind the moss on the stones.', 'North to Southwood Path, south to Cobblebrook. Follow the dirt road.'],
  'L4-10': ['Tea is steeping. Sit a moment, traveler.', 'Sorrelwood Bridge is north. The Sunmill road runs south.'],
  'L4-11': ['The mill turns slow this season. Sunmill folk make do.', 'Cobblebrook lies north, up the road. Thistlemoor is south.'],
  'L4-12': ['Keep to the ridge path. The moors hide their footing.', 'The Sunmill road leads north, down off the ridge.'],
  'D4-8': ["The barrel's been empty for years. Still, I stir it. Old habit.", 'Mind the hives south of the ruins.'],
  'D4-9': ['The herbs here grow in the dark. They remember what the light forgot.', 'The Dark South Forest lies north. The road south leads to the ruined tea house.'],
  'D4-10': ['The tea is cold and the cups are dust. Welcome, all the same.', 'The ruined bridge is north. Bloodmill Road runs south.'],
  'D4-11': ['The mill wheel turns on nothing. It still groans.', 'The tea house lies north. Shades walk the road south to Gravewool.'],
  'D4-12': ['The flock here wears old wool and older sorrow.', 'Bloodmill Road leads north. Do not follow the bells.'],
};

export const HOTSPOT_HINTS = {
  'south-gate': 'To the outskirts',
  'elder-tent-door': 'Enter the elder tent',
  'south-path': 'To the old forest road',
  'deep-forest': 'Into the deep forest',
  'north-gate': 'Back to the encampment',
  'stable-door': 'Enter the stable',
  'smith-door': 'Enter the blacksmith',
  'inn-door': 'Enter the inn',
  'exit-blacksmith': 'Leave the blacksmith',
  'exit-inn': 'Leave the inn',
  'exit-stable': 'Leave the stable',
  'camp-gate': 'Enter the Forest Encampment',
  'portal-light': 'Enter the dark portal',
  'portal-dark': 'Return to the light world',
};

export const FACE_ROW = { down: 0, up: 1, left: 2, right: 3 };

// DRAFT Hour 10 (F67): short save summary for the title screen's Continue shortcut.
export function saveSummary(state, savedAt, now = Date.now()) {
  const s = normalizeState(state || {});
  const map = MAPS[s.map] || MAPS.encampment || {};
  const objective = objectiveFor(s);
  const ago = Math.max(0, now - (Number(savedAt) || now));
  const mins = Math.floor(ago / 60000);
  const when =
    mins < 1 ? 'just now' : mins < 60 ? `${mins} min ago` : mins < 1440 ? `${Math.floor(mins / 60)} h ago` : `${Math.floor(mins / 1440)} d ago`;
  // Long story map names carry a list after " — " (e.g. "Dark South Forest — Blood River & Ruined Meadery");
  // the title line keeps the short name only.
  const fullPlace = String(map.name || 'Forest Encampment');
  const place = fullPlace.split(' — ')[0].trim() || fullPlace;
  return { place, level: s.level || 1, objective: objective.title || '', when };
}

export function saveSummaryLine(summary) {
  if (!summary) return '';
  let line = `Lv ${summary.level} · ${summary.place}`;
  if (summary.objective) line += ` — ${summary.objective}`;
  if (summary.when) line += ` · saved ${summary.when}`;
  return line;
}
