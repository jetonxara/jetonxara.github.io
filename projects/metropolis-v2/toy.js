// The miniature Tirana. A small WebGL2 engine made for this one city: no library, two shadow pictures, one light, everything
// instanced. Every surface is drawn by the shaders below, so there are no picture files
;(function () {
  'use strict'
  const MT = window.MT, { clamp, mix, step, R } = MT
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), mixv = (a, b, t) => a.map((v, i) => mix(v, b[i], t))

  /* ------------------------------------------------ light, shared by everything */
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform mat4 uVP; uniform vec3 uEye,uSun,uLight,uShade,uHaze,uSky; uniform float uNight,uLow,uTime,uFog,uSunny,uDetail; uniform vec2 uScreen;
uniform mat4 uS0,uS1; uniform vec4 uNear; uniform sampler2DShadow uM0,uM1; uniform sampler2D uHigh; uniform float uShadowOn,uTexel0,uTexel1,uSoft;
uniform sampler2D uLandT,uSlope,uHeat; uniform float uRise,uHeatOn; uniform vec3 uEyeT;
// The land. Everything is built on flat ground, and lifted by the height of the land at the very last step
float land(vec2 p){ if(uRise<.01)return 0.; vec2 g=clamp((p+7400.)/25.,0.,591.99); ivec2 i=ivec2(g); vec2 f=g-vec2(i); return uRise*mix(mix(texelFetch(uLandT,i,0).r,texelFetch(uLandT,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uLandT,i+ivec2(0,1),0).r,texelFetch(uLandT,i+ivec2(1,1),0).r,f.x),f.y); }
vec4 put(vec3 p){ return uVP*vec4(p.xy,p.z+land(p.xy),1.); }
// Paint on the ground: the same place on the screen, only a little nearer, so that it always lies on top of the land
vec4 lay(vec3 p){ vec3 q=vec3(p.xy,p.z+land(p.xy)),v=uEyeT-q; float d=length(v); return uVP*vec4(q+v*min(.3,(1.2+.010*d)/d),1.); }
`
  const LIGHT = (MT.small ? '#define SMALL\n#define LITE 1.\n' : '#define LITE 0.\n') + `
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
uniform sampler2D uNz,uFb;
float noise(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uNz,(i+f+.5)/256.,0.).r; }
float fbm(vec2 p){ return textureLod(uFb,p/64.,0.).r; }
float high(vec2 p){ return texture(uHigh,p/vec2(12800.,11200.)+.5).r*60.; }
float tap(sampler2DShadow m,vec3 q,float t){ float s=0.; s+=texture(m,q+vec3(-.7,-.35,0.)*t); s+=texture(m,q+vec3(.35,-.7,0.)*t); s+=texture(m,q+vec3(.7,.35,0.)*t); s+=texture(m,q+vec3(-.35,.7,0.)*t); return s*.25; }
float soft(sampler2DShadow m,vec3 q,float t){
#ifdef SMALL
 return tap(m,q,t*1.2);
#endif
 float s=texture(m,q); s+=texture(m,q+vec3(-.94,-.40,0.)*t)+texture(m,q+vec3(.35,-.93,0.)*t)+texture(m,q+vec3(.94,.30,0.)*t)+texture(m,q+vec3(-.30,.92,0.)*t); s+=texture(m,q+vec3(-.40,.10,0.)*t)+texture(m,q+vec3(.10,-.42,0.)*t)+texture(m,q+vec3(.42,.22,0.)*t)+texture(m,q+vec3(.02,.46,0.)*t); return s/9.; }
float shadow(vec3 p,vec3 n){ if(uShadowOn<.5)return 1.; float k=1.;
#ifdef SMALL
 { vec4 a=uS0*vec4(p+n*uNear.w,1.); vec2 e=abs(a.xy); float m=max(e.x,e.y); return m>.98?1.:mix(tap(uM0,a.xyz*.5+.5,uSoft),1.,smoothstep(.80,.98,m)); }
#endif

 vec4 a=uS0*vec4(p+n*uNear.w,1.); vec3 q=a.xyz*.5+.5; vec2 e=abs(a.xy); float in0=1.-smoothstep(.9,.98,max(e.x,e.y));
 if(in0>0.)k=soft(uM0,q,uSoft);
 if(in0<1.){ vec4 b=uS1*vec4(p+n*4.,1.); vec3 r=b.xyz*.5+.5; vec2 g=abs(b.xy); float f=max(g.x,g.y)<.99?tap(uM1,r,uTexel1):1.; k=mix(f,k,in0); }
 return k; }
