/*
  The renderer, lights, camera and loop. It builds the world and the machine,
  then draws every frame. What the camera does is decided elsewhere; this file
  only reads a pose { pos, target, fov, roll } and applies it.
*/
import * as THREE from "three";
import { ITEMS } from "./items";
import { roundFace } from "./labels";
import { machine, type Machine } from "./machine";
import { P } from "./palette";
import { sky } from "./sky";
import { U } from "./toon";
import { world } from "./world";

export type Pose = { pos: THREE.Vector3; target: THREE.Vector3; fov: number; roll: number };

export type Engine = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  machine: Machine;
  pose: Pose;
  /** called every frame before drawing, with seconds since start and since last frame */
  onFrame: ((t: number, dt: number) => void) | null;
  stats: () => { calls: number; tris: number };
  /** what is under a point on the canvas (-1..1 each way): a can's slug, "operator", or null */
  pick: (x: number, y: number) => string | null;
  dispose: () => void;
};

/** the sun: low, from camera-left and a little behind, 16:30 */
export const SUN = new THREE.Vector3(-0.72, 0.5, 0.48).normalize();

async function fontsReady() {
  const glyphs = "pingdropPD-2006ピンドロップつめた〜いあったか〜いとりだしぐち管理者Operator/チュンチュン田ノ上" + ITEMS.map((i) => i.name + i.drink + (i.kana ?? "") + i.tag).join("");
  try {
    await Promise.all([
      document.fonts.load(`800 40px ${roundFace()}`, glyphs),
      document.fonts.load(`700 40px ${roundFace()}`, glyphs),
    ]);
  } catch {
    /* draw with the fallback face rather than not at all */
  }
}

export async function createEngine(canvas: HTMLCanvasElement): Promise<Engine> {
  await fontsReady();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const phone = Math.min(innerWidth, innerHeight) < 700;
  renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.5 : 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(P.haze, 70, 650);
  scene.add(sky());

  // sky light is lilac from above and green from the ground: that is the shadow colour
  scene.add(new THREE.HemisphereLight("#B9BDF0", "#B5CF98", 1.55));
  const sun = new THREE.DirectionalLight("#FFE4BC", 2.35);
  sun.position.copy(SUN).multiplyScalar(30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -9;
  sc.right = 9;
  sc.top = 9;
  sc.bottom = -6;
  sc.near = 1;
  sc.far = 80;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  scene.add(world());
  const m = machine();
  m.group.rotation.y = -0.18;
  scene.add(m.group);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 3000);
  const ray = new THREE.Raycaster();
  const targets: THREE.Object3D[] = [...m.samples.flatMap((s) => [s.mesh, s.button]), m.sticker];
  const pose: Pose = { pos: new THREE.Vector3(-4.6, 1.3, 5.0), target: new THREE.Vector3(0.9, 1.05, -0.6), fov: 30, roll: 0 };

  // every puff material wants the sun in view space each frame
  const puffMats: THREE.ShaderMaterial[] = [];
  scene.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.ShaderMaterial;
    if (mat?.uniforms?.uSun) puffMats.push(mat);
  });

  const engine: Engine = {
    renderer,
    scene,
    camera,
    machine: m,
    pose,
    onFrame: null,
    stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
    pick: (x, y) => {
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      const hit = ray.intersectObjects(targets, false)[0];
      return (hit?.object.userData.slug as string) ?? null;
    },
    dispose: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
    },
  };

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const sunView = new THREE.Vector3();
  const t0 = performance.now();
  let last = t0;
  let raf = 0;
  const frame = (now: number) => {
    const t = (now - t0) / 1000;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    U.uTime.value = t;
    engine.onFrame?.(t, dt);
    camera.position.copy(pose.pos);
    camera.up.set(0, 1, 0);
    camera.lookAt(pose.target);
    if (pose.roll) camera.rotateZ(pose.roll);
    if (camera.fov !== pose.fov) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    sunView.copy(SUN).transformDirection(camera.matrixWorldInverse);
    for (const mat of puffMats) {
      mat.uniforms.uSun.value.copy(sunView);
      mat.uniforms.uTime.value = t;
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return engine;
}
