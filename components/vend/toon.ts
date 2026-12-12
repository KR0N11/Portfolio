/*
  Cel shading. Every solid thing uses MeshToonMaterial with a 3-step ramp:
  lit, mid, shade. The sun is the only direct light; where it is blocked only
  the lilac sky light is left, so shadows come out lilac, never black.
*/
import * as THREE from "three";

function ramp(steps: number[]) {
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  const t = new THREE.DataTexture(data, steps.length, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

export const RAMP = ramp([70, 175, 255]);
/** cans are round and small: a softer four-step ramp so the bands don't read as facets */
export const CAN_RAMP = ramp([120, 175, 220, 255]);

/** shared per-frame values: the engine writes, world shaders read */
export const U = { uTime: { value: 0 } };

const cache = new Map<string, THREE.MeshToonMaterial>();

/** a cel-shaded material, shared per colour */
export function toon(color: string, extra: THREE.MeshToonMaterialParameters = {}) {
  const key = color + JSON.stringify(Object.keys(extra));
  if (!Object.keys(extra).length && cache.has(key)) return cache.get(key)!;
  const m = new THREE.MeshToonMaterial({ color, gradientMap: RAMP, ...extra });
  if (!Object.keys(extra).length) cache.set(key, m);
  return m;
}

/** a flat colour that ignores light: lamps, paint seen edge-on, far hills */
export const flat = (color: string, extra: THREE.MeshBasicMaterialParameters = {}) =>
  new THREE.MeshBasicMaterial({ color, ...extra });

/**
  An ink line round a shape: the same mesh drawn again, pushed out along its
  normals and showing only its back faces. Tinted, not black.
*/
export function outline(mesh: THREE.Mesh, color: string, width = 0.006) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace(
      "#include <begin_vertex>",
      `vec3 transformed = position + normalize(normal) * ${width.toFixed(4)};`,
    );
  };
  const hull = new THREE.Mesh(mesh.geometry, m);
  hull.raycast = () => {};
  mesh.add(hull);
  return hull;
}

/** cast and receive shadows down a whole group */
export function shadows(o: THREE.Object3D, cast = true, receive = true) {
  o.traverse((c) => {
    const m = (c as THREE.Mesh).material;
    const hull = m instanceof THREE.MeshBasicMaterial && m.side === THREE.BackSide;
    if ((c as THREE.Mesh).isMesh && !hull) {
      c.castShadow = cast;
      c.receiveShadow = receive;
    }
  });
}
