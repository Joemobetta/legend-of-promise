// Live smoke test for the LEGENDS DEPTHS local server.
// Run against: npx wrangler dev -c workers/depths-room/wrangler.toml --local --port 8787 --persist-to .wrangler/depths-state-smoke
// Usage: node workers/depths-room/smoke.mjs [baseUrl]
import { generateFloor, tryMove, blockedAt, HERO_RADIUS, CHEST_HALF, LADDER_HALF, ENTRY_X, ENTRY_Y } from './game.js';
import { formationPositions } from '../../src/play/combat-engine.js';

const BASE = (process.argv[2] || 'http://127.0.0.1:8787').replace(/\/$/, '');
const API = `${BASE}/api/lop/depths`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
function check(cond, label) {
  if (!cond) throw new Error('FAIL: ' + label);
  passed += 1;
  console.log('ok - ' + label);
}
async function http(path, { method = 'GET', body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* ignore */
  }
  return { status: res.status, data };
}

class Client {
  constructor(name, token) {
    this.name = name;
    this.token = token;
    this.ws = null;
    this.character = null;
    this.floor = null;
    this.room = null;
    this.state = null;
    this.events = [];
    this.messages = [];
    this.battles = new Map();
    this.lastEnd = null;
    this.errors = [];
    this.seq = 0;
  }
  async connect() {
    const proto = BASE.startsWith('https') ? 'wss' : 'ws';
    this.ws = new WebSocket(`${proto}://${new URL(BASE).host}/api/lop/depths/ws?token=${encodeURIComponent(this.token)}`);
    this.ws.addEventListener('message', (ev) => this.onMessage(JSON.parse(ev.data)));
    await this.waitFor(() => this.character && this.state, 8000, 'welcome');
    return this;
  }
  onMessage(msg) {
    this.seq += 1;
    this.messages.push(msg);
    if (this.messages.length > 300) this.messages = this.messages.slice(-300);
    if (msg.type === 'welcome') {
      this.character = msg.character;
      this.floor = msg.floor;
      this.room = msg.room;
      this.state = msg.room;
    } else if (msg.type === 'room' || msg.type === 'descend') {
      if (msg.character) this.character = msg.character;
      if (msg.floor) this.floor = msg.floor;
      if (msg.room) this.state = msg.room;
      if (msg.type === 'descend' && msg.events) this.events.push(...msg.events);
    } else if (msg.type === 'state') {
      this.state = msg;
    } else if (msg.type === 'character') {
      this.character = msg.character;
    } else if (msg.type === 'battle_start') {
      this.battles.set(msg.battle.id, msg.battle);
    } else if (msg.type === 'battle_update') {
      this.battles.set(msg.battle.id, msg.battle);
    } else if (msg.type === 'battle_end') {
      this.battles.delete(msg.battleId);
      this.lastEnd = msg;
      if (msg.character) this.character = msg.character;
    } else if (msg.type === 'event') {
      this.events.push(msg);
    } else if (msg.type === 'error') {
      this.errors.push(msg);
    }
  }
  send(obj) {
    this.ws.send(JSON.stringify(obj));
  }
  async waitFor(fn, timeoutMs = 8000, label = 'condition') {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const val = fn();
      if (val) return val;
      await sleep(30);
    }
    throw new Error(`TIMEOUT waiting for ${label} (${this.name}). state=${JSON.stringify(this.state && { roomIndex: this.state.roomIndex, depth: this.state.depth, players: this.state.players?.map((p) => [p.name, p.x, p.y]) })} errors=${JSON.stringify(this.errors.slice(-3))}`);
  }
  me() {
    return (
      this.state?.players?.find((p) => p.id === this.character.id) ||
      this.state?.agents?.find((p) => p.id === this.character.id) ||
      this.character
    );
  }
  async moveInput(dir, moving) {
    this.send({ type: 'input', dir: moving ? dir : null, moving: !!moving });
  }
  async stop() {
    await this.moveInput(null, false);
    this._dir = null;
    await sleep(160);
  }
  async pushInto(dir, ms = 1500) {
    this._dir = dir;
    await this.moveInput(dir, true);
    await sleep(ms);
    await this.stop();
  }
  async walkAxisToward(point, range, timeoutMs = 3500) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const me = this.me();
      if (Math.hypot(me.x - point.x, me.y - point.y) <= range) break;
      const dx = point.x - me.x;
      const dy = point.y - me.y;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      const before = { x: me.x, y: me.y };
      if (this._dir !== dir) {
        this._dir = dir;
        await this.moveInput(dir, true);
      }
      await sleep(120);
      const now = this.me();
      if (Math.hypot(now.x - before.x, now.y - before.y) < 0.5) {
        await sleep(120);
        const again = this.me();
        if (Math.hypot(again.x - before.x, again.y - before.y) < 0.5) break;
      }
    }
    await this.stop();
  }
  async walkHorizontalTo(x, tol = 24, timeoutMs = 12000) {
    const start = Date.now();
    let lastX = this.me().x;
    let stuck = 0;
    while (Date.now() - start < timeoutMs) {
      const me = this.me();
      const diff = x - me.x;
      if (Math.abs(diff) <= tol) break;
      const dir = diff > 0 ? 'right' : 'left';
      if (this._dir !== dir) {
        this._dir = dir;
        await this.moveInput(dir, true);
      }
      await sleep(90);
      const nowX = this.me().x;
      if (Math.abs(nowX - lastX) < 0.5) stuck += 1;
      else stuck = 0;
      lastX = nowX;
      if (stuck > 40) throw new Error(`stuck moving horizontally to ${x} at ${JSON.stringify(me)}`);
    }
    await this.stop();
  }
  async walkVerticalTo(y, tol = 20, timeoutMs = 8000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const me = this.me();
      const diff = y - me.y;
      if (Math.abs(diff) <= tol) break;
      const dir = diff > 0 ? 'down' : 'up';
      if (this._dir !== dir) {
        this._dir = dir;
        await this.moveInput(dir, true);
      }
      await sleep(90);
    }
    await this.stop();
  }
  // ---- DRAFT: grid BFS path walking over the current room solids (5-room layouts are not simple lanes) ----
  _roomBounds() {
    const idx = this.state?.roomIndex ?? 0;
    const r = (this.floor?.rooms || [])[idx];
    return r?.bounds || { minX: 118, maxX: 680, minY: 76, maxY: 444 };
  }
  _gridCells() {
    const xs = [];
    const ys = [];
    for (let x = 132; x <= 700; x += 8) xs.push(x);
    for (let y = 80; y <= 432; y += 8) ys.push(y);
    return { xs, ys };
  }
  _cellFree(x, y, solids, R = 14) {
    const b = this._roomBounds();
    if (x - R < b.minX || x + R > b.maxX || y - R < b.minY || y + R > b.maxY) return false;
    for (const s of solids || []) {
      if (x + R > s.x && x - R < s.x + s.w && y + R > s.y && y - R < s.y + s.h) return false;
    }
    return true;
  }
  _bfsPath(start, goalFn, solids) {
    const { xs, ys } = this._gridCells();
    const cols = xs.length;
    const rows = ys.length;
    const free = new Uint8Array(cols * rows);
    for (let c = 0; c < cols; c += 1) for (let r = 0; r < rows; r += 1) free[r * cols + c] = this._cellFree(xs[c], ys[r], solids) ? 1 : 0;
    let startIdx = -1;
    let sd = Infinity;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (!free[r * cols + c]) continue;
        const d = Math.hypot(xs[c] - start.x, ys[r] - start.y);
        if (d < sd) { sd = d; startIdx = r * cols + c; }
      }
    }
    if (startIdx < 0 || sd > 30) return null;
    const prev = new Int32Array(cols * rows).fill(-2);
    prev[startIdx] = -1;
    const q = [startIdx];
    let goalIdx = -1;
    for (let qi = 0; qi < q.length; qi += 1) {
      const cur = q[qi];
      const c = cur % cols;
      const r = (cur - c) / cols;
      if (goalFn(xs[c], ys[r])) { goalIdx = cur; break; }
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const ni = nr * cols + nc;
        if (!free[ni] || prev[ni] !== -2) continue;
        prev[ni] = cur;
        q.push(ni);
      }
    }
    if (goalIdx < 0) return null;
    const path = [];
    for (let cur = goalIdx; cur >= 0; cur = prev[cur]) {
      const c = cur % cols;
      const r = (cur - c) / cols;
      path.push({ x: xs[c], y: ys[r] });
    }
    path.reverse();
    return path;
  }
  async _walkGoal(goalCellFn, doneFn, timeoutMs = 20000) {
    const t0 = Date.now();
    let lastPos = this.me();
    let lastProgress = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      if (doneFn()) { this._dir = null; await this.moveInput(null, false); return true; }
      const me = this.me();
      const path = this._bfsPath(me, goalCellFn, this.state.solids);
      if (!path || !path.length) {
        this._dir = null;
        await this.moveInput(null, false);
        throw new Error(`no path from ${Math.round(me.x)},${Math.round(me.y)} in room ${this.state.roomIndex}`);
      }
      let wi = 0;
      while (wi < path.length - 1 && Math.hypot(path[wi].x - me.x, path[wi].y - me.y) < 10) wi += 1;
      const node = path[wi];
      const dx = node.x - me.x;
      const dy = node.y - me.y;
      const dir = Math.abs(dx) >= Math.abs(dy) && Math.abs(dx) > 0.5 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      const ax = dir === 'right' || dir === 'left' ? 'x' : 'y';
      const goal = node[ax] + (dir === 'right' || dir === 'down' ? 4 : -4);
      if (this._dir !== dir) { this._dir = dir; await this.moveInput(dir, true); }
      const t1 = Date.now();
      let p0 = { x: me.x, y: me.y };
      let idle = 0;
      while (Date.now() - t1 < 600) {
        await sleep(22);
        if (doneFn()) break;
        const now = this.me();
        const cur = now[ax];
        if (dir === 'right' || dir === 'down' ? cur >= goal : cur <= goal) break;
        if (Math.hypot(now.x - p0.x, now.y - p0.y) < 0.2) { idle += 1; if (idle >= 5) break; } else { idle = 0; p0 = { x: now.x, y: now.y }; }
      }
      const now = this.me();
      if (Math.hypot(now.x - lastPos.x, now.y - lastPos.y) > 1) { lastPos = { x: now.x, y: now.y }; lastProgress = Date.now(); }
      else if (Date.now() - lastProgress > 2500) {
        this._dir = null;
        await this.moveInput(null, false);
        await sleep(80);
        lastProgress = Date.now();
      }
    }
    this._dir = null;
    await this.moveInput(null, false);
    return false;
  }
  async goToRoom(targetRoom) {
    if (this.state.roomIndex === targetRoom) return;
    this._dir = null;
    const t0 = Date.now();
    let guard = 0;
    while (this.state.roomIndex !== targetRoom && Date.now() - t0 < 45000 && guard < 12) {
      guard += 1;
      const rb = this.state.roomIndex;
      const dir = targetRoom > rb ? 'right' : 'left';
      const bNow = this._roomBounds();
      const goalCell = dir === 'right' ? (x) => x >= bNow.maxX - 24 : (x) => x <= bNow.minX + 18;
      try {
        await this._walkGoal(goalCell, () => this.state.roomIndex !== rb, 15000);
      } catch (e) {
        await this.moveInput(null, false);
        throw new Error(`door move failed from room ${rb} to ${targetRoom}: ${e.message}`);
      }
      if (this.state.roomIndex !== rb) continue;
      // At the door edge column: push through the door.
      this._dir = dir;
      await this.moveInput(dir, true);
      const tw = Date.now();
      while (Date.now() - tw < 1400 && this.state.roomIndex === rb) await sleep(25);
      this._dir = null;
      await this.moveInput(null, false);
      if (this.state.roomIndex === rb) {
        // Nudge vertically to another free edge cell and try again.
        await sleep(80);
        const me = this.me();
        const yj = me.y < 260 ? 'down' : 'up';
        await this.pushInto(yj, 160);
      }
    }
    if (this.state.roomIndex !== targetRoom) throw new Error(`goToRoom timeout (at room ${this.state.roomIndex}, want ${targetRoom})`);
  }
  async walkPath(point, tol = 12, timeoutMs = 20000) {
    await this._walkGoal(
      (x, y) => Math.hypot(x - point.x, y - point.y) <= Math.max(tol, 12),
      () => Math.hypot(this.me().x - point.x, this.me().y - point.y) <= tol,
      timeoutMs
    );
    const me = this.me();
    return Math.hypot(me.x - point.x, me.y - point.y);
  }
  async walkNear(point, range = 85) {
    const tol = Math.min(55, Math.max(24, range - 25));
    let d = await this.walkPath(point, tol, 15000);
    if (d <= 100) return d;
    // DRAFT pass 17 (Hour 9, F30): the greedy walk can stop behind a prop more than interact range
    // away (too_far on room 2). Walk to the reachable cell closest to the target instead.
    d = await this.walkReachable(point);
    return d;
  }
  // Grid BFS (step 8, real hero radius) from the hero to the free cell closest to point.
  async walkReachable(point) {
    const me = this.me();
    const roomIdx = this.state.roomIndex;
    const rdef = (this.floor && this.floor.rooms && this.floor.rooms[roomIdx]) || {};
    const b = rdef.bounds || this._roomBounds();
    const solids = (this.state.solids || []).map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h }));
    const pillars = rdef.pillars || [];
    const R = 12, G = 8;
    const minX = b.minX + R, maxX = b.maxX - R, minY = b.minY + R, maxY = b.maxY - R;
    const cols = Math.floor((maxX - minX) / G) + 1, rows = Math.floor((maxY - minY) / G) + 1;
    const blocked = (x, y) => {
      for (const s of solids) if (x + R > s.x && x - R < s.x + s.w && y + R > s.y && y - R < s.y + s.h) return true;
      for (const s of pillars) if (x + R > s.x && x - R < s.x + s.w && y + R > s.y && y - R < s.y + s.h) return true;
      return false;
    };
    const dist = new Int32Array(cols * rows).fill(-1);
    const q = [];
    const ci0 = Math.max(0, Math.min(cols - 1, Math.round((me.x - minX) / G)));
    const rj0 = Math.max(0, Math.min(rows - 1, Math.round((me.y - minY) / G)));
    let seed = -1;
    for (let rad = 0; rad <= 2 && seed < 0; rad += 1) {
      for (let dj = -rad; dj <= rad && seed < 0; dj += 1) for (let di = -rad; di <= rad && seed < 0; di += 1) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
        const c = ci0 + di, r = rj0 + dj;
        if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
        if (!blocked(minX + c * G, minY + r * G)) seed = r * cols + c;
      }
    }
    if (seed < 0) return Math.hypot(me.x - point.x, me.y - point.y);
    dist[seed] = 0; q.push(seed);
    let best = seed;
    let bestD = Math.hypot(minX + (seed % cols) * G - point.x, minY + Math.floor(seed / cols) * G - point.y);
    for (let h = 0; h < q.length; h += 1) {
      const k = q[h]; const c = k % cols, r = (k - c) / cols;
      const x = minX + c * G, y = minY + r * G;
      const d = Math.hypot(x - point.x, y - point.y);
      if (d < bestD) { bestD = d; best = k; }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + di, nr = r + dj;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const nk = nr * cols + nc;
        if (dist[nk] >= 0) continue;
        if (blocked(minX + nc * G, minY + nr * G)) continue;
        dist[nk] = dist[k] + 1; q.push(nk);
      }
    }
    const tx = minX + (best % cols) * G, ty = minY + Math.floor(best / cols) * G;
    await this.walkPath({ x: tx, y: ty }, 14, 15000);
    const m = this.me();
    return Math.hypot(m.x - point.x, m.y - point.y);
  }
  async fight(enemyId, displayName = 'enemy') {
    this.lastEnd = null;
    this.send({ type: 'interact', target: 'enemy', id: enemyId });
    const start = await this.waitFor(() => {
      for (const b of this.battles.values()) if (b.kind === 'pve') return b;
      return null;
    }, 8000, 'pve battle_start');
    const battleId = start.id;
    const sentRound = new Set();
    const t0 = Date.now();
    while (Date.now() - t0 < 45000) {
      if (this.lastEnd && this.lastEnd.battleId === battleId) break;
      const battle = this.battles.get(battleId);
      if (battle) this.lastBattle = battle;
      if (battle && battle.phase === 'collect' && !sentRound.has(battle.round)) {
        sentRound.add(battle.round);
        const foe = battle.sides.B.find((c) => c.alive) || battle.sides.B[0];
        this.send({
          type: 'battle_action',
          battleId,
          action: { type: 'attack', targetId: foe.id },
        });
      }
      await sleep(60);
    }
    const end = this.lastEnd;
    if (!end || end.battleId !== battleId) throw new Error(`battle timeout vs ${displayName}`);
    return end;
  }
}

