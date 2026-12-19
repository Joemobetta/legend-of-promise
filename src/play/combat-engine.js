// Legend of Promise — Combat Engine (DRAFT, nothing final)
// Zero-dependency ES module. ONE combat engine for every Legend of Promise battle:
//  * Story battles: the turn-based battle state machine (createBattle, chooseCommand,
//    endTurn, tick, openSubmenu/closeSubmenu, timerHud, dispatch, serialize).
//  * Legend's Depths online battles (server-authoritative PvE/PvP): the side-based
//    round rules (validateBattleAction, submitBattleAction, chooseAutoAction,
//    resolveBattleRound, pauseBattleTimer/resumeBattleTimer, standby counts, items).
// Both front ends share the same damage rolls, item rules, formation, sprite anchors
// and timer rules. Original names/models only.
// Camera: Golden Sun 1+2 side/diagonal battlefield adapted to portrait+landscape.
// Party large right/lower foreground, Tames second row in front of owner
// (backs to player, facing enemy), enemies left/upper parallel rows max 2x4.
// NO arch doorway, NO top-down tile grid, NO back wall, NO vertical column.

export const COMMANDS = ['ATTACK','SKILL','TAME','ITEM','DEFEND','RUN'];
export const PHASES = ['choosing','submenu','paused','resolving','victory','defeat','fled'];
// DRAFT (Smokey rule): 30 seconds per player turn in every battle (Depths and story).
export const TIMER_SECONDS = { depths: 30, story: 30 };
export const ANIMATIONS = ['idle','sway','run','lunge','cast','hurt','defend','death','victory','shield','capture'];
export const BATTLE_TIMEOUT_MS = 30000;
// DRAFT (F43, Smokey rule): total shared pause time allowed per player per duel.
export const PAUSE_CAP_MS = 60000;

