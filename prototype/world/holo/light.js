/* Paint helpers shared by both holograms: brush lines, the beam, hand-cut squares, text on a curve. Knows nothing about the projects. */
const CREAM = "#fbf3df", GOLD = "#ffd76a", CORAL = "#ff7a5c", TEAL = "#7fe0d2", FACE = '"BIZ UDPGothic","Hiragino Sans",sans-serif';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, out = (t) => 1 - Math.pow(1 - clamp(t), 3);
const span = (t, a, b) => clamp((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
const rnd = (n) => { const a = Math.sin(n * 78.233 + 1.7) * 43758.5453; return a - Math.floor(a); };
const sheet = (w, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

// part of a polyline, 0..upto of its length
function cutLine(pts, upto) {
  if (upto >= 1) return pts; let len = 0; const seg = [];
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); len += l; }
  let left = len * upto; const o = [pts[0]];
  for (let i = 0; i < seg.length && left > 0; i++) { const f = Math.min(1, left / seg[i]); o.push([mix(pts[i][0], pts[i + 1][0], f), mix(pts[i][1], pts[i + 1][1], f)]); left -= seg[i]; }
  return o;
}
// a line of light laid down with a dry brush: a wide faint wash, the body, then bristle marks along it
function stroke(c, pts, w, col, upto = 1, wash = .16) {
  if (upto <= 0) return pts[0]; const p = cutLine(pts, upto), end = p[p.length - 1]; if (p.length < 2) return end;
  c.strokeStyle = c.fillStyle = col; c.lineCap = c.lineJoin = "round"; const a = c.globalAlpha;
  c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q)));
  if (wash) for (let m = 1.25; m < 3; m += .22) { c.globalAlpha = a * wash * .17; c.lineWidth = w * m; c.stroke(); } c.globalAlpha = a; c.lineWidth = w; c.stroke();
  let k = 0; c.beginPath();
  for (let i = 1; i < p.length; i++) { const dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1], l = Math.hypot(dx, dy) || 1, n = Math.ceil(l / 9);
    for (let j = 0; j < n; j++) { const f = j / n, r = rnd(k), s = (rnd(k + .5) - .5) * w * .62, x = p[i - 1][0] + dx * f - dy / l * s, y = p[i - 1][1] + dy * f + dx / l * s, q = w * (.12 + r * .13); k++; c.moveTo(x + q, y); c.arc(x, y, q, 0, 7); } }
  c.fill(); return end;
}
// a small square cut by hand
function chip(c, x, y, s, col, seed = 1, j = .07) { const r = (n) => (rnd(seed + n * 3.1) - .5) * 2 * j * s, h = s / 2; c.fillStyle = col; c.beginPath(); c.moveTo(x - h + r(1), y - h + r(2)); c.lineTo(x + h + r(3), y - h + r(4)); c.lineTo(x + h + r(5), y + h + r(6)); c.lineTo(x - h + r(7), y + h + r(8)); c.fill(); }
function words(c, s, x, y, size, col = CREAM, w = 400, align = "left") { c.font = `${w} ${size}px ${FACE}`; c.textAlign = align; c.textBaseline = "alphabetic"; c.fillStyle = "rgba(6,20,26,.55)"; c.fillText(s, x, y + size * .07); c.fillStyle = col; c.fillText(s, x, y); }
// text wrapped round the front of a cylinder seen from slightly above. shown = 0..1 writes it on from the left
function onRim(c, s, cx, cy, R, dip, size, col, w, shown = 1) {
  c.font = `${w} ${size}px ${FACE}`; c.textAlign = "center"; c.textBaseline = "alphabetic"; const total = c.measureText(s).width; let x = -total / 2;
  const a0 = c.globalAlpha; for (let i = 0; i < s.length; i++) { const cw = c.measureText(s[i]).width, a = (x + cw / 2) / R, k = clamp(shown * 1.25 * s.length - i, 0, s.length * .25) / (s.length * .25); x += cw; if (k <= 0 || s[i] === " ") continue;
    c.save(); c.translate(cx + R * Math.sin(a), cy + dip * Math.cos(a) + (1 - k) * 10); c.transform(Math.max(.4, Math.cos(a)), -dip / R * Math.sin(a), 0, 1, 0, 0); c.globalAlpha = a0 * k; c.fillStyle = "rgba(6,20,26,.6)"; c.fillText(s[i], 0, size * .07); c.fillStyle = col; c.fillText(s[i], 0, 0); c.restore(); }
  c.globalAlpha = a0;
}
/* The beam: long bristle strokes fanning out of the opening. Two of these drift against each other so the light breathes. */
function makeBeam(w, h, spread, seed) {
  const s = sheet(w, h), c = s.getContext("2d"), cx = w / 2;
  for (let i = 0; i < 70; i++) { const f = (rnd(seed + i) - .5) * 2, wd = (.01 + rnd(seed + i * 2.3) * .055) * w, x = cx + f * spread * w / 2, col = rnd(seed + i * 5.1) > .5 ? "255,236,196" : rnd(seed + i * 7.7) > .35 ? "150,232,220" : "255,160,130";
    c.fillStyle = `rgba(${col},${.03 + rnd(seed + i * 3.7) * .085})`; c.beginPath(); c.moveTo(cx - 3 + f * 3, h); c.lineTo(cx + 3 + f * 3, h); c.lineTo(x + wd / 2, rnd(i) * h * .3); c.lineTo(x - wd / 2, rnd(i + 9) * h * .3); c.fill(); }
  c.globalCompositeOperation = "destination-in"; const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(.45, "rgba(0,0,0,.45)"); g.addColorStop(1, "#000"); c.fillStyle = g; c.fillRect(0, 0, w, h); return s;
}
// steam: a puff made of overlapping dabs, drawn small and scaled up so it stays soft
function makePuff() { const s = sheet(96, 96), c = s.getContext("2d"); for (let i = 0; i < 26; i++) { const a = rnd(i) * 7, d = rnd(i + 40) * 26, x = 48 + Math.cos(a) * d, y = 48 + Math.sin(a) * d, r = 8 + rnd(i + 80) * 14, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(214,238,230,.13)"); g.addColorStop(1, "rgba(214,238,230,0)"); c.fillStyle = g; c.fillRect(0, 0, 96, 96); } return s; }
