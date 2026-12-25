// node tests/driving.cjs
const assert = require('node:assert/strict')
global.THREE = {}
for(const file of ['network','heights','physics','drive','traffic']) require('../js/'+file+'.js')
const { Drive, Motion, Simulation } = global.Metropolis
function car(easy) {
  const c=Object.create(Drive.prototype)
  Object.assign(c,{easy, keys:new Set(), touch:{steer:0,gas:0,brake:0}, sim:{weather:1},motion:new Motion(),world:{mine:{clear(){}}},
    ground:{push(){return null},height(){return 0}},view:{data:{bounds:[5000,5000]}}})
  c.place({offset:-.5,lanes:1,road:{laneWidth:3},from:{x:0,z:0,y:0},to:{y:0},length:600,dx:1,dz:0},0)
  return c
}
function advance(c,seconds,keys,hz=120) {
  c.keys=new Set(keys)
  for(let i=0;i<Math.round(seconds*hz);i++){
    c.input(1/hz)
    c.move(1/hz)
    assert(Number.isFinite(c.x+c.z+c.speed+c.spin))
  }
}
for (const easy of [true,false]) {
  const c=car(easy)
  advance(c,3,['KeyW'])
  assert(c.forward>9)
  advance(c,.35,['KeyD'])
  assert(c.angle>.02 && c.angle<.55)
  advance(c,.6,[])
  assert(Math.abs(c.steer)<.015)
  const d=car(easy)
  d.vx=4
  advance(d,.6,['KeyS'])
  assert(Math.abs(d.forward)<.2)
  advance(d,.8,['KeyS'])
  assert(d.forward<-.5)
  const a=car(easy)
  a.self=true
  a.pilot=()=>{a.gas=0;a.brake=.7}
  advance(a,4,[])
  assert.equal(a.speed,0)
  const pos=[100,120,144].map(rate=>{
    const v=car(easy)
    advance(v,2,['KeyW'],rate)
    advance(v,.5,['KeyW','KeyA'],rate)
    return v
  })
  assert(Math.abs(pos[0].x-pos[2].x)<.18)
  console.log(easy?'Easy':'Realistic','steering, braking, reverse, autopilot stop, frame consistency OK')
}
// A 90-degree junction with a 1.5 m offset on both arms.
const node=(x,z)=>({x,z,y:0})
const road={laneWidth:3}, a=node(-50,0),b=node(0,0),d=node(0,50)
const path=[{from:a,to:b,dx:1,dz:0},{from:b,to:d,dx:0,dz:1}].map(e=>({...e,length:50,lanes:1,offset:0,road}))
let last
for(let i=-900;i<=900;i++){
  const k=Number(i>=0)
  const p=Simulation.prototype.position({id:1,path,k,e:path[k],d:50*(1-k)+i/100})
  if(last){
    assert(Math.hypot(p[0]-last[0],p[1]-last[1])<.012)
    assert(Math.abs(p[2]-last[2])<.004)
  }
  last=p
}
console.log('Continuous NPC position and steering across junction OK')

