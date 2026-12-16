// Save data in localStorage. The state object must be plain JSON.
// Adapted from the Solara engine to use Legend of Promise's own save key.
const KEY = 'legend-of-promise.save.v1';

export function saveGame(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, savedAt: Date.now(), state }));
    return true;
  } catch {
    /* storage can be blocked; play continues without saving */
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1 || !data.state) return null;
    return data.state;
  } catch {
    return null;
  }
}

export function hasSave() {
  return !!loadGame();
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
