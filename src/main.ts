import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-700.css';
import '@fontsource/source-sans-3/latin-400.css';
import '@fontsource/source-sans-3/latin-600.css';
import './styles.css';

import { getAdminSession, renderAdminGate } from './platform/admin';
import { ADMIN_STORAGE_KEY } from './platform/admin';
import { renderAdminScreen } from './platform/adminScreen';
import { PLAYER_STORAGE_KEYS } from './platform/playerAccounts';
import { renderAgentNpc } from './screens/agentNpc';
import { renderAccountScreen } from './screens/account';
import { renderHeroScreen } from './screens/hero';
import { renderHome } from './screens/home';
import { renderPlayScreen } from './screens/play';
import { renderReader } from './screens/reader';
import { siteFooter, topBar } from './ui/chrome';
import type { ScreenContext } from './ui/context';

const appRoot = document.querySelector<HTMLElement>('#app');
if (!appRoot) {
  throw new Error('Missing #app root element.');
}
const root: HTMLElement = appRoot;

function normalizedPath(): string {
  const path = window.location.pathname.replace(/\/+$/, '');
  if (path === '' || path === '/index.html') {
    return '/';
  }
  return path;
}

function renderNotFound(container: HTMLElement): void {
  container.innerHTML = `
    <div class="page">
      ${topBar()}
      <main id="main" class="auth-main">
        <section class="auth-card" aria-labelledby="not-found-title">
          <p class="eyebrow">404</p>
          <h1 id="not-found-title">Page not found</h1>
          <p class="auth-lead">That page is not part of Legend of Promise.</p>
          <div class="button-row">
            <a class="btn btn-primary" href="/">Back to home</a>
          </div>
        </section>
      </main>
      ${siteFooter()}
    </div>
  `;
}

let disposeScreen: (() => void) | null = null;

function render(): void {
  disposeScreen?.();
  disposeScreen = null;
  const path = normalizedPath();
  let title = 'Legend of Promise';

  switch (path) {
    case '/':
      renderHome(root, ctx);
      break;
    case '/read':
      renderReader(root, ctx);
      title = 'Reader · Legend of Promise';
      break;
    case '/account':
      renderAccountScreen(root, ctx);
      title = 'Player account · Legend of Promise';
      break;
    case '/play':
      disposeScreen = renderPlayScreen(root, ctx);
      title = 'Play · Legend of Promise';
      break;
    case '/hero':
      disposeScreen = renderHeroScreen(root, ctx);
      title = 'Hero animator · Legend of Promise';
      break;
    case '/agent-npc':
      renderAgentNpc(root, ctx);
      title = 'Agent NPC program · Legend of Promise';
      break;
    case '/admin':
      if (getAdminSession()) {
        renderAdminScreen(root, ctx);
        title = 'Admin · Legend of Promise';
      } else {
        renderAdminGate(root, ctx);
        title = 'Admin sign in · Legend of Promise';
      }
      break;
    default:
      renderNotFound(root);
      title = 'Page not found · Legend of Promise';
      break;
  }

  document.title = title;
}

function navigate(to: string): void {
  const current = `${window.location.pathname}${window.location.search}`;
  if (to !== current) {
    window.history.pushState({}, '', to);
  }
  render();
  window.scrollTo({ top: 0 });
}

const ctx: ScreenContext = {
  refresh: () => render(),
  navigate: (to) => navigate(to),
};

document.addEventListener('click', (event) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  const target = event.target;
  if (!(target instanceof Element)) {
    return;
  }
  const anchor = target.closest('a[href]');
  if (!(anchor instanceof HTMLAnchorElement)) {
    return;
  }
  if (anchor.hasAttribute('download')) {
    return;
  }
  const targetName = anchor.getAttribute('target');
  if (targetName && targetName !== '_self') {
    return;
  }
  const href = anchor.getAttribute('href');
  if (!href || !href.startsWith('/') || href.startsWith('//')) {
    return;
  }
  event.preventDefault();
  navigate(href);
});

window.addEventListener('popstate', () => {
  render();
  window.scrollTo({ top: 0 });
});

window.addEventListener('storage', (event) => {
  if (
    event.key === null ||
    event.key === ADMIN_STORAGE_KEY ||
    (PLAYER_STORAGE_KEYS as readonly string[]).includes(event.key)
  ) {
    render();
  }
});

render();
