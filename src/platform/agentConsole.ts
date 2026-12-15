import { escapeHtml } from '../ui/chrome';
import type { ScreenContext } from '../ui/context';
import { readAdminStore, requireAdminSession, updateAdminStore } from './admin';
import { formatTimestamp } from './contentForm';

/**
 * Agent console. Agents use the same browser storage key as admin auth
 * (`storyseed.admin.v1`) through the helpers in `admin.ts`.
 */

export type AgentPreset = 'quick' | 'balanced' | 'deep';
export type AgentReplyLength = 'short' | 'medium' | 'long';

export interface AgentSettings {
  preset: AgentPreset;
  creativity: number;
  replyLength: AgentReplyLength;
  storyMemory: boolean;
}

export interface AgentRecord {
  id: string;
  name: string;
  brief: string;
  settings: AgentSettings;
  createdAt: string;
  updatedAt: string;
}

export interface AgentInput {
  name: string;
  brief: string;
  settings: AgentSettings;
}

const PRESET_LABELS: Record<AgentPreset, string> = {
  quick: 'Quick',
  balanced: 'Balanced',
  deep: 'Deep',
};

const REPLY_LABELS: Record<AgentReplyLength, string> = {
  short: 'Short',
  medium: 'Medium',
  long: 'Long',
};

const DEFAULT_CREATIVITY = 60;

let pendingRemoveId: string | null = null;
let flashMessage: string | null = null;

