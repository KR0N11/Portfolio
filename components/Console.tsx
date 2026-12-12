/*
  The console the cartridges go into, drawn as pixel rects on the same grid.
  176 x 160 art pixels of charcoal plastic (its own material, not the site's
  teal): a slot housing on top, off to the right and only as wide as a
  cartridge; a 160 x 100 screen (16:10) in a dark bezel; a groove; then the
  control deck with a badge plate (the site's P-sword, typed small by hand), a
  power light, two red buttons and a speaker grille. The bottom-left corner is
  cut on a 6-step diagonal, like the cartridges.

  Two layers: `ConsoleBack` is the dark mouth of the slot, which sits behind
  the cartridge; `ConsoleFront` is everything else, in front of it. So a
  cartridge sliding down disappears into the housing.
*/

export const CON_W = 176;
export const CON_H = 160;
/** the screen, in console art pixels */
export const SCREEN = { x: 8, y: 18, w: 160, h: 100 };
/** the slot housing: a cartridge (24) plus a 2-pixel lip each side; its lip is at y = 4 */
export const HOUSING = { x: 122, y: 0, w: 28, h: 12 };
export const LIP_Y = 4;

const C = {
  O: "#0a0b0d",
  H2: "#5a5c63",
  H: "#46484e",
  B: "#36373c",
  S: "#26272b",
  S2: "#1b1c1f",
  D: "#121316",
  K: "#050708",
};

/** the P-sword badge, 11 x 14: pommel, a wide guard, a two-pixel blade, the P's bowl, the tip */
const BADGE = [
  "...EE......",
  "...FF......",
  "GGGGGGGEE..",
  "...HIGGGGE.",
  "...HI....GE",
  "...HI....GG",
  "...HI....GG",
  "...HIGGGGG.",
  "...HIGGGG..",
  "...HI......",
  "...HI......",
  "...HI......",
  "...HI......",
  "....I......",
];
const BADGE_COLORS: Record<string, string> = {
  E: "#fbe2ae",
  F: "#8f6b38",
  G: "#e2b86e",
  H: "#e4ece6",
  I: "#b6c6bf",
};

type R = [x: number, y: number, w: number, h: number, fill: string];

