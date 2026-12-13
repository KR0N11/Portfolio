/*
  The ink: draws the scene into a texture, then traces outlines over it the way
  an illustrator inks a drawing. A line goes where the depth jumps (an object's
  edge against what is behind it) and, more faintly, where a surface folds.
  The line colour is the paint under it, darkened and cooled, never black.
  Lines wobble a pixel along a fixed noise, like a hand, and fade out with
  distance: the hills and clouds stay painted, without lines.
*/
import * as THREE from "three";

const vert = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const frag = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform float uNear;
uniform float uFar;
uniform float uR;
uniform vec3 uInk;
uniform float uStrength;
uniform float uGrade;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float lin(vec2 uv) {
  float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
  return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear));
}

/** how much line this point carries, and its depth */
float inkAt(vec2 uv, float r, out float d) {
  d = lin(uv);
  float dl = lin(uv - vec2(r, 0.0) * uTexel);
  float dr = lin(uv + vec2(r, 0.0) * uTexel);
  float du = lin(uv + vec2(0.0, r) * uTexel);
  float dd = lin(uv - vec2(0.0, r) * uTexel);
  // silhouette: on a plane seen at a slant depth changes about equally on both
  // sides of a pixel; at a real edge only one side jumps. Count only the lopsided part.
  float ex = max(dl, dr) - d - 1.6 * abs(d - min(dl, dr));
  float ey = max(du, dd) - d - 1.6 * abs(d - min(du, dd));
  float edge = smoothstep(0.015, 0.04, max(ex, ey) / d);
  // fold: the surface bends (second difference of depth), drawn lighter, and
  // only up close: further out the depth buffer is too coarse and folds turn into worms
  float bend = abs(dl + dr - 2.0 * d) + abs(du + dd - 2.0 * d);
  float fold = smoothstep(0.02, 0.05, bend / d) * 0.6 * (1.0 - smoothstep(6.0, 10.0, d));
  return max(edge, fold);
}

void main() {
  vec4 src = texture2D(tColor, vUv);
  vec3 col = src.rgb;
  // the hand: the sampling point drifts a little along a slow noise
  vec2 px = vUv / uTexel;
  vec2 wob = (vec2(noise(px * 0.02), noise(px * 0.02 + 17.3)) - 0.5) * uR * 0.5;
  // and the pressure: a steady pen, varying a little along the line. Every
  // silhouette gets the full width, light paint or dark, so the white machine
  // is drawn as firmly as the bike.
  float r = uR * (0.95 + 0.2 * noise(px * 0.01 + 5.1));
  // the depth buffer has no anti-aliasing, so take the line at two points a
  // pixel apart and average: edges come out smooth instead of stair-stepped
  vec2 uv = vUv + wob * uTexel;
  float d;
  float line = 0.5 * (inkAt(uv - 0.35 * uTexel, r, d) + inkAt(uv + 0.35 * uTexel, r, d));
  // grass and rice mark themselves (alpha 0.25): painted, never inked
  line *= step(0.5, texture2D(tColor, uv).a) * step(0.5, src.a);
  // only the near world is inked; the background is pure paint
  line *= 1.0 - smoothstep(28.0, 95.0, d);
  vec3 ink = mix(col * vec3(0.22, 0.24, 0.32), uInk, 0.3);
  vec3 outc = mix(col, ink, line * uStrength);
  // the day's light: warm where the sun lands, cool blue in the shade, like REF_B
  float tone = dot(outc, vec3(0.2126, 0.7152, 0.0722));
  vec3 grade = mix(vec3(0.84, 0.94, 1.2), vec3(1.08, 1.01, 0.88), smoothstep(0.04, 0.45, tone));
  // whites stay white: a white cloud or a white machine is not warmed to cream
  grade = mix(grade, vec3(1.0), smoothstep(0.7, 0.95, tone));
  outc *= mix(vec3(1.0), grade, uGrade);
  // paper: a faint fibrous tooth fixed to the screen, a few pixels across, never per-pixel
  float tooth = noise(px * 0.22) * 0.6 + noise(px * vec2(0.05, 0.6)) * 0.4;
  outc *= 0.975 + 0.04 * tooth;
  gl_FragColor = vec4(outc, 1.0);
  #include <colorspace_fragment>
}`;

/** for foliage materials: marks their pixels so the ink leaves them as paint */
export function noInk(sh: { fragmentShader: string }) {
  sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n  gl_FragColor.a = 0.25;");
}

export function inkPass(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, ink: string, strength: number, grade = 0) {
  const depth = new THREE.DepthTexture(1, 1);
  depth.type = THREE.UnsignedIntType;
  const rt = new THREE.WebGLRenderTarget(1, 1, { samples: 4, depthTexture: depth, type: THREE.HalfFloatType });
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tColor: { value: rt.texture },
      tDepth: { value: depth },
      uTexel: { value: new THREE.Vector2(1, 1) },
      uNear: { value: camera.near },
      uFar: { value: camera.far },
      uR: { value: 1 },
      uInk: { value: new THREE.Color(ink) },
      uStrength: { value: strength },
      uGrade: { value: grade },
    },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const screen = new THREE.Scene();
  screen.add(quad);
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = new THREE.Vector2();
  return {
    resize() {
      renderer.getDrawingBufferSize(size);
      rt.setSize(size.x, size.y);
      mat.uniforms.uTexel.value.set(1 / size.x, 1 / size.y);
      // about 2.8 css pixels of reach: a pen line, not a hairline, whatever the screen density
      mat.uniforms.uR.value = 2.8 * renderer.getPixelRatio();
    },
    render(scene: THREE.Scene) {
      mat.uniforms.uNear.value = camera.near;
      mat.uniforms.uFar.value = camera.far;
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, flat);
    },
    dispose() {
      rt.dispose();
      depth.dispose();
      mat.dispose();
    },
  };
}
