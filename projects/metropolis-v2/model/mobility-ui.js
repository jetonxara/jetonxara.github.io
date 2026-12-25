// Buses by timetable, simulated cars and the city's traffic cameras, on the map and in the panel
;(()=>{
 const D=window.TRANSIT,m=M.mobility,{lin}=M.reliefTools
 const camNames=['Unazë · Don Bosko','Sheshi Kombinat','Ura Teknologjike','Diga e Liqenit','Presidenca','Shkolla e Gjuhëve të Huaja','Rruga e Elbasanit · Sauk','Rruga e Durrësit · Dogana','Kavajës / Durrësit / Dedë Gjo Luli','Unazë · Zogu I','I.N.S.I.G.U.','Partizani i Panjohur','Rruga e Elbasanit','Unazë · Zhan D’Ark','Unazë · Dibër','Dibër / Bajram Curri','Instituti i Higjienës']
 const cams=['113_162','113_42','112_106','112_50','112_170','113_58','112_18','112_34','112_58','113_178','112_202','112_210','112_130','113_234','113_210','112_218','112_26']
 let camera=0,route='',cars=true,buses=true,heat=false,clock=0,sim,lag=0,rows=[],stats={flow:[]},failed=false,camTimer,request=0,lastRefresh=-1,paths=[],stops=[]
 const shown=()=>tab===1&&$('carsN')
 const hue=new Map(),paint=h=>{if(!hue.has(h))hue.set(h,/^#[0-9a-f]{6}$/i.test(h)?lin(h):lin('#2f7fc4'));return hue.get(h)}
 function prepare(){
  const trips=TRIPS.map(ids=>{const path=ids.map(id=>graph.edges[id]);return {path,a:path[0].from,b:path.at(-1).to,length:path.reduce((s,e)=>s+e.length,0)}})
  const sec=tirana()*60
  sim=new M.Simulation(graph,trips,M.live.cars(sec,M.live.day()));sim.offset=sec;sim.adaptive=true
  m.connect(graph,ok=>{failed=!ok})
 }
 function changeLine(id,go){
  route=id;paths=[];stops=[]
  if(!route)return
  const pats=D.patterns.filter(r=>r[1]===route)
  paths=[...new Set(pats.map(p=>p[0]))].map(key=>D.shapes[key])
  stops=[...new Set(pats.flatMap(p=>p[3].map(s=>s[0])))].map(id=>D.stops[id]).filter(Boolean)
  const inside=stops.filter(([,x,z])=>Math.abs(x)<5670&&Math.abs(z)<4860)
  if(go&&inside.length){
   const xs=inside.map(s=>s[1]),zs=inside.map(s=>s[2]),x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2,uv=inside.map(s=>A.xy(s[1],s[2])),us=uv.map(p=>p[0]),vs=uv.map(p=>p[1])
   flyTo(x,z,clamp(Math.min((W-(phone()?40:380))/(Math.max(...us)-Math.min(...us)+300),(H-200)/(Math.max(...vs)-Math.min(...vs)+300)),.15,1.2))
  }
 }
 function google(layer){const [x,z]=centre();return 'https://www.google.com/maps/@?api=1&map_action=map&zoom=15&layer='+layer+'&center='+(CITY.origin[0]-z/CITY.scale[1]).toFixed(6)+'%2C'+(CITY.origin[1]+x/CITY.scale[0]).toFixed(6)}
 function snapshot(){
  const id=++request,im=new Image(),info=$('camStatus'),old=$('camImage')
  old.hidden=true
  const fail=()=>{if(id===request&&info.isConnected)info.textContent=tr('Kjo kamerë nuk po përgjigjet. Provo një tjetër ose hap faqen e Bashkisë.','This camera is not answering. Try another one or open the city’s page.')}
  info.textContent=tr('Po hapet kamera','Opening the camera')
  const timeout=setTimeout(fail,9000)
  im.onload=()=>{clearTimeout(timeout);if(id!==request||!info.isConnected)return;if(im.naturalWidth<50)return fail();im.id='camImage';$('camImage').replaceWith(im);info.textContent=tr('U hap në ','Opened at ')+new Date().toLocaleTimeString('en-GB',{timeZone:'Europe/Tirane'})+tr('. Ora e fotografisë nuk dihet.','. The time of the photo is not known.')}
  im.onerror=()=>{clearTimeout(timeout);fail()}
  im.alt=camNames[camera];im.referrerPolicy='no-referrer'
  im.src='https://infomobility.tirana.gov.al/images-cctv/192_168_'+cams[camera]+'.jpg'
 }
 window.closeMobility=()=>{request++;clearInterval(camTimer)}
 window.openMobility=()=>{
  $('body').innerHTML='<section class="block"><h2>'+tr('Makinat','Cars')+'</h2><p><b id="carsN">–</b> '+tr('makina të simuluara, mesatarisht','simulated cars, averaging')+' <b id="mean">–</b> km/h. '+tr('Numri ndjek një ditë tipike.','The number follows a typical day.')+'</p><label><input type="checkbox" id="carToggle">'+tr('Shfaq makinat','Show cars')+'</label><label><input type="checkbox" id="heatToggle">'+tr('Shfaq ngadalësimet','Show slow streets')+'</label><p id="flowStatus"></p><p><button class="plain" id="lab">'+tr('Hap laboratorin e trafikut','Open the traffic lab')+'</button></p></section>'+
   '<section class="block"><h2>'+tr('Autobusët','Buses')+'</h2><p id="busStatus"></p><select id="lines" aria-label="'+tr('Linja','Line')+'"></select><label><input type="checkbox" id="busToggle">'+tr('Shfaq autobusët','Show buses')+'</label><div id="departures"></div><p style="margin-top:10px">'+D.credit+', '+D.version+'. <a target="_blank" rel="noopener" href="'+google('transit')+'">Google Maps</a></p></section>'+
   '<section class="block"><h2>'+tr('Kamerat e qytetit','City cameras')+'</h2><select id="cameraList" aria-label="'+tr('Kamera','Camera')+'"></select><p id="camStatus">'+tr('Zgjidh një kryqëzim për të parë fotografinë e fundit të Bashkisë.','Pick a junction to see the city’s latest photo of it.')+'</p><img id="camImage" alt="" hidden><p><a href="https://tirana.al/kamera-trafiku" target="_blank" rel="noopener">tirana.al</a></p></section>'
  $('carToggle').checked=cars;$('carToggle').onchange=e=>cars=e.target.checked
  $('heatToggle').checked=heat;$('heatToggle').onchange=e=>heat=e.target.checked
  $('busToggle').checked=buses;$('busToggle').onchange=e=>buses=e.target.checked
  $('lab').onclick=()=>simulator(false)
  const sel=$('lines');sel.add(new Option(tr('Të gjitha linjat','All lines'),''))
  for(const [id,r] of Object.entries(D.routes).sort((a,b)=>a[1][0].localeCompare(b[1][0],'en',{numeric:true})))sel.add(new Option(r[0]+'  '+r[1],id))
  sel.value=route;sel.onchange=()=>{buses=true;$('busToggle').checked=true;changeLine(sel.value,true);refresh()}
  const list=$('cameraList');list.add(new Option(tr('Zgjidh një kryqëzim','Pick a junction'),''))
  camNames.forEach((s,i)=>list.add(new Option(s,i)))
  list.onchange=()=>{clearInterval(camTimer);if(list.value==='')return;camera=+list.value;snapshot();camTimer=setInterval(()=>{if(!document.hidden&&!flight)snapshot()},60000)}
  refresh()
 }
 function refresh(){
  const now=Date.now();rows=m.vehicles(now);stats=m.sources(now)
  if(!shown())return
  const visible=route?rows.filter(r=>r.line===route):rows,gps=visible.filter(r=>r.live).length
  $('carsN').textContent=sim?.cars.length??'–';$('mean').textContent=sim?Math.round(sim.speed||0):'–'
  $('flowStatus').textContent=stats.flow.length?stats.flow.length+tr(' matje të fundit, me ngjyrë blu',' recent measurements, in blue'):failed?tr('Burimi i matjeve nuk përgjigjet.','The measurement feed is not answering.'):''
  $('flowStatus').hidden=!$('flowStatus').textContent
  $('busStatus').textContent=visible.length?visible.length-gps+tr(' autobusë sipas orarit',' buses placed by timetable')+(gps?', '+gps+' GPS':'')+'.':tr('Asnjë autobus nuk qarkullon tani sipas orarit.','No bus is running now, according to the timetable.')
  const [x,z]=centre(),next=visible.filter(v=>!v.live).map(v=>{const p=m.sample(v);return [Math.hypot(p.x-x,p.z-z),v,p]}).sort((a,b)=>a[0]-b[0]).slice(0,4)
  $('departures').replaceChildren(...next.map(([,v,p])=>{const b=document.createElement('button');b.className='stop';const n=document.createElement('em'),s=document.createElement('span'),e=document.createElement('b');n.textContent=D.routes[v.line][0];s.textContent=D.stops[v.stop][0];e.textContent=Math.max(1,Math.ceil(v.eta/60))+' min';b.append(n,s,e);b.onclick=()=>{flyTo(p.x,p.z,3.6);if(phone())sheet(false)};return b}))
 }
 const segment=(e,color,width)=>{const [x,y]=coord(e.from.x,e.from.z,Math.max(0,e.from.y)),[u,v]=coord(e.to.x,e.to.z,Math.max(0,e.to.y));if(Math.max(x,u)<0||Math.min(x,u)>W||Math.max(y,v)<0||Math.min(y,v)>H)return;sky.strokeStyle=color;sky.lineWidth=width;sky.lineCap='round';sky.beginPath();sky.moveTo(x,y);sky.lineTo(u,v);sky.stroke()}
 // Draws lines and numbers above the map and returns the cars and buses for the renderer
 window.renderMobility=(t,dt)=>{
  if(lastRefresh!==Math.floor(t/1000)){refresh();lastRefresh=Math.floor(t/1000)}
  const lists={car:[],bus:[]},close=Z>.34,pad=30
  const seen=(x,z,h)=>{const [a,b]=coord(x,z,h);return a>-pad&&a<W+pad&&b>-pad&&b<H+pad}
  if(sim){
   lag=Math.min(.4,lag+dt);while(lag>=.2){sim.step();lag-=.2}
   if(t-clock>60000){clock=t;sim.setCount(M.live.cars(sim.t+sim.offset,M.live.day()))}
   if(heat)for(const group of sim.groups.values()){if(!group.length)continue;const e=group[0].e,mean=group.reduce((n,c)=>n+c.v,0)/group.length/e.road.speed;if(mean<.65)segment(e,mean<.29?'#d32f2fd0':'#ef9a1cd0',Math.max(2.5,Math.min(9,2*Z)))}
   if(cars&&close)for(const v of sim.cars){
    if(v.parked||v.blocked||v.kind==='bus')continue
    const [x,z,a,h]=sim.position(v,lag/.2),y=Math.max(0,h||0)
    if(seen(x,z,y))lists.car.push([x,y+.1,z,a,M.carPaint(M.dice(v.id,7,3))])
   }
  }
  for(const e of stats.flow)segment(e,'#127cea',5)
  if(!buses)return close?lists:null
  const c=route&&D.routes[route][2]
  for(const path of paths){
   sky.beginPath();for(const [x,z] of path)sky.lineTo(...coord(x,z))
   sky.lineJoin='round';sky.strokeStyle='#ffffffe0';sky.lineWidth=7;sky.stroke();sky.strokeStyle=c;sky.lineWidth=3.5;sky.stroke()
  }
  if(Z>.3)for(const [,x,z] of stops){sky.beginPath();sky.arc(...coord(x,z),4,0,6.29);sky.fillStyle='#fff';sky.fill();sky.strokeStyle='#17293c';sky.lineWidth=2;sky.stroke()}
  sky.textAlign='center';sky.textBaseline='middle'
  for(const v of rows){
   if(route&&route!==v.line)continue
   const p=m.sample(v,Date.now()%1000/1000),line=D.routes[v.line]
   if(!seen(p.x,p.z,0))continue
   if(close)lists.bus.push([p.x,.12,p.z,p.angle,paint(line[2])])
   const [x,y]=coord(p.x,p.z,close?4.5:0)
   if(!close){sky.beginPath();sky.arc(x,y,route?5:3,0,6.29);sky.fillStyle=line[2];sky.fill();sky.strokeStyle='#fff';sky.lineWidth=1.5;sky.stroke()}
   if((Z>=1.2||route)&&!flight){sky.font='700 12px Archivo,system-ui,sans-serif';const w=sky.measureText(line[0]).width+10;sky.fillStyle='#fff';sky.beginPath();sky.roundRect(x-w/2,y-25,w,18,3);sky.fill();sky.fillStyle='#17293c';sky.fillRect(x-1,y-7,2,6);sky.fillText(line[0],x,y-15.5)}
  }
  return close?lists:null
 }
 setTimeout(prepare,400)
})()