function front(on: boolean): R[] {
  const r: R[] = [];
  const top = 8; // the body starts under the housing's lip
  const bot = CON_H - 1;
  const CUT = 6;
  for (let y = top; y <= bot; y++) {
    const inTop = y - top;
    const inBot = bot - y;
    // top corners: two steps; bottom-left: a 6-step diagonal cut; bottom-right: one step
    let l = inTop === 0 ? 2 : inTop === 1 ? 1 : 0;
    let rr = inTop === 0 ? 2 : inTop === 1 ? 1 : 0;
    if (inBot < CUT) l = CUT - inBot;
    if (inBot === 0) rr = 1;
    const x0 = l;
    const x1 = CON_W - 1 - rr;
    if (inTop === 0 || inBot === 0) {
      r.push([x0, y, x1 - x0 + 1, 1, C.O]);
      continue;
    }
    r.push([x0, y, 1, 1, C.O]);
    r.push([x1, y, 1, 1, C.O]);
    // a light ramp down from the top, a dark ramp up from the bottom
    const fill = inTop === 1 ? C.H2 : inTop <= 3 ? C.H : inBot === 1 ? C.S2 : inBot <= 3 ? C.S : C.B;
    r.push([x0 + 1, y, x1 - x0 - 1, 1, fill]);
    // a lit left edge (and along the cut), a shaded right edge two pixels wide
    if (inTop > 3 && inBot > 3) {
      r.push([x0 + 1, y, 1, 1, C.H]);
      r.push([x1 - 2, y, 1, 1, C.S]);
      r.push([x1 - 1, y, 1, 1, C.S2]);
    } else if (inBot > 0 && inBot < CUT) {
      r.push([x0 + 1, y, 1, 1, C.H]);
    }
  }
  // the housing's front face, over the body's top
  const hx = HOUSING.x;
  const hw = HOUSING.w;
  r.push([hx + 1, LIP_Y, hw - 2, 1, C.O]);
  for (let y = LIP_Y + 1; y < HOUSING.h; y++) {
    r.push([hx, y, 1, 1, C.O]);
    r.push([hx + hw - 1, y, 1, 1, C.O]);
    r.push([hx + 1, y, hw - 2, 1, y === LIP_Y + 1 ? C.H2 : y === HOUSING.h - 1 ? C.S2 : C.B]);
  }
  // bezel: a dark ring around the screen, shaded above (it's set in) and lit below
  const { x, y, w, h } = SCREEN;
  r.push([x - 4, y - 4, w + 8, 4, C.D]);
  r.push([x - 4, y + h, w + 8, 4, C.D]);
  r.push([x - 4, y, 4, h, C.D]);
  r.push([x + w, y, 4, h, C.D]);
  r.push([x - 5, y - 5, w + 10, 1, C.S2]);
  r.push([x - 5, y - 4, 1, h + 8, C.S2]);
  r.push([x - 4, y + h + 4, w + 9, 1, C.H]);
  r.push([x + w + 4, y - 4, 1, h + 8, C.H]);
  r.push([x, y, w, h, C.K]);
  // the groove between the screen deck and the control deck
  const gy = y + h + 8;
  r.push([3, gy, CON_W - 6, 1, C.S2]);
  r.push([3, gy + 1, CON_W - 6, 1, C.H]);
  // control deck
  const cy = gy + 10;
  // badge plate, pressed in: dark top-left edge, light bottom-right edge
  const bx = 14;
  r.push([bx - 2, cy - 2, 15, 18, C.S]);
  r.push([bx - 2, cy - 2, 15, 1, C.S2]);
  r.push([bx - 2, cy - 2, 1, 18, C.S2]);
  r.push([bx - 1, cy + 15, 14, 1, C.H]);
  r.push([bx + 12, cy - 1, 1, 17, C.H]);
  BADGE.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const f = BADGE_COLORS[row[i]];
      if (f) r.push([bx + i, cy + j, 1, 1, f]);
    }
  });
  // power light: off is a dull dot, on is two flat greens
  const lx = 36;
  const ly = cy + 5;
  r.push([lx, ly, 4, 4, C.O]);
  r.push([lx + 1, ly + 1, 2, 2, on ? "#7fd36a" : "#2c3a30"]);
  if (on) r.push([lx + 1, ly + 1, 1, 1, "#d9f7c8"]);
  // power and reset: red rounded buttons (corner pixels left out), lit along the top,
  // with a dark gap under them where they sink into the deck
  for (const px of [48, 64]) {
    const py = ly - 1;
    r.push([px + 1, py, 12, 1, C.O]);
    r.push([px, py + 1, 14, 5, C.O]);
    r.push([px + 1, py + 6, 12, 1, C.O]);
    r.push([px + 1, py + 1, 12, 5, "#8f3524"]);
    r.push([px + 2, py + 1, 10, 1, "#e07a5c"]);
    r.push([px + 1, py + 2, 12, 2, "#b84a32"]);
    r.push([px + 1, py + 7, 12, 1, C.S2]);
  }
  // speaker grille: six slots, shade above, light below
  for (let i = 0; i < 6; i++) {
    const sy = cy - 1 + i * 3;
    r.push([CON_W - 36, sy, 22, 1, C.S2]);
    r.push([CON_W - 36, sy + 1, 22, 1, C.H]);
  }
  return r;
}

function Rects({ rects }: { rects: R[] }) {
  return (
    <>
      {rects.map(([x, y, w, h, f], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={f} />
      ))}
    </>
  );
}

export function ConsoleFront({ on, className }: { on: boolean; className?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${CON_W} ${CON_H}`} shapeRendering="crispEdges" aria-hidden="true">
      <Rects rects={front(on)} />
    </svg>
  );
}

/** The slot's dark mouth, drawn behind the cartridge. */
export function ConsoleBack({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const { x, w } = HOUSING;
  const rects: R[] = [
    [x + 2, 0, w - 4, 1, C.O],
    [x + 1, 1, w - 2, LIP_Y - 1, C.O],
    [x + 3, 1, w - 6, LIP_Y - 1, C.K],
  ];
  return (
    <svg className={className} style={style} viewBox={`0 0 ${CON_W} ${CON_H}`} shapeRendering="crispEdges" aria-hidden="true">
      <Rects rects={rects} />
    </svg>
  );
}
