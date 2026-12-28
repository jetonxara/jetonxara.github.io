// Static routes use fragments so direct links work on disk and on GitHub Pages.
const byId=id=>document.getElementById(id)
const profile=byId('directory'), room=byId('room'), work=byId('work'), detail=byId('case')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const count=projects.length,wrap=i=>(i%count+count)%count, two=n=>String(n).padStart(2,'0')
const htmlLink=(href,text)=>'<a href="'+href+'">'+text+' ↗</a>'

const ink=p=>p.colors.map((c,i)=>'--ink'+i+':'+c).join(';')
const names=['ARKA','Porta','Metropolis','Fillo','Timon','Fletë','PlateCraft','Vatra OS','Rezervo']
const micro=['Point of sale','16-bit computer','Tirana, Albania','Gjuha shqipe','Machine learning','Biblioteka','Made to order','Linux system','Appointments']
function cover(p){
 const n=projects.indexOf(p)
 return '<span aria-hidden="true" class="poster p'+n+'" style="'+ink(p)+'"><b>'+names[n]+'</b><em>'+micro[n]+'</em></span>'
}
const focus=[.42,.62,.3,.42,0,.4,.2,.32,.3]
const pan=(file,alt)=>'<div class="pan"><img loading="lazy" src="assets/'+file+'" alt="'+alt+'"></div>'
const theater=byId('show'),artLab=byId('installation')
byId('lab').onclick=()=>artLab.showModal()
byId('leave').onclick=()=>artLab.close()

const printer=byId('printer'),processPage=byId('process')
const limit01=x=>Math.max(0,Math.min(x,1))
let moving=false,hovering=-1,shown=-1,spinning=false,spinTime=0,rot=0,visibleWork=false,hold=reduced.matches
function runOrbit(){
 if(!spinning&&visibleWork&&!hold&&hovering<0&&!drag&&!document.hidden&&!document.querySelector('dialog[open]')){
  spinning=true;requestAnimationFrame(orbitFrame)
 }
}
function orbitFrame(stamp){
 spinning=false
 if(!visibleWork||hold||hovering>=0||drag||document.hidden||document.querySelector('dialog[open]'))return
 rot+=Math.min(45,stamp-spinTime)*.00055
 spinTime=stamp
 paint()
 runOrbit()
}
new IntersectionObserver(([e])=>{visibleWork=e.isIntersecting;runOrbit()}).observe(room)
document.addEventListener('visibilitychange',runOrbit)
reduced.addEventListener('change',()=>{paint();runOrbit()})
for(const el of [profile,printer,artLab])el.addEventListener('close',runOrbit)
function preview(i){
 hovering=i
 describe(i<0?selectedIndex:i)
 runOrbit()
}
function describe(i){
 if(i===shown||i<0)return
 shown=i
 const p=projects[i]
 if(!reduced.matches&&!drag&&detail.hidden&&visibleWork)byId('selected').parentElement.animate([{opacity:.45,translate:'0 3px'},{opacity:1,translate:'0 0'}],{duration:180,easing:'ease-out'})
 byId('selected').textContent=p.name
 byId('position').textContent=two(i+1)+' / '+two(count)
 byId('tag').textContent=p.type+' · '+p.status
 byId('open').setAttribute('aria-label','Open project '+p.name)
}
const panels=projects.map((p,i)=>{
 const slot=document.createElement('div')
 slot.className='slot'
 slot.innerHTML='<button tabindex="-1" aria-label="'+p.name+'">'+cover(p)+'</button>'
 byId('panels').append(slot)
 const btn=slot.firstChild
 btn.onpointermove=e=>{if(e.pointerType==='mouse'&&!drag&&!moving&&!suppress&&hovering!==i)preview(i)}
 btn.onpointerleave=()=>{if(hovering===i)preview(-1)}
 btn.onclick=e=>{
  if(suppress)return
  if(i===selectedIndex||e.pointerType==='mouse')openProject(i)
  else choose(i)
 }
 return slot
})
byId('links').innerHTML=projects.map((p,i)=>'<a href="#project/'+p.id+'"><small>'+two(i+1)+'</small><b>'+p.name+'</b><span>'+p.status+'</span></a>').join('')
byId('all').onclick=()=>profile.showModal()
byId('close').onclick=()=>profile.close()
byId('links').onclick=e=>{
 const link=e.target.closest('a')
 if(link){e.preventDefault();profile.close();openProject(projects.findIndex(p=>link.hash==='#project/'+p.id))}
}
let current=0,goal=0,selectedIndex=-1,anim=0,drag=null,suppress=false,width=0,height=0,panelW=0,panelH=0,compact=false

