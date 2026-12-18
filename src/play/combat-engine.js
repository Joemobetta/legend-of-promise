// Legend of Promise — Combat Engine (DRAFT, nothing final)
// Zero-dependency ES module. Original names/models only.
// Camera: Golden Sun 1+2 side/diagonal battlefield adapted to portrait+landscape.
// Party large right/lower foreground, Tames second row in front of owner
// (backs to player, facing enemy), enemies left/upper parallel rows max 2x4.
// NO arch doorway, NO top-down tile grid, NO back wall, NO vertical column.

export const COMMANDS = ['ATTACK','SKILL','TAME','ITEM','DEFEND','RUN'];
export const PHASES = ['choosing','submenu','paused','resolving','victory','defeat','fled'];
export const TIMER_SECONDS = { depths: 45, story: 30 };
export const ANIMATIONS = ['idle','sway','run','lunge','cast','hurt','defend','death','victory','shield','capture'];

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

function unit(u,side){return{id:u.id||`${side}-${++uid}`,name:u.name||side,side,
  hp:u.hp??u.maxHp??50,maxHp:u.maxHp??u.hp??50,pp:u.pp??u.maxPp??20,maxPp:u.maxPp??u.pp??20,
  atk:u.atk??20,def:u.def??5,agi:u.agi??10,level:u.level??1,ownerId:u.ownerId||null,
  skills:u.skills||[],sprite:u.sprite||null,portrait:u.portrait||null,
  exp:u.exp||0,gold:u.gold||0,loot:u.loot||null,alive:(u.hp??u.maxHp??50)>0,defending:false};}

