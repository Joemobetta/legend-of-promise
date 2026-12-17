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
    if (msg.type === 'welcome') { this.character = msg.character; this.state = msg.room; }
    else if (msg.type === 'room' || msg.type === 'descend') { if (msg.character) this.character = msg.character; if (msg.room) this.state = msg.room; }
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
  async goToRoom(target) {
    if (this.state.roomIndex === target) return;
    if (Math.abs(this.me().y - 256) > 28) await this.walkV(256, 20);
    const t0 = Date.now();
    while (Date.now() - t0 < 25000) {
      this._dir = null;
      const cur = this.state.roomIndex;
      if (cur === target) return;
      const dir = target > cur ? 'right' : 'left';
      let changed = false;
      for (const lane of [256, 430, 100, 340, 180, 300, 212, 400, 120, 460]) {
        if (this.state.roomIndex !== cur) { changed = true; break; }
        if (Math.abs(this.me().y - lane) > 16) await this.walkV(Math.max(86, Math.min(430, lane)), 16, 2800);
        await this.move(dir, true);
        const t1 = Date.now();
        while (Date.now() - t1 < 5200) { if (this.state.roomIndex !== cur) { changed = true; break; } await sleep(50); }
        await this.stop();
        if (changed) break;
      }
      if (!changed) throw new Error(`door move failed ${cur} -> ${target}`);
    }
  }
  async walkNear(point, range = 80) {
    const reach = range;
    const dist = () => { const m = this.me(); return Math.hypot(m.x - point.x, m.y - point.y); };
    if (dist() <= reach) return;
    await this.walkAxis(point, range, 2500);
    if (dist() <= reach) return;
    // Back out to the entry-side corridor first (arena pillars can trap the hero in a side pocket).
    await this.walkH(90, 20, 4500);
    for (const lane of [430, point.y, 256, 100, 180, 340]) {
      const y = Math.max(90, Math.min(430, lane));
      await this.walkV(y, 14, 2500);
      await this.walkH(point.x, Math.max(24, range * 0.4), 6000);
      await this.walkV(point.y, 14, 2800);
      if (dist() <= reach) return;
      await this.walkV(y, 14, 2500);
      await this.walkH(point.x, Math.max(24, range * 0.4), 6000);
      if (dist() <= reach) return;
    }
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
    if (Math.abs(this.me().y - 204) > 12) await this.walkV(204, 12);
    await this.walkH(lad.x - 85, 14);
    await this.walkV(lad.y, 12);
    await this.push('right', 1200);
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
