// DRAFT live check with our own test hero (never Navi): earns gold in PvE, then checks
// paid forge, paid herb purchase, quest hand-in, gear equip and one battle with the new weapon skill.
// Usage: node workers/depths-room/live-check.mjs [baseUrl]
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
  constructor(name, token) {
    this.name = name; this.token = token; this.ws = null;
    this.character = null; this.state = null; this.battles = new Map(); this.lastEnd = null; this.errors = [];
  }
  async connect() {
    const proto = BASE.startsWith('https') ? 'wss' : 'ws';
    this.ws = new WebSocket(`${proto}://${new URL(BASE).host}/api/lop/depths/ws?token=${encodeURIComponent(this.token)}`);
    this.ws.addEventListener('message', (ev) => this.onMessage(JSON.parse(ev.data)));
    await this.waitFor(() => this.character && this.state, 8000, 'welcome');
    return this;
  }
  onMessage(msg) {
    if (msg.type === 'welcome') { this.character = msg.character; this.state = msg.room; }
    else if (msg.type === 'room' || msg.type === 'descend') { if (msg.character) this.character = msg.character; if (msg.floor) this.floor = msg.floor; if (msg.room) this.state = msg.room; }
    else if (msg.type === 'state') this.state = msg;
    else if (msg.type === 'character') this.character = msg.character;
    else if (msg.type === 'battle_start' || msg.type === 'battle_update') this.battles.set(msg.battle.id, msg.battle);
    else if (msg.type === 'battle_end') { this.battles.delete(msg.battleId); this.lastEnd = msg; if (msg.character) this.character = msg.character; }
    else if (msg.type === 'error') this.errors.push(msg);
  }
  send(obj) { this.ws.send(JSON.stringify(obj)); }
  async waitFor(fn, timeoutMs = 8000, label = 'condition') {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) { const v = fn(); if (v) return v; await sleep(30); }
    throw new Error(`TIMEOUT ${label} errors=${JSON.stringify(this.errors.slice(-3))}`);
  }
  me() { return (this.state?.players?.find((p) => p.id === this.character.id)) || this.character; }
  async move(dir, moving) { this.send({ type: 'input', dir: moving ? dir : null, moving: !!moving }); }
  async stop() { this._dir = null; await this.move(null, false); await sleep(140); }
  async push(dir, ms) { this._dir = dir; await this.move(dir, true); await sleep(ms); await this.stop(); }
  async walkAxis(point, range, timeoutMs = 3500) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const me = this.me();
      if (Math.hypot(me.x - point.x, me.y - point.y) <= range) break;
      const dx = point.x - me.x; const dy = point.y - me.y;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      const before = { x: me.x, y: me.y };
      if (this._dir !== dir) { this._dir = dir; await this.move(dir, true); }
      await sleep(110);
      const now = this.me();
      if (Math.hypot(now.x - before.x, now.y - before.y) < 0.5) { await sleep(110); const again = this.me(); if (Math.hypot(again.x - before.x, again.y - before.y) < 0.5) break; }
    }
    await this.stop();
  }
  async walkH(x, tol = 24, timeoutMs = 12000) {
    const t0 = Date.now(); let stuck = 0; let lastX = this.me().x;
    while (Date.now() - t0 < timeoutMs) {
      const me = this.me(); const diff = x - me.x;
      if (Math.abs(diff) <= tol) break;
      const dir = diff > 0 ? 'right' : 'left';
      if (this._dir !== dir) { this._dir = dir; await this.move(dir, true); }
      await sleep(90);
      const nowX = this.me().x;
      if (Math.abs(nowX - lastX) < 0.5) stuck += 1; else stuck = 0;
      lastX = nowX;
      if (stuck > 40) break;
    }
    await this.stop();
  }
  async walkV(y, tol = 14, timeoutMs = 8000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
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
      await this.move(dir, true);
      const t1 = Date.now();
      let changed = false;
      while (Date.now() - t1 < 7000) { if (this.state.roomIndex !== cur) { changed = true; break; } await sleep(50); }
      await this.stop();
      if (!changed) throw new Error(`door move failed ${cur} -> ${target}`);
    }
  }
  async walkNear(point, range = 85) {
    const me = this.me();
    const tolX = Math.max(24, range * 0.4);
    const vault = this.state.roomIndex === 2;
    const crosses = vault && ((me.x < 415 && point.x > 425) || (me.x > 415 && point.x < 343));
    if (crosses) {
      if (Math.abs(me.y - 204) > 12) await this.walkV(204, 12);
      await this.walkH(point.x, tolX);
      await sleep(100);
    }
    await this.walkAxis(point, range, 3500);
    const end = this.me();
    return Math.hypot(end.x - point.x, end.y - point.y);
  }
  async fight(enemyId, skillId) {
    this.lastEnd = null;
    this.send({ type: 'interact', target: 'enemy', id: enemyId });
    const start = await this.waitFor(() => { for (const b of this.battles.values()) if (b.kind === 'pve') return b; return null; }, 8000, 'battle_start');
    const battleId = start.id;
    const sent = new Set();
    let usedSkill = false;
    const t0 = Date.now();
    while (Date.now() - t0 < 45000) {
      if (this.lastEnd && this.lastEnd.battleId === battleId) break;
      const battle = this.battles.get(battleId);
      if (battle && battle.phase === 'collect' && !sent.has(battle.round)) {
        sent.add(battle.round);
        const meSide = battle.sides.A.some((c) => c.id === this.character.id) ? 'A' : 'B';
        const foe = battle.sides[meSide === 'A' ? 'B' : 'A'].find((c) => c.alive) || battle.sides[meSide === 'A' ? 'B' : 'A'][0];
        let action = { type: 'attack', targetId: foe.id };
        if (skillId && !usedSkill) {
          const meC = battle.sides[meSide].find((c) => c.id === this.character.id);
          if (meC && (meC.skills || []).some((s) => s.id === skillId) && meC.pp >= 5) { action = { type: 'skill', skillId, targetId: foe.id }; usedSkill = true; }
        }
        this.send({ type: 'battle_action', battleId, action });
      }
      await sleep(60);
    }
    const end = this.lastEnd;
    if (!end || end.battleId !== battleId) throw new Error('battle timeout');
    return { end, usedSkill };
  }
}

