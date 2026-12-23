/* The moving background. The still painting stays sharp; on top of it goes only what CHANGED in a short painted loop
   (video frame minus its own first frame), plus wind, cloud shadow, ripples and flicker done in the shader.
   Does not know about the machine, the cans or the road. */
const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}";
const FS = `precision highp float;uniform sampler2D pic,va,vb,base,tr;uniform vec3 fit;uniform vec2 res;uniform vec4 cam;uniform vec4 box;uniform float t,mixv,on,kind,wave;uniform vec4 sign[8];
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+3.)*.15;}
float band(float a,float b,float s,float v){return smoothstep(a,a+s,v)*(1.-smoothstep(b-s,b,v));}
void main(){
  vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);
  vec2 P=vec2(cam.x+(px.x-res.x*.5)/cam.z,868.+(px.y-cam.y)/cam.z),Q=P; P=(P-fit.yz)/fit.x;                     // scene units
  float gust=0.;
  if(kind<1.5){                                                                              // the country: wind and clouds
    float field=band(880.,1330.,60.,P.y),near=smoothstep(880.,1290.,P.y);
    gust=smoothstep(.42,.78,fbm(vec2(P.x*.0021-t*.34,P.y*.006+t*.05)));
    Q.x+=field*(near*near*9.+1.)*(gust*sin(t*2.6+P.x*.018+P.y*.03)+.35*sin(t*1.3+P.x*.03));
    float sky=1.-smoothstep(400.,560.,P.y); Q+=sky*(vec2(fbm(P*.0032+vec2(t*.035,0.)),fbm(P*.0032+vec2(9.,t*.03)))-.5)*30.;
  }else{                                                                                     // the city: wet ground trembles
    float wet=smoothstep(1330.,1400.,P.y); Q+=wet*vec2(sin(P.y*.16+t*2.1)*3.2+sin(P.y*.07-t*1.4)*2.,0.);
    float mist=band(700.,1240.,160.,P.y); 
  }
  vec2 uv=(Q-box.xy)/box.zw; vec3 c=texture2D(pic,clamp(uv,.001,.999)).rgb;
  float lit=0.; for(int i=0;i<8;i++){vec4 s=sign[i];vec2 d=max(max(s.xy-P,P-s.zw),0.);lit=max(lit,1.-smoothstep(4.,26.,length(d)));}
  vec2 w=kind>1.5?vec2((.948*P.x+66.7)/2720.,P.y/1536.):P/vec2(2720.,1536.);
  float in_=band(0.,1.,.045,w.x)*smoothstep(0.,.05,w.y)*(1.-smoothstep(.985,1.,w.y))*(1.-lit)*on*(kind>1.5?smoothstep(560.,700.,P.y)*(1.-smoothstep(1300.,1350.,P.y))*(1.-smoothstep(330.,420.,P.x)*(1.-smoothstep(760.,850.,P.x))):smoothstep(940.,1010.,P.y));   // the loop may only move grass, water and steam
  if(in_>0.){vec3 b0=texture2D(base,w).rgb; vec3 d=mix(texture2D(vb,w).rgb,texture2D(va,w).rgb,mixv)-b0; d=sign3(d); if(kind>.5&&kind<1.5)d=max(d,vec3(-.012)); c+=d*in_*GAIN;}
  if(kind<.5){                                                                               // noon: cloud shadows, wind light on the rice, glitter
    float ground=smoothstep(690.,900.,P.y)*(1.-smoothstep(1330.,1400.,P.y)); float sh=smoothstep(.5,.66,fbm(vec2(P.x*.0011-t*.045,P.y*.0032)));
    c*=1.-.2*sh*ground; c*=1.+.07*gust*ground*smoothstep(940.,1060.,P.y);
    float g=step(.93,n(vec2(P.x*.09,P.y*.35+floor(t*5.)*3.1)))*band(1190.,1290.,20.,P.y)*step(.62,c.b); c+=g*.35;
  }else if(kind<1.5){                                                                        // late: wind just shows, stars breathe, windows and lamp live
    c+=vec3(.012,.03,.012)*gust*band(900.,1330.,60.,P.y); float s=smoothstep(.6,.78,min(c.r,c.b))*(1.-smoothstep(420.,560.,P.y)); c+=s*.3*sin(t*2.4+n(P*.02)*40.);
    float warm=smoothstep(.16,.4,c.r-c.b)*band(700.,960.,20.,P.y); c*=1.+warm*.16*(n(vec2(t*3.,floor(P.x/160.)))-.5)*2.;
    float m=band(760.,930.,70.,P.y)*fbm(vec2(P.x*.0024-t*.05,P.y*.011)); c=mix(c,vec3(.27,.36,.45),m*.3);
  }else{                                                                                     // city: neon, windows, train light, steam, mist
    float sat=max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b),v=max(max(c.r,c.g),c.b),lamp=smoothstep(.34,.6,sat)*smoothstep(.6,.85,v)*(1.-smoothstep(1300.,1340.,P.y));
    vec2 cell=floor(P/vec2(150.,190.)); float r=h(cell+3.); float buzz=step(.86,n(vec2(t*9.,r*91.)))*step(.55,r); c*=1.-lamp*(.42*buzz+.1*n(vec2(t*2.,r*40.)));
    vec2 y4=(P-vec2(588.,652.))/vec2(84.,128.); y4*=y4; float yu=exp(-dot(y4,y4)); c*=1.-yu*.34*step(.8,n(vec2(t*7.,4.)));
    // a train passes, then the track is empty for a while
    vec2 e=vec2(P.x-500.,P.y-190.); if(e.x>0.&&e.x<1680.&&e.y>0.&&e.y<133.){float x=e.x-1750.+mod(t*330.+2600.,10500.); if(x>0.&&x<4184.){vec2 k=vec2(mod(x,523.),e.y); vec3 car=texture2D(tr,vec2(k.x/1680.,(k.y+.5)/532.)).rgb; float a=texture2D(tr,vec2(clamp(k.x,2.,520.)/1680.,(k.y+134.)/532.)).r*smoothstep(0.,1.,e.y);
      float j=mod(x+523.,1046.); float gap=min(j,1046.-j); car=mix(vec3(.075,.13,.15)*(.8+.4*step(.5,fract(e.y*.11))),car,smoothstep(7.,11.,gap)); a*=mix(smoothstep(25.,29.,e.y)*(1.-smoothstep(112.,118.,e.y)),1.,smoothstep(7.,11.,gap)); a*=smoothstep(0.,26.-min(e.y*.2,20.),x)*smoothstep(0.,6.,4184.-x); a*=1.-texture2D(tr,vec2(e.x/1680.,(clamp(e.y,1.,132.)+(fit.y>0.?399.:266.))/532.)).r; c=mix(c,car,a);}}
    // lights with their own habits: the shop sign breathes, the tube on the right stutters, the stall lamps sway
    float bre=.5+.5*sin(t*1.3), stu=step(.62,n(vec2(t*8.,2.)))*step(.46,n(vec2(t*.45,8.))), sway=sin(t*.9);
    vec2 a1=(P-vec2(1916.,661.))/vec2(46.,90.), a2=(P-vec2(2214.,880.))/vec2(110.,34.), a3=(P-vec2(405.+34.*sway,950.))/vec2(230.,120.);
    c*=1.-.45*bre*exp(-dot(a1*a1,a1*a1)); c*=1.-.6*stu*exp(-dot(a2*a2,a2*a2)); c*=1.+.3*(.5+.5*sway)*exp(-dot(a3,a3));
    float road=smoothstep(1290.,1360.,P.y),rip=smoothstep(.35,.75,n(vec2(P.x*.02+sin(P.y*.1+t)*.4,P.y*.16-t*.7)));
    c+=road*rip*(vec3(.05,.34,.34)*(1.-.8*bre)*exp(-pow((P.x-1916.)/70.,2.))+vec3(.1,.34,.32)*(1.-.9*stu)*exp(-pow((P.x-2214.)/90.,2.))+vec3(.36,.2,.08)*(.6+.4*sway)*exp(-pow((P.x-520.-50.*sway)/190.,2.))+vec3(.36,.05,.07)*exp(-pow((P.x-592.)/46.,2.)));
    // steam climbs out of the left grate: thin, warm on the stall's side, teal on the street's side
    vec2 S=P-vec2(700.,1312.); float up=-S.y/430.; if(up>0.&&up<1.){float wdt=46.+up*120.; float cx=S.x+up*60.+26.*up*sin(up*5.-t*.9); float f=fbm(vec2(cx*.011/(.7+up),S.y*.0075+t*.8)); float st=exp(-cx*cx/(wdt*wdt))*smoothstep(.3+.2*up,.78,f)*smoothstep(0.,.1,up)*pow(1.-up,1.5); vec3 lit=mix(vec3(.50,.36,.24),vec3(.20,.46,.48),smoothstep(-90.,70.,S.x)); c=mix(c,mix(c,lit,.75)+lit*.12,st*.62);}
    float m=band(820.,1260.,130.,P.y)*fbm(vec2(P.x*.0028-t*.07,P.y*.008+t*.02)); c=mix(c,vec3(.24,.5,.52),m*.26);
  }
  // the power: wave = how far from the machine it has come back. In the city it returns block by block, at night softly, at noon a cloud's shadow slides off to the right
  if(wave<5000.){ float l=dot(c,vec3(.3,.55,.15)); vec3 off=kind>1.5?vec3(.13,.19,.23)*(l/(l+.16))*1.25:kind>.5?c*vec3(.55,.62,.74):c*vec3(.60,.68,.80);
    float d=kind>1.5?abs(P.x-1364.)+h(floor(P/vec2(150.,190.)))*180.:kind>.5?length((P-vec2(1364.,900.))*vec2(1.,1.3))+fbm(P*.006)*420.:P.x*.8+fbm(P*vec2(.0016,.004))*620.; c=mix(off,c,1.-smoothstep(wave-420.,wave,d)); }
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`.replace("void main(){\n", "vec3 sign3(vec3 d){return d*smoothstep(.018,.06,max(max(abs(d.r),abs(d.g)),abs(d.b)));}\n#define GAIN 1.15\nvoid main(){\n");   // tiny differences are video noise, not movement
const SIGNS = [[1894, 594, 1938, 728], [769, 748, 804, 882], [547, 592, 617, 714], [1211, 920, 1251, 990], [1505, 893, 1560, 975], [1498, 815, 1524, 887], [1817, 910, 1881, 978], [1890, -130, 1990, 200]];
/* give it: canvas, {world: {far, tall}} loaded lazily as images, {world: video url}. draw(cam, seconds) each frame; wear(world, image, tall) on a change. */
const FIT = { day: [1.05, -16, -88], night: [1.02, -27.2, -43.2], cyber: [.9637, 49.5, -71.5] };   // how each phone painting sits against its wide one (measured)
function living(cv, films, train) {
  const gl = cv.getContext("webgl", { antialias: false, alpha: false }); if (!gl) return null;
  const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, "p"); gl.vertexAttribPointer(gl.getAttribLocation(pr, "p"), 2, gl.FLOAT, false, 0, 0);
  const u = {}; const U = (n) => (u[n] ??= gl.getUniformLocation(pr, n));
  const tex = (unit) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3)); return x; };
  const T = [0, 1, 2, 3, 4, 5].map(tex), put = (unit, src) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, T[unit]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); };
  ["pic", "va", "vb", "base", "tr"].forEach((n, i) => gl.uniform1i(U(n), i)); gl.uniform4fv(U("sign"), SIGNS.flat());
  let wave = 1e4, up = null; put(4, train); let fit = [1, 0, 0], kind = 0, box = [0, 0, 1, 1], pair = null, turn = 0;
  const mk = (src) => { const v = document.createElement("video"); v.muted = v.loop = v.playsInline = true; v.preload = "auto"; v.src = src; return v; };
  async function wear(w, img, tall, still) {
    kind = ["day", "night", "cyber"].indexOf(w); fit = tall ? FIT[w] : [1, 0, 0]; box = tall ? [0, -2000, 2720, 3536] : [-365, 0, 3450, 1536]; put(0, img); const mine = ++turn; pair?.forEach((v) => { v.pause(); v.removeAttribute("src"); v.load(); }); pair = null; if (still) return;
    const [a, b] = [mk(films[w]), mk(films[w])], ready = (v) => new Promise((r) => { v.onloadeddata = r; v.onerror = r; }), seek = (v, s) => new Promise((r) => { v.onseeked = r; v.currentTime = s; setTimeout(r, 900); });
    await Promise.all([ready(a), ready(b)]); if (mine !== turn || !a.videoWidth) return; await seek(a, .001); if (mine !== turn) return; put(3, a); await seek(b, b.duration / 2); if (mine !== turn) return;
    await Promise.all([a.play(), b.play()]).catch(() => {}); if (mine === turn) pair = [a, b];
  }
  function draw(cam, t) {
    const r = Math.min(devicePixelRatio || 1, innerHeight > innerWidth * 1.4 ? 2 : 1.5), w = innerWidth * r | 0, h = innerHeight * r | 0; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h);
    let m = 1; if (pair) { put(1, pair[0]); put(2, pair[1]); const k = pair[0].currentTime / pair[0].duration; m = Math.min(1, Math.max(0, (.5 - Math.abs(k - .5)) * 3.2 - .3)); }   // two copies half a loop apart, so the seam is never seen
    gl.uniform1f(U("mixv"), m); gl.uniform1f(U("on"), pair ? 1 : 0); gl.uniform1f(U("kind"), kind); gl.uniform1f(U("wave"), wave); gl.uniform1i(U("pic"), up ? 5 : 0); gl.uniform1f(U("t"), t % 3600); gl.uniform2f(U("res"), w, h); gl.uniform4f(U("cam"), cam.x, cam.hy * r, cam.s * r, 0); gl.uniform4f(U("box"), ...(up ? [0, -2000, 2720, 3536] : box)); gl.uniform3f(U("fit"), ...(up ? FIT[up] : fit)); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { wear, draw, hang: (img) => put(5, img), above: (w) => { up = w; }, power: (r) => { wave = r; },   // hang = the tall painting for the opening; above = look at it
    live: () => !!pair };
}
exports.living = living;
