/*
  One shader for every soft shape: cloud heaps, tree crowns, bushes.
  Each puff is a camera-facing square drawn as a ball: the edge is worn by
  noise so it reads as painted, the surface takes three flat tones from the
  sun, and it writes the depth of a real ball so puffs sink into each other
  instead of cutting along flat planes.
*/
import * as THREE from "three";

export type Puff = { x: number; y: number; z: number; r: number; lit: string; mid: string; shade: string; sway?: number; c?: [number, number, number] };

const vert = /* glsl */ `
attribute vec3 aLit;
attribute vec3 aMid;
attribute vec3 aShade;
attribute vec2 aSeed;
attribute vec3 aHeap;
uniform float uTime;
uniform float uWind;
uniform float uPart;
varying vec2 vUv;
varying vec3 vLit;
varying vec3 vMid;
varying vec3 vShade;
varying float vSeed;
varying vec3 vCenter;
varying float vR;
varying vec3 vHeapN;
varying vec3 vHeapC;
varying vec3 vUp;
varying float vWy;
uniform float uSoft;
void main() {
  vec4 wc = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float s = length((modelMatrix * instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
  // wind: crowns lean and come back; the seed staggers them
  float sway = aSeed.y * uWind;
  wc.x += (sin(uTime * 1.1 + aSeed.x * 6.28) * 0.6 + sin(uTime * 2.3 + aSeed.x * 17.0) * 0.4) * sway * s;
  wc.y += sin(uTime * 1.7 + aSeed.x * 9.0) * sway * s * 0.3;
  vec4 vc = viewMatrix * wc;
  // leaves part round the eye: puffs close to the camera shrink out of its way
  s *= mix(1.0, smoothstep(0.4, 3.2, length(vc.xyz)), uPart);
  // cloud balls a touch larger, so no sky shows through between them
  s *= 1.0 + 0.1 * uSoft;
  // which way this puff faces on its whole heap: the heap shades as one mass
  vec3 out3 = wc.xyz - aHeap;
  vHeapN = length(out3) > 0.001 ? normalize((viewMatrix * vec4(out3, 0.0)).xyz) : vec3(0.0, 0.0, 1.0);
  vCenter = vc.xyz;
  vHeapC = (viewMatrix * vec4(aHeap, 1.0)).xyz;
  vUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  vWy = wc.y;
  vR = s;
  vUv = position.xy * 1.2;
  vLit = aLit; vMid = aMid; vShade = aShade; vSeed = aSeed.x;
  gl_Position = projectionMatrix * (vc + vec4(vUv * s, 0.0, 0.0));
}`;

const frag = /* glsl */ `
uniform vec3 uSun;
uniform mat4 projectionMatrix;
uniform vec3 uFog;
uniform vec3 uTint;
uniform vec2 uFogRange;
uniform float uLump;
uniform float uMass;
uniform float uEdge;
uniform float uSoft;
uniform vec2 uBase;
uniform vec3 uShadeTint;
uniform vec3 uCLit;
uniform vec3 uCShade;
varying vec3 vHeapC;
varying vec3 vUp;
varying float vWy;
varying vec2 vUv;
varying vec3 vLit;
varying vec3 vMid;
varying vec3 vShade;
varying float vSeed;
varying vec3 vCenter;
varying float vR;
varying vec3 vHeapN;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

void main() {
  vec2 p = vUv;
  float r = length(p);
  vec2 q = p * 2.2 + vSeed * 31.0;
  float edge = 1.0 - uEdge * (0.7 * noise(q) + 0.3 * noise(q * 2.7));
  if (r > edge) discard;
  float k = r / edge;
  float z = sqrt(max(0.0, 1.0 - k * k));
  vec3 n = normalize(vec3(p / edge, z));
  vec3 n0 = n;
  // lumps: tilt the normal by noise so the tone edges wander like brush strokes
  vec2 l = p * 3.0 + vSeed * 13.0;
  n = normalize(n + uLump * vec3(noise(l) - 0.5, noise(l + 7.3) - 0.5, 0.0));
  // mostly the heap's facing, a little of the puff's own: big masses, lumpy edges
  vec3 sn = normalize(vHeapN * uMass + n);
  float d = dot(sn, uSun);
  vec3 col = d > 0.28 ? vLit : (d > -0.12 ? vMid : vShade);
  // painted clouds: the sunlit edge stays crisp, the shadow side is one
  // brushed gradient instead of bands, and the base melts into the haze
  if (uSoft > 0.0) {
    // shade the whole tower as one body: the normal comes from where this
    // pixel sits on the ball relative to the tower's axis, so it runs on
    // smoothly from one ball into the next and no ball shows as a stamp.
    // Height counts for less than width: a tower, not a sphere.
    vec3 surf = vCenter + vec3(p * vR, z * vR);
    vec3 off = surf - vHeapC;
    float upness = dot(normalize(off), vUp);
    off -= vUp * dot(off, vUp) * 0.55;
    // which way this point faces: mostly the tower's, partly its own bulb's,
    // so the shadow edge scallops round each bulb instead of cutting straight
    // enough of the ball's own facing to scallop the terminator, not so much
    // that lone crescents of light dot the whole shadow side
    vec3 un = normalize(normalize(off) + n0 * 0.28);
    // lit from the sun side and from above: the shadow gathers on the far
    // side and along the underside, the way a cumulonimbus is painted
    float lit = dot(un, uSun) * 0.9 + upness * 0.5 - 0.02;
    // the tower's own light, without the ball: deep in the shade no ball may catch light
    float litHeap = dot(normalize(off), uSun) * 0.9 + upness * 0.5 - 0.02;
    lit = min(lit, litHeap + 0.12);
    vec3 shadow = mix(uCShade * uShadeTint, uFog, 0.18);
    float sunlit = smoothstep(-0.02, 0.04, lit);
    // inside the light, each bulb's edge away from the sun takes a second,
    // barely darker tone: the creases a painter puts between lit bulbs
    vec3 lit2 = mix(uCLit, shadow, 0.35);
    vec3 litCol = mix(uCLit, lit2, step(dot(n0, uSun), -0.3) * step(lit, 0.6));
    col = mix(shadow, litCol, sunlit);
  }

  vec3 pos = vCenter + vec3(p * vR, z * vR);
  // clouds lie flat, one disc over the next like cut paper: where two balls
  // meet the nearer one's round edge wins, instead of a straight seam where
  // two curved surfaces cut through each other
  vec3 dpos = uSoft > 0.0 ? vCenter + vec3(0.0, 0.0, vR) : pos;
  vec4 clip = projectionMatrix * vec4(dpos, 1.0);
  gl_FragDepth = clip.z / clip.w * 0.5 + 0.5;
  float f = smoothstep(uFogRange.x, uFogRange.y, -pos.z);
  if (uSoft > 0.0) f = max(f, (1.0 - smoothstep(uBase.x, uBase.y, vWy)) * 0.55);
  // puffs are paint: alpha 0.25 tells the ink pass to leave them unlined
  gl_FragColor = vec4(mix(col * uTint, uFog, f), 0.25);
  #include <colorspace_fragment>
}`;

