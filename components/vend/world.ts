/*
  Everything round the machine: paddies, the road and its bend, poles and
  sagging wires, the camphor tree, the tree line, hills, mountains and the
  cumulonimbus. Seeded, so every visit sees the same place.
*/
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { P } from "./palette";
import { bake } from "./bake";
import { grass } from "./grass";
import { rice, weeds } from "./rice";
import { heap, puffs, seeded, type Puff } from "./puff";
import { flat, RAMP, toon, U } from "./toon";
import { roundFace } from "./labels";

const rnd = seeded(2006);

/* ---------- ground: colour is a function of (x, z) ---------- */

function ground() {
  const mat = new THREE.MeshToonMaterial({ color: P.grass, gradientMap: toon(P.body).gradientMap });
  const u = {
    uGrass: { value: new THREE.Color(P.grass) },
    uRice: { value: new THREE.Color(P.rice) },
    uRiceDeep: { value: new THREE.Color(P.riceDeep) },
    uWater: WATER,
    uLevee: { value: new THREE.Color(P.levee) },
    uConcrete: { value: new THREE.Color(P.concrete) },
    uTime: U.uTime,
    uTint: GROUND_TINT,
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vW;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vW;
        uniform vec3 uGrass, uRice, uRiceDeep, uWater, uLevee, uConcrete, uTint;
        uniform float uTime;
        float h21(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        float n21(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
        }
        /* shadows of clouds drifting over the fields: hard-edged patches */
        float cloudShadow(vec2 p) {
          vec2 q = p * 0.018 + vec2(uTime * 0.012, uTime * 0.004);
          float n = n21(q) * 0.55 + n21(q * 2.3 + 4.1) * 0.3 + n21(q * 6.1 + 9.7) * 0.15;
          // kept off the machine's pad, which has no way to darken with them
          // clear of the slab itself, but free to cross the verge around it
          return step(0.64, n) * smoothstep(3.0, 7.0, length(p));
        }
        vec3 groundColor(vec2 p) {
          // the irrigation ditch behind the pad: concrete lips, a strip of water
          float dz = p.y + 2.3;
          if (abs(dz) < 0.42 && p.x < 22.0) {
            // a U-channel: two pale lips, the shadowed inside wall, a thin line of water
            if (abs(dz) < 0.13) return mix(uWater, vec3(0.2, 0.28, 0.26), 0.6) * (0.92 + 0.12 * step(0.84, n21(vec2(p.x * 1.5 - uTime * 0.6, 0.0))));
            if (abs(dz) < 0.3) return uConcrete * vec3(0.62, 0.64, 0.66);
            return uConcrete * (0.9 + 0.06 * h21(vec2(floor(p.x * 1.0), 0.0)));
          }
          // the mown levee between the ditch and the rice
          if (p.y < -2.72 && p.y > -3.35) return uLevee * (0.92 + 0.14 * n21(p * 2.1));
          // paddies behind the machine's line and across the road
          // the worn dirt where people step off the road to the machine
          vec2 wp = vec2(p.x + 0.1, p.y - 1.5);
          float worn = 1.0 - step(0.55, length(wp * vec2(0.55, 1.6)) + 0.25 * n21(p * 6.0));
          // and where people stand waiting for the bus, and the short cut to it from the road
          vec2 bp = p - vec2(-5.2, 6.0);
          worn = max(worn, 1.0 - step(0.6, length(bp * vec2(0.7, 1.1)) + 0.3 * n21(p * 5.0)));
          float cut = abs(p.x + 4.6 + (p.y - 4.2) * 0.25);
          worn = max(worn, (1.0 - step(0.28 + 0.1 * n21(p * 4.0), cut)) * step(4.2, p.y) * step(p.y, 6.0));
          float paddy = step(p.y, -3.35) + step(9.0, p.y);
          vec3 g = uGrass * (0.8 + 0.26 * n21(p * 0.22) + 0.1 * n21(p * 0.9) + 0.04 * h21(floor(p * 3.0)));
          // the verge is weeds, not lawn: darker clumps and lighter clover patches
          g *= 0.88 + 0.2 * n21(p * 2.3) * (1.0 - smoothstep(0.3, 0.8, fwidth(p.x * 2.3)));
          g = mix(g, g * vec3(1.12, 1.1, 0.92), step(0.72, n21(p * 0.9 + 3.1)) * 0.6);
          // cut with a brush cutter: patches of short and long grass, not stripes
          g *= 0.94 + 0.1 * step(0.55, n21(p * 0.45 + n21(p * 0.13) * 2.0));
          // and big patches the cutter missed: longer, darker grass in flat shapes
          g = mix(g, g * vec3(0.8, 0.86, 0.84), step(0.56, n21(p * 0.24 + 7.0)) * 0.8);
          g = mix(g, g * vec3(0.86, 0.84, 0.72), worn * 0.5);
          if (paddy < 0.5) return g;
          float rowId = floor((p.y + 0.4) / 11.0);
          vec2 cell = vec2(11.0 + 22.0 * h21(vec2(rowId, 5.0)), 11.0);
          vec2 q = (p + vec2(3.0 + h21(vec2(rowId, 9.0)) * cell.x, 0.4)) / cell;
          vec2 id = floor(q), f = fract(q);
          vec2 lev = min(f, 1.0 - f) * cell;
          // the levee edge is soft by one pixel, so far away it thins to a line instead of stair-stepping
          float ld = min(lev.x, lev.y);
          float lw = fwidth(ld);
          float levee = (1.0 - smoothstep(0.3 - lw, 0.3 + lw, ld)) * (1.0 - smoothstep(0.3, 1.2, lw) * 0.6);
          vec3 leveeCol = uLevee * (0.9 + 0.15 * n21(p * 1.7));
          float h = h21(id);
          // each field planted a little differently: the patchwork
          vec3 rice = mix(uRice, uRiceDeep, h * 0.8) * (0.94 + 0.12 * h21(id + 11.0));
          // young plots are paler and yellower; one in ten is a fallow, weedy olive
          if (h > 0.92) rice = mix(rice, vec3(0.6, 0.85, 0.3), 0.3);
          // rows run one way or the other per plot, faded out where they would shimmer
          float along = h21(id + 7.0) > 0.6 ? p.y : p.x;
          float aa = fwidth(along / 0.34);
          float row = step(0.55, fract(along / 0.34 + h * 3.0)) * (1.0 - smoothstep(0.12, 0.35, aa));
          rice = mix(rice, uRiceDeep * 0.92, row * (0.22 + 0.15 * h21(id + 3.0)));
          // wind running over the rice: long soft bands, the leaves turning their pale undersides up
          // straight bands rolling across the field, the way wind shows in rice
          float wave = sin(p.x * 0.11 - uTime * 1.1 + sin(p.y * 0.04) * 1.5) * 0.5 + 0.5;
          rice = mix(rice, rice * vec3(1.12, 1.08, 0.92), smoothstep(0.7, 0.95, wave) * 0.5);
          return mix(rice, leveeCol, levee);
        }`,
      )
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = groundColor(vW.xz) * uTint;")
      // cloud shadows take the sun away, like a real shadow
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.directDiffuse *= 1.0 - 0.38 * cloudShadow(vW.xz);");
  };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000, 1, 1), mat);
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

/** the time of day tints the fields (see daylight.ts) */
export const GROUND_TINT = { value: new THREE.Color(1, 1, 1) };
/** flooded plots and the ditch hold the sky's colour at that hour */
export const WATER = { value: new THREE.Color(P.water) };

/* ---------- the road: a ribbon along a curve that bends away ---------- */

/* straight past the machine, then one smooth bend away into the paddies */
export const ROAD = (() => {
  const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);
  const path = new THREE.CurvePath<THREE.Vector3>();
  path.add(new THREE.LineCurve3(v(-400, 3.8), v(5, 3.8)));
  path.add(new THREE.CubicBezierCurve3(v(5, 3.8), v(15, 3.8), v(22, -1), v(25, -12)));
  path.add(new THREE.LineCurve3(v(25, -12), v(110, -330)));
  return path;
})();

/** true when a ground point is clear of the asphalt, the shoulder and the machine's slab */
const ROAD_PTS = Array.from({ length: 240 }, (_, i) => ROAD.getPointAt(i / 239));
function offRoad(x: number, z: number) {
  if (Math.abs(x) < 2.0 && z > -1.4 && z < 1.5) return false;
  for (const p of ROAD_PTS) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 2.35 ** 2) return false;
  return true;
}

function road() {
  const W = 4.0;
  const N = 600;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let len = 0;
  let prev = ROAD.getPointAt(0);
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = ROAD.getPointAt(t);
    len += p.distanceTo(prev);
    prev = p;
    const tan = ROAD.getTangentAt(t);
    const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    for (const s of [-1, 1]) {
      pos.push(p.x + side.x * s * W * 0.5, 0.012, p.z + side.z * s * W * 0.5);
      uv.push((s + 1) / 2, len);
    }
    if (i < N) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) g.index!.array.reverse();
  g.computeVertexNormals();
  const mat = new THREE.MeshToonMaterial({ color: P.asphalt, gradientMap: toon(P.body).gradientMap });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPaint = { value: new THREE.Color(P.paint) };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vR;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvR = uv;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vR;
        uniform vec3 uPaint;
        float h21(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5453); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float x = vR.x;
        // edge lines, worn in patches
        float edge = step(0.045, x) * step(x, 0.075) + step(0.925, x) * step(x, 0.955);
        float worn = step(0.35, h21(vec2(floor(vR.y * 0.8), x > 0.5 ? 1.0 : 0.0)));
        diffuseColor.rgb = mix(diffuseColor.rgb, uPaint, edge * worn);
        // 止まれ, faded, painted across the near lane: drawn as bars, not text
        float stopZone = step(24.0, vR.y) * step(vR.y, 26.6) * step(0.12, x) * step(x, 0.46);
        float bars = step(0.5, fract(vR.y * 2.2)) * step(0.5, fract(x * 18.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, uPaint, stopZone * bars * 0.35);
        // patched asphalt: a few darker rectangles
        float patchy = step(0.86, h21(floor(vec2(x * 3.0, vR.y / 5.0))));
        diffuseColor.rgb *= 1.0 - patchy * 0.07;`,
      );
  };
  // drawn over the ground even where depth precision is coarse
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  mat.polygonOffsetUnits = -4;
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

/* ---------- mountains: two rings of ridges, flat colour ---------- */

function ridgeRing(radius: number, base: number, amp: number, color: string, seed: number) {
  const r2 = seeded(seed);
  const N = 900;
  const heights: number[] = [];
  const k = [r2() * 6, r2() * 6, r2() * 6];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    // a few big shoulders, smaller ridges on them, and a ragged forested top
    const h = base + amp * (0.5 * Math.sin(a * 4 + k[0]) + 0.3 * Math.sin(a * 11 + k[1]) + 0.14 * Math.sin(a * 29 + k[2]) + 0.06 * Math.sin(a * 97));
    heights.push(Math.max(base * 0.3, h));
  }
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    pos.push(x, -2, z, x, heights[i], z);
    // haze rises off the paddies: the foot of each ridge is paler than its crest
    col.push(1.22, 1.2, 1.16, 1, 1, 1);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const ridge = new THREE.Mesh(g, flat(color, { side: THREE.DoubleSide, fog: false, vertexColors: true }));
  // unlit, so the time of day recolours it directly (engine.ts)
  ridge.userData.ridge = true;
  return ridge;
}