// Tame Burst tiers per element (cost = standby Tames of that element).
export const SUMMONS = {
  mars: [
    { name: 'Ember Seed', cost: 1, power: 38 },
    { name: 'Sunflare', cost: 2, power: 78 },
  ],
  mercury: [
    { name: 'Tidecaller', cost: 1, power: 36 },
    { name: 'Frost Serpent', cost: 2, power: 74 },
  ],
  venus: [
    { name: 'Seedling', cost: 1, power: 36 },
    { name: 'Bloom Titan', cost: 2, power: 74 },
  ],
  jupiter: [
    { name: 'Gust', cost: 1, power: 34 },
    { name: 'Storm Crown', cost: 2, power: 72 },
  ],
};

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let uid=0;
function mulberry(seed){let a=seed>>>0||1;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

export function formationPositions(viewport={width:390,height:844},counts={party:2,tames:2,enemies:3}){
  const W=viewport.width,H=viewport.height,land=W>H;
  const party=[],tames=[],enemies=[];
  // Diagonal rows: step right+up (parallel). Party foreground lower-right, enemies upper-left.
  const pStep=land?{x:W*0.085,y:-H*0.075}:{x:W*0.21,y:-H*0.035};
  const pBase=land?{x:W*0.66,y:H*0.78}:{x:W*0.58,y:H*0.70};
  const pCount=clamp(counts.party||0,0,4);
  for(let i=0;i<pCount;i++){
    const off=i-(pCount-1)/2;
    party.push({slot:i,side:'hero',x:pBase.x+off*pStep.x,y:pBase.y+off*pStep.y,
      scale:land?2.2:1.55,z:100+i,facing:'enemy',backToPlayer:true});
  }
  // Tames: second row, a foot ahead of owner toward enemies (left+up), max 4 out.
  const tCount=clamp(counts.tames||0,0,4);
  for(let i=0;i<tCount;i++){
    const owner=party[i%pCount]||{x:pBase.x,y:pBase.y};
    const extra=pCount&&i>=pCount?{x:(i-pCount+1)*W*0.07,y:-(i-pCount+1)*H*0.03}:{x:0,y:0};
    tames.push({slot:i,side:'tame',ownerSlot:pCount?i%pCount:null,
      x:owner.x-(land?W*0.075:W*0.13)+extra.x,y:owner.y-(land?H*0.10:H*0.055)+extra.y,
      scale:land?1.7:1.15,z:90+i,facing:'enemy',backToPlayer:true,shieldRow:true});
  }
  const eStep=land?{x:W*0.085,y:-H*0.05}:{x:W*0.17,y:-H*0.025};
  // Enemies stand ON the ground plane in front of the tree line/horizon
  // (JaySmokey 2026-12-17): feet well below horizonY, never embedded in scenery.
  const eBase=land?{x:W*0.24,y:H*0.68}:{x:W*0.40,y:H*0.50};
  const eCount=clamp(counts.enemies||0,0,8); // formation cap 2x4; encounter design cap 6
  for(let i=0;i<eCount;i++){
    const row=i<4?0:1,col=i%4,off=col-(Math.min(4,eCount-row*4)-1)/2;
    enemies.push({slot:i,side:'enemy',row,col,
      x:eBase.x+off*eStep.x-row*(land?W*0.05:W*0.08),
      y:eBase.y+off*eStep.y-row*(land?H*0.12:H*0.07),
      scale:(land?2.0:1.45)*(row?0.85:1),z:50-row*10+col,facing:'party',backToPlayer:false});
  }
  const fix=p=>({...p,x:clamp(p.x,W*0.08,W*0.92),y:clamp(p.y,H*0.16,H*0.86)});
  return{party:party.map(fix),tames:tames.map(fix),enemies:enemies.map(fix),
    horizonY:H*(land?0.42:0.34),groundY:H*(land?0.42:0.34),landscape:land};
}

// 64x64 battle cell, baseline y=62 lands exactly on feet anchor. Anti-hover.
export function anchorSprite(anchor,{scale=1.8,cell=64,baseline=62}={}){
  const w=cell*scale,h=cell*scale;
  return{x:anchor.x-w/2,y:anchor.y-baseline*scale,width:w,height:h,
    feet:{x:anchor.x,y:anchor.y},
    shadow:{x:anchor.x,y:anchor.y,rx:w*0.34,ry:Math.max(4,h*0.07)},
    nameplate:{x:anchor.x,y:anchor.y+14},damage:{x:anchor.x,y:anchor.y-h-6}};
}

// ---------- shared rules (damage rolls, items, standby Tames) ----------

const OTHER_SIDE = { A: 'B', B: 'A' };

export function cleanBattleId(v) {
  return String(v ?? '').replace(/[^a-zA-Z0-9_.:-]/g, '').slice(0, 80);
}

// The one damage roll: (power + atk*mult - def*defScale), then element weakness,
// +-10% variance and critical multipliers. Minimum 1.
function rollDamage({ atk = 0, mult = 1, power = 0, def = 0, defScale = 0.5, elem = 1, variance = 1, crit = 1 }) {
  return Math.max(1, Math.round((power + atk * mult - def * defScale) * elem * variance * crit));
}

export function elementMult(element, target) {
  return target && target.weak && target.weak === element ? 1.5 : 1;
}

export function physDamage(attacker, target, rand = Math.random) {
  // DRAFT (battle formation): front row adds +20% to basic attack damage; back row is the default.
  const rowMult = attacker.row === 'front' ? 1.2 : 1;
  return rollDamage({ atk: attacker.atk, mult: 1.1 * rowMult, def: target.def, variance: 0.9 + rand() * 0.2 });
}

export function skillDamage(attacker, target, skill, rand = Math.random) {
  return rollDamage({
    atk: attacker.atk, mult: 0.4, power: skill.power, def: target.def, defScale: 0.3,
    elem: elementMult(skill.element || attacker.element, target), variance: 0.9 + rand() * 0.2,
  });
}

export function djinnDamage(attacker, target, djinn, rand = Math.random) {
  return rollDamage({
    atk: attacker.atk, mult: 0.6, power: 26, def: target.def, defScale: 0.35,
    elem: elementMult(djinn.element, target), variance: 0.9 + rand() * 0.2,
  });
}

export function summonDamage(attacker, target, power, element, rand = Math.random) {
  return rollDamage({
    atk: attacker.atk, mult: 0.3, power, def: target.def, defScale: 0.25,
    elem: elementMult(element, target), variance: 0.9 + rand() * 0.2,
  });
}

// DRAFT pass 16 (Hour 8, F6): one whitelist owns battle items. Only consumables can be used in
// battle; gear, eggs, quest items and plain loot cannot be eaten. Healing Herb heals 40 everywhere.
export const BATTLE_ITEMS = {
  'healing-herb': { kind: 'heal', power: 40 },
  'ether-drop': { kind: 'pp', power: 25 },
  'smoke-bomb': { kind: 'run', power: 0 },
};

export function battleItemKind(itemId) {
  const def = BATTLE_ITEMS[String(itemId || '').trim().toLowerCase()];
  return def ? def.kind : null;
}

export function battleItemPower(itemId) {
  const def = BATTLE_ITEMS[String(itemId || '').trim().toLowerCase()];
  return def ? def.power : 0;
}

export function findCombatant(battle, id) {
  if (!battle || !id) return null;
  for (const side of ['A', 'B']) {
    const hit = (battle.sides[side] || []).find((c) => c.id === id);
    if (hit) return hit;
  }
  return null;
}

export function aliveOnSide(battle, side) {
  return (battle.sides[side] || []).filter((c) => c.alive && c.hp > 0);
}

export function standbyCount(battle, side, element) {
  let count = 0;
  for (const c of battle.sides[side] || []) {
    for (const d of c.djinn || []) {
      if (d.element === element && d.state === 'standby') count += 1;
    }
  }
  return count;
}

export function consumeStandby(battle, side, element, cost) {
  let remaining = cost;
  for (const c of battle.sides[side] || []) {
    for (const d of c.djinn || []) {
      if (remaining <= 0) break;
      if (d.element === element && d.state === 'standby') {
        d.state = 'recovering';
        d.recover = 2;
        remaining -= 1;
      }
    }
  }
  return cost - remaining;
}

// ---------- Legend's Depths side-based battle rules (server-authoritative) ----------

export function validateBattleAction(battle, actor, raw) {
  if (!actor || !actor.alive || actor.hp <= 0) return { error: 'actor_not_alive' };
  const action = raw && typeof raw === 'object' ? raw : {};
  const type = String(action.type || '');
  const foes = aliveOnSide(battle, OTHER_SIDE[actor.side]);
  const allies = aliveOnSide(battle, actor.side);
  const pickFoe = (id) => foes.find((c) => c.id === cleanBattleId(id)) || null;
  const pickAlly = (id) => {
    const hit = allies.find((c) => c.id === cleanBattleId(id));
    if (hit) return hit;
    return allies.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] || null;
  };
  if (type === 'attack') {
    const target = pickFoe(action.targetId);
    if (!target) return { error: 'invalid_target' };
    return { type: 'attack', targetId: target.id };
  }
  if (type === 'defend') return { type: 'defend' };
  // DRAFT LOP Standard: END TURN passes without acting. No hidden auto-guard;
  // only an explicit DEFEND (or the 30 s timeout) guards.
  if (type === 'end_turn') return { type: 'end_turn' };
  // DRAFT (battle formation): switching the hero's row costs this turn's action.
  // No row given -> toggle the current row.
  if (type === 'formation') {
    const row = action.row === 'front' ? 'front' : action.row === 'back' ? 'back' : actor.row === 'front' ? 'back' : 'front';
    return { type: 'formation', row };
  }
  if (type === 'skill') {
    const skill = (actor.skills || []).find((s) => s.id === action.skillId);
    if (!skill) return { error: 'unknown_skill' };
    if (actor.pp < skill.pp) return { error: 'not_enough_pp' };
    if (skill.target === 'allEnemies') return { type: 'skill', skillId: skill.id };
    if (skill.target === 'ally') {
      const target = pickAlly(action.targetId);
      if (!target) return { error: 'invalid_target' };
      return { type: 'skill', skillId: skill.id, targetId: target.id };
    }
    const target = pickFoe(action.targetId);
    if (!target) return { error: 'invalid_target' };
    return { type: 'skill', skillId: skill.id, targetId: target.id };
  }
  if (type === 'djinn') {
    const djinn = (actor.djinn || []).find((d) => d.id === action.djinnId);
    if (!djinn) return { error: 'unknown_djinn' };
    if (djinn.state !== 'set') return { error: 'djinn_not_set' };
    const target = pickFoe(action.targetId);
    if (!target) return { error: 'invalid_target' };
    return { type: 'djinn', djinnId: djinn.id, targetId: target.id };
  }
  if (type === 'dset') {
    const djinn = (actor.djinn || []).find((d) => d.id === action.djinnId);
    if (!djinn) return { error: 'unknown_djinn' };
    if (djinn.state !== 'standby') return { error: 'djinn_not_standby' };
    return { type: 'dset', djinnId: djinn.id };
  }
  if (type === 'summon') {
    const element = String(action.element || '');
    const tiers = SUMMONS[element];
    if (!tiers) return { error: 'unknown_summon' };
    const tier = tiers.find((t) => t.cost === Number(action.cost));
    if (!tier) return { error: 'unknown_summon' };
    if (standbyCount(battle, actor.side, element) < tier.cost) return { error: 'not_enough_standby' };
    return { type: 'summon', element: tier.element || element, cost: tier.cost, name: tier.name, power: tier.power };
  }
  if (type === 'run') {
    if (battle.kind === 'pvp') return { error: 'cannot_flee_pvp' };
    return { type: 'run' };
  }
  if (type === 'item') {
    const itemId = cleanBattleId(action.itemId).slice(0, 40);
    if (!itemId) return { error: 'unknown_item' };
    const itemName = String(action.itemName || '').slice(0, 60);
    // DRAFT pass 16 (Hour 8, F6): only whitelisted consumables can be used in battle.
    const itemKind = battleItemKind(itemId);
    if (!itemKind) return { error: 'not_battle_item' };
    if (itemKind === 'run') {
      if (battle.kind === 'pvp') return { error: 'cannot_flee_pvp' };
      return { type: 'item', itemId, itemName, itemKind: 'run' };
    }
    const target = pickAlly(action.targetId);
    if (!target) return { error: 'invalid_target' };
    return { type: 'item', itemId, itemName, itemKind, power: battleItemPower(itemId), targetId: target.id };
  }
  return { error: 'unknown_action' };
}

