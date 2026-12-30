// The homepage works from file:// too. The relief is a local data URL.
;(()=>{
 const $=byId,hero=$('show'),pool=$('pool')
 let canvas=$('liquid'),gl,fluid,plain,active=false,frame=0,then=0,time=0
 let width,height,ready=false,freeze=false,busy=0,late=0
 const {min,max}=Math,STEP=1/60
 // The pointer pulls the jelly. Everything is measured in heights of the screen
 let aim=null
 const art=new Image()
 art.src=surface
 pool.onkeydown=e=>{
  if(e.key===' '){e.preventDefault();sweep()}
  if(e.key.toLowerCase()==='p'){freeze=!freeze;wake()}
 }
 function point(u,v,tap,hold){
  const now=performance.now()
  aim={x:u*width/height,y:v,at:now,until:now+(hold||420)}
  if(tap)fluid?.tap()
  busy=now;wake()
 }
 // The space bar pulls the jelly from one side to the other
 function sweep(){
  if(!ready||!active)return
  let start=0
  requestAnimationFrame(function step(now){
   if(!active)return
   start||=now
   const k=limit01((now-start)/1500),e=k*k*(3-2*k)
   point(.16+.68*e,.47+.07*Math.sin(k*6.3))
   if(k<1)requestAnimationFrame(step)
  })
 }
 function trace(e){
  if(!ready||!e.isPrimary||!pool.contains(e.target))return
  const bounds=hero.getBoundingClientRect()
  // A mouse that rests keeps its hold. A finger lets go when it leaves the screen
  point((e.clientX-bounds.left)/width,1-(e.clientY-bounds.top)/height,e.type==='pointerdown',e.pointerType==='mouse'?6000:900)
 }
 hero.addEventListener('pointermove',trace,{passive:true})
 hero.addEventListener('pointerdown',trace,{passive:true})
 for(const n of ['pointerleave','pointercancel','pointerup'])hero.addEventListener(n,e=>{if(aim&&(n!=='pointerup'||e.pointerType!=='mouse'))aim.until=min(aim.until,performance.now()+120)},{passive:true})
 function resize(){
  width=hero.clientWidth;height=hero.clientHeight
  if(!width||!height||!ready)return
  const ratio=min(2,devicePixelRatio||1,Math.sqrt(2100000/(width*height)))
  canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
  fluid?.resize(width/height);plain?.resize()
  wake()
 }
 function wake(){
  if(!frame&&ready&&active&&!document.hidden&&!document.querySelector('dialog[open]'))frame=requestAnimationFrame(tick)
 }
 function tick(now){
  frame=0
  if(!active||!width||!height||document.hidden||document.querySelector('dialog[open]'))return
  const dt=min(.05,max(0,(now-then)*.001));then=now
  const still=!!plain||reduced.matches||freeze,moving=now-busy<11000
  if(!still)time+=dt
  if(plain)plain.draw(now,aim)
  else{
   // Fixed steps, so the liquid behaves the same on every screen
   if(moving||!still)for(late=min(late+dt,STEP*3);late>=STEP;late-=STEP)fluid.step(time,STEP,aim&&now<aim.until?aim:null)
   fluid.draw(time)
  }
  if(!still||moving)wake()
 }
 // Without a capable graphics card two pictures take over: the jelly at rest, and the bare stone that the pointer uncovers.
 function fallback(){
  fluid=null
  if(gl){const fresh=canvas.cloneNode();canvas.replaceWith(fresh);canvas=fresh;gl=null}
  const g=canvas.getContext('2d'),marks=[]
  const plates=['surface','open','m-surface','m-open'].map(n=>{const i=new Image();i.onload=()=>{busy=performance.now();wake()};i.src='assets/'+n+'.webp';return i})
  plain={
   resize(){},
   draw(now,aim){
    const w=canvas.width,h=canvas.height
    const slide=i=>{
     const a=plates[i+(w/h<.9?2:0)];if(!a.naturalWidth)return
     const k=max(w/a.width,h/a.height)
     g.drawImage(a,(w-a.width*k)*.5,(h-a.height*k)*.5,a.width*k,a.height*k)
    }
    slide(0)
    if(aim&&aim.at!==marks.at(-1)?.at)marks.push({...aim})
    while(marks.length&&now-marks[0].at>1500)marks.shift()
    if(!marks.length)return
    g.save();g.beginPath()
    for(const m of marks){const r=.15*h*(1-((now-m.at)/1500)**2);if(r>0){g.moveTo(m.x*h+r,h-m.y*h);g.arc(m.x*h,h-m.y*h,r,0,7)}}
    g.clip();slide(1);g.restore()
   }
  }
  ready=true;resize()
 }
 art.decode().then(()=>{
  gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'})
  fluid=gl&&porcelain(gl,art)
  if(!fluid){fallback();return}
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()},{once:true})
  ready=true;resize()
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
