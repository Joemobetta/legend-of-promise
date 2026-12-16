// Turn-based battle scene in the Golden Sun style:
// whole-party commands, speed order, Psynergy, Djinn (set / standby / recovering) and Summons.
import { FONT, clamp, drawBar, drawText, drawWindow, wrapText } from './gfx.js';
import { ListMenu } from './menu.js';

export const ELEMENT_COLORS = {
  venus: '#e0b84a',
  mars: '#e05a4a',
  jupiter: '#a678e8',
  mercury: '#5bb6e8',
};

const PANEL = { x: 302, y: 6, w: 172, h: 206 };
const WINDOW = { x: 8, y: 216, w: 464, h: 98 };
const ROW_HEIGHT = 48;
const ROWS_TOP = 8;
const ENEMY_SLOTS = {
  1: [[150, 118]],
  2: [[100, 102], [204, 146]],
  3: [[78, 98], [156, 138], [232, 102]],
  4: [[60, 94], [118, 130], [180, 100], [238, 140]],
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function hpColor(ratio) {
  if (ratio > 0.5) return '#5fd47a';
  if (ratio > 0.25) return '#f0c05a';
  return '#e8635a';
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function drawArrowDown(ctx, x, y, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 8);
  ctx.lineTo(x + 6, y - 8);
  ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

export class Battle {
  constructor(engine, { party = [], enemies = [], summons = {}, onEnd = null }) {
    this.engine = engine;
    this.onEnd = onEnd;
    this.summons = summons;
    this.active = false;
    this.finished = false;
    this.time = 0;
    this.introTimer = 0;
    this.endDelay = 0;
    this.phase = 'intro';
    this.message = '';
    this.floaters = [];
    this.actions = [];
    this.order = [];
    this.turnPos = 0;
    this.menu = null;

    this.party = party.map((member, index) => {
      const curHp = Number.isFinite(member.curHp) ? member.curHp : member.hp;
      const curPp = Number.isFinite(member.curPp) ? member.curPp : member.pp;
      return {
        id: member.id,
        name: member.name,
        element: member.element,
        atk: member.atk,
        def: member.def,
        spd: member.spd,
        maxHp: member.hp,
        hp: clamp(curHp, 0, member.hp),
        maxPp: member.pp,
        pp: clamp(curPp, 0, member.pp),
        skills: (member.skills || []).map((skill) => ({ ...skill })),
        djinn: (member.djinn || []).map((djinn) => ({ ...djinn, state: 'set', recover: 0 })),
        portrait: member.portrait || null,
        alive: curHp > 0,
        defending: false,
        hurt: 0,
        isEnemy: false,
        index,
      };
    });

    this.enemies = enemies.map((template, index) => ({
      key: template.key || `${template.name}-${index}`,
      name: template.name,
      element: template.element,
      weak: template.weak || null,
      atk: template.atk,
      def: template.def,
      spd: template.spd,
      maxHp: template.hp,
      hp: template.hp,
      exp: template.exp || 0,
      coins: template.coins || 0,
      scale: template.scale || 3,
      sprite: template.sprite || null,
      skill: template.skill ? { ...template.skill } : null,
      alive: true,
      defending: false,
      hurt: 0,
      isEnemy: true,
      index,
      x: 150,
      y: 120,
    }));
    this.layoutEnemies();
  }

  layoutEnemies() {
    const slots = ENEMY_SLOTS[this.enemies.length] || ENEMY_SLOTS[1];
    this.enemies.forEach((enemy, index) => {
      const slot = slots[index] || slots[slots.length - 1];
      enemy.x = slot[0];
      enemy.y = slot[1];
    });
  }

  enter() {
    this.active = true;
    this.finished = false;
    this.time = 0;
    this.phase = 'intro';
    this.introTimer = 0.9;
    this.message = '';
    this.floaters = [];
    this.actions = [];
    this.order = [];
    this.turnPos = 0;
    this.menu = null;
    const names = [...new Set(this.enemies.map((enemy) => enemy.name))];
    if (names.length > 1) this.log(`${names.join(' and ')} appear!`);
    else if (this.enemies.length > 1) this.log(`${names[0]}s appear!`);
    else this.log(`${names[0]} appears!`);
  }

  exit() {
    this.active = false;
  }

  log(text) {
    this.message = text;
  }

  rowRect(index) {
    return {
      x: PANEL.x + 4,
      y: PANEL.y + ROWS_TOP + index * ROW_HEIGHT,
      w: PANEL.w - 8,
      h: ROW_HEIGHT - 2,
    };
  }

  aliveEnemies() {
    return this.enemies.filter((enemy) => enemy.alive);
  }

  aliveParty() {
    return this.party.filter((member) => member.alive);
  }

  standbyCount(element) {
    let count = 0;
    for (const member of this.party) {
      for (const djinn of member.djinn) {
        if (djinn.element === element && djinn.state === 'standby') count += 1;
      }
    }
    return count;
  }

  availableSummons() {
    const list = [];
    for (const [element, tiers] of Object.entries(this.summons)) {
      const pool = this.standbyCount(element);
      tiers.forEach((tier, tierIndex) => {
        if (pool >= tier.cost) {
          list.push({ element, tier: tierIndex, name: tier.name, cost: tier.cost, power: tier.power });
        }
      });
    }
    return list;
  }

  consumeStandby(element, cost) {
    let remaining = cost;
    for (const member of this.party) {
      for (const djinn of member.djinn) {
        if (remaining <= 0) break;
        if (djinn.element === element && djinn.state === 'standby') {
          djinn.state = 'recovering';
          djinn.recover = 2;
          remaining -= 1;
        }
      }
    }
    return cost - remaining;
  }

  // ---------- Update ----------

  update(dt) {
    const input = this.engine.input;
    this.time += dt;

    for (const unit of [...this.party, ...this.enemies]) {
      if (unit.hurt > 0) unit.hurt = Math.max(0, unit.hurt - dt);
    }
    this.floaters = this.floaters.filter((floater) => {
      floater.age += dt;
      return floater.age < floater.life;
    });

    if (this.phase === 'intro') {
      this.introTimer -= dt;
      if (this.introTimer <= 0) this.beginCommand();
      return;
    }
    if (this.phase === 'command') {
      this.updateCommand(input);
    } else if (this.phase === 'sub') {
      this.updateSub(input);
    } else if (this.phase === 'target') {
      this.updateTarget(input);
    } else if (this.phase === 'victory' || this.phase === 'defeat') {
      if (this.endDelay > 0) {
        this.endDelay -= dt;
        return;
      }
      if (input.pressed('confirm')) this.finish();
    }
    // 'execute' runs through the async round sequence and ignores input.
  }

  beginCommand() {
    this.order = this.aliveParty().map((member) => member.index);
    this.turnPos = 0;
    this.actions = [];
    if (!this.order.length) {
      this.endBattle('defeat');
      return;
    }
    this.openCommand();
  }

  openCommand() {
    const actor = this.party[this.order[this.turnPos]];
    this.actor = actor;
    const items = [{ id: 'attack', label: 'Attack' }];
    if (actor.skills.some((skill) => skill.pp <= actor.pp)) items.push({ id: 'skill', label: 'Psynergy' });
    if (actor.djinn.some((djinn) => djinn.state !== 'recovering')) items.push({ id: 'djinn', label: 'Djinn' });
    if (this.availableSummons().length) items.push({ id: 'summon', label: 'Summon' });
    items.push({ id: 'defend', label: 'Defend' });
    this.cmdItems = items;
    this.menu = new ListMenu(items.map((item) => item.label), { visible: 5 });
    this.menuTitle = `${actor.name} — choose an action`;
    this.phase = 'command';
  }

  updateCommand(input) {
    if (input.pressed('cancel') && this.turnPos > 0) {
      this.turnPos -= 1;
      this.actions.pop();
      this.openCommand();
      return;
    }
    const pick = this.menu.update(input);
    if (pick < 0) return;
    const id = this.cmdItems[pick].id;
    if (id === 'attack') this.openTarget('attack', null, this.aliveEnemies());
    else if (id === 'skill') this.openSub('skill');
    else if (id === 'djinn') this.openSub('djinn');
    else if (id === 'summon') this.openSub('summon');
    else if (id === 'defend') this.commit({ actor: this.actor, type: 'defend' });
  }

  openSub(type) {
    const actor = this.actor;
    this.subType = type;
    if (type === 'skill') {
      this.subItems = actor.skills
        .filter((skill) => skill.pp <= actor.pp)
        .map((skill) => ({ kind: 'skill', skill, label: `${skill.name}   ${skill.pp} PP` }));
      this.menuTitle = `${actor.name} — Psynergy`;
    } else if (type === 'djinn') {
      this.subItems = actor.djinn
        .filter((djinn) => djinn.state !== 'recovering')
        .map((djinn) => ({
          kind: 'djinn',
          djinn,
          label: djinn.state === 'set' ? `Unleash ${djinn.name}` : `Set ${djinn.name}`,
        }));
      this.menuTitle = `${actor.name} — Djinn`;
    } else {
      this.subItems = this.availableSummons().map((summon) => ({
        kind: 'summon',
        ...summon,
        label: `${summon.name}   ${summon.cost} ${capitalize(summon.element)}`,
      }));
      this.menuTitle = 'Summon';
    }
    this.menu = new ListMenu(this.subItems.map((item) => item.label), { visible: 4 });
    this.phase = 'sub';
  }

  updateSub(input) {
    if (input.pressed('cancel')) {
      this.openCommand();
      return;
    }
    const pick = this.menu.update(input);
    if (pick < 0) return;
    const item = this.subItems[pick];
    if (item.kind === 'skill') {
      const skill = item.skill;
      if (skill.target === 'enemy') this.openTarget('skill', { skill }, this.aliveEnemies());
      else if (skill.target === 'ally') this.openTarget('skill', { skill }, this.aliveParty());
      else this.commit({ actor: this.actor, type: 'skill', skill });
    } else if (item.kind === 'djinn') {
      if (item.djinn.state === 'set') this.openTarget('djinn', { djinn: item.djinn }, this.aliveEnemies());
      else this.commit({ actor: this.actor, type: 'dset', djinn: item.djinn });
    } else {
      this.commit({
        actor: this.actor,
        type: 'summon',
        element: item.element,
        cost: item.cost,
        power: item.power,
        name: item.name,
      });
    }
  }

  openTarget(kind, payload, targets) {
    if (!targets.length) {
      this.openCommand();
      return;
    }
    this.targetKind = kind;
    this.targetPayload = payload || {};
    this.targets = targets;
    this.targetIdx = 0;
    this.phase = 'target';
    const allyTarget = kind === 'skill' && payload && payload.skill.target === 'ally';
    this.targetPrompt = allyTarget ? 'Choose an ally' : 'Choose a target';
  }

  updateTarget(input) {
    if (input.pressed('cancel')) {
      if (this.targetKind === 'attack') this.openCommand();
      else if (this.targetKind === 'skill') this.openSub('skill');
      else this.openSub('djinn');
      return;
    }
    const count = this.targets.length;
    if (input.pressed('left') || input.pressed('up')) this.targetIdx = (this.targetIdx + count - 1) % count;
    if (input.pressed('right') || input.pressed('down')) this.targetIdx = (this.targetIdx + 1) % count;
    if (input.pressed('confirm')) {
      const target = this.targets[this.targetIdx];
      if (this.targetKind === 'attack') this.commit({ actor: this.actor, type: 'attack', target });
      else if (this.targetKind === 'skill') this.commit({ actor: this.actor, type: 'skill', skill: this.targetPayload.skill, target });
      else if (this.targetKind === 'djinn') this.commit({ actor: this.actor, type: 'djinn', djinn: this.targetPayload.djinn, target });
    }
  }

  commit(action) {
    this.actions.push(action);
    this.turnPos += 1;
    if (this.turnPos >= this.order.length) this.startRound();
    else this.openCommand();
  }

  // ---------- Round resolution ----------

  async startRound() {
    this.phase = 'execute';
    this.menu = null;
    for (const member of this.party) member.defending = false;
    const enemyActions = this.aliveEnemies().map((enemy) => this.enemyAction(enemy));
    const all = [...this.actions, ...enemyActions];
    all.sort((a, b) => b.actor.spd + Math.random() * 3 - (a.actor.spd + Math.random() * 3));

    for (const action of all) {
      if (!this.active || this.finished) return;
      if (!action.actor.alive) continue;
      await this.perform(action);
      if (!this.active || this.finished) return;
      const end = this.checkEnd();
      if (end) {
        this.endBattle(end);
        return;
      }
      await wait(110);
      if (!this.active || this.finished) return;
    }

    for (const member of this.party) {
      member.defending = false;
      for (const djinn of member.djinn) {
        if (djinn.state === 'recovering') {
          djinn.recover -= 1;
          if (djinn.recover <= 0) djinn.state = 'set';
        }
      }
    }
    if (!this.active || this.finished) return;
    this.beginCommand();
  }

  enemyAction(enemy) {
    const targets = this.aliveParty();
    const target = targets[Math.floor(Math.random() * targets.length)];
    if (enemy.skill && Math.random() < 0.3) return { actor: enemy, type: 'enemySkill', skill: enemy.skill, target };
    return { actor: enemy, type: 'attack', target };
  }

  variance() {
    return 0.9 + Math.random() * 0.2;
  }

  elementMult(element, target) {
    return target.weak && target.weak === element ? 1.5 : 1;
  }

  physDamage(attacker, target) {
    const base = attacker.atk * 1.1 - target.def * 0.5;
    return Math.max(1, Math.round(base * this.variance()));
  }

  skillDamage(attacker, target, skill) {
    const base = skill.power + attacker.atk * 0.4 - target.def * 0.3;
    return Math.max(1, Math.round(base * this.elementMult(skill.element || attacker.element, target) * this.variance()));
  }

  djinnDamage(attacker, target, djinn) {
    const base = 26 + attacker.atk * 0.6 - target.def * 0.35;
    return Math.max(1, Math.round(base * this.elementMult(djinn.element, target) * this.variance()));
  }

  summonDamage(attacker, target, power, element) {
    const base = power + attacker.atk * 0.3 - target.def * 0.25;
    return Math.max(1, Math.round(base * this.elementMult(element, target) * this.variance()));
  }

  resolveEnemyTarget(target) {
    if (target && target.alive && target.isEnemy) return target;
    const alive = this.aliveEnemies();
    return alive.length ? alive[Math.floor(Math.random() * alive.length)] : null;
  }

  resolvePartyTarget(target) {
    if (target && target.alive && !target.isEnemy) return target;
    const alive = this.aliveParty();
    return alive.length ? alive[Math.floor(Math.random() * alive.length)] : null;
  }

  addFloater(target, text, color) {
    if (target.isEnemy) {
      this.floaters.push({
        x: target.x,
        y: target.y - 16 * target.scale * 0.5 - 6,
        text,
        color,
        age: 0,
        life: 0.95,
      });
    } else {
      const row = this.rowRect(target.index);
      this.floaters.push({ x: PANEL.x + 104, y: row.y + 4, text, color, age: 0, life: 0.95 });
    }
  }

  hit(target, amount, color = '#ff7a6b') {
    const final = target.defending ? Math.max(1, Math.floor(amount * 0.5)) : amount;
    target.hp = Math.max(0, target.hp - final);
    target.hurt = 0.35;
    this.addFloater(target, String(final), color);
    return final;
  }

  reportDeath(target) {
    if (target.alive && target.hp <= 0) {
      target.alive = false;
      this.log(`${target.name} is defeated.`);
    }
  }

  async perform(action) {
    const actor = action.actor;

    if (action.type === 'attack') {
      const target = actor.isEnemy ? this.resolvePartyTarget(action.target) : this.resolveEnemyTarget(action.target);
      if (!target) return;
      this.log(`${actor.name} attacks ${target.name}!`);
      await wait(260);
      if (!this.active) return;
      this.hit(target, this.physDamage(actor, target));
      await wait(380);
      this.reportDeath(target);
    } else if (action.type === 'enemySkill') {
      const target = this.resolvePartyTarget(action.target);
      if (!target) return;
      this.log(`${actor.name} uses ${action.skill.name}!`);
      await wait(280);
      if (!this.active) return;
      this.hit(target, this.skillDamage(actor, target, action.skill));
      await wait(380);
      this.reportDeath(target);
    } else if (action.type === 'skill') {
      const skill = action.skill;
      if (actor.pp < skill.pp) return;
      actor.pp -= skill.pp;
      this.log(`${actor.name} calls ${skill.name}!`);
      await wait(280);
      if (!this.active) return;
      if (skill.target === 'allEnemies') {
        for (const enemy of this.aliveEnemies()) {
          this.hit(enemy, this.skillDamage(actor, enemy, skill));
          this.reportDeath(enemy);
        }
        await wait(440);
      } else if (skill.target === 'ally') {
        let target = action.target;
        if (!target || !target.alive) {
          target = this.aliveParty().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        }
        if (target) {
          const heal = Math.round(skill.power + actor.atk * 0.4);
          const before = target.hp;
          target.hp = Math.min(target.maxHp, target.hp + heal);
          const gained = target.hp - before;
          this.addFloater(target, `+${gained}`, '#8ef0a0');
          this.log(`${target.name} recovers ${gained} HP.`);
        }
        await wait(440);
      } else {
        const target = this.resolveEnemyTarget(action.target);
        if (target) {
          this.hit(target, this.skillDamage(actor, target, skill));
          await wait(380);
          this.reportDeath(target);
        }
      }
    } else if (action.type === 'djinn') {
      const djinn = action.djinn;
      djinn.state = 'standby';
      const target = this.resolveEnemyTarget(action.target);
      this.log(`${actor.name} unleashes ${djinn.name}!`);
      await wait(280);
      if (!this.active) return;
      if (target) {
        this.hit(target, this.djinnDamage(actor, target, djinn));
        await wait(380);
        this.reportDeath(target);
      }
    } else if (action.type === 'dset') {
      action.djinn.state = 'set';
      this.log(`${actor.name} sets ${action.djinn.name}.`);
      await wait(320);
    } else if (action.type === 'summon') {
      if (this.standbyCount(action.element) < action.cost) {
        this.log(`Not enough standby Djinn for ${action.name}.`);
        await wait(320);
        return;
      }
      this.consumeStandby(action.element, action.cost);
      this.log(`${actor.name} summons ${action.name}!`);
      await wait(360);
      if (!this.active) return;
      for (const enemy of this.aliveEnemies()) {
        this.hit(enemy, this.summonDamage(actor, enemy, action.power, action.element), '#ffe08a');
        this.reportDeath(enemy);
      }
      await wait(480);
    } else if (action.type === 'defend') {
      actor.defending = true;
      this.log(`${actor.name} guards.`);
      await wait(280);
    }
  }

  checkEnd() {
    if (this.enemies.every((enemy) => !enemy.alive)) return 'victory';
    if (this.party.every((member) => !member.alive)) return 'defeat';
    return null;
  }

  endBattle(kind) {
    if (this.finished) return;
    this.finished = true;
    this.result = kind;
    this.phase = kind;
    this.endDelay = 0.35;
    this.menu = null;
    if (kind === 'victory') {
      const exp = this.enemies.reduce((sum, enemy) => sum + enemy.exp, 0);
      const coins = this.enemies.reduce((sum, enemy) => sum + enemy.coins, 0);
      this.log(`Victory! The party gains ${exp} EXP and ${coins} gold.`);
    } else {
      this.log('The party falls...');
    }
  }

  finish() {
    if (!this.active) return;
    const payload = {
      victory: this.result === 'victory',
      party: this.party.map((member) => ({ id: member.id, hp: Math.max(0, Math.round(member.hp)), pp: Math.max(0, Math.round(member.pp)) })),
    };
    this.active = false;
    if (this.onEnd) this.onEnd(payload);
  }

  // ---------- Draw ----------

  draw(ctx) {
    this.drawBackground(ctx);
    this.drawEnemies(ctx);
    this.drawPartyPanel(ctx);

    if (this.phase === 'command') {
      this.drawMenuWindow(ctx, this.cmdItems.map((item) => item.label).length);
    } else if (this.phase === 'sub') {
      this.drawMenuWindow(ctx, this.subItems.length);
    } else {
      this.drawLogWindow(ctx);
    }

    if (this.phase === 'target' && this.targets.length) {
      const target = this.targets[this.targetIdx];
      if (target.isEnemy && target.alive) {
        const bob = Math.sin(this.time * 7) * 2;
        drawArrowDown(ctx, target.x, target.y - 16 * target.scale * 0.5 - 8 + bob, '#ffe6a3');
      }
    }

    this.drawFloaters(ctx);
  }

  drawBackground(ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 220);
    gradient.addColorStop(0, '#161d3a');
    gradient.addColorStop(0.55, '#4b3560');
    gradient.addColorStop(0.85, '#b56a55');
    gradient.addColorStop(1, '#e2a069');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 480, 320);

    ctx.fillStyle = 'rgba(255, 205, 140, 0.85)';
    ctx.beginPath();
    ctx.arc(92, 58, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2b2145';
    ctx.beginPath();
    ctx.moveTo(0, 200);
    ctx.quadraticCurveTo(90, 122, 200, 190);
    ctx.quadraticCurveTo(310, 112, 480, 196);
    ctx.lineTo(480, 260);
    ctx.lineTo(0, 260);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2c3d36';
    ctx.fillRect(0, 190, 480, 130);
    ctx.fillStyle = '#35483e';
    ctx.beginPath();
    ctx.ellipse(150, 184, 190, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawEnemies(ctx) {
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const size = 16 * enemy.scale;
      const bob = Math.sin(this.time * 2.2 + enemy.index * 1.7) * 2;
      const shake = enemy.hurt > 0 ? Math.sin(this.time * 70) * 3 : 0;
      const x = enemy.x - size / 2 + shake;
      const y = enemy.y - size / 2 + bob;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(enemy.x, enemy.y + size / 2 - 2, size * 0.32, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      if (enemy.sprite) ctx.drawImage(enemy.sprite, Math.round(x), Math.round(y), size, size);

      drawText(ctx, enemy.name, enemy.x, enemy.y + size / 2 + 3, { size: 10, align: 'center', color: '#f0e6d2' });
    }
  }

  drawPartyPanel(ctx) {
    drawWindow(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
    this.party.forEach((member, index) => {
      const row = this.rowRect(index);

      if (this.phase === 'command' && this.actor === member) {
        ctx.fillStyle = 'rgba(255, 226, 150, 0.14)';
        ctx.fillRect(row.x, row.y, row.w, row.h);
        ctx.strokeStyle = '#ffe6a3';
        ctx.lineWidth = 1;
        ctx.strokeRect(row.x + 0.5, row.y + 0.5, row.w - 1, row.h - 1);
      }
      if (this.phase === 'target' && this.targets[this.targetIdx] === member) {
        ctx.strokeStyle = '#8ef0a0';
        ctx.lineWidth = 1;
        ctx.strokeRect(row.x + 0.5, row.y + 0.5, row.w - 1, row.h - 1);
      }

      ctx.save();
      ctx.globalAlpha = member.alive ? 1 : 0.4;
      if (member.portrait) ctx.drawImage(member.portrait, row.x + 6, row.y + 8, 32, 32);
      drawText(ctx, member.name, row.x + 44, row.y + 5, {
        size: 13,
        weight: 'bold',
        color: member.alive ? '#f8f1de' : '#b9b3c7',
      });
      ctx.fillStyle = ELEMENT_COLORS[member.element] || '#ffffff';
      ctx.fillRect(row.x + row.w - 14, row.y + 9, 6, 6);
      drawBar(ctx, row.x + 44, row.y + 25, 68, 6, member.hp, member.maxHp, hpColor(member.hp / member.maxHp));
      drawText(ctx, `${Math.ceil(member.hp)}/${member.maxHp}`, row.x + 117, row.y + 22, { size: 10, color: '#e9e2cf' });
      drawText(ctx, `PP ${member.pp}/${member.maxPp}`, row.x + 44, row.y + 34, { size: 10, color: '#9cc9f2' });
      ctx.restore();

      if (!member.alive) {
        drawText(ctx, 'KO', row.x + row.w - 28, row.y + 30, { size: 10, color: '#ff9a9a', weight: 'bold' });
      } else if (member.defending && this.phase !== 'command') {
        drawText(ctx, 'GUARD', row.x + row.w - 42, row.y + 30, { size: 9, color: '#ffe6a3', weight: 'bold' });
      }
    });
  }

  drawMenuWindow(ctx, itemCount) {
    drawWindow(ctx, WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h);
    drawText(ctx, this.menuTitle, WINDOW.x + 18, WINDOW.y + 8, { size: 12, color: '#ffe6a3', weight: 'bold' });
    drawText(ctx, 'X: back', WINDOW.x + WINDOW.w - 16, WINDOW.y + 9, { size: 10, color: '#b8b0c8', align: 'right' });
    const lineHeight = itemCount > 4 ? 14 : 16;
    this.menu.draw(ctx, WINDOW.x + 30, WINDOW.y + 27, { lineHeight, size: 14 });
  }

  drawLogWindow(ctx) {
    drawWindow(ctx, WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h);

    let text = this.message;
    if (this.phase === 'target' && this.targets.length) {
      const target = this.targets[this.targetIdx];
      text = `${this.targetPrompt}: ${target.name}`;
    }
    const lines = wrapText(ctx, text, WINDOW.w - 40, `14px ${FONT}`);
    lines.slice(0, 4).forEach((line, index) => {
      drawText(ctx, line, WINDOW.x + 20, WINDOW.y + 16 + index * 18, { size: 14 });
    });

    if (this.phase === 'target') {
      drawText(ctx, '◀ ▶: change   Z: confirm   X: back', WINDOW.x + WINDOW.w - 16, WINDOW.y + WINDOW.h - 20, {
        size: 10,
        color: '#b8b0c8',
        align: 'right',
      });
    } else if ((this.phase === 'victory' || this.phase === 'defeat') && this.endDelay <= 0) {
      const pulse = 0.5 + 0.5 * Math.abs(Math.sin(this.time * 5));
      ctx.save();
      ctx.globalAlpha = pulse;
      drawText(ctx, 'Z / Enter: continue', WINDOW.x + WINDOW.w - 16, WINDOW.y + WINDOW.h - 20, {
        size: 10,
        color: '#ffe6a3',
        align: 'right',
      });
      ctx.restore();
    }
  }

  drawFloaters(ctx) {
    for (const floater of this.floaters) {
      const t = floater.age / floater.life;
      ctx.save();
      ctx.globalAlpha = 1 - t * t;
      drawText(ctx, floater.text, floater.x, floater.y - t * 22, {
        size: 16,
        weight: 'bold',
        color: floater.color,
        align: 'center',
      });
      ctx.restore();
    }
  }
}
