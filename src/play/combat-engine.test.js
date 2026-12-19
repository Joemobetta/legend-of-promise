// Legend of Promise — Combat Engine tests (node --test src/play/combat-engine.test.js).
// The first 16 tests are Navi's engine acceptance tests (unchanged); the rest cover the
// Depths server rules and story extensions that now live in the same engine module.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,formationPositions,anchorSprite,tick,openSubmenu,closeSubmenu,
  chooseCommand,endTurn,timerHud,COMMANDS} from './combat-engine.js';
import {physDamage,skillDamage,djinnDamage,summonDamage,elementMult,battleItemKind,battleItemPower,
  validateBattleAction,submitBattleAction,allActionsSubmitted,chooseAutoAction,resolveBattleRound,
  pauseBattleTimer,resumeBattleTimer,pauseLeftFor,standbyCount,consumeStandby,dispatch,serialize,
  BATTLE_TIMEOUT_MS,PAUSE_CAP_MS,SUMMONS} from './combat-engine.js';

const demo=(over={})=>createBattle({mode:'depths',seed:7,
  heroes:[{id:'pi',name:'Pi',hp:145,maxHp:145,pp:60,maxPp:60,atk:34,def:8,agi:12,
    skills:[{id:'flame',name:'Flame Slash',pp:5,mult:1.6}]}],
  tames:[{id:'ember',name:'Ember',hp:48,maxHp:48,pp:18,maxPp:18,atk:22,def:6,agi:14,ownerId:'pi'}],
  enemies:[{id:'bat',name:'Cave Bat',hp:38,maxHp:38,pp:20,maxPp:20,atk:18,def:4,agi:16,exp:22,gold:7,loot:'Bark Armor',
    skills:[{id:'screech',name:'Sonic Screech',pp:4,mult:1.3}]}],
  ...over});

test('commands include full menu',()=>assert.deepEqual(COMMANDS,['ATTACK','SKILL','TAME','ITEM','DEFEND','RUN']));
test('portrait formation diagonal, party right foreground, enemies upper-left',()=>{
  const f=formationPositions({width:390,height:844},{party:4,tames:4,enemies:6});
  assert.ok(f.party[3].x>f.party[0].x&&f.party[3].y<f.party[0].y);
  assert.ok(f.enemies[0].x<f.party[0].x&&f.enemies[0].y<f.party[0].y);
  assert.equal(f.enemies.filter(e=>e.row===1).length,2);
  assert.ok(f.tames.every(t=>t.backToPlayer&&t.shieldRow));
  assert.ok(f.tames[0].x<f.party[0].x&&f.tames[0].y<f.party[0].y);});
test('landscape formation diagonal',()=>{
  const f=formationPositions({width:1280,height:720},{party:4,tames:2,enemies:8});
  assert.equal(f.landscape,true);assert.equal(f.enemies.length,8);
  assert.ok(f.party[0].x>640&&f.enemies[0].x<640);});
test('anchor baseline 62 shadow at feet anti-hover',()=>{
  const a=anchorSprite({x:200,y:500},{scale:2});
  assert.equal(a.y+62*2,500);
  assert.equal(a.shadow.y,500);assert.equal(a.shadow.x,200);});
test('timer 30 depths pauses in submenu',()=>{
  const s=demo();assert.equal(BATTLE_TIMEOUT_MS,30000);assert.equal(s.timer.seconds,30);
  tick(s,1000);assert.ok(s.timer.remaining<30);
  openSubmenu(s,'SKILL');const r=s.timer.remaining;tick(s,10000);
  assert.equal(s.timer.remaining,r);assert.match(timerHud(s).label,/PAUSED/);
  closeSubmenu(s);tick(s,1000);assert.ok(s.timer.remaining<r);});
test('story timer 30',()=>assert.equal(demo({mode:'story'}).timer.seconds,30));
test('END TURN is pass not guard',()=>{
  const s=demo();endTurn(s);
  assert.ok(s.log.some(l=>/ends the turn and waits/.test(l)));
  assert.ok(!s.log.some(l=>/Pi guards/.test(l)));assert.equal(s.round,2);});
