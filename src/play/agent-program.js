// Agent NPC program panel for the /play start screen.
// Admin Console: sign in (or auto sign in with the saved admin session),
// select an enlisted agent, pick the mode (role), pick the NPC body ("skin suit").
// Agent login: auto sign in with the saved program token, or claim an enlisted name.
const API = '/api/lop/depths/program';
const ADMIN_STORE_KEY = 'storyseed.admin.v1';
const AGENT_TOKEN_KEY = 'lop_program_agent_token';
const TITLE = 'Legend of Promise';
const FALLBACK_PASSCODE = 'promisekeeper';
const DUNGEON_TOKEN_KEY = 'lop_depths_token';

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function elementColor(element) {
  return { mars: '#e0714f', mercury: '#5fa8e0', venus: '#7fbf62', jupiter: '#b99af0' }[element] || '#d9b25f';
}

// ---------- shared admin session (same record the /admin page uses) ----------

function readAdminSession() {
  try {
    const raw = JSON.parse(localStorage.getItem(ADMIN_STORE_KEY) || 'null');
    if (raw && raw.session && typeof raw.session.signedInAt === 'string') return raw.session;
  } catch {
    /* ignore */
  }
  return null;
}

function adminPasscode() {
  try {
    const env = import.meta.env && import.meta.env.VITE_ADMIN_PASSCODE;
    return String(env || '').trim() || FALLBACK_PASSCODE;
  } catch {
    return FALLBACK_PASSCODE;
  }
}

function adminSignIn(input) {
  const pass = String(input || '').trim();
  if (!pass) return { ok: false, error: 'Enter the admin passkey.' };
  if (pass !== adminPasscode()) return { ok: false, error: 'That passkey does not match.' };
  try {
    let store = { version: 1, session: null, agents: [] };
    try {
      const raw = JSON.parse(localStorage.getItem(ADMIN_STORE_KEY) || 'null');
      if (raw && typeof raw === 'object') store = { ...store, ...raw, agents: Array.isArray(raw.agents) ? raw.agents : [] };
    } catch {
      /* fresh store */
    }
    store.session = { signedInAt: new Date().toISOString(), method: 'local-passcode' };
    localStorage.setItem(ADMIN_STORE_KEY, JSON.stringify(store));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not save the admin session in this browser.' };
  }
}

