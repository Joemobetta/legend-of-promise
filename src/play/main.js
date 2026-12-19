// Legend of Promise — playable slice controller (Solara engine + LOP data/art).
import { Input } from './engine/input.js';
import { saveGame, loadGame as loadSaved, loadSaveRecord, hasSave as hasSavedGame, clearSave } from './engine/save.js';
import { clamp } from './engine/gfx.js';
import {
  WORLD_W,
  WORLD_H,
  MAPS,
  TEXT,
  ITEMS,
  createState,
  normalizeState,
  saveSummary,
  loadSettings,
  saveSettings,
} from './data.js';
import { loadArt } from './art.js';
import { configureAudio, playMusic, unlockAudio, stopAudio, sfx, getMusicDebug } from './audio.js';
import { GameUI } from './ui.js';
import { WorldScene } from './scenes/world.js';
import { BattleScene } from './scenes/battle.js';
import { AdminSystem } from './admin.js';
import { RoomClient } from './room.js';
import { DepthsClient } from './depths-client.js';
import { HomeBaseClient } from './home-base.js';
import { AgentProgramPanel } from './agent-program.js';

export class LegendOfPromiseGame {
  constructor(root) {
    this.root = root;
    this.mode = 'loading';
    this.settings = loadSettings();
    this.state = createState();
    this.ui = null;
    this.world = null;
    this.battle = null;
    this.input = null;
    this.canvas = null;
    this.ctx = null;
    this.fieldView = null;
    this.transitioning = false;
    this.destroyed = false;
    this.last = 0;
    this.raf = 0;
    this.dpr = 1;
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    this.camX = 0;
    this.camY = 0;
    this.camReady = false;
    this.loop = this.loop.bind(this);
    this.resize = this.resize.bind(this);
  }

  async start() {
    this.root.innerHTML = '';
    const loading = document.createElement('div');
    loading.className = 'lop-loading';
    loading.textContent = 'Loading the world…';
    this.root.appendChild(loading);
    try {
      await loadArt();
    } catch (error) {
      loading.textContent = 'Could not load the game art. Reload the page to try again.';
      console.error(error);
      return;
    }
    if (this.destroyed) {
      loading.remove();
      return;
    }
    loading.remove();

    this.input = new Input(window);
    const api = {
      newGame: () => this.newGame(),
      loadGame: () => this.loadGame(),
      hasSave: () => hasSavedGame(),
      getState: () => this.state,
      getSettings: () => this.settings,
      updateSettings: (patch) => this.updateSettings(patch),
      setHood: (hood) => this.setHood(hood),
      saveNow: () => this.saveNow(),
      returnToTitle: () => this.returnToTitle(),
      openDepths: () => this.openDepths(),
      openHomeBase: () => this.openHomeBase(),
      openProgram: (mode) => this.openProgram(mode),
      talk: () => {
        if (this.mode === 'field') this.world.talk();
      },
      isInGame: () => this.mode === 'field' || this.mode === 'battle',
      fastTravel: (tileId) => this.fastTravel(tileId),
      userGesture: () => unlockAudio(),
    };
    this.ui = new GameUI(this.root, api);
    this.ui.mount();
    this.input.bindTouch(this.ui.touchEl);
    this.canvas = this.ui.canvas;
    this.ctx = this.canvas.getContext('2d');
    configureAudio({ music: this.settings.music, sound: this.settings.sound });

    this.onPointerDown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (this.mode === 'field' && this.world) this.world.onPointer(event.clientX, event.clientY);
    };
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('resize', this.resize);
    window.addEventListener('orientationchange', this.resize);
    this.resize();