test('timeout auto-guard at 30 s',()=>{
  const s=demo();tick(s,31000);
  assert.ok(s.log.some(l=>/Time up/.test(l)));assert.ok(s.log.some(l=>/Pi guards/.test(l)));});
test('DEFEND guards',()=>{const s=demo();chooseCommand(s,{command:'DEFEND'});
  assert.ok(s.log.some(l=>/Pi guards/.test(l)));});
test('SKILL deducts PP and damages, events timeline',()=>{
  const s=demo();chooseCommand(s,{command:'SKILL',skillId:'flame',targetId:'bat'});
  assert.equal(s.heroes[0].pp,55);assert.ok(s.enemies[0].hp<38||!s.enemies[0].alive);
  assert.ok(s.events.some(e=>e.anim==='cast'));assert.ok(s.events.every(e=>typeof e.at==='number'));});
test('ATTACK can win with rewards',()=>{
  const s=demo({enemies:[{id:'bat',name:'Cave Bat',hp:5,maxHp:38,atk:1,def:0,agi:1,exp:22,gold:7,loot:'Bark Armor'}]});
  chooseCommand(s,{command:'ATTACK',targetId:'bat'});
  assert.equal(s.phase,'victory');assert.equal(s.rewards.exp,22);assert.deepEqual(s.rewards.loot,['Bark Armor']);});
test('ITEM heals and consumes',()=>{
  const s=demo();s.heroes[0].hp=50;chooseCommand(s,{command:'ITEM',itemId:'herb'});
  assert.ok(s.heroes[0].hp>50);assert.equal(s.items[0].count,1);});
test('TAME unleash damages',()=>{
  const s=demo();chooseCommand(s,{command:'TAME',targetId:'bat'});
  assert.ok(s.log.some(l=>/Ember unleashes/.test(l)));});
test('Tame shield intercept with shieldChance 1',()=>{
  const s=demo({shieldChance:1});chooseCommand(s,{command:'END_TURN'});
  assert.ok(s.log.some(l=>/Ember shields Pi/.test(l)));});
test('RUN can flee',()=>{let fled=false;
  for(let seed=1;seed<20&&!fled;seed++){const s=demo({seed});chooseCommand(s,{command:'RUN'});fled=s.phase==='fled';}
  assert.ok(fled);});
test('enemy AI uses skill sometimes / battle resolves rounds',()=>{
  const s=demo();chooseCommand(s,{command:'ATTACK',targetId:'bat'});
  assert.ok(s.round>=2||s.phase==='victory');});

// ---------- shared rules (moved out of the Depths server) ----------

test('element weakness multiplies by 1.5',()=>{
  assert.equal(elementMult('mars',{weak:'mars'}),1.5);
  assert.equal(elementMult('mars',{weak:'jupiter'}),1);
  assert.equal(elementMult('mars',{weak:null}),1);
});
test('shared damage rolls keep the LOP formulas',()=>{
  const mid=()=>0.5; // variance stays exactly 1
  const atk={element:'mars',atk:20},def={def:10};
  assert.equal(physDamage(atk,def,mid),Math.round(20*1.1-10*0.5));
  assert.equal(skillDamage(atk,def,{power:30,element:'jupiter'},mid),Math.round(30+20*0.4-10*0.3));
  assert.equal(skillDamage(atk,{def:10,weak:'mars'},{power:30,element:'mars'},mid),Math.round((30+20*0.4-10*0.3)*1.5));
  assert.equal(djinnDamage(atk,def,{element:'jupiter'},mid),Math.round(26+20*0.6-10*0.35));
  assert.equal(summonDamage(atk,def,40,'jupiter',mid),Math.round(40+20*0.3-10*0.25));
  assert.equal(skillDamage({atk:1},{def:99},{power:0},mid),1);
});
test('battle items: whitelist only — herb heals 40, ether restores PP, smoke flees, loot cannot be eaten (F6)',()=>{
  assert.equal(battleItemKind('smoke-bomb'),'run');
  assert.equal(battleItemKind('ether-drop'),'pp');
  assert.equal(battleItemKind('healing-herb'),'heal');
  assert.equal(battleItemPower('healing-herb'),40);
  assert.equal(battleItemPower('ether-drop'),25);
  assert.equal(battleItemKind('iron-shard'),null);
  assert.equal(battleItemKind('bark-armor'),null);
  assert.equal(battleItemKind('tame-egg-husk'),null);
  assert.equal(battleItemKind('sun-coin'),null);
  assert.equal(battleItemKind('mana-dew'),null);
  assert.equal(battleItemPower('sun-berry'),0);
  const b=sideBattle();
  assert.equal(validateBattleAction(b,b.sides.A[0],{type:'item',itemId:'iron-shard'}).error,'not_battle_item');
  assert.equal(validateBattleAction(b,b.sides.A[0],{type:'item',itemId:'bark-armor'}).error,'not_battle_item');
  assert.equal(validateBattleAction(b,b.sides.A[0],{type:'item',itemId:'healing-herb',targetId:'h1'}).power,40);
  assert.equal(validateBattleAction(b,b.sides.A[0],{type:'item',itemId:'ether-drop',targetId:'h1'}).power,25);
});

