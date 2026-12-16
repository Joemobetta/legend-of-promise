// Audio for the playable slice.
// Music: Navi's four seamless loops (title, encampment town, battle, dark world),
// crossfaded when the track changes. Small WebAudio tones play the sound effects.
// Audio only starts after a user gesture so browsers allow it.
let ctx = null;
let master = null;
let settings = { music: true, sound: true };

const MUSIC_TRACKS = {
  title: '/assets/play/music/title.wav',
  town: '/assets/play/music/encampment.wav',
  battle: '/assets/play/music/battle.wav',
  dark: '/assets/play/music/dark.wav',
};
const MUSIC_VOLUME = 0.5;
const FADE_MS = 900;

let unlocked = false;
let wantedTrack = null;
let activeTrack = null;
const players = new Map(); // track -> HTMLAudioElement (reused across fades)
const fades = new Map(); // track -> { from, to, started, stopAfter, timer }

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, when, duration, type = 'triangle', gain = 0.04) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(gain, when + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  osc.connect(g).connect(master);
  osc.start(when);
  osc.stop(when + duration + 0.03);
}

function getPlayer(track) {
  let el = players.get(track);
  if (!el) {
    el = new Audio(MUSIC_TRACKS[track]);
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    players.set(track, el);
  }
  return el;
}

function fadePlayer(track, to, ms, stopAfter) {
  const el = getPlayer(track);
  const prev = fades.get(track);
  const from = prev ? Number(el.volume) : 0;
  if (prev) window.clearInterval(prev.timer);
  const job = { from, to, stopAfter, timer: null };
  const t0 = performance.now();
  job.timer = window.setInterval(() => {
    const k = ms <= 0 ? 1 : Math.min(1, (performance.now() - t0) / ms);
    const eased = k * k * (3 - 2 * k);
    el.volume = Math.max(0, Math.min(1, from + (to - from) * eased));
    if (k >= 1) {
      window.clearInterval(job.timer);
      fades.delete(track);
      if (stopAfter) {
        el.pause();
        try {
          el.currentTime = 0;
        } catch {
          /* ignore */
        }
      }
    }
  }, 33);
  fades.set(track, job);
}

function stopTrack(track, ms = FADE_MS) {
  if (!track || !players.has(track)) return;
  fadePlayer(track, 0, ms, true);
}

function startTrack(track, ms = FADE_MS) {
  if (!track || !unlocked || !settings.music) return;
  const el = getPlayer(track);
  const playPromise = el.play();
  if (playPromise && typeof playPromise.catch === 'function') playPromise.catch(() => {});
  fadePlayer(track, MUSIC_VOLUME, ms, false);
}

function applyWanted() {
  if (activeTrack && activeTrack !== wantedTrack) stopTrack(activeTrack);
  if (wantedTrack && settings.music && unlocked) {
    if (activeTrack !== wantedTrack) {
      const el = getPlayer(wantedTrack);
      try {
        el.currentTime = 0;
      } catch {
        /* ignore */
      }
    }
    startTrack(wantedTrack);
    activeTrack = wantedTrack;
  } else if (!wantedTrack) {
    activeTrack = null;
  }
}

/** Ask for a music track. Same track is a no-op; a new track crossfades. */
export function playMusic(track) {
  if (!MUSIC_TRACKS[track]) return;
  if (track === wantedTrack) return;
  wantedTrack = track;
  if (unlocked) applyWanted();
}

/** Stop the current loop but remember the wanted track so music can resume. */
export function stopMusic(ms = FADE_MS) {
  if (activeTrack) stopTrack(activeTrack, ms);
  activeTrack = null;
}

export function configureAudio(next) {
  const wasMusic = settings.music;
  settings = { ...settings, ...next };
  if (!settings.music) {
    stopMusic(300);
  } else if (!wasMusic) {
    applyWanted();
  }
}

export function unlockAudio() {
  unlocked = true;
  ensureContext();
  if (settings.music && wantedTrack) applyWanted();
}

export function stopAudio() {
  for (const track of players.keys()) stopTrack(track, 0);
  activeTrack = null;
  wantedTrack = null;
  if (ctx) {
    try {
      ctx.close();
    } catch {
      /* ignore */
    }
  }
  ctx = null;
  master = null;
}

export function getMusicDebug() {
  const list = {};
  for (const [track, el] of players.entries())
    list[track] = {
      paused: el.paused,
      time: +el.currentTime.toFixed(2),
      duration: Number.isFinite(el.duration) ? +el.duration.toFixed(1) : null,
      readyState: el.readyState,
      error: el.error ? el.error.code : null,
      volume: +el.volume.toFixed(2),
      src: el.src,
    };
  return { unlocked, wantedTrack, activeTrack, settings: { ...settings }, players: list };
}

export function sfx(name) {
  if (!settings.sound) return;
  const c = ensureContext();
  if (!c) return;
  const now = c.currentTime + 0.01;
  switch (name) {
    case 'confirm':
      tone(660, now, 0.08, 'triangle', 0.05);
      tone(880, now + 0.05, 0.1, 'triangle', 0.04);
      break;
    case 'cancel':
      tone(440, now, 0.09, 'triangle', 0.04);
      tone(330, now + 0.05, 0.11, 'triangle', 0.035);
      break;
    case 'talk':
      tone(520, now, 0.06, 'sine', 0.04);
      break;
    case 'door':
      tone(196, now, 0.16, 'triangle', 0.05);
      tone(262, now + 0.1, 0.16, 'triangle', 0.035);
      break;
    case 'hit':
      tone(150, now, 0.12, 'sawtooth', 0.045);
      tone(90, now + 0.03, 0.14, 'square', 0.025);
      break;
    case 'heal':
      tone(523, now, 0.12, 'sine', 0.04);
      tone(659, now + 0.08, 0.16, 'sine', 0.04);
      break;
    case 'item':
      tone(784, now, 0.08, 'triangle', 0.04);
      tone(1046, now + 0.06, 0.12, 'triangle', 0.04);
      break;
    case 'open':
      tone(392, now, 0.07, 'triangle', 0.035);
      break;
    case 'levelup':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, now + i * 0.09, 0.2, 'triangle', 0.045));
      break;
    default:
      break;
  }
}
