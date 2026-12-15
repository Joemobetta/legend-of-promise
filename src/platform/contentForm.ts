import { countScenes, saga } from '../story';
import type { ScreenContext } from '../ui/context';
import { escapeHtml } from '../ui/chrome';
import { imageUploadMarkup, mountImageUpload } from './imageUpload';

/** Format an ISO timestamp for admin detail views. */
export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/**
 * Studio screen. The story shell is read-only here: it shows the current
 * `saga.json`, the fields a story will use, and a local image preview.
 */
export function renderStudioScreen(panel: HTMLElement, _ctx: ScreenContext): void {
  const chapters = saga.chapters;
  const scenes = countScenes();
  const storyJson = JSON.stringify(saga, null, 2);
  const emptyNote =
    chapters.length === 0
      ? '<p class="empty-inline">No chapters in the story file yet. Add chapters to <code>src/story/saga.json</code> and rebuild to see them in the reader.</p>'
      : '';

  panel.innerHTML = `
    <div class="studio-grid">
      <section class="card" aria-labelledby="studio-status-title">
        <div class="card-head-row">
          <div>
            <p class="eyebrow">Studio</p>
            <h2 class="card-title" id="studio-status-title">Story status</h2>
          </div>
          <a class="btn btn-secondary btn-small" href="/read">Open reader</a>
        </div>
        <p class="card-lead">The reader loads its scenes from <code>src/story/saga.json</code>. This shell shows the file as it stands. Story content and editing tools come next.</p>
        <dl class="status-grid">
          <div class="status-item status-item-wide">
            <dt>Title</dt>
            <dd class="status-text">${escapeHtml(saga.title)}</dd>
          </div>
          <div class="status-item">
            <dt>Chapters</dt>
            <dd>${chapters.length}</dd>
          </div>
          <div class="status-item">
            <dt>Scenes</dt>
            <dd>${scenes}</dd>
          </div>
        </dl>
        ${emptyNote}
        <h3 class="subhead">Current story file</h3>
        <pre class="code-block" tabindex="0" aria-label="Current contents of saga.json"><code>${escapeHtml(storyJson)}</code></pre>
      </section>
      <div class="studio-side">
        <section class="card" aria-labelledby="studio-fields-title">
          <p class="eyebrow">Schema notes</p>
          <h2 class="card-title" id="studio-fields-title">Fields a story uses</h2>
          <dl class="schema-list">
            <div>
              <dt>Chapter</dt>
              <dd><code>id</code>, <code>number</code>, <code>title</code>, <code>startScene</code>, <code>scenes</code></dd>
            </div>
            <div>
              <dt>Scene</dt>
              <dd><code>id</code>, optional <code>title</code>, <code>text</code>, <code>choices</code></dd>
            </div>
            <div>
              <dt>Choice</dt>
              <dd><code>label</code>, <code>next</code> (the id of the scene it opens)</dd>
            </div>
          </dl>
          <p class="hint">Scene ids are unique across the whole saga, so a choice can link within a chapter or into the next one.</p>
        </section>
        <section class="card" aria-labelledby="studio-art-title">
          <p class="eyebrow">Artwork</p>
          <h2 class="card-title" id="studio-art-title">Image preview</h2>
          <p class="card-lead">No artwork is bundled yet. Choose an image to preview it locally before storage is connected.</p>
          ${imageUploadMarkup()}
        </section>
      </div>
    </div>
  `;

  mountImageUpload(panel);
}
