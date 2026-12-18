// Keyboard + touch input with edge-triggered actions and a direction stack.
// Adapted from Solara: adds dispose() so the SPA can unmount cleanly.
const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Enter: 'confirm',
  KeyZ: 'confirm',
  Space: 'confirm',
  KeyE: 'confirm',
  Escape: 'cancel',
  KeyX: 'cancel',
  Backspace: 'cancel',
};

const DIRECTIONS = new Set(['up', 'down', 'left', 'right']);
const BLOCK_DEFAULT = new Set(['up', 'down', 'left', 'right', 'confirm']);

export class Input {
  constructor(target = window) {
    this.down = new Set();
    this.pressedSet = new Set();
    this.dirStack = [];

    // Never steal keys from text fields (Depths lobby name entry, chat, forms).
    const isTyping = (event) => {
      const t = event.target;
      if (!t || !t.tagName) return false;
      const tag = t.tagName.toUpperCase();
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!t.isContentEditable;
    };
    // DRAFT pass 14 (Hour 6, F46): Enter and Space belong to a focused button, link or custom control.
    // Without this the global confirm key called preventDefault and no button could be used by keyboard.
    const isControl = (event) => {
      const t = event.target;
      if (!t || !t.tagName) return false;
      const tag = t.tagName.toUpperCase();
      if (tag === 'BUTTON' || tag === 'A') return true;
      return !!(t.closest && t.closest('button, a, [role="button"]'));
    };

    this._onKeyDown = (event) => {
      if (isTyping(event)) return;
      if (isControl(event) && (event.code === 'Enter' || event.code === 'Space')) return;
      const action = KEYMAP[event.code];
      if (!action) return;
      if (BLOCK_DEFAULT.has(action)) event.preventDefault();
      if (event.repeat) return;
      this._press(action);
    };
    this._onKeyUp = (event) => {
      if (isTyping(event)) return;
      const action = KEYMAP[event.code];
      if (action) this._release(action);
    };
    this._onBlur = () => {
      this.down.clear();
      this.dirStack.length = 0;
    };

    target.addEventListener('keydown', this._onKeyDown);
    target.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.down.clear();
    this.pressedSet.clear();
    this.dirStack.length = 0;
  }

  bindTouch(root) {
    if (!root) return;
    root.querySelectorAll('[data-action]').forEach((el) => {
      const action = el.dataset.action;
      const press = (event) => {
        event.preventDefault();
        if (el.setPointerCapture && event.pointerId !== undefined) {
          try {
            el.setPointerCapture(event.pointerId);
          } catch {
            /* ignore */
          }
        }
        el.classList.add('active');
        this._press(action);
      };
      const release = (event) => {
        event.preventDefault();
        el.classList.remove('active');
        this._release(action);
      };
      el.addEventListener('pointerdown', press);
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('lostpointercapture', release);
      el.addEventListener('contextmenu', (event) => event.preventDefault());
    });
  }

  _press(action) {
    this.pressedSet.add(action);
    if (!this.down.has(action)) {
      this.down.add(action);
      if (DIRECTIONS.has(action)) this.dirStack.push(action);
    }
  }

  _release(action) {
    this.down.delete(action);
    this.dirStack = this.dirStack.filter((dir) => dir !== action);
  }

  pressed(action) {
    return this.pressedSet.has(action);
  }

  held(action) {
    return this.down.has(action);
  }

  heldDirection() {
    for (let i = this.dirStack.length - 1; i >= 0; i--) {
      if (this.down.has(this.dirStack[i])) return this.dirStack[i];
    }
    return null;
  }

  heldDirections() {
    return this.dirStack.filter((dir) => this.down.has(dir));
  }

  endFrame() {
    this.pressedSet.clear();
  }
}