// DRAFT: visible turn timer pause for menus. The timer stops while a hero reads
// a submenu, and resumes where it left off when the menu closes.
// DRAFT (F43, Smokey rule): in a duel the shared pause is capped at 60 s total per player per duel.
// Once a player's pause time is used up, their pause request is refused and the timer keeps running.
function sideForOwner(battle, ownerId) {
  if (!battle || !ownerId) return null;
  for (const side of ['A', 'B']) {
    if ((battle.sides[side] || []).some((c) => c.ownerId === ownerId || c.id === ownerId)) return side;
  }
  return null;
}

export function pauseBattleTimer(battle, now = Date.now(), ownerId = null) {
  if (!battle || battle.phase !== 'collect') return { ok: false, reason: 'not_collecting' };
  if (battle.timerPausedAt) return { ok: false, reason: 'already_paused' };
  if (battle.kind === 'pvp') {
    const side = sideForOwner(battle, ownerId);
    if (!side) return { ok: false, reason: 'not_in_battle' };
    if (!battle.pauseUsed) battle.pauseUsed = { A: 0, B: 0 };
    if (PAUSE_CAP_MS - (battle.pauseUsed[side] || 0) <= 0) return { ok: false, reason: 'pause_limit' };
    battle.pausedBy = ownerId;
  } else {
    battle.pausedBy = ownerId || null;
  }
  battle.timerPausedAt = now;
  return { ok: true };
}

export function resumeBattleTimer(battle, now = Date.now()) {
  if (!battle || !battle.timerPausedAt) return false;
  const held = Math.max(0, now - battle.timerPausedAt);
  let add = held;
  if (battle.kind === 'pvp') {
    const side = sideForOwner(battle, battle.pausedBy);
    if (side) {
      if (!battle.pauseUsed) battle.pauseUsed = { A: 0, B: 0 };
      add = Math.min(held, Math.max(0, PAUSE_CAP_MS - (battle.pauseUsed[side] || 0)));
      battle.pauseUsed[side] = (battle.pauseUsed[side] || 0) + add;
    }
  }
  battle.expiresAt = (battle.expiresAt || now) + add;
  battle.timerPausedAt = null;
  battle.pausedBy = null;
  return true;
}

// Pause time left for a player in a duel (ms); null outside duels.
export function pauseLeftFor(battle, ownerId) {
  if (!battle || battle.kind !== 'pvp') return null;
  const side = sideForOwner(battle, ownerId);
  if (!side) return 0;
  return Math.max(0, PAUSE_CAP_MS - ((battle.pauseUsed && battle.pauseUsed[side]) || 0));
}

