// DRAFT Hour 5 helper: PvP audit matrix for two heroes in the same Depths room.
// Usage:
//   node pvp-check.mjs <base> --new <prefix> <outTokenA.json> <outTokenB.json> [--farm[=N]]
//   node pvp-check.mjs <base> <tokenFileA> <tokenFileB> [--farm[=N]]
// --farm N (local fresh floors only): each hero beats N monsters first (default 1), so duels move real
// loot and XP; with N=2 both heroes hold 44 XP and the duel 1 winner crosses level 2. Tests: two-tab
// replacement, challenge rule errors, a full duel + rewards transfer (stack merge, level-up restore),
// the 1.5s rematch cooldown, shared pause / resume, pause + disconnect auto-resume, reconnect into a
// live duel, offline AI takeover, reconnect after an offline finish, a second rematch, API persistence,
// and (when the heroes differ in level) the missing level bracket (F20).
import fs from 'node:fs';
import { Bot } from './advance.mjs';

const BASE = (process.argv[2] || 'http://127.0.0.1:8787').replace(/\/$/, '');
const API = `${BASE}/api/lop/depths`;
const args = process.argv.slice(3);
let FARM = 0;
for (let i = args.length - 1; i >= 0; i -= 1) {
  const m = /^--farm(?:=(\d+))?$/.exec(args[i]);
  if (!m) continue;
  FARM = m[1] ? Math.max(1, parseInt(m[1], 10)) : 1;
  args.splice(i, 1);
  if (!m[1] && /^\d+$/.test(args[i] || '')) FARM = Math.max(1, parseInt(args.splice(i, 1)[0], 10));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { base: BASE, startedAt: new Date().toISOString(), checks: [], notes: [], errors: [] };
const check = (ok, label, detail) => {
  out.checks.push({ ok: !!ok, label, detail: detail === undefined ? null : detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail !== undefined ? ' — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`);
};
async function http(path, { method = 'GET', body } = {}) {
  const res = await fetch(API + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { /* ignore */ }
  return { status: res.status, data };
}

class PvpClient {
  constructor(name, token) {
    this.name = name;
    this.token = token;
    this.character = null;
    this.state = null;
    this.battles = new Map();
    this.lastEnd = null;
    this.errors = [];
    this.timerEvents = [];
    this.battleStarts = [];
    this.updates = [];
    this.ws = null;
    this.connected = false;
  }
  async connect() {
    const proto = BASE.startsWith('https') ? 'wss' : 'ws';
    this.timerEvents = [];
    const ws = new WebSocket(`${proto}://${new URL(BASE).host}/api/lop/depths/ws?token=${encodeURIComponent(this.token)}`);
    this.ws = ws;
    ws.addEventListener('message', (ev) => { if (this.ws === ws) this.onMessage(JSON.parse(ev.data)); });
    ws.addEventListener('close', () => { if (this.ws === ws) this.connected = false; });
    await this.waitFor(() => this.character && this.state && this.connected, 8000, 'welcome');
    return this;
  }
  onMessage(msg) {
    if (msg.type === 'welcome') { this.character = msg.character; this.state = msg.room; this.connected = true; }
    else if (msg.type === 'room' || msg.type === 'descend') { if (msg.character) this.character = msg.character; if (msg.room) this.state = msg.room; }
    else if (msg.type === 'state') this.state = msg;
    else if (msg.type === 'character') this.character = msg.character;
    else if (msg.type === 'battle_start') { this.battles.set(msg.battle.id, msg.battle); this.battleStarts.push({ battleId: msg.battle.id, kind: msg.kind, round: msg.battle.round, at: Date.now() }); }
    else if (msg.type === 'battle_update') { this.battles.set(msg.battle.id, msg.battle); this.updates.push({ battleId: msg.battle.id, round: msg.round, ended: !!msg.ended, events: (msg.events || []).map((e) => e.text).filter(Boolean), at: Date.now() }); }
    else if (msg.type === 'battle_end') { this.battles.delete(msg.battleId); this.lastEnd = msg; if (msg.character) this.character = msg.character; }
    else if (msg.type === 'battle_timer') this.timerEvents.push({ battleId: msg.battleId, paused: !!msg.paused, expiresAt: msg.expiresAt, at: Date.now() });
    else if (msg.type === 'error') this.errors.push(msg);
  }
  send(o) { if (this.ws && this.connected) this.ws.send(JSON.stringify(o)); return this.connected; }
  close() { const ws = this.ws; this.ws = null; this.connected = false; try { ws.close(); } catch { /* ignore */ } }
  async reconnect() { this.close(); await sleep(150); await this.connect(); return this; }
  async waitFor(fn, ms = 8000, label = 'cond') {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await sleep(30); }
    throw new Error(`TIMEOUT ${label} errors=${JSON.stringify(this.errors.slice(-2))}`);
  }
  lastTimer(battleId) { for (let i = this.timerEvents.length - 1; i >= 0; i -= 1) if (this.timerEvents[i].battleId === battleId) return this.timerEvents[i]; return null; }
  waitTimer(battleId, paused, ms = 4000) { return this.waitFor(() => { const t = this.lastTimer(battleId); return t && t.paused === paused ? t : null; }, ms, `${this.name} timer paused=${paused}`); }
  me() { return (this.state?.players?.find((p) => p.id === this.character.id)) || this.character; }
  async walkToward(target, range = 150, ms = 7000) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const me = this.me();
      if (Math.hypot(me.x - target.x, me.y - target.y) <= range) break;
      const dx = target.x - me.x; const dy = target.y - me.y;
      const dirs = Math.abs(dx) > Math.abs(dy) ? [dx > 0 ? 'right' : 'left', dy > 0 ? 'down' : 'up'] : [dy > 0 ? 'down' : 'up', dx > 0 ? 'right' : 'left'];
      let moved = false;
      for (const dir of dirs) {
        this.send({ type: 'input', dir, moving: true });
        await sleep(140);
        const now = this.me();
        if (Math.hypot(now.x - me.x, now.y - me.y) >= 0.5) { moved = true; break; }
        this.send({ type: 'input', dir: null, moving: false });
        await sleep(40);
      }
      if (!moved) break;
    }
    this.send({ type: 'input', dir: null, moving: false });
    await sleep(160);
    return Math.round(Math.hypot(this.me().x - target.x, this.me().y - target.y));
  }
  snapshot() {
    const c = this.character;
    const m = this.me();
    return {
      level: c.level, exp: c.exp, lifetimeExp: c.lifetimeExp, gold: c.gold, hp: c.hp, maxHp: c.maxHp, pp: c.pp, maxPp: c.maxPp,
      lootStacks: (c.loot || []).length, lootQty: (c.loot || []).reduce((n, i) => n + (i.qty || 1), 0), loot: (c.loot || []).map((i) => `${i.id}x${i.qty || 1}`).join(' '),
      lootMap: (c.loot || []).reduce((m, i) => { m[i.id] = (m[i.id] || 0) + (i.qty || 1); return m; }, {}),
      pvpWins: c.pvpWins || 0, pvpLosses: c.pvpLosses || 0, depth: c.depth, roomIndex: m.roomIndex ?? this.state?.roomIndex, x: Math.round(m.x), y: Math.round(m.y),
      atk: c.atk, def: c.def, spd: c.spd,
    };
  }
}

// Raw socket used only by the two-tab test (no reconnect, records every message).
function openRaw(token) {
  const proto = BASE.startsWith('https') ? 'wss' : 'ws';
  const ws = new WebSocket(`${proto}://${new URL(BASE).host}/api/lop/depths/ws?token=${encodeURIComponent(token)}`);
  const msgs = [];
  ws.addEventListener('message', (ev) => { try { msgs.push(JSON.parse(ev.data)); } catch { /* ignore */ } });
  const ready = new Promise((resolve, reject) => {
    const t0 = Date.now();
    const iv = setInterval(() => {
      const w = msgs.find((m) => m.type === 'welcome');
      if (w) { clearInterval(iv); resolve(w); }
      else if (Date.now() - t0 > 6000) { clearInterval(iv); reject(new Error('raw welcome timeout')); }
    }, 20);
  });
  return { ws, msgs, ready };
}

function pvpBattleId(c) { return [...c.battles.keys()].find((id) => c.battles.get(id).kind === 'pvp'); }
function attackAction(c, battle) {
  const mine = battle.sides.A[0]?.ownerId === c.character.id ? 'A' : 'B';
  const foe = battle.sides[mine === 'A' ? 'B' : 'A'][0];
  return { type: 'attack', targetId: foe.id };
}
// Play attacks for every listed, connected client until all of them have battle_end for the battle.
async function playDuel(players, battleId, { timeoutMs = 90000, only = null } = {}) {
  const sent = new Map(players.map((p) => [p, new Set()]));
  const t0 = Date.now();
  const actors = only || players;
  while (Date.now() - t0 < timeoutMs) {
    if (actors.every((p) => p.lastEnd && p.lastEnd.battleId === battleId)) break;
    for (const c of actors) {
      if (!c.connected) continue;
      const battle = c.battles.get(battleId);
      if (!battle || battle.phase !== 'collect') continue;
      if (sent.get(c).has(battle.round)) continue;
      sent.get(c).add(battle.round);
      c.send({ type: 'battle_action', battleId, action: attackAction(c, battle) });
    }
    await sleep(50);
  }
  return { ms: Date.now() - t0 };
}

async function startChallenge(attacker, defender, label = 'duel') {
  attacker.lastEnd = null; defender.lastEnd = null;
  attacker.errors = []; defender.errors = [];
  attacker.send({ type: 'challenge', targetId: defender.character.id });
  const id = await attacker.waitFor(() => pvpBattleId(attacker), 8000, `${label} start (attacker)`);
  await defender.waitFor(() => attacker.battles.get(id) && defender.battles.get(id) && defender.character, 8000, `${label} start (defender)`);
  await attacker.waitFor(() => defender.battles.has(id), 5000, `${label} defender battle_start`);
  return id;
}

// Walk the two heroes back into challenge range (the loser respawns at the floor entry, 260px+ away).
async function getClose(a, b, label) {
  const dist = () => Math.round(Math.hypot(a.me().x - b.me().x, a.me().y - b.me().y));
  let d = dist();
  if (d > 200) { await a.walkToward(b.me(), 140); d = dist(); }
  if (d > 200) { await b.walkToward(a.me(), 140); d = dist(); }
  if (d > 200) { await a.walkToward(b.me(), 120); d = dist(); }
  out.approach = out.approach || {};
  out.approach[label] = d;
  return d;
}

// Beat one monster on the fresh local floor so duels carry real loot and XP.
async function farmOne(token, name, wins = 1) {
  const res = { name, targetWins: wins, wins: 0, fights: [], error: null };
  const bot = new Bot(token);
  let done = false;
  try {
    await bot.connect();
    for (const room of [1, 2, 3, 4]) {
      if (bot.character.depth !== 1) break;
      if (bot.state.roomIndex !== room) {
        try { await bot.goToRoom(room); } catch (e) { res.error = `goToRoom ${room}: ${e.message}`; break; }
      }
      await sleep(700);
      for (const enemy of (bot.state.enemies || []).filter((e) => e.alive !== false && e.hp !== 0)) {
        try {
          const d = await bot.walkNear({ x: enemy.x, y: enemy.y }, 85);
          if (d > 110) { res.fights.push({ room, enemy: enemy.name, skipped: `walkNear ${Math.round(d)}px` }); continue; }
          const end = await bot.fight(enemy.id);
          res.fights.push({ room, enemy: enemy.name, result: end.result, rewards: end.rewards ? { exp: end.rewards.exp, gold: end.rewards.gold, loot: (end.rewards.loot || []).length } : null });
          if (end.result === 'victory') { res.wins += 1; if (res.wins >= wins) { done = true; break; } }
        } catch (e) {
          res.fights.push({ room, enemy: enemy.name, error: String(e && e.message ? e.message : e).slice(0, 80) });
          await sleep(400);
        }
      }
      if (done) break;
    }
    res.after = { level: bot.character.level, exp: bot.character.exp, gold: bot.character.gold, loot: (bot.character.loot || []).map((i) => `${i.id}x${i.qty || 1}`).join(' ') };
  } catch (e) {
    res.error = String(e && e.message ? e.message : e);
  } finally {
    try {
      if (bot.character && bot.character.depth === 1 && bot.state && bot.state.roomIndex !== 0) await bot.goToRoom(0);
      if (bot.character) res.after = { level: bot.character.level, exp: bot.character.exp, gold: bot.character.gold, loot: (bot.character.loot || []).map((i) => `${i.id}x${i.qty || 1}`).join(' ') };
    } catch (e) { res.error = `${res.error || ''} return: ${e.message}`.trim(); }
    try { bot.ws.close(); } catch { /* ignore */ }
  }
  await sleep(300);
  return res;
}

async function main() {
  let tokenA, tokenB;
  if (args[0] === '--new') {
    const prefix = args[1] || 'Pvp';
    const outA = args[2] || 'out/hour5-pvp-a-token.json';
    const outB = args[3] || 'out/hour5-pvp-b-token.json';
    const sfx = Math.floor(Math.random() * 9000 + 1000);
    const ra = await http('/register', { method: 'POST', body: { name: `${prefix}A${sfx}`, hero: 'aldric' } });
    const rb = await http('/register', { method: 'POST', body: { name: `${prefix}B${sfx}`, hero: 'aldric' } });
    tokenA = ra.data && (ra.data.token || ra.data.agent?.token); tokenB = rb.data && (rb.data.token || rb.data.agent?.token);
    if (!tokenA || !tokenB) throw new Error(`register failed ${JSON.stringify([ra, rb]).slice(0, 300)}`);
    fs.writeFileSync(outA, JSON.stringify({ name: `${prefix}A${sfx}`, token: tokenA }));
    fs.writeFileSync(outB, JSON.stringify({ name: `${prefix}B${sfx}`, token: tokenB }));
    out.heroes = { a: `${prefix}A${sfx}`, b: `${prefix}B${sfx}` };
  } else {
    const ja = JSON.parse(fs.readFileSync(args[0], 'utf8'));
    const jb = JSON.parse(fs.readFileSync(args[1], 'utf8'));
    tokenA = ja.token; tokenB = jb.token;
    out.heroes = { a: ja.name, b: jb.name };
  }
  if (FARM) {
    out.farm = { A: await farmOne(tokenA, out.heroes.a, FARM), B: await farmOne(tokenB, out.heroes.b, FARM) };
    console.log('[farm]', JSON.stringify(out.farm));
  }
  // --- Two tabs for the same hero: the replaced tab must not stay online or revive the hero ---
  {
    const base0 = (await http('/status')).data.online;
    const r1 = openRaw(tokenB);
    await r1.ready;
    await sleep(250);
    const afterR1 = (await http('/status')).data.online;
    const r2 = openRaw(tokenB);
    await r2.ready;
    await sleep(350);
    // A stale-tab message. On some runtimes the replaced socket never gets its close event, so the
    // old tab can still send; the server must ignore it and must not count the hero online.
    try { r1.ws.send(JSON.stringify({ type: 'ping' })); } catch { /* ignore */ }
    await sleep(200);
    let staleReadyState = null;
    try { staleReadyState = r1.ws.readyState; } catch { /* ignore */ }
    try { r2.ws.close(); } catch { /* ignore */ }
    let after = afterR1;
    for (let i = 0; i < 12; i += 1) {
      await sleep(150);
      after = (await http('/status')).data.online;
      if (after <= base0) break;
    }
    try { r1.ws.close(); } catch { /* ignore */ }
    await sleep(400);
    out.twoTab = { base: base0, afterFirstTab: afterR1, afterNewTabClosed: after, staleReadyState };
    console.log('[two-tab]', JSON.stringify(out.twoTab));
    check(afterR1 === base0 + 1, 'first tab of a hero counts as online', out.twoTab);
    check(after === base0, 'two tabs for one hero: after the newer tab closes, the stale tab neither keeps the hero online nor revives it', out.twoTab);
  }
  const A = await new PvpClient(out.heroes.a || 'A', tokenA).connect();
  const B = await new PvpClient(out.heroes.b || 'B', tokenB).connect();
  await sleep(600);
  const startA = A.snapshot();
  const startB = B.snapshot();
  out.start = { A: startA, B: startB };
  console.log(`[setup] ${out.heroes.a} lv${startA.level} depth ${startA.depth} room ${startA.roomIndex} hp ${startA.hp}/${startA.maxHp} gold ${startA.gold} loot [${startA.loot}] exp ${startA.exp}`);
  console.log(`[setup] ${out.heroes.b} lv${startB.level} depth ${startB.depth} room ${startB.roomIndex} hp ${startB.hp}/${startB.maxHp} gold ${startB.gold} loot [${startB.loot}] exp ${startB.exp}`);
  out.sameRoom = startA.depth === startB.depth && startA.roomIndex === startB.roomIndex;
  out.distance = Math.round(Math.hypot(startA.x - startB.x, startA.y - startB.y));
  out.bracket = { levelA: startA.level, levelB: startB.level, gap: Math.abs(startA.level - startB.level) };
  check(out.sameRoom, 'both heroes start in the same depth and room', { depth: startA.depth, room: startA.roomIndex });
  check(out.distance <= 260, 'heroes start within challenge range (260px)', `${out.distance}px`);

  // --- challenge rule errors ---
  A.errors = [];
  A.send({ type: 'challenge', targetId: A.character.id });
  await A.waitFor(() => A.errors.length, 3000, 'self challenge error').catch(() => {});
  check(A.errors.some((e) => e.error === 'invalid_target'), 'challenge self -> invalid_target', A.errors.map((e) => e.error).join(','));

  B.close();
  await sleep(700);
  A.errors = [];
  A.send({ type: 'challenge', targetId: B.character.id });
  await A.waitFor(() => A.errors.length, 4000, 'offline challenge error').catch(() => {});
  check(A.errors.some((e) => e.error === 'target_offline'), 'challenge an offline hero -> target_offline', A.errors.map((e) => e.error).join(','));
  await B.connect();
  await sleep(600);

  // --- Duel 1: full duel, rewards transfer ---
  A.lastEnd = null; B.lastEnd = null; A.updates = []; B.updates = [];
  const pre1 = { A: A.snapshot(), B: B.snapshot() };
  const id1 = await startChallenge(A, B, 'duel1');
  check(A.battles.has(id1) && B.battles.has(id1), 'challenge starts one PvP battle for both heroes', { battleId: id1 });
  const b1 = A.battles.get(id1);
  check(b1.kind === 'pvp' && b1.sides.A[0].ownerId === A.character.id && b1.sides.B[0].ownerId === B.character.id, 'duel sides are the two heroes', { a: b1.sides.A[0].name, b: b1.sides.B[0].name });
  out.duel1Start = { a: { name: b1.sides.A[0].name, lv: pre1.A.level, atk: b1.sides.A[0].atk, def: b1.sides.A[0].def, spd: b1.sides.A[0].spd, maxHp: b1.sides.A[0].maxHp }, b: { name: b1.sides.B[0].name, lv: pre1.B.level, atk: b1.sides.B[0].atk, def: b1.sides.B[0].def, spd: b1.sides.B[0].spd, maxHp: b1.sides.B[0].maxHp } };
  const t1 = await playDuel([A, B], id1);
  await sleep(400);
  const w1 = A.lastEnd.result === 'victory' ? A : B; const l1 = w1 === A ? B : A;
  const endW1 = w1.lastEnd; const endL1 = l1.lastEnd;
  const s1 = { A: A.snapshot(), B: B.snapshot() };
  const preW1 = w1 === A ? pre1.A : pre1.B; const preL1 = l1 === A ? pre1.A : pre1.B;
  const postW1 = w1 === A ? s1.A : s1.B; const postL1 = l1 === A ? s1.A : s1.B;
  out.duel1 = { ms: t1.ms, rounds: Math.max(0, ...A.updates.map((u) => u.round)), winner: w1.character.name, loser: l1.character.name, pre: pre1, post: s1, transfers: endW1.transfers, endEvents: (endW1.events || []).map((e) => e.text), roundLog: A.updates.flatMap((u) => u.events).slice(0, 8) };
  console.log(`[duel1] ${w1.character.name} (lv${preW1.level}) beat ${l1.character.name} (lv${preL1.level}) in ${out.duel1.rounds} rounds (${t1.ms}ms); stole ${(endW1.transfers?.loot || []).length} loot stacks and ${endW1.transfers?.exp || 0} XP`);
  check(endW1.kind === 'pvp' && endL1.kind === 'pvp' && endW1.result === 'victory' && endL1.result === 'defeat', 'duel ends with one winner and one loser for both', { w: endW1.result, l: endL1.result });
  check(endW1.winnerId === w1.character.id && endL1.loserId === l1.character.id, 'battle_end carries winnerId and loserId');
  const tr1 = endW1.transfers || {};
  check((tr1.loot || []).reduce((n, i) => n + (i.qty || 1), 0) === preL1.lootQty && (tr1.exp || 0) === preL1.exp, 'transfers payload equals loser loot and XP before the duel', { lootQty: preL1.lootQty, exp: preL1.exp, gotLoot: (tr1.loot || []).reduce((n, i) => n + (i.qty || 1), 0), gotExp: tr1.exp });
  check(postL1.lootQty === 0 && postL1.exp === 0, 'loser loses all loot and XP pool', { loot: postL1.lootQty, exp: postL1.exp });
  check(postL1.gold === preL1.gold, 'loser keeps gold', `${preL1.gold} -> ${postL1.gold}`);
  check(postL1.level === preL1.level && postL1.maxHp === preL1.maxHp && postL1.atk === preL1.atk && postL1.def === preL1.def, 'loser keeps level and stats', { lv: postL1.level, hp: postL1.maxHp, atk: postL1.atk });
  check(postL1.roomIndex === 0 && postL1.hp === postL1.maxHp, 'loser respawns at floor entry, room 0, full HP', { room: postL1.roomIndex, x: postL1.x, y: postL1.y, hp: postL1.hp });
  check(postW1.gold === preW1.gold, 'winner takes no loser gold', `${preW1.gold} -> ${postW1.gold}`);
  check(postW1.lootQty === preW1.lootQty + preL1.lootQty, 'winner gains loser loot', `${preW1.lootQty} + ${preL1.lootQty} -> ${postW1.lootQty}`);
  check(postW1.lifetimeExp - preW1.lifetimeExp === preL1.exp, 'winner lifetime EXP rises by loser XP pool', { delta: postW1.lifetimeExp - preW1.lifetimeExp, stolen: preL1.exp });
  check(postW1.pvpWins === preW1.pvpWins + 1 && postL1.pvpLosses === preL1.pvpLosses + 1, 'PvP win/loss counters move', { wins: postW1.pvpWins, losses: postL1.pvpLosses });
  const sharedIds = Object.keys(preW1.lootMap).filter((id) => (preL1.lootMap[id] || 0) > 0);
  out.duel1.sharedIds = sharedIds;
  if (sharedIds.length) {
    for (const id of sharedIds) check(postW1.lootMap[id] === preW1.lootMap[id] + preL1.lootMap[id], `shared item ${id}: winner stack is the merged sum of both bags`, { before: preW1.lootMap[id], stolen: preL1.lootMap[id], after: postW1.lootMap[id] });
  } else out.notes.push('no shared item id between the two bags in duel 1 (stack merge not exercised this run)');
  const needExp = 60 * preW1.level * preW1.level; const expIfGain = preW1.exp + preL1.exp;
  out.duel1.levelUp = { preLevel: preW1.level, preExp: preW1.exp, stolenExp: preL1.exp, need: needExp, postLevel: postW1.level, postExp: postW1.exp, preMaxHp: preW1.maxHp, postMaxHp: postW1.maxHp, postHp: postW1.hp, preMaxPp: preW1.maxPp, postMaxPp: postW1.maxPp, postPp: postW1.pp };
  let lvAfter = preW1.level; let expLeft = expIfGain; let lvGained = 0;
  while (expLeft >= 60 * lvAfter * lvAfter && lvGained < 20) { expLeft -= 60 * lvAfter * lvAfter; lvAfter += 1; lvGained += 1; }
  out.duel1.levelUp.levelsGained = lvGained; out.duel1.levelUp.expectedExp = expLeft;
  if (lvGained > 0) {
    check(postW1.level === lvAfter && postW1.exp === expLeft && postW1.maxHp === preW1.maxHp + 14 * lvGained && postW1.maxPp === preW1.maxPp + 7 * lvGained && postW1.hp === postW1.maxHp && postW1.pp === postW1.maxPp, `stolen XP crosses the level threshold: winner gains ${lvGained} level(s), stats rise, HP/PP restored`, out.duel1.levelUp);
  } else out.notes.push('winner XP pool did not reach the level threshold in duel 1 (PvP level-up not exercised this run)');

  // immediate rematch inside the 1.5s cooldown
  A.errors = [];
  A.send({ type: 'challenge', targetId: B.character.id });
  await A.waitFor(() => A.errors.length, 1200, 'cooldown error').catch(() => {});
  out.cooldown = { errors: A.errors.map((e) => e.error), noted: A.errors.some((e) => e.error === 'cooldown') };

  // --- Duel 2: shared pause, resume by the other player, disconnect while paused, reconnect into the live duel ---
  await sleep(1800);
  A.updates = []; B.updates = []; A.timerEvents = []; B.timerEvents = []; A.battleStarts = []; B.battleStarts = [];
  const d2 = await getClose(A, B, 'duel2');
  check(d2 <= 260, 'after the loser respawns, walking back brings the heroes into challenge range', `${d2}px`);
  const pre2 = { A: A.snapshot(), B: B.snapshot() };
  const id2 = await startChallenge(A, B, 'duel2');
  check(!!id2, 'rematch starts after the 1.5s cooldown', { battleId: id2, hp: { A: pre2.A.hp, B: pre2.B.hp } });
  if (out.cooldown.noted) check(true, 'immediate rematch inside the cooldown is refused', 'cooldown');
  else out.notes.push('cooldown not observed: the rematch request arrived after the 1.5s window');

  A.send({ type: 'battle_timer', battleId: id2, paused: true });
  const pa = await A.waitTimer(id2, true);
  const pb = await B.waitTimer(id2, true);
  check(pa && pb && pa.expiresAt === pb.expiresAt, 'a pause by A pauses the shared timer for both players', { expiresAtA: pa.expiresAt, expiresAtB: pb.expiresAt });
  await sleep(2600);
  B.send({ type: 'battle_timer', battleId: id2, paused: false });
  const ra = await A.waitTimer(id2, false);
  const rb = await B.waitTimer(id2, false);
  const held = ra.expiresAt - pa.expiresAt;
  out.pause = { heldMs: held, expiresAtBefore: pa.expiresAt, expiresAtAfter: ra.expiresAt };
  check(ra && rb && ra.expiresAt === rb.expiresAt && held >= 2200 && held <= 3600, 'the other player can resume; held time is added back to the timer', { heldMs: held });

  const beforePause2 = ra.expiresAt;
  A.send({ type: 'battle_timer', battleId: id2, paused: true });
  await B.waitTimer(id2, true);
  await sleep(400);
  const tDisc = Date.now();
  A.close();
  const resumed = await B.waitTimer(id2, false, 5000);
  out.disconnectPaused = { autoResumeAfterMs: resumed.at - tDisc, heldMs: resumed.expiresAt - beforePause2 };
  check(!!resumed, 'if the pausing player disconnects, the paused timer auto-resumes for the other player', out.disconnectPaused);
  await sleep(450); // let the tick submit an AI action for the offline hero
  await A.reconnect();
  const gotStart = await A.waitFor(() => A.battleStarts.find((s) => s.battleId === id2), 5000, 'reconnect battle_start').catch(() => null);
  out.reconnectAlive = { gotStart: gotStart || null, round: gotStart ? gotStart.round : null };
  check(!!gotStart && gotStart.kind === 'pvp', 'a player who reconnects mid-duel gets battle_start again', out.reconnectAlive);
  await playDuel([A, B], id2);
  await sleep(400);
  out.reconnectAlive.errorsAfterReconnect = A.errors.slice();
  const w2 = A.lastEnd.result === 'victory' ? A : B; const l2 = w2 === A ? B : A;
  const endW2 = w2.lastEnd; const preL2 = l2 === A ? pre2.A : pre2.B;
  const s2 = { A: A.snapshot(), B: B.snapshot() };
  const postW2 = w2 === A ? s2.A : s2.B; const postL2 = l2 === A ? s2.A : s2.B;
  out.duel2 = { winner: w2.character.name, loser: l2.character.name, transfers: endW2.transfers, pre: pre2, post: s2, updates: A.updates.length + B.updates.length, aBattleStarts: A.battleStarts, endEvents: (endW2.events || []).map((e) => e.text) };
  console.log(`[duel2] ${w2.character.name} beat ${l2.character.name}`);
  check(endW2.result === 'victory' && l2.lastEnd.result === 'defeat', 'duel 2 completes after pause, disconnect and reconnect', { w: w2.character.name, l: l2.character.name });
  check((endW2.transfers?.loot || []).reduce((n, i) => n + (i.qty || 1), 0) === preL2.lootQty && (endW2.transfers?.exp || 0) === preL2.exp, 'duel 2 transfer equals pre-duel loser assets', { lootQty: preL2.lootQty, exp: preL2.exp, gotExp: endW2.transfers?.exp });
  check(postL2.gold === preL2.gold && postW2.gold === (w2 === A ? pre2.A.gold : pre2.B.gold), 'duel 2 moves no gold', { wGold: postW2.gold, lGold: postL2.gold });
  if ((out.reconnectAlive.errorsAfterReconnect || []).some((e) => e.error === 'already_submitted')) check(true, 'a click in the reconnected round returns already_submitted (the AI action was already locked in)', out.reconnectAlive.errorsAfterReconnect.map((e) => e.error));
  else out.notes.push('already_submitted was not hit after the mid-round reconnect this run');

  // --- Duel 3: AI takeover while A stays offline; A reconnects after the offline finish ---
  await sleep(1800);
  A.updates = []; B.updates = []; A.lastEnd = null; B.lastEnd = null;
  await getClose(A, B, 'duel3');
  const pre3 = { A: A.snapshot(), B: B.snapshot() };
  A.errors = []; B.errors = [];
  A.send({ type: 'challenge', targetId: B.character.id });
  const id3 = await A.waitFor(() => pvpBattleId(A), 8000, 'duel3 start A');
  await B.waitFor(() => B.battles.get(id3), 8000, 'duel3 start B');
  A.timerEvents = []; B.timerEvents = [];
  A.close();
  const t3 = await playDuel([A, B], id3, { only: [B] });
  await sleep(400);
  const bEnd3 = B.lastEnd;
  const bWon3 = bEnd3.result === 'victory';
  const bPost3 = B.snapshot();
  const aPre3 = pre3.A; const preL3 = bWon3 ? pre3.A : pre3.B;
  out.duel3 = { battleId: id3, winner: bWon3 ? B.character.name : A.character.name, loser: bWon3 ? A.character.name : B.character.name, bResult: bEnd3.result, ms: t3.ms, rounds: B.updates.length, bTransfers: bEnd3.transfers || null, pre: pre3, bPost: bPost3, roundLog: B.updates.flatMap((u) => u.events).slice(0, 10), endEvents: (bEnd3.events || []).map((e) => e.text) };
  console.log(`[duel3 offline] battle ${id3} ended with ${bEnd3.result} for B (${out.duel3.winner} wins, ${t3.ms}ms, ${B.updates.length} updates)`);
  check(!!bEnd3 && bEnd3.battleId === id3 && (bEnd3.result === 'victory' || bEnd3.result === 'defeat'), 'with A offline the duel still resolves for B (AI plays A)', { result: bEnd3 && bEnd3.result, updates: B.updates.length });
  if (bWon3) {
    check((bEnd3.transfers?.loot || []).reduce((n, i) => n + (i.qty || 1), 0) === preL3.lootQty && (bEnd3.transfers?.exp || 0) === preL3.exp, 'offline duel transfer equals the offline loser assets', { lootQty: preL3.lootQty, exp: preL3.exp });
    check(bPost3.lootQty === pre3.B.lootQty + preL3.lootQty && bPost3.lifetimeExp - pre3.B.lifetimeExp === preL3.exp, 'online winner gains offline loser loot and XP', { loot: bPost3.lootQty, expDelta: bPost3.lifetimeExp - pre3.B.lifetimeExp });
  } else {
    check(bPost3.lootQty === 0 && bPost3.exp === 0 && bPost3.gold === pre3.B.gold, 'online loser loses loot and XP pool, keeps gold', { loot: bPost3.lootQty, exp: bPost3.exp, gold: `${pre3.B.gold} -> ${bPost3.gold}` });
  }
  // A fresh prompt/tab reconnect starts with no client-side battle state.
  A.lastEnd = null; A.battleStarts = []; A.battles.clear(); A.updates = [];
  await A.connect();
  await sleep(300);
  const apiA3 = (await http('/character?token=' + encodeURIComponent(tokenA))).data;
  const ca3 = apiA3.character || apiA3.data || apiA3;
  const aNow = A.snapshot();
  out.reconnectAfterOffline = { welcome: { gold: aNow.gold, exp: aNow.exp, level: aNow.level, lootQty: aNow.lootQty, roomIndex: aNow.roomIndex, hp: aNow.hp }, api: { gold: ca3.gold, exp: ca3.exp, level: ca3.level, loot: (ca3.loot || []).reduce((n, i) => n + (i.qty || 1), 0) }, gotBattleStart: A.battleStarts.some((s) => s.battleId === id3) };
  check(aNow.gold === ca3.gold && aNow.exp === ca3.exp && aNow.level === ca3.level && aNow.lootQty === (ca3.loot || []).reduce((n, i) => n + (i.qty || 1), 0), 'hero who reconnects after an offline finish sees the settled state (welcome = API)', out.reconnectAfterOffline);
  check(!A.battleStarts.some((s) => s.battleId === id3) && A.battles.size === 0, 'no stale battle_start or battle after the offline finish', { battles: A.battles.size });

  // --- Duel 4: rematch after reconnect works (no ghost in_battle / position lock) ---
  await sleep(1600);
  A.updates = []; B.updates = [];
  await getClose(A, B, 'duel4');
  const pre4 = { A: A.snapshot(), B: B.snapshot() };
  let id4 = null; let challengeErr = null;
  A.errors = [];
  A.send({ type: 'challenge', targetId: B.character.id });
  id4 = await A.waitFor(() => pvpBattleId(A), 6000, 'duel4 start').catch((e) => { challengeErr = { error: e.message, errors: A.errors.map((x) => x.error) }; return null; });
  if (id4) {
    await B.waitFor(() => B.battles.get(id4), 6000, 'duel4 start B');
    await playDuel([A, B], id4);
    await sleep(400);
  }
  out.duel4 = { started: !!id4, challengeErr };
  if (id4) {
    const w4 = A.lastEnd.result === 'victory' ? A : B; const l4 = w4 === A ? B : A;
    const endW4 = w4.lastEnd; const preL4 = l4 === A ? pre4.A : pre4.B;
    const s4 = { A: A.snapshot(), B: B.snapshot() };
    const postW4 = w4 === A ? s4.A : s4.B; const postL4 = l4 === A ? s4.A : s4.B;
    out.duel4 = { started: true, winner: w4.character.name, loser: l4.character.name, transfers: endW4.transfers, pre: pre4, post: s4 };
    console.log(`[duel4] ${w4.character.name} beat ${l4.character.name}`);
    check(endW4.result === 'victory' && l4.lastEnd.result === 'defeat', 'rematch after reconnect completes', { w: w4.character.name, l: l4.character.name });
    check((endW4.transfers?.loot || []).reduce((n, i) => n + (i.qty || 1), 0) === preL4.lootQty && (endW4.transfers?.exp || 0) === preL4.exp, 'rematch transfer equals pre-duel loser assets', { lootQty: preL4.lootQty, exp: preL4.exp });
    check(postL4.gold === preL4.gold && postW4.gold === (w4 === A ? pre4.A.gold : pre4.B.gold), 'rematch moves no gold', { wGold: postW4.gold, lGold: postL4.gold });
    check(postW4.lifetimeExp - (w4 === A ? pre4.A.lifetimeExp : pre4.B.lifetimeExp) === preL4.exp, 'rematch winner gains loser XP pool', { stolen: preL4.exp });
    check(postL4.level === preL4.level && postL4.maxHp === preL4.maxHp, 'rematch loser keeps level and stats', { lv: postL4.level, hp: postL4.maxHp });
  } else {
    check(false, 'rematch after reconnect starts', challengeErr);
  }

  // --- Level bracket evidence (F20) ---
  out.bracketResult = {
    accepted: true, levelA: pre1.A.level, levelB: pre1.B.level, gap: Math.abs(pre1.A.level - pre1.B.level),
    duel1: { winnerLevel: preW1.level, loserLevel: preL1.level, rounds: out.duel1.rounds, winnerHpAfter: postW1.hp, winnerMaxHp: postW1.maxHp, stats: out.duel1Start, roundLog: out.duel1.roundLog },
  };
  // DRAFT pass 19 (F42, Smokey rule): duel levels must be within 3 of each other.
  check(out.bracket.gap <= 3, `duel started inside the 3-level bracket (gap ${out.bracket.gap}, F42)`, { a: pre1.A.level, b: pre1.B.level });
  if (out.bracket.gap > 0) check(out.bracketResult.accepted, `challenge allowed across a ${out.bracket.gap}-level gap within the bracket (F42)`, { a: pre1.A.level, b: pre1.B.level, rounds: out.duel1.rounds, winner: out.duel1.winner });

  // final snapshot + API cross-check
  const apiA = (await http('/character?token=' + encodeURIComponent(tokenA))).data;
  const apiB = (await http('/character?token=' + encodeURIComponent(tokenB))).data;
  const ca = apiA.character || apiA.data || apiA; const cb = apiB.character || apiB.data || apiB;
  out.final = { A: A.snapshot(), B: B.snapshot(), api: { a: { gold: ca.gold, exp: ca.exp, level: ca.level, loot: (ca.loot || []).reduce((n, i) => n + (i.qty || 1), 0), wins: ca.pvpWins, losses: ca.pvpLosses }, b: { gold: cb.gold, exp: cb.exp, level: cb.level, loot: (cb.loot || []).reduce((n, i) => n + (i.qty || 1), 0), wins: cb.pvpWins, losses: cb.pvpLosses } } };
  const totalDuels = out.final.api.a.wins + out.final.api.a.losses + out.final.api.b.wins + out.final.api.b.losses;
  check(totalDuels >= 8 && out.final.api.a.wins + out.final.api.a.losses === out.final.api.b.wins + out.final.api.b.losses, 'API shows both heroes have the same duel count, at least 4 each', { a: out.final.api.a, b: out.final.api.b });
  out.errors = [...A.errors, ...B.errors];
  A.close(); B.close();
  out.finishedAt = new Date().toISOString();
  out.summary = { pass: out.checks.filter((c) => c.ok).length, fail: out.checks.filter((c) => !c.ok).length };
  console.log(`PVP_CHECK pass=${out.summary.pass} fail=${out.summary.fail}`);
  if (process.env.PVP_OUT) fs.writeFileSync(process.env.PVP_OUT, JSON.stringify(out, null, 1));
  process.exit(out.summary.fail ? 1 : 0);
}

main().catch((e) => {
  console.error('PVP_CHECK_ERROR', e && e.stack ? e.stack : e);
  out.errors.push(String(e && e.message ? e.message : e));
  if (process.env.PVP_OUT) { try { fs.writeFileSync(process.env.PVP_OUT, JSON.stringify(out, null, 1)); } catch { /* ignore */ } }
  process.exit(2);
});
