import {
  getPlayerProfile,
  signInPlayer,
  signOutPlayer,
  signUpPlayer,
  type AuthField,
  type PlayerProfile,
} from '../platform/playerAccounts';
import { escapeHtml, siteFooter, topBar } from '../ui/chrome';
import type { ScreenContext } from '../ui/context';

type AuthMode = 'signin' | 'signup';

let mode: AuthMode = 'signin';
let notice: string | null = null;

function formField(options: {
  id: string;
  name: string;
  label: string;
  type: string;
  autocomplete: string;
  maxlength: number;
  hint?: string;
}): string {
  const hintId = options.hint ? `${options.id}-hint` : '';
  return `
    <div class="field">
      <label for="${options.id}">${escapeHtml(options.label)}</label>
      <input
        id="${options.id}"
        name="${options.name}"
        type="${options.type}"
        autocomplete="${options.autocomplete}"
        maxlength="${options.maxlength}"
        ${options.hint ? `aria-describedby="${hintId}"` : ''}
        required
      />
      ${options.hint ? `<p class="hint" id="${hintId}">${escapeHtml(options.hint)}</p>` : ''}
    </div>
  `;
}

function signedOutMarkup(): string {
  const isSignUp = mode === 'signup';
  return `
    <section class="auth-card" aria-labelledby="account-title">
      <p class="eyebrow">Player account</p>
      <h1 id="account-title">${isSignUp ? 'Create your account' : 'Welcome back'}</h1>
      <div class="tabs" role="group" aria-label="Account options">
        <button type="button" class="tab" data-mode="signin" aria-pressed="${!isSignUp}">Sign in</button>
        <button type="button" class="tab" data-mode="signup" aria-pressed="${isSignUp}">Create account</button>
      </div>
      ${notice ? `<p class="notice" role="status">${escapeHtml(notice)}</p>` : ''}
      <form id="player-auth-form" class="form-stack" novalidate>
        ${formField({
          id: 'auth-identifier',
          name: 'identifier',
          label: 'Name or email',
          type: 'text',
          autocomplete: 'username',
          maxlength: 254,
          hint: 'Use a name, or an email address.',
        })}
        ${formField({
          id: 'auth-password',
          name: 'password',
          label: 'Password',
          type: 'password',
          autocomplete: isSignUp ? 'new-password' : 'current-password',
          maxlength: 128,
          hint: isSignUp ? 'At least 8 characters.' : undefined,
        })}
        ${
          isSignUp
            ? formField({
                id: 'auth-confirm',
                name: 'confirm',
                label: 'Confirm password',
                type: 'password',
                autocomplete: 'new-password',
                maxlength: 128,
              })
            : ''
        }
        <p class="form-error" id="auth-error" role="alert" hidden></p>
        <button type="submit" class="btn btn-primary btn-block" id="auth-submit">
          ${isSignUp ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <p class="auth-local-note">Preview accounts are saved in this browser only.</p>
    </section>
  `;
}

function signedInMarkup(player: PlayerProfile): string {
  return `
    <section class="auth-card" aria-labelledby="account-title">
      <p class="eyebrow">Player account</p>
      <h1 id="account-title">You are signed in</h1>
      ${notice ? `<p class="notice" role="status">${escapeHtml(notice)}</p>` : ''}
      <div class="account-summary">
        <p class="account-name">${escapeHtml(player.identifier)}</p>
        <p class="muted">${player.kind === 'email' ? 'Email account' : 'Name account'} <span aria-hidden="true">·</span> Local preview account</p>
      </div>
      <p class="muted">This browser will remember you after a reload. Sign out on shared devices.</p>
      <div class="button-row">
        <a class="btn btn-primary" href="/read">Open the reader</a>
        <button type="button" class="btn btn-secondary" data-action="player-signout">Sign out</button>
      </div>
    </section>
  `;
}

function bindSignedIn(root: HTMLElement, ctx: ScreenContext): void {
  root.querySelector<HTMLButtonElement>('[data-action="player-signout"]')?.addEventListener('click', () => {
    signOutPlayer();
    notice = 'You are signed out.';
    mode = 'signin';
    ctx.refresh();
  });
}

function bindSignedOut(root: HTMLElement, ctx: ScreenContext): void {
  const isSignUp = mode === 'signup';
  const form = root.querySelector<HTMLFormElement>('#player-auth-form');
  const errorElement = root.querySelector<HTMLParagraphElement>('#auth-error');
  const submitButton = root.querySelector<HTMLButtonElement>('#auth-submit');
  if (!form || !errorElement || !submitButton) {
    return;
  }

  const identifierInput = form.querySelector<HTMLInputElement>('#auth-identifier');
  const passwordInput = form.querySelector<HTMLInputElement>('#auth-password');
  const confirmInput = form.querySelector<HTMLInputElement>('#auth-confirm');

  const clearError = (): void => {
    errorElement.hidden = true;
    errorElement.textContent = '';
    for (const input of [identifierInput, passwordInput, confirmInput]) {
      input?.removeAttribute('aria-invalid');
    }
  };

  const showError = (message: string, field?: AuthField | 'confirm'): void => {
    errorElement.textContent = message;
    errorElement.hidden = false;
    const target =
      field === 'confirm' ? confirmInput : field === 'password' ? passwordInput : field === 'identifier' ? identifierInput : null;
    if (target) {
      target.setAttribute('aria-invalid', 'true');
      target.focus();
    }
  };

  root.querySelectorAll<HTMLButtonElement>('.auth-card [data-mode]').forEach((button) => {
    button.addEventListener('click', () => {
      const nextMode = button.dataset.mode === 'signup' ? 'signup' : 'signin';
      if (nextMode !== mode) {
        mode = nextMode;
        notice = null;
        ctx.refresh();
      }
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (submitButton.disabled) {
      return;
    }
    clearError();

    const identifier = identifierInput?.value ?? '';
    const password = passwordInput?.value ?? '';
    const confirm = confirmInput?.value ?? '';

    if (isSignUp && password !== confirm) {
      showError('The passwords do not match.', 'confirm');
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = isSignUp ? 'Creating account…' : 'Signing in…';

    void (async () => {
      const result = isSignUp ? await signUpPlayer(identifier, password) : await signInPlayer(identifier, password);
      if (!result.ok) {
        submitButton.disabled = false;
        submitButton.textContent = isSignUp ? 'Create account' : 'Sign in';
        showError(result.error, result.field);
        return;
      }
      notice = isSignUp ? 'Account created. You are now signed in.' : 'Signed in. Welcome back.';
      mode = 'signin';
      ctx.refresh();
    })();
  });
}

export function renderAccountScreen(root: HTMLElement, ctx: ScreenContext): void {
  const player = getPlayerProfile();
  root.innerHTML = `
    <div class="page">
      ${topBar()}
      <main id="main" class="auth-main">
        ${player ? signedInMarkup(player) : signedOutMarkup()}
      </main>
      ${siteFooter()}
    </div>
  `;

  if (player) {
    bindSignedIn(root, ctx);
  } else {
    bindSignedOut(root, ctx);
  }
}
