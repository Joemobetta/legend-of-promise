// LEGENDS DEPTHS — online client screen (register/login, live room, battles).
// Talks to the companion Worker at /api/lop/depths (HTTP + WebSocket).
import { FACE_ROW } from './data.js';
import { images } from './art.js';
import { playMusic, unlockAudio } from './audio.js';
import { formationPositions, anchorSprite, battleItemKind, SUMMONS } from './combat-engine.js';
import { drawGoldenArena } from './golden-arena.js';

const API = '/api/lop/depths';
const TOKEN_KEY = 'lop_depths_token';
const HERO_FALLBACK = [
  { id: 'aldric', name: 'Aldric', title: 'Sunblade', element: 'mars', hp: 145, pp: 60, atk: 34, def: 24, spd: 18 },
  { id: 'lyra', name: 'Lyra', title: 'Tidecaller', element: 'mercury', hp: 110, pp: 72, atk: 22, def: 16, spd: 22 },
  { id: 'fenris', name: 'Fenris', title: 'Groveguard', element: 'venus', hp: 120, pp: 64, atk: 28, def: 22, spd: 16 },
  { id: 'sellis', name: 'Sellis', title: 'Stormseer', element: 'jupiter', hp: 102, pp: 80, atk: 26, def: 14, spd: 26 },
];
const ELEMENT_COLOR = { mars: '#d2553a', mercury: '#3f86c4', venus: '#5d9a4a', jupiter: '#b189e0' };
// DRAFT pass 14 (Hour 6 input): local steering constants for tap-to-move (server stays the authority).
const HERO_RADIUS = 12;
const DIR_VEC = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const ERRORS = {
  name_required: 'Enter a name with at least 2 letters.',
  name_taken: 'That name is already taken. Pick another.',
  character_not_found: 'Saved hero was not found. Register a new hero.',
  invalid_token: 'Your session expired. Enter again.',
  agents_paused: 'Agents are paused by the admin right now.',
  too_far: 'Too far away. Move closer.',
  in_battle: 'Finish the battle first.',
  wrong_room: 'That is in another room.',
  enemy_not_found: 'That monster is gone.',
  enemy_in_battle: 'Another hero is fighting that monster.',
  too_far_or_locked: 'The chest is locked. Clear every monster on this floor first.',
  chest_locked: 'The chest is locked. Clear every monster on this floor first.',
  chest_opened: 'The chest is already open.',
  chest_empty: 'The chest is already open.',
  not_battle_item: 'That item cannot be used in battle.',
  ladder_locked: 'The ladder is locked. Open the reward chest first.',
  cooldown: 'Wait a moment before the next duel.',
  target_offline: 'That hero is offline.',
  target_in_room: 'That hero is in another room.',
  target_not_in_room: 'That hero is in another room.',
  invalid_target: 'Pick another target.',
  battle_not_found: 'That battle already ended.',
  not_in_battle: 'That battle is not yours.',
  already_submitted: 'That action is already locked in for this round.',
  battle_not_collecting: 'That round already resolved.',
  not_allowed: 'The server rejected that message.',
  target_in_battle: 'That hero is already in a battle.',
  target_down: 'That hero is down.',
  item_not_owned: 'You do not carry that item.',
  cannot_flee_pvp: 'You cannot flee a duel.',
  level_gap: 'Duel levels must be within 3 of each other.',
  pause_limit: 'Pause time is used up (60 s per duel). The turn timer keeps running.',
  network: 'Cannot reach the depths server. Check your connection and try again.',
};

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function bar(ratio, cls = '') {
  const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
  return `<span class="bar ${cls}"><span class="bar__fill" style="width:${pct}%"></span></span>`;
}

function errorText(code) {
  return ERRORS[code] || `Something went wrong (${code}).`;
}

function heroSpriteRow(facing) {
  return FACE_ROW[facing] ?? 0;
}

