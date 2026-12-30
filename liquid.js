// White enamel over a carved relief, simulated on the graphics card.
// flow   velocity of the liquid, kept free of divergence, so it swirls around the pointer
// film   r: how open the surface is (1 is bare stone), g and b: waves and their speed, a: how fresh the opening is
// The edge of the opening is a phase field (Allen-Cahn). Surface tension rounds it, pinches it into drops and closes it.
function porcelain(gl,art){
 if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))return null
 const head=`#version 300 es
 precision highp float; precision highp int;
 uniform sampler2D flow,film,press,relief;
 uniform vec2 cell;          // size of one cell of the target, 0 to 1
 uniform float asp,dt,t;     // width divided by height. Lengths are in heights of the screen
 uniform vec4 from,to;       // the pointer: x, y, radius, strength
 uniform vec2 push;          // its speed
 const float EDGE=.0095;     // half width of the edge
 float capsule(vec2 p,out float r){
  vec2 a=p-from.xy,b=to.xy-from.xy;
  float k=clamp(dot(a,b)/max(dot(b,b),1e-7),0.,1.);
  r=mix(from.z,to.z,k);
  return length(a-b*k);
 }
 // Where a point on screen falls on the relief. Zero is the top edge of the art.
 vec2 place(vec2 uv){
  float zoom=max(asp/2.64,.541);
  return vec2(.5+(uv.x-.5)*asp/zoom/2.64,.5+(.422-uv.y)/zoom);
 }
 `
 const passes={
 flow:`in vec2 uv;out vec4 o;void main(){
  vec2 v=texture(flow,uv-dt*texture(flow,uv).xy/vec2(asp,1.)).xy*exp(-1.5*dt);
  if(to.w>0.){
   float r,d=capsule(uv*vec2(asp,1.),r);
   v=mix(v,push,to.w*.5*exp(-d*d/(r*r*1.1)));
  }
  vec2 wall=smoothstep(vec2(0.),cell*3.,uv)*smoothstep(vec2(0.),cell*3.,1.-uv);
  o=vec4(v*wall.x*wall.y,0.,1.);}`,
 squeeze:`in vec2 uv;out vec4 o;void main(){
  float d=texture(flow,uv+vec2(cell.x,0.)).x-texture(flow,uv-vec2(cell.x,0.)).x+texture(flow,uv+vec2(0.,cell.y)).y-texture(flow,uv-vec2(0.,cell.y)).y;
  o=vec4(texture(press,uv).x*.7,d*.5,0.,1.);}`,
 press:`in vec2 uv;out vec4 o;void main(){
  vec2 c=texture(press,uv).xy;
  float s=texture(press,uv+vec2(cell.x,0.)).x+texture(press,uv-vec2(cell.x,0.)).x+texture(press,uv+vec2(0.,cell.y)).x+texture(press,uv-vec2(0.,cell.y)).x;
  o=vec4((s-c.y)*.25,c.y,0.,1.);}`,
 even:`in vec2 uv;out vec4 o;void main(){
  vec2 g=vec2(texture(press,uv+vec2(cell.x,0.)).x-texture(press,uv-vec2(cell.x,0.)).x,texture(press,uv+vec2(0.,cell.y)).x-texture(press,uv-vec2(0.,cell.y)).x);
  o=vec4(texture(flow,uv).xy-g*.5,0.,1.);}`,
 film:`in vec2 uv;out vec4 o;
 const float S=.0112;        // reach of surface tension in one step
 void main(){
  vec2 p=uv*vec2(asp,1.),v=texture(flow,uv).xy;
  vec2 at=uv-dt*(v*.42+vec2(0.,-.010))/vec2(asp,1.),s=S/vec2(asp,1.);
  vec4 m=texture(film,at);
  vec2 soft=m.rg*.25;
  soft+=.125*(texture(film,at+vec2(s.x,0.)).rg+texture(film,at-vec2(s.x,0.)).rg+texture(film,at+vec2(0.,s.y)).rg+texture(film,at-vec2(0.,s.y)).rg);
  soft+=.0625*(texture(film,at+s).rg+texture(film,at-s).rg+texture(film,at+vec2(s.x,-s.y)).rg+texture(film,at+vec2(-s.x,s.y)).rg);
  float fresh=m.a*exp(-.80*dt);
  // The liquid comes back unevenly, so a long opening breaks into round drops
  float lump=sin(p.x*9.+2.*sin(p.y*7.+t*.5))*sin(p.y*8.-1.7*sin(p.x*5.-t*.4));
  float side=mix(.735+.13*lump,.27,smoothstep(.30,.95,fresh));
  // Only the carved part may open. Near its border the liquid pushes back
  float wob=.014*sin(p.x*7.+t*.3)+.006*sin(p.x*19.-t*.4),q=uv.x-.5;
  float roof=min(.80+.10*exp(-q*q*26.),uv.y+(place(uv).y+.045)*max(asp/2.64,.541));
  float room=min(uv.y-.20,roof-uv.y)+wob;
  side=mix(1.5,side,smoothstep(-.03,.045,room));
  float c=soft.r;
  c=clamp(c+dt*42.*c*(1.-c)*(c-side),0.,1.);
  // Waves
  float w=m.g,vw=m.b;
  vw=(vw+dt*(.2*4.*(soft.g-w)/(S*S)-9.*w))*exp(-3.4*dt);
  w=mix(w+dt*vw,soft.g,.24)-texture(press,uv).y*.045;
  if(to.w>0.){
   float r,d=capsule(p,r)-r;
   float hole=1./(1.+exp(clamp(d/EDGE,-30.,30.)));
   c=max(c,hole*to.w);fresh=max(fresh,to.w*smoothstep(.05,-.01,d));
   w+=dt*to.w*.32*exp(-pow((d-.045)/.034,2.));      // the liquid that was pushed aside piles up
  }
  c=min(c,1./(1.+exp(clamp(-(room+.035)/EDGE,-30.,30.))));
  w*=1.-.12*c;
  o=vec4(c,clamp(w,-.2,.2),clamp(vw,-4.,4.),fresh);}`,
 show:`in vec2 uv;out vec4 o;
 uniform vec2 screen;
 // A smooth reading of the film, with its slope
 void read(vec2 at,out vec2 f,out vec2 gx,out vec2 gy){
  vec2 n=vec2(textureSize(film,0)),x=at*n-.5,i=floor(x),k=x-i;
  vec2 k2=k*k,k3=k2*k;
  vec4 a=vec4(1.-3.*k.x+3.*k2.x-k3.x,4.-6.*k2.x+3.*k3.x,1.+3.*k.x+3.*k2.x-3.*k3.x,k3.x)/6.;
  vec4 b=vec4(1.-3.*k.y+3.*k2.y-k3.y,4.-6.*k2.y+3.*k3.y,1.+3.*k.y+3.*k2.y-3.*k3.y,k3.y)/6.;
  vec4 da=vec4(-1.+2.*k.x-k2.x,-4.*k.x+3.*k2.x,1.+2.*k.x-3.*k2.x,k2.x)*.5;
  vec4 db=vec4(-1.+2.*k.y-k2.y,-4.*k.y+3.*k2.y,1.+2.*k.y-3.*k2.y,k2.y)*.5;
  f=gx=gy=vec2(0.);ivec2 top=ivec2(n)-1;
  for(int y=0;y<4;y++){
   vec2 r=vec2(0.),d=vec2(0.);
   for(int z=0;z<4;z++){vec2 e=texelFetch(film,clamp(ivec2(i)+ivec2(z-1,y-1),ivec2(0),top),0).rg;r+=a[z]*e;d+=da[z]*e;}
   f+=b[y]*r;gx+=b[y]*d;gy+=db[y]*r;
  }
  gx*=n.x/asp;gy*=n.y;
 }
 // The slow swell of a thick liquid at rest
 float swell(vec2 p){
  p+=.30*vec2(sin(1.9*p.y+.23*t+1.),cos(1.6*p.x-.19*t));
  p+=.13*vec2(sin(3.3*p.y-.17*t),sin(2.9*p.x+.21*t+2.));
  return .052*sin(2.5*p.x+1.7*p.y+.22*t)+.027*sin(3.9*p.y-2.1*p.x-.17*t);
 }
 float box(vec2 q,vec2 mid,vec2 size,float soft){
  vec2 d=smoothstep(size+soft,size-soft,abs(q-mid));return d.x*d.y;
 }
 // A white studio: a bright ceiling, a large window, a strip light and a grey floor
 float studio(vec3 R){
  // Gentle where a calm surface looks, and full of contrast further out, where only the lip and the waves look
  float far=smoothstep(.30,.75,length(R.xy));
  float l=.90+.085*sin(2.6*R.x-3.4*R.y+.9);
  l=mix(l,mix(.50,.97,smoothstep(-.7,.45,R.y)),far);
  l+=.40*box(R.xy,vec2(-.44,.58),vec2(.24,.17),.07);
  l+=.32*box(R.xy,vec2(.70,.10),vec2(.045,.50),.05);
  l-=.17*box(R.xy,vec2(.10,-.66),vec2(.55,.09),.10);
  return l;
 }
 void main(){
  vec2 at=gl_FragCoord.xy/screen,p=at*vec2(asp,1.),f,gx,gy;
  read(at,f,gx,gy);
  float c=clamp(f.x,2e-5,1.-1e-3);
  vec2 gc=vec2(gx.x,gy.x),gw=vec2(gx.y,gy.y);
  // How far this point is from the edge. Positive is inside the liquid
  float d=EDGE*log((1.-c)/c);
  vec2 gd=-EDGE*gc/(c*(1.-c));gd/=max(1.,length(gd));
  vec4 now=texture(film,at);
  vec2 v=texture(flow,at).xy;
  vec2 q=p;float e=.004;
  vec2 rest=vec2(swell(q+vec2(e,0.))-swell(q-vec2(e,0.)),swell(q+vec2(0.,e))-swell(q-vec2(0.,e)))/(2.*e);
  // A round lip, a little higher than the surface behind it
  float x=clamp(d/.052,0.,1.),rise=(1.-x)/sqrt(max(.03,1.-(1.-x)*(1.-x)));
  float bead=-.42*exp(-pow((d-.062)/.024,2.))*smoothstep(0.,.02,d);
  vec2 wave=gw*1.7;wave/=1.+.8*length(wave);
  vec2 slope=gd*(rise*1.05+bead)+wave+rest;
  vec3 N=normalize(vec3(-slope,1.)),R=reflect(vec3(0.,0.,-1.),N);
  float lamp=dot(N,normalize(vec3(-.42,.66,.72)));
  float fres=.10+.90*pow(1.-N.z,2.5);
  float body=.79+.20*smoothstep(-.1,.86,lamp);
  float l=mix(body,studio(R),clamp(.42+fres,0.,.92));
  l+=.55*pow(max(0.,dot(R,normalize(vec3(-.36,.52,.80)))),70.);
  vec3 milk=vec3(l*1.004,l,l*1.006);
  // Light passes through the thin edge. Colour shows there only while the liquid moves
  float stir=smoothstep(.04,.55,length(v)+abs(now.b)*.55);
  float rim=exp(-pow((d-.020)/.014,2.));
  milk+=stir*rim*.075*cos(6.2832*(vec3(0.,.33,.67)+d*26.+N.x*.6+N.y*.4));
  milk=mix(vec3(.80,.775,.765),milk,smoothstep(-.001,.0065,d));
  // The stone, with the shadow of the lip on it. The light comes from the upper left
  vec2 sun=vec2(-.42,.72)/vec2(asp,1.);
  float shade=.55*texture(film,at+sun*.020).r+.45*texture(film,at+sun*.045).r;
  vec3 stone=texture(relief,place(at)-gd*vec2(1.,-1.)*.006*exp(min(0.,d)*60.)).rgb;
  stone*=mix(.56,1.,smoothstep(.05,.98,shade))*(1.-.30*exp(min(0.,d)*95.));
  float fine=.8/screen.y;
  o=vec4(mix(stone,milk,smoothstep(-fine,fine,d)),1.);}`
 }
 const vs=`#version 300 es
 out vec2 uv;void main(){uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(uv*2.-1.,0.,1.);}`
 const units={flow:0,film:1,press:2,relief:3},run={}
 const make=(kind,text)=>{
  const s=gl.createShader(kind);gl.shaderSource(s,text);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  return s
 }
 for(const name in passes){
  const pg=gl.createProgram();gl.attachShader(pg,make(gl.VERTEX_SHADER,vs));gl.attachShader(pg,make(gl.FRAGMENT_SHADER,head+passes[name]));gl.linkProgram(pg)
  if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg))
  const at={};gl.useProgram(pg)
  for(let i=0;i<gl.getProgramParameter(pg,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(pg,i).name;at[n]=gl.getUniformLocation(pg,n);if(n in units)gl.uniform1i(at[n],units[n])}
  run[name]={pg,at}
 }
 const picture=gl.createTexture()
 gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,picture)
 for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.MIRRORED_REPEAT)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art);gl.generateMipmap(gl.TEXTURE_2D)
 // Two copies of each field: one is read while the other is written
 function sheet(w,h){
  const side=()=>{
   const tex=gl.createTexture(),fb=gl.createFramebuffer();gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,tex)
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
 const drop=s=>{if(s)for(const x of [s.read,s.write]){gl.deleteTexture(x.tex);gl.deleteFramebuffer(x.fb)}}
 let flow,film,press,asp=1
 const show=(s,unit)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,s.read.tex)}
 function pass(name,target,set){
  const {pg,at}=run[name];gl.useProgram(pg)
  show(flow,0);show(film,1);show(press,2);gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,picture)
  gl.uniform1f(at.asp,asp);if(target)gl.uniform2f(at.cell,1/target.w,1/target.h);set?.(at)
  gl.bindFramebuffer(gl.FRAMEBUFFER,target?target.write.fb:null)
  gl.viewport(0,0,target?target.w:gl.drawingBufferWidth,target?target.h:gl.drawingBufferHeight)
  gl.drawArrays(gl.TRIANGLES,0,3)
  if(target)[target.read,target.write]=[target.write,target.read]
 }
 return{
  resize(ratio){
   asp=ratio;const w=rows=>Math.max(48,Math.min(rows*2.4,Math.round(rows*asp)))|0
   if(film?.w===w(256))return
   drop(flow);drop(film);drop(press);flow=sheet(w(128),128);press=sheet(w(128),128);film=sheet(w(256),256)
  },
  // One step of 1/60 second. a and b are the pointer before and now
  step(t,dt,a,b){
   const pen=at=>{gl.uniform1f(at.dt,dt);gl.uniform1f(at.t,t);gl.uniform4f(at.from,a.x,a.y,a.r,a.s);gl.uniform4f(at.to,b.x,b.y,b.r,b.s);gl.uniform2f(at.push,(b.x-a.x)/dt,(b.y-a.y)/dt)}
   pass('flow',flow,pen);pass('squeeze',press)
   for(let i=0;i<14;i++)pass('press',press)
   pass('even',flow);pass('film',film,pen)
  },
  draw(t){pass('show',null,at=>{gl.uniform1f(at.t,t);gl.uniform2f(at.screen,gl.drawingBufferWidth,gl.drawingBufferHeight)})}
 }
}