export function createBattle(config={}){
  const mode=config.mode||'depths';
  const state={mode,phase:'choosing',round:1,log:[],events:[],pending:{},
    timer:{seconds:TIMER_SECONDS[mode]||45,remaining:TIMER_SECONDS[mode]||45,paused:false},
    heroes:(config.heroes||[]).map(u=>unit(u,'hero')),
    tames:(config.tames||[]).slice(0,4).map(u=>unit(u,'tame')),
    enemies:(config.enemies||[]).slice(0,6).map(u=>unit(u,'enemy')),
    items:config.items||[{id:'herb',name:'Healing Herb',heal:40,count:2}],
    canRun:config.canRun!==false,shieldChance:config.shieldChance??0.6,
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

function damageCalc(s,actor,target,mult=1){
  const variance=0.9+s.rng()*0.2,crit=s.rng()<0.1;
  let dmg=Math.max(1,Math.round((actor.atk*mult-target.def*0.5)*variance*(crit?1.5:1)));
  if(target.defending)dmg=Math.max(1,Math.round(dmg*0.5));
  return{dmg,crit};
}
function hurt(s,actor,target,mult,anim,label){
  // Tame shield intercept: living Tame in front row may take hero's hit.
  let actual=target,intercepted=false;
  if(target.side==='hero'){
    const tame=s.tames.find(t=>t.alive&&t.ownerId===target.id)||s.tames.find(t=>t.alive);
    if(tame&&s.rng()<s.shieldChance){actual=tame;intercepted=true;
      ev(s,{type:'anim',anim:'shield',actorId:tame.id,targetId:target.id,text:`${tame.name} shields ${target.name}!`});
      s.log.push(`${tame.name} shields ${target.name}!`);}
  }
  const{dmg,crit}=damageCalc(s,actor,actual,mult);
  actual.hp=Math.max(0,actual.hp-dmg);
  ev(s,{type:'anim',anim,actorId:actor.id,targetId:actual.id,damage:dmg,crit,intercepted,
    text:`${label} ${actual.name} takes ${dmg} damage${crit?'! Critical!':'.'}`});
  s.log.push(`${label} ${actual.name} takes ${dmg} damage${crit?'! Critical!':'.'}`);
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
  const target=targets[Math.floor(s.rng()*targets.length)];
  const skill=enemy.skills.length&&s.rng()<0.4?enemy.skills[Math.floor(s.rng()*enemy.skills.length)]:null;
  if(skill&&(enemy.pp>= (skill.pp||0))){enemy.pp-=skill.pp||0;
    hurt(s,enemy,target,skill.mult||1.3,'cast',`${enemy.name} uses ${skill.name}!`);}
  else hurt(s,enemy,target,1,'lunge',`${enemy.name} attacks!`);
}
function checkEnd(s){
  if(!s.enemies.some(e=>e.alive)){s.phase='victory';
    s.heroes.filter(h=>h.alive).forEach(h=>ev(s,{type:'anim',anim:'victory',actorId:h.id}));
    say(s,`Victory! +${s.rewards.exp} EXP, +${s.rewards.gold} gold${s.rewards.loot.length?', loot: '+s.rewards.loot.join(', '):''}.`);
    return true;}
  if(!s.heroes.some(h=>h.alive)){s.phase='defeat';say(s,'The party has fallen...');return true;}
  return false;
}
function resolveRound(s){
  s.phase='resolving';s.submenu=null;s.timer.paused=false;s.events=[];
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
      case 'ATTACK': if(target)hurt(s,actor,target,1,'lunge',`${actor.name} attacks!`);break;
      case 'SKILL':{const sk=actor.skills.find(x=>x.id===action.skillId)||actor.skills[0];
        if(sk&&actor.pp>=sk.pp){actor.pp-=sk.pp;
          if(sk.heal){actor.hp=Math.min(actor.maxHp,actor.hp+sk.heal);
            ev(s,{type:'anim',anim:'cast',actorId:actor.id,targetId:actor.id,heal:sk.heal,text:`${actor.name} uses ${sk.name}, +${sk.heal} HP.`});
            s.log.push(`${actor.name} uses ${sk.name}, +${sk.heal} HP.`);}
          else if(target)hurt(s,actor,target,sk.mult||1.5,'cast',`${actor.name} uses ${sk.name}!`);}
        else say(s,`${actor.name} lacks PP.`);break;}
      case 'TAME':{const tame=s.tames.find(t=>t.alive&&(t.ownerId===actor.id||!t.ownerId))||s.tames.find(t=>t.alive);
        if(action.capture&&target&&target.hp<=target.maxHp*0.25&&s.rng()<0.5){
          target.alive=false;s.captured.push(target.name);
          ev(s,{type:'anim',anim:'capture',actorId:actor.id,targetId:target.id,text:`${target.name} joins as a Tame!`});
          s.log.push(`${target.name} joins as a Tame!`);}
        else if(tame&&target)hurt(s,tame,target,1.4,'lunge',`${tame.name} unleashes!`);
        else say(s,'No Tame can act.');break;}
      case 'ITEM':{const item=s.items.find(i=>i.id===action.itemId)||s.items[0];
        if(item&&item.count>0){item.count--;actor.hp=Math.min(actor.maxHp,actor.hp+(item.heal||0));
          ev(s,{type:'anim',anim:'cast',actorId:actor.id,targetId:actor.id,heal:item.heal,text:`${actor.name} uses ${item.name}, +${item.heal} HP.`});
          s.log.push(`${actor.name} uses ${item.name}, +${item.heal} HP.`);}
        else say(s,'No items left.');break;}
      case 'DEFEND':actor.defending=true;
        ev(s,{type:'anim',anim:'defend',actorId:actor.id,text:`${actor.name} guards.`});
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
    if(s.canRun&&s.rng()<0.75){s.phase='fled';s.events=[{at:0,duration:500,type:'anim',anim:'run',actorId:hero.id,text:'Escaped!'}];s.log.push('Escaped!');}
    else{s.log.push('Could not escape!');s.pending[hero.id]={command:'END_TURN'};advance(s);}
    return s;}
  if(![...COMMANDS,'END_TURN'].includes(action.command))return s;
  s.pending[hero.id]=action;advance(s);return s;
}
function advance(s){
  const alive=s.heroes.filter(h=>h.alive);
  if(s.currentHeroIndex<alive.length-1){s.currentHeroIndex++;s.phase='choosing';s.submenu=null;s.timer.paused=false;}
  else resolveRound(s);
}
export function endTurn(s){return chooseCommand(s,{command:'END_TURN'});}
export function timeoutTurn(s){
  if(s.phase!=='choosing')return s;
  const hero=currentHero(s);
  s.log.push(`Time up — ${hero?hero.name:'party'} leaves the turn unanswered and waits.`);
  if(hero)s.pending[hero.id]={command:'END_TURN'}; // pass, never auto-guard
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