// The map of wishes: the city turns grey, and good places turn green
vec3 fog(vec3 c,vec3 p){ if(uHeatOn>.01){ vec2 h=texture(uHeat,p.xy/vec2(10240.,8960.)+.5).rg; float g=dot(c,vec3(.3,.59,.11)); vec3 pale=mix(c,vec3(g)*vec3(1.02,1.,.97),.80); float k=smoothstep(.40,.97,h.r); vec3 to=mix(mix(vec3(.93,.90,.84),vec3(.78,.86,.42),smoothstep(0.,.5,k)),vec3(.05,.55,.36),smoothstep(.45,1.,k)); c=mix(c,mix(pale,to*(.22+1.05*g),h.g*smoothstep(.02,.35,k)*.86),uHeatOn); } c=mix(c,1.-.28*exp(-(c-.72)/.28),step(.72,c)); float d=length(p-uEye); float f=1.-exp(-pow(d*uFog,1.5)); return mix(c,uHaze,min(f,1.)); }
// Sun, or the light of the sky. Low walls also get a little light back from the ground
vec3 slope(vec2 p){ vec2 g=(texture(uSlope,(p+7400.)/14800.).rg-.5)*2.; return normalize(vec3(-g,1.)); }
vec3 shade(vec3 a,vec3 n,vec3 p,float ao){ if(n.z>.98&&p.z<.3)n=slope(p.xy); float d=max(dot(n,uSun),0.); float s=smoothstep(0.,.10,d)*(.42+.62*d)*shadow(p,n)*uSunny; vec3 dark=uShade*(.80+.20*n.z)*mix(.50,1.,ao)+uLight*.06*uSunny*(1.-n.z)*exp(-max(p.z,0.)*.12); return a*(dark+uLight*s*mix(.80,1.,ao)*.56); }
float closed(vec3 p){ float h=high(p.xy)-p.z; return 1.-clamp(h*.055,0.,.75); }
`
  const V_WALL = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 ab; layout(location=2) in uvec2 hs; layout(location=3) in vec4 c;
out vec3 P; out vec2 W; flat out vec3 N; flat out vec2 LH; flat out vec3 C; flat out uvec2 I;
void main(){ vec2 a=ab.xy*.2,b=ab.zw*.2,d=b-a; float l=max(length(d),.01),h=float(hs.x)*.1; d/=l; P=vec3(mix(a,b,q.x),h*q.y); W=vec2(l*q.x,h*q.y); LH=vec2(l,h); N=vec3(d.y,-d.x,0.); C=c.rgb; I=uvec2(hs.y,uint(c.a*255.+.5)); gl_Position=put(P); }`
  const F_WALL = HEAD + LIGHT + `in vec3 P; in vec2 W; flat in vec3 N; flat in vec2 LH; flat in vec3 C; flat in uvec2 I; out vec4 o; uniform vec3 uPaint[10];
float box(vec2 p,vec2 a,vec2 b,vec2 w){ vec2 s=smoothstep(a-w,a+w,p)*(1.-smoothstep(b-w,b+w,p)); return s.x*s.y; }
bool has(int i,int n,int p){ return p==1?true:p==2?i%2==0:p==3?i%2==1:p==4?(i==0||i==n-1):p==5?(i>0&&i<n-1):p==6?i%3!=0:p==7?i%3==1:false; }
void main(){ uint style=I.y&7u; bool shop=(I.y&8u)!=0u; int bal=int(I.y>>4u); float seed=float(I.x>>4u); vec3 second=uPaint[int(I.x&15u)]; vec3 a=C, glow=vec3(0.); float s=W.x,z=W.y,len=LH.x,H=LH.y;
 vec2 fw=vec2(fwidth(s),fwidth(z)); float px=max(fw.x,fw.y), near=1.-smoothstep(.45,1.5,px), close=1.-smoothstep(.05,.22,px), F=style==3u?3.5:3.05;
 float r1=hash(vec2(seed,1.)),r2=hash(vec2(seed,2.)),r3=hash(vec2(seed,3.));
 if(style==2u){ float k=0.; if(r1<.3)k=step(.5,fract(s/(5.+4.*r2))); else if(r1<.55)k=mod(floor(s/6.6)+floor(z/6.1),2.); else if(r1<.75)k=step(.62,fract(z/12.2)); else k=step(.5,fract(z/12.2+floor(s/9.)*.37)); a=mix(a,second,k*.62); }
 // Plaster: uneven colour, rain marks under the edges, a darker foot, bare brick on houses that were never finished
 float wash=noise(vec2(s*.21+seed,z*.17+seed*.3)), grain=noise(vec2(s*3.1+seed,z*2.7)), rain=noise(vec2(s*1.9+seed*2.,z*.10));
 if(style<3u){ a*=.92+.13*wash; a*=1.-close*.06*(grain-.5)-near*.13*smoothstep(.58,.92,rain)*smoothstep(0.,H,z+3.); a=mix(a,a*vec3(.74,.71,.67),(1.-smoothstep(.0,1.2+wash,z))*.6); a*=1.-.10*smoothstep(1.3,0.,H-z)*step(6.,H);
  if(style==0u&&r1>.80&&z>3.05){ float row=floor(z/.34); vec2 b=vec2(fract(s/.72+.5*mod(row,2.)),fract(z/.34)); float mortar=max(1.-smoothstep(.0,.09+fw.x,b.x),1.-smoothstep(.0,.16+fw.y*2.,b.y)); a=mix(vec3(.66,.42,.33)*(.84+.30*hash(vec2(floor(s/.72+.5*mod(row,2.)),row))),vec3(.72,.67,.60),mortar*close*.8); } }
 float floors=floor(H/F+.1), j=floor(z/F), y=fract(z/F); float n=max(1.,floor(len/3.3+.001)), cw=len/n, i=floor(s/cw), x=fract(s/cw);
 vec2 w=vec2(fw.x/cw,fw.y/F)*.7; float ok=step(2.2,len)*step(2.5,H)*step(j,floors-.5); float rnd=hash(vec2(i+seed*.13,j+seed*.71)), col=hash(vec2(i*3.1+seed,seed*.37));
 // Glass lies behind the wall: what the eye and the sun reach through the opening is shifted by its depth
 vec3 T=vec3(-N.y,N.x,0.), V=normalize(P-uEye); float in1=max(dot(V,-N),.16), in2=max(dot(uSun,N),.12); vec2 cell=vec2(cw,F); vec2 seen=vec2(dot(V,T),V.z)/in1/cell, rays=vec2(dot(uSun,T),uSun.z)/in2/cell;
 vec3 sky=mix(vec3(.17,.21,.25),mix(uHaze,uSky,.4)*.62,.18+.55*pow(1.-in1,2.)); vec3 glass=mix(vec3(.10,.12,.14),sky,.75); glass=mix(glass,vec3(.50,.47,.42),step(.72,rnd)*.55*step(y,.86)); glass=mix(glass,vec3(1.,.66,.36),uLow*.40*step(0.,dot(N,uSun))*step(.35,hash(vec2(i,j*3.)+seed)));
 float lit=step(rnd,.40+.12*sin(seed)); vec3 lamp=mix(vec3(1.,.70,.34),vec3(1.,.86,.62),col); if(rnd<.03)lamp=vec3(.60,.80,1.);
 float shine=0.; bool ground=j<.5;
 if(style==3u){ // glass tower
  float m=box(vec2(x,y),vec2(.05,.09),vec2(.95,.93),w); vec3 g=mix(vec3(.20,.29,.36),vec3(.45,.53,.58),clamp(.25+.5*z/H+.25*(rnd-.5)*near+.35*pow(1.-in1,2.),0.,1.)); if(r1>.55)m*=step(.3,hash(vec2(i,j)+seed)); vec3 t=mix(a*.86,g,m*ok); a=mix(mix(a*.86,g,.66),t,near); glow=lamp*lit*m*ok*mix(.4,1.,near); shine=.22*m;
 } else if(style==5u){ // stone: joints, a heavy foot, arches in the tall part and tall windows in the wings
  float tower=step(18.,H); vec2 st=vec2(s/1.25+.5*mod(floor(z/.62),2.),z/.62); vec2 j2=abs(fract(st)-.5); a*=.95+.10*hash(floor(st)+seed); a*=1.-close*.16*smoothstep(.46,.49,max(j2.x*1.0,j2.y)); a=mix(a,a*vec3(.80,.77,.72),step(z,1.6)*.8); if(C.r>C.b*1.75&&C.g>C.b*1.3){ float wing=min(s,len-s); float red=step(4.6,z)*step(z,H-1.9)*step(3.,wing)*step(wing,mix(9.5,14.,step(40.,len)))*smoothstep(.03,.05,abs(fract(s/3.3)-.5)); a=mix(a,vec3(.45,.21,.17)*(.94+.10*wash),red*.92); a=mix(a,vec3(.87,.80,.64),step(H-1.5,z)*.7); }
  float sf=mix(3.7,5.0,tower),sn=max(1.,floor((len-2.)/mix(3.3,3.5,tower))),sw=(len-2.)/sn; float si=floor((s-1.)/sw),sj=floor((z-.9)/sf); vec2 c=vec2((fract((s-1.)/sw)-.5)*sw,fract((z-.9)/sf)*sf); float in3=step(1.,s)*step(s,len-1.)*step(sj+1.,(H-1.6)/sf);
  float hw=mix(.66,1.05,tower),top=mix(2.65,3.0,tower); vec2 sh=seen*cell*.45; vec2 w2=fw*.7;
  #define OPEN(q) ((1.-smoothstep(hw-w2.x,hw+w2.x,abs((q).x)))*smoothstep(.55-w2.y,.55+w2.y,(q).y)*mix(1.-smoothstep(top-w2.y,top+w2.y,(q).y),1.-smoothstep(hw-w2.x,hw+w2.x,length(vec2((q).x,max((q).y-top,0.)))),tower))
  float op=OPEN(c)*in3,pa=OPEN(c+sh); vec3 gl=mix(glass*.9,vec3(.20,.17,.14),tower*.5); float fr=1.-close*(1.-smoothstep(.03,.03+w2.x*2.,abs(abs(c.x+sh.x)-.02))); a=mix(a,mix(a*.50,mix(vec3(.50,.42,.33),gl,fr),pa),op); a*=1.-.12*step(H-1.1,z)*step(z,H-.8); float lit2=step(hash(vec2(si,sj)+seed),.5); glow=lamp*lit2*op*pa*.8; }
 else if(style==4u){ a*=.93+.07*step(.5,fract(s/1.2))*close; float d=step(z,4.2)*step(fract(s/14.),.35); a=mix(a,vec3(.34,.38,.42),d*near); }
 else if(ground&&shop){ float awn=box(vec2(.5,z),vec2(-1.,2.5),vec2(2.,3.0),vec2(1e-4,fw.y*.7)), gl=box(vec2(x,z),vec2(.05,.35),vec2(.95,2.5),vec2(w.x,fw.y*.7)); vec3 av=r3<.3?vec3(.58,.24,.20):r3<.55?vec3(.20,.38,.42):r3<.8?vec3(.70,.55,.30):vec3(.28,.34,.46); a=mix(a,mix(vec3(.30,.33,.36),glass*1.2,near),gl*mix(.8,1.,near)); a=mix(a,av*(.9+.2*step(.5,fract(s/1.1))*close),awn); glow=vec3(1.,.80,.48)*gl*.9*step(.25,col); }
 else { float house=style==0u?1.:0.; bool b=has(int(i),int(n),bal)&&j>.5; vec2 A=mix(vec2(.24,.26),vec2(.29,.30),house),B=mix(vec2(.76,.84),vec2(.71,.78),house);
  if(b){ A=vec2(.13,.03); B=vec2(.87,.82); }
  if(house>.5&&ground&&i==floor(n*.5)&&len>6.){ a=mix(a,vec3(.36,.24,.18),box(vec2(x,y),vec2(.35,-.1),vec2(.65,.70),w)*near*ok); A=vec2(2.); }
  vec2 q=vec2(x,y); float open=box(q,A,B,w), deep=mix(.10,.30,close), pane=box(q+seen*deep,A,B,w+.004), sunlit=box(q+rays*deep,A,B,w+.03);
  float bar=1.-close*(1.-smoothstep(.010,.010+w.x*1.5,abs(q.x+seen.x*deep-.5)))*step(.5,b?1.:r2+.2);
  float shut=house*step(.35,r2)*(box(q,vec2(A.x-.16,A.y),vec2(A.x-.02,B.y),w)+box(q,vec2(B.x+.02,A.y),vec2(B.x+.16,B.y),w));
  vec3 wood=r3<.35?vec3(.24,.38,.32):r3<.65?vec3(.27,.36,.45):vec3(.44,.31,.23); vec3 frame=r2<.6?vec3(.82,.81,.78):vec3(.32,.27,.24);
  vec3 t=a; float sill=box(q,vec2(A.x-.03,A.y-.045),vec2(B.x+.03,A.y),w)*(b?0.:1.); t=mix(t,a*.55+.38,sill*close); t=mix(t,wood*(.9+.2*step(.5,fract(z*7.))*close),shut*.95);
  // Rolled-down shutters on some windows
  float roll=step(.80,hash(vec2(i*5.3+seed,j*9.1+seed)))*(1.-house*.6); vec3 inside=mix(glass*(.72+.38*sunlit),frame*(.86+.14*sunlit),1.-bar); inside=mix(inside,vec3(.70,.67,.61)*(.86+.16*step(.5,fract(z*8.))*close),roll*step(A.y+(B.y-A.y)*hash(vec2(i,j)+seed*3.)*.7,y));
  t=mix(t,mix(a*.52,inside,pane),open);
  float un=0.; if(!b&&hash(vec2(i*7.7+seed,j*3.3+seed))>.74){ vec2 c=vec2((x-.90)*cw,(y-.14)*F); vec2 m=smoothstep(vec2(.42)+fw,vec2(.42)-fw,abs(c)*vec2(1.,1.35)); un=m.x*m.y; t=mix(t,mix(vec3(.80,.80,.77),vec3(.42,.44,.46),smoothstep(.24+fw.x,.24-fw.x,length(c))),un); t*=1.-.30*smoothstep(.5,.0,abs(c.x))*smoothstep(-1.3,-.35,c.y)*step(c.y,-.3); }
  float band=close*box(vec2(.5,y),vec2(-1.,-.02),vec2(2.,.035),vec2(1e-4,w.y))*step(.4,r1)*step(.5,j); t=mix(t,t*.88,band);
  // Under a balcony the wall is in its shade; from far away the balcony itself is only a light line
  if(b){ t*=1.-.30*smoothstep(.55,1.,y)*near; float line=box(vec2(x,y),vec2(.04,-.02),vec2(.96,.34),w); t=mix(t,mix(a,vec3(.93),.42),line*(LITE>.5?1.:1.-close)); }
  a=mix(mix(a,vec3(.36,.38,.40),.30*ok),mix(a,t,ok),near); shine=.30*open*pane*near*(1.-roll); glow=lamp*lit*open*pane*(1.-un)*(1.-roll*.8)*ok*mix(.55,1.,near); }
 float ao=closed(P)*mix(.62,1.,smoothstep(0.,2.6,z)); vec3 c=shade(a,N,P,ao); c+=shine*pow(max(dot(reflect(V,N),uSun),0.),24.)*uLight*uSunny;
 c+=uNight*(glow*1.12+a*vec3(1.,.64,.32)*.30*exp(-z*.16)*step(.5,high(P.xy)*.2)); o=vec4(fog(c,P),1.); }`
  // The raised edge of a flat roof: a cap and its inner side, six points from one list entry
  const V_RIM = HEAD + `layout(location=1) in vec4 ab; layout(location=2) in float h; layout(location=3) in vec4 m; layout(location=4) in vec4 c; out vec3 P; flat out vec3 C;
void main(){ int i=gl_VertexID; bool e=(i&1)==1; vec2 a=(e?ab.zw:ab.xy)*.2,k=(e?m.zw:m.xy)/40.*.34; float z=h*.1+(i>3?0.:.8); if(i>1)a+=k; P=vec3(a,z); C=c.rgb; gl_Position=put(P); }`
  const F_FACE = HEAD + LIGHT + `in vec3 P; flat in vec3 C; out vec4 o; void main(){ vec3 n=normalize(cross(dFdx(P),dFdy(P))); if(dot(n,uEye-P)<0.)n=-n; vec3 c=shade(C,n,P,closed(P)); o=vec4(fog(c+uNight*C*vec3(.10,.07,.05),P),1.); }`
  // Balconies: a slab with a front and two sides, open at the top. Some have bars instead of a wall
  const V_BALC = HEAD + `layout(location=0) in vec3 q; layout(location=1) in vec2 a; layout(location=2) in float h; layout(location=3) in float t; layout(location=4) in vec4 c; out vec3 P; out vec2 B; flat out vec3 C; flat out float K,S;
void main(){ float an=t*1e-4,ca=cos(an),sa=sin(an),wd=mod(c.a,128.)/20.; vec2 l=vec2(q.x*wd,-q.y*1.25); P=vec3(a+vec2(l.x*ca-l.y*sa,l.x*sa+l.y*ca),h/20.+q.z*1.05-.14); C=c.rgb/255.; K=c.a>127.5?1.:0.; S=fract(a.x*.731+h*.0137)*7.; B=vec2(q.x*wd+q.y*1.25,q.z*1.05); gl_Position=put(P); }`
  const F_BALC = HEAD + LIGHT + `in vec3 P; in vec2 B; flat in vec3 C; flat in float K,S; out vec4 o; void main(){ vec3 n=normalize(cross(dFdx(P),dFdy(P))); bool back=false; if(dot(n,uEye-P)<0.)n=-n; vec3 a=C; float px=fwidth(B.x);
 if(abs(n.z)<.5){ if(K>.5&&B.y>.16&&B.y<.99){ if(px<.09&&fract(B.x/.17)>.24)discard; if(px>=.09)a=mix(C,vec3(.36,.38,.40),.7); } else if(K<.5){ a*=B.y>.98?1.06:.96+.05*step(.5,fract(B.x*1.1)); if(S<1.1&&B.y>.45&&px<.2){ float k=floor(B.x*2.6); a=k<-1.?vec3(.60,.30,.27):k<0.?vec3(.86,.84,.78):k<1.?vec3(.34,.44,.58):vec3(.80,.70,.48); } } } else a=vec3(.62,.60,.57);
 vec3 c=shade(a,n,P,closed(P)); o=vec4(fog(c+uNight*a*vec3(.16,.11,.06),P),1.); }`
  const V_ROOF = HEAD + `layout(location=0) in vec4 p; layout(location=1) in vec4 c; layout(location=2) in vec3 n; out vec3 P,N,C; flat out float K,S;
void main(){ P=vec3(p.xy*.2,p.z*.1); N=n; C=c.rgb; K=c.a*255.; S=p.w; gl_Position=put(P); }`
  const F_ROOF = HEAD + LIGHT + `in vec3 P,N,C; flat in float K,S; out vec4 o;
void main(){ vec3 n=normalize(N),a=C; float px=length(fwidth(P.xy)), near=1.-smoothstep(.12,.60,px);
 if(K>.5){ vec2 d=normalize(n.xy+1e-4); float v=dot(P.xy,d),u=dot(P.xy,vec2(-d.y,d.x)); float row=fract(v/.62), k=fract(u/.42+.5*mod(floor(v/.62),2.)); a*=1.-near*(.16*smoothstep(.75,1.,row)+.10*smoothstep(.35,.5,abs(k-.5))); a*=.86+.26*mix(.5,hash(floor(vec2(u/.42+.5*mod(floor(v/.62),2.),v/.62))),near); float moss=smoothstep(.55,.85,noise(P.xy*.35+S)); a=mix(a,vec3(.44,.40,.28),moss*.38); a*=.93+.12*noise(P.xy*.6); }
 else { float t=hash(vec2(S,3.7)); if(t<.20){ a=vec3(.44,.445,.45); a*=1.-near*.10*smoothstep(.44,.5,abs(fract(dot(P.xy,vec2(cos(S),sin(S))))-.5)); } else if(t<.40){ a=vec3(.63,.46,.375); vec2 q=abs(fract(P.xy/.5)-.5); a*=1.-near*.10*smoothstep(.42,.5,max(q.x,q.y)); } else if(t<.55)a=mix(a,vec3(.56,.54,.50),.7); else a*=.96;
  float patchy=noise(P.xy*.22+S*.01),fine=hash(floor(P.xy*9.)); a*=.86+.20*patchy; a=mix(a,a*vec3(.74,.73,.72),smoothstep(.56,.80,noise(P.xy*.16+S*.02))*.5); a*=1.-.14*(fine-.5)*(1.-smoothstep(.03,.12,px)); a*=1.-.10*(noise(P.xy*2.3)-.5)*near; vec2 g=abs(fract(P.xy/vec2(3.4,9.)+S*.001)-.5); a*=1.-near*.13*(1.-smoothstep(.0,.010+px*.2,.5-max(g.x,g.y))); }
 vec3 c=shade(a,n,P,closed(P+vec3(0.,0.,1.))); c+=uNight*a*vec3(.06,.05,.04); o=vec4(fog(c,P),1.); }`
  // Landmarks and boxes on roofs
  const V_MARK = HEAD + `layout(location=0) in vec4 p; layout(location=1) in vec4 c; layout(location=2) in vec3 n; out vec3 P,C; out vec3 N; flat out float K; void main(){ P=p.xyz*.05; C=c.rgb; N=n; K=p.w; gl_Position=put(P); }`
  const F_MARK = HEAD + LIGHT + `in vec3 P,C; in vec3 N; flat in float K; out vec4 o;
void main(){ vec3 n=normalize(N),a=mix(vec3(dot(C,vec3(.3,.59,.11))),C,.62)*.86,g=vec3(0.); float side=abs(n.x)>abs(n.y)?P.y:P.x; vec2 fw=vec2(fwidth(side),fwidth(P.z)); float near=1.-smoothstep(.3,1.,max(fw.x,fw.y));
 if(K>.5&&K<1.5){ a=mix(vec3(.16,.24,.30),vec3(.45,.53,.58),clamp(.2+P.z/60.+.10*hash(floor(vec2(side/3.,P.z/3.))),0.,.9)); g=vec3(1.,.80,.45)*.75*step(.35,hash(floor(vec2(side/3.,P.z/3.)))); }
 else if(K>1.5&&K<2.5&&abs(n.z)<.5&&C.r>C.g*1.8){ // the stadium: panels in red, black and grey
  vec2 c=vec2(side/1.15,P.z/2.7+.5*mod(floor(side/1.15),2.)); vec2 id=floor(c),f=fract(c); float h1=hash(id),h2=hash(id+7.); a=h1<.42?vec3(.60,.13,.13):h1<.60?vec3(.42,.09,.10):h1<.80?vec3(.17,.18,.20):h1<.92?vec3(.46,.50,.52):vec3(.66,.68,.68); a=mix(vec3(.38,.16,.16),a,near); a*=1.-near*.35*(1.-smoothstep(.03,.09,min(min(f.x,1.-f.x),min(f.y,1.-f.y)*2.))); g=vec3(1.,.55,.42)*.5*step(.82,h2); }
 else if(K>1.5&&K<2.5&&abs(n.z)<.5){ vec2 q=fract(vec2(side/3.1,P.z/3.2)),w=fw*.25; float m=smoothstep(.2-w.x,.2+w.x,q.x)*(1.-smoothstep(.8-w.x,.8+w.x,q.x))*smoothstep(.22-w.y,.22+w.y,q.y)*(1.-smoothstep(.84-w.y,.84+w.y,q.y)); a=mix(a,vec3(.19,.23,.27),m*mix(.45,1.,near)); g=vec3(1.,.80,.45)*m*step(.5,hash(floor(vec2(side/3.1,P.z/3.2)))); }
 else if(K>2.5&&K<3.5)a=vec3(.60,.35,.27)*(.9+.2*noise(P.xy*2.)); else if(K>3.5&&K<4.5){ a=mix(vec3(.25,.42,.20),vec3(.30,.48,.24),step(.5,fract(dot(P.xy,vec2(.197,-.98))/12.))); g=a*.55; }
 else if(K>5.5&&K<6.5){ float az=atan(n.y,n.x)*24./6.28318,el=acos(clamp(n.z,-1.,1.))*9.; float ax=abs(fract(az)-.5),fa=fwidth(n.x)+fwidth(n.y); float ribs=smoothstep(.5-.05-fa*4.,.5,ax)*smoothstep(.10,.3,length(n.xy))*(1.-smoothstep(.03,.12,fa)); a*=.93+.10*hash(floor(vec2(az+.5,el)))*smoothstep(.1,.3,length(n.xy)); if(C.b>C.r*1.6)a=mix(a,vec3(.80,.72,.55),clamp(ribs*1.6,0.,1.)); else a*=1.-.22*ribs; a*=1.-.08*smoothstep(.44,.5,abs(fract(el)-.5))*(1.-smoothstep(.02,.08,fa)); }
 else if(K>6.5&&K<7.5){ vec2 q=vec2(dot(P.xy,vec2(.987,.159)),dot(P.xy,vec2(-.159,.987))); vec2 e=abs(fract(q/vec2(2.75,2.67))-.5); float bar=1.-smoothstep(.455,.475,max(e.x,e.y)); a=mix(vec3(.17,.18,.19),mix(vec3(.24,.31,.34),vec3(.42,.50,.53),hash(floor(q/vec2(2.75,2.67)))),mix(.75,bar,near)); g=vec3(1.,.82,.5)*.30*bar; }
 else if(K>7.5&&K<8.5){ float q=hash(floor(P.xy*2.6)); a=q<.25?vec3(.72,.24,.16):q<.45?vec3(.80,.58,.20):q<.70?vec3(.34,.48,.20):q<.85?vec3(.62,.38,.20):vec3(.78,.74,.62); a*=.8+.4*hash(floor(P.xy*7.)); }
 else if(K>10.5&&K<11.5){ // the golden hotel: dark slots, each floor moved by half a step
  float fl=floor(P.z/3.3),x=fract(side/4.4+.5*mod(fl,2.)),y=fract(P.z/3.3); vec2 w=vec2(fw.x/4.4,fw.y/3.3)*.7; float m=smoothstep(.17-w.x,.17+w.x,x)*(1.-smoothstep(.83-w.x,.83+w.x,x))*smoothstep(.30-w.y,.30+w.y,y)*(1.-smoothstep(.72-w.y,.72+w.y,y)); float id=hash(vec2(floor(side/4.4+.5*mod(fl,2.)),fl)); vec3 gold=mix(vec3(dot(C,vec3(.3,.59,.11))),C,.74); a=gold*(.80+.08*id)*(1.+.10*smoothstep(.25,.0,y)); a=mix(a,mix(vec3(.10,.12,.14),vec3(.30,.36,.40),.35+.3*id),m*mix(.75,1.,near)); g=vec3(1.,.74,.36)*m*step(.42,id)*1.1+C*.10; }
 else if(K>11.5&&K<12.5)a=C*.92; // smooth: bronze, rock, concrete, with the shade from Blender
 else if(K>13.5&&K<14.5){ // Alban Tower: tall narrow panels, some of them glass
  float az=atan(n.y,n.x); vec2 T2=vec2(-n.y,n.x); float u=dot(P.xy,normalize(T2+1e-5)); vec2 q=vec2(u/1.5,P.z/7.4+.37*hash(vec2(floor(u/1.5),3.))); vec2 id=floor(q),f=fract(q); vec2 w=vec2(fw.x/1.5,fw.y/7.4)*.7; float h1=hash(id),h2=hash(id+9.); float gl=step(.46,h1); float edge=smoothstep(.05-w.x,.05+w.x,f.x)*(1.-smoothstep(.95-w.x,.95+w.x,f.x)); a=C*(.72+.75*h2); a=mix(a,mix(vec3(.13,.17,.20),vec3(.34,.42,.47),h2),gl*edge*near*.85); a*=.88+.12*edge; a=mix(C*.86,a,near); g=mix(vec3(1.,.78,.45),C*2.2,.4)*gl*edge*step(.45,h2)*.9; }
 else if(K>14.5&&K<15.5){ // arches
  float fl=floor(P.z/3.67),u=(side+.5*4.6*mod(fl,2.))/4.6,x=fract(u)-.5,y=fract(P.z/3.67); vec2 w=fw*vec2(1./4.6,1./3.67)*.7; float top=.52+.34*sqrt(max(0.,1.-pow(x/.41,2.))); float m=(1.-smoothstep(.41-w.x,.41+w.x,abs(x)))*smoothstep(.08-w.y,.08+w.y,y)*(1.-smoothstep(top-w.y,top+w.y,y)); float id=hash(vec2(floor(u),fl)); a=mix(C*.95,mix(vec3(.13,.15,.17),vec3(.30,.34,.37),id),m*mix(.65,.95,near)); a=mix(a,vec3(.80,.62,.22),near*m*(1.-smoothstep(.08,.16,top-y))*.55); g=vec3(1.,.78,.44)*m*step(.5,id); }
 else if(K>15.5&&K<16.5){ // triangles, one up and one down
  float u=dot(P.xy,normalize(vec2(-n.y,n.x)+1e-5))/3.4,v=(P.z-4.6)/3.25,fl=floor(v),y=fract(v),x=fract(u+.5*mod(fl,2.))*2.-1.; float w=max(fw.x/1.7,fw.y/3.25)*.8, m=smoothstep(-w,w,(.86-y)*.92-abs(x))*smoothstep(.08-w,.08+w,y); a=mix(C*.96,vec3(.15,.21,.32),m*mix(.7,.95,near)); g=vec3(1.,.80,.48)*m*step(.5,hash(vec2(floor(u),fl))); if(n.z>.7)a=vec3(.62,.61,.58); }
 else if(K>16.5&&K<17.5){ // a grid of tall windows, each floor moved by a quarter
  float fl=floor(P.z/3.4),x=fract(side/1.9+.5*mod(fl,2.)),y=fract(P.z/3.4); vec2 w=vec2(fw.x/1.9,fw.y/3.4)*.7; float m=smoothstep(.24-w.x,.24+w.x,x)*(1.-smoothstep(.78-w.x,.78+w.x,x))*smoothstep(.07-w.y,.07+w.y,y)*(1.-smoothstep(.93-w.y,.93+w.y,y)); a=mix(C*.95,vec3(.20,.23,.26),m*mix(.7,.95,near)); g=vec3(1.,.80,.48)*m*step(.55,hash(vec2(floor(side/1.9+.5*mod(fl,2.)),fl))); if(n.z>.7)a=vec3(.62,.61,.58); }
 else if(K>17.5&&K<18.5){ // the flag: red with a dark double-headed shape in the middle
  vec2 d=P.xy-vec2(-7.,52.); float u=length(d)/6.6,v=(P.z-21.2)/4.5; vec2 q=vec2((u-.52)*6.6,(v-.5)*4.5); float b=smoothstep(.34,.26,length(q*vec2(1.2,.50)))+smoothstep(.28,.20,length(vec2(abs(q.x)-.50,q.y-.18)*vec2(.62,1.5)))+smoothstep(.18,.11,length(vec2(abs(q.x)-.22,q.y-.70))); a=mix(vec3(.86,.10,.12),vec3(.10,.06,.07),clamp(b,0.,1.)*near); }
 else if(K>9.5){ float u=dot(P.xy,vec2(-n.y,n.x)); a=mix(vec3(.13,.16,.19),mix(uHaze,uSky,.4)*.45,.35); a*=.8+.4*hash(floor(vec2(u/.37,P.z/.6))); a=mix(a,vec3(.36,.32,.26),(1.-smoothstep(.03,.06,abs(fract(P.z/.9)-.5)))*near*.8); g=vec3(1.,.74,.40)*.85; } else if(K>8.5)a*=.88+.24*step(.5,fract(dot(P.xy,vec2(.987,.159))/1.2));
 else if(K<.5&&n.z>.9){ float m=noise(P.xy*.18),f=hash(floor(P.xy*7.)); a*=.80+.18*m; a*=1.-.10*(f-.5)*near; vec2 q=abs(fract(P.xy/vec2(4.,7.))-.5); a*=1.-near*.12*smoothstep(.485,.497,max(q.x,q.y)); a=mix(a,a*.90,smoothstep(.6,.8,noise(P.xy*.13+4.))*.6); }
 else if(K<.5&&abs(n.z)<.3){ a*=.93+.12*noise(vec2(side*.4,P.z*.2)); float jz=abs(fract(P.z/1.1)-.5),jx=abs(fract(side/2.2+.5*mod(floor(P.z/1.1),2.))-.5); a*=1.-.10*near*max(smoothstep(.47,.49,jz),smoothstep(.485,.495,jx)); }
 else if(K>4.5&&K<5.5){ // An own picture in small stones: a row of people in the clothes of many ages, with a red flag. Not a copy of the real one
  vec2 m=vec2(dot(P.xy-vec2(-152.15,176.7),vec2(.978,.208)),P.z-7.7); vec2 tes=floor(m/.17)*.17+.085; m=mix(m,tes,near); float un=m.x/36.9; a=mix(vec3(.68,.64,.55),vec3(.60,.53,.43),noise(m*vec2(.5,.9))); a=mix(a,vec3(.58,.50,.38),step(m.y,.7)*.8);
  vec2 fl=m-vec2(18.6+.35*sin(m.y*2.),6.3); if(abs(fl.x)<2.6&&abs(fl.y+.25*sin(fl.x*1.6))<.95)a=vec3(.64,.13,.11);
  for(int pass=0;pass<2;pass++){ float off=pass==0?.5:0.,sc=pass==0?.86:1.; float id=floor(un*13.+off),cx=(id+.5-off)/13.*36.9+.5*(hash(vec2(id,float(pass)))-.5); float hh=(5.0+.9*hash(vec2(id,3.)))*sc; vec2 p=vec2(m.x-cx+.18*(m.y-2.)*(hash(vec2(id,8.))-.5),m.y-.45); float t=hash(vec2(id*3.1,float(pass)+2.)); vec3 co=t<.2?vec3(.86,.82,.72):t<.38?vec3(.55,.16,.13):t<.55?vec3(.22,.29,.38):t<.7?vec3(.62,.45,.22):t<.85?vec3(.30,.33,.24):vec3(.42,.28,.22); if(abs(id-6.)<.5&&pass==1)co=vec3(.90,.87,.80);
   float w=mix(1.05,.50,clamp(p.y/hh,0.,1.)); if(p.y>0.&&p.y<hh*.80&&abs(p.x)<w)a=co*(p.y<hh*.36?.80:1.)*(.9+.2*step(.5,fract(p.x*1.7+t*3.))); if(abs(p.y-hh*.62)<.22&&abs(p.x)<1.25)a=co*.9; if(abs(p.y-hh*.44)<.10&&abs(p.x)<w)a=vec3(.70,.52,.24); if(length((p-vec2(0.,hh*.90))*vec2(1.,.85))<.44*sc)a=vec3(.76,.58,.43); if(length(p-vec2(0.,hh*.965))<.40*sc&&p.y>hh*.93)a=t<.5?vec3(.86,.84,.78):vec3(.25,.18,.14); }
  a*=.86+.28*hash(floor(m/.17)); g=a*.5; }
 vec3 c=shade(a,n,P,closed(P)); if(K>.5&&K<1.5||K>5.5)if(K<7.5||K>9.5&&K<11.5||K>13.5&&K<14.5)c+=.14*pow(max(dot(reflect(normalize(P-uEye),n),uSun),0.),12.)*uSunny; c+=uNight*(g+a*vec3(1.,.72,.40)*(.16+.46*exp(-P.z*.045)*(1.-.75*max(n.z,0.)))); o=vec4(fog(c,P),1.); }`
  const V_BOX = HEAD + `layout(location=0) in vec3 q; layout(location=1) in vec3 n; layout(location=2) in vec4 a; layout(location=3) in vec4 b; out vec3 P; flat out vec3 N,C;
void main(){ float c=cos(a.w),s=sin(a.w); float k=b.w; float round=floor(k/16777216.); k-=round*16777216.; C=vec3(floor(k/65536.),floor(mod(k,65536.)/256.),mod(k,256.))/255.; vec2 l=q.xy*b.xy; P=vec3(a.xy+vec2(l.x*c-l.y*s,l.x*s+l.y*c),a.z+q.z*b.z); N=vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z); gl_Position=put(P); }`
  const F_BOX = HEAD + LIGHT + `in vec3 P; flat in vec3 N,C; out vec4 o; void main(){ vec3 c=shade(C,N,P,closed(P)); if(C.r>.99&&C.b<.80&&C.g>.90)c=mix(c,vec3(1.,.88,.62)*1.05,uNight); else c+=uNight*C*vec3(.18,.12,.06); o=vec4(fog(c,P),1.); }`
  /* ------------------------------------------------ people: four small blocks each. They walk to and fro on a line of their own, worked out here, so they cost nothing to move */
  const WALK = `float len=t.w,sp=.9+.6*s,ph=uTime*sp+s*977.; float m=len<.1?0.:mod(ph,2.*len); float way=m<len?m:2.*len-m,dir=m<len?1.:-1.; vec2 d=vec2(cos(t.z),sin(t.z)); vec2 at=t.xy+d*way; d*=dir; float tall=1.12+.22*fract(s*13.7);`
  const V_FOLK = HEAD + `layout(location=0) in vec4 q; layout(location=1) in vec3 n; layout(location=2) in vec4 t; layout(location=3) in vec2 sz; out vec3 P; flat out vec3 N,C;
float pick(float a,float b){ return fract(a*b); }
void main(){ float s=sz.x; ${WALK} vec3 l=q.xyz; float k=q.w; if(k<1.5){ float g=(k<.5?1.:-1.)*sin(ph*4.6)*(len<.1?0.:1.); l.x+=g*.30*(1.-l.z/.86); } l*=tall; P=vec3(at+d*l.x+vec2(-d.y,d.x)*l.y,l.z+sz.y); N=vec3(d*n.x+vec2(-d.y,d.x)*n.y,n.z);
 float a=pick(s,37.3),b=pick(s,91.7),h=pick(s,57.1); vec3 shirt=a<.16?vec3(.72,.20,.17):a<.30?vec3(.20,.33,.52):a<.44?vec3(.88,.86,.80):a<.56?vec3(.82,.62,.24):a<.68?vec3(.24,.42,.36):a<.80?vec3(.16,.17,.20):a<.9?vec3(.62,.44,.52):vec3(.55,.52,.47); vec3 legs=b<.45?vec3(.19,.24,.34):b<.75?vec3(.15,.15,.17):vec3(.50,.44,.35); vec3 hair=h<.6?vec3(.13,.09,.07):h<.85?vec3(.30,.19,.11):vec3(.55,.52,.48); C=k<1.5?legs:k<2.5?shirt:(q.z>1.66?hair:vec3(.80,.60,.47)); gl_Position=put(P); }`
  // The glow around a lamp at night
  const V_GLOW = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec3 t0; out vec2 Q; flat out float A; void main(){ vec3 t=t0; float d=distance(uEye,t); Q=q*2.-1.; vec4 c=uVP*vec4(t,1.); float r=max(1.7,d*uScreen.y*1.6); vec3 f=normalize(t-uEye),R=normalize(cross(f,vec3(0.,0.,1.)+vec3(1e-4,0.,0.))),U=cross(R,f); A=1.-smoothstep(1500.,3200.,d); t.z+=land(t.xy); gl_Position=uVP*vec4(t+(R*Q.x+U*Q.y)*r-f*.6,1.); }`
  const F_GLOW = `#version 300 es
