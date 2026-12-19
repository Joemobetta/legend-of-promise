// DRAFT live check with our own test hero (never Navi): earns gold in PvE, then checks
// paid forge, paid herb purchase, quest hand-in, gear equip and one battle with the new weapon skill.
// Usage: node workers/depths-room/live-check.mjs [baseUrl]
const BASE = (process.argv[2] || 'https://legend-of-promise.pages.dev').replace(/\/$/, '');
import { Bot as NavBot } from './advance.mjs';
const API = `${BASE}/api/lop/depths`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function http(path, { method = 'GET', body } = {}) {
  const res = await fetch(API + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { /* ignore */ }
  return { status: res.status, data };
}

// DRAFT pass 19: use the advance.mjs Bot for room navigation (field pathfinding around props).
// The old single-lane walk stopped short in room 1 and hit a prop. fight() here can use one
// weapon skill once (the forge check), then basic attacks.
class Bot extends NavBot {
  constructor(name, token) { super(token); this.name = name; }
  async walkNear(point, range = 85) {
    await super.walkNear(point, range);
    const end = this.me();
    return Math.hypot(end.x - point.x, end.y - point.y);
  }
  // Walk to an enemy in a room. The nav field can slip back through the west door right after
  // entering a room; if the hero leaves the room, re-enter and walk again (DRAFT pass 19).
  async approach(room, e) {
    for (let i = 0; i < 3; i += 1) {
      if (this.state.roomIndex !== room) await this.goToRoom(room);
      await this.walkNear(e, 80);
      if (this.state.roomIndex === room && (this.state.enemies || []).some((x) => x.id === e.id && x.alive !== false)) return true;
    }
    return false;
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
      for (let room = 0; room <= 3 && kills < maxKills; room += 1) {
        if (bot.state.roomIndex !== room) await bot.goToRoom(room);
        for (let guard = 0; guard < 6 && kills < maxKills; guard += 1) {
          const enemies = bot.state.enemies || [];
          if (!enemies.length) break;
          const e = enemies[0];
          if (!(await bot.approach(room, e))) break;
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
    for (let room = 0; room <= 4 && !out.skillBattle; room += 1) {
      if (bot.state.roomIndex !== room) await bot.goToRoom(room);
      const enemies = bot.state.enemies || [];
      if (!enemies.length) continue;
      if (!(await bot.approach(room, enemies[0]))) continue;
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
  for (let room = 0; room <= 4 && !out.skillBattle; room += 1) {
    if (bot.state.roomIndex !== room) await bot.goToRoom(room);
    const enemies = bot.state.enemies || [];
    if (!enemies.length) continue;
    if (!(await bot.approach(room, enemies[0]))) continue;
    const res = await bot.fight(enemies[0].id, 'weapon-cleave');
    const log = (res.end.events || []).map((e) => e.text || '').join(' | ');
    out.skillBattle = { usedSkill: res.usedSkill, cleaveSeen: /Cleave/i.test(log), result: res.end.result, log: log.slice(0, 300) };
  }
  out.finalChar = (await http('/character?token=' + encodeURIComponent(token))).data;
  bot.ws.close();
  console.log(JSON.stringify(out, null, 1));
}
main().catch((e) => { console.error('LIVE_CHECK_ERR', e.message); process.exit(1); });
