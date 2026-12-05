/*
  Runs the dot-matrix gate on one canvas. No React here: DotGate.tsx owns the
  canvas and calls into this.

  Each frame:
    1. move the particles (embers, Ring sparks, crows, breath, grit) and paint
       them into a small canvas at art resolution, one art pixel each;
    2. bake the clouds for this moment into a texture (BAKE_FS, mode 0);
    3. draw the dots (SCENE_FS).
  The Ring's shape is baked once (BAKE_FS, mode 1).

  Everything is placed in art pixels. The page says where the art sits on
  screen (`setRect`), which knight frame shows (`frame`), how hard he is
  pulling (`pull`, 0..1) and when light bursts from the rock (`flash`).
*/

import { BAKE_FS, SCENE_FS, VERT } from "./shaders";
import { KNIGHT_FRAMES } from "./frames";

export type DotGateOptions = {
  src: string;
  mask: string;
  knightSheet: string;
  knightMask: string;
  /** where one knight frame sits in the art: x, y, w, h */
  box: [number, number, number, number];
  frames: number;
  /** read every frame: how far into the pull (0..1) and the rock's flash (0..1) */
  state: () => { pull: number; flash: number };
  /** where the sword stands in the rock: light and grit come from here */
  rock: [number, number];
  reduce: boolean;
};

export type DotGate = {
  /** the art's top-left corner and one art pixel's size, in css px */
  setRect: (left: number, top: number, cell: number) => void;
  frame: (i: number) => void;
  nudge: (dx: number) => void;
  /** throw up dust and stone chips from the rock */
  emit: (count: number, power: number) => void;
  destroy: () => void;
};

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; seed: number; kind: "ember" | "cold" | "ring" | "puff" | "dust" | "chip"; size: number; color?: string };

