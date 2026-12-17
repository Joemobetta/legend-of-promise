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
  DIR_VEC,
  heroList,
  makeCharacter,
  normalizeCharacter,
  publicCharacter,
  publicFloor,
  publicBattle,
  generateFloor,
  tryMove,
  blockedAt,
  solidRectsForRoom,
  randomWanderTarget,
  dist2D,
  createPveBattle,
  createPvpBattle,
  findCombatant,
  submitBattleAction,
  allActionsSubmitted,
  chooseAutoAction,
  resolveBattleRound,
  respawnAtEntry,
  applyPveVictory,
  applyPveDefeat,
  applyPvpVictory,
  openChest,
  descendCharacter,
  clampNum,
} from './game.js';

const ROOM_ID = 'depths';
const KEY = {
  meta: 'depths:meta',
  char: (id) => `depths:character:${id}`,
  agent: (id) => `depths:agent:${id}`,
  token: (hash) => `depths:token:${hash}`,
  floor: (depth) => `depths:floor:${depth}`,
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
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
    isAgent: !!c.isAgent,
    level: c.level,
    element: c.element,
    x: Math.round(c.x * 10) / 10,
    y: Math.round(c.y * 10) / 10,
    facing: c.facing || 'down',
    moving: !!c.moving,
    hp: c.hp,
    maxHp: c.maxHp,
    pp: c.pp,
    maxPp: c.maxPp,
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
        this.agents.set(c.id, c);
      }
    }
    this._loaded = true;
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

  async getFloor(depth) {
    const d = Math.max(1, Math.floor(Number(depth) || 1));
    let floor = this.floors.get(d);
    if (floor) return floor;
    floor = await this.storage.get(KEY.floor(d));
    if (!floor) {
      floor = generateFloor(d, this.meta.worldSeed || DEPTHS_WORLD_SEED);
      floor.createdAt = Date.now();
      await this.storage.put(KEY.floor(d), floor);
    }
    if (!this.meta.floors.includes(d)) {
      this.meta.floors.push(d);
      await this.saveMeta();
    }
    this.floors.set(d, floor);
    return floor;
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
    return this.characters.get(id) || null;
  }

  onlineList() {
    const list = [];
    for (const [charId, rt] of this.online) {
      const c = this.characters.get(charId);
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
      if (att.charId && this.characters.has(att.charId)) live.set(att.charId, ws);
    }
    for (const [charId, rt] of [...this.online]) {
      const ws = live.get(charId);
      if (ws) rt.ws = ws;
      else if (!rt.ws) this.online.delete(charId);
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
    return publicFloor(floor, { includeEnemies: false });
  }

  roomStateFor(floor, roomIndex) {
    const idx = clampNum(roomIndex, 0, ROOM_COUNT - 1, 0);
    const room = floor.rooms[idx];
    const players = [];
    const agents = [];
    for (const [charId, rt] of this.online) {
      const c = this.characters.get(charId);
      if (!c || !rt.ws) continue;
      if (c.depth === floor.depth && clampNum(c.roomIndex, 0, ROOM_COUNT - 1, 0) === idx) players.push(publicActor(c));
    }
    for (const a of this.agents.values()) {
      if (a.depth === floor.depth && clampNum(a.roomIndex, 0, ROOM_COUNT - 1, 0) === idx) agents.push(publicActor(a));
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
      }));
    return {
      depth: floor.depth,
      roomIndex: idx,
      roomId: room.id,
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
      if (path === '/floor' && method === 'GET') return await this.handleGetFloor(url);
      if (path === '/leaderboard' && method === 'GET') return this.handleLeaderboard();
      if (path === '/agents' && method === 'POST') return await this.handleCreateAgent(request);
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
      online: this.onlineList().length,
      activeBattles: this.battles.size,
      floorsVisited: this.meta.floors.length,
      deepestDepth: deepest,
      pausedAll: false,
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
    const character = id ? this.characters.get(id) : null;
    if (!character) return json({ ok: false, error: 'character_not_found' }, 404);
    return json({ ok: true, character: publicCharacter(character) });
  }

  async handleGetCharacter(url, request) {
    const char = await this.authChar(url, request);
    if (!char) return json({ ok: false, error: 'invalid_token' }, 401);
    return json({ ok: true, character: publicCharacter(char) });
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
        level: c.level,
        exp: c.exp,
        deepestDepth: c.deepestDepth || 1,
        pvpWins: c.pvpWins || 0,
      }));
    return json({ ok: true, leaderboard: list });
  }

  async handleCreateAgent(request) {
    const expectedKey = this.env && this.env.LOP_DEPTHS_AGENT_KEY;
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, 400);
    }
    body = body && typeof body === 'object' ? body : {};
    if (expectedKey && clean(body.key, 200) !== expectedKey) return json({ ok: false, error: 'agent_key_required' }, 401);
    const name = cleanName(body.name) || 'Nyx';
    if (this.nameTaken(name)) return json({ ok: false, error: 'name_taken' }, 409);
    const hero = HEROES[body.hero] ? body.hero : 'sellis';
    const id = newId('a');
    const agent = makeCharacter({ id, name, hero, isAgent: true });
    agent.isAgent = true;
    agent.autonomy = ['dwell', 'observe'].includes(body.autonomy) ? body.autonomy : 'dwell';
    agent.x = 200;
    agent.y = 256;
    this.meta.agentIds.push(id);
    await this.saveMeta();
    this.agents.set(id, agent);
    await this.saveAgent(agent);
    return json({ ok: true, agent: publicCharacter(agent) });
  }

  // ---------- WebSocket ----------

  async handleWebSocket(request, url) {
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
      return json({ ok: false, error: 'expected_websocket' }, 426);
    }
    const char = await this.authChar(url, request);
    if (!char) return json({ ok: false, error: 'invalid_token' }, 401);
    for (const other of this.ctx.getWebSockets()) {
      let att = {};
      try {
        att = other.deserializeAttachment?.() || {};
      } catch {
        att = {};
      }
      if (att.charId === char.id) {
        try {
          other.close(4001, 'replaced');
        } catch {
          /* ignore */
        }
      }
    }
    if (char.hp <= 0) respawnAtEntry(char, true);
    const floor = await this.getFloor(char.depth);
    char.roomIndex = clampNum(char.roomIndex, 0, ROOM_COUNT - 1, 0);
    const room = floor.rooms[char.roomIndex];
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
      you: { charId: char.id, name: char.name, isAgent: false },
      character: publicCharacter(char),
      floor: this.floorShell(floor),
      room: this.roomStateFor(floor, char.roomIndex),
    };
    try {
      server.send(JSON.stringify(welcome));
    } catch {
      /* ignore */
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
    if (!charId) return;
    const char = this.characters.get(charId);
    if (!char) return;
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
    try {
      const safeCode = typeof code === 'number' && code >= 1000 && code <= 4999 && code !== 1005 && code !== 1006 ? code : 1000;
      ws.close(safeCode, '');
    } catch {
      /* already closed */
    }
    let att = {};
    try {
      att = ws.deserializeAttachment?.() || {};
    } catch {
      att = {};
    }
    const charId = att.charId;
    if (!charId) return;
    const still = this.ctx.getWebSockets().some((o) => o !== ws && (o.deserializeAttachment?.()?.charId === charId));
    if (still) return;
    const char = this.characters.get(charId);
    this.online.delete(charId);
    if (!char) return;
    char.moving = false;
    await this.saveCharacter(char).catch(() => {});
    const battle = this.battleForCharacter(charId);
    if (battle) {
      try {
        await this.advanceBattle(battle);
      } catch {
        /* ignore */
      }
    }
    const floor = await this.getFloor(char.depth).catch(() => null);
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
    const floorCache = new Map();
    const getF = async (d) => {
      if (!floorCache.has(d)) floorCache.set(d, await this.getFloor(d));
      return floorCache.get(d);
    };

    // Move connected players from their input intent only (server-authoritative).
    for (const [charId, rt] of this.online) {
      const char = this.characters.get(charId);
      if (!char || !rt.ws) continue;
      if (this.battleForCharacter(charId)) {
        char.moving = false;
        continue;
      }
      if (char.hp <= 0) {
        respawnAtEntry(char, true);
        dirty.add(charId);
        continue;
      }
      const inp = rt.input || {};
      const prevRoom = clampNum(char.roomIndex, 0, ROOM_COUNT - 1, 0);
      if (inp.moving && inp.dir && DIR_VEC[inp.dir]) {
        const floor = await getF(char.depth);
        const room = floor.rooms[prevRoom];
        const [vx, vy] = DIR_VEC[inp.dir];
        const step = HERO_SPEED * dt;
        let moved = tryMove(char, vx * step, vy * step, room, floor);
        char.facing = inp.dir;
        let changedRoom = false;
        if (room.doorEast && char.x >= room.bounds.maxX - HERO_RADIUS - 0.6 && inp.dir === 'right') {
          const next = prevRoom + 1;
          char.roomIndex = next;
          char.x = floor.rooms[next].bounds.minX + HERO_RADIUS + 10;
          char.facing = 'right';
          moved = true;
          changedRoom = true;
          rt.lastSentState = '';
          this.sendToChar(charId, { type: 'room', character: publicCharacter(char), floor: this.floorShell(floor), room: this.roomStateFor(floor, next) });
          this.broadcastEvent(floor.depth, prevRoom, { kind: 'leave_room', text: `${char.name} moves deeper.`, charId }, charId);
          this.broadcastEvent(floor.depth, next, { kind: 'enter_room', text: `${char.name} enters the room.`, charId }, charId);
        } else if (room.doorWest && char.x <= room.bounds.minX + HERO_RADIUS + 0.6 && inp.dir === 'left') {
          const next = prevRoom - 1;
          char.roomIndex = next;
          char.x = floor.rooms[next].bounds.maxX - HERO_RADIUS - 10;
          char.facing = 'left';
          moved = true;
          changedRoom = true;
          rt.lastSentState = '';
          this.sendToChar(charId, { type: 'room', character: publicCharacter(char), floor: this.floorShell(floor), room: this.roomStateFor(floor, next) });
          this.broadcastEvent(floor.depth, prevRoom, { kind: 'leave_room', text: `${char.name} steps back.`, charId }, charId);
          this.broadcastEvent(floor.depth, next, { kind: 'enter_room', text: `${char.name} enters the room.`, charId }, charId);
        }
        if (changedRoom) {
          await this.saveCharacter(char);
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
      const char = this.characters.get(charId);
      if (!char) continue;
      if (!rt || !rt.lastPersistAt || now - rt.lastPersistAt > 2000) {
        if (rt) rt.lastPersistAt = now;
        await this.saveCharacter(char);
      }
    }

    // Agent NPC dwellers: patrol their room, fight nearby monsters, keep their own progress.
    for (const agent of this.agents.values()) {
      if (this.battleForCharacter(agent.id)) {
        agent.moving = false;
        continue;
      }
      if (agent.hp <= 0) {
        respawnAtEntry(agent, true);
        await this.saveAgent(agent);
        continue;
      }
      const floor = await getF(agent.depth);
      const roomIdx = clampNum(agent.roomIndex, 0, ROOM_COUNT - 1, 0);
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
          (e) => e.alive && e.roomIndex === roomIdx && !this.lockedEnemies.has(`${floor.depth}:${e.id}`) && dist2D(agent, e) <= 420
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
      if (now >= battle.expiresAt) {
        for (const side of ['A', 'B']) {
          for (const c of battle.sides[side] || []) {
            if (!c.alive || battle.pending[c.id]) continue;
            const action = chooseAutoAction(battle, c, Math.random) || { type: 'defend' };
            const res = submitBattleAction(battle, c.id, action);
            if (res.error) submitBattleAction(battle, c.id, { type: 'defend' });
          }
        }
        await this.advanceBattle(battle);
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
      const c = this.characters.get(charId);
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
      const char = this.characters.get(charId);
      if (!char || !rt.ws) continue;
      const key = `${char.depth}:${char.roomIndex}`;
      if (!groups.has(key)) groups.set(key, { depth: char.depth, roomIndex: char.roomIndex, sockets: [] });
      groups.get(key).sockets.push({ rt, ws: rt.ws });
    }
    for (const group of groups.values()) {
      const floor = await this.getFloor(group.depth);
      const payload = JSON.stringify({ type: 'state', ...this.roomStateFor(floor, group.roomIndex) });
      for (const { rt, ws } of group.sockets) {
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

  // ---------- interactions ----------

  async handleInteract(char, msg, rt) {
    if (this.battleForCharacter(char.id)) {
      this.sendError(char.id, 'in_battle');
      return;
    }
    const floor = await this.getFloor(char.depth);
    const roomIdx = clampNum(char.roomIndex, 0, ROOM_COUNT - 1, 0);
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
      await this.saveFloor(floor);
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
      await this.saveCharacterLike(char);
      const nextFloor = await this.getFloor(char.depth);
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
      if (this.lockedEnemies.has(`${floor.depth}:${enemy.id}`)) {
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
    if (char.depth !== target.depth || char.roomIndex !== target.roomIndex) {
      this.sendError(char.id, 'target_not_in_room');
      return;
    }
    if (!target.isAgent && !this.isOnline(target.id)) {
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
    const floor = await this.getFloor(char.depth);
    const roomIdx = clampNum(char.roomIndex, 0, ROOM_COUNT - 1, 0);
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
    const res = submitBattleAction(battle, char.id, msg.action);
    if (res.error) {
      this.sendError(char.id, res.error);
      return;
    }
    await this.advanceBattle(battle);
    if (battle.phase === 'collect') {
      this.sendToChar(char.id, { type: 'battle_waiting', battleId: battle.id, round: battle.round });
    }
  }

  async startPveBattle(char, floor, enemy) {
    if (this.battleForCharacter(char.id)) return null;
    const battle = createPveBattle({ id: newId('b'), character: char, enemy, now: Date.now() });
    battle.depth = floor.depth;
    battle.roomIndex = enemy.roomIndex;
    this.lockedEnemies.add(`${floor.depth}:${enemy.id}`);
    this.battles.set(battle.id, battle);
    const rt = this.online.get(char.id);
    if (rt) rt.input = { dir: null, moving: false };
    char.moving = false;
    this.sendToChar(char.id, { type: 'battle_start', kind: 'pve', battle: publicBattle(battle) });
    this.broadcastEvent(floor.depth, enemy.roomIndex, { kind: 'battle', text: `${char.name} engages ${enemy.name}!`, battleId: battle.id }, char.id);
    await this.saveCharacterLike(char);
    await this.advanceBattle(battle);
    return battle;
  }

  fillAiActions(battle) {
    for (const side of ['A', 'B']) {
      for (const c of battle.sides[side] || []) {
        if (!c.alive || battle.pending[c.id]) continue;
        const isAi = c.isMonster || c.isAgent || (c.ownerId && !this.isOnline(c.ownerId));
        if (!isAi) continue;
        const action = chooseAutoAction(battle, c, Math.random) || { type: 'defend' };
        const res = submitBattleAction(battle, c.id, action);
        if (res.error) submitBattleAction(battle, c.id, { type: 'defend' });
      }
    }
  }

  async advanceBattle(battle) {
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
      if (!char) {
        this.lockedEnemies.delete(`${battle.depth}:${battle.enemyId}`);
        return;
      }
      this.lockedEnemies.delete(`${battle.depth}:${battle.enemyId}`);
      const floor = await this.getFloor(battle.depth);
      const enemy = floor.enemies.find((e) => e.id === battle.enemyId) || null;
      const roomIdx = enemy ? enemy.roomIndex : clampNum(char.roomIndex, 0, ROOM_COUNT - 1, 0);
      if (battle.winnerSide === 'A') {
        if (enemy) {
          enemy.alive = false;
          enemy.hp = 0;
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
          }
        }
        await this.saveFloor(floor);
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
          text: `${char.name} defeated ${enemy ? enemy.name : 'a monster'}!`,
          battleId: battle.id,
        }, char.id);
      } else {
        if (enemy) enemy.hp = enemy.maxHp;
        const outcome = applyPveDefeat(char);
        await this.saveFloor(floor);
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
          text: `${char.name} fell to ${enemy ? enemy.name : 'a monster'} and returns to the entrance.`,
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
    const floor = await this.getFloor(battle.depth);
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
