/*
  pingdrop, model PD-2006. 1830 x 1000 x 700 mm, front facing +z, base at y 0.
  Built from boxes; everything printed on it (stripes, the operator sticker,
  the wordmark, the price tags) is drawn on canvases. The sample cans are real
  geometry so they can be picked, lifted and dropped.
*/
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ITEMS, type Container, type Item } from "./items";
import { drawLabel, roundFace } from "./labels";
import { P } from "./palette";
import { flat, RAMP, toon } from "./toon";

/* window and rows, in metres */
export const WIN = { x0: -0.46, x1: 0.3, y0: 1.0, y1: 1.56 };
export const COL_W = (WIN.x1 - WIN.x0) / 8;
const ROW_SHELF = [1.35, 1.08];
const STRIP_H = 0.06;
const FRONT = 0.35;
const FACE = 0.27;

export const colX = (col: number) => WIN.x0 + COL_W * (col + 0.5);

/* container profiles: [radius, y] from the bottom up, in metres */
const PROFILES: Record<Container, { h: number; r: number; pts: [number, number][]; cap?: string }> = {
  tall: { h: 0.168, r: 0.033, pts: [[0, 0], [0.029, 0], [0.033, 0.008], [0.033, 0.152], [0.027, 0.166], [0.026, 0.168], [0, 0.168]] },
  slim: { h: 0.133, r: 0.0265, pts: [[0, 0], [0.023, 0], [0.0265, 0.006], [0.0265, 0.122], [0.022, 0.132], [0.021, 0.133], [0, 0.133]] },
  coffee: { h: 0.104, r: 0.0265, pts: [[0, 0], [0.024, 0], [0.0265, 0.005], [0.0265, 0.096], [0.023, 0.103], [0.022, 0.104], [0, 0.104]] },
  short: { h: 0.122, r: 0.033, pts: [[0, 0], [0.029, 0], [0.033, 0.008], [0.033, 0.108], [0.027, 0.12], [0.026, 0.122], [0, 0.122]] },
  pet: { h: 0.2, r: 0.032, pts: [[0, 0], [0.026, 0], [0.032, 0.012], [0.032, 0.13], [0.03, 0.15], [0.016, 0.178], [0.013, 0.182], [0.013, 0.2], [0, 0.2]], cap: P.chrome },
  glass: { h: 0.19, r: 0.03, pts: [[0, 0], [0.027, 0], [0.03, 0.01], [0.03, 0.11], [0.022, 0.14], [0.012, 0.165], [0.012, 0.19], [0, 0.19]], cap: P.chromeDark },
  brick: { h: 0.11, r: 0.03, pts: [] },
};
/* where the label sits on the profile, as a share of height */
const LABEL_BAND: Record<Container, [number, number]> = {
  tall: [0.05, 0.9], slim: [0.05, 0.9], coffee: [0.05, 0.92], short: [0.06, 0.88],
  pet: [0.08, 0.62], glass: [0.08, 0.55], brick: [0, 1],
};

/** a lathe whose v runs bottom to top, with the label front at u = 0.5 */
function containerGeometry(kind: Container) {
  const prof = PROFILES[kind];
  if (kind === "brick") {
    const g = new THREE.BoxGeometry(0.052, prof.h, 0.04);
    g.translate(0, prof.h / 2, 0);
    return g;
  }
  const pts = prof.pts.map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 56, Math.PI, Math.PI * 2);
  // replace v with the label band: everything outside the band samples the rim colour row
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  const [b0, b1] = LABEL_BAND[kind];
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / prof.h;
    uv.setY(i, THREE.MathUtils.clamp((t - b0) / (b1 - b0), 0.002, 0.998) * 0.94 + 0.03);
  }
  g.computeVertexNormals();
  return g;
}

