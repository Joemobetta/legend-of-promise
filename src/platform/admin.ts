import { escapeHtml, siteFooter } from '../ui/chrome';
import type { ScreenContext } from '../ui/context';
import type { AgentRecord } from './agentConsole';

/**
 * Admin auth and shared admin storage.
 *
 * The StorySeed admin browser key is `storyseed.admin.v1`. Both this file and
 * `agentConsole.ts` read and write that same key, so the admin session and the
 * agent list live together in one record.
 */

export const ADMIN_STORAGE_KEY = 'storyseed.admin.v1';

const FALLBACK_ADMIN_PASSCODE = 'promisekeeper';
const envPasscode = (import.meta.env.VITE_ADMIN_PASSCODE ?? '').trim();

/** True when no `VITE_ADMIN_PASSCODE` is set and the preview passkey is in use. */
export const ADMIN_USES_FALLBACK_PASSCODE = envPasscode.length === 0;
export const ADMIN_PASSCODE = envPasscode || FALLBACK_ADMIN_PASSCODE;

export interface AdminSession {
  signedInAt: string;
  method: 'local-passcode';
}

export interface AdminStore {
  version: 1;
  session: AdminSession | null;
  agents: AgentRecord[];
}

function emptyAdminStore(): AdminStore {
  return { version: 1, session: null, agents: [] };
}

function isAgentRecord(value: unknown): value is AgentRecord {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const record = value as Record<string, unknown>;
  const settings = record.settings;
  if (!settings || typeof settings !== 'object') {
    return false;
  }
  const settingsRecord = settings as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.name === 'string' &&
    typeof record.brief === 'string' &&
    typeof record.createdAt === 'string' &&
    typeof record.updatedAt === 'string' &&
    (settingsRecord.preset === 'quick' || settingsRecord.preset === 'balanced' || settingsRecord.preset === 'deep') &&
    typeof settingsRecord.creativity === 'number' &&
    (settingsRecord.replyLength === 'short' ||
      settingsRecord.replyLength === 'medium' ||
      settingsRecord.replyLength === 'long') &&
    typeof settingsRecord.storyMemory === 'boolean'
  );
}

function normalizeSession(value: unknown): AdminSession | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const session = value as Record<string, unknown>;
  if (typeof session.signedInAt !== 'string') {
    return null;
  }
  return { signedInAt: session.signedInAt, method: 'local-passcode' };
}

/** Read the shared admin record. Broken or missing data gives an empty store. */
export function readAdminStore(): AdminStore {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) {
      return emptyAdminStore();
    }
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== 'object') {
      return emptyAdminStore();
    }
    const agents = Array.isArray(parsed.agents) ? parsed.agents.filter(isAgentRecord) : [];
    return {
      version: 1,
      session: normalizeSession(parsed.session),
      agents,
    };
  } catch {
    return emptyAdminStore();
  }
}

/** Write the shared admin record. Throws if browser storage is unavailable. */
export function writeAdminStore(store: AdminStore): void {
  localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(store));
}

/** Read, change, and write the shared admin record. */
export function updateAdminStore(update: (store: AdminStore) => AdminStore): AdminStore {
  const next = update(readAdminStore());
  writeAdminStore(next);
  return next;
}

export function getAdminSession(): AdminSession | null {
  return readAdminStore().session;
}

/** Throw when no admin is signed in. Agent console writes call this first. */
export function requireAdminSession(): AdminSession {
  const session = getAdminSession();
  if (!session) {
    throw new Error('Admin sign-in required.');
  }
  return session;
}

function passcodesMatch(left: string, right: string): boolean {
  const leftBytes = new TextEncoder().encode(left);
  const rightBytes = new TextEncoder().encode(right);
  let difference = leftBytes.length ^ rightBytes.length;
  const length = Math.max(leftBytes.length, rightBytes.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (leftBytes[index] ?? 0) ^ (rightBytes[index] ?? 0);
  }
  return difference === 0;
}

let gateNotice: string | null = null;

/** Set a short message for the admin sign-in card, such as "You are signed out." */
export function setAdminGateNotice(message: string | null): void {
  gateNotice = message;
}

export function signInAdmin(passcodeInput: string): { ok: true } | { ok: false; error: string } {
  const passcode = passcodeInput.trim();
  if (!passcode) {
    return { ok: false, error: 'Enter the admin passkey.' };
  }
  if (!passcodesMatch(passcode, ADMIN_PASSCODE)) {
    return { ok: false, error: 'That passkey does not match.' };
  }
  try {
    updateAdminStore((store) => ({
      ...store,
      session: { signedInAt: new Date().toISOString(), method: 'local-passcode' },
    }));
    gateNotice = null;
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not save the admin session in this browser. Check that site storage is allowed.' };
  }
}

/** Clear the admin session. Saved agents stay in the shared admin record. */
export function signOutAdmin(): void {
  try {
    updateAdminStore((store) => ({ ...store, session: null }));
  } catch {
    // Nothing else to clear when browser storage is unavailable.
  }
}

/** Admin sign-in screen, shown at `/admin` when no admin session is saved. */
export function renderAdminGate(root: HTMLElement, ctx: ScreenContext): void {
  const noticeMarkup = gateNotice ? `<p class="notice" role="status">${escapeHtml(gateNotice)}</p>` : '';
  const fallbackMarkup = ADMIN_USES_FALLBACK_PASSCODE
    ? `<p class="dev-hint"><strong>Local preview:</strong> passkey <code>${escapeHtml(ADMIN_PASSCODE)}</code>. Set <code>VITE_ADMIN_PASSCODE</code> to change it.</p>`
    : '';

  root.innerHTML = `
    <div class="page">
      <header class="topbar">
        <a class="brand" href="/" aria-label="Legend of Promise home">Legend of Promise</a>
        <nav class="topbar-nav" aria-label="Admin">
          <span class="admin-tag">Admin</span>
          <a class="text-link" href="/">Back to site</a>
        </nav>
      </header>
      <main id="main" class="auth-main">
        <section class="auth-card" aria-labelledby="admin-title">
          <p class="eyebrow">StorySeed Admin</p>
          <h1 id="admin-title">Admin sign in</h1>
          <p class="auth-lead">Open the Studio and agent console for Legend of Promise.</p>
          ${noticeMarkup}
          <form id="admin-signin-form" class="form-stack" novalidate>
            <div class="field">
              <label for="admin-passcode">Admin passkey</label>
              <input
                id="admin-passcode"
                name="passcode"
                type="password"
                autocomplete="current-password"
                required
                aria-describedby="admin-passcode-hint"
              />
              <p class="hint" id="admin-passcode-hint">Saved in this browser under the StorySeed admin key.</p>
            </div>
            <p class="form-error" id="admin-error" role="alert" hidden></p>
            <button type="submit" class="btn btn-primary btn-block" id="admin-submit">Sign in</button>
          </form>
          ${fallbackMarkup}
        </section>
      </main>
      ${siteFooter()}
    </div>
  `;

  const form = root.querySelector<HTMLFormElement>('#admin-signin-form');
  const input = root.querySelector<HTMLInputElement>('#admin-passcode');
  const errorElement = root.querySelector<HTMLParagraphElement>('#admin-error');
  const submitButton = root.querySelector<HTMLButtonElement>('#admin-submit');
  if (!form || !input || !errorElement || !submitButton) {
    return;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    errorElement.hidden = true;
    errorElement.textContent = '';
    input.removeAttribute('aria-invalid');

    const result = signInAdmin(input.value);
    if (!result.ok) {
      errorElement.textContent = result.error;
      errorElement.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    ctx.refresh();
  });
}