export function listAgents(): AgentRecord[] {
  requireAdminSession();
  return [...readAdminStore().agents].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export function createAgent(input: AgentInput): AgentRecord {
  requireAdminSession();
  const name = input.name.trim();
  const brief = input.brief.trim();
  if (!name) {
    throw new Error('Add a name for the agent.');
  }
  if (Array.from(name).length > 60) {
    throw new Error('Keep the agent name to 60 characters or fewer.');
  }
  if (!brief) {
    throw new Error('Add a role or brief for the agent.');
  }
  if (Array.from(brief).length > 600) {
    throw new Error('Keep the role or brief to 600 characters or fewer.');
  }

  const preset: AgentPreset =
    input.settings.preset === 'quick' || input.settings.preset === 'deep' ? input.settings.preset : 'balanced';
  const replyLength: AgentReplyLength =
    input.settings.replyLength === 'short' || input.settings.replyLength === 'long'
      ? input.settings.replyLength
      : 'medium';
  const rawCreativity = Number(input.settings.creativity);
  const creativity = Number.isFinite(rawCreativity)
    ? Math.min(100, Math.max(0, Math.round(rawCreativity)))
    : DEFAULT_CREATIVITY;

  const now = new Date().toISOString();
  const record: AgentRecord = {
    id: crypto.randomUUID(),
    name,
    brief,
    settings: {
      preset,
      creativity,
      replyLength,
      storyMemory: Boolean(input.settings.storyMemory),
    },
    createdAt: now,
    updatedAt: now,
  };

  updateAdminStore((store) => ({ ...store, agents: [record, ...store.agents] }));
  return record;
}

export function removeAgent(id: string): boolean {
  requireAdminSession();
  let removed = false;
  updateAdminStore((store) => {
    const nextAgents = store.agents.filter((agent) => agent.id !== id);
    removed = nextAgents.length !== store.agents.length;
    return { ...store, agents: nextAgents };
  });
  return removed;
}

function readSelectedAgentId(): string | null {
  return new URLSearchParams(window.location.search).get('agent');
}

function writeAgentUrl(agentId: string | null): void {
  const url = new URL(window.location.href);
  url.searchParams.set('tab', 'agents');
  if (agentId) {
    url.searchParams.set('agent', agentId);
  } else {
    url.searchParams.delete('agent');
  }
  window.history.pushState({}, '', `${url.pathname}${url.search}`);
}

function agentDetailMarkup(agent: AgentRecord): string {
  const isConfirmingRemove = pendingRemoveId === agent.id;
  const name = escapeHtml(agent.name);
  return `
    <section class="agent-detail" aria-labelledby="agent-detail-title">
      <div class="card-head-row">
        <div>
          <p class="eyebrow">Opened agent</p>
          <h2 class="card-title" id="agent-detail-title" tabindex="-1">${name}</h2>
        </div>
        <button type="button" class="btn btn-secondary btn-small" data-agent-close>Close</button>
      </div>
      <p class="detail-label">Role or brief</p>
      <p class="detail-brief">${escapeHtml(agent.brief)}</p>
      <dl class="detail-grid">
        <div><dt>Preset</dt><dd>${escapeHtml(PRESET_LABELS[agent.settings.preset])}</dd></div>
        <div><dt>Reply length</dt><dd>${escapeHtml(REPLY_LABELS[agent.settings.replyLength])}</dd></div>
        <div><dt>Creativity</dt><dd>${escapeHtml(agent.settings.creativity)} / 100</dd></div>
        <div><dt>Story memory</dt><dd>${agent.settings.storyMemory ? 'On' : 'Off'}</dd></div>
      </dl>
      <p class="agent-timestamps">Created ${escapeHtml(formatTimestamp(agent.createdAt))} <span aria-hidden="true">·</span> Updated ${escapeHtml(formatTimestamp(agent.updatedAt))}</p>
      <div class="detail-actions">
        ${
          isConfirmingRemove
            ? `<div class="confirm-box" role="group" aria-label="Confirm removal">
                <p>Remove <strong>${name}</strong> from this browser?</p>
                <div class="button-row">
                  <button type="button" class="btn btn-danger btn-small" data-agent-remove-confirm="${escapeHtml(agent.id)}">Remove agent</button>
                  <button type="button" class="btn btn-secondary btn-small" data-agent-remove-cancel>Keep agent</button>
                </div>
              </div>`
            : `<button type="button" class="btn btn-danger-outline btn-small" data-agent-remove="${escapeHtml(agent.id)}">Remove agent</button>`
        }
      </div>
    </section>
  `;
}

function agentListMarkup(agents: AgentRecord[], selectedId: string | null): string {
  if (agents.length === 0) {
    return `
      <div class="empty-list">
        <p class="empty-list-title">No agents yet</p>
        <p class="muted">Create one with the form to see it here.</p>
      </div>
    `;
  }
  return `<ul class="agent-list">
    ${agents
      .map((agent) => {
        const selected = agent.id === selectedId;
        const id = escapeHtml(agent.id);
        return `
          <li class="agent-card${selected ? ' is-open' : ''}">
            <div class="agent-card-main">
              <h3 class="agent-name">${escapeHtml(agent.name)}</h3>
              <p class="agent-brief">${escapeHtml(agent.brief)}</p>
              <p class="agent-meta">${escapeHtml(PRESET_LABELS[agent.settings.preset])} <span aria-hidden="true">·</span> ${escapeHtml(REPLY_LABELS[agent.settings.replyLength])} replies <span aria-hidden="true">·</span> ${escapeHtml(agent.settings.creativity)}% creativity <span aria-hidden="true">·</span> Story memory ${agent.settings.storyMemory ? 'on' : 'off'}</p>
            </div>
            <button type="button" class="btn btn-secondary btn-small" data-agent-open="${id}" aria-expanded="${selected}">${selected ? 'Opened' : 'Open'}</button>
          </li>
        `;
      })
      .join('')}
  </ul>`;
}

function formMarkup(): string {
  return `
    <form id="agent-form" class="form-stack" novalidate>
      <div class="field">
        <label for="agent-name">Name</label>
        <input id="agent-name" name="name" type="text" maxlength="60" autocomplete="off" required aria-describedby="agent-name-error" />
        <p class="field-error" id="agent-name-error" hidden></p>
      </div>
      <div class="field">
        <label for="agent-brief">Role or brief</label>
        <textarea id="agent-brief" name="brief" rows="4" maxlength="600" required aria-describedby="agent-brief-hint agent-brief-error"></textarea>
        <p class="hint" id="agent-brief-hint">Say what this agent does and how it should help.</p>
        <p class="field-error" id="agent-brief-error" hidden></p>
      </div>
      <fieldset class="settings-group">
        <legend>Settings</legend>
        <div class="form-row">
          <div class="field">
            <label for="agent-preset">Preset</label>
            <select id="agent-preset" name="preset">
              <option value="quick">Quick</option>
              <option value="balanced" selected>Balanced</option>
              <option value="deep">Deep</option>
            </select>
            <p class="hint">How much thinking to apply.</p>
          </div>
          <div class="field">
            <label for="agent-reply-length">Reply length</label>
            <select id="agent-reply-length" name="replyLength">
              <option value="short">Short</option>
              <option value="medium" selected>Medium</option>
              <option value="long">Long</option>
            </select>
          </div>
        </div>
        <div class="field">
          <div class="label-row">
            <label for="agent-creativity">Creativity</label>
            <output id="agent-creativity-output" for="agent-creativity">${DEFAULT_CREATIVITY}</output>
          </div>
          <input id="agent-creativity" name="creativity" type="range" min="0" max="100" step="5" value="${DEFAULT_CREATIVITY}" />
          <p class="hint">Lower is steadier. Higher is more varied.</p>
        </div>
        <label class="check-field" for="agent-memory">
          <input id="agent-memory" name="storyMemory" type="checkbox" checked />
          <span>
            <strong>Story memory</strong>
            <span class="hint">Remember story context between turns.</span>
          </span>
        </label>
      </fieldset>
      <p class="form-error" id="agent-error" role="alert" hidden></p>
      <button type="submit" class="btn btn-primary" id="agent-submit">Create agent</button>
    </form>
  `;
}

/** Agent console screen: create form, agent list, and opened-agent detail. */
export function renderAgentConsole(container: HTMLElement, _ctx: ScreenContext): void {
  let agents: AgentRecord[];
  try {
    requireAdminSession();
    agents = listAgents();
  } catch (error) {
    container.innerHTML = `<div class="card"><p class="form-error" role="alert">${escapeHtml(error instanceof Error ? error.message : 'Could not load agents.')}</p></div>`;
    return;
  }

  const selectedId = readSelectedAgentId();
  const selectedAgent = selectedId ? agents.find((agent) => agent.id === selectedId) ?? null : null;
  if (pendingRemoveId && pendingRemoveId !== selectedAgent?.id) {
    pendingRemoveId = null;
  }
  const notice = flashMessage;
  flashMessage = null;

  container.innerHTML = `
    ${notice ? `<p class="notice" role="status">${escapeHtml(notice)}</p>` : ''}
    <div class="console-grid">
      <section class="card" aria-labelledby="agent-create-title">
        <p class="eyebrow">Agent console</p>
        <h2 class="card-title" id="agent-create-title" tabindex="-1">Create an agent</h2>
        <p class="card-lead">Add a name, a role or brief, and the settings for the agent.</p>
        ${formMarkup()}
      </section>
      <div class="console-side">
        ${selectedAgent ? agentDetailMarkup(selectedAgent) : ''}
        <section class="card" aria-labelledby="agent-list-title">
          <div class="card-head-row">
            <div>
              <p class="eyebrow">Saved in this browser</p>
              <h2 class="card-title" id="agent-list-title">Your agents</h2>
            </div>
            <span class="count-badge" aria-label="${agents.length} agent${agents.length === 1 ? '' : 's'}">${agents.length}</span>
          </div>
          <div id="agent-list" aria-live="polite">
            ${agentListMarkup(agents, selectedAgent?.id ?? null)}
          </div>
        </section>
      </div>
    </div>
  `;

  const render = (): void => renderAgentConsole(container, _ctx);

  const form = container.querySelector<HTMLFormElement>('#agent-form');
  const nameInput = container.querySelector<HTMLInputElement>('#agent-name');
  const briefInput = container.querySelector<HTMLTextAreaElement>('#agent-brief');
  const presetSelect = container.querySelector<HTMLSelectElement>('#agent-preset');
  const replySelect = container.querySelector<HTMLSelectElement>('#agent-reply-length');
  const creativityInput = container.querySelector<HTMLInputElement>('#agent-creativity');
  const creativityOutput = container.querySelector<HTMLOutputElement>('#agent-creativity-output');
  const memoryInput = container.querySelector<HTMLInputElement>('#agent-memory');
  const nameError = container.querySelector<HTMLElement>('#agent-name-error');
  const briefError = container.querySelector<HTMLElement>('#agent-brief-error');
  const formError = container.querySelector<HTMLElement>('#agent-error');
  const submitButton = container.querySelector<HTMLButtonElement>('#agent-submit');

  if (
    form &&
    nameInput &&
    briefInput &&
    presetSelect &&
    replySelect &&
    creativityInput &&
    creativityOutput &&
    memoryInput &&
    nameError &&
    briefError &&
    formError &&
    submitButton
  ) {
    creativityInput.addEventListener('input', () => {
      creativityOutput.textContent = creativityInput.value;
    });

    const clearFieldError = (input: HTMLInputElement | HTMLTextAreaElement, error: HTMLElement): void => {
      input.removeAttribute('aria-invalid');
      error.hidden = true;
      error.textContent = '';
    };

    const setFieldError = (input: HTMLInputElement | HTMLTextAreaElement, error: HTMLElement, message: string): void => {
      input.setAttribute('aria-invalid', 'true');
      error.textContent = message;
      error.hidden = false;
    };

    nameInput.addEventListener('input', () => clearFieldError(nameInput, nameError));
    briefInput.addEventListener('input', () => clearFieldError(briefInput, briefError));

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      clearFieldError(nameInput, nameError);
      clearFieldError(briefInput, briefError);
      formError.hidden = true;
      formError.textContent = '';

      const name = nameInput.value.trim();
      const brief = briefInput.value.trim();
      let firstInvalid: HTMLInputElement | HTMLTextAreaElement | null = null;

      if (!name) {
        setFieldError(nameInput, nameError, 'Add a name for the agent.');
        firstInvalid = nameInput;
      }
      if (!brief) {
        setFieldError(briefInput, briefError, 'Add a role or brief for the agent.');
        firstInvalid ??= briefInput;
      }
      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      submitButton.disabled = true;
      try {
        const preset = presetSelect.value === 'quick' || presetSelect.value === 'deep' ? presetSelect.value : 'balanced';
        const replyLength = replySelect.value === 'short' || replySelect.value === 'long' ? replySelect.value : 'medium';
        createAgent({
          name,
          brief,
          settings: {
            preset,
            creativity: Number(creativityInput.value),
            replyLength,
            storyMemory: memoryInput.checked,
          },
        });
        pendingRemoveId = null;
        flashMessage = `Agent "${name}" created.`;
        render();
      } catch (error) {
        submitButton.disabled = false;
        formError.textContent = error instanceof Error ? error.message : 'Could not create the agent.';
        formError.hidden = false;
      }
    });
  }

  const openAgent = (agentId: string, focusDetail: boolean): void => {
    writeAgentUrl(agentId);
    render();
    if (focusDetail) {
      const detail = container.querySelector<HTMLElement>('.agent-detail');
      detail?.scrollIntoView({ block: 'start' });
      container.querySelector<HTMLElement>('#agent-detail-title')?.focus({ preventScroll: true });
    }
  };

  container.querySelectorAll<HTMLButtonElement>('[data-agent-open]').forEach((button) => {
    button.addEventListener('click', () => {
      const agentId = button.dataset.agentOpen;
      if (agentId) {
        pendingRemoveId = null;
        openAgent(agentId, readSelectedAgentId() !== agentId);
      }
    });
  });

  container.querySelector<HTMLButtonElement>('[data-agent-close]')?.addEventListener('click', () => {
    pendingRemoveId = null;
    writeAgentUrl(null);
    render();
  });

  container.querySelector<HTMLButtonElement>('[data-agent-remove]')?.addEventListener('click', (event) => {
    const button = event.currentTarget as HTMLButtonElement;
    const agentId = button.dataset.agentRemove;
    if (!agentId) {
      return;
    }
    pendingRemoveId = agentId;
    render();
    container.querySelector<HTMLButtonElement>('[data-agent-remove-confirm]')?.focus();
  });

  container.querySelector<HTMLButtonElement>('[data-agent-remove-cancel]')?.addEventListener('click', () => {
    pendingRemoveId = null;
    render();
    container.querySelector<HTMLButtonElement>('[data-agent-remove]')?.focus();
  });

  container.querySelector<HTMLButtonElement>('[data-agent-remove-confirm]')?.addEventListener('click', (event) => {
    const button = event.currentTarget as HTMLButtonElement;
    const agentId = button.dataset.agentRemoveConfirm;
    if (!agentId) {
      return;
    }
    try {
      const removed = removeAgent(agentId);
      pendingRemoveId = null;
      writeAgentUrl(null);
      flashMessage = removed ? 'Agent removed.' : 'That agent was already removed.';
      render();
      container.querySelector<HTMLElement>('#agent-create-title')?.focus({ preventScroll: true });
    } catch (error) {
      flashMessage = error instanceof Error ? error.message : 'Could not remove the agent.';
      render();
    }
  });
}
