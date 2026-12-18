// First battle: Hero + companion "Miri" (placeholder name) vs one Hollow Husk.
// Golden Sun-inspired layout: enemy upper-left, party lower-right, party status
// top-left, enemy box top-right, command bar at the bottom. Sprites animate from
// Navi's outlined 64px battle sheets over the clean forest-edge backdrop.
import { ENEMY, EXP_BASE, TEXT, addItem, itemQty, removeItem } from '../data.js';
import { images, drawCell } from '../art.js';
import { sfx } from '../audio.js';
import { clamp } from '../engine/gfx.js';

const SHEET_SEQ = [0, 1, 2, 3, 2, 1];
const BATTLE_TEXT = {
  encounter: 'A Hollow Husk rattles out of the dry grass!',
  listen: 'It sounds like a promise nobody came back for.',
  defeated: 'The Hollow Husk crumbles into dry husks.',
  victory: 'The grass settles. +6 EXP',
  spark: 'Seed Spark!',
  attack: 'Hero attacks!',
  defend: 'Hero guards.',
  guardUp: 'Guarding!',
  run: 'Got away safely.',
  notEnoughPp: 'Not enough PP.',
  fullHp: 'HP is already full.',
  herb: 'Healing Herb restores %HP HP.',
  herbNone: 'No healing herbs.',
  compDown: 'Miri is down.',
  heroDown: 'Hero is down.',
};

function wait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function heroAttackDamage(hero) {
  return Math.max(1, Math.round(hero.atk * 0.9 - ENEMY.def * 0.5));
}
function companionAttackDamage(companion) {
  return Math.max(1, Math.round(companion.atk * 0.6 - ENEMY.def * 0.5));
}
function sparkDamage(hero) {
  return Math.max(1, Math.round(hero.atk * 1.05 - ENEMY.def * 0.25));
}
function huskDamage(enemy, def) {
  return Math.max(1, Math.round(enemy.atk * 1.2 - def * 0.7));
}

export class BattleScene {
  constructor(game) {
    this.game = game;
    this.ui = game.ui;
    this.input = game.input;
    this.active = false;
    this.busy = true;
    this.ending = false;
    this.phase = 'intro'; // intro | command | seed | item | continue | anim
    this.enemy = { ...ENEMY };
    this.sel = 0;
    this.subSel = 0;
    this.heroDefending = false;
    this.enemyDead = false;
    this.levelMessages = [];
    this.continueOutcome = 'win';
    this.heroAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
    this.huskAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
    this.compAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
    this.heroFlash = 0;
    this.compFlash = 0;
    this.turnT0 = 0;
    this.turnMs = 30000;
    this.timerLast = '';
    this.huskFlash = 0;
    this.shake = null;
    this.popups = [];
    this.effects = [];
    this.onCmdClick = this.onCmdClick.bind(this);
  }

  get state() {
    return this.game.state;
  }

  get hero() {
    return this.game.state;
  }

  get companion() {
    return this.game.state.companion;
  }

  start() {
    this.active = true;
    this.phase = 'intro';
    this.enemyDead = false;
    this.enemy = { ...ENEMY };
    this.ui.showBattle();
    this.ui.battle.cmds.addEventListener('click', this.onCmdClick);
    this.ui.battle.cmds.innerHTML = '';
    this.ui.battle.result.hidden = true;
    this.ui.battle.bottom.hidden = false;
    this.syncHud();
    this.setMsg(BATTLE_TEXT.encounter);
    sfx('hit');
    window.setTimeout(async () => {
      if (!this.active) return;
      await wait(1150);
      if (!this.active || this.phase !== 'intro') return;
      this.beginCommandTurn();
    }, 0);
  }

  stop() {
    this.active = false;
    this.ui.battle.cmds.removeEventListener('click', this.onCmdClick);
  }

  // ---------- DOM ----------

  setMsg(text) {
    this.ui.battle.msg.textContent = text;
  }