const MOUTH: [number, number] = [353.5, 156.5]; // the visor in frame 0, where the breath leaves
const BLADE: [number, number] = [358, 178];     // where cold sparks leave the blade in frame 0
const CROWS = [
  { a: 0.3, cx: 228, cy: 62, rx: 46, ry: 9, speed: 0.32 },
  { a: 2.9, cx: 236, cy: 70, rx: 34, ry: 7, speed: 0.4 },
  { a: 1.2, cx: 470, cy: 64, rx: 38, ry: 8, speed: -0.3 },
];
// a crow, drawn by hand, three wing positions
const CROW = [
  ["x.........x", ".xx.....xx.", "..xxx.xxx..", "....xxxx...", ".....x....."],
  ["...........", "xxxx...xxxx", "..xxxxxxx..", "....xxxx...", ".....x....."],
  ["...........", "....x.x....", "...xxxxx...", "..xx.xx.xx.", ".x...x...x."],
];
const DUST = ["#9fb8ad", "#c9c2a8", "#7f958c"];
const GRIT = ["#2a3634", "#3c4b48", "#56645f", "#1d2726", "#6d7f7a"];

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Resolves once the art is loaded and the first frame is drawn. Rejects if WebGL2 or a shader fails. */
export async function createDotGate(canvas: HTMLCanvasElement, opts: DotGateOptions): Promise<DotGate> {
  const ctx = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: false });
  if (!ctx) throw new Error("no webgl2");
  const gl: WebGL2RenderingContext = ctx;

  const program = (fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, code);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || "shader");
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
    return p;
  };
  const scene = program(SCENE_FS);
  const bakeProg = program(BAKE_FS);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  for (const p of [scene, bakeProg]) {
    const loc = gl.getAttribLocation(p, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  }

  const [src, mask, sheet, sheetMask] = await Promise.all([opts.src, opts.mask, opts.knightSheet, opts.knightMask].map(loadImage));
  if (sheet.naturalWidth > gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw new Error("sheet too wide");
  const art: [number, number] = [src.naturalWidth, src.naturalHeight];

  const textures: WebGLTexture[] = [];
  const texture = (img: TexImageSource | null, w = 0, h = 0, filter: number = gl.NEAREST) => {
    const t = gl.createTexture()!;
    textures.push(t);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const tSrc = texture(src);
  const tMask = texture(mask, 0, 0, gl.LINEAR);   // exact reads use texelFetch; the cloud guide reads it smoothly
  const tKnight = texture(sheet);
  const tKMask = texture(sheetMask);
  const over = document.createElement("canvas");
  over.width = art[0];
  over.height = art[1];
  const octx = over.getContext("2d")!;
  const tOver = texture(over);
  // two textures the bake pass draws into, one texel per art pixel
  const target = () => {
    const tx = texture(null, art[0], art[1], gl.LINEAR);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tx, fb };
  };
  const tCloud = target();
  const tRing = target();

  const BU = (n: string) => gl.getUniformLocation(bakeProg, n);
  const bake = (mode: number, tgt: { fb: WebGLFramebuffer }, time: number) => {
    gl.useProgram(bakeProg);
    gl.bindFramebuffer(gl.FRAMEBUFFER, tgt.fb);
    gl.viewport(0, 0, art[0], art[1]);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tMask);
    gl.uniform1i(BU("uMask"), 1);
    gl.uniform2f(BU("uArt"), art[0], art[1]);
    gl.uniform1f(BU("uTime"), time);
    gl.uniform1i(BU("uMode"), mode);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  bake(1, tRing, 0);

  const U = (n: string) => gl.getUniformLocation(scene, n);
  gl.useProgram(scene);
  [["uSrc", 0], ["uMask", 1], ["uOver", 2], ["uCloud", 3], ["uRing", 4], ["uKnight", 5], ["uKMask", 6]].forEach(([n, i]) => gl.uniform1i(U(n as string), i as number));
  const units: [number, WebGLTexture][] = [[0, tSrc], [1, tMask], [2, tOver], [3, tCloud.tx], [4, tRing.tx], [5, tKnight], [6, tKMask]];

  const S = { t: opts.reduce ? 20 : 0, frame: 0, nudge: 0, rect: [0, 0, 4] as [number, number, number], breathPh: 0, wasUp: false, lift: 0 };
  const parts: Particle[] = [];
  let emberDebt = 0;
  let ringDebt = 0;
  const crows = CROWS.map((c) => ({ ...c, flap: Math.random() * 4 }));

  const offsets = () => KNIGHT_FRAMES[Math.min(S.frame, KNIGHT_FRAMES.length - 1)];

  function step(dt: number, pull: number) {
    S.t += dt;
    const f = offsets();
    // breathing: about 3.6 s a breath at rest, panting (about 1.1 s) as he pulls
    S.breathPh += dt / (3.6 - 2.5 * pull);
    const sb = Math.sin(S.breathPh * Math.PI * 2);
    S.lift = sb > 0.72 ? 2 : sb > 0.05 ? 1 : 0;
    const up = S.lift > 0;
    if (S.wasUp && !up) {
      // breathing out: a small cold wisp leaves the visor and rises
      const n = 12 + Math.round(6 * pull);
      for (let i = 0; i < n; i++)
        parts.push({ kind: "puff", x: MOUTH[0] + f.head[0] + (Math.random() - 0.5) * 2.5, y: MOUTH[1] + f.head[1] + Math.random() * 1.5, vx: (Math.random() - 0.2) * 1.6, vy: -4 - Math.random() * 3, life: -i * 0.07, max: 1.8 + Math.random() * 0.9, seed: 0.35 + Math.random() * 0.65, size: 1 });
    }
    S.wasUp = up;
    // embers drift up off the ground; as he pulls, cold sparks pour off the blade
    emberDebt += (0.6 + pull * 20) * dt;
    for (; emberDebt >= 1; emberDebt--) {
      const fromBlade = Math.random() < pull * 0.8;
      const x = fromBlade ? BLADE[0] + f.sword[0] + (Math.random() - 0.5) * 4 : 348 + (Math.random() - 0.5) * 640;
      if (!fromBlade && x > 270 && x < 420) continue; // keep the knight clear
      parts.push({ kind: fromBlade ? "cold" : "ember", x, y: (fromBlade ? BLADE[1] + f.sword[1] : 200) - Math.random() * 4, vx: fromBlade ? 0 : (Math.random() - 0.4) * 3, vy: -(4 + Math.random() * 7), life: 0, max: 3 + Math.random() * 4, seed: Math.random() * 9, size: 1 });
    }
    // sparks fall slowly off the Ring's big circle
    ringDebt += (1.2 + pull * 5) * dt;
    for (; ringDebt >= 1; ringDebt--) {
      const a = Math.random() * Math.PI * 2;
      const r = 26.5 * 0.85;
      parts.push({ kind: "ring", x: 349 + Math.cos(a) * r, y: 110 - 32 * 0.85 + Math.sin(a) * r, vx: (Math.random() - 0.5) * 1.5, vy: 2 + Math.random() * 3, life: 0, max: 2 + Math.random() * 2.5, seed: Math.random() * 9, size: 1 });
    }
    for (const p of parts) {
      p.life += dt;
      if (p.life <= 0) continue;
      if (p.kind === "puff") {
        p.vx *= 1 - dt * 0.45;
        p.vy *= 1 - dt * 0.5;
        p.x += p.vx * dt + (Math.random() - 0.5) * dt * 3;
        p.y += p.vy * dt;
      } else if (p.kind === "dust" || p.kind === "chip") {
        // dust hangs in the air, grit drops
        p.vy += (p.kind === "chip" ? 70 : 18) * dt;
        p.vx *= 1 - dt * (p.kind === "chip" ? 0.5 : 2.2);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else {
        p.x += (p.vx + Math.sin(S.t * 1.6 + p.seed) * 2) * dt;
        p.y += p.vy * dt;
      }
    }
    let j = 0;
    for (const p of parts) if (p.life < p.max) parts[j++] = p;
    parts.length = j;
    for (const c of crows) {
      c.a += c.speed * dt;
      c.flap += dt * (5 + Math.sin(c.a * 3));
    }
  }

  function paintOverlay() {
    octx.clearRect(0, 0, art[0], art[1]);
    for (const p of parts) {
      if (p.life <= 0) continue;
      const k = p.life / p.max;
      const x = Math.floor(p.x);
      const y = Math.floor(p.y);
      if (p.kind === "puff") {
        if (k > p.seed) continue; // each pixel of the wisp drops out at its own moment
        octx.fillStyle = k < 0.35 ? "rgba(226,234,238,0.8)" : "rgba(196,208,212,0.65)";
      } else if (p.kind === "dust" || p.kind === "chip") {
        octx.globalAlpha = Math.ceil((1 - k) * 3) / 3;
        octx.fillStyle = p.color!;
        octx.fillRect(x, y, p.size, p.size);
        octx.globalAlpha = 1;
        continue;
      } else {
        const a = Math.min(1, (1 - k) * 1.3);
        octx.fillStyle = p.kind === "cold" ? `rgba(${(170 + 60 * (1 - k)) | 0},225,255,${a})` : `rgba(255,${(150 + 70 * (1 - k)) | 0},${(60 + 60 * (1 - k)) | 0},${a})`;
      }
      octx.fillRect(x, y, 1, 1);
    }
    octx.fillStyle = "rgb(12,20,22)";
    for (const c of crows) {
      const x = Math.round(c.cx + Math.cos(c.a) * c.rx);
      const y = Math.round(c.cy + Math.sin(c.a) * c.ry + Math.sin(c.a * 2.3) * 3);
      const f = Math.floor(c.flap) % 4;
      CROW[f === 3 ? 1 : f].forEach((row, r) => [...row].forEach((ch, q) => ch === "x" && octx.fillRect(x + q - 5, y + r - 2, 1, 1)));
    }
    gl.bindTexture(gl.TEXTURE_2D, tOver);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, over);
  }

  function render() {
    const { pull, flash } = opts.state();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (!opts.reduce) {
      paintOverlay();
      bake(0, tCloud, S.t);
    }
    gl.useProgram(scene);
    gl.viewport(0, 0, w, h);
    for (const [unit, tex] of units) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    }
    const f = offsets();
    gl.uniform2f(U("uRes"), w, h);
    gl.uniform3f(U("uRect"), S.rect[0] * dpr, S.rect[1] * dpr, S.rect[2] * dpr);
    gl.uniform2f(U("uArt"), art[0], art[1]);
    gl.uniform4f(U("uKBox"), ...opts.box);
    gl.uniform1f(U("uTime"), S.t);
    gl.uniform1f(U("uDraw"), pull);
    // he only breathes while kneeling still (frame 0); once he hauls, the sheet's own frames move him
    gl.uniform1f(U("uBreath"), S.frame === 0 && S.nudge === 0 && !opts.reduce ? S.lift : 0);
    gl.uniform1f(U("uFlash"), flash);
    gl.uniform1f(U("uFrame"), S.frame);
    gl.uniform1f(U("uNudge"), S.nudge);
    gl.uniform2f(U("uSword"), f.sword[0], f.sword[1]);
    gl.uniform1f(U("uBladeEnd"), f.bladeEnd - f.sword[1]);
    gl.uniform2f(U("uBurst"), opts.rock[0], opts.rock[1]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // first frame: the cloud texture must exist before the scene reads it
  bake(0, tCloud, S.t);
  if (opts.reduce) paintOverlay();
  render();

  let raf = 0;
  let last = performance.now();
  let alive = true;
  const loop = (now: number) => {
    if (!alive) return;
    // the first rAF timestamp can be earlier than `last`: never step backwards
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    step(dt, opts.state().pull);
    render();
    raf = requestAnimationFrame(loop);
  };
  const start = () => {
    cancelAnimationFrame(raf);
    if (!alive || opts.reduce || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };
  // reduced motion: no loop; draw once whenever something changes
  const redraw = () => {
    if (opts.reduce && alive) requestAnimationFrame(render);
  };
  document.addEventListener("visibilitychange", start);
  window.addEventListener("resize", redraw);
  start();

  return {
    setRect(left, top, cell) {
      S.rect = [left, top, cell];
      redraw();
    },
    frame(i) {
      S.frame = Math.max(0, Math.min(opts.frames - 1, i));
      redraw();
    },
    nudge(dx) {
      S.nudge = dx;
      redraw();
    },
    emit(count, power) {
      if (opts.reduce) return;
      const [ox, oy] = [opts.rock[0], opts.rock[1]];
      for (let i = 0; i < count; i++) {
        const chip = power > 0.6 && Math.random() < 0.55;
        const a = -Math.PI / 2 + (Math.random() - 0.5) * (chip ? 2.2 : 1.6);
        const v = (chip ? 22 : 10 + Math.random() * 14) * (0.5 + power);
        // chips start scattered over the broken rock, not in one clump
        parts.push({
          kind: chip ? "chip" : "dust",
          x: ox + (Math.random() - 0.5) * (chip ? 12 : 5),
          y: oy - Math.random() * (chip ? 4 : 2),
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          life: 0,
          max: chip ? 1.4 : 0.6 + Math.random() * 0.9,
          seed: 0,
          size: chip ? (Math.random() < 0.4 ? 3 : 2) : 1,
          color: chip ? GRIT[i % GRIT.length] : DUST[i % DUST.length],
        });
      }
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", start);
      window.removeEventListener("resize", redraw);
      // free what we made but keep the context: React may mount this canvas again
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(buf);
      gl.deleteProgram(scene);
      gl.deleteProgram(bakeProg);
    },
  };
}

