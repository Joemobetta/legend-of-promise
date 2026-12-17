import { escapeHtml, siteFooter, topBar } from '../ui/chrome';
import type { ScreenContext } from '../ui/context';

/** Agent NPC program enlistment menu: pick agents and the titles they join. */

const API = '/api/lop/depths/program';
const FEED_AGENTS = ['Navi', 'Bogey', 'Buffy', 'Tael', 'Marshmellow', 'Diagnostician'];
const TITLES = ['Legend of Promise', 'Golden Clouds', 'StorySeed'];

interface ProgramAgent {
  id: string;
  agentName: string;
  titles: string[];
  role: string;
  body: string;
  bodyName: string;
  status: string;
  assignedBy: string;
}

interface ProgramData {
  ok: boolean;
  agents: ProgramAgent[];
  titles: string[];
  roles: { id: string; label: string }[];
  error?: string;
}

function roleLabel(roles: { id: string; label: string }[], id: string): string {
  return roles.find((r) => r.id === id)?.label || id || '';
}

export function renderAgentNpc(root: HTMLElement, _ctx: ScreenContext): void {
  root.innerHTML = `
    <div class="page">
      ${topBar()}
      <main id="main" class="admin-main">
        <div class="admin-head">
          <div>
            <p class="eyebrow">StorySeed · Agent NPC program</p>
            <h1 class="admin-title">Agent NPC Enlistment</h1>
            <p class="admin-sub">Enlist agents to the program and pick the titles they join.</p>
          </div>
          <div class="button-row">
            <a class="btn btn-secondary btn-small" href="/play?admin_console=1">Admin Console</a>
            <a class="btn btn-secondary btn-small" href="/play?agent=1">Agent Login</a>
          </div>
        </div>
        <p class="notice" id="anp-notice" role="status" hidden></p>
        <p class="form-error" id="anp-error" role="alert" hidden></p>
        <div class="studio-grid">
          <section class="card" aria-labelledby="anp-form-title">
            <p class="eyebrow">Enlist</p>
            <h2 class="card-title" id="anp-form-title">Enlist an agent</h2>
            <p class="card-lead">Pick an agent and the titles they are enlisted in. Example: Navi → Legend of Promise. After enlistment, the agent can pick a mode and NPC body in the Admin Console or with Agent Login on the start screen.</p>
            <form id="anp-form" class="form-stack" novalidate>
              <div class="field">
                <label for="anp-agent">Agent name</label>
                <input id="anp-agent" name="agentName" type="text" list="anp-agent-list" maxlength="40" autocomplete="off" placeholder="For example: Navi" required />
                <datalist id="anp-agent-list">${FEED_AGENTS.map((n) => `<option value="${escapeHtml(n)}"></option>`).join('')}</datalist>
                <p class="hint">Registered admin-feed agents: ${FEED_AGENTS.map((n) => escapeHtml(n)).join(', ')}.</p>
              </div>
              <fieldset class="settings-group">
                <legend>Titles</legend>
                ${TITLES.map(
                  (title, i) => `
                  <label class="check-field">
                    <input type="checkbox" name="title" value="${escapeHtml(title)}" ${i === 0 ? 'checked' : ''} />
                    <span><strong>${escapeHtml(title)}</strong></span>
                  </label>`
                ).join('')}
              </fieldset>
              <button type="submit" class="btn btn-primary" id="anp-submit">Enlist agent</button>
            </form>
          </section>
          <section class="card" aria-labelledby="anp-list-title">
            <div class="card-head-row">
              <div>
                <p class="eyebrow">Program roster</p>
                <h2 class="card-title" id="anp-list-title">Enlisted agents</h2>
              </div>
              <span class="count-badge" id="anp-count">0</span>
            </div>
            <div id="anp-list"><p class="muted">Loading…</p></div>
          </section>
        </div>
      </main>
      ${siteFooter()}
    </div>
  `;

  const notice = root.querySelector<HTMLElement>('#anp-notice');
  const errorEl = root.querySelector<HTMLElement>('#anp-error');
  const listEl = root.querySelector<HTMLElement>('#anp-list');
  const countEl = root.querySelector<HTMLElement>('#anp-count');
  const form = root.querySelector<HTMLFormElement>('#anp-form');
  const submit = root.querySelector<HTMLButtonElement>('#anp-submit');
  if (!notice || !errorEl || !listEl || !countEl || !form || !submit) return;

  let data: ProgramData = { ok: true, agents: [], titles: TITLES, roles: [] };

  const showNotice = (text: string): void => {
    notice.textContent = text;
    notice.hidden = !text;
    if (text) errorEl.hidden = true;
  };
  const showError = (text: string): void => {
    errorEl.textContent = text;
    errorEl.hidden = !text;
    if (text) notice.hidden = true;
  };

  const renderList = (): void => {
    countEl.textContent = String(data.agents.length);
    if (!data.agents.length) {
      listEl.innerHTML = `<div class="empty-list"><p class="empty-list-title">No agents enlisted yet</p><p class="muted">Use the form to enlist an agent, for example Navi → Legend of Promise.</p></div>`;
      return;
    }
    listEl.innerHTML = `<ul class="agent-list">${data.agents
      .map((a) => {
        const status =
          a.status === 'assigned'
            ? `${escapeHtml(roleLabel(data.roles, a.role))} · ${escapeHtml(a.bodyName || a.body)}${a.assignedBy ? ` (set by ${escapeHtml(a.assignedBy)})` : ''}`
            : 'Enlisted · role and body not picked yet';
        return `<li class="agent-card">
          <div class="agent-card-main">
            <h3 class="agent-name">${escapeHtml(a.agentName)}</h3>
            <p class="agent-brief">Titles: ${escapeHtml((a.titles || []).join(', ') || '—')}</p>
            <p class="agent-meta">${status}</p>
          </div>
          <button type="button" class="btn btn-secondary btn-small" data-anp-remove="${escapeHtml(a.id)}" data-anp-name="${escapeHtml(a.agentName)}">Remove</button>
        </li>`;
      })
      .join('')}</ul>`;
  };

  const load = async (): Promise<void> => {
    try {
      const res = await fetch(API);
      const json = (await res.json()) as ProgramData;
      if (!res.ok || !json.ok) throw new Error(json.error || `server_${res.status}`);
      data = json;
      renderList();
    } catch {
      listEl.innerHTML = `<p class="form-error" role="alert">Cannot reach the program server. Reload the page to try again.</p>`;
    }
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showError('');
    const fd = new FormData(form);
    const agentName = String(fd.get('agentName') || '').trim();
    const titles = fd.getAll('title').map((v) => String(v));
    if (agentName.length < 2) {
      showError('Enter the agent name (2 or more letters).');
      return;
    }
    if (!titles.length) {
      showError('Pick at least one title.');
      return;
    }
    submit.disabled = true;
    try {
      const res = await fetch(`${API}/enlist`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ agentName, titles }),
      });
      const json = (await res.json()) as { ok: boolean; agents?: ProgramAgent[]; error?: string };
      if (!res.ok || !json.ok) {
        showError(
          json.error === 'title_required'
            ? 'Pick at least one known title.'
            : json.error === 'agent_name_required'
              ? 'Enter the agent name (2 or more letters).'
              : `Could not enlist (${json.error || res.status}).`
        );
        return;
      }
      if (json.agents) data.agents = json.agents;
      renderList();
      showNotice(`${agentName} is enlisted to ${titles.join(', ')}.`);
      (form.elements.namedItem('agentName') as HTMLInputElement).value = '';
    } catch {
      showError('Cannot reach the program server. Check your connection and try again.');
    } finally {
      submit.disabled = false;
    }
  });

  listEl.addEventListener('click', async (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const btn = target?.closest('[data-anp-remove]');
    if (!btn) return;
    const id = btn.getAttribute('data-anp-remove') || '';
    const name = btn.getAttribute('data-anp-name') || 'Agent';
    btn.setAttribute('disabled', 'true');
    try {
      const res = await fetch(`${API}/remove`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const json = (await res.json()) as { ok: boolean; agents?: ProgramAgent[]; error?: string };
      if (!res.ok || !json.ok) {
        showError(`Could not remove ${name} (${json.error || res.status}).`);
        return;
      }
      if (json.agents) data.agents = json.agents;
      renderList();
      showNotice(`${name} removed from the Agent NPC program.`);
    } catch {
      showError('Cannot reach the program server. Check your connection and try again.');
    }
  });

  void load();
}