  syncHud() {
    const h = this.hero;
    const c = this.companion;
    const e = this.enemy;
    const heroPct = clamp(h.hp / h.maxHp, 0, 1) * 100;
    const compPct = clamp(c.hp / c.maxHp, 0, 1) * 100;
    const enemyMax = e.maxHp || ENEMY.hp;
    const enemyPct = clamp(e.hp / enemyMax, 0, 1) * 100;
    const toNext = h.level * EXP_BASE - h.exp;
    const compPp = c.maxPp ? `<div class="bp-row"><span class="bp-tag">PP</span><span class="bar bar--pp"><span class="bar__fill" style="width:${clamp((c.pp || 0) / c.maxPp, 0, 1) * 100}%"></span></span><span class="bp-num">${Math.ceil(c.pp || 0)}/${c.maxPp}</span></div>` : '';
    this.ui.battle.party.innerHTML = `
      <div class="bp-card">
        <span class="bp-face bp-face--hero" aria-hidden="true"></span>
        <div class="bp-card__top"><strong>Hero</strong><span>Lv ${h.level}</span></div>
        <div class="bp-row"><span class="bp-tag">HP</span><span class="bar bar--hp"><span class="bar__fill" style="width:${heroPct}%"></span></span><span class="bp-num">${Math.ceil(h.hp)}/${h.maxHp}</span></div>
        <div class="bp-row"><span class="bp-tag">PP</span><span class="bar bar--pp"><span class="bar__fill" style="width:${clamp(h.pp / h.maxPp, 0, 1) * 100}%"></span></span><span class="bp-num">${Math.ceil(h.pp)}/${h.maxPp}</span></div>
        <div class="bp-sub">Next Lv in ${Math.max(0, toNext)} EXP</div>
      </div>
      <div class="bp-card bp-card--ally">
        <span class="bp-face bp-face--comp" aria-hidden="true"></span>
        <div class="bp-card__top"><strong>${c.name}</strong><span>Lv ${c.level}</span></div>
        <div class="bp-row"><span class="bp-tag">HP</span><span class="bar bar--hp"><span class="bar__fill" style="width:${compPct}%"></span></span><span class="bp-num">${Math.ceil(c.hp)}/${c.maxHp}</span></div>
        ${compPp}
      </div>
    `;
    this.ui.battle.enemy.innerHTML = `
      <div class="be-card${this.enemyDead ? ' is-dead' : ''}">
        <div class="be-card__top"><strong>${e.name}</strong><span>Lv ${e.level}</span></div>
        <div class="bp-row"><span class="bp-tag">HP</span><span class="bar bar--enemy"><span class="bar__fill" style="width:${enemyPct}%"></span></span><span class="bp-num">${Math.ceil(e.hp)}/${enemyMax}</span></div>
      </div>
    `;
  }

  commandItems() {
    return [
      { id: 'attack', label: 'ATTACK', sub: 'Strike with your blade' },
      { id: 'seed', label: 'SKILL', sub: 'Seed-spirit abilities' },
      { id: 'item', label: 'ITEM', sub: `Herbs ×${itemQty(this.state, 'healing-herb')}` },
      { id: 'defend', label: 'DEFEND', sub: 'Halve damage this turn' },
      { id: 'endturn', label: 'END TURN', sub: 'Pass without acting' },
      { id: 'run', label: 'RUN', sub: 'Leave the battle' },
    ];
  }

  currentItems() {
    if (this.phase === 'anim' || this.phase === 'intro') return [];
    if (this.phase === 'seed') {
      return [
        { id: 'listen', label: 'LISTEN', sub: '0 PP · Hear its promise' },
        { id: 'spark', label: 'SEED SPARK', sub: `3 PP · Magic strike (PP ${Math.ceil(this.hero.pp)}/${this.hero.maxPp})` },
        { id: 'back', label: 'BACK', sub: 'Return to commands' },
      ];
    }
    if (this.phase === 'item') {
      const herbs = itemQty(this.state, 'healing-herb');
      const list = [];
      if (herbs > 0) list.push({ id: 'herb', label: `HEALING HERB ×${herbs}`, sub: 'Restores 20 HP' });
      list.push({ id: 'back', label: 'BACK', sub: 'Return to commands' });
      return list;
    }
    if (this.phase === 'continue') {
      return [{ id: 'continue', label: 'CONTINUE', sub: '', primary: true }];
    }
    return this.commandItems();
  }

  renderCmds() {
    const sel = this.phase === 'command' || this.phase === 'continue' ? this.sel : this.subSel;
    const items = this.currentItems();
    this.ui.battle.cmds.dataset.count = String(items.length);
    this.ui.battle.cmds.innerHTML = items
      .map(
        (item, i) =>
          `<button type="button" class="battle-cmd${i === sel ? ' is-selected' : ''}${item.primary ? ' battle-cmd--primary' : ''}" data-cmd="${item.id}" data-idx="${i}"><span class="battle-cmd__label">${item.label}</span>${item.sub ? `<span class="battle-cmd__sub">${item.sub}</span>` : ''}</button>`
      )
      .join('');
  }

  openCommands() {
    this.phase = 'command';
    this.sel = 0;
    this.turnT0 = performance.now();
    this.timerLast = '';
    this.renderCmds();
  }

  updateTimer(now) {
    const el = this.ui.battle.timer;
    if (!el) return;
    if (this.phase !== 'command' || this.busy) {
      if (this.phase === 'intro') el.textContent = 'GET READY';
      else if (this.phase === 'seed' || this.phase === 'item') el.textContent = 'PAUSED';
      else if (this.phase === 'continue') el.textContent = 'DONE';
      return;
    }
    const left = Math.max(0, Math.ceil((this.turnMs - (now - this.turnT0)) / 1000));
    const text = `0:${String(left).padStart(2, '0')}`;
    if (text !== this.timerLast) {
      this.timerLast = text;
      el.textContent = text;
      el.classList.toggle('is-low', left <= 10);
    }
    if (left <= 0) {
      this.setMsg('Time up — the turn passes.');
      this.runAction('endturn');
    }
  }

