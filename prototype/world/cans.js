/* The outside of all sixteen cans: the painting (themes/cans/*.webp), then its name set INTO the picture, or the employer's own logo.
   Units: half a turn of the can is 600 wide, 600 tall from lid to foot; the shoulder is the top 98; x = 300 faces you and about 135..465 reads well.
   Does not hold project text beyond the name, and never redraws a logo. */
const BC = '"Barlow Condensed"', DG = '"Dela Gothic One"', RD = '"M PLUS Rounded 1c"', SIDE = 1348, U = SIDE / 600;
const rnd = (i) => { const a = Math.sin((i + 1) * 91.7) * 9631.7; return a - Math.floor(a); };
// one word, every letter fitted to its own box: x y = left end of the foot line, w = whole width, h = letter height (h2 at the far end), rot, lean, deep = [dx, dy, colour] block side
function word(c, s, o) {
  const pad = 60, cv = Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE }), q = cv.getContext("2d"), font = `${o.weight || 700} 200px ${o.face || BC}`; q.font = font;
  const L = [...s].map((ch) => { const m = q.measureText(ch); return { ch, l: m.actualBoundingBoxLeft, w: m.actualBoundingBoxRight + m.actualBoundingBoxLeft, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent }; }), cap = q.measureText(o.cap || "H").actualBoundingBoxAscent, gap = 200 * (o.gap ?? .045);
  const grow = (o.h2 || o.h) / o.h, sum = L.reduce((a, g, i) => a + (g.w + gap) * (1 + (grow - 1) * i / Math.max(1, L.length - 1)), -gap), kx = o.w / sum;
  const pass = (dx, dy, col) => { q.save(); q.setTransform(U, 0, 0, U, (o.x + dx) * U, (o.y + dy) * U); q.rotate(o.rot || 0); q.transform(1, 0, o.lean || 0, 1, 0, 0); q.fillStyle = col; let x = 0; L.forEach((g, i) => { const f = 1 + (grow - 1) * i / Math.max(1, L.length - 1), ky = o.h * f / cap, j = o.jump ? (rnd(i + s.length) - .5) * o.jump : 0; q.save(); q.translate(x, j); q.scale(kx * f, ky); q.font = font; q.fillText(g.ch, g.l, 0); q.restore(); x += (g.w + gap) * f * kx; }); q.restore(); };
  if (o.deep) { const [dx, dy, col] = o.deep, n = Math.ceil(Math.hypot(dx, dy) * 1.2); for (let i = n; i > 0; i--) pass(dx * i / n, dy * i / n, col); }
  if (o.edge) { for (let i = 0; i < 20; i++) pass(Math.cos(i / 20 * 6.283) * o.edge[0], Math.sin(i / 20 * 6.283) * o.edge[0], o.edge[1]); }
  const top = Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE }), hold = q.getImageData(0, 0, SIDE, SIDE); q.clearRect(0, 0, SIDE, SIDE); pass(0, 0, o.col);
  // the brush: a few broad strokes inside the letters, and dry gaps along them
  q.globalCompositeOperation = "source-atop"; q.setTransform(U, 0, 0, U, 0, 0); q.translate(o.x, o.y); q.rotate(o.rot || 0); for (let i = 0; i < 26; i++) { q.globalAlpha = .03 + rnd(i) * .05; q.fillStyle = i % 2 ? "#fff7e0" : "#131a30"; const y = -o.h * 1.4 + rnd(i + 40) * o.h * 1.6; q.beginPath(); q.moveTo(-20, y); q.lineTo(o.w + 20, y + (rnd(i + 9) - .5) * 26); q.lineTo(o.w + 20, y + 5 + rnd(i + 70) * 15); q.lineTo(-20, y + 4 + rnd(i + 5) * 12); q.fill(); } q.globalAlpha = 1;
  if (o.dry !== 0) { q.globalCompositeOperation = "destination-out"; for (let i = 0; i < 22; i++) { q.globalAlpha = .28; const x = rnd(i + 200) * o.w, y = -rnd(i + 300) * (o.h2 || o.h); q.fillRect(x, y, 8 + rnd(i + 11) * 34, .8 + rnd(i + 19) * 1.3); } }
  top.getContext("2d").putImageData(hold, 0, 0); top.getContext("2d").drawImage(cv, 0, 0);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); if (o.cut) c.globalCompositeOperation = "destination-out"; if (o.alpha) c.globalAlpha = o.alpha; c.drawImage(top, 0, 0); c.restore(); }
