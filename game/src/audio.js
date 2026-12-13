// Synthesized WebAudio: no assets. Short tactical blips + a soft phase chime.
let ctx = null, muted = false;
export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0, delay = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.1, delay = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}
export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.08),
  move: () => { tone(220, 0.09, 'triangle', 0.05, 80); tone(280, 0.09, 'triangle', 0.05, 60, 0.09); },
  sword: () => { noise(0.12, 0.14); tone(180, 0.14, 'square', 0.06, -90); },
  bow: () => { noise(0.08, 0.07); tone(880, 0.16, 'sine', 0.07, -420); },
  magic: () => { tone(520, 0.3, 'sawtooth', 0.05, 520); noise(0.25, 0.08, 0.05); },
  heal: () => { tone(523, 0.18, 'sine', 0.09); tone(784, 0.24, 'sine', 0.09, 0, 0.12); },
  miss: () => tone(340, 0.14, 'sine', 0.06, -160),
  die: () => { tone(160, 0.4, 'triangle', 0.12, -100); noise(0.3, 0.08); },
  phase: () => { tone(392, 0.16, 'triangle', 0.1); tone(587, 0.22, 'triangle', 0.1, 0, 0.13); },
  enemy: () => { tone(196, 0.2, 'triangle', 0.1); tone(147, 0.28, 'triangle', 0.1, 0, 0.15); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.11, 0, i * 0.14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, 0, i * 0.16)),
  error: () => tone(140, 0.12, 'square', 0.05),
};
