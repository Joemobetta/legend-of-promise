import '../play/play.css';
import { LegendOfPromiseGame } from '../play/main.js';
import type { ScreenContext } from '../ui/context';

/** Mount the fullscreen Legend of Promise playable slice at /play. */
export function renderPlayScreen(root: HTMLElement, _ctx: ScreenContext): () => void {
  const game = new LegendOfPromiseGame(root);
  void game.start();
  return () => {
    game.destroy();
  };
}
