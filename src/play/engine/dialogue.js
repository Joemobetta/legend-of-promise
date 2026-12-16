// Dialogue box with typewriter text, paging and optional choices.
import { FONT, drawText, drawWindow, wrapText } from './gfx.js';

export class Dialogue {
  constructor() {
    this.active = false;
    this.state = 'closed';
    this.speaker = '';
    this.pages = [];
    this.pageIndex = 0;
    this.shown = 0;
    this.choices = null;
    this.choiceIndex = 0;
    this.onDone = null;
  }

  open({ speaker = '', lines = [], choices = null, onDone = null }) {
    this.speaker = speaker;
    this.pages = lines.slice();
    this.pageIndex = 0;
    this.shown = 0;
    this.choices = choices ? choices.slice() : null;
    this.choiceIndex = 0;
    this.onDone = onDone;
    this.active = true;
    if (this.pages.length) this.state = 'text';
    else if (this.choices) this.state = 'choice';
    else this._close(null);
  }

  update(dt, input) {
    if (!this.active) return;
    if (this.state === 'text') {
      const page = this.pages[this.pageIndex] || '';
      if (this.shown < page.length) {
        this.shown = Math.min(page.length, this.shown + dt * 55);
        if (input.pressed('confirm')) this.shown = page.length;
        return;
      }
      if (input.pressed('confirm')) {
        if (this.pageIndex < this.pages.length - 1) {
          this.pageIndex += 1;
          this.shown = 0;
        } else if (this.choices) {
          this.state = 'choice';
        } else {
          this._close(null);
        }
      }
    } else if (this.state === 'choice') {
      const count = this.choices.length;
      if (input.pressed('up')) this.choiceIndex = (this.choiceIndex + count - 1) % count;
      if (input.pressed('down')) this.choiceIndex = (this.choiceIndex + 1) % count;
      if (input.pressed('confirm')) this._close(this.choiceIndex);
    }
  }

  _close(pick) {
    this.active = false;
    this.state = 'closed';
    const done = this.onDone;
    this.onDone = null;
    if (done) done(pick);
  }

  draw(ctx, width = 480, height = 320) {
    if (!this.active) return;
    const w = 456;
    const h = 104;
    const x = (width - w) / 2;
    const y = height - h - 8;
    drawWindow(ctx, x, y, w, h);

    let textTop = y + 15;
    if (this.speaker) {
      drawText(ctx, this.speaker, x + 20, y + 12, { size: 13, color: '#ffe6a3', weight: 'bold' });
      textTop = y + 34;
    }

    const page = this.pages[this.pageIndex] || '';
    const visible = page.slice(0, Math.floor(this.shown));
    const lines = wrapText(ctx, visible, w - 40, `15px ${FONT}`);
    lines.slice(0, 3).forEach((line, i) => {
      drawText(ctx, line, x + 20, textTop + i * 20, { size: 15 });
    });

    if (this.state === 'text' && this.shown >= page.length) {
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(performance.now() / 260));
      ctx.save();
      ctx.globalAlpha = pulse;
      drawText(ctx, '▼', x + w - 30, y + h - 26, { size: 12, color: '#ffe6a3', shadow: false });
      ctx.restore();
    }

    if (this.state === 'choice' && this.choices) {
      const cw = 124;
      const ch = 18 + this.choices.length * 22;
      const cx = x + w - cw - 14;
      const cy = y - ch - 4;
      drawWindow(ctx, cx, cy, cw, ch);
      this.choices.forEach((label, i) => {
        const active = i === this.choiceIndex;
        const ly = cy + 11 + i * 22;
        if (active) drawText(ctx, '▶', cx + 10, ly + 1, { size: 11, color: '#ffe6a3', shadow: false });
        drawText(ctx, label, cx + 26, ly, {
          size: 14,
          color: active ? '#ffe6a3' : '#f4ecd8',
          weight: active ? 'bold' : 'normal',
        });
      });
    }
  }
}
