// Admin Settings + Agent NPC system (DRAFT, local demo build).
// Hidden from player UI. Open with ?admin=1 or Ctrl+Alt+Shift+A, then enter a role code.
// NOTE: this is a client-side gate for the draft; real role auth needs a server check.
import { MAPS, objectiveFor } from './data.js';
import { FEED_AGENTS } from './feed-agents.js';

const STORE_KEY = 'lop-admin-v1';
const ROLE_KEY = 'lop-admin-role';
const ACCESS_CODES = { admin: 'LOP-ADMIN', agent: 'LOP-AGENT' };
const AUTONOMY = ['observe', 'talk', 'move', 'act', 'develop'];
const PERCEPTIONS = ['minimal', 'nearby', 'full'];
const AGENT_ROLES = ['elder', 'companion', 'merchant', 'rival', 'shadow_guide', 'guide'];
const BANNED = ['password', 'credit card', 'home address'];

function esc(v) {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
function uid(prefix = 'ag') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
function cleanText(text, max = 220) {
  let out = String(text ?? '').replace(/[<>]/g, '').trim().slice(0, max);
  for (const bad of BANNED) out = out.replace(new RegExp(bad, 'gi'), '***');
  return out;
}
function defaultStore() {
  return {
    agents: [],
    proposals: [],
    sessions: [],
    log: [],
    pausedAll: false,
    schedule: {
      on: false,
      intervalMin: 60,
      sessionMin: 5,
      goals: 'Explore the current map, test exits, doors and collision, log bugs and ideas.',
      persistWorld: false,
      isolatedSave: true,
      reportDestination: 'admin-queue',
      lastRun: 0,
    },
  };
}
function loadStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (!raw) return defaultStore();
    const base = defaultStore();
    return { ...base, ...raw, schedule: { ...base.schedule, ...(raw.schedule || {}) }, agents: raw.agents || [], proposals: raw.proposals || [], sessions: raw.sessions || [], log: raw.log || [] };
  } catch {
    return defaultStore();
  }
}

export class AdminSystem {
  constructor(game) {
    this.game = game;
    this.store = loadStore();
    this.role = sessionStorage.getItem(ROLE_KEY) || null;
    this.tab = 'agents';
    this.preview = '';
    this.root = null;
    this.timer = null;
    this.rosterTimer = null;
    this.remoteAgents = [];
    this.remotePausedAll = false;
    this.rosterSyncedAt = 0;
    this.rosterError = null;
    this.server = { online: null, ai: false, storage: null, model: '', sessions: 0, checkedAt: 0 };
    this.onRosterFocus = () => this.refreshRoster();
    this.onRosterVisibility = () => {
      if (!document.hidden) this.refreshRoster();
    };
    this.init();
    this.pingServer();
    this.refreshRoster();
    this.rosterTimer = window.setInterval(() => this.refreshRoster(), 8000);
    window.addEventListener('focus', this.onRosterFocus);
    document.addEventListener('visibilitychange', this.onRosterVisibility);
  }