/* ---------- 里山: the wooded hills that close the valley ---------- */

/* height of the near hills by direction. θ = 0 is straight behind the machine
   as you face it; the valley opens front and back, the hills stand at the sides,
   low where the big cloud sits so its base shows over them */
function hillHeight(th: number) {
  const side = Math.pow(Math.abs(Math.sin(th)), 1.6);
  const roll = 0.55 + 0.25 * Math.sin(th * 5 + 1.3) + 0.15 * Math.sin(th * 13 + 0.4) + 0.05 * Math.sin(th * 31);
  return 12 + 72 * side * roll;
}

function hills() {
  const R = 560;
  const g = new THREE.Group();
  // the hill body: dark, so the gaps between crowns read as shade under trees
  const N = 360;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const th = (i / N) * Math.PI * 2;
    const x = Math.sin(th) * R, z = -Math.cos(th) * R;
    const h = hillHeight(th);
    // the foot reaches toward the fields, so the slope is a slope, not a wall
    const fx = Math.sin(th) * (R - h * 1.6), fz = -Math.cos(th) * (R - h * 1.6);
    pos.push(fx, -1, fz, x, h - 6, z);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const body = new THREE.Mesh(geo, flat("#2A5A2E", { side: THREE.DoubleSide, fog: false }));
  body.userData.ridge = true;
  g.add(body);
  // the forest on it: crowns over the whole face, broadleaf and the odd sugi
  const forest: Puff[] = [];
  const sugi: Puff[] = [];
  const tones: [string, string, string][] = [
    ["#5E9A34", "#3C7530", "#22472A"],
    ["#7DB443", "#4E8A35", "#2E5A22"],
    ["#4F8C38", "#336A32", "#1E4228"],
    ["#93BE4E", "#5E9438", "#33602A"],
  ];
  // dark, but green: blended into the blue haze they must still land on blue-green, not slate
  const SUGI: [string, string, string] = ["#2B6A3E", "#1F5733", "#144526"];
  for (let th = 0; th < Math.PI * 2; th += 0.011) {
    const h = hillHeight(th);
    const rows = Math.max(1, Math.round(h / 9));
    for (let k = 0; k < rows; k++) {
      const t = (k + rnd() * 0.7) / rows;
      const back = R - h * 1.6 * (1 - t);
      const a = th + (rnd() - 0.5) * 0.01;
      const r = 4 + rnd() * rnd() * 12;
      const x = Math.sin(a) * back, z = -Math.cos(a) * back;
      // sugi stands come in patches along the hill: narrow dark spires
      const stand = Math.sin(th * 7 + 2.1) + 0.5 * Math.sin(th * 23) > 0.9;
      if (stand) {
        for (let j = 0; j < 4; j++) sugi.push({ x, y: t * h + j * 4.2, z, r: 4.6 - j * 0.9, lit: SUGI[0], mid: SUGI[1], shade: SUGI[2], c: [x, t * h - 2, z] });
        continue;
      }
      const tone = tones[Math.floor(rnd() * 4)];
      // shade by the hillside's facing: centre behind and below the slope
      const cb = back + 60;
      forest.push({ x, y: t * h + r * 0.3, z, r, lit: tone[0], mid: tone[1], shade: tone[2], c: [Math.sin(a) * cb, t * h - 40, -Math.cos(a) * cb] });
    }
  }
  g.add(puffs(forest, { fog: "#9FC6DE", near: 140, far: 1150, lump: 0.6, edge: 0.32, mass: 1.4 }));
  // the sugi hold their dark through the haze: it is what makes them sugi
  g.add(puffs(sugi, { fog: "#9FC6DE", near: 180, far: 1700, lump: 0.4, edge: 0.32, mass: 1.4 }));
  return g;
}

