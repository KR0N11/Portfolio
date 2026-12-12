/*
  The project cartridges, as pixel grids: one character per art pixel, "." is
  empty. Every grid here is typed by hand; the code only draws it.

  A cartridge is 24 x 30 art pixels: grip grooves across the top, a wide paper
  label (the project's 16 x 12 icon sits on it at (4, 8)), a shoulder where the
  shell steps in, a pressed-in arrow showing which way it goes in, and the
  pins. The cut corner at the bottom left is the shape's signature.
*/

export const CART_W = 24;
export const CART_H = 30;
export const LABEL_X = 4;
export const LABEL_Y = 8;

/** O outline, H light edge, B shell, S shade (and grooves), E label edge, L label paper, P pins */
export const CART_BODY = [
  "..OOOOOOOOOOOOOOOOOOOO..",
  ".OHHHHHHHHHHHHHHHHHHHHO.",
  "OHHBBSSSSSSSSSSSSSSBBBSO",
  "OHBBBHHHHHHHHHHHHHHBBBSO",
  "OHBBBSSSSSSSSSSSSSSBBBSO",
  "OHBBBHHHHHHHHHHHHHHBBBSO",
  "OHBBBBBBBBBBBBBBBBBBBBSO",
  "OHEEEEEEEEEEEEEEEEEEEESO",
  "OHELLLLLLLLLLLLLLLLLLESO",
  "OHELLLLLLLLLLLLLLLLLLESO",
  "OHELLLLLLLLLLLLLLLLLLESO",
  "OHELLLLLLLLLLLLLLLLLLESO",
  "OHELLLLLLLLLLLLLLLLLLESO",
  "OHELLLLLLLLLLLLLLLLLLESO",
  "OHELLLLLLLLLLLLLLLLLLESO",
  "OHELLLLLLLLLLLLLLLLLLESO",
  "OHELLLLLLLLLLLLLLLLLLESO",
  "OHELLLLLLLLLLLLLLLLLLESO",
  "OHELLLLLLLLLLLLLLLLLLESO",
  "OHELLLLLLLLLLLLLLLLLLESO",
  "OHEEEEEEEEEEEEEEEEEEEESO",
  "OHBBBBBBBBBBBBBBBBBBBBSO",
  ".OHBBBBBBSSSSSSBBBBBBSO.",
  "..OHBBBBBBSSSSHBBBBBBSO.",
  "...OHBBBBBBSSHBBBBBBBSO.",
  "....OSSSSSSSSSSSSSSSSSO.",
  "....OOOOOOOOOOOOOOOOOOO.",
  ".....OPDPDPDPDPDPDPDO...",
  ".....OPDPDPDPDPDPDPDO...",
  ".....OOOOOOOOOOOOOOOO...",
];

const BODY_FIXED = { O: "#071016", D: "#0f1a1e", E: "#cbbd99", L: "#efe6cf", P: "#b39352" };

type Shell = { H: string; B: string; S: string };

export type Cart = {
  slug: string;
  shell: Shell;
  /** 16 x 12, drawn on the label */
  icon: string[];
  colors: Record<string, string>;
};

/** Grid paths for Waypoint: faint roads under the route. */
function roads(rows: string[]) {
  return rows.map((r, y) =>
    [...r].map((c, x) => (c === "." && (x === 4 || x === 13 || y === 4) ? "g" : c)).join(""),
  );
}

/** Loom: five warp threads, three weft threads, crossing over and under. */
function weave() {
  const warp = [2, 5, 8, 11, 13];
  const weft = [2, 5, 8];
  const rows: string[] = [];
  for (let y = 0; y < 12; y++) {
    let r = "";
    for (let x = 0; x < 16; x++) {
      const i = warp.indexOf(x);
      const j = weft.findIndex((w) => y === w || y === w + 1);
      if (i >= 0 && j >= 0) r += (i + j) % 2 ? "A" : "C";
      else if (i >= 0) r += "A";
      else if (j >= 0 && x > 0 && x < 15) r += "C";
      else r += ".";
    }
    rows.push(r);
  }
  return rows;
}

