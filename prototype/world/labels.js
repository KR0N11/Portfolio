/* Small drawing helpers for the faces in faces.js: text, paragraphs, brush lines, hand-cut boxes. */
const BIZ = '"BIZ UDPGothic"', COND = '"Barlow Condensed"';
function kit(c) {
  const t = (s, x, y, size, col, w = 400, o = {}) => { c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); c.font = `${w} ${size}px ${o.face || BIZ}`; c.fillStyle = col; c.textAlign = o.align || "left"; c.letterSpacing = (o.track || 0) + "px"; c.fillText(s, 0, 0); c.restore(); };
  const para = (s, x, y, width, size, lh, col, w = 400) => { c.font = `${w} ${size}px ${BIZ}`; c.letterSpacing = "0px"; let line = ""; for (const word of s.split(" ")) { const n = line ? line + " " + word : word; if (c.measureText(n).width > width && line) { t(line, x, y, size, col, w); y += lh; line = word; } else line = n; } t(line, x, y, size, col, w); return y + lh; };
  // a brush line: thickness breathes a little and the ends are not square
  const brush = (pts, width, col, upto = 1) => { let len = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); len += l; }
    c.strokeStyle = col; c.lineCap = c.lineJoin = "round"; let left = len * upto, k = 0;
    c.lineWidth = width; c.beginPath(); c.moveTo(...pts[0]); let end = pts[0]; for (let i = 0; i < seg.length && left > 0; i++) { const f = Math.min(1, left / seg[i]); end = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; c.lineTo(...end); left -= seg[i]; } c.stroke();
    c.lineWidth = width * .3; for (let i = 0; i < seg.length; i++) { const n = Math.max(1, seg[i] / 7 | 0); for (let j = 0; j < n; j++) { k += seg[i] / n; if (k > len * upto) return end; const f = j / n, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f, a = Math.sin(k * 12.9) * 43758.5, r = a - Math.floor(a); c.beginPath(); c.arc(x + (r - .5) * width * .75, y + ((r * 7) % 1 - .5) * width * .75, width * .24, 0, 7); c.fillStyle = col; c.fill(); } } return end; };
  // a slightly uneven hand-cut rectangle
  const cut = (x, y, w, h, col, seed = 1, j = 1.6) => { const r = (n) => { const a = Math.sin((seed + n) * 78.2) * 9631.7; return (a - Math.floor(a) - .5) * 2 * j; }; c.fillStyle = col; c.beginPath(); c.moveTo(x + r(1), y + r(2)); c.lineTo(x + w + r(3), y + r(4)); c.lineTo(x + w + r(5), y + h + r(6)); c.lineTo(x + r(7), y + h + r(8)); c.fill(); };
  const COL = [58, 398, 742], SIZE = { lead: 22, head: 21, body: 17 };
  const fact = (col, head, lines, hc, bc) => { t(head, COL[col], 398, SIZE.head, hc, 700); lines.forEach((l, i) => t(l, COL[col], 426 + i * 24, SIZE.body, bc)); };
  const link = (col, s, w, hc) => { t(s, COL[col], 474, SIZE.head, hc, 700); brush([[COL[col], 483], [COL[col] + w * .4, 484], [COL[col] + w, 482.5]], 2.2, hc); };
  return { t, para, brush, cut, fact, link, COL, SIZE };
}
exports.kit = kit;
