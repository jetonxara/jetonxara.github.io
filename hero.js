// The homepage works from file:// too. The relief is a local data URL.
;(()=>{
 const $=byId,hero=$('show'),pool=$('pool')
 let canvas=$('liquid'), gl,draw,active=false,frame=0,then=0,time=0
 let last=null,width,height,ratio,field,ready=false
 let freeze=false,staticMode=false
 const {min,max,hypot,sin}=Math
 const art=new Image()
 art.src=surface
 pool.onkeydown=e=>{
  if(e.key===' '){e.preventDefault();brush(.15,.48,.85,.54,.9);wake()}
  if(e.key.toLowerCase()==='p'){freeze=!freeze;wake()}
 }
 // A smoothed scalar field for each swept capsule. Stamp at input frequency,
 // advect the rim in the fragment shader, then diffuse and relax over ~2s.
 function brush(x0,y0,x1,y1,v){
  if(!field)return
  const {w,h,data}=field
  const ax=x0*w,ay=y0*h,bx=x1*w,by=y1*h,dx=bx-ax,dy=by-ay
  const r=(.075+.36*v)*min(h,w*1.12)
  const d=dx*dx+dy*dy||1,amp=135+120*v
  for(let j=max(0,Math.floor(min(ay,by)-r));j<min(h,max(ay,by)+r);j++){
   for(let i=max(0,Math.floor(min(ax,bx)-r));i<min(w,max(ax,bx)+r);i++){
    const u=limit01(((i-ax)*dx+(j-ay)*dy)/d)
    const f=1-((i-ax-u*dx)**2+(j-ay-u*dy)**2)/(r*r)
    if(f>0){
     const k=i+j*w
     const lift=max(0,amp*f*f-data[k])
     field.a[k]=min(1.2,field.a[k]+lift*.0024+f*.012)
     data[k]=min(255,data[k]+lift+f*2)
    }
   }
  }
  if(!field.active)pinch()
  field.active=true;field.last=performance.now()
 }
 // Uneven draining pinches the wake into round drops instead of fading it flat.
 function pinch(){
  const {w,h,neck}=field,s=performance.now()*.001%6.28
  for(let k=0;k<w*h;k++){
   const i=k%w/w,j=(k/w|0)/w
   neck[k]=.62+.75*(.5+.5*sin(i*17+3*sin(j*9+s)+s))*(.6+.4*sin(j*23-i*6))
  }
 }
 // One sweep on arrival shows that the surface moves and what is under it.
 function hint(){
  if(!active||freeze||reduced.matches||scrollY>height*.3)return
  let start=0,prev=null
  requestAnimationFrame(function step(now){
   if(!active)return
   start||=now
   const k=limit01((now-start)/1250),e=k*k*(3-2*k)
   const u=.12+.76*e,v=.47+.05*sin(k*6.3)
   if(prev)brush(prev.u,prev.v,u,v,.72)
   prev={u,v};wake()
   if(k<1)requestAnimationFrame(step)
  })
 }
 function decay(now,dt){
  if(!field.active)return
  const {w,h,data,tmp,neck}=field
  const age=now-field.last
  if(age>2850){data.fill(0);field.a.fill(0);field.b.fill(0);field.active=false;return}
  // Damped wave equation, fixed steps independent of refresh rate.
  field.acc+=min(.05,dt)
  while(field.acc>=1/90){
   const {a,b}=field
   for(let j=1;j<h-1;j++)for(let k=j*w+1;k<(j+1)*w-1;k++){
    const z=a[k],lap=a[k+1]+a[k-1]+a[k+w]+a[k-w]-4*z
    b[k]=.997*(z+.942*(z-b[k])+.35*lap)
   }
   field.a=b;field.b=a;field.acc-=1/90
  }
  if(age<45)return
  const fade=dt*(90+min(165,age*.082))
  for(let k=0;k<data.length;k++){
   const r=data[k],mean=((data[k-1]||0)+(data[k+1]||0)+(data[k-w]||0)+(data[k+w]||0))*.25
   tmp[k]=max(0,r*.55+.45*mean-fade*neck[k])
  }
  field.data=tmp;field.tmp=data
 }
 function trace(e){
  if(!ready||!e.isPrimary)return
  const bounds=hero.getBoundingClientRect()
  const u=(e.clientX-bounds.left)/width,v=1-(e.clientY-bounds.top)/height
  if(pool.contains(e.target)){
   const t=e.timeStamp
   if(e.type==='pointerdown')brush(u,v,u,v,.85)
   else if(last&&t-last.t<170){
    const vel=hypot((u-last.u)*width,(v-last.v)*height)/max(5,t-last.t)
    if(vel>.09)brush(last.u,last.v,u,v,min(1,vel/(width<700?.92:1.8)))
   }
   last={u,v,t}
  }else last=null
  wake()
 }
 hero.addEventListener('pointermove',trace,{passive:true})
 hero.addEventListener('pointerdown',trace,{passive:true})
 hero.onpointerleave=hero.onpointercancel=()=>{last=null}
 function resize(){
  width=hero.clientWidth;height=hero.clientHeight
  if(!width||!height)return
  ratio=min(2,devicePixelRatio||1,Math.sqrt(2100000/(width*height)))
  canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
  const w=240,h=min(384,Math.round(height/width*w))
  field={data:new Uint8Array(w*h),tmp:new Uint8Array(w*h),a:new Float32Array(w*h),b:new Float32Array(w*h),pixels:new Uint8Array(w*h*2),neck:new Float32Array(w*h),acc:0,w,h,active:false,last:0}
  wake()
 }
 function wake(){
  if(!frame&&ready&&active&&!document.hidden&&!document.querySelector('dialog[open]'))frame=requestAnimationFrame(tick)
 }
 function tick(now){
  frame=0
  if(!active||!width||!height||document.hidden||document.querySelector('dialog[open]'))return
  const dt=min(.075,(now-then)*.001);then=now
  const still=staticMode||reduced.matches||freeze
  if(!still)time+=dt
  decay(now,dt)
  draw({w:canvas.width,h:canvas.height,t:time,field})
  if(!still||field.active)wake()
 }
 function fallback(){
  staticMode=true
  if(gl){const fresh=canvas.cloneNode();canvas.replaceWith(fresh);canvas=fresh;gl=null}
  const g=canvas.getContext('2d')
  const plates=['surface','open','m-surface','m-open'].map(n=>{const i=new Image();i.onload=wake;i.src='assets/'+n+'.webp';return i})
  draw=({w,h,field})=>{
   function slide(i){
    const a=plates[i+(w/h<.9?2:0)];if(!a.naturalWidth)return
    const k=max(w/a.width,h/a.height)
    g.drawImage(a,(w-a.width*k)*.5,(h-a.height*k)*.5,a.width*k,a.height*k)
   }
   slide(0)
   if(!field.active)return
   g.save();g.beginPath()
   for(let j=0;j<field.h;j++)for(let i=0;i<field.w;i+=3)
    if(field.data[j*field.w+i]>95)g.moveTo(i*w/field.w+16,h-j*h/field.h),g.arc(i*w/field.w,h-j*h/field.h,16,0,7)
   g.clip();slide(1);g.restore()
  }
  ready=true;resize()
 }
 art.decode().then(()=>{
  gl=canvas.getContext('webgl2',{antialias:true,alpha:false})
  if(!gl){fallback();return}
  draw=porcelain(gl,art)
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()},{once:true})
  ready=true;resize();setTimeout(hint,900)
 }).catch(e=>{console.warn('Liquid fallback',e);fallback()})
 new ResizeObserver(resize).observe(hero)
 new IntersectionObserver(([r])=>{active=r.isIntersecting;wake()}).observe(hero)
 document.addEventListener('visibilitychange',wake)
 for(const d of [printer,profile,artLab])d.addEventListener('close',wake)
 reduced.addEventListener('change',wake)
})()

function tintHeader(){document.body.classList.toggle('atSurface',scrollY<8&&byId('case').hidden&&!byId('home').hidden)}
addEventListener('scroll',tintHeader,{passive:true});addEventListener('hashchange',tintHeader);tintHeader()
;(()=>{
 const pad=byId('pool')
 let origin
 pad.addEventListener('touchstart',e=>{origin=e.touches[0]},{passive:true})
 pad.addEventListener('touchmove',e=>{
  if(origin&&e.touches.length===1&&e.cancelable&&Math.abs(e.touches[0].clientX-origin.clientX)>Math.abs(e.touches[0].clientY-origin.clientY))e.preventDefault()
 },{passive:false})
})()