    this.world = new WorldScene(this);
    this.mode = 'title';
    this.refreshTitle();
    this.admin = new AdminSystem(this);
    this.room = new RoomClient(this);
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.get('admin_console') === '1') this.openProgram('admin');
      else if (q.get('agent') === '1') this.openProgram('agent');
    } catch {
      /* ignore */
    }

    this.debug = {
      game: this,
      admin: this.admin,
      room: this.room,
      music: () => getMusicDebug(),
      state: () => this.state,
      warp: (map, x, y, facing = 'down') => {
        this.state.map = map;
        this.state.x = x;
        this.state.y = y;
        this.state.facing = facing;
        this.camReady = false;
        if (this.mode === 'field') {
          this.world.enter();
          this.ui.updateHud(this.state);
        }
      },
      startBattle: () => {
        if (this.mode !== 'field') return false;
        this.startBattle();
        return true;
      },
      setFlag: (key, value = true) => {
        this.state.flags[key] = value;
        this.ui.updateHud(this.state);
      },
      setHood: (hood) => this.setHood(hood),
      newGame: () => this.newGame(),
      loadGame: () => this.loadGame(),
      returnToTitle: () => this.returnToTitle(),
      depths: () => this.depths || null,
      hasSave: () => hasSavedGame(),
      clearSave: () => clearSave(),
      info: () => ({
        mode: this.mode,
        transitioning: this.transitioning,
        map: this.state.map,
        x: this.state.x,
        y: this.state.y,
        facing: this.state.facing,
        flags: { ...this.state.flags },
        hp: this.state.hp,
        pp: this.state.pp,
        level: this.state.level,
        exp: this.state.exp,
        companion: { ...this.state.companion },
        items: this.state.items.map((i) => ({ ...i })),
        dialogue: this.ui.isDialogueActive(),
        panel: this.ui.panelKind,
      }),
    };
    window.lop = this.debug;

    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('orientationchange', this.resize);
    if (this.canvas) this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    if (this.battle) this.battle.stop();
    this.battle = null;
    if (this.depths) this.depths.close();
    this.depths = null;
    if (this.program) this.program.close();
    this.program = null;
    if (this.room) this.room.destroy();
    if (this.admin) this.admin.destroy();
    if (this.input) this.input.dispose?.();
    if (this.ui) this.ui.destroy();
    if (window.lop === this.debug) delete window.lop;
    stopAudio();
  }

  // ---------- Settings / saving ----------

  updateSettings(patch) {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings);
    configureAudio({ music: this.settings.music, sound: this.settings.sound });
  }

  setHood(hood) {
    const next = hood === 'up' ? 'up' : 'down';
    if (this.state.hood === next) return;
    this.state.hood = next;
    this.ui.updateHud(this.state);
    this.saveNow();
  }

  saveNow() {
    if (this.mode !== 'field') return false;
    try {
      return saveGame(JSON.parse(JSON.stringify(this.state)));
    } catch {
      return false;
    }
  }

  // ---------- Flow ----------

  async newGame() {
    if (this.transitioning) return;
    unlockAudio();
    this.transitioning = true;
    this.ui.closePanel();
    await this.ui.fade(true, 200);
    this.state = createState();
    this.camReady = false;
    this.ui.showField();
    this.world.enter();
    this.ui.updateHud(this.state);
    this.mode = 'field';
    this.renderField();
    await this.ui.fade(false, 260);
    this.transitioning = false;
    this.last = performance.now();
    await this.world.startOpening();
  }

  // One read of the save record feeds both the has-save flag and the Continue summary.
  titleInfo() {
    const record = loadSaveRecord();
    if (!record) return { hasSave: false, summary: null };
    try {
      return { hasSave: true, summary: saveSummary(record.state, record.savedAt) };
    } catch {
      return { hasSave: true, summary: null };
    }
  }

  refreshTitle() {
    const info = this.titleInfo();
    this.ui.showTitle(info.hasSave, info.summary);
  }

  async loadGame() {
    const raw = loadSaved();
    if (!raw) {
      this.ui.openPanel('info', { title: 'LOAD', text: TEXT.loadEmpty });
      return;
    }
    if (this.transitioning) return;
    unlockAudio();
    this.transitioning = true;
    this.ui.closePanel();
    await this.ui.fade(true, 200);
    this.state = normalizeState(raw);
    this.camReady = false;
    this.ui.showField();
    this.world.enter();
    this.ui.updateHud(this.state);
    this.mode = 'field';
    this.renderField();
    await this.ui.fade(false, 260);
    this.transitioning = false;
    this.last = performance.now();
    sfx('confirm');
    this.ui.toast('Journey loaded.');
  }

  openDepths(autoContinue = false) {
    if (this.depths) return;
    if (this.mode !== 'title') return;
    if (this.homeBase) {
      this.homeBase.close();
      this.homeBase = null;
    }
    if (this.program) {
      this.program.close();
      this.program = null;
    }
    this.ui.closePanel();
    this.depths = new DepthsClient(this);
    void this.depths.open(autoContinue);
  }

  closeDepths() {
    if (this.depths) {
      this.depths.close();
      this.depths = null;
    }
    if (this.mode === 'title') this.refreshTitle();
  }

  openHomeBase() {
    if (this.homeBase) return;
    if (this.mode !== 'title') return;
    if (this.depths) {
      this.depths.close();
      this.depths = null;
    }
    if (this.program) {
      this.program.close();
      this.program = null;
    }
    this.ui.closePanel();
    this.homeBase = new HomeBaseClient(this);
    void this.homeBase.open();
  }

  closeHomeBase() {
    if (this.homeBase) {
      this.homeBase.close();
      this.homeBase = null;
    }
    if (this.mode === 'title' && !this.depths) this.refreshTitle();
  }

  openProgram(mode = 'admin') {
    if (this.mode !== 'title') return;
    if (this.homeBase) {
      this.homeBase.close();
      this.homeBase = null;
    }
    if (this.depths) {
      this.depths.close();
      this.depths = null;
    }
    if (this.program) {
      this.program.close();
      this.program = null;
    }
    this.ui.closePanel();
    this.program = new AgentProgramPanel(this, mode);
    void this.program.open();
  }

  closeProgram() {
    if (this.program) {
      this.program.close();
      this.program = null;
    }
    if (this.mode === 'title') this.refreshTitle();
  }

  async returnToTitle() {
    if (this.transitioning) return;
    if (this.mode === 'battle') return;
    if (this.mode === 'field') this.saveNow();
    this.ui.setPrompt(null);
    this.world.promptKey = '';
    this.world.pendingInteract = null;
    this.world.moveTarget = null;
    this.refreshTitle();
    this.mode = 'title';
    this.ui.closePanel();
    sfx('cancel');
  }

  async fastTravel(tileId) {
    if (this.mode !== 'field' || this.transitioning || !this.world) return;
    if (!this.state.discovered || !this.state.discovered[tileId]) return;
    if (this.world.busy || this.ui.isDialogueActive()) return;
    this.ui.closePanel();
    let map = tileId;
    let x = 740;
    let y = 560;
    let facing = 'up';
    if (tileId === 'L4-7') {
      map = 'encampment';
      x = 950;
      y = 1120;
      facing = 'up';
    } else if (MAPS[tileId]?.gridWalk && MAPS[tileId].spawn) {
      x = MAPS[tileId].spawn.x;
      y = MAPS[tileId].spawn.y;
      facing = MAPS[tileId].spawn.facing || 'up';
    }
    this.world.busy = false;
    await this.changeMap(map, x, y, facing, { fast: true });
    this.world.guard = 0.7;
  }

  async changeMap(toId, x, y, facing, opts = {}) {
    if (this.transitioning) return;
    this.transitioning = true;
    await this.ui.fade(true, opts.fast ? 150 : 240);
    this.state.map = toId;
    this.state.x = x;
    this.state.y = y;
    this.state.facing = facing;
    // DRAFT pass 15 follow-up (Hour 7 review) + pass 19 (F37): coming back to the light world finishes
    // the dark-world quest when the meadery claim AND the Rift Chimera boss are done.
    if (this.state.flags.dark_chest_claimed && this.state.flags.dark_boss_defeated && !String(toId).startsWith('D')) {
      this.state.flags.dark_quest_done = true;
    }
    this.camReady = false;
    this.world.enter();
    this.ui.updateHud(this.state);
    this.mode = 'field';
    this.renderField();
    await this.ui.fade(false, 190);
    this.transitioning = false;
    this.last = performance.now();
    if (opts.doorClose) this.world.playDoorClose(opts.doorClose);
    // DRAFT pass 15 (Hour 7): every map change autosaves, so doors, exits and the dark portal survive a reload.
    this.saveNow();
  }

  // DRAFT pass 19: startBattle takes the encounter ({ enemyId, flag, winFlag, stay }); no option
  // keeps the old first Hollow Husk battle.
  startBattle(opts = {}) {
    if (this.mode !== 'field' || this.battle) return;
    this.mode = 'battle';
    this.world.moveTarget = null;
    this.world.pendingInteract = null;
    this.world.setPromptCached('');
    this.battle = new BattleScene(this, opts);
    this.battle.start();
  }

  async endBattle(outcome) {
    const battle = this.battle;
    if (!battle || this.transitioning) return;
    this.transitioning = true;
    await this.ui.fade(true, 180);
    const enemyName = battle.enemy ? battle.enemy.name : 'Enemy';
    const drop = battle.enemy && battle.enemy.drop ? battle.enemy.drop : 'dry-husk';
    const dropName = (ITEMS[drop] && ITEMS[drop].name) || drop;
    const stay = !!battle.stay;

    if (outcome === 'win') {
      if (this.state.companion.hp <= 0) {
        this.state.companion.hp = Math.max(1, Math.floor(this.state.companion.maxHp * 0.25));
      }
      if (battle.encounterFlag) this.state.flags[battle.encounterFlag] = true;
      if (battle.winFlag) this.state.flags[battle.winFlag] = true;
      if (stay) {
        // Dark-world encounters (D4-6..D4-12) keep the hero on the map after a win.
        this.world.enter();
        this.world.guard = 0.6;
        sfx('confirm');
        this.ui.toast(`${enemyName} defeated. ${dropName} added.`);
      } else {
        this.state.flags.husk_first_battle_done = true;
        this.state.map = 'encampment';
        this.state.x = 950;
        this.state.y = 1120;
        this.state.facing = 'up';
        this.world.enter();
        sfx('confirm');
        this.ui.toast('Husk defeated. Dry Husk added.');
      }
    } else if (outcome === 'lose') {
      // DRAFT pass 19 (F35, Smokey rule): defeat wakes the hero at the Forest Encampment with half HP.
      // Gear, gold and items are kept (no item loss). The message states the rule.
      this.state.hp = Math.max(1, Math.ceil(this.state.maxHp / 2));
      this.state.pp = this.state.maxPp;
      this.state.companion.hp = this.state.companion.maxHp;
      this.state.map = 'encampment';
      this.state.x = 950;
      this.state.y = 1120;
      this.state.facing = 'up';
      this.world.enter();
      this.world.guard = 1.2;
      this.ui.toast('You wake at the Forest Encampment with half HP. Gear, gold and items are kept (no item loss).', 4200);
    } else {
      if (stay) {
        // DRAFT pass 19: running from a dark-world encounter returns the hero to the map entry,
        // so the encounter spot does not fire again at once while the hero stands still.
        const sp = this.world.map && this.world.map.spawn;
        if (sp) {
          this.state.x = sp.x;
          this.state.y = sp.y;
          this.state.facing = sp.facing || this.state.facing;
        }
        this.world.enter();
        this.world.guard = 1.2;
        this.ui.toast('You slip away.');
      } else {
        this.state.map = 'encampment';
        this.state.x = 950;
        this.state.y = 1120;
        this.state.facing = 'up';
        this.world.enter();
        this.world.guard = 1.1;
        this.ui.toast('You slip back to the camp.');
      }
    }
    this.battle = null;
    this.ui.hideBattle();
    this.mode = 'field';
    this.ui.updateHud(this.state);
    this.renderField();
    await this.ui.fade(false, 240);
    this.transitioning = false;
    this.last = performance.now();
    // DRAFT pass 15 (Hour 7): save every battle outcome (win, defeat, escape), not only a win.
    this.saveNow();
    if (outcome === 'win') this.ui.updateHud(this.state);
  }

  // ---------- Canvas ----------

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    if (!this.canvas) return;
    this.canvas.width = Math.max(1, Math.round(this.vw * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.vh * this.dpr));
  }

  updateCamera(dt) {
    if (!this.world) return;
    if (!this.camReady) {
      this.camX = this.state.x;
      this.camY = this.state.y;
      this.camReady = true;
      return;
    }
    // Smooth follow with a small lookahead in the facing direction.
    const look = 42;
    const dir = this.state.facing;
    const tx = this.state.x + (dir === 'left' ? -look : dir === 'right' ? look : 0);
    const ty = this.state.y + (dir === 'up' ? -look : dir === 'down' ? look : 0);
    const k = 1 - Math.exp(-dt * 5.5);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
  }

  computeView(camX, camY, w, h) {
    // Keep the hero readable: about 15 tiles wide on phones, 30 on wide screens.
    // Each map can set its own size; small interiors show the whole room.
    const map = MAPS[this.state.map] || MAPS.encampment;
    const mw = map.worldW || WORLD_W;
    const mh = map.worldH || WORLD_H;
    const viewW = w >= 700 ? 960 : 480;
    const minScale = map.kind === 'interior' ? 0 : Math.max(w / mw, h / mh) * 0.82;
    const scale = Math.max(w / viewW, minScale);
    const worldW = mw * scale;
    const worldH = mh * scale;
    let ox;
    let oy;
    // DRAFT Navi report #10: leave room for the hero sprite body (not only the feet) at every map edge,
    // including the NE corner where the objective card sits. HERO_PAD_X/Y are screen pixels.
    const HERO_PAD_X = 34;
    const HERO_PAD_TOP = 58;
    const HERO_PAD_BOTTOM = 10;
    if (worldW <= w + 0.5) ox = (w - worldW) / 2;
    else ox = clamp(w / 2 - camX * scale, w - worldW + HERO_PAD_X, HERO_PAD_X);
    // DRAFT Navi report #8: keep the hero inside the playfield between the top HUD and the bottom menu bar.
    let insetTop = 0;
    let insetBottom = 0;
    try {
      // DRAFT Navi report #9/#10: clamp against every visible top piece (party card + objective card)
      // and every bottom piece (desktop bar + mobile bar + hint) so the hero never hides behind HUD.
      let topMax = 0;
      let botMin = h;
      document.querySelectorAll('.lop-hud__top, .hud-quest, .lop-hud__bottom, .hud-bar--mobile, .hud-hint--mobile').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (!r || r.height <= 0 || r.width <= 0) return;
        const isBottom = el.closest('.lop-hud__bottom, .hud-bar--mobile, .hud-hint--mobile') || el.classList.contains('hud-bar--mobile') || el.classList.contains('hud-hint--mobile');
        if (isBottom) botMin = Math.min(botMin, r.top);
        else topMax = Math.max(topMax, r.bottom);
      });
      if (topMax > 0) insetTop = Math.min(h * 0.36, Math.max(0, topMax));
      if (botMin < h) insetBottom = Math.min(h * 0.36, Math.max(0, h - botMin));
    } catch (e) { /* DOM not ready: no insets */ }
    const playH = Math.max(120, h - insetTop - insetBottom);
    if (worldH * scale <= playH + 0.5) oy = insetTop + (playH - worldH * scale) / 2;
    else oy = clamp(insetTop + playH / 2 - camY * scale, h - insetBottom - worldH * scale + HERO_PAD_BOTTOM, insetTop + HERO_PAD_TOP);
    return { w, h, scale, ox, oy };
  }

  renderField() {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.camReady) {
      this.camX = this.state.x;
      this.camY = this.state.y;
      this.camReady = true;
    }
    const view = this.computeView(this.camX, this.camY, this.vw, this.vh);
    this.fieldView = view;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.vw, this.vh);
    this.world.render(ctx, view);
  }

  renderBattle() {
    const ctx = this.ctx;
    if (!ctx || !this.battle) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.vw, this.vh);
    this.battle.render(ctx, this.vw, this.vh);
  }

  renderIdle() {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#0b0e12';
    ctx.fillRect(0, 0, this.vw, this.vh);
  }

  loop(now) {
    if (this.destroyed) return;
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    if (this.mode === 'field') {
      this.world.update(dt);
      this.room?.syncLocal();
      if (this.mode === 'field') {
        this.updateCamera(dt);
        this.renderField();
      }
    } else if (this.mode === 'battle' && this.battle) {
      this.battle.update(dt);
      if (this.mode === 'battle' && this.battle) this.renderBattle();
    } else {
      this.renderIdle();
    }
    const track =
      this.mode === 'battle'
        ? 'battle'
        : this.mode === 'title'
          ? 'title'
          : this.mode === 'field' && this.world && this.world.map
            ? this.world.map.regionDark
              ? 'dark'
              : 'town'
            : null;
    if (track) playMusic(track);
    this.input.endFrame();
    this.raf = requestAnimationFrame(this.loop);
  }
}