function sideBattle(over={}) {
  const hero={id:'h1',name:'H',side:'A',alive:true,hp:60,maxHp:60,pp:10,maxPp:10,atk:12,def:4,spd:8,
    element:'mars',weak:null,skills:[{id:'slash',name:'Slash',pp:3,power:24,element:'mars',target:'enemy'},
      {id:'ward',name:'Ward',pp:4,power:20,target:'ally'},{id:'wave',name:'Wave',pp:5,power:18,element:'jupiter',target:'allEnemies'}],
    djinn:[{id:'d1',name:'Ember',element:'mars',state:'standby',recover:0},{id:'d2',name:'Gust',element:'jupiter',state:'set',recover:0}],defending:false};
  const foe={id:'m:bat',name:'Bat',side:'B',alive:true,hp:40,maxHp:40,pp:0,maxPp:0,atk:9,def:2,spd:5,
    element:'jupiter',weak:'mars',skills:[],djinn:[],defending:false};
  return {id:'b1',kind:'pve',round:1,phase:'collect',createdAt:0,expiresAt:BATTLE_TIMEOUT_MS,timerPausedAt:null,
    sides:{A:[hero],B:[foe]},pending:{},log:[],winnerSide:null,endedAt:null,reward:{exp:4,gold:0,drops:[]},...over};
}
test('Depths side battle: validate, submit, auto, resolve round',()=>{
  const b=sideBattle();
  assert.equal(validateBattleAction(b,b.sides.A[0],{type:'attack',targetId:'nope'}).error,'invalid_target');
  assert.deepEqual(submitBattleAction(b,'h1',{type:'attack',targetId:'m:bat'}),{ok:true,action:{type:'attack',targetId:'m:bat'}});
  assert.equal(submitBattleAction(b,'h1',{type:'attack',targetId:'m:bat'}).error,'already_submitted');
  const auto=chooseAutoAction(b,b.sides.B[0],()=>0.1);
  assert.equal(auto.type,'attack');
  submitBattleAction(b,'m:bat',auto);
  assert.equal(allActionsSubmitted(b),true);
  const res=resolveBattleRound(b,()=>0.5,1000);
  assert.equal(res.ended,false);assert.equal(b.round,2);
  assert.ok(b.sides.B[0].hp<40);assert.ok(res.events.some(e=>e.kind==='damage'));
  assert.equal(b.expiresAt,1000+BATTLE_TIMEOUT_MS);
});
test('Depths side battle: turn order rolls initiative once per actor and is recorded (F18)',()=>{
  const b=sideBattle();
  b.sides.A[0].spd=20; b.sides.B[0].spd=5;
  submitBattleAction(b,'h1',{type:'attack',targetId:'m:bat'});
  submitBattleAction(b,'m:bat',{type:'attack',targetId:'h1'});
  resolveBattleRound(b,()=>0.5,1000);
  assert.deepEqual(b.turnOrder.map(t=>t.id),['h1','m:bat']);
  assert.equal(b.turnOrder[0].init,21.5);
  assert.equal(b.turnOrder[1].init,6.5);
  // A slower actor can still act first when its initiative roll is higher.
  const b2=sideBattle();
  b2.sides.A[0].spd=10; b2.sides.B[0].spd=9;
  submitBattleAction(b2,'h1',{type:'attack',targetId:'m:bat'});
  submitBattleAction(b2,'m:bat',{type:'attack',targetId:'h1'});
  const seq=[0,1]; let i=0; const rnd=()=> (i<seq.length ? seq[i++] : 0.5);
  resolveBattleRound(b2,rnd,1000);
  assert.deepEqual(b2.turnOrder.map(t=>t.id),['m:bat','h1']);
});
test('Depths side battle: defend halves, skills, standby Tame Burst',()=>{
  const b=sideBattle();
  const before=b.sides.A[0].hp;
  submitBattleAction(b,'h1',{type:'defend'});
  submitBattleAction(b,'m:bat',{type:'attack',targetId:'h1'});
  resolveBattleRound(b,()=>0.5,1000);
  const hit=b.sides.A[0].hp;
  assert.equal(before-hit,Math.max(1,Math.floor(Math.round(9*1.1-4*0.5)*0.5)));
  assert.equal(b.sides.A[0].defending,false);
  // mars weakness: hero skill hits Bat for (24 + 12*0.4 - 2*0.3) * 1.5
  const b2=sideBattle();
  b2.sides.B[0].hp=100;b2.sides.B[0].maxHp=100;
  submitBattleAction(b2,'h1',{type:'skill',skillId:'slash',targetId:'m:bat'});
  b2.pending['m:bat']={type:'end_turn'};
  resolveBattleRound(b2,()=>0.5,1000);
  assert.equal(b2.sides.B[0].hp,100-Math.round((24+12*0.4-2*0.3)*1.5));
  assert.equal(b2.sides.A[0].pp,7);
  const b3=sideBattle();
  assert.equal(standbyCount(b3,'A','mars'),1);
  assert.equal(validateBattleAction(b3,b3.sides.A[0],{type:'summon',element:'jupiter',cost:1}).error,'not_enough_standby');
  assert.equal(validateBattleAction(b3,b3.sides.A[0],{type:'summon',element:'mars',cost:1}).name,SUMMONS.mars[0].name);
  assert.equal(consumeStandby(b3,'A','mars',1),1);
  assert.equal(b3.sides.A[0].djinn[0].state,'recovering');
  assert.deepEqual(b3.sides.A[0].djinn[0].recover,2);
});
test('Depths side battle: escape via smoke, pvp cannot flee, timer pause/resume',()=>{
  const b=sideBattle();
  submitBattleAction(b,'h1',{type:'item',itemId:'smoke-bomb',itemName:'Smoke Bomb'});
  const res=resolveBattleRound(b,()=>0.5,2000);
  assert.equal(res.escaped,true);assert.equal(b.phase,'ended');assert.equal(b.escaped,true);
  const pvp=sideBattle({kind:'pvp'});
  assert.equal(validateBattleAction(pvp,pvp.sides.A[0],{type:'run'}).error,'cannot_flee_pvp');
  assert.equal(validateBattleAction(pvp,pvp.sides.A[0],{type:'item',itemId:'smoke-bomb'}).error,'cannot_flee_pvp');
  const t=sideBattle({expiresAt:10000});
  pauseBattleTimer(t,1000);resumeBattleTimer(t,3500);
  assert.equal(t.expiresAt,12500);assert.equal(t.timerPausedAt,null);
});
test('Depths side battle: ally heal skill and allEnemies skill',()=>{
  const b=sideBattle();
  b.sides.A[0].hp=20;
  submitBattleAction(b,'h1',{type:'skill',skillId:'ward',targetId:'h1'});
  b.pending['m:bat']={type:'end_turn'};
  resolveBattleRound(b,()=>0.5,1000);
  assert.equal(b.sides.A[0].hp,20+Math.round(20+12*0.4));
  const b2=sideBattle();
  submitBattleAction(b2,'h1',{type:'skill',skillId:'wave'});
  b2.pending['m:bat']={type:'end_turn'};
  resolveBattleRound(b2,()=>0.5,1000);
  assert.equal(b2.sides.B[0].hp,40-Math.round(18+12*0.4-2*0.3));
});