export const CARTS: Cart[] = [
  {
    slug: "pixelring",
    shell: { H: "#80598a", B: "#5c3a63", S: "#3d2443" },
    // five nodes on a hash ring, in the dashboard's node colours
    icon: [
      "................",
      ".......RR.......",
      ".....AARRAA.....",
      "....A......A....",
      "..BB.......YY...",
      "..BB.......YY...",
      "...A........A...",
      "...A........A...",
      "...A........A...",
      "....GG....PP....",
      "....GGAAAAPP....",
      "................",
    ],
    colors: { A: "#3b2a44", R: "#c8513a", Y: "#d9a53a", B: "#3f74b5", G: "#4f9a5a", P: "#9a5ab0" },
  },
  {
    slug: "archlens",
    shell: { H: "#4e6f9e", B: "#34507a", S: "#22354f" },
    // three services, the calls between them, and a lens over one
    icon: [
      "................",
      ".OOOOO....OOOOO.",
      ".OAAAO....OCCCO.",
      ".OAAAOOOOOOCCCO.",
      ".OOOOO....OOOOO.",
      "...O.......KKK..",
      "...O......K...K.",
      "...O..OOOOK.W.K.",
      "...OOOODDDK...K.",
      "......ODDDOKKK..",
      "......OOOOO...KK",
      "...............K",
    ],
    colors: { O: "#22354f", A: "#3f74b5", C: "#d9a53a", D: "#4f9a5a", K: "#071016", W: "#ffffff" },
  },
  {
    slug: "waypoint",
    shell: { H: "#5a835d", B: "#3f6142", S: "#29402b" },
    // a route turning corners on a street grid, ending at a flag
    icon: roads([
      "..........O.....",
      "..........OFFFF.",
      "..........OFFF..",
      "..........OFF...",
      "..........O.....",
      "..........O.....",
      "......PPPPO.....",
      "......P.........",
      ".PPPPPP.........",
      ".P..............",
      "SS..............",
      "SS..............",
    ]),
    colors: { O: "#071016", F: "#c8513a", P: "#2d6466", S: "#4f9a5a", g: "#d6caad" },
  },
  {
    slug: "sentinel",
    shell: { H: "#ae6446", B: "#8a4630", S: "#5c2c1d" },
    // a calm metric, then the spike that pages someone
    icon: [
      "................",
      ".O..............",
      ".O.......R......",
      ".O.......RR.....",
      ".O......R.R.....",
      ".O......R..R....",
      ".O.....R...R....",
      ".OGGGGGR....RGGG",
      ".O..............",
      ".O..............",
      ".OOOOOOOOOOOOOOO",
      "................",
    ],
    colors: { O: "#3a1e12", G: "#4f9a5a", W: "#fffaf0", R: "#c8513a" },
  },
  {
    slug: "sisyphus",
    shell: { H: "#b08c45", B: "#8c6a2c", S: "#5c441a" },
    // a figure leaning into a boulder, pushing it up the slope
    icon: [
      "..........BBBB..",
      ".........BWWBBD.",
      "....OO..BWBBBBDD",
      "....OO..BBBBBBDD",
      ".....OOOOBBBBBDD",
      ".....OO..BBBBDDs",
      "....OO....DDDsss",
      "...OO.O....sssss",
      "..OO...O.sssssss",
      ".OO....Osssssss.",
      "....sssssssssss.",
      "ssssssssssssssss",
    ].map((r) => r.replace(/\.$/, "s")),
    colors: { O: "#071016", B: "#7b7f83", W: "#d9dcdc", D: "#45494d", s: "#a8946a" },
  },
  {
    slug: "loom",
    shell: { H: "#438789", B: "#2d6466", S: "#1b4244" },
    // threads woven over and under
    icon: weave(),
    colors: { A: "#2d6466", C: "#c8513a" },
  },
  {
    slug: "recap",
    shell: { H: "#67747f", B: "#4a5560", S: "#30373e" },
    // a page of release notes: lines added, a line removed
    icon: [
      "..OOOOOOOOO.....",
      "..OWWWWWWWOWO...",
      "..OWWWWWWWOOOO..",
      "..OWGGGGGGWWWO..",
      "..OWWWWWWWWWWO..",
      "..OWRRRRWWWWWO..",
      "..OWWWWWWWWWWO..",
      "..OWGGGGGGGGWO..",
      "..OWWWWWWWWWWO..",
      "..OWKKKKKWWWWO..",
      "..OWWWWWWWWWWO..",
      "..OOOOOOOOOOOO..",
    ],
    colors: { O: "#30373e", W: "#fffaf0", G: "#4f9a5a", R: "#c8513a", K: "#9a9384" },
  },
  {
    slug: "mactype",
    shell: { H: "#d8d2c2", B: "#b9b2a0", S: "#8a8474" },
    // the F key in three-quarter view, with the bump your finger finds without looking
    icon: [
      "...OOOOOOOOOO...",
      "..OKWWWWWWWWKO..",
      "..OKWWOOOOWWKO..",
      "..OKWWOWWWWWKO..",
      "..OKWWOOOWWWKO..",
      "..OKWWOWWWWWKO..",
      "..OKWWOWWWWWKO..",
      "..OKWWWWWWWWKO..",
      "..OKWWWOOWWWKO..",
      ".OKKKKKKKKKKKKO.",
      ".OSSSSSSSSSSSSO.",
      "..OOOOOOOOOOOO..",
    ],
    colors: { O: "#071016", W: "#fffaf0", K: "#cfc8b6", S: "#8a8474" },
  },
];

export const cartFor = (slug: string) => CARTS.find((c) => c.slug === slug)!;

/** Merge runs of one colour in a grid into SVG rects. */
export function gridRects(rows: string[], colors: Record<string, string>, dx = 0, dy = 0) {
  const out: { x: number; y: number; w: number; fill: string }[] = [];
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      const c = r[x];
      if (c === ".") continue;
      let n = 1;
      while (r[x + n] === c) n++;
      const fill = colors[c];
      if (fill) out.push({ x: x + dx, y: y + dy, w: n, fill });
      x += n - 1;
    }
  });
  return out;
}

export function cartRects(cart: Cart) {
  return [
    ...gridRects(CART_BODY, { ...BODY_FIXED, ...cart.shell }),
    ...gridRects(cart.icon, cart.colors, LABEL_X, LABEL_Y),
  ];
}
