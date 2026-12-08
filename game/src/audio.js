// All sound is synthesised with WebAudio: no audio files, nothing to load.
// Sounds stay quiet until the player first interacts, as browsers require.
export function createAudio() {
  return {
    ctx: null,
    enabled: true,
    muted: false,
  };
}

function ensureContext(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return audio.ctx;
  }
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio.ctx = new Ctor();
    return audio.ctx;
  } catch {
    return null;
  }
}

function tone(audio, frequency, duration, type, gainValue, slideTo) {
  if (!audio.enabled || audio.muted) return;
  const ctx = ensureContext(audio);
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  gain.gain.setValueAtTime(gainValue, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function noiseBurst(audio, duration, gainValue, lowpass) {
  if (!audio.enabled || audio.muted) return;
  const ctx = ensureContext(audio);
  if (!ctx) return;
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.value = gainValue;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}

/** A soft thump when a foot meets the ball. */
export function playKick(audio, hard) {
  tone(audio, hard ? 150 : 110, 0.09, 'sine', hard ? 0.5 : 0.3, 55);
  noiseBurst(audio, 0.05, hard ? 0.25 : 0.12, 900);
}

/** A short referee whistle: one blast, or two for full time. */
export function playWhistle(audio, blasts) {
  const ctx = ensureContext(audio);
  if (!ctx || !audio.enabled || audio.muted) return;
  for (let i = 0; i < blasts; i += 1) {
    const start = ctx.currentTime + i * 0.28;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2350, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
    gain.gain.setValueAtTime(0.12, start + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.26);
  }
}

/** The crowd swells after a goal: noise that rises, then settles. */
export function playCheer(audio) {
  noiseBurst(audio, 1.4, 0.5, 1400);
  tone(audio, 523, 0.5, 'triangle', 0.08, 784);
  tone(audio, 659, 0.5, 'triangle', 0.06, 988);
}

/** A quiet click for menu buttons. */
export function playClick(audio) {
  tone(audio, 660, 0.06, 'triangle', 0.12, 880);
}