precision highp float; in vec2 Q; flat in float A; uniform float uNight; out vec4 o; void main(){ float l=dot(Q,Q); if(l>1.)discard; float a=(.75*exp(-l*14.)+.30*exp(-l*3.5))*(1.-l)*A*uNight; o=vec4(vec3(1.,.80,.50)*a,0.); }`
  const V_FOLKSPOT = HEAD + `layout(location=0) in vec2 q; layout(location=2) in vec4 t; layout(location=3) in vec2 sz; out vec2 Q; out vec3 P; void main(){ float s=sz.x; ${WALK} vec2 g=normalize(-uSun.xy+vec2(1e-4)); float r=min(1.7*tall*length(uSun.xy)/max(uSun.z,.16),6.); Q=vec2(q.x,q.y*2.-1.); P=vec3(at+g*mix(-.25,r,q.x)+vec2(-g.y,g.x)*Q.y*.30,sz.y+.03); gl_Position=put(P); }`
  const F_FOLKSPOT = HEAD + LIGHT + `in vec2 Q; in vec3 P; out vec4 o; void main(){ float a=(1.-smoothstep(.35,1.,abs(Q.y)))*smoothstep(0.,.08,Q.x)*(1.-smoothstep(.8,1.,Q.x)); o=vec4(.10,.10,.14,a*.50*uSunny*shadow(P,vec3(0.,0.,1.))); }`
  /* ------------------------------------------------ ground */
  // Hills, by height and steepness: fields, bushes, forest, and bare rock on the wall of Dajti
  const TURF = `// Grass: two close greens, thin and dry in places, and single tufts when one stands near
vec3 turf(vec2 p,float n){ float a=fbm(p/43.),b=fbm(p/7.1+11.); vec3 g=mix(vec3(.300,.385,.190),vec3(.385,.445,.235),clamp(a*1.1+.35*(b-.5),0.,1.)); g=mix(g,vec3(.475,.455,.295),smoothstep(.535,.66,fbm(p/15.+31.))*.55); float f=.30*(noise(p*vec2(5.3,1.9))-.5)+.26*(noise(p*vec2(1.7,6.1)+4.)-.5)+.20*(noise(p*10.7)-.5); g*=1.+n*f; g=mix(g,g*vec3(.66,.78,.60),n*smoothstep(.70,.80,noise(p*1.9+8.))*.55); return g; }
// Open country: parcels with their own crop, furrows and hedges between them
vec3 fields(vec2 p,float n,float far,float px){ float w=floor(noise(p/1450.+5.)*5.)*.63; mat2 m=mat2(cos(w),-sin(w),sin(w),cos(w)); vec2 q=m*p; q.x+=9.*(noise(p/120.)-.5); float row=floor(q.y/58.); q.x+=hash(vec2(row,w))*110.; vec2 id=vec2(floor(q.x/118.),row),f=vec2(fract(q.x/118.)*118.,fract(q.y/58.)*58.); float k=hash(id+w*7.),l=hash(id+3.1); float edge=min(min(f.x,118.-f.x),min(f.y,58.-f.y));
 vec3 g=turf(p,n),c=k<.34?g:k<.50?vec3(.445,.380,.285):k<.70?vec3(.345,.440,.195):k<.84?vec3(.560,.510,.330):vec3(.400,.430,.240); c*=.92+.16*l; c*=.90+.20*fbm(p/9.); float s=k<.34?0.:1.; float ln=1.-smoothstep(.25,1.1,px); c*=1.+s*ln*.16*sin(f.y*(k<.50?4.2:2.6)); c=mix(c,vec3(.245,.325,.165)*(.8+.5*noise(p/3.)),(1.-smoothstep(1.2+far,2.6+far*2.,edge+2.*(noise(p/5.)-.5)))*step(.30,l)*.85); return c; }