/** fog at half strength: the sugi keep their dark but still sit in the air */
function halfFog(sh: { fragmentShader: string }) {
  sh.fragmentShader = sh.fragmentShader.replace("#include <fog_fragment>", "#ifdef USE_FOG\n float ff = 0.5 * smoothstep(fogNear, fogFar, vFogDepth);\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, ff);\n#endif");
}

/* ---------- poles and wires ---------- */

export const POLES: [number, number][] = [
  [-86, -1.6], [-56, -1.6], [-26, -1.6], [5.6, -1.9], [24.5, -5], [31, -30], [40, -62], [50, -100], [60, -150],
];

function pole(x: number, z: number, i: number) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 9.2, 10), toon(P.pole));
  shaft.position.y = 4.6;
  g.add(shaft);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.09, 0.09), toon("#8F8A80"));
  arm.position.y = 8.4;
  g.add(arm);
  for (const ax of [-0.65, 0, 0.65]) {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.14, 8), toon("#E9EEF0"));
    ins.position.set(ax, 8.53, 0);
    g.add(ins);
  }
  if (i === 3) {
    // the transformer drum, and the cable down to the machine's socket box
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.7, 14), toon("#C9CED3"));
    drum.position.set(0, 7.2, -0.32);
    g.add(drum);
    const boxm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.12), toon("#C9CED3"));
    boxm.position.set(0, 1.4, 0.16);
    g.add(boxm);
  }
  // the yellow-and-black guard at the foot, and step bolts up the side
  const gcv = document.createElement("canvas");
  gcv.width = 64;
  gcv.height = 128;
  const gc = gcv.getContext("2d")!;
  for (let k = -4; k < 12; k++) {
    gc.fillStyle = k % 2 ? "#F2D04B" : "#283A5B";
    gc.beginPath();
    gc.moveTo(0, k * 16);
    gc.lineTo(64, k * 16 - 32);
    gc.lineTo(64, k * 16 - 16);
    gc.lineTo(0, k * 16 + 16);
    gc.fill();
  }
  const gt = new THREE.CanvasTexture(gcv);
  gt.colorSpace = THREE.SRGBColorSpace;
  gt.wrapS = THREE.RepeatWrapping;
  gt.repeat.set(3, 1);
  const guardM = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.2, 14, 1, true), new THREE.MeshToonMaterial({ map: gt, gradientMap: toon(P.body).gradientMap }));
  guardM.position.y = 0.6;
  g.add(guardM);
  for (let k = 0; k < 8; k++) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), toon("#8F8A80"));
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(k % 2 ? 0.16 : -0.16, 2.8 + k * 0.42, 0);
    g.add(bolt);
  }
  // pole number plate
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.02), toon("#F4ECD8"));
  plate.position.set(0, 2.2, 0.16);
  g.add(plate);
  g.position.set(x, 0, z);
  g.rotation.y = i >= 4 ? -0.4 - (i - 4) * 0.05 : 0;
  g.traverse((o) => ((o as THREE.Mesh).castShadow = true));
  return g;
}

