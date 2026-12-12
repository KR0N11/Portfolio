/*
  The camera and everything that moves on purpose. It owns one state at a time:

    opener -> front -> (press) dispense -> reading -> (close) closing -> front

  The opener rides a gust: down from the clouds, through the camphor's crown,
  along the road to the wide shot, then up to the machine at eye height.
  Pressing a button crouches the camera to the pickup flap; the can drops,
  the flap swings, the can rises toward you and its tab pops.
  Any input during the opener skips to the end; a second click during a
  dispense jumps straight to reading.
*/
import * as THREE from "three";
import type { Engine } from "./engine";
import { ITEMS } from "./items";
import type { Sample } from "./machine";

export type State = "opener" | "front" | "dispense" | "reading" | "closing";

type Key = { t: number; pos: [number, number, number]; look: [number, number, number]; fov: number };

const ease = {
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  out: (x: number) => 1 - Math.pow(1 - x, 3),
  outBack: (x: number) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2),
  in: (x: number) => x * x * x,
};
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** 1D value noise in [-1, 1] */
function n1(x: number) {
  const i = Math.floor(x);
  const f = x - i;
  const h = (k: number) => {
    const s = Math.sin(k * 127.1) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}

export type Director = {
  state: () => State;
  /** buy a can (or open the operator sticker): runs the whole dispense */
  request: (slug: string) => void;
  /** put the can down and go back to the machine */
  close: () => void;
  skip: () => void;
  hover: (slug: string | null) => void;
  /** pointer in -1..1, for a small look-around */
  look: (x: number, y: number) => void;
  onState: ((s: State, slug: string | null) => void) | null;
  /** where on screen the opened can is, for the panel to line up with */
  canRect: () => { x: number; y: number } | null;
};

export function createDirector(e: Engine, opts: { skipOpener: boolean; reduced: boolean; phone: boolean }): Director {
  const M = e.machine.group;
  const local = (x: number, y: number, z: number) => M.localToWorld(new THREE.Vector3(x, y, z));
  M.updateMatrixWorld(true);

  /* ---------- poses ---------- */
  const WIDE = opts.phone
    ? { pos: new THREE.Vector3(-1.6, 1.25, 7.2), look: new THREE.Vector3(0.1, 1.2, 0), fov: 44 }
    : { pos: new THREE.Vector3(-2.6, 1.2, 8.0), look: new THREE.Vector3(0.3, 1.12, 0), fov: 28 };

  /** eye height in front of the window, far enough back that it all fits */
  const front = () => {
    const vfov = opts.phone ? 50 : 36;
    const aspect = e.camera.aspect || 1.6;
    const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(vfov / 2)) * aspect);
    const d = Math.max(0.56 / Math.tan(hf / 2), 0.5 / Math.tan(THREE.MathUtils.degToRad(vfov / 2))) * 1.06;
    const c = new THREE.Vector3(-0.07, 1.36, 0.3);
    const dir = new THREE.Vector3(-0.1, 0.06, 1).normalize();
    return { pos: local(c.x + dir.x * d, c.y + dir.y * d, c.z + dir.z * d), look: local(c.x, c.y - 0.02, c.z), fov: vfov };
  };
  /** crouched at the pickup flap */
  const FLAP = () => ({ pos: local(0.05, 0.5, 1.05), look: local(0, 0.3, 0.3), fov: 42 });
  /** the can held up, the label about to unroll */
  const HELD = () => ({ pos: local(0.02, 0.62, 1.02), look: local(0.0, 0.58, 0.55), fov: 40 });

  /* ---------- the opener's path ---------- */
  const F = front();
  const scale = opts.phone ? 0.78 : 1;
  const keys: Key[] = ([
    { t: 0, pos: [-34, 40, 34], look: [-12, 7, -8], fov: 52 },
    { t: 0.85, pos: [-19, 15, 2], look: [-12.5, 6.5, -8.5], fov: 56 },
    { t: 1.45, pos: [-13.2, 7.0, -5.6], look: [-10.5, 5.6, -10.5], fov: 62 },
    { t: 1.95, pos: [-10.6, 4.2, -4.0], look: [-4, 1.6, 1.5], fov: 56 },
    { t: 2.75, pos: [-6.5, 1.8, 5.2], look: [-0.6, 1.2, 0.8], fov: 40 },
    { t: 3.7, pos: WIDE.pos.toArray() as [number, number, number], look: WIDE.look.toArray() as [number, number, number], fov: WIDE.fov },
    { t: 4.5, pos: WIDE.pos.clone().lerp(F.pos, 0.12).toArray() as [number, number, number], look: WIDE.look.clone().lerp(F.look, 0.2).toArray() as [number, number, number], fov: WIDE.fov + 1 },
    { t: 5.6, pos: F.pos.toArray() as [number, number, number], look: F.look.toArray() as [number, number, number], fov: F.fov },
  ] as Key[]).map((k) => ({ ...k, t: k.t * scale }));
  const END = keys[keys.length - 1].t;
  const posCurve = new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k.pos)), false, "centripetal");
  const lookCurve = new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k.look)), false, "centripetal");
  /** key time -> curve parameter, so each key is reached at its own time */
  const param = (t: number) => {
    const n = keys.length - 1;
    for (let i = 0; i < n; i++) {
      if (t <= keys[i + 1].t) {
        const f = (t - keys[i].t) / (keys[i + 1].t - keys[i].t);
        return (i + f) / n;
      }
    }
    return 1;
  };
  const fovAt = (t: number) => {
    for (let i = 0; i < keys.length - 1; i++)
      if (t <= keys[i + 1].t) return THREE.MathUtils.lerp(keys[i].fov, keys[i + 1].fov, ease.inOut((t - keys[i].t) / (keys[i + 1].t - keys[i].t)));
    return keys[keys.length - 1].fov;
  };

  /* ---------- state ---------- */
  let state: State = opts.skipOpener || opts.reduced ? "front" : "opener";
  let clock = 0;
  let stateT = 0;
  let active: Sample | null = null;
  let activeSlug: string | null = null;
  let held: THREE.Mesh | null = null;
  let tab: THREE.Mesh | null = null;
  let fizz: THREE.Points | null = null;
  let hovered: Sample | null = null;
  const lookAt = new THREE.Vector2();
  const lookSm = new THREE.Vector2();
  /** a pose tween: from where the camera is now to a target pose */
  let tween: { from: { pos: THREE.Vector3; look: THREE.Vector3; fov: number }; to: () => { pos: THREE.Vector3; look: THREE.Vector3; fov: number }; t0: number; dur: number; ease: (x: number) => number } | null = null;
  const camNow = () => ({ pos: e.pose.pos.clone(), look: e.pose.target.clone(), fov: e.pose.fov });
  const goTo = (to: () => { pos: THREE.Vector3; look: THREE.Vector3; fov: number }, dur: number, ez = ease.inOut) => {
    tween = { from: camNow(), to, t0: clock, dur, ease: ez };
  };
  const placed: THREE.Mesh[] = [];

  const director: Director = {
    state: () => state,
    onState: null,
    request(slug) {
      if (state === "dispense" && slug === activeSlug) {
        // a second click: skip to the end
        stateT = 9;
        return;
      }
      if (state !== "front" && state !== "opener" && state !== "reading") return;
      if (state === "opener") finishOpener();
      if (state === "reading") cleanupHeld();
      activeSlug = slug;
      active = e.machine.samples.find((s) => s.item.slug === slug) ?? null;
      if (opts.reduced || !active) {
        set("reading");
        return;
      }
      set("dispense");
    },
    close() {
      if (state !== "reading" && state !== "dispense") return;
      set("closing");
    },
    skip() {
      if (state === "opener") finishOpener();
    },
    hover(slug) {
      const s = slug ? e.machine.samples.find((x) => x.item.slug === slug) ?? null : null;
      hovered = s;
    },
    look(x, y) {
      lookAt.set(x, y);
    },
    canRect() {
      if (!held) return null;
      const p = held.getWorldPosition(new THREE.Vector3()).project(e.camera);
      return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
    },
  };

  function set(s: State) {
    state = s;
    stateT = 0;
    if (s === "dispense") startDispense();
    if (s === "reading" && opts.reduced) {
      /* nothing moves */
    }
    if (s === "closing") startClosing();
    director.onState?.(s, activeSlug);
  }

  function finishOpener() {
    state = "front";
    goTo(front, 0.45, ease.out);
    sessionStorage.setItem("pd-seen", "1");
    director.onState?.("front", null);
  }

  /* ---------- the dispense ---------- */
  function startDispense() {
    if (!active) return;
    const s = active;
    // the can that comes out is a copy of the sample, so the sample stays in the window
    held = new THREE.Mesh(s.mesh.geometry, s.mesh.material);
    for (const c of s.mesh.children) held.add(c.clone());
    held.castShadow = true;
    held.position.set(0, 0.9, 0.15);
    held.visible = false;
    M.add(held);
    // a ring-pull on top of cans, nothing on bottles
    const h = (s.mesh.geometry.boundingBox ?? (s.mesh.geometry.computeBoundingBox(), s.mesh.geometry.boundingBox!)).max.y;
    if (!["pet", "glass", "brick"].includes(s.item.container)) {
      tab = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.002, 0.028), new THREE.MeshToonMaterial({ color: "#C9CED3" }));
      tab.geometry.translate(0, 0, 0.012);
      tab.position.set(0, h + 0.001, -0.006);
      held.add(tab);
    }
    s.lamp.material = new THREE.MeshBasicMaterial({ color: "#7FD3F0" });
    goTo(() => {
      const f = front();
      const b = s.button.getWorldPosition(new THREE.Vector3());
      return { pos: f.pos.clone().lerp(b.clone().add(new THREE.Vector3(0, 0.08, 0.9)), 0.3), look: f.look.clone().lerp(b, 0.35), fov: f.fov - 3 };
    }, 0.25, ease.out);
  }

  const fizzGeo = () => {
    const n = 60;
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3);
    const v = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.45;
      v.set([Math.cos(a) * r, 0.5 + Math.random() * 0.5, Math.sin(a) * r], i * 3);
    }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.userData.v = v;
    return g;
  };

  function dispense(dt: number) {
    if (!active || !held) return;
    const T = stateT;
    const s = active;
    // S1 press: the button sinks 4 mm and comes back
    const press = T < 0.06 ? T / 0.06 : T < 0.16 ? 1 : Math.max(0, 1 - (T - 0.16) / 0.1);
    s.button.position.z = s.button.userData.z0 - 0.004 * press;
    if (T > 0.25 && !tween?.to.toString().includes("FLAP")) {
      /* handled by the tween below */
    }
    if (T >= 0.25 && T - dt < 0.25) goTo(FLAP, 0.6, ease.inOut);
    // S2 drop: falls inside the machine at real gravity, lands at the bottom of the chute
    if (T >= 0.35 && T < 0.85) {
      const f = T - 0.35;
      held.position.set(0, Math.max(0.16, 0.9 - 4.9 * f * f), 0.12);
    }
    if (T >= 0.8 && T - dt < 0.8) {
      // clunk: the flap and the camera jolt
      shake = 1;
    }
    // S3 flap: swings in, the can slides out and rises to the hand-less hold
    const flapOpen = smooth(0.9, 1.05, T) * (1 - smooth(1.55, 1.75, T));
    e.machine.flap.rotation.x = -1.2 * ease.outBack(flapOpen);
    if (T >= 0.92) {
      held.visible = true;
      const u = ease.inOut(smooth(0.95, 1.45, T));
      held.position.set(0, THREE.MathUtils.lerp(0.18, 0.5, u), THREE.MathUtils.lerp(0.22, 0.6, u));
      held.rotation.set(THREE.MathUtils.lerp(-Math.PI / 2, -0.15, u), 0, 0);
    }
    if (T >= 1.05 && T - dt < 1.05) goTo(HELD, 0.5, ease.inOut);
    // S4 pop: the tab lifts and the can fizzes
    if (tab) tab.rotation.x = -1.0 * smooth(1.5, 1.6, T);
    if (T >= 1.55 && !fizz) {
      fizz = new THREE.Points(fizzGeo(), new THREE.PointsMaterial({ color: "#FFFFFF", size: 0.012, sizeAttenuation: true }));
      const top = held.localToWorld(new THREE.Vector3(0, 0.15, 0));
      fizz.position.copy(M.worldToLocal(top));
      M.add(fizz);
      fizz.userData.t = 0;
    }
    if (T >= 1.9) set("reading");
  }

  let shake = 0;

  function cleanupHeld() {
    if (fizz) {
      M.remove(fizz);
      fizz.geometry.dispose();
      fizz = null;
    }
  }

  function startClosing() {
    cleanupHeld();
    goTo(front, 0.7, ease.inOut);
    if (active) active.lamp.material = new THREE.MeshBasicMaterial({ color: "#E8F4F8" });
  }

  function closing() {
    const T = stateT;
    if (held) {
      // set the opened can down on top of the machine, in a row with the others
      const slot = placed.length;
      const to = new THREE.Vector3(-0.42 + (slot % 12) * 0.075, 1.83, 0.12 - Math.floor(slot / 12) * 0.08);
      const u = ease.inOut(clamp01(T / 0.6));
      const from = held.userData.from ?? (held.userData.from = held.position.clone());
      held.position.lerpVectors(from, to, u);
      held.position.y += Math.sin(u * Math.PI) * 0.25;
      held.rotation.set(THREE.MathUtils.lerp(-0.15, 0, u), u * 0.6, 0);
      if (u >= 1) {
        placed.push(held);
        held = null;
        tab = null;
      }
    }
    if (T >= 0.75) {
      active = null;
      activeSlug = null;
      set("front");
    }
  }

  /* ---------- per frame ---------- */
  for (const s of e.machine.samples) s.button.userData.z0 = s.button.position.z;
  const tmp = new THREE.Vector3();
  e.onFrame = (_t, dt) => {
    clock += dt;
    stateT += dt;

    if (state === "opener") {
      const t = Math.min(stateT, END);
      // speed surges: the gust pulses but never runs backwards
      const warp = t + 0.09 * Math.sin((2 * Math.PI * t) / 1.1) * (1 - smooth(END - 1.6, END - 0.4, t));
      const u = param(Math.min(END, Math.max(0, warp)));
      e.pose.pos.copy(posCurve.getPoint(u));
      e.pose.target.copy(lookCurve.getPoint(u));
      e.pose.fov = fovAt(t);
      // wind: sideways sway and a little roll, dying away as we arrive
      const amp = (t < 1.45 * scale ? 1.2 : t < 1.95 * scale ? 0.45 : 0.25) * (1 - smooth(END - 2.4, END - 1.0, t)) * (opts.phone ? 0.6 : 1);
      const fwd = tmp.copy(e.pose.target).sub(e.pose.pos).normalize();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
      const lat = amp * (0.65 * Math.sin(2 * Math.PI * 0.7 * t + 1.3) + 0.35 * n1(1.6 * t));
      e.pose.pos.addScaledVector(right, lat);
      e.pose.pos.y += amp * 0.35 * n1(1.1 * t + 7);
      e.pose.roll = THREE.MathUtils.degToRad(Math.max(-7, Math.min(7, -5 * lat))) * (1 - smooth(END - 2, END - 0.8, t));
      if (stateT >= END) finishOpener();
    } else {
      e.pose.roll *= 0.9;
    }

    if (tween) {
      const k = clamp01((clock - tween.t0) / tween.dur);
      const to = tween.to();
      const u = tween.ease(k);
      e.pose.pos.lerpVectors(tween.from.pos, to.pos, u);
      e.pose.target.lerpVectors(tween.from.look, to.look, u);
      e.pose.fov = THREE.MathUtils.lerp(tween.from.fov, to.fov, u);
      if (k >= 1) tween = null;
    } else if (state === "front") {
      // resting in front of the machine: a small look-around that follows the pointer
      const f = front();
      lookSm.lerp(lookAt, 1 - Math.exp(-dt * 4));
      const right = new THREE.Vector3().subVectors(f.look, f.pos).cross(new THREE.Vector3(0, 1, 0)).normalize();
      e.pose.pos.copy(f.pos).addScaledVector(right, lookSm.x * 0.06).add(new THREE.Vector3(0, -lookSm.y * 0.04, 0));
      e.pose.target.copy(f.look);
      e.pose.fov = f.fov;
    }

    if (state === "dispense") dispense(dt);
    if (state === "closing") closing();
    if (state === "reading" && held) {
      // the opened can turns slowly in your hand
      held.rotation.y += dt * 0.5;
      held.position.y = 0.5 + Math.sin(clock * 1.2) * 0.006;
    }

    if (shake > 0) {
      e.pose.pos.y += Math.sin(clock * 80) * 0.006 * shake;
      shake = Math.max(0, shake - dt * 7);
    }
    if (fizz) {
      const g = fizz.geometry;
      const p = g.attributes.position.array as Float32Array;
      const v = g.userData.v as Float32Array;
      fizz.userData.t += dt;
      const ft = fizz.userData.t;
      for (let i = 0; i < p.length; i += 3) {
        p[i] = v[i] * ft;
        p[i + 1] = v[i + 1] * ft - 1.0 * ft * ft;
        p[i + 2] = v[i + 2] * ft;
      }
      g.attributes.position.needsUpdate = true;
      if (ft > 0.6) cleanupHeld();
    }

    // hover: the sample rises a few millimetres and turns toward you
    for (const s of e.machine.samples) {
      const on = s === hovered && state === "front" ? 1 : 0;
      const k = 1 - Math.exp(-dt * 14);
      s.mesh.position.y += (s.home.y + on * 0.008 - s.mesh.position.y) * k;
      const r0 = s.item.slug === "loom" ? 0.26 : 0;
      s.mesh.rotation.y += (r0 + on * 0.3 - s.mesh.rotation.y) * k;
    }
  };

  if (state === "front") {
    const f = front();
    e.pose.pos.copy(f.pos);
    e.pose.target.copy(f.look);
    e.pose.fov = f.fov;
  } else {
    e.pose.pos.set(...keys[0].pos);
    e.pose.target.set(...keys[0].look);
    e.pose.fov = keys[0].fov;
  }
  void ITEMS;
  return director;
}