  beginCommandTurn() {
    this.busy = false;
    this.heroDefending = false;
    this.openCommands();
    this.setMsg('What will Hero do?');
  }

  onCmdClick(event) {
    const target = event.target instanceof Element ? event.target.closest('[data-cmd]') : null;
    if (!target || this.busy) return;
    const idx = Number(target.getAttribute('data-idx'));
    if (!Number.isFinite(idx)) return;
    if (this.phase === 'command' || this.phase === 'continue') this.sel = idx;
    else if (this.phase === 'seed' || this.phase === 'item') this.subSel = idx;
    sfx('confirm');
    this.confirmSelection();
  }

  confirmSelection() {
    if (this.busy) return;
    if (this.phase === 'command') {
      const item = this.currentItems()[this.sel];
      if (item) this.chooseCommand(item.id);
    } else if (this.phase === 'seed' || this.phase === 'item') {
      const item = this.currentItems()[this.subSel];
      if (!item) return;
      if (item.id === 'back') {
        sfx('cancel');
        this.openCommands();
        return;
      }
      this.chooseCommand(item.id);
    } else if (this.phase === 'continue') {
      this.finishBattle(this.continueOutcome);
    }
  }

  cancelSelection() {
    if (this.busy) return;
    if (this.phase === 'seed' || this.phase === 'item') {
      sfx('cancel');
      this.openCommands();
    }
  }

  chooseCommand(id) {
    if (this.busy) return;
    if (id === 'seed' || id === 'item') {
      this.phase = id;
      this.subSel = 0;
      this.renderCmds();
      if (id === 'item' && itemQty(this.state, 'healing-herb') === 0) this.setMsg(BATTLE_TEXT.herbNone);
      return;
    }
    if (id === 'spark' && this.hero.pp < 3) {
      this.setMsg(BATTLE_TEXT.notEnoughPp);
      sfx('cancel');
      return;
    }
    if (id === 'herb' && this.hero.hp >= this.hero.maxHp) {
      this.setMsg(BATTLE_TEXT.fullHp);
      sfx('cancel');
      return;
    }
    this.runAction(id);
  }

  // ---------- Action scripts ----------

