// node tests/dynamics.cjs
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
let dry
for(const wet of [false,true]){
  const c=car(false)
  c.sim.weather=wet ? .71 : 1
  let duration=0
  while(c.speed<100/3.6 && duration<18){
    advance(c,.01,['KeyW'],100);duration+=.01
  }
  const start=c.x
  let time=0
  while(c.forward>.05 && time<10){
    advance(c,.01,['KeyS'],100);time+=.01
  }
  assert(duration<10 && c.forward<=.05)
  assert(c.x-start>30 && c.x-start<80)
  if(!wet) dry=c.x-start
  else assert(c.x-start>dry*1.2)
  console.log(wet?'Wet':'Dry',duration.toFixed(2),'s to 100, stop in',(c.x-start).toFixed(1),'m',time.toFixed(2),'s')
}
for(const v of [4,9,14,20,30,45]){
 const c=car(false)
 c.vx=v
 c.motion.gear=Math.min(6,Math.ceil(v/10))
 for(let j=0;j<8;j++){
   advance(c,.25,j<4?['KeyD']:[])
   if(j===2){
     const [left,right]=c.motion.tyres
     assert(left.load>right.load && left.angle<right.angle)
     assert(left.omega>right.omega)
   }
 }
 assert(Math.abs(c.spin)<.05 && Math.abs(-c.vx*Math.sin(c.angle)+c.vz*Math.cos(c.angle))<.25)
}
const test=car(false)
advance(test,1,['KeyW'])
assert(test.motion.tyres[2].load>test.motion.tyres[0].load)
advance(test,.2,['Space'])
assert.equal(test.motion.tyres[2].omega,0)
assert(test.motion.tyres[0].omega>0)
console.log('Weight transfer, wheel speeds, handbrake and corner exit checks passed')