const up = (c, im, len, x, y) => { const h = len * im.height / im.width; c.save(); c.translate(x, y); c.rotate(-Math.PI / 2); c.drawImage(im, -len / 2, -h / 2, len, h); c.restore(); }, flat = (c, im, w, x, y) => { const h = w * im.height / im.width; c.drawImage(im, x - w / 2, y - h / 2, w, h); };
// the PixelRing name is built from the same blocks as its ring
const GLY = { P: ["111", "101", "111", "100", "100"], I: ["1", "1", "1", "1", "1"], X: ["101", "101", "010", "101", "101"], E: ["111", "100", "110", "100", "111"], L: ["100", "100", "100", "100", "111"], R: ["110", "101", "110", "101", "101"], N: ["1001", "1101", "1011", "1001", "1001"], G: ["111", "100", "101", "101", "111"] };
const blocks = (c, w, cx, y, sx, sy, col, side) => { const W = [...w].reduce((a, g) => a + GLY[g][0].length + 1, -1) * sx; for (const p of [1, 0]) { let x = cx - W / 2; for (const g of w) { GLY[g].forEach((r, j) => [...r].forEach((b, i) => { if (b !== "1") return; c.fillStyle = p ? side : col; c.fillRect(x + i * sx + (p ? 6 : 0), y + j * sy + (p ? 7 : 0), sx - (p ? 0 : 1.4), sy - (p ? 0 : 1.4)); })); x += (GLY[g][0].length + 1) * sx; } } };
const CREAM = "#f8efd8", INK = "#15192c";
// shell and tab = the lid's paint; silver projects, dark work, cream about me
const CANS = {
  pixelring: { tab: "#ffc928", set(c) { blocks(c, "PIXEL", 300, 172, 16.5, 23, CREAM, "#10183a"); blocks(c, "RING", 300, 314, 20, 23, "#ffc928", "#10183a"); } },
  archlens: { tab: "#ef6a4c", set(c) { word(c, "ARCH", { x: 172, y: 424, w: 256, h: 66, col: CREAM }); word(c, "LENS", { x: 190, y: 500, w: 220, h: 62, col: "#ef6a4c" }); } },
  waypoint: { tab: "#ef6a4c", set(c) { word(c, "WAY", { x: 142, y: 408, w: 250, h: 124, col: "#fff8e6", edge: [8, "#173447"], deep: [-11, 15, "#173447"], face: RD, weight: 800 }); word(c, "POINT", { x: 142, y: 552, w: 330, h: 118, col: "#f0694a", edge: [8, "#173447"], deep: [-11, 15, "#173447"], face: RD, weight: 800 }); } },
  sentinel: { tab: "#f0a92e", set(c) { word(c, "SENTINEL", { x: 128, y: 588, w: 344, h: 128, col: "#12182b", gap: .06 }); } },
  sisyphus: { tab: "#b98bc9", set(c) { word(c, "SISYPHUS", { x: 148, y: 588, w: 336, h: 92, h2: 128, rot: -.27, col: "#f3c58a", gap: .06 }); } },
  loom: { tab: "#f2a12e", set(c) { word(c, "LOOM", { x: 128, y: 418, w: 344, h: 210, col: "#fbf2dc", edge: [9, "#2a1750"], gap: .07 }); } },
  recap: { tab: "#e2513a", set(c) { word(c, "Re:Cap", { x: 118, y: 452, w: 330, h: 138, rot: -.13, col: "#1e2433", weight: 700, cap: "R" }); } },
  mactype: { tab: "#ff6b4a", set(c) { [["m", 164, 149], ["a", 294, 149], ["c", 424, 149], ["t", 108, 382], ["y", 234, 382], ["p", 360, 382], ["e", 492, 382]].forEach(([s, x, y]) => { c.font = `800 118px ${RD}`; c.textAlign = "center"; c.fillStyle = s === "t" ? CREAM : "#174f36"; c.fillText(s, x, y + (/[yp]/.test(s) ? 22 : 36)); }); } },
  genetec: { shell: "#3b5a90", tab: "#e9eef4", set(c, L) { up(c, L.genetec, 452, 300, 344); } },
  vffice: { shell: "#46566a", tab: "#a5d63f", set(c, L) { flat(c, L.vfficeWord, 318, 306, 232); } },
  paultech: { shell: "#9c3a3c", tab: "#f3e6d2", set(c, L) { up(c, L.paultech, 312, 300, 258); } },
  school: { shell: "#f1e9d8", tab: "#d99a3e", set(c) { word(c, "SCHOOL", { x: 146, y: 252, w: 308, h: 108, col: "#17463c" }); } },
  photography: { shell: "#f1e9d8", tab: "#7a2e4d", set(c) { word(c, "PHOTOS", { x: 130, y: 580, w: 340, h: 118, col: "#fff0cf", deep: [7, 9, "#4b1f45"], gap: .06 }); } },
  travel: { shell: "#f1e9d8", tab: "#2b6fd6", set(c) { word(c, "TRAVEL", { x: 132, y: 372, w: 336, h: 118, col: CREAM }); } },
  games: { shell: "#f1e9d8", tab: "#f0642f", set(c) { word(c, "GAMES", { x: 142, y: 398, w: 316, h: 142, col: "#eafff2", deep: [9, 12, "#0b3b2c"] }); } },
  anime: { shell: "#f1e9d8", tab: "#d92b62", set(c) { word(c, "MANGA", { x: 122, y: 560, w: 352, h: 112, h2: 176, rot: -.16, lean: -.16, col: "#e2275f", edge: [8, "#15121a"], face: DG, weight: 400, gap: .03 }); } },
};
// wide = how much the shelf squeezes this can sideways against its height; the picture is drawn the other way round so nothing on it looks stretched
function canFace(id, art, logos, wide = 1) { const cv = Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE }), c = cv.getContext("2d"), src = Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE }), q = src.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(art, 0, 0, SIDE, SIDE); q.setTransform(U, 0, 0, U, 0, 0); CANS[id].set(q, logos, art);
  const sx = wide < 1 ? wide ** -.5 : 1, sy = wide > 1 ? wide : 1; c.translate(SIDE / 2, SIDE * .93); c.scale(sx, sy); c.translate(-SIDE / 2, -SIDE * .93); c.drawImage(src, 0, 0); return cv; }
const hex = (s) => s ? [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) : [1, 1, 1], lid = (id) => [hex(CANS[id].shell), hex(CANS[id].tab)];
Object.assign(exports, { canFace, lid, CANS, SIDE });
