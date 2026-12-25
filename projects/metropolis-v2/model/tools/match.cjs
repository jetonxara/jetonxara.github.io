global.window=global
for(const f of ['data/city-1','data/city-2','data/city-3','data/city-4','data/transit','js/network','js/heights'])require('./Metropolis/'+f+'.js')
const g=new Metropolis.Network(CITY);Metropolis.lift(g)
const paths=[], D=TRANSIT
for(const [shape,points] of Object.entries(D.shapes)){
 const pat=D.patterns.find(a=>a[0]===shape)
 if(!pat)continue
 let start=null,last=-500,path=[],best=[],prev
 function finish(){if(path.length>best.length)best=path;path=[];start=null}
 for(let i=0;i<points.length;i++){
  const [x,z,d]=points[i]
  if(d-last<90&&i<points.length-1)continue
  last=d
  const road=g.over(x,z,23,true).flatMap(o=>[o.e,...o.e.to.out.filter(e=>e.to===o.e.from)])
  const near=points[Math.min(i+2,points.length-1)],back=points[Math.max(i-2,0)]
  const dx=near[0]-back[0],dz=near[1]-back[1],l=Math.hypot(dx,dz)||1
  let min=45,e
  for(const link of road){
    const angle=(dx*link.dx+dz*link.dz)/l
    if(angle<.35)continue
    const along=Math.min(link.length,Math.max(0,(x-link.from.x)*link.dx+(z-link.from.z)*link.dz))
    const score=Math.hypot(link.from.x+along*link.dx-x,link.from.z+along*link.dz-z)+14*(1-angle)+Math.max(0,link.road.rank-3)*4
    if(score<min){min=score;e=link}
  }
  if(!e||prev===e)continue
  if(start){
    const way=g.route(start,e.from,undefined,r=>r.road.rank>4?2:1)
    if(!way||way.reduce((n,r)=>n+r.length,0)>440)finish()
    else path.push(...way)
  }
  path.push(e);prev=e;start=e.to
 }
 finish()
 const stops=[]
 for(const [sid] of pat[3]){
   const [,x,z]=D.stops[sid]
   let min=36,hit
   for(const [j,e] of best.entries()){
     const d=Math.min(e.length,Math.max(0,(x-e.from.x)*e.dx+(z-e.from.z)*e.dz))
     const dist=Math.hypot(x-e.from.x-e.dx*d,z-e.from.z-e.dz*d)
     if(dist<min){hit=[j,Math.round(d),sid];min=dist}
   }
   if(hit)stops.push(hit)
 }
 if(best.length>5)paths.push([pat[1],pat[2],best.map(e=>e.id),stops.sort((a,b)=>a[0]-b[0]||a[1]-b[1]),shape])
}
console.log(paths.length,new Set(paths.map(p=>p[0])).size, paths.reduce((n,p)=>n+p[3].length,0))
require('fs').writeFileSync('Metropolis/data/bus-paths.js','// Derived route fragments, see TRANSIT.md.\nwindow.BUS_PATHS='+JSON.stringify(paths)+';\n')
