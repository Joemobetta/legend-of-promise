// LEGENDS DEPTHS — online client screen (register/login, live room, battles).
// Talks to the companion Worker at /api/lop/depths (HTTP + WebSocket).
import { FACE_ROW } from './data.js';
import { images } from './art.js';

const API = '/api/lop/depths';
const TOKEN_KEY = 'lop_depths_token';
const HERO_FALLBACK = [
  { id: 'aldric', name: 'Aldric', title: 'Sunblade', element: 'mars', hp: 145, pp: 60, atk: 34, def: 24, spd: 18 },
  { id: 'lyra', name: 'Lyra', title: 'Tidecaller', element: 'mercury', hp: 110, pp: 72, atk: 22, def: 16, spd: 22 },
  { id: 'fenris', name: 'Fenris', title: 'Groveguard', element: 'venus', hp: 120, pp: 64, atk: 28, def: 22, spd: 16 },
  { id: 'sellis', name: 'Sellis', title: 'Stormseer', element: 'jupiter', hp: 102, pp: 80, atk: 26, def: 14, spd: 26 },
];
const SUMMONS = {
  mars: [{ name: 'Ember Seed', cost: 1 }, { name: 'Sunflare', cost: 2 }],
  mercury: [{ name: 'Tidecaller', cost: 1 }, { name: 'Frost Serpent', cost: 2 }],
  venus: [{ name: 'Seedling', cost: 1 }, { name: 'Bloom Titan', cost: 2 }],
  jupiter: [{ name: 'Gust', cost: 1 }, { name: 'Storm Crown', cost: 2 }],
};
const ELEMENT_COLOR = { mars: '#d2553a', mercury: '#3f86c4', venus: '#5d9a4a', jupiter: '#b189e0' };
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
  ladder_locked: 'The ladder is locked. Open the reward chest first.',
  cooldown: 'Wait a moment before the next duel.',
  target_offline: 'That hero is offline.',
  target_in_room: 'That hero is in another room.',
  target_not_in_room: 'That hero is in another room.',
  invalid_target: 'Pick another target.',
  battle_not_found: 'That battle already ended.',
  not_in_battle: 'That battle is not yours.',
  not_allowed: 'The server rejected that message.',
  target_in_battle: 'That hero is already in a battle.',
  target_down: 'That hero is down.',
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
    this.battleWaiting = false;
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
    this.inputSeq = 0;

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
          <label class="dp-field" for="dp-name">Hero name
            <input id="dp-name" type="text" maxlength="20" autocomplete="off" spellcheck="false" placeholder="2 to 20 letters" />
          </label>
          <p class="dp-label">Pick a hero</p>
          <div class="dp-heroes" id="dp-heroes" role="radiogroup" aria-label="Hero"></div>
          <p class="dp-error" id="dp-lobby-error" hidden></p>
          <div class="dp-lobby__actions">
            <button type="button" class="dp-btn dp-btn--primary" data-dp="enter">Enter the Depths</button>
            <button type="button" class="dp-btn" id="dp-continue" hidden></button>
          </div>
        </div>
      </div>

      <div class="dp-play" id="dp-play" hidden>
        <div class="dp-play__top">
          <div class="dp-status" id="dp-status"></div>
          <button type="button" class="dp-btn dp-btn--ghost dp-leave" data-dp="leave">Leave</button>
        </div>
        <canvas id="dp-canvas" class="dp-canvas" aria-label="Legends Depths room"></canvas>
        <div class="dp-log" id="dp-log" role="status" aria-live="polite"></div>
        <div class="dp-disconnect" id="dp-disconnect" hidden>
          <p>Connection lost.</p>
          <button type="button" class="dp-btn dp-btn--primary" data-dp="reconnect">Reconnect</button>
        </div>
        <div class="dp-controls" id="dp-controls">
          <div class="dp-dpad" role="group" aria-label="Move">
            <button type="button" class="dp-dpad__btn dp-dpad__btn--up" data-dir="up" aria-label="Move up">&#9650;</button>
            <button type="button" class="dp-dpad__btn dp-dpad__btn--left" data-dir="left" aria-label="Move left">&#9664;</button>
            <button type="button" class="dp-dpad__btn dp-dpad__btn--right" data-dir="right" aria-label="Move right">&#9654;</button>
            <button type="button" class="dp-dpad__btn dp-dpad__btn--down" data-dir="down" aria-label="Move down">&#9660;</button>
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
            <header class="dp-battle__head">
              <strong id="dp-battle-title">BATTLE</strong>
              <span id="dp-battle-round"></span>
            </header>
            <div class="dp-battle__sides" id="dp-battle-sides"></div>
            <div class="dp-battle__log" id="dp-battle-log"></div>
            <div class="dp-battle__result" id="dp-battle-result" hidden></div>
            <p class="dp-battle__msg" id="dp-battle-msg"></p>
            <div class="dp-battle__cmds" id="dp-battle-cmds"></div>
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
    this.statusEl = this.el.querySelector('#dp-status');
    this.canvas = this.el.querySelector('#dp-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.logEl = this.el.querySelector('#dp-log');
    this.disconnectEl = this.el.querySelector('#dp-disconnect');
    this.interactEl = this.el.querySelector('#dp-interact');
    this.challengeEl = this.el.querySelector('#dp-challenge');
    this.battleEl = this.el.querySelector('#dp-battle');
    this.battleTitle = this.el.querySelector('#dp-battle-title');
    this.battleRound = this.el.querySelector('#dp-battle-round');
    this.battleSides = this.el.querySelector('#dp-battle-sides');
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
    this.closeSocket();
    if (this.logTimer) window.clearTimeout(this.logTimer);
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
  }

  showPlay() {
    this.view = 'play';
    this.lobbyEl.hidden = true;
    this.playEl.hidden = false;
    this.el.classList.add('is-touch-style');
    window.setTimeout(() => this.resizeCanvas(), 0);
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

  async checkSavedLogin() {
    if (!this.token) {
      this.continueEl.hidden = true;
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
        this.continueEl.hidden = false;
        this.continueEl.textContent = `Continue as ${data.character.name}`;
      } else {
        this.forgetToken();
      }
    } catch {
      this.continueEl.hidden = true;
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
    if (this.continueEl) this.continueEl.hidden = true;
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
      if (!this.closed && this.view === 'play') this.disconnectEl.hidden = false;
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
      this.battleEl.hidden = true;
      this.addLog(`Welcome, ${this.character?.name || 'hero'}. Depth ${this.character?.depth || 1}.`);
      this.showPlay();
      this.refreshStatus();
      return;
    }
    if (type === 'room') {
      this.character = msg.character || this.character;
      this.floor = msg.floor || this.floor;
      this.room = msg.room || this.room;
      this.refreshStatus();
      return;
    }
    if (type === 'state') {
      this.room = msg;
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
      this.stopInput();
      this.battle = msg.battle;
      this.battleKind = msg.kind || msg.battle?.kind || 'pve';
      this.battlePending = null;
      this.battleWaiting = false;
      this.battleEndInfo = null;
      this.battleLog = (msg.battle?.log || []).slice(-12);
      this.battleEl.hidden = false;
      this.refreshActions();
      this.renderBattle();
      return;
    }
    if (type === 'battle_update') {
      this.battle = msg.battle || this.battle;
      this.battleWaiting = false;
      this.battlePending = null;
      for (const ev of msg.events || []) {
        if (ev && ev.text) this.battleLog.push(ev.text);
      }
      this.battleLog = this.battleLog.slice(-14);
      this.renderBattle();
      return;
    }
    if (type === 'battle_waiting') {
      this.battleWaiting = true;
      this.renderBattle();
      return;
    }
    if (type === 'battle_end') {
      this.battleWaiting = false;
      this.battlePending = null;
      if (msg.character) this.character = msg.character;
      for (const ev of msg.events || []) {
        if (ev && ev.text) this.battleLog.push(ev.text);
      }
      this.battleLog = this.battleLog.slice(-14);
      this.battleEndInfo = msg;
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
        this.battleWaiting = false;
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

  onKeyDown(event) {
    if (this.view !== 'play' || this.closed) return;
    const tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (this.battle && !this.battleEl.hidden) return;
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' }[event.key];
    if (dir) {
      event.preventDefault();
      this.pressed.add(dir);
      this.lastDir = dir;
      this.sendInput(dir, true);
      return;
    }
    if (event.key === 'e' || event.key === 'E' || event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!this.interactEl.disabled) this.doInteract();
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
        interactLabel = `Fight ${enemy.name}`;
        interactKind = 'enemy';
        interactId = enemy.id;
      } else if (this.room.chest && this.room.chest.roomIndex === roomIdx && Math.hypot(me.x - this.room.chest.x, me.y - this.room.chest.y) <= 110) {
        interactLabel = this.room.chest.opened ? 'Chest (opened)' : this.room.chest.unlocked ? 'Open chest' : 'Chest (locked)';
        interactKind = 'chest';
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

  refreshStatus() {
    const c = this.character;
    if (!c) return;
    this.updateDevTools();
    const roomIdx = this.room?.roomIndex ?? c.roomIndex ?? 0;
    const roomInfo = this.floor?.rooms?.[roomIdx];
    const roomName = roomInfo?.name || `Depth ${c.depth} · Room ${roomIdx + 1}`;
    const expMax = c.expToNext || 60 * Math.max(1, c.level) ** 2;
    const loot = (c.loot || []).reduce((n, i) => n + (i.qty || 1), 0);
    this.statusEl.innerHTML = `
      <div class="dp-status__row dp-status__row--name">
        <strong>${esc(c.name)}</strong>${c.agentTag ? ' <span class="dp-tag">AGENT</span>' : ''}
        <span class="dp-status__room">${esc(roomName)}</span>
      </div>
      <div class="dp-status__row">
        <span class="dp-stat">Lv ${c.level}</span>
        <span class="dp-stat">HP ${Math.max(0, Math.ceil(c.hp))}/${c.maxHp}</span>
        ${bar(c.hp / Math.max(1, c.maxHp), 'bar--hp')}
        <span class="dp-stat">PP ${Math.max(0, Math.ceil(c.pp))}/${c.maxPp}</span>
        ${bar(c.pp / Math.max(1, c.maxPp), 'bar--pp')}
      </div>
      <div class="dp-status__row dp-status__row--meta">
        <span>EXP ${c.exp}/${expMax}</span>
        <span>Gold ${c.gold || 0}</span>
        <span>Loot ${loot}</span>
        <span>Depth ${c.depth}${c.deepestDepth ? ` (best ${c.deepestDepth})` : ''}</span>
      </div>
    `;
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

  renderBattle() {
    const b = this.battle;
    if (!b) {
      this.battleEl.hidden = true;
      return;
    }
    this.battleEl.hidden = false;
    const me = this.myCombatant();
    const mySide = this.battleSideOf(me);
    const foeSide = mySide === 'A' ? 'B' : 'A';
    const kindLabel = b.kind === 'pvp' ? 'DUEL' : 'BATTLE';
    this.battleTitle.textContent = kindLabel;
    this.battleRound.textContent = b.phase === 'ended' ? 'Ended' : `Round ${b.round}`;
    const card = (c) => {
      const cls = [c.alive ? '' : 'is-down', c.ownerId === this.myId ? 'is-me' : '', c.isAgent ? 'is-agent' : ''].filter(Boolean).join(' ');
      const tags = [c.isMonster ? 'Monster' : c.ownerId === this.myId ? 'You' : 'Hero', c.isAgent ? 'AGENT' : ''].filter(Boolean).join(' · ');
      return `
        <div class="dp-bc ${cls}">
          <div class="dp-bc__head"><strong>${esc(c.name)}</strong><span>${tags}${c.level ? ` · Lv ${c.level}` : ''}</span></div>
          <div class="dp-bc__bar">${bar(c.hp / Math.max(1, c.maxHp), 'bar--hp')}<span>${Math.max(0, Math.round(c.hp))}/${c.maxHp}</span></div>
          ${c.maxPp ? `<div class="dp-bc__bar">${bar(c.pp / Math.max(1, c.maxPp), 'bar--pp')}<span>${Math.max(0, Math.round(c.pp))}/${c.maxPp}</span></div>` : ''}
        </div>`;
    };
    this.battleSides.innerHTML = `
      <div class="dp-bside"><p class="dp-bside__label">${mySide === 'A' ? 'Your side' : 'Enemy side'}</p>${(b.sides?.A || []).map(card).join('')}</div>
      <div class="dp-bside"><p class="dp-bside__label">${foeSide === 'A' ? 'Your side' : 'Enemy side'}</p>${(b.sides?.B || []).map(card).join('')}</div>
    `;
    this.battleLogEl.innerHTML = this.battleLog.map((l) => `<p>${esc(l)}</p>`).join('');
    this.battleLogEl.scrollTop = this.battleLogEl.scrollHeight;

    const end = this.battleEndInfo;
    if (end) {
      const won = end.result === 'victory';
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
      this.battleResultEl.className = `dp-battle__result ${won ? 'is-win' : 'is-lose'}`;
      this.battleResultEl.innerHTML = `
        <strong>${won ? 'Victory!' : end.result === 'defeat' ? 'Defeat' : 'Battle over'}</strong>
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
        .join('') + '<button type="button" class="dp-cmd dp-cmd--cancel" data-bcancel="1">Back</button>';
      return;
    }
    if (this.battleWaiting) {
      this.battleMsgEl.textContent = 'Action sent. Waiting for the round to resolve…';
      this.battleCmdsEl.innerHTML = '';
      return;
    }
    this.battleMsgEl.textContent = `Choose an action. PP ${Math.round(me.pp)}/${me.maxPp}.`;
    const cmds = ['<button type="button" class="dp-cmd dp-cmd--primary" data-bact="attack">Attack</button>'];
    for (const s of me.skills || []) {
      const can = me.pp >= s.pp;
      cmds.push(`<button type="button" class="dp-cmd" data-bskill="${esc(s.id)}" ${can ? '' : 'disabled'}>${esc(s.name)} <small>${s.pp} PP</small></button>`);
    }
    for (const d of me.djinn || []) {
      if (d.state === 'set') cmds.push(`<button type="button" class="dp-cmd" data-bdjinn="${esc(d.id)}">Djinn: ${esc(d.name)} <small>set</small></button>`);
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
          cmds.push(`<button type="button" class="dp-cmd" data-bsummon="${element}" data-bcost="${tier.cost}">Summon ${esc(tier.name)} <small>${tier.cost} standby</small></button>`);
        }
      }
    }
    cmds.push('<button type="button" class="dp-cmd" data-bact="defend">Defend</button>');
    this.battleCmdsEl.innerHTML = cmds.join('');
  }

  sendBattleAction(action) {
    if (!this.battle) return;
    this.battleWaiting = true;
    this.battlePending = null;
    this.send({ type: 'battle_action', battleId: this.battle.id, action });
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
        this.battlePending = { mode: 'foe', label: 'Djinn strike', action: { type: 'djinn', djinnId } };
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
        this.battle = null;
        this.battleEndInfo = null;
        this.battleEl.hidden = true;
        this.refreshActions();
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
        const roomIndex = Math.max(0, Math.min(2, Math.floor(Number(this.el.querySelector('#dp-dev-room')?.value) || 0)));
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

  handleCanvasClick(event) {
    const rect = this.canvas.getBoundingClientRect();
    const view = this.viewState;
    if (!view || !rect.width || !rect.height) return;
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    const wx = view.camX + (px - rect.width / 2) / view.scale;
    const wy = view.camY + (py - rect.height / 2) / view.scale;
    const me = this.findMeInRoom() || this.character;
    if (!me) return;
    let best = null;
    let bestD = 48;
    for (const e of this.room.enemies || []) {
      const d = Math.hypot(wx - e.x, wy - e.y);
      if (d <= bestD) {
        bestD = d;
        best = { kind: 'enemy', id: e.id };
      }
    }
    if (this.room.chest && this.room.chest.roomIndex === this.room.roomIndex) {
      const d = Math.hypot(wx - this.room.chest.x, wy - this.room.chest.y);
      if (d <= bestD) {
        bestD = d;
        best = { kind: 'chest' };
      }
    }
    if (this.room.ladder && this.room.ladder.roomIndex === this.room.roomIndex) {
      const d = Math.hypot(wx - this.room.ladder.x, wy - this.room.ladder.y);
      if (d <= bestD) {
        bestD = d;
        best = { kind: 'ladder' };
      }
    }
    if (!best) return;
    if (best.kind === 'enemy') {
      const enemy = (this.room.enemies || []).find((e) => e.id === best.id);
      if (enemy && Math.hypot(me.x - enemy.x, me.y - enemy.y) <= 110) {
        this.send({ type: 'interact', target: 'enemy', id: best.id });
      } else {
        this.addLog('Move closer to fight.');
      }
    } else {
      const point = this.room[best.kind];
      if (Math.hypot(me.x - point.x, me.y - point.y) <= 110) this.send({ type: 'interact', target: best.kind });
      else this.addLog('Move closer.');
    }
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
  }

  frame(now) {
    if (this.closed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastT) / 1000));
    this.lastT = now;
    if (this.view === 'play' && !this.playEl.hidden) {
      this.draw(now / 1000);
    }
    this.raf = requestAnimationFrame(this.frame);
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
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#080706';
    ctx.fillRect(0, 0, w, h);

    const room = this.room;
    const me = this.findMeInRoom() || this.character;
    const roomInfo = this.floor?.rooms?.[room?.roomIndex ?? 0] || {};
    const bounds = roomInfo.bounds || { minX: 56, maxX: 712, minY: 56, maxY: 456 };
    const viewW = w >= 700 ? 760 : 440;
    const scale = Math.max(w / viewW, h / 560);
    const viewHalfW = w / 2 / scale;
    const viewHalfH = h / 2 / scale;
    let camX = me ? me.x : 384;
    let camY = me ? me.y : 256;
    if (viewHalfW * 2 >= 768) camX = 384;
    else camX = Math.max(viewHalfW - 16, Math.min(768 - viewHalfW + 16, camX));
    if (viewHalfH * 2 >= 512) camY = 256;
    else camY = Math.max(viewHalfH - 16, Math.min(512 - viewHalfH + 16, camY));
    this.viewState = { camX, camY, scale };

    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (w / 2 - camX * scale), dpr * (h / 2 - camY * scale));

    // Dungeon floor
    ctx.fillStyle = '#2a2119';
    ctx.fillRect(0, 0, 768, 512);
    for (let ty = 0; ty < 16; ty += 1) {
      for (let tx = 0; tx < 24; tx += 1) {
        const dark = (tx + ty) % 2 === 0;
        ctx.fillStyle = dark ? '#2d241b' : '#272019';
        ctx.fillRect(tx * 32, ty * 32, 32, 32);
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 768; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(768, y + 0.5);
      ctx.stroke();
    }
    // Outer walls
    ctx.strokeStyle = '#120e0a';
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, 768, 512);
    ctx.strokeStyle = '#4a3823';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 764, 508);
    // Door gaps (west/east) when the room connects
    const doorY = 256;
    if (roomInfo.doorWest) {
      ctx.fillStyle = '#0c0906';
      ctx.fillRect(0, doorY - 56, 10, 112);
      ctx.fillStyle = 'rgba(245,200,110,0.28)';
      ctx.fillRect(6, doorY - 44, 6, 88);
    }
    if (roomInfo.doorEast) {
      ctx.fillStyle = '#0c0906';
      ctx.fillRect(758, doorY - 56, 10, 112);
      ctx.fillStyle = 'rgba(245,200,110,0.28)';
      ctx.fillRect(756, doorY - 44, 6, 88);
    }
    // Pillars
    for (const p of roomInfo.pillars || []) {
      ctx.fillStyle = '#3d2e1d';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#5a442b';
      ctx.fillRect(p.x, p.y, p.w, 8);
      ctx.strokeStyle = '#17110b';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    }
    // Chest
    const chest = room?.chest;
    if (chest && chest.roomIndex === room?.roomIndex) {
      const x = chest.x - 18;
      const y = chest.y - 18;
      ctx.fillStyle = chest.opened ? '#5a4320' : chest.unlocked ? '#c9973c' : '#6d5330';
      ctx.fillRect(x, y, 36, 36);
      ctx.fillStyle = chest.opened ? '#3a2a14' : '#f0cf7a';
      ctx.fillRect(x + 4, y + 4, 28, 6);
      if (!chest.opened) {
        ctx.fillStyle = chest.unlocked ? '#fff2c4' : '#b39258';
        ctx.fillRect(x + 15, y + 14, 6, 9);
        if (chest.unlocked) {
          const pulse = 0.35 + 0.25 * Math.sin(t * 4);
          ctx.strokeStyle = `rgba(255,224,130,${pulse})`;
          ctx.lineWidth = 3;
          ctx.strokeRect(x - 4, y - 4, 44, 44);
        }
      }
      ctx.strokeStyle = '#17110b';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, 36, 36);
    }
    // Ladder
    const ladder = room?.ladder;
    if (ladder && ladder.roomIndex === room?.roomIndex) {
      const x = ladder.x - 18;
      const y = ladder.y - 18;
      ctx.fillStyle = '#0c0906';
      ctx.fillRect(x, y, 36, 36);
      ctx.strokeStyle = ladder.unlocked ? '#f0cf7a' : '#6b5b45';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 4, y + 2, 28, 32);
      ctx.beginPath();
      for (let i = 1; i <= 3; i += 1) {
        ctx.moveTo(x + 4, y + 2 + i * 8);
        ctx.lineTo(x + 32, y + 2 + i * 8);
      }
      ctx.stroke();
      if (ladder.unlocked) {
        const pulse = 0.35 + 0.25 * Math.sin(t * 4 + 1);
        ctx.strokeStyle = `rgba(255,224,130,${pulse})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(x - 4, y - 4, 44, 44);
      }
    }
    // Enemies
    for (const e of room?.enemies || []) {
      const col = ELEMENT_COLOR[e.element] || '#9a6fc0';
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 14, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 15, Math.PI, 0);
      ctx.lineTo(e.x + 15, e.y + 12);
      ctx.lineTo(e.x - 15, e.y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#15100b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff6dd';
      ctx.fillRect(e.x - 7, e.y - 4, 5, 5);
      ctx.fillRect(e.x + 2, e.y - 4, 5, 5);
      ctx.fillStyle = '#12100e';
      ctx.fillRect(e.x - 6, e.y - 3, 2, 2);
      ctx.fillRect(e.x + 3, e.y - 3, 2, 2);
      // HP bar + name
      ctx.fillStyle = 'rgba(10,8,6,0.75)';
      ctx.fillRect(e.x - 22, e.y - 36, 44, 6);
      ctx.fillStyle = '#d6493a';
      ctx.fillRect(e.x - 21, e.y - 35, 42 * Math.max(0, e.hp / Math.max(1, e.maxHp)), 4);
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f6ecd8';
      ctx.fillText(e.name, e.x, e.y - 40);
    }
    // Actors: other players, agents, then the hero
    const others = [...(room?.players || []).filter((p) => p.id !== this.myId), ...(room?.agents || []).filter((a) => a.id !== this.myId)];
    const drawActor = (a, isMe) => {
      const heroRow = heroSpriteRow(a.facing || 'down');
      const col = a.moving ? Math.floor(t * 8 + (a.x % 3)) % 6 : 0;
      const sheet = images.heroDown;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(a.x, a.y + 15, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (sheet) {
        ctx.drawImage(sheet, col * 32, heroRow * 32, 32, 32, a.x - 24, a.y - 34, 48, 48);
      } else {
        ctx.fillStyle = isMe ? '#f0cf7a' : '#7fb4e0';
        ctx.beginPath();
        ctx.arc(a.x, a.y, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      if (isMe) {
        ctx.strokeStyle = 'rgba(245,210,122,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(a.x, a.y + 15, 15, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      const label = isMe ? 'YOU' : a.agentTag ? `${a.name} [AGENT]` : a.name;
      ctx.fillStyle = isMe ? '#f5d27a' : a.agentTag ? '#ffe08a' : '#f6ecd8';
      ctx.fillText(label, a.x, a.y - 38);
      if (a.agentTag) {
        ctx.fillStyle = 'rgba(20,16,10,0.85)';
        const tw = ctx.measureText(label).width + 8;
        ctx.fillStyle = '#d9b25f';
        ctx.fillRect(a.x - tw / 2, a.y - 51, tw, 3);
      }
      if (!isMe) {
        ctx.fillStyle = 'rgba(10,8,6,0.75)';
        ctx.fillRect(a.x - 20, a.y - 34, 40, 4);
        ctx.fillStyle = '#5fc06a';
        ctx.fillRect(a.x - 19, a.y - 33, 38 * Math.max(0, a.hp / Math.max(1, a.maxHp || 1)), 2);
      }
    };
    for (const a of others) drawActor(a, false);
    if (me) drawActor(me, true);

    // Room cleared / status hint overlay
    if (room?.cleared && !room?.ladder?.unlocked) {
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(245,210,122,0.9)';
      ctx.fillText('Floor clear — open the chest in the Sunken Vault.', 384, 32);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}
