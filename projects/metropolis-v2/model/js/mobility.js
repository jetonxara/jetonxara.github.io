// Local schedule clock and traffic observations. No traffic is inferred from imagery.
;(function(M,D){
 'use strict'
 const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Tirane',year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'})
 let cache='',today=[],active=[],stamp=-1,reported=[],flow=[],expiry=0,observed=new Set()
 function schedule(at=Date.now()){
   if(Math.floor(at/1000)===stamp)return active
   stamp=Math.floor(at/1000)
   const [day,time]=date.format(new Date(at)).split(' '),[h,m,s]=time.split(':').map(Number)
   const now=h*3600+m*60+s
   if(cache!==day){
     cache=day;today=[]
     for(const offset of [0,1]){
       const serviceDate=new Date(Date.parse(day+'T12:00Z')-offset*86400000)
       const ymd=serviceDate.toISOString().slice(0,10).replaceAll('-',''),dow=(serviceDate.getUTCDay()+6)%7
       const valid=D.calendar.map(([start,end,mask,exceptions])=>exceptions[ymd]?exceptions[ymd]===1:ymd>=start&&ymd<=end&&mask[dow]==='1')
       for(const [svc,p,start,end,id] of D.trips)if(valid[svc]&&(!offset||end>=86400))today.push([p,start-offset*86400,end-offset*86400,id])
     }
   }
   active=[]
   for(const [p,start,end,id] of today){
     if(now<start||now>end)continue
     const [shape,line,head,stations]=D.patterns[p],elapsed=now-start
     let i=1
     while(i<stations.length-1&&elapsed>=stations[i][2])i++
     if(!stations[i])continue
     const a=stations[i-1],b=stations[i],rate=elapsed>=b[1]?0:(b[3]-a[3])/Math.max(1,b[1]-a[2])
     const distance=elapsed>=b[1]?b[3]:a[3]+Math.max(0,elapsed-a[2])*rate
     active.push({shape,line,head,id,distance,rate,stop:b[0],eta:Math.max(0,b[1]-elapsed)})
   }
   return active
 }
 function sample(bus,fraction=0){
   if(bus.live)return bus
   const points=D.shapes[bus.shape],d=bus.distance+fraction*bus.rate
   let l=0,r=points.length-1
   while(r-l>1){const j=(l+r)>>1;if(points[j][2]<d)l=j;else r=j}
   const a=points[l],b=points[r],t=Math.max(0,Math.min(1,(d-a[2])/Math.max(.01,b[2]-a[2])))
   return {x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,angle:Math.atan2(b[1]-a[1],b[0]-a[0])}
 }
 function assign(graph){
   M.busRuns=window.BUS_PATHS.map(([route,head,ids,stops,shape])=>{
     const path=ids.map(i=>graph.edges[i])
     return {route,head,path,stops,shape,length:path.reduce((n,e)=>n+e.length,0)}
   })
   M.activeBusRuns=()=>{
     const shapes=new Set(schedule().map(b=>b.shape))
     return M.busRuns.filter(r=>shapes.has(r.shape))
   }
 }
 // Optional authorized provider. Only recent observations may affect model speeds.
 function ingest(data,graph,now=Date.now()){
   if(!data || !Array.isArray(data.segments)&&!Array.isArray(data.vehicles))throw Error('JSON')
   const valid=t=>Number.isFinite(t)&&t*1000>now-120000&&t*1000<=now+10000
   const xy=o=>[(o.lon-CITY.origin[1])*CITY.scale[0],(CITY.origin[0]-o.lat)*CITY.scale[1]]
   reported=[]
   for(const v of (data.vehicles||[]).slice(0,2000)){
     if(!valid(v.time)||!Object.hasOwn(D.routes,v.route)||!Number.isFinite(v.lat)||!Number.isFinite(v.lon))continue
     const [x,z]=xy(v)
     if(Math.abs(x)>6250||Math.abs(z)>5350)continue
     reported.push({line:String(v.route),x,z,live:true,id:String(v.trip||''),angle:((Number(v.bearing)||0)-90)*Math.PI/180,until:v.time*1000+120000})
   }
   for(const e of observed)delete e.observation
   observed.clear();flow=[]
   for(const v of (data.segments||[]).slice(0,5000)){
     if(!valid(v.time)||![v.lat,v.lon,v.bearing,v.kmh].every(Number.isFinite)||v.kmh<0||v.kmh>160)continue
     const [x,z]=xy(v),a=(v.bearing-90)*Math.PI/180
     let best,d=18
     for(const o of graph.over(x,z,12,true)){
       for(const e of [o.e,...o.e.to.out.filter(r=>r.to===o.e.from)]){
         const delta=e.dx*Math.cos(a)+e.dz*Math.sin(a)
         if(delta<.82)continue
         const cost=Math.abs(o.side)+12*(1-delta)
         if(cost<d){d=cost;best=e}
       }
     }
     if(!best)continue
     best.observation={speed:v.kmh/3.6,until:v.time*1000+120000}
     observed.add(best)
   }
   flow=Array.from(observed);expiry=now
 }
 function vehicles(now=Date.now()){
   const live=reported.filter(v=>v.until>now),ids=new Set(live.map(v=>v.id))
   return live.concat(schedule(now).filter(v=>!ids.has(v.id)))
 }
 function sources(now=Date.now()){
   return {live:reported.filter(v=>v.until>now).length,flow:flow.filter(e=>e.observation?.until>now),updated:expiry}
 }
 async function connect(graph,cb){
   let url=window.METROPOLIS_FEED
   if(!url)return
   try{
     url=new URL(url,location.href)
     if(url.protocol!=='https:' && !(['localhost','127.0.0.1'].includes(url.hostname)&&url.protocol==='http:'))throw Error()
     const res=await fetch(url,{signal:AbortSignal.timeout(9000),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
     if(!res.ok)throw Error()
     ingest(await res.json(),graph);cb?.(true)
   }catch{cb?.(false)}
   finally{setTimeout(()=>connect(graph,cb),45000)}
 }
 M.mobility={schedule,sample,assign,ingest,vehicles,sources,connect}
})(window.Metropolis,window.TRANSIT)