export type Sample = { item: Item; mesh: THREE.Mesh; home: THREE.Vector3; button: THREE.Mesh; lamp: THREE.Mesh };

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function txt(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = "left", weight = 800) {
  c.font = `${weight} ${size}px ${roundFace()}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(s, x, y);
}

/** the lower front: stripes, the pickup opening, the operator sticker, rust at the splash line */
function lowerTexture() {
  // 1 px = 1 mm; covers x -500..500, y 60..1000
  return canvasTexture(1000, 940, (c) => {
    c.fillStyle = P.body;
    c.fillRect(0, 0, 1000, 940);
    // the livery: a broad sky-blue band with a thin one under it
    c.fillStyle = P.band;
    c.fillRect(0, 262, 1000, 46);
    c.fillRect(0, 318, 1000, 6);
    // pickup opening: 120..330 mm from the floor, canvas y = 1000 - mm
    c.fillStyle = P.chromeMid;
    c.beginPath();
    c.roundRect(186, 656, 628, 238, 22);
    c.fill();
    c.fillStyle = "#8D93B8";
    c.beginPath();
    c.roundRect(200, 670, 600, 210, 16);
    c.fill();
    // the flap: a smoked panel hung from the top lip, its own shadow under the lip
    c.fillStyle = "#6E7499";
    c.fillRect(214, 682, 572, 22);
    // the hinge: a steel rod along the top of the flap
    c.fillStyle = P.chromeMid;
    c.fillRect(214, 704, 572, 8);
    c.fillStyle = "#A9AFD0";
    c.fillRect(214, 712, 572, 3);
    c.fillStyle = "#7A80A8";
    c.fillRect(214, 852, 572, 14);
    txt(c, "とりだしぐち", 500, 642, 26, P.plinth, "center");
    // operator sticker: white laminated plate
    c.save();
    c.translate(60, 100);
    c.rotate(-0.012);
    c.fillStyle = "#FAFAF6";
    c.fillRect(0, 0, 430, 196);
    c.strokeStyle = P.cold;
    c.lineWidth = 5;
    c.strokeRect(10, 10, 410, 176);
    txt(c, "Operator / 管理者", 28, 60, 31, P.cold);
    txt(c, "Ping Chun Lui", 28, 116, 40, "#283A5B");
    txt(c, "tap for contact & about", 28, 162, 26, P.plinth, "left", 700);
    c.restore();
    // the kick plate: boot scuffs and grey road dust along the bottom
    c.fillStyle = "rgba(120,124,128,0.22)";
    c.fillRect(0, 900, 1000, 40);
    c.fillStyle = "rgba(90,94,100,0.28)";
    for (const [sx, sw] of [[120, 70], [330, 40], [520, 110], [760, 55]]) c.fillRect(sx, 906 + (sx % 7), sw, 4 + (sx % 3));
    // the coin sticker every machine has, sun-faded, one corner lifting
    c.save();
    c.translate(650, 140);
    c.rotate(0.02);
    c.fillStyle = "#FAF6E8";
    c.fillRect(0, 0, 200, 92);
    c.strokeStyle = P.hot;
    c.lineWidth = 4;
    c.strokeRect(6, 6, 188, 80);
    txt(c, "500円玉", 100, 44, 30, P.hot, "center");
    txt(c, "つかえます", 100, 76, 22, "#283A5B", "center", 700);
    c.fillStyle = "#DCD6C2";
    c.beginPath();
    c.moveTo(200, 70);
    c.lineTo(200, 92);
    c.lineTo(178, 92);
    c.fill();
    c.restore();
    // rust along the splash line and round the bottom corners
    const rust = (x: number, y: number, r: number, a: number) => {
      c.fillStyle = `rgba(184,113,74,${a})`;
      c.beginPath();
      c.ellipse(x, y, r, r * 0.6, 0, 0, Math.PI * 2);
      c.fill();
    };
    // rust creeps up from the bottom edge, thickest at the two corners where
    // rain sits: a ragged band of fine specks, not dots
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 520; i++) {
      const corner = rnd() < 0.5 ? 0 : 1000;
      const spread = rnd() < 0.7 ? 120 : 1000;
      const x = corner === 0 ? rnd() * spread : 1000 - rnd() * spread;
      const near = 1 - Math.min(1, Math.abs(x - corner) / 260);
      const y = 1000 - Math.pow(rnd(), 1.6) * (18 + 70 * near);
      rust(x, y, 1.2 + rnd() * 2.8 * (0.4 + near), 0.18 + rnd() * 0.35 * (0.3 + near));
    }
    weather(c, 1000, 940, 11);
  });
}

/** the header: wordmark with the i's dot falling, model plate, katakana */
function headerTexture() {
  return canvasTexture(1000, 270, (c) => {
    c.fillStyle = P.header;
    c.fillRect(0, 0, 1000, 270);
    // three summers of sun: the left end has gone a little cream
    const fade = c.createLinearGradient(0, 0, 420, 0);
    fade.addColorStop(0, "rgba(240,232,205,0.55)");
    fade.addColorStop(1, "rgba(240,232,205,0)");
    c.fillStyle = fade;
    c.fillRect(0, 0, 420, 270);
    c.fillStyle = P.cold;
    c.fillRect(0, 232, 1000, 10);
    // "pingdrop" with the dot of the i sitting low, mid-fall
    c.font = `800 132px ${roundFace()}`;
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    const word = "pıngdrop";
    const w = c.measureText(word).width;
    const x0 = 56;
    c.lineJoin = "round";
    // flat print, one colour, as a factory would screen it
    c.fillStyle = "#3557C8";
    c.fillText(word, x0, 180);
    // the i's dot is a little can, tipping as it drops into the word
    const pw = c.measureText("p").width;
    const iw = c.measureText("ı").width;
    c.save();
    c.translate(x0 + pw + iw / 2 + 4, 64);
    c.rotate(0.38);
    c.strokeStyle = "#FFFFFF";
    c.lineWidth = 8;
    c.beginPath();
    c.roundRect(-13, -19, 26, 38, 3);
    c.stroke();
    c.fillStyle = P.hot;
    c.fill();
    c.fillStyle = "#FFFFFF";
    c.fillRect(-13, -5, 26, 8);
    c.restore();
    txt(c, "ピンドロップ", x0 + w + 28, 112, 34, P.cold);
    txt(c, "PD-2006", x0 + w + 28, 168, 28, P.plinth, "left", 700);
  });
}

/** the strip under a row: one tag per column, blue cold or red hot, stack instead of yen */
function stripTexture(row: number) {
  return canvasTexture(1520, 120, (c) => {
    c.fillStyle = "#EEF3F2";
    c.fillRect(0, 0, 1520, 120);
    ITEMS.filter((i) => i.row === row).forEach((it) => {
      const x = it.col * 190;
      c.fillStyle = it.hot ? P.hot : P.cold;
      c.fillRect(x + 12, 4, 166, 36);
      txt(c, it.hot ? "あったか〜い" : "つめた〜い", x + 95, 31, 22, "#fff", "center");
      // the price slot, above the button so the button never covers it
      c.fillStyle = "#283A5B";
      c.fillRect(x + 36, 44, 118, 30);
      txt(c, it.tag, x + 95, 68, 23, "#ffb347", "center", 800);
    });
  });
}

/** the coin column: bill slot with a flat green lamp, coin slot, return lever plate */
function columnTexture() {
  return canvasTexture(200, 560, (c) => {
    c.fillStyle = P.body;
    c.fillRect(0, 0, 200, 560);
    c.fillStyle = P.chromeMid;
    c.fillRect(30, 40, 140, 90);
    c.fillStyle = "#3B4A66";
    c.fillRect(44, 70, 112, 12);
    c.fillStyle = "#7BE08A";
    c.fillRect(44, 96, 22, 12);
    txt(c, "1000", 140, 110, 20, "#2d3a44", "right", 700);
    c.fillStyle = P.chromeMid;
    c.beginPath();
    c.roundRect(60, 190, 80, 110, 12);
    c.fill();
    c.fillStyle = "#2d3a44";
    c.fillRect(95, 210, 10, 60);
    txt(c, "10 50 100 500", 100, 330, 16, P.plinth, "center", 700);
    c.fillStyle = "#283A5B";
    c.fillRect(34, 380, 132, 46);
    txt(c, "– – –", 100, 412, 26, "#ffb347", "center");
  });
}

/** the side: two sparrows on a wire, チュンチュン */
function sideTexture() {
  return canvasTexture(700, 1830, (c) => {
    c.fillStyle = P.body;
    c.fillRect(0, 0, 700, 1830);
    // the side livery: sky blue rising from the floor in one long wave,
    // a thinner wave above it, white sky with the sparrows' wire on top
    // straight factory bands, like the front: one broad, one thin above it
    c.fillStyle = P.band;
    c.fillRect(0, 1000, 700, 830);
    c.fillRect(0, 950, 700, 22);
    // sun has bleached the top of the blue a little
    c.fillStyle = "rgba(255,255,255,0.12)";
    c.fillRect(0, 1000, 700, 120);
    c.fillStyle = "#FFFFFF";
    txt(c, "つめた〜い", 350, 1300, 92, "#FFFFFF", "center");
    txt(c, "COLD DRINKS", 350, 1400, 54, "#DDEEFB", "center", 700);
    c.strokeStyle = "#5C6A7A";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(0, 520);
    c.quadraticCurveTo(350, 600, 700, 520);
    c.stroke();
    const bird = (x: number, y: number, flip: number) => {
      c.save();
      c.translate(x, y);
      c.scale(flip, 1);
      c.fillStyle = "#B58E64";
      c.beginPath();
      c.ellipse(0, -40, 46, 36, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(30, -78, 26, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#F4ECD8";
      c.beginPath();
      c.ellipse(6, -26, 30, 20, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#283A5B";
      c.beginPath();
      c.arc(40, -82, 5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#F28C38";
      c.beginPath();
      c.moveTo(54, -78);
      c.lineTo(70, -72);
      c.lineTo(54, -68);
      c.fill();
      c.fillStyle = "#8A6A4E";
      c.beginPath();
      c.moveTo(-40, -44);
      c.lineTo(-90, -20);
      c.lineTo(-40, -24);
      c.fill();
      c.restore();
    };
    bird(260, 560, 1);
    bird(450, 566, -1);
    txt(c, "チュンチュン", 350, 720, 54, P.cold, "center");
    // a laminated notice, its corner curling
    c.fillStyle = "#FAFAF6";
    c.fillRect(120, 900, 300, 200);
    c.fillStyle = "#d8d4c8";
    c.beginPath();
    c.moveTo(420, 1100);
    c.lineTo(380, 1100);
    c.lineTo(420, 1060);
    c.fill();
    c.fillStyle = "#283A5B";
    for (let i = 0; i < 5; i++) c.fillRect(150, 940 + i * 30, 240 - (i % 2) * 60, 10);
    weather(c, 700, 1830, 3);
    // the bin sticker everyone ignores, gone pale in the sun
    c.save();
    c.translate(430, 1560);
    c.rotate(-0.04);
    c.fillStyle = "#EEF2E6";
    c.fillRect(0, 0, 210, 120);
    txt(c, "空きかんは", 105, 48, 30, "#3E7A4A", "center");
    txt(c, "くずかごへ", 105, 92, 30, "#3E7A4A", "center");
    c.restore();
  });
}

/**
  Twenty summers outdoors, drawn big enough to read from the road: grey rain
  streaks hanging from the top edge, a scraped patch where bikes lean, and
  rust climbing from the foot. Only shapes a painter would actually put in.
*/
function weather(c: CanvasRenderingContext2D, w: number, h: number, seedStart: number) {
  let seed = seedStart;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // a few streaks, bunched where water runs off a lip, each its own length,
  // wide where it starts and thinning as it runs down
  const starts = [w * (0.1 + rnd() * 0.1), w * (0.14 + rnd() * 0.12), w * (0.7 + rnd() * 0.15), w * (0.78 + rnd() * 0.1)];
  for (const x of starts) {
    const len = 40 + rnd() * 130;
    // thin and dark, wandering a little, broken where the water dripped off
    const wid = x === starts[2] ? 9 : 3 + rnd() * 3;
    let y = 0, cx = x;
    while (y < len) {
      const seg = 14 + rnd() * 40;
      const a = 0.26 * (1 - y / len);
      c.fillStyle = `rgba(92,82,70,${a.toFixed(3)})`;
      c.fillRect(cx - wid / 2, y, wid * (0.7 + rnd() * 0.5), seg);
      y += seg + (rnd() < 0.3 ? 6 + rnd() * 18 : 0);
      cx += (rnd() - 0.5) * 3;
    }
  }
  // scraped paint at handlebar height
  c.fillStyle = "rgba(236,236,228,0.85)";
  c.beginPath();
  const sx = w * 0.18, sy = h * 0.63;
  c.moveTo(sx, sy);
  c.lineTo(sx + 70, sy - 8);
  c.lineTo(sx + 96, sy + 6);
  c.lineTo(sx + 40, sy + 16);
  c.fill();
  // rust: a ragged warm band at the foot, heaviest at the corners
  for (let x = 0; x < w; x += 6) {
    const corner = Math.max(0, 1 - Math.min(x, w - x) / (w * 0.3));
    const hgt = 8 + corner * 60 * (0.5 + rnd());
    c.fillStyle = `rgba(150,92,60,${0.25 + corner * 0.35})`;
    c.fillRect(x, h - hgt, 6, hgt);
  }
}

/** the light panel behind the cans: flat bright, two tube bands, a dead moth, dust */
function panelTexture() {
  return canvasTexture(760, 560, (c) => {
    c.fillStyle = P.panel;
    c.fillRect(0, 0, 760, 560);
    c.fillStyle = "#EAF2EE";
    c.fillRect(0, 200, 760, 70);
    // one tube has died behind the last two columns
    c.fillStyle = "#D5DED9";
    c.fillRect(570, 0, 190, 200);
    c.fillStyle = "rgba(120,110,100,0.5)";
    for (let i = 0; i < 26; i++) c.fillRect((i * 97) % 760, 530 + ((i * 13) % 24), 3, 3);
    c.fillStyle = "rgba(90,80,70,0.55)";
    c.beginPath();
    c.ellipse(612, 538, 16, 8, 0.3, 0, Math.PI * 2);
    c.ellipse(600, 532, 10, 12, -0.4, 0, Math.PI * 2);
    c.fill();
  });
}

export type Machine = {
  group: THREE.Group;
  samples: Sample[];
  flap: THREE.Object3D;
  sticker: THREE.Mesh;
  panel: THREE.MeshBasicMaterial;
};

export function machine(): Machine {
  const g = new THREE.Group();
  g.name = "pingdrop";

  const shell = new THREE.Mesh(new RoundedBoxGeometry(1.0, 1.77, 0.64, 4, 0.04), toon(P.body));
  shell.position.set(0, 0.06 + 0.885, -0.03);
  g.add(shell);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.06, 0.58), toon(P.plinth));
  plinth.position.set(0, 0.03, -0.04);
  g.add(plinth);

  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const frontDepth = FRONT - FACE;
  const fz = FACE + frontDepth / 2;

  // printed lower panel
  const lower = new THREE.MeshToonMaterial({ map: lowerTexture(), gradientMap: toon(P.body).gradientMap });
  box(1.0, 0.94, frontDepth, 0, 0.06 + 0.47, fz, [toon(P.body), toon(P.body), toon(P.body), toon(P.body), lower, toon(P.body)] as unknown as THREE.Material);

  // header, sticking out 2 cm
  const head = new THREE.MeshToonMaterial({ map: headerTexture(), gradientMap: toon(P.body).gradientMap });
  // lit from inside after dark (see engine): how strongly
  head.userData.lit = 0.9;
  const header = box(1.0, 0.27, frontDepth + 0.02, 0, 1.56 + 0.135, fz + 0.01, [toon(P.header), toon(P.header), toon(P.header), toon(P.header), head, toon(P.header)] as unknown as THREE.Material);

  // coin column and the thin left edge
  const colm = new THREE.MeshToonMaterial({ map: columnTexture(), gradientMap: toon(P.body).gradientMap });
  box(0.2, 0.56, frontDepth, 0.4, 1.28, fz, [toon(P.body), toon(P.body), toon(P.body), toon(P.body), colm, toon(P.body)] as unknown as THREE.Material);
  box(0.04, 0.56, frontDepth, -0.48, 1.28, fz, toon(P.body));

  // chrome frame round the window
  const chrome = toon(P.chrome);
  const t = 0.014;
  box(WIN.x1 - WIN.x0 + t * 2, t, 0.012, (WIN.x0 + WIN.x1) / 2, WIN.y1 - t / 2, FRONT, chrome);
  box(WIN.x1 - WIN.x0 + t * 2, t, 0.012, (WIN.x0 + WIN.x1) / 2, WIN.y0 + t / 2, FRONT, chrome);
  box(t, WIN.y1 - WIN.y0, 0.012, WIN.x0 - t / 2 + t, (WIN.y0 + WIN.y1) / 2, FRONT, chrome);
  box(t, WIN.y1 - WIN.y0, 0.012, WIN.x1 + t / 2 - t, (WIN.y0 + WIN.y1) / 2, FRONT, chrome);

  // light panel: flat and brighter than anything round it, no halo
  const panel = flat("#ffffff", { map: panelTexture() });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(WIN.x1 - WIN.x0, WIN.y1 - WIN.y0), panel);
  // just in front of the shell's front face (z 0.29), behind the cans
  back.position.set((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, 0.293);
  g.add(back);

  // two rows: a shelf, the samples, the tag strip and its buttons
  const samples: Sample[] = [];
  const lampOff = toon("#E8F4F8");
  ROW_SHELF.forEach((shelfY, row) => {
    box(WIN.x1 - WIN.x0, 0.006, 0.07, (WIN.x0 + WIN.x1) / 2, shelfY, FACE + 0.035, toon(P.chromeMid));
    const strip = new THREE.MeshToonMaterial({ map: stripTexture(row), gradientMap: toon(P.body).gradientMap });
    strip.userData.lit = 0.9;
    box(WIN.x1 - WIN.x0, STRIP_H, 0.03, (WIN.x0 + WIN.x1) / 2, shelfY - STRIP_H / 2, FACE + 0.06, [chrome, chrome, chrome, chrome, strip, chrome] as unknown as THREE.Material);
    ITEMS.filter((i) => i.row === row).forEach((it) => {
      const sunny = it.col < 3;
      const label = drawLabel(it);
      if (sunny) {
        // three summers of afternoon sun on the left columns
        const c = label.getContext("2d")!;
        c.fillStyle = "rgba(237,231,218,0.35)";
        c.fillRect(0, 0, label.width, label.height);
      }
      const tex = new THREE.CanvasTexture(label);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const prof = PROFILES[it.container];
      const canMat = new THREE.MeshToonMaterial({ map: tex, gradientMap: RAMP });
      canMat.userData.lit = 0.95;
      const mats: THREE.Material[] = [canMat];
      const mesh = new THREE.Mesh(containerGeometry(it.container), mats[0]);
      const home = new THREE.Vector3(colX(it.col), shelfY + 0.003, FACE + 0.04);
      mesh.position.copy(home);
      if (it.slug === "loom") mesh.rotation.y = 0.26; // one sample turned in its slot
      mesh.userData.slug = it.slug;
      if (!prof.cap && it.container !== "brick") {
        // the rolled rim on top of a can
        const rim = new THREE.Mesh(new THREE.TorusGeometry(prof.r * 0.8, 0.0022, 6, 40), toon(P.chrome));
        rim.rotation.x = Math.PI / 2;
        rim.position.y = prof.h - 0.001;
        mesh.add(rim);
      }
      if (prof.cap) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.018, 16), toon(prof.cap));
        cap.position.y = prof.h - 0.009;
        mesh.add(cap);
      }
      g.add(mesh);
      const button = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.018, 0.012, 2, 0.006), toon("#FAFAF6"));
      button.position.set(colX(it.col), shelfY - STRIP_H + 0.012, FACE + 0.08);
      button.userData.slug = it.slug;
      g.add(button);
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.006), lampOff);
      lamp.position.set(0, 0, 0.0065);
      button.add(lamp);
      samples.push({ item: it, mesh, home, button, lamp });
    });
  });

  // glass: almost nothing, one streak
  const glassTex = canvasTexture(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = "rgba(255,255,255,0.22)";
    c.beginPath();
    c.moveTo(170, 0);
    c.lineTo(196, 0);
    c.lineTo(92, 256);
    c.lineTo(66, 256);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.14)";
    c.beginPath();
    c.moveTo(206, 0);
    c.lineTo(214, 0);
    c.lineTo(110, 256);
    c.lineTo(102, 256);
    c.fill();
  });
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(WIN.x1 - WIN.x0, WIN.y1 - WIN.y0),
    new THREE.MeshBasicMaterial({ map: glassTex, transparent: true, depthWrite: false }),
  );
  glass.position.set((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, FRONT + 0.003);
  glass.raycast = () => {};
  g.add(glass);

  // the pickup flap, hinged at its top edge
  const hinge = new THREE.Object3D();
  hinge.position.set(0, 0.33, FRONT + 0.004);
  const flapMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.2), new THREE.MeshToonMaterial({ color: P.smoke, gradientMap: toon(P.body).gradientMap, transparent: true, opacity: 0.92 }));
  flapMesh.position.y = -0.105;
  hinge.add(flapMesh);
  g.add(hinge);

  // change cup, rusted at the lip, and the return lever
  const cup = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.06, 0.06, 2, 0.01), toon(P.chromeMid));
  cup.position.set(0.4, 0.78, FRONT + 0.02);
  g.add(cup);
  const cupRust = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.008, 0.062), toon(P.rust));
  cupRust.position.set(0.4, 0.81, FRONT + 0.021);
  g.add(cupRust);
  const lever = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.08, 0.025, 2, 0.008), toon(P.chrome));
  lever.position.set(0.44, 1.4, FRONT + 0.012);
  g.add(lever);

  // the side panels
  const side = new THREE.MeshToonMaterial({ map: sideTexture(), gradientMap: toon(P.body).gradientMap });
  for (const sx of [-1, 1]) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.72), side);
    s.position.set(sx * 0.5005, 0.06 + 0.86, -0.03);
    s.rotation.y = (sx * Math.PI) / 2;
    g.add(s);
  }

  // the operator sticker, as a pick target (contact and about)
  const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.2), new THREE.MeshBasicMaterial({ visible: false }));
  sticker.position.set(-0.5 + 0.06 + 0.215, 1.0 - 0.1 - 0.098, FRONT + 0.002);
  sticker.userData.slug = "operator";
  g.add(sticker);

  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m.material instanceof THREE.MeshBasicMaterial)) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return { group: g, samples, flap: hinge, sticker, panel };
}
