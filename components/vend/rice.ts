/*
  Rice plants in the paddies near the machine: one instanced mesh of crossed
  cards, each card a clump of blades drawn on a canvas, cut out by alpha.
  Rows run along x like the planted rows; levees, the ditch and the road stay
  bare. Further out the ground shader's painted rows take over.
*/
import * as THREE from "three";
import { noInk } from "./ink";
import { seeded } from "./puff";
import { RAMP, U } from "./toon";

/** verge weeds: short mixed blades, white clover heads, the odd yellow */
function weedTexture(flowers: boolean) {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 64;
  const c = cv.getContext("2d")!;
  const r = seeded(13);
  const greens = ["#3C8A34", "#4FA03A", "#67B446", "#82C452"];
  for (let i = 0; i < 60; i++) {
    // a tuft, not a strip: roots bunched near the middle, tallest there
    const u = (r() + r() + r()) / 3 - 0.5;
    const x = 64 + u * 90;
    const h = (18 + r() * 36) * (1 - Math.abs(u) * 1.4);
    const lean = u * 50 + (r() - 0.5) * 14;
    c.fillStyle = greens[Math.floor(r() * 4)];
    c.beginPath();
    c.moveTo(x - 2, 64);
    c.quadraticCurveTo(x + lean * 0.4, 64 - h * 0.6, x + lean, 64 - h);
    c.quadraticCurveTo(x + lean * 0.4 + 1.2, 64 - h * 0.6, x + 2, 64);
    c.fill();
  }
  // only some tufts flower, and then a little bunch of one kind, in mixed sizes
  if (flowers) {
    c.fillStyle = "#EDEFE6";
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.arc(44 + r() * 40, 14 + r() * 18, 1.6 + r() * 2.4, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "#F2D74A";
    c.beginPath();
    c.arc(60 + r() * 10, 20 + r() * 8, 2.6, 0, Math.PI * 2);
    c.fill();
  }
  return bled(cv, [78, 154, 52]);
}

function clumpTexture() {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 128;
  const c = cv.getContext("2d")!;
  const r = seeded(31);
  // rice, painted: a flat body low down, and above it a fan of narrow upright
  // leaves that all reach about the same height, so the field top stays flat
  // and spiky. Rounded tops read as soybean; rice is always pointed.
  const leaf = (x: number, base: number, h: number, lean: number, w: number) => {
    c.beginPath();
    c.moveTo(x - w, base);
    c.quadraticCurveTo(x + lean * 0.35, base - h * 0.55, x + lean, base - h);
    c.quadraticCurveTo(x + lean * 0.35 + w * 0.5, base - h * 0.55, x + w, base);
    c.fill();
  };
  c.fillStyle = "#3F8A2C";
  c.fillRect(6, 70, 116, 58);
  // back leaves in the body colour, then the sunlit ones on top
  for (const [col, n, w] of [["#3F8A2C", 22, 3.2], ["#4E9A34", 20, 2.8], ["#6CC04A", 12, 2.2], ["#8ED45A", 5, 1.8]] as const) {
    c.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const x = 12 + r() * 104;
      const lean = (x - 64) * 0.45 + (r() - 0.5) * 12;
      leaf(x, 96 + r() * 20, 70 + r() * 18, lean, w);
    }
  }
  return bled(cv, [78, 154, 52]);
}

/**
  A canvas keeps no colour under see-through pixels, so they are black. When the
  GPU shrinks the texture for distant rice it averages that black in and the
  field turns olive. Copy the pixels out and give every see-through pixel the
  leaf colour, so the averages stay green.
*/
function bled(cv: HTMLCanvasElement, rgb: [number, number, number]) {
  const { width: w, height: h } = cv;
  const src = cv.getContext("2d")!.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const o = ((h - 1 - y) * w + x) * 4; // rows bottom-up, as WebGL reads them
      const a = src[i + 3];
      out[o] = a ? src[i] : rgb[0];
      out[o + 1] = a ? src[i + 1] : rgb[1];
      out[o + 2] = a ? src[i + 2] : rgb[2];
      out[o + 3] = a;
    }
  }
  const t = new THREE.DataTexture(out, w, h);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** is this ground point planted? Same grid as the ground shader's paddies. */
const h21 = (x: number, y: number) => {
  const v = Math.sin(x * 41.3 + y * 289.1) * 43758.5453;
  return v - Math.floor(v);
};
function planted(x: number, z: number) {
  if (!(z < -3.45 || z > 9.4)) return false;
  const row = Math.floor((z + 0.4) / 11);
  const cx = 11 + 22 * h21(row, 5), cz = 11;
  const qx = (x + 3 + h21(row, 9) * cx) / cx, qz = (z + 0.4) / cz;
  const fx = qx - Math.floor(qx), fz = qz - Math.floor(qz);
  const lev = Math.min(Math.min(fx, 1 - fx) * cx, Math.min(fz, 1 - fz) * cz);
  return lev > 0.6;
}

