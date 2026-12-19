// DOM shell for the playable slice: title screen, HUD, dialogue, panels, toasts.
import {
  ART,
  ITEMS,
  MAPS,
  SPEED_MS,
  TEXT,
  journalFor,
  objectiveFor,
  saveSummaryLine,
  worldCells,
} from './data.js';
import { sfx } from './audio.js';

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function bar(ratio, cls = '') {
  const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
  return `<span class="bar ${cls}"><span class="bar__fill" style="width:${pct}%"></span></span>`;
}

export class GameUI {
  constructor(root, api) {
    this.root = root;
    this.api = api;
    this.isTouch = (() => {
      try {
        return (
          (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
          'ontouchstart' in window ||
          (navigator.maxTouchPoints || 0) > 0
        );
      } catch {
        return false;
      }
    })();
    this.el = document.createElement('div');
    this.el.className = `lop-root${this.isTouch ? ' is-touch' : ''}`;
    this.el.dataset.mode = 'loading';
    this.el.dataset.dialogue = 'false';
    this.panelKind = null;
    this.panelOpts = {};
    this.toastTimer = null;
    this.dlg = {
      active: false,
      pages: [],
      pageIndex: 0,
      typing: false,
      timer: null,
      choices: null,
      mode: 'text',
      choiceIndex: 0,
      resolve: null,
      speaker: '',
    };
    this.onClick = this.onClick.bind(this);
    this.onKey = this.onKey.bind(this);
  }

  mount(hasSave, summary) {
    this.el.innerHTML = `
      <canvas id="lop-canvas" class="lop-canvas" aria-label="Legend of Promise game view"></canvas>
      <div class="lop-vignette" aria-hidden="true"></div>
      <div class="lop-fade" id="lop-fade" aria-hidden="true"></div>

      <div class="lop-hud" id="lop-hud" hidden>
        <div class="lop-hud__top">
          <section class="hud-party" id="hud-party" aria-label="Party status"></section>
          <section class="hud-quest" id="hud-quest" aria-label="Current objective"></section>
        </div>
        <div class="lop-hud__bottom">
          <button type="button" class="lop-prompt" id="lop-prompt" hidden></button>
          <div class="hud-bar-wrap">
            <nav class="hud-bar hud-bar--desktop" aria-label="Game menu">
              <button type="button" class="hud-btn" data-ui="journal">Journal</button>
              <button type="button" class="hud-btn" data-ui="items">Items</button>
              <button type="button" class="hud-btn" data-ui="party">Party</button>
              <button type="button" class="hud-btn" data-ui="map">Map</button>
              <button type="button" class="hud-btn" data-ui="options">Options</button>
            </nav>
            <nav class="hud-bar hud-bar--mobile" aria-label="Game menu">
              <button type="button" class="hud-btn hud-btn--primary" data-ui="talk">Talk</button>
              <button type="button" class="hud-btn" data-ui="items">Items</button>
              <button type="button" class="hud-btn" data-ui="journal">Journal</button>
            </nav>
            <p class="hud-hint hud-hint--desktop">WASD / Arrows &middot; Click to move</p>
            <p class="hud-hint hud-hint--mobile">${this.isTouch ? 'D-pad or tap to move' : 'Tap where to go'}</p>
          </div>
        </div>
      </div>

      <div class="lop-touch" id="lop-touch" role="group" aria-label="Touch controls">
        <div class="dpad" role="group" aria-label="Move">
          <button type="button" class="dpad-btn dpad-btn--up" data-action="up" aria-label="Move up">&#9650;</button>
          <button type="button" class="dpad-btn dpad-btn--left" data-action="left" aria-label="Move left">&#9664;</button>
          <button type="button" class="dpad-btn dpad-btn--right" data-action="right" aria-label="Move right">&#9654;</button>
          <button type="button" class="dpad-btn dpad-btn--down" data-action="down" aria-label="Move down">&#9660;</button>
        </div>
        <button type="button" class="touch-a" data-action="confirm" aria-label="Talk or interact">
          <span class="touch-a__key" aria-hidden="true">A</span>
          <span class="touch-a__label" aria-hidden="true">Act</span>
        </button>
      </div>

      <div class="lop-battle" id="lop-battle" hidden>
        <div class="battle-head" aria-hidden="false">
          <span class="battle-head__round" id="battle-round">ROUND 1</span>
          <span class="battle-timer" id="battle-timer" aria-live="off">0:30</span>
        </div>
        <div class="battle-top">
          <section class="battle-party" id="battle-party" aria-label="Party status"></section>
          <section class="battle-enemy" id="battle-enemy" aria-label="Enemy status"></section>
        </div>
        <div class="battle-result" id="battle-result" hidden></div>
        <div class="battle-bottom" id="battle-bottom">
          <p class="battle-msg" id="battle-msg" role="status"></p>
          <div class="battle-cmds" id="battle-cmds"></div>
        </div>
      </div>

      <div class="lop-dialogue" id="lop-dialogue" hidden>
        <div class="dialogue-box" id="dialogue-box" role="dialog" aria-label="Dialogue">
          <p class="dialogue-speaker" id="dialogue-speaker"></p>
          <p class="dialogue-text" id="dialogue-text"></p>
          <div class="dialogue-choices" id="dialogue-choices" hidden></div>
          <span class="dialogue-more" id="dialogue-more" aria-hidden="true">&#9660;</span>
        </div>
      </div>

      <div class="lop-panel-wrap" id="lop-panel-wrap" hidden>
        <div class="lop-panel" role="dialog" aria-modal="true" aria-labelledby="lop-panel-title">
          <header class="lop-panel__head">
            <h2 id="lop-panel-title"></h2>
            <button type="button" class="panel-close" data-panel-action="close" aria-label="Close">&#10005;</button>
          </header>
          <div class="lop-panel__body" id="lop-panel-body"></div>
        </div>
      </div>

      <div class="lop-title" id="lop-title" hidden>
        <img class="title-art" src="${ART.title}" alt="Dawn over Fallowmere" />
        <div class="title-shade" aria-hidden="true"></div>
        <div class="title-inner">
          <header class="title-head">
            <p class="title-kicker">A StorySeed title</p>
            <h1 class="title-logo"><span>Legend</span> <span class="title-of">of</span> <span>Promise</span></h1>
            <p class="title-sub">${esc(TEXT.subtitle)}</p>
            <p class="title-save" id="title-save"${hasSave ? '' : ' hidden'}>${hasSave ? esc(saveSummaryLine(summary)) : ''}</p>
          </header>
          <nav class="title-menu" aria-label="Title menu">
            <button type="button" class="title-btn title-btn--primary" data-title="continue"${hasSave ? '' : ' hidden'}>CONTINUE</button>
            <button type="button" class="title-btn${hasSave ? '' : ' is-empty'}" data-title="load">LOAD</button>
            <button type="button" class="title-btn${hasSave ? '' : ' title-btn--primary'}" data-title="new">NEW</button>
            <button type="button" class="title-btn title-btn--depths" data-title="depths">LEGENDS DEPTHS</button>
            <button type="button" class="title-btn title-btn--home" data-title="home">HOME BASE</button>
            <button type="button" class="title-btn title-btn--admin" data-title="admin-console">ADMIN CONSOLE</button>
            <button type="button" class="title-btn title-btn--agent" data-title="agent-login">AGENT LOGIN</button>
            <button type="button" class="title-btn" data-title="options">OPTIONS</button>
          </nav>
          <div class="title-foot">
            <a class="title-link" href="/">&larr; Back to home</a>
            <span class="title-note">Playable draft &middot; v0.1</span>
          </div>
        </div>
      </div>

      <div class="lop-toast" id="lop-toast" role="status" hidden></div>
    `;
    this.root.appendChild(this.el);

    this.canvas = this.el.querySelector('#lop-canvas');
    this.fadeEl = this.el.querySelector('#lop-fade');
    this.hudEl = this.el.querySelector('#lop-hud');
    this.partyEl = this.el.querySelector('#hud-party');
    this.questEl = this.el.querySelector('#hud-quest');
    this.promptEl = this.el.querySelector('#lop-prompt');
    this.battleEl = this.el.querySelector('#lop-battle');
    this.battle = {
      root: this.battleEl,
      party: this.el.querySelector('#battle-party'),
      enemy: this.el.querySelector('#battle-enemy'),
      msg: this.el.querySelector('#battle-msg'),
      cmds: this.el.querySelector('#battle-cmds'),
      result: this.el.querySelector('#battle-result'),
      bottom: this.el.querySelector('#battle-bottom'),
      round: this.el.querySelector('#battle-round'),
      timer: this.el.querySelector('#battle-timer'),
    };
    this.dialogueEl = this.el.querySelector('#lop-dialogue');
    this.dialogueBox = this.el.querySelector('#dialogue-box');
    this.dialogueSpeaker = this.el.querySelector('#dialogue-speaker');
    this.dialogueText = this.el.querySelector('#dialogue-text');
    this.dialogueChoices = this.el.querySelector('#dialogue-choices');
    this.dialogueMore = this.el.querySelector('#dialogue-more');
    this.panelWrap = this.el.querySelector('#lop-panel-wrap');
    this.panelTitle = this.el.querySelector('#lop-panel-title');
    this.panelBody = this.el.querySelector('#lop-panel-body');
    this.titleEl = this.el.querySelector('#lop-title');
    this.toastEl = this.el.querySelector('#lop-toast');
    this.touchEl = this.el.querySelector('#lop-touch');

    this.promptHandler = null;
    this.el.addEventListener('click', this.onClick);
    window.addEventListener('keydown', this.onKey);
  }

  destroy() {
    this.el.removeEventListener('click', this.onClick);
    window.removeEventListener('keydown', this.onKey);
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.closeDialogue(null, true);
    this.el.remove();
  }

  // ---------- Modes ----------

  showTitle(hasSave, summary) {
    this.closeDialogue(null, true);
    this.panelWrap.hidden = true;
    this.el.dataset.mode = 'title';
    this.titleEl.hidden = false;
    this.hudEl.hidden = true;
    this.battleEl.hidden = true;
    const loadBtn = this.el.querySelector('[data-title="load"]');
    if (loadBtn) loadBtn.classList.toggle('is-empty', !hasSave);
    const continueBtn = this.el.querySelector('[data-title="continue"]');
    if (continueBtn) continueBtn.hidden = !hasSave;
    const newBtn = this.el.querySelector('[data-title="new"]');
    if (newBtn) newBtn.classList.toggle('title-btn--primary', !hasSave);
    const saveEl = this.el.querySelector('#title-save');
    if (saveEl) {
      saveEl.hidden = !hasSave;
      saveEl.textContent = hasSave ? saveSummaryLine(summary) : '';
    }
  }

  showField() {
    this.el.dataset.mode = 'field';
    this.titleEl.hidden = true;
    this.panelWrap.hidden = true;
    this.battleEl.hidden = true;
    this.hudEl.hidden = false;
  }

  showBattle() {
    this.el.dataset.mode = 'battle';
    this.titleEl.hidden = true;
    this.hudEl.hidden = true;
    this.panelWrap.hidden = true;
    this.battleEl.hidden = false;
    this.battle.result.hidden = true;
    this.battle.bottom.hidden = false;
  }

  hideBattle() {
    this.el.dataset.mode = 'field';
    this.battleEl.hidden = true;
    this.hudEl.hidden = false;
  }

  // ---------- HUD ----------

  updateHud(state) {
    const f = state.flags;
    const heroPortrait = state.hood === 'up' ? ART.heroUp : ART.heroDown;
    this.partyEl.innerHTML = `
      <div class="hud-member">
        <span class="portrait portrait--hero" style="background-image:url('${heroPortrait}')" aria-hidden="true"></span>
        <div class="hud-member__main">
          <div class="hud-member__line"><strong>${esc(state.level >= 1 ? 'Hero' : 'Hero')}</strong><span>Lv ${state.level}</span></div>
          <div class="hud-member__bars">
            <span class="hud-tag">HP</span>${bar(state.hp / state.maxHp, 'bar--hp')}<span class="hud-num">${Math.max(0, Math.ceil(state.hp))}/${state.maxHp}</span>
          </div>
          <div class="hud-member__bars hud-member__bars--pp">
            <span class="hud-tag">PP</span>${bar(state.pp / state.maxPp, 'bar--pp')}<span class="hud-num">${Math.max(0, Math.ceil(state.pp))}/${state.maxPp}</span>
          </div>
        </div>
      </div>
      <div class="hud-member hud-member--ally">
        <span class="portrait portrait--ally" style="background-image:url('${ART.companion}')" aria-hidden="true"></span>
        <div class="hud-member__main">
          <div class="hud-member__line"><strong>${esc(state.companion.name)}</strong><span>Lv ${state.companion.level}</span></div>
          <div class="hud-member__bars">
            <span class="hud-tag">HP</span>${bar(state.companion.hp / state.companion.maxHp, 'bar--hp')}<span class="hud-num">${Math.ceil(state.companion.hp)}/${state.companion.maxHp}</span>
          </div>
        </div>
      </div>
    `;

    const obj = objectiveFor(state);
    const checks = (obj.checklist || [])
      .map((c) => `<li class="${c.done ? 'is-done' : ''}"><span aria-hidden="true">${c.done ? '&#10003;' : '&#9675;'}</span>${esc(c.label)}</li>`)
      .join('');
    this.questEl.innerHTML = `
      <p class="hud-eyebrow">${esc(obj.eyebrow)}</p>
      <p class="hud-quest__title">${esc(obj.title)}</p>
      ${obj.sub ? `<p class="hud-quest__sub">${esc(obj.sub)}</p>` : ''}
      ${checks ? `<ul class="hud-checklist">${checks}</ul>` : ''}
    `;
  }

  setPrompt(text, handler) {
    if (!text) {
      this.promptEl.hidden = true;
      this.promptHandler = null;
      return;
    }
    this.promptEl.hidden = false;
    this.promptEl.innerHTML = `<span class="prompt-key">${this.isTouch ? 'A' : 'E'}</span>${esc(text)}`;
    this.promptHandler = handler || null;
  }

  // ---------- Toast + fade ----------

  toast(text, ms = 2200) {
    this.toastEl.textContent = text;
    this.toastEl.hidden = false;
    this.toastEl.classList.remove('is-show');
    // restart the entry animation
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('is-show');
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.hidden = true;
    }, ms);
  }

  fade(on, ms = 240) {
    return new Promise((resolve) => {
      this.fadeEl.style.transition = `opacity ${ms}ms linear`;
      this.fadeEl.style.opacity = on ? '1' : '0';
      this.fadeEl.style.pointerEvents = on ? 'auto' : 'none';
      window.setTimeout(resolve, ms + 30);
    });
  }

  // ---------- Dialogue ----------

  isDialogueActive() {
    return this.dlg.active;
  }

  openDialogue({ speaker = '', lines = [], choices = null }) {
    return new Promise((resolve) => {
      if (this.dlg.timer) window.clearInterval(this.dlg.timer);
      this.dlg.active = true;
      this.dlg.speaker = speaker;
      this.dlg.pages = Array.isArray(lines) ? lines.slice() : [String(lines)];
      this.dlg.pageIndex = 0;
      this.dlg.choices = choices && choices.length ? choices.slice() : null;
      this.dlg.mode = 'text';
      this.dlg.choiceIndex = 0;
      this.dlg.resolve = resolve;
      this.el.dataset.dialogue = 'true';
      this.dialogueEl.hidden = false;
      this.dialogueSpeaker.textContent = speaker || '';
      this.dialogueSpeaker.hidden = !speaker;
      this.dialogueChoices.hidden = true;
      this.dialogueChoices.innerHTML = '';
      this.dialogueMore.hidden = true;
      this.showDialoguePage();
    });
  }

  showDialoguePage() {
    const page = this.dlg.pages[this.dlg.pageIndex] ?? '';
    this.dlg.mode = 'text';
    this.dlg.typing = page.length > 0;
    this.dlg.shown = 0;
    this.dialogueText.textContent = '';
    this.dialogueChoices.hidden = true;
    this.dialogueMore.hidden = true;
    if (this.dlg.timer) window.clearInterval(this.dlg.timer);
    if (!page.length) {
      this.dlg.typing = false;
      this.dialogueMore.hidden = false;
      return;
    }
    const speed = SPEED_MS[this.api.getSettings().textSpeed] || SPEED_MS.normal;
    this.dlg.timer = window.setInterval(() => {
      if (!this.dlg.active || this.dlg.mode !== 'text') return;
      this.dlg.shown += 1;
      this.dialogueText.textContent = page.slice(0, this.dlg.shown);
      if (this.dlg.shown >= page.length) this.finishTyping();
    }, speed);
  }

  finishTyping() {
    if (this.dlg.timer) {
      window.clearInterval(this.dlg.timer);
      this.dlg.timer = null;
    }
    this.dlg.typing = false;
    const page = this.dlg.pages[this.dlg.pageIndex] ?? '';
    this.dlg.shown = page.length;
    this.dialogueText.textContent = page;
    this.dialogueMore.hidden = false;
  }

  showDialogueChoices() {
    this.dlg.mode = 'choice';
    this.dlg.choiceIndex = 0;
    this.dialogueMore.hidden = true;
    this.dialogueChoices.hidden = false;
    this.dialogueChoices.innerHTML = this.dlg.choices
      .map((label, i) => `<button type="button" class="dialogue-choice${i === 0 ? ' is-selected' : ''}" data-choice="${i}">${esc(label)}</button>`)
      .join('');
  }

  advanceDialogue() {
    const d = this.dlg;
    if (!d.active || d.mode !== 'text') return;
    if (d.typing) {
      this.finishTyping();
      return;
    }
    if (d.pageIndex < d.pages.length - 1) {
      d.pageIndex += 1;
      this.showDialoguePage();
      return;
    }
    if (d.choices && d.choices.length) {
      this.showDialogueChoices();
      return;
    }
    this.closeDialogue(null);
  }

  chooseDialogue(index) {
    const d = this.dlg;
    if (!d.active || d.mode !== 'choice' || !d.choices) return;
    const pick = Math.max(0, Math.min(d.choices.length - 1, index));
    this.closeDialogue(pick);
  }

  dialogueInput(input) {
    const d = this.dlg;
    if (!d.active) return;
    if (d.mode === 'choice') {
      const count = d.choices.length;
      if (input.pressed('up')) {
        d.choiceIndex = (d.choiceIndex + count - 1) % count;
        this.highlightChoice();
      } else if (input.pressed('down')) {
        d.choiceIndex = (d.choiceIndex + 1) % count;
        this.highlightChoice();
      } else if (input.pressed('confirm')) {
        this.chooseDialogue(d.choiceIndex);
      }
      return;
    }
    if (input.pressed('confirm')) this.advanceDialogue();
  }

  highlightChoice() {
    this.dialogueChoices.querySelectorAll('[data-choice]').forEach((btn, i) => {
      btn.classList.toggle('is-selected', i === this.dlg.choiceIndex);
    });
  }

  closeDialogue(result, force = false) {
    const d = this.dlg;
    if (!d.active && !force) return;
    if (d.timer) {
      window.clearInterval(d.timer);
      d.timer = null;
    }
    const resolve = d.resolve;
    d.active = false;
    d.resolve = null;
    d.pages = [];
    d.choices = null;
    d.mode = 'text';
    if (this.dialogueEl) {
      this.dialogueEl.hidden = true;
      this.el.dataset.dialogue = 'false';
    }
    if (resolve) resolve(result ?? null);
  }

  // ---------- Panels ----------

  isPanelOpen() {
    return !this.panelWrap.hidden;
  }

  closePanel() {
    this.panelWrap.hidden = true;
    this.panelKind = null;
    this.panelOpts = {};
  }

  openPanel(kind, opts = {}) {
    this.panelKind = kind;
    this.panelOpts = opts;
    this.refreshPanel();
    this.panelWrap.hidden = false;
    this.panelTitle.focus?.({ preventScroll: true });
  }

  refreshPanel() {
    if (!this.panelKind) return;
    const state = this.api.getState();
    const settings = this.api.getSettings();
    let title = '';
    let body = '';

    if (this.panelKind === 'info') {
      title = this.panelOpts.title || 'Legend of Promise';
      body = `
        <p class="panel-lead">${esc(this.panelOpts.text || '')}</p>
        <div class="panel-actions"><button type="button" class="panel-btn panel-btn--primary" data-panel-action="close">OK</button></div>
      `;
    } else if (this.panelKind === 'journal') {
      title = 'Journal';
      const entries = journalFor(state);
      body = `
        <div class="journal-list">
          ${entries
            .map(
              (entry) => `
            <article class="journal-card ${entry.status === 'Kept' ? 'is-kept' : ''}">
              <div class="journal-card__head"><strong>${esc(entry.title)}</strong><span>${esc(entry.status)}</span></div>
              <p>${esc(entry.text)}</p>
              ${
                entry.checklist
                  ? `<ul class="journal-checks">${entry.checklist
                      .map((c) => `<li class="${c.done ? 'is-done' : ''}"><span aria-hidden="true">${c.done ? '&#10003;' : '&#9675;'}</span>${esc(c.label)}</li>`)
                      .join('')}</ul>`
                  : ''
              }
            </article>`
            )
            .join('')}
        </div>
        <div class="panel-actions panel-actions--wrap">
          <button type="button" class="panel-btn panel-btn--primary" data-panel-action="save">Save journey</button>
          <button type="button" class="panel-btn" data-panel-action="open-options">Options</button>
          ${this.api.isInGame() ? '<button type="button" class="panel-btn" data-panel-action="return-title">Return to title</button>' : ''}
          <button type="button" class="panel-btn" data-panel-action="close">Close</button>
        </div>
      `;
    } else if (this.panelKind === 'items') {
      title = 'Items';
      body = `
        ${
          state.items.length
            ? `<ul class="item-list">${state.items
                .map((entry) => {
                  const def = ITEMS[entry.id] || { name: entry.id, desc: '' };
                  return `<li class="item-row"><span class="item-row__name">${esc(def.name)}</span><span class="item-row__qty">&times;${entry.qty}</span><span class="item-row__desc">${esc(def.desc)}</span></li>`;
                })
                .join('')}</ul>`
            : '<p class="panel-lead">No items yet.</p>'
        }
        <div class="panel-actions"><button type="button" class="panel-btn panel-btn--primary" data-panel-action="close">Close</button></div>
      `;
    } else if (this.panelKind === 'party') {
      title = 'Party';
      const c = state.companion;
      body = `
        <div class="party-grid">
          <article class="party-card">
            <p class="party-card__kicker">Leader</p>
            <h3>Hero</h3>
            <p class="party-card__meta">Lv ${state.level} &middot; Hood ${state.hood === 'up' ? 'up' : 'down'}</p>
            <dl>
              <div><dt>HP</dt><dd>${Math.ceil(state.hp)} / ${state.maxHp}</dd></div>
              <div><dt>PP</dt><dd>${Math.ceil(state.pp)} / ${state.maxPp}</dd></div>
              <div><dt>EXP</dt><dd>${state.exp} / ${state.level * 6}</dd></div>
              <div><dt>ATK</dt><dd>${state.atk}</dd></div>
              <div><dt>DEF</dt><dd>${state.def}</dd></div>
              <div><dt>SPD</dt><dd>${state.spd}</dd></div>
            </dl>
          </article>
          <article class="party-card">
            <p class="party-card__kicker">Companion</p>
            <h3>${esc(c.name)}</h3>
            <p class="party-card__meta">Lv ${c.level} &middot; Travel companion</p>
            <dl>
              <div><dt>HP</dt><dd>${Math.ceil(c.hp)} / ${c.maxHp}</dd></div>
              <div><dt>PP</dt><dd>${Math.ceil(c.pp)} / ${c.maxPp}</dd></div>
              <div><dt>EXP</dt><dd>${c.exp} / ${c.level * 6}</dd></div>
              <div><dt>ATK</dt><dd>${c.atk}</dd></div>
              <div><dt>DEF</dt><dd>${c.def}</dd></div>
              <div><dt>SPD</dt><dd>${c.spd}</dd></div>
            </dl>
          </article>
        </div>
        <div class="panel-actions panel-actions--wrap">
          <button type="button" class="panel-btn" data-panel-action="toggle-hood">Hood: ${state.hood === 'up' ? 'Up' : 'Down'}</button>
          <button type="button" class="panel-btn panel-btn--primary" data-panel-action="close">Close</button>
        </div>
      `;
    } else if (this.panelKind === 'map') {
      const world = worldCells(state);
      const cur = world.tiles.find((t) => t.current);
      const poiIcon = (poi) =>
        ({ dungeon: '\u25c6', village: '\u25cf', evil_boss_castle: '\u265b', boss_mage_portal: '\u2726', starting_village: '\u2302' })[poi.type] || '\u2605';
      const cells = world.tiles
        .map((t) => {
          const cls = [
            'world-cell',
            `b--${t.biomeKey}`,
            t.id.startsWith('D') ? 'is-dark' : '',
            t.discovered ? 'is-discovered' : 'is-fog',
            t.poi ? 'has-poi' : '',
            t.current ? 'is-current' : '',
          ]
            .filter(Boolean)
            .join(' ');
          const label = t.discovered
            ? `${t.id} — ${t.biome}${t.poi ? ' · ' + t.poi.name : ''}`
            : `${t.id} — undiscovered`;
          const inner = t.discovered
            ? `<span class="world-cell__biome">${esc(t.biome.split(' ').map((w) => w.slice(0, 2)).join(''))}</span>${t.poi ? `<span class="world-cell__poi">${poiIcon(t.poi)}</span>` : ''}${t.current ? '<span class="world-cell__you"></span>' : ''}`
            : '';
          const canGo = t.discovered && !t.current;
          return `<button type="button" class="${cls}" ${canGo ? `data-world-tile="${t.id}"` : 'disabled'} title="${esc(label)}" aria-label="${esc(label)}">${inner}</button>`;
        })
        .join('');
      title = 'World Map';
      body = `
        <p class="panel-lead">${world.region === 'dark' ? 'Dark World' : 'Light World'} · tile <strong>${esc(cur ? cur.id : 'L4-7')}</strong> — ${esc(cur ? cur.biome : 'Forest Encampment')}</p>
        <div class="world-grid" role="grid" aria-label="World map, 10 columns by ${Math.max(1, ...world.tiles.map((t) => (Number(t.y) || 0) + 1))} rows">${cells}</div>
        <div class="world-legend"><span><i class="lg-you"></i>You</span><span><i class="lg-poi"></i>Place</span><span><i class="lg-open"></i>Discovered</span><span><i class="lg-fog"></i>Fog</span></div>
        <p class="panel-note">Tap a discovered tile to make camp there.</p>
        <div class="panel-actions"><button type="button" class="panel-btn panel-btn--primary" data-panel-action="close">Close</button></div>
      `;
    } else if (this.panelKind === 'options') {
      title = 'Options';
      const fromTitle = !!this.panelOpts.fromTitle;
      const speed = settings.textSpeed || 'normal';
      const speedBtn = (id, label) =>
        `<button type="button" class="seg-btn${speed === id ? ' is-on' : ''}" data-panel-action="speed" data-value="${id}" aria-pressed="${speed === id}">${label}</button>`;
      body = `
        <div class="options-list">
          <div class="option-row"><span>Music</span><button type="button" class="panel-toggle" data-panel-action="toggle-music" aria-pressed="${!!settings.music}">${settings.music ? 'On' : 'Off'}</button></div>
          <div class="option-row"><span>Sound</span><button type="button" class="panel-toggle" data-panel-action="toggle-sound" aria-pressed="${!!settings.sound}">${settings.sound ? 'On' : 'Off'}</button></div>
          <div class="option-row"><span>Text Speed</span><span class="seg">${speedBtn('slow', 'Slow')}${speedBtn('normal', 'Normal')}${speedBtn('fast', 'Fast')}</span></div>
          <div class="option-row"><span>Screen Shake</span><button type="button" class="panel-toggle" data-panel-action="toggle-shake" aria-pressed="${!!settings.screenShake}">${settings.screenShake ? 'On' : 'Off'}</button></div>
          ${
            fromTitle
              ? ''
              : `<div class="option-row"><span>Hood</span><button type="button" class="panel-toggle" data-panel-action="toggle-hood" aria-pressed="${state.hood === 'up'}">${state.hood === 'up' ? 'Up' : 'Down'}</button></div>`
          }
          <div class="option-row option-row--stack">
            <button type="button" class="panel-btn panel-btn--wide" data-panel-action="controls" aria-expanded="false">Controls</button>
            <div class="controls-note" id="controls-note" hidden>
              <p><strong>Field:</strong> WASD or arrow keys to walk. Click or tap the ground to move. Click or tap a person, door or sparkle &mdash; or press E / Space / Enter &mdash; to interact.</p>
              <p><strong>Dialogue:</strong> click, tap or press E / Space / Enter to continue. Use up/down and confirm for choices.</p>
              <p><strong>Battle:</strong> pick commands with the buttons, or with the keyboard. Enter confirms and Esc goes back.</p>
            </div>
          </div>
        </div>
        <div class="panel-actions panel-actions--wrap">
          ${fromTitle ? '' : '<button type="button" class="panel-btn panel-btn--primary" data-panel-action="save">Save journey</button>'}
          ${fromTitle ? '' : '<button type="button" class="panel-btn" data-panel-action="return-title">Return to title</button>'}
          <button type="button" class="panel-btn${fromTitle ? ' panel-btn--primary' : ''}" data-panel-action="close">Back</button>
        </div>
      `;
    }

    this.panelTitle.textContent = title;
    this.panelTitle.tabIndex = -1;
    this.panelBody.innerHTML = body;
  }

  // ---------- Events ----------

  onKey(event) {
    if (event.key === 'Escape' && !this.panelWrap.hidden) {
      event.preventDefault();
      sfx('cancel');
      this.closePanel();
      return;
    }
    if (this.dlg.active && this.dlg.mode === 'choice' && (event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === 'Enter')) {
      // Keyboard choice handling is polled from the scene loop; stop page scroll here.
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') event.preventDefault();
    }
  }

  onClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const titleBtn = target.closest('[data-title]');
    if (titleBtn) {
      const action = titleBtn.getAttribute('data-title');
      this.api.userGesture?.();
      sfx('confirm');
      if (action === 'new') this.api.newGame();
      else if (action === 'depths') this.api.openDepths?.();
      else if (action === 'home') this.api.openHomeBase?.();
      else if (action === 'admin-console') this.api.openProgram?.('admin');
      else if (action === 'agent-login') this.api.openProgram?.('agent');
      else if (action === 'continue' || action === 'load') {
        if (this.api.hasSave()) this.api.loadGame();
        else this.openPanel('info', { title: 'LOAD', text: TEXT.loadEmpty });
      } else if (action === 'options') this.openPanel('options', { fromTitle: true });
      return;
    }

    const choiceBtn = target.closest('[data-choice]');
    if (choiceBtn) {
      sfx('confirm');
      this.chooseDialogue(Number(choiceBtn.getAttribute('data-choice')));
      return;
    }
    if (target.closest('#dialogue-box')) {
      sfx('talk');
      this.advanceDialogue();
      return;
    }

    const tileBtn = target.closest('[data-world-tile]');
    if (tileBtn) {
      const id = tileBtn.getAttribute('data-world-tile');
      sfx('confirm');
      this.api.fastTravel?.(id);
      return;
    }

    const panelBtn = target.closest('[data-panel-action]');
    if (panelBtn) {
      const action = panelBtn.getAttribute('data-panel-action');
      this.handlePanelAction(action, panelBtn);
      return;
    }

    const uiBtn = target.closest('[data-ui]');
    if (uiBtn) {
      const action = uiBtn.getAttribute('data-ui');
      if (action === 'talk') this.api.talk();
      else if (action === 'items') this.openPanel('items');
      else if (action === 'journal') this.openPanel('journal');
      else if (action === 'party') this.openPanel('party');
      else if (action === 'map') this.openPanel('map');
      else if (action === 'options') this.openPanel('options');
      return;
    }

    if (target.closest('#lop-prompt')) {
      if (this.promptHandler) this.promptHandler();
      return;
    }

    if (target === this.panelWrap) {
      sfx('cancel');
      this.closePanel();
    }
  }

  handlePanelAction(action, btn) {
    const state = this.api.getState();
    const settings = this.api.getSettings();
    if (action === 'close') {
      sfx('cancel');
      this.closePanel();
    } else if (action === 'toggle-music') {
      sfx('confirm');
      this.api.updateSettings({ music: !settings.music });
      this.refreshPanel();
    } else if (action === 'toggle-sound') {
      this.api.updateSettings({ sound: !settings.sound });
      sfx('confirm');
      this.refreshPanel();
    } else if (action === 'toggle-shake') {
      sfx('confirm');
      this.api.updateSettings({ screenShake: !settings.screenShake });
      this.refreshPanel();
    } else if (action === 'speed') {
      sfx('confirm');
      this.api.updateSettings({ textSpeed: btn.getAttribute('data-value') || 'normal' });
      this.refreshPanel();
    } else if (action === 'toggle-hood') {
      sfx('confirm');
      this.api.setHood(state.hood === 'up' ? 'down' : 'up');
      this.refreshPanel();
    } else if (action === 'controls') {
      sfx('open');
      const note = this.panelBody.querySelector('#controls-note');
      if (note) {
        note.hidden = !note.hidden;
        btn.setAttribute('aria-expanded', String(!note.hidden));
      }
    } else if (action === 'save') {
      const ok = this.api.saveNow();
      sfx(ok ? 'confirm' : 'cancel');
      this.toast(ok ? 'Journey saved.' : 'Could not save in this browser.');
    } else if (action === 'open-options') {
      sfx('confirm');
      this.openPanel('options');
    } else if (action === 'return-title') {
      sfx('confirm');
      this.closePanel();
      this.api.returnToTitle();
    }
  }
}