test('pvp pause is capped at 60 s per player per duel (F43)',()=>{
  assert.equal(PAUSE_CAP_MS,60000);
  const p=sideBattle({kind:'pvp',expiresAt:40000});
  p.sides.B[0].ownerId='bob';
  assert.equal(pauseLeftFor(p,'h1'),60000);assert.equal(pauseLeftFor(p,'bob'),60000);
  assert.deepEqual(pauseBattleTimer(p,1000,'h1'),{ok:true});
  resumeBattleTimer(p,21000); // held 20 s
  assert.equal(p.expiresAt,60000);assert.equal(p.pauseUsed.A,20000);assert.equal(pauseLeftFor(p,'h1'),40000);
  // Second pause: only the remaining 40 s count toward the timer.
  pauseBattleTimer(p,22000,'h1');resumeBattleTimer(p,90000); // held 68 s
  assert.equal(p.pauseUsed.A,60000);assert.equal(pauseLeftFor(p,'h1'),0);assert.equal(p.expiresAt,100000);
  assert.deepEqual(pauseBattleTimer(p,101000,'h1'),{ok:false,reason:'pause_limit'});
  // The other player still has a full 60 s.
  assert.equal(pauseLeftFor(p,'bob'),60000);
  assert.deepEqual(pauseBattleTimer(p,101000,'bob'),{ok:true});
  resumeBattleTimer(p,102000);
  assert.equal(p.pauseUsed.B,1000);assert.equal(p.pauseUsed.A,60000);
  // After the cap the battle timer keeps running.
  assert.equal(p.timerPausedAt,null);
  // PvE keeps the old pause rule (no cap).
  const pve=sideBattle({expiresAt:30000});
  pauseBattleTimer(pve,1000,'h1');resumeBattleTimer(pve,61000);
  assert.equal(pve.expiresAt,90000);
});
test('formation switch is a turn action and costs the round',()=>{
  const b=sideBattle();
  b.sides.A[0].row='back';
  assert.deepEqual(validateBattleAction(b,b.sides.A[0],{type:'formation',row:'front'}),{type:'formation',row:'front'});
  assert.equal(validateBattleAction(b,b.sides.A[0],{type:'formation'}).row,'front');
  submitBattleAction(b,'h1',{type:'formation',row:'front'});
  submitBattleAction(b,'m:bat',{type:'end_turn'});
  resolveBattleRound(b,()=>0.5,1000);
  assert.equal(b.sides.A[0].row,'front');
  assert.ok(b.log.includes('H switches formation: front row.'));
  assert.equal(b.round,2);assert.equal(b.sides.B[0].hp,40);
});
test('formation row matters: front row adds +20% basic attack and draws monster attacks',()=>{
  const back=sideBattle();
  back.sides.A[0].row='back';
  submitBattleAction(back,'h1',{type:'attack',targetId:'m:bat'});
  submitBattleAction(back,'m:bat',{type:'end_turn'});
  resolveBattleRound(back,()=>0.5,1000);
  const backDmg=40-back.sides.B[0].hp;
  const front=sideBattle();
  front.sides.A[0].row='front';
  submitBattleAction(front,'h1',{type:'attack',targetId:'m:bat'});
  submitBattleAction(front,'m:bat',{type:'end_turn'});
  resolveBattleRound(front,()=>0.5,1000);
  const frontDmg=40-front.sides.B[0].hp;
  assert.ok(frontDmg>backDmg,'front row basic attack must deal more damage than back row');
  // A monster picks the front-row hero even when another hero is in the back row.
  const c=sideBattle();
  c.sides.A[0].row='front';
  c.sides.A.push({...c.sides.A[0],id:'h2',name:'H2',row:'back'});
  const foe={...c.sides.B[0],isMonster:true,atk:20,pp:0};
  c.sides.B[0]=foe;
  const act=chooseAutoAction(c,foe,()=>0.9);
  assert.equal(act.type,'attack');
  assert.equal(act.targetId,'h1');
});
test('monsters cast every usable skill (incl. AoE) with skill.power (35%)',()=>{
  const b=sideBattle();
  b.sides.A.push({...b.sides.A[0],id:'h2',name:'H2'});
  const foe={...b.sides.B[0],isMonster:true,atk:20,pp:10,
    skills:[{id:'breath',name:'Ash Breath',power:16,target:'allEnemies',pp:2},{id:'rend',name:'Rift Rend',power:30,target:'enemy',pp:2}]};
  b.sides.B[0]=foe;
  const aoe=chooseAutoAction(b,foe,()=>0.1);
  assert.equal(aoe.type,'skill');assert.equal(aoe.skillId,'breath');assert.equal(aoe.targetId,undefined);
  assert.equal(chooseAutoAction(b,foe,()=>0.9).type,'attack');
  const before=b.sides.A.map(c=>c.hp);
  submitBattleAction(b,'h1',{type:'defend'});submitBattleAction(b,'h2',{type:'defend'});
  submitBattleAction(b,'m:bat',aoe);
  resolveBattleRound(b,()=>0.5,1000);
  assert.equal(foe.pp,8);
  assert.ok(b.sides.A[0].hp<before[0]&&b.sides.A[1].hp<before[1],'AoE must hit both heroes');
  assert.ok(b.log.some(l=>/Ash Breath/.test(l)));
});

