// Tiny WebAudio layer for the playable slice. Music is a soft pentatonic loop.
// Audio only starts after a user gesture so browsers allow it.
let ctx = null;
let master = null;
let musicTimer = null;
let musicStep = 0;
let settings = { music: true, sound: true };

const MUSIC_NOTES = [293.66, 349.23, 392.0, 440.0, 523.25, 440.0, 392.0, 349.23];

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

function scheduleMusic() {
  if (!ctx || !settings.music) return;
  const now = ctx.currentTime + 0.05;
  const freq = MUSIC_NOTES[musicStep % MUSIC_NOTES.length];
  tone(freq, now, 0.42, 'sine', 0.025);
  tone(freq / 2, now, 0.55, 'triangle', 0.018);
  if (musicStep % 4 === 0) tone(freq * 0.75, now, 0.85, 'sine', 0.014);
  musicStep += 1;
}

export function configureAudio(next) {
  settings = { ...settings, ...next };
  if (!settings.music) stopMusic();
  else if (ctx) startMusic();
}

export function unlockAudio() {
  ensureContext();
  if (settings.music) startMusic();
}

export function startMusic() {
  if (!ctx || musicTimer || !settings.music) return;
  musicTimer = window.setInterval(scheduleMusic, 520);
  scheduleMusic();
}

export function stopMusic() {
  if (musicTimer) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}

export function stopAudio() {
  stopMusic();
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