export function allActionsSubmitted(battle) {
  if (!battle || battle.phase !== 'collect') return false;
  for (const side of ['A', 'B']) {
    for (const c of battle.sides[side] || []) {
      if (!c.alive || c.hp <= 0) continue;
      if (!battle.pending[c.id]) return false;
    }
  }
  return true;
}

export function submitBattleAction(battle, actorId, raw) {
  if (!battle || battle.phase !== 'collect') return { error: 'battle_not_collecting' };
  const actor = findCombatant(battle, actorId);
  if (!actor) return { error: 'not_in_battle' };
  if (!actor.alive || actor.hp <= 0) return { error: 'actor_not_alive' };
  if (battle.pending[actor.id]) return { error: 'already_submitted' };
  const checked = validateBattleAction(battle, actor, raw);
  if (checked.error) return { error: checked.error };
  battle.pending[actor.id] = checked;
  return { ok: true, action: checked };
}

export function chooseAutoAction(battle, actor, rand = Math.random) {
  if (!actor || !actor.alive) return null;
  const foes = aliveOnSide(battle, OTHER_SIDE[actor.side]);
  if (!foes.length) return null;
  // DRAFT (battle formation): monsters aim single-target attacks at a front-row foe first.
  const randomFoe = (preferFront = false) => {
    const front = preferFront ? foes.filter((c) => c.row === 'front') : [];
    const pool = front.length ? front : foes;
    return pool[Math.floor(rand() * pool.length)] || pool[0];
  };
  if (actor.isMonster) {
    // DRAFT (F10 follow-up): monster casts use every skill with its real skill.power and AoE target.
    const usable = (actor.skills || []).filter((s) => actor.pp >= (s.pp || 0));
    if (usable.length && rand() < 0.35) {
      const skill = usable[Math.floor(rand() * usable.length)];
      if (skill.target === 'allEnemies') return { type: 'skill', skillId: skill.id };
      return { type: 'skill', skillId: skill.id, targetId: randomFoe(true).id };
    }
    return { type: 'attack', targetId: randomFoe(true).id };
  }
  const allies = aliveOnSide(battle, actor.side);
  const hurt = allies.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  const healSkill = (actor.skills || []).find((s) => s.target === 'ally' && s.pp <= actor.pp);
  if (hurt && hurt.hp / hurt.maxHp < 0.42 && healSkill && rand() < 0.8) {
    return { type: 'skill', skillId: healSkill.id, targetId: hurt.id };
  }
  const offensive = (actor.skills || []).filter((s) => s.target !== 'ally' && s.pp <= actor.pp);
  if (offensive.length && rand() < 0.5) {
    const skill = offensive[Math.floor(rand() * offensive.length)];
    if (skill.target === 'allEnemies') return { type: 'skill', skillId: skill.id };
    return { type: 'skill', skillId: skill.id, targetId: randomFoe().id };
  }
  return { type: 'attack', targetId: randomFoe().id };
}

function pushLog(battle, events, text, extra = {}) {
  battle.log.push(text);
  if (battle.log.length > 80) battle.log = battle.log.slice(-80);
  events.push({ kind: 'log', text, ...extra });
}

function hitTarget(battle, events, target, amount) {
  const final = target.defending ? Math.max(1, Math.floor(amount * 0.5)) : amount;
  target.hp = Math.max(0, target.hp - final);
  events.push({ kind: 'damage', targetId: target.id, targetName: target.name, amount: final, hp: target.hp, maxHp: target.maxHp });
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    events.push({ kind: 'defeat', targetId: target.id, targetName: target.name });
  }
  return final;
}

function battleEnd(battle) {
  const aAlive = aliveOnSide(battle, 'A').length > 0;
  const bAlive = aliveOnSide(battle, 'B').length > 0;
  if (!aAlive && !bAlive) return 'draw';
  if (!bAlive) return 'A';
  if (!aAlive) return 'B';
  return null;
}

