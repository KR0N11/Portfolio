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
import { GROUND_TINT, WATER, world } from "./world";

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

/** morning mist: a low band lying in the paddies all round, thickest at the ground */
function mist(color: string) {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0, "rgba(255,255,255,0.92)");
  g.addColorStop(0.35, "rgba(255,255,255,0.7)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 8, 128);
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(70, 70, 7, 64, 1, true),
    new THREE.MeshBasicMaterial({ color, map: tex, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false }),
  );
  mesh.position.y = 2.2;
  mesh.renderOrder = 1;
  return mesh;
}

/** every value f gives for each object under root, flattened */
function collect<T>(root: THREE.Object3D, f: (o: THREE.Object3D) => T[]) {
  const out: T[] = [];
  root.traverse((o) => out.push(...f(o)));
  return out;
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
  let moths: THREE.Points | null = null;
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
  if (light.name === "morning") scene.add(mist(light.haze));
  const m = machine();
  m.group.rotation.y = -0.18;
  scene.add(m.group);
  // the fields take the time's tint, softened: they are lit by the sky too
  GROUND_TINT.value.set(light.tint).lerp(new THREE.Color(1, 1, 1), 0.35);
  // water is a mirror of the sky, divided back out of the tint so it isn't tinted twice
  WATER.value.set(light.skyLow).lerp(new THREE.Color(light.skyTop), 0.35).lerp(new THREE.Color(P.water), 0.3);
  const gt = GROUND_TINT.value;
  WATER.value.setRGB(WATER.value.r / Math.max(gt.r, 0.05), WATER.value.g / Math.max(gt.g, 0.05), WATER.value.b / Math.max(gt.b, 0.05));
  if (light.lamp > 0) {
    // the sign and the cans behind the glass are lit from inside
    const mats = (o: THREE.Object3D) => {
      const mm = (o as THREE.Mesh).material;
      return (Array.isArray(mm) ? mm : mm ? [mm] : []) as THREE.MeshToonMaterial[];
    };
    for (const mat of new Set(collect(m.group, mats))) {
      if (!mat.userData?.lit) continue;
      mat.emissive.set("#ffffff").multiplyScalar(mat.userData.lit * light.lamp);
      mat.emissiveMap = mat.map;
      mat.needsUpdate = true;
    }
    // the machine's tubes light whatever stands in front of it, and nothing far
    // the painted body falls into the dark; only what is lit from inside stays bright
    const dim = 1 - 0.3 * light.pool * light.pool;
    const darker = (mat: THREE.Material) => {
      const t = mat as THREE.MeshToonMaterial;
      if (!t.isMeshToonMaterial || t.userData.lit) return mat;
      const c = t.clone();
      c.color.multiplyScalar(dim);
      return c;
    };
    m.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(darker) : darker(mesh.material);
    });
    // the light it throws on the ground: flat, hard-edged shapes spreading
    // out from the lit face, mostly on the slab. No halo.
    const fan = (near: number, far: number, depth: number) => {
      const sh = new THREE.Shape();
      sh.moveTo(-near / 2, 0);
      sh.lineTo(near / 2, 0);
      sh.lineTo(far / 2, depth);
      sh.lineTo(-far / 2, depth);
      sh.closePath();
      return new THREE.ShapeGeometry(sh);
    };
    const poolMat = (o: number) =>
      new THREE.MeshBasicMaterial({ color: "#E6F1FF", transparent: true, opacity: o * light.pool, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false });
    for (const [near, far, depth, o, y] of [
      [0.95, 1.7, 1.15, 0.42, 0.072],
      [1.0, 2.3, 1.75, 0.13, 0.07],
    ]) {
      const pool = new THREE.Mesh(fan(near, far, depth), poolMat(o));
      pool.rotation.x = Math.PI / 2;
      pool.position.set(0, y, 0.36);
      m.group.add(pool);
    }
    if (light.name === "night") {
      // three moths circling the sign
      const mg = new THREE.BufferGeometry();
      mg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
      moths = new THREE.Points(mg, new THREE.PointsMaterial({ color: "#B8AC9A", size: 3, sizeAttenuation: false }));
      moths.frustumCulled = false;
      m.group.add(moths);
    }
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
    if (toSky) mat.uniforms.uTint.value.multiplyScalar(light.cloud);
  });
  // the mountains are flat colour: take the hour's tint, and sink into the night
  scene.traverse((o) => {
    if (!o.userData.ridge) return;
    const mat = ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).clone();
    mat.color.multiply(new THREE.Color(light.tint)).multiplyScalar(light.ridge);
    (o as THREE.Mesh).material = mat;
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
    if (moths) {
      const a = moths.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < 4; i++) {
        const w = t * (2.1 + i * 0.7) + i * 2.1;
        a.setXYZ(i, Math.sin(w) * (0.28 + 0.1 * i) + Math.sin(w * 3.7) * 0.04, 1.72 + Math.sin(w * 1.3) * 0.08, 0.42 + Math.cos(w) * 0.12);
      }
      a.needsUpdate = true;
    }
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
