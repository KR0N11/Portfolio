/*
  Foxtail grass along the verges: crossed cards with blades and fuzzy seed
  heads drawn on a canvas, cut out by alpha, swaying from the top in the wind.
*/
import * as THREE from "three";
import { noInk } from "./ink";
import { seeded } from "./puff";
import { toon, U } from "./toon";

function bladeTexture() {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 256;
  const c = cv.getContext("2d")!;
  const r = seeded(9);
  const greens = ["#7FB552", "#5E9E4A", "#9CCB5A", "#6DAA5A"];
  for (let i = 0; i < 14; i++) {
    const x = 20 + r() * 88;
    const h = 120 + r() * 120;
    const lean = (r() - 0.5) * 50;
    c.fillStyle = greens[i % 4];
    c.beginPath();
    c.moveTo(x - 4, 256);
    c.quadraticCurveTo(x + lean * 0.3, 256 - h * 0.6, x + lean, 256 - h);
    c.quadraticCurveTo(x + lean * 0.3 + 3, 256 - h * 0.6, x + 4, 256);
    c.fill();
  }
  // two foxtail heads, drooping
  for (const [x, y, a] of [[44, 40, -0.5], [90, 70, 0.4]] as [number, number, number][]) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = "#C8D88A";
    for (let k = 0; k < 40; k++) {
      const t = k / 40;
      c.fillRect(-7 + r() * 14, t * 46, 2, 5);
    }
    c.fillStyle = "#A9C46E";
    c.fillRect(-2, 0, 4, 48);
    c.restore();
    c.strokeStyle = "#7FB552";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x + Math.sin(a) * 50, y + 46);
    c.quadraticCurveTo(x, 150, x - 6, 256);
    c.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function grass(spots: { x0: number; x1: number; z0: number; z1: number; n: number }[]) {
  const card = new THREE.PlaneGeometry(0.5, 1, 1, 2);
  card.translate(0, 0.5, 0);
  const cross = card.clone().rotateY(Math.PI / 2);
  const geo = new THREE.BufferGeometry();
  // two cards in an X
  const pos = [...card.attributes.position.array, ...cross.attributes.position.array];
  const uv = [...card.attributes.uv.array, ...cross.attributes.uv.array];
  const nrm = [...card.attributes.position.array].map((_, i) => (i % 3 === 1 ? 1 : 0));
  const idx = [...card.index!.array, ...[...cross.index!.array].map((i) => i + card.attributes.position.count)];
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  // normals point up so the cards light like the ground they grow from
  geo.setAttribute("normal", new THREE.Float32BufferAttribute([...nrm, ...nrm], 3));
  geo.setIndex(idx);

  const mat = toon("#ffffff", { map: bladeTexture(), alphaTest: 0.5, side: THREE.DoubleSide });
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
        vec3 root = vec3(instanceMatrix[3].x, 0.0, instanceMatrix[3].z);
        float gust = sin(uTime * 1.6 + root.x * 0.7 + root.z * 0.3) * 0.6 + sin(uTime * 3.1 + root.x * 2.1) * 0.25;
        transformed.x += position.y * position.y * gust * 0.18;`,
      );
  };
  const r = seeded(77);
  const total = spots.reduce((a, s) => a + s.n, 0);
  const mesh = new THREE.InstancedMesh(geo, mat, total);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  let i = 0;
  for (const s of spots)
    for (let k = 0; k < s.n; k++) {
      const h = 0.22 + r() * 0.36;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI);
      m.compose(new THREE.Vector3(s.x0 + r() * (s.x1 - s.x0), 0, s.z0 + r() * (s.z1 - s.z0)), q, new THREE.Vector3(h * 1.1, h, h * 1.1));
      mesh.setMatrixAt(i++, m);
    }
  mesh.receiveShadow = true;
  return mesh;
}