// ---------- story extensions (auto companion, info skill, run chance, defend order) ----------

test('story: auto-pilot companion attacks in the same round with its own mult',()=>{
  const s=createBattle({mode:'story',seed:7,runChance:1,shieldChance:0,
    heroes:[{id:'hero',name:'Hero',hp:58,maxHp:58,pp:12,maxPp:12,atk:9,def:3,agi:6},
      {id:'miri',name:'Miri',hp:42,maxHp:42,atk:7,def:2,agi:8,mult:0.65,auto:true}],
    enemies:[{id:'husk',name:'Hollow Husk',hp:14,maxHp:14,atk:4,def:1,agi:3,exp:6,mult:1.15}]});
  chooseCommand(s,{command:'ATTACK',targetId:'husk'});
  assert.ok(s.log.some(l=>/Miri attacks!/.test(l)));
  assert.ok(s.log.some(l=>/Hero attacks!/.test(l)));
  assert.ok(s.round>=2||s.phase==='victory');
});
test('story: LISTEN is a 0 PP info skill with no damage',()=>{
  const s=createBattle({mode:'story',seed:3,runChance:1,shieldChance:0,
    heroes:[{id:'hero',name:'Hero',hp:58,maxHp:58,pp:12,maxPp:12,atk:9,def:3,agi:6,
      skills:[{id:'listen',name:'LISTEN',pp:0,info:'It sounds like a promise nobody came back for.'},{id:'seed-spark',name:'Seed Spark',pp:3,mult:1.05}]},
      {id:'miri',name:'Miri',hp:42,maxHp:42,atk:7,def:2,agi:8,mult:0.65,auto:true}],
    enemies:[{id:'husk',name:'Hollow Husk',hp:100,maxHp:100,atk:4,def:1,agi:3,exp:6,mult:1.15}]});
  chooseCommand(s,{command:'SKILL',skillId:'listen',targetId:'husk'});
  assert.equal(s.heroes[0].pp,12);
  assert.ok(s.events.some(e=>e.info===true&&/promise/.test(e.text)));
  assert.equal(s.heroes[1].hp+s.heroes[0].hp<=100+58,true);
});
test('story: hero DEFEND halves a faster enemy hit; runChance 1 always flees',()=>{
  const s=createBattle({mode:'story',seed:5,runChance:1,shieldChance:0,
    heroes:[{id:'hero',name:'Hero',hp:50,maxHp:50,atk:1,def:0,agi:1}],
    enemies:[{id:'husk',name:'Hollow Husk',hp:99,maxHp:99,atk:20,def:0,agi:99,exp:6,mult:1}]});
  chooseCommand(s,{command:'DEFEND'});
  const lost=50-s.heroes[0].hp;
  assert.ok(lost>=9&&lost<=11,'defending hero took '+lost+' (expected half of 18-22)');
  const r=createBattle({mode:'story',seed:5,runChance:1,shieldChance:0,
    heroes:[{id:'hero',name:'Hero',hp:50,maxHp:50,atk:1,def:0,agi:1}],
    enemies:[{id:'husk',name:'Hollow Husk',hp:99,maxHp:99,atk:20,def:0,agi:99,exp:6}]});
  chooseCommand(r,{command:'RUN'});
  assert.equal(r.phase,'fled');
});
test('story: item heal 20, dispatch/serialize roundtrip',()=>{
  const s=createBattle({mode:'story',seed:9,runChance:1,shieldChance:0,
    heroes:[{id:'hero',name:'Hero',hp:30,maxHp:58,pp:6,maxPp:12,atk:9,def:3,agi:6}],
    enemies:[{id:'husk',name:'Hollow Husk',hp:99,maxHp:99,atk:4,def:1,agi:3,exp:6}],
    items:[{id:'healing-herb',name:'Healing Herb',heal:20,count:2}]});
  dispatch(s,{type:'OPEN_SUBMENU',name:'ITEM'});
  assert.equal(s.phase,'submenu');assert.equal(timerHud(s).paused,true);
  dispatch(s,{type:'COMMAND',command:'ITEM',itemId:'healing-herb',targetId:'hero'});
  assert.equal(s.items[0].count,1);
  const copy=serialize(s);
  assert.equal(copy.round,s.round);assert.equal(copy.rng,undefined);assert.equal(copy.items[0].count,1);
});

