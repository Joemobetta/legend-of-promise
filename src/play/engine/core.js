// Engine core: fixed low-resolution canvas, scene stack of one, delta-time loop.
export class Engine {
  constructor({ canvas, input, width = 480, height = 320 }) {
    this.canvas = canvas;
    this.input = input;
    this.width = width;
    this.height = height;
    this.ctx = canvas.getContext('2d');
    canvas.width = width;
    canvas.height = height;
    this.ctx.imageSmoothingEnabled = false;
    this.scene = null;
    this.time = 0;
    this.state = null;
    this._last = 0;
    this._running = false;
    this._frame = this._frame.bind(this);
  }

  setScene(scene) {
    if (this.scene && this.scene.exit) this.scene.exit(this);
    this.scene = scene;
    if (scene && scene.enter) scene.enter(this);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._last = performance.now();
    requestAnimationFrame(this._frame);
  }

  stop() {
    this._running = false;
  }

  _frame(now) {
    if (!this._running) return;
    const dt = Math.min((now - this._last) / 1000, 0.05);
    this._last = now;
    this.time += dt;
    const scene = this.scene;
    if (scene) {
      if (scene.update) scene.update(dt, this);
      if (scene.draw) {
        this.ctx.imageSmoothingEnabled = false;
        scene.draw(this.ctx, this);
      }
    }
    this.input.endFrame();
    requestAnimationFrame(this._frame);
  }
}
