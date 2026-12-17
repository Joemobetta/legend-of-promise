// DRAFT helper: drive one test hero down the Depths for live visual checks.
// node advance.mjs <base> --new <name> <targetDepth> <outFile>
// node advance.mjs <base> <inOutTokenFile> <targetDepth>
import fs from 'node:fs';
const BASE = (process.argv[2] || 'https://legend-of-promise.pages.dev').replace(/\/$/, '');
const API = `${BASE}/api/lop/depths`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function http(path, { method = 'GET', body } = {}) {
  const res = await fetch(API + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { /* ignore */ }
  return { status: res.status, data };
}
class Bot {
  constructor(token) { this.token = token; this.character = null; this.state = null; this.battles = new Map(); this.lastEnd = null; this.errors = []; }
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

  // ---------- grid pathfinder (BFS over room bounds + solids + pillars) ----------
  roomBounds() {
    const r = this.floor && this.floor.rooms && this.floor.rooms[this.state?.roomIndex];
    const b = r && r.bounds;
    return b ? { minX: b.minX, maxX: b.maxX, minY: b.minY, maxY: b.maxY } : { minX: 56, maxX: 712, minY: 56, maxY: 456 };
  }
  roomPillars() {
    const r = this.floor && this.floor.rooms && this.floor.rooms[this.state?.roomIndex];
    return (r && r.pillars) || [];
  }
  walkableAt(x, y, pad = 14) {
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
  lineClear(x1, y1, x2, y2, pad = 14) {
    const d = Math.hypot(x2 - x1, y2 - y1); const n = Math.max(1, Math.ceil(d / 6));
    for (let i = 0; i <= n; i += 1) { const t = i / n; if (!this.walkableAt(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, pad)) return false; }
    return true;
  }
  planPath(point, arrive = 60) {
    const G = 8; const b = this.roomBounds();
    const me = this.me();
    const minX = b.minX + 14, maxX = b.maxX - 14, minY = b.minY + 14, maxY = b.maxY - 14;
    const cols = Math.floor((maxX - minX) / G) + 1; const rows = Math.floor((maxY - minY) / G) + 1;
    const cx = (i) => minX + i * G; const cy = (j) => minY + j * G;
    const toCell = (x, y) => [Math.max(0, Math.min(cols - 1, Math.round((x - minX) / G))), Math.max(0, Math.min(rows - 1, Math.round((y - minY) / G)))];
    const walk = (i, j) => i >= 0 && i < cols && j >= 0 && j < rows && this.walkableAt(cx(i), cy(j), 14);
    const [si, sj] = toCell(me.x, me.y);
    const starts = [[si, sj]];
    if (!walk(si, sj)) { for (let r = 1; r <= 3 && starts.length < 9; r += 1) for (let di = -r; di <= r; di += 1) for (let dj = -r; dj <= r; dj += 1) if (walk(si + di, sj + dj)) starts.push([si + di, sj + dj]); }
    const key = (i, j) => j * cols + i;
    const prev = new Map(); const q = []; const seen = new Set();
    for (const [a, b2] of starts) { if (walk(a, b2)) { seen.add(key(a, b2)); prev.set(key(a, b2), null); q.push([a, b2]); } }
    let goal = null; let best = null; let bestD = Infinity;
    while (q.length) {
      const [i, j] = q.shift();
      const d = Math.hypot(cx(i) - point.x, cy(j) - point.y);
      if (d <= arrive) { goal = [i, j]; break; }
      if (d < bestD) { bestD = d; best = [i, j]; }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj; const k = key(ni, nj);
        if (!walk(ni, nj) || seen.has(k)) continue;
        seen.add(k); prev.set(k, [i, j]); q.push([ni, nj]);
      }
    }
    if (!goal) goal = best; // closest reachable cell
    if (!goal) return null;
    const cells = []; let cur = goal;
    while (cur) { cells.push(cur); cur = prev.get(key(cur[0], cur[1])); }
    cells.reverse();
    let pts = cells.map(([i, j]) => ({ x: cx(i), y: cy(j) }));
    // string-pull from the actual hero position
    const out = []; let from = { x: me.x, y: me.y }; let idx = 0;
    while (idx < pts.length) {
      let far = idx;
      for (let k = pts.length - 1; k > idx; k -= 1) { if (this.lineClear(from.x, from.y, pts[k].x, pts[k].y, 11)) { far = k; break; } }
      out.push(pts[far]); from = pts[far]; idx = far + 1;
    }
    return out;
  }
  async driveAxis(axis, target, tol, ms = 900) {
    const t0 = Date.now(); let stuck = 0;
    while (Date.now() - t0 < ms) {
      const me = this.me();
      const diff = target - me[axis];
      if (Math.abs(diff) <= tol) break;
      const dir = axis === 'x' ? (diff > 0 ? 'right' : 'left') : (diff > 0 ? 'down' : 'up');
      if (this._dir !== dir) { this._dir = dir; await this.move(dir, true); }
      const before = me[axis]; await sleep(95);
      const after = this.me()[axis];
      if (Math.abs(after - before) < 0.25) { stuck += 1; if (stuck >= 9) break; } else stuck = 0;
    }
  }
  async moveTo(point, arrive = 60, timeout = 30000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const me = this.me();
      const d0 = Math.hypot(me.x - point.x, me.y - point.y);
      if (d0 <= arrive) { await this.stop(); return true; }
      const path = this.planPath(point, arrive);
      if (!path || !path.length) break;
      let ok = true;
      for (const wp of path) {
        const m = this.me();
        if (Math.hypot(m.x - point.x, m.y - point.y) <= arrive) break;
        const dx = wp.x - m.x, dy = wp.y - m.y;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
          // prefer the bigger delta, but step off an axis only when the next step is walkable
          const sx = Math.sign(dx), sy = Math.sign(dy);
          const tryX = () => this.walkableAt(m.x + sx * 8, m.y, 13);
          const tryY = () => this.walkableAt(m.x, m.y + sy * 8, 13);
          let order = Math.abs(dx) >= Math.abs(dy) ? ['x', 'y'] : ['y', 'x'];
          if (order[0] === 'x' && Math.abs(dx) > 3 && !tryX() && Math.abs(dy) > 3 && tryY()) order = ['y', 'x'];
          if (order[0] === 'y' && Math.abs(dy) > 3 && !tryY() && Math.abs(dx) > 3 && tryX()) order = ['x', 'y'];
          if (order[0] === 'x' && Math.abs(dx) > 3) await this.driveAxis('x', wp.x, 3, 700);
          else if (order[0] === 'y' && Math.abs(dy) > 3) await this.driveAxis('y', wp.y, 3, 700);
          const m2 = this.me();
          const dx2 = wp.x - m2.x, dy2 = wp.y - m2.y;
          if (Math.abs(dy2) > 3 && Math.abs(dy2) >= Math.abs(dx2)) { if (this.walkableAt(m2.x, m2.y + Math.sign(dy2) * 8, 13)) await this.driveAxis('y', wp.y, 3, 700); }
          else if (Math.abs(dx2) > 3) { if (this.walkableAt(m2.x + Math.sign(dx2) * 8, m2.y, 13)) await this.driveAxis('x', wp.x, 3, 700); }
          await this.stop();
        }
        const m3 = this.me();
        const moved = Math.hypot(m3.x - m.x, m3.y - m.y);
        if (moved < 2) { ok = false; break; }
      }
      if (!ok) await sleep(80);
    }
    await this.stop();
    const m = this.me();
    return Math.hypot(m.x - point.x, m.y - point.y) <= arrive + 4;
  }
  async walkNear(point, range = 62) {
    const ok = await this.moveTo(point, Math.max(24, range), 22000);
    if (ok) return;
    // fall back to the old lane sweep for odd rooms
    const dist = () => { const m = this.me(); return Math.hypot(m.x - point.x, m.y - point.y); };
    if (dist() <= range + 4) return;
    for (const lane of [430, point.y, 256, 100, 180, 340]) {
      const y = Math.max(90, Math.min(430, lane));
      await this.walkV(y, 14, 2500);
      await this.walkH(point.x, Math.max(24, range * 0.4), 6000);
      await this.walkV(point.y, 14, 2800);
      if (dist() <= range) return;
      await this.walkV(y, 14, 2500);
      await this.walkH(point.x, Math.max(24, range * 0.4), 6000);
      if (dist() <= range) return;
    }
  }
  async goToRoom(target) {
    if (this.state.roomIndex === target) return;
    if (process.env.ADV_DEBUG) console.log('DBG goToRoom', this.state.roomIndex, '->', target, 'me', Math.round(this.me().x), Math.round(this.me().y));
    const t0 = Date.now();
    while (Date.now() - t0 < 40000) {
      this._dir = null;
      const cur = this.state.roomIndex;
      if (cur === target) return;
      const dir = target > cur ? 'right' : 'left';
      const b = this.roomBounds();
      const doorX = dir === 'right' ? b.maxX - 13 : b.minX + 13;
      const lanes = [this.me().y, 256, 410, 110, 340, 180, 430];
      let changed = false;
      for (const lane of lanes) {
        if (this.state.roomIndex !== cur) { changed = true; break; }
        const y = Math.max(b.minY + 16, Math.min(b.maxY - 16, lane));
        await this.moveTo({ x: doorX, y }, 10, 7000);
        await this.stop();
        if (process.env.ADV_DEBUG) console.log('DBG door pos', Math.round(this.me().x), Math.round(this.me().y), 'want', doorX, y);
        await this.move(dir, true);
        const t1 = Date.now();
        while (Date.now() - t1 < 2600) { if (this.state.roomIndex !== cur) { changed = true; break; } await sleep(40); }
        await this.stop();
        if (changed) break;
      }
      if (!changed) { if (process.env.ADV_DEBUG) console.log('DBG door try failed', cur, 'me', Math.round(this.me().x), Math.round(this.me().y), 'bounds', JSON.stringify(this.roomBounds()), 'solids', (this.state.solids||[]).length); await sleep(150); }
      if (Date.now() - t0 > 36000) break;
    }
    if (this.state.roomIndex !== target) throw new Error(`door move failed ${this.state.roomIndex} -> ${target}`);
  }

  async fight(enemyId) {
    this.lastEnd = null;
    this.send({ type: 'interact', target: 'enemy', id: enemyId });
    const start = await this.waitFor(() => { for (const b of this.battles.values()) if (b.kind === 'pve') return b; return null; }, 8000, 'battle_start');
    const id = start.id; const sent = new Set(); const t0 = Date.now();
    const herbEntry = (this.character?.loot || []).find((i) => i.id === 'healing-herb');
    let herbs = herbEntry ? (herbEntry.qty || 1) : 0;
    while (Date.now() - t0 < 75000) {
      if (this.lastEnd && this.lastEnd.battleId === id) break;
      const b = this.battles.get(id);
      if (b && b.phase === 'collect' && !sent.has(b.round)) {
        sent.add(b.round);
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
        this.send({ type: 'battle_action', battleId: id, action });
      }
      await sleep(60);
    }
    if (!this.lastEnd || this.lastEnd.battleId !== id) throw new Error('battle timeout');
    return this.lastEnd;
  }
  async clearFloor() {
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
        for (let tryI = 0; tryI < 4 && !end; tryI += 1) {
          await this.walkNear(e, 62);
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
  let guard = 0;
  while (bot.character.depth < target && guard < 6) {
    guard += 1;
    if (bot.state.roomIndex !== 0) await bot.goToRoom(0);
    await bot.clearFloor();
    await bot.openAndDescend();
  }
  const saved = JSON.parse(fs.readFileSync(outFile, 'utf8'));
  saved.depth = bot.character.depth;
  saved.gold = bot.character.gold;
  fs.writeFileSync(outFile, JSON.stringify(saved));
  bot.ws.close();
  console.log('ADVANCED', name, 'depth', bot.character.depth, 'gold', bot.character.gold);
}
main().catch((e) => { console.error('ADVANCE_ERR', e.message); process.exit(1); });
