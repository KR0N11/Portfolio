const { ITEMS } = require("items"), { canFace, lid } = require("cans"), { living } = require("sky"), { reelStage, sheetLen, DESIGNS, HS, RR, rnd, FACE_W, FACE_H } = require("reel"), { holoStage } = require("holo"), { words } = require("holo_faces"), { noteStage } = require("note"), { person } = require("content");
const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search);
const BX = [[1119, 1186, 1255, 1322, 1389, 1454, 1518, 1582], [1116, 1181, 1246, 1328, 1393, 1457, 1519, 1581]],
  // no two neighbours the same size: wide, tall [and a lean in degrees]. The three jobs are one calm set
  SHAPE = { pixelring: [1, 1], archlens: [.94, 1.05], waypoint: [1.03, .96], sentinel: [1.07, .9], sisyphus: [1, 1.05, 3], loom: [.9, 1.12], recap: [1.06, .91], mactype: [.97, 1.03], genetec: [1.02, .96], vffice: [1.02, .96], paultech: [1.02, .96], school: [.97, 1.02], photography: [1.06, .91], travel: [.94, 1.05], games: [.9, 1.12], anime: [1, 1, -2] },
  LX = [[1110, 1181, 1252, 1321, 1390, 1460, 1527, 1592], [1109, 1177, 1251, 1320, 1390, 1457, 1527, 1590]], LY = [560, 770], BASE = [526, 735], CAN_H = 108, CAN_W = CAN_H * 924 / 1630;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, io = (x) => x * x * x * (x * (6 * x - 15) + 10), out = (x) => 1 - (1 - x) ** 3;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; });

/* ---------- tiny WebGL helpers ---------- */
function glOn(cv) {
  const gl = cv.getContext("webgl", { premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true });
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, "precision highp float;" + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); const u = {}; return { p, u: (n) => (u[n] ??= gl.getUniformLocation(p, n)) }; };
  const tex = (src) => { const t = gl.createTexture(); set(t, src); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const set = (t, src) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); };
  const bind = (n, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); };
  const buf = gl.createBuffer();
  const mesh = (pr, data, sizes, mode) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); const stride = sizes.reduce((a, b) => a + b[1], 0); let o = 0; for (const [n, s] of sizes) { const l = gl.getAttribLocation(pr.p, n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, stride * 4, o * 4); } o += s; } gl.drawArrays(mode, 0, data.length / stride); };
  return { gl, prog, tex, set, bind, mesh };
}
const NOISE = "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}";

/* ---------- the road: a real ground plane, so the painted name passes under you ---------- */
const HOR = 868, KERB = 1404, EYE = KERB - HOR, FOC = 950;
const LIGHT = { day: { paint: [1, 1, 1], pool: 0, shade: .8 }, night: { paint: [.5, .54, .6], pool: 1.25, shade: .62 }, cyber: { paint: [.62, .72, .74], pool: .9, shade: .7 } };
function roadPainter(cv, imgs, name, a, world, macs, wake, reach) {
  const zAt = (y) => FOC / a.s - FOC * EYE / (y - a.hy), tall = innerWidth < innerHeight, z0 = zAt(Math.max(innerHeight * (tall ? .5 : .7), a.hy + EYE * a.s + innerHeight * .05)), yb = innerHeight * (tall ? .93 : .95), z1 = zAt(yb), wide = innerWidth * (tall ? .8 : .8) / (yb - a.hy) * EYE;
  const g = glOn(cv), { gl } = g, pr = g.prog("attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}", NOISE + `uniform sampler2D road,nm,mac;uniform vec4 box;uniform vec3 tone;uniform float pool,wet,awake,mach,t,reach,gloom;uniform float hy,s,cx,camX,ratio,ht;
    void main(){ vec2 q=vec2(gl_FragCoord.x,ht-gl_FragCoord.y)/ratio; float up=q.y-hy; if(up<=0.)discard; float d=${FOC}.*${EYE}./up, dk=${FOC}./s, X=(q.x-cx)/up*${EYE}.+camX, near=dk-d;
      float edge=near-(n(vec2(X*.02,1.))*26.+n(vec2(X*.11,4.))*9.); vec2 uv=vec2((X+320.)/3360.,(near+30.)/1890.); uv=1.-abs(1.-mod(uv,2.)); vec3 c=texture2D(road,uv).rgb;
      vec2 q2=(vec2(X,near)-box.xy)/box.zw; if(q2.x>0.&&q2.x<1.&&q2.y>0.&&q2.y<1.){vec4 p=texture2D(nm,q2); c=mix(c,p.rgb*tone,p.a);} float lit=exp(-pow((X-1364.)/430.,2.)-pow(max(near,0.)/420.,2.)); lit=mix(lit,floor(lit*5.+n(vec2(X*.012,near*.03)))/5.,.35); c*=1.+pool*lit*vec3(1.,.98,.86); float ink=0.; if(q2.x>0.&&q2.x<1.&&q2.y>0.&&q2.y<1.)ink=texture2D(nm,q2).a;
      if(wet>0.){ float w=n(vec2(X*.02,near*.012+t*.25))-.5, H=${EYE}.*max(near,0.)/d*(1.+.1*w), Xm=camX+(X-camX)*dk/d+w*46.*smoothstep(0.,300.,near)-mach; vec2 mu=vec2((Xm-920.)/1360.,(1366.-H-150.)/1250.); vec3 m=vec3(0.); float hit=smoothstep(.04,.14,mu.x)*(1.-smoothstep(.5,.6,mu.x))*smoothstep(0.,.03,mu.y);
        for(int i=-2;i<3;i++){vec4 k=texture2D(mac,mu+vec2(float(i)*.0035,float(i)*.014)); m+=k.rgb*k.a*.2;} m*=hit; vec2 wn=vec2(Xm,1366.-H); float glass=smoothstep(1030.,1060.,wn.x)*(1.-smoothstep(1620.,1650.,wn.x))*smoothstep(330.,370.,wn.y)*(1.-smoothstep(760.,800.,wn.y)); m=m*(.35+.65*awake)+vec3(1.,.78,.42)*glass*.55*awake;
        float pud=smoothstep(.22,.78,n(vec2(X*.006,near*.011))*.65+n(vec2(X*.021+7.,near*.034))*.35); float streak=.62+.38*n(vec2(X*.05,near*.006)); c+=m*wet*(.25+.75*pud)*streak*(1.-.96*ink)*smoothstep(2.,30.,near); }   // the machine, upside down in the puddles, broken by the grain of the road
      c*=mix(1.,gloom,smoothstep(reach-220.,reach,near+n(vec2(X*.02,near*.02))*90.)); float a=smoothstep(0.,16.,edge); gl_FragColor=vec4(c*a,a); }`);
  const t = Object.fromEntries(Object.entries(imgs).map(([k, i]) => [k, g.tex(i)])), tn = g.tex(name), tm = Object.fromEntries(Object.entries(macs).map(([k, i]) => [k, g.tex(i)]));
  return (cam, now = 0) => { const r = Math.min(devicePixelRatio, 2); if (cv.width !== innerWidth * r | 0) { cv.width = innerWidth * r; cv.height = innerHeight * r; } gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(pr.p); g.bind(0, t[world()]); gl.uniform3fv(pr.u("tone"), LIGHT[world()].paint); gl.uniform1f(pr.u("pool"), LIGHT[world()].pool); g.bind(1, tn); g.bind(2, tm[world()]); gl.uniform1i(pr.u("mac"), 2); gl.uniform1f(pr.u("wet"), { day: 0, night: .3, cyber: .55 }[world()] * (innerWidth < innerHeight ? .45 : 1)); gl.uniform1f(pr.u("awake"), wake()); { const r = reach(); gl.uniform1f(pr.u("reach"), r < 1 ? 60 + r * (z1 + 500) : 1e6); gl.uniform1f(pr.u("gloom"), { day: .74, night: .5, cyber: .36 }[world()]); } gl.uniform1f(pr.u("mach"), cam.mach / cam.s); gl.uniform1f(pr.u("t"), reduce ? 0 : now % 900); gl.uniform1i(pr.u("road"), 0); gl.uniform1i(pr.u("nm"), 1); gl.uniform4f(pr.u("box"), 1364 - wide / 2, z0, wide, z1 - z0); for (const [n, v] of Object.entries({ hy: cam.hy, s: cam.s, cx: innerWidth / 2, camX: cam.x, ratio: r, ht: cv.height })) gl.uniform1f(pr.u(n), v); g.mesh(pr, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [["p", 2]], gl.TRIANGLE_STRIP); };
}

