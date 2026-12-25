'use strict'
const $=id=>document.getElementById(id), M=Metropolis, clamp=(n,l,h)=>Math.min(h,Math.max(l,n))
const params=new URLSearchParams(location.hash.slice(1)), num=(n,v)=>params.has(n)&&params.get(n)!==''&&Number.isFinite(+params.get(n))?+params.get(n):v
const ICON={left:'M4 12a8 8 0 1 0 3-6.2M4 4v5h5',right:'M20 12a8 8 0 1 1-3-6.2M20 4v5h-5',plus:'M5 12h14M12 5v14',minus:'M5 12h14',fold:'M15 5l-7 7 7 7',unfold:'M4 7h16M4 12h16M4 17h16'}
const icon=n=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+ICON[n]+'"/></svg>'
let lang=+(params.get('lang')==='en')
const tr=(a,b)=>lang?b:a
const sky=$('sky').getContext('2d')

/* The city */
const graph=new M.Network(CITY)
M.lift(graph);M.mobility.assign(graph);M.markStreets(graph)
let view
try{view=new M.Relief($('city'),CITY,graph,{keep:params.has('keep'),fast:params.has('fast')})}
catch(e){
 console.error(e)
 document.body.classList.add('folded');$('hour').hidden=$('turn').hidden=true
 $('status').hidden=false;$('status').textContent=tr('Kjo hartë ka nevojë për WebGL 2. Aktivizoje përshpejtimin grafik ose provo një shfletues tjetër.','This map needs WebGL 2. Turn on hardware acceleration or try another browser.')
 throw e
}
let W,H,U=0,V=0,Z=1,selected=-1,flight=null,dirty=true,anim=null,stamp=0,timer,tab=0,live=true,minutes=930,moved=0,targetName=''
const A={xy:(...a)=>view.xy(...a),inv:(...a)=>view.inv(...a)}
const phone=()=>innerWidth<=760
// The part of the window that the panel leaves free
const shift=()=>phone()||flight?[0,flight?0:-66]:document.body.classList.contains('folded')?[0,-22]:[152,-22]
const cxy=()=>{const [a,b]=shift();return [W/2+a,H/2+b]}
const coord=(x,z,h=0)=>{const [u,v]=view.xy(x,z,h);return [(u-U)*Z+W/2,(v-V)*Z+H/2]}
const screen=(x,y)=>view.inv(U+(x-W/2)/Z,V+(y-H/2)/Z)
const centre=()=>screen(...cxy())
const homeZoom=()=>clamp(Math.min((innerWidth-(phone()?0:304))/430,innerHeight/330),.9,3.4)
const minZoom=()=>Math.max(.075,Math.min(W/15000,H/10000))
function resize(){
 W=innerWidth;H=innerHeight
 const d=Math.min(devicePixelRatio||1,phone()?2:1.75)
 view.size(W,H,d)
 $('sky').width=W*d;$('sky').height=H*d;sky.setTransform(d,0,0,d,0,0)
 dirty=true
}
resize()
// Puts a point of the city in the middle of the free part
function position(x,z,q=Z){
 Z=clamp(q,minZoom(),8)
 const [u,v]=view.xy(clamp(x,-6150,6150),clamp(z,-5250,5250)),[a,b]=shift()
 U=u-a/Z;V=v-b/Z;dirty=true;moved=performance.now()
}
function flyTo(x,z,q=Z){const [a,b]=centre();anim={x,z,q,a,b,old:Z,time:performance.now(),far:Math.min(1,Math.hypot(x-a,z-b)/1200)}}
function zoom(f,x,y){
 anim=null
 if(x==null)[x,y]=cxy()
 const [a,b]=screen(x,y),q=clamp(Z*f,minZoom(),8),[u,v]=view.xy(a,b)
 Z=q;U=u-(x-W/2)/q;V=v-(y-H/2)/q
 const [m,n]=centre();if(Math.abs(m)>6150||Math.abs(n)>5250)position(m,n,q)
 dirty=true;moved=performance.now()
}
function turn(k){const [x,z]=anim?[anim.x,anim.z]:centre();anim=null;view.rot=(view.rot+k+4)%4;position(x,z);compass()}
function compass(){const [tx,tz]=M.reliefTools.TURN[view.rot];$('north').firstElementChild.style.transform='rotate('+(-Math.atan2(tx,tz)*-180/Math.PI)+'deg)'}

