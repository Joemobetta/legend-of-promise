// First battle: Hero + companion "Miri" (placeholder name) vs one Hollow Husk.
// Golden Sun-inspired layout: enemy upper-left, party lower-right, party status
// top-left, enemy box top-right, command bar at the bottom. Sprites animate from
// Navi's outlined 64px battle sheets over the clean forest-edge backdrop.
//
// DRAFT PASS 9: all battle rules (turn order, damage, crits, PP, items, defend,
// run, timer, win/lose, event timeline) come from the ONE combat engine
// (../combat-engine.js). This scene only renders the engine events and feeds clicks.
import { ENEMY, EXP_BASE, ITEMS, STORY_ENEMIES, addItem, itemQty, removeItem } from '../data.js';
import { images, drawCell } from '../art.js';
import { sfx } from '../audio.js';
import { clamp } from '../engine/gfx.js';
import { drawGoldenArena } from '../golden-arena.js';
import { createBattle, chooseCommand, openSubmenu, closeSubmenu, tick, timerHud, findUnit } from '../combat-engine.js';

const SHEET_SEQ = [0, 1, 2, 3, 2, 1];
const HERO_ID = 'hero';
const MIRI_ID = 'miri';
const HUSK_ID = 'hollow-husk';
const BATTLE_TEXT = {
  encounter: 'A Hollow Husk rattles out of the dry grass!',
  listen: 'It sounds like a promise nobody came back for.',
  defeated: 'The Hollow Husk crumbles into dry husks.',
  victory: 'The grass settles. +6 EXP',
  spark: 'Seed Spark!',
  defend: 'Hero guards.',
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

export class BattleScene {
  constructor(game, opts = {}) {
    this.game = game;
    this.ui = game.ui;
    this.input = game.input;
    this.active = false;
    this.busy = true;
    this.ending = false;
    this.phase = 'intro'; // intro | command | seed | item | continue | anim
    // DRAFT pass 19 (F4/F14/F37): any story enemy from STORY_ENEMIES (default: the first Hollow Husk).
    this.battleOpts = opts || {};
    this.enemyDef = STORY_ENEMIES[this.battleOpts.enemyId] || STORY_ENEMIES['hollow-husk'];
    this.enemyId = this.enemyDef.id || 'hollow-husk';
    this.encounterFlag = this.battleOpts.flag || (this.enemyId === 'hollow-husk' ? 'husk_first_battle_done' : '');
    this.winFlag = this.battleOpts.winFlag || null;
    this.stay = !!this.battleOpts.stay;
    this.enemy = { ...this.enemyDef };
    this.sel = 0;
    this.subSel = 0;
    this.enemyDead = false;
    this.levelMessages = [];
    this.continueOutcome = 'win';
    this.engine = null;
    this.heroAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
    this.huskAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
    this.compAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
    this.heroFlash = 0;
    this.compFlash = 0;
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

  get heroUnit() {
    return this.engine ? findUnit(this.engine, HERO_ID) : null;
  }

  get miriUnit() {
    return this.engine ? findUnit(this.engine, MIRI_ID) : null;
  }

  // Build the engine battle from the live story state (the engine owns every rule).
  buildEngineBattle() {
    const seed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
    return createBattle({
      mode: 'story',
      seed,
      runChance: 1, // story RUN always escapes
      shieldChance: 0, // no Tame row in story battles
      intro: this.introText,
      items: [{ id: 'healing-herb', name: 'Healing Herb', heal: 40, count: itemQty(this.state, 'healing-herb') }],
      heroes: [
        {
          id: HERO_ID,
          name: 'Hero',
          hp: this.hero.hp,
          maxHp: this.hero.maxHp,
          pp: this.hero.pp,
          maxPp: this.hero.maxPp,
          atk: this.hero.atk,
          def: this.hero.def,
          agi: this.hero.spd,
          level: this.hero.level,
          mult: 1,
          skills: [
            { id: 'listen', name: 'LISTEN', pp: 0, info: BATTLE_TEXT.listen },
            { id: 'seed-spark', name: 'Seed Spark', pp: 3, mult: 1.05 },
          ],
        },
        {
          id: MIRI_ID,
          name: this.companion.name || 'Miri',
          hp: this.companion.hp,
          maxHp: this.companion.maxHp,
          pp: this.companion.pp,
          maxPp: this.companion.maxPp,
          atk: this.companion.atk,
          def: this.companion.def,
          agi: this.companion.spd,
          level: this.companion.level,
          mult: 0.65,
          auto: true, // Miri acts on her own order: ATTACK the Husk
        },
      ],
      enemies: [
        {
          id: this.enemyId,
          name: this.enemy.name,
          hp: this.enemy.hp,
          maxHp: this.enemy.maxHp || ENEMY.hp,
          atk: this.enemy.atk,
          def: this.enemy.def,
          agi: this.enemy.spd,
          level: this.enemy.level,
          exp: this.enemy.exp || ENEMY.exp,
          mult: this.enemy.mult ?? 1.15,
          skills: (this.enemy.skills || []).map((s) => ({ ...s, pp: s.pp || 0 })),
        },
      ],
    });
  }

  start() {
    this.active = true;
    this.ending = false;
    this.phase = 'intro';
    this.busy = true;
    this.enemyDead = false;
    this.timerLast = '';
    this.enemy = { ...this.enemyDef };
    this.introText = this.enemyId === 'hollow-husk' ? BATTLE_TEXT.encounter : `${this.enemy.name} appears!`;
    this.levelMessages = [];
    this.popups = [];
    this.effects = [];
    this.shake = null;
    this.heroAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
    this.huskAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
    this.compAnim = { mode: 'idle', t0: performance.now(), duration: 0 };
    this.engine = this.buildEngineBattle();
    if (this.ui.battle.round) this.ui.battle.round.textContent = 'ROUND 1';
    this.ui.showBattle();
    this.ui.battle.cmds.addEventListener('click', this.onCmdClick);
    this.ui.battle.cmds.innerHTML = '';
    this.ui.battle.result.hidden = true;
    this.ui.battle.bottom.hidden = false;
    this.syncHud();
    this.setMsg(this.introText);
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
        { id: 'endturn', label: 'END TURN', sub: 'Pass without acting' },
        { id: 'back', label: 'BACK', sub: 'Return to commands' },
      ];
    }
    if (this.phase === 'item') {
      const herbs = itemQty(this.state, 'healing-herb');
      const list = [];
      if (herbs > 0) list.push({ id: 'herb', label: `HEALING HERB ×${herbs}`, sub: 'Restores 40 HP' });
      list.push({ id: 'endturn', label: 'END TURN', sub: 'Pass without acting' });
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

  updateTimer() {
    const el = this.ui.battle.timer;
    if (!el) return;
    if (this.ui.battle.round) this.ui.battle.round.textContent = `ROUND ${this.engine ? this.engine.round : 1}`;
    if (this.phase !== 'command' || this.busy) {
      if (this.phase === 'intro') el.textContent = 'GET READY';
      else if (this.phase === 'seed' || this.phase === 'item') el.textContent = 'PAUSED';
      else if (this.phase === 'continue') el.textContent = 'END';
      else if (this.phase === 'anim') el.textContent = 'WAIT';
      return;
    }
    if (!this.engine) return;
    const hud = timerHud(this.engine);
    const text = hud.paused ? 'PAUSED' : hud.label;
    if (text !== this.timerLast) {
      this.timerLast = text;
      el.textContent = text;
      el.classList.toggle('is-low', !hud.paused && hud.seconds <= 10);
    }
  }

  beginCommandTurn() {
    this.busy = false;
    this.phase = 'command';
    this.sel = 0;
    this.timerLast = '';
    this.renderCmds();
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
        this.closeSubmenu();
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
      this.closeSubmenu();
    }
  }

  closeSubmenu() {
    closeSubmenu(this.engine);
    this.phase = 'command';
    this.sel = 0;
    this.timerLast = '';
    this.renderCmds();
  }

  chooseCommand(id) {
    if (this.busy) return;
    if (id === 'seed' || id === 'item') {
      openSubmenu(this.engine, id === 'seed' ? 'SKILL' : 'ITEM');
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

  // ---------- Action scripts (engine commands + event timeline playback) ----------

  async runAction(id) {
    if (this.busy) return;
    this.busy = true;
    this.phase = 'anim';
    this.renderCmds();

    if (id === 'run') {
      sfx('confirm');
      chooseCommand(this.engine, { command: 'RUN' });
      if (this.engine.phase === 'fled') {
        this.setMsg(BATTLE_TEXT.run);
        await wait(750);
        if (this.active) this.finishBattle('run');
        return;
      }
      await this.playOutcome();
      return;
    }

    const actions = {
      endturn: { command: 'END_TURN' },
      attack: { command: 'ATTACK', targetId: this.enemyId },
      spark: { command: 'SKILL', skillId: 'seed-spark', targetId: this.enemyId },
      listen: { command: 'SKILL', skillId: 'listen', targetId: this.enemyId },
      defend: { command: 'DEFEND' },
      herb: { command: 'ITEM', itemId: 'healing-herb', targetId: HERO_ID },
    };
    const action = actions[id];
    if (!action) return;
    if (id === 'herb') removeItem(this.state, 'healing-herb', 1);
    // The engine advances through auto-pilot Miri and resolves the whole round.
    chooseCommand(this.engine, action);
    await this.playOutcome();
  }

  async playOutcome() {
    const s = this.engine;
    if (!s) return;
    const events = Array.isArray(s.events) ? s.events : [];
    await this.playTimeline(events);
    if (!this.active) return;
    // The engine is the source of truth for HP and PP.
    const hu = this.heroUnit;
    const mu = this.miriUnit;
    if (hu) {
      this.hero.hp = Math.max(0, Math.round(hu.hp));
      this.hero.pp = Math.max(0, Math.round(hu.pp));
    }
    if (mu) {
      this.companion.hp = Math.max(0, Math.round(mu.hp));
      this.companion.pp = Math.max(0, Math.round(mu.pp));
    }
    this.syncHud();
    if (s.phase === 'victory') {
      await this.handleVictory();
      return;
    }
    if (s.phase === 'defeat' || this.hero.hp <= 0) {
      await this.handleDefeat();
      return;
    }
    if (s.phase === 'fled') {
      this.setMsg(BATTLE_TEXT.run);
      await wait(500);
      if (this.active) this.finishBattle('run');
      return;
    }
    this.beginCommandTurn();
  }

  actorOf(id) {
    if (!id) return null;
    if (id === HERO_ID) return { kind: 'hero', unit: this.heroUnit };
    if (id === MIRI_ID) return { kind: 'comp', unit: this.miriUnit };
    if (id === this.enemyId) return { kind: 'enemy', unit: this.engine ? this.engine.enemies[0] : null };
    return null;
  }

  async playTimeline(events) {
    for (const e of events) {
      if (!this.active) return;
      if (!e || e.type === 'log' || e.anim === 'victory' || e.anim === 'capture' || e.anim === 'shield' || e.anim === 'hurt') continue;
      const actor = this.actorOf(e.actorId);
      const target = this.actorOf(e.targetId);

      if (e.anim === 'death') {
        // Enemy death plays here; hero death plays in handleDefeat; Miri just calls out.
        if (actor && actor.kind === 'enemy') {
          this.enemyDead = true;
          this.enemy.hp = 0;
          this.syncHud();
          this.setMsg(BATTLE_TEXT.defeated);
          this.huskAnim = { mode: 'death', t0: performance.now(), duration: 760 };
          await wait(780);
        } else if (actor && actor.kind === 'comp') {
          this.setMsg(BATTLE_TEXT.compDown);
          await wait(650);
        }
        continue;
      }
      if (e.anim === 'run') {
        if (e.text) this.setMsg(e.text);
        await wait(120);
        continue;
      }
      if (!actor) continue;
      if (e.anim === 'idle') {
        if (e.text) this.setMsg(e.text);
        await wait(260);
        continue;
      }
      if (e.anim === 'defend') {
        sfx('confirm');
        this.setMsg(e.text || BATTLE_TEXT.defend);
        this.effects.push({ type: 'guard', t0: performance.now(), ms: 600 });
        if (actor.kind === 'hero') await this.playAnim('hero', 'defend', 460);
        else if (actor.kind === 'comp') await this.playAnim('comp', 'defend', 460);
        continue;
      }
      if (e.anim !== 'lunge' && e.anim !== 'cast') continue;

      const isCast = e.anim === 'cast';
      const spark = isCast && actor.kind === 'hero' && e.skillId === 'seed-spark';

      // LISTEN: 0 PP info skill — listen beat, then the line.
      if (e.info) {
        sfx('confirm');
        this.setMsg('Hero listens…');
        this.effects.push({ type: 'cast', t0: performance.now(), ms: 480 });
        if (actor.kind === 'hero') await this.playAnim('hero', 'cast', 480);
        else if (actor.kind === 'comp') await this.playAnim('comp', 'cast', 480);
        else await this.playAnim('enemy', 'cast', 480);
        if (!this.active) return;
        this.setMsg(e.text || BATTLE_TEXT.listen);
        await wait(1400);
        continue;
      }

      const ms = isCast ? 520 : actor.kind === 'enemy' ? 620 : actor.kind === 'comp' ? 480 : 560;
      if (spark) {
        sfx('confirm');
        this.setMsg(BATTLE_TEXT.spark);
        this.effects.push({ type: 'cast', t0: performance.now(), ms: 520 });
      } else if (e.label) {
        if (actor.kind === 'hero') sfx('confirm');
        this.setMsg(e.label);
      }

      const mid = async () => {
        if (!this.active) return;
        if (e.heal != null && e.itemId) {
          // Healing item: green sparkle + the real HP restored, no attack pose.
          const gained = Math.min(this.hero.maxHp, this.hero.hp + Math.round(e.heal)) - this.hero.hp;
          this.hero.hp += gained;
          this.syncHud();
          sfx('heal');
          this.setMsg(BATTLE_TEXT.herb.replace('%HP', String(gained)));
          this.effects.push({ type: 'heal', t0: performance.now(), ms: 650 });
          this.addPopup(`+${gained}`, 'hero', '#9fe6a0');
          await wait(700);
          return;
        }
        if (e.damage != null && target) {
          const dmg = Math.max(0, Math.round(e.damage));
          if (spark) {
            this.effects.push({ type: 'spark', t0: performance.now(), ms: 560 });
            sfx('heal');
          }
          if (target.kind === 'enemy') {
            this.enemy.hp = Math.max(0, this.enemy.hp - dmg);
            this.huskFlash = performance.now();
            this.addPopup(`-${dmg}`, 'enemy', '#ffe08a');
            this.shakeScreen(isCast ? 300 : 220, isCast ? 10 : 8);
            sfx('hit');
            this.syncHud();
            if (e.text) this.setMsg(e.text);
            if (this.enemy.hp > 0) {
              this.setHuskAnim('hurt', 300);
              await wait(300);
            } else {
              await wait(180);
            }
          } else if (target.kind === 'hero') {
            this.hero.hp = Math.max(0, this.hero.hp - dmg);
            this.heroFlash = performance.now();
            this.setHeroAnim('hurt', 320);
            this.addPopup(`-${dmg}`, 'hero', '#ff8f7a');
            this.shakeScreen(240, 7);
            sfx('hit');
            this.syncHud();
            if (e.text) this.setMsg(e.text);
            await wait(260);
          } else {
            this.companion.hp = Math.max(0, this.companion.hp - dmg);
            this.compFlash = performance.now();
            this.setCompAnim('hurt', 340);
            this.addPopup(`-${dmg}`, 'companion', '#ff8f7a');
            this.shakeScreen(240, 7);
            sfx('hit');
            this.syncHud();
            if (e.text) this.setMsg(e.text);
            await wait(260);
          }
          return;
        }
        if (e.heal != null) {
          const tgt = target || actor;
          const heal = Math.max(0, Math.round(e.heal));
          if (tgt.kind === 'hero') {
            this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + heal);
            this.syncHud();
          }
          sfx('heal');
          if (e.text) this.setMsg(e.text);
          this.effects.push({ type: 'heal', t0: performance.now(), ms: 650 });
          this.addPopup(`+${heal}`, tgt.kind === 'hero' ? 'hero' : 'companion', '#9fe6a0');
          await wait(700);
        }
      };

      const kind = actor.kind === 'hero' ? 'hero' : actor.kind === 'comp' ? 'comp' : 'enemy';
      await this.playAnim(kind, isCast ? 'cast' : 'attack', ms, mid);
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

  playAnim(kind, mode, ms, mid = null) {
    const key = kind === 'hero' ? 'heroAnim' : kind === 'comp' ? 'compAnim' : 'huskAnim';
    return new Promise((resolve) => {
      const t0 = performance.now();
      this[key] = { mode, t0, duration: ms };
      const finish = () => {
        if (this[key].mode === mode) this[key] = { mode: 'idle', t0: performance.now(), duration: 0 };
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
    // The engine already played the Husk death event in the round timeline.
    this.enemyDead = true;
    this.enemy.hp = 0;
    this.syncHud();
    if (!this.active) return;
    this.compAnim = { mode: 'victory', t0: performance.now(), duration: 0 };
    this.heroAnim = { mode: 'victory', t0: performance.now(), duration: 0 };
    sfx('confirm');
    this.levelMessages = [];
    const rewardExp = this.engine && this.engine.rewards ? this.engine.rewards.exp : 0;
    const exp = Number.isFinite(rewardExp) ? rewardExp : this.enemy.exp || ENEMY.exp;
    this.setMsg(`Victory! +${exp} EXP`);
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
    const drop = this.enemy.drop || 'dry-husk';
    addItem(this.state, drop, this.enemy.dropQty || 1);
    if (this.encounterFlag) this.state.flags[this.encounterFlag] = true;
    if (this.winFlag) this.state.flags[this.winFlag] = true;
    sfx('item');
    this.setMsg(`${ITEMS[drop]?.name || drop} added to Items.`);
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
    // DRAFT pass 19 (F35, Smokey rule): the defeat message states the wake-up rule.
    this.goContinue('You wake at the Forest Encampment with half HP. Gear, gold and items are kept (no item loss).');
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

  update(dt = 0.016) {
    if (!this.active) return;
    const now = performance.now();

    // Trim transient effects.
    this.popups = this.popups.filter((p) => now - p.t0 < p.ms);
    this.effects = this.effects.filter((e) => now - e.t0 < e.ms);
    if (this.shake && now - this.shake.t0 >= this.shake.ms) this.shake = null;

    // Turn timer: the engine owns the 30s clock (pauses in submenus, passes on timeout).
    if (!this.busy && this.phase === 'command' && this.engine && this.engine.phase === 'choosing') {
      const roundBefore = this.engine.round;
      tick(this.engine, Math.max(0, Number(dt) || 0) * 1000);
      if (this.engine.round !== roundBefore || this.engine.phase !== 'choosing') {
        this.busy = true;
        this.phase = 'anim';
        this.renderCmds();
        this.playOutcome().catch(() => {});
      }
    }
    this.updateTimer();
    if (this.busy) return;

    const input = this.input;
    const items = this.currentItems();
    const count = items.length;
    if (!count) return;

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
    // DRAFT PASS 3: Golden Sun diagonal formation (Navi combat-engine scales) kept inside
    // the open arena area above the story HUD cards and command bar.
    // Enemy upper-left, Miri second row in front of Hero (backs to player), Hero lower-right.
    return {
      enemy: { x: w * 0.26, y: h * 0.42, size: 64 * 1.55 },
      comp: { x: w * 0.62, y: h * 0.50, size: 64 * 1.15 },
      hero: { x: w * 0.76, y: h * 0.58, size: 64 * 1.55 },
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

    // DRAFT PASS 3 (Navi combat-engine camera): Golden Sun side/diagonal battlefield.
    // Scenery horizon upper, lush ground plane lower; no arch void, no tile grid, no back wall.
    drawGoldenArena(ctx, w, h, now / 1000, images.battleArenaForest);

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

  // DRAFT pass 19: existing enemy art only, picked by the story enemy's sprite key.
  enemySheet() {
    const s = this.enemy.sprite || 'husk';
    if (s === 'slime') return images.gloomSlimeAnim || images.gloomSlime || images.dryHusk || images.huskBattle;
    if (s === 'bat') return images.caveBat || images.dryHusk || images.huskBattle;
    if (s === 'skeleton') return images.boneSentry || images.dryHusk || images.huskBattle;
    if (s === 'wisp') return images.emberWisp || images.dryHusk || images.huskBattle;
    if (s === 'golem') return images.depthGolem || images.dryHusk || images.huskBattle;
    return images.dryHusk || images.huskBattle;
  }

  drawHusk(ctx, L, now) {
    const img = this.enemySheet();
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
    // DRAFT PASS 3: Miri uses the real 64x64 back-view hero sheet (teal/sea palette),
    // 4x5 grid: row 0 idle, 1 attack, 2 cast, 3 hurt/defend, 4 victory/death.
    const img = images.heroLyra || images.heroBattle || images.compBattle;
    if (!img) return;
    const { x, y, size } = L.comp;
    let row = 0;
    let col = 0;
    let dx = 0;
    let dy = 0;
    const a = this.compAnim;
    if (a.mode === 'idle') {
      const seq = [0, 1, 2, 1];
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
    } else if (a.mode === 'hurt') {
      row = 3;
      col = Math.floor((now - a.t0) / 85) % 2;
      dx = Math.sin((now - a.t0) / 22) * 4;
    } else if (a.mode === 'defend') {
      row = 3;
      col = 2 + (Math.floor((now - a.t0) / 140) % 2);
    } else if (a.mode === 'victory') {
      const p2 = Math.floor((now - a.t0) / 260) % 2;
      row = 4;
      col = p2;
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
