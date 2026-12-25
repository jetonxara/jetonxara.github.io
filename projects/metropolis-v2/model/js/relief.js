// Relief: Tirana as a lit scale model. Every tile of the map is a small 3D render of the mapped city, made on the
// graphics card while you look: real sun shadows, light from the sky between the houses, leaves, balconies, roofs.
// A finished tile is kept as a picture together with its height, so moving the map costs nothing and cars can pass
// behind buildings. No aerial photo and no generated picture is used.
;(function (M, T) {
  'use strict'
  const SE = 0.64, CE = 0.768, CHUNK = 240, TILE = 512, FLOOR = 16
  const TURN = [[-0.5, 0.8660254], [0.8660254, 0.5], [0.5, -0.8660254], [-0.8660254, -0.5]]
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
  const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2)
  const MAT = { WALL: 0, SHOP: 1, FLAT: 2, TILES: 3, PLAIN: 4, GLASS: 5, SOLAR: 6, ROAD: 7, LINES: 8, ZEBRA: 9, PAVE: 10, PATH: 11, GRASS: 12, WATER: 13, PLAZA: 14, BASE: 15, CAR: 16, RAIL: 17, METAL: 18, MOSAIC: 19, SQUARE: 20, PITCH: 21, SEATS: 22, ARENA: 23, PIXELS: 24, STONE: 25, LEAD: 26, LAMP: 27, LATTICE: 28, CLOCK: 29 }
  const PAINT = ['#ece2cc', '#e3cfae', '#d9b391', '#ead9ab', '#d3d7c9', '#e8e4da', '#cbd3da', '#dfc9ba', '#f1ece1', '#cfbfa6', '#bdaf9f', '#eee6d2', '#d8b29c', '#e6ddd0', '#d9d3c8', '#efe9dc'].map(lin)
  const RAMA = ['#d98a3d', '#c4553f', '#5f8f7b', '#e0b64c', '#7d9cb5', '#b8697a'].map(lin)
  const ROOF = ['#b9b2a6', '#a9a49b', '#c6bfb2', '#9c978f', '#b7a08e', '#a8897a', '#d0cbc2', '#8f9492'].map(lin)
  const CLAY = ['#b4694a', '#a85c40', '#bd7a58', '#9d5a43', '#b7805f', '#a66a50'].map(lin)
  const WHITE = lin('#e9e6df'), GREY = lin('#9a9a97')
  const dice = (a, b, c) => {
    let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0
    h = (h ^ (h >>> 13)) >>> 0
    h = Math.imul(h, 0x5bd1e995) >>> 0
    h = (h ^ (h >>> 15)) >>> 0
    return (h % 4096) / 4096
  }

  /* ------------------------------------------------------------------ shaders */
  const common = `
  precision highp float; precision highp sampler2DArray;
  uniform mat4 V; uniform vec3 S,R,U,F; uniform float night,px,pass;`
  const meshVS = `${common}
  attribute vec4 info; attribute vec3 tint; attribute vec3 nrm;
  varying vec3 p3,n3,col; varying vec2 st; varying vec4 inf;
  void main(){ p3=position; n3=nrm; col=tint; st=uv; inf=info; gl_Position=V*vec4(position,1.); }`
  const instVS = `${common}
  attribute vec4 iA,iB,iC; attribute vec3 nrm; attribute float part;
  varying vec3 p3,n3,col; varying vec2 st; varying vec4 inf;
  void main(){
   vec3 q=position; float taper=iB.w==17.?0.:iC.w; bool body=iB.w!=16.&&iB.w!=17.;
   if(taper<0.)q.xz*=1.+taper*q.y; 
   q*=iB.xyz; if(taper>0.)q.y+=taper*(q.z+iB.z*.5);
   float c=cos(iA.w),s=sin(iA.w); vec3 n=normalize(nrm/max(iB.xyz,vec3(.001)));
   if(taper>0.)n=normalize(n-vec3(0.,0.,taper)*max(n.y,0.));
   p3=vec3(iA.x+c*q.x-s*q.z,iA.y+q.y,iA.z+s*q.x+c*q.z); n3=vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z);
   col=iC.rgb; st=abs(n.x)>.7?vec2(q.z,q.y):abs(n.y)>.7?q.xz:vec2(q.x,q.y); inf=vec4(iB.w,iB.w==17.&&part>1.5?iC.w:part,iB.x,iB.y);
   gl_Position=V*vec4(p3,1.); }`
  const treeVS = `${common}
  attribute vec4 iA,iB; varying vec3 p3,col; varying vec2 st; varying float size,cell;
  void main(){ float id=abs(iB.x)-1.; cell=id; vec2 c=position.xy; float foot=id>23.5&&id<27.5?.27:.08; float s=iA.w; size=s;
   vec3 b=iA.xyz; col=iB.yzw;
   if(pass<.5) p3=b+R*(c.x-.5)*s+U*(c.y-foot)*s;
   else if(pass<1.5) p3=b+R*(c.x-.5)*s+U*(c.y-foot)*s*(id>16.5&&id<19.5?1.1:.95)+S*(.45*S.y-.30)*s;
   else p3=b+vec3((c.x-.5)*s,s*.66,(c.y-.5)*s);
   vec2 t=vec2(iB.x<0.?1.-c.x:c.x,1.-c.y); t=clamp(t,.004,.996); st=(vec2(mod(id,8.),floor(id/8.))+t)/vec2(8.,4.);
   if(pass>1.5)st=c; gl_Position=V*vec4(p3,1.); }`
  const light = `
  uniform sampler2D shadowMap,topMap,grain; uniform mat4 sunM; uniform vec4 topBox; uniform vec3 sunC,skyC,gndC,lowC; uniform vec2 shPx;
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  float sunlit(vec3 p,vec3 n,float off){
   float nl=dot(n,S); vec3 q=(sunM*vec4(p+n*off+S*off*.6,1.)).xyz*.5+.5; float a=ign(gl_FragCoord.xy)*6.2832,l=0.;
   for(int i=0;i<14;i++){ float r=sqrt((float(i)+.5)/14.),t=a+float(i)*2.39996; l+=step(q.z,texture2D(shadowMap,q.xy+vec2(cos(t),sin(t))*r*shPx).r); }
   return l/14.; }
  float topAt(vec2 p){ return 165.-texture2D(topMap,(p-topBox.xy)*topBox.zw).r*170.; }
  // Share of the sky that a point can see
  float sky(vec3 p,vec3 n){
   float a=ign(gl_FragCoord.yx+7.)*6.2832,j=.65+.7*ign(gl_FragCoord.xy+31.),s=0.; vec2 b=p.xz+n.xz*.9;
   for(int i=0;i<9;i++){ float t=a+float(i)*.69813; vec2 d=vec2(cos(t),sin(t)); float h=0.;
    for(int k=0;k<4;k++){ float r=(k==0?1.1:k==1?3.4:k==2?9.:24.)*j; float y=topAt(b+d*r)-p.y-.12; h=max(h,y/sqrt(y*y+r*r)); }
    s+=1.-h*h; }
   return s/9.; }
  vec3 shine(vec3 alb,vec3 p,vec3 n,float sh,float ao){
   float nl=max(dot(n,S),0.); float up=.5+.5*n.y;
   vec3 amb=mix(gndC,skyC,up)*ao+lowC*(1.-up*.6)*(.35+.65*ao);
   return alb*(sunC*nl*sh+amb); }
  vec3 film(vec3 c){ c*=.88; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
  vec4 done(vec3 c,float y){ return vec4(film(c),sqrt(clamp(y,0.,150.)/150.)); }`
  const cityFS = `${common}
  varying vec3 p3,n3,col; varying vec2 st; varying vec4 inf;
  uniform sampler2DArray upC,upM,gdC,gdM,floorC; uniform sampler2D townMap; uniform vec4 townBox;
  ${light}
  float dice(uint a,uint b,uint c){ uint h=(a*73856093u)^(b*19349663u)^(c*83492791u); h^=h>>13; h*=0x5bd1e995u; h^=h>>15; return float(h%4096u)/4096.; }
  float g1(vec2 p){ return texture2D(grain,p).r; } float g2(vec2 p){ return texture2D(grain,p).g; }
  vec3 L(vec3 c){ return pow(c,vec3(2.2)); }
  vec3 lay(float id,vec2 p,float m){ vec3 a=L(texture(floorC,vec3(p/m,id)).rgb),b=L(texture(floorC,vec3(p.yx*.23/m+.37,id)).rgb); return a*.65+b*.35; }
  float window(uint id,float i,float j,float h,float len,float r){
   float style=dice(id,7u,1u), c=dice(id,uint(i),99u+uint(len*4.));
   if(h>26.&&style>.62)return style>.80?14.:15.;
   if(h>8.5&&len>5.&&c<.46){ if(r<.13)return 7.; if(r<.26)return 8.; return style<.3?4.:style<.5?5.:style<.62?6.:style<.8?4.:5.; }
   if(c>.93)return 9.; if(style<.2&&r<.8)return 13.;
   return r<.36?0.:r<.54?1.:r<.63?2.:r<.8?3.:r<.94?11.:12.; }
  // Small stones laid next to each other, each with its own shade. x: cell noise, y: joint
  vec2 stones(vec2 p,float m){ vec2 q=p/m,i=floor(q),f=fract(q); float d=9.,e=9.,id=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y); float a=dice(uint(int(i.x+g.x)+60000),uint(int(i.y+g.y)+60000),3u),b=dice(uint(int(i.x+g.x)+60000),uint(int(i.y+g.y)+60000),9u); vec2 r=g+vec2(a,b)*.75-f; float l=dot(r,r); if(l<d){e=d;d=l;id=fract(a*7.3+b*3.1);}else if(l<e)e=l; } return vec2(id,sqrt(e)-sqrt(d)); }
  void main(){
   float m=floor(inf.x+.5); vec3 n=normalize(n3); if(m>6.5&&m<15.5||m==20.||m==21.)n=vec3(0.,1.,0.);
   if(m==17.&&inf.y>.5){ // railing bars, solid parapet or glass
    float k=inf.y; if(k>2.5&&k<3.5&&fract(st.x/.26)<.5&&fract(p3.y/1.02)>.12)discard; }
   if(pass>.5){ gl_FragColor=vec4(1.); return; }
   uint id=uint(inf.y+.5); float len=inf.z,h=inf.w,s=dice(id,3u,5u),off=.12+px*.5; vec3 c=col,glow=vec3(0.); float gloss=0.,ao=-1.,wet=0.,shade=1.;
   float big=g1(p3.xz*.011),mid=g1(p3.xz*.05+.3),fine=g2(p3.xz*.31);
   if(m<1.5){
    bool shop=m>.5; vec2 w=st; float gh=shop?4.1:3.3,fl=floor((h-gh)/3.1+.5),tall=0.; if(fl<.5){gh=h;fl=0.;}else tall=(h-gh)/fl;
    vec3 k,q; vec2 dx=dFdx(w),dy=dFdy(w); float r,level,glassy=0.;
    if(w.y>gh){
     float na=max(1.,floor(len/3.2+.5)),cw=len/na; vec2 g=vec2(w.x/cw,(w.y-gh)/tall); float i=clamp(floor(g.x),0.,na-1.),j=clamp(floor(g.y),0.,fl-1.); vec2 f=g-vec2(i,j);
     r=dice(id*31u+uint(len*4.),uint(i),uint(j)); float t=window(id,i,j,h,len,r); if(len<2.4){t=10.;f.x*=.3;} glassy=step(13.5,t);
     if(t==4.||t==8.)t=16.; else if(t==5.)t=17.; else if(t==6.)t=18.;
     vec2 z=vec2(1./cw,-1./tall)*.75; vec3 u=vec3(f.x,1.-f.y,t); k=textureGrad(upC,u,dx*z,dy*z).rgb; q=textureGrad(upM,u,dx*z,dy*z).rgb; level=j+1.;
     // Painted blocks, as Tirana has them since 2000
     float art=dice(id,51u,2u); if(h>11.&&h<34.&&art>.74){ vec3 a=art>.95?vec3(.62,.24,.10):art>.91?vec3(.62,.44,.10):art>.87?vec3(.14,.30,.25):art>.82?vec3(.47,.11,.08):vec3(.20,.31,.42);
      float style=dice(id,52u,4u); float on=style<.35?step(.5,fract((i+j)*.25)):style<.65?step(.5,fract(floor(i/2.)*.5)):step(.55,dice(id,uint(floor(i/2.)),uint(floor(j/2.)))); c=mix(c,a,on*.72); }
    }else{
     float na=max(1.,floor(len/6.4+.5)),cw=len/na; vec2 g=vec2(w.x/cw,w.y/gh); float i=clamp(floor(g.x),0.,na-1.); vec2 f=vec2(g.x-i,g.y); r=fract(dice(id*17u+uint(len*4.),3u,77u)+i*.618); float t=11.;
     if(shop)t=r<.17?0.:r<.23?1.:r<.36?2.:r<.45?3.:r<.53?4.:r<.63?5.:r<.70?8.:r<.77?9.:r<.84?10.:r<.93?6.:7.; else if(na>1.5&&i==floor(na*.5))t=6.; else if(r<.16)t=7.; else if(r>.86)t=6.;
     if(len<3.4){t=11.;f.x=.02+f.x*.06;f.y=mix(.16,1.,f.y);}
     vec2 z=vec2(1./cw,-1./gh)*.75; vec3 u=vec3(f.x,1.-f.y,t); k=textureGrad(gdC,u,dx*z,dy*z).rgb; q=textureGrad(gdM,u,dx*z,dy*z).rgb; level=0.; }
    k=L(k); if(glassy>.5)k+=q.g*mix(vec3(.055,.075,.095),vec3(.10,.125,.15),r); float run=g2(vec2(w.x*.09+s*3.,w.y*.006)),blot=g1(vec2(w.x*.021+s*9.,w.y*.017));
    vec3 coat=c*(.80+.34*blot)*(1.-.30*smoothstep(.52,.95,run)*smoothstep(0.,7.,h-gh))*mix(.74,1.,smoothstep(0.,1.6,w.y+blot));
    coat*=1.-.25*smoothstep(h-.7,h,w.y); if(fl>.5)coat*=1.-.16*smoothstep(.93,1.,fract((w.y-gh)/max(tall,.1)))*step(gh,w.y);
    c=k*mix(vec3(1.),coat*1.25,q.r); gloss=q.g*.9;
    float on=level>.5?step(.58,dice(id+5u,uint(r*4096.),11u)):step(.25,r); vec3 warm=mix(vec3(1.,.44,.13),vec3(.95,.66,.36),fract(r*17.)); glow=warm*q.g*on*(level>.5?.42:1.15)*(.5+.9*fract(r*7.3))+k*q.b*on*.6;
   }else if(m==2.){ float ln=min(smoothstep(.0,.10,abs(fract(p3.x*.16+s)-.5)*6.-.1),1.); c*=.70+.48*big+.18*(mid-.5); float st2=smoothstep(.55,.70,g1(p3.xz*.024+s*5.)); c=mix(c,c*vec3(.60,.58,.55),st2*.75); c*=.90+.20*fine; c*=mix(.92,1.,ln); }
   else if(m==3.){ vec3 t=L(texture(floorC,vec3(st/3.0,4.)).rgb); float g=dot(t,vec3(.4,.4,.2)); c=mix(c,t*1.1,.35)*(.52+1.9*g); c=mix(c,vec3(dot(c,vec3(.35,.45,.2))),.26); c=mix(c,c*vec3(.62,.60,.56),smoothstep(.5,.72,g1(p3.xz*.04+s))*.6); }
   else if(m==4.){ float run=g2(vec2(dot(p3.xz,vec2(.09,.07)),p3.y*.006)); c*=.84+.24*g1(p3.xz*.03+p3.y*.02); if(abs(n.y)<.5)c*=1.-.18*smoothstep(.55,.95,run); glow=c*vec3(1.,.60,.28)*1.1*exp(-p3.y*.09)*step(abs(n.y),.6); }
   else if(m==5.){ vec2 g=st/vec2(1.55,3.4); vec2 f=fract(g); vec2 fw=fwidth(g); float r=dice(uint(int(floor(g.x))+4000),uint(int(floor(g.y))+90),id); float bar=max(1.-smoothstep(.05,.05+fw.x*1.5,f.x),1.-smoothstep(.17,.17+fw.y*1.5,f.y)); c=mix(c*(.55+.7*r),mix(c,vec3(.62),.55),bar*.75); gloss=(1.-bar)*1.2; glow=vec3(1.,.68,.36)*step(.62,r)*(1.-bar)*.8; }
   else if(m==6.){ vec2 f=abs(fract(st/vec2(1.05,1.7))-.5); c=mix(vec3(.018,.036,.085),vec3(.35),step(.465,max(f.x,f.y))); gloss=.8; }
   else if(m==7.||m==8.){ vec3 a=lay(0.,p3.xz,4.)*vec3(.66,.68,.72); a*=.74+.46*big; float pt=smoothstep(.60,.64,g1(p3.xz*.017+.21)); a=mix(a,a*.72,pt); 
     c=a; if(m==8.){ // st: along, across. inf: ,total lanes,lane width, one way
      float tot=inf.y,lw=inf.z,w=tot*lw*.5,sd=st.y+w,ln=floor(sd/lw+.5),d=abs(sd-ln*lw),aa=fwidth(st.y)*.7,ink=0.;
      bool inner=ln>.5&&ln<tot-.5; if(inner){ bool centre=inf.w<.5&&abs(ln-floor(tot*.5+.6))<.5; ink=(1.-smoothstep(.08,.08+aa,d))*(centre?1.:step(fract(st.x/8.),.42)); }
      ink=max(ink,1.-smoothstep(.07,.07+aa,abs(abs(st.y)-w+.15))); float wear=abs(abs(fract(sd/lw)-.5)*lw-.75); c*=1.-.15*(1.-smoothstep(.1,.5,wear));
      c=mix(c,vec3(.72,.71,.67),ink*(.45+.5*g2(p3.xz*.07))); }
     vec2 t=vec2(mod(st.x,30.)-15.,abs(st.y)-inf.z*inf.y*.5); glow=vec3(1.,.55,.22)*c*3.2*exp(-dot(t,t)*.009); }
   else if(m==9.){ c=lay(0.,p3.xz,4.)*vec3(.62,.64,.68); float f=fract(st.y/.95); c=mix(c,vec3(.74,.73,.70),smoothstep(.0,.06,f)*(1.-smoothstep(.5,.56,f))*(.55+.4*g2(p3.xz*.09))); glow=c*vec3(1.,.6,.3)*.9; }
   else if(m==10.){ vec3 a=lay(1.,p3.xz,3.2); c=a*vec3(.82,.78,.72)*(.76+.42*big); glow=c*vec3(1.,.55,.24)*(1.1); }
   else if(m==11.){ c=lay(1.,p3.xz,2.4)*vec3(.96,.86,.70)*(.8+.35*mid); }
   else if(m==12.){ vec3 a=lay(2.,p3.xz,5.); a=mix(a,vec3(dot(a,vec3(.33))),.30)*vec3(1.12,.98,1.05); float dry=smoothstep(.42,.66,g1(p3.xz*.0085)),bare=smoothstep(.62,.74,g1(p3.xz*.021+.6)); c=mix(a*vec3(1.05,1.12,.85),vec3(.23,.22,.075)*(.7+.6*fine),dry*.55); c=mix(c,vec3(.27,.215,.135)*(.7+.5*mid),bare*.75); c*=.70+.55*mid; }
   else if(m==13.){ float w=g1(p3.xz*.06)+g1(p3.zx*.021+.4); c=mix(vec3(.035,.085,.075),vec3(.075,.13,.10),w*.5); n=normalize(n+vec3(g2(p3.xz*.2)-.5,0.,g2(p3.zx*.23)-.5)*.12); gloss=1.; }
   else if(m==14.){ vec3 a=lay(1.,p3.xz,4.2); c=a*vec3(1.,.92,.82)*(.78+.35*big); glow=c*vec3(1.,.6,.3)*.6; }
   else if(m==20.){ vec2 v=stones(p3.xz,.62); vec2 v2=stones(p3.xz+40.,3.4); float t=v.x; vec3 a=t<.16?vec3(.47,.36,.29):t<.34?vec3(.40,.34,.29):t<.5?vec3(.52,.47,.40):t<.64?vec3(.32,.28,.26):t<.78?vec3(.45,.30,.25):t<.9?vec3(.58,.54,.47):vec3(.25,.23,.23);
     float pink=smoothstep(70.,5.,length(p3.xz-vec2(-4.,-18.))+40.*(big-.5)); a=mix(a,a*vec3(1.12,.84,.77),pink); c=a*(.84+.16*smoothstep(.02,.12,v.y))*(.80+.18*v2.x)*(.84+.26*big)*vec3(.98,1.,1.); gloss=.06; glow=c*vec3(1.,.62,.34)*.75; }
   else if(m==21.){ float b=step(.5,fract(st.x/11.)); c=vec3(.07,.20,.035)*(.9+.35*b)*(.85+.3*fine); vec2 a=abs(st); float l=min(abs(a.y-34.),abs(a.x-52.5)); if(a.x>52.6||a.y>34.1)l=9.; l=min(l,abs(length(st)-9.15)); if(a.y<34.)l=min(l,a.x); if(a.x<52.5&&a.x>35.8)l=min(l,abs(a.y-20.16)); if(a.y<20.2)l=min(l,abs(a.x-36.)); c=mix(c,vec3(.8),1.-smoothstep(.09,.09+px,l)); glow=c*1.3; }
   else if(m==22.){ float row=fract(st.y/.8); float r=dice(uint(int(st.x/.55)+9000),uint(int(st.y/.8)+90),3u); c=mix(col,col*.55,step(.62,row))*(.75+.4*r); }
   else if(m==23.){ vec2 q=st/vec2(3.6,3.1); vec2 i=floor(q),f=fract(q); bool up=mod(i.x+i.y,2.)<1.; float t=(up?step(f.y,f.x):step(1.-f.y,f.x)); float r=dice(uint(int(i.x)+5000),uint(int(i.y)+50),uint(t+2.)); c=r<.42?vec3(.30,.022,.022):r<.66?vec3(.035):r<.86?vec3(.16):vec3(.33); gloss=.12; glow=c*.7; }
   else if(m==24.){ vec2 q=st/vec2(3.1,3.3); vec2 i=floor(q),f=fract(q),fw=fwidth(q); float r=dice(uint(int(i.x)+5000),uint(int(i.y)+50),id); float a=(smoothstep(.13,.13+fw.x,f.x)-smoothstep(.87-fw.x,.87,f.x))*(smoothstep(.16,.16+fw.y,f.y)-smoothstep(.84-fw.y,.84,f.y)); c=mix(col*(.88+.2*g1(st*.03)),vec3(.035,.05,.065)*(1.+r),a); gloss=a; glow=vec3(1.,.56,.24)*a*step(.62,r)*(.35+.9*fract(r*9.)); }
   else if(m==25.){ c*=.80+.30*g1(st*.05+.2)+.10*(g2(st*.6)-.5); vec2 q=st/vec2(1.3,.62); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); c*=1.-.18*max(1.-smoothstep(.02,.07,f.x),1.-smoothstep(.03,.10,f.y)); glow=c*vec3(1.,.66,.34)*1.5*exp(-p3.y*.055); }
   else if(m==26.){ c*=.8+.35*g1(p3.xz*.12+p3.y*.05); gloss=.35; glow=c*vec3(1.,.7,.4)*.35; }
   else if(m==28.){ vec2 q=st/vec2(4.2,3.4); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float a=step(.16,f.x)*step(f.x,.84)*step(.25,f.y)*step(f.y,.86); c=mix(col,vec3(.03,.035,.04),a); gloss=a*.8; glow=vec3(1.,.66,.34)*a*.4; }
   else if(m==29.){ c=vec3(.85); vec2 q=st; glow=vec3(1.,.9,.7); }
   else if(m==27.){ c=vec3(.12); }
   else if(m==18.){ c*=.8+.3*mid; gloss=.4; }
   else if(m==17.){ if(inf.y>3.5){ c=vec3(.20,.29,.29); gloss=.5; } else if(inf.y>2.5) c=vec3(.05); else c*=.86+.2*fine; }
   else if(m==16.){ float t=inf.y; if(t>.5&&t<1.5){c=vec3(.014,.018,.022);gloss=1.;} else if(t>1.5&&t<2.5)c=vec3(.012); else if(t>2.5&&t<3.5){c=vec3(.8);glow=vec3(0.);} else if(t>3.5)c=vec3(.30,.012,.01); else gloss=.45; }
   else if(m==19.){ // the mosaic: a crowd in ochre, red and grey on a pale ground
     vec2 q=st; vec2 cell=floor(q/.34); float r=dice(uint(int(cell.x)+900),uint(int(cell.y)+90),7u); float x=q.x/2.05,i=floor(x),f=fract(x)-.5; float hh=dice(uint(i+50.),3u,8u),y=q.y; float top=5.6+1.7*hh-1.2*abs(i-8.5)/9.; vec3 bg=mix(vec3(.55,.46,.33),vec3(.50,.36,.22),r);
     float bodyM=step(abs(f),.40-.10*smoothstep(2.5,top,y))*step(y,top-1.); float headM=step(length(vec2(f*2.05,y-top+.55)),.52); float kk=dice(uint(i+50.),9u,1u); vec3 cl=kk<.22?vec3(.42,.07,.04):kk<.42?vec3(.10,.09,.08):kk<.62?vec3(.50,.33,.10):kk<.8?vec3(.16,.20,.20):vec3(.56,.50,.42);
     c=mix(bg,cl*(.7+.6*r),bodyM); c=mix(c,vec3(.40,.23,.14),headM); c=mix(c,vec3(.45,.03,.02)*(.8+.4*r),step(6.6,y)*step(abs(q.x-19.),5.)*step(.3,sin(q.x*1.3+y)*.5+.5)); c*=.9+.2*r; glow=c*1.4; }
   else if(m==15.){
     float town=texture2D(townMap,(p3.xz-townBox.xy)*townBox.zw).r; float e=town+.16*(big-.5)+.10*(mid-.5);
     vec3 yard=mix(lay(3.,p3.xz,6.)*vec3(.92,.86,.78),lay(0.,p3.xz,5.)*vec3(1.08,1.04,.98),smoothstep(.40,.62,g1(p3.xz*.0063+.17))); yard*=.72+.42*big; vec3 lawn=lay(2.,p3.xz,5.); lawn=mix(lawn,vec3(dot(lawn,vec3(.33))),.34)*vec3(1.1,.96,1.)*(.75+.5*mid); yard=mix(yard,lawn,smoothstep(.56,.66,g1(p3.xz*.013+.7))*.9);
     vec2 q=p3.xz*mat2(.94,.34,-.34,.94)/vec2(130.,74.); vec2 i=floor(q); float r=dice(uint(int(i.x)+900),uint(int(i.y)+900),5u),r2=dice(uint(int(i.x)+900),uint(int(i.y)+900),6u); vec2 f=fract(q); float row=.5+.5*sin((r2>.5?p3.x*.94+p3.z*.34:p3.z*.94-p3.x*.34)*2.1);
     vec3 field=r<.3?vec3(.125,.16,.045):r<.5?vec3(.24,.20,.095):r<.66?vec3(.21,.155,.095):r<.84?vec3(.09,.135,.035):vec3(.27,.24,.12); field*=.80+.30*big+.10*row*step(r,.7); field=mix(field,vec3(.075,.10,.035),1.-smoothstep(.008,.03,min(min(f.x,1.-f.x)*1.7,min(f.y,1.-f.y)))); field=mix(field,lawn*.9,smoothstep(.45,.6,g1(p3.xz*.0021)));
     c=mix(field,yard,smoothstep(.10,.24,e)); glow=c*vec3(1.,.55,.25)*.35*smoothstep(.2,.5,e); }
   float sh=sunlit(p3,n,off); if(m==7.||m==8.||m>8.5&&m<15.5||m==20.||m==21.)n=normalize(n); ao=sky(p3,n);
   if(m<1.5||m==5.||m==24.||m==23.||m==28.)ao=min(1.,ao*1.25+.05);
   vec3 o=shine(c,p3,n,sh,ao);
   if(gloss>0.){ vec3 e=reflect(-F,n); float fr=.05+.6*pow(1.-max(dot(n,F),0.),4.); float cloud=g1(e.xz*.35+p3.xz*.0006+s); vec3 refl=mix(gndC*.8,skyC*(1.1+1.1*cloud),smoothstep(-.12,.25,e.y+.25*0.*g1(p3.xz))); o+=refl*gloss*fr*1.6*(.4+.6*ao)+sunC*gloss*pow(max(dot(e,S),0.),90.)*sh*(m==13.?.10:1.2); }
   o+=glow*night*(m<1.5?1.:.55);
   if(m==27.)o+=vec3(3.,1.9,.9)*night*step(.5,inf.y);
   gl_FragColor=done(o,p3.y);
  }`
  const treeFS = `${common}
  varying vec3 p3,col; varying vec2 st; varying float size,cell; uniform sampler2D ta,tb;
  ${light}
  void main(){
   gl_FragDepth=gl_FragCoord.z;
   if(pass>1.5){ vec2 q=st-.5; float r=cell>16.5&&cell<19.5?.1:cell>21.5&&cell<23.5?.2:.33; if(dot(q,q)>r*r)discard; gl_FragColor=vec4(1.); return; }
   vec4 b=texture2D(tb,st); if(b.b<.42)discard; if(pass>.5){ gl_FragColor=vec4(1.); return; }
   vec4 a=texture2D(ta,st); float d=(a.b*1.5-.4)*size; vec3 p=p3+F*d; vec4 q=V*vec4(p,1.); gl_FragDepth=q.z*.5+.5;
   vec2 m=b.rg*2.-1.; vec3 n=normalize(R*m.x+U*m.y+F*sqrt(max(0.,1.-dot(m,m))));
   float leaf=a.r*1.6; vec3 c=leaf<.05?vec3(.13,.085,.05):col*vec3(.92,.94,1.2)*leaf*mix(.92,1.45,g(p.xz)); float ao=pow(a.g,.8);
   float sh=mix(.12,1.,sunlit(p+S*size*.16,vec3(0.,1.,0.),.25))*mix(.45,1.,smoothstep(.08,.55,ao)); float open=sky(p+vec3(0.,size*.3,0.),vec3(0.,1.,0.));
   float wrap=max(0.,(dot(n,S)+.28)/1.28); vec3 o=c*(sunC*wrap*sh*1.05+mix(gndC,skyC,.5+.5*n.y)*(.25+1.05*ao)*(.35+.65*open)+lowC*.35);
   o+=c*vec3(.85,1.0,.3)*sunC*.10*sh*pow(max(dot(-F,S)*.5+.5,0.),2.);
   o+=c*vec3(1.,.6,.28)*night*.55*exp(-p.y*.22)*ao;
   gl_FragColor=done(o,p.y);
  }`.replace('void main(){\n   gl_FragDepth=gl_FragCoord.z;\n   if(pass>1.5)', 'float g(vec2 p){ return texture2D(grain,p*.013).r; }\n  void main(){\n   gl_FragDepth=gl_FragCoord.z;\n   if(pass>1.5)')

  /* ------------------------------------------------------------------ shapes that repeat */
  function template(kind) {
    const pos = [], nor = [], part = []
    const quad = (a, b, c, d, k = 0) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1
      for (const p of [a, b, c, a, c, d]) (pos.push(...p), nor.push(n[0] / l, n[1] / l, n[2] / l), part.push(k))
    }
    const box = (x0, y0, z0, x1, y1, z1, k = 0, bottom = false) => {
      quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k)
      quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], k)
      quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], k)
      quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], k)
      quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], k)
      if (bottom) quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], k)
    }
    if (kind === 'box') box(-0.5, 0, -0.5, 0.5, 1, 0.5, 0)
    if (kind === 'cyl' || kind === 'dome') {
      const N = kind === 'cyl' ? 20 : 24, rows = kind === 'cyl' ? [[1, 0], [1, 1], [0, 1]] : Array.from({ length: 9 }, (_, i) => [Math.cos((i * Math.PI) / 16), Math.sin((i * Math.PI) / 16)])
      for (let j = 1; j < rows.length; j++)
        for (let i = 0; i < N; i++) {
          const at = (k, [r, y]) => [Math.cos((k * 2 * Math.PI) / N) * r * 0.5, y, -Math.sin((k * 2 * Math.PI) / N) * r * 0.5]
          const from = pos.length
          quad(at(i, rows[j - 1]), at(i + 1, rows[j - 1]), at(i + 1, rows[j]), at(i, rows[j]))
          // Round shapes get round light
          if (kind === 'dome' || j === 1) for (let q = from; q < pos.length; q += 3) {
            const x = pos[q], y = kind === 'dome' ? pos[q + 1] * 0.5 : 0, z = pos[q + 2], l = Math.hypot(x, y, z) || 1
            nor[q] = x / l; nor[q + 1] = y / l; nor[q + 2] = z / l
          }
        }
    }
    if (kind === 'tray') {
      // x: width 1, y: metres/1, z: outwards. part 1 slab, 2 solid, 3 bars, 4 glass is set for each balcony
      box(-0.5, -0.16, 0, 0.5, 0, 1, 1, true)
      const t = 0.05
      box(-0.5, 0, 1 - t, 0.5, 1, 1, 2); box(-0.5, 0, 0, -0.5 + 0.02, 1, 1 - t, 2); box(0.48, 0, 0, 0.5, 1, 1 - t, 2)
    }
    if (kind === 'car') {
      const slab = (pts, w0, w1, k) => { // side view, a little narrower on top
        const y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1])), W = (y) => w0 + ((w1 - w0) * (y - y0)) / (y1 - y0 || 1)
        for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], p = Array.isArray(k) ? k[i] : k; quad([a[0], a[1], W(a[1])], [a[0], a[1], -W(a[1])], [b[0], b[1], -W(b[1])], [b[0], b[1], W(b[1])], p) }
        for (const s of [1, -1]) for (let i = 1; i < pts.length - 1; i++) { const q = [pts[0], pts[i], pts[i + 1]].map((p) => [p[0], p[1], s * W(p[1])]); if (s < 0) q.reverse(); quad(q[2], q[1], q[0], q[0], Array.isArray(k) ? 1 : k); for (let e = 0; e < 3; e++) { pos.length -= 3; nor.length -= 3; part.pop() } }
      }
      slab([[-2.12, 0.28], [-2.2, 0.62], [-2.05, 0.92], [1.0, 0.94], [1.85, 0.8], [2.16, 0.6], [2.1, 0.28]], 0.88, 0.82, 0)
      slab([[-1.72, 0.9], [-1.25, 1.42], [0.2, 1.45], [1.05, 0.92]], 0.78, 0.6, [1, 0, 1, 1])
      box(1.98, 0.55, -0.8, 2.19, 0.68, -0.42, 3); box(1.98, 0.55, 0.42, 2.19, 0.68, 0.8, 3)
      box(-2.21, 0.62, -0.82, -2.02, 0.76, -0.45, 4); box(-2.21, 0.62, 0.45, -2.02, 0.76, 0.82, 4)
      for (const x of [-1.36, 1.36]) box(x - 0.33, 0, -0.86, x + 0.33, 0.6, 0.86, 2)
    }
    if (kind === 'person') {
      box(-0.14, 0, -0.18, 0.14, 0.85, 0.18, 2); box(-0.15, 0.8, -0.24, 0.15, 1.45, 0.24, 0); box(-0.1, 1.47, -0.1, 0.1, 1.72, 0.1, 2)
    }
    if (kind === 'bus') {
      box(-5.2, 0.35, -1.24, 5.2, 1.25, 1.24, 0); box(-5.15, 1.25, -1.2, 5.15, 2.45, 1.2, 1); box(-5.2, 2.45, -1.24, 5.2, 3.0, 1.24, 0)
      box(-3, 3, -0.7, 0, 3.25, 0.7, 5); for (const x of [-3, 3]) box(x - 0.5, 0, -1.22, x + 0.5, 0.9, 1.22, 2)
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), part: new Float32Array(part) }
  }

  /* ------------------------------------------------------------------ collects the pieces of one part of the city */
  class Kit {
    constructor() {
      this.p = []; this.n = []; this.u = []; this.f = []; this.c = []; this.i = []
      this.set = { box: [], cyl: [], dome: [], tray: [], car: [], person: [] }
      this.trees = []
    }
    v(x, y, z, nx, ny, nz, s, t, info, col) {
      this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(s, t); this.f.push(info[0], info[1], info[2], info[3]); this.c.push(col[0], col[1], col[2])
      return this.p.length / 3 - 1
    }
    quad(a, b, c, d, uv, mat, col, info = [0, 0, 0]) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
      const l = Math.hypot(nx, ny, nz) || 1
      nx /= l; ny /= l; nz /= l
      const I = [mat, ...info], k = [a, b, c, d].map((q, i) => this.v(q[0], q[1], q[2], nx, ny, nz, uv[i][0], uv[i][1], I, col))
      this.i.push(k[0], k[1], k[2], k[0], k[2], k[3])
    }
    // A flat shape
    flat(p, y, mat, col, info = [0, 0, 0], holes = []) {
      const pts = [], hs = holes.map((h) => { const o = []; for (let i = 0; i < h.length; i += 2) o.push(new T.Vector2(h[i], h[i + 1])); return o })
      for (let i = 0; i < p.length; i += 2) pts.push(new T.Vector2(p[i], p[i + 1]))
      const tris = T.ShapeUtils.triangulateShape(pts, hs), all = pts.concat(...hs), I = [mat, ...info], at = this.p.length / 3
      for (const q of all) this.v(q.x, y, q.y, 0, 1, 0, q.x, q.y, I, col)
      for (const [a, b, c] of tris) this.i.push(at + a, at + b, at + c)
    }
    // Walls around a shape, looking outwards. Texture runs in metres and never mirrored
    walls(p, y0, y1, mat, col, id = 0, inward = false, each = null) {
      let area = 0
      const n = p.length
      for (let k = 0; k < n; k += 2) { const l = (k + 2) % n; area += p[k] * p[l + 1] - p[k + 1] * p[l] }
      const s = (area > 0 ? 1 : -1) * (inward ? -1 : 1)
      for (let k = 0; k < n; k += 2) {
        const l = (k + 2) % n, dx = p[l] - p[k], dz = p[l + 1] - p[k + 1], real = Math.hypot(dx, dz)
        if (real < 0.05) continue
        const len = M.even(real), nx = (dz / real) * s, nz = (-dx / real) * s, h = y1 - y0
        const I = [each ? each(k, l, real) : mat, id, len, h], a = s > 0 ? len : 0, b = s > 0 ? 0 : len
        const q = [this.v(p[k], y0, p[k + 1], nx, 0, nz, a, 0, I, col), this.v(p[l], y0, p[l + 1], nx, 0, nz, b, 0, I, col), this.v(p[l], y1, p[l + 1], nx, 0, nz, b, h, I, col), this.v(p[k], y1, p[k + 1], nx, 0, nz, a, h, I, col)]
        this.i.push(q[0], q[1], q[2], q[0], q[2], q[3])
      }
    }
    block(p, y0, y1, mat, col, roof = MAT.FLAT, rcol = ROOF[0], id = 0) { this.walls(p, y0, y1, mat, col, id); this.flat(p, y1, roof, rcol, [id, 0, 0]) }
    add(kind, x, y, z, a, sx, sy, sz, mat, col, extra = 0) { this.set[kind].push(x, y, z, a, sx, sy, sz, mat, col[0], col[1], col[2], extra) }
    box(...a) { this.add('box', ...a) }
    cyl(...a) { this.add('cyl', ...a) }
    dome(...a) { this.add('dome', ...a) }
    tree(x, z, size, cell, col, y = 0) { this.trees.push(x, y, z, size, cell, col[0], col[1], col[2]) }
  }
  const LEAF = [[0.085, 0.145, 0.028], [0.105, 0.165, 0.032], [0.065, 0.120, 0.026], [0.125, 0.165, 0.035], [0.060, 0.105, 0.035], [0.150, 0.175, 0.040]]
  const TURNED = [[0.17, 0.125, 0.035], [0.15, 0.085, 0.035], [0.155, 0.155, 0.04]]
  // Which tree stands here. wild: 0 street, 1 park, 2 forest, 3 yard
  function plant(kit, x, z, rnd, wild) {
    const r = rnd(), sign = rnd() < 0.5 ? -1 : 1, k = 0.8 + 0.4 * rnd()
    let cell, size, col = LEAF[Math.floor(rnd() * LEAF.length)]
    const pine = wild === 2 ? 0.42 : wild === 1 ? 0.14 : 0.05
    if (r < pine) { cell = 14 + Math.floor(rnd() * 3); size = 10 + 3.5 * rnd(); col = [0.05, 0.088, 0.03] }
    else if (r < pine + 0.07) { cell = 17 + Math.floor(rnd() * 3); size = 8.5 + 5 * rnd(); col = [0.042, 0.078, 0.028] }
    else if (r < pine + 0.10 && wild !== 2) { cell = 20 + Math.floor(rnd() * 2); size = 10 + 4 * rnd(); col = [0.045, 0.085, 0.04] }
    else if (r < pine + 0.125 && wild !== 2) { cell = 22 + Math.floor(rnd() * 2); size = 9 + 3 * rnd(); col = [0.10, 0.14, 0.035] }
    else if (r < pine + (wild === 3 ? 0.42 : 0.2)) { cell = 24 + Math.floor(rnd() * 4); size = 3.6 + 2 * rnd() }
    else if (r < 0.62) { cell = Math.floor(rnd() * 10); size = 7.6 + 3 * rnd() }
    else if (r < 0.78) { cell = 10 + Math.floor(rnd() * 4); size = 9 + 3 * rnd() }
    else if (r < 0.9) { cell = 28 + Math.floor(rnd() * 4); size = 6.5 + 2.5 * rnd(); col = [0.13, 0.16, 0.065] }
    else { cell = Math.floor(rnd() * 10); size = 7 + 3 * rnd(); if (rnd() < 0.35) col = TURNED[Math.floor(rnd() * 3)] }
    kit.tree(x, z, size * k, sign * (cell + 1), col.map((v) => v * (0.85 + 0.35 * rnd())))
    return size * k
  }

  /* ------------------------------------------------------------------ the city, cut into squares */
  class City {
    constructor(data, graph) {
      this.data = data
      this.graph = graph
      this.cells = new Map()
      this.special = M.landmarks ? M.landmarks.skip(data) : new Set()
      const cell = (x, z) => {
        const i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK), k = i * 1000 + j
        let c = this.cells.get(k)
        if (!c) this.cells.set(k, (c = { k, i, j, houses: [], roads: [], decks: [], walks: [], trees: [], zebra: [], areas: [], marks: [], x0: i * CHUNK, z0: j * CHUNK, x1: (i + 1) * CHUNK, z1: (j + 1) * CHUNK, h: 14 }))
        return c
      }
      const grow = (c, x, z, r = 0) => { c.x0 = Math.min(c.x0, x - r); c.x1 = Math.max(c.x1, x + r); c.z0 = Math.min(c.z0, z - r); c.z1 = Math.max(c.z1, z + r) }
      const [bx, bz] = data.bounds
      this.town = { w: 500, h: 428, x: -bx, z: -bz, s: 25, v: new Float32Array(500 * 428) }
      const t = this.town
      data.buildings.forEach(([h, , p], i) => {
        let area = 0
        for (let k = 0; k < p.length; k += 2) { const l = (k + 2) % p.length; area += p[k] * p[l + 1] - p[k + 1] * p[l] }
        area = Math.abs(area) / 2
        const a = Math.floor((p[0] - t.x) / t.s), b = Math.floor((p[1] - t.z) / t.s)
        if (a >= 0 && b >= 0 && a < t.w && b < t.h) t.v[b * t.w + a] += Math.min(1.5, area / 420) + 0.12
        const c = cell(p[0], p[1])
        c.houses.push(i)
        c.h = Math.max(c.h, h + 7)
        for (let k = 0; k < p.length; k += 2) grow(c, p[k], p[k + 1])
      })
      for (let pass = 0; pass < 3; pass++) {
        const o = t.v.slice()
        for (let y = 1; y < t.h - 1; y++) for (let x = 1; x < t.w - 1; x++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += o[(y + j) * t.w + x + i]; t.v[y * t.w + x] = s / 9 }
      }
      for (const [x, z] of data.trees) cell(x, z).trees.push(x, z)
      for (const p of data.walks) for (let i = 2; i < p.length; i += 2) { const c = cell((p[i] + p[i - 2]) / 2, (p[i + 1] + p[i - 1]) / 2); c.walks.push([p[i - 2], p[i - 1], p[i], p[i + 1]]); grow(c, p[i - 2], p[i - 1], 2); grow(c, p[i], p[i + 1], 2) }
      // Roads as one smooth ribbon, cut where it leaves a square
      const crossed = new Set()
      const ribbon = (r, path, heights, up) => {
        const n = path.length / 2, side = []
        for (let i = 0; i < n; i++) {
          const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1)
          let ax = path[2 * i] - path[2 * a], az = path[2 * i + 1] - path[2 * a + 1], cx = path[2 * b] - path[2 * i], cz = path[2 * b + 1] - path[2 * i + 1]
          const la = Math.hypot(ax, az), lc = Math.hypot(cx, cz)
          if (la) { ax /= la; az /= la } if (lc) { cx /= lc; cz /= lc }
          if (!la) { ax = cx; az = cz } if (!lc) { cx = ax; cz = az }
          let mx = -(az + cz), mz = ax + cx
          const l = Math.hypot(mx, mz) || 1
          mx /= l; mz /= l
          const k = Math.min(1.8, 1 / Math.max(0.3, mx * -cz + mz * cx))
          side.push(mx * k, mz * k)
        }
        let along = 0
        for (let i = 1; i < n; i++) {
          const a = path[2 * i - 2], b = path[2 * i - 1], c = path[2 * i], d = path[2 * i + 1], len = Math.hypot(c - a, d - b)
          if (len < 0.01) continue
          const parts = Math.max(1, Math.ceil(len / 90))
          for (let q = 0; q < parts; q++) {
            const s = q / parts, e = (q + 1) / parts, mix = (u, v, w) => u + (v - u) * w
            const seg = { r, a: [mix(a, c, s), mix(b, d, s)], b: [mix(a, c, e), mix(b, d, e)], ma: q ? [-(d - b) / len, (c - a) / len] : side.slice(2 * i - 2, 2 * i), mb: q < parts - 1 ? [-(d - b) / len, (c - a) / len] : side.slice(2 * i, 2 * i + 2), s0: along + len * s, s1: along + len * e, first: i === 1 && !q, last: i === n - 1 && q === parts - 1, dx: (c - a) / len, dz: (d - b) / len }
            if (heights) { seg.y0 = mix(heights[i - 1], heights[i], s); seg.y1 = mix(heights[i - 1], heights[i], e) }
            const to = cell((seg.a[0] + seg.b[0]) / 2, (seg.a[1] + seg.b[1]) / 2), w = r.width / 2 + 3
            ;(up ? to.decks : to.roads).push(seg)
            grow(to, ...seg.a, w); grow(to, ...seg.b, w)
          }
          along += len
        }
      }
      for (const r of graph.flat) ribbon(r, r.path)
      for (const r of graph.decks) {
        const y = [Math.max(0, r.edges[0].from.y)], step = r.oneway ? 1 : 2
        for (let i = 0; i < r.edges.length; i += step) y.push(Math.max(0, r.edges[i].to.y))
        ribbon(r, r.path, y, true)
      }
      for (const r of graph.flat) {
        if (r.rank > 4) continue
        for (let i = 0; i < r.edges.length; i += r.oneway ? 1 : 2) {
          const e = r.edges[i], h = r.width / 2, junction = (n) => n.out.length + n.in.length > (r.oneway ? 2 : 4), last = i + (r.oneway ? 1 : 2) >= r.edges.length
          const left = Math.max(junction(e.from) ? h + 0.5 : 0, i ? 0 : r.skip?.[0] || 0), right = e.length - Math.max(junction(e.to) ? h + 0.5 : 0, last ? r.skip?.[1] || 0 : 0)
          if (right - left > 0.4 && r.total > 1) cell((e.from.x + e.to.x) / 2, (e.from.z + e.to.z) / 2).marks.push([r, e, left, right])
          for (const arm of r.oneway ? [e] : [e, r.edges[i + 1]]) if (arm && arm.to.crossing && !crossed.has(arm.to)) { crossed.add(arm.to); cell(arm.to.x, arm.to.z).zebra.push([arm.to.x, arm.to.z, arm.dx, arm.dz, h]) }
        }
      }
      // Parks and water keep their own mesh, but each square needs to know what lies in it
      this.areas = data.ground.filter(([k]) => k === 'park' || k === 'plaza' || k === 'water').map(([k, p]) => {
        let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, a = 0
        for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); const l = (i + 2) % p.length; a += p[i] * p[l + 1] - p[i + 1] * p[l] }
        return { k, p, x0, z0, x1, z1, area: Math.abs(a / 2) }
      })
      for (const a of this.areas) for (let i = Math.floor(a.x0 / CHUNK); i <= Math.floor(a.x1 / CHUNK); i++) for (let j = Math.floor(a.z0 / CHUNK); j <= Math.floor(a.z1 / CHUNK); j++) cell((i + 0.5) * CHUNK, (j + 0.5) * CHUNK).areas.push(a)
      this.streams = data.ground.filter(([k]) => k === 'river' || k === 'stream')
      for (const [k, p] of this.streams) for (let i = 2; i < p.length; i += 2) cell((p[i] + p[i - 2]) / 2, (p[i + 1] + p[i - 1]) / 2).areas.push({ k, line: p.slice(i - 2, i + 2) })
      M.landmarks?.place(this, cell, grow)
    }
    townAt(x, z) { const t = this.town, a = Math.floor((x - t.x) / t.s), b = Math.floor((z - t.z) / t.s); return a < 0 || b < 0 || a >= t.w || b >= t.h ? 0 : t.v[b * t.w + a] }
    // Everything flat and large, always present
    ground() {
      const k = new Kit(), [bx, bz] = this.data.bounds, w = 2600
      k.quad([-bx - w, 0, bz + w], [bx + w, 0, bz + w], [bx + w, 0, -bz - w], [-bx - w, 0, -bz - w], [[0, 0], [0, 0], [0, 0], [0, 0]], MAT.BASE, WHITE)
      for (const a of this.areas) k.flat(a.p, a.k === 'park' ? 0.02 : a.k === 'plaza' ? 0.035 : 0.05, a.k === 'park' ? MAT.GRASS : a.k === 'plaza' ? MAT.PLAZA : MAT.WATER, WHITE)
      const line = (p, half, y, mat) => { for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], l = Math.hypot(dx, dz) || 1, ex = (dx / l) * half * 0.3, ez = (dz / l) * half * 0.3, sx = (-dz / l) * half, sz = (dx / l) * half; k.quad([p[i - 2] - ex + sx, y, p[i - 1] - ez + sz], [p[i] + ex + sx, y, p[i + 1] + ez + sz], [p[i] + ex - sx, y, p[i + 1] + ez - sz], [p[i - 2] - ex - sx, y, p[i - 1] - ez - sz], [[0, 0], [0, 0], [0, 0], [0, 0]], mat, WHITE) } }
      for (const [kind, p] of this.streams) { const r = kind === 'river'; line(p, r ? 11 : 4, 0.025, MAT.GRASS); if (r) line(p, 6.4, 0.03, MAT.PAVE); line(p, r ? 5 : 1.2, 0.05, MAT.WATER) }
      M.landmarks?.ground(k)
      return k
    }
    build(c) {
      const kit = new Kit(), rnd = M.random(c.k * 7 + 11), { data } = this, N = CHUNK / 2, x0 = c.i * CHUNK, z0 = c.j * CHUNK
      // What is where, in steps of 2 m: 1 blocked, 2 park, 3 square, 4 path
      const map = new Uint8Array(N * N), kind = new Float32Array(N * N)
      const fill = (p, v, size) => {
        for (let b = 0; b < N; b++) {
          const z = z0 + (b + 0.5) * 2, xs = []
          for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const za = p[i + 1], zb = p[j + 1]; if (za > z !== zb > z) xs.push(p[i] + ((z - za) / (zb - za)) * (p[j] - p[i])) }
          xs.sort((m, n) => m - n)
          for (let i = 0; i + 1 < xs.length; i += 2) for (let a = Math.max(0, Math.ceil((xs[i] - x0) / 2 - 0.5)); a <= Math.min(N - 1, (xs[i + 1] - x0) / 2 - 0.5); a++) { map[b * N + a] = v; if (size) kind[b * N + a] = size }
        }
      }
      const line = (ax, az, bx, bz, w, v) => {
        const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 1.5)), r = Math.ceil(w / 2)
        for (let q = 0; q <= n; q++) { const x = (ax + ((bx - ax) * q) / n - x0) / 2, z = (az + ((bz - az) * q) / n - z0) / 2; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= (w / 2 + 0.3) ** 2) { const a = Math.floor(x + i), b = Math.floor(z + j); if (a >= 0 && b >= 0 && a < N && b < N) map[b * N + a] = v } }
      }
      const rank = { park: 0, plaza: 1, water: 2, river: 3, stream: 3 }
      for (const a of c.areas.sort((m, n) => rank[m.k] - rank[n.k])) a.line ? line(...a.line, a.k === 'river' ? 9 : 2.5, 1) : fill(a.p, a.k === 'park' ? 2 : a.k === 'plaza' ? 3 : 1, a.area)
      const around = []
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const o = this.cells.get((c.i + i) * 1000 + c.j + j); if (o) around.push(o) }
      for (const o of around) for (const w of o.walks) line(...w, 1.7, 4)
      for (const o of around) for (const s of o.roads.concat(o.decks)) line(...s.a, ...s.b, s.r.width / 2 + (s.r.rank < 4 ? 1.6 : 0.6), 1)
      for (const o of around) for (const i of o.houses) fill(data.buildings[i][2], 1)
      M.landmarks?.block(fill)
      const at = (x, z) => { const a = Math.floor((x - x0) / 2), b = Math.floor((z - z0) / 2); return a < 0 || b < 0 || a >= N || b >= N ? 1 : map[b * N + a] }
      const taken = new Set(), claim = (x, z, r) => { const k = Math.floor(x / r) * 65536 + Math.floor(z / r); if (taken.has(k)) return false; taken.add(k); return true }

      for (const i of c.houses) if (!this.special.has(i)) this.house(kit, i, rnd)
      this.streets(kit, c, rnd, at, claim)
      for (const f of c.extra || []) f(kit, rnd)

      for (let i = 0; i < c.trees.length; i += 2) { if (Math.hypot(c.trees[i], c.trees[i + 1]) < 17) continue; claim(c.trees[i], c.trees[i + 1], 5); plant(kit, c.trees[i], c.trees[i + 1], rnd, 0) }
      // The map lists only some of the trees. Parks and yards get more, where nothing else stands
      for (let n = 0; n < 1300; n++) {
        const x = x0 + rnd() * CHUNK, z = z0 + rnd() * CHUNK, v = at(x, z)
        if (v === 1 || v === 3 || v === 4) continue
        const a = Math.floor((x - x0) / 2), b = Math.floor((z - z0) / 2)
        if (v === 2) {
          const size = kind[b * N + a], wood = size > 60000, clear = Math.sin(x * 0.021 + 1) * Math.sin(z * 0.026) + 0.6 * Math.sin(x * 0.007 - z * 0.009)
          if (!wood && (clear > 0.35 || rnd() < 0.55)) continue
          if (wood && clear > 0.95) continue
          if (claim(x, z, wood ? 5.2 : 6)) plant(kit, x, z, rnd, wood ? 2 : 1)
        } else {
          const t = this.townAt(x, z)
          if (n > (t > 0.1 ? 520 : 120)) continue
          if (at(x + 2.4, z) === 1 || at(x - 2.4, z) === 1 || at(x, z + 2.4) === 1 || at(x, z - 2.4) === 1) { if (rnd() < 0.55) continue; if (claim(x, z, 5)) kit.tree(x, z, 3 + 1.8 * rnd(), 25 + Math.floor(rnd() * 4), LEAF[Math.floor(rnd() * 6)]); continue }
          if (claim(x, z, 5)) plant(kit, x, z, rnd, 3)
        }
      }
      return kit
    }
    house(kit, i, rnd) {
      const [h, , p] = this.data.buildings[i], id = (i * 7919) % 571, n = p.length / 2, seed = id / 571
      let area = 0, cx = 0, cz = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9
      for (let k = 0; k < p.length; k += 2) { const l = (k + 2) % p.length; area += p[k] * p[l + 1] - p[k + 1] * p[l]; cx += p[k] / n; cz += p[k + 1] / n; x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]) }
      const size = Math.abs(area) / 2
      const paint = M.landmarks?.paint[i] || (dice(id, 77, 1) > 0.88 && h < 20 ? RAMA[Math.floor(rnd() * 6)].map((v, k) => v * 0.7 + PAINT[0][k] * 0.3) : PAINT[Math.floor(dice(id, 3, 5) * PAINT.length)])
      const tower = h > 40, style = dice(id, 9, 9)
      const shop = (k, l, real) => (tower && style > 0.35 ? (style > 0.7 ? MAT.GLASS : MAT.PIXELS) : (h > 8.5 || seed < 0.42) && real > 4 && M.shopWall(p[k], p[k + 1], p[l], p[l + 1], area) ? MAT.SHOP : MAT.WALL)
      const face = tower && style > 0.7 ? lin(['#5d7f97', '#6f8791', '#46647c', '#8a9a9c'][id % 4]) : tower && style > 0.35 ? lin(['#e6e3dc', '#b9b2a8', '#8b8f92', '#d7c4a6'][id % 4]) : paint
      const hip = h < 17 ? M.hipOf(p, size) : null, tiled = hip && (h < 11.5 ? seed > 0.3 : dice(id, 21, 3) < 0.4) || M.landmarks?.clay.has(i)
      kit.walls(p, 0, h, 0, face, id, false, shop)
      if (tiled && hip) {
        const { x, z, ux, uz, a, b } = hip, A = a + 0.5, B = b + 0.5, top = h + B * 0.44, low = h - 0.05, r = Math.max(0, A - B * 0.92), col = CLAY[id % 6], sl = Math.hypot(B, top - low)
        const P = (s, t, y) => [x + ux * s - uz * t, y, z + uz * s + ux * t]
        kit.quad(P(-A, B, low), P(A, B, low), P(r, 0, top), P(-r, 0, top), [[0, 0], [2 * A, 0], [A + r, sl], [A - r, sl]], MAT.TILES, col, [id, 0, 0])
        kit.quad(P(A, -B, low), P(-A, -B, low), P(-r, 0, top), P(r, 0, top), [[0, 0], [2 * A, 0], [A + r, sl], [A - r, sl]], MAT.TILES, col, [id, 0, 0])
        kit.quad(P(A, B, low), P(A, -B, low), P(r, 0, top), P(r, 0, top), [[0, 0], [2 * B, 0], [B, sl], [B, sl]], MAT.TILES, col, [id, 0, 0])
        kit.quad(P(-A, -B, low), P(-A, B, low), P(-r, 0, top), P(-r, 0, top), [[0, 0], [2 * B, 0], [B, sl], [B, sl]], MAT.TILES, col, [id, 0, 0])
        if (rnd() < 0.5) kit.box(...P((rnd() - 0.5) * A, B * 0.4, h + B * 0.12), Math.atan2(uz, ux), 0.6, B * 0.25 + 0.9, 0.6, MAT.PLAIN, paint)
      } else {
        kit.flat(p, h, MAT.FLAT, M.landmarks?.clay.has(i) ? lin('#a07a64') : ROOF[Math.floor(dice(id, 13, 2) * ROOF.length)], [id, 0, 0])
        this.roof(kit, p, area, h, id, paint, { cx, cz, x0, x1, z0, z1, size, n }, rnd)
      }
      if (h > 8.5 && !(tower && style > 0.35)) this.balconies(kit, p, area, h, id, paint, rnd)
    }
    roof(kit, p, area, h, id, paint, b, rnd) {
      const inside = (x, z, pad) => {
        let hit = false
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
          const ax = p[i], az = p[i + 1], bx = p[j], bz = p[j + 1]
          if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
          const l = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l, 0, 1)
          if ((x - ax - (bx - ax) * t) ** 2 + (z - az - (bz - az) * t) ** 2 < pad * pad) return false
        }
        return hit
      }
      // A low wall around the edge
      const edge = h > 6 ? 0.9 : 0.35, tone = paint.map((v) => v * 0.92)
      if (b.n < 60) for (let k = 0; k < p.length; k += 2) {
        const l = (k + 2) % p.length, dx = p[l] - p[k], dz = p[l + 1] - p[k + 1], d = Math.hypot(dx, dz)
        if (d < 0.8) continue
        const s = (area > 0 ? 1 : -1) * 0.13
        kit.box((p[k] + p[l]) / 2 - (dz / d) * s, h - 0.05, (p[k + 1] + p[l + 1]) / 2 + (dx / d) * s, Math.atan2(dz, dx), d, edge, 0.24, MAT.PLAIN, tone)
      }
      if (b.size < 45) return
      let a = 0, long = 0
      for (let k = 0; k < p.length; k += 2) { const l = (k + 2) % p.length, d = Math.hypot(p[l] - p[k], p[l + 1] - p[k + 1]); if (d > long) { long = d; a = Math.atan2(p[l + 1] - p[k + 1], p[l] - p[k]) } }
      const used = [], spot = (pad) => { for (let t = 0; t < 14; t++) { const x = b.x0 + rnd() * (b.x1 - b.x0), z = b.z0 + rnd() * (b.z1 - b.z0); if (inside(x, z, pad) && !used.some((u) => Math.hypot(u[0] - x, u[1] - z) < u[2] + pad)) { used.push([x, z, pad]); return [x, z] } } return null }
      let s
      // A set-back top floor
      if (h > 14 && h < 60 && b.size > 190 && b.size < 1500 && dice(id, 31, 1) < 0.55 && inside(b.cx, b.cz, 5)) {
        const q = p.map((v, i) => (i % 2 ? b.cz : b.cx) + (v - (i % 2 ? b.cz : b.cx)) * 0.72)
        let ok = true
        for (let i = 0; i < q.length; i += 2) ok &&= inside(q[i], q[i + 1], 0.6)
        if (ok) { kit.block(q, h, h + 3, MAT.WALL, paint, MAT.FLAT, ROOF[(id + 3) % 8], id); used.push([b.cx, b.cz, Math.sqrt(b.size) * 0.34]); if (rnd() < 0.7) kit.box(b.cx, h + 3, b.cz, a, 3.4, 2.2, 3, MAT.PLAIN, tone) }
      }
      if (h > 8 && b.size > 90) for (let k = 0; k < Math.min(5, 1 + b.size / 420); k++) if ((s = spot(2.4))) { kit.box(s[0], h, s[1], a, 3.2, 2.5, 4.2, MAT.PLAIN, tone); kit.box(s[0], h + 2.5, s[1], a, 3.6, 0.16, 4.6, MAT.PLAIN, GREY) }
      const homes = Math.min(18, 1 + (b.size * Math.max(1, h / 3.1)) / 420)
      for (let k = 0; k < homes; k++) {
        const r = rnd()
        if (!(s = spot(1.0))) break
        if (r < 0.34) kit.cyl(s[0], h + 0.35, s[1], 0, 1.15, 1.35, 1.15, MAT.METAL, [[0.62, 0.62, 0.60], [0.10, 0.22, 0.42], [0.42, 0.43, 0.44], [0.035, 0.035, 0.04]][Math.floor(rnd() * 4)])
        else if (r < 0.52) { // solar water heater
          const c = Math.cos(Math.PI), y = h + 0.2; kit.box(s[0], y, s[1], 0, 1.9, 0.09, 1.5, MAT.SOLAR, GREY, -0.0001 + 0.0001); kit.box(s[0], y - 0.05, s[1], Math.PI, 2, 0.1, 1.7, MAT.SOLAR, GREY, 0.55); kit.cyl(s[0], y + 0.75, s[1] - 1, 0, 0.7, 0.62, 0.7, MAT.METAL, WHITE)
        } else if (r < 0.82) kit.box(s[0], h, s[1], a, 0.95, 0.75, 0.45, MAT.METAL, WHITE)
        else if (r < 0.9) kit.cyl(s[0], h, s[1], 0, 0.07, 3.6, 0.07, MAT.METAL, GREY)
        else kit.box(s[0], h, s[1], a, 1.5 + rnd(), 0.8 + rnd(), 1.2, MAT.PLAIN, tone)
      }
      // Rows of solar panels on some large roofs
      if (b.size > 650 && dice(id, 41, 1) < 0.10) { const ca = Math.cos(a), sa = Math.sin(a); for (let u = -5; u <= 5; u++) for (let v = -5; v <= 5; v++) { const x = b.cx + ca * u * 6.6 - sa * v * 3, z = b.cz + sa * u * 6.6 + ca * v * 3; if (inside(x, z, 3.6) && !used.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + 3)) kit.box(x, h + 0.25, z, a, 6.3, 0.08, 1.8, MAT.SOLAR, GREY, 0.28) } }
    }
    balconies(kit, p, area, h, id, paint, rnd) {
      const style = dice(id, 7, 1)
      for (let k = 0; k < p.length; k += 2) {
        const l = (k + 2) % p.length, dx = p[l] - p[k], dz = p[l + 1] - p[k + 1], real = Math.hypot(dx, dz), len = M.even(real)
        if (len <= 5) continue
        const shop = M.shopWall(p[k], p[k + 1], p[l], p[l + 1], area), gh = shop && (h > 8.5 || id / 571 < 0.42) ? 4.1 : 3.3, floors = Math.round((h - gh) / 3.1)
        if (floors < 1) continue
        const tall = (h - gh) / floors, across = Math.max(1, Math.floor(len / 3.2 + 0.5)), w = len / across, a = area > 0 ? Math.atan2(-dz, -dx) : Math.atan2(dz, dx)
        for (let i = 0; i < across; i++) {
          if (dice(id, i, 99 + Math.floor(len * 4)) >= 0.46 || (h > 26 && style > 0.62)) continue
          for (let j = 0; j < floors; j++) {
            const r = dice(id * 31 + Math.floor(len * 4), i, j)
            if (r < 0.13) continue
            const t = r < 0.26 ? 3 : style < 0.3 ? 3 : style < 0.5 ? 2 : style < 0.62 ? 4 : style < 0.8 ? 3 : 2, s = area > 0 ? real - (i + 0.5) * w : (i + 0.5) * w
            kit.add('tray', p[k] + (dx / real) * s, gh + j * tall, p[k + 1] + (dz / real) * s, a, w * 0.94, 1, 1.2, MAT.RAIL, t === 2 ? paint : WHITE.map((v) => v * 0.8), t)
          }
        }
      }
    }
    streets(kit, c, rnd, at, claim) {
      const strip = (s, w, y, mat, info, uv) => {
        const ya = y + (s.y0 || 0), yb = y + (s.y1 || 0)
        kit.quad([s.a[0] + s.ma[0] * w, ya, s.a[1] + s.ma[1] * w], [s.b[0] + s.mb[0] * w, yb, s.b[1] + s.mb[1] * w], [s.b[0] - s.mb[0] * w, yb, s.b[1] - s.mb[1] * w], [s.a[0] - s.ma[0] * w, ya, s.a[1] - s.ma[1] * w], [[s.s0, w], [s.s1, w], [s.s1, -w], [s.s0, -w]], mat, WHITE, info)
      }
      const cap = (x, z, dx, dz, w, y, mat, info) => {
        const I = [mat, ...info], m = kit.v(x, y, z, 0, 1, 0, 15, 0, I, WHITE), a = Math.atan2(dz, dx) - Math.PI / 2
        let last = kit.v(x + Math.cos(a) * w, y, z + Math.sin(a) * w, 0, 1, 0, 15, w, I, WHITE)
        for (let i = 1; i <= 8; i++) { const t = a + (i * Math.PI) / 8, q = kit.v(x + Math.cos(t) * w, y, z + Math.sin(t) * w, 0, 1, 0, 15, w, I, WHITE); kit.i.push(m, q, last); last = q }
      }
      for (const w of c.walks) { const [ax, az, bx, bz] = w, dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); if (l < 0.05) continue; const sx = (-dz / l) * 1.25, sz = (dx / l) * 1.25, ex = (dx / l) * 0.6, ez = (dz / l) * 0.6; kit.quad([ax - ex + sx, 0.055, az - ez + sz], [bx + ex + sx, 0.055, bz + ez + sz], [bx + ex - sx, 0.055, bz + ez - sz], [ax - ex - sx, 0.055, az - ez - sz], [[0, 0], [0, 0], [0, 0], [0, 0]], MAT.PATH, WHITE) }
      for (const s of c.roads) {
        const r = s.r, w = r.width / 2, side = r.rank < 4 ? 2.4 : r.rank === 4 ? 1.6 : 1.0, info = [r.total, r.laneWidth, r.oneway ? 1 : 0]
        const y = 0.10 - r.rank * 0.003
        strip(s, w + side, 0.065, MAT.PAVE, info); strip(s, w, y, MAT.ROAD, info)
        if (s.first && !r.cut?.[0]) { cap(...s.a, -s.dx, -s.dz, w + side, 0.065, MAT.PAVE, info); cap(...s.a, -s.dx, -s.dz, w, y, MAT.ROAD, info) }
        if (s.last && !r.cut?.[1]) { cap(...s.b, s.dx, s.dz, w + side, 0.065, MAT.PAVE, info); cap(...s.b, s.dx, s.dz, w, y, MAT.ROAD, info) }
        const len = s.s1 - s.s0, town = this.townAt(...s.a), a = Math.atan2(s.dz, s.dx)
        // Cars left at the kerb
        if (r.rank >= 3 && town > 0.14) for (const k of [-1, 1]) for (let d = 3; d < len - 3; d += 5.4 + rnd()) {
          if (rnd() > (r.rank > 4 ? 0.5 : 0.42)) continue
          const o = k * (w + (side > 1.2 ? 0.55 : 0.2)), x = s.a[0] + s.dx * d - s.dz * o, z = s.a[1] + s.dz * d + s.dx * o
          if (this.graph.over(x, z).some((q) => q.e.road !== r && Math.abs(q.side) < q.e.road.width / 2 + 1)) continue
          kit.add('car', x, 0.07, z, a + (rnd() < 0.5 ? Math.PI : 0) + (rnd() - 0.5) * 0.05, 0.94 + rnd() * 0.08, 0.94 + rnd() * 0.16, 1, MAT.CAR, M.carPaint(dice(Math.round(x * 9) + 90000, Math.round(z * 9) + 90000, 4)))
        }
        // Lamps and street trees
        if (r.rank < 4) for (let d = (30 - (s.s0 % 30)) % 30; d < len; d += 30) for (const k of r.width > 9 ? [-1, 1] : [1]) {
          const o = k * (w + 0.7), x = s.a[0] + s.dx * d - s.dz * o, z = s.a[1] + s.dz * d + s.dx * o
          if (this.graph.over(x, z).some((q) => q.e.road !== r && Math.abs(q.side) < q.e.road.width / 2 + 0.3)) continue
          kit.cyl(x, 0, z, 0, 0.17, 8, 0.17, MAT.METAL, [0.2, 0.2, 0.2]); kit.box(x + s.dz * k * 0.9, 7.9, z - s.dx * k * 0.9, a, 0.3, 0.12, 2, MAT.LAMP, GREY)
        }
        if (r.rank < 4 && town > 0.2) for (const k of [-1, 1]) for (let d = 4; d < len; d += 8.5) {
          const o = k * (w + 1.9), x = s.a[0] + s.dx * d - s.dz * o, z = s.a[1] + s.dz * d + s.dx * o
          if (rnd() > 0.8 || this.graph.over(x, z).some((q) => q.e.road !== r && Math.abs(q.side) < q.e.road.width / 2 + 1.5) || at(x - s.dz * k * 3.4, z + s.dx * k * 3.4) === 1) continue
          if (claim(x, z, 5)) kit.tree(x, z, 6.2 + 2.6 * rnd(), (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * 14)), LEAF[Math.floor(rnd() * 4)].map((v) => v * (0.9 + 0.25 * rnd())))
        }
      }
      for (const s of c.decks) {
        const r = s.r, w = r.width / 2, info = [r.total, r.laneWidth, r.oneway ? 1 : 0], high = Math.max(s.y0, s.y1) > 0.3
        strip(s, w + 1, 0.07, MAT.PAVE, info); strip(s, w, 0.12, r.rank < 5 && r.total > 1 ? MAT.LINES : MAT.ROAD, info)
        if (!high) continue
        for (const k of [1, -1]) {
          const A = [s.a[0] + s.ma[0] * (w + 1) * k, s.a[1] + s.ma[1] * (w + 1) * k], B = [s.b[0] + s.mb[0] * (w + 1) * k, s.b[1] + s.mb[1] * (w + 1) * k], low = (y) => (y < 3.2 ? 0 : y - 1.3)
          const q = [[A[0], low(s.y0), A[1]], [B[0], low(s.y1), B[1]], [B[0], s.y1 + 0.95, B[1]], [A[0], s.y0 + 0.95, A[1]]]
          if (k < 0) q.reverse()
          kit.quad(...q, [[0, 0], [0, 0], [0, 0], [0, 0]], MAT.PLAIN, GREY); kit.quad(q[3], q[2], q[1], q[0], [[0, 0], [0, 0], [0, 0], [0, 0]], MAT.PLAIN, GREY)
        }
        if (Math.min(s.y0, s.y1) > 3.4 && s.s1 - s.s0 > 8) for (const k of [-0.6, 0.6]) kit.cyl((s.a[0] + s.b[0]) / 2 - s.dz * w * k, 0, (s.a[1] + s.b[1]) / 2 + s.dx * w * k, 0, 1.1, (s.y0 + s.y1) / 2 - 1, 1.1, MAT.PLAIN, GREY)
      }
      for (const [r, e, a, b] of c.marks) {
        const P = (d) => [e.from.x + e.dx * d, e.from.z + e.dz * d], n = [-e.dz, e.dx]
        strip({ a: P(a), b: P(b), ma: n, mb: n, s0: a, s1: b }, r.width / 2, 0.106, MAT.LINES, [r.total, r.laneWidth, r.oneway ? 1 : 0])
      }
      for (const [x, z, dx, dz, h] of c.zebra) { const n = [-dz, dx]; strip({ a: [x - dx * 1.9, z - dz * 1.9], b: [x + dx * 1.9, z + dz * 1.9], ma: n, mb: n, s0: 0, s1: 3.8 }, h - 0.25, 0.112, MAT.ZEBRA, [0, 0, 0]) }
    }
  }
  const CARS = ['#e9ebec', '#e4e5e4', '#c3c7ca', '#2a2f36', '#17191d', '#50565d', '#8c1f26', '#1f3f6e', '#8d9297', '#d9d4c6', '#6f7f8c', '#a33b2a', '#f4f4f2', '#23272c'].map(lin)
  M.carPaint = (r) => CARS[Math.floor(r * CARS.length)]

  /* ------------------------------------------------------------------ renders tiles and puts them on the screen */
  class Relief {
    constructor(canvas, data, graph, opts = {}) {
      this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.keep })
      this.renderer.outputColorSpace = T.LinearSRGBColorSpace
      this.renderer.autoClear = false
      this.data = data
      this.city = new City(data, graph)
      this.rot = 0
      this.phone = Math.min(innerWidth, innerHeight) < 600
      this.fast = opts.fast
      this.tiles = new Map()
      this.built = new Map()
      this.maxTiles = this.phone ? 70 : 170
      this.maxBuilt = this.phone ? 110 : 260
      this.scene = new T.Scene()
      this.scene.matrixWorldAutoUpdate = false
      this.cam = new T.Camera()
      const V3 = () => ({ value: new T.Vector3() })
      this.u = { V: { value: new T.Matrix4() }, S: V3(), R: V3(), U: V3(), F: V3(), night: { value: 0 }, px: { value: 0.3 }, pass: { value: 0 }, shadowMap: { value: null }, topMap: { value: null }, sunM: { value: new T.Matrix4() }, topBox: { value: new T.Vector4() }, shPx: { value: new T.Vector2() }, sunC: V3(), skyC: V3(), gndC: V3(), lowC: V3(), grain: { value: M.softNoise() }, townMap: { value: null }, townBox: { value: new T.Vector4() }, ta: { value: null }, tb: { value: null }, upC: { value: null }, upM: { value: null }, gdC: { value: null }, gdM: { value: null }, floorC: { value: null } }
      const t = this.city.town, raw = new Uint8Array(t.w * t.h * 4)
      for (let i = 0; i < t.w * t.h; i++) { raw[4 * i] = Math.min(255, t.v[i] * 255); raw[4 * i + 3] = 255 }
      const tex = new T.DataTexture(raw, t.w, t.h)
      tex.magFilter = tex.minFilter = T.LinearFilter
      tex.needsUpdate = true
      this.u.townMap.value = tex
      this.u.townBox.value.set(t.x, t.z, 1 / (t.w * t.s), 1 / (t.h * t.s))
      const mat = (vs, fs, o = {}) => new T.ShaderMaterial({ uniforms: this.u, vertexShader: vs.replace(/precision[^;]*;/g, ''), fragmentShader: fs, side: T.DoubleSide, ...o })
      this.mats = { mesh: mat(meshVS, cityFS), inst: mat(instVS, cityFS), tree: mat(treeVS, treeFS) }
      this.shapes = {}
      for (const k of ['box', 'cyl', 'dome', 'car', 'person', 'tray', 'bus']) {
        const s = template(k)
        this.shapes[k] = { position: new T.BufferAttribute(s.pos, 3), nrm: new T.BufferAttribute(s.nor, 3), part: new T.BufferAttribute(s.part, 1), raw: s }
      }
      this.shapes.leaf = new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0]), 3)
      const depth = (n) => { const r = new T.WebGLRenderTarget(n, n, { depthTexture: new T.DepthTexture(n, n, T.UnsignedIntType), minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }); r.depthTexture.minFilter = r.depthTexture.magFilter = T.NearestFilter; return r }
      this.sun = depth(this.fast ? 1536 : this.phone ? 1536 : 2560)
      this.top = depth(this.phone ? 512 : 768)
      this.ss = opts.ss || 2
      this.big = new T.WebGLRenderTarget(TILE * this.ss, TILE * this.ss, { samples: opts.samples ?? (this.phone ? 0 : 4), minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false })
      this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), null)
      this.quad.frustumCulled = false
      this.flat = new T.Scene()
      this.flat.add(this.quad)
      this.shrink = new T.ShaderMaterial({ uniforms: { map: { value: null } }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 q; uniform sampler2D map; void main(){ gl_FragColor=texture2D(map,q); }', depthTest: false, depthWrite: false })
      // On the screen: the tile with its height, so that cars know what is in front of them
      const sky = 'uniform vec3 mist; uniform vec2 edge; uniform vec4 Rt; uniform float soft;'
      this.show = new T.ShaderMaterial({
        uniforms: { map: { value: null }, box: { value: new T.Vector4() }, area: { value: new T.Vector4() }, part: { value: new T.Vector4(0, 0, 1, 1) }, mist: V3(), edge: { value: new T.Vector2(...data.bounds) }, Rt: { value: new T.Vector4() }, d0: { value: 0 }, fade: { value: 1 }, grade: { value: new T.Vector3(1, 1, 1) }, plain: { value: 0 }, soft: { value: 0 } },
        vertexShader: 'varying vec2 q,g; uniform vec4 box,area,part; void main(){ q=mix(part.xy,part.zw,uv); g=mix(area.xy,area.zw,uv); gl_Position=vec4(mix(box.xy,box.zw,uv),0.,1.); }',
        fragmentShader: `varying vec2 q,g; uniform sampler2D map; uniform float d0,fade,plain; uniform vec3 grade; ${sky}
   void main(){ vec4 c=texture2D(map,q); float h=plain>.5?0.:c.a*c.a*150.; float gr=(g.y+h*${CE})/${SE}; vec2 w=Rt.xy*g.x+Rt.zw*gr; float dep=gr*${CE}+h*${SE};
    vec2 e=edge-abs(w); float m=smoothstep(-60.,620.,min(e.x,e.y)); vec3 k=c.rgb*grade; k=mix(mist,k,m);
    gl_FragDepth=clamp(.5-(dep-d0)/9000.,0.,1.); gl_FragColor=vec4(k,fade); }`,
        transparent: true, depthFunc: T.AlwaysDepth,
      })
      this.moving = {}
      const ground = this.pack(this.city.ground(), 'all')
      this.scene.add(ground.group)
      this.under = ground.group
      this.far = {}
      this.hour(15.5)
      this.ready = false
    }
    static open(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src }) }
    async load() {
      const open = Relief.open, [upC, upM, gdC, gdM, floor, a, b] = await Promise.all([...['upc', 'upm', 'gdc', 'gdm', 'floor'].map((k) => open(LOOKS[k])), open(TREES.a), open(TREES.b)])
      const u = this.u, layers = (...x) => { const t = M.pictureLayers(...x); t.anisotropy = 8; return t }
      u.upC.value = layers(upC, 256, 256, 19); u.upM.value = layers(upM, 256, 256, 19); u.gdC.value = layers(gdC, 512, 256, 12); u.gdM.value = layers(gdM, 512, 256, 12)
      const f = layers(floor, 512, 512, 6); f.wrapS = f.wrapT = T.RepeatWrapping; u.floorC.value = f
      for (const [k, img] of [['ta', a], ['tb', b]]) { const t = new T.Texture(img); t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.colorSpace = T.NoColorSpace; t.needsUpdate = true; u[k].value = t }
      this.ready = true
    }
    axes(r = this.rot) { const [tx, tz] = TURN[r]; return { tx, tz, rx: tz, rz: -tx } }
    xy(x, z, h = 0) { const a = this.axes(); return [a.rx * x + a.rz * z, (a.tx * x + a.tz * z) * SE - h * CE] }
    inv(u, v) { const a = this.axes(), g = v / SE; return [a.rx * u + a.tx * g, a.rz * u + a.tz * g] }
    // Sun for an hour of the day. sunrise and sunset are the real ones. The arc is a little higher than in winter
    hour(h, rise = 7, set = 17.2) {
      const t = (h - rise) / (set - rise), day = t > 0.0 && t < 1, k = clamp(t, 0.02, 0.98)
      const up = day ? Math.max(0.16, Math.sin(k * Math.PI) * 0.70) : 0.75, az = ((90 + 180 * k) * Math.PI) / 180, low = day ? 1 - Math.min(1, (up - 0.16) / 0.27) : 0
      const flat = Math.sqrt(1 - up * up)
      // Light from exactly behind or in front of the camera looks dull, so the arc leans to the side
      const S = day ? new T.Vector3(Math.sin(az) * flat, up, -Math.cos(az) * flat) : new T.Vector3(-0.42, 0.72, 0.55)
      S.normalize()
      this.u.S.value.copy(S)
      this.u.night.value = day ? 0 : 1
      const mix = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w), set3 = (u, v) => u.value.set(...v)
      if (day) {
        set3(this.u.sunC, mix([1.80, 1.54, 1.19], [3.3, 1.72, 0.74], low)); set3(this.u.skyC, mix([0.29, 0.355, 0.46], [0.38, 0.35, 0.45], low)); set3(this.u.gndC, mix([0.21, 0.19, 0.165], [0.32, 0.22, 0.17], low)); set3(this.u.lowC, [0.05, 0.047, 0.042])
      } else { set3(this.u.sunC, [0.055, 0.075, 0.13]); set3(this.u.skyC, [0.055, 0.080, 0.150]); set3(this.u.gndC, [0.030, 0.034, 0.055]); set3(this.u.lowC, [0.012, 0.010, 0.008]) }
      this.low = low
      this.day = day
      const mist = day ? mix([0.80, 0.85, 0.86], [0.88, 0.76, 0.66], low) : [0.055, 0.075, 0.12]
      this.show.uniforms.mist.value.set(...mist)
      this.farGrade = day ? mix([1, 1, 1], [1.06, 0.9, 0.78], low) : [1, 1, 1]
      const key = day ? 'd' + Math.round(k * 14) : 'n'
      if (key !== this.light) { this.light = key; this.dirty = true }
    }
    // Put the collected pieces on the graphics card
    pack(kit) {
      const group = new T.Group(), fine = new T.Group()
      group.matrixAutoUpdate = fine.matrixAutoUpdate = false
      const mesh = (g, m, to) => { const o = new T.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; to.add(o) }
      if (kit.i.length) {
        const g = new T.BufferGeometry()
        g.setAttribute('position', new T.Float32BufferAttribute(kit.p, 3))
        g.setAttribute('nrm', new T.BufferAttribute(Int8Array.from(kit.n, (v) => Math.round(v * 127)), 3, true))
        g.setAttribute('uv', new T.Float32BufferAttribute(kit.u, 2))
        g.setAttribute('info', new T.Float32BufferAttribute(kit.f, 4))
        g.setAttribute('tint', new T.BufferAttribute(Uint8Array.from(kit.c, (v) => clamp(Math.round(v * 255), 0, 255)), 3, true))
        g.setIndex(kit.i)
        mesh(g, this.mats.mesh, group)
      }
      for (const [k, list] of Object.entries(kit.set)) if (list.length) mesh(this.many(k, list), this.mats.inst, k === 'box' || k === 'cyl' || k === 'dome' ? group : fine)
      if (kit.trees.length) {
        const g = new T.InstancedBufferGeometry(), b = new T.InstancedInterleavedBuffer(new Float32Array(kit.trees), 8)
        g.setAttribute('position', this.shapes.leaf); g.setAttribute('iA', new T.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('iB', new T.InterleavedBufferAttribute(b, 4, 4)); g.instanceCount = kit.trees.length / 8
        mesh(g, this.mats.tree, group)
      }
      group.add(fine)
      return { group, fine }
    }
    many(k, list) {
      const g = new T.InstancedBufferGeometry(), s = this.shapes[k], b = new T.InstancedInterleavedBuffer(new Float32Array(list), 12)
      g.setAttribute('position', s.position); g.setAttribute('nrm', s.nrm)
      let part = s.part
      g.setAttribute('part', part); g.setAttribute('iA', new T.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('iB', new T.InterleavedBufferAttribute(b, 4, 4)); g.setAttribute('iC', new T.InterleavedBufferAttribute(b, 4, 8))
      g.instanceCount = list.length / 12
      return g
    }
    chunk(c) {
      let b = this.built.get(c.k)
      if (!b) { b = this.pack(this.city.build(c)); this.scene.add(b.group) }
      this.built.delete(c.k)
      this.built.set(c.k, b)
      b.used = this.tick
      return b
    }
    trim() {
      for (const [k, b] of this.built) {
        if (this.built.size <= this.maxBuilt || b.used === this.tick) break
        this.scene.remove(b.group)
        b.group.traverse((o) => { if (o.geometry) { for (const n of ['position', 'nrm', 'part']) if (o.geometry.isInstancedBufferGeometry) o.geometry.deleteAttribute(n); o.geometry.dispose() } })
        this.built.delete(k)
      }
    }
    // Squares of the city that can touch a piece of the picture
    seen(X, Y, w, h) {
      const a = this.axes(), out = []
      for (const c of this.city.cells.values()) {
        const us = [], vs = []
        for (const x of [c.x0, c.x1]) for (const z of [c.z0, c.z1]) (us.push(a.rx * x + a.rz * z), vs.push((a.tx * x + a.tz * z) * SE))
        if (Math.max(...us) + 6 < X || Math.min(...us) - 6 > X + w || Math.max(...vs) + 4 < Y || Math.min(...vs) - c.h * CE - 4 > Y + h) continue
        out.push(c)
      }
      return out
    }
    // How many squares still have to be made before this tile can be drawn. Makes one of them
    prepare(t) {
      this.tick = (this.tick || 0) + 1
      if (!t.need) {
        t.need = this.seen(t.x, t.y, t.w, t.w)
        const hm = Math.max(16, ...t.need.map((c) => c.h)), a = this.axes(), S = this.u.S.value
        t.h = hm
        // Everything that can throw a shadow into it
        const reach = Math.min(420, (hm * Math.hypot(S.x, S.z)) / S.y), pad = 26
        const P = []
        for (const u of [t.x, t.x + t.w]) for (const g of [t.y / SE, (t.y + t.w + hm * CE) / SE]) P.push([a.rx * u + a.tx * g, a.rz * u + a.tz * g])
        const xs = P.map((p) => p[0]), zs = P.map((p) => p[1])
        t.box = [Math.min(...xs) - pad, Math.min(...zs) - pad, Math.max(...xs) + pad, Math.max(...zs) + pad]
        const q = [Math.min(t.box[0], t.box[0] + (S.x / Math.hypot(S.x, S.z)) * reach), Math.min(t.box[1], t.box[1] + (S.z / Math.hypot(S.x, S.z)) * reach), Math.max(t.box[2], t.box[2] + (S.x / Math.hypot(S.x, S.z)) * reach), Math.max(t.box[3], t.box[3] + (S.z / Math.hypot(S.x, S.z)) * reach)]
        const have = new Set(t.need.map((c) => c.k))
        t.cast = [...this.city.cells.values()].filter((c) => !have.has(c.k) && c.x1 > q[0] && c.x0 < q[2] && c.z1 > q[1] && c.z0 < q[3] && (c.h > 20 || (c.x1 > t.box[0] && c.x0 < t.box[2] && c.z1 > t.box[1] && c.z0 < t.box[3])))
      }
      for (const c of [...t.need, ...t.cast]) if (!this.built.has(c.k)) { this.chunk(c); return true }
      return false
    }
    render(t) {
      const { renderer, u } = this, a = this.axes(), S = u.S.value, list = [...t.need, ...t.cast].map((c) => this.chunk(c)), set = new Set(list), rows = (m, r) => m.set(r[0][0], r[0][1], r[0][2], r[0][3], r[1][0], r[1][1], r[1][2], r[1][3], r[2][0], r[2][1], r[2][2], r[2][3], 0, 0, 0, 1)
      for (const b of this.built.values()) { b.group.visible = set.has(b); b.fine.visible = t.q >= 1 }
      u.R.value.set(a.rx, 0, a.rz); u.U.value.set(-a.tx * SE, CE, -a.tz * SE); u.F.value.set(a.tx * CE, SE, a.tz * CE)
      u.px.value = 1 / t.q
      const old = renderer.getRenderTarget()
      // 1. What the sun sees
      const Lr = new T.Vector3(S.z, 0, -S.x).normalize(), Lu = new T.Vector3().crossVectors(S, Lr)
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, mid = 0
      for (const e of [t.x, t.x + t.w]) for (const v of [t.y, t.y + t.w]) for (const h of [0, t.h]) {
        const g = (v + h * CE) / SE, p = new T.Vector3(a.rx * e + a.tx * g, h, a.rz * e + a.tz * g), l = p.dot(Lr), m = p.dot(Lu)
        x0 = Math.min(x0, l); x1 = Math.max(x1, l); y0 = Math.min(y0, m); y1 = Math.max(y1, m); mid += p.dot(S) / 8
      }
      const sw = x1 - x0 + 8, sh = y1 - y0 + 8, sx = (x0 + x1) / 2, sy = (y0 + y1) / 2, D = 2400
      const row = (v, k, o) => [v.x * k, v.y * k, v.z * k, o]
      rows(u.sunM.value, [row(Lr, 2 / sw, (-sx * 2) / sw), row(Lu, 2 / sh, (-sy * 2) / sh), row(S, -1 / D, mid / D)])
      const soft = Math.max(0.28, (1.3 * Math.max(sw, sh)) / this.sun.width)
      u.shPx.value.set(soft / sw, soft / sh)
      u.V.value.copy(u.sunM.value)
      u.shadowMap.value = u.topMap.value = null
      const keep = u.R.value.clone(), keepU = u.U.value.clone()
      u.R.value.copy(Lr); u.U.value.copy(Lu)
      const go = (target, pass) => { u.pass.value = pass; renderer.setRenderTarget(target); renderer.clear(); renderer.render(this.scene, this.cam) }
      go(this.sun, 1)
      u.R.value.copy(keep); u.U.value.copy(keepU)
      // 2. How high everything is, from straight above
      const [bx0, bz0, bx1, bz1] = t.box, bw = bx1 - bx0, bh = bz1 - bz0
      rows(u.V.value, [[2 / bw, 0, 0, -(bx0 + bx1) / bw], [0, 0, 2 / bh, -(bz0 + bz1) / bh], [0, -2 / 170, 0, (2 * 165) / 170 - 1]])
      go(this.top, 2)
      u.topBox.value.set(bx0, bz0, 1 / bw, 1 / bh)
      // 3. The picture
      const cy = t.y + t.w / 2, d0 = (cy / SE) * CE
      rows(u.V.value, [[(a.rx * 2) / t.w, 0, (a.rz * 2) / t.w, (-2 * t.x) / t.w - 1], [(-a.tx * SE * 2) / t.w, (CE * 2) / t.w, (-a.tz * SE * 2) / t.w, 1 + (2 * t.y) / t.w], [(-a.tx * CE) / 3000, -SE / 3000, (-a.tz * CE) / 3000, d0 / 3000]])
      u.shadowMap.value = this.sun.depthTexture
      u.topMap.value = this.top.depthTexture
      go(this.big, 0)
      t.rt ||= new T.WebGLRenderTarget(TILE, TILE, { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false })
      this.shrink.uniforms.map.value = this.big.texture
      this.quad.material = this.shrink
      renderer.setRenderTarget(t.rt)
      renderer.render(this.flat, this.cam)
      renderer.setRenderTarget(old)
      t.done = true
      t.light = this.light
      t.day = this.day
      t.born = performance.now()
      this.trim()
    }
    level(Z) { const z = Z * this.dpr * (this.fast ? 0.6 : 0.78); return z <= 0.5 ? 0.5 : z <= 1 ? 1 : z <= 2 ? 2 : z <= 4 ? 4 : 8 }
    size(w, h, dpr = 1) { this.w = w; this.h = h; this.dpr = dpr; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false) }
    // The picture of the whole city, for when you are far away
    farPicture(rot, night) {
      const k = rot + (night ? 'n' : 'd')
      if (!(k in this.far)) {
        this.far[k] = null
        // As a script, so that it also works when the page is opened as a file
        const tag = document.createElement('script')
        tag.src = 'data/view-' + k + '.js'
        tag.onload = async () => {
          const t = new T.Texture(await Relief.open(globalThis.VIEWS[k]))
          delete globalThis.VIEWS[k]
          Object.assign(t, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: 4, colorSpace: T.NoColorSpace, needsUpdate: true })
          this.far[k] = t
          this.dirty = true
        }
        document.head.append(tag)
      }
      return this.far[k]
    }
    paint(U, V, Z, lists, budget = 9) {
      const { renderer } = this, W = this.w, H = this.h, X = U - W / 2 / Z, Y = V - H / 2 / Z, q = this.level(Z), a = this.axes(), start = performance.now()
      const live = Z >= FLOOR_ZOOM, span = TILE / q, want = []
      if (live && this.ready) for (let j = Math.floor(Y / span); j * span < Y + H / Z; j++) for (let i = Math.floor(X / span); i * span < X + W / Z; i++) {
        const id = this.rot + ':' + q + ':' + i + ':' + j
        let t = this.tiles.get(id)
        if (!t) this.tiles.set(id, (t = { id, q, i, j, rot: this.rot, x: i * span, y: j * span, w: span }))
        else { this.tiles.delete(id); this.tiles.set(id, t) }
        if (t.light !== this.light) { if (t.wish !== this.light) { t.need = null; t.wish = this.light } want.push(t) }
        t.used = start
      }
      // Middle of the picture first
      want.sort((m, n) => Math.hypot(m.x + span / 2 - U, m.y + span / 2 - V) - Math.hypot(n.x + span / 2 - U, n.y + span / 2 - V))
      for (const t of want) { let busy; while ((busy = this.prepare(t)) && performance.now() - start < budget); if (busy) break; this.render(t); if (performance.now() - start > budget) break }
      this.waiting = want.length ? want.filter((t) => t.light !== this.light).length : 0
      for (const [id, t] of this.tiles) { if (this.tiles.size <= this.maxTiles || t.used === start) break; t.rt?.dispose(); this.tiles.delete(id) }
      // On the screen
      renderer.setRenderTarget(null)
      const s = this.show.uniforms
      renderer.setClearColor(new T.Color(...s.mist.value.toArray()), 1)
      renderer.clear()
      s.Rt.value.set(a.rx, a.rz, a.tx, a.tz)
      s.d0.value = (V / SE) * CE
      this.quad.material = this.show
      const put = (map, x, y, w, h, plain, fade, grade) => {
        s.map.value = map; s.plain.value = plain; s.fade.value = fade; s.grade.value.set(...grade)
        s.box.value.set(((x - X) * Z * 2) / W - 1, 1 - ((y + h - Y) * Z * 2) / H, ((x + w - X) * Z * 2) / W - 1, 1 - ((y - Y) * Z * 2) / H)
        s.area.value.set(x, y + h, x + w, y)
        renderer.render(this.flat, this.cam)
      }
      const far = this.farPicture(this.rot, !this.day) , E = Relief.EXTENT
      if (far) put(far, -E[0], -E[1], E[0] * 2, E[1] * 2, 1, 1, this.farGrade)
      if (live) {
        const shown = [...this.tiles.values()].filter((t) => t.done && t.day === this.day && t.rot === this.rot && t.x < X + W / Z && t.x + t.w > X && t.y < Y + H / Z && t.y + t.w > Y && (t.q === q || this.waiting))
        shown.sort((m, n) => (m.q === q) - (n.q === q) || (n.q > q) - (m.q > q) || m.q - n.q)
        for (const t of shown) { const f = clamp((start - t.born) / 260, 0, 1); if (f < 1) this.dirty = true; put(t.rt.texture, t.x, t.y, t.w, t.w, 0, t.q === q ? Math.max(0.02, f) : 1, [1, 1, 1]) }
      }
      if (lists) this.traffic(lists, X, Y, Z, V)
      return this.waiting
    }
    // Cars and buses, drawn every frame over the finished tiles
    traffic(lists, X, Y, Z, V) {
      const u = this.liveU ||= { V: { value: new T.Matrix4() }, S: this.u.S, sunC: this.u.sunC, skyC: this.u.skyC, night: this.u.night, F: this.u.F }
      this.liveMat ||= new T.ShaderMaterial({
        uniforms: u, side: T.DoubleSide,
        vertexShader: `uniform mat4 V; attribute vec4 iA; attribute vec4 iC; attribute vec3 nrm; attribute float part; varying vec3 n,c; varying float k;
   void main(){ vec3 q=position; float a=cos(iA.w),b=sin(iA.w); vec3 p=vec3(iA.x+a*q.x-b*q.z,iA.y+q.y*iC.w,iA.z+b*q.x+a*q.z); n=vec3(a*nrm.x-b*nrm.z,nrm.y,b*nrm.x+a*nrm.z); c=iC.rgb; k=part; gl_Position=V*vec4(p,1.); gl_Position.z-=.00012; }`,
        fragmentShader: `uniform vec3 S,sunC,skyC,F; uniform float night; varying vec3 n,c; varying float k;
   void main(){ vec3 a=k<.5?c:k<1.5?vec3(.02,.026,.032):k<2.5?vec3(.014):k<3.5?vec3(.8):k<4.5?vec3(.32,.012,.01):vec3(.45); vec3 m=normalize(n); vec3 o=a*(sunC*max(dot(m,S),0.)*.9+skyC*(.45+.45*m.y)+.08); if(k<1.5){ vec3 e=reflect(-F,m); o+=skyC*.22*smoothstep(-.1,.5,e.y)*(k>.5?1.4:.6); }
    if(night>.5){ if(k>2.5&&k<3.5)o=vec3(2.6,2.2,1.5); else if(k>3.5&&k<4.5)o=vec3(1.4,.05,.03); else if(k>.5&&k<1.5)o+=vec3(.05,.035,.02); }
    o=(o*(2.51*o+.03))/(o*(2.43*o+.59)+.14); gl_FragColor=vec4(pow(clamp(o,0.,1.),vec3(1./2.2)),1.); }` })
      this.blobMat ||= new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: `uniform mat4 V; uniform vec3 S; attribute vec4 iA; attribute vec4 iC; varying vec2 q; varying float w; void main(){ q=position.xz*2.; w=iC.w; vec2 s=vec2(iC.x,iC.y)*position.xz*2.; float a=cos(iA.w),b=sin(iA.w); vec2 o=-S.xz/max(S.y,.35)*.55; vec3 p=vec3(iA.x+a*s.x-b*s.y+o.x,iA.y+.1,iA.z+b*s.x+a*s.y+o.y); gl_Position=V*vec4(p,1.); gl_Position.z-=.0001; }`, fragmentShader: 'varying vec2 q; varying float w; void main(){ vec2 d=abs(q); float a=(1.-smoothstep(.62,1.,d.x))*(1.-smoothstep(.5,1.,d.y)); gl_FragColor=vec4(.01,.015,.03,a*.5); }' })
      const a = this.axes(), W = this.w / Z, H = this.h / Z, d0 = (V / SE) * CE
      u.V.value.set((a.rx * 2) / W, 0, (a.rz * 2) / W, (-2 * X) / W - 1, (-a.tx * SE * 2) / H, (CE * 2) / H, (-a.tz * SE * 2) / H, 1 + (2 * Y) / H, (-a.tx * CE) / 4500, -SE / 4500, (-a.tz * CE) / 4500, d0 / 4500, 0, 0, 0, 1)
      this.u.F.value.set(a.tx * CE, SE, a.tz * CE)
      this.liveScene ||= new T.Scene()
      for (const k of ['car', 'bus']) {
        let m = this.moving[k]
        if (!m) {
          const N = 2600, A = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4), C = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4), B = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4)
          A.usage = C.usage = B.usage = T.DynamicDrawUsage
          const g = new T.InstancedBufferGeometry(), s = this.shapes[k], b = new T.InstancedBufferGeometry()
          g.setAttribute('position', s.position.clone()); g.setAttribute('nrm', s.nrm.clone()); g.setAttribute('part', s.part.clone()); g.setAttribute('iA', A); g.setAttribute('iC', C)
          b.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5]), 3)); b.setAttribute('iA', A); b.setAttribute('iC', B)
          m = this.moving[k] = { A, B, C, g, b, N }
          const shadow = new T.Mesh(b, this.blobMat), body = new T.Mesh(g, this.liveMat)
          shadow.frustumCulled = body.frustumCulled = false; shadow.renderOrder = 1; body.renderOrder = 0
          this.liveScene.add(body, shadow)
        }
        const list = lists[k] || [], n = Math.min(m.N, list.length)
        for (let i = 0; i < n; i++) { const [x, y, z, r, c, t = 1] = list[i]; m.A.array.set([x, y, z, r], i * 4); m.C.array.set([c[0], c[1], c[2], t], i * 4); m.B.array.set(k === 'bus' ? [6, 1.8, 0, 1] : [2.7, 1.35, 0, 1], i * 4) }
        m.g.instanceCount = m.b.instanceCount = n
        for (const q of [m.A, m.B, m.C]) q.needsUpdate = true
      }
      this.renderer.render(this.liveScene, this.cam)
    }
  }
  const FLOOR_ZOOM = 0.34
  Relief.EXTENT = [8400, 5700]
  Relief.MAT = MAT
  Object.assign(M, { Relief, ReliefKit: Kit, reliefTools: { lin, dice, MAT, PAINT, ROOF, CLAY, WHITE, GREY, LEAF, TILE, SE, CE, TURN } })
})(globalThis.Metropolis, THREE)
