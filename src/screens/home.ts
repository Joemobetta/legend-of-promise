import { saga } from '../story';
import { escapeHtml, siteFooter, topBar } from '../ui/chrome';
import type { ScreenContext } from '../ui/context';

function splitTitle(title: string): { top: string; bottom: string } {
  const words = title.trim().split(/\s+/);
  const bottom = words.pop() ?? title;
  return { top: words.join(' '), bottom };
}

export function renderHome(root: HTMLElement, _ctx: ScreenContext): void {
  const { top, bottom } = splitTitle(saga.title);
  const chapterCount = saga.chapters.length;
  const status =
    chapterCount === 0
      ? 'No chapters yet.'
      : `${chapterCount} chapter${chapterCount === 1 ? '' : 's'} ready to read.`;

  root.innerHTML = `
    <div class="page">
      ${topBar()}
      <main id="main" class="home-main">
        <section class="hero" aria-labelledby="home-title">
          <p class="eyebrow">A StorySeed title</p>
          <h1 class="wordmark" id="home-title">
            ${top ? `<span class="wordmark-top">${escapeHtml(top)}</span>` : ''}
            <span class="wordmark-bottom">${escapeHtml(bottom)}</span>
          </h1>
          <div class="hero-rule" aria-hidden="true"></div>
          <p class="hero-lead">Read the story. Follow the choices.</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-large" href="/play">Play</a>
          </div>
          <p class="hero-status">${escapeHtml(status)}</p>
        </section>
      </main>
      ${siteFooter()}
    </div>
  `;
}
