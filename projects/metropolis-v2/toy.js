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
`
  const LIGHT = (MT.small ? '#define SMALL\n#define LITE 1.\n' : '#define LITE 0.\n') + `
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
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
vec3 fog(vec3 c,vec3 p){ c=mix(c,1.-.28*exp(-(c-.72)/.28),step(.72,c)); float d=length(p-uEye); float f=1.-exp(-pow(d*uFog,1.5)); return mix(c,uHaze,min(f,1.)); }
// Sun, or the light of the sky. Low walls also get a little light back from the ground
vec3 shade(vec3 a,vec3 n,vec3 p,float ao){ float d=max(dot(n,uSun),0.); float s=smoothstep(0.,.10,d)*(.42+.62*d)*shadow(p,n)*uSunny; vec3 dark=uShade*(.80+.20*n.z)*mix(.50,1.,ao)+uLight*.06*uSunny*(1.-n.z)*exp(-max(p.z,0.)*.12); return a*(dark+uLight*s*mix(.80,1.,ao)*.56); }
float closed(vec3 p){ float h=high(p.xy)-p.z; return 1.-clamp(h*.055,0.,.75); }
`
  const V_WALL = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 ab; layout(location=2) in uvec2 hs; layout(location=3) in vec4 c;
out vec3 P; out vec2 W; flat out vec3 N; flat out vec2 LH; flat out vec3 C; flat out uvec2 I;
void main(){ vec2 a=ab.xy*.2,b=ab.zw*.2,d=b-a; float l=max(length(d),.01),h=float(hs.x)*.1; d/=l; P=vec3(mix(a,b,q.x),h*q.y); W=vec2(l*q.x,h*q.y); LH=vec2(l,h); N=vec3(d.y,-d.x,0.); C=c.rgb; I=uvec2(hs.y,uint(c.a*255.+.5)); gl_Position=uVP*vec4(P,1.); }`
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
 } else if(style==4u){ a*=.93+.07*step(.5,fract(s/1.2))*close; float d=step(z,4.2)*step(fract(s/14.),.35); a=mix(a,vec3(.34,.38,.42),d*near); }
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
void main(){ int i=gl_VertexID; bool e=(i&1)==1; vec2 a=(e?ab.zw:ab.xy)*.2,k=(e?m.zw:m.xy)/40.*.34; float z=h*.1+(i>3?0.:.8); if(i>1)a+=k; P=vec3(a,z); C=c.rgb; gl_Position=uVP*vec4(P,1.); }`
  const F_FACE = HEAD + LIGHT + `in vec3 P; flat in vec3 C; out vec4 o; void main(){ vec3 n=normalize(cross(dFdx(P),dFdy(P))); if(dot(n,uEye-P)<0.)n=-n; vec3 c=shade(C,n,P,closed(P)); o=vec4(fog(c+uNight*C*vec3(.10,.07,.05),P),1.); }`
  // Balconies: a slab with a front and two sides, open at the top. Some have bars instead of a wall
  const V_BALC = HEAD + `layout(location=0) in vec3 q; layout(location=1) in vec2 a; layout(location=2) in float h; layout(location=3) in float t; layout(location=4) in vec4 c; out vec3 P; out vec2 B; flat out vec3 C; flat out float K,S;
void main(){ float an=t*1e-4,ca=cos(an),sa=sin(an),wd=mod(c.a,128.)/20.; vec2 l=vec2(q.x*wd,-q.y*1.25); P=vec3(a+vec2(l.x*ca-l.y*sa,l.x*sa+l.y*ca),h/20.+q.z*1.05-.14); C=c.rgb/255.; K=c.a>127.5?1.:0.; S=fract(a.x*.731+h*.0137)*7.; B=vec2(q.x*wd+q.y*1.25,q.z*1.05); gl_Position=uVP*vec4(P,1.); }`
  const F_BALC = HEAD + LIGHT + `in vec3 P; in vec2 B; flat in vec3 C; flat in float K,S; out vec4 o; void main(){ vec3 n=normalize(cross(dFdx(P),dFdy(P))); bool back=false; if(dot(n,uEye-P)<0.)n=-n; vec3 a=C; float px=fwidth(B.x);
 if(abs(n.z)<.5){ if(K>.5&&B.y>.16&&B.y<.99){ if(px<.09&&fract(B.x/.17)>.24)discard; if(px>=.09)a=mix(C,vec3(.36,.38,.40),.7); } else if(K<.5){ a*=B.y>.98?1.06:.96+.05*step(.5,fract(B.x*1.1)); if(S<1.1&&B.y>.45&&px<.2){ float k=floor(B.x*2.6); a=k<-1.?vec3(.60,.30,.27):k<0.?vec3(.86,.84,.78):k<1.?vec3(.34,.44,.58):vec3(.80,.70,.48); } } } else a=vec3(.62,.60,.57);
 vec3 c=shade(a,n,P,closed(P)); o=vec4(fog(c+uNight*a*vec3(.16,.11,.06),P),1.); }`
  const V_ROOF = HEAD + `layout(location=0) in vec4 p; layout(location=1) in vec4 c; layout(location=2) in vec3 n; out vec3 P,N,C; flat out float K,S;
void main(){ P=vec3(p.xy*.2,p.z*.1); N=n; C=c.rgb; K=c.a*255.; S=p.w; gl_Position=uVP*vec4(P,1.); }`
  const F_ROOF = HEAD + LIGHT + `in vec3 P,N,C; flat in float K,S; out vec4 o;
void main(){ vec3 n=normalize(N),a=C; float px=length(fwidth(P.xy)), near=1.-smoothstep(.12,.60,px);
 if(K>.5){ vec2 d=normalize(n.xy+1e-4); float v=dot(P.xy,d),u=dot(P.xy,vec2(-d.y,d.x)); float row=fract(v/.62), k=fract(u/.42+.5*mod(floor(v/.62),2.)); a*=1.-near*(.16*smoothstep(.75,1.,row)+.10*smoothstep(.35,.5,abs(k-.5))); a*=.86+.26*mix(.5,hash(floor(vec2(u/.42+.5*mod(floor(v/.62),2.),v/.62))),near); float moss=smoothstep(.55,.85,noise(P.xy*.35+S)); a=mix(a,vec3(.44,.40,.28),moss*.38); a*=.93+.12*noise(P.xy*.6); }
 else { float patchy=noise(P.xy*.22+S*.01),fine=hash(floor(P.xy*9.)); a*=.86+.20*patchy; a=mix(a,a*vec3(.74,.73,.72),smoothstep(.56,.80,noise(P.xy*.16+S*.02))*.5); a*=1.-.14*(fine-.5)*(1.-smoothstep(.03,.12,px)); a*=1.-.10*(noise(P.xy*2.3)-.5)*near; vec2 g=abs(fract(P.xy/vec2(3.4,9.)+S*.001)-.5); a*=1.-near*.13*(1.-smoothstep(.0,.010+px*.2,.5-max(g.x,g.y))); }
 vec3 c=shade(a,n,P,closed(P+vec3(0.,0.,1.))); c+=uNight*a*vec3(.06,.05,.04); o=vec4(fog(c,P),1.); }`
  // Landmarks and boxes on roofs
  const V_MARK = HEAD + `layout(location=0) in vec4 p; layout(location=1) in vec4 c; layout(location=2) in vec3 n; out vec3 P,C; flat out vec3 N; flat out float K; void main(){ P=p.xyz*.05; C=c.rgb; N=n; K=p.w; gl_Position=uVP*vec4(P,1.); }`
  const F_MARK = HEAD + LIGHT + `in vec3 P,C; flat in vec3 N; flat in float K; out vec4 o;