export class DepthsClient {
  constructor(game) {
    this.game = game;
    this.token = '';
    try {
      this.token = localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      this.token = '';
    }
    this.heroes = HERO_FALLBACK.slice();
    this.selectedHero = 'aldric';
    this.savedCharacter = null;
    this.character = null;
    this.floor = null;
    this.room = null;
    this.myId = '';
    this.battle = null;
    this.battleKind = '';
    this.battlePending = null;
    this.battleSub = null;
    this.battleWaiting = false;
    this.battleWaitReason = '';
    this.battleEndInfo = null;
    this.ws = null;
    this.closed = false;
    this.raf = 0;
    this.lastT = performance.now();
    this.pressed = new Set();
    this.lastDir = 'right';
    this.view = 'lobby';
    this.logLines = [];
    this.logTimer = null;
    this.battleLog = [];
    this.battleFormation = false;
    this.battleFloaters = [];
    this.inputSeq = 0;
    this.pingTimer = null;
    this.reconnectTimer = null;
    this.timerPausedSent = false;
    this.battleLeaveEl = null;
    // DRAFT pass 14 (Hour 6): tap-to-move target + label scale helper.
    this.moveTarget = null;
    this.moveDirSent = null;
    this.moveSlide = null;
    this.moveLastPos = null;
    this.labelK = 1;

    this.el = document.createElement('div');
    this.el.className = 'lop-depths';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="dp-lobby" id="dp-lobby">
        <header class="dp-head">
          <div>
            <p class="dp-kicker">Shared online dungeon</p>
            <h2 class="dp-title">LEGENDS DEPTHS</h2>
          </div>
          <button type="button" class="dp-btn dp-btn--ghost" data-dp="back">Back</button>
        </header>
        <div class="dp-lobby__body">
          <p class="dp-lead">Climb down with other heroes. Beat every monster, open the chest, take the ladder. Defeat another hero in a duel to take their loot and XP.</p>
          <div class="dp-resume" id="dp-resume" hidden>
            <button type="button" class="dp-btn dp-btn--primary" id="dp-continue" hidden></button>
            <span class="dp-resume__hint">or make a new hero below</span>
          </div>
          <label class="dp-field" for="dp-name">Hero name
            <input id="dp-name" type="text" maxlength="20" autocomplete="off" spellcheck="false" placeholder="2 to 20 letters" />
          </label>
          <p class="dp-label">Pick a hero</p>
          <div class="dp-heroes" id="dp-heroes" role="radiogroup" aria-label="Hero"></div>
          <p class="dp-error" id="dp-lobby-error" hidden></p>
          <div class="dp-lobby__actions">
            <button type="button" class="dp-btn dp-btn--primary" data-dp="enter">Enter the Depths</button>
          </div>
        </div>
      </div>

      <div class="dp-play" id="dp-play" hidden>
        <div class="dp-play__top">
          <div class="dp-status" id="dp-status"></div>
          <button type="button" class="dp-btn dp-btn--ghost dp-leave" data-dp="leave">Leave</button>
        </div>
        <canvas id="dp-canvas" class="dp-canvas" tabindex="-1" aria-label="Legends Depths room"></canvas>
        <div class="dp-log" id="dp-log" role="status" aria-live="polite"></div>
        <div class="dp-disconnect" id="dp-disconnect" hidden>
          <p>Connection lost.</p>
          <button type="button" class="dp-btn dp-btn--primary" data-dp="reconnect">Reconnect</button>
        </div>
        <div class="dp-controls" id="dp-controls">
          <div class="dp-dpad" role="group" aria-label="Move">
            <button type="button" class="dp-dpad__btn dp-dpad__btn--up" data-dir="up" aria-label="Move up" tabindex="-1">&#9650;</button>
            <button type="button" class="dp-dpad__btn dp-dpad__btn--left" data-dir="left" aria-label="Move left" tabindex="-1">&#9664;</button>
            <button type="button" class="dp-dpad__btn dp-dpad__btn--right" data-dir="right" aria-label="Move right" tabindex="-1">&#9654;</button>
            <button type="button" class="dp-dpad__btn dp-dpad__btn--down" data-dir="down" aria-label="Move down" tabindex="-1">&#9660;</button>
          </div>
          <div class="dp-act">
            <button type="button" class="dp-btn dp-btn--primary" id="dp-interact" data-dp="interact" disabled>Interact</button>
            <button type="button" class="dp-btn" id="dp-challenge" data-dp="challenge" disabled>Challenge</button>
          </div>
        </div>

        <button type="button" class="dp-btn dp-btn--ghost dp-dev-toggle" id="dp-dev-toggle" data-dp="dev" hidden>DEV</button>
        <div class="dp-dev" id="dp-dev" hidden>
          <div class="dp-dev__card">
            <header class="dp-dev__head"><strong>DEV Agent powers</strong><button type="button" class="dp-dev__x" data-dp="dev-close" aria-label="Close DEV panel">&#10005;</button></header>
            <div class="dp-dev__row">
              <span>Teleport</span>
              <input id="dp-dev-depth" type="number" min="1" max="999" value="1" aria-label="Depth" />
              <select id="dp-dev-room" aria-label="Room"><option value="0">Collapsed Entry</option><option value="1">Torchlit Hall</option><option value="2">Sunken Vault</option></select>
              <button type="button" class="dp-cmd" data-dp="dev-teleport">Go</button>
            </div>
            <div class="dp-dev__row">
              <span>Spawn item</span>
              <input id="dp-dev-spawn-item" type="text" placeholder="Healing Herb" maxlength="60" />
              <input id="dp-dev-spawn-qty" type="number" min="1" max="99" value="1" aria-label="Quantity" />
              <button type="button" class="dp-cmd" data-dp="dev-spawn">Spawn</button>
            </div>
            <div class="dp-dev__row">
              <span>Use item</span>
              <input id="dp-dev-use-item" type="text" placeholder="healing-herb" maxlength="60" />
              <button type="button" class="dp-cmd" data-dp="dev-use">Use</button>
            </div>
            <div class="dp-dev__row">
              <span>Trade item</span>
              <select id="dp-dev-trade-to" aria-label="Trade to"></select>
              <input id="dp-dev-trade-item" type="text" placeholder="healing-herb" maxlength="60" />
              <input id="dp-dev-trade-qty" type="number" min="1" max="99" value="1" aria-label="Quantity" />
              <button type="button" class="dp-cmd" data-dp="dev-trade">Trade</button>
            </div>
          </div>
        </div>

        <div class="dp-battle" id="dp-battle" hidden>
          <div class="dp-battle__card">
            <canvas id="dp-battle-stage" class="dp-battle__stage" aria-hidden="true"></canvas>
            <header class="dp-battle__head">
              <strong id="dp-battle-title">BATTLE</strong>
              <span id="dp-battle-round"></span>
              <span id="dp-battle-timer" class="dp-battle__timer" aria-live="off">0:30</span>
              <button type="button" class="dp-btn dp-btn--ghost dp-battle__leave" data-dp="leave">Leave</button>
            </header>
            <div class="dp-battle__order" id="dp-battle-order" hidden></div>
            <div class="dp-battle__list" id="dp-battle-list"></div>
            <div class="dp-battle__log" id="dp-battle-log"></div>
            <div class="dp-battle__result" id="dp-battle-result" hidden></div>
            <p class="dp-battle__msg" id="dp-battle-msg"></p>
            <div class="dp-battle__cmds" id="dp-battle-cmds"></div>
            <div class="dp-battle__hud" id="dp-battle-hud"></div>
          </div>
        </div>
      </div>
    `;
    game.ui.el.appendChild(this.el);

    this.lobbyEl = this.el.querySelector('#dp-lobby');
    this.playEl = this.el.querySelector('#dp-play');
    this.heroesEl = this.el.querySelector('#dp-heroes');
    this.nameEl = this.el.querySelector('#dp-name');
    this.errorEl = this.el.querySelector('#dp-lobby-error');
    this.continueEl = this.el.querySelector('#dp-continue');
    this.resumeEl = this.el.querySelector('#dp-resume');
    this.statusEl = this.el.querySelector('#dp-status');
    this.canvas = this.el.querySelector('#dp-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.logEl = this.el.querySelector('#dp-log');
    this.disconnectEl = this.el.querySelector('#dp-disconnect');
    // DRAFT pass 14 (Hour 6, F45): re-place the log when the top bar changes height after a resize or wrap.
    this._logRO = null;
    if (typeof ResizeObserver !== 'undefined') {
      const topEl = this.el.querySelector('.dp-play__top');
      if (topEl) {
        this._logRO = new ResizeObserver(() => this.positionLog());
        this._logRO.observe(topEl);
      }
    }
    this.interactEl = this.el.querySelector('#dp-interact');
    this.challengeEl = this.el.querySelector('#dp-challenge');
    this.battleEl = this.el.querySelector('#dp-battle');
    this.battleTitle = this.el.querySelector('#dp-battle-title');
    this.battleRound = this.el.querySelector('#dp-battle-round');
    this.battleOrderEl = this.el.querySelector('#dp-battle-order');
    this.battleTimerEl = this.el.querySelector('#dp-battle-timer');
    this.battleLeaveEl = this.el.querySelector('.dp-battle__leave');
    this.battleListEl = this.el.querySelector('#dp-battle-list');
    this.battleHudEl = this.el.querySelector('#dp-battle-hud');
    this.battleStage = this.el.querySelector('#dp-battle-stage');
    this.battleStageCtx = this.battleStage.getContext('2d');
    this.battleLogEl = this.el.querySelector('#dp-battle-log');
    this.battleResultEl = this.el.querySelector('#dp-battle-result');
    this.battleMsgEl = this.el.querySelector('#dp-battle-msg');
    this.battleCmdsEl = this.el.querySelector('#dp-battle-cmds');
    this.devToggleEl = this.el.querySelector('#dp-dev-toggle');
    this.devEl = this.el.querySelector('#dp-dev');
    this.devTradeToEl = this.el.querySelector('#dp-dev-trade-to');

    this.onClick = this.onClick.bind(this);
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.frame = this.frame.bind(this);
  }

  // ---------- Open / close ----------

  async open(autoContinue = false) {
    this.closed = false;
    this.autoContinue = !!autoContinue;
    this.el.hidden = false;
    this.el.addEventListener('click', this.onClick);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.el.addEventListener('pointerdown', this.onPointerDown);
    this.el.addEventListener('pointerup', this.onPointerUp);
    this.el.addEventListener('pointercancel', this.onPointerUp);
    this.el.addEventListener('pointerleave', this.onPointerUp);
    this.showLobby();
    this.lastT = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    if (this.pingTimer) window.clearInterval(this.pingTimer);
    this.pingTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === 1) this.send({ type: 'ping' });
    }, 15000);
    await this.loadHeroes();
    this.renderHeroes();
    await this.checkSavedLogin();
    if (this.autoContinue && this.token && this.savedCharacter) this.continueHero();
  }

  close() {
    this.closed = true;
    cancelAnimationFrame(this.raf);
    this.el.removeEventListener('click', this.onClick);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.el.removeEventListener('pointerdown', this.onPointerDown);
    this.el.removeEventListener('pointerup', this.onPointerUp);
    this.el.removeEventListener('pointercancel', this.onPointerUp);
    this.el.removeEventListener('pointerleave', this.onPointerUp);
    if (this._logRO) this._logRO.disconnect();
    this.closeSocket();
    if (this.logTimer) window.clearTimeout(this.logTimer);
    if (this.pingTimer) window.clearInterval(this.pingTimer);
    if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
    this.pingTimer = null;
    this.reconnectTimer = null;
    this.el.remove();
  }

  async loadHeroes() {
    try {
      const res = await fetch(`${API}/heroes`);
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.heroes) && data.heroes.length) {
        this.heroes = data.heroes;
        this.selectedHero = this.heroes[0].id;
      }
    } catch {
      /* keep fallback hero list */
    }
  }

  showLobby() {
    this.view = 'lobby';
    this.lobbyEl.hidden = false;
    this.playEl.hidden = true;
    this.battleEl.hidden = true;
    this.clearAutoMove();
  }

  showPlay() {
    this.view = 'play';
    this.lobbyEl.hidden = true;
    this.playEl.hidden = false;
    this.el.classList.add('is-touch-style');
    unlockAudio();
    playMusic('dark');
    window.setTimeout(() => {
      this.resizeCanvas();
      // DRAFT pass 14 (Hour 6): move keyboard focus off the hidden lobby button onto the room,
      // so Enter/Space talk to the room (Interact) and not to a hidden button.
      try {
        this.canvas.focus({ preventScroll: true });
      } catch {
        /* ignore */
      }
    }, 0);
  }

  setError(text) {
    this.errorEl.textContent = text || '';
    this.errorEl.hidden = !text;
  }

  renderHeroes() {
    this.heroesEl.innerHTML = this.heroes
      .map((h) => {
        const on = h.id === this.selectedHero;
        return `
          <button type="button" class="dp-hero${on ? ' is-selected' : ''}" role="radio" aria-checked="${on}" data-hero="${esc(h.id)}">
            <span class="dp-hero__dot" style="background:${ELEMENT_COLOR[h.element] || '#d9b25f'}"></span>
            <span class="dp-hero__name">${esc(h.name)}</span>
            <span class="dp-hero__title">${esc(h.title || '')} &middot; ${esc(h.element || '')}</span>
            <span class="dp-hero__stats">HP ${h.hp} &middot; PP ${h.pp} &middot; ATK ${h.atk} &middot; DEF ${h.def} &middot; SPD ${h.spd}</span>
          </button>`;
      })
      .join('');
  }

  showResume(text) {
    if (this.resumeEl) this.resumeEl.hidden = !text;
    this.continueEl.hidden = !text;
    if (text) this.continueEl.textContent = text;
  }

  async checkSavedLogin() {
    if (!this.token) {
      this.showResume('');
      return;
    }
    try {
      const res = await fetch(`${API}/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: this.token }),
      });
      const data = await res.json();
      if (data && data.ok && data.character) {
        this.savedCharacter = data.character;
        this.showResume(`Continue as ${data.character.name}`);
      } else {
        this.forgetToken();
      }
    } catch {
      this.showResume('');
    }
  }

  forgetToken() {
    this.token = '';
    this.savedCharacter = null;
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
    this.showResume('');
  }

  // ---------- Lobby actions ----------

  async enterDepths() {
    const name = (this.nameEl.value || '').trim();
    if (name.length < 2) {
      this.setError(ERRORS.name_required);
      this.nameEl.focus();
      return;
    }
    this.setError('');
    this.setBusy(true);
    try {
      const res = await fetch(`${API}/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, hero: this.selectedHero }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        this.setError(errorText(data && data.error));
        return;
      }
      this.token = data.token;
      try {
        localStorage.setItem(TOKEN_KEY, this.token);
      } catch {
        /* ignore */
      }
      this.character = data.character;
      this.connectSocket();
    } catch {
      this.setError(ERRORS.network);
    } finally {
      this.setBusy(false);
    }
  }

  async continueHero() {
    if (!this.token) return;
    this.setError('');
    this.setBusy(true);
    try {
      const res = await fetch(`${API}/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: this.token }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data && data.error === 'character_not_found') this.forgetToken();
        this.setError(errorText(data && data.error));
        return;
      }
      this.character = data.character;
      this.connectSocket();
    } catch {
      this.setError(ERRORS.network);
    } finally {
      this.setBusy(false);
    }
  }

  setBusy(on) {
    this.el.querySelectorAll('.dp-lobby__actions .dp-btn').forEach((b) => {
      b.disabled = on;
    });
    this.continueEl.disabled = on;
  }

  // ---------- Socket ----------

  closeSocket() {
    this.stopInput();
    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      ws.onopen = null;
      ws.onmessage = null;
      ws.onclose = null;
      ws.onerror = null;
      try {
        ws.close();
      } catch {
        /* ignore */
      }
    }
  }

  connectSocket() {
    if (!this.token) return;
    this.closeSocket();
    this.disconnectEl.hidden = true;
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const url = `${proto}://${window.location.host}${API}/ws?token=${encodeURIComponent(this.token)}`;
    let ws;
    try {
      ws = new WebSocket(url);
    } catch {
      this.disconnectEl.hidden = false;
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws === ws) this.disconnectEl.hidden = true;
    };
    ws.onmessage = (event) => {
      if (this.ws !== ws) return;
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      this.handleMessage(msg);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.stopInput();
      if (this.closed || this.view !== 'play') return;
      this.disconnectEl.hidden = false;
      // DRAFT: try to reconnect quietly so a dropped socket does not reset the floor.
      if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = window.setTimeout(() => {
        if (!this.closed && this.view === 'play' && !this.ws) this.connectSocket();
      }, 2200);
    };
    ws.onerror = () => {
      /* onclose handles it */
    };
  }

  send(payload) {
    if (!this.ws || this.ws.readyState !== 1) return false;
    try {
      this.ws.send(JSON.stringify(payload));
      this.inputSeq += 1;
      return true;
    } catch {
      return false;
    }
  }

  handleMessage(msg) {
    const type = msg && msg.type;
    if (type === 'welcome') {
      this.myId = msg.you?.charId || msg.character?.id || '';
      this.character = msg.character || null;
      this.floor = msg.floor || null;
      this.room = msg.room || null;
      this.battle = null;
      this.battleEndInfo = null;
      this.battleEl.hidden = true;
      this.el.classList.remove('is-battle');
      this.clearAutoMove();
      this.addLog(`Welcome, ${this.character?.name || 'hero'}. Depth ${this.character?.depth || 1}.`);
      this.showPlay();
      this.refreshStatus();
      return;
    }
    if (type === 'room') {
      this.clearAutoMove();
      this.character = msg.character || this.character;
      this.floor = msg.floor || this.floor;
      this.room = msg.room || this.room;
      this.refreshStatus();
      return;
    }
    if (type === 'state') {
      this.room = msg;
      // DRAFT PASS 3: keep the floor objective in sync with live chest/ladder state.
      if (this.floor && msg) {
        if (this.floor.chest && msg.chest) Object.assign(this.floor.chest, msg.chest);
        if (this.floor.ladder && msg.ladder) Object.assign(this.floor.ladder, msg.ladder);
        this.floor.cleared = !!msg.cleared;
      }
      if (this.room && this.myId) {
        // keep own position in sync from the actor list
        const me = this.findMeInRoom();
        if (me && this.character) {
          this.character.x = me.x;
          this.character.y = me.y;
          this.character.facing = me.facing || this.character.facing;
          this.character.hp = me.hp;
          this.character.pp = me.pp;
        }
      }
      this.refreshStatus();
      this.refreshActions();
      return;
    }
    if (type === 'descend') {
      this.clearAutoMove();
      this.character = msg.character || this.character;
      this.floor = msg.floor || this.floor;
      this.room = msg.room || this.room;
      for (const ev of msg.events || []) this.addLog(ev.text || '');
      this.refreshStatus();
      return;
    }
    if (type === 'character') {
      this.character = msg.character || this.character;
      this.refreshStatus();
      return;
    }
    if (type === 'event') {
      if (msg.text) this.addLog(msg.text);
      return;
    }
    if (type === 'battle_start') {
      this.clearAutoMove();
      this.stopInput();
      this.battle = msg.battle;
      this.battleKind = msg.kind || msg.battle?.kind || 'pve';
      this.battlePending = null;
      this.battleSub = null;
      this.battleWaiting = false;
      this.battleWaitReason = '';
      this.battleEndInfo = null;
      this.battleLog = (msg.battle?.log || []).slice(-12);
      this.battleFormation = false;
      this.battleFloaters = [];
      this.battleFx = { hurt: {}, attack: {} };
      this.timerPausedSent = !!msg.battle?.timerPaused;
      this.battleEl.hidden = false;
      this.el.classList.add('is-battle');
      unlockAudio();
      playMusic('battle');
      this.refreshActions();
      this.renderBattle();
      return;
    }
    if (type === 'battle_update') {
      this.battle = msg.battle || this.battle;
      this.battleWaiting = false;
      this.battleWaitReason = '';
      this.battlePending = null;
      this.battleSub = null;
      this.battleFormation = false;
      this.timerPausedSent = false;
      for (const ev of msg.events || []) {
        if (ev && ev.text) this.battleLog.push(ev.text);
        this.queueBattleFloater(ev);
      }
      this.battleLog = this.battleLog.slice(-14);
      this.renderBattle();
      return;
    }
    if (type === 'battle_timer') {
      if (this.battle) {
        if (typeof msg.expiresAt === 'number') this.battle.expiresAt = msg.expiresAt;
        this.battle.timerPaused = !!msg.paused;
        if (typeof msg.pauseLeft === 'number') this.battle.pauseLeft = msg.pauseLeft;
        else if (!msg.paused) delete this.battle.pauseLeft;
        this.timerPausedSent = !!msg.paused;
        this.updateBattleTimer();
      }
      return;
    }
    if (type === 'battle_waiting') {
      this.battleWaiting = true;
      this.battleWaitReason = msg.reason || 'action';
      this.renderBattle();
      return;
    }
    if (type === 'battle_end') {
      this.battleWaiting = false;
      this.battleWaitReason = '';
      this.battlePending = null;
      this.battleSub = null;
      this.battleFormation = false;
      if (msg.character) this.character = msg.character;
      for (const ev of msg.events || []) {
        if (ev && ev.text) this.battleLog.push(ev.text);
        this.queueBattleFloater(ev);
      }
      this.battleLog = this.battleLog.slice(-14);
      this.battleEndInfo = msg;
      this.el.classList.remove('is-battle');
      this.renderBattle();
      this.refreshStatus();
      return;
    }
    if (type === 'pong') return;
    if (type === 'error') {
      const text = errorText(msg.error);
      if (msg.error === 'invalid_token') {
        this.forgetToken();
        this.closeSocket();
        this.showLobby();
        this.setError(text);
        return;
      }
      this.addLog(text);
      if (this.battle && !this.battleEndInfo) {
        // DRAFT pass 19 (F43): a refused pause re-syncs the local timer state; the server broadcast follows.
        if (msg.error === 'pause_limit') {
          this.battle.timerPaused = false;
          this.timerPausedSent = false;
        }
        this.battleWaiting = false;
        this.battleWaitReason = '';
        this.battlePending = null;
        this.renderBattle();
      }
    }
  }

  findMeInRoom() {
    const room = this.room;
    if (!room) return null;
    const list = [...(room.players || []), ...(room.agents || [])];
    return list.find((a) => a.id === this.myId) || null;
  }

  // ---------- Input ----------

  // DRAFT pass 14 (Hour 6): keep Tab focus inside the Depths screen (never on the title buttons behind it).
  trapFocus(event) {
    const list = [...this.el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => !el.disabled && !el.hidden && el.tabIndex !== -1 && el.offsetParent !== null);
    if (!list.length) return;
    event.preventDefault();
    const i = list.indexOf(document.activeElement);
    let next;
    if (event.shiftKey) next = i <= 0 ? list[list.length - 1] : list[i - 1];
    else next = i === -1 || i === list.length - 1 ? list[0] : list[i + 1];
    try {
      next.focus();
    } catch {
      /* ignore */
    }
  }

  onKeyDown(event) {
    if (this.closed || this.el.hidden) return;
    if (event.key === 'Tab') {
      this.trapFocus(event);
      return;
    }
    if (this.view !== 'play') return;
    const tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (this.battle && !this.battleEl.hidden) return;
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' }[event.key];
    if (dir) {
      event.preventDefault();
      this.clearAutoMove();
      this.pressed.add(dir);
      this.lastDir = dir;
      this.sendInput(dir, true);
      return;
    }
    if (event.key === 'e' || event.key === 'E') {
      if (!this.interactEl.disabled) {
        this.clearAutoMove();
        this.doInteract();
      }
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      // F46: a focused button keeps Enter/Space for itself (Leave, Interact, Challenge, D-pad).
      const onControl = event.target instanceof Element && event.target.closest('button, a, [role="button"]');
      if (onControl) return;
      event.preventDefault();
      if (event.repeat) return;
      if (!this.interactEl.disabled) {
        this.clearAutoMove();
        this.doInteract();
      }
    }
  }

  onKeyUp(event) {
    if (this.view !== 'play') return;
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' }[event.key];
    if (!dir) return;
    this.pressed.delete(dir);
    if (this.pressed.size === 0) {
      this.sendInput(this.lastDir, false);
      return;
    }
    const next = [...this.pressed][this.pressed.size - 1];
    this.lastDir = next;
    this.sendInput(next, true);
  }

  onPointerDown(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const pad = target.closest('[data-dir]');
    if (!pad) return;
    if (this.view !== 'play' || (this.battle && !this.battleEl.hidden)) return;
    this.clearAutoMove();
    const dir = pad.getAttribute('data-dir');
    this.pressed.add(dir);
    this.lastDir = dir;
    this.sendInput(dir, true);
  }

  onPointerUp(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const pad = target.closest('[data-dir]');
    if (!pad) return;
    const dir = pad.getAttribute('data-dir');
    this.pressed.delete(dir);
    if (this.pressed.size === 0) this.sendInput(this.lastDir, false);
  }

  sendInput(dir, moving) {
    if (!this.ws) return;
    this.send({ type: 'input', dir, moving: !!moving });
  }

  stopInput() {
    this.pressed.clear();
    if (this.ws) this.send({ type: 'input', dir: null, moving: false });
  }

  // ---------- Room actions ----------

  nearestEnemy() {
    const room = this.room;
    const me = this.findMeInRoom() || this.character;
    if (!room || !me) return null;
    let best = null;
    let bestD = 110;
    for (const e of room.enemies || []) {
      const d = Math.hypot(me.x - e.x, me.y - e.y);
      if (d <= bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  nearestChallenge() {
    const room = this.room;
    const me = this.findMeInRoom() || this.character;
    if (!room || !me) return null;
    let best = null;
    let bestD = 260;
    const others = [...(room.players || []), ...(room.agents || [])].filter((a) => a.id !== this.myId);
    for (const a of others) {
      const d = Math.hypot(me.x - a.x, me.y - a.y);
      if (d <= bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  }

  refreshActions() {
    if (!this.room || this.view !== 'play') return;
    const busy = !!this.battle && !this.battleEndInfo;
    const me = this.findMeInRoom() || this.character;
    const roomIdx = this.room.roomIndex;
    let interactLabel = 'Interact';
    let interactKind = '';
    let interactId = '';
    if (!busy && me) {
      const enemy = this.nearestEnemy();
      if (enemy) {
        interactLabel = enemy.packCount > 1 ? `Fight ${enemy.name} pack (${enemy.packCount})` : `Fight ${enemy.name}`;
        interactKind = 'enemy';
        interactId = enemy.id;
      } else if (this.room.chest && this.room.chest.roomIndex === roomIdx && Math.hypot(me.x - this.room.chest.x, me.y - this.room.chest.y) <= 110) {
        // DRAFT pass 16 (Hour 8, F11): an opened chest is a label, not a button.
        interactLabel = this.room.chest.opened ? 'Chest (opened)' : this.room.chest.unlocked ? 'Open chest' : 'Chest (locked)';
        interactKind = this.room.chest.opened ? '' : 'chest';
      } else if (this.room.ladder && this.room.ladder.roomIndex === roomIdx && Math.hypot(me.x - this.room.ladder.x, me.y - this.room.ladder.y) <= 110) {
        interactLabel = this.room.ladder.unlocked ? 'Climb ladder' : 'Ladder (locked)';
        interactKind = 'ladder';
      }
    }
    this.interactKind = interactKind;
    this.interactId = interactId;
    this.interactEl.textContent = interactLabel;
    this.interactEl.disabled = busy || !interactKind;
    const foe = busy ? null : this.nearestChallenge();
    this.challengeEl.textContent = foe ? `Challenge ${foe.name}${foe.agentTag ? ' [AGENT]' : ''}` : 'Challenge';
    this.challengeEl.disabled = !foe;
    this.challengeTarget = foe ? foe.id : '';
  }

  doInteract() {
    if (!this.interactKind) return;
    if (this.interactKind === 'enemy') this.send({ type: 'interact', target: 'enemy', id: this.interactId });
    else this.send({ type: 'interact', target: this.interactKind });
  }

  addLog(text) {
    if (!text) return;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.logLines.push(`${time} ${text}`);
    this.logLines = this.logLines.slice(-4);
    this.logEl.innerHTML = this.logLines.map((l) => `<p>${esc(l)}</p>`).join('');
  }

  updateDevTools() {
    const isDev = !!(this.character && this.character.agentRole === 'dev_agent');
    if (this.devToggleEl) this.devToggleEl.hidden = !isDev;
    if (!isDev && this.devEl) this.devEl.hidden = true;
    if (isDev && this.devTradeToEl) {
      const room = this.room;
      const others = [...(room?.players || []), ...(room?.agents || [])].filter((a) => a.id !== this.myId);
      const prev = this.devTradeToEl.value;
      this.devTradeToEl.innerHTML = others.length
        ? others.map((a) => `<option value="${esc(a.id)}">${esc(a.name)}${a.agentTag ? ' [AGENT]' : ''}</option>`).join('')
        : '<option value="">No one in room</option>';
      if (others.some((a) => a.id === prev)) this.devTradeToEl.value = prev;
    }
  }

  floorHint(roomIdx) {
    const f = this.floor;
    const c = this.character;
    if (!f || !c) return '';
    const chest = f.chest || {};
    const ladder = f.ladder || {};
    const depth = c.depth || f.depth || 1;
    const cleared = f.cleared || this.room?.cleared;
    // Room numbers follow the actual floor layout (3 or 5 rooms).
    const chestRoomN = (chest.roomIndex ?? 2) + 1;
    const ladderRoomN = (ladder.roomIndex ?? 2) + 1;
    const roomShort = (idx) => String((f.rooms && f.rooms[idx] && f.rooms[idx].name) || '').replace(/^Depth \d+ · /, '');
    if (chest.opened && ladder.unlocked) return `Ladder open in room ${ladderRoomN} (${roomShort(ladder.roomIndex ?? 2)}) — descend to Depth ${depth + 1}.`;
    if (cleared && !chest.opened) return `Floor clear! Open the glowing chest in room ${chestRoomN} (${roomShort(chest.roomIndex ?? 2)}) to unlock the ladder.`;
    const bits = [];
    // F8 fix: the floor shell has no enemy list; it carries a boss summary instead.
    const boss = (f.boss && f.boss.alive ? f.boss : null) || (f.enemies || []).find((e) => e.isBoss && e.alive);
    if (boss) bits.push(`Boss: ${boss.name || 'a floor guardian'} guards room ${(boss.roomIndex ?? 0) + 1} (${roomShort(boss.roomIndex ?? 0)}). Clear the floor to open the chest, and heal up before that room.`);
    if (f.npc) bits.push(f.npc.roomIndex === roomIdx ? `Unique NPC ${f.npc.name} (${f.npc.title}) is here.` : `Unique NPC ${f.npc.name} waits in room ${(f.npc.roomIndex ?? 0) + 1}.`);
    bits.push(`Defeat all monsters, then open the chest in room ${chestRoomN} (${roomShort(chest.roomIndex ?? 2)}). Ladder to Depth ${depth + 1} is in room ${ladderRoomN} (${roomShort(ladder.roomIndex ?? 2)}).`);
    return bits.join(' ');
  }

  // DRAFT pass 16 (Hour 8, F11): room progress dots (current room, chest room C, ladder room L, boss room B).
  roomDots(roomIdx) {
    const f = this.floor;
    if (!f || !Array.isArray(f.rooms)) return '';
    const chestIdx = f.chest ? f.chest.roomIndex : -1;
    const ladderIdx = f.ladder ? f.ladder.roomIndex : -1;
    const bossIdx = f.boss && f.boss.alive ? f.boss.roomIndex : -1;
    const cleared = !!f.cleared;
    return f.rooms.map((r, i) => {
      const marks = [];
      if (i === chestIdx) marks.push('C');
      if (i === ladderIdx) marks.push('L');
      if (i === bossIdx) marks.push('B');
      const cls = ['dp-dot', i === roomIdx ? 'is-on' : '', cleared ? 'is-clear' : '', i === bossIdx ? 'is-boss' : ''].filter(Boolean).join(' ');
      const title = `Room ${i + 1}${marks.length ? ` · ${marks.join(' ')}` : ''}${i === roomIdx ? ' (here)' : ''}`;
      return `<span class="${cls}" title="${esc(title)}">${i + 1}${marks.length ? `<small>${marks.join('')}</small>` : ''}</span>`;
    }).join('');
  }

  refreshStatus() {
    const c = this.character;
    if (!c) return;
    this.updateDevTools();
    const roomIdx = this.room?.roomIndex ?? c.roomIndex ?? 0;
    const roomInfo = this.floor?.rooms?.[roomIdx];
    const roomName = roomInfo?.name || `Depth ${c.depth} · Room ${roomIdx + 1}`;
    const expMax = c.expToNext || 60 * Math.max(1, c.level) ** 2;
    const loot = (c.loot || []).reduce((n, i) => n + (i.qty || 1), 0);
    const cb = this.battle ? this.myCombatant() : null;
    const hpNow = cb ? cb.hp : c.hp;
    const hpMax = cb ? cb.maxHp : c.maxHp;
    const ppNow = cb ? cb.pp : c.pp;
    const ppMax = cb ? cb.maxPp : c.maxPp;
    this.statusEl.innerHTML = `
      <div class="dp-status__row dp-status__row--name">
        <strong>${esc(c.name)}</strong>${c.agentTag ? ' <span class="dp-tag">AGENT</span>' : ''}
        <span class="dp-status__room">${esc(roomName)}</span>
      </div>
      <div class="dp-status__row">
        <span class="dp-stat">Lv ${c.level}</span>
        <span class="dp-stat">HP ${Math.max(0, Math.ceil(hpNow))}/${hpMax}</span>
        ${bar(hpNow / Math.max(1, hpMax), 'bar--hp')}
        <span class="dp-stat">PP ${Math.max(0, Math.ceil(ppNow))}/${ppMax}</span>
        ${bar(ppNow / Math.max(1, ppMax), 'bar--pp')}
      </div>
      <div class="dp-status__row dp-status__row--meta">
        <span>EXP ${c.exp}/${expMax}</span>
        <span>Gold ${c.gold || 0}</span>
        <span>Loot ${loot}</span>
        <span>Depth ${c.depth}${c.deepestDepth ? ` (best ${c.deepestDepth})` : ''}</span>
      </div>
      <div class="dp-status__row dp-status__row--dots" aria-label="Floor rooms">${this.roomDots(roomIdx)}</div>
      <div class="dp-status__row dp-status__row--hint">${esc(this.floorHint(roomIdx))}</div>
    `;
    this.positionLog();
  }

  // DRAFT pass 14 (Hour 6, F45): the message log sits under the top bar, never on top of the hint text.
  positionLog() {
    if (!this.logEl || !this.canvas) return;
    const topEl = this.el.querySelector('.dp-play__top');
    if (!topEl) return;
    const cr = this.canvas.getBoundingClientRect();
    const tr = topEl.getBoundingClientRect();
    if (!cr.height) return;
    this.logEl.style.top = `${Math.max(0, Math.round(tr.bottom - cr.top + 4))}px`;
  }

  // ---------- Battle UI ----------

  myCombatant() {
    const b = this.battle;
    if (!b || !this.myId) return null;
    const all = [...(b.sides?.A || []), ...(b.sides?.B || [])];
    return all.find((c) => c.ownerId === this.myId || c.id === this.myId) || null;
  }

  battleSideOf(actor) {
    const b = this.battle;
    if (!b || !actor) return 'A';
    return (b.sides?.A || []).some((c) => c.id === actor.id) ? 'A' : 'B';
  }

  // DRAFT: floating battle numbers from structured worker events (damage/heal).
  queueBattleFloater(ev) {
    if (!ev) return;
    const now = performance.now() / 1000;
    if (!this.battleFx) this.battleFx = { hurt: {}, attack: {} };
    // DRAFT: attack lunge trigger from log events that name the actor, hurt flash from damage events.
    if (ev.actorId && ev.text && /attacks|calls|burst|uses|strikes/i.test(ev.text)) this.battleFx.attack[ev.actorId] = now;
    if (!ev.targetId || !(ev.amount > 0)) return;
    if (ev.kind === 'damage') {
      this.battleFloaters.push({ id: ev.targetId, text: `-${Math.round(ev.amount)}`, color: '#ff6a5a', born: now, dx: ((this.battleFloaters.length % 3) - 1) * 16 });
      this.battleFx.hurt[ev.targetId] = now;
    } else if (ev.kind === 'heal') {
      this.battleFloaters.push({ id: ev.targetId, text: `+${Math.round(ev.amount)}`, color: '#86ff96', born: now, dx: ((this.battleFloaters.length % 3) - 1) * 16 });
    }
    this.battleFloaters = this.battleFloaters.slice(-16);
  }

  // DRAFT: formation slots (side by side). Front row = up to 4 Tames, back row = party side by side.
  formationSlots(mySide) {
    const b = this.battle;
    const me = this.myCombatant();
    const myChar = this.character || {};
    const tameDefs = [];
    if (me) {
      for (const d of me.djinn || []) {
        const entry = { name: d.name || 'Tame', element: d.element, state: d.state, id: `tame-${d.id || tameDefs.length}` };
        if (Number.isFinite(d.hp) && Number.isFinite(d.maxHp)) { entry.hp = d.hp; entry.maxHp = d.maxHp; }
        if (Number.isFinite(d.pp) && Number.isFinite(d.maxPp)) { entry.pp = d.pp; entry.maxPp = d.maxPp; }
        tameDefs.push(entry);
      }
    }
    for (const tm of myChar.tames || []) {
      if (tameDefs.length >= 4) break;
      const entry = { name: tm.name || 'Tame', element: tm.element || 'venus', state: 'set', id: `tame-${tm.id || ('joined' + tameDefs.length)}` };
      if (Number.isFinite(tm.hp) && Number.isFinite(tm.maxHp)) { entry.hp = tm.hp; entry.maxHp = tm.maxHp; }
      tameDefs.push(entry);
    }
    // Fill empty/fallen slots: active ones first (set or joined), compacted left to right.
    const active = tameDefs.filter((d) => d.state === 'set' || d.state === 'standby' || d.joined);
    const tameRow = active.slice(0, 4);
    const party = ((b?.sides?.[mySide] || []).filter((c) => !c.isMonster)).slice(0, 4);
    return { tameRow, party };
  }

  renderBattle() {
    const b = this.battle;
    if (!b) {
      this.battleEl.hidden = true;
      this.el.classList.remove('is-battle');
      return;
    }
    this.battleEl.hidden = false;
    this.el.classList.add('is-battle');
    this.setTimerPaused(!!(this.battlePending || this.battleSub || this.battleFormation) && !this.battleEndInfo);
    this.refreshStatus();
    const me = this.myCombatant();
    const mySide = this.battleSideOf(me);
    const foeSide = mySide === 'A' ? 'B' : 'A';
    const kindLabel = b.kind === 'pvp' ? 'DUEL' : 'BATTLE';
    this.battleTitle.textContent = kindLabel;
    this.battleRound.textContent = b.phase === 'ended' ? 'Ended' : `Round ${b.round}`;
    // DRAFT pass 16 (Hour 8, F18): show the turn order the server rolled for the last round.
    if (this.battleOrderEl) {
      const order = Array.isArray(b.turnOrder) ? b.turnOrder : [];
      this.battleOrderEl.hidden = !order.length || b.phase === 'ended';
      this.battleOrderEl.textContent = order.length ? `Turn order (last round): ${order.map((t) => t.name).join(' → ')}` : '';
    }
    if (this.battleLeaveEl) this.battleLeaveEl.hidden = !this.battleEndInfo;
    const foesAll = b.sides?.[foeSide] || [];
    const alliesAll = b.sides?.[mySide] || [];
    this.battleListEl.innerHTML = `<strong>Enemies</strong>${foesAll
      .map((c) => `<div class="dp-eitem ${c.alive ? '' : 'is-down'}"><span class="dp-edot" style="background:${ELEMENT_COLOR[c.element] || '#b189e0'}"></span><span>${esc(c.name)}${c.isBoss ? ' ★' : ''}</span><small>${Math.max(0, Math.round(c.hp))}/${c.maxHp}</small></div>`)
      .join('')}`;
    const tameCards = this.formationSlots(mySide).tameRow
      .map((tm) => {
        const col = ELEMENT_COLOR[tm.element] || '#b189e0';
        const hasHp = Number.isFinite(tm.hp) && Number.isFinite(tm.maxHp) && tm.maxHp > 0;
        const hasPp = Number.isFinite(tm.pp) && Number.isFinite(tm.maxPp) && tm.maxPp > 0;
        const hpCur = hasHp ? tm.hp : tm.maxHp || 0;
        const hpMax = hasHp ? tm.maxHp : 0;
        const ppCur = hasPp ? tm.pp : tm.maxPp || 0;
        const ppMax = hasPp ? tm.maxPp : 0;
        return `<div class="dp-hud-card is-tame" style="--tame-col:${col}">
          <canvas class="dp-hud__face dp-hud__face--tame" data-tame="1" data-tname="${esc(tm.name || '')}" data-element="${esc(tm.element || 'jupiter')}" width="44" height="44"></canvas>
          <div class="dp-hud__info">
            <strong>${esc(tm.name || 'Tame')} <small>TAME</small></strong>
            <div class="dp-hud__bar">${bar(hpMax ? hpCur / Math.max(1, hpMax) : 0, 'bar--hp')}<span>${hpMax ? `${Math.max(0, Math.round(hpCur))}/${hpMax}` : '—'}</span></div>
            <div class="dp-hud__bar">${bar(ppMax ? ppCur / Math.max(1, ppMax) : 0, 'bar--pp')}<span>${ppMax ? `${Math.max(0, Math.round(ppCur))}/${ppMax}` : '—'}</span></div>
          </div>
        </div>`;
      })
      .join('');
    this.battleHudEl.innerHTML = alliesAll
      .map((c) => {
        const cls = [c.alive ? '' : 'is-down', c.ownerId === this.myId ? 'is-me' : '', c.isMonster ? 'is-monster' : ''].filter(Boolean).join(' ');
        return `<div class="dp-hud-card ${cls}">
          <canvas class="dp-hud__face" data-face="${esc(c.element || 'mars')}" data-hero="${esc(c.hero || '')}" width="44" height="44"></canvas>
          <div class="dp-hud__info">
            <strong>${esc(c.name)}${c.isAgent ? ' <span class="dp-tag">AGENT</span>' : ''}</strong>
            <div class="dp-hud__bar">${bar(c.hp / Math.max(1, c.maxHp), 'bar--hp')}<span>${Math.max(0, Math.round(c.hp))}/${c.maxHp}</span></div>
            ${c.maxPp ? `<div class="dp-hud__bar">${bar(c.pp / Math.max(1, c.maxPp), 'bar--pp')}<span>${Math.max(0, Math.round(c.pp))}/${c.maxPp}</span></div>` : ''}
          </div>
        </div>`;
      })
      .join('') + tameCards;
    this.drawHudFaces();
    this.battleLogEl.innerHTML = this.battleLog.map((l) => `<p>${esc(l)}</p>`).join('');
    this.battleLogEl.scrollTop = this.battleLogEl.scrollHeight;

    const end = this.battleEndInfo;
    if (end) {
      const won = end.result === 'victory';
      const fled = end.result === 'fled';
      const rewardLines = [];
      if (end.rewards) {
        if (end.rewards.exp) rewardLines.push(`+${end.rewards.exp} EXP`);
        if (end.rewards.gold) rewardLines.push(`+${end.rewards.gold} gold`);
        if (Array.isArray(end.rewards.drops) && end.rewards.drops.length) {
          rewardLines.push(`Loot: ${end.rewards.drops.map((d) => `${d.name || d.id}${d.qty > 1 ? ` x${d.qty}` : ''}`).join(', ')}`);
        }
      }
      if (end.transfers) {
        if (end.transfers.loot && end.transfers.loot.length) rewardLines.push(`Took loot: ${end.transfers.loot.map((d) => `${d.name || d.id}${d.qty > 1 ? ` x${d.qty}` : ''}`).join(', ')}`);
        if (end.transfers.exp) rewardLines.push(`Took ${end.transfers.exp} EXP`);
      }
      if (end.kind === 'pvp' && !won) rewardLines.push('You kept your level, stats and gold.');
      this.battleResultEl.hidden = false;
      this.battleResultEl.className = `dp-battle__result ${won || fled ? 'is-win' : 'is-lose'}`;
      this.battleResultEl.innerHTML = `
        <strong>${won ? 'Victory!' : fled ? 'Escaped!' : end.result === 'defeat' ? 'Defeat' : 'Battle over'}</strong>
        ${rewardLines.length ? `<p>${esc(rewardLines.join(' · '))}</p>` : ''}
        <button type="button" class="dp-btn dp-btn--primary" data-dp="battle-close">Return to the depths</button>
      `;
      this.battleMsgEl.textContent = '';
      this.battleCmdsEl.innerHTML = '';
      return;
    }
    this.battleResultEl.hidden = true;
    this.battleResultEl.innerHTML = '';

    if (!me || !me.alive) {
      this.battleMsgEl.textContent = 'You are down. Wait for the round to end.';
      this.battleCmdsEl.innerHTML = '';
      return;
    }
    if (b.phase === 'ended') {
      this.battleMsgEl.textContent = 'Battle over.';
      this.battleCmdsEl.innerHTML = '';
      return;
    }
    const foes = (b.sides?.[foeSide] || []).filter((c) => c.alive && c.hp > 0);
    const allies = (b.sides?.[mySide] || []).filter((c) => c.alive && c.hp > 0);

    if (this.battlePending) {
      const p = this.battlePending;
      const list = p.mode === 'ally' ? allies : foes;
      this.battleMsgEl.textContent = p.mode === 'ally' ? `Pick an ally for ${p.label}.` : `Pick a target for ${p.label}.`;
      this.battleCmdsEl.innerHTML = list
        .map((c) => `<button type="button" class="dp-cmd" data-btarget="${esc(c.id)}">${esc(c.name)} <small>${Math.max(0, Math.round(c.hp))}/${c.maxHp}</small></button>`)
        .join('') + '<button type="button" class="dp-cmd dp-cmd--end" data-bact="end_turn">END TURN</button><button type="button" class="dp-cmd dp-cmd--cancel" data-bcancel="1">Back</button>';
      return;
    }
    if (this.battleWaiting) {
      this.battleMsgEl.textContent = this.battleWaitReason === 'end_turn'
        ? 'Turn ended — waiting for the other side…'
        : 'Action sent — waiting for the other side…';
      this.battleCmdsEl.innerHTML = '';
      return;
    }
    // DRAFT pass 19 (Smokey rule): when the 30 s timer runs out the hero auto-guards; lock the buttons.
    const timeUp = !b.timerPaused && b.expiresAt && b.expiresAt <= Date.now();
    if (timeUp) {
      this.battleMsgEl.textContent = 'Time up — auto-guard.';
      this.battleCmdsEl.innerHTML = '';
      return;
    }
    if (this.battleFormation) {
      // DRAFT pass 19: formation switch is a real battle action on your turn and costs that action.
      const row = me.row === 'front' ? 'front' : 'back';
      const other = row === 'front' ? 'back' : 'front';
      this.battleMsgEl.textContent = `Formation: ${row} row. Front row: +20% attack, monsters aim there first. Switching costs this turn's action.`;
      this.battleCmdsEl.innerHTML =
        `<button type="button" class="dp-cmd dp-cmd--primary" data-bform-row="${other}">Move to ${other} row <small>costs this turn</small></button>` +
        '<button type="button" class="dp-cmd dp-cmd--cancel" data-bform="toggle">Back to battle</button>' +
        '<button type="button" class="dp-cmd dp-cmd--end" data-bact="end_turn">END TURN</button>';
      this.drawHudFaces();
      return;
    }
    if (this.battleSub === 'skill') {
      this.battleMsgEl.textContent = `Skills. PP ${Math.round(me.pp)}/${Math.round(me.maxPp)}.`;
      const cmds = [];
      for (const s of me.skills || []) {
        const can = me.pp >= s.pp;
        cmds.push(`<button type="button" class="dp-cmd" data-bskill="${esc(s.id)}" ${can ? '' : 'disabled'}>${esc(s.name)} <small>${s.pp} PP</small></button>`);
      }
      if (!cmds.length) cmds.push('<button type="button" class="dp-cmd" disabled>No skills</button>');
      cmds.push('<button type="button" class="dp-cmd dp-cmd--end" data-bact="end_turn">END TURN</button>');
      cmds.push('<button type="button" class="dp-cmd dp-cmd--cancel" data-bsub="main">Back</button>');
      this.battleCmdsEl.innerHTML = cmds.join('');
      return;
    }

    if (this.battleSub === 'tame') {
      this.battleMsgEl.textContent = 'Tame abilities and Tame Bursts.';
      const cmds = [];
      for (const d of me.djinn || []) {
        if (d.state === 'set') cmds.push(`<button type="button" class="dp-cmd" data-bdjinn="${esc(d.id)}">Tame: ${esc(d.name)} <small>set</small></button>`);
        else if (d.state === 'standby') cmds.push(`<button type="button" class="dp-cmd" data-bdset="${esc(d.id)}">Set ${esc(d.name)} <small>standby</small></button>`);
        else cmds.push(`<button type="button" class="dp-cmd" disabled>${esc(d.name)} <small>recovering</small></button>`);
      }
      for (const element of Object.keys(SUMMONS)) {
        let count = 0;
        for (const c of b.sides?.[mySide] || []) {
          for (const d of c.djinn || []) if (d.element === element && d.state === 'standby') count += 1;
        }
        for (const tier of SUMMONS[element]) {
          if (count >= tier.cost) {
            cmds.push(`<button type="button" class="dp-cmd" data-bsummon="${element}" data-bcost="${tier.cost}">Tame Burst: ${esc(tier.name)} <small>${tier.cost} standby</small></button>`);
          }
        }
      }
      if (!cmds.length) cmds.push('<button type="button" class="dp-cmd" disabled>No Tames ready</button>');
      cmds.push('<button type="button" class="dp-cmd dp-cmd--end" data-bact="end_turn">END TURN</button>');
      cmds.push('<button type="button" class="dp-cmd dp-cmd--cancel" data-bsub="main">Back</button>');
      this.battleCmdsEl.innerHTML = cmds.join('');
      return;
    }

    if (this.battleSub === 'item') {
      this.battleMsgEl.textContent = 'Use a battle item (Healing Herb or Ether Drop).';
      // DRAFT pass 16 (Hour 8, F6): only whitelisted battle items appear; gear, eggs and loot cannot be eaten.
      const items = (this.character?.loot || []).filter((i) => (i.qty || 1) > 0 && battleItemKind(i.id));
      const cmds = items.map((i) => {
        const kind = battleItemKind(i.id);
        const tag = kind === 'run' ? 'escape' : kind === 'pp' ? '+PP' : 'heal 40';
        return `<button type="button" class="dp-cmd" data-bitem="${esc(i.id)}" data-bkind="${kind}" data-bname="${esc(i.name || i.id)}">${esc(i.name || i.id)} <small>x${i.qty || 1} · ${tag}</small></button>`;
      });
      if (!cmds.length) cmds.push('<button type="button" class="dp-cmd" disabled>No battle items</button>');
      cmds.push('<button type="button" class="dp-cmd dp-cmd--end" data-bact="end_turn">END TURN</button>');
      cmds.push('<button type="button" class="dp-cmd dp-cmd--cancel" data-bsub="main">Back</button>');
      this.battleCmdsEl.innerHTML = cmds.join('');
      return;
    }

    this.battleMsgEl.textContent = `Choose a command. PP ${Math.round(me.pp)}/${Math.round(me.maxPp)}.`;
    const cmds = [
      '<button type="button" class="dp-cmd dp-cmd--primary" data-bact="attack">ATTACK</button>',
      '<button type="button" class="dp-cmd" data-bsub="skill">SKILL</button>',
      `<button type="button" class="dp-cmd" data-bsub="tame">TAME <small>${(me.djinn || []).length}</small></button>`,
      '<button type="button" class="dp-cmd" data-bsub="item">ITEM</button>',
      '<button type="button" class="dp-cmd" data-bact="defend">DEFEND</button>',
      '<button type="button" class="dp-cmd dp-cmd--end" data-bact="end_turn">END TURN</button>',
      '<button type="button" class="dp-cmd" data-bform="toggle">FORMATION</button>',
      `<button type="button" class="dp-cmd" data-bact="run" ${b.kind === 'pvp' ? 'disabled title="You cannot flee a duel"' : ''}>RUN</button>`,
    ];
    this.battleCmdsEl.innerHTML = cmds.join('');
    this.drawHudFaces();
  }

  drawHudFaces() {
    if (!this.battleHudEl) return;
    const sheet = images.heroDown || images.heroBattle;
    const tameSheet = images.huskEgg || null;
    for (const cv of this.battleHudEl.querySelectorAll('canvas.dp-hud__face')) {
      const ctx = cv.getContext('2d');
      if (!ctx) continue;
      const isTame = cv.getAttribute('data-tame') === '1';
      const face = cv.getAttribute('data-face') || cv.getAttribute('data-element') || 'mars';
      ctx.clearRect(0, 0, 44, 44);
      const col = ELEMENT_COLOR[face] || '#b189e0';
      const g = ctx.createLinearGradient(0, 0, 0, 44);
      g.addColorStop(0, 'rgba(255,255,255,0.12)');
      g.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(22, 22, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(22, 22, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.imageSmoothingEnabled = false;
      ctx.save();
      ctx.beginPath();
      ctx.arc(22, 22, 19, 0, Math.PI * 2);
      ctx.clip();
      if (isTame) {
        // Real Tame portrait: Ember Wisp or Baby Husk front view (row 0, col 0).
        const tname = cv.getAttribute('data-tname') || '';
        const ember = /ember|wisp|flare/i.test(tname) || face === 'mars';
        const port = ember && images.emberWispTame ? images.emberWispTame : tameSheet;
        if (port) ctx.drawImage(port, 0, 0, 64, 64, 4, 5, 36, 36);
      } else if (sheet) {
        ctx.drawImage(sheet, 4, 4, 20, 20, 6, 4, 36, 40);
      }
      ctx.restore();
    }
  }

  setTimerPaused(paused) {
    if (!this.battle || this.battleEndInfo) return;
    const next = !!paused;
    if (this.timerPausedSent === next) return;
    this.timerPausedSent = next;
    this.send({ type: 'battle_timer', battleId: this.battle.id, paused: next });
  }

  updateBattleTimer() {
    const el = this.battleTimerEl;
    const b = this.battle;
    if (!el || !b) return;
    if (this.battleEndInfo) {
      el.textContent = 'END';
      el.classList.remove('is-low');
      return;
    }
    if (b.timerPaused) {
      el.textContent = typeof b.pauseLeft === 'number' && b.kind === 'pvp' ? `PAUSED ${Math.ceil(b.pauseLeft / 1000)}s` : 'PAUSED';
      el.classList.remove('is-low');
      return;
    }
    const left = Math.max(0, Math.ceil(((b.expiresAt || Date.now()) - Date.now()) / 1000));
    el.textContent = `0:${String(left).padStart(2, '0')}`;
    el.classList.toggle('is-low', left <= 10);
    if (left <= 0 && !this.battleWaiting && this.battlePending && this.battleMsgEl) this.battleMsgEl.textContent = 'Time up — waiting for the round to end.';
    // DRAFT pass 16 (Hour 8, F19): re-render once when the timer hits zero so the buttons lock.
    if (left <= 0 && !this.battleWaiting && !this.battlePending && this._timeUpRound !== b.round) {
      this._timeUpRound = b.round;
      this.renderBattle();
    }
  }

  // Battle stage (DRAFT, LOP Standard): a separate diagonal battle arena in its own
  // 390x844 design space (Navi formation math), never the dungeon room art and never
  // the dungeon HUD. One feet anchor per unit drives sprite, shadow and damage numbers.
  drawBattleStage(t) {
    const b = this.battle;
    const can = this.battleStage;
    const ctx = this.battleStageCtx;
    if (!b || !can || !ctx) return;
    const rect = can.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(rect.width * dpr);
    const ch = Math.round(rect.height * dpr);
    if (can.width !== cw || can.height !== ch) {
      can.width = cw;
      can.height = ch;
    }
    const W = cw / dpr;
    const H = ch / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    // DRAFT PASS 3 (Navi combat-engine camera): Golden Sun side/diagonal battlefield.
    // Scenery horizon upper, lush ground plane lower; no arch void, no tile grid, no back wall.
    drawGoldenArena(ctx, W, H, t, images.battleArenaForest);

    if (this.battleFormation) {
      ctx.fillStyle = 'rgba(10,8,14,0.72)';
      ctx.fillRect(0, 0, W, H);
      this.drawFormationDiagram(ctx, W, H, this.battleSideOf(this.myCombatant()));
      return;
    }

    const me = this.myCombatant();
    const mySide = this.battleSideOf(me);
    const foeSide = mySide === 'A' ? 'B' : 'A';
    const foes = (b.sides?.[foeSide] || []).slice(0, 8);
    const allies = (b.sides?.[mySide] || []).filter((c) => !c.isMonster).slice(0, 4);
    const { tameRow } = this.formationSlots(mySide);

    // Navi combat-engine formation: party lower-right foreground, Tames second row
    // in front of owner (backs to player), enemies upper-left parallel rows (max 2x4).
    const form = formationPositions(
      { width: W, height: H },
      { party: Math.max(1, allies.length), tames: tameRow.length, enemies: foes.length }
    );

    const pos = {};
    allies.forEach((c, i) => {
      if (form.party[i]) pos[c.id] = { ...form.party[i], unit: c, kind: 'hero' };
    });
    tameRow.forEach((tm, i) => {
      if (form.tames[i]) pos[tm.id] = { ...form.tames[i], unit: tm, kind: 'tame' };
    });
    foes.forEach((c, i) => {
      if (form.enemies[i]) pos[c.id] = { ...form.enemies[i], unit: c, kind: 'enemy' };
    });

    const fx = this.battleFx || { hurt: {}, attack: {} };
    const nowT = performance.now() / 1000;
    const drawList = Object.values(pos).sort((a, b2) => a.z - b2.z);

    const enemySheet = (c) => {
      const name = String(c.name || '').toLowerCase();
      if (c.kind === 'slime' || name.includes('slime')) return images.gloomSlimeAnim || images.gloomSlime || null;
      if (c.kind === 'bat' || name.includes('bat')) return images.caveBat || null;
      if (c.kind === 'wisp' || name.includes('wisp') || name.includes('ember')) return images.emberWisp || null;
      if (c.kind === 'skeleton' || name.includes('sentry')) return images.boneSentry || null;
      if (c.kind === 'golem' || name.includes('golem')) return images.depthGolem || null;
      if (c.kind === 'husk' || name.includes('husk')) return images.dryHusk || null;
      return images.dryHusk || null;
    };
    const heroSheet = (c) => {
      const key = String(c.hero || '').toLowerCase();
      if (key === 'lyra') return images.heroLyra || images.heroBattle;
      if (key === 'fenris') return images.heroFenris || images.heroBattle;
      if (key === 'sellis') return images.heroSellis || images.heroBattle;
      return images.heroBattle || images.heroAldric || null;
    };
    const isEmberTame = (tm) => /ember|wisp|flare/i.test(String(tm.name || '')) || tm.element === 'mars';
    const tameSheet = (tm) => (isEmberTame(tm) ? (images.emberWispTame || images.huskEgg || null) : (images.huskEgg || null));

    for (const p of drawList) {
      const u = p.unit;
      const alive = u.alive !== false && (u.hp == null || u.hp > 0);
      const anchor = anchorSprite({ x: p.x, y: p.y }, { scale: p.scale });
      const hitAt = fx.hurt[u.id];
      const atkAt = fx.attack[u.id];
      const hurtAge = hitAt != null ? nowT - hitAt : 99;
      const isHurt = hurtAge >= 0 && hurtAge < 0.36;
      const atkAge = atkAt != null ? nowT - atkAt : -1;
      const lungeP = atkAge >= 0 && atkAge < 0.42 ? atkAge / 0.42 : -1;
      const lunge = lungeP >= 0 ? Math.sin(Math.PI * lungeP) : 0;
      // Lunge toward the opposing side: enemies right+down, heroes/Tames left+up.
      const dirX = p.side === 'enemy' ? 1 : -1;
      const dirY = p.side === 'enemy' ? 0.55 : -0.55;
      const lx = dirX * lunge * 30 * (W / 390);
      const ly = dirY * lunge * 16 * (H / 844);
      const ax = anchor.feet.x + lx;
      const ay = anchor.feet.y + ly;

      // Contact shadow centred exactly on the feet anchor (never detached).
      ctx.save();
      ctx.fillStyle = 'rgba(12,24,16,0.42)';
      ctx.beginPath();
      ctx.ellipse(anchor.shadow.x + lx, anchor.shadow.y + ly, anchor.shadow.rx, anchor.shadow.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      let sheet = null;
      let row = 0;
      let col = 0;
      const rowsOf = (im) => Math.max(1, Math.floor((im.height || 384) / 64));

      if (p.kind === 'enemy') {
        sheet = enemySheet(u);
        const rws = sheet ? rowsOf(sheet) : 1;
        if (!alive) {
          row = rws >= 3 ? Math.min(2, rws - 1) : 0;
          col = 3;
        } else if (isHurt && rws >= 3) {
          row = 2;
          col = Math.min(3, Math.floor(hurtAge / 0.06));
        } else if (lungeP >= 0 && rws >= 2) {
          row = 1;
          col = Math.min(3, Math.floor(lungeP * 5));
        } else {
          row = 0;
          col = Math.floor(t * 5 + p.x * 0.03) % 4;
        }
      } else if (p.kind === 'tame') {
        sheet = tameSheet(u);
        // Ember wisp sheet is 6 rows (rows 0-2 front, rows 3-5 back view);
        // husk-egg sheet is 3 rows (row 0 front egg, rows 1-2 back view).
        const rws = sheet ? rowsOf(sheet) : 1;
        const baseBack = Math.min(sheet === images.emberWispTame ? 3 : 1, rws - 1);
        const seq = [0, 1, 2, 1];
        col = seq[Math.floor(t * 3.4 + p.x * 0.04) % seq.length];
        if (!alive) {
          row = Math.min(baseBack + 1, rws - 1);
          col = 3;
        } else if (isHurt || lungeP >= 0) {
          row = Math.min(baseBack + 1, rws - 1);
          col = isHurt ? Math.min(3, Math.floor(hurtAge / 0.06)) : Math.min(3, Math.floor(lungeP * 5));
        } else {
          row = baseBack;
        }
      } else {
        sheet = heroSheet(u);
        // hero-battle.png: 5 rows x 4 cols (row 0 idle, 1 attack, 2 cast, 3 hurt/defend, 4 victory/death).
        const rws = sheet ? rowsOf(sheet) : 1;
        const seq = [0, 1, 2, 1];
        col = seq[Math.floor(t * 3 + p.x * 0.03) % seq.length];
        if (!alive) {
          row = rws >= 5 ? 4 : 0;
          col = rws >= 5 ? 3 : 0;
        } else if (isHurt && rws >= 4) {
          row = 3;
          col = Math.floor(hurtAge / 0.06) % 2;
        } else if (lungeP >= 0 && rws >= 2) {
          row = 1;
          col = Math.min(3, Math.floor(lungeP * 4));
        } else {
          row = 0;
        }
      }
      if (sheet) {
        const sw = sheet.width || 256;
        const shh = sheet.height || 384;
        const sx = Math.min(col, Math.floor(sw / 64) - 1) * 64;
        const sy = Math.min(row, Math.floor(shh / 64) - 1) * 64;
        ctx.save();
        ctx.globalAlpha = alive ? 1 : 0.28;
        if (isHurt) ctx.filter = 'brightness(2.6) saturate(0.6)';
        ctx.drawImage(sheet, sx, sy, 64, 64, ax - anchor.width / 2, ay - 62 * p.scale, anchor.width, anchor.height);
        ctx.restore();
      } else {
        ctx.save();
        ctx.fillStyle = alive ? (ELEMENT_COLOR[u.element] || '#b189e0') : 'rgba(120,110,100,0.35)';
        ctx.beginPath();
        ctx.ellipse(ax, ay - anchor.height * 0.4, anchor.width * 0.28, anchor.height * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (p.kind === 'hero') {
        // Small element pip at the feet so multiple heroes read apart without nameplates.
        ctx.save();
        ctx.fillStyle = ELEMENT_COLOR[u.element] || '#f0cf7a';
        ctx.strokeStyle = 'rgba(12,8,16,0.8)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ax, ay + 5, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      p._slot = { x: ax, y: ay - anchor.height - 4 };
    }

    // Floating damage/heal numbers over the correct unit's feet anchor.
    for (const f of this.battleFloaters || []) {
      const age = t - f.born;
      if (age < 0 || age > 0.9) continue;
      const p = pos[f.id];
      if (!p || !p._slot) continue;
      const a = Math.max(0, 1 - age / 0.9);
      const fy = p._slot.y - 10 - age * 30;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = 'bold 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(12,8,16,0.9)';
      ctx.strokeText(f.text, p._slot.x + f.dx, fy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, p._slot.x + f.dx, fy);
      ctx.restore();
    }
  }

  // DRAFT pass 19: side-by-side formation diagram. Switching the party row is a real battle action
  // (data-bform-row buttons below the stage) and costs that turn's action.
  drawFormationDiagram(ctx, W, viewH, mySide) {
    const { tameRow, party } = this.formationSlots(mySide);
    const me = this.myCombatant();
    const partyRow = me && me.row === 'front' ? 'front' : 'back';
    ctx.fillStyle = 'rgba(10,8,14,0.72)';
    ctx.fillRect(0, 0, W, viewH + 10);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe08a';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('FORMATION (side by side)', W * 0.5, 86);
    ctx.fillStyle = '#d9c9a6';
    ctx.font = '11px sans-serif';
    ctx.fillText(`Party: ${partyRow.toUpperCase()} row · Tames: ${partyRow === 'front' ? 'back' : 'front'} row · Front row: +20% attack`, W * 0.5, 106);
    const boxW = Math.max(58, Math.min(96, Math.floor((W - 52 - 18) / 4)));
    const boxH = 86;
    const gap = 6;
    const rowX = (n) => W * 0.5 - (n * boxW + (n - 1) * gap) / 2;
    const drawRow = (label, items, y, kind) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#d9c9a6';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(label, 26, y - 12);
      for (let i = 0; i < 4; i += 1) {
        const x = rowX(4) + i * (boxW + gap);
        const it = items[i];
        ctx.fillStyle = it ? 'rgba(40,32,54,0.92)' : 'rgba(24,20,32,0.6)';
        ctx.strokeStyle = it ? '#ffd27a' : 'rgba(160,140,110,0.35)';
        ctx.lineWidth = 2;
        ctx.fillRect(x, y, boxW, boxH);
        ctx.strokeRect(x, y, boxW, boxH);
        ctx.textAlign = 'center';
        ctx.fillStyle = it ? '#bfe4ff' : '#8a7f70';
        ctx.font = 'bold 10px sans-serif';
        const slotLabel = kind === 'tame' ? `TAME T${i + 1}` : `PLAYER P${i + 1}`;
        ctx.fillText(slotLabel, x + boxW / 2, y + 16);
        if (it) {
          ctx.fillStyle = '#fff6dd';
          ctx.font = 'bold 11px sans-serif';
          ctx.fillText(String(it.name || 'Tame').slice(0, 11), x + boxW / 2, y + 38);
          ctx.fillStyle = it.state === 'standby' ? '#ffe08a' : '#a9d6ff';
          ctx.font = '9px sans-serif';
          ctx.fillText(kind === 'tame' ? (it.state || 'set') : (it.id ? String(it.id).slice(-10) : ''), x + boxW / 2, y + 54);
          if (kind === 'tame') {
            ctx.fillStyle = ELEMENT_COLOR[it.element] || '#b189e0';
            ctx.beginPath();
            ctx.arc(x + boxW / 2, y + 68, 8, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = '#8a7f70';
          ctx.font = '10px sans-serif';
          ctx.fillText('empty', x + boxW / 2, y + 46);
        }
      }
    };
    const topIsParty = partyRow === 'front';
    drawRow(topIsParty ? 'FRONT ROW — PARTY (side by side)' : 'FRONT ROW — TAMES (backs to camera)', topIsParty ? party : tameRow, 150, topIsParty ? 'party' : 'tame');
    drawRow(topIsParty ? 'BACK ROW — TAMES (backs to camera)' : 'BACK ROW — PARTY (side by side)', topIsParty ? tameRow : party, 290, topIsParty ? 'tame' : 'party');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#bfb39c';
    ctx.font = '10px sans-serif';
    ctx.fillText(`Party row: ${partyRow.toUpperCase()}. Pick a row below to switch (costs this turn's action).`, W * 0.5, 420);
    ctx.fillStyle = '#d9c9a6';
    ctx.font = '11px sans-serif';
    ctx.fillText('Tap "Back to battle" to return without spending the turn.', W * 0.5, 440);
  }

  sendBattleAction(action) {
    if (!this.battle) return;
    this.battlePending = null;
    this.battleSub = null;
    this.battleFormation = false;
    // DRAFT PASS 3: never leave the server timer PAUSED when an action is sent.
    if (this.timerPausedSent) this.setTimerPaused(false);
    const ok = this.send({ type: 'battle_action', battleId: this.battle.id, action });
    if (!ok) {
      this.battleWaiting = false;
      this.battleMsgEl.textContent = 'Connection lost. Reconnect and try again.';
      this.renderBattle();
      return;
    }
    this.battleWaiting = true;
    this.renderBattle();
  }

  onBattleCommand(target) {
    const me = this.myCombatant();
    if (!me || !this.battle || this.battleEndInfo) return;
    const b = this.battle;
    const mySide = this.battleSideOf(me);
    const foeSide = mySide === 'A' ? 'B' : 'A';
    const foes = (b.sides?.[foeSide] || []).filter((c) => c.alive && c.hp > 0);
    const allies = (b.sides?.[mySide] || []).filter((c) => c.alive && c.hp > 0);

    const subBtn = target.closest('[data-bsub]');
    if (subBtn) {
      this.battleSub = subBtn.getAttribute('data-bsub') === 'main' ? null : subBtn.getAttribute('data-bsub');
      this.battlePending = null;
      this.renderBattle();
      return;
    }
    const formRowBtn = target.closest('[data-bform-row]');
    if (formRowBtn) {
      this.sendBattleAction({ type: 'formation', row: formRowBtn.getAttribute('data-bform-row') });
      return;
    }
    const formBtn = target.closest('[data-bform]');
    if (formBtn) {
      this.battleFormation = !this.battleFormation;
      this.renderBattle();
      return;
    }
    const targetBtn = target.closest('[data-btarget]');
    if (targetBtn) {
      const id = targetBtn.getAttribute('data-btarget');
      const p = this.battlePending;
      if (!p) return;
      const action = { ...p.action };
      if (p.mode === 'ally') action.targetId = id;
      else action.targetId = id;
      this.sendBattleAction(action);
      return;
    }
    if (target.closest('[data-bcancel]')) {
      this.battlePending = null;
      this.renderBattle();
      return;
    }
    const actBtn = target.closest('[data-bact]');
    if (actBtn) {
      const kind = actBtn.getAttribute('data-bact');
      if (kind === 'attack') {
        if (foes.length === 1) this.sendBattleAction({ type: 'attack', targetId: foes[0].id });
        else {
          this.battlePending = { mode: 'foe', label: 'Attack', action: { type: 'attack' } };
          this.renderBattle();
        }
      } else if (kind === 'defend') {
        this.sendBattleAction({ type: 'defend' });
      } else if (kind === 'end_turn') {
        this.sendBattleAction({ type: 'end_turn' });
      } else if (kind === 'run') {
        this.sendBattleAction({ type: 'run' });
      }
      return;
    }
    const itemBtn = target.closest('[data-bitem]');
    if (itemBtn) {
      const itemId = itemBtn.getAttribute('data-bitem');
      const kind = itemBtn.getAttribute('data-bkind') || 'heal';
      const itemName = itemBtn.getAttribute('data-bname') || itemId;
      if (kind === 'run') {
        this.sendBattleAction({ type: 'item', itemId, itemName });
      } else if (allies.length === 1) {
        this.sendBattleAction({ type: 'item', itemId, itemName, targetId: allies[0].id });
      } else {
        this.battlePending = { mode: 'ally', label: itemName, action: { type: 'item', itemId, itemName } };
        this.renderBattle();
      }
      return;
    }
    const skillBtn = target.closest('[data-bskill]');
    if (skillBtn) {
      const skillId = skillBtn.getAttribute('data-bskill');
      const skill = (me.skills || []).find((s) => s.id === skillId);
      if (!skill) return;
      if (skill.target === 'allEnemies') this.sendBattleAction({ type: 'skill', skillId });
      else if (skill.target === 'ally') {
        if (allies.length === 1) this.sendBattleAction({ type: 'skill', skillId, targetId: allies[0].id });
        else {
          this.battlePending = { mode: 'ally', label: skill.name, action: { type: 'skill', skillId } };
          this.renderBattle();
        }
      } else if (foes.length === 1) this.sendBattleAction({ type: 'skill', skillId, targetId: foes[0].id });
      else {
        this.battlePending = { mode: 'foe', label: skill.name, action: { type: 'skill', skillId } };
        this.renderBattle();
      }
      return;
    }
    const djinnBtn = target.closest('[data-bdjinn]');
    if (djinnBtn) {
      const djinnId = djinnBtn.getAttribute('data-bdjinn');
      if (foes.length === 1) this.sendBattleAction({ type: 'djinn', djinnId, targetId: foes[0].id });
      else {
        this.battlePending = { mode: 'foe', label: 'Tame strike', action: { type: 'djinn', djinnId } };
        this.renderBattle();
      }
      return;
    }
    const dsetBtn = target.closest('[data-bdset]');
    if (dsetBtn) {
      this.sendBattleAction({ type: 'dset', djinnId: dsetBtn.getAttribute('data-bdset') });
      return;
    }
    const summonBtn = target.closest('[data-bsummon]');
    if (summonBtn) {
      this.sendBattleAction({ type: 'summon', element: summonBtn.getAttribute('data-bsummon'), cost: Number(summonBtn.getAttribute('data-bcost')) });
    }
  }

  // ---------- Click routing ----------

  onClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const heroBtn = target.closest('[data-hero]');
    if (heroBtn) {
      this.selectedHero = heroBtn.getAttribute('data-hero');
      this.renderHeroes();
      return;
    }
    if (this.battle && !this.battleEl.hidden) {
      if (target.closest('[data-dp="battle-close"]')) {
        // DRAFT PASS 3 (CRITICAL remount): after victory/RUN/defeat the dungeon HUD,
        // D-pad, Interact and Leave must come back without a reload.
        const el = this.battleEl;
        el.classList.add('is-closing');
        this.battle = null;
        this.battleEndInfo = null;
        this.battlePending = null;
        this.battleSub = null;
        this.battleWaiting = false;
        this.battleWaitReason = '';
        this.battleFormation = false;
        this.timerPausedSent = false;
        this.battleResultEl.hidden = true;
        this.battleResultEl.innerHTML = '';
        this.el.classList.remove('is-battle');
        this.stopInput();
        playMusic('dark');
        this.refreshStatus();
        this.refreshActions();
        window.setTimeout(() => {
          el.classList.remove('is-closing');
          if (!this.battle) {
            el.hidden = true;
            this.refreshStatus();
            this.refreshActions();
          }
        }, 220);
        return;
      }
      if (target.closest('.dp-battle__cmds')) {
        this.onBattleCommand(target);
        return;
      }
    }
    const dpBtn = target.closest('[data-dp]');
    if (dpBtn) {
      const action = dpBtn.getAttribute('data-dp');
      if (action === 'back') this.game.closeDepths();
      else if (action === 'enter') this.enterDepths();
      else if (action === 'continue') this.continueHero();
      else if (action === 'leave') this.game.closeDepths();
      else if (action === 'reconnect') this.connectSocket();
      else if (action === 'interact') this.doInteract();
      else if (action === 'challenge') {
        if (this.challengeTarget) this.send({ type: 'challenge', targetId: this.challengeTarget });
      } else if (action === 'dev') {
        if (this.devEl) this.devEl.hidden = !this.devEl.hidden;
      } else if (action === 'dev-close') {
        if (this.devEl) this.devEl.hidden = true;
      } else if (action === 'dev-teleport') {
        const depth = Math.max(1, Math.floor(Number(this.el.querySelector('#dp-dev-depth')?.value) || 1));
        const roomIndex = Math.max(0, Math.min((this.floor?.rooms?.length || 3) - 1, Math.floor(Number(this.el.querySelector('#dp-dev-room')?.value) || 0)));
        this.send({ type: 'dev_action', action: 'teleport', depth, roomIndex });
        if (this.devEl) this.devEl.hidden = true;
      } else if (action === 'dev-spawn') {
        const name = String(this.el.querySelector('#dp-dev-spawn-item')?.value || '').trim();
        const qty = Math.max(1, Math.floor(Number(this.el.querySelector('#dp-dev-spawn-qty')?.value) || 1));
        if (!name) {
          this.addLog('Enter an item name to spawn.');
        } else {
          this.send({ type: 'dev_action', action: 'spawn', name, qty });
        }
      } else if (action === 'dev-use') {
        const name = String(this.el.querySelector('#dp-dev-use-item')?.value || '').trim();
        if (!name) {
          this.addLog('Enter an item name or id to use.');
        } else {
          this.send({ type: 'dev_action', action: 'use', name });
        }
      } else if (action === 'dev-trade') {
        const toCharId = this.devTradeToEl ? this.devTradeToEl.value : '';
        const name = String(this.el.querySelector('#dp-dev-trade-item')?.value || '').trim();
        const qty = Math.max(1, Math.floor(Number(this.el.querySelector('#dp-dev-trade-qty')?.value) || 1));
        if (!toCharId) {
          this.addLog('No one in the room to trade with.');
        } else if (!name) {
          this.addLog('Enter an item name to trade.');
        } else {
          this.send({ type: 'dev_action', action: 'trade', toCharId, name, qty });
        }
      }
      return;
    }
    if (target === this.continueEl) {
      this.continueHero();
      return;
    }
    if (target.id === 'dp-canvas' && this.room && !this.battle) {
      this.handleCanvasClick(event);
    }
  }

  interactTarget(kind, id) {
    if (kind === 'enemy') {
      const enemy = (this.room?.enemies || []).find((e) => e.id === id && e.alive !== false && e.hp !== 0);
      if (!enemy) return;
      this.send({ type: 'interact', target: 'enemy', id });
      return;
    }
    const point = this.room && this.room[kind];
    if (!point || point.roomIndex !== this.room.roomIndex) return;
    this.send({ type: 'interact', target: kind });
  }

  // ---------- Tap / click to move (DRAFT pass 14, Hour 6) ----------
  // Clicking the floor walks the hero there; clicking a monster, the chest or the ladder walks into range
  // and then acts. Steering is local (4 directions, checks room solids); the server still moves the hero.

  clearAutoMove() {
    // DRAFT pass 14 follow-up (Hour 6 review): clearing always releases the server input too,
    // so a room change or descend during a walk cannot leave the hero sliding on its own.
    this.haltAutoInput();
    this.moveTarget = null;
    this.moveDirSent = null;
    this.moveSlide = null;
    this.moveLastPos = null;
  }

  haltAutoInput() {
    const had = !!this.moveDirSent;
    this.moveDirSent = null;
    if (had && this.ws) this.send({ type: 'input', dir: null, moving: false });
  }

  roomBoundsNow() {
    const b = this.floor?.rooms?.[this.room?.roomIndex ?? 0]?.bounds;
    if (b && Number.isFinite(b.minX)) return b;
    return { minX: 118, maxX: 680, minY: 76, maxY: 444 };
  }

  solidAt(x, y, pad = HERO_RADIUS + 2) {
    for (const s of this.room?.solids || []) {
      const sx = Number(s.x) || 0;
      const sy = Number(s.y) || 0;
      const sw = Number(s.w ?? s.width) || 0;
      const sh = Number(s.h ?? s.height) || 0;
      if (x > sx - pad && x < sx + sw + pad && y > sy - pad && y < sy + sh + pad) return true;
    }
    return false;
  }

  clampWalkPoint(x, y, me, allowDoor = true) {
    const b = this.roomBoundsNow();
    const m = HERO_RADIUS + 3;
    let tx = Math.min(b.maxX - m, Math.max(b.minX + m, x));
    const ty = Math.min(b.maxY - m, Math.max(b.minY + m, y));
    // Tapping a doorway walks through it: the goal sits past the door trigger, and the server changes room.
    // DRAFT pass 14 (Hour 6, F53b): a prop can cover part of the doorway, so find the nearest open lane at the wall.
    const door = allowDoor && this.room?.doorEast && x > b.maxX - 36 ? 'east' : allowDoor && this.room?.doorWest && x < b.minX + 36 ? 'west' : null;
    if (door) {
      const wallX = door === 'east' ? b.maxX - HERO_RADIUS - 1 : b.minX + HERO_RADIUS + 1;
      const edgeX = door === 'east' ? b.maxX - 2 : b.minX + 2;
      const lane = (yy) => !this.solidAt(wallX, yy, HERO_RADIUS + 2) && !this.solidAt(edgeX, yy, HERO_RADIUS);
      const y0 = Math.min(b.maxY - m, Math.max(b.minY + m, y));
      for (let off = 0; off <= 200; off += 8) {
        for (const yy of off === 0 ? [y0] : [y0 - off, y0 + off]) {
          if (yy < b.minY + m || yy > b.maxY - m) continue;
          if (lane(yy)) return { x: door === 'east' ? b.maxX - 4 : b.minX + 4, y: yy, door: true };
        }
      }
    }
    if (!this.solidAt(tx, ty, HERO_RADIUS + 1)) return { x: tx, y: ty };
    let bestPt = null;
    let bestScore = Infinity;
    for (let r = 16; r <= 96 && !bestPt; r += 16) {
      for (let a = 0; a < 12; a += 1) {
        const ang = (a * Math.PI) / 6;
        const px = Math.min(b.maxX - m, Math.max(b.minX + m, tx + Math.cos(ang) * r));
        const py = Math.min(b.maxY - m, Math.max(b.minY + m, ty + Math.sin(ang) * r));
        if (this.solidAt(px, py, HERO_RADIUS + 1)) continue;
        const score = Math.hypot(px - tx, py - ty) + 0.35 * Math.hypot(px - me.x, py - me.y);
        if (score < bestScore) {
          bestScore = score;
          bestPt = { x: px, y: py };
        }
      }
    }
    return bestPt;
  }

  startAutoMove(x, y, act = null, door = false) {
    const me = this.findMeInRoom() || this.character;
    if (!me) return;
    this.clearAutoMove();
    this.moveTarget = { x, y, act, door: !!door && !act };
    this.moveLastPos = { x: me.x, y: me.y, t: performance.now() };
  }

  updateAutoMove(now) {
    const mt = this.moveTarget;
    if (!mt) return;
    if (this.pressed.size > 0) {
      this.clearAutoMove();
      return;
    }
    const me = this.findMeInRoom() || this.character;
    if (!me) {
      this.haltAutoInput();
      this.clearAutoMove();
      return;
    }
    const dx = mt.x - me.x;
    const dy = mt.y - me.y;
    // A door target never counts as "arrived": keep pushing into the doorway until the server changes room.
    if (!mt.door && Math.hypot(dx, dy) <= 10) {
      const act = mt.act;
      this.haltAutoInput();
      this.clearAutoMove();
      if (act) {
        const targetNow = act.kind === 'enemy' ? (this.room?.enemies || []).find((e) => e.id === act.id) : this.room?.[act.kind];
        if (targetNow && Math.hypot(me.x - targetNow.x, me.y - targetNow.y) <= 112) this.interactTarget(act.kind, act.id);
        else if (targetNow) this.addLog('Move closer.');
      }
      return;
    }
    const xAxis = Math.abs(dx) > 4 ? (dx > 0 ? 'right' : 'left') : null;
    const yAxis = Math.abs(dy) > 4 ? (dy > 0 ? 'down' : 'up') : null;
    const xFirst = Math.abs(dx) >= Math.abs(dy);
    const primary = xFirst ? xAxis : yAxis;
    const secondary = xFirst ? yAxis : xAxis;
    const look = 22;
    const b = this.roomBoundsNow();
    const free = (dir) => {
      const v = DIR_VEC[dir];
      const nx = me.x + v.x * look;
      const ny = me.y + v.y * look;
      // The two side doors are walk-through points: allow walking past the wall when heading into them.
      if (dir === 'right' && this.room?.doorEast && ny >= b.minY - 16 && ny <= b.maxY + 16) return !this.solidAt(nx, ny, HERO_RADIUS - 2);
      if (dir === 'left' && this.room?.doorWest && ny >= b.minY - 16 && ny <= b.maxY + 16) return !this.solidAt(nx, ny, HERO_RADIUS - 2);
      if (nx < b.minX + 2 || nx > b.maxX - 2 || ny < b.minY + 2 || ny > b.maxY - 2) return false;
      return !this.solidAt(nx, ny, HERO_RADIUS - 2);
    };
    let dir = null;
    if (primary && free(primary)) {
      dir = primary;
      this.moveSlide = null;
    } else {
      // Blocked on the main axis: slide along the obstacle until the main axis opens again.
      if (this.moveSlide && free(this.moveSlide)) {
        dir = this.moveSlide;
      } else {
        this.moveSlide = null;
        const perp = primary === 'left' || primary === 'right' ? ['up', 'down'] : ['left', 'right'];
        const order = [];
        if (secondary) order.push(secondary);
        for (const p of perp) if (!order.includes(p)) order.push(p);
        for (const o of order) {
          if (free(o)) {
            dir = o;
            this.moveSlide = o;
            break;
          }
        }
      }
    }
    if (!dir) {
      this.haltAutoInput();
      const act = mt.act;
      const close = Math.hypot(dx, dy) <= 26;
      this.clearAutoMove();
      if (close) {
        if (act) {
          const targetNow = act.kind === 'enemy' ? (this.room?.enemies || []).find((e) => e.id === act.id) : this.room?.[act.kind];
          if (targetNow && Math.hypot(me.x - targetNow.x, me.y - targetNow.y) <= 112) this.interactTarget(act.kind, act.id);
        }
      } else {
        this.addLog('That spot is blocked. Tap another spot or use the D-pad.');
      }
      return;
    }
    if (this.moveDirSent !== dir) {
      this.lastDir = dir;
      this.sendInput(dir, true);
      this.moveDirSent = dir;
    }
    const last = this.moveLastPos || { x: me.x, y: me.y, t: now };
    if (Math.hypot(me.x - last.x, me.y - last.y) > 1.5) {
      this.moveLastPos = { x: me.x, y: me.y, t: now };
    } else if (now - last.t > 900) {
      this.haltAutoInput();
      this.clearAutoMove();
      this.addLog('The way is blocked. Tap another spot or use the D-pad.');
    }
  }

  handleCanvasClick(event) {
    const rect = this.canvas.getBoundingClientRect();
    const view = this.viewState;
    if (!view || !rect.width || !rect.height) return;
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    const wx = view.fit ? (px - (view.ox || 0)) / view.scale : view.camX + (px - rect.width / 2) / view.scale;
    const wy = view.fit ? (py - (view.oy || 0)) / view.scale : view.camY + (py - rect.height / 2) / view.scale;
    // Taps outside the drawn room frame (the dark stone around it) do nothing.
    if (wx < 0 || wy < 0 || wx > 768 || wy > 512) return;
    const me = this.findMeInRoom() || this.character;
    if (!me) return;
    // Hit radius: at least 46 world px, and at least ~30 CSS px on small screens (finger friendly).
    const hit = Math.max(46, 30 / Math.max(0.2, view.scale || 1));
    let best = null;
    let bestD = hit;
    for (const e of this.room.enemies || []) {
      if (e.alive === false || e.hp === 0) continue;
      const d = Math.hypot(wx - e.x, wy - e.y);
      if (d <= bestD) {
        bestD = d;
        best = { kind: 'enemy', id: e.id, x: e.x, y: e.y };
      }
    }
    if (this.room.chest && this.room.chest.roomIndex === this.room.roomIndex) {
      const d = Math.hypot(wx - this.room.chest.x, wy - this.room.chest.y);
      if (d <= bestD) {
        bestD = d;
        best = { kind: 'chest', id: '', x: this.room.chest.x, y: this.room.chest.y };
      }
    }
    if (this.room.ladder && this.room.ladder.roomIndex === this.room.roomIndex) {
      const d = Math.hypot(wx - this.room.ladder.x, wy - this.room.ladder.y);
      if (d <= bestD) {
        bestD = d;
        best = { kind: 'ladder', id: '', x: this.room.ladder.x, y: this.room.ladder.y };
      }
    }
    if (best) {
      const dx = me.x - best.x;
      const dy = me.y - best.y;
      const dd = Math.hypot(dx, dy);
      if (dd <= 96) {
        this.interactTarget(best.kind, best.id);
        return;
      }
      // Stop 78 px from the target: inside the 110 px interact range.
      const stop = 78;
      // A walk-up goal is a floor point near the target: never treat it as a doorway exit.
      const pt = this.clampWalkPoint(best.x + (dx / (dd || 1)) * stop, best.y + (dy / (dd || 1)) * stop, me, false);
      if (!pt) {
        this.addLog('Move closer.');
        return;
      }
      this.startAutoMove(pt.x, pt.y, { kind: best.kind, id: best.id }, false);
      return;
    }
    const pt = this.clampWalkPoint(wx, wy, me);
    if (!pt) return;
    if (Math.hypot(me.x - pt.x, me.y - pt.y) <= 6) return;
    this.startAutoMove(pt.x, pt.y, null, !!pt.door);
  }

  // ---------- Canvas ----------

  resizeCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.positionLog();
  }

  frame(now) {
    if (this.closed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastT) / 1000));
    this.lastT = now;
    if (this.view === 'play' && !this.playEl.hidden) {
      if (!this.battle || this.battleEl.hidden) this.updateAutoMove(now);
      this.draw(now / 1000);
    }
    if (this.battle && !this.battleEl.hidden) {
      this.drawBattleStage(now / 1000);
      this.updateBattleTimer();
    }
    this.raf = requestAnimationFrame(this.frame);
  }

  drawDungeonScene(ctx, t, room, roomInfo) {
    const theme = this.floor?.theme || {
      floorA: '#302a23', floorB: '#28221c', grout: 'rgba(0,0,0,0.28)', wall: '#4d3f2d', wallDark: '#161109',
      accent: '#f0c97a', glow: 'rgba(240,201,122,0.16)',
    };
    const depth = this.floor?.depth || 1;
    const drawGlow = (x, y, r, alpha) => {
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, `rgba(255,214,140,${alpha})`);
      g.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    // DRAFT pass 14 (Hour 6, F45b): labels and bars keep ~10 CSS px on screen, also on phone-sized rooms.
    const k = this.labelK || 1;
    const tag = (x, y, text, color, bg = 'rgba(10,8,6,0.74)') => {
      ctx.font = `bold ${Math.round(10 * k)}px sans-serif`;
      ctx.textAlign = 'center';
      const w = ctx.measureText(text).width + 10 * k;
      ctx.fillStyle = bg;
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(x - w / 2, y - 11 * k, w, 14 * k, 4 * k);
        ctx.fill();
      } else ctx.fillRect(x - w / 2, y - 11 * k, w, 14 * k);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    };
    // Backdrop + stone tile floor. Depth 2 (Cinderroot) and depth 3 (Moonspore) use Navi's lush sheets (DRAFT).
    const lush = depth === 1 ? images.floorLush1 : depth === 2 ? images.floorLush2 : depth === 3 ? images.floorLush3 : depth === 5 ? images.floorLush5 : depth === 6 ? images.floorLush6 : depth === 7 ? images.floorLush7 : depth === 8 ? images.floorLush8 : depth === 9 ? images.floorLush9 : depth === 10 ? images.floorLush10 : depth === 11 ? images.floorLush11 : depth === 12 ? images.floorLush12 : depth === 13 ? images.floorLush13 : depth === 14 ? images.floorLush14 : depth === 15 ? images.floorLush15 : depth === 16 ? images.floorLush16 : depth === 17 ? images.floorLush17 : depth === 18 ? images.floorLush18 : depth === 19 ? images.floorLush19 : depth === 20 ? images.floorLush20 : depth === 21 ? images.floorLush21 : depth === 22 ? images.floorLush22 : depth === 23 ? images.floorLush23 : depth === 24 ? images.floorLush24 : depth === 25 ? images.floorLush25 : depth === 26 ? images.floorLush26 : depth === 27 ? images.floorLush27 : depth === 28 ? images.floorLush28 : depth === 29 ? images.floorLush29 : depth === 30 ? images.floorLush30 : depth === 31 ? images.floorLush31 : depth === 32 ? images.floorLush32 : depth === 33 ? images.floorLush33 : depth === 34 ? images.floorLush34 : depth === 35 ? images.floorLush35 : null;
    if (lush) {
      const ri = roomInfo?.roomIndex ?? room?.roomIndex ?? 0;
      // DRAFT per-floor crops [x, y, w, h] in sheet pixels (sheets are 1792x1344).
      // Floors 5 and 7 rooms sit apart on the sheet, so crops zoom into each painted room
      // to avoid black gaps. Floors 10 and 11 use Navi's per-room crop_rect values.
      const LUSH_CROPS = {
        5: [[48, 482, 414, 296], [270, 290, 398, 265], [652, 462, 408, 272]],
        7: [[150, 540, 340, 227], [290, 480, 370, 247], [645, 500, 408, 272]],
        10: [[484, 806, 824, 511], [538, 363, 716, 470], [556, 20, 681, 343]],
        11: [[466, 833, 860, 497], [520, 336, 752, 524], [556, 13, 681, 336]],
        12: [[556, 846, 680, 430], [520, 323, 752, 538], [620, 40, 552, 300]],
        13: [[556, 846, 680, 430], [520, 323, 752, 538], [620, 40, 552, 300]],
      };
      // 5-room layout floors: server sends the room's normalized crop_rect from Navi's JSON.
      const rc = roomInfo?.crop && roomInfo.crop.length === 4 ? roomInfo.crop : null;
      const jsonCrop = rc ? [rc[0] * 1792, rc[1] * 1344, (rc[2] - rc[0]) * 1792, (rc[3] - rc[1]) * 1344] : null;
      const crop = jsonCrop || (LUSH_CROPS[depth] && LUSH_CROPS[depth][ri]) || [ri === 0 ? 0 : ri === 1 ? 396 : 792, ri === 0 ? 644 : ri === 1 ? 322 : 644, 1000, 700];
      const cw = crop[2];
      const ch = crop[3];
      const cx = crop[0];
      const cy = crop[1];
      ctx.fillStyle = '#07050a';
      ctx.fillRect(0, 0, 768, 512);
      ctx.drawImage(lush, cx, cy, cw, ch, 0, 0, 768, 512);
      this._backdrop = { img: lush, cx, cy, cw, ch };
      ctx.fillStyle = 'rgba(6,4,12,0.10)';
      ctx.fillRect(0, 0, 768, 512);
      // Painted-door glow at the room edge so doorways read on the lush art.
      const b = roomInfo?.bounds || { minY: 56, maxY: 456 };
      const doorMidY = (b.minY + b.maxY) / 2;
      const pulseD = 0.40 + 0.14 * Math.sin(t * 3);
      const doorGlow = (side) => {
        if (!roomInfo?.doorWest && !roomInfo?.doorEast) return;
        const west = side === 'west';
        const x0 = west ? 0 : 768;
        const g = ctx.createLinearGradient(x0, 0, x0 + (west ? 70 : -70), 0);
        g.addColorStop(0, `rgba(255,214,140,${pulseD})`);
        g.addColorStop(1, 'rgba(255,214,140,0)');
        ctx.fillStyle = g;
        ctx.fillRect(west ? 0 : 698, doorMidY - 46, 70, 92);
      };
      if (roomInfo?.doorWest) doorGlow('west');
      if (roomInfo?.doorEast) doorGlow('east');
    } else {
      ctx.fillStyle = theme.wallDark;
      ctx.fillRect(0, 0, 768, 512);
      for (let ty = 1; ty < 15; ty += 1) {
        for (let tx = 1; tx < 23; tx += 1) {
          const even = (tx + ty) % 2 === 0;
          ctx.fillStyle = even ? theme.floorA : theme.floorB;
          ctx.fillRect(tx * 32, ty * 32, 32, 32);
          ctx.fillStyle = 'rgba(255,255,255,0.04)';
          ctx.fillRect(tx * 32, ty * 32, 32, 2);
          ctx.fillStyle = theme.grout;
          ctx.fillRect(tx * 32, ty * 32 + 30, 32, 2);
          ctx.fillRect(tx * 32 + 30, ty * 32, 2, 32);
          if ((tx * 7 + ty * 13 + depth * 5) % 11 === 0) {
            ctx.fillStyle = 'rgba(0,0,0,0.2)';
            ctx.fillRect(tx * 32 + 8, ty * 32 + 11, 12, 3);
          }
        }
      }
    }
    // Arena ring, spawn seal, chest dais and starry ladder pit (skipped on lush art: Navi report #10 debug visuals)
    const entry = roomInfo.entry || { x: 96, y: 256 };
    if (!lush) {
    const ringCx = 384;
    const ringCy = 256;
    ctx.strokeStyle = 'rgba(240,201,122,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(ringCx, ringCy, 96, 58, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,201,122,0.12)';
    ctx.beginPath();
    ctx.ellipse(ringCx, ringCy, 66, 40, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(240,201,122,0.1)';
    ctx.beginPath();
    ctx.ellipse(ringCx, ringCy, 26, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    const sealPulse = 0.35 + 0.2 * Math.sin(t * 3);
    const sg = ctx.createRadialGradient(entry.x, entry.y, 2, entry.x, entry.y, 34);
    sg.addColorStop(0, `rgba(255,214,120,${sealPulse + 0.25})`);
    sg.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(entry.x, entry.y, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,224,150,${sealPulse + 0.25})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(entry.x, entry.y, 22, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + t * 0.3;
      ctx.beginPath();
      ctx.moveTo(entry.x + Math.cos(a) * 13, entry.y + Math.sin(a) * 13);
      ctx.lineTo(entry.x + Math.cos(a) * 20, entry.y + Math.sin(a) * 20);
      ctx.stroke();
    }
    }
    const fChest = this.floor?.chest;
    if (fChest && !lush) {
      ctx.fillStyle = 'rgba(240,201,122,0.08)';
      ctx.beginPath();
      ctx.ellipse(fChest.x, fChest.y + 6, 54, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240,201,122,0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    const fLadder = this.floor?.ladder;
    if (fLadder && lush) {
      if (fLadder.unlocked) drawGlow(fLadder.x, fLadder.y, 40, 0.2);
    } else if (fLadder) {
      ctx.fillStyle = 'rgba(16,8,34,0.85)';
      ctx.beginPath();
      ctx.ellipse(fLadder.x, fLadder.y, 42, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 9; i += 1) {
        const a = i * 2.4 + t * 0.2;
        const rr = 8 + (i % 4) * 6;
        ctx.fillStyle = `rgba(210,170,255,${0.35 + 0.3 * Math.sin(t * 2 + i)})`;
        ctx.fillRect(fLadder.x + Math.cos(a) * rr - 1, fLadder.y + Math.sin(a) * rr * 0.6 - 1, 2, 2);
      }
    }
    // Outer wall bricks (skipped on lush art which paints its own walls)
    if (!lush) {
    const brick = (x, y, w, h) => {
      ctx.fillStyle = theme.wall;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(x, y, w, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(x, y + h - 3, w, 3);
    };
    for (let x = 0; x < 768; x += 48) {
      brick(x + 1, 0, 46, 15);
      brick(x + 25, 16, 46, 15);
      brick(x + 1, 481, 46, 15);
      brick(x + 25, 497, 46, 15);
    }
    for (let y = 32; y < 480; y += 32) {
      brick(0, y + 1, 15, 30);
      brick(16, y + 17, 15, 30);
      brick(753, y + 1, 15, 30);
      brick(737, y + 17, 15, 30);
    }
    }
    // Doorways with warm glow
    const doorY = 256;
    const drawDoor = (side) => {
      if (lush) return;
      const west = side === 'west';
      const x = west ? 0 : 736;
      ctx.fillStyle = '#070605';
      ctx.fillRect(x, doorY - 50, 32, 100);
      const grad = ctx.createLinearGradient(x, 0, x + 32, 0);
      const pulse = 0.45 + 0.15 * Math.sin(t * 3 + (west ? 0 : 1.4));
      grad.addColorStop(west ? 0 : 1, 'rgba(255,220,150,0)');
      grad.addColorStop(west ? 1 : 0, `rgba(255,220,150,${pulse})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x, doorY - 46, 32, 92);
      ctx.strokeStyle = theme.wall;
      ctx.lineWidth = 4;
      ctx.beginPath();
      const fx = west ? 30 : 738;
      ctx.moveTo(fx, doorY - 50);
      ctx.lineTo(fx, doorY + 50);
      ctx.stroke();
    };
    if (roomInfo.doorWest) drawDoor('west');
    if (roomInfo.doorEast) drawDoor('east');
    // Room props (skipped on lush art: the painted room already has torches, banners, rubble)
    if (!lush) for (const pr of roomInfo.props || []) {
      const px = pr.x;
      const py = pr.y;
      if (pr.kind === 'torch') {
        const flick = 0.82 + 0.18 * Math.sin(t * 9 + px * 0.2);
        drawGlow(px, py - 10, 76 * flick, 0.22);
        ctx.fillStyle = '#3a2a18';
        ctx.fillRect(px - 3, py - 4, 6, 20);
        ctx.fillStyle = '#6b4d28';
        ctx.fillRect(px - 7, py - 8, 14, 5);
        ctx.fillStyle = '#ffb54a';
        ctx.beginPath();
        ctx.moveTo(px, py - 27 * flick);
        ctx.quadraticCurveTo(px + 8, py - 13, px, py - 9);
        ctx.quadraticCurveTo(px - 8, py - 13, px, py - 27 * flick);
        ctx.fill();
        ctx.fillStyle = '#fff0b8';
        ctx.beginPath();
        ctx.ellipse(px, py - 14, 2.6, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'crystal') {
        drawGlow(px, py, 46, 0.18);
        ctx.fillStyle = theme.accent;
        ctx.beginPath();
        ctx.moveTo(px, py - 20);
        ctx.lineTo(px + 9, py + 8);
        ctx.lineTo(px - 9, py + 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.moveTo(px, py - 20);
        ctx.lineTo(px + 3, py + 6);
        ctx.lineTo(px - 2, py + 6);
        ctx.closePath();
        ctx.fill();
      } else if (pr.kind === 'banner') {
        ctx.fillStyle = '#221a12';
        ctx.fillRect(px - 11, py - 22, 22, 4);
        ctx.fillStyle = theme.wall;
        ctx.fillRect(px - 8, py - 18, 16, 30);
        ctx.fillStyle = theme.accent;
        ctx.fillRect(px - 8, py - 18, 16, 4);
        ctx.beginPath();
        ctx.moveTo(px - 8, py + 12);
        ctx.lineTo(px, py + 18);
        ctx.lineTo(px + 8, py + 12);
        ctx.closePath();
        ctx.fill();
      } else if (pr.kind === 'rubble') {
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(px, py + 6, 14, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = theme.wall;
        ctx.fillRect(px - 9, py - 2, 10, 8);
        ctx.fillRect(px + 2, py + 1, 7, 6);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(px - 9, py - 2, 10, 2);
      } else if (pr.kind === 'moss' || pr.kind === 'roots') {
        ctx.fillStyle = pr.kind === 'moss' ? 'rgba(120,180,96,0.4)' : 'rgba(120,90,60,0.5)';
        ctx.beginPath();
        ctx.ellipse(px, py, 16, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(190,230,150,0.3)';
        ctx.beginPath();
        ctx.ellipse(px - 5, py - 2, 6, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'bones') {
        ctx.strokeStyle = 'rgba(232,224,204,0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px - 9, py - 4);
        ctx.lineTo(px + 9, py + 4);
        ctx.moveTo(px - 9, py + 4);
        ctx.lineTo(px + 9, py - 4);
        ctx.stroke();
        ctx.fillStyle = 'rgba(232,224,204,0.85)';
        ctx.beginPath();
        ctx.arc(px - 9, py, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'ember') {
        const flick = 0.6 + 0.4 * Math.sin(t * 5 + px);
        ctx.fillStyle = `rgba(255,120,60,${0.35 + 0.3 * flick})`;
        ctx.beginPath();
        ctx.ellipse(px, py + 2, 13, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,210,120,${0.4 + 0.4 * flick})`;
        ctx.fillRect(px - 2, py - 8 - flick * 4, 4, 8);
      }
    }
    // Pillars (skipped on lush art: the painted room already has its pillars)
    if (!lush) for (const p of roomInfo.pillars || []) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(p.x + 4, p.y + p.h - 4, p.w, 8);
      ctx.fillStyle = theme.wall;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(p.x, p.y, p.w, 8);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(p.x + p.w - 6, p.y, 6, p.h);
      ctx.fillRect(p.x - 4, p.y - 6, p.w + 8, 8);
      ctx.fillRect(p.x - 4, p.y + p.h - 4, p.w + 8, 8);
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    }
    // Magic chest
    const chest = room?.chest;
    if (chest && chest.roomIndex === room?.roomIndex) {
      const x = chest.x - 20;
      const y = chest.y - 18;
      if (!chest.opened) drawGlow(chest.x, chest.y, chest.unlocked ? 56 : 30, chest.unlocked ? 0.34 : 0.12);
      if (!lush) {
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.ellipse(chest.x, chest.y + 20, 22, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = chest.opened ? '#4e3a1c' : chest.unlocked ? '#c9973c' : '#6d5330';
        ctx.fillRect(x, y, 40, 36);
        ctx.fillStyle = chest.opened ? '#2f2211' : '#f0cf7a';
        ctx.fillRect(x + 3, y + 3, 34, 7);
        ctx.fillStyle = chest.opened ? '#231a0d' : '#8a6a35';
        ctx.fillRect(x + 3, y + 16, 34, 3);
        if (!chest.opened) {
          ctx.fillStyle = chest.unlocked ? '#fff2c4' : '#b39258';
          ctx.fillRect(x + 16, y + 14, 8, 11);
          ctx.fillStyle = '#2a1f10';
          ctx.fillRect(x + 19, y + 18, 2, 4);
        }
        ctx.strokeStyle = '#17110b';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, 40, 36);
      } else if (images.magicChest) {
        // DRAFT PASS 3: real chest sprite on lush art at the server chest coords,
        // closed when locked/unlocked and visibly OPEN after opening.
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        const frame = chest.opened ? 1 : 0;
        ctx.drawImage(images.magicChest, 0, frame * 32, 32, 32, chest.x - 70, chest.y - 85, 140, 140);
        ctx.restore();
      }
      if (chest.unlocked && !chest.opened) {
        const pulse = 0.4 + 0.3 * Math.sin(t * 4);
        ctx.strokeStyle = `rgba(255,224,130,${pulse})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(chest.x, chest.y + 10, 26, 12, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // Ladder
    const ladder = room?.ladder;
    if (ladder && ladder.roomIndex === room?.roomIndex) {
      const x = ladder.x - 20;
      const y = ladder.y - 20;
      if (ladder.unlocked) drawGlow(ladder.x, ladder.y, 52, 0.28);
      if (!lush) {
        ctx.fillStyle = '#0a0705';
        ctx.beginPath();
        ctx.ellipse(ladder.x, ladder.y + 2, 22, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ladder.unlocked ? '#f0cf7a' : '#6b5b45';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y, 36, 34);
        ctx.beginPath();
        for (let i = 1; i <= 4; i += 1) {
          ctx.moveTo(x + 2, y + i * 7);
          ctx.lineTo(x + 38, y + i * 7);
        }
        ctx.stroke();
      }
      if (ladder.unlocked) {
        const pulse = 0.4 + 0.3 * Math.sin(t * 4 + 1);
        ctx.strokeStyle = `rgba(255,224,130,${pulse})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(ladder.x, ladder.y + 8, 24, 13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // Unique NPC every 5 floors
    const npc = this.floor?.npc;
    if (npc && npc.roomIndex === room?.roomIndex) {
      const bob = 0;
      ctx.fillStyle = 'rgba(6,5,9,0.5)';
      ctx.beginPath();
      ctx.ellipse(npc.x, npc.y + 2, 16, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (lush && images.heroDown) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(images.heroDown, 0, 0, 32, 32, npc.x - 23, npc.y - 42, 46, 46);
      } else {
      ctx.fillStyle = theme.wall;
      ctx.beginPath();
      ctx.moveTo(npc.x, npc.y - 32 + bob);
      ctx.lineTo(npc.x + 15, npc.y + 14);
      ctx.lineTo(npc.x - 15, npc.y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = theme.accent;
      ctx.fillRect(npc.x - 2, npc.y - 26 + bob, 4, 34);
      ctx.fillStyle = '#f6d9b0';
      ctx.beginPath();
      ctx.arc(npc.x, npc.y - 30 + bob, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.wallDark;
      ctx.fillRect(npc.x - 6, npc.y - 38 + bob, 12, 4);
      ctx.fillStyle = '#12100e';
      ctx.fillRect(npc.x - 4, npc.y - 32 + bob, 2, 2);
      ctx.fillRect(npc.x + 2, npc.y - 32 + bob, 2, 2);
      }
      tag(npc.x, npc.y - 48, `${npc.name} · ${npc.title}`, '#ffe08a');
    }
    // Monsters
    for (const e of room?.enemies || []) {
      const col = ELEMENT_COLOR[e.element] || '#9a6fc0';
      const big = !!e.isBoss;
      const r = big ? 21 : 15;
      const mSheetMap = { bat: images.caveBat, slime: images.gloomSlime, husk: images.dryHusk, wisp: images.emberWisp, skeleton: images.boneSentry, golem: images.depthGolem };
      const mSheet = mSheetMap[e.kind] || null;
      const bob = mSheet ? 0 : Math.sin(t * 2.2 + e.x * 0.05) * 1.5;
      if (big) drawGlow(e.x, e.y + bob, 62, 0.22);
      ctx.fillStyle = 'rgba(6,5,9,0.5)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 2, r * 1.15, r * 0.40, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(e.x, e.y + bob);
      const dark = 'rgba(0,0,0,0.45)';
      if (mSheet) {
        // DRAFT: LOP monster battle sheets in the dungeon room, feet planted on the floor.
        const mf = Math.floor(t * 6 + e.x * 0.03) % 4;
        const sz = big ? 104 : 68;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(mSheet, mf * 64, 0, 64, 64, -sz / 2, -sz * 0.96, sz, sz);
      } else if (e.kind === 'bat' && images.caveBat) {
        // DRAFT: overworld Cave Bat uses Navi's animated bat sheet instead of the purple blob (report #10).
        const bf = Math.floor(t * 7 + e.x * 0.05) % 4;
        ctx.drawImage(images.caveBat, bf * 64, 0, 64, 64, -28, -32, 56, 56);
      } else if (e.kind === 'bat') {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.moveTo(-r, -4);
        ctx.lineTo(-r * 1.9, -14);
        ctx.lineTo(-r * 1.3, 4);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r, -4);
        ctx.lineTo(r * 1.9, -14);
        ctx.lineTo(r * 1.3, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-8, -r + 3);
        ctx.lineTo(-5, -r - 7);
        ctx.lineTo(-2, -r + 2);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(8, -r + 3);
        ctx.lineTo(5, -r - 7);
        ctx.lineTo(2, -r + 2);
        ctx.closePath();
        ctx.fill();
      } else if (e.kind === 'slime') {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-r, r);
        ctx.quadraticCurveTo(-r * 1.1, -r * 0.8, 0, -r);
        ctx.quadraticCurveTo(r * 1.1, -r * 0.8, r, r);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.35, -r * 0.45, r * 0.3, r * 0.18, -0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'skeleton') {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, -r * 0.2, r * 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-r * 0.5, r * 0.3, r, r * 0.45);
        ctx.fillStyle = '#12100e';
        ctx.fillRect(-r * 0.42, -r * 0.35, r * 0.28, r * 0.3);
        ctx.fillRect(r * 0.14, -r * 0.35, r * 0.28, r * 0.3);
        ctx.fillStyle = '#e8e0cc';
        ctx.fillRect(-r * 0.4, -r * 0.42, r * 0.22, r * 0.12);
        ctx.fillRect(r * 0.16, -r * 0.42, r * 0.22, r * 0.12);
        ctx.fillStyle = '#12100e';
        for (let i = -2; i <= 2; i += 1) ctx.fillRect(i * r * 0.16 - 1, r * 0.5, 2, r * 0.25);
      } else if (e.kind === 'wisp') {
        drawGlow(0, 0, r * 2.2, 0.25);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.5);
        ctx.quadraticCurveTo(r, -r * 0.2, r * 0.6, r * 0.6);
        ctx.quadraticCurveTo(0, r * 1.2, -r * 0.6, r * 0.6);
        ctx.quadraticCurveTo(-r, -r * 0.2, 0, -r * 1.5);
        ctx.fill();
      } else if (e.kind === 'wraith') {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.2);
        ctx.quadraticCurveTo(r, -r * 0.4, r * 0.9, r);
        ctx.lineTo(r * 0.3, r * 0.6);
        ctx.lineTo(-r * 0.3, r);
        ctx.lineTo(-r * 0.9, r);
        ctx.quadraticCurveTo(-r, -r * 0.4, 0, -r * 1.2);
        ctx.fill();
        ctx.fillStyle = '#0d0a14';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.25, r * 0.5, r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'golem' || e.kind === 'chimera') {
        ctx.fillStyle = col;
        ctx.fillRect(-r, -r * 0.9, r * 2, r * 1.8);
        ctx.fillRect(-r * 1.3, -r * 0.4, r * 0.4, r * 1.1);
        ctx.fillRect(r * 0.9, -r * 0.5, r * 0.45, r * 1.2);
        if (e.kind === 'chimera') {
          ctx.beginPath();
          ctx.moveTo(-r * 0.7, -r * 0.9);
          ctx.lineTo(-r * 1.1, -r * 1.7);
          ctx.lineTo(-r * 0.3, -r * 1.0);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(r * 0.7, -r * 0.9);
          ctx.lineTo(r * 1.1, -r * 1.7);
          ctx.lineTo(r * 0.3, -r * 1.0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(-r, -r * 0.9, r * 2, 4);
      } else {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, -r * 0.5, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-r * 0.75, 0, r * 1.5, r);
        ctx.fillRect(-r * 1.15, 2, r * 0.45, r * 0.8);
        ctx.fillRect(r * 0.7, 2, r * 0.45, r * 0.8);
      }
      // Eyes (only for procedural silhouettes; sheets draw their own faces)
      if (!mSheet) {
        ctx.fillStyle = big ? '#ffd98a' : '#fff6dd';
        ctx.fillRect(-r * 0.52, -r * 0.42, r * 0.34, r * 0.28);
        ctx.fillRect(r * 0.18, -r * 0.42, r * 0.34, r * 0.28);
        ctx.fillStyle = '#12100e';
        ctx.fillRect(-r * 0.44, -r * 0.36, r * 0.14, r * 0.14);
        ctx.fillRect(r * 0.28, -r * 0.36, r * 0.14, r * 0.14);
      }
      ctx.restore();
      if (big) {
        ctx.fillStyle = '#ffd45e';
        ctx.beginPath();
        ctx.moveTo(e.x - 14, e.y - r * 1.05 + bob);
        ctx.lineTo(e.x - 10, e.y - r * 1.6 + bob);
        ctx.lineTo(e.x - 4, e.y - r * 1.2 + bob);
        ctx.lineTo(e.x, e.y - r * 1.7 + bob);
        ctx.lineTo(e.x + 4, e.y - r * 1.2 + bob);
        ctx.lineTo(e.x + 10, e.y - r * 1.6 + bob);
        ctx.lineTo(e.x + 14, e.y - r * 1.05 + bob);
        ctx.closePath();
        ctx.fill();
      }
      const hpW = (big ? 68 : 46) * k;
      const hpY = e.y - r - 26 * k + bob;
      ctx.fillStyle = 'rgba(10,8,6,0.78)';
      ctx.fillRect(e.x - hpW / 2, hpY, hpW, 6 * k);
      ctx.fillStyle = big ? '#ffb347' : '#d6493a';
      ctx.fillRect(e.x - hpW / 2 + 1, hpY + 1, (hpW - 2) * Math.max(0, e.hp / Math.max(1, e.maxHp)), 4 * k);
      tag(e.x, e.y - r - 32 * k + bob, `${big ? '★ ' : ''}${e.name}`, big ? '#ffd98a' : '#f6ecd8');
    }
  }

  draw(t) {
    const ctx = this.ctx;
    const can = this.canvas;
    if (!ctx || !can) return;
    if (can.width < 2) this.resizeCanvas();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = can.width / dpr;
    const h = can.height / dpr;
    if (w < 2 || h < 2) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    // Warm stone matte around the room (never a black void).
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#251d16');
    bgGrad.addColorStop(0.5, '#17120e');
    bgGrad.addColorStop(1, '#0b0806');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const room = this.room;
    const me = this.findMeInRoom() || this.character;
    const roomInfo = this.floor?.rooms?.[room?.roomIndex ?? 0] || {};

    // DRAFT FIX GATE: fit the whole painted room between the top HUD card and the bottom
    // controls. No zoomed crop, no blurry upscale, no black void, no giant props vs hero.
    let topInset = 96;
    let bottomInset = 150;
    try {
      const cr = can.getBoundingClientRect();
      const topEl = this.el.querySelector('.dp-play__top');
      const ctrlEl = this.el.querySelector('.dp-controls');
      if (topEl) {
        const r = topEl.getBoundingClientRect();
        if (r.height > 0) topInset = Math.max(56, r.bottom - cr.top + 4);
      }
      if (ctrlEl) {
        const r = ctrlEl.getBoundingClientRect();
        if (r.height > 0) bottomInset = Math.max(104, cr.bottom - r.top + 4);
      }
    } catch {
      /* keep defaults */
    }
    const availH = Math.max(180, h - topInset - bottomInset);
    const scale = Math.min(w / 768, availH / 512);
    const ox = (w - 768 * scale) / 2;
    const oy = topInset + (availH - 512 * scale) / 2;
    this.viewState = { scale, ox, oy, camX: 384, camY: 256, fit: true };
    this.labelK = Math.max(1, 1 / Math.max(0.25, scale));

    // Soft frame shadow under the room.
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(ox - 4, oy - 4, 768 * scale + 8, 512 * scale + 8);

    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    ctx.imageSmoothingEnabled = true;
    this.drawDungeonScene(ctx, t, room, roomInfo);

    // Actors: other players and agents, then the hero. Feet planted on a contact shadow.
    const others = [...(room?.players || []).filter((p) => p.id !== this.myId), ...(room?.agents || []).filter((a) => a.id !== this.myId)];
    const drawActor = (a, isMe) => {
      const heroRow = heroSpriteRow(a.facing || 'down');
      const col = a.moving ? Math.floor((t * 9 + a.x * 0.04) % 6) : 0;
      const sheet = images.heroDown;
      const size = isMe ? 66 : 62;
      // Contact shadow directly under the feet (no detached ring).
      ctx.fillStyle = 'rgba(6,5,9,0.52)';
      ctx.beginPath();
      ctx.ellipse(a.x, a.y + 1, size * 0.30, size * 0.105, 0, 0, Math.PI * 2);
      ctx.fill();
      if (sheet) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sheet, col * 32, heroRow * 32, 32, 32, a.x - size / 2, a.y - size * 0.94, size, size);
        ctx.imageSmoothingEnabled = true;
      } else {
        ctx.fillStyle = isMe ? '#f0cf7a' : '#7fb4e0';
        ctx.beginPath();
        ctx.arc(a.x, a.y - size * 0.3, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      const ak = this.labelK || 1;
      ctx.font = `bold ${Math.round(10 * ak)}px sans-serif`;
      ctx.textAlign = 'center';
      const label = isMe ? 'YOU' : a.agentTag ? `${a.name} [AGENT]` : a.name;
      const labelY = a.y - size * 0.94 - 4 * ak;
      if (isMe) {
        ctx.lineWidth = 3 * ak;
        ctx.strokeStyle = 'rgba(10,8,6,0.85)';
        ctx.strokeText(label, a.x, labelY);
        ctx.fillStyle = '#f5d27a';
        ctx.fillText(label, a.x, labelY);
      } else {
        const tw = ctx.measureText(label).width + 10 * ak;
        ctx.fillStyle = 'rgba(10,8,6,0.74)';
        if (ctx.roundRect) {
          ctx.beginPath();
          ctx.roundRect(a.x - tw / 2, labelY - 11 * ak, tw, 14 * ak, 4 * ak);
          ctx.fill();
        } else ctx.fillRect(a.x - tw / 2, labelY - 11 * ak, tw, 14 * ak);
        ctx.fillStyle = a.agentTag ? '#ffe08a' : '#f6ecd8';
        ctx.fillText(label, a.x, labelY);
      }
      if (a.agentTag) {
        ctx.fillStyle = '#d9b25f';
        ctx.fillRect(a.x - 16 * ak, labelY + 3 * ak, 32 * ak, 2 * ak);
      }
      if (!isMe) {
        ctx.fillStyle = 'rgba(10,8,6,0.75)';
        ctx.fillRect(a.x - 20 * ak, labelY + 7 * ak, 40 * ak, 4 * ak);
        ctx.fillStyle = '#5fc06a';
        ctx.fillRect(a.x - 19 * ak, labelY + 8 * ak, 38 * ak * Math.max(0, a.hp / Math.max(1, a.maxHp || 1)), 2 * ak);
      }
    };
    for (const a of others) drawActor(a, false);
    if (me) drawActor(me, true);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}
