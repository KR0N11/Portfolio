/*
  Every sound is made here from noise and sine waves; there are no audio files.
  Off until the visitor turns it on (offices are quiet). Cicadas loop with a
  real cicada's shape: a long rising "meeen", then stuttered "min-min-min",
  and now and then they all stop for a couple of seconds.
*/
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let cicadaTimer = 0;
let on = false;
const listeners = new Set<() => void>();

function init() {
  if (ctx) return;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

function noise(dur: number) {
  const src = ctx!.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  src.start(ctx!.currentTime, Math.random(), dur + 0.1);
  return src;
}

/** one cicada call: band-passed noise, buzzing at ~40 Hz, swelling and stuttering */
function cicada(at: number, pan: number) {
  const c = ctx!;
  const src = noise(3.4);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 4300 + Math.random() * 700;
  bp.Q.value = 7;
  const buzz = c.createGain();
  const lfo = c.createOscillator();
  lfo.frequency.value = 38 + Math.random() * 6;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 0.5;
  lfo.connect(lfoGain).connect(buzz.gain);
  buzz.gain.value = 0.5;
  const env = c.createGain();
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(0.05, at + 1.2);
  for (let k = 0; k < 6; k++) {
    const t = at + 1.4 + k * 0.28;
    env.gain.setValueAtTime(0.05, t);
    env.gain.linearRampToValueAtTime(0.012, t + 0.16);
  }
  env.gain.linearRampToValueAtTime(0, at + 3.3);
  const p = c.createStereoPanner();
  p.pan.value = pan;
  src.connect(bp).connect(buzz).connect(env).connect(p).connect(master!);
  lfo.start(at);
  lfo.stop(at + 3.4);
}

function cicadaLoop() {
  if (!ctx || !on) return;
  const now = ctx.currentTime;
  // a quiet gap now and then
  if (Math.random() > 0.15) {
    cicada(now + 0.05, -0.6 + Math.random() * 0.5);
    if (Math.random() > 0.4) cicada(now + 0.9 + Math.random(), 0.2 + Math.random() * 0.5);
  }
  cicadaTimer = window.setTimeout(cicadaLoop, 2600 + Math.random() * 1600);
}

export function soundOn() {
  return on;
}
export function subscribeSound(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}

export function setSound(v: boolean) {
  init();
  on = v;
  ctx!.resume();
  master!.gain.cancelScheduledValues(ctx!.currentTime);
  master!.gain.linearRampToValueAtTime(v ? 0.9 : 0, ctx!.currentTime + 0.4);
  clearTimeout(cicadaTimer);
  if (v) cicadaLoop();
  listeners.forEach((f) => f());
}

/** the effects the machine makes */
export function sfx(kind: "press" | "clunk" | "flap" | "pop" | "fizz") {
  if (!ctx || !on) return;
  const c = ctx;
  const t = c.currentTime;
  const out = c.createGain();
  out.connect(master!);
  if (kind === "press") {
    const o = c.createOscillator();
    o.frequency.value = 1800;
    out.gain.setValueAtTime(0.08, t);
    out.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    o.connect(out);
    o.start(t);
    o.stop(t + 0.05);
  }
  if (kind === "clunk") {
    // a can hitting the bottom of the chute: a falling thump and two metal partials
    const o = c.createOscillator();
    o.frequency.setValueAtTime(95, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.09);
    const g = c.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.18);
    for (const f of [420, 1130]) {
      const m = c.createOscillator();
      m.frequency.value = f;
      const mg = c.createGain();
      mg.gain.setValueAtTime(0.06, t);
      mg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      m.connect(mg).connect(out);
      m.start(t);
      m.stop(t + 0.13);
    }
  }
  if (kind === "flap") {
    const n = noise(0.08);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    out.gain.setValueAtTime(0.18, t);
    out.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    n.connect(lp).connect(out);
  }
  if (kind === "pop") {
    const n = noise(0.03);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2000;
    out.gain.setValueAtTime(0.5, t);
    out.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    n.connect(bp).connect(out);
  }
  if (kind === "fizz") {
    const n = noise(0.8);
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 3000;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.09, t + 0.04);
    out.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    n.connect(hp).connect(out);
  }
}