const TONE = { day: [1, 1, 1], night: [.93, .94, .97], cyber: [.95, .97, .97] };

(async () => {
  const text = "Kill SentinelPixelRing09:12%→Ping Chun Lui Software developer";
  const fonts = Promise.all([`400 20px "BIZ UDPGothic"`, `700 20px "BIZ UDPGothic"`, `700 20px "Shippori Mincho B1"`, `800 40px "M PLUS Rounded 1c"`, `700 20px "M PLUS Rounded 1c"`, `700 20px "Barlow Condensed"`, `400 20px "Dela Gothic One"`, `400 20px "Jersey 15"`, `400 20px "Nanum Pen Script"`].map((f) => document.fonts.load(f, text)));
  const [paper, name] = await Promise.all([load(ART.paper), load(innerWidth < innerHeight ? ART.tall : ART.name)]);
  const names = Object.keys(ART.worlds), roads = Object.fromEntries(await Promise.all(names.map(async (w) => [w, await load(ART.worlds[w].road)]))), macs = Object.fromEntries(await Promise.all(names.map(async (w) => [w, await load(ART.worlds[w].machine)]))), tins = Object.fromEntries(await Promise.all(names.map(async (w) => [w, await load(ART.worlds[w].can)])));
  let alive = null, worn = ""; try { alive = living($("#alive"), ART.films, await load(ART.train)); } catch (e) { console.warn(e); } if (!alive) $("#alive").remove();
  const sky = () => { const t = innerHeight > innerWidth * .95, i = $("#farImg"), a = ART.worlds[world]; i.style.cssText = `position:absolute;max-width:none;width:${t ? 2720 : 3450}px;height:${t ? 3536 : 1536}px;left:${t ? 0 : -365}px;top:${t ? -2000 : 0}px`; const u = t ? a.tall : a.far; if (i.getAttribute("src") !== u) i.src = u; if (alive && worn !== world + t) { worn = world + t; load(u).then((im) => { if (worn === world + t) alive.wear(world, im, t, reduce); }); } };
  const pics = Object.fromEntries(await Promise.all(Object.entries(ART.pics).map(async ([k, u]) => [k, await load(u)]))), logos = Object.fromEntries(await Promise.all(Object.entries(ART.logos).map(async ([k, u]) => [k, await load(u)])));
  let retin = () => {}, later = 0; addEventListener("resize", () => { sky(); clearTimeout(later); later = setTimeout(() => retin(), 250); });   // the shelf is drawn again at its new size
  let world = names.includes(Q.get("world")) ? Q.get("world") : "cyber"; try { if (!Q.has("world") && names.includes(localStorage.scene)) world = localStorage.scene; } catch {}   // the city is the main one
  const PLACE = { day: "noon", night: "late night", cyber: "the city" };
  const dress = async (w) => { const a = ART.worlds[w]; await Promise.all([load(innerHeight > innerWidth * .95 ? a.tall : a.far), load(a.machine), load(a.sign)]); world = w; sky(); retin(); $("#machineImg").src = a.machine; const st = $("#stage"); st.classList.remove(...names); st.classList.add(w); for (const k of ["far", "machine", "sign"]) st.style.setProperty("--" + k, `url(${a[k]})`); for (const b of document.querySelectorAll("#worlds button")) b.setAttribute("aria-label", b.dataset.w === w ? "Change the scene" : "Change the scene to " + PLACE[b.dataset.w]); await Promise.all([$("#farImg").decode(), $("#machineImg").decode()]).catch(() => {}); };
  await dress(world);
  const clips = Object.fromEntries(await Promise.all(Object.entries(ART.clips).map(async ([k, u]) => [k, URL.createObjectURL(await (await fetch(u)).blob())])));   // real files in memory: a video given as one long address is slow to start and seek
  await Promise.race([fonts, new Promise((r) => setTimeout(r, 3500))]);
  const stage = reelStage($("#cans"), tins[world], paper);

  // every can is one painting printed on the metal (cans.js)
  const skins = Object.fromEntries(await Promise.all(Object.entries(ART.cans).map(async ([k, u]) => [k, await load(u)]))), held = {}, heldFace = (id) => (held[id] ??= canFace(id, skins[id], logos)), wide = (id) => SHAPE[id][0] / SHAPE[id][1];
  /* shelf cans: drawn once per scene, because the metal reflects the place */
  // a pen tick on the tag under every can you have opened
  let had = new Set(); try { had = new Set(JSON.parse(localStorage.opened || "[]")); } catch {}
  const tick1 = (id) => { const it = ITEMS.find((i) => i.slug === id), n = document.createElementNS("http://www.w3.org/2000/svg", "svg"); n.setAttribute("viewBox", "0 0 30 22"); n.setAttribute("class", "tick"); n.innerHTML = '<path d="M4 12 C7 14 9 17 11 19 C14 12 20 6 27 2"/>'; n.style.cssText = `left:${LX[it.row][it.col] - 13}px;top:${LY[it.row] - 35}px`; $("#lamps").append(n); return n; };
  const mark = (id) => { if (had.has(id)) return; had.add(id); try { localStorage.opened = JSON.stringify([...had]); } catch {} const p = tick1(id).firstChild; if (!reduce) p.animate([{ strokeDashoffset: 40 }, { strokeDashoffset: 0 }], { duration: 320, easing: "ease-out" }); };
  const btn = {}; const shelfCv = document.createElement("canvas"); const mini = reelStage(shelfCv, tins[world], paper), srcs = {}; mini.tone(TONE.day);
  for (const it of ITEMS) {
    srcs[it.slug] = canFace(it.slug, skins[it.slug], logos, wide(it.slug), true);
    const b = document.createElement("button"); b.className = "can"; b.setAttribute("aria-label", it.name); b.style.cssText = (([sx, sy, lean = 0]) => `left:${BX[it.row][it.col] - CAN_W * sx / 2}px;top:${BASE[it.row] - CAN_H * sy}px;width:${CAN_W * sx}px;height:${CAN_H * sy}px;--r:${lean}deg;--h:${it.col % 2 ? 3 : -3}deg`)(SHAPE[it.slug]); const c = document.createElement("canvas"); c.width = 160; c.height = 282; b.append(c); b.onclick = () => pick(it.slug); $("#shelf").append(b); btn[it.slug] = b; const hit = document.createElement("span"); hit.style.cssText = "position:absolute;left:-5%;right:-5%;top:0;height:calc(100% + 50px)"; b.append(hit);
    const lamp = document.createElement("i"), num = String(it.row * 8 + it.col + 1).padStart(2, "0"); lamp.className = "lamp" + (!it.row ? "" : it.group === "work" ? " hot" : " room"); lamp.style.cssText = `left:${LX[it.row][it.col] - 22}px;top:${LY[it.row] - 10}px`; $("#lamps").append(lamp); b.lamp = lamp; for (const [e, v] of [["pointerenter", 1], ["focus", 1], ["pointerleave", 0], ["blur", 0]]) b.addEventListener(e, () => { lamp.classList.toggle("on", !!v); $("#count").textContent = v ? num : ""; }); b.addEventListener("pointerdown", () => lamp.classList.add("down")); for (const e of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(e, () => lamp.classList.remove("down"));
  }
  retin = () => { stage.tin(tins[world]); stage.tone(TONE[world]); mini.tin(tins[world]); const SW = 184, SH = 324;
    for (const it of ITEMS) { mini.wear(srcs[it.slug], lid(it.slug)); mini.start(SW, SH, 5); mini.draw({ cx: SW / 2, cy: 815 * SW / 924, k: SW / 924, rot: 0 }); const x = btn[it.slug].firstChild.getContext("2d"); let from = shelfCv, w = shelfCv.width, h = shelfCv.height;
      const cv0 = btn[it.slug].firstChild, [sx, sy] = SHAPE[it.slug], z = cams().front.s * Math.min(devicePixelRatio, 3) * 1.08, tw = Math.max(24, Math.round(CAN_W * sx * z)), th = Math.max(40, Math.round(CAN_H * sy * z)); cv0.width = tw; cv0.height = th;
      while (w > tw * 2.1) { const t = document.createElement("canvas"); t.width = w >>= 1; t.height = h >>= 1; const q = t.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(from, 0, 0, w, h); from = t; }   // halve step by step: small cans stay clean
      x.clearRect(0, 0, tw, th); x.imageSmoothingQuality = "high"; x.drawImage(from, 0, 0, tw, th); x.scale(tw / 160, th / 282); x.globalCompositeOperation = "source-atop"; if (world !== "day") { const near = it.row ? .16 : 1, g = x.createLinearGradient(0, 0, 0, 282), mid = 1 - Math.abs(BX[it.row][it.col] - 1440) / 330 * .45; g.addColorStop(0, `rgba(255,238,190,${.42 * near * mid})`); g.addColorStop(.2, `rgba(255,232,176,${.16 * near * mid})`); g.addColorStop(.45, "rgba(16,30,38,0)"); g.addColorStop(1, `rgba(12,24,32,${it.row ? .28 : .3})`); x.fillStyle = g; x.fillRect(0, 0, 160, 282); } else { x.fillStyle = { day: "rgba(198,204,208,.3)", night: "rgba(122,134,156,.42)", cyber: "rgba(92,116,122,.45)" }[world]; x.fillRect(0, 0, 160, 50); x.fillRect(0, 266, 160, 16); } x.globalCompositeOperation = "source-over"; } };   // calmer metal at this size, like the machine
  // the window's light on the ground in front of it: a few flat strokes, wider the further they fall. It leaves with the machine
  { const x = $("#spill").getContext("2d"); x.filter = "blur(1.5px)"; for (const [n, al] of [[0, .10], [1, .09], [2, .08]]) for (let i = 0; i < 15; i++) { const y = 10 + i * 11.5, w = (300 + i * 13) * (1 - n * .24), o = (rnd(i * 7 + n * 31) - .5) * 46, d = (rnd(i * 3 + n * 17) - .5) * 60; x.fillStyle = `rgba(255,226,164,${al * (1 - i / 16)})`; x.beginPath(); x.moveTo(450 - w + o, y); x.lineTo(450 + w * .9 + d, y - 3); x.lineTo(450 + w + d, y + 8); x.lineTo(450 - w * .94 + o, y + 13); x.fill(); } }

  /* ---------- where the camera is ---------- */
  const cams = () => { const w = innerWidth, h = innerHeight, end = Math.max(Math.min(.93 * h / 1204, (w < h ? w / 700 : .95 * w / 800)), 0), sEnd = Math.max(end, w / 2720), g1 = Math.max(Math.min(.972 * h, h / 2 + end * 602 + h * .1), h * .03 + 1204 * sEnd);   // on a very wide window the foot goes under the edge, never the name
    const sR = Math.max(sEnd * 1.22, w / 2000); return { road: { x: 1364, s: Math.max(sEnd * (w < h ? .57 : .66), w / 3440), hy: w < h ? h * .25 : clamp((HOR - 340) * Math.max(sEnd * .66, w / 3440) + .03 * h, .36 * h, .42 * h), mach: 0 }, front: { x: 1364, s: sEnd, hy: g1 - (1366 - HOR) * sEnd, mach: 0 }, read: { x: Math.max(1364 - (w / sR) * .24, w / 2 / sR + 6), s: sR, hy: h * .85 - EYE * sR, mach: w * 1.15 } }; };
  retin(); had.forEach((id) => ITEMS.some((i) => i.slug === id) && tick1(id));
  const lerpCam = (a, b, k, kt = k) => ({ x: mix(a.x, b.x, k), s: 1 / mix(1 / a.s, 1 / b.s, k), hy: mix(a.hy, b.hy, kt), mach: mix(a.mach, b.mach, k) });
  const drawRoad = roadPainter($("#road"), roads, name, cams().road, () => world, macs, () => awake, () => reach);
  let awake = 1, reach = 1, aerial = false, lag = 0;   // awake = the tube in the window, reach = how far its light has run down the road, aerial = looking at the rooftops, lag = moves the clock so a train is crossing when the opening starts
  let cam = cams().road;
  const place = () => { const w = innerWidth; if (aerial) return; const at = (el, dx) => { el.style.transform = `translate(${w / 2 - cam.x * cam.s + dx}px,${cam.hy - HOR * cam.s}px) scale(${cam.s})`; }; at($("#far"), 0); at($("#near"), cam.mach); drawRoad(cam, performance.now() / 1000); };

  /* ---------- the can in your hands ---------- */
  let st = "walk", cur = null, from = null, t0 = performance.now(), anim = null;
  const approved = new Set(), S = { open: 0, pull: 0, loose: 0, lean: 0, stamp: 0, at: 0 }, tall = () => innerWidth < innerHeight * .95, sm = (x) => x * x * (3 - 2 * x);
  // where the can stands: closed = in the middle, open = moved over so the strip has the room (on a phone the can lies down and the strip hangs)
  const pose = (e = sm(clamp(S.open))) => { const w = innerWidth, h = innerHeight, t = tall(), full = cur ? sheetLen(cur, t) : 2570, kc = t ? Math.min(.72 * h / 1630, (w - 60) / 924) : Math.min(.885 * h / 1630, (w - 60) / 924);
    if (t) { const ko = Math.min((w - 20) / HS, (h - 60) / (92 + 429 + full)); return { k: mix(kc, ko, e), cx: w / 2, cy: mix(h * .5, 92 * ko, e), rot: e * Math.PI / 2, t }; }
    const ko = Math.min(kc, (w - 34) / (429 + 429 + full + 30)); return { k: mix(kc, ko, e), cx: mix(w / 2, 16 + 429 * ko, e), cy: mix(h * .955 - 815 * kc, h * .955 - 815 * ko - Math.max(0, (h * .93 - 1630 * ko) * .42), e), rot: 0, t }; };
  const run = (ms, f) => new Promise((ok) => { if (reduce) { f(1); return ok(); } const a = { s: performance.now(), ms, f, ok }; anim = a; });
  const holo = holoStage($("#holo"), pics, clips);
  function shadow(o, r) { const c = $("#shade"), x = c.getContext("2d"), w = innerWidth, h = innerHeight; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } x.clearRect(0, 0, w, h); const up = o ? Math.cos(o.rot) : 0; if (up < .02) return; x.fillStyle = { day: "rgb(84,80,88)", night: "rgb(8,11,20)", cyber: "rgb(6,14,18)" }[world]; c.style.opacity = .6 * up ** 6 * o.a;
    const k = o.k, y = o.cy + 773 * k, R = RR * k; x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; x.lineTo(o.cx + 90 * k + Math.cos(a) * (R * 1.1 + rnd(i % 40) * 5), y + Math.sin(a) * (46 * k + rnd(i % 40 + 9) * 3)); } x.fill();
    if (r.at && r.full > .1 && !o.t) { const X1 = r.P(...r.at(r.N, 1))[0], X0 = o.cx + R * .5; x.beginPath(); for (let i = 0; i <= 50; i++) x.lineTo(mix(X0, X1 + 10, i / 50), y + 10 * k - rnd(i) * 3); for (let i = 50; i >= 0; i--) x.lineTo(mix(X0, X1 + 34, i / 50), y + (30 + 52 * (i / 50) ** 3) * k + rnd(i + 70) * 4); x.fill(); } }
  // the recording on the paper: one hidden player, its pieces shown between `from` and `to`
  const reelV = Object.assign(document.createElement("video"), { muted: true, playsInline: true, preload: "auto" }); reelV.className = "sr"; reelV.setAttribute("aria-hidden", "true"); $("#stage").append(reelV); let wetTick = false, rolling = false, tick = 0, lastAt = -1;
  const roll = (id) => { const d = DESIGNS[id]; rolling = false; lastAt = -1; tick++; if (!clips[id]) return; reelV.src = clips[id]; reelV.currentTime = reduce ? d.to - .6 : d.from; reelV.playbackRate = d.rate ?? 1; if (!reduce) reelV.play().catch((e) => { if (e.name !== "AbortError") console.warn("recording:", e.message); }); };
  const ink = (now) => { const d = DESIGNS[cur]; if (clips[cur]) { if (reelV.currentTime > d.to && !reelV.seeking) reelV.currentTime = d.from; if (reelV.readyState > 1 && !reelV.seeking && reelV.currentTime !== lastAt) { lastAt = reelV.currentTime; rolling = true; tick++; } }
    const L = tall() ? d.tall : d.wide, t = reduce ? 9 : S.at ? (now - S.at) / 1000 : 0; stage.print(cur, tall(), { st: S.stamp, art: pics, t, v: rolling ? reelV : clips[cur] ? pics["film_" + cur] ?? pics.siege : null }, tick + (L.anim ? "a" + Math.min(L.anim * 24, t * 24 | 0) : "")); };
  addEventListener("pointerdown", () => { if (cur && world !== "cyber" && reelV.paused && !reduce && clips[cur]) reelV.play().catch(() => {}); });   // a browser that refused to start it by itself gets another try on the first touch
  function frame(now) {
    requestAnimationFrame(frame); $("#shelf").inert = st !== "front" && st !== "scene" && st !== "walk"; alive?.draw(cam, reduce ? 0 : now / 1000 + lag); if (world === "cyber" && !cur && !reduce && !aerial && (wetTick = !wetTick)) drawRoad(cam, now / 1000); breath(now + lag * 1000); if (anim) { const a = anim, k = clamp((now - a.s) / a.ms); a.f(k); if (k >= 1) { if (anim === a) anim = null; a.ok(); } }
    stage.start(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); if (!cur || holo.frame(now)) return shadow(null);
    if (world !== "cyber") ink(now); let o = { ...pose(), ...S, now: now / 1000, a: 1 }; o.k *= 1 - (S.squash || 0); if (st === "read") o.pull = sheetLen(cur, tall());
    if (from) { const e = from.e; o = { ...o, k: mix(from.k, o.k, e), cx: mix(from.cx, o.cx, e), cy: mix(from.cy, o.cy, e) - Math.sin(e * Math.PI) * innerHeight * .05, rot: from.rot * (1 - e), a: from.back ? 0 : clamp(e * 3 - 2) }; if (from.a !== undefined) $("#cans").style.opacity = from.a; }
    const ground = o.cy; if (S.sink) { o.cy -= S.sink * innerHeight * 1.3; o.rot = .1 * Math.min(1, S.sink * 5); } const r = stage.draw(o); if (!o.gone) shadow(S.sink ? { ...o, cy: ground, rot: 0, a: Math.max(0, 1 - S.sink * 4) } : o, r); else if (!shadow.off) { shadow.off = 1; const c = $("#shade"); c.getContext("2d").clearRect(0, 0, c.width, c.height); } for (const [a, box] of [[$("#stamp"), r.seal]]) { a.hidden = st !== "read" || !r.at || !box || (a.id === "stamp" && S.stamp > 0); if (a.hidden) continue; const X = box.map((q) => q[0]), Y = box.map((q) => q[1]); a.style.cssText = `left:${Math.min(...X)}px;top:${Math.min(...Y)}px;width:${Math.max(...X) - Math.min(...X)}px;height:${Math.max(...Y) - Math.min(...Y)}px`; }
  }
  // the can you hold, dressed for the paper
  const dressCan = (id) => { cur = id; stage.wear(heldFace(id), lid(id), skins[id]); stage.under(id, ITEMS.find((i) => i.slug === id).name, tall(), ITEMS.find((i) => i.slug === id).base); shadow.off = 0; Object.assign(S, { gone: 0, sink: 0, off: 0, turn: 0, open: 0, pull: 0, loose: 0, lean: 0, at: 0, stamp: approved.has(id) ? 1 : 0 }); roll(id); };



  /* ---------- the city: the can is light from the start. Out of the slot, spinning up to you; and the same way back ---------- */
  const TRAY = [1115, 1002, 435, 97],   // the slot, down to its front lip
     sx = (x) => innerWidth / 2 + (x - cam.x) * cam.s, sy = (y) => cam.hy + (y - HOR) * cam.s, slot = () => [sx(TRAY[0]), sy(TRAY[1]), TRAY[2] * cam.s, TRAY[3] * cam.s], small = () => cam.s * CAN_H * 1.42 / 1630;   // nearer than the shelf, so a little bigger
  const lying = (x, y, roll) => ({ cx: sx(x), cy: sy(y), k: small(), rot: Math.PI / 2 + roll * .5, spin: roll, dim: 0, air: 1, clip: slot() });
  // e 0 = lying in the slot, 1 = in front of you. Turns = how many sides it spins past on the way
  const flight = (e, a, turns) => { const h = holo.home(), up = io(clamp(e * 1.18)), g = Math.pow(h.k / a.k, io(clamp(e * 1.12)) * .55 + clamp(e * 1.12) * .45); return { cx: mix(a.cx, h.cx, up), cy: mix(a.cy, h.cy, up) + Math.sin(Math.PI * clamp(e * 1.5)) * innerHeight * .05, k: a.k * g, rot: a.rot * (1 - io(clamp(e * 1.9))), spin: -turns * (1 - e) ** 2.2, dim: io(clamp(e * 1.6 - .3)), solid: 1 - clamp((e - .56) / .4), air: 1 - io(clamp(e * 1.6 - .6)), clip: null }; };
  const thud = (ms) => { $("#stage").classList.add("thud"); setTimeout(() => $("#stage").classList.remove("thud"), ms); };
  async function vend(id) {
    st = "drop"; const it = ITEMS.find((i) => i.slug === id), lamp = btn[id].lamp.classList, wait = (ms) => run(ms, () => {}), floor = 1068;
    lamp.add("down"); await wait(80); lamp.remove("down"); lamp.add("on"); await wait(70); lamp.remove("on"); await wait(60); lamp.add("on");
    holo.show(id, tins.cyber, heldFace(id), lid(id), skins[id]); cur = id; holo.fly(lying(1240, 940, -2)); $("#tray").classList.add("lit"); $("#back").hidden = true; btn[id].firstChild.style.opacity = 0;   // its place on the shelf is empty until it comes back
    await run(260, (k) => holo.fly(lying(1236 + 22 * k, mix(925, floor, k * k), -2.2 + .5 * k))); thud(170);                                    // falls
    await run(240, (k) => holo.fly(lying(1258 + 34 * k, floor - 30 * Math.sin(k * Math.PI), -1.7 + .8 * k))); thud(70); await run(130, (k) => holo.fly(lying(1292 + 12 * k, floor - 8 * Math.sin(k * Math.PI), -.9 + .2 * k)));                                // one bounce
    await run(240, (k) => holo.fly(lying(1304 + 28 * out(k), floor, -.7 + .7 * out(k))));                                                    // rolls to the middle
    const p = lying(1332, floor, 0); st = "lift"; lamp.remove("on");
    await run(1700, (k) => { cam = lerpCam(cams().front, cams().read, io(k)); place(); holo.fly(flight(k, p, 2)); if (k > .3) $("#tray").classList.remove("lit"); });
    holo.land(it.name); st = "read"; $("#back").hidden = false; $("#hturn").focus({ preventScroll: true });
  }
  async function unvend() {
    st = "roll"; $("#back").hidden = true; holo.lift(); const id = cur;
    if (reduce) { cam = cams().front; place(); } else await run(1300, (k) => { const ms = k * 1300; holo.burst(io(clamp((ms - 40) / 760))); cam = lerpCam(cams().read, cams().front, io(clamp((ms - 220) / 1000))); place(); });   // the light drains out of the can, and the street comes back
    holo.hide(); const c = btn[id].firstChild; c.style.opacity = ""; if (!reduce) c.animate([{ clipPath: "inset(100% -10% 0 -10%)", filter: "brightness(2)" }, { clipPath: "inset(0 -10% 0 -10%)", filter: "none" }], { duration: 420, easing: "ease-out" }); back(id);   // the next one fills its place on the shelf
  }
  async function pick(id) {
    if (st === "scene") queued = id; if (st !== "front") return; if (world === "cyber") return vend(id);
    st = "drop"; const it = ITEMS.find((i) => i.slug === id), b0 = btn[id], cv = b0.firstChild, tc = $("#trayCan");
    // the cans in the window are samples and never move. The button sinks and blinks, the machine thinks, then a can lands in the tray
    const lamp = b0.lamp.classList, wait = (ms) => run(ms, () => {}), thud = (ms) => { $("#stage").classList.add("thud"); setTimeout(() => $("#stage").classList.remove("thud"), ms); };
    lamp.add("down"); await wait(100); lamp.remove("down"); for (let i = 0; i < 2; i++) { lamp.add("on"); await wait(80); lamp.remove("on"); await wait(60); } lamp.add("on"); await wait(90);
    thud(90); await wait(90); tc.width = cv.width; tc.height = cv.height; const x = tc.getContext("2d"); x.drawImage(cv, 0, 0); tc.hidden = false; $("#tray").classList.add("lit");
    const put = (x, y, d) => { tc.style.transform = `translate(${x - 1115 - CAN_W / 2}px,${y - 1002 - CAN_H / 2}px) rotate(${d}deg)`; }, Y = 1059;
    await run(150, (k) => put(1290, Y - 96 * (1 - k * k), 82 + 8 * k)); thud(170); await run(150, (k) => put(1290 + 10 * k, Y - 11 * Math.sin(k * Math.PI), 90 - 5 * Math.sin(k * Math.PI))); await run(90, (k) => put(1300 + 5 * k, Y - 3 * Math.sin(k * Math.PI), 90)); await run(300, (k) => put(1305 + 29 * out(k), Y, 90));
    await wait(90); st = "lift"; const q = tc.getBoundingClientRect(), k0 = cam.s * CAN_H / 1630; tc.hidden = true; $("#tray").classList.remove("lit"); b0.lamp.classList.remove("on"); dressCan(id); from = { k: k0, cx: q.x + q.width / 2, cy: q.y + q.height / 2, rot: Math.PI / 2, e: 0 }; $("#back").hidden = true;
    await run(1050, (k) => { from.e = io(k); cam = lerpCam(cams().front, cams().read, io(clamp(k * 1.05))); place(); }); from = null; await wait(140); st = "opening"; await run(1800, (k) => unroll(k)); settle(); }
  /* The wrap comes off by itself: the can turns until its seam shows, a corner lifts, and the paper peels round and out with the writing on its inside. k = 0 closed, 1 open. */
  const OPEN = 2350, unroll = (k) => { const ms = k * OPEN, max = sheetLen(cur, tall()), q = clamp((ms - 280) / 1700), w = clamp((ms - 1980) / 370); if (!S.at && ms > 900) S.at = performance.now();
    Object.assign(S, { turn: sm(clamp(ms / 280)), open: sm(clamp((ms - 620) / 1000)), pull: max * (.35 * q ** 1.5 + .65 * sm(q)), loose: w ? .3 * Math.sin(w * Math.PI) * (1 - w) : .4 * Math.sin(Math.PI * q) * clamp(q * 3 - 1), lean: w ? -.016 * Math.sin(w * 9) * (1 - w) : -.03 * Math.sin(Math.PI * clamp(ms / 700)) + .04 * Math.sin(Math.PI * q) }); };
  const settle = () => { st = "read"; Object.assign(S, { turn: 1, open: 1, pull: sheetLen(cur, tall()), loose: 0, lean: 0 }); S.at ||= performance.now(); $("#words").textContent = words(cur); $("#back").hidden = false; $("#back").focus({ preventScroll: true }); };
  // the visitor is the one who approves: nothing is stamped until they press the ring
  async function stamp() { if (st !== "read" || S.stamp) return; $("#words").textContent = "Approved."; $("#back").focus({ preventScroll: true }); await run(130, (k) => { S.stamp = Math.max(.01, Math.round(k * k * 8) / 8); }); S.stamp = 1; approved.add(cur); await run(300, (k) => { S.loose = .28 * (1 - k); S.lean = .012 * Math.sin(k * 12) * (1 - k); }); }

  /* Leaving. The paper goes back round the can, and someone picks the can up: it tips a little and is lifted out of the picture. */
  const back = (id) => { cur = null; st = "front"; $("#shelf").inert = false; const l = btn[id].lamp.classList; l.add("on"); setTimeout(() => l.remove("on"), 700); mark(id); note.nudge(); btn[id].focus({ preventScroll: true }); if (!btn[id].matches(":hover")) $("#count").textContent = ""; };
  async function away() { if (st !== "read") return; if (holo.on()) return unvend(); st = "roll"; $("#back").hidden = true; $("#words").textContent = ""; const id = cur;
    if (reduce) { cam = cams().front; place(); S.gone = 1; S.pull = 0; reelV.pause(); return back(id); }
    await run(1480, (k) => { const ms = k * 1480; unroll(1 - clamp(ms / 640) ** .8); S.squash = 0; S.sink = clamp((ms - 470) / 700) ** 2; if (ms > 1220) S.gone = 1; cam = lerpCam(cams().read, cams().front, io(clamp((ms - 540) / 940))); place(); });
    reelV.pause(); back(id); }
  let queued = null;   // a can pressed while the scene is changing waits for the new scene
  const go = async (w) => { if (w === world || st !== "front") return; st = "scene"; $("#fade").classList.add("on"); await new Promise((r) => setTimeout(r, reduce ? 0 : 230)); await dress(w); place(); try { localStorage.scene = w; } catch {} $("#fade").classList.remove("on"); st = "front"; const q = queued; queued = null; if (q) pick(q); };
  for (const b of document.querySelectorAll("#worlds button")) b.onclick = () => { b.classList.add("in"); setTimeout(() => b.classList.remove("in"), 160); go(b.dataset.w === world ? names[(names.indexOf(world) + 1) % names.length] : b.dataset.w); }; /* three plain service buttons on the machine; every press changes something */ addEventListener("keydown", (e) => { if (st === "front" && names[e.key - 1]) go(names[e.key - 1]); });
  // small life in the air: two birds at noon, fireflies late, thin rain in the city
  const air = $("#air"), ax = air.getContext("2d"), aloft = $("#aloft"), bx = aloft.getContext("2d");
  // where the rain lands: it breaks on the machine's top edge, runs off the two awnings and rings in the puddles. And the light of the train on that top edge while it passes behind
  const lands = (t, X, Y) => { const s = cam.s, M = cam.mach; ax.lineCap = "round"; ax.strokeStyle = "rgba(206,244,240,.6)"; ax.lineWidth = Math.max(1, 1.7 * s); ax.beginPath();
    for (let i = 0; i < 13; i++) { const q = t * (1.6 + rnd(i) * .8) + rnd(i + 20), k = q % 1, x = X(992 + rnd(i * 3 + Math.floor(q) * 7) * 745) + M, y = Y(180), r = 15 * k * s, a = (1 - k) * 11 * s; if (k > .75) continue; for (const d of [-1, -.25, .7]) { const px = x + d * r, py = y - (Math.sin(k * 3.4) * 15 + Math.abs(d) * 2) * s; ax.moveTo(px, py); ax.lineTo(px + d * a * .3, py - a * .28); } }
    for (const [x0, y0, x1, y1, n] of [[413, 939, 645, 891, 6], [1891, 891, 2147, 827, 7]]) for (let i = 0; i < n; i++) { const k = (t * (.55 + rnd(i + x0) * .3) + rnd(i * 5)) % 1, f = (i + .5) / n, x = X(mix(x0, x1, f)), y = Y(mix(y0, y1, f) + (k < .35 ? k * 14 : 5 + ((k - .35) / .65) ** 2 * 330)); ax.moveTo(x, y); ax.lineTo(x, y + (k < .35 ? 3 : 15) * s); } ax.stroke();
    ax.lineWidth = Math.max(.8, 1.4 * s); for (let i = 0; i < 12; i++) { const q = t * (.8 + rnd(i) * .4) + rnd(i + 40), k = q % 1, z = rnd(i * 7 + Math.floor(q) * 3), x = X((i % 2 ? 1800 : 560) + z * 380), y = Y(1296 + rnd(i * 11 + Math.floor(q)) * 96); ax.strokeStyle = `rgba(190,236,234,${.5 * (1 - k)})`; ax.beginPath(); ax.ellipse(x, y, (4 + 24 * k) * s, (1.4 + 6 * k) * s, 0, 0, 7); ax.stroke(); }
    const m = (t * 330 + 2600) % 10500; for (let x = 992 - ((m % 87) + 87) % 87; x < 1738; x += 87) { const e = x - 2250 + m, a = Math.max(x, 992), b = Math.min(x + 56, 1738); if (e < 0 || e > 4184 || b <= a) continue; ax.save(); ax.beginPath(); ax.rect(X(992) + M, Y(171), 746 * s, 26 * s); ax.clip(); ax.translate(X((a + b) / 2) + M, Y(173)); ax.scale(1, .16); const w = 74 * s, g = ax.createRadialGradient(0, 0, 0, 0, 0, w); g.addColorStop(0, "rgba(255,206,140,.34)"); g.addColorStop(1, "rgba(255,190,120,0)"); ax.fillStyle = g; ax.fillRect(-w, -w, w * 2, w * 2); ax.restore(); } };
  const breath = (ms) => { if (reduce) return; const w = innerWidth, h = innerHeight, t = ms / 1000; if (air.width !== w || air.height !== h) { air.width = w; air.height = h; } ax.clearRect(0, 0, w, h); const X = (x) => w / 2 + (x - cam.x) * cam.s, Y = (y) => cam.hy + (y - HOR) * cam.s;
    if (aloft.width !== w || aloft.height !== h) { aloft.width = w; aloft.height = h; } bx.clearRect(0, 0, w, h);   // everything that lives BEHIND the machine
    if (world === "day") { bx.strokeStyle = "#39474f"; bx.lineCap = "round"; for (let i = 0; i < 3; i++) { const p = (t * .022 + [0, .013, .034][i]) % 1.3 - .15, x = X(3000 * p), y = Y(330 + [0, 41, 16][i] - p * 120 + Math.sin(t * .7 + i * 2.3) * 8), g = Math.sin(t * .9 + i * 2) > .35 ? .25 : 1, f = Math.sin(t * (6.2 + i * .9) + i * 2) * 5 * g * cam.s, q = [14, 10.5, 12][i] * cam.s; bx.lineWidth = 2.6 * cam.s; bx.beginPath(); bx.moveTo(x - q, y - f); bx.quadraticCurveTo(x - q * .4, y - 3 * cam.s, x, y); bx.quadraticCurveTo(x + q * .4, y - 3 * cam.s, x + q, y - f); bx.stroke(); } }
    if (world === "night") for (let i = 0; i < 16; i++) { const g = clamp(Math.sin(t * (.5 + rnd(i) * .5) + i * 2.1) * 1.5 - .3), x0 = 40 + rnd(i + 9) * 2640; if (g <= 0) continue; const x = X(x0 + Math.sin(t * .35 + i) * 46), y = Y(960 + rnd(i + 30) * 300 + Math.sin(t * .6 + i * 3) * 24); bx.fillStyle = `rgba(214,236,110,${g * .22})`; bx.beginPath(); bx.arc(x, y, 8 * cam.s, 0, 7); bx.fill(); bx.fillStyle = `rgba(240,250,170,${g})`; bx.beginPath(); bx.arc(x, y, 3 * cam.s, 0, 7); bx.fill(); }
    if (world === "cyber") { let c = bx; c.strokeStyle = "rgba(170,226,226,.24)"; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 100; i++) { if (i === 68) { bx.stroke(); c = ax; ax.strokeStyle = "rgba(196,238,236,.34)"; ax.lineWidth = 1.5; ax.beginPath(); } const near = i >= 68, y = ((rnd(i) + t * ((near ? 1.35 : .85) + rnd(i + 5) * .4)) % 1.1 - .05) * h, x = rnd(i + 70) * w * 1.05 - y * .04, l = (near ? 24 : 11) + rnd(i + 3) * 13; c.moveTo(x, y); c.lineTo(x - l * .05, y + l); } ax.stroke(); if (!aerial) ax.clearRect(X(1044) + cam.mach, Y(344), 592 * cam.s, 437 * cam.s); if (cam.s > .2 && !aerial && pass.hidden) lands(t, X, Y); } };
  if (!reduce) setInterval(async () => { if (st !== "front" || document.hidden || document.querySelector(".lamp.on")) return; const l = btn[ITEMS[Math.random() * ITEMS.length | 0].slug].lamp.classList; for (let i = 0; i < 2; i++) { l.add("on"); await new Promise((r) => setTimeout(r, 130)); l.remove("on"); await new Promise((r) => setTimeout(r, 110)); } }, 2600);
  const note = noteStage({ small: $("#note"), pad: $("#pad"), person, reduce, free: () => st === "front", busy: (on) => { st = on ? "note" : "front"; } });
  $("#back").onclick = away; $("#stamp").onclick = stamp; addEventListener("keydown", (e) => { if (e.key === "Escape") away(); });
  addEventListener("resize", () => { if (st === "walk") return; if (st !== "lift" && st !== "roll") cam = cams()[st === "read" || st === "opening" ? "read" : "front"]; place(); });   // while the camera moves, its own loop asks for the sizes again on every frame

  /* ---------- the way in ---------- */
  // One film in five shots, as a pure function of time: down past the rooftops; something dark passes close; the power is out; the machine's tube catches; its light runs down the road over the name; you walk in and the street comes back.
  const LONG = 5050, walkE = (k) => 1 - (1 - k ** 1.6) ** 2.6, span = (ms, a, b) => clamp((ms - a) / (b - a)), TUBE = [[0, 0], [2200, 1], [2290, .3], [2420, 1]], SIGN = [[0, .34], [4050, 1], [4110, .45], [4230, 1]], at = (list, ms) => list.findLast((q) => ms >= q[0])[1];
  const pass = $("#pass"), shine = (el, v) => { const f = v > .985 ? "" : `brightness(${Math.round(v * 25) / 25})`; if (el.style.filter !== f) el.style.filter = f; };
  function opening(ms) {
    const w = innerWidth, h = innerHeight, phone = w < h, dark = world !== "day", up = ms < 1500;
    if (up !== aerial) { aerial = up; alive.above(up ? world : null); for (const id of ["#near", "#road", "#shade"]) $(id).style.visibility = up ? "hidden" : ""; }
    if (up) { const S = phone ? Math.max(.36, h / 2345) : Math.max(.56, w / 2571), k = (ms / 1500) ** 2; cam = { x: phone ? mix(1960, 1500, k) : 1364, s: S, hy: mix(2828, phone ? 1768 : 1568, k) * S, mach: 0 }; }
    else { const k = .035 * span(ms, 1500, 2950); cam = lerpCam(cams().road, cams().front, k + (1 - k) * walkE(span(ms, 2950, LONG))); if (ms > 2950) cam.hy += Math.sin(span(ms, 2950, LONG) * Math.PI * 4) * h * .003 * Math.sin(span(ms, 2950, LONG) * Math.PI); }
    pass.hidden = ms < 1000 || ms > 2000; pass.style.transform = `translateY(${mix(1, world === "cyber" ? -1.9 : -3.2, span(ms, 1000, 2000)) * h}px)`; pass.style.height = world === "cyber" ? "190%" : "330%";
    const back = span(ms, dark ? 3100 : 2100, dark ? 4650 : 3900); alive.power(up || back >= 1 ? 1e4 : back ? mix(250, dark ? 2500 : 3700, back) : 0);
    awake = dark ? at(TUBE, ms) : 1; reach = span(ms, 2350, 3100) ** 1.4; const v = `${(1 - awake) * .86}`; if ($("#dark").style.opacity !== v) $("#dark").style.opacity = v;
    shine($("#near"), dark ? (awake < .3 ? .4 : mix(.66 + .14 * awake, 1, back)) : mix(.8, 1, back)); shine($("#sign"), dark ? at(SIGN, ms) : 1);
    const n = Math.floor((ms - 4200) / 45); ITEMS.forEach((it, i) => btn[it.slug].lamp.classList.toggle("on", ms < LONG && i === n)); $("#count").textContent = ms < LONG && n >= 0 && n < 16 ? String(n + 1).padStart(2, "0") : ""; place();
  }
  cam = cams().front; place();
  window.TEST = { print: (id, w = 330) => { mini.wear(heldFace(id), lid(id), skins[id]); mini.start(w, w * 1.77, 1); mini.draw({ cx: w / 2, cy: 815 * w / 924, k: w / 924, rot: 0 }); return shelfCv.toDataURL(); }, set: (id, side = 0, t) => { cur = id; cam = cams().read; place(); if (world === "cyber") { holo.show(id, tins.cyber, heldFace(id), lid(id), skins[id]); holo.land(id); holo.at(side, t); st = "read"; $("#back").hidden = false; return; } dressCan(id); settle(); }, part: (id, k) => { cur = id; cam = cams().read; place(); dressCan(id); st = "opening"; unroll(k); }, state: () => st, holo, live: () => alive?.live(), world: (w) => dress(w).then(place), over: (a) => air.getContext("2d"), walk: (k) => { cur = null; opening(k * LONG); } };
  const arrive = () => { if (alive) opening(LONG); st = "front"; document.body.classList.add("ready"); };
  const show = () => { document.body.classList.add("shown"); requestAnimationFrame(frame); };
  let seen = false; try { seen = sessionStorage.walked === "1" && !Q.has("intro"); sessionStorage.walked = "1"; } catch {}
  if ((reduce || seen || !alive) && !Q.has("hold")) { show(); return arrive(); }
  await Promise.all([load(ART.worlds[world].tall).then(alive.hang), Object.assign(pass, { src: ART.near[world === "cyber" ? "city" : "country"] }).decode().catch(() => {})]);
  for (const ms of [1600, 4100, 0]) { opening(ms); alive.draw(cam, 0); }   // every picture is on the graphics card before the film starts
  lag = (((1500 - 2600 - performance.now() / 1000 * 330) % 10500) + 10500) % 10500 / 330; show(); if (Q.has("hold")) return;
  let skip; const skipped = new Promise((r) => (skip = r)), ways = ["pointerdown", "keydown", "wheel"]; for (const e of ways) addEventListener(e, skip);
  const cut = await Promise.race([run(LONG, (k) => opening(k * LONG)).then(() => false), skipped.then(() => true)]); for (const e of ways) removeEventListener(e, skip); anim = null; if (!cut) return arrive();
  const eat = (e) => { e.stopPropagation(); e.preventDefault(); }; addEventListener("click", eat, true); $("#fade").classList.add("on"); await new Promise((r) => setTimeout(r, 200)); arrive(); $("#fade").classList.remove("on"); setTimeout(() => removeEventListener("click", eat, true), 150);   // a press only skips; it does not also buy a can
})();
