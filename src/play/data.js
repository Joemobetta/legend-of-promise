// Legend of Promise — first playable slice data.
// Art from Navi (LOP Standard drafts); text from Navi's 20:47 UTC text pack.
// Engine: Solara (src/play/engine), adapted for Legend of Promise.

export const TITLE_ID = 'legend-of-promise';
export const WORLD_W = 1920;
export const WORLD_H = 1280;
export const SAVE_KEY = 'legend-of-promise.save.v1';
export const SETTINGS_KEY = 'legend-of-promise.settings.v1';

export const ART = {
  title: '/assets/play/title.webp',
  encampment: '/assets/play/encampment.webp',
  elderTent: '/assets/play/elder-tent.png',
  fallowmere: '/assets/play/fallowmere.webp',
  outskirts: '/assets/play/outskirts.webp',
  blacksmith: '/assets/play/blacksmith.webp',
  inn: '/assets/play/inn.webp',
  stable: '/assets/play/stable.webp',
  heroDown: '/assets/play/hero-walk-legs.png',
  heroUp: '/assets/play/hero-up.png',
  companion: '/assets/play/companion.png',
  heroBattle: '/assets/play/hero-battle.png',
  compBattle: '/assets/play/companion-battle.png',
  huskBattle: '/assets/play/husk-battle.png',
  battleBackdrop: '/assets/play/battle-backdrop.webp',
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
    'Beyond the stream, something in the woods has started to stir.',
  ],
  granOpening: [
    'There you are. Smell that? Seed-loaf, still warm.',
    "Take it to Wren before it cools. She's been at that tree since dawn.",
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
    'Tobin saves oven ash. And ask Elder Maud why gardens… slip.',
  ],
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
  objectiveLoaf: 'Meet the Elder of the forest camp.',
  objectiveLoafHint: 'The Elder waits by the big tent north of the promise-tree.',
  promiseTitle: "Promise #001 — Help Wren's garden bloom before the festival.",
  promiseSub: 'Spring water, oven ash, and an answer from Elder Maud.',
  promiseKeptTitle: 'Promise #001 — Kept.',
  plazaHint: 'Fallowmere',
  options: ['Music', 'Sound', 'Text Speed', 'Screen Shake', 'Controls', 'Back'],
};

export const ITEMS = {
  'warm-seed-loaf': { name: 'Warm Seed-loaf', desc: "Still warm from Gran's oven." },
  'spring-water': { name: 'Spring Water', desc: "Cold spring water for Wren's garden." },
  'oven-ash': { name: 'Oven Ash', desc: "Saved from Tobin's oven." },
  'dry-husk': { name: 'Dry Husk', desc: 'A hollow husk from the forest edge.' },
  'healing-herb': { name: 'Healing Herb', desc: 'Restores 20 HP.' },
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
    flags: {
      opening_done: false,
      promise_001_started: false,
      got_spring_water: false,
      got_oven_ash: false,
      asked_maud: false,
      husk_first_battle_done: false,
      promise_001_done: false,
    },
  };
}

