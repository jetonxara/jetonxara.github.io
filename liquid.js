// A thick white jelly over a carved relief, drawn on the graphics card.
// The opening is one soft body: a row of round holes on springs that melt into each other. One end stays at home, so the
// relief can always be seen. The other end follows the pointer, overshoots and swings back, as jelly does.
// skin   g: how far the surface is pushed out, b: the speed of that. A stiff sheet, so it quivers and does not flow
const JOINTS=7
function jelly(){
 const {min,max,exp,sin,hypot}=Math
 const joints=Array.from({length:JOINTS},()=>({x:0,y:0,r:0,vx:0,vy:0,vr:0}))
 let asp=1,fat=1,tip={x:0,y:0,hold:0},poke=0,fresh=true
 // Where the body rests: a wide bean on a computer, an upright one on a phone
 function rest(i,t){
  const k=i/(JOINTS-1)*2-1,tall=asp<.8
  const x=tall?asp*(.5+.085*k):asp*.5+.235*fat*k,y=tall?.440-.088*k:.435+.040*k+.030*sin(k*2.6)
  const r=(tall?.162-.026*k*k+.014*k:.158-.030*k*k+.020*k)*fat
  return{x:x+.007*sin(t*.55+i*.9),y:y+.008*sin(t*.43+i*1.1),r:r*(1+.030*sin(t*.61+i*.8))}
 }
 const flat=()=>{const a=new Float32Array(JOINTS*3);joints.forEach((j,i)=>{a[i*3]=j.x;a[i*3+1]=j.y;a[i*3+2]=j.r});return a}
 return{
  resize(ratio){asp=ratio;fat=min(1,.34+.60*asp);fresh=true},
  get fat(){return fat},
  settle(){fresh=true},
  // Presses the jelly, as a finger does
  tap(){poke=1},
  // One step of 1/60 second. aim is the pointer in heights of the screen, or null
  step(t,dt,aim){
   const was=flat()
   if(fresh){
    joints.forEach((j,i)=>Object.assign(j,rest(i,t),{vx:0,vy:0,vr:0}));tip.hold=0;fresh=false
    return{was:flat(),now:flat()}
   }
   // The pull grows quickly and lets go slowly
   tip.hold+=((aim?1:0)-tip.hold)*(1-exp(-dt*(aim?9:1.5)))
   if(aim){tip.x=min(asp-.05,max(.05,aim.x));tip.y=min(.665,max(.27,aim.y))}
   const calm=joints.map((_,i)=>rest(i,t)),way=calm.map(h=>hypot(tip.x-h.x,tip.y-h.y)),near=min(...way),span=max(...way)-near+.06*fat
   joints.forEach((j,i)=>{
    // The nearest part takes hold of the pointer, the far part stays at home
    const h=calm[i],k=1-(way[i]-near)/span,pull=tip.hold*k**1.6
    const gx=h.x+(tip.x-h.x)*pull,gy=h.y+(tip.y-h.y)*pull
    // What is stretched gets thin in the middle, and there is a round pocket under the pointer
    const thin=1/(1+(near*tip.hold/(.62*fat))**2*4*k*(1-k)*.55)
    const gr=h.r*thin*(1-.10*tip.hold*k)
    // Loose at the pointer, stiffer at home. Little damping, so it swings two or three times
    const w=11.5+6.5*k,z=.25
    j.vx+=dt*(w*w*(gx-j.x)-2*z*w*j.vx);j.vy+=dt*(w*w*(gy-j.y)-2*z*w*j.vy)
    j.vr+=dt*(210*(gr-j.r)-6.4*j.vr)+poke*(k>.55?.62:.18)*fat
    j.x+=dt*j.vx;j.y+=dt*j.vy;j.r=max(.02*fat,j.r+dt*j.vr)
   })
   poke=0
   return{was,now:flat()}
  }
 }
}
function porcelain(gl,art){
 if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))return null
 const head=`#version 300 es
 precision highp float; precision highp int;
 uniform sampler2D skin,relief;
 uniform vec2 cell;          // size of one cell of the target, 0 to 1
 uniform float asp,dt,t,fat; // width divided by height. Lengths are in heights of the screen. fat: size of the body on this screen
 uniform vec3 now[${JOINTS}],was[${JOINTS}];   // the joints: x, y, radius
 // Joins two shapes with a thick, round neck
 float melt(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
 // Two circles and the skin stretched around them
 float limb(vec2 p,vec3 a,vec3 b){
  vec2 q=p-a.xy,e=b.xy-a.xy;float len=length(e),k=(a.z-b.z)/max(len,1e-5);
  if(abs(k)>=.999)return a.z>b.z?length(q)-a.z:length(p-b.xy)-b.z;
  vec2 u=e/len,m=vec2(abs(q.x*u.y-q.y*u.x),dot(q,u)),n=vec2(sqrt(1.-k*k),k);
  float s=dot(m,vec2(-n.y,n.x));
  return s<0.?length(m)-a.z:s>len*n.x?length(m-vec2(0.,len))-b.z:dot(m,n)-a.z;
 }
 `
 const body=n=>`float ${n}Body(vec2 p){float d=1e3;for(int i=0;i<${JOINTS-1};i++)d=melt(d,limb(p,${n}[i],${n}[i+1]),.075*fat);return d;}`
 const passes={
 skin:`in vec2 uv;out vec4 o;
 ${body('now')}
 ${body('was')}
 void main(){
  vec2 p=uv*vec2(asp,1.);vec4 m=texture(skin,uv);
  float w=m.g,vw=m.b;
  float around=texture(skin,uv+vec2(cell.x,0.)).g+texture(skin,uv-vec2(cell.x,0.)).g+texture(skin,uv+vec2(0.,cell.y)).g+texture(skin,uv-vec2(0.,cell.y)).g;
  float d=nowBody(p),moved=clamp((d-wasBody(p))/dt,-2.5,2.5);
  // A stiff sheet that springs back at once. What the opening pushes away bulges up beside it
  vw+=dt*(.30*(around-4.*w)*.055/(cell.y*cell.y)-230.*w-5.2*vw-moved*3.6*exp(-pow((d-.03)/(.115*fat),2.)));
  w+=dt*vw;
  o=vec4(0.,clamp(w,-.09,.09),clamp(vw,-3.,3.),1.);}`,
 show:`in vec2 uv;out vec4 o;
 uniform vec2 screen;
 ${body('now')}
 // Where a point on screen falls on the relief. Zero is the top edge of the art
 vec2 place(vec2 at){
  float zoom=max(asp/2.64,mix(.42,.541,smoothstep(.55,1.,asp)));   // on a phone the whole eagle fits
  return vec2(.5+(at.x-.5)*asp/zoom/2.64,.5+(.422-at.y)/zoom);
 }
 // A smooth reading of the skin, with its slope
 vec3 read(vec2 at){
  vec2 n=vec2(textureSize(skin,0)),x=at*n-.5,i=floor(x),k=x-i;
  vec2 k2=k*k,k3=k2*k;
  vec4 a=vec4(1.-3.*k.x+3.*k2.x-k3.x,4.-6.*k2.x+3.*k3.x,1.+3.*k.x+3.*k2.x-3.*k3.x,k3.x)/6.;
  vec4 b=vec4(1.-3.*k.y+3.*k2.y-k3.y,4.-6.*k2.y+3.*k3.y,1.+3.*k.y+3.*k2.y-3.*k3.y,k3.y)/6.;
  vec4 da=vec4(-1.+2.*k.x-k2.x,-4.*k.x+3.*k2.x,1.+2.*k.x-3.*k2.x,k2.x)*.5;
  vec4 db=vec4(-1.+2.*k.y-k2.y,-4.*k.y+3.*k2.y,1.+2.*k.y-3.*k2.y,k2.y)*.5;
  vec3 f=vec3(0.);ivec2 top=ivec2(n)-1;
  for(int y=0;y<4;y++){
   float r=0.,d=0.;
   for(int z=0;z<4;z++){float e=texelFetch(skin,clamp(ivec2(i)+ivec2(z-1,y-1),ivec2(0),top),0).g;r+=a[z]*e;d+=da[z]*e;}
   f+=vec3(b[y]*r,b[y]*d,db[y]*r);
  }
  return f*vec3(1.,n.x/asp,n.y);
 }
 // The jelly is never quite flat. These are broad, soft folds
 float fold(vec2 p){
  p+=.26*vec2(sin(1.7*p.y+.13*t+1.),cos(1.5*p.x-.11*t));
  return .060*sin(2.3*p.x+1.6*p.y+.12*t)+.034*sin(3.6*p.y-2.0*p.x-.10*t+.6);
 }
 float box(vec2 q,vec2 mid,vec2 size,float soft){
  vec2 d=smoothstep(size+soft,size-soft,abs(q-mid));return d.x*d.y;
 }
 // A white studio: a bright ceiling, a large window, a strip light and a grey floor
 float studio(vec3 R){
  float far=smoothstep(.25,.80,length(R.xy));
  float l=.905+.075*sin(2.4*R.x-3.1*R.y+.9);
  l=mix(l,mix(.66,.985,smoothstep(-.80,.45,R.y)),far);
  l+=.42*box(R.xy,vec2(-.46,.58),vec2(.25,.16),.09);
  l+=.26*box(R.xy,vec2(.72,.10),vec2(.045,.46),.07);
  l-=.13*box(R.xy,vec2(.10,-.68),vec2(.55,.09),.14);
  return l;
 }
 void main(){
  vec2 at=gl_FragCoord.xy/screen,p=at*vec2(asp,1.);
  vec3 w=read(at);
  float e=.0025,L=.118*fat;
  // How far this point is from the edge. Positive is inside the jelly. The quiver moves the edge too
  float d=nowBody(p)-w.x*.55;
  vec2 gd=vec2(0.);
  if(abs(d)<L*2.8){gd=vec2(nowBody(p+vec2(e,0.))-nowBody(p-vec2(e,0.)),nowBody(p+vec2(0.,e))-nowBody(p-vec2(0.,e)))/(2.*e)-w.yz*.55;gd/=max(1.,length(gd));}
  vec2 rest=vec2(fold(p+vec2(.004,0.))-fold(p-vec2(.004,0.)),fold(p+vec2(0.,.004))-fold(p-vec2(0.,.004)))/.008;
  // A fat round lip that rolls over into the surface behind it
  float x=clamp(d/L,0.,1.),in1=1.-x,round1=sqrt(max(.03,1.-in1*in1));
  float rise=.92*in1/round1;
  float roll=-.46*exp(-pow((d-L*1.14)/(L*.46),2.))*smoothstep(0.,L*.4,d);
  vec2 wave=w.yz*1.5;wave/=1.+.65*length(wave);
  vec2 slope=gd*(rise+roll)+wave+rest;
  float thick=L*round1+max(0.,w.x)*.8,in2=max(d,0.);
  vec3 N=normalize(vec3(-slope,1.)),R=reflect(vec3(0.,0.,-1.),N);
  vec3 key=normalize(vec3(-.42,.66,.72));
  float lamp=dot(N,key),fres=.06+.94*pow(1.-N.z,2.6);
  // Light goes into the jelly and comes out soft, so its dark side is never hard
  float soft=.835+.155*smoothstep(-.35,.92,lamp);
  float glow=.10*exp(-in2/(L*.42))*(.5-.5*dot(gd,key.xy));
  float l=mix(soft+glow,studio(R),clamp(.34+fres,0.,.93));
  // Wet highlights: a small sharp one inside a wide one
  float hot=max(0.,dot(R,normalize(vec3(-.36,.52,.80))));
  l+=.62*pow(hot,150.)+.13*pow(hot,16.);
  vec3 milk=vec3(l*1.003,l*.999,l*1.005);
  // The stone is seen through the thin edge, bent like through a lens and softer with every bit of depth
  vec2 bend=place(at)+N.xy*vec2(1.,-1.)*thick*.75;
  vec3 deep=textureLod(relief,bend,3.5+smoothstep(0.,L*.40,d)*3.).rgb;
  float clear=.72*exp(-pow(in2/(L*.30),1.4));
  milk=mix(milk,deep*(.70+.40*l)+.10*pow(hot,14.)+.62*pow(hot,150.),clear);
  milk=mix(vec3(.62,.585,.57),milk,smoothstep(-.001,.006,d));
  // The bare stone, in the shadow of the lip. The light comes from the upper left
  vec2 sun=vec2(-.50,.80);
  float s1=-1.,s2=-1.;if(d<.01){s1=nowBody(p+sun*.030*fat);s2=nowBody(p+sun*.070*fat);}
  float shade=smoothstep(.030,-.040,s1)*.5+smoothstep(.045,-.060,s2)*.5;
  vec3 stone=texture(relief,place(at)-gd*vec2(1.,-1.)*.008*exp(min(0.,d)*46.)).rgb;
  stone*=mix(.60,1.,shade)*(1.-.30*exp(min(0.,d)*70.));
  // A thin line of light where the jelly touches the stone, opposite the lamp
  stone+=.10*exp(-pow((d+.010)/.006,2.))*max(0.,dot(gd,key.xy));
  float fine=.8/screen.y;
  o=vec4(mix(stone,milk,smoothstep(-fine,fine,d)),1.);}`
 }
 const vs=`#version 300 es
 out vec2 uv;void main(){uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(uv*2.-1.,0.,1.);}`
 const units={skin:0,relief:1},run={}
 const make=(kind,text)=>{
  const s=gl.createShader(kind);gl.shaderSource(s,text);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  return s
 }
 for(const name in passes){
  const pg=gl.createProgram();gl.attachShader(pg,make(gl.VERTEX_SHADER,vs));gl.attachShader(pg,make(gl.FRAGMENT_SHADER,head+passes[name]));gl.linkProgram(pg)
  if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg))
  const at={};gl.useProgram(pg)
  for(let i=0;i<gl.getProgramParameter(pg,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(pg,i).name.replace('[0]','');at[n]=gl.getUniformLocation(pg,n);if(n in units)gl.uniform1i(at[n],units[n])}
  run[name]={pg,at}
 }
 const picture=gl.createTexture()
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,picture)
 for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.MIRRORED_REPEAT)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art);gl.generateMipmap(gl.TEXTURE_2D)
 // Two copies of the skin: one is read while the other is written
 function sheet(w,h){
  const side=()=>{
   const tex=gl.createTexture(),fb=gl.createFramebuffer();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null)
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
   for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR)
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('no float target')
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
   return{tex,fb}
  }
  return{w,h,read:side(),write:side()}
 }
 const soft=jelly();let skin,asp=1,pose=null
 function pass(name,target,set){
  const {pg,at}=run[name];gl.useProgram(pg)
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,skin.read.tex);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,picture)
  gl.uniform1f(at.asp,asp);gl.uniform1f(at.fat,soft.fat);gl.uniform3fv(at.now,pose.now)
  if(target)gl.uniform2f(at.cell,1/target.w,1/target.h);set(at)
  gl.bindFramebuffer(gl.FRAMEBUFFER,target?target.write.fb:null)
  gl.viewport(0,0,target?target.w:gl.drawingBufferWidth,target?target.h:gl.drawingBufferHeight)
  gl.drawArrays(gl.TRIANGLES,0,3)
  if(target)[target.read,target.write]=[target.write,target.read]
 }
 return{
  resize(ratio){
   if(skin&&asp===ratio)return
   asp=ratio;soft.resize(ratio)
   if(skin)for(const x of [skin.read,skin.write]){gl.deleteTexture(x.tex);gl.deleteFramebuffer(x.fb)}
   skin=sheet(Math.max(48,Math.min(320,Math.round(128*asp))),128);pose=soft.step(0,1/60,null)
  },
  tap:soft.tap,
  // One step of 1/60 second
  step(t,dt,aim){
   pose=soft.step(t,dt,aim)
   pass('skin',skin,at=>{gl.uniform1f(at.dt,dt);gl.uniform3fv(at.was,pose.was)})
  },
  draw(t){pass('show',null,at=>{gl.uniform1f(at.t,t);gl.uniform2f(at.screen,gl.drawingBufferWidth,gl.drawingBufferHeight)})}
 }
}