void main(){ vec3 n=normalize(N),a=mix(vec3(dot(C,vec3(.3,.59,.11))),C,.62)*.86,g=vec3(0.); float side=abs(n.x)>abs(n.y)?P.y:P.x; vec2 fw=vec2(fwidth(side),fwidth(P.z)); float near=1.-smoothstep(.3,1.,max(fw.x,fw.y));
 if(K>.5&&K<1.5){ a=mix(vec3(.16,.24,.30),vec3(.45,.53,.58),clamp(.2+P.z/60.+.10*hash(floor(vec2(side/3.,P.z/3.))),0.,.9)); g=vec3(1.,.80,.45)*.75*step(.35,hash(floor(vec2(side/3.,P.z/3.)))); }
 else if(K>1.5&&K<2.5&&abs(n.z)<.5){ vec2 q=fract(vec2(side/3.1,P.z/3.2)),w=fw*.25; float m=smoothstep(.2-w.x,.2+w.x,q.x)*(1.-smoothstep(.8-w.x,.8+w.x,q.x))*smoothstep(.22-w.y,.22+w.y,q.y)*(1.-smoothstep(.84-w.y,.84+w.y,q.y)); a=mix(a,vec3(.19,.23,.27),m*mix(.45,1.,near)); g=vec3(1.,.80,.45)*m*step(.5,hash(floor(vec2(side/3.1,P.z/3.2)))); }
 else if(K>2.5&&K<3.5)a=vec3(.60,.35,.27)*(.9+.2*noise(P.xy*2.)); else if(K>3.5&&K<4.5){ a=mix(vec3(.25,.42,.20),vec3(.30,.48,.24),step(.5,fract(dot(P.xy,vec2(.197,-.98))/12.))); g=a*.55; }
 else if(K>4.5&&K<5.5){ float q=hash(floor(vec2(side/1.6,P.z/1.5))),t=hash(floor(vec2(side/3.7,P.z/2.9))); a=q<.3?vec3(.66,.24,.19):q<.5?vec3(.80,.62,.30):q<.7?vec3(.74,.50,.35):t<.5?vec3(.25,.36,.47):vec3(.86,.80,.68); g=a*.5; }
 vec3 c=shade(a,n,P,closed(P)); if(K>.5&&K<1.5||K>5.5)c+=.14*pow(max(dot(reflect(normalize(P-uEye),n),uSun),0.),12.)*uSunny; c+=uNight*(g+a*vec3(.42,.30,.16)*(.35+.4*exp(-P.z*.03))); o=vec4(fog(c,P),1.); }`
  const V_BOX = HEAD + `layout(location=0) in vec3 q; layout(location=1) in vec3 n; layout(location=2) in vec4 a; layout(location=3) in vec4 b; out vec3 P; flat out vec3 N,C;