function wires() {
  const mat = toon("#6E7391");
  const g = new THREE.Group();
  for (let i = 0; i < POLES.length - 1; i++) {
    const [x0, z0] = POLES[i];
    const [x1, z1] = POLES[i + 1];
    for (const [off, y] of [[-0.65, 8.6], [0, 8.6], [0.65, 8.6], [0, 7.4]] as [number, number][]) {
      const a = new THREE.Vector3(x0 + off * Math.cos(i >= 4 ? 0.4 : 0), y, z0);
      const b = new THREE.Vector3(x1 + off * Math.cos(i >= 3 ? 0.4 : 0), y, z1);
      const span = a.distanceTo(b);
      const sag = 0.012 * span + (y < 8 ? 0.35 : 0.2);
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 16; k++) {
        const t = k / 16;
        // a hanging cable's curve, close enough to a parabola at this sag
        const p = a.clone().lerp(b, t);
        p.y -= sag * 4 * t * (1 - t);
        pts.push(p);
      }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, y < 8 ? 0.016 : 0.011, 4), mat);
      g.add(tube);
    }
  }
  return g;
}

/* ---------- trees, hedges, clouds ---------- */

const LEAF: [string, string, string] = [P.leafLit, P.leafMid, P.leafShade];
const FAR_LEAF: [string, string, string] = ["#8DBE63", "#5F9A5C", "#3F7660"];

export const CAMPHOR = { x: 1.0, y: 6.4, z: -14 };

function trees() {
  const near: Puff[] = [];
  // the camphor: wide, flat-bottomed masses with sky between them
  for (const [dx, dy, dz, rx, ry, rz, n] of [
    [0, 0, 0, 3.0, 1.4, 2.6, 46],
    [-3.6, 0.9, -0.8, 2.2, 1.2, 2.0, 30],
    [3.4, 0.6, 0.8, 2.0, 1.1, 1.8, 26],
    [0.6, 2.3, -0.4, 2.0, 1.0, 1.7, 24],
    [-1.8, 3.0, 0.3, 1.3, 0.8, 1.2, 14],
  ])
    near.push(...heap(rnd, { x: CAMPHOR.x + dx, y: CAMPHOR.y + dy, z: CAMPHOR.z + dz, rx, ry, rz, count: n, size: [0.55, 1.0], tones: LEAF, sway: 0.03, flat: -0.45 }));

  const far: Puff[] = [];
  // broadleaf clumps along the far edge of the paddies
  for (let x = -260; x < 140; x += 10 + rnd() * 14) {
    const z = -78 - rnd() * 14 + (x > 30 ? (x - 30) * 0.5 : 0);
    const h = 4 + rnd() * 4;
    far.push(...heap(rnd, { x, y: h * 0.85, z, rx: 3.5 + rnd() * 2.5, ry: h * 0.5, rz: 3, count: 12, size: [1.4, 2.2], tones: FAR_LEAF, flat: -0.5 }));
  }
  // 屋敷林: tall trees behind each farmhouse
  for (const [hx, hz] of [[-112, -96], [72, -104]]) {
    for (let i = 0; i < 7; i++) {
      const x = hx - 14 + i * 4.8 + rnd() * 2, z = hz - 7 - rnd() * 4;
      const h = 9 + rnd() * 6;
      far.push(...heap(rnd, { x, y: h * 0.7, z, rx: 3.2, ry: h * 0.45, rz: 3, count: 14, size: [1.3, 2.1], tones: LEAF, flat: -0.6 }));
    }
  }
  const g = new THREE.Group();
  g.add(puffs(near, { fog: P.haze, near: 40, far: 420, wind: 1, lump: 0.35, edge: 0.3, part: 1, mass: 2.4 }));
  g.add(puffs(far, { fog: P.haze, near: 90, far: 700, wind: 0, lump: 0.5, edge: 0.3 }));

  // sugi cedars on the hill behind: dark, pointed, in a ragged row
  const cedar = new THREE.Group();
  // no fog on these: they are the darkest note in the picture, even at 160 m
  const cedarMat = new THREE.MeshToonMaterial({ color: "#1E4232", gradientMap: RAMP });
  const cedarShade = new THREE.MeshToonMaterial({ color: "#16342A", gradientMap: RAMP });
  cedarMat.onBeforeCompile = cedarShade.onBeforeCompile = halfFog;
  // sugi: tall, narrow, nearly flat-topped dark columns on bare trunks,
  // packed into groves on the rising ground. One lathe per tree with a
  // ragged profile, so no tree is a stack of cones.
  const bareTrunk = toon("#5A4A3E");
  // one grove only: the 鎮守の森, the shrine's wood, dense and tall
  for (let x = -128; x < -62; x += 1.1 + rnd() * 1.3) {
    const grove = 1 - Math.abs(x + 95) / 33;
    if (rnd() > 0.35 + grove) continue;
    const z = -150 - rnd() * 26 * (0.4 + grove);
    const h = 14 + rnd() * 6 + 10 * Math.max(0, grove);
    const w = h * (0.15 + rnd() * 0.05);
    const prof: THREE.Vector2[] = [new THREE.Vector2(0, h * 0.26)];
    for (let i = 0; i <= 9; i++) {
      const t = i / 9;
      const r = w * (1 - Math.pow(t, 1.1) * 0.9) * (0.82 + rnd() * 0.36);
      prof.push(new THREE.Vector2(r, h * (0.28 + t * 0.7)));
    }
    prof.push(new THREE.Vector2(0, h));
    const crown = new THREE.Mesh(new THREE.LatheGeometry(prof, 7), rnd() < 0.5 ? cedarMat : cedarShade);
    crown.position.set(x, 0, z);
    crown.rotation.y = rnd() * Math.PI;
    cedar.add(crown);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.12, w * 0.16, h * 0.3, 5), bareTrunk);
    tr.position.set(x, h * 0.15, z);
    cedar.add(tr);
  }
  g.add(cedar);
  bake(cedar);

  // the camphor's trunk and the limbs reaching into each mass
  const bark = toon("#8C7A6B");
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.55, 5.6, 10), bark);
  trunk.position.set(CAMPHOR.x, 2.8, CAMPHOR.z);
  trunk.castShadow = true;
  g.add(trunk);
  for (const [dx, dy, len] of [[-3.0, 0.9, 3.6], [2.9, 0.6, 3.4], [0.5, 2.2, 2.4], [-1.6, 2.8, 2.8]]) {
    const a = new THREE.Vector3(CAMPHOR.x, 4.4, CAMPHOR.z);
    const b = new THREE.Vector3(CAMPHOR.x + dx, CAMPHOR.y + dy - 0.6, CAMPHOR.z);
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, a.distanceTo(b), 7), bark);
    limb.position.copy(a).lerp(b, 0.5);
    limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    limb.castShadow = true;
    // the camera flies through this crown: a limb right at the lens steps aside
    limb.userData.seg = [a.clone(), b.clone()];
    g.add(limb);
    void len;
  }
  return g;
}