/* The hour */
const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Tirane',hourCycle:'h23',hour:'2-digit',minute:'2-digit'})
const tirana=()=>parts.format(new Date()).split(':').reduce((n,k)=>60*n+ +k,0)
const sunTimes=(()=>{
 const now=new Date(),day=(now-new Date(now.getFullYear(),0,0))/864e5,r=Math.PI/180,dec=-23.44*Math.cos(2*Math.PI*(day+10)/365)*r,lat=41.33*r
 const half=Math.acos((Math.sin(-.833*r)-Math.sin(lat)*Math.sin(dec))/(Math.cos(lat)*Math.cos(dec)))/r/15
 const b=2*Math.PI*(day-81)/364,eq=(9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b))/60
 const zone=((tirana()-(now.getUTCHours()*60+now.getUTCMinutes())+2160)%1440-720)/60
 const noon=12-19.82/15+zone-eq
 return [noon-half,noon+half]
})()
function hour(m,isLive=false){
 minutes=m;live=isLive
 view.hour(m/60,...sunTimes)
 document.body.classList.toggle('night',!view.day)
 const s=String(Math.floor(m/60)).padStart(2,'0')+':'+String(Math.floor(m%60)).padStart(2,'0')
 $('time').value=m;$('clock').textContent=s;$('time').setAttribute('aria-valuetext',s)
 $('track').style.setProperty('--p','calc(13px + (100% - 26px) * '+m/1435+')')
 $('now').setAttribute('aria-pressed',live);dirty=true
}
{const p=h=>(h/24*100).toFixed(1)+'%',[a,b]=sunTimes
 $('track').style.setProperty('--day','linear-gradient(90deg,#16243c,#1c2f4d '+p(a-1.2)+',#c98a6b '+p(a)+',#f3d9a4 '+p(a+.9)+',#a9d3e6 '+p(a+2.4)+',#8fc7e4 '+p((a+b)/2)+',#b5d6de '+p(b-2.2)+',#f6c87d '+p(b-.7)+',#cc6f55 '+p(b)+',#2a3557 '+p(b+1.1)+',#16243c)')}
$('time').oninput=e=>hour(+e.target.value)
$('now').onclick=()=>hour(tirana(),true)
setInterval(()=>{if(live)hour(tirana(),true)},30000)

