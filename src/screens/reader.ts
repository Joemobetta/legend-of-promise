import { findScene, firstScene, saga, type LocatedScene } from '../story';
import type { Saga } from '../story/types';
import { escapeHtml, siteFooter, topBar } from '../ui/chrome';
import type { ScreenContext } from '../ui/context';

let activeSceneId: string | null = null;

function sceneParagraphs(text: string): string {
  return text
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => `<p>${escapeHtml(part)}</p>`)
    .join('');
}

function renderEmptyReader(): string {
  return `
    <section class="reader-book reader-empty" aria-labelledby="reader-empty-title">
      <p class="eyebrow">Reader</p>
      <h1 class="empty-story-title" id="reader-empty-title">${escapeHtml(saga.title)}</h1>
      <p class="empty-note">No chapters yet</p>
      <p class="muted">Chapters added to the story file will show here.</p>
      <div class="button-row button-row-center">
        <a class="btn btn-secondary" href="/">Back to home</a>
      </div>
    </section>
  `;
}

function renderScene(located: LocatedScene, source: Saga): string {
  const { chapter, scene } = located;
  const heading = scene.title?.trim() || chapter.title;
  const choices = scene.choices ?? [];
  const totalScenes = chapter.scenes.length;

  const choicesMarkup =
    choices.length > 0
      ? `<div class="choices" aria-label="Choices">
          ${choices
            .map((choice) => {
              const connected = Boolean(findScene(choice.next, source));
              return `
                <button
                  type="button"
                  class="choice-btn"
                  data-next="${escapeHtml(choice.next)}"
                  ${connected ? '' : 'disabled aria-disabled="true"'}
                >
                  <span class="choice-label">${escapeHtml(choice.label)}</span>
                  ${
                    connected
                      ? '<span class="choice-arrow" aria-hidden="true">→</span>'
                      : '<span class="choice-note">Not connected yet</span>'
                  }
                </button>
              `;
            })
            .join('')}
        </div>`
      : `<div class="scene-end">
          <p class="muted">This scene has no further choices.</p>
          <div class="button-row">
            <button type="button" class="btn btn-secondary" data-action="reader-restart">Start over</button>
            <a class="btn btn-secondary" href="/">Back to home</a>
          </div>
        </div>`;

  return `
    <article class="reader-book" aria-labelledby="scene-title">
      <header class="scene-head">
        <p class="eyebrow">Chapter ${escapeHtml(chapter.number)} <span aria-hidden="true">·</span> ${escapeHtml(chapter.title)}</p>
        <h1 class="scene-title" id="scene-title" tabindex="-1">${escapeHtml(heading)}</h1>
        <p class="scene-meta">Scene ${located.sceneIndex + 1} of ${totalScenes}</p>
      </header>
      <div class="scene-text">${sceneParagraphs(scene.text)}</div>
      ${choicesMarkup}
    </article>
  `;
}

function bindReader(root: HTMLElement, ctx: ScreenContext, hasScene: boolean): void {
  if (!hasScene) {
    return;
  }

  root.querySelectorAll<HTMLButtonElement>('.choice-btn[data-next]').forEach((button) => {
    if (button.disabled) {
      return;
    }
    button.addEventListener('click', () => {
      const nextId = button.dataset.next;
      if (!nextId) {
        return;
      }
      activeSceneId = nextId;
      ctx.refresh();
      window.scrollTo({ top: 0 });
      root.querySelector<HTMLElement>('#scene-title')?.focus({ preventScroll: true });
    });
  });

  root.querySelector<HTMLButtonElement>('[data-action="reader-restart"]')?.addEventListener('click', () => {
    activeSceneId = null;
    ctx.refresh();
    window.scrollTo({ top: 0 });
    root.querySelector<HTMLElement>('#scene-title')?.focus({ preventScroll: true });
  });
}

export function renderReader(root: HTMLElement, ctx: ScreenContext): void {
  let located: LocatedScene | null = null;
  if (activeSceneId) {
    located = findScene(activeSceneId);
  }
  if (!located) {
    located = firstScene();
  }
  if (!located) {
    activeSceneId = null;
  }

  const content = located ? renderScene(located, saga) : renderEmptyReader();

  root.innerHTML = `
    <div class="page">
      ${topBar()}
      <main id="main" class="reader-main">
        ${content}
      </main>
      ${siteFooter()}
    </div>
  `;

  bindReader(root, ctx, Boolean(located));
}