void main(){ float c=cos(a.w),s=sin(a.w); float k=b.w; float round=floor(k/16777216.); k-=round*16777216.; C=vec3(floor(k/65536.),floor(mod(k,65536.)/256.),mod(k,256.))/255.; vec2 l=q.xy*b.xy; P=vec3(a.xy+vec2(l.x*c-l.y*s,l.x*s+l.y*c),a.z+q.z*b.z); N=vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z); gl_Position=uVP*vec4(P,1.); }`
  const F_BOX = HEAD + LIGHT + `in vec3 P; flat in vec3 N,C; out vec4 o; void main(){ vec3 c=shade(C,N,P,closed(P)); o=vec4(fog(c,P),1.); }`
  /* ------------------------------------------------ ground */
  const V_BASE = HEAD + `layout(location=0) in vec2 q; out vec3 P; void main(){ P=vec3(q*7400.,0.); gl_Position=uVP*vec4(P,1.); }`
  const F_BASE = HEAD + LIGHT + `in vec3 P; out vec4 o; void main(){ float h=high(P.xy); float town=smoothstep(.10,1.6,h+.5*noise(P.xy/60.)); float big=noise(P.xy/210.),mid=noise(P.xy/31.); vec3 g=mix(vec3(.37,.45,.24),vec3(.47,.52,.29),big); g=mix(g,vec3(.60,.55,.37),smoothstep(.56,.74,noise(P.xy/330.+7.))*.75); g*=.90+.20*mid;
 vec3 s=mix(vec3(.60,.58,.54),vec3(.52,.505,.475),noise(P.xy/45.)); s*=1.-.10*smoothstep(.55,.75,noise(P.xy/7.)); float yard=smoothstep(.54,.66,noise(P.xy/21.+3.)); vec3 a=mix(g,s,town*mix(.96,.30,yard)); float n1=1.-smoothstep(.15,.9,length(fwidth(P.xy))); a*=1.+n1*(.10*(noise(P.xy*1.7)-.5)+.08*(noise(P.xy*.45)-.5)); a=mix(a,a*vec3(.72,.82,.60),n1*smoothstep(.62,.80,noise(P.xy*.45+5.))*.6*(1.-town*(1.-yard))); vec3 c=shade(a,vec3(0.,0.,1.),P,1.-clamp(h*.040,0.,.62)); c+=uNight*a*vec3(.30,.19,.09)*town*.7; o=vec4(fog(c,P),1.); }`
  const V_LAND = HEAD + `layout(location=0) in vec3 p; out vec3 P; flat out float K; void main(){ P=vec3(p.xy,0.); K=p.z; gl_Position=uVP*vec4(P,1.); }`
  const WATER = `vec3 water(vec3 P){ vec2 q=P.xy; float t=uTime; float w=noise(q/9.+vec2(t*.25,0.))+noise(q/5.-vec2(0.,t*.3)); vec3 a=mix(vec3(.17,.33,.33),vec3(.24,.42,.41),smoothstep(.6,1.4,w)); float n=1.-smoothstep(.6,3.,length(fwidth(q))); a+=.07*smoothstep(1.35,1.6,w)*n; vec3 c=a*mix(uShade*1.02,uLight,uSunny*shadow(P,vec3(0.,0.,1.))); vec3 v=normalize(P-uEye); c+=uLight*.5*pow(max(dot(reflect(v,vec3(0.,0.,1.)),uSun),0.),40.)*uSunny; c=mix(c,mix(uHaze,uSky,.35),.10+.55*pow(1.-abs(v.z),3.)); return c; }`
  const F_LAND = HEAD + LIGHT + WATER + `in vec3 P; flat in float K; out vec4 o; void main(){ if(K>.5&&K<1.5){ o=vec4(fog(water(P),P),1.); return; } vec3 a; if(K<.5){ float m=noise(P.xy/26.); a=mix(vec3(.31,.43,.20),vec3(.41,.51,.26),smoothstep(.30,.70,m)); a=mix(a,vec3(.53,.51,.32),smoothstep(.62,.82,noise(P.xy/61.+4.))*.55); float n1=1.-smoothstep(.15,.9,length(fwidth(P.xy))); a*=1.+n1*(.26*(noise(P.xy*1.5)-.5)+.16*(noise(P.xy*4.7)-.5)); } else { vec2 g=P.xy/vec2(1.6,1.1)+vec2(.5*mod(floor(P.y/1.1),2.),0.); float n=1.-smoothstep(.15,1.,length(fwidth(g))); float k=hash(floor(g)); float w=noise(P.xy/14.); a=mix(vec3(.66,.60,.55),k<.33?vec3(.69,.63,.575):k<.66?vec3(.625,.56,.51):vec3(.665,.59,.53),n); a*=.90+.18*w; vec2 u=abs(fract(P.xy/1.)-.5); a*=1.-.14*(1.-smoothstep(.04,.14,length(fwidth(P.xy))))*smoothstep(.40,.49,max(u.x,u.y)); }
 vec3 c=shade(a,vec3(0.,0.,1.),P,1.-clamp(high(P.xy)*.03,0.,.5)); c+=uNight*a*(K>1.5?vec3(.55,.40,.22):vec3(.05,.05,.02)); o=vec4(fog(c,P),1.); }`
  // A street is a capsule, so joints are round without extra work
  const V_ROAD = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 ab; layout(location=2) in vec4 k; uniform float uGrow; uniform vec2 uKinds; out vec3 P; out vec2 L; flat out vec4 K; flat out float len;
void main(){ float t=mod(k.y,8.); vec2 d=ab.zw-ab.xy; len=max(length(d),.001); d/=len; float w=k.x+(t>4.5?uGrow*.35:uGrow); float D=max(distance(uEye,vec3(ab.xy,0.)),1.); float least=D*uScreen.y*(t<2.5?1.1:t<3.5?.8:.35); w=max(w,least); if(t<uKinds.x-.5||t>uKinds.y+.5||(t>4.5&&t<5.5&&D>4200.)){ gl_Position=vec4(2.,2.,2.,1.); return; }
 float g=D*uScreen.y; L=vec2(mix(-w-g,len+w+g,q.x),(q.y*2.-1.)*(w+g)); P=vec3(ab.xy+d*L.x+vec2(-d.y,d.x)*L.y,0.); K=vec4(w,k.y,k.z,k.w); gl_Position=uVP*vec4(P,1.); }`
  const F_ROAD = HEAD + LIGHT + WATER + `in vec3 P; in vec2 L; flat in vec4 K; flat in float len; uniform float uGrow; out vec4 o;
void main(){ float x=clamp(L.x,0.,len),d=length(vec2(L.x-x,L.y)),aa=max(fwidth(L.y),.001),e=1.-smoothstep(K.x-aa*.5,K.x+aa*.5,d); if(e<.01)discard; float t=mod(K.y,8.),flag=floor(K.y/8.); 
 if(t>5.5){ o=vec4(fog(water(P),P),e); return; }
 vec3 a; float one=mod(flag,2.);
 if(uGrow>0.){ float m=1.-smoothstep(.08,.30,aa); vec2 g=fract(P.xy/.9); a=t>4.5?vec3(.60,.56,.47):vec3(.66,.645,.61); a*=(.92+.14*noise(P.xy*.35))*(1.-.12*m*smoothstep(.86,.95,max(g.x,g.y))); }
 else { a=t<.5?vec3(.31,.32,.34):t<2.5?vec3(.335,.34,.355):t<4.5?vec3(.40,.40,.405):vec3(.62,.58,.51); float n=1.-smoothstep(.10,.42,aa); float way=K.z+x, in0=smoothstep(7.,10.,min(way,K.w-way)); a*=1.+n*.22*(noise(P.xy*2.1)-.5)+.22*(noise(P.xy*.11)-.5); a=mix(a,a*.80,n*smoothstep(.66,.70,noise(P.xy*.18+9.))*.6); a*=1.+.10*n*smoothstep(.9,.3,abs(abs(L.y)-1.7)); float dash=step(.5,fract(way/7.))*(1.-smoothstep(.10,.10+aa,abs(L.y)-.04)); if(t<3.5&&one<.5)a=mix(a,vec3(.86,.85,.80),dash*n*in0); if(t<2.5&&one>.5)a=mix(a,vec3(.86,.85,.80),step(.5,fract(way/7.))*(1.-smoothstep(.09,.09+aa,abs(abs(L.y)-0.)))*n*in0*step(3.,K.x)); a=mix(a,vec3(.86),(1.-smoothstep(.07,.07+aa,abs(d-(K.x-.35))))*n*step(t,2.5)*.7*in0); a*=1.-.22*smoothstep(K.x-.9,K.x,d)*step(t,4.5); }
 float ao=1.-clamp(high(P.xy)*.030,0.,.5); vec3 c=shade(a,vec3(0.,0.,1.),P,ao);
 if(uNight>0.&&t<4.5){ float w=(K.z+x)/(t<2.5?28.:36.); float pool=exp(-pow(abs(fract(w)-.5)*(t<2.5?28.:36.)/10.,2.)); float far=smoothstep(1.,4.,aa); c+=uNight*a*mix(vec3(1.05,.66,.30)*(.25+.95*pool),vec3(1.05,.66,.30)*.85,far)*(t<2.5?1.15:.8); }
 o=vec4(fog(c,P),e); }`
  /* ------------------------------------------------ zebra crossings: e, n, direction of the street, half its width */
  const V_ZEBRA = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 t; out vec2 L; out vec3 P; flat out float Wd; void main(){ vec2 a=t.xy*.2; float an=t.z*1e-4; Wd=t.w*.01-.25; L=(q*2.-1.)*vec2(1.7,Wd); P=vec3(a+vec2(cos(an),sin(an))*L.x+vec2(-sin(an),cos(an))*L.y,0.); gl_Position=distance(uEye,P)>2400.?vec4(2.,2.,2.,1.):uVP*vec4(P,1.); }`
  const F_ZEBRA = HEAD + LIGHT + `in vec2 L; in vec3 P; flat in float Wd; out vec4 o; void main(){ float aa=fwidth(L.y),f=fract(L.y/.95+.25),k=smoothstep(.0,aa,f*.95)*(1.-smoothstep(.48,.48+aa,f*.95)); k=mix(k,.5,smoothstep(.3,.9,aa)); float worn=.62+.3*noise(P.xy*2.6); vec3 c=shade(vec3(.84,.83,.79),vec3(0.,0.,1.),P,1.-clamp(high(P.xy)*.030,0.,.5)); o=vec4(fog(c+uNight*vec3(.30,.20,.10),P),k*worn*(1.-smoothstep(.7,2.,aa))); }`
  /* ------------------------------------------------ trees: cards that always face you. The crown is five leafy balls worked out for each dot */
  const V_TREE = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 t; uniform float uFlat; out vec2 Q; out vec3 P; flat out vec3 R,U,F,M; flat out vec3 S;
void main(){ S=vec3(t.w,fract(t.w*7.31),0.); float tall=S.x<.13?1.9:1., r=t.z*.38*(S.x<.13?.62:1.), hgt=r*2.*tall; vec3 c=vec3(t.xy,(S.x<.13?.6:1.9)+hgt*.46); vec3 f=uFlat>.5?-uSun:normalize(c-uEye); R=normalize(cross(f,vec3(0.,0.,1.)+vec3(1e-4,0.,0.))); U=cross(R,f); float up=mix(1.,tall,abs(U.z)); F=f; Q=q*2.-1.; M=c; P=c+R*Q.x*r*1.12+U*Q.y*r*up*1.12; S.z=distance(c,uEye); S.y=r; gl_Position=uVP*vec4(P,1.); }`
  const F_TREE = HEAD + LIGHT + `in vec2 Q; in vec3 P; flat in vec3 R,U,F,M; flat in vec3 S; out vec4 o;
void main(){ vec2 q=Q*1.12; float id=S.x*97., near=1.-smoothstep(260.,900.,S.z), px=fwidth(Q.x); vec3 best=vec3(0.); float bz=-9., lobe=0.;
 float leaf=noise(q*7.+id)-.5, tiny=noise(q*19.+id*3.)-.5; vec2 p=q+(vec2(leaf,noise(q*7.-id)-.5)*.16+vec2(tiny,noise(q*19.-id)-.5)*.09*near);
 if(S.x<.13){ float l=dot(p,p); if(l>.86)discard; best=vec3(p,sqrt(1.-l)); bz=0.; }
 else { 
#ifdef SMALL
#define LOBES 4
#else
#define LOBES 6
#endif
 for(int i=0;i<LOBES;i++){ float k=float(i)*(6./float(LOBES)); vec2 h=vec2(hash(vec2(id,k)),hash(vec2(k*3.7,id))); float an=k*1.047+h.x*1.1; vec3 c=i==0?vec3(0.,.02,.18):vec3(cos(an)*.47,sin(an)*.42,.12+.34*h.y); float rr=i==0?.66:.40+.15*h.x; vec2 d=p-c.xy; float m=rr*rr-dot(d,d); if(m>0.){ float z=c.z+sqrt(m); if(z>bz){ bz=z; best=vec3(d,sqrt(m))/rr; lobe=h.y; } } } if(bz<-8.)discard; }
 vec3 n=normalize(R*best.x+U*best.y-F*best.z); n=normalize(n+(R*leaf+U*tiny)*.9*mix(.35,1.,near));
 vec3 c=S.x<.13?vec3(.16,.25,.15):S.x<.40?vec3(.25,.35,.16):S.x<.62?vec3(.32,.39,.19):S.x<.82?vec3(.21,.32,.17):S.x<.955?vec3(.36,.41,.24):S.x<.98?vec3(.50,.40,.20):vec3(.44,.27,.17);
 c*=.94+.30*lobe+.50*leaf*mix(.4,1.,near)+.40*tiny*near; float deep=clamp(.55+.45*best.z,0.,1.)*clamp(.72+.28*dot(best.xy*0.+q,vec2(0.,1.))*abs(U.z)+.2*(1.-abs(U.z)),0.,1.);
 float d=dot(n,uSun),s=smoothstep(-.05,.65,d)*uSunny*shadow(M+n*S.y*1.05,n); vec3 v=c*(uShade*(.70+.30*n.z)*mix(.55,1.,deep)+uLight*s*.72*mix(.6,1.,deep)); v+=c*uLight*.10*uSunny*pow(max(dot(-F,uSun)*-1.,0.),2.); v+=uNight*c*vec3(.16,.12,.05); o=vec4(fog(v,P),1.); }`
  const V_TRUNK = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 t; out vec3 P; flat out vec3 N; out float X; void main(){ vec3 c=vec3(t.xy,0.),f=normalize(vec3(uEye.xy-t.xy,0.)+vec3(1e-3,0.,0.)); vec3 s=vec3(-f.y,f.x,0.); float r=.06+t.z*.022; X=q.x*2.-1.; P=c+s*X*r+vec3(0.,0.,q.y*(1.9+t.z*.12))+f*.02; N=f; if(t.w<.13||distance(uEye,c)>620.)P=vec3(0.,0.,-9.); gl_Position=uVP*vec4(P,1.); }`
  const F_TRUNK = HEAD + LIGHT + `in vec3 P; flat in vec3 N; in float X; out vec4 o; void main(){ vec3 n=normalize(N+vec3(-N.y,N.x,0.)*X); vec3 c=shade(vec3(.34,.27,.21),n,P+N*.4,.8); o=vec4(fog(c,P),1.); }`
  const V_CLOUD = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 t; out vec2 Q; out vec3 P; flat out vec3 R,U,F; flat out float A; void main(){ vec3 c=t.xyz; c.x=mod(c.x+uTime*5.+16000.,32000.)-16000.; vec3 f=normalize(c-uEye); R=normalize(cross(f,vec3(1e-4,0.,1.))); U=cross(R,f); F=f; Q=q*2.-1.; P=c+(R*Q.x+U*Q.y)*t.w; float d=distance(c,uEye); A=smoothstep(t.w*.9,t.w*2.4,d); gl_Position=uVP*vec4(P,1.); }`
  const F_CLOUD = HEAD + LIGHT + `in vec2 Q; in vec3 P; flat in vec3 R,U,F; flat in float A; uniform float uClouds; out vec4 o; void main(){ float l=dot(Q,Q); if(l>1.)discard; vec3 n=normalize(R*Q.x+U*Q.y-F*sqrt(1.-l)); float d=dot(n,normalize(uSun+vec3(0.,0.,.35))); vec3 c=mix(mix(uShade*1.18,uHaze,.45),min(uLight*1.02,vec3(1.)),smoothstep(-.05,.25,d)); c=mix(c,vec3(.14,.17,.32),uNight*.9); float a=(1.-smoothstep(.62,1.,l))*A*uClouds*.96; o=vec4(mix(c,uHaze,.30+.45*(1.-exp(-length(P-uEye)*.00009))),a); }`
  /* ------------------------------------------------ hills and sky */
  const V_HILL = HEAD + `layout(location=0) in vec3 p; layout(location=1) in vec3 n; out vec3 P; flat out vec3 N; void main(){ P=p; N=n; gl_Position=uVP*vec4(p,1.); }`
  const F_HILL = HEAD + LIGHT + `in vec3 P; flat in vec3 N; out vec4 o; void main(){ float h=P.z; float w=noise(P.xy/90.)*.6+noise(P.xy/31.)*.4; vec3 a=mix(vec3(.41,.47,.26),vec3(.29,.38,.21),smoothstep(20.,260.,h+120.*(w-.5))); a=mix(a,vec3(.22,.32,.21),smoothstep(300.,800.,h)); a*=.78+.44*w; a=mix(a,vec3(.58,.57,.54),smoothstep(1050.,1400.,h)*step(N.z,.86)); float d=dot(N,uSun); vec3 c=a*mix(uShade*(.8+.2*N.z),uLight,smoothstep(.02,.3,d)*uSunny); float D=length(P-uEye); c*=.90+.20*noise(P.xy/420.+P.z/160.); float f=1.-exp(-pow(D*uFog*1.05,1.25)); vec3 air=mix(uHaze,uSky,.32*smoothstep(0.,900.,h)); o=vec4(mix(c,air,clamp(f+.10+.30*uLow,0.,.94)),1.); }`
  const V_SKY = `#version 300 es
layout(location=0) in vec2 q; out vec2 Q; void main(){ Q=q*2.-1.; gl_Position=vec4(Q,1.,1.); }`
  const F_SKY = HEAD + LIGHT + `in vec2 Q; uniform vec3 uX,uY,uZ,uMoon; uniform float uShow; out vec4 o; void main(){ vec3 v=normalize(uZ+uX*Q.x+uY*Q.y); float h=max(v.z,0.); vec3 c=mix(uHaze,uSky,1.-exp(-h*5.)); float s=dot(v,uSun); vec3 warm=mix(vec3(.86,.85,.80),vec3(1.,.62,.30),uLow); c=mix(c,warm,(.55*pow(max(s,0.),90.)+.30*uLow*pow(max(s,0.),6.)*exp(-h*4.))*(1.-uNight)); c=mix(c,vec3(1.,.985,.92),smoothstep(.99935,.99955,s)*step(-.03,uSun.z)*step(-.004,v.z));
 if(uNight>.05){ vec2 g=vec2(atan(v.x,v.y)*70.,v.z*90.); vec2 i=floor(g); float r=hash(i); vec2 f=fract(g)-.5-.3*vec2(hash(i+3.)-.5,hash(i+7.)-.5); float st=smoothstep(.16*r,.0,length(f))*step(.86,r)*(.6+.4*sin(uTime*1.7+r*50.)); c+=st*uNight*smoothstep(.02,.25,h); float m=dot(v,uMoon); float disc=smoothstep(.99955,.99968,m)*(1.-.0*smoothstep(.0,1.,m)); vec3 off=normalize(uMoon+vec3(.010,.004,.007)); disc*=1.-smoothstep(.99955,.99968,dot(v,off)); c=mix(c,vec3(1.,.96,.84),disc*uNight); c+=vec3(.5,.55,.8)*.10*pow(max(m,0.),60.)*uNight; } o=vec4(c,1.); }`
  /* ------------------------------------------------ things that move: cars, buses, the plane */
  const V_CAR = HEAD + `layout(location=0) in vec4 p; layout(location=1) in vec3 n; layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 r; uniform float uHull; out vec3 P,N,C; flat out float K;
void main(){ float ca=cos(a.w),sa=sin(a.w); vec3 f=vec3(ca,sa,0.),s=vec3(sa,-ca,0.),u=vec3(0.,0.,1.); float cp=cos(r.x),sp=sin(r.x),cr=cos(r.y),sr=sin(r.y); vec3 f2=f*cp+u*sp,u2=u*cp-f*sp,s2=s*cr-u2*sr,u3=u2*cr+s*sr; K=p.w; vec3 q=p.xyz; vec3 m=n; if(K>8.5){ float w=uTime*34.; q.yz=vec2(q.y*cos(w)-q.z*sin(w),q.y*sin(w)+q.z*cos(w)); } q+=n*uHull; q*=b.w; P=a.xyz+f2*q.x+s2*q.y+u3*q.z; N=f2*m.x+s2*m.y+u3*m.z; C=b.rgb; gl_Position=uVP*vec4(P,1.); }`
  const F_CAR = HEAD + LIGHT + `in vec3 P,N,C; flat in float K; uniform float uHull,uAlone; out vec4 o; void main(){ if(uHull>0.){ o=vec4(mix(vec3(.12,.07,.12),vec3(.02,.03,.08),uNight),1.); return; } vec3 n=normalize(N); vec3 a=K<.5?C:K<1.5?vec3(.13,.17,.21):K<2.5?vec3(.09,.09,.10):K<3.5?vec3(1.,.95,.8):K<4.5?vec3(.90,.15,.12):K<5.5?vec3(.98,.97,.94):K<6.5?vec3(.20,.26,.31):K<7.5?vec3(1.,.76,.22):vec3(.20,.18,.22);
 float d=dot(n,uSun); float s=smoothstep(.0,.12,d)*uSunny*(uAlone>.5?1.:shadow(P+n*.6,n)); vec3 c=a*mix(uShade*(.82+.22*n.z),uLight*(1.+.10*smoothstep(.75,.8,d)),s); if(K<1.5||K>5.5&&K<6.5)c+=.35*pow(max(dot(reflect(normalize(P-uEye),n),uSun),0.),22.)*uSunny; vec3 g=K>2.5&&K<3.5?vec3(1.2,1.1,.8):K>3.5&&K<4.5?vec3(1.1,.12,.08):K>5.5&&K<6.5?vec3(1.,.82,.5):vec3(0.); c+=uNight*(g+a*vec3(.26,.20,.16)); o=vec4(uAlone>.5?c:fog(c,P),1.); }`
  const V_SPOT = HEAD + `layout(location=0) in vec2 q; layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 r; out vec2 Q; out vec3 P; void main(){ Q=q*2.-1.; vec2 f=vec2(cos(a.w),sin(a.w)),s=vec2(f.y,-f.x); float L=r.z*b.w,W=r.w*b.w; vec2 p=uNight>.5?f*(L*.5+(Q.x+1.)*L*1.7)+s*Q.y*W*2.1:f*Q.x*L*.60+s*Q.y*W*.78; P=vec3(a.xy+p,a.z+.05); gl_Position=uVP*vec4(P,1.); gl_Position.z-=.00002*gl_Position.w; }`
  const F_SPOT = HEAD + `in vec2 Q; in vec3 P; out vec4 o; void main(){ if(uNight>.5){ float t=(Q.x+1.)*.5; float b=smoothstep(0.,.1,t)*pow(1.-t,1.3)*(1.-smoothstep(.2+.5*t,.45+.55*t,abs(Q.y))); o=vec4(vec3(1.,.88,.6)*b*.42*uNight,0.); } else { vec2 q=abs(Q); float s=(1.-smoothstep(.6,1.,q.x))*(1.-smoothstep(.5,1.,q.y)); o=vec4(0.,0.,.02*s,s*.34); } }`
  /* ------------------------------------------------ what the visitor changed, and how the streets react */
  const V_FLOW = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 ab; layout(location=2) in vec4 k; uniform sampler2D uState; uniform float uBig,uGhost; out vec2 L; out float way; flat out vec4 T; flat out float w,len; out vec3 P;
