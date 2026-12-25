// How a real car moves: an engine with gears, weight that shifts, and tyres that only hold so much
;(function (M) {
  'use strict'
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
    G = 9.81
  const CAR = {
    mass: 1380,
    turn: 2050, // how hard it is to turn, kg m2
    a: 1.36, // from the centre of weight to the front axle and to the rear axle, metres
    b: 1.44,
    h: 0.47, // height of the centre of weight
    track: 1.64,
    wheel: .348,
    gears: [3.8, 2.35, 1.66, 1.26, 1, 0.8],
    back: 3.1,
    final: 3.7,
    idle: 900,
    red: 7300,
  }
  const L = CAR.a + CAR.b
  const torque = (rpm) => 420 * Math.max(0, 1 - 0.9 * ((rpm - 4300) / 5200) ** 2)
  // Sideways grip rises with the slip angle, has its best point near 10 degrees, and then falls
  const tyre = (slip, stiff) => Math.sin(1.45 * Math.atan(stiff * slip))

  class Motion {
    constructor() {
      this.auto = true
      this.reset()
    }
    reset() {
      this.tyres=[true,false].flatMap(front=>[-1,1].map(side=>({front,side,omega:0,rotation:0,angle:0,skid:0,load:0})))
      this.limit=0
      this.gear = 1 // -1 is reverse
      this.rpm = CAR.idle
      this.shift = this.cool = 0
      this.pedal = this.stop = 0
      this.ax = this.ay = 0
      this.roll = this.rollV = this.dive = this.diveV = this.heave = this.heaveV = 0
      this.front = this.rear = 0 // how much each axle slides, 0 to 1
      this.spinning = this.locked = this.abs = false
    }
    ratio(g = this.gear) {
      return (g < 0 ? CAR.back : CAR.gears[g - 1]) * CAR.final
    }
    change(by) {
      const g = clamp(this.gear + by, 1, CAR.gears.length)
      if (g === this.gear || this.gear < 0) return
      // Never so low that the engine would break
      if ((Math.abs(this.speed || 0) / CAR.wheel) * this.ratio(g) * 9.55 > CAR.red + 300) return
      this.gear = g
      this.shift = 0.17
      this.cool = 0.45
    }
    // Engine speed and gear for a forward speed
    engine(f, gas, dt) {
      this.speed = f
      this.shift = Math.max(0, this.shift - dt)
      this.cool -= dt
      const at = (g) => (Math.abs(f) / CAR.wheel) * this.ratio(g) * 9.55
      if (this.gear > 0 && this.auto && this.cool <= 0) {
        const r = at(this.gear)
        if (r > 2500 + 4400 * gas && this.gear < 6) this.change(1)
        else if (this.gear > 1 && r < 1250 + 2300 * gas && at(this.gear - 1) < 6300) this.change(-1)
      }
      // The clutch slips a little when the car starts to move
      const aim = this.shift ? Math.max(at(this.gear), this.rpm * 0.82) : Math.max(at(this.gear), CAR.idle + gas * (this.spinning ? 5200 : 1900))
      this.rpm += (Math.min(aim, CAR.red + 150) - this.rpm) * Math.min(1, dt * 14)
      if (this.rpm > CAR.red) this.limit = 0.06
      this.limit = Math.max(0, (this.limit || 0) - dt)
    }
    // Four contact patches, in body coordinates (+x forward, +z right).
    // Integrate linear momentum in the world frame, and yaw about the CG.
    step(c, dt) {
      const {mass, a, b, track, wheel, h} = CAR
      const co=Math.cos(c.angle), si=Math.sin(c.angle)
      const f=co*c.vx+si*c.vz, lateral=co*c.vz-si*c.vx
      this.pedal += clamp(c.gas-this.pedal,-dt*13,dt*6)
      this.stop += clamp(c.brake-this.stop,-dt*15,dt*9)
      if(c.reverseReady && c.brake && !c.gas && f<.34) this.gear=-1
      if(this.gear<0 && (c.gas || f>.5)) {this.gear=1;this.stop=0}
      if(this.gear<0) this.pedal=0
      const backing=this.gear<0
      const gas=backing ? this.stop*.52*clamp((10+f)/3,0,1) : this.pedal
      const foot=backing ? this.pedal : this.stop
      this.engine(f,gas,dt)
      const grade=c.slope||0, weight=mass*G*Math.cos(grade)
      const normalF=clamp((weight*b-mass*this.ax*h)/L,weight*.24,weight*.78)
      const mu=(c.wetRoad ? .71:1.06)*(c.offroad ? .55:1)
      const direction=backing?-1:1
      const torqueAtTyre=torque(this.rpm)*this.ratio()*.88/wheel
      const power=this.limit || this.shift || c.hand ? 0 : torqueAtTyre*gas*direction
      const resistance=(.42*f*Math.abs(f)+weight*(c.offroad ? .072:.013)*clamp(f,-1,1))
      const engineDrag=gas<.035 && !this.shift ? clamp(f/3,-1,1)*(18+.007*this.rpm)*this.ratio()/wheel : 0
      let fx=-resistance-mass*G*Math.sin(grade), fz=0, moment=0
      this.front=this.rear=0
      this.abs=this.spinning=false
      this.locked=!!c.hand
      const assisted=c.easy || c.self
      const curb=Math.abs(f)
      for (const w of this.tyres) {
        const axle=w.front?normalF:weight-normalF
        // In a right turn the left tyres carry more load.
        const load=clamp(axle*.5-w.side*mass*this.ay*h/track*(w.front ? .53:.47),.055*weight,.46*weight)
        const grip=mu*load*clamp(1-.085*(load/(weight*.25)-1),.85,1.08)
        w.load=load
        const z=w.side*track*.5, x=w.front?a:-b
        const angle=w.angle=w.front ? Math.atan2(L*Math.sin(c.steer),L*Math.cos(c.steer)-z*Math.sin(c.steer)) : 0
        const cs=Math.cos(angle), sn=Math.sin(angle)
        const vx=f-z*c.spin, vz=lateral+x*c.spin
        const along=vx*cs+vz*sn, across=vz*cs-vx*sn
        const slip=Math.atan2(across,Math.max(2.3,Math.abs(along)))
        const locked=!w.front && c.hand
        const brake=(c.hand && curb<.5 ? 1 : foot)*mass*12*(w.front ? .325:.175)
        // A rear-biased AWD driveline. Traction control reserves grip for turning.
        const thrust=(power-engineDrag)*(w.front ? .17:.33)
        const limit=grip*(foot>.05 ? .93:(assisted ? .86:.94))*Math.sqrt(1-.65*clamp(Math.abs(slip)/.17,0,1)**2)
        const demand=thrust-brake*clamp(along/.32,-1,1)
        let long=clamp(demand,-limit,limit)
        const capacity=Math.sqrt(Math.max(0,grip*grip-long*long))
        let side=-capacity*tyre(slip,w.front?9.4:11.7)
        if(locked) {
          const inv=grip*.83/Math.max(.4,Math.hypot(along,across))
          long=-along*inv
          side=-across*inv
        }
        const spinning=!locked && gas>.5 && Math.abs(thrust)>limit && foot<.1
        this.spinning ||= spinning && curb<12
        this.abs ||= brake>limit && curb>2
        const wheelSlip=locked?1:clamp(Math.abs(slip)*3.8-.38,0,1)
        w.skid=Math.max(wheelSlip,spinning ? .21:0)*clamp(curb/5,0,1)
        if(w.front) this.front=Math.max(this.front,w.skid)
        else this.rear=Math.max(this.rear,w.skid)
        // Rolling distance includes the different inner and outer turning radii.
        w.omega=locked?0:along/wheel*(1+clamp(long/grip,-1,1)*(spinning ? .10:.023))
        w.rotation=(w.rotation+w.omega*dt)%(2*Math.PI)
        const X=cs*long-sn*side, Z=sn*long+cs*side
        fx+=X
        fz+=Z
        moment+=x*Z-z*X
      }
      // Stability control uses a bounded yaw moment. No lateral velocity reset.
      if(!c.hand && curb>3) {
        const desired=clamp(f*Math.tan(c.steer)/L,-mu*G/curb,mu*G/curb)
        const error=c.spin-desired
        const excess=Math.sign(error)*Math.max(0,Math.abs(error)-(assisted ? .01:.10))
        moment-=clamp(excess*(assisted?7800:4200),-1800,1800)
      }
      this.ax+=(fx/mass-this.ax)*(1-Math.exp(-dt*18))
      this.ay+=(fz/mass-this.ay)*(1-Math.exp(-dt*18))
      c.pull=this.ax
      c.spin+=moment/CAR.turn*dt
      c.vx+=(co*fx-si*fz)*dt/mass
      c.vz+=(si*fx+co*fz)*dt/mass
      c.angle=Math.atan2(Math.sin(c.angle+c.spin*dt),Math.cos(c.angle+c.spin*dt))
      if((gas<.03 || c.hand) && Math.hypot(c.vx,c.vz)<.14 && Math.abs(c.spin)<.12 &&
          (foot>.03 || c.hand || Math.abs(grade)<.018)) {
        c.vx=c.vz=c.spin=0
      }
    }
    steering(c,want,dt) {
      const v=c.speed, assisted=c.easy || c.self
      const grip=(c.wetRoad ? .71:1.06)*(c.offroad ? .62:1)
      const max= Math.min(.585, Math.atan(L*G*grip/(v*v+19))+.044/(1+v*v/580))
      const input=clamp(want,-1,1)
      const aim=max*(input*.69+.31*input**3)
      const rate=(Math.abs(aim)<Math.abs(c.steer)?4.3:3.05)/(1+v*.055)
      c.steer+=clamp((aim-c.steer)*(1-Math.exp(-dt*(assisted?14:19))),-rate*dt,rate*dt)
    }

    // The body on its springs: it dives, squats, leans, and settles again
    springs(dt, bump = 0) {
      const spring = (x, v, aim, k, d) => {
        v += ((aim - x) * k - v * d) * dt
        return [x + v * dt, v]
      }
      for (let left = Math.min(dt, 0.05); left > 1e-4; left -= 0.008) {
        const h = Math.min(left, 0.008)
        ;[this.roll, this.rollV] = spring(this.roll, this.rollV, clamp(-this.ay * 0.0062, -0.075, 0.075), 119, 16)
        ;[this.dive, this.diveV] = spring(this.dive, this.diveV, clamp(this.ax * 0.0042, -0.05, 0.036), 132, 17)
        ;[this.heave, this.heaveV] = spring(this.heave, this.heaveV, 0, 190, 18)
      }
      this.heaveV += bump
    }
  }
  Object.assign(M,{ Motion,CAR })
})(globalThis.Metropolis)
