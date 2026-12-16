import { drawText } from './gfx.js';

// Cursor list with wrap-around and scrolling for long lists.
export class ListMenu {
  constructor(labels, { visible = 4 } = {}) {
    this.labels = labels;
    this.index = 0;
    this.top = 0;
    this.visible = visible;
  }

  update(input) {
    if (!this.labels.length) return -1;
    if (input.pressed('up')) this.move(-1);
    else if (input.pressed('down')) this.move(1);
    if (input.pressed('confirm')) return this.index;
    return -1;
  }

  move(delta) {
    const count = this.labels.length;
    this.index = (this.index + delta + count) % count;
    if (this.index < this.top) this.top = this.index;
    if (this.index >= this.top + this.visible) this.top = this.index - this.visible + 1;
  }

  draw(ctx, x, y, options = {}) {
    const { lineHeight = 15, size = 14, color = '#f4ecd8', active = '#ffe6a3' } = options;
    const end = Math.min(this.labels.length, this.top + this.visible);
    for (let i = this.top; i < end; i++) {
      const activeItem = i === this.index;
      const lineY = y + (i - this.top) * lineHeight;
      if (activeItem) {
        drawText(ctx, '▶', x - 15, lineY + 1, { size: size - 3, color: active, shadow: false });
      }
      drawText(ctx, this.labels[i], x, lineY, {
        size,
        color: activeItem ? active : color,
        weight: activeItem ? 'bold' : 'normal',
      });
    }
  }
}
