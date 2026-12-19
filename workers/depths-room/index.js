// LEGENDS DEPTHS — online server (Cloudflare companion Worker + SQLite Durable Object).
// One shared instance (room id "depths"). Server owns characters, floors, movement,
// battles, loot, XP and PvP transfers. Pages binds DEPTHS_ROOM to this Worker.
import {
  TICK_MS,
  HERO_RADIUS,
  HERO_SPEED,
  AGENT_SPEED,
  INTERACT_RANGE,
  CHALLENGE_RANGE,
  ROOM_COUNT,
  ENTRY_X,
  ENTRY_Y,
  DEPTHS_WORLD_SEED,
  PROTOCOL_VERSION,
  HEROES,
  BODIES,
  bodyList,
  applyBody,
  AGENT_ROLES,
  AGENT_ROLE_IDS,
  PROGRAM_TITLES,
  LOOT_TABLE,
  addLoot,
  DIR_VEC,
  heroList,
  makeCharacter,
  normalizeCharacter,
  publicCharacter,
  publicFloor,
  publicBattle,
  generateFloor,
  upgradeFloorWithPack,
  retuneFloorBoss,
  repairFloorReachability,
  layoutForDepth,
  LAYOUT_REV,
  tryMove,
  blockedAt,
  doorSpot,
  goodDoorSpot,
  solidRectsForRoom,
  randomWanderTarget,
  dist2D,
  createPveBattle,
  battleEnemyIds,
  createPvpBattle,
  findCombatant,
  submitBattleAction,
  allActionsSubmitted,
  chooseAutoAction,
  resolveBattleRound,
  pauseBattleTimer,
  resumeBattleTimer,
  respawnAtEntry,
  applyPveVictory,
  hatchEgg,
  applyPveDefeat,
  applyPvpVictory,
  openChest,
  descendCharacter,
  clampNum,
  clampToEffective,
  restorePp,
  effectiveMaxHp,
  effectiveMaxPp,
  MAX_WEAPON_TIER,
  PAUSE_CAP_MS,
  pauseLeftFor,
  PVP_LEVEL_GAP,
} from './game.js';

const ROOM_ID = 'depths';

