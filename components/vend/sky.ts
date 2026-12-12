/*
  The sky: a dome shaded from pale haze at the horizon to deep summer blue
  overhead. No sun disc, no glow: the sun is off-frame to the left.
*/
import * as THREE from "three";
import { P } from "./palette";

export function sky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTop: { value: new THREE.Color(P.skyTop) }, uLow: { value: new THREE.Color(P.skyLow) } },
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
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        // most of the change happens low down, like a real clear afternoon
        float t = 1.0 - pow(1.0 - h, 3.2);
        gl_FragColor = vec4(mix(uLow, uTop, t), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}
