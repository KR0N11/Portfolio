/* PixelRing: its real canvas hangs in the air as loose pixels. A pixel leaves it, and three of five lanterns take a copy.
   Copies follow the README: three nodes in ring order, and a dead node's copy goes to the next live node round the ring. */
const GLYPH = { P: ["1111.", "1...1", "1...1", "1111.", "1....", "1....", "1...."], i: ["1", ".", "1", "1", "1", "1", "1"], x: [".....", ".....", "1...1", ".1.1.", "..1..", ".1.1.", "1...1"], e: [".....", ".....", ".111.", "1...1", "11111", "1....", ".1111"], l: ["1", "1", "1", "1", "1", "1", "1"], R: ["1111.", "1...1", "1...1", "1111.", "1.1..", "1..1.", "1...1"], n: [".....", ".....", "1111.", "1...1", "1...1", "1...1", "1...1"], g: [".....", ".....", ".1111", "1...1", "1...1", ".1111", "....1", "....1", "1111."] };
const PixelRing = (() => {
  const X0 = 7, Y0 = 21, NX = 84, NY = 67, HOMES = [1, 2, 3], ANG = [206, 133, 90, 47, 334].map((d) => d * Math.PI / 180);
  const COLS = PIX.pal.map(([r, g, b], i) => i === 7 ? "rgba(9,34,42,.62)" : `rgb(${mix(r, 255, .1) | 0},${mix(g, 243, .1) | 0},${mix(b, 223, .1) | 0})`);
  let L, pic, dots, name, lamp = {}, dead = 1;
  let Z = 1;                                                            // the picture steps back when the ring arrives
  const at = (i, j) => [L.px + (i - NX / 2 + .5) * L.cell * Z, L.py + (j + .5) * L.cell * Z];
  const node = (n) => { const a = ANG[n]; return { x: L.cx + Math.cos(a) * L.rx, y: L.cy + Math.sin(a) * L.ry, k: 1 + Math.sin(a) * .16, front: Math.sin(a) > 0 }; };
  function lantern(ch, lit, q) { const w = L.lamp, h = w * 1.18, s = sheet(w * 2 * q, w * 2 * q), c = s.getContext("2d"); c.scale(q, q); c.translate(w, w);
    if (lit) { const g = c.createRadialGradient(0, 0, w * .2, 0, 0, w); g.addColorStop(0, "rgba(255,196,120,.34)"); g.addColorStop(1, "rgba(255,170,110,0)"); c.fillStyle = g; c.fillRect(-w, -w, w * 2, w * 2); }
    const body = () => { c.beginPath(); c.moveTo(-w * .26, -h * .43); c.bezierCurveTo(-w * .62, -h * .3, -w * .62, h * .3, -w * .26, h * .43); c.lineTo(w * .26, h * .43); c.bezierCurveTo(w * .62, h * .3, w * .62, -h * .3, w * .26, -h * .43); c.closePath(); };
    body(); const g = c.createRadialGradient(-w * .04, h * .05, 0, 0, 0, w * .62); lit ? (g.addColorStop(0, "#fffaf0"), g.addColorStop(.5, "#ffe7b4"), g.addColorStop(1, "#f58d5e")) : (g.addColorStop(0, "#31464d"), g.addColorStop(1, "#18282f")); c.fillStyle = g; c.fill();
    c.save(); body(); c.clip(); for (let i = 0; i < 34; i++) { c.fillStyle = lit ? `rgba(${rnd(i) > .5 ? "255,250,232" : "240,120,80"},${.05 + rnd(i + 3) * .13})` : `rgba(140,180,180,${rnd(i) * .07})`; c.fillRect(-w * .6 + rnd(i + 7) * w, -h * .5 + rnd(i + 11) * h, w * (.1 + rnd(i + 5) * .35), h * .05); }
    c.strokeStyle = lit ? "rgba(176,72,44,.34)" : "rgba(130,170,172,.25)"; c.lineWidth = w * .022; for (let i = -3; i <= 3; i++) { const y = i * h * .125; c.beginPath(); c.moveTo(-w * .6, y); c.quadraticCurveTo(0, y + h * .05, w * .6, y); c.stroke(); } c.restore();
    c.fillStyle = lit ? "#5c2a22" : "#22343a"; for (const y of [-h * .5, h * .41]) { c.beginPath(); c.roundRect(-w * .27, y, w * .54, h * .09, 2); c.fill(); }
    c.font = `700 ${w * .56}px ${FACE}`; c.textAlign = "center"; c.fillStyle = lit ? "#4a1f1e" : "rgba(190,214,210,.6)"; c.fillText(ch, 0, w * .19); return s; }
  function setup(layout, q) { L = layout; pic = sheet(NX * L.cell * q, NY * L.cell * q); const c = pic.getContext("2d"); c.scale(q, q); dots = [];
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const v = parseInt(PIX.rows[j + Y0][i + X0], 36), n = j * NX + i, e = Math.min(i, NX - 1 - i, j * 1.2, (NY - 1 - j) * 1.2), loose = v !== 1 && v !== 9 && rnd(n) > .32 + e * .16; // the edges come apart
      dots.push({ i, j, v, n, loose, late: rnd(n + .3) * .5 + (NY - j) / NY * .5 }); if (loose) continue; c.globalAlpha = v === 7 ? 1 : .84 + rnd(n + .7) * .16; chip(c, (i + .5) * L.cell, (j + .5) * L.cell, L.cell * (v === 7 ? 1.02 : .97), COLS[v], n, .06); }
    name = []; let x = 0; for (const ch of "PixelRing") { const g = GLYPH[ch]; g.forEach((r, j) => [...r].forEach((b, i) => { if (b === "1") name.push([x + i, j, ch === "i" && !j]); })); x += g[0].length + 1; } name.w = x - 1;
    for (const ch of "abcde") lamp[ch] = [lantern(ch, false, q * 1.2), lantern(ch, true, q * 1.2)]; }
  const holders = () => { const o = HOMES.filter((n) => n !== dead).map((n) => [n, null]); if (HOMES.includes(dead)) o.push([4, dead]); return o; };
  const arc = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k) - Math.sin(k * Math.PI) * L.lamp * .8];
  const side = (n) => (L.isTall && n > 2 ? -1 : 1), slot = (n) => { const p = node(n); return [p.x + side(n) * L.lamp * .52 * p.k, p.y + (L.isTall && n === 4 ? 0 : L.lamp * .5 * p.k)]; };
  const LEAVE = [46, 12]; // a yellow pixel of the sun
  function draw(c, T, now, src) {
    const bob = Math.sin(now * .8) * 2.2, wire = ease(span(T, 4.2, 5.2)), down = T > 7.7 ? (T < 8.15 ? (Math.sin(T * 60) > 0 ? 1 : 0) : 1) : 0, dn = T > 7.7 ? dead : -1; Z = 1 - .24 * ease(span(T, 3.8, 4.8));
    const half = (front) => { if (!wire) return; const pts = []; for (let i = 0; i <= 30; i++) { const a = (front ? 0 : Math.PI) + i / 30 * Math.PI; pts.push([L.cx + Math.cos(a) * L.rx, L.cy + bob * .5 + Math.sin(a) * L.ry]); } c.globalAlpha = front ? .85 : .5; stroke(c, pts, front ? 3.4 : 2.2, "#ffdf9e", wire, .12); c.globalAlpha = 1;
      ANG.forEach((_, n) => { const p = node(n); if (p.front !== front) return; const on = span(T, 4.5 + n * .16, 4.8 + n * .16); if (!on) return; const lit = !(n === dn && down), sp = lamp["abcde"[n]][lit ? 1 : 0], w = L.lamp * 2 * p.k * mix(.7, 1, out(on)), tip = n === dn ? ease(span(T, 7.9, 8.6)) : 0; c.save(); c.globalAlpha = on; c.translate(p.x, p.y + bob * .5 + tip * 5); c.rotate(Math.sin(now * 1.1 + n * 2) * .025 + tip * .2); c.drawImage(sp, -w / 2, -w / 2, w, w); c.restore(); }); };
    half(false);
    // the picture
    const inn = span(T, .9, 2.7);
    if (inn >= 1) { const w = NX * L.cell * Z, h = NY * L.cell * Z, x = L.px - w / 2, y = L.py + bob; c.drawImage(pic, x, y, w, h); if (T > 7.7 && T < 9.2) for (let i = 0; i < 46; i++) if (rnd(i + (T * 11 | 0) * 7) > span(T, 7.9, 9.1)) { const s = L.cell * 6 * Z; c.fillStyle = "rgba(9,34,42,.8)"; c.fillRect(x + (rnd(i) * 14 | 0) * s, y + (rnd(i + 50) * 11 | 0) * s, s, s); } }   // b dies: patches drop out, then the picture holds
    for (const d of dots) { if (inn >= 1 && !d.loose) continue; const k = out(clamp(inn * 1.9 - d.late * .9)); if (k <= 0) continue; let [x, y] = at(d.i, d.j); y += bob;
      if (d.loose) { const f = 3 + rnd(d.n + 2) * 9, s = Math.sign(d.i - NX / 2); x += s * f * rnd(d.n + 4) + Math.sin(now * .7 + d.n) * 2.4; y += (rnd(d.n + 6) - .6) * f + Math.cos(now * .6 + d.n * 2) * 2.4; }
      if (k < 1) { const m = 1 - k, sw = Math.sin(m * 3 + d.n) * 40 * m * k; x = mix(src[0], x, k) + sw; y = mix(src[1], y, Math.pow(k, .75)); } c.globalAlpha = d.v === 7 ? k * k * (d.loose ? .4 : 1) : .9; c.fillStyle = COLS[d.v]; const z = L.cell * Z * (d.loose ? .82 : .92); c.fillRect(x - z / 2, y - z / 2, z, z); }
    c.globalAlpha = 1;
    // the name, in the same pixels
    const u = L.unit, nx = L.cx - name.w * u / 2; name.forEach(([i, j, dot], n) => { const k = out(clamp(span(T, 1.7, 3) * 1.8 - i / name.w * .8)); if (k <= 0) return; c.globalAlpha = k; chip(c, nx + (i + .5) * u, L.ny + (j + .5) * u + (1 - k) * 60 + bob * .4, u * .9, dot ? GOLD : CREAM, n, .06); }); c.globalAlpha = 1;
    half(true);
    // one pixel leaves, and its copies land. after the end it keeps happening
    const from = at(...LEAVE), fork = [L.cx - L.rx * 1.0, L.cy + bob * .5 + L.ry * .02], z = L.chip;
    const go = span(T, 5.5, 6.2); if (go > 0 && T < 6.35) { const p = arc(from, fork, ease(go)); chip(c, ...p, mix(L.cell, z, go), GOLD, 5); }
    const tag = (n, who, a) => { const [x, y] = slot(n); c.globalAlpha = a; c.save(); const w = L.tag * 3.1, h = L.tag * 1.45, m = side(n); c.translate(x + m * z * .5 - (m < 0 ? w + 16 : 0), y - z * .1); c.rotate(-.05 * m); c.fillStyle = CREAM; c.beginPath(); m > 0 ? (c.moveTo(4, 0), c.lineTo(12, -h / 2), c.lineTo(w + 12, -h / 2 + 1), c.lineTo(w + 11, h / 2), c.lineTo(12, h / 2 - 1)) : (c.moveTo(w + 12, 0), c.lineTo(w + 4, -h / 2), c.lineTo(2, -h / 2 + 1), c.lineTo(3, h / 2), c.lineTo(w + 4, h / 2 - 1)); c.fill(); c.font = `700 ${L.tag}px ${FACE}`; c.textAlign = "left"; c.fillStyle = "#4a1f1e"; c.fillText("for " + "abcde"[who], m > 0 ? 15 : 7, L.tag * .36); c.restore(); c.globalAlpha = 1; };
    if (T > 6.2) HOMES.forEach((n, i) => { const k = ease(span(T, 6.2 + i * .12, 7 + i * .12)); if (k <= 0) return; let p = k < 1 ? arc(fork, slot(n), k) : slot(n); if (n === dn) { const f = span(T, 7.9, 8.7); if (f >= 1) return; c.globalAlpha = 1 - f; p = [p[0], p[1] + f * f * 70]; } chip(c, ...p, z, GOLD, n + 20); c.globalAlpha = 1; });
    if (T > 8.4) for (const [n, who] of holders()) if (who !== null) { const k = ease(span(T, 8.4, 9.3)), p = k < 1 ? arc(fork, slot(n), k) : slot(n); chip(c, ...p, z, GOLD, 33); if (k >= 1) tag(n, who, span(T, 9.3, 9.6)); }
    if (T >= 10.5 && now % 6 < 2.4) { const t = now % 6, i = 30 + (now / 6 | 0) * 7 % 26, o = at(i, 9); const v = COLS[3]; if (t < 1) chip(c, ...arc(o, fork, ease(t)), mix(L.cell, z * .8, t), v, 3); else for (const [n] of holders()) { const k = ease((t - 1) / 1.2); c.globalAlpha = 1 - Math.pow(k, 8); chip(c, ...arc(fork, slot(n), k), z * .8, v, 4); c.globalAlpha = 1; } }
    // what is happening, written on the rim
    const say = LINES(); say.forEach(([a, b], n) => { const s = START[n], e = START[n + 1] ?? 1e9, k = span(T, s + .25, s + 1.1), off = 1 - span(T, e - .1, e + .15); if (k <= 0 || off <= 0) return; c.globalAlpha = off; onRim(c, a, L.cx, L.cap, L.capR, L.capDip, L.big, CREAM, 700, k); onRim(c, b, L.cx, L.cap + L.small * 1.55, L.capR, L.capDip, L.small, "#ffe2a6", 400, clamp(k * 1.4 - .4)); c.globalAlpha = 1; });
  }
  const START = [1.4, 4.2, 7.6], nm = () => "abcde"[dead];
  const LINES = () => [["Every pixel is a key", "in a store written from scratch in C#"], ["Three copies of each key", "on five nodes, modeled on Amazon's Dynamo"], ["Kill a node, writes keep landing", HOMES.includes(dead) ? `e holds ${nm()}'s copy until ${nm()} is back` : `${nm()} is out. This key lives on b, c and d`]];
  // colour of the light at a point, for the rain that falls through it
  const tint = (x, y) => { const i = Math.floor((x - L.px) / L.cell / Z + NX / 2), j = Math.floor((y - L.py) / L.cell / Z); if (i < 0 || j < 0 || i >= NX || j >= NY) return null; const v = parseInt(PIX.rows[j + Y0][i + X0], 36); return v === 7 || v === 1 ? null : COLS[v]; };
  return { START: [.9, 4.2, 7.6], END: 10.5, setup, draw, tint, LINES, nodes: () => ANG.map((_, n) => node(n)), kill: (n) => { dead = n; },
    fact: "<b>59 tests</b>cover killed nodes, split networks and recovery.", repo: "KR0N11/pixelring", factAt: 9,
    layouts: {
      wide: { can: [720, 756, 214], beam: 900, cx: 720, cy: 330, rx: 420, ry: 64, px: 720, py: 106, cell: 3.75, ny: 26, unit: 8.4, lamp: 62, chip: 20, tag: 18, cap: 424, capR: 640, capDip: 66, big: 34, small: 21, fact: [150, 640, 330, 23, 19], link: [960, 650, 27], steps: [952, 700] },
      tall: { can: [195, 742, 176], beam: 420, cx: 195, cy: 402, rx: 154, ry: 44, px: 195, py: 124, cell: 3.2, ny: 54, unit: 6.2, lamp: 46, chip: 13, tag: 14, cap: 454, capR: 460, capDip: 50, big: 22, small: 16, fact: [16, 612, 116, 19, 15], link: [82, 772, 21], steps: [129, 804] } } };
})();