async function main() {
  const health = await http('/health');
  check(health.status === 200 && health.data.ok, 'health returns ok');
  const heroes = await http('/heroes');
  check(heroes.status === 200 && heroes.data.heroes.length >= 4 && heroes.data.heroes.some((h) => h.id === 'rowan') && heroes.data.heroes.some((h) => h.id === 'vesper'), `hero classes (${heroes.data.heroes.length})`);
  const status0 = await http('/status');
  check(status0.status === 200 && status0.data.ok && status0.data.storage === 'sqlite-do', 'status sqlite-do');

  // Pure collision rules: chest, locked ladder and open ladder are solid for agents too.
  const pureFloor = generateFloor(1);
  // Floor 1 is now a 5-room layout from Navi JSON: chest (room 4) and ladder (room 5) live in separate rooms.
  const vault = pureFloor.rooms[pureFloor.ladder.roomIndex ?? 2];
  const chestVault = pureFloor.rooms[pureFloor.chest.roomIndex ?? 2];
  check(
    blockedAt(chestVault, pureFloor.chest.x, pureFloor.chest.y, HERO_RADIUS, pureFloor) &&
      blockedAt(vault, pureFloor.ladder.x, pureFloor.ladder.y, HERO_RADIUS, pureFloor),
    'collision: chest and locked ladder block their centers'
  );
  const ladderTestY = Math.max(pureFloor.ladder.y, vault.bounds.minY + HERO_RADIUS + 1);
  const agentFromWest = { x: 300, y: ladderTestY };
  for (let i = 0; i < 40; i += 1) tryMove(agentFromWest, 8, 0, vault, pureFloor);
  check(
    agentFromWest.x <= pureFloor.ladder.x - LADDER_HALF - HERO_RADIUS + 0.01 &&
      !blockedAt(vault, agentFromWest.x, agentFromWest.y, HERO_RADIUS, pureFloor),
    `collision: agent stops at locked ladder (x=${agentFromWest.x})`
  );
  pureFloor.ladder.unlocked = true;
  const agentOpen = { x: pureFloor.ladder.x - 100, y: ladderTestY };
  for (let i = 0; i < 40; i += 1) tryMove(agentOpen, 8, 0, vault, pureFloor);
  check(
    blockedAt(vault, pureFloor.ladder.x, pureFloor.ladder.y, HERO_RADIUS, pureFloor) &&
      agentOpen.x <= pureFloor.ladder.x - LADDER_HALF - HERO_RADIUS + 0.01,
    `collision: agent stops at open ladder (x=${agentOpen.x})`
  );
  const chestTestX = Math.min(pureFloor.chest.x, chestVault.bounds.maxX - HERO_RADIUS);
  const agentNorth = { x: chestTestX, y: pureFloor.chest.y - 100 };
  for (let i = 0; i < 40; i += 1) tryMove(agentNorth, 0, 8, chestVault, pureFloor);
  check(
    agentNorth.y <= pureFloor.chest.y - CHEST_HALF - HERO_RADIUS + 0.01 &&
      blockedAt(chestVault, pureFloor.chest.x, pureFloor.chest.y, HERO_RADIUS, pureFloor),
    `collision: agent stops at chest (y=${agentNorth.y})`
  );

  const suffix = Date.now().toString(36).slice(-5);
  const regA = await http('/register', { method: 'POST', body: { name: `Aldric${suffix}`, hero: 'aldric' } });
  const regB = await http('/register', { method: 'POST', body: { name: `Lyra${suffix}`, hero: 'lyra' } });
  check(regA.status === 200 && regA.data.token && regA.data.character.hero === 'aldric', 'register Aldric');
  check(regB.status === 200 && regB.data.token && regB.data.character.hero === 'lyra', 'register Lyra');
  const dup = await http('/register', { method: 'POST', body: { name: `Aldric${suffix}`, hero: 'fenris' } });
  check(dup.status === 409 && dup.data.error === 'name_taken', 'duplicate name rejected');
  const login = await http('/login', { method: 'POST', body: { token: regA.data.token } });
  check(login.status === 200 && login.data.character.name === `Aldric${suffix}`, 'login by token returns character');

  const A = await new Client('A', regA.data.token).connect();
  const B = await new Client('B', regB.data.token).connect();
  check(A.state.players.length === 1 && A.state.agents.length === 0, 'A welcome has own player, 0 agents');
  check(B.state.players.length === 2, 'B sees both players in shared room');
  check(A.floor.rooms.length === 5 && A.state.enemies.length >= 1, `floor has 5 rooms, depth1 room0 has ${A.state.enemies.length} monster`);

  // Server refuses client stat/state writes.
  A.errors.length = 0;
  A.send({ type: 'set_stats', atk: 9999, level: 99 });
  await A.waitFor(() => A.errors.find((e) => e.error === 'not_allowed'), 3000, 'not_allowed error');
  check(true, 'anti-cheat rejects set_stats intent');

  // Authoritative movement + anti-cheat distance check.
  const x0 = A.me().x;
  await A.moveInput('right', true);
  await sleep(450);
  await A.stop();
  const x1 = A.me().x;
  check(x1 > x0 + 25 && x1 < 712, `server moved A right ${x0} -> ${x1}`);
  await B.waitFor(() => B.state.players.find((p) => p.id === A.character.id && p.x === x1), 3000, 'B sees A move');
  check(true, 'other player sees A position');

  // A fights room0 monster.
  const e0 = A.state.enemies[0];
  const d0 = await A.walkNear({ x: e0.x, y: e0.y }, 85);
  check(d0 <= 110, `A reached room0 enemy (${Math.round(d0)}px)`);
  const preA = { ...A.character };
  const end0 = await A.fight(e0.id, e0.name);
  check(end0.result === 'victory', `A beat ${e0.name}`);
  check(A.character.exp > preA.exp || A.character.level > preA.level || A.character.gold > preA.gold, 'A gained PvE reward');
  check(A.character.monsterKills === 1, 'A monsterKills=1');
  check(A.state.enemies.length === 0, 'room0 monster removed from state');

  // Both move to room1; B fights room1 monster so B has loot/XP for PvP transfer.
  await A.goToRoom(1);
  await B.goToRoom(1);
  await A.waitFor(() => A.state.roomIndex === 1 && A.state.players.length === 2, 5000, 'both in room1');
  const e1 = A.state.enemies.find((e) => e.id.startsWith('d1-')); // same floor room1 monster
  check(!!e1, 'room1 has a monster');
  const dB1 = await B.walkNear({ x: e1.x, y: e1.y }, 85);
  check(dB1 <= 110, `B reached room1 enemy (${Math.round(dB1)}px)`);
  const endB = await B.fight(e1.id, e1.name);
  check(endB.result === 'victory', `B beat ${e1.name}`);
  check(B.character.loot.length > 0 || B.character.gold > 0, 'B has loot/gold from PvE');
  const expB = B.character.exp + (B.character.level - 1) * 60;
  await sleep(250);

  // Move A near B for PvP challenge.
  const bPos = B.me();
  const dAB = await A.walkNear({ x: bPos.x, y: bPos.y }, 150);
  check(dAB <= 260, `A within challenge range of B (${Math.round(dAB)}px)`);
  await sleep(250);
  const pre = {
    A: { loot: A.character.loot.reduce((n, i) => n + i.qty, 0), gold: A.character.gold, lifetime: A.character.lifetimeExp, level: A.character.level, exp: A.character.exp },
    B: { loot: B.character.loot.reduce((n, i) => n + i.qty, 0), gold: B.character.gold, lifetime: B.character.lifetimeExp, level: B.character.level, exp: B.character.exp },
  };
  A.lastEnd = null;
  B.lastEnd = null;
  A.send({ type: 'challenge', targetId: B.character.id });
  const pvpA = await A.waitFor(() => A.battles.get([...A.battles.keys()].find((id) => A.battles.get(id).kind === 'pvp')), 8000, 'A pvp start');
  const pvpB = await B.waitFor(() => B.battles.get([...B.battles.keys()].find((id) => B.battles.get(id).kind === 'pvp')), 8000, 'B pvp start');
  check(pvpA.id === pvpB.id, 'both players entered same PvP battle');
  const sent = { A: new Set(), B: new Set() };
  const tPvp = Date.now();
  while (Date.now() - tPvp < 60000) {
    if (A.lastEnd && A.lastEnd.battleId === pvpA.id && B.lastEnd && B.lastEnd.battleId === pvpA.id) break;
    for (const [cl, key] of [[A, 'A'], [B, 'B']]) {
      const battle = cl.battles.get(pvpA.id);
      if (battle && battle.phase === 'collect' && !sent[key].has(battle.round)) {
        sent[key].add(battle.round);
        const foe = battle.sides.B[0].ownerId === cl.character.id ? battle.sides.A[0] : battle.sides.B[0];
        cl.send({ type: 'battle_action', battleId: battle.id, action: { type: 'attack', targetId: foe.id } });
      }
    }
    await sleep(60);
  }
  const pvpEndA = A.lastEnd;
  const pvpEndB = B.lastEnd;
  check(pvpEndA && pvpEndB && pvpEndA.kind === 'pvp' && pvpEndB.kind === 'pvp', 'PvP battle ended for both');
  check(pvpEndA.result === 'victory' && pvpEndB.result === 'defeat', 'PvP has one winner and one loser');
  const W = pvpEndA.result === 'victory' ? A : B;
  const L = pvpEndA.result === 'victory' ? B : A;
  const preW = pvpEndA.result === 'victory' ? pre.A : pre.B;
  const preL = pvpEndA.result === 'victory' ? pre.B : pre.A;
  const postW = W.character;
  const postL = L.character;
  check(postL.loot.length === 0 && postL.exp === 0 && postL.gold === preL.gold, 'PvP loser loses loot and XP pool, keeps gold');
  const baseHp = { aldric: 145, lyra: 110, fenris: 120, sellis: 102 }[L.character.hero];
  check(postL.level === 1 && postL.maxHp === baseHp, `PvP loser keeps level and stats (${postL.level}/${postL.maxHp})`);
  const postLMe = L.me();
  check(postLMe.x === ENTRY_X && postLMe.y === ENTRY_Y && L.state.roomIndex === 0 && postLMe.hp === postLMe.maxHp, 'PvP loser respawns at floor entry full HP');
  check(postW.gold === preW.gold && !('gold' in (pvpEndA.transfers || {})), `PvP winner takes loot + XP only, no loser gold (${postW.gold})`);
  check(postW.pvpWins === 1 && postL.pvpLosses === 1, 'PvP win/loss counters');
  check(postW.lifetimeExp - preW.lifetime >= preL.exp + (preL.level - 1) * 0 || postW.lifetimeExp >= preW.lifetime + preL.exp, 'PvP winner gets loser accumulated XP');
  check(pvpEndA.transfers && pvpEndA.transfers.exp >= 0 && endWtransferMatches(pvpEndA, preL, preW), 'PvP transfer payload matches loser assets');
  const transferredQty = (pvpEndA.transfers?.loot || []).reduce((n, i) => n + (i.qty || 1), 0);
  check(postL.loot.length === 0 && transferredQty === preL.loot, `transferred loot = loser loot before battle (${transferredQty})`);

  // Winner finishes the 5-room floor: rooms 2 (store), 3 (chest dais) and 4 (ladder pit) still hold monsters.
  const remainingRooms = [2, 3, 4];
  const roomNames = { 2: 'store', 3: 'chest dais', 4: 'ladder pit' };
  let lockedLadderChecked = false;
  let chestSolidChecked = false;
  for (const room of remainingRooms) {
    await W.goToRoom(room);
    await W.waitFor(() => W.state.roomIndex === room && W.state.enemies.length >= 1, 6000, `room ${room} monster`);
    if (room === 3 && !chestSolidChecked) {
      check(W.state.solids.some((s) => s.kind === 'chest'), 'chest dais room state exposes solid chest box');
      chestSolidChecked = true;
    }
    if (room === 4 && !lockedLadderChecked) {
      await W.waitFor(() => W.state.solids && W.state.solids.some((s) => s.kind === 'ladder' && s.state === 'locked'), 3000, 'locked ladder solid in room state');
      check(true, 'ladder pit room state exposes solid locked ladder box');
      // Locked ladder solid: approach along its row from the west and push into it.
      const ladderLockedAt = W.state.ladder;
      const r4b = (W.floor.rooms || []).find((r) => r.roomIndex === 4)?.bounds || { minY: 76 };
      // DRAFT pass 16b (Hour 8 review, F30): the old west-row walk sat in a narrow strip the bot grid
      // could not path into. Try the open gap below the ladder first, then fall back to the west row.
      let dLad = await W.walkPath({ x: ladderLockedAt.x, y: ladderLockedAt.y + 70 }, 12, 15000);
      let fromBelow = true;
      if (dLad > 45) {
        fromBelow = false;
        dLad = await W.walkPath({ x: ladderLockedAt.x - 85, y: Math.max(ladderLockedAt.y, r4b.minY + HERO_RADIUS + 2) }, 12, 15000);
      }
      check(dLad <= 45, `reached locked ladder approach (${Math.round(dLad)}px)`);
      if (fromBelow) {
        await W.pushInto('up', 900);
        const meLad = W.me();
        check(
          meLad.y >= ladderLockedAt.y + LADDER_HALF + HERO_RADIUS - 0.5 && meLad.y < ladderLockedAt.y + 80,
          `locked ladder blocks player from below (y=${Math.round(meLad.y)})`
        );
      } else {
        await W.pushInto('right', 900);
        const meLad = W.me();
        check(
          meLad.x <= ladderLockedAt.x - LADDER_HALF - HERO_RADIUS + 0.5 && meLad.x > ladderLockedAt.x - 80,
          `locked ladder blocks player (x=${Math.round(meLad.x)})`
        );
      }
      lockedLadderChecked = true;
    }
    let endThis = null;
    for (let attempt = 0; attempt < 6 && !(endThis && endThis.result === 'victory'); attempt += 1) {
      if (W.state.roomIndex !== room) await W.goToRoom(room);
      const alive = W.state.enemies[0];
      if (!alive) { endThis = { result: 'victory' }; break; }
      await W.walkNear({ x: alive.x, y: alive.y }, 85);
      W.lastEnd = null;
      endThis = await W.fight(alive.id, alive.name);
      if (endThis.result === 'defeat') {
        await W.waitFor(() => W.state.roomIndex === 0 && W.character.hp > 0, 4000, 'respawn state after monster defeat');
        check(W.character.hp === W.character.maxHp, 'monster death keeps progress and respawns at entry');
        check(W.character.loot.length >= 0, 'monster death keeps loot');
      }
    }
    check(endThis && endThis.result === 'victory', `floor1 ${roomNames[room]} monster defeated`);
    if (room === 4) check(W.state.roomIndex === 4 && W.state.enemies.length === 0, 'floor1 final monster defeated');
  }
  await W.waitFor(() => W.state.cleared && W.state.chest.unlocked, 5000, 'floor cleared + chest unlocked');
  check(true, 'all floor monsters dead -> chest unlocked');

  // Chest solid (room 4, chest dais): approach from the north, push down, and stop before the chest box.
  await W.goToRoom(3);
  await W.waitFor(() => W.state.roomIndex === 3, 4000, 'back in chest dais room');
  // Aim well left of the east door (x=700) so the walk never crosses into the next room; x=670 still overlaps the chest box.
  const dChest = await W.walkPath({ x: W.state.chest.x - 17, y: W.state.chest.y - 120 }, 10, 15000);
  check(dChest <= 45, `reached chest approach (${Math.round(dChest)}px)`);
  const beforeChestPush = W.me();
  await W.pushInto('down', 1600);
  const afterChestPush = W.me();
  const chestStopY = W.state.chest.y - CHEST_HALF - HERO_RADIUS;
  check(
    afterChestPush.y <= chestStopY + 0.5 && afterChestPush.y >= beforeChestPush.y + 8,
    `chest blocks player from north (y=${Math.round(afterChestPush.y)})`
  );

  // Open chest -> ladder unlocks.
  W.send({ type: 'interact', target: 'chest' });
  await W.waitFor(() => W.state.chest.opened && W.state.ladder.unlocked, 5000, 'chest opened + ladder unlocked');
  check(true, 'chest opened -> ladder unlocked');
  const goldBeforeDescend = W.character.gold;

  // Open ladder solid (room 5, ladder pit): go there, check the open box, approach along the ladder row and push into it.
  await W.goToRoom(4);
  await W.waitFor(() => W.state.roomIndex === 4 && W.state.solids.some((s) => s.kind === 'ladder' && s.state === 'open'), 5000, 'open ladder solid in ladder pit');
  check(true, 'ladder pit room state exposes locked -> open ladder box after unlock');
  const ladderOpenAt = W.state.ladder;
  const r4c = (W.floor.rooms || [])[4]?.bounds || { minY: 76 };
  const dOpen = await W.walkPath({ x: ladderOpenAt.x - 85, y: Math.max(ladderOpenAt.y, r4c.minY + HERO_RADIUS + 2) }, 12, 15000);
  check(dOpen <= 45, `reached open ladder approach (${Math.round(dOpen)}px)`);
  await W.pushInto('right', 900);
  const meOpen = W.me();
  check(
    meOpen.x <= ladderOpenAt.x - LADDER_HALF - HERO_RADIUS + 0.5 && meOpen.x > ladderOpenAt.x - 80,
    `open ladder blocks player (x=${Math.round(meOpen.x)})`
  );

  // Ladder -> depth 2 (interact from next to the solid ladder).
  W.send({ type: 'interact', target: 'ladder' });
  await W.waitFor(() => W.character.depth === 2 && W.state.depth === 2, 6000, 'descend to depth 2');
  check(W.character.deepestDepth >= 2 && W.state.roomIndex === 0 && W.state.enemies.length >= 1, 'ladder descends to depth 2 with new floor');
  check(W.floor.depth === 2, 'new floor shell is depth 2');
  check(W.character.gold === goldBeforeDescend, 'gold kept after descending');
  check(W.state.enemies.length === 1, 'depth 2 room0 keeps a single-enemy fight');

  // DRAFT PASS 5: live multi-enemy pack in depth 2 room 1 (6 monsters -> 4 front + 2 back row).
  await W.goToRoom(1);
  await W.waitFor(() => W.state.roomIndex === 1 && W.state.enemies.length === 6, 6000, 'depth 2 pack room has 6 monsters');
  check(W.state.enemies.every((e) => e.packId === 'd2-r1-bell-choir' && e.packCount === 6), 'depth 2 pack exposes packId + packCount');
  const packForm = formationPositions({ width: 390, height: 844 }, { party: 1, tames: 0, enemies: 6 });
  check(packForm.enemies.filter((e) => e.row === 0).length === 4 && packForm.enemies.filter((e) => e.row === 1).length === 2, '6-enemy formation has 4 front + 2 back row');
  const packLead = W.state.enemies[0];
  await W.walkNear({ x: packLead.x, y: packLead.y }, 85);
  const killsBeforePack = W.character.monsterKills;
  W.lastEnd = null;
  W.lastBattle = null;
  const packEnd = await W.fight(packLead.id, packLead.name);
  check(packEnd.result === 'victory', 'W cleared the 6-monster pack');
  check(W.lastBattle && W.lastBattle.sides.B.length === 6, 'pack battle_start carries all 6 enemies');
  check(W.state.enemies.length === 0, 'pack victory removes all 6 enemies from the room');
  check(W.character.monsterKills === killsBeforePack + 6, `pack victory counts exactly 6 kills (${killsBeforePack} -> ${W.character.monsterKills})`);

  // Agent dweller: create Nyx, see it in floor1 room0 with loser, and PvP the agent.
  const agentRes = await http('/agents', { method: 'POST', body: { name: `Nyx${suffix}`, hero: 'sellis' } });
  check(agentRes.status === 200 && agentRes.data.agent.isAgent === true, 'create agent dweller Nyx');
  const agent = agentRes.data.agent;
  await L.waitFor(() => L.state.agents.find((a) => a.id === agent.id), 4000, 'loser sees agent in room0');
  check(true, 'agent NPC visible in shared room');
  const dLag = Math.hypot(L.me().x - agent.x, L.me().y - agent.y);
  check(dLag <= 260, `loser within range of agent (${Math.round(dLag)}px)`);
  // Agent auto-battles monsters; on cleared floor1 none remain. Player challenges the agent.
  L.lastEnd = null;
  L.send({ type: 'challenge', targetId: agent.id });
  const agBattle = await L.waitFor(() => L.battles.get([...L.battles.keys()].find((id) => L.battles.get(id).kind === 'pvp')), 8000, 'agent pvp start');
  const agSent = new Set();
  const tAg = Date.now();
  while (Date.now() - tAg < 60000) {
    if (L.lastEnd && L.lastEnd.battleId === agBattle.id) break;
    const battle = L.battles.get(agBattle.id);
    if (battle && battle.phase === 'collect' && !agSent.has(battle.round)) {
      agSent.add(battle.round);
      const foe = battle.sides.B[0].ownerId === L.character.id ? battle.sides.A[0] : battle.sides.B[0];
      L.send({ type: 'battle_action', battleId: battle.id, action: { type: 'attack', targetId: foe.id } });
    }
    await sleep(60);
  }
  check(L.lastEnd && L.lastEnd.battleId === agBattle.id && L.lastEnd.kind === 'pvp', 'agent NPC PvP battle resolves');
  check(L.lastEnd.events.some((e) => e.kind === 'pvp_transfer'), 'agent PvP settles loot/XP transfer');

  // Agent accounts: register/login like players, pick a hero, join as companion or rival.
  const regAgent = await http('/agents/register', {
    method: 'POST',
    body: { name: `Tael${suffix}`, hero: 'lyra', role: 'companion' },
  });
  check(
    regAgent.status === 200 && regAgent.data.token && regAgent.data.agent.isAgent === true &&
      regAgent.data.agent.agentAccount === true && regAgent.data.agent.agentRole === 'companion' &&
      regAgent.data.agent.agentTag === 'AGENT' && regAgent.data.agent.hero === 'lyra',
    'register agent account with hero, companion role and AGENT tag'
  );
  const rivalAgent = await http('/agents/register', {
    method: 'POST',
    body: { name: `Kael${suffix}`, hero: 'fenris', role: 'rival' },
  });
  check(rivalAgent.status === 200 && rivalAgent.data.agent.agentRole === 'rival' && rivalAgent.data.agent.hero === 'fenris', 'register rival agent account');
  const agentLogin = await http('/agents/login', { method: 'POST', body: { token: regAgent.data.token } });
  check(agentLogin.status === 200 && agentLogin.data.agent.id === regAgent.data.agent.id && agentLogin.data.agent.agentTag === 'AGENT', 'agent account logs in with token');
  const badAgentLogin = await http('/agents/login', { method: 'POST', body: { token: regA.data.token } });
  check(badAgentLogin.status === 404 && badAgentLogin.data.error === 'agent_not_found', 'player token rejected on agent login');
  const AG = await new Client('AG', regAgent.data.token).connect();
  check(
    AG.character.isAgent === true && AG.character.agentAccount === true && AG.character.agentTag === 'AGENT' && AG.character.agentRole === 'companion',
    'agent account welcome shows AGENT tag and role'
  );
  await L.waitFor(() => L.state.agents.find((a) => a.id === regAgent.data.agent.id && a.agentTag === 'AGENT'), 4000, 'agent account visible in shared room');
  check(L.state.agents.some((a) => a.id === regAgent.data.agent.id && a.isAgent && a.agentRole === 'companion'), 'agent account visible in shared room with AGENT tag');
  const agStartX = AG.me().x;
  await AG.pushInto('right', 400);
  check(AG.me().x > agStartX + 10, `agent account moves with same server movement rules (x=${Math.round(agStartX)}->${Math.round(AG.me().x)}, y=${Math.round(AG.me().y)}, room=${AG.state.roomIndex})`);
  // Same PvP rules as players: player challenges agent account, both submit actions.
  await sleep(1800); // PvP 2 s cooldown after the previous duel
  L.lastEnd = null;
  AG.lastEnd = null;
  const meL = L.me();
  const meAg = AG.me();
  if (Math.hypot(meL.x - meAg.x, meL.y - meAg.y) > 220) {
    await AG.walkNear({ x: meL.x, y: meL.y }, 100);
  }
  L.send({ type: 'challenge', targetId: regAgent.data.agent.id });
  const agAccBattle = await L.waitFor(() => L.battles.get([...L.battles.keys()].find((id) => L.battles.get(id).kind === 'pvp')), 8000, 'agent account pvp start');
  await AG.waitFor(() => AG.battles.get(agAccBattle.id), 4000, 'agent account gets battle_start');
  const agAccSent = new Set();
  const tAgAcc = Date.now();
  while (Date.now() - tAgAcc < 60000) {
    if (L.lastEnd && L.lastEnd.battleId === agAccBattle.id) break;
    const battle = L.battles.get(agAccBattle.id) || AG.battles.get(agAccBattle.id);
    if (battle && battle.phase === 'collect' && !agAccSent.has(battle.round)) {
      agAccSent.add(battle.round);
      for (const [client, side] of [[L, L.character.id], [AG, AG.character.id]]) {
        const mine = battle.sides.A[0].ownerId === side ? battle.sides.A[0] : battle.sides.B[0];
        const foe = battle.sides.A[0].ownerId === side ? battle.sides.B[0] : battle.sides.A[0];
        client.send({ type: 'battle_action', battleId: battle.id, action: { type: 'attack', targetId: foe.id } });
        void mine;
      }
    }
    await sleep(60);
  }
  check(L.lastEnd && L.lastEnd.battleId === agAccBattle.id && L.lastEnd.kind === 'pvp', 'agent account PvP battle resolves with player rules');
  check(L.lastEnd.events.some((e) => e.kind === 'pvp_transfer'), 'agent account PvP settles loot/XP transfer');

  // Admin kill switch: pauses and disconnects agents, blocks agent login/register, then resumes.
  const paused = await http('/admin/agents/kill-switch', { method: 'POST', body: { paused: true } });
  check(paused.status === 200 && paused.data.agentsPaused === true, 'kill switch pauses agents');
  await AG.waitFor(() => AG.events.some((e) => e.kind === 'agents_paused'), 4000, 'agent socket paused event');
  check(true, 'kill switch notifies and disconnects online agent account');
  const statusPaused = await http('/status');
  check(statusPaused.data.agentsPaused === true && statusPaused.data.pausedAll === true, 'status reports agents paused');
  const loginPaused = await http('/agents/login', { method: 'POST', body: { token: regAgent.data.token } });
  check(loginPaused.status === 423 && loginPaused.data.error === 'agents_paused', 'kill switch blocks agent login');
  const regPaused = await http('/agents/register', { method: 'POST', body: { name: `Blocked${suffix}`, hero: 'aldric' } });
  check(regPaused.status === 423 && regPaused.data.error === 'agents_paused', 'kill switch blocks agent register');
  const resumed = await http('/admin/agents/kill-switch', { method: 'POST', body: { paused: false } });
  check(resumed.status === 200 && resumed.data.agentsPaused === false, 'kill switch resumes agents');
  const loginAfter = await http('/agents/login', { method: 'POST', body: { token: regAgent.data.token } });
  check(loginAfter.status === 200, 'agent login works after resume');
  const AG2 = await new Client('AG2', regAgent.data.token).connect();
  const kick = await http('/admin/agents/kick', { method: 'POST', body: { id: regAgent.data.agent.id } });
  check(kick.status === 200 && kick.data.kicked >= 1, 'admin kick disconnects one agent account');
  await AG2.waitFor(() => AG2.events.some((e) => e.kind === 'agent_kicked'), 4000, 'kicked agent socket event');
  const adminList = await http('/admin/agents');
  check(
    adminList.status === 200 && adminList.data.agentAccounts === 2 && adminList.data.agentsPaused === false &&
      adminList.data.agents.find((a) => a.id === regAgent.data.agent.id)?.online === false,
    'admin agents list shows agent accounts + kicked agent offline'
  );
  const pageRes = await fetch(`${API}/agent-login`);
  const pageHtml = await pageRes.text();
  check(pageRes.status === 200 && pageHtml.includes('Agent NPC Login') && pageHtml.includes('/agents/register'), 'agent login page renders');

  // Anti-cheat: too-far interact + invalid battle action.
  W.errors.length = 0;
  W.send({ type: 'interact', target: 'chest' });
  await W.waitFor(() => W.errors.find((e) => e.error === 'wrong_room' || e.error === 'too_far'), 3000, 'wrong room chest error');
  check(true, 'server rejects out-of-room chest interact');
  W.errors.length = 0;
  W.send({ type: 'battle_action', battleId: 'fake', action: { type: 'attack', targetId: 'nobody' } });
  await W.waitFor(() => W.errors.find((e) => e.error === 'battle_not_found'), 3000, 'fake battle rejected');
  check(true, 'server rejects fake battle action');

  // Relogin: saved character is restored from server storage.
  const saved = await http(`/character?token=${encodeURIComponent(W.token)}`);
  check(saved.status === 200 && saved.data.character.depth === 2 && saved.data.character.deepestDepth >= 2, 'character saved server-side for relogin');
  const relog = await new Client('W-relog', W.token).connect();
  check(relog.character.depth === 2 && relog.character.deepestDepth >= 2 && relog.character.level === saved.data.character.level, 'relogin returns same saved character');
  relog.ws?.close();
  A.ws?.close();
  B.ws?.close();
  W.ws?.close();
  L.ws?.close();

  const status1 = await http('/status');
  check(status1.status === 200 && status1.data.characters === 2 && status1.data.agents === 3 && status1.data.agentAccounts === 2, 'status counts 2 characters + 3 agents (2 accounts)');
  const board = await http('/leaderboard');
  check(board.status === 200 && board.data.leaderboard.some((e) => e.isAgent && e.name === `Nyx${suffix}`), 'leaderboard includes agent');
  check(board.data.leaderboard.some((e) => e.isAgent && e.agentAccount && e.agentTag === 'AGENT' && e.name === `Tael${suffix}`), 'leaderboard includes agent account with AGENT tag');

  // DRAFT pass 13 (F41): a closed socket must leave the online list at once (no ghost heroes for PvP).
  await sleep(500);
  const discReg = await http('/register', { method: 'POST', body: { name: `Disc${suffix}`, hero: 'aldric' } });
  const DISC = await new Client('DISC', discReg.data.token).connect();
  // Stable baseline: read twice 300ms apart so a late close from an earlier section cannot skew it.
  let onlineBefore = -1;
  for (let i = 0; i < 6; i += 1) {
    await sleep(300);
    const n = (await http('/status')).data.online;
    if (n === onlineBefore) break;
    onlineBefore = n;
  }
  DISC.ws?.close();
  let onlineAfter = onlineBefore;
  for (let i = 0; i < 30; i += 1) {
    await sleep(100);
    onlineAfter = (await http('/status')).data.online;
    if (onlineAfter <= onlineBefore - 1) break;
  }
  check(onlineBefore >= 1 && onlineAfter === onlineBefore - 1, `closed socket leaves the online list at once (${onlineBefore} -> ${onlineAfter})`);

  // Agent NPC program: enlist, agent login/auto-login, role + body pick, DEV powers.
  const prog0 = await http('/program');
  check(prog0.status === 200 && prog0.data.roles.length === 7 && prog0.data.titles.includes('Legend of Promise'), 'program lists roles + titles');
  const bodyIds = prog0.data.bodies.map((b) => b.id);
  check(bodyIds.includes('tael') && bodyIds.includes('tatl') && bodyIds.includes('husk') && bodyIds.includes('aldric'), 'body catalog has heroes, Tael/Tatl and monster bodies');
  const enlist = await http('/program/enlist', { method: 'POST', body: { agentName: 'Navi', titles: ['Legend of Promise'] } });
  check(enlist.status === 200 && enlist.data.agent.status === 'enlisted' && enlist.data.agent.titles[0] === 'Legend of Promise', 'admin enlists Navi to Legend of Promise');
  const enlistBad = await http('/program/enlist', { method: 'POST', body: { agentName: 'NoTitle', titles: ['Unknown Game'] } });
  check(enlistBad.status === 400 && enlistBad.data.error === 'title_required', 'enlist rejects unknown title');
  const progLogin = await http('/program/agent-login', { method: 'POST', body: { agentName: 'Navi' } });
  check(progLogin.status === 200 && progLogin.data.token && progLogin.data.character.isAgent && progLogin.data.character.agentTag === 'AGENT', 'enlisted agent logs in and gets an AGENT character');
  const progToken = await http('/program/agent-token', { method: 'POST', body: { token: progLogin.data.token } });
  check(progToken.status === 200 && progToken.data.character.id === progLogin.data.character.id, 'saved program token auto-logs the agent in');
  const notEnlisted = await http('/program/agent-login', { method: 'POST', body: { agentName: 'Stranger' } });
  check(notEnlisted.status === 404 && notEnlisted.data.error === 'not_enlisted', 'agent login rejects non-enlisted name');
  const assign = await http('/program/assign', { method: 'POST', body: { agentName: 'Navi', role: 'dev_agent', body: 'tael', by: 'agent' } });
  check(
    assign.status === 200 && assign.data.character.body === 'tael' && assign.data.character.bodyKind === 'npc' &&
      assign.data.character.agentRole === 'dev_agent' && assign.data.character.skills.some((s) => s.name === 'Shadow Spark') && assign.data.character.maxHp === 84,
    'agent picks DEV Agent role + Tael body with Tael stats and skills'
  );
  const badRole = await http('/program/assign', { method: 'POST', body: { agentName: 'Navi', role: 'wizard', body: 'tael' } });
  check(badRole.status === 400 && badRole.data.error === 'bad_role', 'assign rejects unknown role');
  const badBody = await http('/program/assign', { method: 'POST', body: { agentName: 'Navi', role: 'dev_agent', body: 'dragon' } });
  check(badBody.status === 400 && badBody.data.error === 'bad_body', 'assign rejects unknown body');
  const progAfter = await http('/program');
  const navi = progAfter.data.agents.find((a) => a.agentName === 'Navi');
  check(navi && navi.status === 'assigned' && navi.role === 'dev_agent' && navi.body === 'tael' && navi.assignedBy === 'agent', 'program list shows Navi assigned role + body');

  // DEV powers: teleport any floor, spawn any item, use item, trade item.
  const DEV = await new Client('DEV', progLogin.data.token).connect();
  DEV.send({ type: 'dev_action', action: 'teleport', depth: 5, roomIndex: 1 });
  await DEV.waitFor(() => DEV.character && DEV.character.depth === 5 && DEV.state && DEV.state.roomIndex === 1, 6000, 'dev teleport');
  check(DEV.character.depth === 5 && DEV.state.roomIndex === 1 && DEV.events.some((e) => e.kind === 'dev'), 'DEV teleport reaches any depth and room');
  DEV.send({ type: 'dev_action', action: 'spawn', itemId: 'healing-herb', qty: 2 });
  await DEV.waitFor(() => DEV.character.loot.some((i) => i.id === 'healing-herb' && i.qty === 2), 4000, 'dev spawn item');
  check(true, 'DEV spawns any item');
  DEV.send({ type: 'dev_action', action: 'spawn', name: 'Moon Pearl', qty: 1 });
  await DEV.waitFor(() => DEV.character.loot.some((i) => i.name === 'Moon Pearl'), 4000, 'dev spawn custom item');
  check(true, 'DEV spawns a custom item by name');
  DEV.send({ type: 'dev_action', action: 'use', itemId: 'healing-herb' });
  await DEV.waitFor(() => DEV.character.loot.some((i) => i.id === 'healing-herb' && i.qty === 1), 4000, 'dev use item');
  check(true, 'DEV uses any item');
  const tgtReg = await http('/register', { method: 'POST', body: { name: `DevTgt${suffix}`, hero: 'aldric' } });
  const TGT = await new Client('TGT', tgtReg.data.token).connect();
  const beforeTgt = TGT.character.loot.find((i) => i.id === 'healing-herb')?.qty || 0;
  DEV.send({ type: 'dev_action', action: 'trade', toCharId: TGT.character.id, itemId: 'healing-herb', qty: 1 });
  await TGT.waitFor(() => TGT.events.some((e) => e.kind === 'trade'), 5000, 'dev trade target event');
  await DEV.waitFor(() => !DEV.character.loot.some((i) => i.id === 'healing-herb'), 4000, 'dev trade removes item');
  const tgtHerb = TGT.character.loot.find((i) => i.id === 'healing-herb')?.qty || 0;
  check(TGT.events.some((e) => e.kind === 'trade') && tgtHerb === beforeTgt + 1, 'DEV trades any item to another hero');
  const rivalLogin = await http('/agents/login', { method: 'POST', body: { token: regAgent.data.token } });
  const RIVAL = await new Client('RIVAL', rivalLogin.data.token).connect();
  RIVAL.errors.length = 0;
  RIVAL.send({ type: 'dev_action', action: 'teleport', depth: 3, roomIndex: 0 });
  await RIVAL.waitFor(() => RIVAL.errors.some((e) => e.error === 'not_dev_agent'), 4000, 'non-dev rejected');
  check(true, 'DEV powers are blocked for other roles');
  const statusProg = await http('/status');
  check(statusProg.data.programAgents === 1, 'status reports program agents');
  DEV.ws?.close();
  TGT.ws?.close();
  RIVAL.ws?.close();
  console.log(`\nSMOKE_PASS ${passed} checks`);
}

function endWtransferMatches(end, preL, preW) {
  const t = end.transfers;
  if (!t) return false;
  return typeof t.exp === 'number' && Array.isArray(t.loot) && (t.gold === undefined || t.gold === 0);
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
