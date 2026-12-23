/* Draws ONE can with its printed face, and, when asked, the same can with its wrap peeling off: one paper, art outside, writing inside, bare metal under it.
   Does not know about scenes, clicks or timing: app.js tells it where and how far. Units are pixels of the painted can (924 x 1630). */
const { DESIGNS, lyingFace, printStrip, HS, FACE_W, FACE_H, rnd } = require("strips");
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, RR = 429, D2 = Math.PI / 180, SPAN = 152 * D2, ROUND = 2 * Math.PI * RR;
// where the wrap leaves the can, for p units of it already off (0 = facing you, 90 = right edge). It crosses the front, then stays at the right while the can turns
const line = (p) => -62 * D2 + SPAN * (1 - (1 - Math.min(1, p / RR / (1.6 * SPAN))) ** 1.6);
const NOISE = "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}";
function reelStage(cv, tin, paper) {
  const gl = cv.getContext("webgl2", { premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true });
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, "precision highp float;" + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, "uniform vec2 view;attribute vec2 a,l,c;attribute vec2 m;varying vec2 L,C,M;void main(){L=l;C=c;M=m;gl_Position=vec4(a.x/view.x*2.-1.,1.-a.y/view.y*2.,0,1);}"));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, NOISE + `varying vec2 L,C,M;uniform sampler2D can,ink,paper,wrap;uniform float mode;uniform vec3 tone;
    void main(){ if(mode<.5){vec4 c=texture2D(can,C);gl_FragColor=vec4(c.rgb*c.a,c.a);return;}
      if(mode>2.5){vec4 q=texture2D(can,C);vec4 b=texture2D(ink,L);float g=q.g,st=n(vec2(L.x*9.,L.y*520.))*.5+n(vec2(L.x*31.,L.y*1300.))*.5;vec3 m=mix(vec3(.30,.335,.38),vec3(.86,.885,.90),smoothstep(.50,1.,g));m*=.90+.17*st;m=mix(m,m*vec3(.80,.83,.87),.35*n(vec2(L.x*14.,L.y*3.)));m=mix(m,m*b.rgb/max(b.a,.01),b.a);m*=1.-.5*M.y;gl_FragColor=vec4(min(m*tone,1.)*q.a,q.a);return;}
      if(mode>1.5&&!gl_FrontFacing){vec4 w=texture2D(wrap,C);vec3 o=w.rgb/max(w.a,.01);gl_FragColor=vec4(o*tone*(.66+.3*(1.-clamp(M.x,0.,1.))),1.);return;}
      vec4 k=texture2D(ink,L);if(k.a<.01)discard;vec3 i=k.rgb/k.a;vec2 px=L*vec2(2400.,1130.);vec3 pap=texture2D(paper,L*vec2(2.,1.)).rgb;i=mix(i,i*(pap*1.1),.7);
      if(mode<1.5){vec4 q=texture2D(can,C);vec3 c=q.rgb;i=i*pow(c,vec3(1.9))*1.12+.13*smoothstep(.86,.99,c.g)*vec3(1.,.98,.92);float a=k.a*q.a;gl_FragColor=vec4(i*a,a);return;}
      float t=M.x+(n(px*vec2(.05,.004))-.5)*.035;vec3 lit=i*.985,s=mix(lit,lit*vec3(.88,.91,.96),smoothstep(.16,.22,t));s=mix(s,lit*vec3(.70,.74,.83),smoothstep(.42,.49,t));s=mix(s,min(lit*1.07+.03,1.),smoothstep(.12,.2,-t));
      s*=1.-.42*M.y; gl_FragColor=vec4(min(s*tone,1.)*k.a,k.a); }`)); gl.linkProgram(pr); gl.useProgram(pr);
  const U = (n) => gl.getUniformLocation(pr, n), ani = gl.getExtension("EXT_texture_filter_anisotropic");
  const tex = (unit, src) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex[unit] ??= gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, unit === 1 || unit > 2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); const rep = unit === 2 || unit === 4 ? gl.REPEAT : gl.CLAMP_TO_EDGE; for (const [p, v] of [[gl.TEXTURE_WRAP_S, rep], [gl.TEXTURE_WRAP_T, rep], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, p, v); if (ani) gl.texParameteri(gl.TEXTURE_2D, ani.TEXTURE_MAX_ANISOTROPY_EXT, 4); };
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  ["a", "l", "c", "m"].forEach((n, i) => { const l = gl.getAttribLocation(pr, n); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 32, i * 8); });
  const mesh = (mode, ink, d) => { gl.uniform1f(U("mode"), mode); gl.uniform1i(U("ink"), ink); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLE_STRIP, 0, d.length / 8); };

  tex(0, tin); tex(2, paper); gl.uniform1i(U("can"), 0); gl.uniform1i(U("paper"), 2); gl.uniform1i(U("wrap"), 3);
  const sheet = new Float32Array(8 * 8 * 540), strip = document.createElement("canvas"); let box = null, key = "";
  const start = (w, h, r) => { if (cv.width !== (w * r | 0) || cv.height !== (h * r | 0)) { cv.width = w * r; cv.height = h * r; } gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(U("view"), w, h); };
  const wear = (canvas) => tex(3, canvas);                                            // the printed half of the can that faces you
  function face(id, held, phone, shelf, art) { const c = Object.assign(document.createElement("canvas"), { width: FACE_W, height: FACE_H }), x = c.getContext("2d"); if (shelf) x.drawImage(shelf, 0, 0); else DESIGNS[id].face(x, FACE_W / 2); return c; }
  // what is under the wrap: two lines of old glue and the name, printed where it faces you once all the paper is off
  const under = (id, name, phone, base) => { const W = 2048, k = W / ROUND, c = Object.assign(document.createElement("canvas"), { width: W, height: 864 }), x = c.getContext("2d"), len = sheetLen(id, phone), X = ((-Math.PI / 2 + (len + 40) / RR - Math.PI / 2) * RR * k + W) % W;
    x.fillStyle = "rgba(214,190,140,.55)"; for (const a of [-86, -94]) for (let y = 0; y < 864; y += 6) x.fillRect((a * D2 * RR * k + W) % W + rnd(y) * 3, y, 3 + rnd(y + 9) * 5, 5);
    // a torn strip of the wrap that stayed on
    { const X1 = (X - (phone ? 470 : 500) * k + 2 * W) % W; for (const dx of [0, -W, W]) for (const [col, a, b] of [["#f3ead2", 58, 0], [base, 44, 7]]) { x.fillStyle = col; x.beginPath(); for (let y = 0; y <= 864; y += 12) x.lineTo(X1 + dx - 16 + rnd(y >> 5) * b, y); for (let y = 864; y >= 0; y -= 12) x.lineTo(X1 + dx - 16 + a * (.55 + .6 * Math.sin(y * .011 + 1) ** 2) + rnd(y) * 6, y); x.fill(); } }
    for (const dx of [0, -W, W]) { x.save(); x.translate(X + dx, 432); if (phone) x.rotate(-Math.PI / 2); x.font = '700 100px "Barlow Condensed"'; const z = Math.min(phone ? 170 : 150, 100 * (phone ? 640 : 460) / x.measureText(name).width); x.font = `700 ${z}px "Barlow Condensed"`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "rgba(38,48,62,.86)"; x.fillText(name, 0, 0); x.fillRect(-60, z * .62, 120, 5); x.restore(); } tex(4, c); };
  const print = (id, phone, o, tick) => { const k = id + phone + o.st + tick; if (k !== key) { key = k; box = printStrip(strip, id, phone, o); tex(1, strip); } };
  // o: k scale, cx cy where the can stands on screen, rot + lean, pull = how much strip is out, loose = how much it flaps, t = phone
  function draw(o) { const a = o.rot + (o.lean || 0), cs = Math.cos(a), sn = Math.sin(a), px = o.cx + Math.sin(o.lean || 0) * (o.t ? 0 : 815 * o.k), P = (x, y) => { const X = x * o.k, Y = (y - 860) * o.k; return [px + X * cs - Y * sn, o.cy + 45 * o.k * Math.cos(o.rot) + X * sn + Y * cs]; };
    if (!o.gone) mesh(0, 3, [[-462, 0], [462, 0], [-462, 1630], [462, 1630]].flatMap(([x, y]) => [...P(x, y), 0, 0, (x + 462) / 924, y / 1630, 0, 0]));
    const arc = (q, v) => mix(295 + 55 * q, 1425 + 116 * q, v), len = strip.width, F = o.pull > 0 ? o.pull * (len + 40) / len : 0, edge = F ? line(F) : -Math.PI / 2 + 28 * D2 * (o.turn || 0), spin = F ? -Math.PI / 2 + F / RR - edge : -28 * D2 * (o.turn || 0);
    // a piece of the round wall between two angles. The surface turns under it by `spin`
    const wall = (a0, a1, mode, ink, u) => { if (a1 - a0 < .004 || o.gone) return; const d = [], n = 48; for (let i = 0; i <= n; i++) { const th = mix(a0, a1, i / n), x = RR * Math.sin(th), q = Math.cos(th); for (const v of [0, 1]) { const y = arc(q, v); d.push(...P(x, y), u(th), v, (x + 462) / 924, y / 1630, 0, F ? Math.exp(-(edge - th) * RR / 70) : 0); } } mesh(mode, ink, d); };
    const E = Math.PI / 2, tail = clamp(-E - (2 * Math.PI - len / RR) - spin, -E, edge);
    if (o.turn) { wall(-E, edge, 3, 4, (th) => (th + spin) * RR / ROUND + 1); if (F < len * .5) wall(-E, tail, 1, 3, () => .004); }   // bare metal, and the wrap's own far end going round the back
    wall(edge, E, 1, 3, (th) => .5 + (th + spin) * RR / FACE_W);
    if (!F) return { P, at: null };
    // the loose part: it folds back on itself where it leaves the can, then runs out to the right. The top corner leads
    const N = 260, full = clamp(F / len), skew = 170 * (1 - clamp(F / 1100)), J = skew > 0 ? 8 : 1, rows = [];
    for (let j = 0; j <= J; j++) { const f = Math.max(1, F - skew * j / J), ds = f / N, th = line(f), r = Math.max(36, Math.min(f / 2.6, RR * Math.tan(Math.min(0, th) / 2) ** 2)), a0 = Math.PI - th; let x = RR * Math.sin(th), z = RR * Math.cos(th); const pts = [];
      for (let i = 0; i <= N; i++) { const q = i * ds, k = q / len, past = clamp((q - r * a0) / 300), al = Math.max(0, a0 - q / r) + past * ((.2 * Math.sin(k * 7.3 - .9) + .09 * Math.sin(k * 19 + 2.2) + .04 * Math.sin(k * 43)) * full + (o.loose || 0) * .5 * Math.sin(q * .0052 - o.now * 15) - (o.off || 0) * 1.5 * k); pts.push([x, z, al, q, f]); x += Math.cos(al) * ds; z += Math.sin(al) * ds; } rows.push(pts); }
    const at = (i, v) => { const [X, Z, , q] = rows[Math.round(clamp(v) * J)][i], k = q / len, b = Math.min(1.25, Z / RR); return [X + (o.off || 0) ** 2 * 5200, 860 - (o.off || 0) * 260 * k + 55 * b + (v - .5) * (HS + 61 * b) * .985 * (1 + .03 * k) + 18 * k * k * full]; };
    { let n = 0; const put = (i, v) => { const t = rows[Math.round(v * J)][i], [a, b] = P(...at(i, v)), left = (t[4] - t[3]); for (const y of [a, b, 1 - left / len, v, .5 + (-E + left / RR) * RR / FACE_W, v, Math.sin(t[2]) * .75, Math.exp(-t[3] / 26)]) sheet[n++] = y; };
      for (let j = 0; j < J; j++) { if (j) put(0, j / J); for (let i = 0; i <= N; i++) { put(i, j / J); put(i, (j + 1) / J); } if (j < J - 1) put(N, (j + 1) / J); }
      gl.uniform1f(U("mode"), 2); gl.uniform1i(U("ink"), 1); gl.bufferData(gl.ARRAY_BUFFER, sheet.subarray(0, n), gl.DYNAMIC_DRAW); gl.enable(gl.CULL_FACE); for (const f of [gl.FRONT, gl.BACK]) { gl.cullFace(f); gl.drawArrays(gl.TRIANGLE_STRIP, 0, n / 8); } gl.disable(gl.CULL_FACE); }   // its outside first, then the side with the writing
    const at2 = (u, v) => P(...at(Math.round(clamp((u - (len - F)) / F) * N), v)), spot = (b) => [[0, 1], [2, 1], [0, 3], [2, 3]].map(([i, j]) => at2(b[i] * len, b[j]));
    return { P, at, N, full, link: box.link && spot(box.link), seal: box.seal && spot(box.seal) }; }
  return { start, wear, face, under, print, draw, tin: (img) => tex(0, img), tone: (t) => gl.uniform3fv(U("tone"), t) };
}
const sheetLen = (id, tall) => (tall ? DESIGNS[id].tall : DESIGNS[id].wide).len;
Object.assign(exports, { reelStage, sheetLen, DESIGNS, HS, RR, rnd, FACE_W, FACE_H });
