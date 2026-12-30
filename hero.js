// The homepage works from file:// too. The relief is a local data URL.
;(()=>{
 const $=byId,hero=$('show'),pool=$('pool')
 let canvas=$('liquid'),gl,fluid,plain,active=false,frame=0,then=0,time=0
 let width,height,ready=false,freeze=false,busy=0,late=0
 const {min,max,hypot,exp}=Math,STEP=1/60
 // The pointer pulls a round brush behind it. Everything is measured in heights of the screen
 let aim=null,brush=null
 // The next sweep by itself, the last real touch, and which way the sweep goes
 let next=Infinity,touched=0,sweeping=false,turn=0
 const art=new Image()
 art.src=surface
 pool.onkeydown=e=>{
  if(e.key===' '){e.preventDefault();sweep()}
  if(e.key.toLowerCase()==='p'){freeze=!freeze;wake()}
 }
 function point(u,v,tap){
  const x=u*width/height,y=v,now=performance.now()
  if(!brush||now-aim.at>260)brush={x,y,r:0,s:0,speed:0}
  aim={x,y,at:now,tap:tap?now:aim?.tap||0}
  busy=now;wake()
 }
 // A sweep shows that the surface moves and what is under it. It comes back every few
 // seconds while nobody touches the liquid, so the opening is never white for long.
 // Jeton wants it also when the device asks for reduced motion. P stops it.
 function sweep(alone){
  if(!ready||!active||sweeping||alone&&(freeze||scrollY>height*.3||document.hidden||document.querySelector('dialog[open]')))return
  const back=turn++%2,began=performance.now()
  let start=0
  sweeping=true
  requestAnimationFrame(function step(now){
   start||=now
   const k=limit01((now-start)/1300),e=k*k*(3-2*k)
   // A real pointer takes over at once
   if(!active||touched>began||alone&&freeze||k===1){sweeping=false;next=max(next,performance.now()+2000);return}
   point(back?.86-.72*e:.14+.72*e,.49+.07*Math.sin(k*6.3))
   requestAnimationFrame(step)
  })
  next=began+3300
 }
 setInterval(()=>{if(performance.now()>next)sweep(true)},250)
 function follow(now){
  const was={...brush},pull=1-exp(-STEP*24),wide=min(1,width/height*1.15)
  brush.x+=(aim.x-brush.x)*pull;brush.y+=(aim.y-brush.y)*pull
  const speed=hypot(brush.x-was.x,brush.y-was.y)/STEP
  brush.speed+=(speed-brush.speed)*.22
  const tap=now-aim.tap<150,k=min(1,brush.speed/2.1)
  const r=(tap?.14:.024+.205*k**.8)*wide
  brush.r+=(r-brush.r)*.3;brush.s=tap||brush.speed>.045?1:0
  if(!was.s)was.r=brush.r
  return was
 }
 const nobody={x:0,y:0,r:.01,s:0}
 function trace(e){
  if(!ready||!e.isPrimary||!pool.contains(e.target))return
  touched=performance.now();next=touched+4000
  const bounds=hero.getBoundingClientRect()
  point((e.clientX-bounds.left)/width,1-(e.clientY-bounds.top)/height,e.type==='pointerdown')
 }
 hero.addEventListener('pointermove',trace,{passive:true})
 hero.addEventListener('pointerdown',trace,{passive:true})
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
  const still=!!plain||reduced.matches||freeze,moving=now-busy<7000
  if(!still)time+=dt
  if(plain)plain.draw(now,aim)
  else{
   // Fixed steps, so the liquid behaves the same on every screen
   if(moving)for(late=min(late+dt,STEP*3);late>=STEP;late-=STEP){
    const near=aim&&now-aim.at<200,was=near?follow(now):nobody
    if(!near&&brush)brush=null
    fluid.step(time,STEP,was,near?brush:nobody)
   }
   fluid.draw(time)
  }
  if(!still||moving)wake()
 }
 // Without a capable graphics card two pictures take over, and the pointer uncovers the second.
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
  ready=true;resize();next=performance.now()+900
 }
 art.decode().then(()=>{
  gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'})
  fluid=gl&&porcelain(gl,art)
  if(!fluid){fallback();return}
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()},{once:true})
  ready=true;resize();next=performance.now()+900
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