test('story: enemy casts use skill.power and Ash Breath hits every hero (F10)',()=>{
  let sawAoe=false, sawRend=false;
  for(let seed=1;seed<=80&&!(sawAoe&&sawRend);seed++){
    const s=createBattle({mode:'story',seed,runChance:1,shieldChance:0,
      heroes:[{id:'hero',name:'Hero',hp:400,maxHp:400,pp:12,maxPp:12,atk:9,def:12,agi:6,
        skills:[{id:'listen',name:'LISTEN',pp:0,info:'...'}]},
        {id:'miri',name:'Miri',hp:400,maxHp:400,atk:7,def:12,agi:8,mult:0.65,auto:true}],
      enemies:[{id:'chimera',name:'Rift Chimera',hp:999,maxHp:999,atk:24,def:10,agi:12,exp:120,skills:[
        {id:'rift-rend',name:'Rift Rend',power:30,target:'enemy',pp:0},
        {id:'ash-breath',name:'Ash Breath',power:16,target:'allEnemies',pp:0}]}]});
    chooseCommand(s,{command:'SKILL',skillId:'listen',targetId:'chimera'});
    const aoe=s.events.filter(e=>e.skillId==='ash-breath'&&e.damage>0);
    if(aoe.length>=2){
      sawAoe=true;
      for(const e of aoe) assert.ok(e.damage>=18&&e.damage<=38,'Ash Breath damage '+e.damage+' (base 22)');
    }
    const rend=s.events.filter(e=>e.skillId==='rift-rend'&&e.damage>0);
    if(rend.length===1){
      sawRend=true;
      assert.ok(rend[0].damage>=31&&rend[0].damage<=60,'Rift Rend damage '+rend[0].damage+' (base 36)');
    }
  }
  assert.ok(sawAoe,'enemy never cast the AoE skill');assert.ok(sawRend,'enemy never cast the single-target skill');
});

test('story: victory is emitted once when the first actor kills the last enemy',()=>{
  const s=createBattle({mode:'story',seed:7,runChance:1,shieldChance:0,
    heroes:[{id:'hero',name:'Hero',hp:58,maxHp:58,atk:9,def:3,agi:6},
      {id:'miri',name:'Miri',hp:42,maxHp:42,atk:7,def:2,agi:8,mult:0.65,auto:true}],
    enemies:[{id:'husk',name:'Hollow Husk',hp:1,maxHp:14,atk:4,def:0,agi:3,exp:6}]});
  chooseCommand(s,{command:'ATTACK',targetId:'husk'});
  assert.equal(s.phase,'victory');
  assert.equal(s.log.filter(l=>l.startsWith('Victory!')).length,1);
  assert.equal(s.events.filter(e=>e.anim==='victory').length,2);
});
