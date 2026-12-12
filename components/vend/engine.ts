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
import { currentLight, sunVector, type Light } from "./daylight";
import { sky } from "./sky";
import { U } from "./toon";
import { GROUND_TINT, world } from "./world";

export type Pose = { pos: THREE.Vector3; target: THREE.Vector3; fov: number; roll: number };

export type Engine = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  machine: Machine;
  pose: Pose;
  /** called every frame before drawing, with seconds since start and since last frame */
  onFrame: ((t: number, dt: number) => void) | null;
  /** which time of day the scene was lit for */
  light: Light;
  stats: () => { calls: number; tris: number };
  /** what is under a point on the canvas (-1..1 each way): a can's slug, "operator", or null */
  pick: (x: number, y: number) => string | null;
  dispose: () => void;
};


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

  const light = currentLight();
  const SUN = sunVector(light);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(light.haze, light.fog[0], light.fog[1]);
  scene.add(sky(light.skyTop, light.skyLow, light.stars));

  // sky light from above and ground light from below: that is the shadow colour
  scene.add(new THREE.HemisphereLight(light.hemiSky, light.hemiGround, light.hemi));
  const sun = new THREE.DirectionalLight(light.sunColor, light.sun);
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
  // the fields take the time's tint, softened: they are lit by the sky too
  GROUND_TINT.value.set(light.tint).lerp(new THREE.Color(1, 1, 1), 0.35);
  if (light.lamp > 0) {
    // the sign and the cans behind the glass are lit from inside
    m.group.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.MeshToonMaterial;
      if (!mat?.userData?.lit) return;
      mat.emissive.set("#ffffff").multiplyScalar(mat.userData.lit * light.lamp);
      mat.emissiveMap = mat.map;
      mat.needsUpdate = true;
    });
    // the machine's tubes light whatever stands in front of it, and nothing far
    const lamp = new THREE.PointLight("#E4F4FF", 1.6 * light.lamp, 5, 2);
    lamp.position.set(0, 0.45, 1.5);
    m.group.add(lamp);
  }

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 3000);
  const ray = new THREE.Raycaster();
  const targets: THREE.Object3D[] = [...m.samples.flatMap((s) => [s.mesh, s.button]), m.sticker];
  const pose: Pose = { pos: new THREE.Vector3(-4.6, 1.3, 5.0), target: new THREE.Vector3(0.9, 1.05, -0.6), fov: 30, roll: 0 };

  // every puff material wants the sun in view space each frame
  const puffMats: THREE.ShaderMaterial[] = [];
  const limbs: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (o.userData.seg) limbs.push(o);
    const mat = (o as THREE.Mesh).material as THREE.ShaderMaterial;
    if (!mat?.uniforms?.uSun) return;
    puffMats.push(mat);
    // trees fade to the haze, clouds to the horizon sky
    const toSky = mat.uniforms.uFog.value.getHexString() === new THREE.Color(P.skyLow).getHexString();
    mat.uniforms.uFog.value.set(toSky ? light.skyLow : light.haze);
    mat.uniforms.uTint.value.set(light.tint);
  });

  const engine: Engine = {
    renderer,
    scene,
    camera,
    machine: m,
    pose,
    onFrame: null,
    light,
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
  const seg = new THREE.Line3();
  const near = new THREE.Vector3();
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
    for (const l of limbs) {
      const [a, b] = l.userData.seg as [THREE.Vector3, THREE.Vector3];
      l.visible = seg.set(a, b).closestPointToPoint(pose.pos, true, near).distanceTo(pose.pos) > 1.1;
    }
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