function clouds() {
  const list: Puff[] = [];
  const lit: [string, string, string] = [P.cloudLit, P.cloudMid, P.cloudShade];
  const base: [string, string, string] = [P.cloudMid, P.cloudShade, P.cloudBase];
  // one bulb of the cauliflower: a few big puffs. The whole tower shades as
  // one mass (bright on the sun side), and each bulb only shows at its edges,
  // where its own roundness turns away from the sun: the blue-grey creases
  let mass: [number, number, number] = [0, 0, 0];
  const lobe = (x: number, y: number, z: number, r: number, tones = lit) => {
    for (const p of heap(rnd, { x, y, z, rx: r * 0.7, ry: r * 0.6, rz: r * 0.6, count: 7, size: [r * 0.55, r * 0.8], tones, base })) {
      p.c = mass;
      list.push(p);
    }
  };
  const tower = (cx: number, cz: number, W: number, H: number, y0: number) => {
    mass = [cx, y0 + H * 0.3, cz];
    for (let x = -W * 0.55; x <= W * 0.55; x += W * 0.09) lobe(cx + x, y0 + W * 0.02, cz + (rnd() - 0.5) * W * 0.1, W * 0.075, base);
    const rows = 7;
    for (let k = 0; k < rows; k++) {
      const t = k / (rows - 1);
      const w = W * (0.5 - 0.26 * t) * (0.9 + rnd() * 0.2);
      const r = W * (0.1 + 0.03 * Math.sin(t * 3.1));
      const y = y0 + W * 0.08 + t * H;
      const lean = t * t * W * 0.14;
      const n = Math.max(2, Math.round((w * 2) / (r * 1.25)));
      for (let i = 0; i < n; i++) {
        const fx = n === 1 ? 0 : i / (n - 1) - 0.5;
        lobe(cx + lean + fx * w * 2 + (rnd() - 0.5) * r * 0.5, y + (rnd() - 0.3) * r * 0.5, cz + (rnd() - 0.5) * r * 0.9, r * (0.85 + rnd() * 0.3));
      }
      // small bulbs boiling off the sides, so the outline is never a smooth stack
      for (const side of [-1, 1]) lobe(cx + lean + side * (w + r * 0.7), y + r * (0.2 + rnd() * 0.5), cz, r * (0.4 + rnd() * 0.2));
    }
  };
  // the big one, where the opener looks first and behind the machine's right
  tower(980, -1750, 900, 760, 30);
  // a smaller one off to the left, further away
  tower(-760, -2300, 560, 420, 40);
  // a long low bank of cumulus along the hills, like the photos
  for (let i = 0; i < 26; i++) {
    const a = -1.25 + i * 0.1 + (rnd() - 0.5) * 0.05;
    const d = 2600 + rnd() * 400;
    const r = 34 + rnd() * 30;
    const x = Math.sin(a) * d, z = -Math.cos(a) * d;
    mass = [x, 50, z];
    lobe(x, 70 + rnd() * 25, z, r);
    if (rnd() < 0.6) lobe(x + r * 0.9, 95 + rnd() * 30, z, r * 0.7);
  }
  // two lone fair-weather clouds high up, so the blue has a scale
  mass = [-270, 500, -1300];
  lobe(-300, 520, -1300, 48);
  lobe(-240, 530, -1300, 36);
  mass = [380, 605, -900];
  lobe(380, 620, -900, 30);
  return puffs(list, { fog: P.skyLow, near: 2200, far: 9000, lump: 0.2, edge: 0.05, mass: 2.6, soft: true, base: [20, 170] });
}

/* a farmhouse: two storeys, pale walls, a dark wood band, a heavy grey
   kawara roof; beside it a barn with a red tin roof and a white greenhouse */
function gable(w: number, d: number, h: number, mat: THREE.Material) {
  const tri = new THREE.Shape();
  tri.moveTo(-d / 2 - 0.5, 0);
  tri.lineTo(d / 2 + 0.5, 0);
  tri.lineTo(0, h);
  tri.closePath();
  const g = new THREE.ExtrudeGeometry(tri, { depth: w + 1, bevelEnabled: false });
  g.translate(0, 0, -(w + 1) / 2);
  g.rotateY(Math.PI / 2);
  return new THREE.Mesh(g, mat);
}