`
  const WILD = `vec3 wild(vec2 p,float h,vec3 n){ float w=noise(p/90.)*.6+noise(p/31.)*.4,v=noise(p/420.); float s=1.-n.z; vec3 a=mix(vec3(.47,.52,.29),vec3(.36,.45,.23),smoothstep(.30,.65,w)); a=mix(a,vec3(.29,.385,.205),smoothstep(.01,.07,s+.05*(w-.5))); a=mix(a,vec3(.235,.335,.205),smoothstep(420.,1200.,h+300.*(v-.5))); a=mix(a,vec3(.60,.58,.54),smoothstep(900.,1900.,h+500.*(w-.5))*smoothstep(.10,.24,s+.10*(w-.5))); a=mix(a,vec3(.56,.55,.38),smoothstep(2100.,2500.,h)*.6); return a*(.80+.40*w); }`
  // The land itself, from the city to behind the last ridge: one mesh. p.z is the height, already lifted
  const V_BASE = HEAD + `layout(location=0) in vec3 p; layout(location=1) in vec3 n; out vec3 P; out vec3 N; out float Z; void main(){ P=vec3(p.xy,0.); N=n; Z=p.z; gl_Position=uVP*vec4(p.xy,p.z-.35,1.); }`
  const F_BASE = HEAD + LIGHT + TURF + WILD + `in vec3 P; in vec3 N; in float Z; out vec4 o; void main(){ vec2 rim=smoothstep(vec2(6400.,5600.),vec2(6150.,5300.),abs(P.xy)); float h=high(P.xy)*rim.x*rim.y; float px=length(fwidth(P.xy)),n1=1.-smoothstep(.12,.8,px),R=length(P.xy*vec2(1.,1.12)); float town=smoothstep(.7,3.0,h+1.1*(fbm(P.xy/26.)-.2)); float open=smoothstep(1700.,2700.,R)*(1.-town);
 float y=town>.0?fbm(P.xy/17.+3.)+.05*(noise(P.xy*1.3)-.5)*n1:0.; vec3 g=vec3(0.); if(open>.99)g=fields(P.xy,n1,clamp(px*.6,0.,3.),px); else if(town<1.||y<.475){ g=turf(P.xy,n1); if(open>.01)g=mix(g,fields(P.xy,n1,clamp(px*.6,0.,3.),px),open); }
 // Between the houses: worn concrete and trodden soil, with islands of grass. The edges are ragged, not blurred
 vec3 a=g; if(town>.0){ vec3 yard=g; if(y>.455&&y<.520){ vec3 soil=mix(vec3(.475,.425,.345),vec3(.545,.50,.42),fbm(P.xy/6.)); soil*=1.+n1*.30*(noise(P.xy*4.3)-.5); yard=mix(g,soil,smoothstep(.455,.475,y)); }
  if(y>.505){ vec2 pl=abs(fract(P.xy/vec2(3.2,2.7)+.5*vec2(mod(floor(P.y/2.7),2.),0.))-.5); vec3 slab=mix(vec3(.565,.55,.52),vec3(.50,.49,.465),fbm(P.xy/11.+9.)); slab*=1.-n1*.16*smoothstep(.485,.498,max(pl.x,pl.y)); slab*=1.+n1*.12*(noise(P.xy*2.9)-.5); slab*=1.-.14*smoothstep(.60,.72,fbm(P.xy/4.7+2.)); yard=mix(yard,slab,smoothstep(.505,.520,y)); } a=mix(g,yard,town); }
 // Behind the last mapped street the country goes on: villages as small red and white roofs along the valley
 vec2 out_=smoothstep(vec2(5000.,4300.),vec2(6300.,5500.),abs(P.xy)); float beyond=max(out_.x,out_.y); if(beyond>.0){ vec2 hq=P.xy/19.; vec2 hc=floor(hq); float hv=hash(hc),where=smoothstep(.50,.66,noise(P.xy/760.+2.))*smoothstep(330.,60.,Z); vec2 hf=abs(fract(hq)-.5); float house=step(max(hf.x,hf.y),.20+.12*fract(hv*17.))*step(hv,.42*where)*beyond; float hs=mix(.45,1.,1.-smoothstep(4.,16.,px)); a=mix(a,hv<.26*where?vec3(.58,.35,.27):vec3(.70,.68,.63),house*hs); }
 vec3 m=normalize(N); float steep=1.-m.z,hill=max(smoothstep(.004,.030,steep),smoothstep(110.,240.,Z))*(1.-town); if(hill>.0)a=mix(a,wild(P.xy,Z,m),hill); a*=1.+n1*hill*.22*(noise(P.xy*1.1)-.5); a=mix(vec3(dot(a,vec3(.3,.59,.11)))*vec3(1.06,1.0,.88),a,.78); vec3 c=shade(a,vec3(0.,0.,1.),P,1.-clamp(h*.040,0.,.62)); c+=uNight*a*vec3(.30,.19,.09)*town*.7; if(uNight>.1&&beyond>0.){ vec2 lc=floor(P.xy/70.); float lv=hash(lc+5.); c+=uNight*vec3(1.,.72,.38)*.9*beyond*step(lv,.16*smoothstep(.45,.66,noise(P.xy/760.+2.)))*smoothstep(330.,60.,Z)*(1.-smoothstep(4.,9.,length(P.xy-(lc+.5)*70.))); }
 float D=length(vec3(P.xy,Z)-uEyeT); vec3 air=mix(uHaze,uSky,.30*smoothstep(100.,1500.,Z)); c=mix(c,1.-.28*exp(-(c-.72)/.28),step(.72,c)); float f=1.-exp(-pow(D*uFog,1.5)); f=max(f,smoothstep(15000.,26000.,length(P.xy))); o=vec4(mix(c,air,min(f,1.)),1.); }`
  const V_LAND = HEAD + `layout(location=0) in vec3 p; out vec3 P; flat out float K; void main(){ P=vec3(p.xy,0.); K=p.z; gl_Position=lay(P); }`
  const WATER = `vec3 water(vec3 P){ vec2 q=P.xy; float t=uTime; float w=noise(q/9.+vec2(t*.25,0.))+noise(q/5.-vec2(0.,t*.3)); vec3 a=mix(vec3(.17,.33,.33),vec3(.24,.42,.41),smoothstep(.6,1.4,w)); float n=1.-smoothstep(.6,3.,length(fwidth(q))); a+=.07*smoothstep(1.35,1.6,w)*n; vec3 c=a*mix(uShade*1.02,uLight,uSunny*shadow(P,vec3(0.,0.,1.))); vec3 v=normalize(P-uEye); c+=uLight*.5*pow(max(dot(reflect(v,vec3(0.,0.,1.)),uSun),0.),40.)*uSunny; c=mix(c,mix(uHaze,uSky,.35),.10+.55*pow(1.-abs(v.z),3.)); return c; }`
  const F_LAND = HEAD + LIGHT + WATER + TURF + `in vec3 P; flat in float K; out vec4 o; void main(){ if(K>.5&&K<1.5){ o=vec4(fog(water(P),P),1.); return; } vec3 a; if(K<.5){ float px=length(fwidth(P.xy)),n1=1.-smoothstep(.12,.8,px); a=turf(P.xy,n1)*vec3(.97,1.01,.94); a=mix(a,vec3(.49,.44,.35)*(1.+n1*.3*(noise(P.xy*4.3)-.5)),smoothstep(.625,.655,fbm(P.xy/13.+17.)+.04*(noise(P.xy*1.7)-.5))*.75); } else if(K>2.5){ a=vec3(.375,.377,.387); float n=1.-smoothstep(.10,.42,length(fwidth(P.xy))); a*=1.+n*.22*(noise(P.xy*2.1)-.5)+.22*(noise(P.xy*.11)-.5); } else { vec2 g=P.xy/vec2(1.6,1.1)+vec2(.5*mod(floor(P.y/1.1),2.),0.); float n=1.-smoothstep(.15,1.,length(fwidth(g))); float k=hash(floor(g)); float w=noise(P.xy/14.); a=mix(vec3(.645,.595,.55),k<.22?vec3(.72,.67,.61):k<.40?vec3(.58,.53,.49):k<.56?vec3(.67,.555,.49):k<.70?vec3(.60,.585,.545):k<.84?vec3(.70,.62,.54):vec3(.64,.60,.57),n); a*=.96+.08*w; vec2 r=mat2(.978,-.208,.208,.978)*P.xy; vec2 band=abs(fract(r/16.)-.5)*16.; float bw=fwidth(r.x)+.001; a=mix(a,vec3(.50,.46,.43),(1.-smoothstep(.16,.16+bw,8.-max(band.x,band.y)))*.55*(1.-smoothstep(.6,2.5,bw))); vec2 u=abs(fract(P.xy/1.)-.5); a*=1.-.14*(1.-smoothstep(.04,.14,length(fwidth(P.xy))))*smoothstep(.40,.49,max(u.x,u.y)); }
 vec3 c=shade(a,vec3(0.,0.,1.),P,1.-clamp(high(P.xy)*.03,0.,.5)); if(uNight>0.){ vec2 q=vec2(.978*P.x+.208*P.y,-.208*P.x+.978*P.y)/23.; vec2 b=floor(q+.5); float l=0.; for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){ vec2 g=b+vec2(i,j); if(mod(g.x+g.y+999.,3.)<.5){ float d=length(q-g)*23.; l+=exp(-d*d/70.)+.35*exp(-d*d/320.); } } c+=uNight*a*(K>1.5?vec3(1.10,.74,.38)*(.10+.85*l):vec3(.08,.08,.03)); } o=vec4(fog(c,P),1.); }`
  // A street is a capsule, so joints are round without extra work
  const V_ROAD = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 ab; layout(location=2) in vec4 k; uniform float uGrow; uniform vec2 uKinds; out vec3 P; out vec2 L; flat out vec4 K; flat out float len; flat out vec2 Dn;
void main(){ float t=mod(k.y,8.); vec2 d=ab.zw-ab.xy; Dn=normalize(d+vec2(1e-5,0.)); len=max(length(d),.001); d/=len; float w=k.x+(t>4.5?uGrow*.35:uGrow); float D=max(distance(uEye,vec3(ab.xy,0.)),1.); float least=D*uScreen.y*(t<2.5?1.1:t<3.5?.8:.35); w=max(w,least); if(t<uKinds.x-.5||t>uKinds.y+.5||(t>4.5&&t<5.5&&D>4200.)){ gl_Position=vec4(2.,2.,2.,1.); return; }
 float g=D*uScreen.y; L=vec2(mix(-w-g,len+w+g,q.x),(q.y*2.-1.)*(w+g)); P=vec3(ab.xy+d*L.x+vec2(-d.y,d.x)*L.y,0.); K=vec4(w,k.y,k.z,k.w); gl_Position=lay(P); }`
  const F_ROAD = HEAD + LIGHT + WATER + `in vec3 P; in vec2 L; flat in vec4 K; flat in float len; flat in vec2 Dn; uniform float uGrow; out vec4 o;
void main(){ float x=clamp(L.x,0.,len),d=length(vec2(L.x-x,L.y)),aa=max(fwidth(L.y),.001),e=1.-smoothstep(K.x-aa*.5,K.x+aa*.5,d); if(e<.01)discard; float t=mod(K.y,8.),flag=floor(K.y/8.); { vec2 ed=smoothstep(vec2(6050.,5150.),vec2(6550.,5600.),abs(P.xy)); e*=1.-max(ed.x,ed.y); if(e<.01)discard; }
 if(t>5.5){ // A river lies in its bed. The eye's line goes on below the ground until it meets the bank or the water
  float w=K.x,H=w>6.?3.9:1.1,foot=w*.50,sl=H/(w-foot); vec3 v=normalize(P-uEye); vec2 side=vec2(-Dn.y,Dn.x); float y0=L.y,vy=dot(v.xy,side),vz=min(v.z,-.02); float T=H/-vz,y=y0+vy*T; vec3 c;
  if(abs(y)<foot){ vec3 q=P+v*T; c=water(vec3(q.xy,0.)); c*=mix(.70,1.,smoothstep(0.,w*.22,foot-abs(y))); }
  else { float s=sign(y); T=max(0.,(w-s*y0)/max(s*vy-vz/sl,.02)); vec3 q=P+v*T; float dep=-q.z/H,al=dot(q.xy,Dn); float px=1.-smoothstep(.1,.6,length(fwidth(q.xy))); vec3 n=normalize(vec3(-side*s*sl,1.)); vec2 st=vec2(al/2.4,dep*3.); vec3 stone=vec3(.60,.585,.54)*(.90+.18*hash(floor(st)))*(1.-px*.22*smoothstep(.46,.49,max(abs(fract(st.x)-.5),abs(fract(st.y)-.5)))); vec3 grass=mix(vec3(.33,.44,.22),vec3(.42,.51,.27),noise(q.xy/5.)); float g=1.-smoothstep(.34,.40,dep+.10*(noise(q.xy/3.)-.5)); vec3 b=mix(stone,grass*(1.+px*.25*(noise(q.xy*2.)-.5)),g); b*=mix(1.,.70,smoothstep(.1,1.,dep)); b=mix(b,b*vec3(.62,.64,.55),smoothstep(.86,.97,dep)); c=shade(b,n,P,mix(1.,.62,dep)); c+=uNight*b*vec3(.30,.20,.10)*(1.-dep); }
  o=vec4(fog(c,P),e); return; }
 vec3 a; float one=mod(flag,2.),surf=mod(floor(K.y/64.),4.),lined=mod(floor(K.y/256.),2.),back=floor(K.y/512.); vec2 fpx=fwidth(P.xy); float px2=length(fpx);
 if(uGrow>0.){ float m=1.-smoothstep(.08,.30,aa); vec2 g=fract(P.xy/.9); if(surf>2.5)discard; a=t>4.5?vec3(.56,.545,.50):vec3(.66,.645,.61); a*=(.92+.14*noise(P.xy*.35))*(1.-.12*m*smoothstep(.86,.95,max(g.x,g.y))); }
 else { float n=1.-smoothstep(.10,.42,aa),way=K.z+x,in0=smoothstep(7.,10.,min(way,K.w-way)),inside=step(0.,L.x)*step(L.x,len);
  if(surf<.5)a=t<.5?vec3(.31,.32,.34):t<2.5?vec3(.335,.34,.355):t<4.5?vec3(.385,.385,.392):vec3(.42,.42,.42);
  else if(surf<1.5){ a=vec3(.60,.59,.565); float al=dot(P.xy,Dn); a*=1.-n*.20*smoothstep(.485,.497,abs(fract(al/4.5)-.5)); } // concrete, cast in plates
  else if(surf<2.5){ vec2 q=vec2(dot(P.xy,Dn),dot(P.xy,vec2(-Dn.y,Dn.x))); vec2 b=q/vec2(.42,.21)+vec2(.5*mod(floor(q.y/.21),2.),0.); float m=1.-smoothstep(.05,.22,px2); a=vec3(.60,.565,.52)*(1.+m*.22*(hash(floor(b))-.5)); vec2 g=abs(fract(b)-.5); a*=1.-m*.22*smoothstep(.40,.5,max(g.x,g.y)); } // paving stones
  else { a=mix(vec3(.60,.545,.44),vec3(.50,.46,.38),noise(P.xy*.5)); a*=1.+n*.25*(noise(P.xy*3.3)-.5); a=mix(a,vec3(.42,.46,.27),n*.55*smoothstep(.35,.0,abs(L.y))*smoothstep(.35,.7,noise(P.xy*.9))*step(1.3,K.x)); e*=1.-.55*smoothstep(K.x-.7,K.x,abs(L.y)+.5*noise(P.xy*1.4)); } // a track of gravel, with grass in the middle
  a*=1.+n*.22*(noise(P.xy*2.1)-.5)+.22*(noise(P.xy*.11)-.5); if(surf<.5&&t<4.5){ a=mix(a,a*.80,n*smoothstep(.66,.70,noise(P.xy*.18+9.))*.6); }
  // Lanes: as many as the street really has. Dashes between lanes of one direction, a solid line between the directions of a wide street
  float lanes=max(1.,floor(K.x*2./3.4+.05)),lw=2.*(K.x-.35)/lanes; if(t<4.5&&surf<1.5){ float u=(L.y+K.x-.35)/lw,k=floor(u+.5),off=abs(u-k)*lw; float seen=step(.5,k)*step(k,lanes-.5)*lined*n*in0*inside;
   bool mid=one<.5&&abs(k-(lanes-(back>.5?back:floor(lanes*.5))))<.1; float dash=step(.5,fract(way/7.)); vec3 paint=vec3(.86,.85,.80)*(.88+.2*noise(P.xy*2.6));
   if(mid&&lanes>2.5)a=mix(a,paint,(1.-smoothstep(.05,.05+aa,abs(off-.13)))*seen); else a=mix(a,paint,(1.-smoothstep(.07,.07+aa,off))*(mid&&t<2.5?step(.30,fract(way/9.)):dash)*seen);
   float mlane=abs(abs(mod(L.y+K.x-.35,lw)-lw*.5)-.75); a*=1.-.07*n*(1.-smoothstep(.15,.55,mlane))*step(t,3.5); }
  a=mix(a,vec3(.86),(1.-smoothstep(.07,.07+aa,abs(abs(L.y)-(K.x-.35))))*inside*n*step(t,2.5)*lined*.75*in0); if(t<4.5&&surf<2.5)a*=1.-.20*smoothstep(K.x-.9,K.x,abs(L.y))*inside*in0;
  float fine=1.-smoothstep(.04,.16,aa); if(fine>0.&&t<4.5&&surf<.5){ float cell=floor(way/37.),hx=(fract(way/37.)-.5)*37.,hy=L.y-(hash(vec2(cell,K.w))-.5)*K.x*1.1; float mh=length(vec2(hx,hy)); vec3 iron=vec3(.24,.235,.23)*(1.+.35*step(.5,fract((hx+hy)*7.))); a=mix(a,mix(iron,vec3(.20),smoothstep(.30,.33,mh)),(1.-smoothstep(.37,.37+aa,mh))*fine*step(8.,in0*9.)); float gx=(fract(way/23.)-.5)*23.,gy=K.x-.32-abs(L.y); float gr=step(abs(gx),.36)*step(abs(gy),.19); a=mix(a,vec3(.13)+.12*step(.5,fract(gx*9.)),gr*fine);
   float cr=abs(noise(P.xy*.55+3.)-.5)+.6*abs(noise(P.xy*1.7)-.5); a*=1.-.30*fine*(1.-smoothstep(.0,.022,cr))*step(.45,noise(P.xy*.07)); } }
 float ao=1.-clamp(high(P.xy)*.030,0.,.5); vec3 c=shade(a,vec3(0.,0.,1.),P,ao);
 if(uNight>0.&&t<4.5){ float w=(K.z+x)/(t<2.5?28.:36.); float pool=exp(-pow(abs(fract(w)-.5)*(t<2.5?28.:36.)/10.,2.)); pool=mix(.42,pool,smoothstep(3.,17.,min(K.z+x,K.w-K.z-x))); float far=smoothstep(1.,4.,aa); c+=uNight*a*mix(vec3(1.05,.66,.30)*(.25+.95*pool),vec3(1.05,.66,.30)*.85,far)*(t<2.5?1.15:.8); }
 o=vec4(fog(c,P),e); }`
  /* ------------------------------------------------ zebra crossings: e, n, direction of the street, half its width */
  const V_ZEBRA = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 t; out vec2 L; out vec3 P; flat out float Wd; void main(){ vec2 a=t.xy*.2; float an=t.z*1e-4; Wd=t.w*.01-.25; L=(q*2.-1.)*vec2(1.7,Wd); P=vec3(a+vec2(cos(an),sin(an))*L.x+vec2(-sin(an),cos(an))*L.y,0.); gl_Position=distance(uEye,P)>2400.?vec4(2.,2.,2.,1.):lay(P); }`
  const F_ZEBRA = HEAD + LIGHT + `in vec2 L; in vec3 P; flat in float Wd; out vec4 o; void main(){ float aa=fwidth(L.y),f=fract(L.y/.95+.25),k=smoothstep(.0,aa,f*.95)*(1.-smoothstep(.48,.48+aa,f*.95)); k=mix(k,.5,smoothstep(.3,.9,aa)); float worn=.62+.3*noise(P.xy*2.6); vec3 c=shade(vec3(.84,.83,.79),vec3(0.,0.,1.),P,1.-clamp(high(P.xy)*.030,0.,.5)); o=vec4(fog(c+uNight*vec3(.30,.20,.10),P),k*worn*(1.-smoothstep(.7,2.,aa))); }`
  /* ------------------------------------------------ flyovers: roadway, parapets, walls, pillars */
  const V_DECK = HEAD + `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 k; out vec3 P; out vec3 N; out vec2 L; flat out float K,W; void main(){ P=p; N=n; K=k.x; L=k.yz; W=k.w; gl_Position=put(P); }`
  const F_DECK = HEAD + LIGHT + `in vec3 P; in vec3 N; in vec2 L; flat in float K,W; out vec4 o; void main(){ vec3 n=normalize(N),a; float aa=fwidth(L.x)+.002,n1=1.-smoothstep(.10,.42,aa); if(K<19.5){ float t=mod(K-1.,8.),one=floor((K-1.)/8.); a=t<.5?vec3(.31,.32,.34):t<2.5?vec3(.335,.34,.355):vec3(.40,.40,.405); a*=1.+n1*.22*(noise(P.xy*2.1)-.5)+.22*(noise(P.xy*.11)-.5); float x=abs(L.x),line=1.-smoothstep(.08,.08+aa,abs(x-(W-.4))); a=mix(a,vec3(.86),line*n1*.8); if(t<3.5||W>3.)a=mix(a,vec3(.86,.85,.80),step(.5,fract(L.y/7.))*(1.-smoothstep(.09,.09+aa,x-.03))*n1); n=normalize(mix(vec3(0.,0.,1.),n,.5)); }
 else if(K<20.5)a=vec3(.42,.415,.40); else if(K<21.5){ float j=smoothstep(.0,.05,abs(fract(L.y/6.)-.5)*2.-.02); a=vec3(.70,.685,.65)*(.90+.10*noise(P.xy*.6+P.z))*(1.-.25*(1.-j)); } else if(K<22.5)a=vec3(.76,.75,.72); else a=vec3(.66,.65,.62); vec3 c=shade(a,n,P,1.-clamp(high(P.xy)*.02,0.,.4)); c+=uNight*a*vec3(1.05,.66,.30)*(K<19.5?.5:.22); o=vec4(fog(c,P),1.); }`
  /* ------------------------------------------------ trees: pictures of ten trees, each seen from three heights (bake/trees.py), on cards that face you. The light
     is worked out here, leaf by leaf */
  const V_TREE = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 t; uniform float uFlat,uMore; out vec2 Q; out vec3 P; flat out vec3 R,U,F,M; flat out vec4 S; flat out vec3 T;
void main(){ float k=t.w; float kind=t.z<3.?9.:k<.10?6.:k<.17?0.:k<.24?1.:k<.42?2.:k<.60?3.:k<.76?4.:k<.90?5.:k<.96?7.:8.; float H=t.z*(kind>8.5?.95:kind<1.5?1.35:kind>5.5&&kind<6.5?1.45:kind>7.5?1.25:kind>6.5?.95:1.12)*max(uMore,1.), side=H*(kind>8.5?1.607:1.075)*.5;
 vec3 c=vec3(t.xy,H*.5); vec3 cl=vec3(t.xy,H*.5); vec3 f=uFlat>.5?-uSun:normalize(cl-uEye); R=normalize(cross(f,vec3(0.,0.,1.)+vec3(1e-4,0.,0.))); U=cross(R,f); F=f; Q=q*2.-1.; M=c; P=c+(R*Q.x+U*Q.y)*side; float p=degrees(asin(clamp(-f.z,0.,1.))); T=vec3(kind,clamp((p-10.)/32.,0.,1.)+clamp((p-42.)/36.,0.,1.),fract(k*91.7)<.5?-1.:1.); S=vec4(k,side,distance(cl,uEye),fract(k*37.3+t.x*.013)); gl_Position=put(P); }`
  const TREE = `uniform sampler2D uTreeA,uTreeB; vec2 leafAt(vec2 q,vec3 T,float row){ return vec2((T.x+.5+T.z*q.x*.488)*.1,(row+.5-q.y*.488)/3.); }
vec4 leaves(sampler2D m,vec2 q,vec3 T){ float a=floor(min(T.y,1.999)),f=smoothstep(.35,.65,T.y-a); vec4 x=texture(m,leafAt(q,T,a)); return f<.01?x:mix(x,texture(m,leafAt(q,T,a+1.)),f); }
`
  const F_TREE = HEAD + LIGHT + TREE + `in vec2 Q; in vec3 P; flat in vec3 R,U,F,M; flat in vec4 S; flat in vec3 T; out vec4 o;
void main(){ vec4 b=leaves(uTreeB,Q,T); float px=fwidth(Q.x)*128.; if(b.b<.5/(1.+.22*clamp(px-1.,0.,4.)))discard; vec3 c=leaves(uTreeA,Q,T).rgb; vec2 d=(b.rg-.502)*2.; d.x*=T.z; vec3 n=normalize(R*d.x+U*d.y-F*sqrt(max(.04,1.-dot(d,d)))); n=normalize(mix(n,normalize(R*Q.x*.9+U*Q.y*.9-F*.55),.42)); float h=S.w; bool leafy=c.g>c.r*1.02; float grey=dot(c,vec3(.3,.59,.11));
 if(leafy){ c*=mix(vec3(.90,1.,.96),vec3(1.10,1.02,.84),h); if(T.x>1.5&&T.x<5.5&&h>.955)c=grey*vec3(1.75,.92,.40); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.80); }
 c=c*(leafy?1.22:1.05)+.010; float under=smoothstep(-1.,-.2,Q.y); float dn=dot(n,uSun),s=smoothstep(-.10,.75,dn)*uSunny*shadow(M+n*S.y*.75,n); vec3 v=c*(uShade*(.94+.30*n.z)*mix(.72,1.,under)+uLight*s*.80); if(leafy)v+=c*uLight*.10*uSunny*pow(max(dot(F,uSun),0.),2.)*vec3(1.1,1.15,.6); v+=uNight*c*vec3(.34,.24,.12); o=vec4(fog(v,P),1.); }`
  const V_CLOUD = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 t; out vec2 Q; out vec3 P; flat out vec3 R,U,F; flat out float A; void main(){ vec3 c=t.xyz; c.x=mod(c.x+uTime*5.+16000.,32000.)-16000.; vec3 f=normalize(c-uEye); R=normalize(cross(f,vec3(1e-4,0.,1.))); U=cross(R,f); F=f; Q=q*2.-1.; P=c+(R*Q.x+U*Q.y)*t.w; float d=distance(c,uEye); A=smoothstep(t.w*.9,t.w*2.4,d)*smoothstep(-.30,-.04,f.z); gl_Position=uVP*vec4(P,1.); }`
  const F_CLOUD = HEAD + LIGHT + `in vec2 Q; in vec3 P; flat in vec3 R,U,F; flat in float A; uniform float uClouds; out vec4 o; void main(){ float l=dot(Q,Q); if(l>1.)discard; vec3 n=normalize(R*Q.x+U*Q.y-F*sqrt(1.-l)); float g=noise(Q*2.1+F.xy*37.)*.6+noise(Q*5.3+F.yz*53.)*.4; n=normalize(n+(g-.5)*.7*U); float d=dot(n,normalize(uSun+vec3(0.,0.,.35))); vec3 c=mix(mix(uShade*1.18,uHaze,.45),min(uLight*1.02,vec3(1.)),smoothstep(-.45,.75,d)); c=mix(c,vec3(.14,.17,.32),uNight*.9); float a=(1.-smoothstep(.10,.80,l+.75*(g-.42)))*(1.-smoothstep(.8,1.,l))*A*uClouds*.96; o=vec4(mix(c,uHaze,.30+.45*(1.-exp(-length(P-uEye)*.00009))),a); }`
  /* ------------------------------------------------ hills and sky */
  const V_SKY = `#version 300 es
layout(location=0) in vec2 q; out vec2 Q; void main(){ Q=q*2.-1.; gl_Position=vec4(Q,1.,1.); }`
  const F_SKY = HEAD + LIGHT + `in vec2 Q; uniform vec3 uX,uY,uZ,uMoon; uniform float uShow; out vec4 o; void main(){ vec3 v=normalize(uZ+uX*Q.x+uY*Q.y); float h=max(v.z,0.); vec3 c=mix(uHaze,uSky,1.-exp(-h*5.)); float s=dot(v,uSun); vec3 warm=mix(vec3(.86,.85,.80),vec3(1.,.62,.30),uLow); c=mix(c,warm,(.55*pow(max(s,0.),90.)+.30*uLow*pow(max(s,0.),6.)*exp(-h*4.))*(1.-uNight)); c=mix(c,vec3(1.,.985,.92),smoothstep(.99935,.99955,s)*step(-.03,uSun.z)*step(-.004,v.z));
 if(uNight>.05){ vec2 g=vec2(atan(v.x,v.y)*70.,v.z*90.); vec2 i=floor(g); float r=hash(i); vec2 f=fract(g)-.5-.3*vec2(hash(i+3.)-.5,hash(i+7.)-.5); float st=smoothstep(.16*r,.0,length(f))*step(.86,r)*(.6+.4*sin(uTime*1.7+r*50.)); c+=st*uNight*smoothstep(.02,.25,h); float m=dot(v,uMoon); float disc=smoothstep(.99955,.99968,m)*(1.-.0*smoothstep(.0,1.,m)); vec3 off=normalize(uMoon+vec3(.010,.004,.007)); disc*=1.-smoothstep(.99955,.99968,dot(v,off)); c=mix(c,vec3(1.,.96,.84),disc*uNight); c+=vec3(.5,.55,.8)*.10*pow(max(m,0.),60.)*uNight; } o=vec4(c,1.); }`
  /* ------------------------------------------------ things that move: cars, buses, the plane */
  const V_CAR = HEAD + `layout(location=0) in vec4 p; layout(location=1) in vec3 n; layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 r; uniform float uHull,uAlone; uniform vec3 uLivery[112]; out vec3 P,N,C; flat out float K; flat out int S;