  async runAction(id) {
    if (this.busy) return;
    this.busy = true;
    this.phase = 'anim';
    this.renderCmds();

    if (id === 'run') {
      sfx('confirm');
      this.setMsg(BATTLE_TEXT.run);
      await wait(750);
      this.finishBattle('run');
      return;
    }

    if (id === 'endturn') {
      sfx('confirm');
      this.setMsg('Hero ends the turn.');
      await wait(260);
      await this.resolveRoundEnd();
      return;
    }

    if (id === 'attack') {
      sfx('confirm');
      this.setMsg(BATTLE_TEXT.attack);
      await this.playHeroAnim('attack', 560, async () => {
        await this.damageEnemy(heroAttackDamage(this.hero), true);
      });
      if (!(await this.afterHeroAction())) return;
      await this.resolveRoundEnd();
      return;
    }

    if (id === 'spark') {
      this.hero.pp = Math.max(0, this.hero.pp - 3);
      this.syncHud();
      sfx('confirm');
      this.setMsg(BATTLE_TEXT.spark);
      this.effects.push({ type: 'cast', t0: performance.now(), ms: 520 });
      await this.playHeroAnim('cast', 520, async () => {
        this.effects.push({ type: 'spark', t0: performance.now(), ms: 560 });
        sfx('heal');
        await this.damageEnemy(sparkDamage(this.hero), false);
      });
      if (!(await this.afterHeroAction())) return;
      await this.resolveRoundEnd();
      return;
    }

    if (id === 'listen') {
      sfx('confirm');
      this.setMsg('Hero listens…');
      this.effects.push({ type: 'cast', t0: performance.now(), ms: 480 });
      await this.playHeroAnim('cast', 480);
      this.setMsg(BATTLE_TEXT.listen);
      await wait(1400);
      if (!(await this.afterHeroAction())) return;
      await this.resolveRoundEnd();
      return;
    }

    if (id === 'defend') {
      sfx('confirm');
      this.heroDefending = true;
      this.setMsg(BATTLE_TEXT.defend);
      this.effects.push({ type: 'guard', t0: performance.now(), ms: 600 });
      await this.playHeroAnim('defend', 460);
      await this.resolveRoundEnd();
      return;
    }

    if (id === 'herb') {
      removeItem(this.state, 'healing-herb', 1);
      const healed = Math.min(20, this.hero.maxHp - this.hero.hp);
      this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + healed);
      this.syncHud();
      sfx('heal');
      this.setMsg(BATTLE_TEXT.herb.replace('%HP', String(healed)));
      this.effects.push({ type: 'heal', t0: performance.now(), ms: 650 });
      this.addPopup(`+${healed}`, 'hero', '#9fe6a0');
      await wait(700);
      if (!(await this.afterHeroAction())) return;
      await this.resolveRoundEnd();
    }
  }

  async afterHeroAction() {
    if (this.enemy.hp <= 0 && !this.enemyDead) {
      await this.handleVictory();
      return false;
    }
    return true;
  }

  async resolveRoundEnd() {
    // Companion follows her own simple order: strike the Husk.
    if (!this.enemyDead && this.enemy.hp > 0 && this.companion.hp > 0) {
      this.setMsg(`${this.companion.name} attacks!`);
      await this.playCompAnim('attack', 480, async () => {
        await this.damageEnemy(companionAttackDamage(this.companion), true);
      });
      if (this.enemy.hp <= 0 && !this.enemyDead) {
        await this.handleVictory();
        return;
      }
    }
    if (!this.enemyDead && this.enemy.hp > 0) {
      await this.enemyTurn();
      if (this.hero.hp <= 0) {
        await this.handleDefeat();
        return;
      }
    }
    this.beginCommandTurn();
  }

  async enemyTurn() {
    const target = this.pickTarget();
    sfx('hit');
    this.setMsg('Hollow Husk attacks!');
    await this.playHuskAnim('attack', 620, async () => {
      const def = target === 'hero' ? this.hero.def : this.companion.def;
      let dmg = huskDamage(this.enemy, def);
      if (target === 'hero' && this.heroDefending) dmg = Math.max(1, Math.round(dmg / 2));
      if (target === 'hero') {
        this.hero.hp = Math.max(0, this.hero.hp - dmg);
        this.heroFlash = performance.now();
        this.setHeroAnim('hurt', 320);
        this.addPopup(`-${dmg}`, 'hero', '#ff8f7a');
      } else {
        this.companion.hp = Math.max(0, this.companion.hp - dmg);
        this.compFlash = performance.now();
        this.setCompAnim('hurt', 340);
        this.addPopup(`-${dmg}`, 'companion', '#ff8f7a');
      }
      this.shakeScreen(240, 7);
      this.syncHud();
      await wait(260);
    });
    if (this.companion.hp <= 0 && target === 'companion') {
      this.setMsg(BATTLE_TEXT.compDown);
      await wait(650);
    }
  }

  pickTarget() {
    if (this.companion.hp <= 0) return 'hero';
    if (this.hero.hp <= 0) return 'companion';
    return Math.random() < 0.6 ? 'hero' : 'companion';
  }

  async damageEnemy(amount, physical) {
    const dmg = Math.max(1, Math.round(amount));
    this.enemy.hp = Math.max(0, this.enemy.hp - dmg);
    this.huskFlash = performance.now();
    this.addPopup(`-${dmg}`, 'enemy', '#ffe08a');
    this.shakeScreen(physical ? 220 : 300, physical ? 8 : 10);
    sfx('hit');
    this.syncHud();
    if (this.enemy.hp > 0) {
      this.setHuskAnim('hurt', 300);
      await wait(300);
    } else {
      await wait(180);
    }
  }

  addPopup(text, anchor, color) {
    this.popups.push({ text, anchor, color, t0: performance.now(), ms: 900 });
    if (this.popups.length > 6) this.popups.shift();
  }

  shakeScreen(ms, power) {
    if (!this.game.settings.screenShake) return;
    this.shake = { t0: performance.now(), ms, power };
  }

  // ---------- Canvas animation state ----------

  playHeroAnim(mode, ms, mid = null) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      this.heroAnim = { mode, t0, duration: ms };
      const finish = () => {
        if (this.heroAnim.mode === mode) this.heroAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
        resolve();
      };
      if (mid) {
        window.setTimeout(async () => {
          if (!this.active) return resolve();
          await mid();
          const rest = Math.max(0, ms * 0.45 - (performance.now() - (t0 + ms * 0.55)));
          window.setTimeout(finish, rest);
        }, ms * 0.55);
      } else {
        window.setTimeout(finish, ms);
      }
    });
  }

  playCompAnim(mode, ms, mid = null) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      this.compAnim = { mode, t0, duration: ms };
      const finish = () => {
        if (this.compAnim.mode === mode) this.compAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
        resolve();
      };
      if (mid) {
        window.setTimeout(async () => {
          if (!this.active) return resolve();
          await mid();
          const rest = Math.max(0, ms * 0.45 - (performance.now() - (t0 + ms * 0.55)));
          window.setTimeout(finish, rest);
        }, ms * 0.55);
      } else {
        window.setTimeout(finish, ms);
      }
    });
  }

  playHuskAnim(mode, ms, mid = null) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      this.huskAnim = { mode, t0, duration: ms };
      const finish = () => {
        if (this.huskAnim.mode === mode) this.huskAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
        resolve();
      };
      if (mid) {
        window.setTimeout(async () => {
          if (!this.active) return resolve();
          await mid();
          const rest = Math.max(0, ms * 0.45 - (performance.now() - (t0 + ms * 0.55)));
          window.setTimeout(finish, rest);
        }, ms * 0.55);
      } else {
        window.setTimeout(finish, ms);
      }
    });
  }

  setHuskAnim(mode, ms) {
    this.huskAnim = { mode, t0: performance.now(), duration: ms };
    if (mode !== 'death') {
      window.setTimeout(() => {
        if (this.active && this.huskAnim.mode === mode) this.huskAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
      }, ms);
    }
  }

  setHeroAnim(mode, ms) {
    this.heroAnim = { mode, t0: performance.now(), duration: ms };
    if (ms > 0) {
      window.setTimeout(() => {
        if (this.active && this.heroAnim.mode === mode) this.heroAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
      }, ms);
    }
  }

  setCompAnim(mode, ms) {
    this.compAnim = { mode, t0: performance.now(), duration: ms };
    if (ms > 0) {
      window.setTimeout(() => {
        if (this.active && this.compAnim.mode === mode) this.compAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
      }, ms);
    }
  }

  // ---------- Win / lose ----------

  grantExp(unit, exp, isHero, name) {
    unit.exp += exp;
    const gained = [];
    while (unit.exp >= unit.level * EXP_BASE) {
      unit.exp -= unit.level * EXP_BASE;
      unit.level += 1;
      if (isHero) {
        unit.maxHp += 12;
        unit.hp = unit.maxHp;
        unit.maxPp += 4;
        unit.pp = unit.maxPp;
        unit.atk += 2;
        unit.def += 1;
        unit.spd += 1;
      } else {
        unit.maxHp += 8;
        unit.hp = unit.maxHp;
        unit.maxPp += 2;
        unit.pp = unit.maxPp;
        unit.atk += 2;
        unit.def += 1;
        unit.spd += 1;
      }
      gained.push(`${name} reached Lv ${unit.level}!`);
    }
    return gained;
  }

  async handleVictory() {
    this.enemyDead = true;
    this.enemy.hp = 0;
    this.syncHud();
    this.setMsg(BATTLE_TEXT.defeated);
    await new Promise((resolve) => {
      this.huskAnim = { mode: 'death', t0: performance.now(), duration: 760 };
      window.setTimeout(resolve, 780);
    });
    if (!this.active) return;
    this.compAnim = { mode: 'victory', t0: performance.now(), duration: 0 };
    this.heroAnim = { mode: 'victory', t0: performance.now(), duration: 0 };
    sfx('confirm');
    this.setMsg(BATTLE_TEXT.victory);
    this.levelMessages = [];
    const exp = this.enemy.exp || ENEMY.exp;
    this.levelMessages.push(...this.grantExp(this.hero, exp, true, 'Hero'));
    this.levelMessages.push(...this.grantExp(this.companion, exp, false, this.companion.name));
    this.syncHud();
    await wait(1200);
    if (!this.active) return;
    for (const msg of this.levelMessages) {
      this.setMsg(msg);
      sfx('levelup');
      this.effects.push({ type: 'heal', t0: performance.now(), ms: 700 });
      await wait(1250);
      if (!this.active) return;
    }
    addItem(this.state, this.enemy.drop || 'dry-husk', 1);
    this.state.flags.husk_first_battle_done = true;
    sfx('item');
    this.setMsg('Dry Husk was added to Items.');
    await wait(1000);
    if (!this.active) return;
    this.continueOutcome = 'win';
    this.goContinue('Victory!');
  }

  async handleDefeat() {
    sfx('cancel');
    this.setMsg(BATTLE_TEXT.heroDown);
    this.heroAnim = { mode: 'death', t0: performance.now(), duration: 900 };
    await wait(900);
    if (!this.active) return;
    this.continueOutcome = 'lose';
    this.goContinue('The Hollow Husk drifts back into the grass.');
  }

  goContinue(message) {
    this.phase = 'continue';
    this.busy = false;
    this.sel = 0;
    this.setMsg(message);
    this.renderCmds();
  }

  finishBattle(outcome) {
    if (this.ending) return;
    this.ending = true;
    this.stop();
    this.game.endBattle(outcome);
  }

  // ---------- Update ----------

  update() {
    if (!this.active) return;
    const now = performance.now();

    // Trim transient effects.
    this.popups = this.popups.filter((p) => now - p.t0 < p.ms);
    this.effects = this.effects.filter((e) => now - e.t0 < e.ms);
    if (this.shake && now - this.shake.t0 >= this.shake.ms) this.shake = null;
    this.updateTimer(now);

    if (this.busy) return;
    const input = this.input;
    const items = this.currentItems();
    const count = items.length;

    if (this.phase === 'command' || this.phase === 'continue') {
      if (input.pressed('left') || input.pressed('up')) {
        this.sel = (this.sel + count - 1) % count;
        this.renderCmds();
      } else if (input.pressed('right') || input.pressed('down')) {
        this.sel = (this.sel + 1) % count;
        this.renderCmds();
      } else if (input.pressed('confirm')) {
        this.confirmSelection();
      }
    } else if (this.phase === 'seed' || this.phase === 'item') {
      if (input.pressed('up')) {
        this.subSel = (this.subSel + count - 1) % count;
        this.renderCmds();
      } else if (input.pressed('down')) {
        this.subSel = (this.subSel + 1) % count;
        this.renderCmds();
      } else if (input.pressed('confirm')) {
        this.confirmSelection();
      } else if (input.pressed('cancel')) {
        this.cancelSelection();
      }
    }
  }

  // ---------- Canvas render ----------

  layout(w, h) {
    const mobile = w < 640;
    // DRAFT FIX GATE: diagonal battle layout. Monster upper-left, Miri (front row)
    // centre, hero (back row, back view) lower-right, all on one diagonal line.
    if (mobile) {
      return {
        enemy: { x: w * 0.26, y: Math.min(h * 0.40, h - 360), size: Math.min(150, w * 0.40) },
        comp: { x: w * 0.52, y: Math.min(h * 0.53, h - 270), size: Math.min(118, w * 0.31) },
        hero: { x: w * 0.68, y: Math.min(h * 0.65, h - 196), size: Math.min(150, w * 0.40) },
      };
    }
    return {
      enemy: { x: w * 0.27, y: h * 0.42, size: Math.min(230, w * 0.19) },
      comp: { x: w * 0.58, y: h * 0.62, size: Math.min(170, w * 0.135) },
      hero: { x: w * 0.72, y: h * 0.76, size: Math.min(210, w * 0.165) },
    };
  }

  render(ctx, w, h) {
    const now = performance.now();
    ctx.save();
    if (this.shake) {
      const p = 1 - (now - this.shake.t0) / this.shake.ms;
      const amp = this.shake.power * Math.max(0, p);
      ctx.translate((Math.random() - 0.5) * amp * 2, (Math.random() - 0.5) * amp);
    }
    ctx.fillStyle = '#0b0f12';
    ctx.fillRect(-20, -20, w + 40, h + 40);

    // DRAFT LOP Standard: detailed ruin arena backdrop (cover-fit crop keeps the
    // staging zones readable on portrait screens). Falls back to the forest edge.
    const bg = images.battleArena || images.battleBackdrop || images.encampment;
    if (bg) {
      const aspect = w / h;
      const bgAspect = bg.width / bg.height;
      let sx = 0;
      let sy = 0;
      let sw = bg.width;
      let sh = bg.height;
      if (aspect > bgAspect) {
        sw = bg.width;
        sh = sw / aspect;
        sy = (bg.height - sh) * 0.5;
      } else {
        sh = bg.height;
        sw = sh * aspect;
        sx = (bg.width - sw) * 0.5;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(bg, sx, sy, sw, sh, 0, 0, w, h);
    }

    // Light mood gradient so the DOM boxes and sprites read clearly without
    // hiding the dawn clearing.
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(7, 10, 14, 0.62)');
    grad.addColorStop(0.28, 'rgba(10, 14, 16, 0.1)');
    grad.addColorStop(0.72, 'rgba(10, 12, 10, 0.04)');
    grad.addColorStop(1, 'rgba(7, 9, 12, 0.8)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const L = this.layout(w, h);
    ctx.imageSmoothingEnabled = false;

    this.drawShadows(ctx, L);
    this.drawHusk(ctx, L, now);
    this.drawCompanion(ctx, L, now);
    this.drawHero(ctx, L, now);
    this.drawEffects(ctx, L, now);
    this.drawPopups(ctx, L, now);
    ctx.restore();
  }

  drawShadows(ctx, L) {
    const shadow = (x, y, rx) => {
      ctx.fillStyle = 'rgba(5, 5, 9, 0.5)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, rx * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    // DRAFT FIX GATE: no shadow is left behind after the monster dies, and every
    // contact shadow sits directly under the sprite's feet.
    if (!this.enemyDead) shadow(L.enemy.x, L.enemy.y + L.enemy.size * 0.05, L.enemy.size * 0.3);
    if (this.companion.hp > 0) shadow(L.comp.x, L.comp.y + L.comp.size * 0.05, L.comp.size * 0.3);
    if (this.hero.hp > 0) shadow(L.hero.x, L.hero.y + L.hero.size * 0.05, L.hero.size * 0.28);
  }

  drawHusk(ctx, L, now) {
    const img = images.huskBattle;
    if (!img) return;
    const { x, y, size } = L.enemy;
    let row = 0;
    let col = 0;
    let dx = 0;
    let dy = 0;
    let alpha = 1;
    let scale = 1;
    const a = this.huskAnim;
    if (a.mode === 'idle') {
      col = SHEET_SEQ[Math.floor((now - a.t0) / 180) % SHEET_SEQ.length];
    } else if (a.mode === 'attack') {
      const p = clamp((now - a.t0) / a.duration, 0, 1);
      row = 1;
      col = Math.min(3, Math.floor(p * 4));
      const lunge = Math.sin(p * Math.PI);
      dx = lunge * size * 0.46;
      dy = lunge * size * 0.1;
    } else if (a.mode === 'hurt') {
      row = 2;
      col = Math.floor((now - a.t0) / 70) % 2;
      dx = Math.sin((now - a.t0) / 22) * 4;
    } else if (a.mode === 'death') {
      const p = clamp((now - a.t0) / a.duration, 0, 1);
      row = 2;
      col = Math.min(3, Math.floor(p * 4));
      alpha = 1 - p * 0.95;
      scale = 1 - p * 0.18;
      dy = p * size * 0.08;
    }
    const w = size * scale;
    const hh = size * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    const draw = (extraAlpha = 1) => {
      ctx.globalAlpha = alpha * extraAlpha;
      drawCell(ctx, img, col, row, 64, 64, x - w / 2 + dx, y - hh + hh * 0.06 + dy, w, hh, false);
    };
    draw(1);
    if (now - this.huskFlash < 110) {
      ctx.globalCompositeOperation = 'lighter';
      draw(0.45);
    }
    ctx.restore();
  }

  drawHero(ctx, L, now) {
    // Bright chibi hero battle sheet (Navi approved 06:36 UTC): 256x320,
    // 4x5 grid of 64x64, feet baseline y=60. Back view (teammate slot) faces
    // the enemy upper-left; no horizontal flip so the staff slash leads left.
    // Row 0 idle sway, row 1 attack (windup/lunge/slash/recover),
    // row 2 cast glow, row 3 hurt x2 + defend x2, row 4 victory x2 + death x2.
    const img = images.heroBattle;
    if (!img) return;
    const { x, y, size } = L.hero;
    let row = 0;
    let col = 0;
    let dx = 0;
    let dy = 0;
    let alpha = 1;
    const a = this.heroAnim;
    if (a.mode === 'idle') {
      const seq = [0, 1, 2, 1];
      row = 0;
      col = seq[Math.floor((now - a.t0) / 200) % seq.length];
    } else if (a.mode === 'attack') {
      const p = clamp((now - a.t0) / a.duration, 0, 1);
      row = 1;
      col = Math.min(3, Math.floor(p * 4));
      const lunge = Math.sin(p * Math.PI);
      dx = -lunge * size * 0.52;
      dy = -lunge * size * 0.08;
    } else if (a.mode === 'cast') {
      const p = clamp((now - a.t0) / a.duration, 0, 1);
      row = 2;
      col = Math.min(3, Math.floor(p * 4));
      dy = -Math.sin(p * Math.PI) * size * 0.03;
    } else if (a.mode === 'defend') {
      row = 3;
      col = 2 + (Math.floor((now - a.t0) / 140) % 2);
    } else if (a.mode === 'hurt') {
      row = 3;
      col = Math.floor((now - a.t0) / 85) % 2;
      dx = Math.sin((now - a.t0) / 20) * 4;
    } else if (a.mode === 'victory') {
      const p2 = Math.floor((now - a.t0) / 220) % 2;
      row = 4;
      col = p2;
    } else if (a.mode === 'death') {
      const p = clamp((now - a.t0) / (a.duration || 900), 0, 1);
      row = 4;
      col = 2 + Math.min(1, Math.floor(p * 2));
      alpha = 0.35 + 0.65 * (1 - p);
      dy = p * size * 0.05;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    const draw = (extraAlpha = 1) => {
      ctx.globalAlpha = alpha * extraAlpha;
      drawCell(ctx, img, col, row, 64, 64, x - size / 2 + dx, y - size * 0.94 + dy, size, size, false);
    };
    draw(1);
    if (now - this.heroFlash < 110) {
      ctx.globalCompositeOperation = 'lighter';
      draw(0.45);
    }
    ctx.restore();

    // Guard shimmer when defending.
    if (a.mode === 'defend') {
      const p = clamp((now - a.t0) / a.duration, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.65 * (1 - p * 0.4);
      ctx.strokeStyle = '#F5D27A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y - size * 0.45, size * 0.4, size * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawCompanion(ctx, L, now) {
    // Navi's companion battle sheet: 256x192, 4x3 grid of 64x64, baseline y=62.
    // Row 0 idle sway, row 1 attack x2 + cast x2, row 2 hurt, defend, victory x2.
    const img = images.compBattle;
    if (!img) return;
    const { x, y, size } = L.comp;
    let row = 0;
    let col = 0;
    let dx = 0;
    let dy = 0;
    const a = this.compAnim;
    if (a.mode === 'idle') {
      // Ping-pong 1-2-3-2 (cols 0,1,2,1): skips frame 4 so the back-view idle
      // does not pop into the profile turn pose.
      const seq = [0, 1, 2, 1];
      col = seq[Math.floor((now - a.t0) / 200) % seq.length];
    } else if (a.mode === 'attack') {
      const p = clamp((now - a.t0) / a.duration, 0, 1);
      row = 1;
      col = p < 0.5 ? 0 : 1;
      const lunge = Math.sin(p * Math.PI);
      dx = -lunge * size * 1.05;
      dy = -lunge * size * 0.12;
    } else if (a.mode === 'cast') {
      const p = clamp((now - a.t0) / a.duration, 0, 1);
      row = 1;
      col = 2 + (Math.floor(p * 2) % 2);
      dy = -Math.sin(p * Math.PI) * size * 0.04;
    } else if (a.mode === 'hurt') {
      row = 2;
      col = 0;
      dx = Math.sin((now - a.t0) / 22) * 4;
    } else if (a.mode === 'defend') {
      row = 2;
      col = 1;
    } else if (a.mode === 'victory') {
      const p2 = Math.floor((now - a.t0) / 260) % 2;
      row = 2;
      col = 2 + p2;
    }
    ctx.save();
    const draw = (extraAlpha = 1) => {
      ctx.globalAlpha = extraAlpha;
      drawCell(ctx, img, col, row, 64, 64, x - size / 2 + dx, y - size * 0.94 + dy, size, size, false);
    };
    draw(1);
    if (now - this.compFlash < 110) {
      ctx.globalCompositeOperation = 'lighter';
      draw(0.5);
    }
    ctx.restore();

    if (a.mode === 'defend') {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = '#9fe0a0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y - size * 0.45, size * 0.36, size * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawEffects(ctx, L, now) {
    for (const e of this.effects) {
      const p = clamp((now - e.t0) / e.ms, 0, 1);
      const fade = 1 - p;
      if (e.type === 'spark') {
        const cx = L.enemy.x;
        const cy = L.enemy.y - L.enemy.size * 0.45;
        ctx.save();
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, L.enemy.size * 0.9);
        g.addColorStop(0, `rgba(190, 236, 255, ${0.85 * fade})`);
        g.addColorStop(0.45, `rgba(75, 148, 194, ${0.5 * fade})`);
        g.addColorStop(1, 'rgba(75, 148, 194, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, L.enemy.size * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(245, 210, 122, ${0.9 * fade})`;
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI * 2 * i) / 6 + p * 2.4;
          const r1 = L.enemy.size * (0.18 + p * 0.52);
          const r2 = r1 + L.enemy.size * 0.16;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
          ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (e.type === 'cast') {
        const cx = L.hero.x - L.hero.size * 0.15;
        const cy = L.hero.y - L.hero.size * 0.5;
        ctx.save();
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, L.hero.size * 0.75);
        g.addColorStop(0, `rgba(170, 225, 255, ${0.55 * fade})`);
        g.addColorStop(0.5, `rgba(75, 148, 194, ${0.32 * fade})`);
        g.addColorStop(1, 'rgba(75, 148, 194, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, L.hero.size * 0.75, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (e.type === 'heal') {
        const cx = L.hero.x;
        const cy = L.hero.y - L.hero.size * 0.45;
        ctx.save();
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8 + p * 0.8;
          const r = L.hero.size * (0.28 + p * 0.28);
          const sx = cx + Math.cos(ang) * r;
          const sy = cy + Math.sin(ang) * r - p * 26;
          ctx.globalAlpha = fade;
          ctx.fillStyle = i % 2 ? '#9fe6a0' : '#fff3d6';
          ctx.fillRect(Math.round(sx - 2), Math.round(sy - 2), 5, 5);
        }
        ctx.restore();
      } else if (e.type === 'guard') {
        const cx = L.hero.x;
        const cy = L.hero.y - L.hero.size * 0.45;
        ctx.save();
        ctx.globalAlpha = 0.8 * fade;
        ctx.strokeStyle = '#F5D27A';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, L.hero.size * (0.34 + p * 0.2), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  drawPopups(ctx, L, now) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of this.popups) {
      const t = clamp((now - p.t0) / p.ms, 0, 1);
      const anchor = p.anchor === 'enemy' ? L.enemy : p.anchor === 'hero' ? L.hero : L.comp;
      const x = anchor.x;
      const y = anchor.y - anchor.size * 0.95 - t * 38;
      const size = Math.max(22, Math.round((L.hero.size || 160) * 0.15));
      ctx.globalAlpha = 1 - Math.max(0, t - 0.65) / 0.35;
      ctx.font = `800 ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(10, 10, 14, 0.85)';
      ctx.strokeText(p.text, x, y);
      ctx.fillStyle = p.color || '#fff3d6';
      ctx.fillText(p.text, x, y);
    }
    ctx.restore();
  }
}
