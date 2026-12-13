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
import { sfx } from "./sound";
import { CAMPHOR as C } from "./world";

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
    ? { pos: new THREE.Vector3(-2.3, 1.2, 3.6), look: new THREE.Vector3(0.1, 1.15, -0.2), fov: 46 }
    : { pos: new THREE.Vector3(-4.6, 1.3, 5.0), look: new THREE.Vector3(0.9, 1.05, -0.6), fov: 30 };

  /** eye height in front of the window, far enough back that it all fits */
  const front = () => {
    const vfov = opts.phone ? 50 : 36;
    const aspect = e.camera.aspect || 1.6;
    const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(vfov / 2)) * aspect);
    const d = Math.max(0.56 / Math.tan(hf / 2), 0.5 / Math.tan(THREE.MathUtils.degToRad(vfov / 2))) * 1.06;
    // on a phone the frame is tall: aim lower so the flap clears the bottom bar
    const c = new THREE.Vector3(-0.07, opts.phone ? 1.16 : 1.36, 0.3);
    const dir = new THREE.Vector3(-0.1, 0.06, 1).normalize();
    return { pos: local(c.x + dir.x * d, c.y + dir.y * d, c.z + dir.z * d), look: local(c.x, c.y - 0.02, c.z), fov: vfov };
  };
  /** crouched at the pickup flap */
  const FLAP = () => ({ pos: local(0.12, 0.5, 1.3), look: local(0, 0.4, 0.3), fov: 44 });
  /** the can held up, the label about to unroll */
  /** stood up and turned round: the road, the fields and the sky behind the can */
  // on a phone the frame is tall: look down a little so the fields' horizon stays in it
  const HELD = () => ({ pos: local(0.1, 1.42, 0.95), look: local(-0.35, opts.phone ? 1.12 : 1.52, 3.0), fov: opts.phone ? 52 : 40 });
  /** where the held can sits in front of the eye, in camera space: a little left, a little low */
  const HAND = opts.phone ? new THREE.Vector3(0, 0.06, -0.75) : new THREE.Vector3(-0.21, -0.075, -0.6);

  /* ---------- the opener's path ---------- */
  const F = front();
  const scale = opts.phone ? 0.78 : 1;
  const keys: Key[] = ([
    { t: 0, pos: [C.x - 30, 34, C.z - 40], look: [C.x + 380, 120, C.z - 700], fov: 50 },
    { t: 0.85, pos: [C.x - 10, 15, C.z - 11], look: [C.x, C.y + 0.5, C.z], fov: 56 },
    { t: 1.45, pos: [C.x - 1.6, C.y + 0.6, C.z - 1.8], look: [C.x + 1, C.y - 0.8, C.z + 4], fov: 62 },
    { t: 1.95, pos: [C.x - 1.0, 3.8, C.z + 3.5], look: [-1, 1.4, 0], fov: 56 },
    { t: 2.75, pos: [-6.4, 1.9, 3.4], look: [0.2, 1.2, -0.4], fov: 40 },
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
  /*
    A pose tween moves the eye in a straight line and turns the head by angle
    (yaw, pitch), not by sliding the look-at point: a half turn would otherwise
    swing the look-at point through the camera itself.
  */
  type Target = { pos: THREE.Vector3; look: THREE.Vector3; fov: number };
  const angles = (pos: THREE.Vector3, look: THREE.Vector3) => {
    const d = look.clone().sub(pos).normalize();
    return { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)) };
  };
  let tween: { from: { pos: THREE.Vector3; yaw: number; pitch: number; fov: number }; to: () => Target; t0: number; dur: number; ease: (x: number) => number; turn: number } | null = null;
  /** turn: 0 = the short way round, 1 or -1 = force that direction */
  const goTo = (to: () => Target, dur: number, ez = ease.inOut, turn = 0) => {
    tween = { from: { pos: e.pose.pos.clone(), ...angles(e.pose.pos, e.pose.target), fov: e.pose.fov }, to, t0: clock, dur, ease: ez, turn };
  };
  const yawDelta = (a: number, b: number, turn: number) => {
    let d = b - a;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    if (turn > 0 && d < 0) d += 2 * Math.PI;
    if (turn < 0 && d > 0) d -= 2 * Math.PI;
    return d;
  };
  const placed: THREE.Mesh[] = [];

  const director: Director = {
    state: () => state,
    onState: null,
    request(slug) {
      if (state === "dispense" && slug === activeSlug) {
        // a second click: skip to the end
        stateT = 2.8;
        goTo(HELD, 0.25, ease.out);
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
    // its own materials, kept out of the haze so the label stays crisp up close
    const own = (m: THREE.Material) => Object.assign(m.clone(), { fog: false });
    held = new THREE.Mesh(s.mesh.geometry, Array.isArray(s.mesh.material) ? s.mesh.material.map(own) : own(s.mesh.material));
    for (const c of s.mesh.children) held.add(c.clone());
    // no shadow: up close in the chute it reads as a dark smudge
    held.castShadow = false;
    held.position.set(0, 0.9, 0.15);
    held.visible = false;
    M.add(held);
    // a ring-pull on top of cans, nothing on bottles
    const h = (s.mesh.geometry.boundingBox ?? (s.mesh.geometry.computeBoundingBox(), s.mesh.geometry.boundingBox!)).max.y;
    if (!["pet", "glass", "brick"].includes(s.item.container)) {
      // a stay-on tab: a ring and a tongue, hinged at the rivet
      tab = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0015, 0.014), new THREE.MeshToonMaterial({ color: "#C9CED3" }));
      tab.geometry.translate(0, 0, 0.007);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0075, 0.0018, 6, 18), new THREE.MeshToonMaterial({ color: "#C9CED3" }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0, 0.019);
      tab.add(ring);
      tab.position.set(0, h + 0.0015, -0.004);
      held.add(tab);
    }
    s.lamp.material = new THREE.MeshBasicMaterial({ color: "#7FD3F0" });
    sfx("press");
    goTo(() => {
      const f = front();
      const b = s.button.getWorldPosition(new THREE.Vector3());
      return { pos: f.pos.clone().lerp(b.clone().add(new THREE.Vector3(0, 0.08, 0.9)), 0.3), look: f.look.clone().lerp(b, 0.35), fov: f.fov - 3 };
    }, 0.25, ease.out);
  }

  /** a round droplet: a filled circle with a lighter rim, drawn once */
  let drop: THREE.Texture | null = null;
  const dropTex = () => {
    if (drop) return drop;
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const x = c.getContext("2d")!;
    x.fillStyle = "#fff";
    x.beginPath();
    x.arc(16, 16, 13, 0, Math.PI * 2);
    x.fill();
    drop = new THREE.CanvasTexture(c);
    return drop;
  };
  const fizzGeo = () => {
    const n = 12;
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3);
    const v = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.45;
      v.set([Math.cos(a) * r * 0.5, 0.35 + Math.random() * 0.4, Math.sin(a) * r * 0.5], i * 3);
    }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.userData.v = v;
    return g;
  };

  /** on its side, label toward the flap */
  const LYING = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));

  /** put the held can where a hand would hold it, in front of the camera */
  const toHand = (k: number, fromLocal: THREE.Vector3) => {
    if (!held) return;
    e.camera.position.copy(e.pose.pos);
    e.camera.lookAt(e.pose.target);
    e.camera.updateMatrixWorld();
    const handWorld = HAND.clone().applyMatrix4(e.camera.matrixWorld);
    const handLocal = M.worldToLocal(handWorld);
    held.position.lerpVectors(fromLocal, handLocal, k);
  };

  function dispense(dt: number) {
    if (!active || !held) return;
    const T = stateT;
    const s = active;
    // press: the button sinks 4 mm and comes back
    const press = T < 0.06 ? T / 0.06 : T < 0.16 ? 1 : Math.max(0, 1 - (T - 0.16) / 0.1);
    s.button.position.z = s.button.userData.z0 - 0.004 * press;
    // crouch to the flap while the can falls inside
    if (T >= 0.25 && T - dt < 0.25) goTo(FLAP, 0.6, ease.inOut);
    if (T >= 0.35 && T < 0.85) {
      const f = T - 0.35;
      held.position.set(0, Math.max(0.16, 0.9 - 4.9 * f * f), 0.12);
    }
    if (T >= 0.8 && T - dt < 0.8) {
      shake = 1;
      sfx("clunk");
    }
    if (T >= 0.9 && T - dt < 0.9) sfx("flap");
    // the flap swings in; the can slides out toward you
    const flapOpen = smooth(0.9, 1.02, T) * (1 - smooth(1.4, 1.6, T));
    // a pickup flap swings inward, the way a hand pushes it
    e.machine.flap.rotation.x = 1.15 * ease.outBack(flapOpen);
    // cans land on their side in the tray, like in a real machine
    const out = new THREE.Vector3(0, 0.2, 0.46);
    if (T >= 0.92 && T < 1.2) {
      held.visible = true;
      const u = ease.out(smooth(0.92, 1.2, T));
      held.position.set(0, 0.2, THREE.MathUtils.lerp(0.18, 0.46, u));
      held.quaternion.copy(LYING);
    }
    // stand up and turn round with it, the can kept in front of you the whole way
    if (T >= 1.2 && T - dt < 1.2) goTo(HELD, 0.85, ease.inOut, 1);
    if (T >= 1.2) {
      const u = ease.inOut(smooth(1.2, 1.75, T));
      toHand(u, out);
      faceCamera(0);
      // turn upright in the hand on the way up
      const up = held.quaternion.clone();
      held.quaternion.slerpQuaternions(LYING, up, ease.inOut(smooth(1.2, 1.6, T)));
    }
    // the tab lifts and it fizzes, against the sky
    if (tab) tab.rotation.x = -1.0 * smooth(2.1, 2.2, T);
    if (T >= 2.1 && T - dt < 2.1) sfx("pop");
    if (T >= 2.15 && !fizz) {
      sfx("fizz");
      fizz = new THREE.Points(fizzGeo(), new THREE.PointsMaterial({ color: "#D6EAF6", size: 0.005, sizeAttenuation: true, map: dropTex(), transparent: true, depthWrite: false }));
      const box = held.geometry.boundingBox!;
      fizz.position.copy(held.localToWorld(new THREE.Vector3(0, box.max.y, 0)));
      e.scene.add(fizz);
      fizz.userData.t = 0;
    }
    // drops still in the air would freeze once reading starts: clear them
    if (T >= 2.85) {
      cleanupHeld();
      set("reading");
    }
  }

  /** turn the held can's label toward the eye, upright, then spin it by an angle */
  const faceCamera = (spin: number, tilt = 0) => {
    if (!held) return;
    const at = held.getWorldPosition(new THREE.Vector3());
    held.lookAt(e.pose.pos.x, at.y, e.pose.pos.z);
    held.rotateY(spin);
    held.rotateX(tilt);
    // held, not placed: a slight lean toward the hand
    held.rotateZ(-0.16);
  };

  let shake = 0;

  function cleanupHeld() {
    if (fizz) {
      e.scene.remove(fizz);
      fizz.geometry.dispose();
      fizz = null;
    }
  }

  function startClosing() {
    cleanupHeld();
    goTo(front, 0.8, ease.inOut, -1);
    if (active) active.lamp.material = new THREE.MeshBasicMaterial({ color: "#E8F4F8" });
  }

  function closing() {
    const T = stateT;
    if (held) {
      // set the opened can down on top of the machine, in a row with the others
      const slot = placed.length;
      const to = new THREE.Vector3(-0.42 + (slot % 12) * 0.075, 1.83, 0.12 - Math.floor(slot / 12) * 0.08);
      const u = ease.inOut(clamp01(T / 0.75));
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
    if (T >= 0.85) {
      active = null;
      activeSlug = null;
      set("front");
    }
  }

  /* ---------- per frame ---------- */
  for (const s of e.machine.samples) s.button.userData.z0 = s.button.position.z;
  const tmp = new THREE.Vector3();
  const holdParam = typeof location !== "undefined" ? new URLSearchParams(location.search).get("op") : null;
  const HOLD = holdParam === null ? null : Number(holdParam);
  e.onFrame = (_t, dt) => {
    clock += dt;
    stateT += dt;

    if (state === "opener") {
      // ?op=3.7 holds the opener at that second (for screenshots of one moment)
      if (HOLD !== null) stateT = HOLD;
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
      const a = angles(to.pos, to.look);
      const yaw = tween.from.yaw + yawDelta(tween.from.yaw, a.yaw, tween.turn) * u;
      const pitch = THREE.MathUtils.lerp(tween.from.pitch, a.pitch, u);
      e.pose.pos.lerpVectors(tween.from.pos, to.pos, u);
      e.pose.target.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).add(e.pose.pos);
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
    if (state === "reading" && held && !tween) {
      // in your hand: it breathes a little and turns slowly
      e.pose.pos.copy(HELD().pos).add(new THREE.Vector3(0, Math.sin(clock * 1.1) * 0.004, 0));
      e.pose.target.copy(HELD().look);
      toHand(1, held.position.clone());
      // turned a little one way and back, so the label stays readable
      faceCamera(Math.sin(clock * 0.5) * 0.5);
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
      (fizz.material as THREE.PointsMaterial).opacity = 1 - smooth(0.3, 0.7, ft);
      if (ft > 0.7) cleanupHeld();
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
