// DRAFT helper: drive one test hero down the Depths for live visual checks.
// node advance.mjs <base> --new <name> <targetDepth> <outFile>
// node advance.mjs <base> <inOutTokenFile> <targetDepth>
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const BASE = (process.argv[2] || 'https://legend-of-promise.pages.dev').replace(/\/$/, '');
const API = `${BASE}/api/lop/depths`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function http(path, { method = 'GET', body } = {}) {
  const res = await fetch(API + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { /* ignore */ }
  return { status: res.status, data };
}
export class Bot {
  constructor(token) { this.token = token; this.character = null; this.state = null; this.battles = new Map(); this.lastEnd = null; this.errors = []; this.reports = []; this._enemyBadLanes = new Set(); this._enemyTriedFor = null; this._laneDepth = null; this._lastCross = null; }
  async connect() {
    const proto = BASE.startsWith('https') ? 'wss' : 'ws';
    this.ws = new WebSocket(`${proto}://${new URL(BASE).host}/api/lop/depths/ws?token=${encodeURIComponent(this.token)}`);
    this.ws.addEventListener('message', (ev) => this.onMessage(JSON.parse(ev.data)));
    await this.waitFor(() => this.character && this.state, 8000, 'welcome');
    return this;
  }
  onMessage(msg) {
    if (msg.type === 'welcome') { this.character = msg.character; this.state = msg.room; this.floor = msg.floor || this.floor; }
    else if (msg.type === 'room' || msg.type === 'descend') { if (msg.character) this.character = msg.character; if (msg.room) this.state = msg.room; if (msg.floor) this.floor = msg.floor || this.floor; }
    else if (msg.type === 'state') this.state = msg;
    else if (msg.type === 'character') this.character = msg.character;
    else if (msg.type === 'battle_start' || msg.type === 'battle_update') this.battles.set(msg.battle.id, msg.battle);
    else if (msg.type === 'battle_end') { this.battles.delete(msg.battleId); this.lastEnd = msg; if (msg.character) this.character = msg.character; }
    else if (msg.type === 'error') this.errors.push(msg);
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  async waitFor(fn, ms = 8000, label = 'cond') {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await sleep(30); }
    throw new Error(`TIMEOUT ${label} errors=${JSON.stringify(this.errors.slice(-2))}`);
  }
  me() { return (this.state?.players?.find((p) => p.id === this.character.id)) || this.character; }
  async move(dir, on) { this.send({ type: 'input', dir: on ? dir : null, moving: !!on }); }
  async stop() { this._dir = null; await this.move(null, false); await sleep(140); }
  async push(dir, ms) { this._dir = dir; await this.move(dir, true); await sleep(ms); await this.stop(); }
  async walkAxis(p, range, ms = 3500) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const me = this.me();
      if (Math.hypot(me.x - p.x, me.y - p.y) <= range) break;
      const dx = p.x - me.x; const dy = p.y - me.y;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      const before = { x: me.x, y: me.y };
      if (this._dir !== dir) { this._dir = dir; await this.move(dir, true); }
      await sleep(110);
      const now = this.me();
      if (Math.hypot(now.x - before.x, now.y - before.y) < 0.5) { await sleep(110); const again = this.me(); if (Math.hypot(again.x - before.x, again.y - before.y) < 0.5) break; }
    }
    await this.stop();
  }
  async walkH(x, tol = 24, ms = 12000) {
    const t0 = Date.now(); let stuck = 0; let lastX = this.me().x;
    while (Date.now() - t0 < ms) {
      const me = this.me(); const diff = x - me.x;
      if (Math.abs(diff) <= tol) break;
      const dir = diff > 0 ? 'right' : 'left';
      if (this._dir !== dir) { this._dir = dir; await this.move(dir, true); }
      await sleep(90);
      const nx = this.me().x;
      if (Math.abs(nx - lastX) < 0.5) stuck += 1; else stuck = 0;
      lastX = nx;
      if (stuck > 40) break;
    }
    await this.stop();
  }
  async walkV(y, tol = 14, ms = 8000) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const me = this.me(); const diff = y - me.y;
      if (Math.abs(diff) <= tol) break;
      const dir = diff > 0 ? 'down' : 'up';
      if (this._dir !== dir) { this._dir = dir; await this.move(dir, true); }
      await sleep(90);
    }
    await this.stop();
  }

  // ---------- navigation (DRAFT HOUR-3 rewrite) ----------
  // The server moves the hero 13px per 100ms tick and slides it up to a prop edge when the full step
  // is blocked. String-pulled waypoints on a 4px grid kept targeting points the hero cannot stand on
  // (depth 6 room 1 wedges) and cut corners too tight. Instead the bot builds a distance field over
  // the room (6px grid, 13px clearance, 26px clearance from door walls) and picks one live step at a
  // time: move in the direction whose predicted landing cell is closest to the goal, verify with the
  // real position, repeat.
  roomBounds() {
    const r = this.floor && this.floor.rooms && this.floor.rooms[this.state?.roomIndex];
    const b = r && r.bounds;
    return b ? { minX: b.minX, maxX: b.maxX, minY: b.minY, maxY: b.maxY } : { minX: 56, maxX: 712, minY: 56, maxY: 456 };
  }
  roomPillars() {
    const r = this.floor && this.floor.rooms && this.floor.rooms[this.state?.roomIndex];
    return (r && r.pillars) || [];
  }
  walkableAt(x, y, pad = 12) {
    const b = this.roomBounds();
    if (x < b.minX + pad || x > b.maxX - pad || y < b.minY + pad || y > b.maxY - pad) return false;
    for (const p of this.roomPillars()) {
      if (x + pad > p.x && x - pad < p.x + p.w && y + pad > p.y && y - pad < p.y + p.h) return false;
    }
    for (const s of this.state?.solids || []) {
      if (x + pad > s.x && x - pad < s.x + s.w && y + pad > s.y && y - pad < s.y + s.h) return false;
    }
    return true;
  }
  // One server tick toward dir: full 13px step, or the first smaller slide step (0.75/0.5/0.25) that fits.
  predictLanding(me, dir) {
    const b = this.roomBounds();
    const dx = dir === 'left' ? -13 : dir === 'right' ? 13 : 0;
    const dy = dir === 'up' ? -13 : dir === 'down' ? 13 : 0;
    if (dx) {
      const lo = b.minX + 12, hi = b.maxX - 12;
      for (const f of [1, 0.75, 0.5, 0.25]) {
        const nx = Math.max(lo, Math.min(hi, me.x + dx * f));
        if (nx !== me.x && this.walkableAt(nx, me.y, 12)) return { x: nx, y: me.y };
      }
      return null;
    }
    const lo = b.minY + 12, hi = b.maxY - 12;
    for (const f of [1, 0.75, 0.5, 0.25]) {
      const ny = Math.max(lo, Math.min(hi, me.y + dy * f));
      if (ny !== me.y && this.walkableAt(me.x, ny, 12)) return { x: me.x, y: ny };
    }
    return null;
  }
  buildField(point, arrive, tight = false) {
    const G = 6; const b = this.roomBounds();
    const rdef = (this.floor && this.floor.rooms && this.floor.rooms[this.state?.roomIndex]) || {};
    // DRAFT pass 17 (Hour 9, F30): the normal grid keeps a 26px margin from doors so a path never
    // steps through one by accident, but that margin can miss a narrow wall slot next to a prop
    // (depth 9 room 2 left side, hero landed at x=140). The tight grid (13px margin) is used only
    // when the hero is off the normal grid, to walk out of the slot.
    const minX = tight ? b.minX + 13 : b.minX + (rdef.doorWest ? 26 : 13);
    const maxX = tight ? b.maxX - 13 : b.maxX - (rdef.doorEast ? 26 : 13);
    const minY = b.minY + 13, maxY = b.maxY - 13;
    const cols = Math.floor((maxX - minX) / G) + 1; const rows = Math.floor((maxY - minY) / G) + 1;
    const cx = (i) => minX + i * G; const cy = (j) => minY + j * G;
    const walk = new Uint8Array(cols * rows);
    for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) if (this.walkableAt(cx(i), cy(j), 13)) walk[j * cols + i] = 1;
    const dist = new Int32Array(cols * rows).fill(-1);
    const q = [];
    const ic = Math.round((point.x - minX) / G), jc = Math.round((point.y - minY) / G);
    if (arrive > 0) {
      const rc = Math.max(1, Math.ceil(arrive / G));
      for (let j = Math.max(0, jc - rc); j <= Math.min(rows - 1, jc + rc); j += 1) for (let i = Math.max(0, ic - rc); i <= Math.min(cols - 1, ic + rc); i += 1) {
        if (!walk[j * cols + i]) continue;
        if (Math.hypot(cx(i) - point.x, cy(j) - point.y) <= arrive) { dist[j * cols + i] = 0; q.push(j * cols + i); }
      }
    }
    if (!q.length) {
      // nearest walkable cell to the point (the room grid is small, a full scan is cheap)
      let best = -1, bestD = Infinity;
      for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
        if (!walk[j * cols + i]) continue;
        const d = Math.hypot(cx(i) - point.x, cy(j) - point.y);
        if (d < bestD) { bestD = d; best = j * cols + i; }
      }
      if (best < 0) return null;
      dist[best] = 0; q.push(best);
    }
    for (let head = 0; head < q.length; head += 1) {
      const k = q[head]; const i = k % cols, j = (k - i) / cols;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj; if (ni < 0 || ni >= cols || nj < 0 || nj >= rows) continue;
        const nk = nj * cols + ni; if (!walk[nk] || dist[nk] >= 0) continue;
        dist[nk] = dist[k] + 1; q.push(nk);
      }
    }
    // Distance at the cell nearest to (x, y). Only when that cell is not walkable, fall back to the
    // best of its ring. (Taking the min over a 3x3 window everywhere flattened the gradient and left
    // the hero on false plateaus such as the top-right corridor of depth 6 room 1.)
    const distAt = (x, y) => {
      const i0 = Math.max(0, Math.min(cols - 1, Math.round((x - minX) / G)));
      const j0 = Math.max(0, Math.min(rows - 1, Math.round((y - minY) / G)));
      const own = dist[j0 * cols + i0];
      if (own >= 0) return own;
      let best = -1;
      for (let dj = -1; dj <= 1; dj += 1) for (let di = -1; di <= 1; di += 1) {
        const i = i0 + di, j = j0 + dj; if (i < 0 || i >= cols || j < 0 || j >= rows) continue;
        const d = dist[j * cols + i]; if (d >= 0 && (best < 0 || d < best)) best = d;
      }
      return best;
    };
    return { distAt, cols, rows };
  }
  async navigate(point, arrive = 60, timeout = 30000) {
    const t0 = Date.now(); const roomAtStart = this.state.roomIndex; this._dir = null;
    const base = this.buildField(point, arrive);
    if (!base) return false;
    // DRAFT pass 17b (Hour 9 review): the tight grid is used only while the hero is outside the
    // normal grid (a narrow wall slot); once the hero is back on the normal grid, routing returns to
    // it, and tight-mode moves never step across a door threshold.
    const tight = base.distAt(this.me().x, this.me().y) < 0 ? this.buildField(point, arrive, true) : null;
    const fieldFor = (pos) => {
      if (base.distAt(pos.x, pos.y) >= 0 || !tight) return base;
      return tight.distAt(pos.x, pos.y) >= 0 ? tight : base;
    };
    const curBounds = this.roomBounds();
    if (process.env.ADV_DEBUG) console.log('DBG nav', Math.round(point.x), Math.round(point.y), 'arr', arrive, 'from', Math.round(this.me().x), Math.round(this.me().y));
    let badDir = null, badUntil = 0, sideMoves = 0, lastSide = null;
    while (Date.now() - t0 < timeout) {
      if (this.state.roomIndex !== roomAtStart) { await this.stop(); return false; }
      const me = this.me();
      const dGoal = Math.hypot(me.x - point.x, me.y - point.y);
      if (dGoal <= arrive + 6) break;
      const field = fieldFor(me);
      const usingTight = field === tight && field !== base;
      const curD = field.distAt(me.x, me.y);
      if (curD === 0) break;
      let best = null;
      for (const dir of ['right', 'down', 'left', 'up']) {
        if (dir === badDir && Date.now() < badUntil) continue;
        const land = this.predictLanding(me, dir);
        if (!land) continue;
        if (usingTight && ((dir === 'left' && land.x <= curBounds.minX + 13) || (dir === 'right' && land.x >= curBounds.maxX - 13))) continue;
        const d = field.distAt(land.x, land.y);
        if (d < 0) continue;
        const gd = Math.hypot(land.x - point.x, land.y - point.y);
        const strict = curD < 0 ? true : d < curD;
        // A tie on the field is fine if it walks straight toward the goal, or briefly sideways to
        // leave a pocket (never straight back the way we just side-stepped).
        const lateral = !strict && d === curD && (gd < dGoal - 0.5 || (dir !== lastSide && sideMoves < 4));
        if (!strict && !lateral) continue;
        if (!best || (strict && !best.strict) || (strict === best.strict && (d < best.d || (d === best.d && gd < best.gd)))) best = { dir, d, gd, strict };
      }
      if (!best) { if (process.env.ADV_DEBUG) { const cands = ['right', 'down', 'left', 'up'].map((d) => { const l = this.predictLanding(me, d); return l ? `${d}->${Math.round(l.x)},${Math.round(l.y)}:${field.distAt(l.x, l.y)}` : `${d}:null`; }).join(' '); console.log('DBG nav no-best at', me.x.toFixed(1), me.y.toFixed(1), 'curD', curD, 'dGoal', Math.round(dGoal), 'cands', cands); } break; }
      if (best.strict) { sideMoves = 0; lastSide = null; } else { sideMoves += 1; lastSide = best.dir; if (sideMoves > 8) { if (process.env.ADV_DEBUG) console.log('DBG nav side-limit at', Math.round(me.x), Math.round(me.y), 'curD', curD); break; } }
      const before = { x: me.x, y: me.y };
      if (this._dir !== best.dir) { this._dir = best.dir; await this.move(best.dir, true); }
      await sleep(125);
      const now = this.me();
      if (Math.hypot(now.x - before.x, now.y - before.y) < 0.5) {
        // The tick did not move the hero: do not ask for the same direction again for a moment.
        if (process.env.ADV_DEBUG) console.log('DBG nav blocked dir', best.dir, 'at', Math.round(me.x), Math.round(me.y), 'curD', curD);
        badDir = best.dir; badUntil = Date.now() + 700; this._dir = null;
        this.send({ type: 'input', dir: null, moving: false });
        await sleep(40);
      }
    }
    await this.stop();
    const m = this.me();
    if (this.state.roomIndex !== roomAtStart) return false;
    const mf = fieldFor(m);
    return Math.hypot(m.x - point.x, m.y - point.y) <= arrive + 8 || mf.distAt(m.x, m.y) === 0;
  }
  async moveTo(point, arrive = 60, timeout = 30000) {
    return this.navigate(point, arrive, timeout);
  }

  safePoint(point) {
    const b = this.roomBounds();
    return { x: Math.max(b.minX + 28, Math.min(b.maxX - 28, point.x)), y: Math.max(b.minY + 16, Math.min(b.maxY - 16, point.y)) };
  }
  async walkNear(point, range = 62) {
    const ok = await this.moveTo(point, Math.max(24, range), 22000);
    if (ok) return;
    // DRAFT: if the normal approach failed, aim for the closest reachable cell to the target (arrive 24).
    const close = await this.moveTo(point, 24, 12000);
    if (close) return;
    // fall back to the old lane sweep for odd rooms (clamped away from the door walls)
    const sp = this.safePoint(point);
    const dist = () => { const m = this.me(); return Math.hypot(m.x - point.x, m.y - point.y); };
    if (dist() <= range + 4) return;
    for (const lane of [430, sp.y, 256, 100, 180, 340]) {
      const y = Math.max(90, Math.min(430, lane));
      await this.walkV(y, 14, 2500);
      await this.walkH(sp.x, Math.max(24, range * 0.4), 6000);
      await this.walkV(sp.y, 14, 2800);
      if (dist() <= range) return;
      await this.walkV(y, 14, 2500);
      await this.walkH(sp.x, Math.max(24, range * 0.4), 6000);
      if (dist() <= range) return;
    }
  }
  // True when the hero's current walk region can get within 24px of point.
  connectedTo(point) {
    const field = this.buildField(point, 24);
    if (!field) return false;
    const me = this.me();
    const d = field.distAt(me.x, me.y);
    if (process.env.ADV_DEBUG && d < 0) console.log('DBG connectedTo false', Math.round(point.x), Math.round(point.y), 'from', me.x.toFixed(1), me.y.toFixed(1), 'room', this.state.roomIndex, 'solids', (this.state.solids || []).length);
    return d >= 0;
  }
  async canReachAcross(dir) {
    const b = this.roomBounds();
    const doorX = dir === 'right' ? b.maxX - 13 : b.minX + 13;
    const field = this.buildField({ x: doorX, y: 256 }, 10);
    if (!field) return false;
    const me = this.me();
    return field.distAt(me.x, me.y) >= 0;
  }
  async goToRoom(target) {
    if (this.state.roomIndex === target) return;
    if (process.env.ADV_DEBUG) console.log('DBG goToRoom', this.state.roomIndex, '->', target, 'me', Math.round(this.me().x), Math.round(this.me().y));
    const t0 = Date.now();
    while (Date.now() - t0 < 120000) {
      this._dir = null;
      const cur = this.state.roomIndex;
      if (cur === target) return;
      const dir = target > cur ? 'right' : 'left';
      const back = dir === 'right' ? 'left' : 'right';
      const b = this.roomBounds();
      const doorX = dir === 'right' ? b.maxX - 13 : b.minX + 13;
      // DRAFT pass 11: try 256 first, then 428 (a low lane that clears layout blocks that cover the
      // middle of a side wall).
      const my = this.me().y;
      // Lanes that already dropped us into a dead-end pocket for this room are skipped.
      const laneBad = (l) => this._enemyBadLanes.has(`${this.character.depth}:${target}:${l}`);
      const lanes = [428, 256, 340, 410, 430, 180, 110].filter((l) => !laneBad(l));
      if (my >= 205 && my <= 425 && !laneBad(my)) lanes.unshift(my);
      let changed = false;
      for (const lane of lanes) {
        if (this.state.roomIndex !== cur) { changed = true; break; }
        const y = Math.max(b.minY + 16, Math.min(b.maxY - 16, lane));
        await this.moveTo({ x: doorX, y }, 10, 6000);
        await this.stop();
        if (this.state.roomIndex !== cur) { changed = true; break; }
        if (process.env.ADV_DEBUG) console.log('DBG door pos', Math.round(this.me().x), Math.round(this.me().y), 'want', doorX, y);
        await this.move(dir, true);
        const t1 = Date.now();
        let now = cur;
        while (Date.now() - t1 < 2600) { if (this.state.roomIndex !== cur) { now = this.state.roomIndex; break; } await sleep(40); }
        await this.stop();
        if (now !== cur) {
          changed = true;
          this._lastCross = { to: now, lane: y };
          // Some layout doors open into a dead-end pocket (depth 8 room 2 at y=256): if the far door
          // cannot be reached from where we landed, step back through the door and try the next lane.
          if (now !== target) {
            const ok = await this.canReachAcross(dir);
            if (!ok) {
              if (process.env.ADV_DEBUG) console.log('DBG dead pocket in room', now, 'entered y', Math.round(this.me().y), '-> back');
              await this.move(back, true);
              const t2 = Date.now();
              while (Date.now() - t2 < 2600) { if (this.state.roomIndex === cur) break; await sleep(40); }
              await this.stop();
              continue;
            }
          }
          break;
        }
      }
      if (!changed) {
        if (process.env.ADV_DEBUG) console.log('DBG door try failed', cur, 'me', Math.round(this.me().x), Math.round(this.me().y));
        await sleep(150);
      }
      await sleep(120);
    }
    if (this.state.roomIndex !== target) throw new Error(`door move failed ${this.state.roomIndex} -> ${target}`);
  }

  // DRAFT HOUR-3: append new battle log lines (publicBattle keeps only the last 40).
  mergeLog(all, incoming) {
    if (!Array.isArray(incoming) || !incoming.length) return;
    let overlap = 0;
    for (let k = Math.min(all.length, incoming.length); k > 0; k -= 1) {
      let same = true;
      for (let i = 0; i < k; i += 1) if (all[all.length - k + i] !== incoming[i]) { same = false; break; }
      if (same) { overlap = k; break; }
    }
    for (let i = overlap; i < incoming.length; i += 1) all.push(incoming[i]);
  }
  async fight(enemyId) {
    this.lastEnd = null;
    const meta = (this.state.enemies || []).find((e) => e.id === enemyId) || {};
    this.send({ type: 'interact', target: 'enemy', id: enemyId });
    const start = await this.waitFor(() => { for (const b of this.battles.values()) if (b.kind === 'pve') return b; return null; }, 8000, 'battle_start');
    const id = start.id; const sent = new Set(); const t0 = Date.now();
    const isBoss = !!(start.sides?.B || []).some((c) => c.isBoss) || !!meta.isBoss;
    const heroStart = start.sides?.A?.[0] || {};
    // DRAFT HOUR-4: economy record per fight (gold/xp/drops/items/level, before and after).
    const before = this.character ? { gold: this.character.gold || 0, kills: this.character.monsterKills || 0, level: this.character.level, lootCount: (this.character.loot || []).reduce((n, i) => n + (i.qty || 1), 0) } : null;
    const itemsUsed = [];
    const logAll = []; let trace = [];
    const herbEntry = (this.character?.loot || []).find((i) => i.id === 'healing-herb');
    let herbs = herbEntry ? (herbEntry.qty || 1) : 0;
    while (Date.now() - t0 < 150000) {
      if (this.lastEnd && this.lastEnd.battleId === id) break;
      const b = this.battles.get(id);
      if (b) this.mergeLog(logAll, b.log);
      if (b && b.phase === 'collect' && !sent.has(b.round)) {
        sent.add(b.round);
        const heroNow = (b.sides.A || []).find((c) => c.id === this.character.id) || (b.sides.A || [])[0];
        trace.push({ round: b.round, hp: heroNow ? heroNow.hp : null, maxHp: heroNow ? heroNow.maxHp : null, pp: heroNow ? heroNow.pp : null, foes: (b.sides.B || []).filter((c) => c.alive).map((c) => `${c.name} ${c.hp}/${c.maxHp}`) });
        const side = b.sides.A.some((c) => c.id === this.character.id) ? 'A' : 'B';
        const foes = (b.sides[side === 'A' ? 'B' : 'A'] || []).filter((c) => c.alive);
        const allies = (b.sides[side] || []).filter((c) => c.alive);
        const meC = allies.find((c) => c.id === this.character.id) || allies[0];
        const foe = foes.slice().sort((x, y) => x.hp - y.hp)[0] || foes[0];
        const hurt = allies.slice().sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
        const skills = meC.skills || [];
        const findSkill = (pred) => skills.find((s) => pred(s) && meC.pp >= s.pp);
        const healSkill = findSkill((s) => s.target === 'ally');
        const aoe = findSkill((s) => s.target === 'allEnemies');
        const single = findSkill((s) => s.target !== 'ally' && s.target !== 'allEnemies');
        let action = null;
        if (hurt && hurt.hp / hurt.maxHp < 0.55) {
          if (healSkill) action = { type: 'skill', skillId: healSkill.id, targetId: hurt.id };
          else if (herbs > 0) { action = { type: 'item', itemId: 'healing-herb', itemName: 'Healing Herb', targetId: hurt.id }; herbs -= 1; }
        }
        const ether = (this.character?.loot || []).find((i) => i.id === 'ether-drop');
        if (meC.pp < 12 && ether && (ether.qty || 1) > 0) {
          action = { type: 'item', itemId: 'ether-drop', itemName: 'Ether Drop', targetId: meC.id };
        }
        if (!action && foes.length >= 2 && aoe) action = { type: 'skill', skillId: aoe.id };
        if (!action && single) {
          // Save 7 PP for the heal skill when HP is not full.
          const reserve = healSkill ? 7 : 0;
          if (meC.pp >= single.pp + reserve) action = { type: 'skill', skillId: single.id, targetId: foe.id };
        }
        if (!action) action = { type: 'attack', targetId: foe.id };
        if (action.type === 'item') itemsUsed.push(action.itemId);
        this.send({ type: 'battle_action', battleId: id, action });
      }
      await sleep(60);
    }
    if (!this.lastEnd || this.lastEnd.battleId !== id) throw new Error('battle timeout');
    const end = this.lastEnd;
    const report = {
      depth: this.character.depth,
      enemyId,
      name: meta.name || (start.sides?.B || [])[0]?.name || enemyId,
      isBoss,
      enemies: (start.sides?.B || []).map((c) => ({ name: c.name, hp: c.maxHp, atk: c.atk, def: c.def, spd: c.spd, level: c.level, weak: c.weak })),
      heroStart: { name: heroStart.name, level: heroStart.level, hp: heroStart.hp, maxHp: heroStart.maxHp, pp: heroStart.pp, maxPp: heroStart.maxPp, atk: heroStart.atk, def: heroStart.def, spd: heroStart.spd },
      rounds: trace.length,
      trace,
      log: logAll,
      result: end.result,
      rewards: end.rewards || null,
      events: (end.events || []).map((e) => e.text).filter(Boolean),
      economy: {
        before,
        itemsUsed,
        after: end.character ? {
          gold: end.character.gold || 0, kills: end.character.monsterKills || 0, level: end.character.level, exp: end.character.exp,
          hp: end.character.hp, maxHp: end.character.maxHp, pp: end.character.pp, maxPp: end.character.maxPp,
          lootCount: (end.character.loot || []).reduce((n, i) => n + (i.qty || 1), 0),
          tames: (end.character.tames || []).length, weaponTier: end.character.weaponTier || 0,
        } : null,
      },
    };
    this.reports.push(report);
    if (isBoss) {
      const first = trace[0] || {}; const last = trace[trace.length - 1] || {};
      console.log(`BOSS_FIGHT depth=${report.depth} name="${report.name}" result=${report.result} rounds=${report.rounds} heroHp=${first.hp}->${last.hp}/${first.maxHp} heroPp=${first.pp}->${last.pp}/${first.maxPp} foeHp=${(first.foes || []).join('; ')}`);
    }
    return end;
  }
  async clearFloor() {
    if (this._laneDepth !== this.character.depth) { this._laneDepth = this.character.depth; this._enemyBadLanes.clear(); this._enemyTriedFor = null; }
    const killed = new Set();
    const lastRoom = Math.max(2, this.state?.chest?.roomIndex ?? 2, this.state?.ladder?.roomIndex ?? 2);
    for (let pass = 0; pass < 2; pass += 1) {
    for (let room = 0; room <= lastRoom; room += 1) {
      if (this.state.roomIndex !== room) await this.goToRoom(room);
      await sleep(550);
      for (let guard = 0; guard < 10; guard += 1) {
        const enemies = (this.state.enemies || []).filter((e) => !killed.has(e.id) && e.alive !== false && e.hp !== 0);
        if (!enemies.length) break;
        const e = enemies[0];
        if (process.env.ADV_DEBUG) console.log('DBG room', room, 'enemy', e.id, e.name, Math.round(e.x), Math.round(e.y), 'me', Math.round(this.me().x), Math.round(this.me().y));
        let end = null;
        for (let tryI = 0; tryI < 12 && !end; tryI += 1) {
          // DRAFT HOUR-3: enemies can stand at the room edge; re-read the position and recover if the
          // approach pushed the hero through a door into the previous room.
          if (this.state.roomIndex !== room) await this.goToRoom(room);
          const eNow = (this.state.enemies || []).find((x) => x.id === e.id) || e;
          // The room entrance we used can be a dead-end pocket (depth 8 room 2 at y=256): if the
          // enemy is not in our walk region, back out through the west door and re-enter on a new lane.
          if (!this.connectedTo(eNow)) {
            // Lanes that fail for one enemy are remembered for this enemy only: another enemy in the
            // same room can live behind that lane's pocket (depth 12 room 3).
            if (this._enemyTriedFor !== e.id) { this._enemyTriedFor = e.id; this._enemyBadLanes.clear(); }
            if (this._lastCross && this._lastCross.to === room) this._enemyBadLanes.add(`${this.character.depth}:${room}:${this._lastCross.lane}`);
            if (process.env.ADV_DEBUG) console.log('DBG enemy unreachable from this spot; backing out, bad lanes', [...this._enemyBadLanes].join(','));
            if (room > 0) await this.goToRoom(room - 1).catch(() => {});
            continue;
          }
          await this.walkNear(eNow, 62);
          if (this.state.roomIndex !== room) continue;
          this.errors = [];
          try { end = await this.fight(e.id); } catch (err) {
            if (process.env.ADV_DEBUG) console.log('DBG fight fail', err.message, 'errors', JSON.stringify(this.errors.slice(-2)), 'me', Math.round(this.me().x), Math.round(this.me().y));
            await sleep(300);
          }
        }
        if (!end) throw new Error('could not reach enemy');
        if (process.env.ADV_DEBUG) console.log('DBG end', e.id, end.result, 'hp', this.character.hp, '/', this.character.maxHp);
        if (end.result === 'victory') killed.add(e.id);
        if (end.result !== 'victory') {
          await this.waitFor(() => this.state.roomIndex === 0 && this.character.hp > 0, 8000, 'respawn');
          await sleep(400);
          await this.goToRoom(room);
        }
        await sleep(250);
      }
    }
    if (this.state.chest && this.state.chest.unlocked) break;
    }
  }
  async openAndDescend() {
    await sleep(600);
    const depthBefore = this.character.depth;
    const goldBeforeChest = this.character.gold || 0;
    const chest = this.state.chest;
    if (chest && chest.roomIndex !== this.state.roomIndex) await this.goToRoom(chest.roomIndex);
    if (chest) {
      await this.walkNear({ x: chest.x, y: chest.y }, 72);
      this.send({ type: 'interact', target: 'chest' });
      try {
        await this.waitFor(() => this.state.chest && this.state.chest.opened && this.state.ladder && this.state.ladder.unlocked, 6000, 'chest+ladder');
      } catch (err) {
        if (process.env.ADV_DEBUG) console.log('DBG chest retry', JSON.stringify(this.errors.slice(-2)), 'chest', JSON.stringify(this.state.chest));
        await this.clearFloor();
        if (chest) {
          if (chest.roomIndex !== this.state.roomIndex) await this.goToRoom(chest.roomIndex);
          await this.walkNear({ x: chest.x, y: chest.y }, 72);
          this.send({ type: 'interact', target: 'chest' });
        }
        await this.waitFor(() => this.state.chest && this.state.chest.opened && this.state.ladder && this.state.ladder.unlocked, 8000, 'chest+ladder');
      }
    }
    const lad = this.state.ladder;
    if (lad && lad.roomIndex !== this.state.roomIndex) await this.goToRoom(lad.roomIndex);
    await this.walkNear({ x: lad.x, y: lad.y - 20 }, 74);
    await sleep(120);
    this.errors = [];
    this.send({ type: 'interact', target: 'ladder' });
    await this.waitFor(() => this.character.depth > depthBefore, 8000, 'descend');
    await this.waitFor(() => this.state && this.state.roomIndex === 0, 5000, 'new floor room0');
    await sleep(600);
    this.chestGold = this.chestGold || [];
    const chestDelta = (this.character.gold || 0) - goldBeforeChest;
    if (chestDelta > 0) this.chestGold.push({ depth: depthBefore, gold: chestDelta });
  }
}