export function rice(opts: { x0: number; x1: number; z0: number; z1: number }) {
  const r = seeded(77);
  const spots: [number, number, number][] = [];
  // planted by machine: hills 0.3 m apart in rows 0.3 m apart, one height
  for (let z = opts.z0; z < opts.z1; z += 0.3) {
    for (let x = opts.x0; x < opts.x1; x += 0.3) {
      const px = x + (r() - 0.5) * 0.08, pz = z + (r() - 0.5) * 0.06;
      if (planted(px, pz)) spots.push([px, pz, 0.95 + r() * 0.08]);
    }
  }
  return cards(spots, clumpTexture(), 0.45, 0.62, r, true);
}

/** low weeds scattered over the verges: rects to fill, avoiding nothing else */
export function weeds(zones: { x0: number; x1: number; z0: number; z1: number }[], keep: (x: number, z: number) => boolean = () => true) {
  const r = seeded(19);
  const spots: [number, number, number][] = [];
  const bloom: [number, number, number][] = [];
  for (const zn of zones) {
    // tufts gather in clumps with plain lawn between, the way a verge grows back after mowing
    const clumps = Math.max(1, Math.round((zn.x1 - zn.x0) * (zn.z1 - zn.z0) * 0.35));
    for (let k = 0; k < clumps; k++) {
      const cx = zn.x0 + r() * (zn.x1 - zn.x0), cz = zn.z0 + r() * (zn.z1 - zn.z0);
      const n = 4 + Math.floor(r() * 9);
      const into = r() < 0.12 ? bloom : spots;
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.45;
        const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d * 0.7;
        if (x > zn.x0 && x < zn.x1 && z > zn.z0 && z < zn.z1 && keep(x, z)) into.push([x, z, 0.8 + r() * 0.7]);
      }
    }
  }
  const g = new THREE.Group();
  g.add(cards(spots, weedTexture(false), 0.55, 0.22, r, true));
  if (bloom.length) g.add(cards(bloom, weedTexture(true), 0.55, 0.22, r, true));
  return g;
}

function cards(spots: [number, number, number][], map: THREE.Texture, w: number, hgt: number, r: () => number, facing = false) {
  // two crossed cards, pivot at the root; or one card that always faces the
  // viewer, which reads as a drawn shape because its edge is never seen
  const a = new THREE.PlaneGeometry(w, hgt);
  a.translate(0, hgt / 2, 0);
  const geo = facing ? a : mergeTwo(a, a.clone().rotateY(Math.PI / 2.6));
  const mat = new THREE.MeshToonMaterial({ map, gradientMap: RAMP, alphaTest: 0.5, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    noInk(sh);
    // every card lit like the ground under it: flat paint, no per-blade shading
    sh.vertexShader = sh.vertexShader.replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, 1.0, 0.0);");
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 root = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        // a wave runs through the field, the same direction as the painted one
        float w = sin(uTime * 2.2 - root.x * 0.35 - root.z * 0.12) * 0.5 + 0.5;
        transformed.x += position.y * position.y * (0.06 + 0.22 * w);
        transformed.z += position.y * position.y * 0.08 * sin(uTime * 1.3 + root.x);`,
      );
    if (facing) {
      // place the card in view space: same root, but its corners laid out on the screen's axes
      sh.vertexShader = sh.vertexShader.replace(
        "#include <project_vertex>",
        `float sc = length(instanceMatrix[1].xyz);
        vec4 mvPosition = modelViewMatrix * vec4(root, 1.0);
        mvPosition.xy += transformed.xy * sc;
        gl_Position = projectionMatrix * mvPosition;`,
      );
    }
  };
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  spots.forEach(([x, z, s], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (r() - 0.5) * 0.5);
    m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s * (0.97 + r() * 0.06), s));
    mesh.setMatrixAt(i, m);
  });
  mesh.receiveShadow = true;
  return mesh;
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const k of ["position", "normal", "uv"]) {
    const A = a.attributes[k].array as Float32Array, B = b.attributes[k].array as Float32Array;
    const out = new Float32Array(A.length + B.length);
    out.set(A);
    out.set(B, A.length);
    g.setAttribute(k, new THREE.BufferAttribute(out, a.attributes[k].itemSize));
  }
  const ia = a.index!.array, ib = b.index!.array;
  const n = a.attributes.position.count;
  g.setIndex([...ia, ...Array.from(ib, (v) => v + n)]);
  return g;
}