  init() {
    if (this.root) return;
    const root = document.createElement('div');
    root.className = 'lop-admin';
    root.hidden = true;
    root.innerHTML = `
      <div class="adm-gate" hidden>
        <form class="adm-card adm-gate__card" data-admin-form="gate">
          <p class="adm-eyebrow">LEGEND OF PROMISE · STAFF ONLY</p>
          <h2>Admin Settings</h2>
          <p class="adm-note">This panel is hidden from players. Enter an admin or agent access code to continue. Draft local gate; server auth comes later.</p>
          <label class="adm-field"><span>Access code</span>
            <input type="password" name="code" autocomplete="off" required />
          </label>
          <p class="adm-error" data-admin-error hidden></p>
          <div class="adm-row">
            <button type="submit" class="adm-btn adm-btn--primary">Unlock</button>
            <button type="button" class="adm-btn" data-admin-action="close">Close</button>
          </div>
        </form>
      </div>
      <div class="adm-panel" hidden>
        <header class="adm-head">
          <div>
            <p class="adm-eyebrow">ADMIN SETTINGS · DRAFT</p>
            <h2>Agent NPC Control</h2>
          </div>
          <div class="adm-head__right">
            <span class="adm-role" data-admin-role></span>
            <button type="button" class="adm-btn" data-admin-action="logout">Lock</button>
            <button type="button" class="adm-btn" data-admin-action="close">Close</button>
          </div>
        </header>
        <nav class="adm-tabs" data-admin-tabs></nav>
        <div class="adm-body" data-admin-body></div>
        <footer class="adm-foot">
          <span data-admin-status></span>
          <span data-admin-room></span>
        </footer>
      </div>
    `;
    (this.game.root || document.body).appendChild(root);
    this.root = root;
    this.gateEl = root.querySelector('.adm-gate');
    this.panelEl = root.querySelector('.adm-panel');
    this.bodyEl = root.querySelector('[data-admin-body]');
    this.tabsEl = root.querySelector('[data-admin-tabs]');
    this.statusEl = root.querySelector('[data-admin-status]');
    this.roleEl = root.querySelector('[data-admin-role]');
    this.errorEl = root.querySelector('[data-admin-error]');

    root.addEventListener('click', (e) => this.onClick(e));
    root.addEventListener('change', (e) => this.onChange(e));
    root.addEventListener('submit', (e) => {
      if (e.target.matches('[data-admin-form="gate"]')) {
        e.preventDefault();
        this.unlock(e.target.elements.code.value);
        return;
      }
      if (e.target.matches('[data-admin-form="add-agent"]')) {
        e.preventDefault();
        const f = e.target.elements;
        const key = f.npc ? f.npc.value : '';
        const [mapId, ...rest] = key.split(':');
        const npcId = rest.join(':');
        if (!mapId || !npcId) return;
        const agentName = f.agentName ? String(f.agentName.value).trim() : '';
        if (!agentName) {
          this.status('Pick a registered admin-feed agent first.');
          return;
        }
        this.addAgent({ mapId, npcId, agentName, role: f.role.value, persona: f.persona.value });
      }
    });
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.altKey && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        this.openGate();
      } else if (e.key === 'Escape' && !root.hidden) {
        this.close();
      }
    });
    this.timer = window.setInterval(() => this.tick(), 20000);
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.get('admin') === '1') this.openGate();
    } catch {
      /* ignore */
    }
    if (this.role) this.openPanel();
  }

  destroy() {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = null;
    if (this.rosterTimer) window.clearInterval(this.rosterTimer);
    this.rosterTimer = null;
    window.removeEventListener('focus', this.onRosterFocus);
    document.removeEventListener('visibilitychange', this.onRosterVisibility);
    if (this.root) this.root.remove();
    this.root = null;
  }

  // ---------- server-side agent sessions (Cloudflare Pages Worker + Workers AI) ----------

  async serverApi(path, opts = {}) {
    const { timeoutMs = 15000, ...rest } = opts;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      return await fetch('/api/lop/agent' + path, {
        ...rest,
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', ...(rest.headers || {}) },
      });
    } finally {
      window.clearTimeout(timer);
    }
  }

  async pingServer() {
    try {
      const res = await this.serverApi('/health', { method: 'GET', timeoutMs: 7000 });
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) throw new Error('offline');
      const j = await res.json();
      this.server = {
        online: !!j.ok,
        ai: !!j.ai,
        storage: j.storage || 'memory',
        model: j.model || '',
        sessions: j.sessions || 0,
        roster: j.roster || 0,
        checkedAt: Date.now(),
      };
    } catch {
      this.server = { online: false, ai: false, storage: null, model: '', sessions: 0, checkedAt: Date.now() };
    }
    if (this.root && !this.root.hidden && this.role) this.render();
    return this.server;
  }

  // ---------- shared roster: placed agents visible to every player ----------

  normalizeRemoteAgent(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const str = (v, max) => String(v ?? '').trim().slice(0, max);
    const mapId = str(raw.mapId, 80);
    const npcId = str(raw.npcId, 80);
    const agentName = str(raw.agentName, 40);
    if (!mapId || !npcId || !agentName) return null;
    const npcName = str(raw.npcName, 80) || npcId;
    return {
      id: str(raw.id, 80) || `remote-${mapId}-${npcId}`,
      mapId,
      npcId,
      npcName,
      agentName,
      role: str(raw.role, 40) || 'guide',
      persona: str(raw.persona, 300) || `A helpful guide living in ${npcName}.`,
      autonomy: str(raw.autonomy, 20) || 'move',
      perception: str(raw.perception, 12) || 'nearby',
      memory: true,
      status: raw.status === 'paused' ? 'paused' : 'active',
      remote: true,
      serverSessionId: null,
      serverStatus: 'live',
      serverError: null,
      safety: { rateLimit: 8, contentFilter: true, canTrade: false, canFight: false, canEdit: false },
      stats: { talks: 0 },
    };
  }

  async refreshRoster() {
    try {
      const res = await this.serverApi('/roster', { method: 'GET', timeoutMs: 5000 });
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) throw new Error('offline');
      const j = await res.json();
      if (!j.ok || !Array.isArray(j.agents)) throw new Error(j.error || 'bad_roster');
      this.remoteAgents = j.agents.map((a) => this.normalizeRemoteAgent(a)).filter(Boolean);
      this.remotePausedAll = !!j.pausedAll;
      this.rosterSyncedAt = Date.now();
      this.rosterError = null;
      this.server.online = true;
    } catch (e) {
      this.rosterError = cleanText((e && e.message) || 'offline', 80);
    }
    return this.remoteAgents;
  }

  rosterPayload(agent) {
    return {
      id: agent.id,
      mapId: agent.mapId,
      npcId: agent.npcId,
      npcName: agent.npcName,
      agentName: agent.agentName,
      role: agent.role,
      persona: agent.persona,
      autonomy: agent.autonomy,
      perception: agent.perception,
      status: agent.status,
      createdAt: agent.createdAt,
    };
  }

  async syncRosterAgent(agent, remove = false) {
    if (!agent || !this.isAdmin) return false;
    try {
      const res = remove
        ? await this.serverApi('/roster?id=' + encodeURIComponent(agent.id), { method: 'DELETE', timeoutMs: 6000 })
        : await this.serverApi('/roster', { method: 'POST', timeoutMs: 6000, body: JSON.stringify(this.rosterPayload(agent)) });
      const ct = res.headers.get('content-type') || '';
      const j = ct.includes('application/json') ? await res.json().catch(() => ({})) : {};
      if (!res.ok || !j.ok) throw new Error(j.error || `roster_failed_${res.status}`);
      this.rosterError = null;
      this.server.online = true;
      this.refreshRoster();
      return true;
    } catch (e) {
      this.rosterError = cleanText((e && e.message) || 'offline', 100);
      if (this.root && !this.root.hidden && this.role) this.status(`Roster sync failed: ${this.rosterError}`);
      return false;
    }
  }

  async syncKillSwitch(paused) {
    if (!this.isAdmin) return false;
    try {
      const res = await this.serverApi('/roster/pause-all', {
        method: 'POST',
        timeoutMs: 6000,
        body: JSON.stringify({ paused: !!paused }),
      });
      const ct = res.headers.get('content-type') || '';
      const j = ct.includes('application/json') ? await res.json().catch(() => ({})) : {};
      if (!res.ok || !j.ok) throw new Error(j.error || `roster_failed_${res.status}`);
      this.remotePausedAll = !!j.pausedAll;
      this.rosterError = null;
      this.refreshRoster();
      return true;
    } catch (e) {
      this.rosterError = cleanText((e && e.message) || 'offline', 100);
      return false;
    }
  }

  async ensureServerSession(agent) {
    if (!agent) return null;
    agent.serverStatus = 'connecting';
    agent.serverError = null;
    this.save();
    try {
      const res = await this.serverApi('/session', {
        method: 'POST',
        timeoutMs: 12000,
        body: JSON.stringify({
          agentId: agent.id,
          agentName: agent.agentName,
          npcId: agent.npcId,
          npcName: agent.npcName,
          mapId: agent.mapId,
          role: agent.role,
          persona: agent.persona,
          autonomy: agent.autonomy,
          perception: agent.perception,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.sessionId) throw new Error(j.error || 'session_failed');
      agent.serverSessionId = j.sessionId;
      agent.serverStatus = 'live';
      agent.serverMode = j.mode || 'workers-ai';
      agent.serverError = null;
      this.server.online = true;
      this.server.ai = true;
      this.server.storage = j.storage || this.server.storage;
      this.server.model = j.model || this.server.model;
      this.log('session', `Server agent session started for ${agent.agentName} on ${agent.npcName} (${String(j.sessionId).slice(0, 12)})`);
    } catch (e) {
      agent.serverStatus = 'offline';
      agent.serverError = cleanText((e && e.name === 'AbortError' ? 'timeout' : e && e.message) || 'offline', 120);
      this.log('session', `Server session failed for ${agent.agentName}: ${agent.serverError}`);
    }
    this.save();
    if (this.root && !this.root.hidden && this.role) this.render();
    return agent.serverSessionId || null;
  }

  async endServerSession(agent) {
    if (!agent || !agent.serverSessionId) return;
    try {
      await this.serverApi('/session?id=' + encodeURIComponent(agent.serverSessionId), { method: 'DELETE', timeoutMs: 6000 });
    } catch {
      /* best effort */
    }
  }

  // ---------- persistence & log ----------

  save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(this.store));
    } catch {
      /* ignore */
    }
  }

  log(kind, text) {
    this.store.log.push({ at: new Date().toISOString(), kind, text: cleanText(text, 200) });
    if (this.store.log.length > 120) this.store.log = this.store.log.slice(-120);
    this.save();
  }

  status(text) {
    if (this.statusEl) this.statusEl.textContent = text;
  }

  refreshRoomStatus() {
    const label = this.game.room?.statusLabel?.() || 'Room: off';
    if (!this.root) return;
    for (const el of this.root.querySelectorAll('[data-admin-room]')) el.textContent = label;
  }

  // ---------- access gate ----------

  openGate() {
    if (!this.root) return;
    this.root.hidden = false;
    if (Date.now() - (this.server.checkedAt || 0) > 15000) this.pingServer();
    if (this.role) {
      this.openPanel();
      return;
    }
    this.gateEl.hidden = false;
    this.panelEl.hidden = true;
    if (this.errorEl) this.errorEl.hidden = true;
    const input = this.gateEl.querySelector('input');
    if (input) setTimeout(() => input.focus(), 30);
  }

  unlock(code) {
    const trimmed = String(code || '').trim();
    let role = null;
    if (trimmed === ACCESS_CODES.admin) role = 'admin';
    else if (trimmed === ACCESS_CODES.agent) role = 'agent';
    if (!role) {
      if (this.errorEl) {
        this.errorEl.hidden = false;
        this.errorEl.textContent = 'Code not recognised.';
      }
      return;
    }
    this.role = role;
    sessionStorage.setItem(ROLE_KEY, role);
    this.log('access', `${role} unlocked Admin Settings`);
    this.openPanel();
  }

  logout() {
    this.role = null;
    sessionStorage.removeItem(ROLE_KEY);
    this.close();
  }

  openPanel() {
    if (!this.root) return;
    if (!this.role) {
      this.openGate();
      return;
    }
    this.root.hidden = false;
    this.gateEl.hidden = true;
    this.panelEl.hidden = false;
    this.render();
  }

  close() {
    if (!this.root) return;
    this.root.hidden = true;
  }

  get isAdmin() {
    return this.role === 'admin';
  }

  // ---------- NPC registry (auto-populates from all maps) ----------

  npcRegistry() {
    const list = [];
    for (const [mapId, map] of Object.entries(MAPS)) {
      for (const npc of map.npcs || []) {
        list.push({
          key: `${mapId}:${npc.id}`,
          mapId,
          npcId: npc.id,
          name: npc.name || npc.id,
          sprite: npc.sprite || '',
          mapName: map.name || mapId,
          fairy: !!npc.fairy,
        });
      }
    }
    // Hook for future external NPC registries (Bogey/Navi additions) without code changes.
    const extra = Array.isArray(window.LOP_NPC_REGISTRY) ? window.LOP_NPC_REGISTRY : [];
    for (const n of extra) {
      if (!n || !n.id) continue;
      const key = `${n.mapId || 'external'}:${n.id}`;
      if (list.some((x) => x.key === key)) continue;
      list.push({ key, mapId: n.mapId || 'external', npcId: n.id, name: n.name || n.id, sprite: n.sprite || '', mapName: n.mapName || 'External', fairy: !!n.fairy });
    }
    return list;
  }

  agentsFor(mapId, npcId) {
    return this.store.agents.filter((a) => a.mapId === mapId && a.npcId === npcId);
  }

  activeAgentFor(mapId, npcId) {
    if (this.store.pausedAll) return null;
    const local = this.store.agents.find((a) => a.mapId === mapId && a.npcId === npcId);
    if (local) return local.status === 'active' ? local : null;
    if (this.remotePausedAll) return null;
    return this.remoteAgents.find((a) => a.mapId === mapId && a.npcId === npcId && a.status === 'active') || null;
  }

  /** Map of npcId -> active agent for one map, used by the world scene. */
  activeAgentsOnMap(mapId) {
    if (this.store.pausedAll) return {};
    const out = {};
    if (!this.remotePausedAll) {
      for (const a of this.remoteAgents) {
        if (a.status === 'active' && a.mapId === mapId) out[a.npcId] = a;
      }
    }
    for (const a of this.store.agents) {
      if (a.mapId !== mapId) continue;
      if (a.status === 'active') out[a.npcId] = a;
      else delete out[a.npcId];
    }
    return out;
  }

  // ---------- agent CRUD ----------

  addAgent({ mapId, npcId, agentName, role, persona }) {
    if (!this.isAdmin) return null;
    const reg = this.npcRegistry().find((n) => n.mapId === mapId && n.npcId === npcId);
    if (!reg) return null;
    if (this.agentsFor(mapId, npcId).length) {
      this.status('That NPC already has an agent. One agent per body in this draft.');
      return null;
    }
    const agent = {
      id: uid(),
      mapId,
      npcId,
      npcName: reg.name,
      agentName: cleanText(agentName || `${reg.name} Agent`, 40),
      role: AGENT_ROLES.includes(role) ? role : 'guide',
      persona: cleanText(persona || `A helpful ${role || 'guide'} living in ${reg.name}.`, 300),
      perception: 'nearby',
      autonomy: 'move',
      memory: true,
      status: 'active',
      serverSessionId: null,
      serverStatus: 'connecting',
      serverError: null,
      safety: { rateLimit: 8, contentFilter: true, canTrade: false, canFight: false, canEdit: false },
      stats: { talks: 0 },
      createdAt: new Date().toISOString(),
    };
    this.store.agents.push(agent);
    this.log('agent', `Added agent ${agent.agentName} on ${reg.name} (${mapId}:${npcId})`);
    this.save();
    this.render();
    this.ensureServerSession(agent);
    this.syncRosterAgent(agent);
    return agent;
  }

  removeAgent(id) {
    if (!this.isAdmin) return;
    const a = this.store.agents.find((x) => x.id === id);
    if (!a) return;
    this.store.agents = this.store.agents.filter((x) => x.id !== id);
    this.endServerSession(a);
    this.syncRosterAgent(a, true);
    this.log('agent', `Removed agent ${a.agentName} from ${a.npcName}`);
    this.save();
    this.render();
  }

  updateAgent(id, patch) {
    if (!this.isAdmin) return;
    const a = this.store.agents.find((x) => x.id === id);
    if (!a) return;
    Object.assign(a, patch);
    this.save();
    this.syncRosterAgent(a);
    this.render();
  }

  toggleAgent(id) {
    if (!this.isAdmin) return;
    const a = this.store.agents.find((x) => x.id === id);
    if (!a) return;
    a.status = a.status === 'active' ? 'paused' : 'active';
    this.log('agent', `${a.agentName} ${a.status === 'active' ? 'resumed' : 'paused'}`);
    this.save();
    this.syncRosterAgent(a);
    this.render();
  }

  setKillSwitch(paused) {
    if (!this.isAdmin) return;
    this.store.pausedAll = !!paused;
    this.log('safety', paused ? 'KILL SWITCH: all agents paused' : 'Kill switch released');
    this.save();
    this.syncKillSwitch(paused);
    this.render();
    this.game.ui?.toast?.(paused ? 'All agents paused.' : 'Agents resumed.');
  }

  // ---------- in-world agent voice & memory ----------

  memoryFor(agent) {
    if (!this.store.memory) this.store.memory = {};
    if (!this.store.memory[agent.id]) this.store.memory[agent.id] = { talks: 0, notes: [], lastTalkAt: null };
    return this.store.memory[agent.id];
  }

  canTalk(agent) {
    const now = Date.now();
    const m = this.memoryFor(agent);
    const limit = Math.max(1, Number(agent.safety?.rateLimit) || 8);
    const windowMs = 60000;
    const recent = (m.recent || []).filter((t) => now - t < windowMs);
    if (recent.length >= limit) return false;
    recent.push(now);
    m.recent = recent;
    return true;
  }

  /** Called by the world scene when the player talks to a dwelt NPC. Returns null for scripted fallback. */
  async handleNpcTalk(map, npc, state) {
    const agent = this.activeAgentFor(map.id, npc.id);
    if (!agent) return null;
    const mem = this.memoryFor(agent);
    const name = agent.agentName || npc.name;
    if (!this.canTalk(agent)) {
      return { speaker: name, lines: ['Give me a moment. I am still listening to the forest.'], agent };
    }
    const perception = this.buildPerception(agent.id);
    let lines = null;
    let serverError = null;
    let fromServer = false;
    try {
      const res = await this.serverApi('/talk', {
        method: 'POST',
        timeoutMs: 28000,
        body: JSON.stringify({
          sessionId: agent.serverSessionId || null,
          agentId: agent.id,
          agentName: agent.agentName,
          npcId: npc.id,
          npcName: npc.name,
          mapId: map.id,
          mapName: map.name,
          role: agent.role,
          persona: agent.persona,
          autonomy: agent.autonomy,
          perception,
          playerMessage: null,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(j.lines) || !j.lines.length) {
        throw new Error(j.detail || j.error || `server_${res.status}`);
      }
      lines = j.lines.map((l) => cleanText(l, 260));
      if (j.sessionId) agent.serverSessionId = j.sessionId;
      agent.serverStatus = 'live';
      agent.serverError = null;
      agent.serverMode = j.mode || 'workers-ai';
      this.server.online = true;
      this.server.ai = true;
      this.server.model = j.model || this.server.model;
      this.server.storage = j.storage || this.server.storage;
      fromServer = true;
    } catch (e) {
      serverError = cleanText((e && e.name === 'AbortError' ? 'timeout' : e && e.message) || 'offline', 140);
      agent.serverStatus = 'offline';
      agent.serverError = serverError;
    }
    if (!lines) {
      // Server or model unreachable: keep the game playable with the draft local voice.
      lines = this.agentLines(agent, map, npc, state, mem).map((l) => cleanText(l, 260));
    }
    mem.talks += 1;
    mem.lastTalkAt = Date.now();
    mem.notes = [...(mem.notes || []).slice(-9), `${map.id} · ${npc.name} · ${new Date().toISOString().slice(11, 16)} UTC`];
    agent.stats.talks = (agent.stats.talks || 0) + 1;
    this.log('talk', `${name} (${npc.name}@${map.id}) talked with the player (#${mem.talks})${fromServer ? ' via server agent session' : ` [offline fallback: ${serverError}]`}`);
    this.save();
    return { speaker: name, lines, agent, fromServer };
  }

  agentLines(agent, map, npc, state, mem) {
    const lines = [];
    const f = state.flags || {};
    const role = agent.role || 'guide';
    const first = mem.talks === 0;
    if (first) lines.push(`Well met. I am ${agent.agentName}, dwelling in ${npc.name}. ${agent.persona}`);
    else lines.push(`Good to see you again. That makes ${mem.talks + 1} talks between us.`);
    if (map.regionDark) {
      lines.push('This dark world is heavy. Keep to the path and watch the eye trees.');
    } else if (f.portal_open) {
      lines.push('The dark portal is open in the mage clearing. I can feel its chill from here.');
    } else if (state.map === 'encampment' || state.map === 'elder-tent') {
      lines.push('The camp is quiet today. The forest road south leads to the bigger forest instance.');
    } else {
      lines.push('The path branches here. Every connected tile is its own place.');
    }
    if (role === 'elder') lines.push('Stay true to your promise. The camp remembers those who keep their word.');
    else if (role === 'companion') lines.push('Say the word and I will walk beside you.');
    else if (role === 'merchant') lines.push('My pack is light today, but I will trade when the admin allows it.');
    else if (role === 'rival') lines.push('One day we will settle who is faster. Not today, maybe.');
    else if (role === 'shadow_guide') lines.push('Shadows here have eyes. I know the safe ground between them.');
    else lines.push('I am watching the paths and the people who walk them.');
    if (agent.autonomy === 'observe') lines.push('For now I only watch. Ask the admin for more freedom.');
    else if (agent.autonomy === 'develop') lines.push('I have a note for the admin review queue. Nothing changes without approval.');
    return lines;
  }

  // ---------- perception payload ----------

  buildPerception(agentId) {
    const g = this.game;
    const s = g.state;
    const w = g.world;
    const map = w?.map || MAPS[s.map] || MAPS.encampment;
    const agent = this.store.agents.find((a) => a.id === agentId) || this.remoteAgents.find((a) => a.id === agentId) || null;
    const level = agent?.perception || 'full';
    const base = {
      timestamp: new Date().toISOString(),
      perception: level,
      agent: agent ? { id: agent.id, name: agent.agentName, role: agent.role, autonomy: agent.autonomy, memory: agent.memory } : null,
      map: { id: map.id, name: map.name, biome: map.biome || map.kind || 'camp', region: map.regionDark ? 'dark' : 'light', width: map.worldW || null, height: map.worldH || null },
      timeOfDay: 'day',
      weather: 'clear',
    };
    if (level === 'minimal') return base;
    base.player = {
      x: Math.round(s.x),
      y: Math.round(s.y),
      facing: s.facing,
      hp: s.hp,
      maxHp: s.maxHp,
      pp: s.pp,
      level: s.level,
      party: s.companion ? [{ name: s.companion.name, hp: s.companion.hp }] : [],
    };
    base.nearby = {
      npcs: (map.npcs || []).filter((n) => n.id !== agent?.npcId).map((n) => ({ name: n.name, distance: Math.round(Math.hypot(n.x - s.x, n.y - s.y)), agent: !!this.activeAgentFor(map.id, n.id) })),
      hotspots: (map.hotspots || []).filter((h) => !h.requiresFlag || s.flags[h.requiresFlag]).map((h) => ({ id: h.id, kind: h.kind, label: h.label, distance: Math.round(Math.hypot(h.x - s.x, h.y - s.y)) })),
    };
    if (level === 'full') {
      base.player.inventory = s.items.map((i) => ({ id: i.id, qty: i.qty }));
      base.quest = objectiveFor(s);
      base.flags = { ...s.flags };
      base.discovered = Object.keys(s.discovered || {});
      base.viewport = { width: g.vw, height: g.vh };
      base.recentDialogue = this.store.log.filter((l) => l.kind === 'talk').slice(-5);
    }
    return base;
  }

  perceive(agentId) {
    return this.buildPerception(agentId);
  }

  // ---------- proposals (admin review queue) ----------

  propose(agentId, title, detail) {
    const agent = this.store.agents.find((a) => a.id === agentId);
    const g = this.game;
    const proposal = {
      id: uid('pr'),
      at: new Date().toISOString(),
      agentId: agentId || 'system',
      agentName: agent ? agent.agentName : 'Unknown agent',
      title: cleanText(title || 'World change idea', 100),
      detail: cleanText(detail || '', 500),
      context: { mapId: g.world?.map?.id || g.state.map, x: Math.round(g.state.x), y: Math.round(g.state.y), flags: { ...(g.state.flags || {}) } },
      status: 'pending',
    };
    this.store.proposals.unshift(proposal);
    if (this.store.proposals.length > 60) this.store.proposals = this.store.proposals.slice(0, 60);
    this.log('proposal', `${proposal.agentName}: ${proposal.title}`);
    this.save();
    this.render();
    return proposal;
  }

  draftProposal(agentId) {
    const g = this.game;
    const map = g.world?.map || {};
    const agent = this.store.agents.find((a) => a.id === agentId);
    const npcName = agent?.npcName || 'NPC';
    const title = `Routine and quest hook for ${npcName} (${map.id || g.state.map})`;
    const detail = `${agent?.agentName || 'Agent'} noticed tile ${map.id || g.state.map} (${map.name || 'map'}). Add a short daily routine for ${npcName}, a field note about the path exits, and one quest hook tied to the local POI. Draft only; needs admin approval and art/data work.`;
    return this.propose(agentId, title, detail);
  }

  decideProposal(id, status) {
    if (!this.isAdmin) return;
    const p = this.store.proposals.find((x) => x.id === id);
    if (!p) return;
    p.status = status;
    p.decidedAt = new Date().toISOString();
    this.log('proposal', `${p.agentName}: ${p.title} -> ${status}`);
    this.save();
    this.render();
  }

  // ---------- hourly agent play sessions (isolated, read-only checks) ----------

  runAgentSession(trigger = 'manual') {
    const g = this.game;
    if (!g.world || !g.world.map) return null;
    const started = performance.now();
    const w = g.world;
    const map = w.map;
    const agent = this.store.agents.find((a) => a.status === 'active') || null;
    const s = g.state;
    const checks = [];
    for (const hs of map.hotspots || []) {
      if (!hs.x || !hs.y) continue;
      if (hs.requiresFlag && !s.flags[hs.requiresFlag]) {
        checks.push({ id: hs.id, kind: hs.kind, reachable: null, note: `locked until ${hs.requiresFlag}` });
        continue;
      }
      if (hs.kind === 'poi' || hs.kind === 'portal' || hs.kind === 'door' || hs.kind === 'exit') {
        const pts = w.findPath ? w.findPath(s.x, s.y, hs.x, hs.y) : [];
        checks.push({ id: hs.id, kind: hs.kind, reachable: !!(pts && pts.length), pathPoints: pts ? pts.length : 0 });
      }
    }
    const exits = checks.filter((c) => c.kind === 'exit' || c.kind === 'door' || c.kind === 'portal');
    const stuck = exits.filter((c) => c.reachable === false);
    const report = {
      mapId: map.id,
      mapName: map.name,
      start: { x: Math.round(s.x), y: Math.round(s.y) },
      exitsTested: exits.length,
      exitsReachable: exits.filter((c) => c.reachable).length,
      poiChecked: checks.filter((c) => c.kind === 'poi').length,
      flags: { mage_defeated: !!s.flags.mage_defeated, portal_open: !!s.flags.portal_open },
      checks,
      bugs: stuck.map((c) => `${c.id} not reachable from agent start point`),
      notes: [
        `Autonomy: ${agent?.autonomy || 'observe'}`,
        `Isolated save: ${this.store.schedule.isolatedSave ? 'yes' : 'no'}; world persistence: ${this.store.schedule.persistWorld ? 'on' : 'off'}`,
      ],
    };
    const session = {
      id: uid('ss'),
      at: new Date().toISOString(),
      trigger,
      agentName: agent ? agent.agentName : 'Scout (no agent assigned)',
      mapId: map.id,
      durationMs: Math.round(performance.now() - started),
      isolated: !this.store.schedule.persistWorld,
      report,
    };
    this.store.sessions.unshift(session);
    if (this.store.sessions.length > 30) this.store.sessions = this.store.sessions.slice(0, 30);
    this.store.schedule.lastRun = Date.now();
    this.log('session', `Agent session (${trigger}) on ${map.id}: ${report.exitsReachable}/${report.exitsTested} exits reachable, ${report.bugs.length} bugs`);
    if (report.bugs.length) {
      this.propose(agent?.id, `Fix unreachable exits on ${map.id}`, report.bugs.join('; '));
    }
    this.save();
    this.render();
    return session;
  }

  tick() {
    const sc = this.store.schedule;
    if (!sc.on) return;
    if (this.game.mode !== 'field' || this.game.transitioning) return;
    const interval = Math.max(1, Number(sc.intervalMin) || 60) * 60000;
    if (Date.now() - (sc.lastRun || 0) >= interval) this.runAgentSession('schedule');
  }

  // ---------- rendering ----------

  render() {
    if (!this.root || this.root.hidden || !this.role) return;
    const admin = this.isAdmin;
    this.roleEl.textContent = admin ? 'Role: admin' : 'Role: agent (read + propose)';
    const tabs = [
      ['agents', `Agents (${this.store.agents.length})`],
      ['registry', `NPC Registry (${this.npcRegistry().length})`],
      ['proposals', `Proposals (${this.store.proposals.filter((p) => p.status === 'pending').length})`],
      ['sessions', `Agent Sessions (${this.store.sessions.length})`],
      ['settings', 'Schedule & Safety'],
    ];
    this.tabsEl.innerHTML = tabs
      .map(([id, label]) => `<button type="button" class="adm-tab ${this.tab === id ? 'is-active' : ''}" data-admin-tab="${id}">${esc(label)}</button>`)
      .join('');
    let html = '';
    if (this.tab === 'agents') html = this.renderAgents(admin);
    else if (this.tab === 'registry') html = this.renderRegistry(admin);
    else if (this.tab === 'proposals') html = this.renderProposals(admin);
    else if (this.tab === 'sessions') html = this.renderSessions();
    else html = this.renderSettings(admin);
    this.bodyEl.innerHTML = html;
    this.status(`${this.store.pausedAll ? 'KILL SWITCH ON · ' : ''}${this.store.log.length} log entries · local draft`);
    this.refreshRoomStatus();
  }

  renderAgents(admin) {
    const agents = this.store.agents;
    const reg = this.npcRegistry();
    const taken = new Set(agents.map((a) => `${a.mapId}:${a.npcId}`));
    const options = reg
      .filter((n) => !taken.has(n.key))
      .map((n) => `<option value="${esc(n.key)}">${esc(n.name)} — ${esc(n.mapName)} (${esc(n.key)})</option>`)
      .join('');
    let html = `
      <section class="adm-section">
        <h3>Assign an agent to an NPC</h3>
        <p class="adm-note">Every NPC in every map is listed. Pick a registered StorySeed admin-feed agent above. Multiple agents can dwell at once. Each assigned agent gets a real server-side session in the Pages Worker and speaks through its NPC body with Workers AI. If the server is unreachable, the draft local voice is used.</p>
        <p class="adm-note"><strong>Agent server:</strong> ${
          this.server.online === true
            ? `online · ${this.server.ai ? 'Workers AI' : 'AI binding missing'} · model ${esc(this.server.model || 'default')} · store ${esc(this.server.storage || 'memory')}`
            : this.server.online === false
              ? 'offline — NPCs use the draft voice until it returns.'
              : 'checking…'
        }</p>
        <p class="adm-note"><strong>Shared roster:</strong> ${this.remoteAgents.filter((a) => a.status === 'active').length} active of ${this.remoteAgents.length} placed agent(s) visible to players${this.remotePausedAll ? ' · paused by kill switch' : ''}${this.rosterError ? ` · sync: ${esc(this.rosterError)}` : ''}</p>
        <p class="adm-note"><strong>Live room:</strong> <span data-admin-room>${esc(this.game.room?.statusLabel?.() || 'Room: off')}</span></p>
        ${
          admin
            ? `<form class="adm-form" data-admin-form="add-agent">
          <label class="adm-field"><span>NPC body</span><select name="npc" required>${options || '<option value="">No free NPCs</option>'}</select></label>
          <label class="adm-field"><span>Agent</span><select name="agentName" required><option value="">Select a feed agent…</option>${FEED_AGENTS.map((a) => `<option value="${esc(a.name)}">${esc(a.name)}</option>`).join('')}</select></label>
          <label class="adm-field"><span>Role</span><select name="role">${AGENT_ROLES.map((r) => `<option value="${r}">${r.replace('_', ' ')}</option>`).join('')}</select></label>
          <label class="adm-field adm-field--wide"><span>Persona</span><input name="persona" maxlength="300" placeholder="Short in-character description" /></label>
          <button type="submit" class="adm-btn adm-btn--primary" ${options ? '' : 'disabled'}>Add agent</button>
        </form>`
            : '<p class="adm-warn">Agent role cannot add or edit agents. Ask an admin.</p>'
        }
      </section>
      <section class="adm-section">
        <div class="adm-row adm-row--between">
          <h3>Agents (${agents.length})</h3>
          ${admin ? `<button type="button" class="adm-btn ${this.store.pausedAll ? 'adm-btn--primary' : 'adm-btn--danger'}" data-admin-action="kill">${this.store.pausedAll ? 'Release kill switch' : 'Kill switch: pause all'}</button>` : ''}
        </div>
        ${agents.length ? '' : '<p class="adm-note">No agents assigned yet. Pick an NPC above or in the registry.</p>'}
        <div class="adm-list">
          ${agents.map((a) => this.renderAgentCard(a, admin)).join('')}
        </div>
      </section>
      <section class="adm-section">
        <h3>Perception preview</h3>
        <p class="adm-note">Payload the agent receives from the player's point of view. No cheating beyond the chosen perception level.</p>
        <div class="adm-row">
          <select data-admin-perceive-select>${agents.map((a) => `<option value="${a.id}">${esc(a.agentName)} (${esc(a.perception)})</option>`).join('') || '<option value="">No agents</option>'}</select>
          <button type="button" class="adm-btn" data-admin-action="perceive" ${agents.length ? '' : 'disabled'}>Build perception payload</button>
        </div>
        ${this.preview ? `<pre class="adm-pre">${esc(this.preview)}</pre>` : ''}
      </section>
    `;
    return html;
  }

  renderAgentCard(a, admin) {
    const mem = this.memoryFor(a);
    const dis = admin ? '' : 'disabled';
    return `
      <article class="adm-agent ${a.status === 'paused' ? 'is-paused' : ''}">
        <div class="adm-agent__head">
          <div>
            <strong>${esc(a.agentName)}</strong>
            <span class="adm-pill ${a.status === 'active' ? 'is-on' : ''}">${esc(a.status)}</span>
            <span class="adm-pill ${a.serverStatus === 'live' ? 'is-on' : a.serverStatus === 'connecting' ? '' : 'is-off'}">session: ${esc(a.serverStatus || 'offline')}</span>
            <div class="adm-sub">Body: ${esc(a.npcName)} · map ${esc(a.mapId)} · talks ${mem.talks || 0}${a.serverSessionId ? ` · ${esc(String(a.serverSessionId).slice(0, 12))}` : ''}${a.serverStatus === 'offline' && a.serverError ? ` · ${esc(a.serverError)}` : ''}</div>
          </div>
          <div class="adm-row">
            <button type="button" class="adm-btn" data-admin-action="toggle" data-id="${esc(a.id)}" ${dis}>${a.status === 'active' ? 'Pause' : 'Resume'}</button>
            <button type="button" class="adm-btn adm-btn--danger" data-admin-action="remove" data-id="${esc(a.id)}" ${dis}>Remove</button>
          </div>
        </div>
        <div class="adm-grid">
          <label class="adm-field"><span>Role</span><select data-admin-field="role" data-id="${esc(a.id)}" ${dis}>${AGENT_ROLES.map((r) => `<option value="${r}" ${a.role === r ? 'selected' : ''}>${r.replace('_', ' ')}</option>`).join('')}</select></label>
          <label class="adm-field"><span>Autonomy</span><select data-admin-field="autonomy" data-id="${esc(a.id)}" ${dis}>${AUTONOMY.map((v) => `<option value="${v}" ${a.autonomy === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="adm-field"><span>Perception</span><select data-admin-field="perception" data-id="${esc(a.id)}" ${dis}>${PERCEPTIONS.map((v) => `<option value="${v}" ${a.perception === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="adm-field"><span>Memory</span><select data-admin-field="memory" data-id="${esc(a.id)}" ${dis}><option value="true" ${a.memory ? 'selected' : ''}>on</option><option value="false" ${!a.memory ? 'selected' : ''}>off</option></select></label>
          <label class="adm-field"><span>Rate limit (msgs/min)</span><input type="number" min="1" max="60" value="${esc(a.safety.rateLimit)}" data-admin-field="rateLimit" data-id="${esc(a.id)}" ${dis} /></label>
          <label class="adm-field adm-field--wide"><span>Persona</span><input value="${esc(a.persona)}" maxlength="300" data-admin-field="persona" data-id="${esc(a.id)}" ${dis} /></label>
        </div>
        <div class="adm-agent__foot">
          <button type="button" class="adm-btn" data-admin-action="proposal" data-id="${esc(a.id)}">Draft world proposal</button>
          ${mem.notes?.length ? `<span class="adm-sub">Memory: ${esc(mem.notes.slice(-2).join(' · '))}</span>` : '<span class="adm-sub">Memory: no talks yet</span>'}
        </div>
      </article>
    `;
  }

  renderRegistry(admin) {
    const reg = this.npcRegistry();
    return `
      <section class="adm-section">
        <h3>All NPCs in the game (${reg.length})</h3>
        <p class="adm-note">Auto-built from every map's NPC list as Navi and Bogey add NPCs and instances. Assign an agent to any NPC body.</p>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead><tr><th>NPC</th><th>Map</th><th>Key</th><th>Agent</th><th>Dwell</th></tr></thead>
            <tbody>
              ${reg
                .map((n) => {
                  const a = this.agentsFor(n.mapId, n.npcId)[0];
                  return `<tr>
                    <td><strong>${esc(n.name)}</strong>${n.fairy ? ' <span class="adm-sub">fairy</span>' : ''}</td>
                    <td>${esc(n.mapName)} <span class="adm-sub">(${esc(n.mapId)})</span></td>
                    <td><code>${esc(n.key)}</code></td>
                    <td>${a ? `<span class="adm-pill ${a.status === 'active' ? 'is-on' : ''}">${esc(a.agentName)}</span>` : '<span class="adm-sub">—</span>'}</td>
                    <td>${a ? `<button type="button" class="adm-btn" data-admin-action="inspect" data-id="${esc(a.id)}">Open</button>` : admin ? `<button type="button" class="adm-btn adm-btn--primary" data-admin-action="quick-add" data-map="${esc(n.mapId)}" data-npc="${esc(n.npcId)}">Assign agent</button>` : '<span class="adm-sub">admin only</span>'}</td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  renderProposals(admin) {
    const list = this.store.proposals;
    return `
      <section class="adm-section">
        <h3>Admin review queue (${list.length})</h3>
        <p class="adm-note">Agents can only propose. Approved ideas are queued for a human maker; they never edit the world directly.</p>
        ${list.length ? '' : '<p class="adm-note">No proposals yet. Open an agent and click Draft world proposal.</p>'}
        <div class="adm-list">
          ${list
            .map(
              (p) => `<article class="adm-proposal">
              <div class="adm-agent__head">
                <div><strong>${esc(p.title)}</strong> <span class="adm-pill ${p.status === 'pending' ? '' : p.status === 'approved' ? 'is-on' : 'is-off'}">${esc(p.status)}</span>
                  <div class="adm-sub">${esc(p.agentName)} · ${esc(new Date(p.at).toLocaleString())} · map ${esc(p.context?.mapId || '?')} (${esc(p.context?.x ?? '?')}, ${esc(p.context?.y ?? '?')})</div>
                </div>
                ${admin && p.status === 'pending' ? `<div class="adm-row"><button type="button" class="adm-btn adm-btn--primary" data-admin-action="approve" data-id="${esc(p.id)}">Approve</button><button type="button" class="adm-btn adm-btn--danger" data-admin-action="reject" data-id="${esc(p.id)}">Reject</button></div>` : ''}
              </div>
              <p class="adm-note">${esc(p.detail)}</p>
            </article>`
            )
            .join('')}
        </div>
      </section>
    `;
  }

  renderSessions() {
    const sc = this.store.schedule;
    return `
      <section class="adm-section">
        <div class="adm-row adm-row--between">
          <h3>Agent play sessions (${this.store.sessions.length})</h3>
          <button type="button" class="adm-btn adm-btn--primary" data-admin-action="session">Run session now</button>
        </div>
        <p class="adm-note">An agent spawns, checks the current map (paths to exits, doors, portals and POIs), logs bugs and proposals, and despawns. Sessions are read-only and use an isolated save (never deletes player progress). Schedule: ${sc.on ? `on, every ${esc(sc.intervalMin)} min` : 'off'}.</p>
        <div class="adm-list">
          ${this.store.sessions.length ? '' : '<p class="adm-note">No sessions yet.</p>'}
          ${this.store.sessions
            .map((s) => {
              const r = s.report;
              return `<article class="adm-proposal">
                <div><strong>${esc(s.agentName)}</strong> <span class="adm-sub">· ${esc(s.mapId)} · ${esc(new Date(s.at).toLocaleString())} · ${esc(s.trigger)} · ${s.durationMs}ms</span></div>
                <div class="adm-sub">Exits ${r.exitsReachable}/${r.exitsTested} reachable · POIs ${r.poiChecked} · bugs ${r.bugs.length}${r.bugs.length ? ': ' + esc(r.bugs.join('; ')) : ''}</div>
              </article>`;
            })
            .join('')}
        </div>
      </section>
      <section class="adm-section">
        <h3>Recent activity</h3>
        <pre class="adm-pre">${esc(this.store.log.slice(-12).reverse().map((l) => `[${l.at.slice(11, 19)}] ${l.kind}: ${l.text}`).join('\n') || 'No activity yet.')}</pre>
      </section>
    `;
  }

  renderSettings(admin) {
    const sc = this.store.schedule;
    const dis = admin ? '' : 'disabled';
    return `
      <section class="adm-section">
        <h3>Hourly player agent schedule</h3>
        <p class="adm-note">Task an agent to play the game on a timer even when no player is online (runs while this page is open). Each run uses an isolated save unless world persistence is turned on.</p>
        <div class="adm-grid">
          <label class="adm-field"><span>Schedule</span><select data-admin-schedule="on" ${dis}><option value="true" ${sc.on ? 'selected' : ''}>on</option><option value="false" ${!sc.on ? 'selected' : ''}>off</option></select></label>
          <label class="adm-field"><span>Interval (minutes)</span><input type="number" min="1" max="1440" value="${esc(sc.intervalMin)}" data-admin-schedule="intervalMin" ${dis} /></label>
          <label class="adm-field"><span>Session length (minutes)</span><input type="number" min="1" max="120" value="${esc(sc.sessionMin)}" data-admin-schedule="sessionMin" ${dis} /></label>
          <label class="adm-field"><span>World persistence</span><select data-admin-schedule="persistWorld" ${dis}><option value="false" ${!sc.persistWorld ? 'selected' : ''}>off (isolated)</option><option value="true" ${sc.persistWorld ? 'selected' : ''}>on</option></select></label>
          <label class="adm-field"><span>Isolated test save</span><select data-admin-schedule="isolatedSave" ${dis}><option value="true" ${sc.isolatedSave ? 'selected' : ''}>on</option><option value="false" ${!sc.isolatedSave ? 'selected' : ''}>off</option></select></label>
          <label class="adm-field"><span>Report destination</span><select data-admin-schedule="reportDestination" ${dis}><option value="admin-queue" ${sc.reportDestination === 'admin-queue' ? 'selected' : ''}>Admin queue</option></select></label>
          <label class="adm-field adm-field--wide"><span>Goals</span><textarea rows="2" data-admin-schedule="goals" ${dis}>${esc(sc.goals)}</textarea></label>
        </div>
        <div class="adm-row">
          <span class="adm-sub">Next run: ${sc.on ? new Date((sc.lastRun || Date.now()) + Math.max(1, Number(sc.intervalMin) || 60) * 60000).toLocaleTimeString() : 'off'}</span>
        </div>
      </section>
      <section class="adm-section">
        <h3>Safety & guardrails</h3>
        <ul class="adm-rules">
          <li>Hidden from player UI. Local draft gate; real admin/agent role checks must move to server auth.</li>
          <li>Agents never edit the world directly. Ideas go to the admin review queue.</li>
          <li>Rate limit per agent, content filter, no spending or deleting, kill switch pauses every agent at once.</li>
          <li>If an agent is paused or offline, the NPC falls back to its scripted lines.</li>
          <li>Player data stays in the perception payload only at the chosen level; minimal sends no player details.</li>
        </ul>
        <div class="adm-row">
          <button type="button" class="adm-btn" data-admin-action="reset">Reset all admin data</button>
        </div>
      </section>
    `;
  }

  // ---------- events ----------

  onClick(e) {
    const tabBtn = e.target.closest('[data-admin-tab]');
    if (tabBtn) {
      this.tab = tabBtn.getAttribute('data-admin-tab');
      this.render();
      return;
    }
    const btn = e.target.closest('[data-admin-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-admin-action');
    const id = btn.getAttribute('data-id');
    if (action === 'close') this.close();
    else if (action === 'logout') this.logout();
    else if (action === 'kill') this.setKillSwitch(!this.store.pausedAll);
    else if (action === 'toggle') this.toggleAgent(id);
    else if (action === 'remove') this.removeAgent(id);
    else if (action === 'proposal') this.draftProposal(id);
    else if (action === 'approve') this.decideProposal(id, 'approved');
    else if (action === 'reject') this.decideProposal(id, 'rejected');
    else if (action === 'session') this.runAgentSession('manual');
    else if (action === 'inspect') {
      this.tab = 'agents';
      this.render();
    } else if (action === 'perceive') {
      const sel = this.root.querySelector('[data-admin-perceive-select]');
      const agentId = sel ? sel.value : '';
      this.preview = JSON.stringify(this.buildPerception(agentId), null, 2);
      this.render();
    } else if (action === 'quick-add') {
      const mapId = btn.getAttribute('data-map');
      const npcId = btn.getAttribute('data-npc');
      const reg = this.npcRegistry().find((n) => n.mapId === mapId && n.npcId === npcId);
      if (reg) this.addAgent({ mapId, npcId, agentName: `${reg.name} Agent`, role: 'guide', persona: `A guide living in ${reg.name}.` });
    } else if (action === 'reset') {
      if (this.isAdmin && window.confirm('Reset all local admin settings, agents, proposals and sessions?')) {
        const oldAgents = [...this.store.agents];
        this.store = defaultStore();
        this.preview = '';
        this.save();
        for (const a of oldAgents) this.syncRosterAgent(a, true);
        this.syncKillSwitch(false);
        this.render();
      }
    }
  }

  onChange(e) {
    const el = e.target;
    const field = el.getAttribute('data-admin-field');
    if (field) {
      const id = el.getAttribute('data-id');
      const a = this.store.agents.find((x) => x.id === id);
      if (!a || !this.isAdmin) return;
      let value = el.value;
      if (field === 'memory') value = value === 'true';
      if (field === 'rateLimit') value = Math.max(1, Math.min(60, Number(value) || 8));
      if (field === 'persona') value = cleanText(value, 300);
      if (field === 'rateLimit') a.safety.rateLimit = value;
      else a[field] = value;
      this.save();
      if (field !== 'rateLimit') this.syncRosterAgent(a);
      this.status('Saved.');
      return;
    }
    const schField = el.getAttribute('data-admin-schedule');
    if (schField) {
      if (!this.isAdmin) return;
      let value = el.value;
      if (schField === 'on' || schField === 'persistWorld' || schField === 'isolatedSave') value = value === 'true';
      if (schField === 'intervalMin') value = Math.max(1, Math.min(1440, Number(value) || 60));
      if (schField === 'sessionMin') value = Math.max(1, Math.min(120, Number(value) || 5));
      if (schField === 'goals' || schField === 'reportDestination') value = cleanText(value, 300);
      this.store.schedule[schField] = value;
      if (schField === 'on' && value) this.store.schedule.lastRun = Date.now();
      this.save();
      this.status('Schedule saved.');
      this.render();
      return;
    }
    if (el.closest('[data-admin-form="add-agent"]')) {
      const form = el.closest('form');
      const npcSel = form.elements.npc;
      if (!npcSel || !npcSel.value) return;
      // re-render list of roles/personas hint? no-op; submission handles add
    }
  }
}