function applyBattleAction(battle, actor, action, events, rand) {
  const foes = aliveOnSide(battle, OTHER_SIDE[actor.side]);
  const allies = aliveOnSide(battle, actor.side);
  const pickFoe = (id) => foes.find((c) => c.id === id) || foes[0] || null;
  const pickAlly = (id) => allies.find((c) => c.id === id) || allies.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] || null;
  if (action.type === 'attack') {
    const target = pickFoe(action.targetId);
    if (!target) return;
    pushLog(battle, events, `${actor.name} attacks ${target.name}!`, { actorId: actor.id });
    const dmg = physDamage(actor, target, rand);
    const final = hitTarget(battle, events, target, dmg);
    pushLog(battle, events, `${target.name} takes ${final} damage.`, { actorId: actor.id, targetId: target.id });
  } else if (action.type === 'skill') {
    const skill = (actor.skills || []).find((s) => s.id === action.skillId);
    if (!skill || actor.pp < skill.pp) return;
    actor.pp -= skill.pp;
    pushLog(battle, events, `${actor.name} calls ${skill.name}!`, { actorId: actor.id });
    if (skill.target === 'allEnemies') {
      for (const target of foes.slice()) {
        if (!target.alive) continue;
        const final = hitTarget(battle, events, target, skillDamage(actor, target, skill, rand));
        pushLog(battle, events, `${target.name} takes ${final} damage.`, { actorId: actor.id, targetId: target.id });
      }
    } else if (skill.target === 'ally') {
      const target = pickAlly(action.targetId);
      if (target) {
        const heal = Math.round(skill.power + actor.atk * 0.4);
        const before = target.hp;
        target.hp = Math.min(target.maxHp, target.hp + heal);
        const gained = target.hp - before;
        events.push({ kind: 'heal', targetId: target.id, targetName: target.name, amount: gained, hp: target.hp, maxHp: target.maxHp });
        pushLog(battle, events, `${target.name} recovers ${gained} HP.`, { actorId: actor.id, targetId: target.id });
      }
    } else {
      const target = pickFoe(action.targetId);
      if (target) {
        const final = hitTarget(battle, events, target, skillDamage(actor, target, skill, rand));
        pushLog(battle, events, `${target.name} takes ${final} damage.`, { actorId: actor.id, targetId: target.id });
      }
    }
  } else if (action.type === 'djinn') {
    const djinn = (actor.djinn || []).find((d) => d.id === action.djinnId);
    if (!djinn || djinn.state !== 'set') return;
    djinn.state = 'standby';
    pushLog(battle, events, `${actor.name} unleashes ${djinn.name}!`, { actorId: actor.id });
    const target = pickFoe(action.targetId);
    if (target) {
      const final = hitTarget(battle, events, target, djinnDamage(actor, target, djinn, rand));
      pushLog(battle, events, `${target.name} takes ${final} damage.`, { actorId: actor.id, targetId: target.id });
    }
  } else if (action.type === 'dset') {
    const djinn = (actor.djinn || []).find((d) => d.id === action.djinnId);
    if (!djinn || djinn.state !== 'standby') return;
    djinn.state = 'set';
    pushLog(battle, events, `${actor.name} sets ${djinn.name}.`, { actorId: actor.id });
  } else if (action.type === 'summon') {
    const tiers = SUMMONS[action.element] || [];
    const tier = tiers.find((t) => t.cost === action.cost);
    if (!tier || standbyCount(battle, actor.side, action.element) < tier.cost) return;
    consumeStandby(battle, actor.side, action.element, tier.cost);
    pushLog(battle, events, `${actor.name} summons ${tier.name}!`, { actorId: actor.id });
    for (const target of foes.slice()) {
      if (!target.alive) continue;
      const final = hitTarget(battle, events, target, summonDamage(actor, target, tier.power, action.element, rand));
      pushLog(battle, events, `${target.name} takes ${final} damage.`, { actorId: actor.id, targetId: target.id });
    }
  } else if (action.type === 'item') {
    const target = pickAlly(action.targetId);
    if (!target) return;
    const kind = action.itemKind || battleItemKind(action.itemId);
    const label = action.itemName || action.itemId;
    if (!kind) {
      pushLog(battle, events, `${actor.name} cannot use ${label} in battle.`, { actorId: actor.id });
      return;
    }
    if (kind === 'pp') {
      const gain = Math.min(target.maxPp - target.pp, action.power || 25);
      target.pp = Math.max(0, Math.min(target.maxPp, target.pp + gain));
      events.push({ kind: 'heal', targetId: target.id, targetName: target.name, amount: gain, pp: target.pp, maxPp: target.maxPp });
      pushLog(battle, events, `${actor.name} uses ${label}. ${target.name} recovers ${gain} PP.`, { actorId: actor.id, targetId: target.id });
    } else {
      const heal = action.power || battleItemPower(action.itemId) || 40;
      const before = target.hp;
      target.hp = Math.min(target.maxHp, target.hp + heal);
      const gained = target.hp - before;
      events.push({ kind: 'heal', targetId: target.id, targetName: target.name, amount: gained, hp: target.hp, maxHp: target.maxHp });
      pushLog(battle, events, `${actor.name} uses ${label}. ${target.name} recovers ${gained} HP.`, { actorId: actor.id, targetId: target.id });
    }
  } else if (action.type === 'formation') {
    // DRAFT (battle formation): switching the row costs the turn's action.
    // Front row: +20% basic attack damage, and monsters aim single-target attacks there first.
    // Back row (default): no bonus and no draw.
    actor.row = action.row === 'front' ? 'front' : 'back';
    pushLog(battle, events, `${actor.name} switches formation: ${actor.row} row.`, { actorId: actor.id });
  } else if (action.type === 'defend') {
    actor.defending = true;
    pushLog(battle, events, `${actor.name} guards.`, { actorId: actor.id });
  } else if (action.type === 'end_turn') {
    // Pass without acting: no guard bonus and no damage reduction.
    pushLog(battle, events, `${actor.name} ends the turn and waits.`, { actorId: actor.id });
  }
}