function hamlet(x: number, z: number, rot: number) {
  const g = new THREE.Group();
  const wall = toon("#ECE7DA");
  const house = new THREE.Mesh(new THREE.BoxGeometry(11, 6.2, 7), wall);
  house.position.y = 3.1;
  g.add(house);
  const band = new THREE.Mesh(new THREE.BoxGeometry(11.05, 0.5, 7.05), toon("#5E4A3C"));
  band.position.y = 3.2;
  g.add(band);
  const roof = gable(11, 7, 3.0, toon("#59616B"));
  roof.position.y = 6.2;
  g.add(roof);
  // the road side: two floors of windows, the shutter boxes beside them, a porch roof
  const glass = toon("#3E4A58");
  const frame = toon("#C9C4B6");
  for (const [wx, wy, ww] of [[-3.6, 1.6, 2.2], [0.2, 1.6, 2.8], [3.6, 1.6, 1.6], [-3.2, 4.6, 1.8], [0.6, 4.6, 1.8], [3.8, 4.6, 1.2]]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.2, 1.3, 0.08), frame);
    f.position.set(wx, wy, 3.52);
    g.add(f);
    const w = new THREE.Mesh(new THREE.BoxGeometry(ww, 1.1, 0.1), glass);
    w.position.set(wx, wy, 3.53);
    g.add(w);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, 0.25), toon("#8C8478"));
    box.position.set(wx + ww / 2 + 0.4, wy, 3.6);
    g.add(box);
  }
  const porch = new THREE.Mesh(new THREE.BoxGeometry(5, 0.15, 1.4), toon("#59616B"));
  porch.position.set(-1.5, 2.9, 4.1);
  porch.rotation.x = 0.18;
  g.add(porch);
  const barn = new THREE.Mesh(new THREE.BoxGeometry(7, 3.8, 5), toon("#8C7A68"));
  barn.position.set(10, 1.9, 2);
  g.add(barn);
  const barnRoof = gable(7, 5, 1.6, toon("#A8403A"));
  barnRoof.position.set(10, 3.8, 2);
  g.add(barnRoof);
  // a vinyl greenhouse: a half pipe of milky plastic
  const gh = new THREE.Group();
  const skin = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 12, 16, 1, true, 0, Math.PI), new THREE.MeshToonMaterial({ color: "#E6EEF0", gradientMap: toon(P.body).gradientMap, side: THREE.DoubleSide }));
  skin.rotation.z = Math.PI / 2;
  gh.add(skin);
  for (let i = 0; i <= 6; i++) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.05, 4, 16, Math.PI), toon("#9AA3AC"));
    hoop.rotation.y = Math.PI / 2;
    hoop.position.x = -6 + i * 2;
    gh.add(hoop);
  }
  gh.position.set(-11, 0, 5);
  g.add(gh);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  return g;
}

/* ---------- props by the machine ---------- */

function bench() {
  const g = new THREE.Group();
  const wood = toon(P.wood);
  const frame = toon("#7D8894");
  for (const z of [-0.1, 0.1]) {
    const plank = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.04, 0.16, 2, 0.01), wood);
    plank.position.set(0, 0.44, z);
    g.add(plank);
  }
  // backrest: two planks on a steel frame
  for (const y of [0.62, 0.78]) {
    const back = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.1, 0.035, 2, 0.01), wood);
    back.position.set(0, y, -0.2);
    back.rotation.x = -0.12;
    g.add(back);
  }
  for (const x of [-0.62, 0.62]) {
    for (const [z, h] of [[0.16, 0.44], [-0.2, 0.86]] as [number, number][]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, 0.04), frame);
      leg.position.set(x, h / 2, z);
      g.add(leg);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.4), frame);
    rail.position.set(x, 0.42, -0.02);
    g.add(rail);
  }
  return g;
}

function bin(label: string, hole: "round" | "slot") {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.66, 0.34, 3, 0.05), toon("#3F78B8"));
  body.position.y = 0.33;
  g.add(body);
  const lid = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.045, 0.36, 2, 0.02), toon("#E9EEF0"));
  lid.position.y = 0.68;
  g.add(lid);
  const m = hole === "round" ? new THREE.Mesh(new THREE.CircleGeometry(0.05, 18), flat("#283A5B")) : new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.035), flat("#283A5B"));
  m.position.set(0, 0.56, 0.171);
  g.add(m);
  const cv = document.createElement("canvas");
  cv.width = 280;
  cv.height = 100;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#FAFAF6";
  c.fillRect(0, 0, 280, 100);
  c.fillStyle = "#2c5a8c";
  c.font = `800 40px ${roundFace()}`;
  c.textAlign = "center";
  c.fillText(label, 140, 66);
  const lt = new THREE.CanvasTexture(cv);
  lt.colorSpace = THREE.SRGBColorSpace;
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.1), new THREE.MeshToonMaterial({ map: lt, gradientMap: toon(P.body).gradientMap }));
  lbl.position.set(0, 0.4, 0.171);
  g.add(lbl);
  return g;
}

/* a white kei truck parked on the verge: the bed's side gates down on one side */
function keiTruck() {
  const g = new THREE.Group();
  const white = toon("#F2F3EF");
  const grey = toon("#B7C0C8");
  const tyre = toon("#5B6180");
  const cab = new THREE.Mesh(new RoundedBoxGeometry(1.0, 1.15, 1.4, 3, 0.08), white);
  cab.position.set(1.15, 0.95, 0);
  g.add(cab);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.5), toon("#9DBFC4"));
  glass.position.set(1.66, 1.2, 0);
  glass.rotation.y = Math.PI / 2;
  g.add(glass);
  // the face: two round lamps, a black bumper, and the yellow plate every kei truck wears
  const face = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, z: number) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(1.66, y, z);
    o.rotation.y = Math.PI / 2;
    g.add(o);
  };
  for (const z of [-0.46, 0.46]) face(new THREE.CircleGeometry(0.1, 16), toon("#F4EFC8"), 0.72, z);
  face(new THREE.PlaneGeometry(1.36, 0.14), toon("#3A3F4E"), 0.44, 0);
  face(new THREE.PlaneGeometry(0.34, 0.17), toon("#F2D04B"), 0.62, 0);
  face(new THREE.PlaneGeometry(0.5, 0.05), toon("#9AA3AD"), 0.78, 0);
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 1.4), grey);
  bed.position.set(-0.3, 0.62, 0);
  g.add(bed);
  for (const z of [-0.68, 0.68]) {
    const gate = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 0.04), white);
    gate.position.set(-0.3, 0.8, z);
    g.add(gate);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 1.4), white);
  tail.position.set(-1.24, 0.8, 0);
  g.add(tail);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 1.3), grey);
  guard.position.set(0.63, 1.0, 0);
  g.add(guard);
  for (const [x, z] of [[1.15, -0.62], [1.15, 0.62], [-0.85, -0.62], [-0.85, 0.62]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 16), tyre);
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.26, z);
    g.add(w);
  }
  // a few crates in the bed
  for (const [x, z] of [[-0.7, 0.3], [-0.2, -0.25]]) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.34), toon("#F2D04B"));
    crate.position.set(x, 0.8, z);
    g.add(crate);
  }
  return g;
}