/* Search and places */
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const found=new Map()
for(const [name,,,,p] of CITY.roads)if(name&&!found.has(name))found.set(name,[p[0],p[1]])
for(const b of CITY.buildings)if(b[3]&&!found.has(b[3]))found.set(b[3],[b[2][0],b[2][1]])
for(const [x,z,name] of [...CITY.places,...CITY.stops])if(name&&!found.has(name))found.set(name,[x,z])
const index=[...found].map(([n,p])=>[fold(n),n,p])
const names=[]
function row(i){
 const b=document.createElement('button');b.className='place'+(i===selected?' chosen':'')
 const t=document.createElement('i');t.style.setProperty('--at',i*100/(places.length-1)+'%');b.append(t,places[i][lang]);b.onclick=()=>choose(i);return b
}
function listPlaces(){
 const term=fold($('q').value.trim()),box=$('body');box.replaceChildren()
 places.forEach((p,i)=>{if(!term||fold(p[0]+' '+p[1]).includes(term))box.append(row(i))})
 if(term){
  const hits=index.filter(r=>r[0].includes(term)).sort((a,b)=>a[0].indexOf(term)-b[0].indexOf(term)||a[0].length-b[0].length).slice(0,24)
  for(const [,n,[x,z]] of hits){if(places.some(p=>p[0]===n))continue;const b=document.createElement('button');b.className='place road';b.textContent=n;b.onclick=()=>go(n,x,z);box.append(b)}
 }
 if(!box.childElementCount){const p=document.createElement('p');p.className='none';p.textContent=tr('Asnjë vend apo rrugë me këtë emër. Provo një pjesë më të shkurtër të emrit.','No place or street with that name. Try a shorter part of it.');box.append(p)}
}
function about(){
 $('body').innerHTML='<div class="about">'+(lang?
  '<h2>How this map is made</h2><p>Every part of the picture is a small 3D render of Tirana’s mapped streets and buildings, made on your graphics card while you look. The sun casts real shadows, narrow streets get less sky, and leaves are leaves.</p><h2>What is real</h2><p>Streets, building outlines, parks and water come from OpenStreetMap (22 December 2026). Building heights are a mix of mapped and estimated values. Bus timetables come from the Municipality of Tirana.</p><h2>What is invented</h2><p>House colours, balconies, roofs, parked cars and most trees are generated, and the ground is flat. Well-known buildings are simplified models. Moving cars are simulated. The sun rises and sets at today’s times, but climbs higher than it does in winter.</p>':
  '<h2>Si është bërë harta</h2><p>Çdo pjesë e pamjes është një vizatim i vogël 3D i rrugëve dhe ndërtesave të Tiranës, që krijohet në kartën tënde grafike ndërsa shikon. Dielli lë hije të vërteta dhe rrugët e ngushta marrin më pak dritë.</p><h2>Çfarë është e vërtetë</h2><p>Rrugët, konturet e ndërtesave, parqet dhe ujërat vijnë nga OpenStreetMap (22 dhjetor 2026). Lartësitë janë pjesërisht të hartuara dhe pjesërisht të vlerësuara. Oraret e autobusëve vijnë nga Bashkia e Tiranës.</p><h2>Çfarë është e shpikur</h2><p>Ngjyrat e shtëpive, ballkonet, çatitë, makinat e parkuara dhe shumica e pemëve janë të gjeneruara, dhe toka është e sheshtë. Ndërtesat e njohura janë modele të thjeshtuara. Makinat në lëvizje janë simulim. Dielli lind dhe perëndon në orët e sotme, por ngjitet më lart se në dimër.</p>')+
  '<h2>'+tr('Tastiera','Keyboard')+'</h2><p>'+tr('Shigjetat lëvizin hartën, + dhe − e afrojnë ose e largojnë, Q dhe E e rrotullojnë, / hap kërkimin.','Arrows move the map, + and − zoom, Q and E turn it, / opens search.')+'</p><p><button class="plain" id="share">'+tr('Kopjo lidhjen e kësaj pamjeje','Copy link to this view')+'</button></p></div>'
 $('share').onclick=share
}
function show(t){
 tab=t;['tabPlaces','tabMove','tabAbout'].forEach((id,i)=>$(id).setAttribute('aria-selected',i===t))
 $('body').scrollTop=0;window.closeMobility?.()
 t===0?listPlaces():t===1?window.openMobility?.():about()
}
function sheet(open){$('panel').classList.toggle('open',open);$('grip').setAttribute('aria-expanded',open)}
['tabPlaces','tabMove','tabAbout'].forEach((id,i)=>$(id).onclick=()=>{sheet(true);show(i)})
$('grip').onclick=()=>sheet(!$('panel').classList.contains('open'))
$('q').oninput=()=>{const v=$('q').value.trim();if(/^#x=-?\d/.test(v)){const p=new URLSearchParams(v.slice(1));if([+p.get('x'),+p.get('z'),+p.get('zom')].every(Number.isFinite)){$('q').value='';$('q').blur();listPlaces();if(p.has('rot'))turn(+p.get('rot')-view.rot);return flyTo(+p.get('x'),+p.get('z'),+p.get('zom'))}}sheet(true);tab===0?listPlaces():show(0)}
$('q').onfocus=()=>{sheet(true);if(tab)show(0)}
$('q').onkeydown=e=>{if(e.key==='Enter')$('body').querySelector('.place')?.click();if(e.key==='Escape'){$('q').value='';$('q').blur();listPlaces()}}
function target(name){targetName=name||'';$('target').textContent=name?name:tr('Nga mesi i hartës','From the middle of the map')}
function choose(i){
 selected=i;const p=places[i];names.forEach((n,j)=>n.classList.toggle('chosen',j===i))
 go(p[lang],p[2],p[3],i)
}
function go(name,x,z,i=-1){
 selected=i;$('q').value='';if(i<0)names.forEach(n=>n.classList.remove('chosen'))
 const tall=i>=0?places[i][4]:0,q=i>=0?clamp(homeZoom()*(tall>60?1.05:1.5),1.3,4.5):3.2,[u,v]=view.xy(x,z,tall*.5),[a,b]=view.inv(u,v)
 flyTo(a,b,q);target(name);aim=[x,z];if(phone())sheet(false)
 if(tab===0)listPlaces()
 $('body').querySelector('.chosen')?.scrollIntoView({block:'nearest'})
}
let aim=null
const spot=()=>aim&&Math.hypot(aim[0]-(anim?.x??centre()[0]),aim[1]-(anim?.z??centre()[1]))<260?aim:anim?[anim.x,anim.z]:centre()
function notify(s){clearTimeout(timer);$('status').textContent=s;$('status').hidden=false;timer=setTimeout(()=>$('status').hidden=true,2800)}
function simulator(d,x,z){
 if(x==null)[x,z]=spot()
 location.hash=shareHash()
 location.href='simulator.html?x='+Math.round(x)+'&z='+Math.round(z)+'&drive='+Number(d)+'&lang='+(lang?'en':'sq')
}
function shareHash(){const [x,z]=anim?[anim.x,anim.z]:centre();return '#x='+Math.round(x)+'&z='+Math.round(z)+'&zom='+(anim?.q??Z).toFixed(2)+'&rot='+view.rot+(live?'':'&ora='+minutes)+'&lang='+(lang?'en':'sq')}
async function share(){
 const hash=shareHash(),local=location.protocol==='file:';history.replaceState(null,'',hash)
 try{await navigator.clipboard.writeText(local?hash:location.href);notify(local?tr('Pamja u kopjua. Ngjite te kërkimi.','View copied. Paste it into search.'):tr('Lidhja u kopjua','Link copied'))}
 catch{prompt(tr('Kopjo lidhjen','Copy the link'),local?hash:location.href)}
}
function locale(){
 document.documentElement.lang=lang?'en':'sq'
 const text={lang:lang?'SQ':'EN',tabPlaces:tr('Vendet','Places'),tabMove:tr('Lëvizja','Traffic'),tabAbout:tr('Rreth hartës','About'),drive:tr('Vozit këtu','Drive here'),fly:tr('Fluturo','Fly'),now:tr('Tani','Now'),exit:tr('Dil','Exit'),loop:tr('Rrotullim','Loop')}
 for(const [k,v] of Object.entries(text))$(k).textContent=v
 for(const [k,v] of Object.entries({left:tr('Rrotullo majtas','Turn left'),right:tr('Rrotullo djathtas','Turn right'),plus:tr('Afro','Zoom in'),minus:tr('Largo','Zoom out'),fold:tr('Mbyll panelin','Hide panel')})){$(k).innerHTML=icon(k);$(k).title=v;$(k).setAttribute('aria-label',v)}
 $('north').title=tr('Rrotullo hartën','Turn the map');$('north').setAttribute('aria-label',$('north').title)
 $('unfold').innerHTML=icon('unfold')+'Metropolis';$('lang').setAttribute('aria-label',tr('Switch to English','Kalo në shqip'))
 $('grip').setAttribute('aria-label',tr('Hap ose mbyll panelin','Open or close the panel'))
 $('q').placeholder=tr('Kërko vend ose rrugë','Find a place or street');$('q').setAttribute('aria-label',$('q').placeholder)
 $('time').setAttribute('aria-label',tr('Ora e ditës','Time of day'));$('hold').textContent=paused?tr('Vazhdo','Resume'):tr('Pauzë','Pause')
 $('labels').replaceChildren()
 places.forEach((p,i)=>{const b=names[i]=document.createElement('button');b.className='name'+(i===selected?' chosen':'');b.textContent=p[lang];b.tabIndex=-1;b.onclick=()=>choose(i);$('labels').append(b)})
 target(selected>=0?places[selected][lang]:targetName);show(tab);dirty=true
}
$('lang').onclick=()=>{lang=1-lang;locale()}
$('fold').onclick=()=>{const [x,z]=centre();document.body.classList.add('folded');$('unfold').hidden=false;position(x,z)}
$('unfold').onclick=()=>{const [x,z]=centre();document.body.classList.remove('folded');$('unfold').hidden=true;position(x,z)}
$('left').onclick=()=>turn(-1);$('right').onclick=()=>turn(1);$('north').onclick=()=>turn(1)
$('plus').onclick=()=>zoom(1.45);$('minus').onclick=()=>zoom(1/1.45)
$('drive').onclick=()=>simulator(true)

/* Hands on the map */
const pointers=new Map(),canvas=$('city')
let glide=null
canvas.onpointerdown=e=>{
 if(flight)return
 anim=null;glide=null;dirty=true;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY,e.timeStamp,0,0]);canvas.classList.add('held')
 if(phone())sheet(false)
}
canvas.onpointermove=e=>{
 const old=pointers.get(e.pointerId)
 if(!old||flight)return
 const x=e.clientX,y=e.clientY
 if(pointers.size===2){
  const [px,py]=[...pointers].find(([i])=>i!==e.pointerId)[1]
  zoom(Math.hypot(px-x,py-y)/Math.max(1,Math.hypot(px-old[0],py-old[1])),(px+x)/2,(py+y)/2)
  U-=(x-old[0])/2/Z;V-=(y-old[1])/2/Z
 }else{const [a,b]=centre(),[u,v]=view.xy(a,b);position(...view.inv(u-(x-old[0])/Z,v-(y-old[1])/Z))}
 const dt=Math.max(1,e.timeStamp-old[2]),k=Math.min(1,dt/50)
 pointers.set(e.pointerId,[x,y,e.timeStamp,old[3]+((x-old[0])/dt-old[3])*k,old[4]+((y-old[1])/dt-old[4])*k])
}
canvas.onpointerup=e=>{const p=pointers.get(e.pointerId);if(p&&pointers.size===1&&e.timeStamp-p[2]<60&&Math.hypot(p[3],p[4])>.15&&!matchMedia('(prefers-reduced-motion:reduce)').matches)glide=[p[3],p[4]]}
canvas.onlostpointercapture=canvas.onpointercancel=e=>{pointers.delete(e.pointerId);if(!pointers.size)canvas.classList.remove('held')}
canvas.onwheel=e=>{e.preventDefault();if(!flight)zoom(Math.exp(clamp(-e.deltaY*(e.ctrlKey?.008:.0014),-.6,.6)),e.clientX,e.clientY)}
canvas.ondblclick=e=>{if(!flight)zoom(1.7,e.clientX,e.clientY)}
onresize=()=>{const [x,z]=centre();resize();position(x,z)}

