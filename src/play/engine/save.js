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

// DRAFT Hour 10 (F67): full record with savedAt for the title Continue summary.
export function loadSaveRecord() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1 || !data.state) return null;
    return { state: data.state, savedAt: Number(data.savedAt) || 0 };
  } catch {
    return null;
  }
}

export function loadGame() {
  const record = loadSaveRecord();
  return record ? record.state : null;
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