export function resolveBattleRound(battle, rand = Math.random, now = Date.now()) {
  const events = [];
  if (!battle || battle.phase !== 'collect') return { events, ended: battle.phase === 'ended', winnerSide: battle.winnerSide || null };
  for (const side of ['A', 'B']) {
    for (const c of battle.sides[side] || []) c.defending = false;
  }
  const entries = [];
  for (const side of ['A', 'B']) {
    for (const c of battle.sides[side] || []) {
      if (!c.alive) continue;
      const action = battle.pending[c.id];
      // DRAFT pass 16 (Hour 8, F18): roll initiative once per actor, then sort. The old comparator
      // called rand() inside sort(), which biased the order and could break the sort contract.
      if (action) entries.push({ actor: c, action, init: c.spd + rand() * 3 });
    }
  }
  entries.sort((a, b) => b.init - a.init);
  battle.turnOrder = entries.map((e) => ({ id: e.actor.id, name: e.actor.name, side: e.actor.side, init: Math.round(e.init * 10) / 10 }));
  const escape = entries.find((e) => e.action.type === 'run' || (e.action.type === 'item' && e.action.itemKind === 'run'));
  if (escape && battle.kind === 'pve') {
    pushLog(battle, events, `${escape.actor.name} escapes from the battle!`, { actorId: escape.actor.id, escaped: true });
    battle.phase = 'ended';
    battle.endedAt = now;
    battle.winnerSide = null;
    battle.escaped = true;
    battle.pending = {};
    return { events, ended: true, winnerSide: null, escaped: true };
  }
  for (const entry of entries) {
    if (!entry.actor.alive) continue;
    applyBattleAction(battle, entry.actor, entry.action, events, rand);
    const end = battleEnd(battle);
    if (end) {
      battle.winnerSide = end === 'draw' ? null : end;
      battle.phase = 'ended';
      battle.endedAt = now;
      const winnerName = end === 'A' ? (battle.sides.A.find((c) => c.alive)?.name || 'Side A') : end === 'B' ? (battle.sides.B.find((c) => c.alive)?.name || 'Side B') : 'No one';
      pushLog(battle, events, end === 'draw' ? 'Both sides fall.' : `${winnerName} wins the battle!`, { ended: true });
      battle.pending = {};
      return { events, ended: true, winnerSide: battle.winnerSide };
    }
  }
  for (const side of ['A', 'B']) {
    for (const c of battle.sides[side] || []) {
      for (const d of c.djinn || []) {
        if (d.state === 'recovering') {
          d.recover = (d.recover || 1) - 1;
          if (d.recover <= 0) d.state = 'set';
        }
      }
      c.defending = false;
    }
  }
  battle.pending = {};
  battle.round = (battle.round || 1) + 1;
  battle.expiresAt = now + BATTLE_TIMEOUT_MS;
  battle.timerPausedAt = null;
  battle.pausedBy = null;
  return { events, ended: false, winnerSide: null };
}

// ---------- story battle state machine ----------

function unit(u,side){return{id:u.id||`${side}-${++uid}`,name:u.name||side,side,
  hp:u.hp??u.maxHp??50,maxHp:u.maxHp??u.hp??50,pp:u.pp??u.maxPp??20,maxPp:u.maxPp??u.pp??20,
  atk:u.atk??20,def:u.def??5,agi:u.agi??10,level:u.level??1,ownerId:u.ownerId||null,
  skills:u.skills||[],sprite:u.sprite||null,portrait:u.portrait||null,
  exp:u.exp||0,gold:u.gold||0,loot:u.loot||null,
  // Story extensions: attack multiplier, auto-pilot companion, element weakness.
  mult:u.mult??1,auto:!!u.auto,element:u.element||null,weak:u.weak||null,
  alive:(u.hp??u.maxHp??50)>0,defending:false};}

export function createBattle(config={}){
  const mode=config.mode||'depths';
  const seconds=TIMER_SECONDS[mode]||45;
  const state={mode,phase:'choosing',round:1,log:[],events:[],pending:{},
    timer:{seconds,remaining:seconds,paused:false},
    heroes:(config.heroes||[]).map(u=>unit(u,'hero')),
    tames:(config.tames||[]).slice(0,4).map(u=>unit(u,'tame')),
    enemies:(config.enemies||[]).slice(0,6).map(u=>unit(u,'enemy')),
    items:config.items||[{id:'herb',name:'Healing Herb',heal:40,count:2}],
    canRun:config.canRun!==false,shieldChance:config.shieldChance??0.6,
    runChance:config.runChance??0.75,
    rewards:{exp:0,gold:0,loot:[]},captured:[],rng:mulberry(config.seed??12345),
    currentHeroIndex:0,submenu:null};
  state.log.push(config.intro||'Enemies appeared!');
  return state;
}
export const allUnits=s=>[...s.heroes,...s.tames,...s.enemies];
export const findUnit=(s,id)=>allUnits(s).find(u=>u.id===id);
export const currentHero=s=>s.heroes.filter(h=>h.alive)[s.currentHeroIndex]||null;
function ev(s,e){const event={at:s.events.length*650,duration:600,...e};s.events.push(event);return event;}
function say(s,text){s.log.push(text);ev(s,{type:'log',anim:'idle',text});}

export function openSubmenu(s,name){if(s.phase!=='choosing')return s;s.phase='submenu';s.submenu=name;s.timer.paused=true;return s;}
export function closeSubmenu(s){if(s.phase==='submenu'){s.phase='choosing';s.submenu=null;s.timer.paused=false;}return s;}
export function pauseBattle(s){if(['choosing','submenu'].includes(s.phase)){s.phase='paused';s.timer.paused=true;}return s;}
export function resumeBattle(s){if(s.phase==='paused'){s.phase='choosing';s.timer.paused=false;}return s;}

export function tick(s,dtMs){
  if(s.phase!=='choosing'||s.timer.paused)return s; // submenu/paused/resolving freeze timer
  s.timer.remaining-=dtMs/1000;
  if(s.timer.remaining<=0){s.timer.remaining=0;timeoutTurn(s);}
  return s;
}
export function timerHud(s){return{seconds:Math.max(0,Math.ceil(s.timer.remaining)),
  label:s.timer.paused||s.phase==='submenu'?`PAUSED ${Math.max(0,Math.ceil(s.timer.remaining))}`:`0:${String(Math.max(0,Math.ceil(s.timer.remaining))).padStart(2,'0')}`,
  paused:s.timer.paused||s.phase==='submenu'};}