/* Flying */
const keys=new Set()
let stick=[0,0],paused=false
function launch(){
 const [x,z]=spot();anim=null;glide=null;keys.clear();paused=false;pointers.clear()
 const [tx,tz]=M.reliefTools.TURN[view.rot]
 flight={x,z,h:190,yaw:Math.atan2(-tz,-tx)+.5,roll:0,speed:48,pitch:0,loop:0,zoom:Z}
 document.body.classList.add('flying');$('hold').textContent=tr('Pauzë','Pause');position(x,z,1.18)
 notify(matchMedia('(pointer:coarse)').matches?tr('Rrethi majtas drejton avionin, + dhe − ndryshojnë shpejtësinë','The circle on the left steers, + and − change speed'):tr('Shigjetat drejtojnë avionin, W dhe S ndryshojnë shpejtësinë','Arrows steer, W and S change speed'))
}
$('fly').onclick=launch
$('exit').onclick=()=>{const {x,z,zoom:q}=flight;flight=null;stick=[0,0];keys.clear();document.body.classList.remove('flying');sky.clearRect(0,0,W,H);position(x,z,q)}
$('loop').onclick=()=>{if(flight&&!paused&&!flight.loop)flight.loop=.001}
$('hold').onclick=()=>{paused=!paused;$('hold').textContent=paused?tr('Vazhdo','Resume'):tr('Pauzë','Pause')}
for(const [id,k] of [['faster','KeyW'],['slower','KeyS']]){$(id).onpointerdown=e=>{e.target.setPointerCapture(e.pointerId);keys.add(k)};$(id).onlostpointercapture=()=>keys.delete(k)}
$('pad').onpointerdown=e=>{$('pad').setPointerCapture(e.pointerId);$('pad').onpointermove(e)}
$('pad').onpointermove=e=>{
 if(!$('pad').hasPointerCapture(e.pointerId))return
 const r=$('pad').getBoundingClientRect();stick=[e.clientX-r.left-59,e.clientY-r.top-59].map(v=>clamp(v/36,-1,1))
 $('pad').firstChild.style.transform='translate('+stick[0]*36+'px,'+stick[1]*36+'px)'
}
$('pad').onlostpointercapture=()=>{stick=[0,0];$('pad').firstChild.style.transform='none'}
onkeydown=e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT/.test(e.target.tagName))return
 if(!flight){
  if(e.key==='/'){e.preventDefault();$('unfold').hidden||$('unfold').click();$('q').focus()}
  if(e.key==='+'||e.key==='=')zoom(1.35)
  if(e.key==='-')zoom(1/1.35)
  if(e.code==='KeyQ')turn(-1)
  if(e.code==='KeyE')turn(1)
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(d&&(e.target===canvas||e.target===document.body)){e.preventDefault();const [a,b]=centre(),[u,v]=view.xy(a,b);flyTo(...view.inv(u+d[0]*140/Z,v+d[1]*120/Z))}
  return
 }
 if(e.code==='Escape')return $('exit').click()
 if(['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','KeyW','KeyS','Space'].includes(e.code)){e.preventDefault();keys.add(e.code);if(!e.repeat&&e.code==='Space')$('loop').click()}
}
onkeyup=e=>keys.delete(e.code)
onblur=()=>{keys.clear();if(flight&&!paused)$('hold').click()}
// Which way something points on the screen
function angle(a){const [tx,tz]=M.reliefTools.TURN[view.rot],c=Math.cos(a),s=Math.sin(a);return Math.atan2((tx*c+tz*s)*.64,tz*c-tx*s)}
function plane(x,y,a,size,bank,pitch,shadow){
 sky.save();sky.translate(x,y);sky.rotate(a);sky.scale(size,size*Math.cos(bank))
 const fill=(poly,colour)=>{sky.beginPath();for(let i=0;i<poly.length;i+=2)sky.lineTo(poly[i],poly[i+1]);sky.closePath();sky.fillStyle=shadow?'#0d182458':colour;sky.fill()}
 if(shadow)sky.filter='blur(3px)'
 for(const sign of [-1,1]){sky.save();sky.scale(1,sign);fill([10,0,2,34,-5,34,-5,0],sign*bank>0?'#d9dfe4':'#f7f9fa');fill([3.2,29,2,34,-5,34,-5,29],'#c23a2b');fill([-4,4,-5,33,-6.5,33,-6.5,4],'#aab4bd');sky.restore()}
 sky.scale(Math.cos(pitch),1)
 fill([-19,0,-25,12,-29,12,-28,0,-29,-12,-25,-12],'#e4e9ed');fill([-30,-1.2,-4,-4.2,20,-4,28,-2.2,31,0,28,2.2,20,4,-4,4.2,-30,1.2],'#fdfefe');fill([-30,0,-4,1.6,20,1.6,30,0,28,2.2,20,4,-4,4.2,-30,1.2],'#ccd5dc')
 fill([2,-3.1,12,-3,16,0,12,3,2,3.1],'#1d3a50');fill([3,-2.4,11,-2.3,13,-.6,3,-.7],'#6f9ab3');fill([-30,-.9,-19,-.9,-19,.9,-30,.9],'#c23a2b')
 sky.restore()
}
function updateFlight(dt){
 const f=flight,key=k=>Number(keys.has(k)),t=clamp(stick[0]+key('ArrowRight')-key('ArrowLeft'),-1,1)
 if(paused)dt=0
 f.roll+=(t*.85-f.roll)*(1-Math.exp(-dt*5));f.yaw+=f.roll*dt*1.18
 f.pitch+=((key('ArrowUp')-key('ArrowDown')-stick[1])*.38-f.pitch)*(1-Math.exp(-dt*4))
 f.speed=clamp(f.speed+dt*(key('KeyW')-key('KeyS'))*21,22,105)
 if(f.loop){f.loop+=dt*2.55;if(f.loop>Math.PI*2)f.loop=0}
 const step=dt*f.speed*Math.cos(f.pitch+f.loop);f.x+=Math.cos(f.yaw)*step;f.z+=Math.sin(f.yaw)*step
 f.h=clamp(f.h+dt*Math.sin(f.pitch)*f.speed,160,540)
 if(Math.abs(f.x)>5800||Math.abs(f.z)>4950){f.x=clamp(f.x,-5800,5800);f.z=clamp(f.z,-4950,4950);f.yaw=Math.atan2(-f.z,-f.x);notify(tr('Kthim drejt qendrës','Turning back to the centre'))}
 const alt=f.h+37*(1-Math.cos(f.loop))
 if(!paused)position(f.x,f.z,clamp(250/(alt+25),.42,1.6))
 const [x,y]=coord(f.x,f.z,alt),S=view.u.S.value,s=coord(f.x-S.x/S.y*alt,f.z-S.z/S.y*alt),h=angle(f.yaw)
 plane(...s,h,.8,f.roll,f.loop,true);plane(x,y,h,1.25,f.roll,f.loop,false)
 $('speed').textContent=Math.round(f.speed*3.6);$('height').textContent=Math.round(alt)
 let d=Infinity,near
 for(const r of places){const m=Math.hypot(f.x-r[2],f.z-r[3]);if(m<d){near=r;d=m}}
 $('near').textContent=d<160?tr('Mbi ','Over ')+near[lang]:near[lang]+', '+Math.round(d)+' m'
}
function label(){
 const taken=[],[l0]=[phone()||document.body.classList.contains('folded')?0:304],floor=H-(phone()?170:70)
 for(const i of [...names.keys()].sort((a,b)=>(b===selected)-(a===selected))){
  const [,,x,z,h]=places[i],el=names[i],[u,v]=coord(x,z,h),w=(el.w||=el.offsetWidth)/2,y=v-20
  const on=!flight&&Z>.1&&u-w>l0+6&&u+w<W-6&&y>44&&y<floor&&!taken.some(([a,b,r])=>Math.abs(b-y)<30&&Math.abs(a-u)<w+r+10)
  el.style.visibility=on?'visible':'hidden'
  if(on){el.style.transform='translate('+(u-w)+'px,'+(y-24)+'px)';taken.push([u,y,w])}
 }
}
function frame(t){
 const dt=Math.min(.1,(t-stamp)/1000);stamp=t
 if(anim){
  const a=anim,p=clamp((t-a.time)/(matchMedia('(prefers-reduced-motion:reduce)').matches?1:850),0,1),b=p*p*(3-2*p)
  position(a.a+(a.x-a.a)*b,a.b+(a.z-a.b)*b,Math.exp(Math.log(a.old)+(Math.log(a.q)-Math.log(a.old))*b)/(1+a.far*Math.sin(p*Math.PI)*1.4))
  if(p===1)anim=null
 }
 if(glide){const [a,b]=centre(),[u,v]=view.xy(a,b);position(...view.inv(u-glide[0]*dt*1000/Z,v-glide[1]*dt*1000/Z));const k=Math.exp(-dt*6);glide=glide.map(q=>q*k);if(Math.hypot(...glide)<.02)glide=null}
 sky.clearRect(0,0,W,H)
 const lists=window.renderMobility?.(t,dt)
 if(flight)updateFlight(dt)
 if(dirty||view.dirty||view.waiting||lists){
  const still=dirty;dirty=view.dirty=false
  const left=view.paint(U,V,Z,lists,t-moved<140?7:16)
  $('busy').textContent=left?tr('Po vizatohet','Drawing'):''
  if(still)label()
 }
 requestAnimationFrame(frame)
}
compass()
{const x=num('x',-40),z=num('z',-60);view.rot=((num('rot',0)%4)+4)%4;compass();position(x,z,num('zom',homeZoom()))}
{const t=tirana(),night=t/60<sunTimes[0]+.4||t/60>sunTimes[1]-.3;hour(params.has('ora')?clamp(num('ora',930),0,1435):night?930:t,!params.has('ora')&&!night)}
locale()
document.fonts?.ready.then(()=>{names.forEach(n=>n.w=0);dirty=true})
view.load().then(()=>dirty=true).catch(e=>{console.error(e);notify(tr('Pamjet nuk u ngarkuan. Rifresko faqen.','The textures did not load. Refresh the page.'))})
requestAnimationFrame(frame)
