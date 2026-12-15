/** Shared helpers passed to every screen from the router in `main.ts`. */
export interface ScreenContext {
  /** Render the current route again without adding a history entry. */
  refresh(): void;
  /** Open an in-app path and add a history entry. */
  navigate(to: string): void;
}
