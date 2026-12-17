// Live shared world room client (behind ?room=1).
// Connects to the WorldRoom Durable Object over WebSocket, shows other players
// and placed agent NPCs on the same tile, and routes agent talk through the room.
// If the room is off or cannot connect, the game keeps its normal offline behaviour.

const ROOM_FLAG_VALUES = new Set(['1', 'true', 'live', 'on']);

function esc(v) {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export class RoomClient {
  constructor(game) {
    this.game = game;
    this.enabled = false;
    this.status = 'off';
    this.roomId = 'overworld';
    this.name = '';
    this.token = '';
    this.selfId = null;
    this.players = [];
    this.agents = [];
    this.log = [];
    this.ws = null;
    this.connected = false;
    this.lastSent = 0;
    this.lastState = null;
    this.lastTile = null;
    this.pendingTalk = new Map();
    this.reconnectTimer = null;
    this.reconnectDelay = 2000;
    this.destroyed = false;
    this.hud = null;
    this.statusEl = null;
    this.logEl = null;
    this.onOpen = this.onOpen.bind(this);
    this.onMessage = this.onMessage.bind(this);
    this.onClose = this.onClose.bind(this);
    this.onError = this.onError.bind(this);
    this.init();
  }

  init() {
    let q;
    try {
      q = new URLSearchParams(window.location.search);
    } catch {
      q = new URLSearchParams();
    }
    const flag = String(q.get('room') || '').toLowerCase();
    if (!ROOM_FLAG_VALUES.has(flag)) return;
    this.enabled = true;
    this.roomId = (q.get('roomId') || 'overworld').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'overworld';
    let savedName = '';
    let savedToken = '';
    try {
      savedName = sessionStorage.getItem('lop-room-name') || '';
      savedToken = sessionStorage.getItem('lop-room-token') || '';
    } catch {
      /* ignore */
    }
    this.name = (q.get('name') || savedName || '').trim().slice(0, 32) || `Wanderer-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    this.token = savedToken || `${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    try {
      sessionStorage.setItem('lop-room-name', this.name);
      sessionStorage.setItem('lop-room-token', this.token);
    } catch {
      /* ignore */
    }
    this.createHud();
    this.connect();
  }

  createHud() {
    const host = this.game.ui?.el || this.game.root || document.body;
    const el = document.createElement('div');
    el.className = 'lop-room-hud';
    el.hidden = true;
    el.innerHTML = '<div class="lop-room-hud__status" data-room-status></div><div class="lop-room-hud__log" data-room-log></div>';
    host.appendChild(el);
    this.hud = el;
    this.statusEl = el.querySelector('[data-room-status]');
    this.logEl = el.querySelector('[data-room-log]');
    this.renderHud();
  }

  isLive() {
    return this.enabled && this.connected && this.status === 'live';
  }

  statusLabel() {
    if (!this.enabled) return 'Room: off';
    if (this.status === 'live') {
      const n = this.players.length;
      return `Room: live, ${n} player${n === 1 ? '' : 's'}`;
    }
    if (this.status === 'connecting') return 'Room: connecting…';
    return 'Room: offline';
  }

  setStatus(status) {
    this.status = status;
    this.renderHud();
    this.game.admin?.refreshRoomStatus?.();
  }

  renderHud() {
    if (!this.hud) return;
    this.hud.hidden = !this.enabled;
    if (this.statusEl) this.statusEl.textContent = this.statusLabel();
    if (this.logEl) {
      const lines = this.log.slice(-3).map((e) => e.text || '').filter(Boolean);
      this.logEl.innerHTML = lines.map((t) => `<div class="lop-room-hud__line">${esc(t)}</div>`).join('');
    }
  }

  connect() {
    if (!this.enabled || this.destroyed) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    this.setStatus('connecting');
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/api/lop/world/room/${encodeURIComponent(this.roomId)}/ws?name=${encodeURIComponent(this.name)}&token=${encodeURIComponent(this.token)}`;
    let ws;
    try {
      ws = new WebSocket(url);
    } catch {
      this.setStatus('offline');
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;
    ws.addEventListener('open', this.onOpen);
    ws.addEventListener('message', this.onMessage);
    ws.addEventListener('close', this.onClose);
    ws.addEventListener('error', this.onError);
  }

  scheduleReconnect() {
    if (!this.enabled || this.destroyed || this.reconnectTimer) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, this.reconnectDelay);
    this.reconnectDelay = Math.min(10000, Math.round(this.reconnectDelay * 1.5));
  }

  onOpen() {
    this.connected = true;
    this.reconnectDelay = 2000;
    this.lastTile = null;
    this.lastState = null;
    this.sendHello();
    this.syncLocal(true);
  }

  onError() {
    /* close event handles status and reconnect */
  }

  onClose(ev) {
    if (this.ws && ev && ev.target && ev.target !== this.ws) return;
    this.connected = false;
    this.ws = null;
    for (const [, pending] of this.pendingTalk) {
      window.clearTimeout(pending.timer);
      pending.resolve(null);
    }
    this.pendingTalk.clear();
    this.setStatus('offline');
    this.scheduleReconnect();
  }

  send(payload) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  sendHello() {
    if (!this.connected) return;
    const map = this.game.world?.map;
    const tile = this.game.state?.map;
    if (!map || !tile) return;
    const npcHomes = (map.npcs || []).map((n) => ({
      npcId: n.id,
      tile,
      x: n.homeX ?? n.x,
      y: n.homeY ?? n.y,
    }));
    this.lastTile = tile;
    this.send({ type: 'hello', npcHomes });
  }

  onMessage(ev) {
    let msg;
    try {
      msg = JSON.parse(ev.data);
    } catch {
      return;
    }
    if (!msg || !msg.type) return;
    if (msg.type === 'snapshot') {
      this.selfId = msg.you?.id || this.selfId;
      this.players = Array.isArray(msg.players) ? msg.players : [];
      this.agents = Array.isArray(msg.agents) ? msg.agents : [];
      this.log = Array.isArray(msg.log) ? msg.log : [];
      this.setStatus('live');
      return;
    }
    if (msg.type === 'player_join' || msg.type === 'player_move') {
      if (msg.player && msg.player.id) this.upsertPlayer(msg.player);
      return;
    }
    if (msg.type === 'player_leave') {
      this.players = this.players.filter((p) => p.id !== msg.playerId);
      this.renderHud();
      this.game.admin?.refreshRoomStatus?.();
      return;
    }
    if (msg.type === 'agents' || msg.type === 'roster') {
      this.agents = Array.isArray(msg.agents) ? msg.agents : [];
      this.renderHud();
      this.game.admin?.refreshRoomStatus?.();
      return;
    }
    if (msg.type === 'agent_update') {
      if (msg.agent && msg.agent.id) this.upsertAgent(msg.agent);
      return;
    }
    if (msg.type === 'talk') {
      const text = `${msg.speaker}: ${(msg.lines || []).join(' ')}`;
      this.log = [
        ...this.log,
        {
          at: msg.at || new Date().toISOString(),
          kind: 'talk',
          text,
          speaker: msg.speaker,
          lines: msg.lines || [],
          playerId: msg.playerId,
          playerName: msg.playerName,
          agentId: msg.agentId,
          npcId: msg.npcId,
        },
      ].slice(-20);
      this.renderHud();
      const pending = msg.requestId ? this.pendingTalk.get(msg.requestId) : null;
      if (pending) {
        window.clearTimeout(pending.timer);
        this.pendingTalk.delete(msg.requestId);
        pending.resolve(msg);
      }
      if (msg.playerId !== this.selfId) {
        this.game.ui?.toast?.(`${msg.speaker}: ${(msg.lines || []).join(' ')}`.slice(0, 180));
      }
      return;
    }
    if (msg.type === 'talk_error') {
      const pending = msg.requestId ? this.pendingTalk.get(msg.requestId) : null;
      if (pending) {
        window.clearTimeout(pending.timer);
        this.pendingTalk.delete(msg.requestId);
        pending.resolve(msg);
      }
    }
  }

  upsertPlayer(player) {
    const idx = this.players.findIndex((p) => p.id === player.id);
    if (idx >= 0) this.players[idx] = { ...this.players[idx], ...player };
    else this.players.push(player);
    this.renderHud();
    this.game.admin?.refreshRoomStatus?.();
  }

  upsertAgent(agent) {
    const idx = this.agents.findIndex((a) => a.id === agent.id);
    if (idx >= 0) this.agents[idx] = { ...this.agents[idx], ...agent };
    else this.agents.push(agent);
  }

  syncLocal(force = false) {
    if (!this.enabled || !this.connected) return;
    const s = this.game.state;
    if (!s) return;
    const moving = !!(this.game.world?.moving || this.game.world?.scriptedWalk);
    const now = performance.now();
    const tile = s.map;
    const changed =
      !this.lastState ||
      this.lastState.tile !== tile ||
      Math.abs(this.lastState.x - s.x) > 0.5 ||
      Math.abs(this.lastState.y - s.y) > 0.5 ||
      this.lastState.facing !== s.facing ||
      this.lastState.moving !== moving;
    if (!changed && !force) return;
    if (!force && now - this.lastSent < 80) return;
    if (tile !== this.lastTile) this.sendHello();
    this.lastSent = now;
    this.lastState = { tile, x: s.x, y: s.y, facing: s.facing, moving };
    this.send({
      type: 'move',
      tile,
      x: Math.round(s.x * 10) / 10,
      y: Math.round(s.y * 10) / 10,
      facing: s.facing,
      moving,
    });
  }

  talk({ agentId, npcId, message = null, perception = null, timeoutMs = 30000 }) {
    if (!this.connected) return Promise.resolve(null);
    const requestId = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        this.pendingTalk.delete(requestId);
        resolve(null);
      }, timeoutMs);
      this.pendingTalk.set(requestId, { resolve, timer });
      const ok = this.send({
        type: 'talk',
        requestId,
        agentId,
        npcId,
        tile: this.game.state?.map,
        mapName: this.game.world?.map?.name,
        message,
        perception,
      });
      if (!ok) {
        window.clearTimeout(timer);
        this.pendingTalk.delete(requestId);
        resolve(null);
      }
    });
  }

  playersOnTile(tile) {
    return this.players.filter((p) => p.id !== this.selfId && p.tile === tile);
  }

  agentsOnTile(tile) {
    return this.agents.filter((a) => a.tile === tile);
  }

  agentAnyFor(tile, npcId) {
    return this.agents.find((a) => a.tile === tile && a.npcId === npcId) || null;
  }

  activeAgentFor(tile, npcId) {
    const a = this.agentAnyFor(tile, npcId);
    return a && !a.paused ? a : null;
  }

  destroy() {
    this.destroyed = true;
    if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    for (const [, pending] of this.pendingTalk) {
      window.clearTimeout(pending.timer);
      pending.resolve(null);
    }
    this.pendingTalk.clear();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        /* ignore */
      }
    }
    this.ws = null;
    if (this.hud) this.hud.remove();
    this.hud = null;
  }
}
