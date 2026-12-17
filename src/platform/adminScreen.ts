import { escapeHtml } from '../ui/chrome';
import type { ScreenContext } from '../ui/context';
import { renderAgentConsole } from './agentConsole';
import { setAdminGateNotice, signOutAdmin } from './admin';
import { renderStudioScreen } from './contentForm';

type AdminTab = 'studio' | 'agents';

function readTab(): AdminTab {
  const tab = new URLSearchParams(window.location.search).get('tab');
  return tab === 'agents' ? 'agents' : 'studio';
}

/** Signed-in admin workspace: shared header, section tabs, and the active panel. */
export function renderAdminScreen(root: HTMLElement, ctx: ScreenContext): void {
  const tab = readTab();

  root.innerHTML = `
    <div class="page">
      <header class="topbar admin-topbar">
        <a class="brand" href="/" aria-label="Legend of Promise home">Legend of Promise</a>
        <nav class="topbar-nav" aria-label="Admin">
          <span class="admin-tag">Admin</span>
          <button type="button" class="account-chip as-button" data-action="admin-signout">Sign out</button>
        </nav>
      </header>
      <main id="main" class="admin-main">
        <div class="admin-head">
          <div>
            <p class="eyebrow">StorySeed Admin</p>
            <h1 class="admin-title">Admin workspace</h1>
            <p class="admin-sub">${escapeHtml('Legend of Promise')}</p>
          </div>
          <div class="button-row">
            <a class="btn btn-primary btn-small" href="/agent-npc">Agent NPC</a>
            <a class="btn btn-secondary btn-small" href="/">View site</a>
          </div>
        </div>
        <nav class="tabs admin-tabs" aria-label="Admin sections">
          <a class="tab" href="/admin?tab=studio" ${tab === 'studio' ? 'aria-current="page"' : ''}>Studio</a>
          <a class="tab" href="/admin?tab=agents" ${tab === 'agents' ? 'aria-current="page"' : ''}>Agents</a>
        </nav>
        <section id="admin-panel" class="admin-panel" aria-label="${tab === 'studio' ? 'Studio' : 'Agent console'}"></section>
      </main>
      <footer class="site-footer">
        <p class="footer-mark">Legend of Promise <span aria-hidden="true">·</span> StorySeed Admin</p>
        <nav class="footer-nav" aria-label="Admin footer links">
          <a href="/">Back to site</a>
          <a href="/read">Reader</a>
        </nav>
      </footer>
    </div>
  `;

  root.querySelector<HTMLButtonElement>('[data-action="admin-signout"]')?.addEventListener('click', () => {
    signOutAdmin();
    setAdminGateNotice('You are signed out.');
    ctx.refresh();
  });

  const panel = root.querySelector<HTMLElement>('#admin-panel');
  if (!panel) {
    return;
  }
  if (tab === 'agents') {
    renderAgentConsole(panel, ctx);
  } else {
    renderStudioScreen(panel, ctx);
  }
}