async function main() {
  const out = {};
  const name = `BuffyTest${Date.now().toString(36).slice(-5)}`;
  const reg = await http('/register', { method: 'POST', body: { name, hero: 'aldric' } });
  const token = reg.data && (reg.data.token || (reg.data.agent && reg.data.agent.token));
  if (!token) throw new Error('register failed: ' + JSON.stringify(reg).slice(0, 200));
  out.hero = { name, id: reg.data.character && reg.data.character.id, token };
  const bot = await new Bot(name, token).connect();
  const descend = async () => {
    // Room 2 cleared: open chest, then use the ladder on the upper side.
    const depthBefore = bot.character.depth;
    const chest = bot.state.chest;
    if (chest) await bot.walkNear({ x: chest.x, y: chest.y }, 72);
    bot.send({ type: 'interact', target: 'chest' });
    await bot.waitFor(() => bot.state.chest && bot.state.chest.opened && bot.state.ladder && bot.state.ladder.unlocked, 6000, 'chest+ladder');
    const lad = bot.state.ladder;
    if (Math.abs(bot.me().y - 204) > 12) await bot.walkV(204, 12);
    await bot.walkH(lad.x - 85, 14);
    await bot.walkV(lad.y, 12);
    await bot.push('right', 1200);
    bot.send({ type: 'interact', target: 'ladder' });
    await bot.waitFor(() => bot.character.depth > depthBefore, 8000, 'descend');
    await bot.waitFor(() => bot.state && bot.state.roomIndex === 0, 5000, 'new floor room0');
    await sleep(600);
  };
  const harvest = async (maxKills) => {
    let kills = 0;
    for (let attempt = 0; attempt < 4 && kills < maxKills; attempt += 1) {
      for (let room = 0; room <= 2 && kills < maxKills; room += 1) {
        if (bot.state.roomIndex !== room) await bot.goToRoom(room);
        for (let guard = 0; guard < 6 && kills < maxKills; guard += 1) {
          const enemies = bot.state.enemies || [];
          if (!enemies.length) break;
          const e = enemies[0];
          await bot.walkNear(e, 80);
          const res = await bot.fight(e.id, this && this.skillId);
          kills += 1;
          if (res.end.result !== 'victory') { await bot.waitFor(() => bot.state.roomIndex === 0 && bot.character.hp > 0 && bot.state.enemies && bot.state.enemies.length, 8000, 'respawn'); room = -1; break; }
          await sleep(250);
        }
      }
      if (kills < maxKills) {
        if (bot.state.roomIndex === 2 && bot.state.cleared) await descend();
        else break;
      }
    }
    return kills;
  };
  out.killsBefore = await harvest(4);
  out.afterHarvest = { gold: bot.character.gold, loot: (bot.character.loot || []).map((i) => `${i.id}x${i.qty || 1}`) };
  // Paid herb purchase (5 gold)
  out.shop = (await http('/shop', { method: 'POST', body: { token, itemId: 'healing-herb' } })).data;
  // Paid forge (blade tier 1, 25 gold)
  out.forge = (await http('/forge', { method: 'POST', body: { token, path: 'blade' } })).data;
  // Quest hand-in for any carried quest item
  const fresh = (await http('/character?token=' + encodeURIComponent(token))).data;
  const loot = (bot.character.loot || []).map((i) => i.id);
  const questFor = loot.includes('iron-shard') ? 'produce' : loot.includes('ether-drop') ? 'potion' : loot.includes('depth-crystal') ? 'smith' : null;
  out.quest = questFor ? { npc: questFor, result: (await http('/quest', { method: 'POST', body: { token, npc: questFor } })).data } : { npc: null, note: 'no quest item dropped yet' };
  // Equip any dropped gear
  const gear = loot.find((id) => ['bark-armor', 'spark-trinket', 'wind-boots'].includes(id));
  out.equip = gear ? (await http('/equip', { method: 'POST', body: { token, itemId: gear } })).data : { note: 'no gear dropped yet' };
  // One battle using the new weapon skill (Cleave from blade tier 1)
  let skillRemaining = 1;
  out.killsAfter = 0;
  for (let attempt = 0; attempt < 6 && !out.skillBattle; attempt += 1) {
    for (let room = 0; room <= 2 && !out.skillBattle; room += 1) {
      if (bot.state.roomIndex !== room) await bot.goToRoom(room);
      const enemies = bot.state.enemies || [];
      if (!enemies.length) continue;
      await bot.walkNear(enemies[0], 80);
      const res = await bot.fight(enemies[0].id, skillRemaining ? 'weapon-cleave' : null);
      if (skillRemaining) skillRemaining = res.usedSkill ? 0 : 1;
      const log = (res.end.events || []).map((e) => e.text || '').join(' | ');
      if (res.usedSkill) out.skillBattle = { usedSkill: true, cleaveSeen: /Cleave/i.test(log), result: res.end.result, log: log.slice(0, 300) };
      if (res.end.result !== 'victory') { await bot.waitFor(() => bot.state.roomIndex === 0 && bot.character.hp > 0 && bot.state.enemies && bot.state.enemies.length, 8000, 'respawn'); break; }
      await sleep(250);
    }
    if (!out.skillBattle && bot.state.roomIndex === 2 && bot.state.cleared) { try { await descend(); } catch { break; } }
  }
  out.skillBattle = null;
  for (let room = 0; room <= 2 && !out.skillBattle; room += 1) {
    if (bot.state.roomIndex !== room) await bot.goToRoom(room);
    const enemies = bot.state.enemies || [];
    if (!enemies.length) continue;
    await bot.walkNear(enemies[0], 80);
    const res = await bot.fight(enemies[0].id, 'weapon-cleave');
    const log = (res.end.events || []).map((e) => e.text || '').join(' | ');
    out.skillBattle = { usedSkill: res.usedSkill, cleaveSeen: /Cleave/i.test(log), result: res.end.result, log: log.slice(0, 300) };
  }
  out.finalChar = (await http('/character?token=' + encodeURIComponent(token))).data;
  bot.ws.close();
  console.log(JSON.stringify(out, null, 1));
}
main().catch((e) => { console.error('LIVE_CHECK_ERR', e.message); process.exit(1); });