void main(){ float bank=uAlone>.5?r.y:0.; S=uAlone>.5?0:int(r.y+.5); float ca=cos(a.w),sa=sin(a.w); vec3 f=vec3(ca,sa,0.),s=vec3(sa,-ca,0.),u=vec3(0.,0.,1.); float cp=cos(r.x),sp=sin(r.x),cr=cos(bank),sr=sin(bank); vec3 f2=f*cp+u*sp,u2=u*cp-f*sp,s2=s*cr-u2*sr,u3=u2*cr+s*sr; K=p.w; vec3 q=p.xyz; vec3 m=n; if(K>16.5&&K<18.5&&(S&1)==1)q.x+=(K<17.5?1.:-1.)*sin(uTime*6.5+a.x*3.)*.34*(1.-q.z/.86); if(K>8.5&&K<9.5){ float w=uTime*34.; q.yz=vec2(q.y*cos(w)-q.z*sin(w),q.y*sin(w)+q.z*cos(w)); } q+=n*uHull; q*=b.w; P=a.xyz+f2*q.x+s2*q.y+u3*q.z; N=f2*m.x+s2*m.y+u3*m.z; C=b.rgb; if(K>9.5&&K<13.5){ C=uLivery[(S>>3)*4+int(K-9.5)]; K=0.; } gl_Position=put(P); }`
  const F_CAR = HEAD + LIGHT + `in vec3 P,N,C; flat in float K; flat in int S; uniform float uHull,uAlone,uParked; out vec4 o; void main(){ if(uHull>0.){ o=vec4(mix(vec3(.12,.07,.12),vec3(.02,.03,.08),uNight),1.); return; } vec3 n=normalize(N); vec3 a=K<.5?C:K<1.5?vec3(.13,.17,.21):K<2.5?vec3(.09,.09,.10):K<3.5?vec3(1.,.95,.8):K<4.5?vec3(.90,.15,.12):K<5.5?vec3(.98,.97,.94):K<6.5?vec3(.20,.26,.31):K<7.5?vec3(1.,.76,.22):K<9.5?vec3(.16,.16,.18):K<15.5?vec3(.86,.46,.12):K<16.5?vec3(.80,.60,.47):vec3(.17,.19,.25); float glow=0.; if(K>3.5&&K<4.5&&uParked<.5){ glow=(S&1)==1?1.:0.; a=mix(vec3(.55,.09,.08),vec3(1.,.16,.10),glow); } if(K>13.5&&K<15.5&&uParked<.5&&(S&(K<14.5?2:4))!=0&&fract(uTime*1.4)<.55){ glow=1.; a=vec3(1.,.62,.10); }
 float d=dot(n,uSun); float s=smoothstep(.0,.12,d)*uSunny*(uAlone>.5?1.:shadow(P+n*.6,n)); vec3 c=a*mix(uShade*(.82+.22*n.z),uLight*(1.+.10*smoothstep(.75,.8,d)),s); if(K<1.5||K>5.5&&K<6.5)c+=.35*pow(max(dot(reflect(normalize(P-uEye),n),uSun),0.),22.)*uSunny; vec3 g=K>2.5&&K<3.5?vec3(1.2,1.1,.8):K>3.5&&K<4.5?vec3(1.1,.12,.08):K>5.5&&K<6.5?vec3(1.,.82,.5):vec3(0.); g*=1.-uParked; c+=a*glow*1.1; if(K>6.5&&K<7.5)c=mix(c,vec3(1.,.72,.20),.7); c+=uNight*(g+a*vec3(.26,.20,.16)); o=vec4(uAlone>.5?c:fog(c,P),1.); }`
  const V_SPOT = HEAD + `layout(location=0) in vec2 q; layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 r; out vec2 Q; out vec3 P; void main(){ Q=q*2.-1.; vec2 f=vec2(cos(a.w),sin(a.w)),s=vec2(f.y,-f.x); float L=r.z*b.w,W=r.w*b.w; vec2 p=uNight>.5?f*(L*.5+(Q.x+1.)*L*1.7)+s*Q.y*W*2.1:f*Q.x*L*.60+s*Q.y*W*.78; P=vec3(a.xy+p,a.z+.05); gl_Position=put(P); gl_Position.z-=.00002*gl_Position.w; }`
  const F_SPOT = HEAD + `in vec2 Q; in vec3 P; out vec4 o; void main(){ if(uNight>.5){ float t=(Q.x+1.)*.5; float b=smoothstep(0.,.1,t)*pow(1.-t,1.3)*(1.-smoothstep(.2+.5*t,.45+.55*t,abs(Q.y))); o=vec4(vec3(1.,.88,.6)*b*.42*uNight,0.); } else { vec2 q=abs(Q); float s=(1.-smoothstep(.6,1.,q.x))*(1.-smoothstep(.5,1.,q.y)); o=vec4(0.,0.,.02*s,s*.34); } }`
  /* ------------------------------------------------ what the visitor changed, and how the streets react */
  const V_FLOW = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 ab; layout(location=2) in vec4 k; uniform sampler2D uState; uniform float uBig,uGhost; out vec2 L; out float way; flat out vec4 T; flat out float w,len; out vec3 P;
void main(){ int i=int(k.y+.5); T=texelFetch(uState,ivec2(i%256,i/256),0); vec2 d=ab.zw-ab.xy; len=max(length(d),.001); d/=len; float D=distance(uEye,vec3(ab.xy,0.)); float hard=max(T.b,abs(T.g-.5)*2.); if(T.b<.02&&uBig<.02||T.a<.02&&T.b<.02){ gl_Position=vec4(2.,2.,2.,1.); return; } w=k.x+1.; float least=D*uScreen.y*(1.2+3.2*hard); w=max(w,least); float g=D*uScreen.y*1.5; L=vec2(mix(-w-g,len+w+g,q.x),(q.y*2.-1.)*(w+g)); way=k.z+L.x; P=vec3(ab.xy+d*L.x+vec2(-d.y,d.x)*L.y,.4+mix(floor(k.w/1000.),mod(k.w,1000.),q.x)*.05); gl_Position=put(P); gl_Position.z-=(uGhost>.5?0.:.0006)*gl_Position.w; }`
  // state: r how full, g change (0.5 = none), b 1 closed, .8 wider, .6 new, .4 chosen, a how much is known
  const F_FLOW = HEAD + LIGHT + `in vec2 L; in float way; flat in vec4 T; flat in float w,len; in vec3 P; uniform float uBig,uGhost,uMode; out vec4 o;
void main(){ float x=clamp(L.x,0.,len),d=length(vec2(L.x-x,L.y)),aa=max(fwidth(L.y),.001),e=1.-smoothstep(w-aa,w+aa*.5,d); if(e<.01)discard; vec3 c; float a; float px=aa;
 if(T.b>.9){ float s=step(.5,fract((way+L.y)/max(6.,px*14.))); c=mix(vec3(.88,.10,.13),vec3(1.),s*step(d,w*.72)); a=1.; }
 else if(T.b>.7){ c=mix(vec3(.10,.55,.95),vec3(1.),step(.5,fract(way/max(8.,px*18.)))*step(d,w*.3)); a=.95; }
 else if(T.b>.5){ c=mix(vec3(.10,.55,.95),vec3(1.),step(d,w*.35)); a=1.; }
 else if(T.b>.30&&T.b<.36){ c=mix(vec3(.07,.40,.92),vec3(1.),step(w*.62,d)); a=1.; } // a chosen route
 else { float g=(T.g-.5)*2.,f=T.r; if(uMode>.5){ float m=clamp(abs(g)*1.35,0.,1.); if(m<.03&&T.b<.1)discard; c=g>0.?mix(vec3(1.,.72,.20),vec3(.90,.08,.12),m):mix(vec3(.45,.86,.75),vec3(.02,.60,.52),m); a=smoothstep(.02,.14,m)*.95; }
  else { c=f<.45?mix(vec3(.30,.74,.50),vec3(.98,.80,.25),f/.45):mix(vec3(.98,.80,.25),vec3(.86,.08,.13),min((f-.45)/.45,1.)); a=.92*T.a; }
  c+=.20*step(.62,fract((way-uTime*(14.-9.*f)*max(1.,px))/max(16.,px*30.)))*step(d,w*.5); a*=uBig; if(T.b>.3){ c=mix(c,vec3(1.),.35+.25*sin(uTime*6.)); a=max(a,.9); } }
 if(uGhost>.5)a*=.30; o=vec4(c*a*e,a*e); }`
  const V_DEPTH = { wall: V_WALL, roof: V_ROOF, mark: V_MARK, box: V_BOX, tree: V_TREE, rim: V_RIM, balc: V_BALC, deck: V_DECK }
  const F_NONE = `#version 300 es
precision mediump float; void main(){}`
  const F_TREESHADOW = `#version 300 es
precision mediump float; in vec2 Q; flat in vec3 T; ` + TREE + `void main(){ if(leaves(uTreeB,Q,T).b<.42)discard; }`
  const F_HIGH = `#version 300 es
precision highp float; in vec3 P; out vec4 o; void main(){ o=vec4(P.z/60.); }`
  const F_BLUR = `#version 300 es
precision highp float; in vec2 Q; uniform sampler2D uT; uniform vec2 uD; out vec4 o; void main(){ vec2 q=Q*.5+.5; vec4 s=vec4(0.); float w=0.; for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/16.); s+=k*texture(uT,q+uD*float(i)); w+=k; } o=s/w; }`

  /* ------------------------------------------------ matrices */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o }
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l) }

  class Toy {
    constructor(canvas) {
      this.canvas = canvas
      this.small = MT.small
      this.gl = canvas.getContext('webgl2', { antialias: !MT.small || devicePixelRatio < 1.5, alpha: true, premultipliedAlpha: true, powerPreference: MT.small ? 'default' : 'high-performance', stencil: true })
      if (!this.gl) throw Error('webgl')
      // Graphics built into the processor begin with a calmer picture. If there is time to spare it gets sharper by itself
      { const g = this.gl, x = g.getExtension('WEBGL_debug_renderer_info'), name = String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); this.card = name; this.weak = /Intel|Radeon\(TM\) Graphics|Vega \d+ Graphics|SwiftShader|Microsoft Basic/i.test(name) && !/Arc/i.test(name) }
      this.ease = clamp(+(MT.store.get('ease22') ?? (this.weak && !window.HOLD ? 2 : 0)), 0, 4)
      this.programs = {}; this.time = 0; this.towers = []; this.flowShow = 0; this.flowMode = 0; this.far = 0
      this.movers = { car: { n: 0 }, bus: { n: 0 }, person: { n: 0 }, plane: { n: 0 }, ring: { n: 0 } }
      this.fov = MT.small ? 52 : 46
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.() })
    }
    program(name, v, f) {
      const { gl } = this
      if (this.programs[name]) return this.programs[name]
      const sh = (k, s) => { const q = gl.createShader(k); gl.shaderSource(q, s); gl.compileShader(q); return q }
      const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, v), b = sh(gl.FRAGMENT_SHADER, f)
      gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p)
      return (this.programs[name] = { p, a, b, u: null, name })
    }
    use(name) {
      const { gl } = this, q = this.programs[name]
      if (!q.u) {
        if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw Error(name + ': ' + (gl.getShaderInfoLog(q.a) || '') + (gl.getShaderInfoLog(q.b) || '') + gl.getProgramInfoLog(q.p))
        q.u = {}
        for (let i = 0, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(q.p, i).name; q.u[a] = gl.getUniformLocation(q.p, a) }
      }
      gl.useProgram(q.p)
      if (!q.set) { q.set = 1; if (q.u.uNz) gl.uniform1i(q.u.uNz, 9); if (q.u.uFb) gl.uniform1i(q.u.uFb, 10) }
      return q.u
    }
    buffer(data, usage) { const { gl } = this, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW); return b }
    // parts: [place, buffer, count, type, normalised, stride, offset, divisor, whole number]
    array(parts) { const { gl } = this, v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [i, b, n, t, norm, stride, off, div, whole] of parts) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); whole ? gl.vertexAttribIPointer(i, n, t, stride, off) : gl.vertexAttribPointer(i, n, t, !!norm, stride, off); if (div) gl.vertexAttribDivisor(i, div) } gl.bindVertexArray(null); return v }
    texture(w, h, inner, format, type, filter, data = null) { const { gl } = this, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t }

    load(town, D) {
      const { gl } = this, F = gl.FLOAT, S = gl.SHORT, US = gl.UNSIGNED_SHORT, UB = gl.UNSIGNED_BYTE, B = gl.BYTE
      this.grain()
      this.town = town
      const P = (n, v, f) => this.program(n, v, f)
      P('sky', V_SKY, F_SKY); P('base', V_BASE, F_BASE); P('land', V_LAND, F_LAND); P('road', V_ROAD, F_ROAD); P('deck', V_DECK, F_DECK); P('wall', V_WALL, F_WALL); P('roof', V_ROOF, F_ROOF); P('mark', V_MARK, F_MARK); P('box', V_BOX, F_BOX); P('tree', V_TREE, F_TREE); P('zebra', V_ZEBRA, F_ZEBRA); if (town.kerbs?.length) for (const [k, [v, f]] of Object.entries(MT.roadShaders(HEAD, LIGHT))) P(k, v, f); P('folk', V_FOLK, F_BOX); P('glow', V_GLOW, F_GLOW); P('folkspot', V_FOLKSPOT, F_FOLKSPOT); P('rim', V_RIM, F_FACE); P('balc', V_BALC, F_BALC); P('cloud', V_CLOUD, F_CLOUD); P('car', V_CAR, F_CAR); P('spot', V_SPOT, F_SPOT); P('flow', V_FLOW, F_FLOW)
      for (const k in V_DEPTH) P('d_' + k, V_DEPTH[k], k === 'tree' ? F_TREESHADOW : F_NONE)
      P('high', V_ROOF, F_HIGH); P('highmark', V_MARK, F_HIGH); P('blur', V_SKY, F_BLUR)
      const quad = (this.quad = this.buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]))), q = [0, quad, 2, F]
      const wb = this.buffer(town.walls), rb = this.buffer(town.roof)
      // The start of a square inside a list is set by moving the pointers, because WebGL has no "first instance"
      this.wallsAt = (b) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, F, false, 0, 0); for (const i of [1, 2, 3]) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1) } gl.bindVertexArray(null); return { v, b } }
      this.pointWalls = (first) => { const o = first * 16; gl.vertexAttribPointer(1, 4, S, false, 16, o); gl.vertexAttribIPointer(2, 2, US, 16, o + 8); gl.vertexAttribPointer(3, 4, UB, true, 16, o + 12) }
      this.wall = this.wallsAt(wb)
      const roofVao = (b) => this.array([[0, b, 4, S, 0, 16, 0], [1, b, 4, UB, 1, 16, 8], [2, b, 3, B, 1, 16, 12]])
      this.roof = roofVao(rb); this.roofVao = roofVao
      this.mark = this.array([[0, this.buffer(D.lmP), 4, S, 0, 0, 0], [1, this.buffer(D.lmC), 4, UB, 1, 0, 0], [2, this.buffer(D.lmN), 3, B, 1, 4, 0]]); this.markN = D.lmP.length / 4
      const cube = [], face = (a, b, c, d, n) => { for (const p of [a, b, c, a, c, d]) cube.push(...p, ...n) }, k = 0.5
      face([-k, -k, 0], [k, -k, 0], [k, -k, 1], [-k, -k, 1], [0, -1, 0]); face([k, k, 0], [-k, k, 0], [-k, k, 1], [k, k, 1], [0, 1, 0]); face([k, -k, 0], [k, k, 0], [k, k, 1], [k, -k, 1], [1, 0, 0]); face([-k, k, 0], [-k, -k, 0], [-k, -k, 1], [-k, k, 1], [-1, 0, 0]); face([-k, -k, 1], [k, -k, 1], [k, k, 1], [-k, k, 1], [0, 0, 1])
      this.cube = this.buffer(new Float32Array(cube)); this.boxB = this.buffer(town.boxes)
      this.boxV = this.array([[0, this.cube, 3, F, 0, 24, 0], [1, this.cube, 3, F, 0, 24, 12], [2, this.boxB, 4, F, 0, 32, 0, 1], [3, this.boxB, 4, F, 0, 32, 16, 1]])
      if (town.glow?.length) { this.glowN = town.glow.length / 3; this.glowV = this.array([[0, quad, 2, F], [1, this.buffer(town.glow), 3, F, 0, 12, 0, 1]]) }
      if (town.folk?.length) { // legs, body, head
        const v = [], block = (x, y, z0, z1, a, b, k) => { for (let i = 0; i < cube.length; i += 6) v.push(x + cube[i] * a, y + cube[i + 1] * b, z0 + cube[i + 2] * (z1 - z0), k, cube[i + 3], cube[i + 4], cube[i + 5]) }
        block(0, 0.10, 0, 0.86, 0.17, 0.16, 0); block(0, -0.10, 0, 0.86, 0.17, 0.16, 1); block(0, 0, 0.82, 1.46, 0.24, 0.46, 2); block(0, 0, 1.48, 1.76, 0.21, 0.20, 3)
        const g = this.buffer(new Float32Array(v)), b = (this.folkB = this.buffer(town.folk)); this.folkK = v.length / 7; this.folkV = this.array([[0, g, 4, F, 0, 28, 0], [1, g, 3, F, 0, 28, 16], [2, b, 4, F, 0, 24, 0, 1], [3, b, 2, F, 0, 24, 16, 1]]); this.folkS = this.array([[0, quad, 2, F], [2, b, 4, F, 0, 24, 0, 1], [3, b, 2, F, 0, 24, 16, 1]]) }
      if (town.kerbs?.length) { this.roads3 = new MT.Roads(this, town, D); this.lotB = this.buffer(town.lotBoxes); this.lotC = this.buffer(town.lotCars) }
      this.rimB = this.buffer(town.rims); this.balcB = this.buffer(town.balc); this.parkB = this.buffer(town.parked)
      this.rimAt = (o) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.rimB); gl.vertexAttribPointer(1, 4, S, false, 20, o); gl.vertexAttribPointer(2, 1, US, false, 20, o + 8); gl.vertexAttribPointer(3, 4, B, false, 20, o + 12); gl.vertexAttribPointer(4, 4, UB, true, 20, o + 16) }
      this.rimV = this.array([[1, this.rimB, 4, S, 0, 20, 0, 1], [2, this.rimB, 1, US, 0, 20, 8, 1], [3, this.rimB, 4, B, 0, 20, 12, 1], [4, this.rimB, 4, UB, 1, 20, 16, 1]])
      { const v = [], f = (...p) => { for (const i of [0, 1, 2, 0, 2, 3]) v.push(...p[i]) }, x = 0.5; f([-x, 1, 0], [x, 1, 0], [x, 1, 1], [-x, 1, 1]); f([-x, 0, 0], [-x, 1, 0], [-x, 1, 1], [-x, 0, 1]); f([x, 1, 0], [x, 0, 0], [x, 0, 1], [x, 1, 1]); f([-x, 0, 0.13], [x, 0, 0.13], [x, 1, 0.13], [-x, 1, 0.13]); f([-x, 0, 0], [x, 0, 0], [x, 1, 0], [-x, 1, 0]); const b = this.balcB; this.balcAt = (o) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(1, 2, F, false, 16, o); gl.vertexAttribPointer(2, 1, US, false, 16, o + 8); gl.vertexAttribPointer(3, 1, S, false, 16, o + 10); gl.vertexAttribPointer(4, 4, UB, false, 16, o + 12) }; this.balcV = this.array([[0, this.buffer(new Float32Array(v)), 3, F], [1, b, 2, F, 0, 16, 0, 1], [2, b, 1, US, 0, 16, 8, 1], [3, b, 1, S, 0, 16, 10, 1], [4, b, 4, UB, 0, 16, 12, 1]]) }
      { const z = Int16Array.from({ length: 0 }), all = window.EXTRA ? new Int16Array(Uint8Array.from(atob(window.EXTRA), (c) => c.charCodeAt(0)).buffer) : z, raw = MT.deckAt ? all.filter((v, i) => { const o = i - (i % 4); return !(MT.deckAt(all[o] / 5, all[o + 1] / 5) > 0.2) }) : all; this.zebraN = raw.length / 4; this.zebraV = this.array([[0, quad, 2, F], [1, this.buffer(raw), 4, S, 0, 8, 0, 1]]) }
      this.ground3()
      const long = [0, this.buffer(new Float32Array(Array.from({ length: 14 }, (_, i) => [(i >> 1) / 6, i & 1]).flat())), 2, F] // a street bends with the land, so it has more than four corners
      this.landV = this.array([[0, this.buffer(town.ground), 3, F]]); this.landN = town.ground.length / 3
      if (town.corners?.length) { this.cornerV = this.array([[0, this.buffer(town.corners), 3, F]]); this.cornerN = town.corners.length / 3 }
      if (town.deck?.length) { const b = this.buffer(town.deck); this.deckV = this.array([[0, b, 3, F, 0, 40, 0], [1, b, 3, F, 0, 40, 12], [2, b, 4, F, 0, 40, 24]]); this.deckN = town.deck.length / 10 }
      // Streets by class, the small ones first. Only pieces longer than 45 m get more than four corners
      const cap = (d) => { const n = d.length / 8, g = new Map(); for (let k = 0; k < n; k++) { const o = k * 8, y = d[o + 5], c = (y >> 3) & 4 ? 9 : y & 7, l = Math.hypot(d[o + 2] - d[o], d[o + 3] - d[o + 1]) > 45 ? 1 : 0, key = c * 2 + l, a = g.get(key); a ? a.push(k) : g.set(key, [k]) } const out = new Float32Array(d.length), runs = []; let at = 0; for (const key of [...g.keys()].sort((a, b) => (b >> 1) - (a >> 1) || a - b)) { const a = g.get(key); runs.push([key & 1, at, a.length]); for (const k of a) out.set(d.subarray(k * 8, k * 8 + 8), at++ * 8) } const b = this.buffer(out), v = [q, long].map((c) => this.array([c, [1, b, 4, F, 0, 32, 0, 1], [2, b, 4, F, 0, 32, 16, 1]])); return { b, v, runs, n } }; this.capOf = cap
      this.streets = cap(town.seg); this.rivers = cap(town.flow)
      this.treeB = this.buffer(town.trees); this.treeV = this.array([q, [1, this.treeB, 4, F, 0, 16, 0, 1]])
      this.hills(); this.sky(); this.shapes()
      // Streets of the traffic network, for the colours of change
      const ln = D.linkXY.length / 2, segs = []; this.linkMid = []
      { let at = 0; for (let i = 0; i < D.linkN.length; i++) { let e = 0, n = 0, way = 0, px, py; const L = D.linkL[i], w = ((L & 15) + (L >> 4)) * 1.65 + 0.4; for (let j = 0; j < D.linkN[i]; j++, at++) { e += D.linkXY[at]; n += D.linkXY[ln + at]; const x = e / 5, y = n / 5; if (j) { const l = Math.hypot(x - px, y - py) || 1, m = MT.deckAt ? Math.ceil(l / 14) : 1, ux = (x - px) / l, uy = (y - py) / l, z = (t) => (MT.deckAt ? MT.deckAt(px + ux * t, py + uy * t, ux, uy) : 0); let up = false; for (let q = 0; q <= m; q++) if (z((l * q) / m) > 0.05) up = true; if (!up) segs.push(px, py, x, y, w, i, way, 0); else for (let q = 0; q < m; q++) { const a = (l * q) / m, b = (l * (q + 1)) / m; segs.push(px + ux * a, py + uy * a, px + ux * b, py + uy * b, w, i, way + a, Math.round(z(a) * 20) * 1000 + Math.round(z(b) * 20)) } way += l } px = x; py = y } } }
      this.links = D.linkN.length; this.linkSeg = segs; this.extra = []
      this.flowB = this.buffer(new Float32Array(segs)); this.flowV = this.array([long, [1, this.flowB, 4, F, 0, 32, 0, 1], [2, this.flowB, 4, F, 0, 32, 16, 1]]); this.flowN = segs.length / 8
      this.state = new Uint8Array(256 * 64 * 4); this.stateT = this.texture(256, 64, gl.RGBA8, gl.RGBA, UB, gl.NEAREST, this.state)
      this.targets()
      this.resize()
      this.ready = true
      // The graphics card has it now
      for (const k of ['walls', 'roof', 'boxes', 'rims', 'balc', 'parked', 'seg', 'flow', 'ground', 'trees', 'folk', 'glow', 'kerbs', 'lotCars', 'lotBoxes', 'plates', 'marks', 'deck', 'corners']) town[k] = null
    }
    // Programs are linked by the driver in the background. Asking too early would block the page
    linked() { const { gl } = this, x = gl.getExtension('KHR_parallel_shader_compile'); return !x || Object.values(this.programs).every((p) => gl.getProgramParameter(p.p, x.COMPLETION_STATUS_KHR)) }

    targets() {
      const { gl } = this
      const depth = (n) => { const t = this.texture(n, n, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); return { t, f, n } }
      this.m0 = depth(this.small ? 1024 : 4096); this.m1 = this.small ? this.m0 : depth(3072)
      // How high the city is around every point: gives soft shade in narrow streets and courtyards
      const W = this.small ? 512 : 1024, H = this.small ? 448 : 896, make = () => { const t = this.texture(W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f } }
      this.hA = make(); this.hB = make(); this.hSize = [W, H]
      this.measure()
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    }
    measure() {
      const { gl } = this, [W, H] = this.hSize, top = new Float32Array([1 / 6400, 0, 0, 0, 0, 1 / 5600, 0, 0, 0, 0, -1 / 400, 0, 0, 0, 0, 1])
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.disable(gl.DEPTH_TEST)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.hA.f); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX)
      let u = this.use('high'); gl.uniformMatrix4fv(u.uVP, false, top); gl.bindVertexArray(this.roof); gl.drawArrays(gl.TRIANGLES, 0, this.town.roofN)
      if (this.towerN) { gl.bindVertexArray(this.towerRoof); gl.drawArrays(gl.TRIANGLES, 0, this.towerRoofN) }
      u = this.use('highmark'); gl.uniformMatrix4fv(u.uVP, false, top); gl.bindVertexArray(this.mark); gl.drawArrays(gl.TRIANGLES, 0, this.markN)
      gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND)
      u = this.use('blur'); gl.uniform1i(u.uT, 0); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(this.skyV)
      for (const [a, b, d] of [[this.hA, this.hB, [1 / W, 0]], [this.hB, this.hA, [0, 1 / H]]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform2f(u.uD, ...d); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    }
    // Hills around the map. Their shape is a drawing: Dajti stands in the east, as it does
    // The land as a mesh: every 50 m around the city, every 250 m behind it
    ground3() {
      const { gl } = this, V = [], I = [], K = MT.RISE, h = (e, n) => MT.land(e, n) * K, add = (e, n, s, z = h(e, n)) => { V.push(e, n, z, ...unit([(h(e - s, n) - h(e + s, n)) / (2 * s), (h(e, n - s) - h(e, n + s)) / (2 * s), 1])); return V.length / 6 - 1 }
      const quads = (n, id, keep) => { for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) if (keep(i, j)) { const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1); (i + j) & 1 ? I.push(a, b, c, a, c, d) : I.push(a, b, d, b, c, d) } }
      const A = 291, a0 = V.length / 6; for (let j = 0; j < A; j++) for (let i = 0; i < A; i++) { const e = (i - 145) * 50, n = (j - 145) * 50, edge = i === 0 || j === 0 || i === A - 1 || j === A - 1; let z; if (edge) { const x = i === 0 || i === A - 1, t = (x ? n : e) / 250, q = Math.floor(t), g = (k) => (x ? h(e, k * 250) : h(k * 250, n)); z = mix(g(q), g(q + 1), t - q) } add(e, n, 50, z) } quads(A, (i, j) => a0 + j * A + i, () => true)
      const B = 225, b0 = V.length / 6; for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) add((i - 112) * 250, (j - 112) * 250, 250); quads(B, (i, j) => b0 + j * B + i, (i, j) => !(i >= 83 && i < 141 && j >= 83 && j < 141))
      const b = this.buffer(new Float32Array(V)); this.baseV = this.array([[0, b, 3, gl.FLOAT, 0, 24, 0], [1, b, 3, gl.FLOAT, 0, 24, 12]]); gl.bindVertexArray(this.baseV); const x = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW); gl.bindVertexArray(null); this.baseN = I.length
      const L = MT.fine, s = new Uint8Array(L.n * L.n * 2); for (let j = 0, k = 0; j < L.n; j++) for (let i = 0; i < L.n; i++, k += 2) { const v = (x, y) => L.a[clamp(y, 0, L.n - 1) * L.n + clamp(x, 0, L.n - 1)]; s[k] = clamp(127.5 + ((v(i + 1, j) - v(i - 1, j)) / 50) * K * 127.5, 0, 255); s[k + 1] = clamp(127.5 + ((v(i, j + 1) - v(i, j - 1)) / 50) * K * 127.5, 0, 255) }
      this.landT = this.texture(L.n, L.n, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST, L.a); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); this.slopeT = this.texture(L.n, L.n, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, gl.LINEAR, s); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
    }
    hills() {
      const { gl } = this
      const cl = []; let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
      for (let i = 0; i < 46; i++) { const x = (rnd() - 0.5) * 32000, y = (rnd() - 0.5) * 26000, z = 1150 + rnd() * 900, k = 0.7 + rnd() * 1.1, n = 9 + Math.floor(rnd() * 7); for (let j = 0; j < n; j++) { const t = j / (n - 1) - 0.5; cl.push(x + t * 900 * k, y + (rnd() - 0.5) * 240 * k, z + (1 - 4 * t * t) * 80 * k * rnd() + rnd() * 30, (70 + 110 * (1 - 4 * t * t) + rnd() * 60) * k) } }
      this.clouds = cl; this.cloudB = this.buffer(new Float32Array(cl), gl.DYNAMIC_DRAW); this.cloudV = this.array([[0, this.quad, 2, gl.FLOAT], [1, this.cloudB, 4, gl.FLOAT, 0, 16, 0, 1]])
    }
    sky() { this.skyV = this.array([[0, this.quad, 2, this.gl.FLOAT]]) }

    /* ---- toys: a car, a bus and a plane ---- */
    shapes() {
      const { gl } = this, out = {}
      const maker = () => { const v = []
        const quad = (a, b, c, d, k) => { const n = unit(cross(b.map((q, i) => q - a[i]), d.map((q, i) => q - a[i]))); for (const p of [a, b, c, a, c, d]) v.push(...p, k, ...n) }
        // A block with a smaller top: x forward, y right, z up
        const block = (x0, x1, y, z0, z1, k, tx0 = 0, tx1 = 0, ty = 0, kt = k) => { const a = [x0, -y, z0], b = [x1, -y, z0], c = [x1, y, z0], d = [x0, y, z0], e = [x0 + tx0, -y + ty, z1], f = [x1 - tx1, -y + ty, z1], g = [x1 - tx1, y - ty, z1], h = [x0 + tx0, y - ty, z1]; quad(a, b, f, e, k); quad(c, d, h, g, k); quad(b, c, g, f, k); quad(d, a, e, h, k); quad(e, f, g, h, kt) }
        const at = (x0, x1, y0, y1, z0, z1, k) => { const a = [x0, y0, z0], b = [x1, y0, z0], c = [x1, y1, z0], d = [x0, y1, z0], e = [x0, y0, z1], f = [x1, y0, z1], g = [x1, y1, z1], h = [x0, y1, z1]; quad(a, b, f, e, k); quad(c, d, h, g, k); quad(b, c, g, f, k); quad(d, a, e, h, k); quad(e, f, g, h, k); quad(d, c, b, a, k) }
        return { v, quad, block, at } }
      { // a car: sill, body with a falling bonnet, glass house with pillars and a roof, bumpers, lamps, plates, mirrors, round wheels
        const m = maker(); for (const s of [-1, 1]) { m.at(1.98, 2.11, s * 0.885 - 0.045, s * 0.885 + 0.045, 0.56, 0.71, s < 0 ? 14 : 15); m.at(-2.13, -2.03, s * 0.9 - 0.045, s * 0.9 + 0.045, 0.66, 0.88, s < 0 ? 14 : 15) }
        const hull = (pts, y, ty, k, kt) => { for (let i = 1; i < pts.length; i++) { const [x0, a0, b0] = pts[i - 1], [x1, a1, b1] = pts[i]; m.quad([x0, -y, a0], [x1, -y, a1], [x1, -y + ty, b1], [x0, -y + ty, b0], k); m.quad([x1, y, a1], [x0, y, a0], [x0, y - ty, b0], [x1, y - ty, b1], k); m.quad([x0, -y + ty, b0], [x1, -y + ty, b1], [x1, y - ty, b1], [x0, y - ty, b0], kt) } }
        hull([[-2.12, 0.34, 0.96], [-1.45, 0.3, 1.0], [0.95, 0.3, 0.98], [1.75, 0.3, 0.86], [2.1, 0.36, 0.74]], 0.92, 0.07, 0, 0)
        m.quad([2.1, -0.92, 0.36], [2.1, 0.92, 0.36], [2.1, 0.85, 0.74], [2.1, -0.85, 0.74], 0); m.quad([-2.12, 0.92, 0.34], [-2.12, -0.92, 0.34], [-2.12, -0.85, 0.96], [-2.12, 0.85, 0.96], 0)
        const G = [[-1.72, 0.99], [-1.12, 1.45], [0.28, 1.46], [1.05, 0.97]], y = 0.84, t = 0.64 // glass: rear, roof line, windscreen
        for (const s of [-1, 1]) { const q = (a, b, c, d, k) => (s < 0 ? m.quad(a, b, c, d, k) : m.quad(b, a, d, c, k)); q([-1.72, s * y, 0.98], [1.05, s * y, 0.97], [0.28, s * t, 1.46], [-1.12, s * t, 1.45], 1); for (const [a, b] of [[-0.42, -0.34], [-1.28, -1.16]]) q([a, s * (y + 0.012), 0.98], [b, s * (y + 0.012), 0.98], [b + 0.04, s * (t + 0.012), 1.45], [a + 0.04, s * (t + 0.012), 1.45], 0) }
        m.quad([1.05, -y, 0.97], [1.05, y, 0.97], [0.28, t, 1.46], [0.28, -t, 1.46], 1); m.quad([-1.72, y, 0.98], [-1.72, -y, 0.98], [-1.12, -t, 1.45], [-1.12, t, 1.45], 1); m.quad([-1.12, -t, 1.45], [0.28, -t, 1.46], [0.28, t, 1.46], [-1.12, t, 1.45], 0)
        m.at(2.06, 2.2, -0.86, 0.86, 0.3, 0.5, 8); m.at(-2.22, -2.08, -0.86, 0.86, 0.32, 0.54, 8)
        for (const s of [-1, 1]) { m.at(2.02, 2.13, s * 0.64 - 0.2, s * 0.64 + 0.2, 0.56, 0.71, 3); m.at(-2.15, -2.05, s * 0.68 - 0.17, s * 0.68 + 0.17, 0.66, 0.88, 4); m.at(0.62, 0.8, s * 0.99 - 0.09, s * 0.99 + 0.09, 0.98, 1.1, 0)
          for (const x of [-1.32, 1.3]) { const N = 8, o = s * 0.94, c = (i, r) => [x + Math.cos((i * 2 * Math.PI) / N) * r, 0, 0.33 + Math.sin((i * 2 * Math.PI) / N) * r], Y = (p, v) => [p[0], v, p[2]]; for (let i = 0; i < N; i++) { const a = c(i, 0.33), b = c(i + 1, 0.33), e = c(i, 0.19), f = c(i + 1, 0.19), h = [x, 0, 0.33]; s > 0 ? (m.quad(Y(b, o), Y(a, o), Y(e, o), Y(f, o), 2), i % 2 || m.quad(Y(c(i + 2, 0.19), o + 0.005), Y(f, o + 0.005), Y(e, o + 0.005), Y(h, o + 0.005), 5)) : (m.quad(Y(a, o), Y(b, o), Y(f, o), Y(e, o), 2), i % 2 || m.quad(Y(e, o - 0.005), Y(f, o - 0.005), Y(c(i + 2, 0.19), o - 0.005), Y(h, o - 0.005), 5)); if (Math.sin(((i + 0.5) * 2 * Math.PI) / N) < 0.4) m.quad(Y(a, o - s * 0.2), Y(b, o - s * 0.2), Y(b, o), Y(a, o), 2) } } }
        m.quad([2.205, -0.26, 0.36], [2.205, 0.26, 0.36], [2.205, 0.26, 0.47], [2.205, -0.26, 0.47], 5); m.quad([-2.225, 0.26, 0.38], [-2.225, -0.26, 0.38], [-2.225, -0.26, 0.49], [-2.225, 0.26, 0.49], 5); out.car = m.v }
      { // a city bus: skirt, body, dark glass all round, line sign, three doors on the right, cooling box, lamps, mirrors
        const m = maker(), a = m.at; m.block(-6, 6, 1.3, 0.3, 0.72, 11); m.block(-6, 6, 1.31, 0.72, 1.3, 10); m.block(-5.98, 5.98, 1.285, 1.3, 2.5, 6); m.block(-6, 6, 1.31, 2.5, 2.8, 12, 0, 0, 0, 13); m.block(-5.9, 5.8, 1.22, 2.8, 2.95, 13, 0.1, 0.2, 0.1)
        a(-3.2, 0.2, -0.75, 0.75, 2.95, 3.22, 13); a(1.8, 2.7, -0.4, 0.4, 2.95, 3.06, 13); for (let x = -4.7; x < 5.2; x += 1.65) for (const s of [-1, 1]) a(x - 0.06, x + 0.06, s * 1.295 - 0.02, s * 1.295 + 0.02, 1.3, 2.5, 8)
        a(5.98, 6.04, -1.24, 1.24, 1.0, 2.46, 6); a(6.0, 6.06, -0.95, 0.95, 2.48, 2.78, 7); a(-6.05, -5.99, -1.0, 1.0, 1.35, 2.4, 6); a(-6.04, -5.98, -0.35, 0.35, 2.5, 2.74, 7); for (const x of [4.35, 0.05, -3.9]) { a(x, x + 1.25, 1.29, 1.335, 0.38, 2.44, 6); a(x + 0.6, x + 0.65, 1.3, 1.345, 0.38, 2.44, 8) }
        for (const s of [-1, 1]) { a(5.96, 6.08, s * 0.98 - 0.2, s * 0.98 + 0.2, 0.55, 0.78, 3); a(-6.07, -5.97, s * 1.08 - 0.13, s * 1.08 + 0.13, 0.75, 1.1, 4); a(5.9, 6.07, s * 1.24 - 0.07, s * 1.24 + 0.07, 0.55, 0.78, s < 0 ? 14 : 15); a(-6.07, -5.95, s * 1.1 - 0.12, s * 1.1 + 0.12, 1.12, 1.26, s < 0 ? 14 : 15); a(6.05, 6.3, s * 1.42 - 0.1, s * 1.42 + 0.1, 1.75, 2.3, 8); for (const x of [-3.4, 2.75]) { a(x - 0.52, x + 0.52, s * 1.2 - 0.14, s * 1.2 + 0.14, 0.02, 0.98, 2); a(x - 0.22, x + 0.22, s * 1.345 - 0.01, s * 1.345 + 0.01, 0.3, 0.74, 5) } } out.bus = m.v }
      { const m = maker(), a = m.at; a(-0.09, 0.09, -0.19, -0.02, 0, 0.86, 17); a(-0.09, 0.09, 0.02, 0.19, 0, 0.86, 18); m.block(-0.13, 0.13, 0.24, 0.82, 1.46, 0, 0.02, 0.02, 0.04); a(-0.06, 0.06, -0.3, -0.23, 0.86, 1.42, 0); a(-0.06, 0.06, 0.23, 0.3, 0.86, 1.42, 0); a(-0.1, 0.11, -0.1, 0.1, 1.5, 1.74, 16); a(-0.12, 0.07, -0.11, 0.11, 1.66, 1.78, 8); out.person = m.v }
      out.plane = this.planeShape(maker)
      { const m = maker(), N = 40, r = 26, t = 1.7; const P = (a, b) => { const c = r + Math.cos(b) * t; return [Math.sin(b) * t, Math.cos(a) * c, Math.sin(a) * c] }; for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) { const a = (i * 2 * Math.PI) / N, b = ((i + 1) * 2 * Math.PI) / N, c = (j * Math.PI) / 3, d = ((j + 1) * Math.PI) / 3; m.quad(P(a, d), P(b, d), P(b, c), P(a, c), Math.floor(i / 2.5) % 2 ? 5 : 0) } out.ring = m.v }
      for (const [k, max, l, w] of [['car', 2600, 4.4, 2], ['bus', 320, 12, 2.7], ['person', 200, 0.5, 0.6], ['plane', 1, 9, 9], ['ring', 24, 1, 1]]) {
        const b = this.buffer(new Float32Array(out[k])), i = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, i); gl.bufferData(gl.ARRAY_BUFFER, max * 48, gl.DYNAMIC_DRAW)
        const F = gl.FLOAT, inst = [[2, i, 4, F, 0, 48, 0, 1], [3, i, 4, F, 0, 48, 16, 1], [4, i, 4, F, 0, 48, 32, 1]]
        this.movers[k] = { n: 0, max, l, w, i, data: new Float32Array(max * 12), v: this.array([[0, b, 4, F, 0, 28, 0], [1, b, 3, F, 0, 28, 16], ...inst]), s: this.array([[0, this.quad, 2, F], ...inst]), k: out[k].length / 7 }
      }
    }
    planeShape(maker) {
      const m = maker(), v = m.v, N = 14
      // A round body: rings along x with height and width
      const body = [[-5.2, 0.12, 0.10, 0.95], [-4.6, 0.32, 0.26, 0.85], [-2.6, 0.72, 0.62, 0.45], [-0.6, 1.02, 0.92, 0.18], [1.2, 1.12, 1.0, 0.1], [2.7, 1.08, 0.98, 0.06], [3.35, 0.9, 0.84, 0.05], [3.5, 0.5, 0.48, 0.05]]
      const P = ([x, h, w, z], a) => [x, Math.cos(a) * w, z + Math.sin(a) * h], smooth = (rings, kind) => { for (let i = 1; i < rings.length; i++) for (let j = 0; j < N; j++) { const a = (j * 2 * Math.PI) / N, b = ((j + 1) * 2 * Math.PI) / N, A = rings[i - 1], B = rings[i], sl = (B[1] - A[1]) / (B[0] - A[0]), n = (t) => unit([-sl, Math.cos(t), Math.sin(t)]), k = kind(i, (a + b) / 2); const q = [[P(A, a), a], [P(B, a), a], [P(B, b), b], [P(A, b), b]]; for (const o of [0, 2, 1, 0, 3, 2]) v.push(...q[o][0], k, ...n(q[o][1])) } }
      smooth(body, (i, a) => (i === 7 ? 2 : Math.sin(a) < -0.25 ? 5 : i === 6 ? 5 : 0))
      smooth([[-1.9, 0.05, 0.05, 1.0], [-1.5, 0.55, 0.5, 1.0], [-0.6, 0.88, 0.66, 0.98], [0.3, 0.78, 0.62, 0.95], [1.05, 0.05, 0.05, 0.95]], (i) => 1)
      smooth([[3.4, 0.42, 0.42, 0.05], [3.9, 0.26, 0.26, 0.05], [4.2, 0.03, 0.03, 0.05]], () => 7)
      // Wings with thickness and rounded ends
      const wing = (x, c, span, z, up, t, tips) => { for (const s of [-1, 1]) { const st = [0, 0.55, 0.85, 0.97, 1], w = [1, 0.96, 0.86, 0.62, 0.28]; for (let i = 1; i < st.length; i++) { const G = (k) => { const y = s * st[k] * span, h = z + up * st[k], q = c * w[k], x0 = x - q * 0.55, x1 = x + q * 0.45; return [[x0, y, h], [x + q * 0.12, y, h + t * w[k]], [x1, y, h], [x + q * 0.12, y, h - t * 0.5 * w[k]]] }, a = G(i - 1), b = G(i), k = tips && i > 2 ? 5 : 0; for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; s > 0 ? m.quad(a[f], b[f], b[e], a[e], k) : m.quad(a[e], b[e], b[f], a[f], k) } } } }
      wing(0.9, 2.3, 5.6, -0.42, 0.55, 0.26, true); wing(-4.5, 1.25, 2.1, 0.95, 0.1, 0.12, false)
      // Fin
      for (const s of [-1, 1]) { const y = s * 0.09, a = [-5.3, 0, 0.9], b = [-3.3, y, 0.9], c = [-4.6, y, 2.75], d = [-5.5, 0, 2.75]; s > 0 ? m.quad(b, a, d, c, 0) : m.quad(a, b, c, d, 0) }
      m.at(-5.52, -4.62, -0.07, 0.07, 2.45, 2.8, 5)
      // Wheels and propeller
      for (const s of [-1, 1]) { m.at(1.35, 1.6, s * 1.3 - 0.09, s * 1.3 + 0.09, -1.3, -0.35, 5); m.at(1.0, 1.95, s * 1.3 - 0.17, s * 1.3 + 0.17, -1.75, -0.95, 2) }
      for (const a of [0, 2.094, 4.189]) { const c = Math.cos(a), s = Math.sin(a), Q = (r, w, x) => [x, c * r - s * w, 0 + s * r + c * w]; m.quad(Q(0.1, -0.16, 3.72), Q(1.75, -0.2, 3.78), Q(1.75, 0.16, 3.72), Q(0.1, 0.12, 3.76), 9); m.quad(Q(0.1, 0.12, 3.76), Q(1.75, 0.16, 3.72), Q(1.75, -0.2, 3.78), Q(0.1, -0.16, 3.72), 9) }
      return v
    }
    // list: [east, north, up, direction, colour, size, climb, bank]
    put(kind, list) {
      const k = this.movers[kind], n = Math.min(k.max || 0, list.length), d = k.data
      if (!d) return
      for (let i = 0, j = 0; i < n; i++, j += 12) { const v = list[i], c = v[4]; d[j] = v[0]; d[j + 1] = v[1]; d[j + 2] = v[2]; d[j + 3] = v[3]; d[j + 4] = c[0]; d[j + 5] = c[1]; d[j + 6] = c[2]; d[j + 7] = v[5] || 1; d[j + 8] = v[6] || 0; d[j + 9] = v[7] || 0; d[j + 10] = k.l; d[j + 11] = k.w }
      k.n = n
      if (n) { const { gl } = this; gl.bindBuffer(gl.ARRAY_BUFFER, k.i); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.subarray(0, n * 12)) }
    }
    // Towers the visitor builds: [{ e, n, w, d, a, h, c }]
    setTowers(list) {
      const { gl } = this, n = list.length, w = new DataView(new ArrayBuffer(Math.max(1, n) * 64)), r = new DataView(new ArrayBuffer(Math.max(1, n) * 96))
      list.forEach((t, i) => {
        const p = MT.towerRing(t).map(([e, m]) => [Math.round(e * 5), Math.round(m * 5)]), H = Math.round(t.h * 10), c = t.c || [248, 240, 230]
        p.forEach((a, j) => { const b = p[(j + 1) % 4], o = i * 64 + j * 16; w.setInt16(o, a[0], true); w.setInt16(o + 2, a[1], true); w.setInt16(o + 4, b[0], true); w.setInt16(o + 6, b[1], true); w.setUint16(o + 8, H, true); w.setUint16(o + 10, (i * 4096 + 160) & 0xfff0, true); c.forEach((v, q) => w.setUint8(o + 12 + q, v)); w.setUint8(o + 15, 3) })
        ;[0, 1, 2, 0, 2, 3].forEach((j, q) => { const o = i * 96 + q * 16; r.setInt16(o, p[j][0], true); r.setInt16(o + 2, p[j][1], true); r.setInt16(o + 4, H, true); [228, 226, 220, 0].forEach((v, k) => r.setUint8(o + 8 + k, v)); r.setInt8(o + 14, 127) })
      })
      this.towerWall ||= this.wallsAt(gl.createBuffer()); gl.bindBuffer(gl.ARRAY_BUFFER, this.towerWall.b); gl.bufferData(gl.ARRAY_BUFFER, w.buffer, gl.DYNAMIC_DRAW)
      if (!this.towerRoof) { this.towerRoofB = this.buffer(r.buffer, gl.DYNAMIC_DRAW); this.towerRoof = this.roofVao(this.towerRoofB) } else { gl.bindBuffer(gl.ARRAY_BUFFER, this.towerRoofB); gl.bufferData(gl.ARRAY_BUFFER, r.buffer, gl.DYNAMIC_DRAW) }
      this.towers = list; this.towerN = n * 4; this.towerRoofN = n * 6
      this.stale = true
    }
    // New streets join the list after the real ones. list: [[e0, n0, e1, n1]]
    setLinks(list) {
      const { gl } = this, all = this.linkSeg.slice(), add = []
      list.forEach(([a, b, c, d], i) => { const l = Math.hypot(c - a, d - b), m = Math.ceil(l / 60); for (let q = 0; q < m; q++) { const x = (t) => [a + ((c - a) * t) / m, b + ((d - b) * t) / m]; all.push(...x(q), ...x(q + 1), 4.2, this.links + i, (l * q) / m, 0); add.push(...x(q), ...x(q + 1), 3.7, 258, (l * q) / m, l) } })
      gl.bindBuffer(gl.ARRAY_BUFFER, this.flowB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all), gl.DYNAMIC_DRAW); this.flowN = all.length / 8
      this.newRoads = this.capOf(new Float32Array(add))
    }
    // Two small pictures of noise that repeat: random dots, and soft clouds of four sizes. Cheaper than working them out for every point
    grain() {
      const { gl } = this, N = 256, M = 512; let seed = 20261226; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
      const dots = Uint8Array.from({ length: N * N }, () => rnd() * 255.99), soft = new Uint8Array(M * M), sum = new Float32Array(M * M)
      for (const [k, w] of [[1, 0.5], [2, 0.25], [4, 0.15], [8, 0.1]]) { const c = 64 * k, g = Float32Array.from({ length: c * c }, rnd), s = c / M; for (let y = 0; y < M; y++) { const v = y * s, j = v | 0, b = (v - j) ** 2 * (3 - 2 * (v - j)), r0 = j * c, r1 = ((j + 1) % c) * c; for (let x = 0; x < M; x++) { const u = x * s, i = u | 0, a = (u - i) ** 2 * (3 - 2 * (u - i)), n = (i + 1) % c; sum[y * M + x] += w * ((g[r0 + i] * (1 - a) + g[r0 + n] * a) * (1 - b) + (g[r1 + i] * (1 - a) + g[r1 + n] * a) * b) } } }
      for (let i = 0; i < sum.length; i++) soft[i] = Math.round(sum[i] * 255)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); for (const [unit, n, d] of [[9, N, dots], [10, M, soft]]) { gl.activeTexture(gl.TEXTURE0 + unit); this.texture(n, n, gl.R8, gl.RED, gl.UNSIGNED_BYTE, gl.LINEAR, d); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT) } gl.activeTexture(gl.TEXTURE0)
    }
    // The two sheets of trees go to the graphics card once
    async forest(list) {
      const { gl } = this, get = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}).then(() => ok(i)) : ok(i)); i.onerror = no; i.src = u }), pics = await Promise.all(list.map(get)), x = gl.getExtension('EXT_texture_filter_anisotropic')
      pics.forEach((p, k) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE6 + k * 2); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, p); gl.generateMipmap(gl.TEXTURE_2D); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAX_LEVEL, 5]]) gl.texParameteri(gl.TEXTURE_2D, a, b); if (x && !k) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 2) }); gl.activeTexture(gl.TEXTURE0); this.stale = true
    }
    // map: how good every place is, 0 to 1. seen: where houses stand
    setHeat(map, seen, W, H) {
      const { gl } = this, d = new Uint8Array(W * H * 2); for (let i = 0; i < W * H; i++) { d[i * 2] = map[i] * 255; d[i * 2 + 1] = seen[i] ? 255 : 0 }
      gl.activeTexture(gl.TEXTURE7); if (!this.heatT) { this.heatT = this.texture(W, H, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, gl.LINEAR, null) } gl.bindTexture(gl.TEXTURE_2D, this.heatT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RG, gl.UNSIGNED_BYTE, d); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.activeTexture(gl.TEXTURE0)
    }
    showState() { const { gl } = this; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.stateT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 64, gl.RGBA, gl.UNSIGNED_BYTE, this.state) }

    /* ---- light of the hour ---- */
    setTime(minutes, day) {
      const s = MT.sunAt(minutes, day), up = s.up
      this.sunUp = up
      this.night = step(3.2, -4.8, up); this.low = step(22, 2, up) * (1 - step(-3, -9, up)); this.sunny = step(-0.6, 3.5, up)
      const v = MT.sunVector({ up: Math.max(up, 5.5), az: s.az })
      this.sunReal = MT.sunVector(s)
      // At night the moon gives the light, from the other side
      this.moon = unit([-0.45, 0.62, 0.62])
      this.sun = v
      const A = this.low, C = this.night, golden = step(9, 0, up) * (1 - step(-2, -8, up))
      this.light = mixv(mixv([1.58, 1.51, 1.37], [1.74, 1.42, 1.04], A), [1.95, 1.30, 0.82], golden)
      this.shadeC = mixv(mixv(mixv([0.67, 0.70, 0.745], [0.68, 0.675, 0.705], A), [0.71, 0.645, 0.66], golden), [0.335, 0.385, 0.525], C)
      this.haze = mixv(mixv(mixv([0.80, 0.87, 0.92], [0.92, 0.85, 0.76], A * 0.8), [0.93, 0.70, 0.55], golden), [0.125, 0.155, 0.265], C)
      this.skyC = mixv(mixv(mixv([0.31, 0.56, 0.84], [0.42, 0.60, 0.80], A), [0.40, 0.47, 0.66], golden), [0.022, 0.035, 0.10], C)
      // Clouds take the sun away and give a soft grey light instead
      const k = this.cover || 0; if (k) { const d = 1 - C; this.sunny *= 1 - 0.86 * k; this.shadeC = mixv(this.shadeC, [1.03, 1.04, 1.06], k * 0.9 * d); this.haze = mixv(this.haze, [0.80, 0.825, 0.845], k * 0.85 * d); this.skyC = mixv(this.skyC, [0.60, 0.65, 0.70], k * 0.85 * d); this.low *= 1 - k * 0.8 }
      this.stale1 = true
      if (!this.old || Math.abs(this.old - minutes) > 0.4) { this.stale = true; this.old = minutes }
    }

    resize() {
      const c = this.canvas, dpr = Math.min(devicePixelRatio || 1, 2), most = [3.4e6, 2.3e6, 1.6e6, 1.1e6, 0.75e6][this.ease] * (this.small ? 0.25 : 1), w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight, k = Math.min(dpr, Math.sqrt(most / (w * h)))
      const W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k))
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H }
      this.w = w; this.h = h
    }
    /* ---- the camera: eye, heading, pitch, roll in degrees ---- */
    look(eye, h, p, roll, d) {
      const H = h * R, Q = p * R, f = [Math.sin(H) * Math.cos(Q), Math.cos(H) * Math.cos(Q), Math.sin(Q)], r0 = [Math.cos(H), -Math.sin(H), 0], t0 = cross(r0, f), c = Math.cos(roll * R), s = Math.sin(roll * R)
      const r = r0.map((v, i) => v * c - t0[i] * s), t = t0.map((v, i) => v * c + r0[i] * s), k = Math.tan((this.fov * R) / 2) / Math.max(this.w, this.h), a = k * this.w, b = k * this.h
      const near = clamp(eye[2] * 0.06, 0.8, 60), far = 60000, A = (far + near) / (far - near), B = (-2 * far * near) / (far - near)
      const mid = Math.min(d || 0, 4000), hill = MT.land(eye[0] + f[0] * mid, eye[1] + f[1] * mid) * MT.RISE; this.eye = eye; this.eyeL = [eye[0], eye[1], Math.max(2, eye[2] - hill)]; this.axes = { f, r, t }; this.kx = a; this.ky = b; this.dist = d
      const row = (v, m) => [v[0] / m, v[1] / m, v[2] / m, -dot(v, eye) / m], X = row(r, a), Y = row(t, b), Z = row(f, 1)
      this.vp = new Float32Array([X[0], Y[0], Z[0] * A, Z[0], X[1], Y[1], Z[1] * A, Z[1], X[2], Y[2], Z[2] * A, Z[2], X[3], Y[3], Z[3] * A + B, Z[3]])
      const n = [[f[0], f[1], f[2], -dot(f, eye) - near]]
      for (const [ax, m] of [[r, a], [t, b]]) for (const g of [1, -1]) { const q = [0, 1, 2].map((i) => f[i] * m + g * ax[i]), l = Math.hypot(...q); n.push([q[0] / l, q[1] / l, q[2] / l, -dot(q, eye) / l]) }
      this.planes = n
    }
    // A point of the city on the screen: [x, y, distance] or null
    see(e, n, u) { u += MT.ground(e, n); const d = [e - this.eye[0], n - this.eye[1], u - this.eye[2]], { f, r, t } = this.axes, z = dot(d, f); return z < 1 ? null : [this.w / 2 * (1 + dot(d, r) / z / this.kx), this.h / 2 * (1 - dot(d, t) / z / this.ky), z] }
    ray(x, y) { const { f, r, t } = this.axes, a = ((x / this.w) * 2 - 1) * this.kx, b = (1 - (y / this.h) * 2) * this.ky; return unit([0, 1, 2].map((i) => f[i] + r[i] * a + t[i] * b)) }
    inView(q, planes) { if (planes === this.planes) { if (q.lo === undefined) this.levels(q); for (const [a, b, c, d] of planes) if (a * (a > 0 ? q.e1 : q.e0) + b * (b > 0 ? q.n1 : q.n0) + c * (c > 0 ? q.hi + q.h : q.lo) + d < 0) return false; return true } for (const [a, b, c, d] of planes) if (a * (a > 0 ? q.e1 : q.e0) + b * (b > 0 ? q.n1 : q.n0) + c * (c > 0 ? q.h : 0) + d < 0) return false; return true }

    common(u, sampler) {
      const { gl } = this
      if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, this.vp)
      if (u.uEye) gl.uniform3fv(u.uEye, this.eyeL)
      if (u.uSun) gl.uniform3fv(u.uSun, this.night > 0.6 ? this.moon : this.sun)
      for (const [k, v] of [['uLight', this.light], ['uShade', this.shadeC], ['uHaze', this.haze], ['uSky', this.skyC]]) if (u[k]) gl.uniform3fv(u[k], v)
      for (const [k, v] of [['uNight', this.night], ['uLow', this.low], ['uTime', this.time], ['uFog', this.fog], ['uSunny', this.sunny], ['uShadowOn', this.ease < 4 && this.sunny > 0.02 ? 1 : 0], ['uTexel0', 1 / this.m0.n], ['uTexel1', 1 / this.m1.n], ['uSoft', Math.max(1.2 / this.m0.n, 0.22 / (this.m0.half || 400))], ['uDetail', 1], ['uHeatOn', this.heatShow || 0]]) if (u[k]) gl.uniform1f(u[k], v)
      if (u.uScreen) gl.uniform2f(u.uScreen, 0, (this.ky * 2) / this.canvas.height)
      if (u.uS0) { gl.uniformMatrix4fv(u.uS0, false, this.m0.vp); gl.uniform4f(u.uNear, 0, 0, 0, this.m0.push) }
      if (u.uS1) gl.uniformMatrix4fv(u.uS1, false, this.m1.vp)
      if (u.uRise) gl.uniform1f(u.uRise, MT.RISE); if (u.uEyeT) gl.uniform3fv(u.uEyeT, this.eye); if (u.uLandT) gl.uniform1i(u.uLandT, 4); if (u.uSlope) gl.uniform1i(u.uSlope, 5); if (u.uHeat) gl.uniform1i(u.uHeat, 7); if (u.uTreeA) gl.uniform1i(u.uTreeA, 6); if (u.uTreeB) gl.uniform1i(u.uTreeB, 8)
      if (u.uM0) gl.uniform1i(u.uM0, 1); if (u.uM1) gl.uniform1i(u.uM1, 2); if (u.uHigh) gl.uniform1i(u.uHigh, 3)
      return u
    }
    /* ---- shadows: one sharp picture around the view, one of the whole city. Drawn again only when something changed ---- */
    shadows() {
      const { gl } = this
      if (this.ease > 3 || this.sunny < 0.02) { for (const m of [this.m0, this.m1]) if (!m.vp) { m.vp = new Float32Array(16); m.push = 1 } return }
      const S = this.sun, r = unit(cross([0, 0, 1], S)), t = cross(S, r), make = (m, c, half) => { const px = (half * 2) / m.n, a = Math.round(dot(r, c) / px) * px, b = Math.round(dot(t, c) / px) * px, z = dot(S, c), deep = half * 1.6 + 900; m.vp = new Float32Array([r[0] / half, t[0] / half, -S[0] / deep, 0, r[1] / half, t[1] / half, -S[1] / deep, 0, r[2] / half, t[2] / half, -S[2] / deep, 0, -a / half, -b / half, z / deep, 1]); m.push = px * 1.6; const P = (v, k) => [v[0], v[1], v[2], -k]; m.planes = [P(r, a - half), P(r.map((v) => -v), -a - half), P(t, b - half), P(t.map((v) => -v), -b - half)] }
      const { f } = this.axes, d = this.dist, flat = Math.hypot(f[0], f[1]) || 1, ahead = Math.min(d, 2600), half = clamp(d * 1.05, this.small ? 420 : 260, this.small ? 1700 : 3600), c = [this.eye[0] + f[0] * ahead * 1.05, this.eye[1] + f[1] * ahead * 1.05, 0]
      const o = this.m0, moved = !o.c || (!this.small || !this.busy || Math.hypot(o.c[0] - c[0], o.c[1] - c[1]) > half * 0.6) && (Math.hypot(o.c[0] - c[0], o.c[1] - c[1]) > half * 0.22 || half > o.half * 1.12 || half < o.half * 0.62)
      const draw = (m) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, m.n, m.n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3)
        const far = m === this.m1, set = (n) => { const u = this.use(n); gl.uniformMatrix4fv(u.uVP, false, m.vp); if (u.uSun) gl.uniform3fv(u.uSun, S); if (u.uFlat) gl.uniform1f(u.uFlat, 1); if (u.uTreeB) gl.uniform1i(u.uTreeB, 8); return u }
        this.city(set, 'd_', (q) => (this.inView(q, m.planes) ? (far ? 0.75 : 1) : 0), far)
        gl.disable(gl.POLYGON_OFFSET_FILL)
      }
      if (this.stale) this.stale = false, o.c = null, (this.far1 = true)
      if (!this.small && this.far1 && (!this.dragging || (this.tick = (this.tick || 0) + 1) % 5 === 0 || !this.m1.vp)) { this.far1 = false; make(this.m1, [0, 0, 0], 6900); draw(this.m1) }
      if (!o.c || moved) { o.c = c; o.half = half; make(o, c, half); draw(o) }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    }
    // Everything solid. share(square) says how much of a square is wanted: 0 none, 1 all
    city(set, pre, share, far) {
      const { gl, town } = this, seen = []
      for (const q of town.tiles) { const s = share(q); if (s > 0) seen.push([q, s]) }
      const main = pre === ''; if (main) seen.sort((a, b) => a[0].near - b[0].near)
      let u = set(pre + 'wall')
      if (main && u['uPaint[0]']) gl.uniform3fv(u['uPaint[0]'], this.paints ||= new Float32Array('b0523f d39a45 4f8a7c 5f85ab c0788a 7d6e98 f2eee4 c7794a 4a5d7c 6f9468'.split(' ').flatMap((h) => hex('#' + h))))
      gl.enable(gl.CULL_FACE); gl.cullFace(main ? gl.BACK : gl.FRONT)
      gl.bindVertexArray(this.wall.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.wall.b)
      for (const [q, s] of seen) { this.pointWalls(q.w); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(q.wn * s)) }
      if (this.towerN) { gl.bindVertexArray(this.towerWall.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.towerWall.b); this.pointWalls(0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.towerN) }
      gl.disable(gl.CULL_FACE)
      set(pre + 'roof'); gl.bindVertexArray(this.roof)
      for (const [q, s] of seen) gl.drawArrays(gl.TRIANGLES, q.r, s >= 1 ? q.rn : Math.floor((q.rn * Math.min(1, s * 1.15)) / 3) * 3)
      if (this.towerN) { gl.bindVertexArray(this.towerRoof); gl.drawArrays(gl.TRIANGLES, 0, this.towerRoofN) }
      if (this.deckN) { set(pre + 'deck'); gl.bindVertexArray(this.deckV); gl.drawArrays(gl.TRIANGLES, 0, this.deckN) }
      set(pre + 'mark'); gl.bindVertexArray(this.mark); gl.drawArrays(gl.TRIANGLES, 0, this.markN)
      if (!far) { set(pre + 'box'); gl.bindVertexArray(this.boxV); for (const [q, s] of seen) if (q.bn && (!main || q.near < 2200) && s >= 1) { gl.bindBuffer(gl.ARRAY_BUFFER, this.boxB); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, q.b * 32); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, q.b * 32 + 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, q.bn) } }
      // Small things only where they can be seen: roof edges, balconies, parked cars
      const less = [1, 0.8, 0.6, 0.4, 0.25][this.ease] * (this.small ? 0.5 : 1), near = (d) => (q) => (main ? q.near < d * less : far ? false : this.away(q) < Math.min(d, 900) * less)
      if (!far) {
        set(pre + 'rim'); gl.bindVertexArray(this.rimV); for (const [q] of seen) if (q.mn && near(1900)(q)) { this.rimAt(q.m * 20); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, q.mn) }
        set(pre + 'balc'); gl.bindVertexArray(this.balcV); for (const [q] of seen) if (q.cn && near(1000)(q)) { this.balcAt(q.c * 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, q.cn) }
        set(pre + 'box'); gl.bindVertexArray(this.boxV); gl.bindBuffer(gl.ARRAY_BUFFER, this.parkB); for (const q of town.parks) { if (!share(q)) continue; if (main) q.near = this.away(q); if (near(1000)(q)) { gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, q.b * 32); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, q.b * 32 + 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, q.bn) } }
      }
      if (!far && this.lotB) {
        const close = this.dist < 700 ? 330 * less : 0, list = []; set(pre + 'box'); gl.bindVertexArray(this.boxV); gl.bindBuffer(gl.ARRAY_BUFFER, this.lotB)
        for (const q of town.lotTiles) { if (!share(q)) continue; if (main) q.near = this.away(q); if (!near(1100)(q)) continue; if (main && q.near < close) { list.push(q); continue } gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, q.b * 32); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, q.b * 32 + 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, q.bn) }
        if (list.length) { const m = this.movers.car, u = set('car'); gl.uniform1f(u.uAlone, 0); gl.uniform1f(u.uHull, 0); gl.uniform1f(u.uParked, 1); gl.bindVertexArray(m.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.lotC); const aim = (o) => { gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 48, o); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 48, o + 16); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 48, o + 32) }; for (const q of list) { aim(q.c * 48); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.k, q.cn) } gl.bindBuffer(gl.ARRAY_BUFFER, m.i); aim(0); gl.uniform1f(u.uParked, 0) }
      }
      const tu = set(pre + 'tree'); gl.bindVertexArray(this.treeV); gl.bindBuffer(gl.ARRAY_BUFFER, this.treeB)
      const thin = [1, 1, 0.8, 0.6, 0.45][this.ease]
      const woods = main ? town.woods.map((q) => [this.away(q), q]).sort((a, b) => a[0] - b[0]).map((o) => o[1]) : town.woods
      for (const q of woods) { let s = share(q); if (s <= 0) continue; const D = main ? this.away(q) : 0; s = (main ? clamp((this.small ? 1100 : 2200) / Math.max(D, 1), this.small ? 0.2 : 0.22, 1) : far ? 0.5 : 1) * thin; if (tu.uMore) gl.uniform1f(tu.uMore, main ? Math.pow(1 / s, 0.36) : 1); /* far away fewer trees, each a little larger: the same green for less work */ gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, q.t * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(q.tn * s)) }
    }
    levels(q) { let a = 1e9, b = -1e9; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const h = MT.land(mix(q.e0, q.e1, i / 4), mix(q.n0, q.n1, j / 4)) * MT.RISE; a = Math.min(a, h); b = Math.max(b, h) } q.lo = a - 2; q.hi = b + 2 }
    away(q) { const x = clamp(this.eye[0], q.e0, q.e1) - this.eye[0], y = clamp(this.eye[1], q.n0, q.n1) - this.eye[1]; return Math.hypot(x, y, this.eyeL[2]) }

    render(dt, alone) {
      const { gl } = this
      if (this.lost) return
      this.time += dt
      if (this.canvas.clientWidth !== this.w || this.canvas.clientHeight !== this.h) this.resize()
      this.fog = (this.small ? 2.6 : 1) * mix(0.000066, 0.000090, Math.max(this.low, this.night)) * mix(1, 0.42, clamp((this.eye[2] - 900) / 4500, 0, 1)) // looking down from high up the air is thinner
      if (!alone) this.shadows()
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.m0.t); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.m1.t); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.hA.t); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.landT); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.slopeT); gl.activeTexture(gl.TEXTURE0)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height)
      gl.clearColor(...(alone ? [0, 0, 0, 0] : [...this.haze, 1])); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
      const set = (n) => this.common(this.use(n)), alpha = () => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA) }
      let u
      if (!alone) {
        gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE)
        u = set('sky'); const { f, r, t } = this.axes; gl.uniform3fv(u.uZ, f); gl.uniform3fv(u.uX, r.map((v) => v * this.kx)); gl.uniform3fv(u.uY, t.map((v) => v * this.ky)); gl.uniform3fv(u.uSun, this.sunReal); if (u.uMoon) gl.uniform3fv(u.uMoon, this.moon); gl.bindVertexArray(this.skyV); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        // First the land with its depth, so that a hill hides what is behind it. Then the paint on it, in order, without depth of its own
        // The solid city comes first and leaves its mark (the stencil), so that the ground behind it costs nothing
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE)
        const lod = this.small ? 1300 : 4200, cut = [1, 0.9, 0.7, 0.55, 0.42][this.ease]
        this.city(set, '', (q) => { if (!this.inView(q, this.planes)) return 0; q.near = this.away(q); return q.near < lod * cut ? 1 : q.near > (this.small ? 4300 : 1e9) ? 0 : clamp((lod * cut) / q.near, 0.30, 0.9) }, false)
        this.roads3?.solid(set)
        // Where the land hides a house the mark goes away again
        gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO); set('base'); gl.bindVertexArray(this.baseV); gl.drawElements(gl.TRIANGLES, this.baseN, gl.UNSIGNED_INT, 0); gl.depthMask(false); gl.stencilFunc(gl.EQUAL, 0, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP)
        set('land'); gl.bindVertexArray(this.landV); gl.drawArrays(gl.TRIANGLES, 0, this.landN)
        alpha()
        const caps = (c, grow, a, b) => { u = set('road'); gl.uniform1f(u.uGrow, grow); gl.uniform2f(u.uKinds, a, b); for (const [l, at, n] of c.runs) { gl.bindVertexArray(c.v[l]); gl.bindBuffer(gl.ARRAY_BUFFER, c.b); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, at * 32); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, at * 32 + 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, l ? 14 : 4, n) } }
        caps(this.rivers, 0, 6, 6); if (this.dist < (this.small ? 1500 : 2600)) caps(this.streets, 1.9, 0, 5); caps(this.streets, 0, 0, 5); if (this.cornerN && this.dist < 2600) { set('land'); gl.bindVertexArray(this.cornerV); gl.drawArrays(gl.TRIANGLES, 0, this.cornerN); alpha() } if (this.newRoads?.n) { caps(this.newRoads, 1.9, 0, 5); caps(this.newRoads, 0, 0, 5) }
        if (this.zebraN && this.dist < 2400) { set('zebra'); gl.bindVertexArray(this.zebraV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.zebraN) }
        this.roads3?.paint(set); alpha()
        gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true)
        this.roads3?.shine(set); gl.disable(gl.BLEND); gl.depthMask(true)
        if (this.glowN && this.night > 0.05) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); set('glow'); gl.bindVertexArray(this.glowV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.glowN); gl.disable(gl.BLEND); gl.depthMask(true) }
        if (this.folkV) { // people, only where they can be seen
          const near = town_ => { const o = []; for (const q of town_) if (this.inView(q, this.planes) && this.away(q) < 620 * cut) o.push(q); return o }, list = near(this.town.crowds), aim = (q) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.folkB); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 24, q.f * 24); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 24, q.f * 24 + 16) }
          if (list.length) { if (this.sunny > 0.02) { alpha(); gl.depthMask(false); set('folkspot'); gl.bindVertexArray(this.folkS); for (const q of list) { aim(q); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, q.fn) } gl.disable(gl.BLEND); gl.depthMask(true) } set('folk'); gl.bindVertexArray(this.folkV); for (const q of list) { aim(q); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.folkK, q.fn) } }
        }
        if (this.flowShow > 0.01 || this.marked) {
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); u = set('flow'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.stateT); gl.uniform1i(u.uState, 0); gl.uniform1f(u.uBig, this.flowShow); gl.uniform1f(u.uMode, this.flowMode); gl.bindVertexArray(this.flowV)
          gl.uniform1f(u.uGhost, 1); gl.depthFunc(gl.GREATER); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 14, this.flowN); gl.uniform1f(u.uGhost, 0); gl.depthFunc(gl.LEQUAL); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 14, this.flowN)
        }
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); set('spot')
        for (const k of ['car', 'bus', 'person']) { if (k === 'person' && this.night > 0.5) continue; const m = this.movers[k]; if (m.n) { gl.bindVertexArray(m.s); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.n) } }
        gl.disable(gl.BLEND); gl.depthMask(true)
      }
      for (const k of ['car', 'bus', 'person', 'ring', 'plane']) {
        const m = this.movers[k]; if (!m.n || (alone && k !== 'plane' && k !== 'ring')) continue
        gl.enable(gl.DEPTH_TEST); u = set('car'); gl.uniform1f(u.uAlone, alone || k === 'plane' ? 1 : 0); if (u['uLivery[0]'] && this.livery) gl.uniform3fv(u['uLivery[0]'], this.livery); if (k === 'plane' || k === 'ring') { gl.uniform1f(u.uRise, 0); gl.uniform3fv(u.uEye, this.eye) } gl.bindVertexArray(m.v)
                gl.uniform1f(u.uHull, 0); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.k, m.n)
      }
      const high = this.eye[2], cl = alone ? 0 : this.dist > 1500 && high > 900 && !this.flying ? 0 : 1
      if (cl && this.ease < 4 && !this.small) { // clouds, far ones first
        const n = this.clouds.length / 4, w = (x) => ((((x + this.time * 5 + 16000) % 32000) + 32000) % 32000) - 16000, id = (this.cloudOrder ||= [...Array(n).keys()])
        if (!(this.cloudTick = ((this.cloudTick || 0) + 1) % 20) || !this.cloudData) { const d = id.map((i) => Math.hypot(w(this.clouds[i * 4]) - this.eye[0], this.clouds[i * 4 + 1] - this.eye[1])); const o = id.slice().sort((a, b) => d[b] - d[a]); this.cloudData = new Float32Array(o.flatMap((i) => this.clouds.slice(i * 4, i * 4 + 4))); gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.cloudData) }
        alpha(); gl.depthMask(false); gl.enable(gl.DEPTH_TEST); u = set('cloud'); if (u.uEye) gl.uniform3fv(u.uEye, this.eye); gl.uniform1f(u.uClouds, this.flying ? 1 : clamp((1200 - high) / 400, 0, 1)); gl.bindVertexArray(this.cloudV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.depthMask(true); gl.disable(gl.BLEND)
      }
      if (this.smoke?.n) this.trail()
    }
    // A thin trail behind the plane: points kept by flight.js as [e, n, u, age]
    trail() {
      const { gl } = this, s = this.smoke
      if (!s.p) {
        this.program('smoke', HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 t; out vec2 Q; out float A; void main(){ vec3 f=normalize(t.xyz-uEye),R=normalize(cross(f,vec3(1e-4,0.,1.))),U=cross(R,f); Q=q*2.-1.; float r=.10+t.w*.16; A=(1.-t.w/6.)*smoothstep(26.,48.,distance(t.xyz,uEye)); gl_Position=uVP*vec4(t.xyz+(R*Q.x+U*Q.y)*r,1.); }`, HEAD + `in vec2 Q; in float A; out vec4 o; void main(){ float l=dot(Q,Q); if(l>1.||A<=0.)discard; float a=(1.-smoothstep(.5,1.,l))*A*.34; vec3 c=vec3(.97,.97,.96)*mix(1.,.45,uNight); o=vec4(c*a,a); }`)
        s.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.bufferData(gl.ARRAY_BUFFER, s.data.byteLength, gl.DYNAMIC_DRAW); s.p = this.array([[0, this.quad, 2, gl.FLOAT], [1, s.b, 4, gl.FLOAT, 0, 16, 0, 1]])
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.data.subarray(0, s.n * 4))
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); { const u = this.common(this.use('smoke')); gl.uniform3fv(u.uEye, this.eye) }; gl.bindVertexArray(s.p); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.n); gl.depthMask(true); gl.disable(gl.BLEND)
    }
  }
  MT.towerRing = (t) => { const c = Math.cos(t.a || 0), s = Math.sin(t.a || 0), w = t.w / 2, d = t.d / 2; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, y]) => [t.e + x * c - y * s, t.n + x * s + y * c]) }
  MT.Toy = Toy
})()
