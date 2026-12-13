/*
  Can labels, drawn with Canvas 2D. A label wraps the whole can: x is the way
  round (the front is the middle, x = W/2), y is top to bottom. Each project's
  picture is a joke about what it does, drawn from plain shapes.
  No three.js here: the HTML panel reuses the same canvas as its header.
*/
import type { Item } from "./items";
import { CAN } from "./palette";

export const LW = 1024;
export const LH = 512;

type C = CanvasRenderingContext2D;

/** the rounded display face; next/font renames it, so read the real name from CSS */
export function roundFace() {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-round").trim();
  return v ? `${v}, "M PLUS Rounded 1c", sans-serif` : `"M PLUS Rounded 1c", sans-serif`;
}

function text(c: C, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = "center", weight = 800) {
  c.font = `${weight} ${size}px ${roundFace()}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "alphabetic";
  c.fillText(s, x, y);
}

/** fit a word to a width by shrinking it */
function fit(c: C, s: string, max: number, size: number) {
  c.font = `800 ${size}px ${roundFace()}`;
  const w = c.measureText(s).width;
  return w > max ? Math.floor((size * max) / w) : size;
}

const cx = LW / 2;

const pictures: Record<string, (c: C, it: Item) => void> = {
  /* a hash ring: 8 pixel squares, 3 filled (the 3 copies of a key) */
  pixelring(c, it) {
    const r = 92;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = 300 + Math.sin(a) * r * 0.9;
      c.fillStyle = i < 3 ? CAN.lemon : it.ink;
      c.globalAlpha = i < 3 ? 1 : 0.35;
      c.fillRect(x - 16, y - 16, 32, 32);
    }
    c.globalAlpha = 1;
    text(c, "N=3", cx, 314, 40, it.ink);
  },
  /* nested layers in a lens; one arrow crosses the wrong way */
  archlens(c, it) {
    c.lineWidth = 10;
    c.strokeStyle = it.ink;
    for (const r of [44, 78, 112]) {
      c.beginPath();
      c.arc(cx, 300, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.strokeStyle = CAN.tomato;
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(cx - 20, 300);
    c.lineTo(cx + 150, 220);
    c.stroke();
    c.fillStyle = CAN.tomato;
    c.beginPath();
    c.moveTo(cx + 168, 211);
    c.lineTo(cx + 130, 208);
    c.lineTo(cx + 146, 240);
    c.fill();
  },
  /* a tilted street grid, a mountain, and an orange path stepping across */
  waypoint(c, it) {
    c.save();
    c.translate(cx, 300);
    c.rotate(-0.42);
    c.strokeStyle = it.ink;
    c.globalAlpha = 0.55;
    c.lineWidth = 5;
    for (let i = -4; i <= 4; i++) {
      c.beginPath();
      c.moveTo(i * 34, -130);
      c.lineTo(i * 34, 130);
      c.stroke();
      c.beginPath();
      c.moveTo(-150, i * 30);
      c.lineTo(150, i * 30);
      c.stroke();
    }
    c.globalAlpha = 1;
    c.strokeStyle = CAN.tangerine;
    c.lineWidth = 12;
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-136, 90);
    c.lineTo(-68, 90);
    c.lineTo(-68, 30);
    c.lineTo(0, 30);
    c.lineTo(0, -30);
    c.lineTo(102, -30);
    c.lineTo(102, -90);
    c.stroke();
    c.fillStyle = CAN.tangerine;
    c.beginPath();
    c.arc(-136, 90, 14, 0, Math.PI * 2);
    c.arc(102, -90, 14, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.fillStyle = CAN.leaf;
    c.beginPath();
    c.moveTo(cx + 70, 214);
    c.lineTo(cx + 120, 150);
    c.lineTo(cx + 170, 214);
    c.fill();
  },
  /* a flat metric line and one spike, circled */
  sentinel(c, it) {
    c.strokeStyle = it.ink;
    c.lineWidth = 9;
    c.lineJoin = "round";
    c.beginPath();
    const pts = [-170, -120, -80, -40, -10, 10, 40, 80, 130, 170];
    const ys = [0, 6, -4, 4, 0, -120, 2, -6, 4, 0];
    pts.forEach((x, i) => (i ? c.lineTo(cx + x, 330 + ys[i]) : c.moveTo(cx + x, 330 + ys[i])));
    c.stroke();
    c.strokeStyle = CAN.tomato;
    c.lineWidth = 8;
    c.beginPath();
    c.ellipse(cx + 10, 214, 40, 44, 0, 0, Math.PI * 2);
    c.stroke();
  },
  /* the boulder on a slope that runs all the way round, so it never reaches the top */
  sisyphus(c, it) {
    c.fillStyle = it.ink;
    c.beginPath();
    c.moveTo(0, 430);
    c.lineTo(LW, 230);
    c.lineTo(LW, LH);
    c.lineTo(0, LH);
    c.fill();
    const bx = cx + 30;
    const by = 430 - (bx / LW) * 200 - 62;
    c.fillStyle = CAN.cream;
    c.beginPath();
    c.arc(bx, by, 58, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = it.ink;
    c.fillRect(bx - 96, by - 6, 22, 70);
    c.beginPath();
    c.arc(bx - 85, by - 22, 16, 0, Math.PI * 2);
    c.fill();
  },
  /* warp and weft */
  loom(c, it) {
    const s = 26;
    for (let y = 200; y < 420; y += s)
      for (let x = cx - 180; x < cx + 180; x += s) {
        const k = ((x - cx) / s + (y - 200) / s) & 1;
        c.fillStyle = k ? it.ink : CAN.navy;
        c.globalAlpha = k ? 0.9 : 0.35;
        c.fillRect(x + 2, y + 2, s - 4, s - 4);
      }
    c.globalAlpha = 1;
  },
  /* the label is a diff */
  recap(c) {
    const rows = ["+", "+", "−", "+", "−", "+"];
    rows.forEach((k, i) => {
      const y = 200 + i * 38;
      c.fillStyle = k === "+" ? CAN.leaf : CAN.tomato;
      c.globalAlpha = 0.85;
      c.fillRect(cx - 190, y, 380, 30);
      c.globalAlpha = 1;
      text(c, k, cx - 170, y + 26, 30, CAN.white);
      c.fillStyle = CAN.white;
      c.globalAlpha = 0.7;
      c.fillRect(cx - 130, y + 11, 120 + ((i * 53) % 170), 8);
      c.globalAlpha = 1;
    });
  },
  /* the home row, bumps on F and J */
  mactype(c, it) {
    const keys = "asdf jkl;".split("");
    keys.forEach((k, i) => {
      if (k === " ") return;
      const x = cx - 230 + i * 58;
      c.fillStyle = it.ink;
      c.fillRect(x, 250, 50, 50);
      c.fillStyle = CAN.white;
      c.fillRect(x + 4, 254, 42, 42);
      text(c, k, x + 25, 288, 30, it.ink);
      if (k === "f" || k === "j") {
        c.fillStyle = it.ink;
        c.fillRect(x + 17, 292, 16, 4);
      }
    });
  },
  /* a camera iris */
  genetec(c, it) {
    c.save();
    c.translate(cx, 300);
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      c.fillStyle = i % 2 ? it.ink : CAN.sky;
      c.beginPath();
      c.moveTo(0, -30);
      c.lineTo(100, -60);
      c.lineTo(70, 30);
      c.fill();
    }
    c.restore();
  },
  /* a proposal page and a key: the two agents */
  vffice(c, it) {
    c.fillStyle = CAN.white;
    c.fillRect(cx - 120, 200, 140, 180);
    c.fillStyle = it.ink;
    for (let i = 0; i < 6; i++) c.fillRect(cx - 100, 226 + i * 24, i === 5 ? 60 : 100, 8);
    c.strokeStyle = it.ink;
    c.lineWidth = 12;
    c.beginPath();
    c.arc(cx + 80, 260, 30, 0, Math.PI * 2);
    c.moveTo(cx + 80, 290);
    c.lineTo(cx + 80, 380);
    c.moveTo(cx + 80, 350);
    c.lineTo(cx + 104, 350);
    c.stroke();
  },
  /* one sheet instead of many */
  paultech(c, it) {
    for (let k = 2; k >= 0; k--) {
      c.fillStyle = k ? "rgba(255,255,255,0.45)" : CAN.white;
      c.fillRect(cx - 120 + k * 22, 200 - k * 18, 220, 170);
    }
    c.strokeStyle = it.base;
    c.lineWidth = 5;
    for (let i = 1; i < 5; i++) {
      c.beginPath();
      c.moveTo(cx - 120, 200 + i * 34);
      c.lineTo(cx + 100, 200 + i * 34);
      c.stroke();
    }
    for (let i = 1; i < 4; i++) {
      c.beginPath();
      c.moveTo(cx - 120 + i * 55, 200);
      c.lineTo(cx - 120 + i * 55, 370);
      c.stroke();
    }
  },
  /* ruled notebook lines */
  school(c, it) {
    c.strokeStyle = it.ink;
    c.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(cx - 200, 220 + i * 34);
      c.lineTo(cx + 200, 220 + i * 34);
      c.stroke();
    }
    c.strokeStyle = CAN.tomato;
    c.beginPath();
    c.moveTo(cx - 150, 196);
    c.lineTo(cx - 150, 400);
    c.stroke();
  },
  /* a contact sheet strip */
  photography(c, it) {
    c.fillStyle = it.ink;
    c.fillRect(cx - 230, 230, 460, 130);
    const tones = [CAN.sky, CAN.leaf, CAN.lemon, CAN.pink];
    tones.forEach((t, i) => {
      c.fillStyle = t;
      c.fillRect(cx - 216 + i * 112, 252, 96, 86);
    });
    c.fillStyle = CAN.white;
    for (let i = 0; i < 16; i++) {
      c.fillRect(cx - 222 + i * 29, 236, 14, 8);
      c.fillRect(cx - 222 + i * 29, 346, 14, 8);
    }
  },
  /* a postmark and a dotted flight arc */
  travel(c, it) {
    c.strokeStyle = it.ink;
    c.lineWidth = 7;
    c.beginPath();
    c.arc(cx - 90, 310, 70, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(cx - 10, 280 + i * 20);
      c.bezierCurveTo(cx + 30, 270 + i * 20, cx + 60, 290 + i * 20, cx + 100, 280 + i * 20);
      c.stroke();
    }
    c.setLineDash([10, 14]);
    c.beginPath();
    c.moveTo(cx - 200, 420);
    c.quadraticCurveTo(cx, 120, cx + 200, 250);
    c.stroke();
    c.setLineDash([]);
    text(c, "MTL → NRT", cx - 90, 318, 22, it.ink);
  },
  /* a breach hole in hex wall plates */
  games(c, it) {
    const r = 34;
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 6; col++) {
        const x = cx - 180 + col * r * 1.75 + (row % 2) * r * 0.87;
        const y = 210 + row * r * 1.5;
        const d = Math.hypot(x - cx, y - 290);
        if (d < 60) continue;
        c.fillStyle = it.ink;
        c.globalAlpha = 0.55;
        c.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
          c.lineTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4));
        }
        c.fill();
      }
    c.globalAlpha = 1;
    c.fillStyle = CAN.lemon;
    c.beginPath();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const rr = k % 2 ? 30 : 58;
      c.lineTo(cx + Math.cos(a) * rr, 290 + Math.sin(a) * rr);
    }
    c.fill();
  },
  /* speed lines and three panels */
  anime(c, it) {
    c.strokeStyle = it.ink;
    c.lineWidth = 3;
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * 80, 300 + Math.sin(a) * 60);
      c.lineTo(cx + Math.cos(a) * 240, 300 + Math.sin(a) * 160);
      c.stroke();
    }
    c.fillStyle = CAN.white;
    c.strokeStyle = it.ink;
    c.lineWidth = 6;
    [[-70, 250, 64, 100], [4, 250, 64, 46], [4, 304, 64, 46]].forEach(([x, y, w, h]) => {
      c.fillRect(cx + x, y, w, h);
      c.strokeRect(cx + x, y, w, h);
    });
  },
};

/** draw the full wrap-around label for one item */
export function drawLabel(it: Item, canvas = document.createElement("canvas")) {
  canvas.width = LW;
  canvas.height = LH;
  const c = canvas.getContext("2d")!;
  c.fillStyle = it.base;
  c.fillRect(0, 0, LW, LH);

  // name band at the top of the front
  // only about a third of the way round faces the viewer: keep the front inside it
  const size = fit(c, it.name, 290, 84);
  text(c, it.name, cx, 118, size, it.ink);
  const dsize = fit(c, it.drink.toUpperCase(), 280, 28);
  text(c, it.drink.toUpperCase(), cx, 164, dsize, it.ink, "center", 700);
  c.save();
  c.translate(cx, 300);
  c.scale(0.72, 0.72);
  c.translate(-cx, -300);
  pictures[it.slug]?.(c, it);
  c.restore();
  if (it.kana) text(c, it.kana, cx, 470, fit(c, it.kana, 280, 34), it.ink, "center", 800);

  // the back: maker, a barcode and the small print, as real cans have
  // left of the seam: the maker and the small print; right of it: the barcode
  // the panel's seam strip covers the first 16 css px, so start well inside it
  const left = 64;
  text(c, "pingdrop", left, 110, 40, it.ink, "left");
  const small = [
    `品名　${it.drink.toLowerCase()}`,
    `原材料　${it.tag}`,
    "内容量　350ml",
    "製造者　Ping Chun Lui",
    "Montréal, QC",
  ];
  small.forEach((s, i) => text(c, s, left, 186 + i * 30, Math.min(19, fit(c, s, 190, 19)), it.ink, "left", 700));
  const R = LW * 0.88;
  c.fillStyle = it.ink;
  for (let i = 0; i < 30; i++) {
    const w = (i * 7) % 3 === 0 ? 6 : 3;
    c.fillRect(R - 70 + i * 4.7, 300, w, 90);
  }
  text(c, "4 902006 " + String(1000 + it.name.length * 137).slice(0, 4), R, 420, 20, it.ink, "center", 700);
  text(c, "よく振らないでください", R, 180, 18, it.ink, "center", 700);
  text(c, "冷やしておいしい", R, 210, 18, it.ink, "center", 700);
  return canvas;
}
