const assert=require('assert/strict')
global.window=global
for(const n of ['data/city-1','data/city-2','data/city-3','data/city-4','data/transit','data/bus-paths','data/trips','data/policy','js/network','js/heights','js/traffic','js/mobility'])require('../'+n+'.js')
const M=Metropolis,g=new M.Network(CITY)
M.lift(g);M.mobility.assign(g)
const now=Date.parse('2026-12-24T10:55:00Z')
const run=M.mobility.schedule(now)
console.log('scheduled',run.length,M.busRuns.length)
assert(run.length>10)
for(const bus of run){
 const p=M.mobility.sample(bus);assert(Number.isFinite(p.x+p.z+p.angle))
}
for(const b of M.busRuns)assert(b.path.every((r,i)=>!i||b.path[i-1].to===r.from))
const road=g.edges.find(e=>e.length>28)
const x=road.from.x+road.dx*12,z=road.from.z+road.dz*12
const obs={lon:CITY.origin[1]+x/CITY.scale[0],lat:CITY.origin[0]-z/CITY.scale[1],bearing:Math.atan2(road.dx,-road.dz)*180/Math.PI,kmh:20,time:now/1000}
M.mobility.ingest({segments:[obs],vehicles:[{...obs,route:'1'}]},g,now)
assert.equal(M.mobility.sources(now).flow.length,1)
assert.equal(M.mobility.sources(now).live,1)
assert.equal(M.mobility.sources(now+121000).live,0)
assert.equal(M.mobility.sources(now+121000).flow.length,0)
const trips=TRIPS.map(ids=>{const path=ids.map(i=>g.edges[i]);return{path,length:path.reduce((n,r)=>n+r.length,0),a:path[0].from,b:path.at(-1).to}})
const active=M.activeBusRuns;M.activeBusRuns=()=>M.busRuns
const sim=new M.Simulation(g,trips,1600)
sim.adaptive=true
let stops=0
for(let i=0;i<1000;i++){
 sim.step()
 if(i%25===0)for(const v of sim.cars){
   if(v.service&&v.dwell>sim.t)stops++
   if(!v.parked&&!v.blocked)assert(sim.position(v).every(Number.isFinite))
 }
}
console.log('trips',sim.completed,'sim speed',sim.speed,'stop samples',stops)
assert(sim.completed>0&&stops>0)

