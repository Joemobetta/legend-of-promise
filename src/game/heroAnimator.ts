import {
  HERO_SHEETS,
  PIXEL_SCALE,
  findHeroClip,
  resolveClipPlacement,
  type HeroClip,
} from './heroAnimations';

export interface HeroAnimatorState {
  clip: HeroClip | null;
  /** Sheet actually drawn for this state (clip sheet or placeholder fallback). */
  sheetId: string;
  frame: number;
  playing: boolean;
}

export interface HeroAnimatorCallbacks {
  onState?: (state: HeroAnimatorState) => void;
  onComplete?: (clip: HeroClip) => void;
}

/** Canvas backing size in pixels: 32 px cell at 8x nearest-neighbor. */
export const CANVAS_SIZE = 32 * PIXEL_SCALE;

const HERO_ASSET_BASE = '/assets/hero/';

/**
 * GBA-style sprite animator for the Legend of Promise hero.
 *
 * It draws one cell per frame with nearest-neighbor scaling only (no smoothing),
 * at an integer pixel scale: 32 px field cells at 8x, 64 px battle cells at 4x.
 * A missing sheet is listed in `missing` and skipped, so the preview still
 * loads while Navi's pixel-authored sheets are on the way.
 */
export class HeroAnimator {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly callbacks: HeroAnimatorCallbacks;
  private clip: HeroClip | null = null;
  private frame = 0;
  private elapsed = 0;
  private playing = false;
  private rafId = 0;
  private lastTime = 0;
  private disposed = false;

  /** Expected file names for sheets that failed to load. */
  missing: string[] = [];

  constructor(canvas: HTMLCanvasElement, callbacks: HeroAnimatorCallbacks = {}) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas is not available.');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.lastTime = performance.now();
    this.loop = this.loop.bind(this);
    this.rafId = requestAnimationFrame(this.loop);
  }

  hasSheet(sheetId: string): boolean {
    return this.images.has(sheetId);
  }

  /** True when the clip can play from its own sheet or a loaded fallback. */
  canPlay(clip: HeroClip): boolean {
    return this.images.has(this.resolveSheetId(clip));
  }

  private resolveSheetId(clip: HeroClip): string {
    return resolveClipPlacement(clip, (sheetId) => this.images.has(sheetId)).sheet;
  }

  /** Load hero sheets from the manifest, or only the ids given. */
  async load(sheetIds: Iterable<string> = Object.keys(HERO_SHEETS)): Promise<string[]> {
    const missing: string[] = [];
    await Promise.all(
      Array.from(sheetIds).map(async (id) => {
        const sheet = HERO_SHEETS[id];
        if (!sheet) {
          return;
        }
        const image = await this.loadImage(`${HERO_ASSET_BASE}${sheet.file}`);
        if (image) {
          this.images.set(id, image);
        } else if (!missing.includes(sheet.file)) {
          missing.push(sheet.file);
        }
      }),
    );
    this.missing = missing;
    return missing;
  }

  private loadImage(src: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => {
        void image
          .decode()
          .catch(() => undefined)
          .then(() => resolve(image));
      };
      image.onerror = () => resolve(null);
      image.src = src;
    });
  }

  play(clipId: string): boolean {
    const clip = findHeroClip(clipId);
    if (!clip || !this.canPlay(clip)) {
      return false;
    }
    this.clip = clip;
    this.frame = 0;
    this.elapsed = 0;
    this.playing = true;
    this.lastTime = performance.now();
    this.draw();
    this.emit();
    return true;
  }

  replay(): boolean {
    if (!this.clip) {
      return false;
    }
    this.frame = 0;
    this.elapsed = 0;
    this.playing = true;
    this.lastTime = performance.now();
    this.draw();
    this.emit();
    return true;
  }

  /** Stop or resume frame advance while keeping the current frame. */
  setPaused(paused: boolean): void {
    if (paused === !this.playing) {
      return;
    }
    this.playing = !paused;
    this.lastTime = performance.now();
    this.emit();
  }

  isPlaying(): boolean {
    return this.playing;
  }

  getState(): HeroAnimatorState {
    return {
      clip: this.clip,
      sheetId: this.clip ? this.resolveSheetId(this.clip) : '',
      frame: this.frame,
      playing: this.playing,
    };
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
  }

  private emit(): void {
    this.callbacks.onState?.(this.getState());
  }

  private loop(now: number): void {
    if (this.disposed) {
      return;
    }
    const clip = this.clip;
    const delta = Math.min(now - this.lastTime, 250);
    this.lastTime = now;
    if (clip && this.playing) {
      this.elapsed += delta;
      const frameMs = 1000 / clip.fps;
      let advanced = false;
      while (this.elapsed >= frameMs && this.playing) {
        this.elapsed -= frameMs;
        advanced = true;
        if (this.frame + 1 < clip.frames) {
          this.frame += 1;
        } else if (clip.loop) {
          this.frame = 0;
        } else {
          this.frame = clip.frames - 1;
          this.playing = false;
          this.emit();
          this.callbacks.onComplete?.(clip);
          break;
        }
      }
      if (advanced) {
        this.draw();
        if (this.playing) {
          this.emit();
        }
      }
    }
    this.rafId = requestAnimationFrame(this.loop);
  }

  private draw(): void {
    const ctx = this.ctx;
    const size = this.canvas.width;
    ctx.clearRect(0, 0, size, size);
    const clip = this.clip;
    if (!clip) {
      return;
    }
    const placement = resolveClipPlacement(clip, (sheetId) => this.images.has(sheetId));
    const sheet = HERO_SHEETS[placement.sheet];
    const image = this.images.get(placement.sheet);
    if (!sheet || !image) {
      return;
    }

    let column = this.frame;
    let row = placement.row ?? 0;
    if (placement.cells) {
      const cell = placement.cells[this.frame];
      if (!cell) {
        return;
      }
      column = cell.col;
      row = cell.row;
    }

    // Integer nearest-neighbor scaling only: 32 px field at 8x, 64 px battle at 4x.
    ctx.imageSmoothingEnabled = false;
    const sx = column * sheet.cell;
    const sy = row * sheet.cell;
    if (placement.flip) {
      ctx.save();
      ctx.translate(size, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(image, sx, sy, sheet.cell, sheet.cell, 0, 0, size, size);
      ctx.restore();
    } else {
      ctx.drawImage(image, sx, sy, sheet.cell, sheet.cell, 0, 0, size, size);
    }
  }
}
