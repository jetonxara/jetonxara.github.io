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
    wheel: 0.385,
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
    // One small step. Everything is seen from the car: f forwards, s to the right, r the turning speed to the right
    step(c, dt) {
      const { mass: m, a, b, h } = CAR
      const cx = Math.cos(c.angle),
        cz = Math.sin(c.angle)
      let f = c.vx * cx + c.vz * cz,
        s = -c.vx * cz + c.vz * cx,
        r = c.spin
      // A key is on or off, a foot is not
      this.pedal += clamp(c.gas - this.pedal, -dt * 7, dt * 4.5)
      this.stop += clamp(c.brake - this.stop, -dt * 9, dt * 5)
      if (c.brake && f < 0.5 && !c.gas) this.gear = -1
      else if (this.gear < 0 && (c.gas || f > 0.5)) this.gear = 1
      const reverse = this.gear < 0,
        gas = reverse ? this.stop * 0.6 : this.pedal,
        foot = reverse ? this.pedal : this.stop
      this.engine(f, gas, dt)
      const mu = (c.wetRoad ? 0.7 : 1.02) * (c.offroad ? 0.62 : 1)
      // Weight moves back when you accelerate and forward when you brake
      const Ff = Math.max(600, m * ((G * b) / L - (this.ax * h) / L)),
        Fr = Math.max(600, m * ((G * a) / L + (this.ax * h) / L))
      let slipR = 0,
        slipF = 0
      const quick = clamp((Math.abs(f) - 1.2) / 3, 0, 1)
      if (quick > 0) {
        slipF = Math.atan2(s + a * r, Math.abs(f)) - c.steer * Math.sign(f)
        slipR = Math.atan2(s - b * r, Math.abs(f))
      }
      // Engine and brakes at the wheels
      let drive = this.shift || this.limit ? 0 : ((torque(this.rpm) * gas * this.ratio()) / CAR.wheel) * (reverse ? -1 : 1)
      if (gas < 0.04 && Math.abs(f) > 1.5) drive = (-Math.sign(f) * (22 + this.rpm * 0.011) * this.ratio()) / CAR.wheel
      const dir = Math.abs(f) > 0.05 ? Math.sign(f) : 0
      let front = -dir * foot * 11.6 * m * 0.64,
        rear = drive - dir * foot * 11.6 * m * 0.36
      // The electronics: no locked wheels, and less engine when the back begins to slide
      const holdF = 0.94 * mu * Ff,
        used = clamp(Math.abs(slipR) / 0.2, 0, 1),
        holdR = mu * Fr * (gas > foot ? 0.93 * Math.sqrt(1 - 0.72 * used * used) : 0.9)
      this.abs = Math.abs(front) > holdF && Math.abs(f) > 2
      this.spinning = drive > holdR && gas > 0.5 && f < 14
      front = clamp(front, -holdF, holdF)
      rear = clamp(rear, -holdR, holdR)
      this.locked = !!c.hand
      if (c.hand) rear = -dir * mu * Fr * 0.72
      const left = (F, max) => Math.sqrt(Math.max(0.1, 1 - (F / max) ** 2))
      const sideF = -mu * Ff * tyre(slipF, 9.5) * left(front, mu * Ff) * quick,
        sideR = -mu * 1.09 * Fr * tyre(slipR, 12.5) * (c.hand ? 0.5 : left(rear, mu * Fr)) * quick
      const cs = Math.cos(c.steer),
        sn = Math.sin(c.steer)
      const drag = 0.46 * f * Math.abs(f) + dir * m * G * (c.offroad ? 0.07 : 0.013) * Math.min(1, Math.abs(f)) + m * G * Math.sin(c.tilt || 0) * 0.9
      const ax = (front * cs - sideF * sn + rear - drag) / m,
        ay = (sideF * cs + front * sn + sideR) / m
      const before = f
      f += ax * dt
      s += ay * dt
      r += ((a * (sideF * cs + front * sn) - b * sideR) / CAR.turn) * dt
      // Brakes and friction stop the car, they do not push it back
      if (before * f < 0 && gas < 0.05) f = 0
      if (!gas && Math.abs(f) < 0.15) f *= 0.8
      // Walking speed: the wheels roll where they point
      if (quick < 1) {
        r += ((f * Math.tan(c.steer)) / L - r) * (1 - quick) * Math.min(1, dt * 30)
        s += (r * b - s) * (1 - quick) * Math.min(1, dt * 30)
      }
      this.ax += (ax - this.ax) * Math.min(1, dt * 18)
      this.ay += (ay - this.ay) * Math.min(1, dt * 18)
      const fast = Math.min(1, Math.abs(f) / 5 + Math.abs(s) / 3)
      this.rear = Math.max(clamp((Math.abs(slipR) - 0.13) / 0.25, 0, 1) * quick, c.hand && Math.abs(f) > 3 ? 0.8 : 0, this.spinning ? 0.6 : 0) * Math.max(fast, this.spinning ? 1 : 0)
      this.front = Math.max(clamp((Math.abs(slipF) - 0.17) / 0.3, 0, 1) * quick, this.abs ? 0.3 : 0) * fast
      c.spin = r
      c.angle = Math.atan2(Math.sin(c.angle + r * dt), Math.cos(c.angle + r * dt))
      c.vx = cx * f - cz * s
      c.vz = cz * f + cx * s
    }
    // The body on its springs: it dives, squats, leans, and settles again
    springs(dt, bump = 0) {
      const spring = (x, v, aim, k, d) => {
        v += ((aim - x) * k - v * d) * dt
        return [x + v * dt, v]
      }
      for (let left = Math.min(dt, 0.05); left > 1e-4; left -= 0.008) {
        const h = Math.min(left, 0.008)
        ;[this.roll, this.rollV] = spring(this.roll, this.rollV, clamp(this.ay * 0.0062, -0.075, 0.075), 95, 9)
        ;[this.dive, this.diveV] = spring(this.dive, this.diveV, clamp(this.ax * 0.0042, -0.05, 0.036), 110, 10)
        ;[this.heave, this.heaveV] = spring(this.heave, this.heaveV, 0, 190, 11)
      }
      this.heaveV += bump
    }
    // The steering a person can do with keys: quick, but never far past what the tyres can hold
    steering(c, want, dt) {
      const v = Math.max(0, c.speed),
        mu = c.wetRoad ? 0.7 : 1.02,
        hold = v < 3 ? 0.6 : Math.min(0.6, Math.atan((L * mu * G) / (v * v)) + 0.075)
      let aim = clamp(want, -1, 1) * hold
      // The wheel turns itself into a slide, as in a real car when you let it go
      if (v > 6 && c.forward > 0) {
        const s = -c.vx * Math.sin(c.angle) + c.vz * Math.cos(c.angle),
          drift = Math.atan2(s, c.forward)
        if (Math.abs(drift) > 0.05) aim += drift * 0.75
      }
      aim = clamp(aim, -0.6, 0.6)
      const rate = dt * (want ? 2.1 : 3) * (v > 20 ? 0.75 : 1)
      c.steer += clamp(aim - c.steer, -rate, rate)
    }
  }
  Object.assign(M, { Motion, CAR })
})(globalThis.Metropolis)
