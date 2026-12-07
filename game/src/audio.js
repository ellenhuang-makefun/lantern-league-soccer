// Tiny generated sound kit: whistle, kicks and a crowd swell. No audio files.
let ctx = null;
let muted = false;
export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }
function ensure() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, seconds, type, gain, slideTo) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + seconds);
  amp.gain.setValueAtTime(gain, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + seconds);
  osc.connect(amp).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + seconds);
}
export function kickSound(power = 0.5) { tone(120 + power * 60, 0.12, 'sine', 0.18, 55); }
export function whistleSound(long = false) {
  tone(2350, long ? 0.65 : 0.28, 'square', 0.045, 2250);
  if (long) setTimeout(() => tone(2350, 0.5, 'square', 0.04, 2200), 720);
}
export function postSound() { tone(880, 0.35, 'triangle', 0.12, 660); }
export function crowdSound() {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const seconds = 1.8;
  const buffer = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const amp = ac.createGain();
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  amp.gain.setValueAtTime(0.001, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.22, ac.currentTime + 0.18);
  amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
  source.connect(filter).connect(amp).connect(ac.destination);
  source.start();
}
