const frame=document.querySelector('.frame'), pause=document.querySelector('#pause'), hint=document.querySelector('.hint span')
let canvas=document.querySelector('#installation canvas')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let paused=reduce.matches, visible=true, time=0, last=0, loop=0, running=false
let active=false, down=false, px=.64, py=.61, pressure=0, ripples=[]
let fingerX=.5,fingerY=.5,holding=0,logoStart=-10,logo,grain
let cols,rows,values,speed,instances,render
const {abs,min,max,exp,sin,cos,sqrt,PI}=Math
const clamp=(v,a=0,b=1)=>max(a,min(v,b))

// Project each shaft and shade the rounded steel tip from its surface normal.
// One instanced draw for the solid pins and one for their soft light spill.
function renderer(){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true})
 if(!gl)return fallback()
 const program=gl.createProgram()
 function shader(type,src){
  const s=gl.createShader(type)
  gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src)
  gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(program,s)
 }
 shader(gl.VERTEX_SHADER,`
 layout(location=0) in vec4 ends;
 layout(location=1) in vec3 metal;
 uniform vec2 grid;
 uniform bool glow;
 out vec2 local;
 flat out vec2 axis;
 flat out vec3 light;
 void main(){
   vec2 uv=vec2(gl_VertexID&1,gl_VertexID>>1);
   axis=ends.zw-ends.xy;
   light=metal;
   float w=glow?1.7:.46;
   vec2 point=mix(min(ends.xy,ends.zw)-w,max(ends.xy,ends.zw)+w,uv);
   if(glow)point=ends.zw+(uv*2.-1.)*w;
   if(glow && metal.y<.008)point=vec2(0.);
   local=point-ends.zw;
   gl_Position=vec4((point/grid*2.-1.)*vec2(1,-1),.5-.09*length(axis),1.);
 }`)
 shader(gl.FRAGMENT_SHADER,`
 in vec2 local;
 flat in vec2 axis;
 flat in vec3 light;
 uniform bool glow;
 uniform float aa;
 out vec4 color;
 void main(){
   vec3 gold=vec3(1.,.47,.13);
   if(glow){
     color=vec4(gold*light.y*(.16*exp(-1.5*dot(local,local))+.53*exp(-6.*dot(local,local))),1);
     return;
   }
   float t=clamp(-dot(local,axis)/max(.0001,dot(axis,axis)),0.,1.);
   vec2 q=local+t*axis;
   float r=length(q);
   float cap=length(local);
   float a=max(.248-r,.325-cap);
   if(a < -aa)discard;
   vec2 n=cap<.325?local/.325:q/.248;
   float z=sqrt(max(0.,1.-dot(n,n)));
   float spec=dot(vec3(n,z),normalize(vec3(-.35,-.63,.68)));
   float strip=pow(max(spec,0.),17.);
   float edge=pow(1.-z,2.);
   float f=clamp(.52-.48*n.y+.14*n.x+.11*(light.x-.7),0.,1.);
   float env=.13+.34*f+.40*smoothstep(.6,.85,f)-.16*smoothstep(.23,.42,f);
   float rim=.5*exp(-65.*(f-.2)*(f-.2));
   float shine=env+strip*2.9+edge*.63+rim*.65;
   float tip=1.-smoothstep(.27-aa,.32+aa,cap);
   vec3 silver=mix(vec3(.69,.66,.63),vec3(1.1,1.04,.96),f);
   vec3 c=silver*shine*light.x*(.75+.25*tip)*(1.-t*.83);
   c+=light.y*(.4+.82*tip)*(gold*(.7+env)+strip)*(1.-t);
   c+=vec3(.6,.67,.8)*light.z*strip;
   c+=vec3(.53,.64,.83)*.3*pow(max(0.,dot(vec3(n,z),vec3(.82,.23,.52))),8.);
   c+=light.y*vec3(1.,.7,.28)*strip;
   c*=1.-.35*smoothstep(.27,.33,cap)*tip;
   color=vec4(c,smoothstep(-aa,aa,a));
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 for(let i=0;i<2;i++){
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,4-i,gl.FLOAT,false,28,i*16)
  gl.vertexAttribDivisor(i,1)
 }
 const u=n=>gl.getUniformLocation(program,n), grid=u('grid'), glow=u('glow'), aa=u('aa')
 gl.enable(gl.BLEND)
 gl.clearColor(.065,.056,.055,1)
 return ()=>{
  gl.viewport(0,0,canvas.width,canvas.height)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.bufferData(gl.ARRAY_BUFFER,instances,gl.DYNAMIC_DRAW)
  gl.uniform2f(grid,cols,rows)
  gl.uniform1f(aa,.7*cols/canvas.width)
  for(let i=0;i<2;i++){
   gl.uniform1i(glow,i)
   if(i)gl.disable(gl.DEPTH_TEST);else gl.enable(gl.DEPTH_TEST)
   if(i)gl.blendFunc(gl.ONE,gl.ONE)
   else gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,cols*rows)
  }
 }
}
function fallback(){
 paused=true
 const c=canvas.getContext('2d')
 const tips=[false,true].map(hot=>{
  const g=c.createRadialGradient(-.1,-.15,.01,0,0,.33)
  const colors=hot?['#fff','#fff3b6','#ff912d','#944619','#ffd08e']:['#fff','#ddd8d0','#706966','#403e3a','#f7ede2']
  colors.forEach((v,i)=>g.addColorStop(i/4,v))
  return g
 })
 return ()=>{
  c.setTransform(canvas.width/cols,0,0,canvas.height/rows,0,0)
  c.clearRect(0,0,cols,rows)
  c.lineWidth=.39
  for(let k=0;k<instances.length;k+=7){
   const x=instances[k+2],y=instances[k+3],hot=instances[k+5]>.45
   c.globalAlpha=clamp(instances[k+4]+.1)
   c.strokeStyle=hot?'#a56129':'#575252'
   c.beginPath();c.moveTo(instances[k],instances[k+1]);c.lineTo(x,y);c.stroke()
   c.translate(x,y);c.fillStyle=tips[+hot]
   c.beginPath();c.arc(0,0,.31,0,PI*2);c.fill();c.translate(-x,-y)
  }
 }
}
function init(){
 try{render=renderer()}catch(err){
  console.warn(err)
  const copy=canvas.cloneNode()
  canvas.replaceWith(copy);canvas=copy;render=fallback()
 }
}
init()
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stop()})
canvas.addEventListener('webglcontextrestored',()=>{init();resize()})
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h){stop();return}
 const ratio=min(2.25,max(1.4,devicePixelRatio),sqrt(2300000/(w*h)))
 canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
 cols=Math.round(clamp(w/10,35,84));rows=Math.round(cols*h/w)
 values=new Float32Array(cols*rows)
 grain=Float32Array.from(values,(_,k)=>.91+.13*sin(k*521.1)+.08*sin(k*13.18))
 // Sample the very same vector outlines used by the masthead.
 const plate=document.createElement('canvas')
 plate.width=cols;plate.height=rows
 const ctx=plate.getContext('2d')
 const scale=min(cols*.67/64,rows*.54/32)
 ctx.translate((cols-64*scale)/2,(rows-32*scale)/2)
 ctx.scale(scale,scale)
 ctx.fill(new Path2D(document.querySelector('#signature path').getAttribute('d')))
 const alpha=ctx.getImageData(0,0,cols,rows).data
 logo=Float32Array.from(values,(_,i)=>alpha[4*i+3]/255)
 speed=values.slice();instances=new Float32Array(values.length*7)
 draw(0,true);start()
}
function draw(dt,reset=false){
 const short=min(cols,rows)
 // The contact travels independently of the resting depression.
 const response=1-exp(-dt*25)
 if(!active&&!pressure){fingerX=px;fingerY=py}
 fingerX+=(px-fingerX)*response;fingerY+=(py-fingerY)*response
 pressure=reset?0:pressure+((active?1:0)-pressure)*(1-exp(-dt*(active?17:4)))
 holding+=((down?1:0)-holding)*(1-exp(-dt*10))
 if(!active&&pressure<.001)pressure=0
 ripples=ripples.filter(s=>time-s.t<1.8)
 const ax=.645+.056*sin(time*.48),ay=.62+.075*sin(time*.72)
 const t=time*.65
 const logoAge=time-logoStart
 const emboss=clamp(logoAge*2.1)*clamp((4.6-logoAge)*1.1)
 
 for(let i=0;i<cols;i++){
  const x=(i+.5)/cols
  const ridge=.395+.144*cos(x*7.8+.69+.52*sin(t))+.053*sin(x*13+.55*t)-.048*cos(x*15-t*.36)
  const lightAngle=.5+.5*sin(x*11-t*.81)
  for(let j=0;j<rows;j++){
   const k=j*cols+i,b=k*7,y=(j+.5)/rows
   const ux=(x-ax)*cols/short,uy=(y-ay)*rows/short
   const vx=(x-fingerX)*cols/short,vy=(y-fingerY)*rows/short
   const a=sqrt(ux*ux+uy*uy),r=sqrt(vx*vx+vy*vy)
   const idle=(1-pressure)*exp(-17*a*a)
   const pen=pressure*exp(-(29-11*holding)*r*r)
   const d=idle+pen
   const dy=y-ridge
   const wave=exp(-dy*dy*24)
   const shelf=exp(-48*(y-.83+.097*sin(t*.7+x*7))**2)
   let edge=clamp(min(i+.5,cols-i-.5,j+.5,rows-j-.5)/(.22*short))
   edge=edge*edge*(3-2*edge)
   let target=.2+.075*sin(6*y-7*x-t)+.89*wave+.27*shelf
   target+=.28*exp(-28*(a-.33)**2)*(1-pressure)+.36*exp(-60*(r-.28)**2)*pressure
   target-=d*(1.07+target*.56)+.22*holding*pen
   let energy=0
   for(const s of ripples){
    const u=time-s.t,dx=(x-s.x)*cols/short,dy=(y-s.y)*rows/short
    const f=sqrt(dx*dx+dy*dy)-u*.89
    const pulse=exp(-68*f*f-1.94*u)
    target+=.91*pulse*cos(23*f)
    energy+=pulse
   }
   target*=edge
   const shape=logo[k]*emboss
   target=target*(1-emboss*.88)+shape*1.07
   // Semi-implicit spring integration with bounded substeps.
   if(reset)values[k]=target
   else{
    const n=dt>.024?3:2,step=dt/n
    for(let l=0;l<n;l++){
     speed[k]+=((target-values[k])*375-speed[k]*21)*step
     values[k]+=speed[k]*step
    }
   }
   const h=values[k]
   const shift=short*.19
   const field=edge*(1-emboss)
   const ox=(.73*(x-.5)-.17+pressure*(.5-fingerX)*.3)
   const oy=(.56*(y-.5)-.37+pressure*(.5-fingerY)*.21)
   const side=h-shape*.83
   instances[b]=i+.5;instances[b+1]=j+.5
   instances[b+2]=i+.5+shift*(ox*side+(ux*idle+vx*pen)*2.15*field)
   instances[b+3]=j+.5+shift*(oy*side+(uy*idle+vy*pen)*2.15*field)
   const scatter=grain[k]
   const lit=clamp(.73+.16*sin(x*10+y*7+t*.46)+.31*h-.61*d*field,.17,1.25)
   instances[b+4]=scatter*(lit*(1-emboss*.81)+shape*.82)
   // Warm grazing light along the leading edge, and along moving pressure fronts.
   const crest=exp(-410*(dy+.047+.022*sin(13*x+t))**2)*(.38+lightAngle*.85)
   const contour=pressure*exp(-220*(r-.21-.05*holding)**2)*(.45+clamp(-vy*3))
   const gleam=exp(-26*(h-1.01)**2)
   instances[b+5]=field*scatter*(crest*(1-d)+.28*gleam+.46*energy+contour+.055*abs(speed[k]))+shape*.86
   instances[b+6]=scatter*(wave*.4+.23*shelf+clamp(-speed[k]*.12))*edge
  }
 }
 render()
}
function tick(now){
 if(!running)return
 const dt=min(.045,(now-last)*.001)
 if(dt>.013){time+=dt;draw(dt);last=now}
 loop=requestAnimationFrame(tick)
}
function stop(){running=false;cancelAnimationFrame(loop)}
function start(){
 if(!canvas.clientWidth||paused||running||document.hidden||!visible||profile.open)return
 last=performance.now();running=true;loop=requestAnimationFrame(tick)
}
function update(){
 pause.innerHTML=paused?'<svg viewBox="0 0 12 12"><path fill="currentColor" d="M2 0l10 6-10 6z"/></svg>':'<svg viewBox="0 0 12 12"><path fill="currentColor" d="M2 1h2v10H2zm6 0h2v10H8z"/></svg>'
 pause.setAttribute('aria-label',paused?'Enable motion':'Pause motion')
 hint.textContent=paused?'Motion paused':matchMedia('(pointer:coarse)').matches?'Touch the pins':'Move across the pins'
 if(paused){
  stop()
  active=down=false
 }else start()
}
function point(e){
 logoStart=-10
 const rect=canvas.getBoundingClientRect()
 px=clamp((e.clientX-rect.left)/rect.width);py=clamp((e.clientY-rect.top)/rect.height)
 if(!active){fingerX=px;fingerY=py}
 active=true
}
function pulse(){
 if(paused)return
 ripples.push({x:px,y:py,t:time})
 if(ripples.length>3)ripples.shift()
}
frame.onpointermove=e=>{if(e.isPrimary&&!paused)point(e)}
frame.onpointerdown=e=>{if(e.isPrimary&&!paused){point(e);down=true;frame.setPointerCapture(e.pointerId)}}
frame.onpointerup=e=>{if(!e.isPrimary||!down)return;down=false;pulse();if(e.pointerType!=='mouse')active=false}
frame.onpointercancel=frame.onpointerleave=frame.onblur=()=>{active=down=false}
frame.onkeydown=e=>{
 if(paused)return
 logoStart=-10
 if(e.key===' '||e.key==='Enter'){e.preventDefault();pulse();return}
 if(!e.key.startsWith('Arrow'))return
 e.preventDefault();active=true
 px=clamp(px+.06*((e.key==='ArrowRight')-(e.key==='ArrowLeft')))
 py=clamp(py+.08*((e.key==='ArrowDown')-(e.key==='ArrowUp')))
}
document.getElementById('signature').onclick=()=>{
 active=down=false;ripples=[]
 if(paused){
  logoStart=time-logoStart<4.6?-10:time-1
  speed.fill(0)
  draw(0,true)
 }else logoStart=time
}
pause.onclick=()=>{paused=!paused;update()}
reduce.onchange=()=>{paused=reduce.matches;update()}
document.addEventListener('visibilitychange',()=>document.hidden?stop():start())
new MutationObserver(()=>profile.open?stop():start()).observe(profile,{attributes:true,attributeFilter:['open']})
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;visible?start():stop()}).observe(frame)
new ResizeObserver(resize).observe(canvas)
resize();update()