// Keep the same loose fan of prints at every scroll position.
function paint(){
 const idx=wrap(Math.round(current))
 if(idx!==selectedIndex){
  selectedIndex=idx
  if(hovering<0)describe(idx)
  panels.forEach((el,i)=>el.firstChild.setAttribute('aria-current',String(i===idx)))
 }
 panels.forEach((el,i)=>{
  let d=wrap(i-current)
  if(d>4.5)d-=count
  const a=Math.abs(d),u=d/4.5,f=Math.sin(u*1.5),sweep=rot+.82*d
  const opacity=limit01((4.5-a)*2)
  const tx=compact?d*panelW*.98:f*Math.max(width*.49,panelW*2.78)
  const show=Math.abs(tx)<width*.5+panelW*.85&&opacity>.01
  if(el.hidden===show)el.hidden=!show
  if(!show)return
  const scale=1.03-Math.abs(f)*.24+.056*Math.cos(sweep)
  const ty=height*((compact?.025:.047)*Math.cos(sweep+u*2)+u*.021)+panelH*(scale-1)*.5
  const roll=u*16+Math.sin(sweep)*(compact?7:11)
  const yaw=-u*68+14*Math.cos(sweep)
  const tilt=-8+Math.sin(sweep)*12
  el.style.setProperty('--pose','perspective('+panelW*4+'px) rotateZ('+roll+'deg) rotateY('+yaw+'deg) rotateX('+tilt+'deg)')
  el.style.transform='translate3d('+tx+'px,'+ty+'px,0) scale('+scale+')'
  el.style.zIndex=String(Math.round(50-10*a))
  el.style.opacity=opacity
  el.style.setProperty('--shade',String(.026*a))
 })
}
function layout(){
 if(!room.clientWidth)return
 width=room.clientWidth;height=room.clientHeight;compact=width<670
 panelH=compact?Math.min(width*.84,height*(height<650?.352:.395)):Math.min(width*.396,height*.373)
 panelW=panelH*2/3
 room.style.setProperty('--ph',panelH+'px');room.style.setProperty('--pw',panelW+'px')
 paint()
}
new ResizeObserver(layout).observe(room)
layout()
function settle(dest){
 moving=!reduced.matches;preview(-1);goal=dest
 cancelAnimationFrame(anim)
 if(reduced.matches){current=dest;paint();return}
 const from=current,start=performance.now()
 function advance(now){
  const p=Math.min(1,(now-start)/490)
  current=from+(dest-from)*(1-Math.pow(1-p,4))
  paint()
  if(p<1)anim=requestAnimationFrame(advance)
  else moving=false
 }
 anim=requestAnimationFrame(advance)
}
function choose(i){
 let delta=wrap(i-current)
 if(delta>count/2)delta-=count
 settle(Math.round(current+delta))
}
byId('prev').onclick=()=>settle(goal-1)
byId('next').onclick=()=>settle(goal+1)
byId('open').onclick=()=>openProject(selectedIndex)
room.addEventListener('pointerdown',e=>{
 if(e.button!==0||!e.isPrimary)return
 suppress=false
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,prev:e.clientX,t:e.timeStamp,from:current,v:0,locked:false,unit:Math.max(76,panelW*.8)}
})
room.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return
 let dx=e.clientX-drag.x
 if(!drag.locked){
  if(Math.abs(dx)<6)return
  if(Math.abs(e.clientY-drag.y)>Math.abs(dx)){drag=null;return}
  cancelAnimationFrame(anim);drag.from=current
  room.setPointerCapture(e.pointerId)
  preview(-1);drag.locked=true;suppress=true;room.classList.add('grabbed')
 }
 const v=(drag.prev-e.clientX)/Math.max(e.timeStamp-drag.t,8)/drag.unit
 drag.v=.57*drag.v+.43*v;drag.prev=e.clientX;drag.t=e.timeStamp
 current=drag.from-dx/drag.unit
 paint()
})
function finish(e){
 if(!drag)return
 if(drag.locked){
  const momentum=reduced.matches||e.timeStamp-drag.t>100?0:Math.max(-1.45,Math.min(1.45,drag.v*145))
  settle(Math.round(current+momentum))
  room.classList.remove('grabbed')
  setTimeout(()=>suppress=false,160)
 }
 drag=null;runOrbit()
}
room.onpointerup=room.onpointercancel=finish
room.onlostpointercapture=e=>{if(e.target===room)finish(e)}
room.onpointerleave=e=>{if(drag&&!drag.locked)finish(e)}
room.ondragstart=()=>false
document.addEventListener('keydown',e=>{
 if(!detail.hidden||artLab.open||profile.open||printer.open||!visibleWork||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return
 const rect=work.getBoundingClientRect()
 if(theater.contains(e.target)||rect.top>innerHeight*.38||rect.bottom<innerHeight*.65)return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();settle(goal+(e.key==='ArrowLeft'?-1:1))}
 if(e.target===room&&e.key==='Enter'){e.preventDefault();openProject(shown)}
})
function setIndex(i){
 moving=false;preview(-1);cancelAnimationFrame(anim);current=goal=i;paint()
}
function openProject(i){
 if(!detail.hidden)return
 history.replaceState({index:i},'','#work')
 history.pushState({fromRoom:true,index:i},'','#project/'+projects[i].id)
 show(i,true)
}
function backToWork(){
 if(history.state?.fromRoom)history.back()
 else{history.replaceState({index:selectedIndex},'','#work');route()}
}
function show(i,motion=false){
 const p=projects[i],n=projects[wrap(i+1)]
 const origin=panels[i].firstChild.getBoundingClientRect()
 setIndex(i)
 byId('home').hidden=true;processPage.hidden=true;byId('contact').hidden=true;document.querySelector('.mast').hidden=true
 detail.hidden=false
 detail.style.cssText=ink(p);detail.className='project-'+i
 document.title=p.name+' — Jeton Xara'
 detail.innerHTML=`
 <div class="casehead"><button id="back">← Selected work</button><strong>${['arka','rezervo','vatra-os','flete'].includes(p.id)?'<img alt="" src="assets/'+({'vatra-os':'vatra.svg',arka:'arka.svg',rezervo:'rezervo.png',flete:'flete.svg'})[p.id]+'">':''}${p.name}</strong>${htmlLink(p.url,p.cta)}</div>
 <section class="film" aria-label="${p.name} visual introduction">
   <div class="billboard">${cover(p)}</div>
   <div class="filmSymbol" aria-hidden="true">${({arka:' <img src="assets/arka.svg" alt="">',rezervo:'<img src="assets/rezervo.png" alt="">',flete:'<img src="assets/flete.svg" alt="">','vatra-os':'<img src="assets/vatra.svg" alt="">'})[p.id]||['','0100 1010','41° 19′ N','{ }','↗','','≋'][i]}</div><div class="studioTitle"><small>${two(i+1)} / 09 &nbsp;&nbsp; ${p.status}</small><h1>${p.name}</h1><p>${p.type}</p></div>
   <div class="laptop"><img class="hero-shot" src="assets/${p.id}.webp" alt="${p.caption}"></div>
   <button id="skipfilm">Skip intro ↓</button>
 </section>
 <section class="feature" id="story" tabindex="-1">
  <div class="foreword"><small>01 / The idea</small><h2>${p.title}</h2></div><p>${p.story}</p>
 </section>${i===0?factsHTML:''}
 <div class="spread">
  <figure class="print">${cover(p)}<figcaption>Exhibition artwork &nbsp; / &nbsp; ${p.name}</figcaption></figure>
  <div class="artText"><small>02 / Visual direction</small><h2>${['Read the room.','Two scales, one machine.','A city in miniature.','A loop you can see.','Behind the wheel.','From spine to page.','Build it by eye.','The colour of an ember.','One day, two views.'][i]}</h2>
   <p>${p.design}</p>
   <div class="chips">${p.colors.map(c=>'<span><i style="background:'+c+'"></i>'+c+'</span>').join('')}</div><small>Exhibition palette</small>
  </div>
 </div>
 <section class="product"><figure>${pan(p.id+'.webp',p.caption,i)}<figcaption>${p.caption}<span class="swipe">Swipe the screen to see the rest.</span></figcaption></figure>
 ${p.extra?'<div class="more">'+p.extra.map(x=>pan(p.id+'-'+x+'.webp',p.name+' · '+x+' view',i)).join('')+'</div>':''}
 ${i===2?'<small>Map © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></small>':''}
 </section>
 <section class="mechanism"><div><small>03 / Engineering</small><h2>${['After the order','Checking the circuit','Simulating change','From text to instructions','The unfamiliar turn','Between devices','From menu to stock','From boot to desktop','Protecting a time slot'][i]}</h2><p>${p.build}</p><small>${p.tech}</small></div>
 <div><small>Interactive illustration</small>${studyHTML(i)}</div></section>${i===0?offlineHTML:''}
 <section class="launch"><div class="preview"><img class="device" loading="lazy" src="assets/${p.id}-phone.webp" alt="${p.name} on a phone"></div>
 <div><h2>Explore ${p.name}</h2><p>${p.action}</p>${htmlLink(p.url,p.cta)} ${p.more?htmlLink(...p.more):''}<small>I used AI tools while building this project.</small></div></section>
 <button id="another"><span>Next project<br><b>${n.name} →</b></span><span class="peek">${cover(n)}</span></button>`
 const slider=byId('dial'),surface=byId('sketch')
 slider.oninput=()=>drawStudy(i)
 function scrub(e){
  const rect=surface.getBoundingClientRect()
  const f=i===0?(e.clientY-rect.top-rect.height*.424)/(rect.height*.334):(e.clientX-rect.left)/rect.width
  slider.value=Math.round(limit01(f)*Number(slider.max))
  drawStudy(i)
 }
 if(i===0)surface.style.touchAction='none'
 surface.onpointerdown=e=>{if(e.isPrimary){surface.setPointerCapture(e.pointerId);scrub(e)}}
 surface.onpointermove=e=>{if(surface.hasPointerCapture(e.pointerId))scrub(e)}
 drawStudy(i)
 if(i===0)startOffline()
 // On phones the desktop screens become close-ups that start at the interesting part.
 for(const el of detail.querySelectorAll('.pan'))if(el.scrollWidth>el.clientWidth+1){
  el.tabIndex=0;el.setAttribute('role','group');el.setAttribute('aria-label','Screenshot of '+p.name+', scroll sideways')
  el.scrollLeft=(el.scrollWidth-el.clientWidth)*focus[i]
 }
 window.scrollTo(0,0)
 if(history.state?.source)byId('back').textContent='← '+history.state.source
 byId('back').onclick=backToWork
 byId('back').focus({preventScroll:true})
 byId('another').onclick=()=>{
  const j=wrap(i+1)
  history.replaceState({fromRoom:history.state?.fromRoom,source:history.state?.source,index:j},'','#project/'+projects[j].id)
  show(j)
 }
 const film=detail.querySelector('.film'),skip=byId('skipfilm')
 function end(){film.classList.remove('playing');skip.textContent='Replay intro ↻'}
 function play(){
  film.classList.add('playing')
  skip.textContent='Skip intro →'
 }
 if(!reduced.matches)play()
 else skip.hidden=true
 if(motion&&!reduced.matches&&detail.animate){
  const midX=origin.x+origin.width/2,midY=origin.y+origin.height/2
  detail.animate([{clipPath:'inset('+Math.max(0,midY-origin.height/2)+'px '+Math.max(0,innerWidth-midX-origin.width/2)+'px calc(100% - '+(midY+origin.height/2)+'px) '+Math.max(0,origin.x)+'px)'},{clipPath:'inset(0)'}],{duration:520,easing:'cubic-bezier(.2,.7,.2,1)'})
 }
 film.querySelector('.laptop').onanimationend=end
 skip.onclick=()=>{
  if(film.classList.contains('playing')){end()}
  else play()
 }
}
function route(){
 const hash=location.hash
 const i=projects.findIndex(p=>hash==='#project/'+p.id)
 if(i>=0){show(i);return}
 const leaving=!detail.hidden,process=hash==='#how-i-work'
 detail.hidden=true;detail.replaceChildren()
 byId('home').hidden=process
 processPage.hidden=!process
 byId('contact').hidden=false
 document.querySelector('.mast').hidden=false
 document.querySelector('.skip').href=process?'#how-i-work':'#work'
 document.querySelector('.skip').textContent=process?'Skip to process':'Skip to selected work'
 document.title=process?'How I work — Jeton Xara':'Jeton Xara — Developer & designer'
 if(process){
  window.scrollTo(0,leaving?history.state?.returnY||0:0);processPage.querySelector('h1').focus({preventScroll:true})
  return
 }
 layout()
 if(hash==='#work'){
  if(leaving){setIndex(selectedIndex);history.replaceState({index:selectedIndex},'','#work')}
  else if(history.state?.index!=null)setIndex(history.state.index)
  room.focus({preventScroll:true})
  work.scrollIntoView()
 }else if(leaving&&history.state?.returnY!=null)window.scrollTo(0,history.state.returnY)
 else if(hash)byId(hash.slice(1))?.scrollIntoView()
 else if(leaving)window.scrollTo(0,0)
}
for(const link of document.querySelectorAll('a[href="#work"]'))link.onclick=e=>{
 if(link.hash!=='#work'||e.metaKey||e.ctrlKey||e.shiftKey)return
 e.preventDefault()
 if(location.hash!=='#work')history.pushState({index:selectedIndex},'','#work')
 if(byId('home').hidden){route();return}
 room.focus({preventScroll:true})
 work.scrollIntoView({behavior:reduced.matches?'instant':'smooth'})
}
for(const link of document.querySelectorAll('a[href^="#project/"]'))link.onclick=e=>{
 if(e.metaKey||e.ctrlKey||e.shiftKey)return
 e.preventDefault()
 const i=projects.findIndex(p=>link.hash==='#project/'+p.id)
 history.replaceState({...history.state,returnY:scrollY},'',location.href)
 history.pushState({fromRoom:true,index:i,source:processPage.hidden?'About':'How I work'},'',link.hash)
 show(i)
}
document.querySelector('.mast a[href="#how-i-work"]').addEventListener('click',e=>{if(!processPage.hidden){e.preventDefault();window.scrollTo(0,0)}})
document.addEventListener('keydown',e=>{if(!detail.hidden&&e.key==='Escape')backToWork()})
window.addEventListener('hashchange',route)
reduced.addEventListener('change',()=>{
 if(!detail.hidden){
  detail.querySelector('.film').classList.remove('playing')
  byId('skipfilm').textContent='Replay intro ↻'
  byId('skipfilm').hidden=reduced.matches
 }
})
route()
// Once horizontal intent is established, the poster strip owns that swipe.
// Prevent a browser fling from eating the following tap. Vertical scroll is native.
room.addEventListener('touchmove',e=>{
 if(drag?.locked&&e.cancelable&&e.touches.length===1)e.preventDefault()
},{passive:false})

