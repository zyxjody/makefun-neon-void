// All sound is synthesized with Web Audio: short oscillators + noise
// bursts, no audio files, no network. M toggles mute; the module is a
// no-op until the first user gesture creates the AudioContext.
export function createAudio() {
  return { ctx: null, muted: false, master: null };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.35;
    audio.master.connect(audio.ctx.destination);
  } catch {
    return null;
  }
  return audio.ctx;
}

export function unlockAudio(audio) {
  const ctx = ensure(audio);
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.35;
  return audio.muted;
}

function tone(audio, freqA, freqB, dur, type, vol) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx || !audio.master) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqA, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(audio, dur, vol, lowpass) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx || !audio.master) return;
  const t0 = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  src.start(t0);
}

export const sfx = {
  shoot(audio) { tone(audio, 880, 320, 0.07, 'square', 0.05); },
  boom(audio) { noise(audio, 0.28, 0.3, 900); tone(audio, 160, 40, 0.25, 'sawtooth', 0.18); },
  bigBoom(audio) { noise(audio, 0.5, 0.4, 600); tone(audio, 120, 28, 0.45, 'sawtooth', 0.25); },
  pickup(audio) { tone(audio, 660, 990, 0.12, 'sine', 0.2); tone(audio, 990, 1320, 0.12, 'sine', 0.12); },
  waveClear(audio) {
    tone(audio, 523, 523, 0.12, 'triangle', 0.2);
    setTimeout(() => tone(audio, 659, 659, 0.12, 'triangle', 0.2), 110);
    setTimeout(() => tone(audio, 784, 784, 0.2, 'triangle', 0.2), 220);
  },
  nova(audio) { noise(audio, 0.6, 0.35, 2400); tone(audio, 220, 880, 0.5, 'sine', 0.25); },
  hurt(audio) { tone(audio, 220, 60, 0.3, 'sawtooth', 0.25); noise(audio, 0.2, 0.25, 500); },
  gameOver(audio) {
    tone(audio, 392, 392, 0.2, 'triangle', 0.2);
    setTimeout(() => tone(audio, 311, 311, 0.2, 'triangle', 0.2), 180);
    setTimeout(() => tone(audio, 233, 180, 0.45, 'triangle', 0.2), 360);
  },
};
