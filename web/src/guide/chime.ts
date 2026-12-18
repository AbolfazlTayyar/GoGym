// The two rising notes a guide bubble arrives with, made in the browser so there is no file to load.
let audio: AudioContext | undefined;

// Phones only allow sound that a touch has unlocked, so every tap does, ahead of the next hint.
function unlock() {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state !== "running") void audio.resume();
}
document.addEventListener("touchend", unlock, true);
document.addEventListener("click", unlock, true);

const mutedKey = "gogym.guideMuted";

export function isMuted() {
  try {
    return localStorage.getItem(mutedKey) === "1";
  } catch {
    return false;
  }
}

export function setMuted(muted: boolean) {
  try {
    if (muted) localStorage.setItem(mutedKey, "1");
    else localStorage.removeItem(mutedKey);
  } catch {
    // The choice lasts only until the next visit.
  }
}

const volume = 0.3;
const attack = 0.01;
const silence = 0.0001;

function note(ctx: AudioContext, delay: number, frequency: number, length: number) {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(silence, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + attack);
  gain.gain.exponentialRampToValueAtTime(silence, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length);
}

export function chime() {
  // Silent until the first tap: a queued note would play late, out of nowhere.
  if (audio?.state !== "running" || isMuted()) return;
  note(audio, 0, 784, 0.35);
  note(audio, 0.12, 1175, 0.5);
}