// Make older or partial saves safe to load.
export function normalizeState(raw) {
  const base = createState();
  if (!raw || typeof raw !== 'object') return base;
  const s = { ...base, ...raw };
  s.flags = { ...base.flags, ...(raw.flags || {}) };
  s.companion = { ...base.companion, ...(raw.companion || {}) };
  s.items = Array.isArray(raw.items) ? raw.items.filter((i) => i && ITEMS[i.id]) : base.items;
  if (!MAPS[s.map]) {
    s.map = base.map;
    s.x = base.x;
    s.y = base.y;
    s.facing = base.facing;
  }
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

export function objectiveFor(state) {
  const f = state.flags;
  if (!f.opening_done) {
    return {
      eyebrow: 'FALLOWMERE',
      title: 'A quiet morning in the village.',
      sub: '',
      done: false,
      checklist: [],
    };
  }
  if (f.promise_001_done) {
    return {
      eyebrow: 'PROMISE #001',
      title: TEXT.promiseTitle,
      sub: '',
      done: true,
      checklist: [],
    };
  }
  if (f.promise_001_started) {
    return {
      eyebrow: 'PROMISE #001',
      title: TEXT.promiseTitle,
      sub: TEXT.promiseSub,
      done: false,
      checklist: [
        { label: 'Spring water', done: f.got_spring_water },
        { label: 'Oven ash', done: f.got_oven_ash },
        { label: 'An answer from Elder Maud', done: f.asked_maud },
      ],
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
  if (f.promise_001_done) {
    list.push({ id: 'p1', title: 'Promise #001', text: "Help Wren's garden bloom before the festival.", status: 'Kept' });
  } else if (f.promise_001_started) {
    list.push({
      id: 'p1',
      title: 'Promise #001',
      text: "Help Wren's garden bloom before the festival.",
      status: 'Active',
      checklist: objectiveFor(state).checklist,
    });
  } else if (f.opening_done) {
    list.push({ id: 'p1', title: 'Current task', text: TEXT.objectiveLoaf, status: 'Active' });
  } else {
    list.push({ id: 'p1', title: 'Forest Encampment', text: 'A quiet morning in the camp.', status: 'Starting' });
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
    { x: 700, y: 15, w: 530, h: 288 }, // elder tent
    { x: 240, y: 232, w: 245, h: 170 }, // top-left hut
    { x: 500, y: 302, w: 245, h: 150 }, // mid-left tent
    { x: 122, y: 458, w: 290, h: 150 }, // far-left tent
    { x: 84, y: 648, w: 256, h: 180 }, // bottom-left hut
    { x: 1152, y: 432, w: 185, h: 150 }, // right tent
    { x: 1362, y: 392, w: 205, h: 170 }, // right-top hut
    { x: 838, y: 722, w: 72, h: 48 }, // campfire bench (left)
    { x: 1024, y: 718, w: 74, h: 48 }, // campfire bench (right)
    { x: 1585, y: 0, w: 240, h: 782 }, // stream north of bridge
    { x: 1290, y: 870, w: 530, h: 260 }, // stream south of bridge
    { x: 1155, y: 660, w: 195, h: 34 }, // training clearing fence
    { x: 1435, y: 680, w: 95, h: 75 }, // weapon rack
    { x: 1350, y: 832, w: 95, h: 50 }, // logs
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
    { x: 572, y: 655, r: 66 }, // well
    { x: 1310, y: 705, r: 28 }, // training dummy
    { x: 1348, y: 778, r: 30 }, // training dummy
    { x: 1268, y: 812, r: 28 }, // stump
    { x: 1478, y: 812, r: 26 }, // stump
    { x: 470, y: 938, r: 20 }, // garden planter
  ],
  npcs: [
    { id: 'elder', name: 'Elder', x: 1040, y: 395, facing: 'down', sprite: 'elder' },
    { id: 'cook', name: 'Cook', x: 1125, y: 730, facing: 'left', sprite: 'cook' },
    { id: 'hunter', name: 'Hunter', x: 1435, y: 635, facing: 'down', sprite: 'hunter' },
    { id: 'herbalist', name: 'Herbalist', x: 430, y: 980, facing: 'right', sprite: 'herbalist' },
    { id: 'scout', name: 'Scout', x: 1540, y: 845, facing: 'left', sprite: 'scout' },
  ],
  hotspots: [
    {
      id: 'elder-tent-door',
      kind: 'door',
      label: 'Enter the elder tent',
      x: 975,
      y: 330,
      radius: 54,
      to: 'elder-tent',
      spawn: { x: 960, y: 1010, facing: 'up' },
      outside: { x: 975, y: 360, facing: 'down' },
      doorArt: { x: 975, y: 282 },
    },
    {
      id: 'south-path',
      kind: 'exit',
      label: 'To the old forest road',
      x: 950,
      y: 1250,
      radius: 56,
      to: 'outskirts',
      toX: 965,
      toY: 178,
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
      to: 'outskirts',
      toX: 1220,
      toY: 406,
      toFacing: 'down',
      autoExit: { x1: 1868, y1: 750, x2: 1920, y2: 850 },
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
  spawn: { x: 960, y: 1010, facing: 'up' },
  bounds: { x1: 250, y1: 535, x2: 1670, y2: 1130 },
  extraWalk: [],
  blocked: [
    { x: 180, y: 600, w: 395, h: 360 }, // bed and chest
    { x: 1375, y: 600, w: 390, h: 390 }, // map table and scrolls
  ],
  npcs: [],
  hotspots: [
    {
      id: 'exit-elder-tent',
      kind: 'exit',
      label: 'Leave the elder tent',
      x: 960,
      y: 1080,
      radius: 58,
      to: 'encampment',
      toX: 975,
      toY: 360,
      toFacing: 'down',
      closeDoor: { x: 975, y: 282 },
      useDoor: 'elder-tent-door',
    },
  ],
  fires: [],
  lanterns: [
    { x: 490, y: 470, size: 34, offset: 0 },
    { x: 1440, y: 470, size: 34, offset: 70 },
  ],
};

const MAP_FALLOWMERE = {
  id: 'fallowmere',
  name: 'Fallowmere',
  image: 'fallowmere',
  spawn: { x: 860, y: 600, facing: 'left' },
  bounds: { x1: 150, y1: 150, x2: 1890, y2: 1130 },
  extraWalk: [{ x1: 885, y1: 1070, x2: 995, y2: 1280 }],
  blocked: [
    { x: 780, y: 0, w: 1140, h: 350 }, // shrine hill, promise-tree, pond and top-right woods
    { x: 100, y: 140, w: 140, h: 200 }, // upper-left house
    { x: 485, y: 220, w: 225, h: 160 }, // top-left farmhouse and crops
    { x: 330, y: 295, w: 165, h: 140 }, // house C
    { x: 95, y: 425, w: 130, h: 170 }, // far-left house
    { x: 340, y: 495, w: 235, h: 245 }, // bakehouse and oven
    { x: 548, y: 385, w: 207, h: 227 }, // upper fields
    { x: 620, y: 655, w: 325, h: 310 }, // lower-left fields
    { x: 985, y: 655, w: 345, h: 310 }, // lower-right fields
    { x: 900, y: 450, w: 90, h: 100 }, // well
    { x: 1225, y: 280, w: 280, h: 160 }, // big right house
    { x: 1130, y: 330, w: 80, h: 165 }, // merchant table
    { x: 1365, y: 370, w: 175, h: 200 }, // watermill
    { x: 1340, y: 560, w: 200, h: 305 }, // upper river bank
    { x: 1340, y: 910, w: 200, h: 190 }, // lower river bank
    { x: 150, y: 775, w: 300, h: 360 }, // pink orchard
    { x: 120, y: 1035, w: 210, h: 225 }, // graveyard
    { x: 605, y: 990, w: 315, h: 75 }, // market stalls (left)
    { x: 975, y: 990, w: 310, h: 75 }, // market stalls (right)
    { x: 565, y: 1140, w: 320, h: 90 }, // south wall (left)
    { x: 995, y: 1140, w: 340, h: 90 }, // south wall (right)
    { x: 1650, y: 285, w: 190, h: 150 }, // right-top house
    { x: 1630, y: 525, w: 195, h: 175 }, // right-mid house
    { x: 1710, y: 780, w: 180, h: 170 }, // right-lower house
    { x: 1550, y: 835, w: 165, h: 150 }, // right garden plot
    { x: 1550, y: 985, w: 185, h: 145 }, // right orchard
  ],
  npcs: [
    { id: 'gran', name: 'Gran', x: 800, y: 590, facing: 'right', sprite: 'gran' },
    { id: 'wren', name: 'Wren', x: 1080, y: 378, facing: 'up', sprite: 'wren' },
    { id: 'maud', name: 'Elder Maud', x: 955, y: 408, facing: 'down', sprite: 'maud' },
    { id: 'tobin', name: 'Tobin', x: 600, y: 700, facing: 'left', sprite: 'tobin' },
    { id: 'pip', name: 'Pip', x: 947, y: 1010, facing: 'down', sprite: 'pip' },
  ],
  hotspots: [
    { id: 'spring', kind: 'spring', label: 'Spring', x: 1015, y: 365, radius: 48 },
    {
      id: 'south-gate',
      kind: 'exit',
      label: 'To the outskirts',
      x: 940,
      y: 1160,
      radius: 62,
      to: 'outskirts',
      toX: 965,
      toY: 178,
      toFacing: 'down',
      autoExit: { x1: 885, y1: 1163, x2: 995, y2: 1280 },
    },
  ],
  fires: [{ x: 510, y: 605, size: 84, period: 140 }],
  lanterns: [
    { x: 840, y: 392, size: 30, offset: 0 },
    { x: 1066, y: 392, size: 30, offset: 70 },
    { x: 730, y: 640, size: 28, offset: 40 },
    { x: 990, y: 982, size: 28, offset: 110 },
    { x: 940, y: 1158, size: 30, offset: 30 },
    { x: 1250, y: 448, size: 28, offset: 90 },
  ],
  battleBackdrop: null,
};

const MAP_OUTSKIRTS = {
  id: 'outskirts',
  name: 'Fallowmere Outskirts',
  image: 'outskirts',
  spawn: { x: 965, y: 178, facing: 'down' },
  bounds: { x1: 160, y1: 135, x2: 1860, y2: 1015 },
  extraWalk: [
    { x1: 920, y1: 60, x2: 1010, y2: 200 },
    { x1: 350, y1: 960, x2: 645, y2: 1048 },
    { x1: 925, y1: 985, x2: 1085, y2: 1105 },
    { x1: 930, y1: 1065, x2: 1070, y2: 1195 },
    { x1: 895, y1: 1150, x2: 1015, y2: 1280 },
  ],
  blocked: [
    { x: 575, y: 175, w: 235, h: 155 }, // stable
    { x: 270, y: 260, w: 140, h: 140 }, // upper-left house
    { x: 175, y: 410, w: 165, h: 115 }, // left shed
    { x: 180, y: 650, w: 170, h: 180 }, // left-lower building
    { x: 1065, y: 180, w: 300, h: 170 }, // blacksmith
    { x: 395, y: 825, w: 225, h: 165 }, // inn
    { x: 1540, y: 400, w: 195, h: 185 }, // right-top house
    { x: 1640, y: 660, w: 165, h: 180 }, // right-mid house
    { x: 1558, y: 648, w: 58, h: 58 }, // right well
    { x: 1390, y: 870, w: 185, h: 135 }, // right-lower house
    { x: 395, y: 450, w: 505, h: 150 }, // left fields (top)
    { x: 395, y: 625, w: 505, h: 160 }, // left fields (bottom)
    { x: 985, y: 450, w: 455, h: 150 }, // right fields (top)
    { x: 985, y: 625, w: 455, h: 160 }, // right fields (bottom)
    { x: 1460, y: 625, w: 110, h: 160 }, // far-right field
    { x: 1450, y: 470, w: 120, h: 145 }, // right garden
    { x: 1195, y: 825, w: 175, h: 170 }, // lower-right garden plots
  ],
  npcs: [],
  hotspots: [
    {
      id: 'north-gate',
      kind: 'exit',
      label: 'Back to the encampment',
      x: 965,
      y: 140,
      radius: 58,
      to: 'encampment',
      toX: 950,
      toY: 1160,
      toFacing: 'up',
      autoExit: { x1: 925, y1: 60, x2: 1005, y2: 142 },
    },
    {
      id: 'stable-door',
      kind: 'door',
      label: 'Enter the stable',
      x: 675,
      y: 352,
      radius: 52,
      to: 'stable',
      spawn: { x: 955, y: 900, facing: 'up' },
      outside: { x: 675, y: 382, facing: 'down' },
      doorArt: { x: 675, y: 312 },
    },
    {
      id: 'smith-door',
      kind: 'door',
      label: 'Enter the blacksmith',
      x: 1220,
      y: 372,
      radius: 52,
      to: 'blacksmith',
      spawn: { x: 950, y: 880, facing: 'up' },
      outside: { x: 1220, y: 402, facing: 'down' },
      doorArt: { x: 1220, y: 338 },
    },
    {
      id: 'inn-door',
      kind: 'door',
      label: 'Enter the inn',
      x: 455,
      y: 1002,
      radius: 52,
      to: 'inn',
      spawn: { x: 950, y: 830, facing: 'up' },
      outside: { x: 455, y: 1020, facing: 'down' },
      doorArt: { x: 455, y: 985 },
    },
  ],
  fires: [
    { x: 1300, y: 284, size: 82, period: 140 },
    { x: 522, y: 922, size: 74, period: 150 },
  ],
  lanterns: [
    { x: 890, y: 140, size: 28, offset: 0 },
    { x: 1042, y: 140, size: 28, offset: 80 },
    { x: 765, y: 338, size: 28, offset: 50 },
    { x: 1320, y: 364, size: 28, offset: 120 },
    { x: 560, y: 1004, size: 28, offset: 30 },
  ],
  encounter: { x: 1010, y: 1102, radius: 56 },
  battleBackdrop: { image: 'outskirts', sx: 20, sy: 800, sw: 900, sh: 480 },
};

const MAP_BLACKSMITH = {
  id: 'blacksmith',
  name: 'Blacksmith',
  image: 'blacksmith',
  kind: 'interior',
  spawn: { x: 950, y: 880, facing: 'up' },
  bounds: { x1: 300, y1: 45, x2: 1528, y2: 962 },
  extraWalk: [],
  blocked: [
    { x: 295, y: 35, w: 545, h: 290 }, // bedroom, shelves and table
    { x: 840, y: 35, w: 700, h: 170 }, // top wall
    { x: 900, y: 205, w: 630, h: 185 }, // armour racks and top workbench
    { x: 1340, y: 390, w: 195, h: 420 }, // forge
    { x: 1080, y: 430, w: 260, h: 240 }, // anvil and tools
    { x: 295, y: 325, w: 130, h: 290 }, // left weapon racks
    { x: 295, y: 615, w: 365, h: 180 }, // counter and shelves
    { x: 295, y: 795, w: 190, h: 170 }, // barrels
    { x: 525, y: 825, w: 125, h: 130 }, // weapon rack
    { x: 770, y: 545, w: 140, h: 200 }, // crates and sacks
    { x: 665, y: 785, w: 95, h: 90 }, // stool and display
  ],
  npcs: [{ id: 'sella', name: 'Sella', x: 1010, y: 756, facing: 'down', sprite: 'sella' }],
  hotspots: [
    {
      id: 'exit-blacksmith',
      kind: 'exit',
      label: 'Leave the blacksmith',
      x: 950,
      y: 950,
      radius: 54,
      to: 'outskirts',
      toX: 1220,
      toY: 406,
      toFacing: 'down',
      closeDoor: { x: 1220, y: 338 },
      useDoor: 'smith-door',
    },
  ],
  fires: [{ x: 1452, y: 536, size: 124, period: 140 }],
  lanterns: [
    { x: 1120, y: 404, size: 38, offset: 60 },
    { x: 760, y: 460, size: 34, offset: 0 },
  ],
};

const MAP_INN = {
  id: 'inn',
  name: 'The Roadside Inn',
  image: 'inn',
  kind: 'interior',
  spawn: { x: 950, y: 830, facing: 'up' },
  bounds: { x1: 190, y1: 110, x2: 1720, y2: 925 },
  extraWalk: [{ x1: 820, y1: 860, x2: 1075, y2: 1060 }],
  blocked: [
    { x: 190, y: 105, w: 610, h: 270 }, // counter and shelves
    { x: 815, y: 105, w: 300, h: 240 }, // beds
    { x: 1315, y: 105, w: 315, h: 375 }, // staircase
    { x: 1240, y: 490, w: 360, h: 350 }, // fireplace
    { x: 1600, y: 480, w: 120, h: 440 }, // right wall
    { x: 190, y: 610, w: 170, h: 320 }, // barrels and crates
    { x: 450, y: 470, w: 130, h: 120 }, // table 1
    { x: 620, y: 470, w: 130, h: 120 }, // table 2
    { x: 520, y: 690, w: 140, h: 130 }, // table 3
  ],
  npcs: [
    { id: 'innkeeper', name: 'Innkeeper', x: 440, y: 398, facing: 'down', sprite: 'innkeeper' },
    { id: 'guest1', name: 'Guest', x: 700, y: 620, facing: 'up', sprite: 'guest1' },
    { id: 'guest2', name: 'Guest', x: 1200, y: 660, facing: 'right', sprite: 'guest2' },
  ],
  hotspots: [
    {
      id: 'exit-inn',
      kind: 'exit',
      label: 'Leave the inn',
      x: 950,
      y: 1025,
      radius: 58,
      to: 'outskirts',
      toX: 455,
      toY: 1018,
      toFacing: 'down',
      closeDoor: { x: 455, y: 985 },
      useDoor: 'inn-door',
    },
  ],
  fires: [{ x: 1420, y: 690, size: 128, period: 140 }],
  lanterns: [
    { x: 300, y: 480, size: 36, offset: 0 },
    { x: 780, y: 448, size: 34, offset: 80 },
    { x: 1180, y: 470, size: 34, offset: 140 },
  ],
};

const MAP_STABLE = {
  id: 'stable',
  name: 'Roadside Stable',
  image: 'stable',
  kind: 'interior',
  spawn: { x: 955, y: 900, facing: 'up' },
  bounds: { x1: 175, y1: 85, x2: 1680, y2: 985 },
  extraWalk: [{ x1: 840, y1: 900, x2: 1070, y2: 1225 }],
  blocked: [
    { x: 175, y: 85, w: 475, h: 900 }, // left stalls
    { x: 1140, y: 85, w: 540, h: 900 }, // right stalls, workbench and cot
    { x: 650, y: 85, w: 490, h: 140 }, // back wall
  ],
  npcs: [
    { id: 'stablehand', name: 'Stablehand', x: 1100, y: 392, facing: 'left', sprite: 'stablehand' },
    { id: 'groom', name: 'Groom', x: 690, y: 690, facing: 'left', sprite: 'groom' },
  ],
  hotspots: [
    {
      id: 'exit-stable',
      kind: 'exit',
      label: 'Leave the stable',
      x: 955,
      y: 1052,
      radius: 56,
      to: 'outskirts',
      toX: 675,
      toY: 386,
      toFacing: 'down',
      closeDoor: { x: 675, y: 312 },
      useDoor: 'stable-door',
    },
  ],
  fires: [],
  lanterns: [
    { x: 760, y: 420, size: 36, offset: 0 },
    { x: 1040, y: 420, size: 36, offset: 80 },
    { x: 955, y: 720, size: 36, offset: 40 },
  ],
};

export const MAPS = {
  encampment: MAP_ENCAMPMENT,
  'elder-tent': MAP_ELDER_TENT,
  fallowmere: MAP_FALLOWMERE,
  outskirts: MAP_OUTSKIRTS,
  blacksmith: MAP_BLACKSMITH,
  inn: MAP_INN,
  stable: MAP_STABLE,
};

export const NPC_PLACEHOLDER_LINES = {
  elder: '[Draft placeholder — Elder dialogue pending.]',
  cook: '[Draft placeholder — Cook dialogue pending.]',
  hunter: '[Draft placeholder — Hunter dialogue pending.]',
  herbalist: '[Draft placeholder — Herbalist dialogue pending.]',
  scout: '[Draft placeholder — Scout dialogue pending.]',
  stablehand: '[Draft placeholder — Stablehand dialogue pending.]',
  groom: '[Draft placeholder — Groom dialogue pending.]',
  innkeeper: '[Draft placeholder — Innkeeper dialogue pending.]',
  guest1: '[Draft placeholder — Guest dialogue pending.]',
  guest2: '[Draft placeholder — Guest dialogue pending.]',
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
  spring: 'Spring',
};

export const FACE_ROW = { down: 0, up: 1, left: 2, right: 3 };