function bike() {
  const g = new THREE.Group();
  const frameM = toon("#E4574B");
  const tyre = toon("#5B6180");
  const steel = toon(P.chromeMid);
  const R = 0.33;
  const wheel = (x: number) => {
    const w = new THREE.Mesh(new THREE.TorusGeometry(R, 0.018, 8, 40), tyre);
    w.position.set(x, R, 0);
    g.add(w);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 10), steel);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(x, R, 0);
    g.add(hub);
    for (let k = 0; k < 8; k++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, R * 2 - 0.04, 3), steel);
      s.position.set(x, R, 0);
      s.rotation.z = (k / 8) * Math.PI;
      g.add(s);
    }
  };
  wheel(-0.55);
  wheel(0.55);
  const tube = (a: [number, number], b: [number, number], r = 0.02, m = frameM) => {
    const A = new THREE.Vector3(a[0], a[1], 0);
    const B = new THREE.Vector3(b[0], b[1], 0);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), m);
    t.position.copy(A).lerp(B, 0.5);
    t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    g.add(t);
  };
  // a step-through frame: the low swoop, seat tube, chainstays, fork
  tube([-0.1, 0.36], [0.42, 0.78]);
  tube([-0.1, 0.36], [-0.16, 0.86]);
  tube([-0.1, 0.36], [-0.55, R], 0.014);
  tube([-0.16, 0.8], [-0.55, R], 0.012);
  tube([0.42, 0.78], [0.55, R], 0.018, steel);
  tube([0.42, 0.78], [0.38, 1.0], 0.016, steel);
  tube([0.28, 1.0], [0.5, 1.0], 0.014, steel);
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.05, 0.12, 2, 0.02), toon("#5B6180"));
  seat.position.set(-0.17, 0.89, 0);
  g.add(seat);
  const basket = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.2, 0.3, 2, 0.02), toon(P.chromeMid));
  basket.position.set(0.6, 0.9, 0);
  g.add(basket);
  const fender = new THREE.Mesh(new THREE.TorusGeometry(R + 0.03, 0.012, 6, 20, Math.PI * 0.8), steel);
  fender.position.set(-0.55, R, 0);
  fender.rotation.z = Math.PI * 0.15;
  g.add(fender);
  return g;
}

function mirror() {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.0, 8), toon("#F28C38"));
  post.position.y = 1.5;
  g.add(post);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 28), toon("#F28C38"));
  ring.position.set(0, 3.1, 0.06);
  g.add(ring);
  // a painted reflection, not a rendered one: road, sky, a bit of green
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#BFDDF0";
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = "#6DAA5A";
  c.fillRect(0, 60, 128, 30);
  c.fillStyle = "#9C9AA3";
  c.beginPath();
  c.moveTo(20, 128);
  c.quadraticCurveTo(70, 70, 128, 74);
  c.lineTo(128, 128);
  c.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.38, 28), new THREE.MeshBasicMaterial({ map: t }));
  face.position.set(0, 3.1, 0.07);
  g.add(face);
  return g;
}

function busStop() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.16, 14), toon(P.concrete));
  base.position.y = 0.08;
  g.add(base);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 8), toon("#ECEDEA"));
  post.position.y = 1.1;
  g.add(post);
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 256;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#FAFAF6";
  c.beginPath();
  c.arc(128, 128, 124, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#2F6FB8";
  c.lineWidth = 16;
  c.beginPath();
  c.arc(128, 128, 112, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = "#2F6FB8";
  c.fillRect(30, 150, 196, 40);
  c.textAlign = "center";
  c.fillStyle = "#1E2228";
  c.font = `800 62px ${roundFace()}`;
  c.fillText("田ノ上", 128, 126);
  c.fillStyle = "#FAFAF6";
  c.font = `800 28px ${roundFace()}`;
  c.fillText("バスてい", 128, 180);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  // printed on both faces, with a steel rim, facing the traffic both ways
  const face = new THREE.MeshToonMaterial({ map: t, gradientMap: toon(P.body).gradientMap });
  for (const side of [1, -1]) {
    const sign = new THREE.Mesh(new THREE.CircleGeometry(0.26, 28), face);
    sign.position.set(0, 2.15, 0.035 * side);
    if (side < 0) sign.rotation.y = Math.PI;
    g.add(sign);
  }
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 28), toon(P.chromeMid));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 2.15;
  g.add(rim);
  // the timetable: a white panel of small print in a frame
  const tc = document.createElement("canvas");
  tc.width = 128;
  tc.height = 180;
  const x = tc.getContext("2d")!;
  x.fillStyle = "#FAFAF6";
  x.fillRect(0, 0, 128, 180);
  x.fillStyle = "#283A5B";
  x.fillRect(0, 0, 128, 26);
  x.fillStyle = "#9AA3AE";
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) x.fillRect(14 + j * 38, 38 + i * 15, 6 + (i * 7 + j * 3) % 18, 6);
  const tt = new THREE.CanvasTexture(tc);
  tt.colorSpace = THREE.SRGBColorSpace;
  const table = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 0.03), [toon(P.chromeMid), toon(P.chromeMid), toon(P.chromeMid), toon(P.chromeMid), new THREE.MeshToonMaterial({ map: tt, gradientMap: toon(P.body).gradientMap }), new THREE.MeshToonMaterial({ map: tt, gradientMap: toon(P.body).gradientMap })]);
  table.position.set(0, 1.35, 0);
  g.add(table);
  return g;
}