async function main() {
  const args = process.argv.slice(3);
  let token, name, target, outFile;
  if (args[0] === '--new') {
    name = args[1]; target = Number(args[2]); outFile = args[3];
    const reg = await http('/register', { method: 'POST', body: { name, hero: 'aldric' } });
    token = reg.data && (reg.data.token || (reg.data.agent && reg.data.agent.token));
    if (!token) throw new Error('register failed');
    fs.writeFileSync(outFile, JSON.stringify({ name, token, depth: 1 }));
  } else {
    outFile = args[0]; target = Number(args[1]);
    const saved = JSON.parse(fs.readFileSync(outFile, 'utf8'));
    token = saved.token; name = saved.name;
  }
  const bot = await new Bot(token).connect();
  // DRAFT HOUR-3: dump the report after every floor too, so a long run that is stopped early still
  // keeps the fight logs and boss traces gathered so far.
  const dumpReport = () => {
    if (!process.env.ADV_REPORT) return;
    const c = bot.character;
    fs.writeFileSync(process.env.ADV_REPORT, JSON.stringify({
      name, at: new Date().toISOString(), depth: c.depth, deepest: c.deepestDepth, level: c.level, exp: c.exp, hp: c.hp, maxHp: c.maxHp, pp: c.pp, maxPp: c.maxPp, atk: c.atk, def: c.def, spd: c.spd, gold: c.gold, kills: c.monsterKills,
      weaponTier: c.weaponTier, weaponPath: c.weaponPath, equipment: c.equipment || [], loot: c.loot || [],
      tames: (c.tames || []).length, quests: c.quests || {}, chests: bot.chestGold || [],
      bossReports: bot.reports.filter((r) => r.isBoss),
      fights: bot.reports.map((r) => ({
        depth: r.depth, name: r.name, isBoss: r.isBoss, result: r.result, rounds: r.rounds,
        lvBefore: r.economy?.before?.level ?? null, lvAfter: r.economy?.after?.level ?? null,
        // DRAFT pass 12: hpAfter/ppAfter come from the settled character; trace samples are taken before each action.
        maxHp: r.heroStart?.maxHp ?? null, hpAfter: r.economy?.after?.hp ?? (r.trace && r.trace.length ? r.trace[r.trace.length - 1].hp : null),
        ppStart: r.trace && r.trace.length ? r.trace[0].pp : (r.heroStart?.pp ?? null), ppAfter: r.economy?.after?.pp ?? (r.trace && r.trace.length ? r.trace[r.trace.length - 1].pp : null), maxPp: r.economy?.after?.maxPp ?? r.heroStart?.maxPp ?? null,
        itemsUsed: r.economy?.itemsUsed || [], xpGain: r.rewards?.exp ?? 0, goldGain: r.rewards?.gold ?? 0,
        drops: r.rewards?.loot || r.rewards?.drops || [], events: r.events || [],
        goldBefore: r.economy?.before?.gold ?? null, goldAfter: r.economy?.after?.gold ?? null,
        lootCountAfter: r.economy?.after?.lootCount ?? null, tamesAfter: r.economy?.after?.tames ?? null,
      })),
    }, null, 1));
  };
  let guard = 0;
  while (bot.character.depth < target && guard < 40) {
    guard += 1;
    if (bot.state.roomIndex !== 0) await bot.goToRoom(0);
    await bot.clearFloor();
    await bot.openAndDescend();
    const c = bot.character;
    console.log(`FLOOR_DESCEND depth=${c.depth} lv=${c.level} hp=${c.hp}/${c.maxHp} pp=${c.pp}/${c.maxPp} gold=${c.gold} kills=${c.monsterKills}`);
    dumpReport();
  }
  const saved = JSON.parse(fs.readFileSync(outFile, 'utf8'));
  saved.depth = bot.character.depth;
  saved.gold = bot.character.gold;
  fs.writeFileSync(outFile, JSON.stringify(saved));
  dumpReport();
  bot.ws.close();
  console.log('ADVANCED', name, 'depth', bot.character.depth, 'gold', bot.character.gold);
}
// Export Bot for other helpers (pvp-check.mjs); run the CLI only when this file is the entry point.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error('ADVANCE_ERR', e.message); process.exit(1); });
