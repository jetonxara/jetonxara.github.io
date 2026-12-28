// White enamel over a carved relief. The pointer field parts the surface.
function porcelain(gl,art){
 const vs=`#version 300 es
 void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`
 const fs=`#version 300 es
 precision highp float; precision highp int;
 out vec4 color;
 uniform vec2 screen;
 uniform float t;
 uniform sampler2D relief,trail;
 float bell(float x){return exp(-x*x);}
 float band(float v,float at,float b){return bell((v-at)/b);}
 // Where a point on screen falls on the relief. Zero is the top edge of the art.
 vec2 place(vec2 uv){
   float zoom=max(screen.x/2.64,screen.y*.541);
   return vec2(.5+(uv.x-.5)*screen.x/zoom/2.64,.5+(.422-uv.y)*screen.y/zoom);
 }
 float field(vec2 uv){
   vec2 q=(uv-.5)*screen/screen.y;
   vec2 v=q*vec2(17.,19.);
   vec2 turb=vec2(sin(v.y+t*.9)+.42*sin(v.x*1.9-v.y*1.1+t),sin(v.x-t*.7)+.4*cos(v.y*1.4+v.x*2.2-t));
   float wave=texture(trail,uv).g-.502;
   float ink=texture(trail,uv+(turb*.012+wave*.075)*vec2(screen.y/screen.x,1.)).r;
   float top=1.-smoothstep(.55,.84,uv.y+.029*turb.y-.145*exp(-q.x*q.x*13.));
   // The liquid closes just above the art. Only its leaf border is mirrored there, never the eagle.
   top=min(top,smoothstep(-.145,.08,place(uv).y+.017*turb.y));
   float border=smoothstep(.17,.28,uv.y)*top;
   return ink*border;
 }
 vec3 pool(vec2 uv,float f){
   vec2 q=(uv-.5)*screen/screen.y;
   float x=q.x,y=q.y;
   // Flowing white enamel illuminated by long studio strips. The normal
   // follows the wave height and bends the reflection around the wake.
   float h=texture(trail,uv).g-.502;
   float a=3.8*x+2.3*y+.34*t+.78*sin(4.3*y-.27*t);
   float b=5.2*y-1.9*x-.23*t+.64*sin(4.1*x+.25*t);
   float z=.074*sin(a)+.057*cos(b)+.012*sin(a+b*1.35);
   vec2 slope=vec2(dFdx(z),dFdy(z))*screen.y;
   vec2 dx=vec2(.017,0.)*screen.y/screen;
   vec2 dy=vec2(0.,.017);
   vec2 grad=vec2(texture(trail,uv+dx).g-texture(trail,uv-dx).g,texture(trail,uv+dy).g-texture(trail,uv-dy).g);
   slope+=grad*.83;
   vec3 N=normalize(vec3(-slope,1.));
   vec3 R=reflect(vec3(0,0,-1),N);
   float v=R.y-.43*R.x+.15*x;
   float l=.955-.074*pow(1.-N.z,.6)+.017*sin(b)+.012*cos(a*1.4);
   l+=.096*band(v,.36,.083)-.066*band(v,.49,.14)+.063*band(v,-.48,.16);
   l+=.043*band(R.x,.55,.034)-.045*band(R.x,.63,.09);
   l+=.055*band(v,-.23,.022)-.028*band(v,-.175,.038);
   vec3 milk=vec3(l+.009,l,l+.003);
   vec2 edge=vec2(dFdx(f),dFdy(f))*screen.y;
   if(f<.006)return milk;
   // A rounded lip with a narrow prismatic reflection around the displaced film.
   float u=f-.32;
   float tilt=clamp((edge.x-edge.y)*.13,-1.,1.);
   milk+=.072*band(u,-.093,.048)-.070*band(u,-.175,.087)+.105*tilt*band(u,-.13,.15);
   milk+=.135*band(u,-.042,.022)-.17*band(u,-.002,.022);
   // Colour belongs to moving liquid. It drains away as the surface settles.
   float stir=smoothstep(.02,.3,abs(h)+.35*length(grad));
   milk+=(.35+.65*stir)*(vec3(.14,.014,-.14)*band(u,-.023,.012)+vec3(-.15,-.02,.11)*band(u,-.01,.009));
   vec3 hue=cos(6.2832*(vec3(0.,.33,.67)+5.*u+1.6*tilt+.6*h));
   milk+=.085*stir*band(u,-.12,.1)*hue;
   vec2 m=place(uv);
   // A wide difference of the trail, because its fine steps would speckle the stone.
   vec2 lean=vec2(texture(trail,uv+dx).r-texture(trail,uv-dx).r,texture(trail,uv+dy).r-texture(trail,uv-dy).r)/.034;
   vec2 bend=lean/(1.+length(lean))*vec2(.011,-.019)*exp(-max(0.,u)*4.);
   vec3 stone=texture(relief,m+bend).rgb;
   stone*=1.-.25*exp(-max(0.,u)*17.);
   return mix(milk,stone,smoothstep(-.006,.007,u));
 }
 void main(){
   vec2 uv=gl_FragCoord.xy/screen;
   color=vec4(pool(uv,field(uv)),1.);
 }`
 const pg=gl.createProgram()
 for(const [k,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const shader=gl.createShader(k);gl.shaderSource(shader,s);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(pg,shader)
 }
 gl.linkProgram(pg)
 if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg))
 gl.useProgram(pg)
 const L={}
 for(let i=0;i<gl.getProgramParameter(pg,gl.ACTIVE_UNIFORMS);i++){
  const name=gl.getActiveUniform(pg,i).name;L[name]=gl.getUniformLocation(pg,name)
 }
 ;[art,null].forEach((im,i)=>{
  gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.uniform1i(L[['relief','trail'][i]],i)
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,im?gl.MIRRORED_REPEAT:gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,im?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
  if(im){
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im)
   gl.generateMipmap(gl.TEXTURE_2D)
  }
 })
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
 return function draw({w,h,t,field}){
  gl.viewport(0,0,w,h)
  for(let i=0;i<field.data.length;i++){
   field.pixels[i*2]=field.data[i]
   field.pixels[i*2+1]=Math.max(0,Math.min(255,128+field.a[i]*78))
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,field.w,field.h,0,gl.RG,gl.UNSIGNED_BYTE,field.pixels)
  gl.uniform1f(L.t,t);gl.uniform2f(L.screen,w,h)
  gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