void main(){ int i=int(k.y+.5); T=texelFetch(uState,ivec2(i%256,i/256),0); vec2 d=ab.zw-ab.xy; len=max(length(d),.001); d/=len; float D=distance(uEye,vec3(ab.xy,0.)); float hard=max(T.b,abs(T.g-.5)*2.); if(T.b<.02&&uBig<.02||T.a<.02&&T.b<.02){ gl_Position=vec4(2.,2.,2.,1.); return; } w=k.x+1.; float least=D*uScreen.y*(1.2+3.2*hard); w=max(w,least); float g=D*uScreen.y*1.5; L=vec2(mix(-w-g,len+w+g,q.x),(q.y*2.-1.)*(w+g)); way=k.z+L.x; P=vec3(ab.xy+d*L.x+vec2(-d.y,d.x)*L.y,.4); gl_Position=uVP*vec4(P,1.); gl_Position.z-=(uGhost>.5?0.:.0006)*gl_Position.w; }`
  // state: r how full, g change (0.5 = none), b 1 closed, .8 wider, .6 new, .4 chosen, a how much is known
  const F_FLOW = HEAD + LIGHT + `in vec2 L; in float way; flat in vec4 T; flat in float w,len; in vec3 P; uniform float uBig,uGhost,uMode; out vec4 o;