/** one draw call for many puffs */
export function puffs(list: Puff[], opts: { fog: string; near: number; far: number; wind?: number; lump?: number; mass?: number; edge?: number; part?: number; soft?: boolean; base?: [number, number] }) {
  const geo = new THREE.PlaneGeometry(2, 2);
  const n = list.length;
  const lit = new Float32Array(n * 3);
  const mid = new Float32Array(n * 3);
  const shade = new Float32Array(n * 3);
  const seed = new Float32Array(n * 2);
  const hc = new Float32Array(n * 3);
  const c = new THREE.Color();
  list.forEach((p, i) => {
    c.set(p.lit).toArray(lit, i * 3);
    c.set(p.mid).toArray(mid, i * 3);
    c.set(p.shade).toArray(shade, i * 3);
    seed[i * 2] = (Math.sin(i * 12.9898 + p.x) * 43758.5453) % 1;
    seed[i * 2 + 1] = p.sway ?? 0;
    hc.set(p.c ?? [p.x, p.y, p.z], i * 3);
  });
  geo.setAttribute("aHeap", new THREE.InstancedBufferAttribute(hc, 3));
  geo.setAttribute("aLit", new THREE.InstancedBufferAttribute(lit, 3));
  geo.setAttribute("aMid", new THREE.InstancedBufferAttribute(mid, 3));
  geo.setAttribute("aShade", new THREE.InstancedBufferAttribute(shade, 3));
  geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 2));
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: {
      uSun: { value: new THREE.Vector3(0, 1, 0) },
      uFog: { value: new THREE.Color(opts.fog) },
      uTint: { value: new THREE.Color(1, 1, 1) },
      uFogRange: { value: new THREE.Vector2(opts.near, opts.far) },
      uTime: { value: 0 },
      uWind: { value: opts.wind ?? 0 },
      uPart: { value: opts.part ?? 0 },
      uLump: { value: opts.lump ?? 0.5 },
      uMass: { value: opts.mass ?? 1.6 },
      uEdge: { value: opts.edge ?? 0.34 },
      uSoft: { value: opts.soft ? 1 : 0 },
      uShadeTint: { value: new THREE.Color(1, 1, 1) },
      uCLit: { value: new THREE.Color("#FFFFFF") },
      uCShade: { value: new THREE.Color("#C4CDDA") },
      uBase: { value: new THREE.Vector2(...(opts.base ?? [0, 1])) },
    },
  });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4();
  list.forEach((p, i) => mesh.setMatrixAt(i, m.makeScale(p.r, p.r, p.r).setPosition(p.x, p.y, p.z)));
  mesh.frustumCulled = false;
  return mesh;
}

/** fill an ellipsoid with puffs, bigger in the middle, toned by height */
export function heap(
  rnd: () => number,
  o: { x: number; y: number; z: number; rx: number; ry: number; rz: number; count: number; size: [number, number]; tones: [string, string, string]; base?: [string, string, string]; sway?: number; flat?: number },
) {
  const out: Puff[] = [];
  for (let i = 0; i < o.count; i++) {
    // points on and just inside the surface, so the outline stays lumpy
    const u = rnd() * 2 - 1;
    const a = rnd() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const depth = 0.55 + 0.45 * Math.sqrt(rnd());
    const px = Math.cos(a) * s * depth;
    const py = u * depth;
    const pz = Math.sin(a) * s * depth;
    const r = o.size[0] + (o.size[1] - o.size[0]) * rnd();
    // a crown's underside is flat: drop anything below the cut
    if (o.flat !== undefined && py < o.flat) continue;
    const low = o.base && py < -0.35;
    const [lit, mid, shade] = low ? o.base! : o.tones;
    out.push({ x: o.x + px * o.rx, y: o.y + py * o.ry, z: o.z + pz * o.rz, r, lit, mid, shade, sway: o.sway, c: [o.x, o.y, o.z] });
  }
  return out;
}

/** a small seeded random, so the scene is the same on every visit */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
