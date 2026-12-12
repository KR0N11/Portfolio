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
import { flat, outline, toon, U } from "./toon";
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
          return step(0.62, n) * smoothstep(9.0, 16.0, length(p));
        }
        vec3 groundColor(vec2 p) {
          // the irrigation ditch behind the pad: concrete lips, a strip of water
          float dz = p.y + 2.3;
          if (abs(dz) < 0.42 && p.x < 22.0) return abs(dz) < 0.26 ? uWater * (0.9 + 0.1 * step(0.8, n21(vec2(p.x * 1.5 - uTime * 0.6, 0.0)))) : uConcrete;
          // paddies behind the machine's line and across the road
          // the worn dirt where people step off the road to the machine
          vec2 wp = vec2(p.x + 0.1, p.y - 1.5);
          float worn = 1.0 - step(0.55, length(wp * vec2(0.55, 1.6)) + 0.25 * n21(p * 6.0));
          float paddy = step(p.y, -2.6) + step(9.0, p.y);
          vec3 g = uGrass * (0.9 + 0.12 * n21(p * 0.45) + 0.04 * h21(floor(p * 3.0)));
          // the verge is weeds, not lawn: darker clumps and lighter clover patches
          g *= 0.88 + 0.2 * n21(p * 2.3) * (1.0 - smoothstep(0.3, 0.8, fwidth(p.x * 2.3)));
          g = mix(g, g * vec3(1.12, 1.1, 0.92), step(0.72, n21(p * 0.9 + 3.1)) * 0.6);
          g = mix(g, vec3(0.56, 0.5, 0.36), worn * 0.7);
          if (paddy < 0.5) return g;
          vec2 cell = vec2(17.0, 11.0);
          vec2 q = (p + vec2(3.0, 0.4)) / cell;
          vec2 id = floor(q), f = fract(q);
          vec2 lev = min(f, 1.0 - f) * cell;
          if (min(lev.x, lev.y) < 0.4) return uLevee;
          float h = h21(id);
          // each field planted a little differently: the patchwork
          vec3 rice = mix(uRice, uRiceDeep, h * 0.8);
          // young plots are paler and yellower; one in ten is a fallow, weedy olive
          if (h > 0.9) rice = mix(rice, vec3(0.55, 0.78, 0.30), 0.45);
          else if (h > 0.86) rice = mix(rice, vec3(0.42, 0.58, 0.26), 0.6);
          // rows run one way or the other per plot, faded out where they would shimmer
          float along = h21(id + 7.0) > 0.6 ? p.y : p.x;
          float aa = fwidth(along / 0.34);
          float row = step(0.55, fract(along / 0.34 + h * 3.0)) * (1.0 - smoothstep(0.25, 0.7, aa));
          rice = mix(rice, uRiceDeep * 0.92, row * (h > 0.86 && h <= 0.9 ? 0.1 : 0.3 + 0.25 * h21(id + 3.0)));
          // wind running over the rice: long soft bands, the leaves turning their pale undersides up
          float wave = n21(vec2(p.x * 0.05 + uTime * 0.35, p.y * 0.12 + uTime * 0.08));
          rice = mix(rice, rice * vec3(1.18, 1.12, 0.9), smoothstep(0.55, 0.8, wave) * 0.55);
          rice = mix(rice, uRiceDeep * 0.85, smoothstep(0.45, 0.2, wave) * 0.35);
          // a few plots still flooded, rice just poking through: they hold the sky
          if (h < 0.05) {
            float glint = step(0.93, n21(vec2(p.x * 0.6 + uTime * 0.3, p.y * 3.0)));
            rice = mix(uWater * (1.0 + 0.12 * glint), rice, 0.18 + 0.35 * row);
          }
          return rice;
        }`,
      )
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = groundColor(vW.xz) * uTint;")
      // cloud shadows take the sun away, like a real shadow
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.directDiffuse *= 1.0 - 0.45 * cloudShadow(vW.xz);");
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
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    pos.push(x, -2, z, x, heights[i], z);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const ridge = new THREE.Mesh(g, flat(color, { side: THREE.DoubleSide, fog: false }));
  // unlit, so the time of day recolours it directly (engine.ts)
  ridge.userData.ridge = true;
  return ridge;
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
  // a few low shrubs along the ditch, not a hedge
  for (const [x, z, r] of [[-3.8, -1.7, 0.5], [4.6, -2.3, 0.55], [8.0, -2.5, 0.7]])
    near.push(...heap(rnd, { x, y: r * 0.55, z, rx: r * 1.5, ry: r * 0.65, rz: r, count: 10, size: [0.28, 0.45], tones: LEAF, sway: 0.02, flat: -0.6 }));

  const far: Puff[] = [];
  // broadleaf clumps along the far edge of the paddies
  for (let x = -260; x < 140; x += 10 + rnd() * 14) {
    const z = -78 - rnd() * 14 + (x > 30 ? (x - 30) * 0.5 : 0);
    const h = 4 + rnd() * 4;
    far.push(...heap(rnd, { x, y: h * 0.85, z, rx: 3.5 + rnd() * 2.5, ry: h * 0.5, rz: 3, count: 12, size: [1.4, 2.2], tones: FAR_LEAF, flat: -0.5 }));
  }
  const g = new THREE.Group();
  g.add(puffs(near, { fog: P.haze, near: 40, far: 420, wind: 1, lump: 0.55, edge: 0.3, part: 1 }));
  g.add(puffs(far, { fog: P.haze, near: 90, far: 700, wind: 0, lump: 0.5, edge: 0.3 }));

  // sugi cedars on the hill behind: dark, pointed, in a ragged row
  const cedar = new THREE.Group();
  const cedarMat = toon("#2E5A47");
  const cedarShade = toon("#264F3E");
  // sugi: tall, narrow, nearly flat-topped dark columns on bare trunks,
  // packed into groves on the rising ground. One lathe per tree with a
  // ragged profile, so no tree is a stack of cones.
  const bareTrunk = toon("#5A4A3E");
  for (let x = -230; x < 80; x += 1.3 + rnd() * 1.8) {
    const grove = Math.sin(x / 23) + 0.6 * Math.sin(x / 9.0 + 1.3);
    if (grove < 0.35 || rnd() < 0.25) continue;
    const z = -148 - rnd() * 22 - 6 * Math.max(0, grove);
    const h = 13 + rnd() * 7 + 7 * Math.max(0, grove);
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
  // the cumulonimbus, as in the reference photos: a flat grey-blue base, a
  // tower built of many small round bulbs (the cauliflower), brilliant white
  // where the sun hits and cool blue-grey in the folds
  const tower = (x: number, z: number, s: number) => {
    const lift = -95 * s;
    list.push(...heap(rnd, { x, y: 120 * s + lift, z, rx: 170 * s, ry: 20 * s, rz: 70 * s, count: 110, size: [12 * s, 22 * s], tones: base, flat: -0.2 }));
    const tiers: [number, number, number, number, number][] = [
      [0, 170, 125, 48, 220],
      [-8, 235, 100, 52, 200],
      [-18, 300, 82, 46, 170],
      [-30, 360, 62, 38, 130],
      [-40, 410, 44, 28, 80],
    ];
    for (const [dx, y, r, ry, n] of tiers) {
      list.push(...heap(rnd, { x: x + dx * s, y: y * s + lift, z, rx: r * s, ry: ry * s, rz: r * 0.7 * s, count: n, size: [7 * s, 17 * s], tones: lit, base }));
    }
    // side towers that boil off the main one
    list.push(...heap(rnd, { x: x + 120 * s, y: 200 * s + lift, z: z + 30 * s, rx: 55 * s, ry: 60 * s, rz: 45 * s, count: 110, size: [7 * s, 15 * s], tones: lit, base }));
    list.push(...heap(rnd, { x: x - 135 * s, y: 175 * s + lift, z: z - 20 * s, rx: 50 * s, ry: 45 * s, rz: 40 * s, count: 90, size: [7 * s, 14 * s], tones: lit, base }));
  };
  tower(1000, -1500, 2.0);
  tower(-700, -1700, 1.5);
  tower(1700, -500, 1.1);
  // a long low bank of cumulus along the horizon, like the photos
  for (let i = 0; i < 14; i++) {
    const a = -0.9 + i * 0.22 + (rnd() - 0.5) * 0.1;
    const d = 1500 + rnd() * 300;
    const s = 0.7 + rnd() * 0.6;
    list.push(...heap(rnd, { x: Math.sin(a) * d, y: 90 * s, z: -Math.cos(a) * d, rx: 90 * s, ry: 28 * s, rz: 40 * s, count: 50, size: [9 * s, 18 * s], tones: lit, base, flat: -0.3 }));
  }
  // fair-weather cumulus elsewhere, so the sky is never one empty colour
  for (const [x, y, z, s] of [[420, 170, -420, 0.8], [-200, 240, 500, 1.2], [600, 200, 250, 1], [-650, 180, 300, 0.9], [100, 260, 700, 1.1]]) {
    list.push(...heap(rnd, { x, y, z, rx: 70 * s, ry: 22 * s, rz: 40 * s, count: 60, size: [8 * s, 16 * s], tones: lit, base }));
  }
  return puffs(list, { fog: P.skyLow, near: 2200, far: 6000, lump: 0.45, edge: 0.1, mass: 0.75 });
}

/* a farmhouse: pale walls, a dark wood band, a gabled tin roof */
function farmhouse(x: number, z: number, rot: number, roof: string, w: number) {
  const g = new THREE.Group();
  const d = w * 0.62, h = w * 0.36;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon("#E9E4D6"));
  walls.position.y = h / 2;
  g.add(walls);
  const band = new THREE.Mesh(new THREE.BoxGeometry(w * 1.01, h * 0.28, d * 1.01), toon("#6B5546"));
  band.position.y = h * 0.14;
  g.add(band);
  const tri = new THREE.Shape();
  tri.moveTo(-d / 2 - 0.4, 0);
  tri.lineTo(d / 2 + 0.4, 0);
  tri.lineTo(0, h * 0.75);
  tri.closePath();
  const rg = new THREE.ExtrudeGeometry(tri, { depth: w + 0.8, bevelEnabled: false });
  rg.translate(0, 0, -(w + 0.8) / 2);
  rg.rotateY(Math.PI / 2);
  const r = new THREE.Mesh(rg, toon(roof));
  r.position.y = h;
  g.add(r);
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
  outline(body, "#2c5a8c", 0.005);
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
  outline(cab, "#B7C0C8", 0.008);
  g.add(cab);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.5), toon("#9DBFC4"));
  glass.position.set(1.66, 1.2, 0);
  glass.rotation.y = Math.PI / 2;
  g.add(glass);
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
  outline(basket, P.chromeDark, 0.004);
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
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 8), toon(P.chromeMid));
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
  c.fillStyle = "#E0463C";
  c.beginPath();
  c.arc(128, 128, 124, Math.PI, 0);
  c.fill();
  c.fillStyle = "#FAFAF6";
  c.font = `800 52px ${roundFace()}`;
  c.textAlign = "center";
  c.fillText("BUS", 128, 106);
  c.fillStyle = "#283A5B";
  c.font = `800 40px ${roundFace()}`;
  c.fillText("田ノ上", 128, 190);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.CircleGeometry(0.26, 28), new THREE.MeshToonMaterial({ map: t, gradientMap: toon(P.body).gradientMap, side: THREE.DoubleSide }));
  sign.position.set(0, 2.15, 0.04);
  g.add(sign);
  const table = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 0.02), toon("#FAFAF6"));
  table.position.set(0, 1.35, 0.04);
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
  m.receiveShadow = true;
  return m;
}

export function world() {
  const g = new THREE.Group();
  g.add(ground());
  g.add(road());
  g.add(pad());
  g.add(ridgeRing(1500, 70, 60, P.mountainFar, 7));
  g.add(ridgeRing(900, 28, 30, P.mountainNear, 11));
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
  bs.rotation.y = Math.PI - 0.2;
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
  // farmhouses at the tree line, tin roofs in the colours you see from a train
  for (const [x, z, rot, roof, w] of [
    [-120, -95, 0.1, "#3F6FA0", 9],
    [-96, -102, -0.2, "#9E4638", 7],
    [60, -110, 0.3, "#5A6E7E", 10],
    [84, -96, 0.05, "#3F6FA0", 6],
    [-40, -140, -0.1, "#9E4638", 8],
    [140, -150, 0.2, "#3F6FA0", 9],
  ] as [number, number, number, string, number][]) {
    fixed.add(farmhouse(x, z, rot, roof, w));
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
    ]),
  );
  bake(fixed);
  return g;
}