const KEY = {
  meta: 'depths:meta',
  char: (id) => `depths:character:${id}`,
  agent: (id) => `depths:agent:${id}`,
  token: (hash) => `depths:token:${hash}`,
  floor: (depth) => `depths:floor:${depth}`,
  // DRAFT pass 19 (F31): each new hero gets their own copy of every floor they visit.
  heroFloor: (charId, depth) => `depths:hfloor:${charId}:${depth}`,
  program: 'depths:program',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function html(body, status = 200) {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function clean(v, max = 120) {
  return String(v ?? '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function cleanName(v) {
  return clean(v, 20).replace(/[^a-zA-Z0-9 _'.-]/g, '').trim();
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomToken() {
  const arr = new Uint8Array(24);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function newId(prefix) {
  try {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  } catch {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

function publicActor(c) {
  return {
    id: c.id,
    name: c.name,
    hero: c.hero,
    body: c.body || c.hero,
    bodyKind: c.bodyKind || 'hero',
    bodyName: c.bodyName || '',
    bodySprite: c.bodySprite || '',
    isAgent: !!c.isAgent,
    agentAccount: !!c.agentAccount,
    agentRole: c.agentRole || '',
    agentTag: c.isAgent ? 'AGENT' : '',
    level: c.level,
    element: c.element,
    x: Math.round(c.x * 10) / 10,
    y: Math.round(c.y * 10) / 10,
    facing: c.facing || 'down',
    moving: !!c.moving,
    // DRAFT pass 16b (Hour 8 review, F7): other players see the real max HP/PP (base + gear).
    hp: Math.min(effectiveMaxHp(c), Math.max(0, Math.round(c.hp))),
    maxHp: effectiveMaxHp(c),
    pp: Math.min(effectiveMaxPp(c), Math.max(0, Math.round(c.pp))),
    maxPp: effectiveMaxPp(c),
    depth: c.depth,
    roomIndex: c.roomIndex,
    exp: c.exp,
    expToNext: 60 * Math.max(1, c.level) * Math.max(1, c.level),
    gold: c.gold || 0,
    lootCount: (c.loot || []).reduce((n, i) => n + (i.qty || 1), 0),
  };
}

export class DepthsRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env || {};
    this.storage = ctx.storage;
    this._loaded = false;
    this.meta = null;
    this.characters = new Map();
    this.agents = new Map();
    this.floors = new Map();
    this.heroFloors = new Map(); // `${charId}:${depth}` -> floor copy for heroes after pass 19
    this.heroFloorLoads = new Map(); // in-flight first loads, one per `${charId}:${depth}`
    this.program = { agents: [] };
    this.online = new Map(); // charId -> { ws, input, moving, ... }
    this.battles = new Map();
    this.lockedEnemies = new Set(); // `${depth}:${enemyId}`
    this.cooldowns = new Map(); // charId -> timestamp
    this.agentAi = new Map(); // agentId -> { target, restUntil, dirty, lastSave }
    this.lastTickAt = Date.now();
    this.ctx.blockConcurrencyWhile(async () => {
      try {
        await this.load();
        await this.ensureTick();
      } catch {
        /* wake is best effort */
      }
    });
  }

  // ---------- storage ----------

  async load() {
    if (this._loaded) return;
    this.meta = (await this.storage.get(KEY.meta)) || {
      createdAt: Date.now(),
      charIds: [],
      agentIds: [],
      floors: [],
      worldSeed: DEPTHS_WORLD_SEED,
    };
    if (!Array.isArray(this.meta.charIds)) this.meta.charIds = [];
    if (!Array.isArray(this.meta.agentIds)) this.meta.agentIds = [];
    if (!Array.isArray(this.meta.floors)) this.meta.floors = [];
    for (const id of this.meta.charIds) {
      const raw = await this.storage.get(KEY.char(id));
      const c = normalizeCharacter(raw);
      if (c) this.characters.set(c.id, c);
    }
    for (const id of this.meta.agentIds) {
      const raw = await this.storage.get(KEY.agent(id));
      const c = normalizeCharacter(raw);
      if (c) {
        c.isAgent = true;
        c.agentTag = 'AGENT';
        this.agents.set(c.id, c);
      }
    }
    const program = await this.storage.get(KEY.program);
    this.program = program && typeof program === 'object' ? program : { agents: [] };
    if (!Array.isArray(this.program.agents)) this.program.agents = [];
    // DRAFT pass 19 (F31, Smokey rule): per-hero floors. Heroes that exist before this revision keep
    // their progress on the live stored shared floors; heroes created after get their own fresh copy.
    if (!this.meta.perHeroFloors) {
      for (const c of this.allCharacters()) {
        if (typeof c.legacyFloors !== 'boolean') {
          c.legacyFloors = true;
          await this.saveCharacterLike(c);
        }
      }
      this.meta.perHeroFloors = true;
      await this.saveMeta();
    }
    this._loaded = true;
  }

  async saveProgram() {
    await this.storage.put(KEY.program, this.program);
  }

  async saveMeta() {
    await this.storage.put(KEY.meta, this.meta);
  }

  async saveCharacter(c) {
    c.updatedAt = Date.now();
    await this.storage.put(KEY.char(c.id), c);
  }

  async saveAgent(c) {
    c.updatedAt = Date.now();
    c.isAgent = true;
    await this.storage.put(KEY.agent(c.id), c);
  }

  async saveCharacterLike(c) {
    if (c.isAgent) await this.saveAgent(c);
    else await this.saveCharacter(c);
  }

  async saveFloor(floor) {
    await this.storage.put(KEY.floor(floor.depth), floor);
  }

  // Bring a stored floor (shared or per-hero) up to the current layout/boss/pack rules without
  // wiping progress. Returns { floor, changed }.
  async resolveFloorRecord(d, raw) {
    const seed = this.meta.worldSeed || DEPTHS_WORLD_SEED;
    let floor = raw || null;
    let changed = false;
    const layout = layoutForDepth(d);
    if (!floor) {
      floor = generateFloor(d, seed);
      floor.createdAt = Date.now();
      changed = true;
    } else if (layout && (!floor.rooms || floor.rooms.length !== layout.rooms.length || (floor.layoutRev || 1) !== LAYOUT_REV)) {
      // DRAFT: floor data upgraded to Navi's 5-room JSON layout (or a newer revision); rebuild this floor once.
      floor = generateFloor(d, seed);
      floor.createdAt = Date.now();
      changed = true;
    } else if (upgradeFloorWithPack(floor, seed)) {
      // DRAFT PASS 5: add the live pack room to an existing depth 2 floor without wiping its progress.
      changed = true;
    }
    // DRAFT HOUR-1 FIX: repair stored floors in place (sealed doors, out-of-reach spawns, chest, ladder)
    // without wiping progress, so floors created before the repair pass unstick on the next load.
    if (repairFloorReachability(floor)) changed = true;
    // DRAFT pass 16 (Hour 8, F15): retune stored boss floors (Depth 10, 20, ...) in place, keeping progress.
    if (retuneFloorBoss(floor, seed)) changed = true;
    // DRAFT: if every monster is dead but the clear flag was lost, repair it on load (Navi report #6).
    if (floor.chest && !floor.chest.unlocked && Array.isArray(floor.enemies) && floor.enemies.length && floor.enemies.every((e) => !e.alive)) {
      floor.cleared = true;
      floor.chest.unlocked = true;
      changed = true;
    }
    return { floor, changed };
  }

  // DRAFT pass 19 (F31): getFloor(depth) is the shared live floor (audits and pre-revision heroes).
  // getFloor(depth, char) is the hero's own copy when the hero was created after the per-hero rule.
  async getFloor(depth, char = null) {
    const d = Math.max(1, Math.floor(Number(depth) || 1));
    const shared = !char || char.legacyFloors;
    if (shared) {
      let floor = this.floors.get(d);
      if (floor) return floor;
      const raw = await this.storage.get(KEY.floor(d));
      const res = await this.resolveFloorRecord(d, raw);
      if (res.changed) await this.saveFloor(res.floor);
      if (!this.meta.floors.includes(d)) {
        this.meta.floors.push(d);
        await this.saveMeta();
      }
      this.floors.set(d, res.floor);
      return res.floor;
    }
    const cacheKey = `${char.id}:${d}`;
    let floor = this.heroFloors.get(cacheKey);
    if (floor) return floor;
    // One in-flight load per hero floor, so two concurrent first calls share one floor object.
    const inflight = this.heroFloorLoads.get(cacheKey);
    if (inflight) return inflight;
    const load = (async () => {
      const raw = await this.storage.get(KEY.heroFloor(char.id, d));
      const res = await this.resolveFloorRecord(d, raw);
      if (res.changed) await this.storage.put(KEY.heroFloor(char.id, d), res.floor);
      this.heroFloors.set(cacheKey, res.floor);
      return res.floor;
    })();
    this.heroFloorLoads.set(cacheKey, load);
    try {
      return await load;
    } finally {
      this.heroFloorLoads.delete(cacheKey);
    }
  }

  // Save a mutated floor to the right owner: the hero's copy, or the shared live floor for legacy heroes.
  async saveFloorFor(floor, char) {
    if (char && !char.legacyFloors) {
      this.heroFloors.set(`${char.id}:${floor.depth}`, floor);
      await this.storage.put(KEY.heroFloor(char.id, floor.depth), floor);
      return;
    }
    this.floors.set(floor.depth, floor);
    await this.saveFloor(floor);
  }

  getCharacter(id) {
    return this.characters.get(id) || this.agents.get(id) || null;
  }

  allCharacters() {
    return [...this.characters.values(), ...this.agents.values()];
  }

  nameTaken(name) {
    const lower = String(name).toLowerCase();
    return this.allCharacters().some((c) => String(c.name).toLowerCase() === lower);
  }

  async authChar(url, request) {
    let token = clean(url.searchParams.get('token'), 200);
    if (!token) {
      const auth = request.headers.get('authorization') || '';
      token = clean(auth.replace(/^Bearer\s+/i, ''), 200);
    }
    if (!token) return null;
    const hash = await sha256Hex(token);
    const id = await this.storage.get(KEY.token(hash));
    if (!id) return null;
    return this.getCharacter(id);
  }

  agentPaused() {
    return !!(this.meta && this.meta.agentsPaused);
  }

  agentKeyOk(body) {
    const expectedKey = this.env && this.env.LOP_DEPTHS_AGENT_KEY;
    if (!expectedKey) return true;
    return clean(body && body.key, 200) === expectedKey;
  }

  isAgentOnline(agentId) {
    return this.isOnline(agentId);
  }

  onlineList() {
    const list = [];
    for (const [charId, rt] of this.online) {
      const c = this.getCharacter(charId);
      if (c && rt.ws) list.push(c);
    }
    return list;
  }

  async syncOnlineFromSockets() {
    const live = new Map();
    for (const ws of this.ctx.getWebSockets()) {
      let att = {};
      try {
        att = ws.deserializeAttachment?.() || {};
      } catch {
        att = {};
      }
      if (att.charId && !att.closing && this.getCharacter(att.charId)) live.set(att.charId, ws);
    }
    // DRAFT pass 13 follow-up (F41): the socket list is the single owner of online presence. An entry
    // with no live, non-closing socket is dropped, so a closing or replaced socket can never keep a
    // hero online (or put one back into this.online).
    for (const [charId, rt] of [...this.online]) {
      const ws = live.get(charId);
      if (ws) rt.ws = ws;
      else this.online.delete(charId);
    }
    for (const [charId, ws] of live) {
      if (!this.online.has(charId)) {
        this.online.set(charId, {
          charId,
          ws,
          input: { dir: null, moving: false },
          moving: false,
          lastMsgAt: Date.now(),
          msgWindowStart: Date.now(),
          msgCount: 0,
          lastPersistAt: 0,
          lastSentState: '',
        });
      }
    }
  }

  isOnline(charId) {
    const rt = this.online.get(charId);
    return !!(rt && rt.ws);
  }

  sendToChar(charId, payload) {
    let ws = this.online.get(charId)?.ws || null;
    if (!ws) {
      for (const w of this.ctx.getWebSockets()) {
        let att = {};
        try {
          att = w.deserializeAttachment?.() || {};
        } catch {
          att = {};
        }
        if (att.charId === charId) {
          ws = w;
          break;
        }
      }
    }
    if (!ws) return false;
    try {
      ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  sendError(charId, code, detail = null) {
    this.sendToChar(charId, { type: 'error', error: code, detail });
  }

  battleForCharacter(charId) {
    for (const b of this.battles.values()) {
      if (b.phase === 'ended') continue;
      if (b.sides.A.some((c) => c.ownerId === charId) || b.sides.B.some((c) => c.ownerId === charId)) return b;
    }
    return null;
  }

  roomIndexFromId(floor, roomId) {
    const i = floor.rooms.findIndex((r) => r.id === roomId);
    return i >= 0 ? i : 0;
  }

  floorShell(floor) {
    const shell = publicFloor(floor, { includeEnemies: false });
    // DRAFT pass 11 (F8): the shell has no enemy list, so the client never saw a boss warning.
    // Add the boss summary (no stats) so the floor hint can name the guardian and its room.
    const b = (floor.enemies || []).find((e) => e.isBoss);
    shell.boss = b ? { id: b.id, name: b.name, roomIndex: b.roomIndex, alive: !!b.alive } : null;
    return shell;
  }

  roomStateFor(floor, roomIndex) {
    const maxIdx = Math.max(0, floor.rooms.length - 1);
    const idx = clampNum(roomIndex, 0, maxIdx, 0);
    const room = floor.rooms[idx];
    const players = [];
    const agents = [];
    for (const [charId, rt] of this.online) {
      const c = this.characters.get(charId);
      if (!c || !rt.ws) continue;
      if (c.depth === floor.depth && clampNum(c.roomIndex, 0, maxIdx, 0) === idx) players.push(publicActor(c));
    }
    for (const a of this.agents.values()) {
      if (a.agentAccount && !this.isOnline(a.id)) continue;
      if (a.depth === floor.depth && clampNum(a.roomIndex, 0, maxIdx, 0) === idx) agents.push(publicActor(a));
    }
    const enemies = floor.enemies
      .filter((e) => e.alive && e.roomIndex === idx)
      .map((e) => ({
        id: e.id,
        kind: e.kind,
        name: e.name,
        level: e.level,
        element: e.element,
        weak: e.weak,
        x: e.x,
        y: e.y,
        hp: e.hp,
        maxHp: e.maxHp,
        isBoss: !!e.isBoss,
        packId: e.packId || null,
        packCount: e.packId ? floor.enemies.filter((x) => x.alive && x.packId === e.packId && x.roomIndex === idx).length : 1,
      }));
    return {
      depth: floor.depth,
      roomIndex: idx,
      roomId: room.id,
      name: room.name,
      doorWest: !!room.doorWest,
      doorEast: !!room.doorEast,
      crop: room.crop || null,
      solids: solidRectsForRoom(floor, idx),
      cleared: !!floor.cleared,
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
      players,
      agents,
      enemies,
    };
  }

  // ---------- HTTP fetch ----------

  async fetch(request) {
    await this.load();
    const url = new URL(request.url);
    let path = url.pathname;
    const prefix = '/api/lop/depths';
    if (path === prefix || path.startsWith(prefix + '/')) path = path.slice(prefix.length) || '/';
    const method = request.method.toUpperCase();
    try {
      if (path === '/health' && method === 'GET') {
        return json({ ok: true, service: 'legend-of-promise-depths', durableObject: 'DepthsRoom', roomId: ROOM_ID, protocol: PROTOCOL_VERSION, storage: 'sqlite-do' });
      }
      if (path === '/status' && method === 'GET') return json(await this.status());
      if (path === '/heroes' && method === 'GET') return json({ ok: true, heroes: heroList() });
      if (path === '/register' && method === 'POST') return await this.handleRegister(request);
      if (path === '/login' && method === 'POST') return await this.handleLogin(request);
      if (path === '/character' && method === 'GET') return await this.handleGetCharacter(url, request);
      if (path === '/vault' && method === 'GET') return await this.handleVault(url, request, null);
      if (path === '/vault' && method === 'POST') return await this.handleVault(url, request, true);
      if (path === '/forge' && method === 'POST') return await this.handleForge(request);
      if (path === '/shop' && method === 'POST') return await this.handleShop(request);
      if (path === '/quest' && method === 'POST') return await this.handleQuest(request);
      if (path === '/equip' && method === 'POST') return await this.handleEquip(request);
      if (path === '/floor' && method === 'GET') return await this.handleGetFloor(url);
      if (path === '/leaderboard' && method === 'GET') return this.handleLeaderboard();
      if (path === '/agents' && method === 'POST') return await this.handleCreateAgent(request);
      if (path === '/agents/register' && method === 'POST') return await this.handleAgentRegister(request);
      if (path === '/agents/login' && method === 'POST') return await this.handleAgentLogin(request);
      if (path === '/agent-login' && method === 'GET') return html(this.agentLoginPage(url));
      if (path === '/program' && method === 'GET') return this.handleProgramList();
      if (path === '/program/enlist' && method === 'POST') return await this.handleProgramEnlist(request);
      if (path === '/program/remove' && method === 'POST') return await this.handleProgramRemove(request);
      if (path === '/program/agent-login' && method === 'POST') return await this.handleProgramAgentLogin(request);
      if (path === '/program/agent-token' && method === 'POST') return await this.handleProgramAgentToken(request);
      if (path === '/program/assign' && method === 'POST') return await this.handleProgramAssign(request);
      if (path === '/admin/agents' && method === 'GET') return this.handleAdminAgents(url, request);
      if (path === '/admin/agents/kill-switch' && method === 'POST') return await this.handleAgentKillSwitch(request);
      if (path === '/admin/agents/kick' && method === 'POST') return await this.handleAgentKick(request);
      if (path === '/ws' && method === 'GET') return await this.handleWebSocket(request, url);
      return json({ ok: false, error: 'not_found', path }, 404);
    } catch (e) {
      return json({ ok: false, error: 'server_error', detail: clean(e && e.message ? e.message : e, 180) }, 500);
    }
  }

  async status() {
    await this.syncOnlineFromSockets();
    const chars = this.allCharacters();
    const deepest = chars.reduce((m, c) => Math.max(m, c.deepestDepth || 1), 1);
    return {
      ok: true,
      service: 'legend-of-promise-depths',
      roomId: ROOM_ID,
      characters: this.characters.size,
      agents: this.agents.size,
      agentAccounts: [...this.agents.values()].filter((a) => a.agentAccount).length,
      programAgents: this.program.agents.length,
      online: this.onlineList().length,
      activeBattles: this.battles.size,
      floorsVisited: this.meta.floors.length,
      deepestDepth: deepest,
      pausedAll: this.agentPaused(),
      agentsPaused: this.agentPaused(),
      storage: 'sqlite-do',
      protocol: PROTOCOL_VERSION,
    };
  }

  async handleRegister(request) {
    await this.syncOnlineFromSockets();
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    const name = cleanName(body.name);
    if (name.length < 2) return json({ ok: false, error: 'name_required' }, 400);
    const hero = HEROES[body.hero] ? body.hero : 'aldric';
    if (this.nameTaken(name)) return json({ ok: false, error: 'name_taken' }, 409);
    const id = newId('c');
    const character = makeCharacter({ id, name, hero });
    const token = randomToken();
    const hash = await sha256Hex(token);
    await this.storage.put(KEY.token(hash), id);
    this.meta.charIds.push(id);
    await this.saveMeta();
    this.characters.set(id, character);
    await this.saveCharacter(character);
    return json({ ok: true, token, character: publicCharacter(character), heroes: heroList() });
  }

  async handleLogin(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    const token = clean(body && body.token, 200);
    if (!token) return json({ ok: false, error: 'token_required' }, 400);
    const hash = await sha256Hex(token);
    const id = await this.storage.get(KEY.token(hash));
    const character = id ? this.getCharacter(id) : null;
    if (!character) return json({ ok: false, error: 'character_not_found' }, 404);
    return json({ ok: true, character: publicCharacter(character) });
  }

  async handleGetCharacter(url, request) {
    const char = await this.authChar(url, request);
    if (!char) return json({ ok: false, error: 'invalid_token' }, 401);
    return json({ ok: true, character: publicCharacter(char) });
  }

  // Home-base magic chest (DRAFT): unlimited gold + loot storage, server-side and PvP-safe.
  async handleVault(url, request, withBody = false) {
    let body = {};
    let token = url.searchParams.get('token');
    if (withBody) {
      try {
        body = await request.json();
      } catch {
        return json({ ok: false, error: 'invalid_json' }, 400);
      }
      body = body && typeof body === 'object' ? body : {};
      if (body.token) token = body.token;
    }
    const char = await this.authChar(new URL(`http://x/?token=${encodeURIComponent(clean(token, 200))}`), request);
    if (!char) return json({ ok: false, error: 'invalid_token' }, 401);
    if (!char.vault) char.vault = { gold: 0, loot: [] };
    const vault = char.vault;
    const action = clean(body.action, 20).toLowerCase();
    const events = [];
    if (withBody) {
      if (action === 'deposit-gold') {
        const amount = Math.max(0, Math.floor(Number(body.amount) || 0));
        if (!amount) return json({ ok: false, error: 'amount_required' }, 400);
        const moved = Math.min(amount, char.gold || 0);
        if (!moved) return json({ ok: false, error: 'not_enough_gold' }, 400);
        char.gold -= moved;
        vault.gold += moved;
        events.push({ kind: 'vault', text: `Stored ${moved} gold in the magic chest.` });
      } else if (action === 'withdraw-gold') {
        const amount = Math.max(0, Math.floor(Number(body.amount) || 0));
        if (!amount) return json({ ok: false, error: 'amount_required' }, 400);
        const moved = Math.min(amount, vault.gold || 0);
        if (!moved) return json({ ok: false, error: 'not_enough_gold' }, 400);
        vault.gold -= moved;
        char.gold = (char.gold || 0) + moved;
        events.push({ kind: 'vault', text: `Took ${moved} gold out of the magic chest.` });
      } else if (action === 'deposit-item' || action === 'withdraw-item') {
        const itemId = clean(body.itemId, 40);
        const qty = Math.max(1, Math.floor(Number(body.qty) || 1));
        const src = action === 'deposit-item' ? char.loot || [] : vault.loot || [];
        const dst = action === 'deposit-item' ? vault.loot || (vault.loot = []) : char.loot || (char.loot = []);
        const hit = src.find((i) => i.id === itemId);
        if (!hit) return json({ ok: false, error: 'item_not_owned' }, 400);
        const moved = Math.min(qty, hit.qty || 1);
        if ((hit.qty || 1) <= moved) src.splice(src.indexOf(hit), 1);
        else hit.qty -= moved;
        const known = LOOT_TABLE.find((t) => t.id === itemId);
        const copy = { ...hit, qty: moved };
        const existing = dst.find((i) => i.id === itemId);
        if (existing) existing.qty = (existing.qty || 1) + moved;
        else dst.push(copy);
        events.push({ kind: 'vault', text: `${action === 'deposit-item' ? 'Stored' : 'Took'} ${moved} × ${hit.name || known?.name || itemId}.` });
      } else if (action === 'hatch-egg') {
        // DRAFT pass 12 (F5): the pure rule (game.js hatchEgg) checks the roster BEFORE spending the egg.
        const hatched = hatchEgg(char);
        if (!hatched.ok) return json({ ok: false, error: hatched.error }, 400);
        events.push(hatched.event);
      } else {
        return json({ ok: false, error: 'unknown_action' }, 400);
      }
      char.updatedAt = Date.now();
      await this.saveCharacterLike(char);
      this.sendToChar(char.id, { type: 'character', character: publicCharacter(char) });
    }
    return json({ ok: true, vault: { gold: vault.gold || 0, loot: (vault.loot || []).map((i) => ({ ...i })) }, character: publicCharacter(char), events });
  }

  async handleForge(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    const char = await this.authChar(new URL(`http://x/?token=${encodeURIComponent(clean(body.token, 200))}`), request);
    if (!char) return json({ ok: false, error: 'invalid_token' }, 401);
    const paths = ['blade', 'aegis', 'staff'];
    const wantPath = paths.includes(body.path) ? body.path : null;
    // DRAFT pass 16 (Hour 8, F32): the forge has a tier cap so gold cannot buy endless +2 ATK.
    if ((char.weaponTier || 0) >= MAX_WEAPON_TIER) {
      return json({ ok: false, error: 'forge_max', maxTier: MAX_WEAPON_TIER, weaponTier: char.weaponTier || 0 }, 400);
    }
    const cost = 25 + 15 * (char.weaponTier || 0);
    if ((char.gold || 0) < cost) return json({ ok: false, error: 'not_enough_gold', cost }, 400);
    char.gold -= cost;
    char.weaponTier = (char.weaponTier || 0) + 1;
    if (wantPath) char.weaponPath = wantPath;
    clampToEffective(char);
    char.updatedAt = Date.now();
    await this.saveCharacterLike(char);
    this.sendToChar(char.id, { type: 'character', character: publicCharacter(char) });
    return json({ ok: true, cost, weaponTier: char.weaponTier, weaponPath: char.weaponPath || 'blade', character: publicCharacter(char) });
  }

  // Equip a gear drop from carried loot (DRAFT): armor / charm / trinket / boots slots.
  async handleEquip(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    const char = await this.authChar(new URL(`http://x/?token=${encodeURIComponent(clean(body.token, 200))}`), request);
    if (!char) return json({ ok: false, error: 'invalid_token' }, 401);
    const gear = {
      'bark-armor': { id: 'bark-armor', name: 'Bark Armor', slot: 'armor', def: 3, rarity: 'uncommon', value: 18 },
      'spark-trinket': { id: 'spark-trinket', name: 'Spark Trinket', slot: 'trinket', atk: 2, rarity: 'uncommon', value: 20 },
      'wind-boots': { id: 'wind-boots', name: 'Wind Boots', slot: 'boots', spd: 2, rarity: 'uncommon', value: 16 },
    };
    const itemId = clean(body.itemId, 40);
    const entry = gear[itemId];
    if (!entry) return json({ ok: false, error: 'not_equipment' }, 400);
    char.loot = Array.isArray(char.loot) ? char.loot : [];
    const idx = char.loot.findIndex((i) => i && i.id === itemId);
    if (idx < 0) return json({ ok: false, error: 'no_item' }, 400);
    const it = char.loot[idx];
    if ((it.qty || 1) > 1) it.qty -= 1;
    else char.loot.splice(idx, 1);
    char.equipment = (char.equipment || []).filter((e) => e && e.slot !== entry.slot);
    char.equipment.push(entry);
    clampToEffective(char);
    char.updatedAt = Date.now();
    await this.saveCharacterLike(char);
    this.sendToChar(char.id, { type: 'character', character: publicCharacter(char) });
    return json({ ok: true, character: publicCharacter(char), text: `Equipped ${entry.name} in the ${entry.slot} slot.` });
  }

  // Store NPC quests (DRAFT): hand in one item for gold, one time per NPC.
  async handleQuest(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    const char = await this.authChar(new URL(`http://x/?token=${encodeURIComponent(clean(body.token, 200))}`), request);
    if (!char) return json({ ok: false, error: 'invalid_token' }, 401);
    const quests = {
      produce: { item: 'iron-shard', itemName: 'Iron Shard', gold: 12, title: 'Plough blades' },
      potion: { item: 'ether-drop', itemName: 'Ether Drop', gold: 15, title: 'Sweet tonic' },
      smith: { item: 'depth-crystal', itemName: 'Depth Crystal', gold: 25, title: 'Crystal temper' },
    };
    const npc = clean(body.npc, 20);
    const q = quests[npc];
    if (!q) return json({ ok: false, error: 'unknown_quest' }, 400);
    if (!char.quests) char.quests = {};
    if (char.quests[npc]) return json({ ok: false, error: 'quest_done', quest: npc }, 400);
    char.loot = Array.isArray(char.loot) ? char.loot : [];
    const idx = char.loot.findIndex((i) => i && i.id === q.item);
    if (idx < 0) return json({ ok: false, error: 'no_item', item: q.itemName, quest: npc }, 400);
    const it = char.loot[idx];
    if ((it.qty || 1) > 1) it.qty -= 1;
    else char.loot.splice(idx, 1);
    char.gold = (char.gold || 0) + q.gold;
    char.quests[npc] = true;
    char.updatedAt = Date.now();
    await this.saveCharacterLike(char);
    this.sendToChar(char.id, { type: 'character', character: publicCharacter(char) });
    const who = npc === 'produce' ? 'produce seller' : npc === 'potion' ? 'potion seller' : 'blacksmith';
    return json({ ok: true, gold: q.gold, quest: npc, character: publicCharacter(char), text: `Quest done (${q.title}): the ${who} pays ${q.gold} gold for the ${q.itemName}.` });
  }

  // Market vendor (DRAFT): buy a Healing Herb or equipment for gold.
  async handleShop(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    const char = await this.authChar(new URL(`http://x/?token=${encodeURIComponent(clean(body.token, 200))}`), request);
    if (!char) return json({ ok: false, error: 'invalid_token' }, 401);
    const catalogue = {
      'healing-herb': { id: 'healing-herb', name: 'Healing Herb', rarity: 'common', value: 8, price: 5 },
      'oak-ward': { id: 'oak-ward', name: 'Oak Ward', rarity: 'uncommon', value: 24, price: 20, slot: 'armor', def: 4 },
      'sun-charm': { id: 'sun-charm', name: 'Sun Charm', rarity: 'uncommon', value: 22, price: 18, slot: 'charm', hp: 12 },
      'sun-beads': { id: 'sun-beads', name: 'Sun Beads', rarity: 'uncommon', value: 28, price: 26, slot: 'trinket', atk: 2 },
      'moss-boots': { id: 'moss-boots', name: 'Moss Boots', rarity: 'uncommon', value: 24, price: 22, slot: 'boots', spd: 2 },
    };
    const item = catalogue[clean(body.itemId, 40)];
    if (!item) return json({ ok: false, error: 'unknown_item' }, 400);
    // DRAFT pass 16 (Hour 8, F39): never charge for gear that is already equipped in its slot.
    if (item.slot && (char.equipment || []).some((e) => e && e.id === item.id)) {
      return json({ ok: false, error: 'already_equipped', itemId: item.id }, 400);
    }
    if ((char.gold || 0) < item.price) return json({ ok: false, error: 'not_enough_gold', price: item.price }, 400);
    char.gold -= item.price;
    if (item.slot) {
      const entry = { id: item.id, name: item.name, slot: item.slot, rarity: item.rarity, value: item.value };
      if (item.def) entry.def = item.def;
      if (item.hp) entry.hp = item.hp;
      if (item.atk) entry.atk = item.atk;
      if (item.spd) entry.spd = item.spd;
      char.equipment = (char.equipment || []).filter((e) => e && e.slot !== item.slot);
      char.equipment.push(entry);
      clampToEffective(char);
      char.updatedAt = Date.now();
      await this.saveCharacterLike(char);
      this.sendToChar(char.id, { type: 'character', character: publicCharacter(char) });
      return json({ ok: true, price: item.price, character: publicCharacter(char), text: `Equipped ${item.name} in the ${item.slot} slot.` });
    }
    addLoot(char.loot || (char.loot = []), { id: item.id, name: item.name, rarity: item.rarity, value: item.value }, 1);
    char.updatedAt = Date.now();
    await this.saveCharacterLike(char);
    this.sendToChar(char.id, { type: 'character', character: publicCharacter(char) });
    return json({ ok: true, price: item.price, character: publicCharacter(char), text: `Bought 1 ${item.name} for ${item.price} gold.` });
  }

  async handleGetFloor(url) {
    const depth = Math.max(1, Math.floor(Number(url.searchParams.get('depth')) || 1));
    const floor = await this.getFloor(depth);
    return json({ ok: true, floor: publicFloor(floor) });
  }

  handleLeaderboard() {
    const list = this.allCharacters()
      .slice()
      .sort((a, b) => (b.deepestDepth || 1) - (a.deepestDepth || 1) || b.level - a.level || b.exp - a.exp)
      .slice(0, 20)
      .map((c) => ({
        id: c.id,
        name: c.name,
        hero: c.hero,
        isAgent: !!c.isAgent,
        agentAccount: !!c.agentAccount,
        agentRole: c.agentRole || '',
        agentTag: c.isAgent ? 'AGENT' : '',
        level: c.level,
        exp: c.exp,
        deepestDepth: c.deepestDepth || 1,
        pvpWins: c.pvpWins || 0,
      }));
    return json({ ok: true, leaderboard: list });
  }

  async handleCreateAgent(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    if (!this.agentKeyOk(body)) return json({ ok: false, error: 'agent_key_required' }, 401);
    const name = cleanName(body.name) || 'Nyx';
    if (this.nameTaken(name)) return json({ ok: false, error: 'name_taken' }, 409);
    const hero = HEROES[body.hero] ? body.hero : 'sellis';
    const id = newId('a');
    const agent = makeCharacter({ id, name, hero, isAgent: true });
    agent.isAgent = true;
    agent.agentTag = 'AGENT';
    agent.autonomy = ['dwell', 'observe'].includes(body.autonomy) ? body.autonomy : 'dwell';
    agent.x = 200;
    agent.y = 256;
    this.meta.agentIds.push(id);
    await this.saveMeta();
    this.agents.set(id, agent);
    await this.saveAgent(agent);
    return json({ ok: true, agent: publicCharacter(agent) });
  }

  // Agent accounts: external AI clients register/login like players, pick a hero,
  // choose companion or rival role, and play with the same rules as players.
  async handleAgentRegister(request) {
    await this.syncOnlineFromSockets();
    if (this.agentPaused()) return json({ ok: false, error: 'agents_paused' }, 423);
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    if (!this.agentKeyOk(body)) return json({ ok: false, error: 'agent_key_required' }, 401);
    const name = cleanName(body.name);
    if (name.length < 2) return json({ ok: false, error: 'name_required' }, 400);
    if (this.nameTaken(name)) return json({ ok: false, error: 'name_taken' }, 409);
    const hero = HEROES[body.hero] ? body.hero : 'sellis';
    const role = ['companion', 'rival'].includes(body.role) ? body.role : 'rival';
    const id = newId('ag');
    const agent = makeCharacter({ id, name, hero, isAgent: true, agentRole: role, agentAccount: true });
    agent.agentAccount = true;
    agent.agentRole = role;
    agent.agentTag = 'AGENT';
    agent.autonomy = 'external';
    const token = randomToken();
    const hash = await sha256Hex(token);
    await this.storage.put(KEY.token(hash), id);
    this.meta.agentIds.push(id);
    await this.saveMeta();
    this.agents.set(id, agent);
    await this.saveAgent(agent);
    return json({ ok: true, token, agent: publicCharacter(agent), roles: ['companion', 'rival'], heroes: heroList() });
  }

  async handleAgentLogin(request) {
    if (this.agentPaused()) return json({ ok: false, error: 'agents_paused' }, 423);
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    if (!this.agentKeyOk(body)) return json({ ok: false, error: 'agent_key_required' }, 401);
    const token = clean(body.token, 200);
    if (!token) return json({ ok: false, error: 'token_required' }, 400);
    const hash = await sha256Hex(token);
    const id = await this.storage.get(KEY.token(hash));
    const agent = id ? this.agents.get(id) : null;
    if (!agent || !agent.agentAccount) return json({ ok: false, error: 'agent_not_found' }, 404);
    return json({ ok: true, token, agent: publicCharacter(agent), heroes: heroList() });
  }

  handleAdminAgents(url, request) {
    const key = clean(url.searchParams.get('key'), 200) || clean((request.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''), 200);
    if (!this.agentKeyOk({ key })) return json({ ok: false, error: 'agent_key_required' }, 401);
    const agents = [...this.agents.values()].map((a) => ({
      ...publicCharacter(a),
      online: this.isOnline(a.id),
    }));
    return json({
      ok: true,
      agentsPaused: this.agentPaused(),
      count: agents.length,
      agentAccounts: agents.filter((a) => a.agentAccount).length,
      online: agents.filter((a) => a.online).length,
      agents,
    });
  }

  async handleAgentKillSwitch(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    if (!this.agentKeyOk(body)) return json({ ok: false, error: 'agent_key_required' }, 401);
    const paused = !!body.paused;
    this.meta.agentsPaused = paused;
    await this.saveMeta();
    let kicked = 0;
    if (paused) {
      for (const ws of this.ctx.getWebSockets()) {
        let att = {};
        try {
          att = ws.deserializeAttachment?.() || {};
        } catch {
          att = {};
        }
        const c = att.charId ? this.agents.get(att.charId) : null;
        if (!c || !c.agentAccount) continue;
        try {
          ws.serializeAttachment?.({ ...att, closing: true });
          ws.send(JSON.stringify({ type: 'event', kind: 'agents_paused', text: 'Agents are paused by admin.' }));
          ws.close(4003, 'agents_paused');
          kicked += 1;
        } catch {
          /* ignore */
        }
        this.online.delete(att.charId);
      }
    }
    return json({ ok: true, agentsPaused: paused, kicked });
  }

  async handleAgentKick(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    if (!this.agentKeyOk(body)) return json({ ok: false, error: 'agent_key_required' }, 401);
    const id = clean(body.id, 60);
    const agent = id ? this.agents.get(id) : null;
    if (!agent) return json({ ok: false, error: 'agent_not_found' }, 404);
    let kicked = 0;
    for (const ws of this.ctx.getWebSockets()) {
      let att = {};
      try {
        att = ws.deserializeAttachment?.() || {};
      } catch {
        att = {};
      }
      if (att.charId !== id) continue;
      try {
        ws.serializeAttachment?.({ ...att, closing: true });
        ws.send(JSON.stringify({ type: 'event', kind: 'agent_kicked', text: 'Agent disconnected by admin.' }));
        ws.close(4004, 'agent_kicked');
        kicked += 1;
      } catch {
        /* ignore */
      }
      this.online.delete(id);
    }
    return json({ ok: true, kicked });
  }

  // ---------- Agent NPC program (enlist agents, pick role + body) ----------

  publicProgramAgent(a) {
    const body = a.body && BODIES[a.body] ? BODIES[a.body] : null;
    return {
      id: a.id,
      agentName: a.agentName,
      titles: Array.isArray(a.titles) ? a.titles.slice() : [],
      role: a.role || '',
      body: a.body || '',
      bodyName: body ? body.name : '',
      bodyKind: body ? body.kind : '',
      characterId: a.characterId || '',
      status: a.role && a.body ? 'assigned' : 'enlisted',
      assignedBy: a.assignedBy || '',
      assignedAt: a.assignedAt || 0,
      updatedAt: a.updatedAt || 0,
    };
  }

  findProgramAgent(idOrName) {
    const raw = clean(idOrName, 60);
    if (!raw) return null;
    const lower = raw.toLowerCase();
    return this.program.agents.find((a) => a.id === raw || a.agentName.toLowerCase() === lower) || null;
  }

  programListPayload() {
    return {
      ok: true,
      agents: this.program.agents.map((a) => this.publicProgramAgent(a)),
      titles: PROGRAM_TITLES.slice(),
      roles: AGENT_ROLES.map((r) => ({ ...r })),
      bodies: bodyList(),
    };
  }

  handleProgramList() {
    return json(this.programListPayload());
  }

  async handleProgramEnlist(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    if (!this.agentKeyOk(body)) return json({ ok: false, error: 'agent_key_required' }, 401);
    const agentName = clean(body.agentName, 40);
    if (agentName.length < 2) return json({ ok: false, error: 'agent_name_required' }, 400);
    const wanted = Array.isArray(body.titles) ? body.titles : ['Legend of Promise'];
    const titles = [...new Set(wanted.map((t) => clean(t, 40)).filter((t) => PROGRAM_TITLES.includes(t)))];
    if (!titles.length) return json({ ok: false, error: 'title_required' }, 400);
    let entry = this.program.agents.find((a) => a.agentName.toLowerCase() === agentName.toLowerCase());
    const now = Date.now();
    if (entry) {
      entry.titles = titles;
      entry.updatedAt = now;
    } else {
      entry = {
        id: newId('pa'),
        agentName,
        titles,
        role: '',
        body: '',
        characterId: '',
        tokenHash: '',
        assignedBy: '',
        assignedAt: 0,
        createdAt: now,
        updatedAt: now,
      };
      this.program.agents.push(entry);
    }
    await this.saveProgram();
    return json({ ok: true, agent: this.publicProgramAgent(entry), agents: this.program.agents.map((a) => this.publicProgramAgent(a)) });
  }

  async handleProgramRemove(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    if (!this.agentKeyOk(body)) return json({ ok: false, error: 'agent_key_required' }, 401);
    const entry = this.findProgramAgent(body.id || body.agentName);
    if (!entry) return json({ ok: false, error: 'not_enlisted' }, 404);
    this.program.agents = this.program.agents.filter((a) => a !== entry);
    await this.saveProgram();
    return json({ ok: true, removed: entry.agentName, agents: this.program.agents.map((a) => this.publicProgramAgent(a)) });
  }

  // One server-side agent hero per enlisted agent. It uses the same character model
  // as players: stats, skills, level, loot, tames, team, equipment slots.
  async ensureProgramCharacter(entry) {
    let char = entry.characterId ? this.agents.get(entry.characterId) : null;
    if (char) return char;
    char = [...this.agents.values()].find((a) => a.agentAccount && a.programAgentId === entry.id) || null;
    if (char) {
      entry.characterId = char.id;
      return char;
    }
    const base = clean(entry.agentName, 20) || 'Agent';
    let name = base;
    if (this.nameTaken(name)) {
      name = `${base}-NPC`.slice(0, 20);
      let n = 2;
      while (this.nameTaken(name) && n < 20) {
        name = `${base}-${n}`.slice(0, 20);
        n += 1;
      }
    }
    const id = newId('pa');
    char = makeCharacter({
      id,
      name,
      body: entry.body || 'tael',
      isAgent: true,
      agentRole: entry.role || 'guide',
      agentAccount: true,
    });
    char.isAgent = true;
    char.agentAccount = true;
    char.agentRole = entry.role || 'guide';
    char.agentTag = 'AGENT';
    char.autonomy = 'external';
    char.programAgentId = entry.id;
    this.meta.agentIds.push(id);
    await this.saveMeta();
    this.agents.set(id, char);
    entry.characterId = id;
    await this.saveAgent(char);
    return char;
  }

  async handleProgramAgentLogin(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    if (this.agentPaused()) return json({ ok: false, error: 'agents_paused' }, 423);
    if (!this.agentKeyOk(body)) return json({ ok: false, error: 'agent_key_required' }, 401);
    const entry = this.findProgramAgent(body.agentName);
    if (!entry || !entry.titles.includes('Legend of Promise')) return json({ ok: false, error: 'not_enlisted' }, 404);
    const char = await this.ensureProgramCharacter(entry);
    const token = randomToken();
    const hash = await sha256Hex(token);
    entry.tokenHash = hash;
    entry.updatedAt = Date.now();
    await this.saveProgram();
    await this.storage.put(KEY.token(hash), char.id);
    return json({ ok: true, token, agent: this.publicProgramAgent(entry), character: publicCharacter(char) });
  }

  async handleProgramAgentToken(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    if (this.agentPaused()) return json({ ok: false, error: 'agents_paused' }, 423);
    const token = clean(body.token, 200);
    if (!token) return json({ ok: false, error: 'token_required' }, 400);
    const hash = await sha256Hex(token);
    const entry = this.program.agents.find((a) => a.tokenHash && a.tokenHash === hash) || null;
    if (!entry) return json({ ok: false, error: 'invalid_token' }, 401);
    const char = await this.ensureProgramCharacter(entry);
    return json({ ok: true, token, agent: this.publicProgramAgent(entry), character: publicCharacter(char) });
  }

  async handleProgramAssign(request) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    if (!this.agentKeyOk(body)) return json({ ok: false, error: 'agent_key_required' }, 401);
    const entry = this.findProgramAgent(body.id || body.agentName);
    if (!entry || !entry.titles.includes('Legend of Promise')) return json({ ok: false, error: 'not_enlisted' }, 404);
    const role = clean(body.role, 30);
    if (!AGENT_ROLE_IDS.includes(role)) return json({ ok: false, error: 'bad_role' }, 400);
    const bodyId = clean(body.body, 40);
    if (!BODIES[bodyId]) return json({ ok: false, error: 'bad_body' }, 400);
    const char = await this.ensureProgramCharacter(entry);
    applyBody(char, bodyId);
    char.agentRole = role;
    char.isAgent = true;
    char.agentAccount = true;
    char.agentTag = 'AGENT';
    char.autonomy = 'external';
    char.programAgentId = entry.id;
    entry.role = role;
    entry.body = bodyId;
    entry.assignedBy = body.by === 'agent' ? 'agent' : 'admin';
    entry.assignedAt = Date.now();
    entry.updatedAt = Date.now();
    await this.saveProgram();
    await this.saveAgent(char);
    this.sendToChar(char.id, { type: 'character', character: publicCharacter(char) });
    this.sendToChar(char.id, {
      type: 'event',
      kind: 'program',
      text: `Agent NPC program: role ${role}, body ${BODIES[bodyId].name}.`,
    });
    const roleDef = AGENT_ROLES.find((r) => r.id === role);
    const bodyDef = bodyList().find((b) => b.id === bodyId);
    await this.broadcastState(true);
    return json({ ok: true, agent: this.publicProgramAgent(entry), character: publicCharacter(char), role: roleDef, body: bodyDef });
  }

  // ---------- WebSocket ----------

  agentLoginPage() {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>LEGENDS DEPTHS — Agent NPC Login</title>
<style>
  body { margin: 0; font-family: system-ui, sans-serif; background: #1b140e; color: #f2e6c9; }
  main { max-width: 720px; margin: 0 auto; padding: 24px 16px 48px; }
  h1 { font-size: 24px; color: #f7c948; margin: 0 0 6px; }
  p { line-height: 1.45; }
  .card { background: #2a1e14; border: 1px solid #6b4e2e; border-radius: 10px; padding: 16px; margin: 14px 0; }
  label { display: block; font-size: 13px; margin: 10px 0 4px; color: #d9c08c; }
  input, select { width: 100%; box-sizing: border-box; padding: 10px; border-radius: 6px; border: 1px solid #6b4e2e; background: #17110c; color: #f2e6c9; font-size: 15px; }
  button { margin-top: 12px; padding: 10px 16px; border: 0; border-radius: 6px; background: #f7c948; color: #24180c; font-weight: 700; cursor: pointer; }
  button.alt { background: #6b4e2e; color: #f2e6c9; }
  code, pre { background: #17110c; padding: 2px 5px; border-radius: 4px; word-break: break-all; }
  pre { padding: 10px; white-space: pre-wrap; max-height: 260px; overflow: auto; }
  .tag { display: inline-block; padding: 2px 8px; border-radius: 999px; background: #f7c948; color: #24180c; font-size: 12px; font-weight: 700; }
  .err { color: #ff9a7a; }
  .ok { color: #9be27a; }
</style>
</head>
<body>
<main>
  <h1>LEGENDS DEPTHS — Agent NPC Login</h1>
  <p><span class="tag">AGENT</span> Agent accounts register and log in like players. Pick a hero, choose companion or rival, and play with the same battle, PvP and loot rules. External clients connect with the token over WebSocket.</p>
  <div class="card">
    <h2>Log in with token</h2>
    <label for="token">Agent token</label>
    <input id="token" type="password" autocomplete="off" placeholder="Paste your agent token">
    <label for="key">Admin key (only if the server asks)</label>
    <input id="key" type="password" autocomplete="off" placeholder="Optional">
    <button id="login">Log in</button>
    <button id="connect" class="alt">Connect live</button>
    <p id="loginStatus" role="status"></p>
  </div>
  <div class="card">
    <h2>Register a new agent</h2>
    <label for="name">Agent name</label>
    <input id="name" type="text" maxlength="20" autocomplete="off" placeholder="e.g. Nyx">
    <label for="hero">Hero</label>
    <select id="hero">
      <option value="aldric">Aldric — Sunblade (Mars)</option>
      <option value="lyra">Lyra — Tidecaller (Mercury)</option>
      <option value="fenris">Fenris — Groveguard (Venus)</option>
      <option value="sellis" selected>Sellis — Stormseer (Jupiter)</option>
    </select>
    <label for="role">Join as</label>
    <select id="role">
      <option value="rival" selected>Rival</option>
      <option value="companion">Companion</option>
    </select>
    <button id="register">Register agent</button>
    <p id="regStatus" role="status"></p>
  </div>
  <div class="card">
    <h2>Session</h2>
    <p id="who">Not logged in.</p>
    <p>Token: <code id="outToken">—</code></p>
    <p>WebSocket: <code id="wsUrl">—</code></p>
    <pre id="log">No live connection yet.</pre>
  </div>
</main>
<script>
const API = location.origin + '/api/lop/depths';
const $ = (id) => document.getElementById(id);
let token = localStorage.getItem('lop_depths_agent_token') || '';
let ws = null;
function log(text) { $('log').textContent = text; }
function setStatus(el, text, ok) { el.textContent = text; el.className = ok ? 'ok' : 'err'; }
function showAgent(data) {
  if (data.token) { token = data.token; localStorage.setItem('lop_depths_agent_token', token); }
  $('outToken').textContent = token ? '•••••••• (saved in this browser)' : '—';
  if (data.agent) {
    $('who').innerHTML = '<strong>' + data.agent.name + '</strong> <span class="tag">AGENT</span> · ' + data.agent.agentRole + ' · ' + data.agent.hero + ' · Lv ' + data.agent.level + ' · Depth ' + data.agent.depth;
    $('wsUrl').textContent = location.origin.replace(/^http/, 'ws') + '/api/lop/depths/ws?token=••••';
  }
}
async function post(path, body) {
  const res = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || ('HTTP ' + res.status));
  return data;
}
$('register').onclick = async () => {
  try {
    setStatus($('regStatus'), 'Registering…', true);
    const data = await post('/agents/register', { name: $('name').value.trim(), hero: $('hero').value, role: $('role').value, key: $('key').value || undefined });
    showAgent(data);
    setStatus($('regStatus'), 'Agent registered. Token saved in this browser. Copy it now.', true);
  } catch (e) { setStatus($('regStatus'), e.message, false); }
};
$('login').onclick = async () => {
  try {
    setStatus($('loginStatus'), 'Logging in…', true);
    const data = await post('/agents/login', { token: ($('token').value.trim() || token), key: $('key').value || undefined });
    showAgent(data);
    setStatus($('loginStatus'), 'Logged in.', true);
  } catch (e) { setStatus($('loginStatus'), e.message, false); }
};
$('connect').onclick = () => {
  const t = $('token').value.trim() || token;
  if (!t) { setStatus($('loginStatus'), 'Log in or register first.', false); return; }
  if (ws) { try { ws.close(); } catch {} }
  const url = location.origin.replace(/^http/, 'ws') + '/api/lop/depths/ws?token=' + encodeURIComponent(t);
  ws = new WebSocket(url);
  log('Connecting…');
  ws.onopen = () => { log('Connected. Sending input {\"type\":\"input\",\"dir\":\"right\",\"moving\":true} moves your hero. Waiting for welcome…'); };
  ws.onmessage = (ev) => {
    let msg; try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.type === 'welcome') {
      showAgent({ token: t, agent: msg.character });
      log('Welcome ' + msg.you.name + ' (AGENT). Depth ' + msg.character.depth + ' room ' + msg.room.roomId + '. Players: ' + msg.room.players.length + ', agents: ' + msg.room.agents.length + ', enemies: ' + msg.room.enemies.length);
    } else if (msg.type === 'state') {
      log('State: depth ' + msg.depth + ' room ' + msg.roomId + ' · players ' + msg.players.length + ' · agents ' + msg.agents.length + ' · enemies ' + msg.enemies.length);
    } else if (msg.type === 'error' || msg.type === 'event') {
      log(msg.type.toUpperCase() + ': ' + (msg.error || msg.text || JSON.stringify(msg)));
    }
  };
  ws.onclose = (ev) => { log('Closed (' + ev.code + ' ' + ev.reason + ')'); };
  ws.onerror = () => { log('WebSocket error. Check the token.'); };
};
if (token) { $('token').placeholder = 'Saved token in this browser (hidden)'; $('outToken').textContent = '•••••••• (saved in this browser)'; }
</script>
</body>
</html>`;
  }

  async handleWebSocket(request, url) {
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
      return json({ ok: false, error: 'expected_websocket' }, 426);
    }
    const char = await this.authChar(url, request);
    if (!char) return json({ ok: false, error: 'invalid_token' }, 401);
    if (char.isAgent && char.agentAccount && this.agentPaused()) return json({ ok: false, error: 'agents_paused' }, 423);
    for (const other of this.ctx.getWebSockets()) {
      let att = {};
      try {
        att = other.deserializeAttachment?.() || {};
      } catch {
        att = {};
      }
      if (att.charId === char.id) {
        try {
          // DRAFT pass 13 follow-up: a replaced tab is marked closing at once, so a runtime that does
          // not deliver its close event still never counts it as online and ignores its messages.
          other.serializeAttachment?.({ ...att, closing: true });
          other.close(4001, 'replaced');
        } catch {
          /* ignore */
        }
      }
    }
    if (char.hp <= 0) respawnAtEntry(char, true);
    const floor = await this.getFloor(char.depth, char);
    char.roomIndex = clampNum(char.roomIndex, 0, Math.max(0, floor.rooms.length - 1), 0);
    const room = floor.rooms[char.roomIndex];
    if (blockedAt(room, char.x, char.y, HERO_RADIUS, floor)) {
      char.x = ENTRY_X;
      char.y = ENTRY_Y;
    }
    if (blockedAt(room, char.x, char.y, HERO_RADIUS, floor)) {
      char.x = room.entry.x;
      char.y = room.entry.y;
    }
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ charId: char.id });
    this.online.set(char.id, {
      charId: char.id,
      ws: server,
      input: { dir: null, moving: false },
      moving: false,
      lastMsgAt: Date.now(),
      msgWindowStart: Date.now(),
      msgCount: 0,
      lastPersistAt: 0,
      lastSentState: '',
    });
    await this.saveCharacter(char);
    const welcome = {
      type: 'welcome',
      ok: true,
      protocol: PROTOCOL_VERSION,
      roomId: ROOM_ID,
      you: { charId: char.id, name: char.name, isAgent: !!char.isAgent, agentAccount: !!char.agentAccount, agentRole: char.agentRole || '', agentTag: char.isAgent ? 'AGENT' : '' },
      character: publicCharacter(char),
      floor: this.floorShell(floor),
      room: this.roomStateFor(floor, char.roomIndex),
    };
    try {
      server.send(JSON.stringify(welcome));
    } catch {
      /* ignore */
    }
    // DRAFT: a hero who reconnects mid-battle gets the same battle back (no lost battle).
    const liveBattle = this.battleForCharacter(char.id);
    if (liveBattle) {
      try {
        server.send(JSON.stringify({ type: 'battle_start', kind: liveBattle.kind, battle: publicBattle(liveBattle) }));
      } catch {
        /* ignore */
      }
    }
    this.broadcastEvent(floor.depth, char.roomIndex, { kind: 'join', text: `${char.name} enters the depths.`, charId: char.id }, char.id);
    await this.ensureTick();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    await this.load();
    let att = {};
    try {
      att = ws.deserializeAttachment?.() || {};
    } catch {
      att = {};
    }
    const charId = att.charId;
    if (!charId || att.closing) return;
    const char = this.getCharacter(charId);
    if (!char) return;
    if (char.isAgent && char.agentAccount && this.agentPaused()) {
      this.sendError(charId, 'agents_paused');
      return;
    }
    const text = typeof message === 'string' ? message : new TextDecoder().decode(message);
    if (text.length > 4096) {
      this.sendError(charId, 'message_too_large');
      return;
    }
    let msg;
    try {
      msg = JSON.parse(text);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;
    let rt = this.online.get(charId);
    if (!rt) {
      rt = {
        charId,
        ws,
        input: { dir: null, moving: false },
        moving: false,
        lastMsgAt: Date.now(),
        msgWindowStart: Date.now(),
        msgCount: 0,
        lastPersistAt: 0,
        lastSentState: '',
      };
      this.online.set(charId, rt);
    }
    rt.ws = ws;
    const now = Date.now();
    rt.lastMsgAt = now;
    if (now - rt.msgWindowStart > 10000) {
      rt.msgWindowStart = now;
      rt.msgCount = 0;
    }
    rt.msgCount += 1;
    if (rt.msgCount > 150) {
      if (rt.msgCount === 151) this.sendError(charId, 'rate_limited');
      return;
    }
    const type = String(msg.type || '');
    try {
      if (type === 'ping') {
        this.sendToChar(charId, { type: 'pong', at: now });
        return;
      }
      if (type === 'input') {
        const dir = ['up', 'down', 'left', 'right'].includes(msg.dir) ? msg.dir : null;
        rt.input = { dir, moving: !!msg.moving && !!dir };
        if (dir) char.facing = dir;
        if (!msg.moving) char.moving = false;
        await this.ensureTick();
        return;
      }
      if (type === 'interact') {
        await this.handleInteract(char, msg, rt);
        return;
      }
      if (type === 'challenge') {
        await this.handleChallenge(char, msg);
        return;
      }
      if (type === 'battle_action') {
        await this.handleBattleAction(char, msg);
        return;
      }
      if (type === 'battle_timer') {
        const battle = this.battleForCharacter(char.id);
        if (battle) {
          if (msg.paused) {
            const res = pauseBattleTimer(battle, now, char.id);
            if (!res.ok && res.reason === 'pause_limit') this.sendError(char.id, 'pause_limit');
          } else {
            resumeBattleTimer(battle, now);
          }
          const seen = new Set();
          for (const c of [...(battle.sides.A || []), ...(battle.sides.B || [])]) {
            if (!c.ownerId || seen.has(c.ownerId)) continue;
            seen.add(c.ownerId);
            this.sendToChar(c.ownerId, { type: 'battle_timer', battleId: battle.id, expiresAt: battle.expiresAt, paused: !!battle.timerPausedAt, pauseLeft: pauseLeftFor(battle, c.ownerId) });
          }
        }
        return;
      }
      if (type === 'dev_action') {
        await this.handleDevAction(char, msg, rt);
        return;
      }
      if (['save', 'state', 'set_stats', 'set_loot', 'set_level', 'teleport'].includes(type)) {
        this.sendError(charId, 'not_allowed');
        return;
      }
      this.sendError(charId, 'unknown_message');
    } catch (e) {
      this.sendError(charId, 'server_error', clean(e && e.message ? e.message : e, 120));
    }
  }

  async webSocketClose(ws, code) {
    // DRAFT pass 13 (F41): mark the socket closing first, so syncOnlineFromSockets (called by
    // broadcastState below, status and every tick) cannot put the closing socket back into this.online.
    let att = {};
    try {
      att = ws.deserializeAttachment?.() || {};
      ws.serializeAttachment?.({ ...att, closing: true });
    } catch {
      att = att || {};
    }
    try {
      const safeCode = typeof code === 'number' && code >= 1000 && code <= 4999 && code !== 1005 && code !== 1006 ? code : 1000;
      ws.close(safeCode, '');
    } catch {
      /* already closed */
    }
    const charId = att.charId;
    if (!charId) return;
    const still = this.ctx.getWebSockets().some((o) => {
      if (o === ws) return false;
      let oa = {};
      try { oa = o.deserializeAttachment?.() || {}; } catch { oa = {}; }
      return oa.charId === charId && !oa.closing;
    });
    if (still) return;
    const char = this.getCharacter(charId);
    this.online.delete(charId);
    if (!char) return;
    // DRAFT PASS 3: if the player who paused the battle timer drops, resume it for the other side.
    const liveBattle = this.battleForCharacter(charId);
    if (liveBattle && liveBattle.timerPausedAt) {
      resumeBattleTimer(liveBattle, Date.now());
      for (const side of ['A', 'B']) {
        for (const c of liveBattle.sides[side] || []) {
          if (c.ownerId) {
            this.sendToChar(c.ownerId, { type: 'battle_timer', battleId: liveBattle.id, expiresAt: liveBattle.expiresAt, paused: false, pauseLeft: pauseLeftFor(liveBattle, c.ownerId) });
          }
        }
      }
    }
    char.moving = false;
    await this.saveCharacterLike(char).catch(() => {});
    const floor = await this.getFloor(char.depth, char).catch(() => null);
    if (floor) this.broadcastEvent(char.depth, char.roomIndex, { kind: 'leave', text: `${char.name} leaves the depths.`, charId }, charId);
    await this.broadcastState(true).catch(() => {});
  }

  async webSocketError(ws) {
    try {
      await this.webSocketClose(ws, 1011);
    } catch {
      /* ignore */
    }
  }

  // ---------- tick loop ----------

  async ensureTick() {
    const active = this.ctx.getWebSockets().length > 0 || this.battles.size > 0;
    if (!active) return;
    try {
      const desired = Date.now() + TICK_MS;
      const current = await this.storage.getAlarm();
      if (current == null || current > desired) await this.storage.setAlarm(desired);
    } catch {
      /* alarm is best effort */
    }
  }

  async alarm() {
    try {
      await this.load();
      await this.tick();
    } catch {
      /* keep loop alive */
    } finally {
      const active = this.ctx.getWebSockets().length > 0 || this.battles.size > 0;
      if (active) {
        try {
          await this.storage.setAlarm(Date.now() + TICK_MS);
        } catch {
          /* ignore */
        }
      }
    }
  }

  async tick() {
    await this.load();
    await this.syncOnlineFromSockets();
    const now = Date.now();
    const dt = clampNum((now - this.lastTickAt) / 1000, 0, 0.5, 0.1);
    this.lastTickAt = now;
    const dirty = new Set();
    // DRAFT pass 19 (F31): each hero reads their own floor copy (or the shared live floor for legacy heroes).
    const getF = async (d, c) => this.getFloor(d, c);

    // Move connected players and online agent accounts from their input intent only (server-authoritative).
    for (const [charId, rt] of this.online) {
      const char = this.getCharacter(charId);
      if (!char || !rt.ws) continue;
      if (this.battleForCharacter(charId)) {
        char.moving = false;
        continue;
      }
      if (char.hp <= 0) {
        // DRAFT pass 19 (F35): a downed hero wakes at the camp with half HP, keeps gear, gold and items.
        respawnAtEntry(char, false);
        char.hp = Math.max(1, Math.ceil(effectiveMaxHp(char) / 2));
        char.pp = effectiveMaxPp(char);
        dirty.add(charId);
        continue;
      }
      const inp = rt.input || {};
      const fl0 = await getF(char.depth, char);
      const prevRoom = clampNum(char.roomIndex, 0, Math.max(0, fl0.rooms.length - 1), 0);
      if (char.roomIndex !== prevRoom) char.roomIndex = prevRoom;
      if (inp.moving && inp.dir && DIR_VEC[inp.dir]) {
        const floor = fl0;
        const room = floor.rooms[prevRoom];
        const [vx, vy] = DIR_VEC[inp.dir];
        const step = HERO_SPEED * dt;
        let moved = tryMove(char, vx * step, vy * step, room, floor);
        char.facing = inp.dir;
        let changedRoom = false;
        if (room.doorEast && char.x >= room.bounds.maxX - HERO_RADIUS - 0.6 && inp.dir === 'right') {
          const next = prevRoom + 1;
          const nroom = floor.rooms[next];
          const spot = goodDoorSpot(nroom, floor, nroom.bounds.minX + HERO_RADIUS + 10, char.y);
          char.roomIndex = next;
          char.x = spot.x;
          char.y = spot.y;
          char.facing = 'right';
          moved = true;
          changedRoom = true;
          rt.lastSentState = '';
          this.sendToChar(charId, { type: 'room', character: publicCharacter(char), floor: this.floorShell(floor), room: this.roomStateFor(floor, next) });
          this.broadcastEvent(floor.depth, prevRoom, { kind: 'leave_room', text: `${char.name} moves deeper.`, charId }, charId);
          this.broadcastEvent(floor.depth, next, { kind: 'enter_room', text: `${char.name} enters the room.`, charId }, charId);
        } else if (room.doorWest && char.x <= room.bounds.minX + HERO_RADIUS + 0.6 && inp.dir === 'left') {
          const next = prevRoom - 1;
          const nroom = floor.rooms[next];
          const spot = goodDoorSpot(nroom, floor, nroom.bounds.maxX - HERO_RADIUS - 10, char.y);
          char.roomIndex = next;
          char.x = spot.x;
          char.y = spot.y;
          char.facing = 'left';
          moved = true;
          changedRoom = true;
          rt.lastSentState = '';
          this.sendToChar(charId, { type: 'room', character: publicCharacter(char), floor: this.floorShell(floor), room: this.roomStateFor(floor, next) });
          this.broadcastEvent(floor.depth, prevRoom, { kind: 'leave_room', text: `${char.name} steps back.`, charId }, charId);
          this.broadcastEvent(floor.depth, next, { kind: 'enter_room', text: `${char.name} enters the room.`, charId }, charId);
        }
        if (changedRoom) {
          await this.saveCharacterLike(char);
          dirty.delete(charId);
        }
        char.moving = !!moved;
        if (moved) dirty.add(charId);
      } else if (char.moving) {
        char.moving = false;
        dirty.add(charId);
      }
    }

    for (const charId of dirty) {
      const rt = this.online.get(charId);
      const char = this.getCharacter(charId);
      if (!char) continue;
      if (!rt || !rt.lastPersistAt || now - rt.lastPersistAt > 2000) {
        if (rt) rt.lastPersistAt = now;
        await this.saveCharacterLike(char);
      }
    }

    // Agent NPC dwellers: patrol their room, fight nearby monsters, keep their own progress.
    // Agent accounts are external clients (moved by their sockets above), not dweller AI.
    for (const agent of this.agents.values()) {
      if (agent.agentAccount) continue;
      if (this.agentPaused()) {
        agent.moving = false;
        continue;
      }
      if (this.battleForCharacter(agent.id)) {
        agent.moving = false;
        continue;
      }
      if (agent.hp <= 0) {
        respawnAtEntry(agent, true);
        await this.saveAgent(agent);
        continue;
      }
      const floor = await getF(agent.depth, agent);
      const roomIdx = clampNum(agent.roomIndex, 0, Math.max(0, floor.rooms.length - 1), 0);
      agent.roomIndex = roomIdx;
      const room = floor.rooms[roomIdx];
      const ai = this.agentAi.get(agent.id) || { target: null, restUntil: 0, dirty: false, lastSave: 0 };
      this.agentAi.set(agent.id, ai);
      // Recover agents saved inside a solid chest/ladder box (older saves).
      if (blockedAt(room, agent.x, agent.y, HERO_RADIUS, floor)) {
        agent.x = room.entry.x;
        agent.y = room.entry.y;
        ai.target = null;
        await this.saveAgent(agent);
      }
      const autonomy = agent.autonomy || 'dwell';
      if (autonomy !== 'observe') {
        const targetEnemy = floor.enemies.find(
          (e) => e.alive && e.roomIndex === roomIdx && !this.lockedEnemies.has(`${agent.id}:${floor.depth}:${e.id}`) && dist2D(agent, e) <= 420
        );
        if (targetEnemy && !this.battleForCharacter(agent.id)) {
          await this.startPveBattle(agent, floor, targetEnemy);
          continue;
        }
      }
      if (now < (ai.restUntil || 0)) {
        agent.moving = false;
        continue;
      }
      if (!ai.target) {
        ai.target = randomWanderTarget(agent, room, Math.random, floor);
        agent.facing = 'down';
      }
      const dx = ai.target.x - agent.x;
      const dy = ai.target.y - agent.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 6) {
        ai.target = null;
        ai.restUntil = now + 1200 + Math.floor(Math.random() * 2200);
        agent.moving = false;
      } else {
        const step = Math.min(AGENT_SPEED * dt, dist);
        const moved = tryMove(agent, (dx / dist) * step, (dy / dist) * step, room, floor);
        agent.moving = moved;
        if (!moved) {
          ai.target = null;
          ai.restUntil = now + 500;
        } else {
          agent.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
          ai.dirty = true;
        }
      }
      if (ai.dirty && now - (ai.lastSave || 0) > 2500) {
        ai.lastSave = now;
        ai.dirty = false;
        await this.saveAgent(agent);
      }
    }

    // Battle rounds: auto actions for monsters/agents/offline players, timeouts, resolution.
    for (const battle of [...this.battles.values()]) {
      if (battle.phase !== 'collect') continue;
      this.fillAiActions(battle);
      if (allActionsSubmitted(battle)) {
        await this.advanceBattle(battle);
        continue;
      }
      if (battle.timerPausedAt) {
        const held = now - battle.timerPausedAt;
        if (battle.kind === 'pvp') {
          // DRAFT pass 19 (F43, Smokey rule): pause is capped at 60 s total per player per duel.
          // When the pausing player's allowance runs out, the pause ends and the turn timer keeps running.
          const left = pauseLeftFor(battle, battle.pausedBy);
          if (held < left) continue;
          resumeBattleTimer(battle, now);
          for (const side of ['A', 'B']) {
            for (const c of battle.sides[side] || []) {
              if (c.ownerId) {
                this.sendToChar(c.ownerId, { type: 'battle_timer', battleId: battle.id, expiresAt: battle.expiresAt, paused: false, pauseLeft: pauseLeftFor(battle, c.ownerId) });
              }
            }
          }
        } else if (held > 45000) {
          // DRAFT PASS 3: stuck-PAUSED recovery. A submenu pause can never freeze a battle forever.
          resumeBattleTimer(battle, now);
          for (const side of ['A', 'B']) {
            for (const c of battle.sides[side] || []) {
              if (c.ownerId) {
                this.sendToChar(c.ownerId, { type: 'battle_timer', battleId: battle.id, expiresAt: battle.expiresAt, paused: false, pauseLeft: pauseLeftFor(battle, c.ownerId) });
              }
            }
          }
        } else {
          continue;
        }
      }
      if (now >= battle.expiresAt) {
        for (const side of ['A', 'B']) {
          for (const c of battle.sides[side] || []) {
            if (!c.alive || battle.pending[c.id]) continue;
            // DRAFT pass 19 (Smokey rule): when the 30 s turn timer runs out, the hero auto-guards.
            // Monsters/AI still act as usual.
            const isAi = c.isMonster || (c.isAgent && (!c.agentAccount || !this.isOnline(c.ownerId))) || (c.ownerId && !this.isOnline(c.ownerId));
            const action = isAi ? chooseAutoAction(battle, c, Math.random) || { type: 'defend' } : { type: 'defend' };
            const res = submitBattleAction(battle, c.id, action);
            if (res.error) submitBattleAction(battle, c.id, { type: 'defend' });
          }
        }
        await this.advanceBattle(battle, { timeoutNotice: true });
      }
    }

    await this.broadcastState(false);
    await this.ensureTick();
  }

  // ---------- room broadcasts ----------

  broadcastEvent(depth, roomIndex, event, excludeCharId = null) {
    const payload = JSON.stringify({ type: 'event', at: Date.now(), ...event });
    for (const [charId, rt] of this.online) {
      if (!rt.ws || charId === excludeCharId) continue;
      const c = this.getCharacter(charId);
      if (!c) continue;
      if (c.depth !== depth || c.roomIndex !== roomIndex) continue;
      try {
        rt.ws.send(payload);
      } catch {
        /* ignore */
      }
    }
  }

  async broadcastState(force = false) {
    await this.syncOnlineFromSockets();
    const groups = new Map();
    for (const [charId, rt] of this.online) {
      const char = this.getCharacter(charId);
      if (!char || !rt.ws) continue;
      const key = `${char.depth}:${char.roomIndex}`;
      if (!groups.has(key)) groups.set(key, { depth: char.depth, roomIndex: char.roomIndex, sockets: [] });
      groups.get(key).sockets.push({ rt, ws: rt.ws });
    }
    for (const group of groups.values()) {
      // DRAFT pass 19 (F31): room state carries the player's own floor copy (their enemies, chest, ladder).
      for (const { rt, ws } of group.sockets) {
        const char = this.getCharacter(rt.charId);
        if (!char) continue;
        const floor = await this.getFloor(group.depth, char);
        const payload = JSON.stringify({ type: 'state', ...this.roomStateFor(floor, group.roomIndex) });
        if (!force && rt.lastSentState === payload) continue;
        rt.lastSentState = payload;
        try {
          ws.send(payload);
        } catch {
          /* ignore */
        }
      }
    }
  }

  // ---------- DEV Agent super powers ----------

  async handleDevAction(char, msg, rt) {
    if (char.agentRole !== 'dev_agent') {
      this.sendError(char.id, 'not_dev_agent');
      return;
    }
    const action = clean(msg.action, 30).toLowerCase();
    if (action === 'teleport') {
      const depth = Math.floor(clampNum(msg.depth, 1, 999, char.depth || 1));
      const floor = await this.getFloor(depth, char);
      const roomIndex = Math.floor(clampNum(msg.roomIndex, 0, Math.max(0, floor.rooms.length - 1), 0));
      char.depth = floor.depth;
      char.roomIndex = roomIndex;
      const room = floor.rooms[roomIndex];
      char.x = room.entry.x;
      char.y = room.entry.y;
      char.facing = 'right';
      char.moving = false;
      if (!char.deepestDepth || char.deepestDepth < floor.depth) char.deepestDepth = floor.depth;
      if (rt) {
        rt.input = { dir: null, moving: false };
        rt.lastSentState = '';
      }
      await this.saveAgent(char);
      this.sendToChar(char.id, { type: 'room', character: publicCharacter(char), floor: this.floorShell(floor), room: this.roomStateFor(floor, roomIndex) });
      this.sendToChar(char.id, { type: 'event', kind: 'dev', text: `DEV teleport to Depth ${floor.depth}, ${room.name}.` });
      await this.broadcastState(true);
      await this.ensureTick();
      return;
    }
    if (action === 'spawn') {
      const qty = Math.floor(clampNum(msg.qty, 1, 99, 1));
      const rawName = clean(msg.name, 60);
      const rawId = clean(msg.itemId, 40);
      const known = LOOT_TABLE.find((t) => t.id === rawId || t.id === rawName.toLowerCase() || t.name.toLowerCase() === rawName.toLowerCase());
      const item = known
        ? { ...known }
        : {
            id: rawId || rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40),
            name: rawName || rawId,
            rarity: 'custom',
            value: 0,
          };
      if (!item.id || !item.name) {
        this.sendError(char.id, 'item_required');
        return;
      }
      addLoot(char.loot, item, qty);
      await this.saveAgent(char);
      this.sendToChar(char.id, { type: 'character', character: publicCharacter(char) });
      this.sendToChar(char.id, { type: 'event', kind: 'dev', text: `DEV spawned ${item.name} x${qty}.` });
      await this.broadcastState(true);
      return;
    }
    if (action === 'use') {
      const rawId = clean(msg.itemId, 40);
      const rawName = clean(msg.name, 60).toLowerCase();
      const owned = (char.loot || []).find((i) => i.id === rawId || i.name.toLowerCase() === rawName);
      const known = owned || LOOT_TABLE.find((t) => t.id === rawId || t.id === rawName || t.name.toLowerCase() === rawName);
      if (!known) {
        this.sendError(char.id, 'item_not_found');
        return;
      }
      if (owned) {
        owned.qty = (owned.qty || 1) - 1;
        if (owned.qty <= 0) char.loot = char.loot.filter((i) => i !== owned);
      }
      char.hp = Math.min(effectiveMaxHp(char), char.hp + 40);
      char.pp = Math.min(effectiveMaxPp(char), char.pp + 20);
      await this.saveAgent(char);
      this.sendToChar(char.id, { type: 'character', character: publicCharacter(char) });
      this.sendToChar(char.id, { type: 'event', kind: 'dev', text: `DEV used ${known.name}. +40 HP, +20 PP.` });
      return;
    }
    if (action === 'trade') {
      const targetId = clean(msg.toCharId, 60);
      const target = targetId ? this.getCharacter(targetId) : null;
      if (!target || target.id === char.id) {
        this.sendError(char.id, 'invalid_target');
        return;
      }
      const rawId = clean(msg.itemId, 40);
      const rawName = clean(msg.name, 60).toLowerCase();
      const wantedQty = Math.floor(clampNum(msg.qty, 1, 99, 1));
      const owned = (char.loot || []).find((i) => i.id === rawId || i.name.toLowerCase() === rawName);
      let item = null;
      let qty = wantedQty;
      if (owned) {
        qty = Math.min(wantedQty, owned.qty || 1);
        item = { ...owned };
        owned.qty = (owned.qty || 1) - qty;
        if (owned.qty <= 0) char.loot = char.loot.filter((i) => i !== owned);
      } else {
        const known = LOOT_TABLE.find((t) => t.id === rawId || t.id === rawName || t.name.toLowerCase() === rawName);
        if (!known) {
          this.sendError(char.id, 'item_not_found');
          return;
        }
        item = { ...known };
      }
      addLoot(target.loot, item, qty);
      await this.saveAgent(char);
      await this.saveCharacterLike(target);
      this.sendToChar(char.id, { type: 'character', character: publicCharacter(char) });
      this.sendToChar(char.id, { type: 'event', kind: 'dev', text: `DEV traded ${item.name} x${qty} to ${target.name}.` });
      this.sendToChar(target.id, { type: 'character', character: publicCharacter(target) });
      this.sendToChar(target.id, { type: 'event', kind: 'trade', text: `DEV ${char.name} traded you ${item.name} x${qty}.` });
      await this.broadcastState(true);
      return;
    }
    this.sendError(char.id, 'unknown_dev_action');
  }

  // ---------- interactions ----------

  async handleInteract(char, msg, rt) {
    if (this.battleForCharacter(char.id)) {
      this.sendError(char.id, 'in_battle');
      return;
    }
    const floor = await this.getFloor(char.depth, char);
    const roomIdx = clampNum(char.roomIndex, 0, Math.max(0, floor.rooms.length - 1), 0);
    const room = floor.rooms[roomIdx];
    const target = clean(msg.target, 20).toLowerCase();
    if (target === 'chest') {
      if (floor.chest.roomId !== room.id) {
        this.sendError(char.id, 'wrong_room');
        return;
      }
      if (dist2D(char, floor.chest) > INTERACT_RANGE) {
        this.sendError(char.id, 'too_far');
        return;
      }
      const res = openChest(char, floor);
      if (res.error) {
        this.sendError(char.id, res.error);
        return;
      }
      await this.saveFloorFor(floor, char);
      await this.saveCharacterLike(char);
      this.sendToChar(char.id, { type: 'character', character: publicCharacter(char) });
      this.sendToChar(char.id, { type: 'event', at: Date.now(), ...res.events[0] });
      this.broadcastEvent(floor.depth, roomIdx, { kind: 'chest', text: `${char.name} opens the reward chest. The ladder is unlocked!` }, char.id);
      rt.lastSentState = '';
      await this.broadcastState(true);
      return;
    }
    if (target === 'ladder') {
      if (floor.ladder.roomId !== room.id) {
        this.sendError(char.id, 'wrong_room');
        return;
      }
      if (dist2D(char, floor.ladder) > INTERACT_RANGE) {
        this.sendError(char.id, 'too_far');
        return;
      }
      const oldDepth = char.depth;
      const oldRoom = char.roomIndex;
      const res = descendCharacter(char, floor);
      if (res.error) {
        this.sendError(char.id, res.error);
        return;
      }
      // DRAFT pass 16 (Hour 8, F36): descending restores 10% of max PP.
      const ppGain = restorePp(char);
      await this.saveCharacterLike(char);
      const nextFloor = await this.getFloor(char.depth, char);
      rt.input = { dir: null, moving: false };
      rt.lastSentState = '';
      this.sendToChar(char.id, {
        type: 'descend',
        character: publicCharacter(char),
        floor: this.floorShell(nextFloor),
        room: this.roomStateFor(nextFloor, 0),
        events: [
          { kind: 'descend', text: `${char.name} climbs down the ladder to Depth ${nextFloor.depth}.` },
          { kind: 'floor', text: `Depth ${nextFloor.depth}: defeat every monster to unlock the reward chest, then the ladder.` },
          ...(ppGain > 0 ? [{ kind: 'pp_restore', text: `${char.name} catches a breath: +${ppGain} PP.` }] : []),
        ],
      });
      this.broadcastEvent(oldDepth, oldRoom, { kind: 'descend', text: `${char.name} descends to Depth ${nextFloor.depth}.` }, char.id);
      this.broadcastEvent(nextFloor.depth, 0, { kind: 'arrive', text: `${char.name} arrives from Depth ${oldDepth}.` }, char.id);
      await this.broadcastState(true);
      await this.ensureTick();
      return;
    }
    if (target === 'enemy') {
      const enemyId = clean(msg.id, 40);
      const enemy = floor.enemies.find((e) => e.id === enemyId && e.alive);
      if (!enemy || enemy.roomIndex !== roomIdx) {
        this.sendError(char.id, 'enemy_not_found');
        return;
      }
      if (dist2D(char, enemy) > INTERACT_RANGE) {
        this.sendError(char.id, 'too_far');
        return;
      }
      if (this.lockedEnemies.has(`${char.id}:${floor.depth}:${enemy.id}`)) {
        this.sendError(char.id, 'enemy_in_battle');
        return;
      }
      await this.startPveBattle(char, floor, enemy);
      return;
    }
    this.sendError(char.id, 'unknown_interact');
  }

  async handleChallenge(char, msg) {
    await this.syncOnlineFromSockets();
    if (this.battleForCharacter(char.id)) {
      this.sendError(char.id, 'in_battle');
      return;
    }
    const targetId = clean(msg.targetId, 40);
    if (!targetId || targetId === char.id) {
      this.sendError(char.id, 'invalid_target');
      return;
    }
    const target = this.getCharacter(targetId);
    if (!target) {
      this.sendError(char.id, 'target_not_found');
      return;
    }
    if (target.hp <= 0) {
      this.sendError(char.id, 'target_down');
      return;
    }
    if (this.battleForCharacter(target.id)) {
      this.sendError(char.id, 'target_in_battle');
      return;
    }
    if (Math.abs((char.level || 1) - (target.level || 1)) > PVP_LEVEL_GAP) {
      // DRAFT pass 19 (F42, Smokey rule): duel levels must be within 3 of each other.
      this.sendError(char.id, 'level_gap');
      return;
    }
    if (char.depth !== target.depth || char.roomIndex !== target.roomIndex) {
      this.sendError(char.id, 'target_not_in_room');
      return;
    }
    if (target.isAgent && !target.agentAccount) {
      /* dweller agents are always active */
    } else if (!this.isOnline(target.id)) {
      this.sendError(char.id, 'target_offline');
      return;
    }
    if (dist2D(char, target) > CHALLENGE_RANGE) {
      this.sendError(char.id, 'too_far');
      return;
    }
    const now = Date.now();
    if ((this.cooldowns.get(char.id) || 0) > now || (this.cooldowns.get(target.id) || 0) > now) {
      this.sendError(char.id, 'cooldown');
      return;
    }
    const floor = await this.getFloor(char.depth, char);
    const roomIdx = clampNum(char.roomIndex, 0, Math.max(0, floor.rooms.length - 1), 0);
    const battle = createPvpBattle({
      id: newId('b'),
      a: char,
      b: target,
      depth: floor.depth,
      roomId: floor.rooms[roomIdx].id,
      now,
    });
    battle.roomIndex = roomIdx;
    this.battles.set(battle.id, battle);
    for (const c of [char, target]) {
      c.moving = false;
      const rt = this.online.get(c.id);
      if (rt) rt.input = { dir: null, moving: false };
    }
    for (const c of [char, target]) {
      this.sendToChar(c.id, { type: 'battle_start', kind: 'pvp', battle: publicBattle(battle) });
    }
    this.broadcastEvent(floor.depth, roomIdx, { kind: 'pvp', text: `${char.name} challenges ${target.name}!`, battleId: battle.id }, null);
    await this.saveCharacterLike(char);
    await this.saveCharacterLike(target);
    await this.advanceBattle(battle);
  }

  async handleBattleAction(char, msg) {
    const battleId = clean(msg.battleId, 80);
    const battle = this.battles.get(battleId);
    if (!battle) {
      this.sendError(char.id, 'battle_not_found');
      return;
    }
    const actor = findCombatant(battle, char.id);
    if (!actor) {
      this.sendError(char.id, 'not_in_battle');
      return;
    }
    if (msg.action && msg.action.type === 'item') {
      const itemId = clean(msg.action.itemId, 40);
      if (!itemId || !(char.loot || []).some((i) => i.id === itemId)) {
        this.sendError(char.id, 'item_not_owned');
        return;
      }
    }
    const res = submitBattleAction(battle, char.id, msg.action);
    if (res.error) {
      this.sendError(char.id, res.error);
      return;
    }
    if (res.action.type === 'item') {
      const loot = char.loot || [];
      const idx = loot.findIndex((i) => i.id === res.action.itemId);
      if (idx >= 0) {
        const entry = loot[idx];
        if ((entry.qty || 1) <= 1) loot.splice(idx, 1);
        else entry.qty = (entry.qty || 1) - 1;
        await this.saveCharacterLike(char);
        this.sendToChar(char.id, { type: 'character', character: publicCharacter(char) });
      }
    }
    const roundBefore = battle.round;
    await this.advanceBattle(battle);
    // DRAFT FIX GATE: only wait when the round is still collecting the same round.
    // If advanceBattle resolved the round, battle_update already opened the next round.
    if (battle.phase === 'collect' && battle.round === roundBefore) {
      this.sendToChar(char.id, {
        type: 'battle_waiting',
        battleId: battle.id,
        round: battle.round,
        reason: res.action.type === 'end_turn' ? 'end_turn' : 'action',
      });
    }
  }

  async startPveBattle(char, floor, enemy) {
    if (this.battleForCharacter(char.id)) return null;
    // DRAFT PASS 5: a pack encounter pulls every living member of the pack into one battle (max 6).
    const pack = enemy.packId
      ? floor.enemies.filter((e) => e.alive && e.packId === enemy.packId && e.roomIndex === enemy.roomIndex).slice(0, 6)
      : [enemy];
    const list = pack.length ? pack : [enemy];
    const battle = createPveBattle({ id: newId('b'), character: char, enemy, enemies: list, now: Date.now() });
    battle.depth = floor.depth;
    battle.roomIndex = enemy.roomIndex;
    for (const e of list) this.lockedEnemies.add(`${char.id}:${floor.depth}:${e.id}`);
    this.battles.set(battle.id, battle);
    const rt = this.online.get(char.id);
    if (rt) rt.input = { dir: null, moving: false };
    char.moving = false;
    this.sendToChar(char.id, { type: 'battle_start', kind: 'pve', battle: publicBattle(battle) });
    this.broadcastEvent(floor.depth, enemy.roomIndex, { kind: 'battle', text: `${char.name} engages ${list.length > 1 ? `${list.length} monsters` : enemy.name}!`, battleId: battle.id }, char.id);
    await this.saveCharacterLike(char);
    await this.advanceBattle(battle);
    return battle;
  }

  fillAiActions(battle) {
    for (const side of ['A', 'B']) {
      for (const c of battle.sides[side] || []) {
        if (!c.alive || battle.pending[c.id]) continue;
        const agentActivelyDriven = c.isAgent && (!c.agentAccount || this.isOnline(c.ownerId));
        const isAi = c.isMonster || (c.isAgent && !agentActivelyDriven) || (c.ownerId && !this.isOnline(c.ownerId));
        if (!isAi) continue;
        const action = this.agentPaused() && c.isAgent ? { type: 'defend' } : chooseAutoAction(battle, c, Math.random) || { type: 'defend' };
        const res = submitBattleAction(battle, c.id, action);
        if (res.error) submitBattleAction(battle, c.id, { type: 'defend' });
      }
    }
  }

  async advanceBattle(battle, opts = {}) {
    if (!battle || !this.battles.has(battle.id)) return;
    let guard = 0;
    while (battle.phase === 'collect' && guard < 300) {
      guard += 1;
      this.fillAiActions(battle);
      if (!allActionsSubmitted(battle)) {
        await this.ensureTick();
        return;
      }
      const result = resolveBattleRound(battle, Math.random, Date.now());
      if (opts.timeoutNotice) {
        opts.timeoutNotice = false;
        const notice = 'Time up — unanswered heroes auto-guard.';
        battle.log.push(notice);
        if (battle.log.length > 80) battle.log = battle.log.slice(-80);
        result.events.unshift({ kind: 'log', text: notice, timedOut: true });
      }
      for (const side of ['A', 'B']) {
        for (const c of battle.sides[side] || []) {
          if (!c.ownerId) continue;
          this.sendToChar(c.ownerId, {
            type: 'battle_update',
            battle: publicBattle(battle),
            events: result.events,
            ended: result.ended,
            round: battle.round,
          });
        }
      }
      if (result.ended) {
        await this.finalizeBattle(battle);
        return;
      }
    }
    if (guard >= 300 && battle.phase === 'collect') {
      // Safety valve: never let a stalemate loop forever.
      battle.phase = 'ended';
      battle.winnerSide = null;
      await this.finalizeBattle(battle);
    }
  }

  async finalizeBattle(battle) {
    if (!this.battles.has(battle.id)) return;
    this.battles.delete(battle.id);
    const now = Date.now();
    if (battle.kind === 'pve') {
      const char = this.getCharacter(battle.ownerId);
      const enemyIds = battleEnemyIds(battle);
      for (const id of enemyIds) this.lockedEnemies.delete(`${battle.ownerId}:${battle.depth}:${id}`);
      if (!char) return;
      const floor = await this.getFloor(battle.depth, char);
      const packEnemies = enemyIds.map((id) => floor.enemies.find((e) => e.id === id)).filter(Boolean);
      const enemy = packEnemies[0] || null;
      const enemyLabel = packEnemies.length > 1 ? `${packEnemies.length} monsters` : enemy ? enemy.name : 'a monster';
      const roomIdx = enemy ? enemy.roomIndex : clampNum(char.roomIndex, 0, Math.max(0, floor.rooms.length - 1), 0);
      if (battle.escaped) {
        await this.saveCharacterLike(char);
        const events = [{ kind: 'fled', text: `${char.name} escapes safely.` }];
        this.sendToChar(char.id, {
          type: 'battle_end',
          battleId: battle.id,
          kind: 'pve',
          result: 'fled',
          events,
          character: publicCharacter(char),
        });
        this.broadcastEvent(floor.depth, roomIdx, {
          kind: 'battle_end',
          text: `${char.name} escapes from ${enemyLabel}.`,
          battleId: battle.id,
        }, char.id);
        await this.broadcastState(true);
        await this.ensureTick();
        return;
      }
      if (battle.winnerSide === 'A') {
        for (const e of packEnemies) {
          e.alive = false;
          e.hp = 0;
        }
        const outcome = applyPveVictory(char, battle);
        const events = outcome.events;
        if (enemy && floor.enemies.every((e) => !e.alive)) {
          if (!floor.cleared) {
            floor.cleared = true;
            floor.chest.unlocked = true;
            events.push({
              kind: 'floor_clear',
              text: `Floor ${floor.depth} is clear! The reward chest is unlocked. Open it to unlock the ladder.`,
            });
            // DRAFT pass 16 (Hour 8, F36): clearing the floor restores 10% of max PP.
            const ppGain = restorePp(char);
            if (ppGain > 0) events.push({ kind: 'pp_restore', text: `${char.name} catches a breath: +${ppGain} PP.` });
          }
        }
        await this.saveFloorFor(floor, char);
        await this.saveCharacterLike(char);
        this.sendToChar(char.id, {
          type: 'battle_end',
          battleId: battle.id,
          kind: 'pve',
          result: 'victory',
          rewards: outcome.rewards,
          events,
          character: publicCharacter(char),
        });
        this.broadcastEvent(floor.depth, roomIdx, {
          kind: 'battle_end',
          text: `${char.name} defeated ${enemyLabel}!`,
          battleId: battle.id,
        }, char.id);
      } else {
        for (const e of packEnemies) e.hp = e.maxHp;
        const outcome = applyPveDefeat(char);
        await this.saveFloorFor(floor, char);
        await this.saveCharacterLike(char);
        this.sendToChar(char.id, {
          type: 'battle_end',
          battleId: battle.id,
          kind: 'pve',
          result: 'defeat',
          keptEverything: true,
          events: outcome.events,
          character: publicCharacter(char),
        });
        this.broadcastEvent(floor.depth, roomIdx, {
          kind: 'battle_end',
          text: `${char.name} fell to ${enemyLabel} and wakes at the camp with half HP, keeping gear, gold and items.`,
          battleId: battle.id,
        }, char.id);
      }
      await this.broadcastState(true);
      await this.ensureTick();
      return;
    }

    // PvP: winner takes all loser loot + accumulated XP pool only; loser keeps level, stats and gold.
    const sideWinner = battle.winnerSide === 'A' ? 'A' : battle.winnerSide === 'B' ? 'B' : null;
    if (!sideWinner) {
      this.broadcastState(true);
      return;
    }
    const loserSide = sideWinner === 'A' ? 'B' : 'A';
    const winnerId = battle.sides[sideWinner][0]?.ownerId;
    const loserId = battle.sides[loserSide][0]?.ownerId;
    const winner = this.getCharacter(winnerId);
    const loser = this.getCharacter(loserId);
    if (!winner || !loser) {
      await this.broadcastState(true);
      return;
    }
    const outcome = applyPvpVictory(battle, sideWinner, winner, loser);
    await this.saveCharacterLike(winner);
    await this.saveCharacterLike(loser);
    this.cooldowns.set(winner.id, now + 1500);
    this.cooldowns.set(loser.id, now + 1500);
    this.sendToChar(winner.id, {
      type: 'battle_end',
      battleId: battle.id,
      kind: 'pvp',
      result: 'victory',
      winnerId: winner.id,
      loserId: loser.id,
      transfers: outcome.transfers,
      events: outcome.events,
      character: publicCharacter(winner),
      opponent: publicCharacter(loser),
    });
    this.sendToChar(loser.id, {
      type: 'battle_end',
      battleId: battle.id,
      kind: 'pvp',
      result: 'defeat',
      winnerId: winner.id,
      loserId: loser.id,
      transfers: outcome.transfers,
      events: outcome.events,
      character: publicCharacter(loser),
      opponent: publicCharacter(winner),
    });
    const floor = await this.getFloor(battle.depth, winner);
    const roomIdx = battle.roomIndex != null ? battle.roomIndex : this.roomIndexFromId(floor, battle.roomId);
    this.broadcastEvent(battle.depth, roomIdx, {
      kind: 'battle_end',
      text: `${winner.name} defeated ${loser.name} and claimed their loot and XP!`,
      battleId: battle.id,
    }, null);
    await this.broadcastState(true);
    await this.ensureTick();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return json({ ok: true, service: 'legend-of-promise-depths', durableObject: 'DepthsRoom', roomId: ROOM_ID, protocol: PROTOCOL_VERSION });
    }
    if (url.pathname === '/api/lop/depths' || url.pathname.startsWith('/api/lop/depths/')) {
      const ns = env && env.DEPTHS_ROOM;
      if (!ns) return json({ ok: false, error: 'depths_unavailable', detail: 'DEPTHS_ROOM binding missing' }, 503);
      const stub = typeof ns.getByName === 'function' ? ns.getByName(ROOM_ID) : ns.get(ns.idFromName(ROOM_ID));
      return stub.fetch(request);
    }
    return json({ ok: false, error: 'not_found' }, 404);
  },
};