void main(){ float x=clamp(L.x,0.,len),d=length(vec2(L.x-x,L.y)),aa=max(fwidth(L.y),.001),e=1.-smoothstep(w-aa,w+aa*.5,d); if(e<.01)discard; vec3 c; float a; float px=aa;
 if(T.b>.9){ float s=step(.5,fract((way+L.y)/max(6.,px*14.))); c=mix(vec3(.88,.10,.13),vec3(1.),s*step(d,w*.72)); a=1.; }
 else if(T.b>.7){ c=mix(vec3(.10,.55,.95),vec3(1.),step(.5,fract(way/max(8.,px*18.)))*step(d,w*.3)); a=.95; }
 else if(T.b>.5){ c=mix(vec3(.10,.55,.95),vec3(1.),step(d,w*.35)); a=1.; }
 else { float g=(T.g-.5)*2.,f=T.r; if(uMode>.5){ float m=clamp(abs(g)*1.35,0.,1.); if(m<.03&&T.b<.1)discard; c=g>0.?mix(vec3(1.,.72,.20),vec3(.90,.08,.12),m):mix(vec3(.45,.86,.75),vec3(.02,.60,.52),m); a=smoothstep(.02,.14,m)*.95; }
  else { c=f<.45?mix(vec3(.30,.74,.50),vec3(.98,.80,.25),f/.45):mix(vec3(.98,.80,.25),vec3(.86,.08,.13),min((f-.45)/.45,1.)); a=.92*T.a; }
  c+=.20*step(.62,fract((way-uTime*(14.-9.*f)*max(1.,px))/max(16.,px*30.)))*step(d,w*.5); a*=uBig; if(T.b>.3){ c=mix(c,vec3(1.),.35+.25*sin(uTime*6.)); a=max(a,.9); } }
 if(uGhost>.5)a*=.30; o=vec4(c*a*e,a*e); }`
  const V_DEPTH = { wall: V_WALL, roof: V_ROOF, mark: V_MARK, box: V_BOX, tree: V_TREE, rim: V_RIM, balc: V_BALC }
  const F_NONE = `#version 300 es
precision mediump float; void main(){}`
  const F_TREESHADOW = `#version 300 es
