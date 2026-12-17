import { getPlayerProfile } from '../platform/playerAccounts';

/** Escape text before putting it into an HTML template. */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Shared top bar for the public site (home, reader, account). */
export function topBar(): string {
  const player = getPlayerProfile();
  const label = player ? player.identifier : 'Player sign in';
  const title = player ? `Player account: ${player.identifier}` : 'Player sign in';
  return `
    <header class="topbar">
      <a class="brand" href="/" aria-label="Legend of Promise home">Legend of Promise</a>
      <nav class="topbar-nav" aria-label="Player account">
        <a class="account-chip${player ? ' is-signed-in' : ''}" href="/account" title="${escapeHtml(title)}">${escapeHtml(label)}</a>
      </nav>
    </header>
  `;
}

/** Shared footer for the public site. Admin lives here to keep the top bar light. */
export function siteFooter(): string {
  return `
    <footer class="site-footer">
      <p class="footer-mark">Legend of Promise <span aria-hidden="true">·</span> A StorySeed title</p>
      <nav class="footer-nav" aria-label="Site links">
        <a href="/play">Play</a>
        <a href="/hero">Hero animator</a>
        <a href="/account">Player account</a>
        <a href="/agent-npc">Agent NPC</a>
        <a href="/admin">Admin</a>
      </nav>
    </footer>
  `;
}
