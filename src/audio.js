// Tiny chiptune sound effects with WebAudio; no audio files needed.
let ctx = null;
let enabled = true;

export function setSound(on) {
  enabled = on;
}

function tone(freq, start, dur, type = "square", vol = 0.06) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + start);
  g.gain.setValueAtTime(vol, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start);
  o.stop(ctx.currentTime + start + dur + 0.02);
}

const SOUNDS = {
  tap: () => tone(660, 0, 0.05, "triangle", 0.05),
  place: () => { tone(880, 0, 0.07); tone(1320, 0.05, 0.08); },
  wrong: () => { tone(220, 0, 0.12, "sawtooth", 0.05); tone(160, 0.1, 0.18, "sawtooth", 0.05); },
  group: () => [988, 1175, 1568].forEach((f, i) => tone(f, i * 0.06, 0.09, "triangle", 0.06)),
  coin: () => { tone(1568, 0, 0.06); tone(2093, 0.06, 0.12); },
  win: () => [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, i * 0.1, 0.16, "square", 0.05)),
  lose: () => [523, 440, 349, 262].forEach((f, i) => tone(f, i * 0.14, 0.2, "triangle", 0.06)),
};

export function play(name) {
  if (!enabled) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    SOUNDS[name]?.();
  } catch {
    /* audio is optional */
  }
}