function guardrail(x0: number, x1: number, z: number) {
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.3, 0.04), toon("#EEF0F0"));
  beam.position.set((x0 + x1) / 2, 0.62, z);
  g.add(beam);
  for (let x = x0 + 0.3; x < x1; x += 2) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 8), toon("#DADDDD"));
    p.position.set(x, 0.36, z - 0.06);
    g.add(p);
  }
  return g;
}

function pad() {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 320;
  const c = cv.getContext("2d")!;
  c.fillStyle = P.concrete;
  c.fillRect(0, 0, 512, 320);
  c.strokeStyle = "#B9B4A8";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(60, 0);
  c.lineTo(110, 90);
  c.lineTo(96, 180);
  c.lineTo(150, 320);
  c.moveTo(420, 320);
  c.lineTo(390, 220);
  c.lineTo(440, 120);
  c.stroke();
  // rain stains creeping in from the edges, darker where water sits
  for (let i = 0; i < 26; i++) {
    const side = i % 4;
    const t = ((i * 97) % 100) / 100;
    const x = side < 2 ? t * 512 : side === 2 ? 0 : 512;
    const y = side < 2 ? (side === 0 ? 0 : 320) : t * 320;
    const gr = c.createRadialGradient(x, y, 0, x, y, 30 + (i % 5) * 9);
    gr.addColorStop(0, "rgba(110,108,96,0.5)");
    gr.addColorStop(1, "rgba(140,138,124,0)");
    c.fillStyle = gr;
    c.fillRect(x - 80, y - 80, 160, 160);
  }
  // the power cable taped along the pad
  c.strokeStyle = "#3a3f52";
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(330, 40);
  c.lineTo(500, 10);
  c.stroke();

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 2.0), [toon(P.concrete), toon(P.concrete), new THREE.MeshToonMaterial({ map: t, gradientMap: toon(P.body).gradientMap }), toon(P.concrete), toon(P.concrete), toon(P.concrete)]);
  m.position.set(0.2, 0.03, 0.2);
  // the engine darkens it after dark, so the machine's light shows as a shape on it
  m.userData.pad = true;
  m.receiveShadow = true;
  return m;
}

export function world() {
  const g = new THREE.Group();
  g.add(ground());
  g.add(road());
  g.add(pad());
  g.add(ridgeRing(1500, 70, 60, P.mountainFar, 7));
  g.add(ridgeRing(900, 40, 45, "#8DB4C0", 11));
  g.add(hills());
  const fixed = new THREE.Group();
  POLES.forEach(([x, z], i) => fixed.add(pole(x, z, i)));
  fixed.add(wires());
  g.add(trees());
  g.add(clouds());
  g.add(
    grass([
      { x0: -12, x1: -2.0, z0: 1.35, z1: 1.75, n: 9 },
      { x0: 2.0, x1: 5.0, z0: 1.35, z1: 1.75, n: 3 },
      { x0: -9, x1: -2, z0: 5.9, z1: 6.6, n: 8 },
      { x0: -8, x1: 9, z0: -1.9, z1: -1.3, n: 12 },
      { x0: 2.9, x1: 4.0, z0: -2.0, z1: -1.2, n: 3 },
      { x0: -1.6, x1: 1.8, z0: 1.15, z1: 1.3, n: 3 },
    ]),
  );

  const props = new THREE.Group();
  const b = bench();
  b.position.set(2.3, 0.06, -0.45);
  b.rotation.y = -0.35;
  props.add(b);
  for (const [i, [lbl, hole]] of ([["あきかん", "round"], ["ペットボトル", "slot"]] as [string, "round" | "slot"][]).entries()) {
    const bn = bin(lbl, hole);
    bn.position.set(0.76 + i * 0.4, 0.06, 0.06);
    bn.rotation.y = -0.18;
    props.add(bn);
  }
  // left on its kickstand beside the machine: whoever rode it is somewhere nearby
  const bk = bike();
  bk.rotation.set(0, 0.12, 0);
  bk.position.set(-1.75, 0, -0.75);
  bk.rotateX(-0.1);
  props.add(bk);
  const mr = mirror();
  mr.position.set(16.5, 0, 0.2);
  mr.rotation.y = -0.9;
  props.add(mr);
  const bs = busStop();
  bs.position.set(-5.2, 0, 6.3);
  bs.rotation.y = Math.PI / 2 - 0.35;
  props.add(bs);
  const kt = keiTruck();
  kt.position.set(12.5, 0, 0.6);
  kt.rotation.y = Math.PI + 0.25;
    props.add(kt);
  props.add(guardrail(8.6, 13.6, 1.55));
  props.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  // the machine's power: a cable along the ground and up the pole
  const cablePts = [[0.45, 0.07, -0.3], [0.7, 0.02, -0.5], [3.0, 0.02, -1.4], [5.45, 0.02, -1.85], [5.5, 1.3, -1.75]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  fixed.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePts), 40, 0.012, 5), toon("#5B6180")));
  // two hamlets at the tree line: a farmhouse, its barn, a greenhouse,
  // trees planted round the yard against the wind (屋敷林)
  for (const [x, z, rot] of [[-112, -96, 0.12], [72, -104, -0.25]] as [number, number, number][]) {
    fixed.add(hamlet(x, z, rot));
  }
  fixed.add(props);
  g.add(fixed);
  // rice plants near the machine; the painted rows carry on beyond them
  g.add(rice({ x0: -24, x1: 26, z0: -22, z1: -2.9 }));
  g.add(rice({ x0: -14, x1: 20, z0: 9.4, z1: 16 }));
  g.add(
    weeds([
      { x0: -16, x1: 14, z0: 1.3, z1: 2.1 },
      { x0: -16, x1: -1.7, z0: -1.0, z1: 1.3 },
      { x0: 1.7, x1: 14, z0: -1.0, z1: 1.3 },
      { x0: -16, x1: 14, z0: -1.85, z1: -1.0 },
      { x0: -14, x1: 14, z0: 5.9, z1: 9.2 },
      // inside the road's bend, the corner nobody mows
      { x0: 6, x1: 18, z0: 4.8, z1: 12 },
    ], offRoad),
  );
  bake(fixed);
  return g;
}
