/*
  The dot-matrix gate's shaders (WebGL2).

  SCENE_FS draws the picture as a grid of round dots, one dot per art pixel.
  For each dot it picks a colour (the scene, the painted sky and clouds, the
  Ring's light, the knight's current frame, the sword's cold light, the
  particles), then sizes the dot by its brightness in the sky (halftone).

  BAKE_FS fills two small textures at art resolution so SCENE_FS stays cheap:
    mode 0, every frame: cloud density (R) and billow shading (G)
    mode 1, once:        distance to the Ring's strokes (R), stroke brightness (G), distance to a thorn (B)
*/

export const VERT = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0., 1.); }`;

const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
`;

export const SCENE_FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc, uMask, uOver, uCloud, uRing, uKnight, uKMask;
uniform vec2 uRes;      // canvas size, device px
uniform vec3 uRect;     // where the art's top-left corner is (device px) and one art pixel's size
uniform vec2 uArt;      // art size in pixels
uniform vec4 uKBox;     // where a knight frame sits in the art: x, y, w, h
uniform float uTime, uDraw, uBreath, uFlash, uFrame, uNudge;
uniform vec2 uSword;    // how far the sword has moved from frame 0, art px
uniform float uBladeEnd; // the blade's last row, in frame 0's sword coordinates
uniform vec2 uBurst;    // where the light bursts from when the sword comes free
out vec4 o;
${NOISE}
const vec2 L = vec2(349., 74.);   // the Ring's centre, art px: the light source
float cl(vec2 ap) { return texture(uCloud, ap / uArt).r; }
bool inBox(ivec2 k) { return k.x >= 0 && k.y >= 0 && k.x < int(uKBox.z) && k.y < int(uKBox.w); }

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 at = (frag - uRect.xy) / uRect.z;                      // art px, continuous
  ivec2 tp = clamp(ivec2(floor(at)), ivec2(0), ivec2(uArt) - 1);
  vec2 local = fract(at) - 0.5;                               // where in its dot this fragment is
  vec2 ap = vec2(tp) + 0.5;                                   // this dot's centre
  vec3 c = texelFetch(uSrc, tp, 0).rgb;
  vec4 m = texelFetch(uMask, tp, 0);
  float back = m.r, paint = step(0.75, m.a);
  float dl = length(ap - L);
  float drawK = 1. + 1.4 * uDraw;

  // the Ring: its light, computed before the dots so the glow becomes bigger, brighter dots
  vec3 rt = texelFetch(uRing, tp, 0).rgb; float d = rt.r * 16., rb = rt.g * 1.6, dth = rt.b * 8.;
  float head = mod(uTime * 0.18, 1.5) - 0.2, ry = (ap.y - 4.) / 106.;
  float wave = exp(-pow((ry - head) / 0.1, 2.));                              // a slow pulse climbs it
  float flick = 0.75 + 0.5 * noise(ap * 0.9 + vec2(0., uTime * 2.));         // uneven strokes
  float core = exp(-d * d / 0.35) * (0.3 + 0.75 * rb) * flick * (1. + 0.6 * wave);
  float thornL = exp(-dth * dth / 0.2) * 0.8 * (0.6 + 0.4 * noise(ap * 0.5 + uTime));
  float glow = (0.55 * exp(-d / 1.6) + 0.3 * exp(-d / 5.)) * (0.4 + 0.6 * rb) * (0.85 + 0.15 * sin(uTime * 1.2));
  float air = exp(-dl / 42.) * 0.6;                                          // light in the air around it

  if (back > 0.5) {
    vec3 skyc = mix(vec3(0.04, 0.11, 0.13), vec3(0.1, 0.2, 0.2), clamp(ap.y / 105., 0., 1.));
    skyc = mix(skyc, vec3(0.42, 0.3, 0.16), air * (0.5 + 0.5 * uDraw));     // the air near the Ring warms
    c = mix(skyc, c, smoothstep(90., 106., ap.y));                            // fade into the art's own haze
  }
  float dn = 0.;
  if (paint > 0.5) {
    dn = cl(ap);
    if (dn > 0.) {
      // light from the Ring: march toward it; less cloud in the way = brighter
      vec2 toL = normalize(L - ap);
      float occ = cl(ap + toL * 2.) * 0.5 + cl(ap + toL * 5.) * 0.3 + cl(ap + toL * 10.) * 0.2;
      float trans = exp(-occ * 1.1);
      float under = cl(ap - vec2(0., 3.));                                   // cloud above = shadowed underside
      float near = exp(-dl / 120.);
      float bil = texture(uCloud, ap / uArt).g;
      vec3 belly = vec3(0.17, 0.23, 0.27) * (1.15 - 0.4 * under) * (0.85 + 0.3 * bil);  // blue-grey underside
      vec3 lift = vec3(0.46, 0.38, 0.31);                                              // warm grey midtone
      vec3 cream = vec3(1., 0.86, 0.62);                                               // lit by the Ring
      float lit = clamp(trans * near * (1.9 + 0.9 * uDraw) * (0.6 + 0.8 * bil), 0., 1.);
      vec3 cc = lit < 0.5 ? mix(belly, lift, lit * 2.) : mix(lift, cream, lit * 2. - 1.);
      cc += vec3(1., 0.8, 0.5) * step(0.55, trans) * (1. - smoothstep(0.25, 0.95, dn)) * near * 1.3;  // rim facing the Ring
      c = mix(c, cc, dn);
    }
  }
  if (ap.y < 113.) {
    float vis = 1. - dn * 0.7;                                                // a cloud in front hides the Ring
    c += vis * (vec3(1., 0.86, 0.56) * (core * 1.1 + thornL) + vec3(1., 0.55, 0.2) * glow * 0.55 * drawK);
    float tw = hash(vec2(tp) + floor(uTime * 4. + hash(vec2(tp)) * 9.));    // sparkles along the strokes
    c += vis * vec3(1., 0.85, 0.55) * step(0.9, tw) * exp(-d * d / 1.5) * 0.7;
  }
  // the Ring lights the dome and towers near it (solid art only, not sky)
  if (back < 0.5 && dn < 0.01) c += c * vec3(1.1, 0.65, 0.3) * exp(-dl / 34.) * (0.7 + 0.9 * uDraw);

  // when the sword tears free, cold light cracks out of the rock: a small hard core and a few short,
  // uneven rays, gone within a second. Flat pixels, no haze.
  vec2 dv = (ap - uBurst) * vec2(1., 1.4);
  float rr = length(dv), ang = atan(dv.y, dv.x);
  float lane = floor((ang + 3.1416) / 6.2832 * 14.);                 // 14 lanes around the rock
  float reach = (8. + 16. * hash(vec2(lane, 3.))) * uFlash;          // each ray its own length
  float spoke = step(0.965, abs(sin(ang * 7. + 0.6))) * step(rr, reach) * step(3., rr) * step(0.35, hash(vec2(lane, 9.)));
  float burstCore = step(rr, 1.5 + 4. * uFlash);
  c = mix(c, vec3(0.85, 0.95, 1.), clamp(uFlash * 1.3, 0., 1.) * max(burstCore, spoke * 0.75));

  // the knight, on top of the scene: this frame of his sheet, nudged sideways when he trembles
  float sword = 0., knight = 0.;
  ivec2 kt = tp - ivec2(int(uKBox.x + uNudge), int(uKBox.y));
  ivec2 sheet = ivec2(int(uFrame) * int(uKBox.z), 0);
  vec4 kc = vec4(0.), km = vec4(0.);
  if (inBox(kt)) { kc = texelFetch(uKnight, kt + sheet, 0); km = texelFetch(uKMask, kt + sheet, 0); }
  // breathing: on the in-breath his head, wing, shoulders and cape sit 1 then 2 px higher
  for (int k = 2; k >= 1; k--) {
    if (float(k) > uBreath) continue;
    ivec2 kq = kt + ivec2(0, k);
    if (!inBox(kq)) continue;
    vec4 mq = texelFetch(uKMask, kq + sheet, 0);
    if (mq.g > 0.5) { kc = texelFetch(uKnight, kq + sheet, 0); km = mq; break; }
  }
  if (kc.a > 0.5) { c = kc.rgb; sword = km.r; knight = 1.; }

  // the sword: cold light, not gold. Rune-dots climb the blade (a hint to pull it up),
  // the blue stones breathe, and a small star catches on the guard now and then.
  vec2 sp = ap - uSword;                      // in frame 0's sword coordinates
  vec3 ice = vec3(0.62, 0.86, 1.);
  float blade = step(0.9, sword), stone = step(0.5, sword) * (1. - blade), metal = step(0.2, sword) * (1. - step(0.5, sword));
  float climb = fract(uTime * 0.35 - (sp.y - 175.) / 10. * 0.18);
  float rune = blade * step(abs(sp.x - 358.), 0.6) * step(0.82, climb);
  c = mix(c, min(c * 1.25 + ice * 0.25, vec3(1.)), blade * (0.2 + 0.7 * uDraw));
  c += ice * rune * (0.9 + uDraw);
  c += vec3(0.35, 0.75, 1.) * stone * (0.35 + 0.35 * sin(uTime * 2.2) + 0.6 * uDraw);
  c += vec3(0.9, 0.95, 1.) * metal * 0.15;
  // the light around the sword steps down in two hard bands, a pixel artist's glow rather than a blur
  float sd = seg(sp, vec2(358., 177.), vec2(358., uBladeEnd));   // along the blade only, not the hilt
  float halo = (step(sd, 4.6) * 0.6 + step(sd, 5.8) * 0.25) * (1. - blade);
  c += ice * halo * (0.16 + 0.06 * step(0., sin(uTime * 1.7)) + 0.2 * uDraw) * step(sword, 0.1);
  float gx = abs(sp.x - 358.), gy = abs(sp.y - 172.);
  float star = (step(gx, 1.6) * step(gy, 0.6) + step(gy, 1.6) * step(gx, 0.6)) * (pow(max(0., sin(uTime * 1.1)), 12.) + uDraw * 0.4);
  c += vec3(0.85, 0.95, 1.) * star * 1.1;

  // crows, embers, breath and grit, one art pixel each
  vec4 ov = texelFetch(uOver, tp, 0);
  c = mix(c, ov.rgb, ov.a);

  // halftone: in the sky the dot's size follows its brightness; elsewhere only a little
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float hk = (knight < 0.5 && (back > 0.5 || paint > 0.5)) ? 0.55 : 0.2;
  float rad = 0.5 * mix(1., clamp(0.5 + 1.1 * sqrt(lum), 0., 1.), hk);
  float aa = 1.2 / uRect.z;
  float a = 1. - smoothstep(rad - aa, rad + aa, length(local));
  o = vec4(mix(c * 0.25, min(c, vec3(1.)), a), 1.);
}`;

export const BAKE_FS = `#version 300 es
precision highp float;
uniform sampler2D uMask;
uniform vec2 uArt;
uniform float uTime;
uniform int uMode;   // 0 = clouds (every frame), 1 = the Ring (once)
out vec4 o;
${NOISE}
// clouds grow only inside the old clouds' footprint (the mask's G). The banks sway a few pixels,
// their shapes slowly churn, and the edges fray into wisps that come and go.
float cloud(vec2 ap) {
  float guide = texture(uMask, (ap - vec2(2.5 * sin(uTime * 0.06), 0.)) / uArt).g;
  if (guide < 0.02) return 0.;
  vec2 q = ap * vec2(0.06, 0.12) + vec2(uTime * 0.035, 0.);
  vec2 w = vec2(fbm(q * 0.6 + 3.1 + vec2(0., uTime * 0.05)), fbm(q * 0.6 - 7.7 - vec2(uTime * 0.04, 0.)));
  float n = fbm(q + w * 1.1);
  float fray = fbm(ap * vec2(0.11, 0.2) + vec2(uTime * 0.25, -uTime * 0.06));   // fast and fine: eats the edges
  float v = guide * 0.8 + n * 0.62 - 0.05 - (fray - 0.5) * 0.42 * (1. - guide);
  float body = smoothstep(0.5, 0.64, v);                                      // crisp, puffy edges
  float wisp = smoothstep(0.4, 0.5, v) * smoothstep(0.45, 0.7, fray) * 0.55;  // thin wisps below that
  return max(body, wisp);
}
float billow(vec2 ap) {
  vec2 q = ap * vec2(0.16, 0.3) + vec2(uTime * 0.03, 0.);
  return fbm(q + fbm(q * 0.5) * 1.5);
}
// The Ring, mirrored about x = 349: four circles, the axis, the crescent on top, short thorns.
// Returns (distance to the nearest stroke in stroke half-widths, its brightness, distance to a thorn).
float h1(float n) { return fract(sin(n * 91.345) * 47453.21); }
vec3 ringDist(vec2 p0) {
  const float K = 0.85;                                   // the whole symbol, scaled about its foot
  vec2 p = (p0 - vec2(349., 110.)) / K + vec2(349., 110.);
  float best = 1e3, br = 0., hits = 0., thorn = 1e3;
  vec4 C[4] = vec4[4](vec4(349., 78., 26.5, 1.), vec4(349., 63.9, 24.3, 0.65), vec4(336.9, 84.8, 24.1, 0.6), vec4(361.1, 84.8, 24.1, 0.6));
  bool left = p.x < 349.;
  for (int c = 0; c < 4; c++) {
    float dd = abs(length(p - C[c].xy) - C[c].z) / (c == 0 ? 0.85 : 0.6);   // the big circle is a heavier stroke
    if (dd < 1.4) hits += 1.;
    if (dd < best) { best = dd; br = C[c].w; }
    // thorns: short needles leaving the stroke at a slant, mirrored so the symbol stays symmetric
    for (int k = 0; k < 18; k++) {
      float fk = float(k) + float(c) * 18.;
      float a0 = h1(fk) * 6.2832; vec2 dir = vec2(cos(a0), sin(a0));
      vec2 cc0 = C[c].xy;
      float tilt = (h1(fk + 7.) - 0.5) * 1.6, len = 2.5 + 4.5 * h1(fk + 3.);
      if (left) { dir.x = -dir.x; tilt = -tilt; if (c >= 2) cc0.x = 698. - cc0.x; }
      vec2 base = cc0 + dir * C[c].z;
      vec2 nd = normalize(vec2(dir.x * cos(tilt) - dir.y * sin(tilt), dir.x * sin(tilt) + dir.y * cos(tilt))) * (h1(fk + 11.) > 0.5 ? 1. : -1.);
      thorn = min(thorn, seg(p, base, base + nd * len));
    }
  }
  float axis = (p.y > 12. && p.y < 110. ? abs(p.x - 349.) : 1e3) / 0.6;
  if (axis < 1.4) hits += 1.;
  if (axis < best) { best = axis; br = 0.85; }
  // the crescent: a curve that tapers to points at both ends
  vec2 prev = vec2(315., 4.4);
  for (int i = 1; i <= 14; i++) {
    float t = float(i) / 14.;
    vec2 q = mix(mix(vec2(315., 4.4), vec2(349., 16.7), t), mix(vec2(349., 16.7), vec2(383., 4.4), t), t);
    float dd = seg(p, prev, q) / (0.3 + 0.9 * sin(3.14159 * (t - 0.5 / 14.)));
    if (dd < best) { best = dd; br = 0.85; }
    prev = q;
  }
  // where strokes cross, the light adds up
  return vec3(best * K * 0.6, br * (hits > 0. ? 1.35 + 0.7 * (hits - 1.) : 1.), thorn * K);
}
void main() {
  vec2 ap = gl_FragCoord.xy;     // one texel per art pixel; row 0 = top of the art
  if (uMode == 0) o = vec4(cloud(ap), billow(ap), 0., 1.);
  else { vec3 r = ringDist(ap); o = vec4(min(r.x / 16., 1.), min(r.y / 1.6, 1.), min(r.z / 8., 1.), 1.); }
}`;
