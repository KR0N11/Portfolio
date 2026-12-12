/*
  The sky: a dome shaded from pale haze at the horizon to deep summer blue
  overhead. No sun disc, no glow: the sun is off-frame. At night, a few stars.
*/
import * as THREE from "three";
import { P } from "./palette";

export function sky(top: string = P.skyTop, low: string = P.skyLow, stars = 0) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTop: { value: new THREE.Color(top) }, uLow: { value: new THREE.Color(low) }, uStars: { value: stars } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uLow;
      uniform float uStars;
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        // most of the change happens low down, like a real clear afternoon
        float t = 1.0 - pow(1.0 - h, 3.2);
        vec3 col = mix(uLow, uTop, t);
        // stars: sparse single cells, fewer near the hazy horizon
        if (uStars > 0.0) {
          vec3 cell = floor(vDir * 520.0);
          float s = step(1.0 - 0.0016 * uStars, hash(cell)) * smoothstep(0.08, 0.35, h);
          col = mix(col, vec3(0.93, 0.95, 1.0), s * (0.55 + 0.45 * hash(cell + 3.1)));
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}
