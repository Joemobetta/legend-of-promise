import {
  DRAFT_SHEET_ORDER,
  FACINGS,
  FACING_LABELS,
  FINAL_SHEET_ORDER,
  HERO_SHEETS,
  PIXEL_SCALE,
  PLACEHOLDER_SHEET_ORDER,
  draftClipsFor,
  findHeroClip,
  firstDraftClip,
  firstFinalClip,
  heroClipsFor,
  moveClipId,
  type Facing,
  type HeroClip,
  type HeroHood,
} from '../game/heroAnimations';
import { HeroAnimator, type HeroAnimatorState } from '../game/heroAnimator';
import { escapeHtml, siteFooter, topBar } from '../ui/chrome';
import type { ScreenContext } from '../ui/context';

function finalSheetsFor(hood: HeroHood): string[] {
  return FINAL_SHEET_ORDER.filter((id) => id.startsWith(`${hood}-`));
}

function sheetFile(sheetId: string): string {
  return HERO_SHEETS[sheetId]?.file ?? sheetId;
}

export function renderHeroScreen(root: HTMLElement, _ctx: ScreenContext): () => void {
  root.innerHTML = `
    <div class="page">
      ${topBar()}
      <main id="main" class="anim-main">
        <div class="admin-head">
          <div>
            <p class="eyebrow">Character preview</p>
            <h1 class="admin-title">Hero animator</h1>
            <p class="admin-sub">GBA field standard: 32 px cells, integer scaling, 8-way facing.</p>
          </div>
        </div>
        <div class="anim-layout">
          <section class="card anim-stage-card" aria-labelledby="anim-stage-title">
            <h2 id="anim-stage-title" class="subhead anim-group-title">Stage</h2>
            <div class="anim-stage">
              <canvas id="anim-canvas" class="anim-canvas" width="256" height="256" aria-label="Animated hero preview"></canvas>
              <div id="anim-guides" class="anim-guides" hidden aria-hidden="true"></div>
            </div>
            <div class="anim-readout" aria-live="polite">
              <strong id="anim-label">No animation</strong>
              <span id="anim-meta" class="muted"></span>
            </div>
            <div class="button-row anim-actions">
              <button type="button" class="btn btn-secondary btn-small" id="anim-pause" disabled>Pause</button>
              <button type="button" class="btn btn-secondary btn-small" id="anim-replay" disabled>Replay</button>
              <button type="button" class="btn btn-primary btn-small" id="anim-all" disabled>Play all</button>
            </div>
            <label class="anim-guide-toggle">
              <input type="checkbox" id="anim-guide-check" />
              Show baseline and centre guides
            </label>
            <div class="tabs anim-hood-tabs" role="group" aria-label="Hood state">
              <button type="button" class="tab" data-hood="down" aria-pressed="true">Hood down</button>
              <button type="button" class="tab" data-hood="up" aria-pressed="false">Hood up</button>
            </div>
          </section>
          <section class="card anim-controls-card" aria-labelledby="anim-clips-title">
            <h2 id="anim-clips-title" class="subhead anim-group-title">Clips</h2>
            <p id="anim-missing" class="empty-inline" hidden></p>
            <div class="anim-group">
              <h3 class="subhead anim-group-title">Facing (SW, W, NW mirror SE, E, NE)</h3>
              <div class="anim-buttons" id="anim-facings" role="group" aria-label="Facing"></div>
            </div>
            <div id="anim-groups" class="anim-groups"></div>
          </section>
        </div>
      </main>
      ${siteFooter()}
    </div>
  `;

  const canvas = root.querySelector<HTMLCanvasElement>('#anim-canvas');
  const guides = root.querySelector<HTMLElement>('#anim-guides');
  const guideCheck = root.querySelector<HTMLInputElement>('#anim-guide-check');
  const labelEl = root.querySelector<HTMLElement>('#anim-label');
  const metaEl = root.querySelector<HTMLElement>('#anim-meta');
  const missingEl = root.querySelector<HTMLElement>('#anim-missing');
  const groupsEl = root.querySelector<HTMLElement>('#anim-groups');
  const facingsEl = root.querySelector<HTMLElement>('#anim-facings');
  const pauseBtn = root.querySelector<HTMLButtonElement>('#anim-pause');
  const replayBtn = root.querySelector<HTMLButtonElement>('#anim-replay');
  const allBtn = root.querySelector<HTMLButtonElement>('#anim-all');
  const hoodTabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-hood]'));
  if (
    !canvas ||
    !guides ||
    !guideCheck ||
    !labelEl ||
    !metaEl ||
    !missingEl ||
    !groupsEl ||
    !facingsEl ||
    !pauseBtn ||
    !replayBtn ||
    !allBtn
  ) {
    return () => undefined;
  }
  const guidesNode = guides;
  const guideCheckbox = guideCheck;
  const labelNode = labelEl;
  const metaNode = metaEl;
  const missingNode = missingEl;
  const groupsNode = groupsEl;
  const facingsNode = facingsEl;
  const pauseButton = pauseBtn;
  const replayButton = replayBtn;
  const allButton = allBtn;

  let hood: HeroHood = 'down';
  let facing: Facing = 'S';
  let activeClip: HeroClip | null = null;
  let queue: string[] = [];
  let queueTimer = 0;
  let returnTimer = 0;
  let disposed = false;

  function advanceQueue(delay: number): void {
    window.clearTimeout(queueTimer);
    queueTimer = window.setTimeout(() => {
      const next = queue.shift();
      if (next && !disposed) {
        startClip(next, { keepQueue: true });
      } else if (!disposed) {
        updateAllButton();
      }
    }, delay);
  }

  function scheduleLoopAdvance(clip: HeroClip): void {
    // Looping clips in a Play all queue run for one full cycle before the next one.
    if (clip.loop && queue.length) {
      advanceQueue(Math.round((clip.frames / clip.fps) * 1000) + 220);
    }
  }

  const animator = new HeroAnimator(canvas, {
    onState: (state) => showState(state),
    onComplete: (clip) => {
      if (queue.length) {
        advanceQueue(240);
        return;
      }
      if (!clip.loop) {
        returnTimer = window.setTimeout(() => {
          if (!disposed && activeClip?.id === clip.id && queue.length === 0) {
            startPreferredClip();
          }
        }, 800);
      }
    },
  });

  function startPreferredClip(): void {
    const finalClip = firstFinalClip(hood, facing);
    if (finalClip && animator.play(finalClip.id)) {
      activeClip = finalClip;
      markActive();
      return;
    }
    const draft = firstDraftClip(hood);
    if (draft && animator.play(draft.id)) {
      activeClip = draft;
      markActive();
      return;
    }
    activeClip = null;
    markActive();
  }

  function showState(state: HeroAnimatorState): void {
    const clip = state.clip;
    if (!clip) {
      labelNode.textContent = 'No animation';
      metaNode.textContent = '';
      return;
    }
    const sheet = HERO_SHEETS[state.sheetId];
    const scale = sheet ? PIXEL_SCALE / (sheet.cell / 32) : PIXEL_SCALE;
    const kind = clip.hood === 'down' ? 'Hood down' : 'Hood up';
    const source = sheet?.draft
      ? 'draft test sheet'
      : state.sheetId.endsWith('-anim')
        ? 'placeholder 4-row sheet'
        : 'pixel sheet';
    labelNode.textContent = clip.label;
    metaNode.textContent = `${kind} · Frame ${state.frame + 1}/${clip.frames} · ${clip.fps} fps · ${clip.loop ? 'loop' : 'plays once'} · ${sheet?.cell ?? 32} px cells ×${scale} (${source})`;
    pauseButton.textContent = state.playing ? 'Pause' : 'Play';
    pauseButton.disabled = !clip;
    replayButton.disabled = !clip;
  }

  function markActive(): void {
    for (const button of groupsNode.querySelectorAll<HTMLButtonElement>('[data-clip]')) {
      button.setAttribute('aria-pressed', String(button.dataset.clip === activeClip?.id));
    }
  }

  function startClip(clipId: string, options: { keepQueue?: boolean } = {}): void {
    const clip = findHeroClip(clipId);
    if (!clip) {
      return;
    }
    if (!options.keepQueue) {
      queue = [];
      window.clearTimeout(queueTimer);
      window.clearTimeout(returnTimer);
    }
    if (!animator.play(clipId)) {
      labelNode.textContent = `${clip.label} is waiting`;
      metaNode.textContent = `Missing ${sheetFile(clip.sheet)} in /assets/hero/.`;
      return;
    }
    activeClip = clip;
    markActive();
    updateAllButton();
    scheduleLoopAdvance(clip);
  }

  function updateAllButton(): void {
    const running = queue.length > 0 || Boolean(activeClip && !activeClip.loop && animator.isPlaying());
    allButton.textContent = running ? 'Stop' : 'Play all';
  }

  function availablePlaylist(): HeroClip[] {
    const finalReady = heroClipsFor(hood, facing).filter((clip) => animator.canPlay(clip));
    if (finalReady.length) {
      return finalReady;
    }
    return draftClipsFor(hood).filter((clip) => animator.hasSheet(clip.sheet));
  }

  function buttonHtml(clip: HeroClip): string {
    const ready = animator.canPlay(clip);
    const waiting = sheetFile(clip.sheet);
    return `
      <button
        type="button"
        class="btn btn-secondary btn-small anim-clip-btn"
        data-clip="${escapeHtml(clip.id)}"
        aria-pressed="false"
        ${ready ? '' : `disabled title="Waiting for ${escapeHtml(waiting)}"`}
      >${escapeHtml(clip.label)}</button>
    `;
  }

  function renderFacings(): void {
    facingsNode.innerHTML = FACINGS.map(
      (item) => `
        <button
          type="button"
          class="btn btn-secondary btn-small anim-clip-btn anim-face-btn"
          data-facing="${item}"
          aria-pressed="${item === facing}"
          title="${escapeHtml(FACING_LABELS[item])}"
        >${escapeHtml(item)}</button>
      `,
    ).join('');
  }

  function renderGroups(): void {
    const finalClips = heroClipsFor(hood, facing);
    const groups: Array<{ title: string; clips: HeroClip[] }> = [
      { title: 'Move', clips: finalClips.filter((clip) => clip.group === 'Move') },
      { title: 'Actions (drawn facing S)', clips: finalClips.filter((clip) => clip.group === 'Action') },
      { title: 'Battle (64 px cells)', clips: finalClips.filter((clip) => clip.group === 'Battle') },
      { title: 'Draft test clips (Navi 32 px pose conversions)', clips: draftClipsFor(hood) },
    ];
    groupsNode.innerHTML = groups
      .map(
        (group) => `
          <div class="anim-group">
            <h3 class="subhead anim-group-title">${escapeHtml(group.title)}</h3>
            <div class="anim-buttons">${group.clips.map(buttonHtml).join('')}</div>
          </div>
        `,
      )
      .join('');
    markActive();
    updateAllButton();
  }

  function renderMissing(): void {
    const expected = finalSheetsFor(hood);
    const readyCount = expected.filter((id) => animator.hasSheet(id)).length;
    const missingFiles = expected
      .filter((id) => !animator.hasSheet(id))
      .map(sheetFile);
    if (!missingFiles.length) {
      missingNode.hidden = true;
      missingNode.textContent = '';
      return;
    }
    missingNode.hidden = false;
    missingNode.innerHTML = `${
      readyCount > 0 ? 'Still waiting for these sheets from Navi' : 'Waiting for animation sheets from Navi'
    }: ${missingFiles.map((file) => `<code>${escapeHtml(file)}</code>`).join(', ')}. Drop the PNGs in <code>public/assets/hero/</code> and reload.`;
  }

  function refreshPanels(): void {
    renderFacings();
    renderGroups();
    renderMissing();
  }

  function setHood(next: HeroHood): void {
    hood = next;
    for (const tab of hoodTabs) {
      tab.setAttribute('aria-pressed', String(tab.dataset.hood === hood));
    }
    renderGroups();
    renderMissing();
    startPreferredClip();
  }

  function setFacing(next: Facing): void {
    if (next === facing) {
      return;
    }
    facing = next;
    renderFacings();
    renderGroups();
    if (activeClip?.group === 'Draft') {
      // Draft clips keep their own labels; leave them playing.
      return;
    }
    const kind = activeClip?.moveKind ?? 'idle';
    const nextClip = findHeroClip(moveClipId(hood, kind, facing));
    if (nextClip && animator.canPlay(nextClip)) {
      startClip(nextClip.id);
    } else {
      startPreferredClip();
    }
  }

  groupsNode.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    const button = target.closest<HTMLButtonElement>('[data-clip]');
    if (!button || button.disabled || !button.dataset.clip) {
      return;
    }
    startClip(button.dataset.clip);
  });

  facingsNode.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    const button = target.closest<HTMLButtonElement>('[data-facing]');
    const next = button?.dataset.facing;
    if (next && (FACINGS as readonly string[]).includes(next)) {
      setFacing(next as Facing);
    }
  });

  for (const tab of hoodTabs) {
    tab.addEventListener('click', () => {
      const next = tab.dataset.hood === 'up' ? 'up' : 'down';
      if (next !== hood) {
        setHood(next);
      }
    });
  }

  guideCheckbox.addEventListener('change', () => {
    guidesNode.hidden = !guideCheckbox.checked;
  });

  pauseButton.addEventListener('click', () => {
    if (!activeClip) {
      return;
    }
    animator.setPaused(animator.isPlaying());
    showState(animator.getState());
    updateAllButton();
  });

  replayButton.addEventListener('click', () => {
    queue = [];
    window.clearTimeout(queueTimer);
    window.clearTimeout(returnTimer);
    if (animator.replay()) {
      showState(animator.getState());
      updateAllButton();
    }
  });

  allButton.addEventListener('click', () => {
    if (queue.length || (activeClip && !activeClip.loop && animator.isPlaying())) {
      startPreferredClip();
      return;
    }
    const ready = availablePlaylist();
    const [first, ...rest] = ready;
    if (!first) {
      return;
    }
    queue = rest.map((clip) => clip.id);
    startClip(first.id, { keepQueue: true });
    updateAllButton();
  });

  refreshPanels();
  startPreferredClip();

  void animator
    .load([...FINAL_SHEET_ORDER, ...PLACEHOLDER_SHEET_ORDER, ...DRAFT_SHEET_ORDER])
    .then(() => {
      if (disposed) {
        return;
      }
      refreshPanels();
      startPreferredClip();
    })
    .catch(() => undefined);

  return () => {
    disposed = true;
    window.clearTimeout(queueTimer);
    window.clearTimeout(returnTimer);
    animator.dispose();
  };
}