function damageCalc(s,actor,target,mult=1,power=0){
  const variance=0.9+s.rng()*0.2,crit=s.rng()<0.1;
  // DRAFT (F10 follow-up): enemy casts use the skill's real power (atk*0.4 + power - def*0.3).
  let dmg=rollDamage({atk:actor.atk,mult,power,def:target.def,defScale:power?0.3:0.5,variance,crit:crit?1.5:1});
  if(target.defending)dmg=Math.max(1,Math.round(dmg*0.5));
  return{dmg,crit};
}
function hurt(s,actor,target,mult,anim,label,meta){
  // Tame shield intercept: living Tame in front row may take hero's hit.
  let actual=target,intercepted=false;
  if(target.side==='hero'){
    const tame=s.tames.find(t=>t.alive&&t.ownerId===target.id)||s.tames.find(t=>t.alive);
    if(tame&&s.rng()<s.shieldChance){actual=tame;intercepted=true;
      ev(s,{type:'anim',anim:'shield',actorId:tame.id,targetId:target.id,text:`${tame.name} shields ${target.name}!`});
      s.log.push(`${tame.name} shields ${target.name}!`);}
  }
  const{dmg,crit}=damageCalc(s,actor,actual,mult,meta&&Number.isFinite(meta.power)?meta.power:0);
  actual.hp=Math.max(0,actual.hp-dmg);
  const text=`${label} ${actual.name} takes ${dmg} damage${crit?'! Critical!':'.'}`;
  ev(s,{type:'anim',anim,actorId:actor.id,targetId:actual.id,damage:dmg,crit,intercepted,label,text,...(meta||{})});
  s.log.push(text);
  ev(s,{type:'anim',anim:'hurt',actorId:actual.id,targetId:actual.id,damage:dmg});
  if(actual.hp<=0&&actual.alive){actual.alive=false;
    ev(s,{type:'anim',anim:'death',actorId:actual.id,text:`${actual.name} falls.`});
    s.log.push(`${actual.name} falls.`);
    if(actual.side==='enemy'){s.rewards.exp+=actual.exp;s.rewards.gold+=actual.gold;
      if(actual.loot)s.rewards.loot.push(actual.loot);}}
  return actual;
}
function enemyAction(s,enemy){
  const targets=[...s.heroes,...s.tames].filter(u=>u.alive);if(!targets.length)return;
  // Pick the target first (same RNG order as the Navi acceptance tests).
  const target=targets[Math.floor(s.rng()*targets.length)];
  // DRAFT (F10 follow-up): enemy casts use skill.power and real AoE (allEnemies hits every living hero/tame).
  const usable=(enemy.skills||[]).filter(sk=>enemy.pp>=(sk.pp||0));
  const skill=usable.length&&s.rng()<0.4?usable[Math.floor(s.rng()*usable.length)]:null;
  if(skill){
    enemy.pp-=skill.pp||0;
    if(skill.heal){
      const before=enemy.hp;enemy.hp=Math.min(enemy.maxHp,enemy.hp+skill.heal);
      ev(s,{type:'anim',anim:'cast',actorId:enemy.id,targetId:enemy.id,heal:enemy.hp-before,text:`${enemy.name} uses ${skill.name}.`});
      s.log.push(`${enemy.name} uses ${skill.name}, +${enemy.hp-before} HP.`);
      return;
    }
    const list=skill.target==='allEnemies'?targets:[target];
    for(const hit of list){
      if(!hit.alive)continue;
      if(Number.isFinite(skill.power)) hurt(s,enemy,hit,0.4,'cast',`${enemy.name} uses ${skill.name}!`,{power:skill.power,skillId:skill.id});
      else hurt(s,enemy,hit,skill.mult||1.3,'cast',`${enemy.name} uses ${skill.name}!`,{skillId:skill.id});
    }
    return;
  }
  hurt(s,enemy,target,enemy.mult??1,'lunge',`${enemy.name} attacks!`);
}
function checkEnd(s){
  if(s.phase==='victory'||s.phase==='defeat')return true; // already ended: never emit twice
  if(!s.enemies.some(e=>e.alive)){s.phase='victory';
    s.heroes.filter(h=>h.alive).forEach(h=>ev(s,{type:'anim',anim:'victory',actorId:h.id}));
    say(s,`Victory! +${s.rewards.exp} EXP, +${s.rewards.gold} gold${s.rewards.loot.length?', loot: '+s.rewards.loot.join(', '):''}.`);
    return true;}
  if(!s.heroes.some(h=>h.alive)){s.phase='defeat';say(s,'The party has fallen...');return true;}
  return false;
}
function resolveRound(s){
  s.phase='resolving';s.submenu=null;s.timer.paused=false;s.events=[];
  // Defend is declared for the round: guard applies before anyone acts, whatever the speed order.
  for(const[heroId,action]of Object.entries(s.pending)){
    if(action&&action.command==='DEFEND'){const h=findUnit(s,heroId);if(h&&h.alive)h.defending=true;}
  }
  const order=[];
  for(const[heroId,action]of Object.entries(s.pending)){
    const hero=findUnit(s,heroId);if(hero)order.push({actor:hero,action});}
  for(const e of s.enemies.filter(e=>e.alive))order.push({actor:e,action:{command:'ENEMY'}});
  order.sort((a,b)=>b.actor.agi-a.actor.agi);
  for(const{actor,action}of order){
    if(!actor.alive)continue;if(checkEnd(s))break;
    if(action.command==='ENEMY'){enemyAction(s,actor);continue;}
    const target=findUnit(s,action.targetId)||s.enemies.find(e=>e.alive);
    switch(action.command){
      case 'ATTACK': if(target)hurt(s,actor,target,actor.mult??1,'lunge',`${actor.name} attacks!`);break;
      case 'SKILL':{const sk=actor.skills.find(x=>x.id===action.skillId)||actor.skills[0];
        if(sk&&actor.pp>=(sk.pp||0)){actor.pp-=sk.pp||0;
          if(sk.info){
            ev(s,{type:'anim',anim:'cast',actorId:actor.id,targetId:target?target.id:actor.id,info:true,skillId:sk.id,label:`${actor.name} listens…`,text:sk.info});
            s.log.push(`${actor.name} listens… ${sk.info}`);}
          else if(sk.heal){actor.hp=Math.min(actor.maxHp,actor.hp+sk.heal);
            ev(s,{type:'anim',anim:'cast',actorId:actor.id,targetId:actor.id,heal:sk.heal,skillId:sk.id,text:`${actor.name} uses ${sk.name}, +${sk.heal} HP.`});
            s.log.push(`${actor.name} uses ${sk.name}, +${sk.heal} HP.`);}
          else if(target)hurt(s,actor,target,sk.mult||1.5,'cast',`${actor.name} uses ${sk.name}!`,{skillId:sk.id});}
        else say(s,`${actor.name} lacks PP.`);break;}
      case 'TAME':{const tame=s.tames.find(t=>t.alive&&(t.ownerId===actor.id||!t.ownerId))||s.tames.find(t=>t.alive);
        if(action.capture&&target&&target.hp<=target.maxHp*0.25&&s.rng()<0.5){
          target.alive=false;s.captured.push(target.name);
          ev(s,{type:'anim',anim:'capture',actorId:actor.id,targetId:target.id,text:`${target.name} joins as a Tame!`});
          s.log.push(`${target.name} joins as a Tame!`);}
        else if(tame&&target)hurt(s,tame,target,1.4*(tame.mult??1),'lunge',`${tame.name} unleashes!`);
        else say(s,'No Tame can act.');break;}
      case 'ITEM':{const item=s.items.find(i=>i.id===action.itemId)||s.items[0];
        if(item&&item.count>0){item.count--;actor.hp=Math.min(actor.maxHp,actor.hp+(item.heal||0));
          ev(s,{type:'anim',anim:'cast',actorId:actor.id,targetId:actor.id,heal:item.heal,itemId:item.id,text:`${actor.name} uses ${item.name}, +${item.heal} HP.`});
          s.log.push(`${actor.name} uses ${item.name}, +${item.heal} HP.`);}
        else say(s,'No items left.');break;}
      case 'DEFEND':actor.defending=true;
        ev(s,{type:'anim',anim:'defend',actorId:actor.id,label:`${actor.name} guards.`,text:`${actor.name} guards.`});
        s.log.push(`${actor.name} guards.`);break;
      case 'END_TURN': // explicit pass, NO guard bonus
        ev(s,{type:'anim',anim:'idle',actorId:actor.id,text:`${actor.name} ends the turn and waits.`});
        s.log.push(`${actor.name} ends the turn and waits.`);break;
      case 'RUN':break;
    }
  }
  s.pending={};s.currentHeroIndex=0;
  if(!checkEnd(s)){s.round++;s.phase='choosing';
    s.timer.remaining=s.timer.seconds;
    s.heroes.forEach(h=>h.defending=false);s.enemies.forEach(e=>e.defending=false);}
  return s;
}
export function chooseCommand(s,action){
  if(!['choosing','submenu'].includes(s.phase))return s;
  const hero=currentHero(s);if(!hero)return s;
  if(action.command==='RUN'){
    if(s.canRun&&s.rng()<s.runChance){s.phase='fled';s.events=[{at:0,duration:500,type:'anim',anim:'run',actorId:hero.id,text:'Escaped!'}];s.log.push('Escaped!');}
    else{s.log.push('Could not escape!');s.pending[hero.id]={command:'END_TURN'};advance(s);}
    return s;}
  if(![...COMMANDS,'END_TURN'].includes(action.command))return s;
  s.pending[hero.id]=action;advance(s);return s;
}
// Move through the party: auto-pilot heroes (e.g. Miri) submit ATTACK at once;
// the round resolves after the last living hero.
function advance(s){
  let guard=0;
  while(guard<8){
    guard+=1;
    const alive=s.heroes.filter(h=>h.alive);
    if(!alive.length){resolveRound(s);return;}
    const cur=alive[s.currentHeroIndex];
    if(!cur){resolveRound(s);return;}
    if(s.pending[cur.id]){
      if(s.currentHeroIndex<alive.length-1){
        s.currentHeroIndex++;s.phase='choosing';s.submenu=null;s.timer.paused=false;continue;
      }
      resolveRound(s);return;
    }
    if(cur.auto){
      const target=s.enemies.find(e=>e.alive);
      s.pending[cur.id]=target?{command:'ATTACK',targetId:target.id}:{command:'END_TURN'};
      continue;
    }
    s.phase='choosing';s.submenu=null;s.timer.paused=false;return;
  }
}
export function endTurn(s){return chooseCommand(s,{command:'END_TURN'});}
export function timeoutTurn(s){
  if(s.phase!=='choosing')return s;
  const hero=currentHero(s);
  // DRAFT (Smokey rule): when the 30 s timer runs out the hero auto-guards.
  s.log.push(`Time up — ${hero?hero.name:'party'} guards.`);
  if(hero)s.pending[hero.id]={command:'DEFEND'};
  advance(s);return s;
}
export function dispatch(s,action){
  switch(action.type){
    case 'OPEN_SUBMENU':return openSubmenu(s,action.name);
    case 'CLOSE_SUBMENU':return closeSubmenu(s);
    case 'PAUSE':return pauseBattle(s);
    case 'RESUME':return resumeBattle(s);
    case 'TICK':return tick(s,action.dtMs||16);
    case 'END_TURN':return endTurn(s);
    case 'COMMAND':return chooseCommand(s,action);
    default:return s;
  }
}
export function serialize(s){const{rng,...rest}=s;return JSON.parse(JSON.stringify(rest));}