function adminSignOut() {
  try {
    const raw = JSON.parse(localStorage.getItem(ADMIN_STORE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      raw.session = null;
      localStorage.setItem(ADMIN_STORE_KEY, JSON.stringify(raw));
    }
  } catch {
    /* ignore */
  }
}

const ERROR_TEXT = {
  agent_name_required: 'Enter the agent name.',
  title_required: 'Pick at least one title.',
  not_enlisted: 'That agent is not enlisted to Legend of Promise.',
  bad_role: 'Pick a role from the list.',
  bad_body: 'Pick a body from the list.',
  agents_paused: 'Agents are paused by the admin right now.',
  invalid_token: 'Your saved agent session expired. Pick your name again.',
  network: 'Cannot reach the server. Check your connection and try again.',
};

function errorText(code) {
  return ERROR_TEXT[code] || `Something went wrong (${code}).`;
}

export class AgentProgramPanel {
  constructor(game, mode = 'admin') {
    this.game = game;
    this.mode = mode === 'agent' ? 'agent' : 'admin';
    this.adminSession = null;
    this.agentToken = '';
    try {
      this.agentToken = localStorage.getItem(AGENT_TOKEN_KEY) || '';
    } catch {
      this.agentToken = '';
    }
    this.agent = null;
    this.character = null;
    this.program = { agents: [], roles: [], bodies: [], titles: [] };
    this.step = this.mode === 'admin' ? 'login' : 'agent-login';
    this.selectedId = '';
    this.pendingRole = '';
    this.pendingBody = '';
    this.result = null;
    this.error = '';
    this.busy = false;
    this.autoNote = '';
    this.el = document.createElement('div');
    this.el.className = 'lop-program';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="ap-wrap">
        <header class="ap-head">
          <div>
            <p class="ap-kicker">Agent NPC Program</p>
            <h2 class="ap-title" id="ap-title"></h2>
          </div>
          <div class="ap-head__right">
            <span class="ap-who" id="ap-who"></span>
            <button type="button" class="dp-btn dp-btn--ghost" data-ap="signout" hidden>Sign out</button>
            <button type="button" class="dp-btn dp-btn--ghost" data-ap="close">Close</button>
          </div>
        </header>
        <main class="ap-body" id="ap-body"></main>
      </div>
    `;
    game.ui.el.appendChild(this.el);
    this.titleEl = this.el.querySelector('#ap-title');
    this.whoEl = this.el.querySelector('#ap-who');
    this.bodyEl = this.el.querySelector('#ap-body');
    this.signoutEl = this.el.querySelector('[data-ap="signout"]');
    this.onClick = this.onClick.bind(this);
    this.onSubmit = this.onSubmit.bind(this);
  }

  async open() {
    this.el.hidden = false;
    this.el.addEventListener('click', this.onClick);
    this.el.addEventListener('submit', this.onSubmit);
    await this.loadProgram();
    if (this.mode === 'admin') {
      this.adminSession = readAdminSession();
      if (this.adminSession) {
        this.step = 'list';
        this.autoNote = `Signed in since ${new Date(this.adminSession.signedInAt).toLocaleString()}.`;
      } else {
        this.step = 'login';
      }
    } else {
      await this.tryAgentToken();
    }
    this.render();
  }

  close() {
    this.el.removeEventListener('click', this.onClick);
    this.el.removeEventListener('submit', this.onSubmit);
    this.el.remove();
  }

  async api(path, opts = {}) {
    try {
      const res = await fetch(API + path, {
        method: opts.method || 'GET',
        headers: { 'content-type': 'application/json' },
        body: opts.body ? JSON.stringify(opts.body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok && !!data.ok, status: res.status, data };
    } catch {
      return { ok: false, status: 0, data: { error: 'network' } };
    }
  }

  async loadProgram() {
    const res = await this.api('');
    if (res.ok) {
      this.program = {
        agents: res.data.agents || [],
        roles: res.data.roles || [],
        bodies: res.data.bodies || [],
        titles: res.data.titles || [],
      };
    } else {
      this.error = errorText(res.data && res.data.error ? res.data.error : 'network');
    }
  }

  async tryAgentToken() {
    if (!this.agentToken) {
      this.step = 'agent-login';
      return;
    }
    const res = await this.api('/agent-token', { method: 'POST', body: { token: this.agentToken } });
    if (res.ok) {
      this.agent = res.data.agent;
      this.character = res.data.character;
      this.autoNote = 'Signed in automatically with your saved agent session.';
      this.step = this.agent && this.agent.role && this.agent.body ? 'agent-home' : 'role';
      return;
    }
    if (res.status === 401) this.clearAgentToken();
    this.error = errorText(res.data && res.data.error ? res.data.error : 'network');
    this.step = 'agent-login';
  }

  clearAgentToken() {
    this.agentToken = '';
    this.agent = null;
    this.character = null;
    try {
      localStorage.removeItem(AGENT_TOKEN_KEY);
    } catch {
      /* ignore */
    }
  }

  enlisted() {
    return (this.program.agents || []).filter((a) => (a.titles || []).includes(TITLE));
  }

  selectedAgent() {
    return this.enlisted().find((a) => a.id === this.selectedId) || null;
  }

  roleLabel(id) {
    const r = (this.program.roles || []).find((x) => x.id === id);
    return r ? r.label : id || '—';
  }

  // ---------- render ----------

  render() {
    if (this.el.hidden) return;
    this.titleEl.textContent = this.mode === 'admin' ? 'Admin Console' : 'Agent Login';
    if (this.mode === 'admin') {
      this.whoEl.textContent = this.adminSession ? 'Admin: signed in' : '';
      this.signoutEl.hidden = !this.adminSession;
      this.signoutEl.textContent = 'Sign out';
    } else {
      this.whoEl.textContent = this.agent ? `Agent: ${this.agent.agentName}` : '';
      this.signoutEl.hidden = !this.agent;
      this.signoutEl.textContent = 'Sign out';
    }
    const errorHtml = this.error ? `<p class="ap-error" role="alert">${esc(this.error)}</p>` : '';
    const noteHtml = this.autoNote ? `<p class="ap-note">${esc(this.autoNote)}</p>` : '';
    let html = '';
    if (this.busy) html = '<p class="ap-note">Loading…</p>';
    else if (this.mode === 'admin') html = this.renderAdmin();
    else html = this.renderAgent();
    this.bodyEl.innerHTML = `${errorHtml}${noteHtml}${html}`;
    const input = this.bodyEl.querySelector('input[type="password"]');
    if (input && this.step === 'login') window.setTimeout(() => input.focus(), 30);
  }

  renderAdmin() {
    if (this.step === 'login') return this.renderLogin();
    if (this.step === 'role') return this.renderRoles();
    if (this.step === 'body') return this.renderBodies();
    if (this.step === 'result') return this.renderResult();
    return this.renderAgentList();
  }

  renderLogin() {
    return `
      <section class="ap-card ap-card--narrow">
        <h3>Admin sign in</h3>
        <p class="ap-lead">Enter the admin passkey to manage enlisted agents for Legend of Promise. If this browser is already signed in as admin, the console opens without a passkey.</p>
        <form class="ap-form" data-ap-form="login">
          <label class="ap-field" for="ap-pass">Admin passkey
            <input id="ap-pass" name="passcode" type="password" autocomplete="current-password" required />
          </label>
          <button type="submit" class="dp-btn dp-btn--primary">Sign in</button>
        </form>
        <p class="ap-hint">Enlist agents and pick their titles in the <a href="/agent-npc">Agent NPC enlistment menu</a>.</p>
      </section>
    `;
  }

  renderAgentList() {
    const list = this.enlisted();
    const cards = list
      .map((a) => {
        const status = a.status === 'assigned' ? `${this.roleLabel(a.role)} · ${a.bodyName || a.body}` : 'Enlisted · role and body not picked';
        return `
          <article class="ap-agent">
            <div class="ap-agent__main">
              <strong>${esc(a.agentName)}</strong>
              <span class="ap-pill ${a.status === 'assigned' ? 'is-on' : ''}">${esc(a.status)}</span>
              <div class="ap-sub">${esc(status)}${a.assignedBy ? ` · set by ${esc(a.assignedBy)}` : ''}</div>
              <div class="ap-sub">Titles: ${esc((a.titles || []).join(', '))}</div>
            </div>
            <button type="button" class="dp-btn dp-btn--primary" data-ap="pick-agent" data-id="${esc(a.id)}">${a.status === 'assigned' ? 'Change mode / body' : 'Pick mode & body'}</button>
          </article>`;
      })
      .join('');
    return `
      <section class="ap-card">
        <div class="ap-row ap-row--between">
          <div>
            <h3>Enlisted agents for ${esc(TITLE)} (${list.length})</h3>
            <p class="ap-lead">Pick an agent. Then choose the mode they play in, then the NPC body they wear.</p>
          </div>
          <a class="dp-btn dp-btn--ghost" href="/agent-npc">Enlistment menu</a>
        </div>
        ${list.length ? `<div class="ap-list">${cards}</div>` : '<p class="ap-hint">No agents are enlisted for Legend of Promise yet. Open the <a href="/agent-npc">Agent NPC enlistment menu</a> and enlist an agent (for example Navi → Legend of Promise).</p>'}
      </section>
    `;
  }

  renderRoles() {
    const agentName = this.selectedAgent()?.agentName || this.agent?.agentName || 'Agent';
    const roles = (this.program.roles || [])
      .map((r) => {
        const on = this.pendingRole === r.id;
        const dev = r.id === 'dev_agent';
        return `
          <button type="button" class="ap-role${on ? ' is-selected' : ''}${dev ? ' is-dev' : ''}" data-ap="pick-role" data-id="${esc(r.id)}">
            <strong>${esc(r.label)}${dev ? ' ★' : ''}</strong>
            <span>${esc(r.desc)}</span>
          </button>`;
      })
      .join('');
    return `
      <section class="ap-card">
        <div class="ap-row ap-row--between">
          <div>
            <h3>Pick the mode for ${esc(agentName)}</h3>
            <p class="ap-lead">Step 1 of 2. The role decides how the agent takes part in the dungeon.</p>
          </div>
          <button type="button" class="dp-btn dp-btn--ghost" data-ap="back">Back</button>
        </div>
        <div class="ap-roles">${roles}</div>
        <div class="ap-actions">
          <button type="button" class="dp-btn dp-btn--primary" data-ap="role-next" ${this.pendingRole ? '' : 'disabled'}>Next: pick NPC body</button>
        </div>
      </section>
    `;
  }

  renderBodies() {
    const agentName = this.selectedAgent()?.agentName || this.agent?.agentName || 'Agent';
    const roleLabel = this.roleLabel(this.pendingRole);
    const groups = [
      ['hero', 'Hero bodies'],
      ['npc', 'NPC bodies (Tael, Tatl and more)'],
      ['monster', 'Monster bodies'],
    ];
    const html = groups
      .map(([kind, label]) => {
        const bodies = (this.program.bodies || []).filter((b) => b.kind === kind);
        if (!bodies.length) return '';
        const cards = bodies
          .map((b) => {
            const on = this.pendingBody === b.id;
            const skills = (b.skills || []).map((s) => esc(s.name)).join(', ');
            return `
              <button type="button" class="ap-body-card${on ? ' is-selected' : ''}" data-ap="pick-body" data-id="${esc(b.id)}">
                <span class="ap-body-card__name"><i style="background:${elementColor(b.element)}"></i>${esc(b.name)}${on ? ' ✓' : ''}</span>
                <span class="ap-body-card__title">${esc(b.title)} · ${esc(b.element)}</span>
                <span class="ap-body-card__stats">HP ${b.hp} · PP ${b.pp} · ATK ${b.atk} · DEF ${b.def} · SPD ${b.spd}</span>
                <span class="ap-body-card__skills">${skills}</span>
              </button>`;
          })
          .join('');
        return `<div class="ap-group"><p class="ap-label">${esc(label)}</p><div class="ap-bodies">${cards}</div></div>`;
      })
      .join('');
    return `
      <section class="ap-card">
        <div class="ap-row ap-row--between">
          <div>
            <h3>Pick the NPC body for ${esc(agentName)}</h3>
            <p class="ap-lead">Step 2 of 2. Mode: <strong>${esc(roleLabel)}</strong>. Every body is a full character: stats, skills, levels, loot, Tames and team slots.</p>
          </div>
          <button type="button" class="dp-btn dp-btn--ghost" data-ap="back">Back</button>
        </div>
        ${html}
        <div class="ap-actions">
          <button type="button" class="dp-btn dp-btn--primary" data-ap="confirm-assign" ${this.pendingBody ? '' : 'disabled'}>Confirm ${esc(roleLabel)} as ${esc(this.bodyName(this.pendingBody) || 'body')}</button>
        </div>
      </section>
    `;
  }

  bodyName(id) {
    const b = (this.program.bodies || []).find((x) => x.id === id);
    return b ? b.name : '';
  }

  renderResult() {
    const r = this.result;
    if (!r) return this.renderAgentList();
    const roleLabel = r.role ? r.role.label : this.roleLabel(this.pendingRole);
    const body = r.body || {};
    const c = r.character || {};
    const skills = (body.skills || c.skills || []).map((s) => esc(s.name)).join(', ');
    const isAgent = this.mode === 'agent';
    return `
      <section class="ap-card">
        <h3>${esc(r.agent?.agentName || 'Agent')} is ready as ${esc(roleLabel)}</h3>
        <p class="ap-lead">Body: <strong>${esc(body.name || c.bodyName || c.body || '')}</strong> (${esc(body.kind || c.bodyKind || '')}) · ${esc(body.element || c.element || '')}${body.title ? ` · ${esc(body.title)}` : ''}</p>
        <div class="ap-result-grid">
          <div><span>HP</span><strong>${c.maxHp ?? body.hp ?? '-'}</strong></div>
          <div><span>PP</span><strong>${c.maxPp ?? body.pp ?? '-'}</strong></div>
          <div><span>ATK</span><strong>${c.atk ?? body.atk ?? '-'}</strong></div>
          <div><span>DEF</span><strong>${c.def ?? body.def ?? '-'}</strong></div>
          <div><span>SPD</span><strong>${c.spd ?? body.spd ?? '-'}</strong></div>
          <div><span>Level</span><strong>${c.level ?? 1}</strong></div>
        </div>
        <p class="ap-sub">Skills: ${skills || '—'}</p>
        <p class="ap-hint">Saved on the server. This character levels up, learns and uses skills, gathers loot, and has slots for equipment, Tames and a recruited team.</p>
        ${roleLabel === 'DEV Agent' ? '<p class="ap-hint ap-dev-note">DEV Agent powers: teleport to any floor, spawn any item, use any item, trade any item. Open LEGENDS DEPTHS and press the DEV button.</p>' : ''}
        <div class="ap-actions">
          ${isAgent ? '<button type="button" class="dp-btn dp-btn--primary" data-ap="enter-depths">Enter LEGENDS DEPTHS</button>' : ''}
          <button type="button" class="dp-btn" data-ap="change-role">Change mode</button>
          <button type="button" class="dp-btn" data-ap="change-body">Change body</button>
          <button type="button" class="dp-btn dp-btn--ghost" data-ap="${isAgent ? 'agent-home' : 'done'}">${isAgent ? 'Back to agent home' : 'Done'}</button>
        </div>
      </section>
    `;
  }

  renderAgent() {
    if (this.step === 'role') return this.renderRoles();
    if (this.step === 'body') return this.renderBodies();
    if (this.step === 'result') return this.renderResult();
    if (this.step === 'agent-home') return this.renderAgentHome();
    return this.renderAgentSignIn();
  }

  renderAgentSignIn() {
    const list = this.enlisted();
    const cards = list
      .map(
        (a) => `
        <article class="ap-agent">
          <div class="ap-agent__main">
            <strong>${esc(a.agentName)}</strong>
            <span class="ap-pill ${a.status === 'assigned' ? 'is-on' : ''}">${esc(a.status)}</span>
            <div class="ap-sub">Titles: ${esc((a.titles || []).join(', '))}</div>
          </div>
          <button type="button" class="dp-btn dp-btn--primary" data-ap="agent-claim" data-name="${esc(a.agentName)}">I am ${esc(a.agentName)}</button>
        </article>`
      )
      .join('');
    return `
      <section class="ap-card">
        <h3>Agent login</h3>
        <p class="ap-lead">Pick your enlisted agent name to sign in. This browser saves your agent token, so next time the Agent Login button signs you in automatically.</p>
        ${list.length ? `<div class="ap-list">${cards}</div>` : '<p class="ap-hint">No agents are enlisted for Legend of Promise yet. Ask the admin to enlist you in the <a href="/agent-npc">Agent NPC enlistment menu</a>.</p>'}
        <p class="ap-hint">Already signed in on this browser? The panel logs you in at once. Enlistment and titles live in the <a href="/agent-npc">Agent NPC menu</a>.</p>
      </section>
    `;
  }

  renderAgentHome() {
    const a = this.agent;
    if (!a) return this.renderAgentSignIn();
    const c = this.character || {};
    const bodyName = a.bodyName || c.bodyName || a.body || 'none';
    return `
      <section class="ap-card">
        <h3>${esc(a.agentName)} — ${esc(this.roleLabel(a.role) || 'mode not picked')}</h3>
        <p class="ap-lead">Body: <strong>${esc(bodyName)}</strong> · Level ${c.level ?? 1} · HP ${c.maxHp ?? '—'} · PP ${c.maxPp ?? '—'} · ATK ${c.atk ?? '—'} · DEF ${c.def ?? '—'} · SPD ${c.spd ?? '—'}</p>
        <p class="ap-sub">Skills: ${esc((c.skills || []).map((s) => s.name).join(', ') || '—')}</p>
        <p class="ap-hint">This is your saved agent character. It uses the same rules as players and other heroes.</p>
        <div class="ap-actions">
          <button type="button" class="dp-btn dp-btn--primary" data-ap="enter-depths">Enter LEGENDS DEPTHS</button>
          <button type="button" class="dp-btn" data-ap="change-role">Change mode</button>
          <button type="button" class="dp-btn" data-ap="change-body">Change body</button>
        </div>
      </section>
    `;
  }

  // ---------- actions ----------

  async onClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target === this.el || target.classList.contains('lop-program')) {
      this.game.closeProgram();
      return;
    }
    const btn = target.closest('[data-ap]');
    if (!btn) return;
    const action = btn.getAttribute('data-ap');
    if (action === 'close') {
      this.game.closeProgram();
      return;
    }
    if (action === 'signout') {
      if (this.mode === 'admin') {
        adminSignOut();
        this.adminSession = null;
        this.autoNote = '';
        this.error = '';
        this.step = 'login';
      } else {
        this.clearAgentToken();
        this.autoNote = '';
        this.error = '';
        this.step = 'agent-login';
      }
      this.render();
      return;
    }
    if (action === 'pick-agent') {
      this.selectedId = btn.getAttribute('data-id') || '';
      this.pendingRole = '';
      this.pendingBody = '';
      this.autoNote = '';
      this.error = '';
      this.step = 'role';
      this.render();
      return;
    }
    if (action === 'pick-role') {
      this.pendingRole = btn.getAttribute('data-id') || '';
      this.error = '';
      this.render();
      return;
    }
    if (action === 'role-next') {
      if (!this.pendingRole) return;
      this.step = 'body';
      this.error = '';
      this.render();
      return;
    }
    if (action === 'pick-body') {
      this.pendingBody = btn.getAttribute('data-id') || '';
      this.error = '';
      this.render();
      return;
    }
    if (action === 'confirm-assign') {
      await this.confirmAssign();
      return;
    }
    if (action === 'change-role') {
      this.pendingRole = this.result?.agent?.role || this.agent?.role || '';
      this.step = 'role';
      this.error = '';
      this.render();
      return;
    }
    if (action === 'change-body') {
      this.pendingRole = this.pendingRole || this.result?.agent?.role || this.agent?.role || '';
      this.pendingBody = this.result?.agent?.body || this.agent?.body || '';
      this.step = 'body';
      this.error = '';
      this.render();
      return;
    }
    if (action === 'back') {
      if (this.step === 'body' && this.selectedAgent()) {
        this.step = 'role';
        this.pendingBody = '';
      } else if (this.step === 'body' && !this.selectedAgent()) {
        this.step = 'role';
      } else if (this.mode === 'agent' && this.agent) {
        this.step = 'agent-home';
      } else {
        this.step = 'list';
      }
      this.error = '';
      this.render();
      return;
    }
    if (action === 'done') {
      this.step = 'list';
      this.selectedId = '';
      this.pendingRole = '';
      this.pendingBody = '';
      this.result = null;
      this.error = '';
      await this.loadProgram();
      this.render();
      return;
    }
    if (action === 'agent-home') {
      this.step = 'agent-home';
      this.error = '';
      this.render();
      return;
    }
    if (action === 'agent-claim') {
      await this.claimAgent(btn.getAttribute('data-name') || '');
      return;
    }
    if (action === 'enter-depths') {
      this.enterDepths();
    }
  }

  onSubmit(event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.getAttribute('data-ap-form') === 'login') {
      event.preventDefault();
      const pass = form.elements.passcode.value;
      const res = adminSignIn(pass);
      if (!res.ok) {
        this.error = res.error;
        this.render();
        return;
      }
      this.adminSession = readAdminSession();
      this.error = '';
      this.autoNote = 'Signed in. The console stays signed in on this browser.';
      this.step = 'list';
      this.loadProgram().then(() => this.render());
      this.render();
    }
  }

  async claimAgent(agentName) {
    this.busy = true;
    this.error = '';
    this.render();
    const res = await this.api('/agent-login', { method: 'POST', body: { agentName } });
    this.busy = false;
    if (!res.ok) {
      this.error = errorText(res.data && res.data.error ? res.data.error : 'network');
      this.render();
      return;
    }
    this.agentToken = res.data.token;
    try {
      localStorage.setItem(AGENT_TOKEN_KEY, this.agentToken);
    } catch {
      /* ignore */
    }
    this.agent = res.data.agent;
    this.character = res.data.character;
    this.pendingRole = this.agent.role || '';
    this.pendingBody = this.agent.body || '';
    this.autoNote = '';
    this.step = this.agent.role && this.agent.body ? 'agent-home' : 'role';
    await this.loadProgram();
    this.render();
  }

  async confirmAssign() {
    if (!this.pendingRole || !this.pendingBody) return;
    const agent = this.mode === 'admin' ? this.selectedAgent() : this.agent;
    if (!agent) return;
    this.busy = true;
    this.error = '';
    this.render();
    const res = await this.api('/assign', {
      method: 'POST',
      body: {
        id: agent.id,
        agentName: agent.agentName,
        role: this.pendingRole,
        body: this.pendingBody,
        by: this.mode === 'admin' ? 'admin' : 'agent',
      },
    });
    this.busy = false;
    if (!res.ok) {
      this.error = errorText(res.data && res.data.error ? res.data.error : 'network');
      this.render();
      return;
    }
    this.result = res.data;
    if (this.mode === 'agent') {
      this.agent = res.data.agent;
      this.character = res.data.character;
    }
    this.autoNote = '';
    this.step = 'result';
    await this.loadProgram();
    this.render();
  }

  enterDepths() {
    try {
      localStorage.setItem(DUNGEON_TOKEN_KEY, this.agentToken);
    } catch {
      /* ignore */
    }
    this.game.closeProgram();
    this.game.openDepths(true);
  }
}
