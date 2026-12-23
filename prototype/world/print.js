/* Paint printed on metal, as shader code shared by the shelf, the can you hold (reel.js) and the can of light (holo.js).
   e = a place on the painted can (924 x 1630), spin = how far the can has turned. The art covers half a turn, from the seam under the lid to the foot; where it is clear, the bare can shows.
   Does not know which can it is. */
const PRINT = (tin, art) => `
float S(float a,float b,float x){return smoothstep(a,b,x);}
float bare(float x){float v=.32;v=mix(v,.84,S(-.95,-.92,x));v=mix(v,.40,S(-.84,-.79,x));v=mix(v,1.,S(-.66,-.62,x));v=mix(v,.88,S(-.42,-.36,x));v=mix(v,.60,S(-.17,-.08,x));v=mix(v,.78,S(.14,.26,x));v=mix(v,.42,S(.50,.57,x));v=mix(v,.26,S(.68,.73,x));v=mix(v,.74,S(.86,.89,x));return mix(v,.32,S(.955,.975,x));}
float lit(float x){float v=.44;v=mix(v,.80,S(-.95,-.91,x));v=mix(v,.88,S(-.80,-.74,x));v=mix(v,1.13,S(-.67,-.62,x));v=mix(v,1.02,S(-.42,-.34,x));v=mix(v,.97,S(-.1,.1,x));v=mix(v,.82,S(.48,.58,x));v=mix(v,.62,S(.69,.76,x));v=mix(v,.76,S(.86,.90,x));return mix(v,.42,S(.95,.98,x));}
vec4 printed(vec2 e,float spin,vec3 shell,vec3 tab,vec3 foil){
  vec4 q=texture2D(${tin},e/vec2(924.,1630.)); vec3 c=q.rgb; float g=dot(c,vec3(.3,.59,.11)); vec3 tint=c/max(g,.03);
  float k=clamp((e.y-140.)/200.,0.,1.),hw=429.,x=0.,cs=1.; bool neck=e.y<350.;
  for(int i=0;i<4;i++){hw=mix(362.,432.,S(0.,1.,k));x=(e.x-462.)/hw;cs=sqrt(max(0.,1.-x*x));k=(e.y-(122.+44.*cs))/(173.+11.*cs);}
  float v; if(k<1.){v=clamp(k,0.,1.)*98./600.;}else{x=(e.x-462.)/429.;cs=sqrt(max(0.,1.-x*x));float w=(e.y-(295.+55.*cs))/(1130.+61.*cs);v=(98.+clamp(w,0.,1.)*502.)/600.;k=1.+step(1.,w);}
  vec3 lid=c*mix(vec3(1.),shell,.9); {vec2 t=(e-vec2(452.,92.))/vec2(100.,34.);lid=mix(lid,min(c*1.25,1.)*tab,S(1.05,.95,length(t)));}
  if(abs(x)>=1.||k>1.5) return vec4((k>1.5?c:lid)*q.a,q.a);
  float th=asin(x),wob=(n(vec2(e.y*.011,x*3.))-.5)*.05; vec2 uv=vec2(.5+(th+spin)*429./1348.,v); vec4 a=texture2D(${art},uv); float cover=a.a; vec3 ink=a.rgb/max(a.a,.02);
  float edge=abs(texture2D(${art},uv+vec2(.0022,.0022)).a-cover);
  vec3 m,p; {float st=n(vec2(e.x*.012,e.y*.8))*.6+n(vec2(e.x*.05,e.y*2.3))*.4;m=vec3(.985,.992,1.)*bare(x+wob)*(.93+.12*st)*mix(vec3(1.),tint,.35);p=ink*lit(x+wob*.7)*mix(vec3(1.),tint,.30)+.05*S(-.67,-.62,x+wob)*S(-.40,-.44,x+wob);}
  if(k<1.){float r=S(.06,.92,g),j=1.-S(.80,1.,k);m=mix(m,mix(vec3(g),c,.45)*1.04,j);p=mix(p,ink*mix(.42,1.2,r)+.30*S(.80,.97,g)*mix(vec3(1.),tint,.3),j);}   // the shoulder keeps its painted light and melts into the wall
  vec3 o=mix(m*foil,p,cover); o*=1.-.22*S(.1,.6,edge)*S(.02,.1,k); o*=1.-.45*S(.96,1.,abs(x)); o*=1.-.28*S(1330.,1541.,e.y-55.*cs);
  o=mix(lid*(1.-.35*S(-.09,0.,k)),o,S(-.012,.012,k)); return vec4(min(o,1.)*q.a,q.a); }`;
exports.PRINT = PRINT;