precision mediump float; in vec2 Q; flat in vec3 S; void main(){ float a=atan(Q.y,Q.x); if(length(Q)>.80+.09*sin(a*5.+S.x*40.)+.05*sin(a*11.+S.x*90.))discard; }`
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
      this.gl = canvas.getContext('webgl2', { antialias: !MT.small || devicePixelRatio < 1.5, alpha: true, premultipliedAlpha: true, powerPreference: MT.small ? 'default' : 'high-performance', stencil: false })
      if (!this.gl) throw Error('webgl')
      this.ease = clamp(+(MT.store.get('ease21') || 0), 0, 4)
      this.programs = {}; this.time = 0; this.towers = []; this.flowShow = 0; this.flowMode = 0; this.far = 0
      this.movers = { car: { n: 0 }, bus: { n: 0 }, plane: { n: 0 }, ring: { n: 0 } }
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
      return q.u
    }
    buffer(data, usage) { const { gl } = this, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW); return b }
    // parts: [place, buffer, count, type, normalised, stride, offset, divisor, whole number]
    array(parts) { const { gl } = this, v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [i, b, n, t, norm, stride, off, div, whole] of parts) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); whole ? gl.vertexAttribIPointer(i, n, t, stride, off) : gl.vertexAttribPointer(i, n, t, !!norm, stride, off); if (div) gl.vertexAttribDivisor(i, div) } gl.bindVertexArray(null); return v }
    texture(w, h, inner, format, type, filter, data = null) { const { gl } = this, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t }

    load(town, D) {
      const { gl } = this, F = gl.FLOAT, S = gl.SHORT, US = gl.UNSIGNED_SHORT, UB = gl.UNSIGNED_BYTE, B = gl.BYTE
      this.town = town
      const P = (n, v, f) => this.program(n, v, f)
      P('sky', V_SKY, F_SKY); P('hill', V_HILL, F_HILL); P('base', V_BASE, F_BASE); P('land', V_LAND, F_LAND); P('road', V_ROAD, F_ROAD); P('wall', V_WALL, F_WALL); P('roof', V_ROOF, F_ROOF); P('mark', V_MARK, F_MARK); P('box', V_BOX, F_BOX); P('tree', V_TREE, F_TREE); P('trunk', V_TRUNK, F_TRUNK); P('zebra', V_ZEBRA, F_ZEBRA); P('rim', V_RIM, F_FACE); P('balc', V_BALC, F_BALC); P('cloud', V_CLOUD, F_CLOUD); P('car', V_CAR, F_CAR); P('spot', V_SPOT, F_SPOT); P('flow', V_FLOW, F_FLOW)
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
      this.rimB = this.buffer(town.rims); this.balcB = this.buffer(town.balc); this.parkB = this.buffer(town.parked)
      this.rimAt = (o) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.rimB); gl.vertexAttribPointer(1, 4, S, false, 20, o); gl.vertexAttribPointer(2, 1, US, false, 20, o + 8); gl.vertexAttribPointer(3, 4, B, false, 20, o + 12); gl.vertexAttribPointer(4, 4, UB, true, 20, o + 16) }
      this.rimV = this.array([[1, this.rimB, 4, S, 0, 20, 0, 1], [2, this.rimB, 1, US, 0, 20, 8, 1], [3, this.rimB, 4, B, 0, 20, 12, 1], [4, this.rimB, 4, UB, 1, 20, 16, 1]])
      { const v = [], f = (...p) => { for (const i of [0, 1, 2, 0, 2, 3]) v.push(...p[i]) }, x = 0.5; f([-x, 1, 0], [x, 1, 0], [x, 1, 1], [-x, 1, 1]); f([-x, 0, 0], [-x, 1, 0], [-x, 1, 1], [-x, 0, 1]); f([x, 1, 0], [x, 0, 0], [x, 0, 1], [x, 1, 1]); f([-x, 0, 0.13], [x, 0, 0.13], [x, 1, 0.13], [-x, 1, 0.13]); f([-x, 0, 0], [x, 0, 0], [x, 1, 0], [-x, 1, 0]); const b = this.balcB; this.balcAt = (o) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(1, 2, F, false, 16, o); gl.vertexAttribPointer(2, 1, US, false, 16, o + 8); gl.vertexAttribPointer(3, 1, S, false, 16, o + 10); gl.vertexAttribPointer(4, 4, UB, false, 16, o + 12) }; this.balcV = this.array([[0, this.buffer(new Float32Array(v)), 3, F], [1, b, 2, F, 0, 16, 0, 1], [2, b, 1, US, 0, 16, 8, 1], [3, b, 1, S, 0, 16, 10, 1], [4, b, 4, UB, 0, 16, 12, 1]]) }
      { const z = Int16Array.from({ length: 0 }), raw = window.EXTRA ? new Int16Array(Uint8Array.from(atob(window.EXTRA), (c) => c.charCodeAt(0)).buffer) : z; this.zebraN = raw.length / 4; this.zebraV = this.array([[0, quad, 2, F], [1, this.buffer(raw), 4, S, 0, 8, 0, 1]]) }
      this.baseV = this.array([[0, this.buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), 2, F]])
      this.landV = this.array([[0, this.buffer(town.ground), 3, F]]); this.landN = town.ground.length / 3
      const cap = (d) => { const b = this.buffer(d); return { v: this.array([q, [1, b, 4, F, 0, 32, 0, 1], [2, b, 4, F, 0, 32, 16, 1]]), n: d.length / 8 } }
      this.streets = cap(town.seg); this.rivers = cap(town.flow)
      this.treeB = this.buffer(town.trees); this.treeV = this.array([q, [1, this.treeB, 4, F, 0, 16, 0, 1]])
      this.hills(); this.sky(); this.shapes()
      // Streets of the traffic network, for the colours of change
      const ln = D.linkXY.length / 2, segs = []; this.linkMid = []
      { let at = 0; for (let i = 0; i < D.linkN.length; i++) { let e = 0, n = 0, way = 0, px, py; const L = D.linkL[i], w = ((L & 15) + (L >> 4)) * 1.65 + 0.4; for (let j = 0; j < D.linkN[i]; j++, at++) { e += D.linkXY[at]; n += D.linkXY[ln + at]; const x = e / 5, y = n / 5; if (j) { segs.push(px, py, x, y, w, i, way, 0); way += Math.hypot(x - px, y - py) } px = x; py = y } } }
      this.links = D.linkN.length; this.linkSeg = segs; this.extra = []
      this.flowB = this.buffer(new Float32Array(segs)); this.flowV = this.array([q, [1, this.flowB, 4, F, 0, 32, 0, 1], [2, this.flowB, 4, F, 0, 32, 16, 1]]); this.flowN = segs.length / 8
      this.state = new Uint8Array(256 * 64 * 4); this.stateT = this.texture(256, 64, gl.RGBA8, gl.RGBA, UB, gl.NEAREST, this.state)
      this.targets()
      this.resize()
      this.ready = true
      // The graphics card has it now
      for (const k of ['walls', 'roof', 'boxes', 'rims', 'balc', 'parked', 'seg', 'flow', 'ground', 'trees']) town[k] = null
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
    hills() {
      const { gl } = this, A = 180, B = 15, h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return s - Math.floor(s) }, ns = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v) }
      const bump = (a, c, w) => { let d = Math.abs(((a - c + 540) % 360) - 180); return Math.exp(-((d / w) ** 2)) }
      const P = (i, j) => { const a = (i % A) * (360 / A), r = 6900 + 21000 * Math.pow(j / B, 1.7), x = Math.sin(a * R) * r, y = Math.cos(a * R) * r, edge = step(6900, 9400, r), n = ns(x / 1700, y / 1700) * 0.6 + ns(x / 700, y / 700) * 0.4
        const ridge = Math.exp(-(((r - 11800) / 2700) ** 2)), east = bump(a, 82, 40), high = east * (1230 * ridge + 200) * (0.72 + 0.42 * n) + (150 + 330 * bump(a, 175, 60) + 210 * bump(a, 330, 70)) * n * step(7000, 12500, r) + 90 * n * n
        return [x, y, j === 0 ? -1 : high * edge - (r > 24000 ? 60 : 0)] }
      const out = []
      const tri = (a, b, c) => { let n = unit(cross(b.map((v, i) => v - a[i]), c.map((v, i) => v - a[i]))); if (n[2] < 0) n = n.map((v) => -v); for (const p of [a, b, c]) out.push(...p, ...n) }
      for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); (i + j) % 2 ? (tri(a, b, c), tri(a, c, d)) : (tri(a, b, d), tri(b, c, d)) }
      const b = this.buffer(new Float32Array(out)); this.hillV = this.array([[0, b, 3, gl.FLOAT, 0, 24, 0], [1, b, 3, gl.FLOAT, 0, 24, 12]]); this.hillN = out.length / 6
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
      { const m = maker(); m.block(-2.15, 2.15, 0.98, 0.35, 1.0, 0, 0.08, 0.14, 0.05); m.block(-1.5, 1.05, 0.9, 1.0, 1.66, 1, 0.42, 0.62, 0.2, 0); for (const s of [-1, 1]) { m.at(2.05, 2.2, s * 0.66 - 0.2, s * 0.66 + 0.2, 0.58, 0.82, 3); m.at(-2.2, -2.08, s * 0.68 - 0.2, s * 0.68 + 0.2, 0.62, 0.86, 4); for (const x of [-1.35, 1.35]) m.at(x - 0.4, x + 0.4, s * 0.84 - 0.2, s * 0.84 + 0.2, 0.02, 0.74, 2) } out.car = m.v }
      { const m = maker(); m.block(-6, 6, 1.32, 0.45, 1.35, 0); m.block(-6, 6, 1.3, 1.35, 2.5, 6); m.block(-6, 6, 1.32, 2.5, 3.1, 0, 0.1, 0.25, 0.12, 5); for (let x = -4.4; x < 5.5; x += 2) for (const s of [-1, 1]) m.at(x - 0.1, x + 0.1, s * 1.31 - 0.02, s * 1.31 + 0.02, 1.35, 2.5, 5); m.at(-3, 0.5, -0.7, 0.7, 3.1, 3.4, 5); for (const s of [-1, 1]) { m.at(5.95, 6.08, s * 0.95 - 0.2, s * 0.95 + 0.2, 0.65, 0.95, 3); m.at(-6.08, -5.95, s * 1.0 - 0.15, s * 1.0 + 0.15, 0.75, 1.15, 4); for (const x of [-3.4, 3.6]) m.at(x - 0.52, x + 0.52, s * 1.18 - 0.2, s * 1.18 + 0.2, 0.02, 1.0, 2) } out.bus = m.v }
      out.plane = this.planeShape(maker)
      { const m = maker(), N = 40, r = 26, t = 1.7; const P = (a, b) => { const c = r + Math.cos(b) * t; return [Math.sin(b) * t, Math.cos(a) * c, Math.sin(a) * c] }; for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) { const a = (i * 2 * Math.PI) / N, b = ((i + 1) * 2 * Math.PI) / N, c = (j * Math.PI) / 3, d = ((j + 1) * Math.PI) / 3; m.quad(P(a, d), P(b, d), P(b, c), P(a, c), Math.floor(i / 2.5) % 2 ? 5 : 0) } out.ring = m.v }
      for (const [k, max, l, w] of [['car', 2600, 4.4, 2], ['bus', 320, 12, 2.7], ['plane', 1, 9, 9], ['ring', 24, 1, 1]]) {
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
      list.forEach(([a, b, c, d], i) => { all.push(a, b, c, d, 4.2, this.links + i, 0, 0); const l = Math.hypot(c - a, d - b); add.push(a, b, c, d, 3.7, 2, 0, l) })
      gl.bindBuffer(gl.ARRAY_BUFFER, this.flowB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all), gl.DYNAMIC_DRAW); this.flowN = all.length / 8
      const F = gl.FLOAT, b = this.buffer(new Float32Array(add)); this.newRoads = { v: this.array([[0, this.quad, 2, F], [1, b, 4, F, 0, 32, 0, 1], [2, b, 4, F, 0, 32, 16, 1]]), n: add.length / 8 }
    }
    showState() { const { gl } = this; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.stateT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 64, gl.RGBA, gl.UNSIGNED_BYTE, this.state) }

    /* ---- light of the hour ---- */
    setTime(minutes, day) {
      const s = MT.sunAt(minutes, day), up = s.up
      this.sunUp = up
      this.night = step(1.5, -7, up); this.low = step(22, 2, up) * (1 - step(-3, -9, up)); this.sunny = step(-0.6, 3.5, up)
      const v = MT.sunVector({ up: Math.max(up, 5.5), az: s.az })
      this.sunReal = MT.sunVector(s)
      // At night the moon gives the light, from the other side
      this.moon = unit([-0.45, 0.62, 0.62])
      this.sun = v
      const A = this.low, C = this.night, golden = step(9, 0, up) * (1 - step(-2, -8, up))
      this.light = mixv(mixv([1.58, 1.51, 1.37], [1.74, 1.42, 1.04], A), [1.95, 1.30, 0.82], golden)
      this.shadeC = mixv(mixv(mixv([0.67, 0.70, 0.745], [0.68, 0.675, 0.705], A), [0.66, 0.605, 0.62], golden), [0.175, 0.215, 0.315], C)
      this.haze = mixv(mixv(mixv([0.80, 0.87, 0.92], [0.92, 0.85, 0.76], A * 0.8), [0.93, 0.70, 0.55], golden), [0.075, 0.095, 0.18], C)
      this.skyC = mixv(mixv(mixv([0.31, 0.56, 0.84], [0.42, 0.60, 0.80], A), [0.40, 0.47, 0.66], golden), [0.022, 0.035, 0.10], C)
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
      this.eye = eye; this.axes = { f, r, t }; this.kx = a; this.ky = b; this.dist = d
      const row = (v, m) => [v[0] / m, v[1] / m, v[2] / m, -dot(v, eye) / m], X = row(r, a), Y = row(t, b), Z = row(f, 1)
      this.vp = new Float32Array([X[0], Y[0], Z[0] * A, Z[0], X[1], Y[1], Z[1] * A, Z[1], X[2], Y[2], Z[2] * A, Z[2], X[3], Y[3], Z[3] * A + B, Z[3]])
      const n = [[f[0], f[1], f[2], -dot(f, eye) - near]]
      for (const [ax, m] of [[r, a], [t, b]]) for (const g of [1, -1]) { const q = [0, 1, 2].map((i) => f[i] * m + g * ax[i]), l = Math.hypot(...q); n.push([q[0] / l, q[1] / l, q[2] / l, -dot(q, eye) / l]) }
      this.planes = n
    }
    // A point of the city on the screen: [x, y, distance] or null
    see(e, n, u) { const d = [e - this.eye[0], n - this.eye[1], u - this.eye[2]], { f, r, t } = this.axes, z = dot(d, f); return z < 1 ? null : [this.w / 2 * (1 + dot(d, r) / z / this.kx), this.h / 2 * (1 - dot(d, t) / z / this.ky), z] }
    ray(x, y) { const { f, r, t } = this.axes, a = ((x / this.w) * 2 - 1) * this.kx, b = (1 - (y / this.h) * 2) * this.ky; return unit([0, 1, 2].map((i) => f[i] + r[i] * a + t[i] * b)) }
    inView(q, planes) { for (const [a, b, c, d] of planes) if (a * (a > 0 ? q.e1 : q.e0) + b * (b > 0 ? q.n1 : q.n0) + c * (c > 0 ? q.h : 0) + d < 0) return false; return true }

    common(u, sampler) {
      const { gl } = this
      if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, this.vp)
      if (u.uEye) gl.uniform3fv(u.uEye, this.eye)
      if (u.uSun) gl.uniform3fv(u.uSun, this.night > 0.6 ? this.moon : this.sun)
      for (const [k, v] of [['uLight', this.light], ['uShade', this.shadeC], ['uHaze', this.haze], ['uSky', this.skyC]]) if (u[k]) gl.uniform3fv(u[k], v)
      for (const [k, v] of [['uNight', this.night], ['uLow', this.low], ['uTime', this.time], ['uFog', this.fog], ['uSunny', this.sunny], ['uShadowOn', this.ease < 4 && this.sunny > 0.02 ? 1 : 0], ['uTexel0', 1 / this.m0.n], ['uTexel1', 1 / this.m1.n], ['uSoft', Math.max(1.2 / this.m0.n, 0.22 / (this.m0.half || 400))], ['uDetail', 1]]) if (u[k]) gl.uniform1f(u[k], v)
      if (u.uScreen) gl.uniform2f(u.uScreen, 0, (this.ky * 2) / this.canvas.height)
      if (u.uS0) { gl.uniformMatrix4fv(u.uS0, false, this.m0.vp); gl.uniform4f(u.uNear, 0, 0, 0, this.m0.push) }
      if (u.uS1) gl.uniformMatrix4fv(u.uS1, false, this.m1.vp)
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
        const far = m === this.m1, set = (n) => { const u = this.use(n); gl.uniformMatrix4fv(u.uVP, false, m.vp); if (u.uSun) gl.uniform3fv(u.uSun, S); if (u.uFlat) gl.uniform1f(u.uFlat, 1); return u }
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
      const main = pre === ''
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
      set(pre + 'mark'); gl.bindVertexArray(this.mark); gl.drawArrays(gl.TRIANGLES, 0, this.markN)
      if (!far) { set(pre + 'box'); gl.bindVertexArray(this.boxV); for (const [q, s] of seen) if (q.bn && (!main || q.near < 2200) && s >= 1) { gl.bindBuffer(gl.ARRAY_BUFFER, this.boxB); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, q.b * 32); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, q.b * 32 + 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, q.bn) } }
      // Small things only where they can be seen: roof edges, balconies, parked cars
      const less = [1, 0.8, 0.6, 0.4, 0.25][this.ease] * (this.small ? 0.5 : 1), near = (d) => (q) => (main ? q.near < d * less : far ? false : this.away(q) < Math.min(d, 900) * less)
      if (!far) {
        set(pre + 'rim'); gl.bindVertexArray(this.rimV); for (const [q] of seen) if (q.mn && near(1900)(q)) { this.rimAt(q.m * 20); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, q.mn) }
        set(pre + 'balc'); gl.bindVertexArray(this.balcV); for (const [q] of seen) if (q.cn && near(1000)(q)) { this.balcAt(q.c * 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, q.cn) }
        set(pre + 'box'); gl.bindVertexArray(this.boxV); gl.bindBuffer(gl.ARRAY_BUFFER, this.parkB); for (const q of town.parks) { if (!share(q)) continue; if (main) q.near = this.away(q); if (near(1000)(q)) { gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, q.b * 32); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, q.b * 32 + 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, q.bn) } }
      }
      set(pre + 'tree'); gl.bindVertexArray(this.treeV); gl.bindBuffer(gl.ARRAY_BUFFER, this.treeB)
      const thin = [1, 1, 0.8, 0.6, 0.45][this.ease]
      for (const q of town.woods) { let s = share(q); if (s <= 0) continue; const D = main ? this.away(q) : 0; s = (main ? clamp((this.small ? 1100 : 3400) / Math.max(D, 1), this.small ? 0.2 : 0.35, 1) : far ? 0.5 : 1) * thin; gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, q.t * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(q.tn * s)) }
      if (main) { set('trunk'); for (const q of town.woods) if (share(q) > 0 && this.away(q) < 620) { gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, q.t * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, q.tn) } }
    }
    away(q) { const x = clamp(this.eye[0], q.e0, q.e1) - this.eye[0], y = clamp(this.eye[1], q.n0, q.n1) - this.eye[1]; return Math.hypot(x, y, this.eye[2]) }

    render(dt, alone) {
      const { gl } = this
      if (this.lost) return
      this.time += dt
      if (this.canvas.clientWidth !== this.w || this.canvas.clientHeight !== this.h) this.resize()
      this.fog = (this.small ? 2.6 : 1) * mix(0.000066, 0.000090, Math.max(this.low, this.night)) * mix(1, 0.42, clamp((this.eye[2] - 900) / 4500, 0, 1)) // looking down from high up the air is thinner
      if (!alone) this.shadows()
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.m0.t); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.m1.t); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.hA.t); gl.activeTexture(gl.TEXTURE0)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height)
      gl.clearColor(...(alone ? [0, 0, 0, 0] : [...this.haze, 1])); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      const set = (n) => this.common(this.use(n)), alpha = () => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA) }
      let u
      if (!alone) {
        gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE)
        u = set('sky'); const { f, r, t } = this.axes; gl.uniform3fv(u.uZ, f); gl.uniform3fv(u.uX, r.map((v) => v * this.kx)); gl.uniform3fv(u.uY, t.map((v) => v * this.ky)); gl.uniform3fv(u.uSun, this.sunReal); if (u.uMoon) gl.uniform3fv(u.uMoon, this.moon); gl.bindVertexArray(this.skyV); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        // The hills are behind everything, so they only need depth among themselves
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); set('hill'); gl.bindVertexArray(this.hillV); gl.drawArrays(gl.TRIANGLES, 0, this.hillN)
        gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.depthMask(false)
        set('base'); gl.bindVertexArray(this.baseV); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        set('land'); gl.bindVertexArray(this.landV); gl.drawArrays(gl.TRIANGLES, 0, this.landN)
        alpha()
        const caps = (c, grow, a, b) => { u = set('road'); gl.uniform1f(u.uGrow, grow); gl.uniform2f(u.uKinds, a, b); gl.bindVertexArray(c.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, c.n) }
        caps(this.rivers, 0, 6, 6); if (this.dist < (this.small ? 1500 : 2600)) caps(this.streets, 1.9, 0, 5); caps(this.streets, 0, 0, 5); if (this.newRoads?.n) { caps(this.newRoads, 1.9, 0, 5); caps(this.newRoads, 0, 0, 5) }
        if (this.zebraN && this.dist < 2400) { set('zebra'); gl.bindVertexArray(this.zebraV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.zebraN) }
        gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true)
        const lod = this.small ? 1300 : 4200, cut = [1, 0.9, 0.7, 0.55, 0.42][this.ease]
        this.city(set, '', (q) => { if (!this.inView(q, this.planes)) return 0; q.near = this.away(q); return q.near < lod * cut ? 1 : q.near > (this.small ? 4300 : 1e9) ? 0 : clamp((lod * cut) / q.near, 0.30, 0.9) }, false)
        if (this.flowShow > 0.01 || this.marked) {
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); u = set('flow'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.stateT); gl.uniform1i(u.uState, 0); gl.uniform1f(u.uBig, this.flowShow); gl.uniform1f(u.uMode, this.flowMode); gl.bindVertexArray(this.flowV)
          gl.uniform1f(u.uGhost, 1); gl.depthFunc(gl.GREATER); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.flowN); gl.uniform1f(u.uGhost, 0); gl.depthFunc(gl.LEQUAL); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.flowN)
        }
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); set('spot')
        for (const k of ['car', 'bus']) { const m = this.movers[k]; if (m.n) { gl.bindVertexArray(m.s); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.n) } }
        gl.disable(gl.BLEND); gl.depthMask(true)
      }
      for (const k of ['car', 'bus', 'ring', 'plane']) {
        const m = this.movers[k]; if (!m.n || (alone && (k === 'car' || k === 'bus'))) continue
        gl.enable(gl.DEPTH_TEST); u = set('car'); gl.uniform1f(u.uAlone, alone || k === 'plane' ? 1 : 0); gl.bindVertexArray(m.v)
                gl.uniform1f(u.uHull, 0); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.k, m.n)
      }
      const high = this.eye[2], cl = alone ? 0 : this.dist > 1500 && high > 900 && !this.flying ? 0 : 1
      if (cl && this.ease < 4 && !this.small) { // clouds, far ones first
        const n = this.clouds.length / 4, w = (x) => ((((x + this.time * 5 + 16000) % 32000) + 32000) % 32000) - 16000, id = (this.cloudOrder ||= [...Array(n).keys()])
        if (!(this.cloudTick = ((this.cloudTick || 0) + 1) % 20) || !this.cloudData) { const d = id.map((i) => Math.hypot(w(this.clouds[i * 4]) - this.eye[0], this.clouds[i * 4 + 1] - this.eye[1])); const o = id.slice().sort((a, b) => d[b] - d[a]); this.cloudData = new Float32Array(o.flatMap((i) => this.clouds.slice(i * 4, i * 4 + 4))); gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.cloudData) }
        alpha(); gl.depthMask(false); gl.enable(gl.DEPTH_TEST); u = set('cloud'); gl.uniform1f(u.uClouds, this.flying ? 1 : clamp((1200 - high) / 400, 0, 1)); gl.bindVertexArray(this.cloudV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.depthMask(true); gl.disable(gl.BLEND)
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
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); this.common(this.use('smoke')); gl.bindVertexArray(s.p); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.n); gl.depthMask(true); gl.disable(gl.BLEND)
    }
  }
  MT.towerRing = (t) => { const c = Math.cos(t.a || 0), s = Math.sin(t.a || 0), w = t.w / 2, d = t.d / 2; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, y]) => [t.e + x * c - y * s, t.n + x * s + y * c]) }
  MT.Toy = Toy
})()
