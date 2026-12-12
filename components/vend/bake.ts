/*
  Merge everything in a group that never moves into one mesh per material, so
  hundreds of small props cost a handful of draw calls. Instanced meshes and
  shader meshes (puffs, grass) are left alone.
*/
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function bake(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const buckets = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean; receive: boolean }>();
  const drop: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material)) return;
    if ((m.material as THREE.ShaderMaterial).isShaderMaterial) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    const keep = ["position", "normal", "uv"];
    for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(m.matrixWorld);
    const sig = m.material.uuid + "|" + Object.keys(g.attributes).sort().join(",");
    const b = buckets.get(sig) ?? { mat: m.material, geos: [], cast: m.castShadow, receive: m.receiveShadow };
    b.geos.push(g);
    buckets.set(sig, b);
    drop.push(m);
  });
  for (const m of drop) m.parent?.remove(m);
  const out = new THREE.Group();
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    out.add(mesh);
  }
  root.add(out);
  return out;
}
