// Drive through the city yourself: steering, grip, walls and houses, traffic that brakes for you, directions, and a
// car that can also drive itself
;(function (M, T) {
  'use strict'
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
    turnTo = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    BASE = 2.8, // metres between the axles
    CELL = 32

  // What the car can hit, and what it can stand on
  class Ground {
    constructor(view) {
      const { data, graph } = view
      this.graph = graph
      const cells = (this.cells = new Map())
      const put = (kind, item, x0, z0, x1, z1) => {
        for (let x = Math.floor(Math.min(x0, x1) / CELL); x <= Math.floor(Math.max(x0, x1) / CELL); x++)
          for (let z = Math.floor(Math.min(z0, z1) / CELL); z <= Math.floor(Math.max(z0, z1) / CELL); z++) {
            const k = x * 4096 + z
            let c = cells.get(k)
            if (!c) cells.set(k, (c = { house: [], wall: [], water: [], river: [] }))
            c[kind].push(item)
          }
      }
      const bounds = (p) => {
        let b = [1e9, 1e9, -1e9, -1e9]
        for (let i = 0; i < p.length; i += 2) b = [Math.min(b[0], p[i]), Math.min(b[1], p[i + 1]), Math.max(b[2], p[i]), Math.max(b[3], p[i + 1])]
        return b
      }
      for (const [, , p] of data.buildings) {
        const b = bounds(p)
        put('house', p, b[0] - 2, b[1] - 2, b[2] + 2, b[3] + 2)
      }
      for (const [a, b, ya, yb] of graph.walls) put('wall', [a[0], a[2], b[0], b[2], ya, yb], a[0], a[2], b[0], b[2])
      for (const [kind, p] of data.ground) {
        if (kind === 'water') put('water', p, ...bounds(p))
        if (kind === 'river') for (let i = 2; i < p.length; i += 2) put('river', p.slice(i - 2, i + 2), p[i - 2] - 9, p[i - 1] - 9, p[i] + 9, p[i + 1] + 9)
      }
    }
    at(x, z) {
      return this.cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL))
    }
    inside(p, x, z) {
      let hit = false
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
        if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit
      return hit
    }
    // Some streets lead through a house, and some drawn lanes touch one because the real width is unknown.
    // On the road itself a house does not stop the car
    lane(x, z, y) {
      return this.graph.over(x, z, 0, true).some((o) => Math.abs(o.h - y) < 1.5 && Math.abs(o.side) < o.e.road.width / 2 - 0.2)
    }
    wet(x, z) {
      const c = this.at(x, z)
      if (!c) return false
      return c.water.some((p) => this.inside(p, x, z)) || c.river.some(([a, b, u, v]) => near(a, b, u, v, x, z)[0] < 8.4)
    }
    // The surface under a point, for someone who is now at height y. Null: there is nothing to stand on
    height(x, z, y) {
      let best = null,
        hole = false,
        flat = false, score = Infinity
      for (const o of this.graph.over(x, z, 0, true)) {
        if (!o.e.high) {
          flat = true
          continue
        }
        if (o.h < -0.5) hole = true
        const distance=Math.abs(o.h-y)
        const cost=distance + .36*Math.abs(o.side)
        if (distance < 1.3 && cost < score) { best=o.h; score=cost }
      }
      if (best !== null && Math.abs(best - y) < 0.8) return best
      if (Math.abs(y) < 1.3 && (flat || (!hole && !this.wet(x, z)))) return 0
      return best
    }
    // Push a round body out of houses and low walls. Gives the direction of the push
    push(x, z, y, r) {
      const c = this.at(x, z)
      if (!c) return null
      if (y > -2 && y < 2.5)
        for (const p of c.house) {
          let best = [1e9]
          for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
            const n = near(p[j], p[j + 1], p[i], p[i + 1], x, z)
            if (n[0] < best[0]) best = n
          }
          const inside = this.inside(p, x, z)
          if ((best[0] > r && !inside) || this.lane(x, z, y)) continue
          const s = inside ? -1 : 1,
            l = best[0] || 1
          return { x: (s * (x - best[1])) / l, z: (s * (z - best[2])) / l, by: r - s * best[0] }
        }
      for (const [a, b, u, v, ya, yb] of c.wall) {
        const n = near(a, b, u, v, x, z)
        if (n[0] > r || Math.abs(ya + (yb - ya) * n[3] - y) > 1.4) continue
        const l = n[0] || 1
        return { x: (x - n[1]) / l, z: (z - n[2]) / l, by: r - n[0] }
      }
      return null
    }
  }
  // Distance to a line, the nearest point on it, and how far along
  function near(a, b, u, v, x, z) {
    const dx = u - a,
      dz = v - b,
      t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1), 0, 1),
      px = a + dx * t,
      pz = b + dz * t
    return [Math.hypot(x - px, z - pz), px, pz, t]
  }

  class Sound {
    start() {
      if (this.ctx) return this.ctx.resume()
      const C = window.AudioContext || window.webkitAudioContext
      if (!C || this.off) return
      const x = (this.ctx = new C()),
        out = (this.out = x.createGain())
      out.gain.value = 0
      out.connect(x.destination)
      this.low = x.createBiquadFilter()
      this.low.type = 'lowpass'
      this.low.connect(out)
      this.tones = [1, 0.5, 2.01].map((k, i) => {
        const o = x.createOscillator(),
          g = x.createGain()
        o.type = i === 1 ? 'triangle' : 'sawtooth'
        g.gain.value = [0.16, 0.34, 0.06][i]
        o.connect(g).connect(this.low)
        o.start()
        return [o, k]
      })
      const noise = x.createBuffer(1, x.sampleRate * 2, x.sampleRate),
        d = noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      const src = x.createBufferSource()
      src.buffer = noise
      src.loop = true
      this.air = x.createGain()
      this.air.gain.value = 0
      const band = x.createBiquadFilter()
      band.type = 'bandpass'
      band.frequency.value = 520
      band.Q.value = 0.5
      src.connect(band).connect(this.air).connect(out)
      // Tyres that slide
      this.cry = x.createBiquadFilter()
      this.cry.type = 'bandpass'
      this.cry.Q.value = 9
      this.squeal = x.createGain()
      this.squeal.gain.value = 0
      src.connect(this.cry).connect(this.squeal).connect(x.destination)
      src.start()
    }
    set(speed, gas, slide, on, m) {
      if (!this.ctx) return
      const t = this.ctx.currentTime,
        rpm = m.rpm / M.CAR.red,
        load = m.shift || m.limit ? 0 : gas
      // Six cylinders fire three times per turn
      for (const [o, k] of this.tones) o.frequency.setTargetAtTime((m.rpm / 60) * 1.5 * k, t, 0.025)
      this.low.frequency.setTargetAtTime(260 + rpm * 1500 + load * 1300, t, 0.05)
      this.air.gain.setTargetAtTime(Math.min(0.5, speed * 0.007), t, 0.1)
      this.squeal.gain.setTargetAtTime(this.wet ? slide * 0.05 : Math.max(0, slide - 0.15) * 0.34, t, 0.05)
      this.cry.frequency.setTargetAtTime(760 + slide * 320 + speed * 6, t, 0.08)
      this.out.gain.setTargetAtTime(on ? 0.1 + load * 0.1 + rpm * 0.05 : 0, t, 0.06)
    }
    // A horn from another car, short and further away
    honkFrom() {
      if (!this.ctx) return
      const t = this.ctx.currentTime,
        g = this.ctx.createGain(),
        base = 300 + Math.random() * 130
      g.gain.value = 0
      for (const [s, l] of [[0, 0.16], [0.26, 0.34]]) (g.gain.setTargetAtTime(0.035, t + s, 0.01), g.gain.setTargetAtTime(0, t + s + l, 0.02))
      g.connect(this.ctx.destination)
      for (const k of [1, 1.26]) {
        const o = this.ctx.createOscillator()
        o.type = 'square'
        o.frequency.value = base * k
        o.connect(g)
        o.start(t)
        o.stop(t + 0.8)
      }
    }
    horn(on) {
      if (!this.ctx) return
      if (on && !this.honk) {
        this.honk = [415, 523].map((f) => {
          const o = this.ctx.createOscillator(),
            g = this.ctx.createGain()
          o.type = 'square'
          o.frequency.value = f
          g.gain.value = 0.05
          o.connect(g).connect(this.ctx.destination)
          o.start()
          return o
        })
      } else if (!on && this.honk) {
        this.honk.forEach((o) => o.stop())
        this.honk = null
      }
    }
  }

  const walkTime = M.walkTime

  class Drive {
    constructor(view, hud) {
      this.view = view
      this.hud = hud
      this.on = false
      this.keys = new Set()
      this.touch = { steer: 0, gas: 0, brake: 0 }
      this.sound = new Sound()
      this.loud = true
      this.look = 0
      this.motion = new M.Motion()
      this.easy = this.saved() === 'assisted'
      view.eye = new T.PerspectiveCamera(62, 1, 0.4, 3200)
      view.onResize = () => {
        view.eye.aspect = view.w / view.h
        view.eye.fov = view.w < view.h ? 74 : 60
        view.eye.updateProjectionMatrix()
      }
      view.onResize()
    }
    // Easy or realistic: the choice stays for the next visit where the browser allows it
    saved(v) {
      try {
        if (v) localStorage.setItem('metropolis-driving', v)
        return localStorage.getItem('metropolis-driving')
      } catch {
        return null
      }
    }
    mode() {
      this.easy = !this.easy
      this.saved(this.easy ? 'assisted' : 'real')
      this.say(this.easy ? 'Extra stability assistance' : 'Realistic driving: brake before the corner')
    }
    start(sim) {
      const { view } = this
      this.world ||= new M.World(view)
      this.ground ||= new Ground(view)
      view.street.solid = this.ground
      const g = view.graph,
        { x, z } = view.target
      // Begin in a lane of the nearest proper street
      const middle = g.nearest(0, 0)
      const e = g.edges
        .filter((a) => a.length >= 14 && a.road.rank <= 4 && !a.high && !sim.closed.has(a.road.index))
        .map((a) => [Math.hypot((a.from.x + a.to.x) / 2 - x, (a.from.z + a.to.z) / 2 - z) + a.road.rank * 12, a])
        .sort((a, b) => a[0] - b[0])
        .slice(0, 40)
        // not on a road that leaves the map
        .find(([, a], i, all) => i === all.length - 1 || g.route(a.to, middle, sim.closed))[1]
      this.place(e, e.length / 2)
      this.on = true
      this.themed = undefined
      this.camera = 'chase'
      this.self = false
      this.goal = this.route = null
      this.message = ''
      this.sim = sim
      this.crashes = 0
      this.world.wet = sim.weather < 1 ? (sim.weather < 0.6 ? 1 : 0.7) : 0
      this.world.show(true)
      view.street.furnish(this.x, this.z, 300, 400)
      this.world.fronts.x = undefined
      this.cam = null
      this.pace = 14
      this.frames = 0
      this.before = 0
      // Begin light and add sharpness when there is time for it
      this.ratio(Math.min(devicePixelRatio, 1))
      if (this.loud)
        try {
          this.sound.start()
        } catch {
          this.sound.off = true
        }
    }
    place(e, d, lane = e.lanes - 1) {
      const side = (e.offset + lane + 0.5) * e.road.laneWidth
      this.x = e.from.x + e.dx * d - e.dz * side
      this.z = e.from.z + e.dz * d + e.dx * side
      this.y = this.level = M.height(e, d)
      this.angle = Math.atan2(e.dz, e.dx)
      this.vx = this.vz = this.steer = this.tilt = this.lean = this.spin = 0
      this.edge = e
      this.gas = this.brake = this.hand = 0
      this.motion.reset()
      this.reverseTime = this.slope = this.jam = this.steerInput = 0
      this.reverseReady = true
      this.world.mine.clear()
    }
    stop() {
      this.on = false
      this.keys.clear()
      Object.assign(this.touch,{gas:0,brake:0,steer:0})
      this.sim.guest = null
      this.sound.set(0, 0, 0, false, this.motion)
      this.sound.horn(false)
      this.world.show(false)
      const v = this.view
      v.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6) * (v.sharp || 1))
      v.renderer.setSize(v.w, v.h, false)
    }
    ratio(k) {
      const { view } = this,
        next = clamp(k, 0.55, Math.min(devicePixelRatio, 1.6))
      if (Math.abs(next - view.renderer.getPixelRatio()) < 0.03) return
      view.renderer.setPixelRatio(next)
      view.renderer.setSize(view.w, view.h, false)
    }
    get speed() {
      return Math.hypot(this.vx, this.vz)
    }
    get forward() {
      return this.vx * Math.cos(this.angle) + this.vz * Math.sin(this.angle)
    }
    // --- The person at the wheel ---
    input(dt) {
      const k = (...n) => (n.some((c) => this.keys.has(c)) ? 1 : 0)
      let steer = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + this.touch.steer,
        gas = Math.max(k('KeyW', 'ArrowUp'), this.touch.gas),
        brake = Math.max(k('KeyS', 'ArrowDown'), this.touch.brake)
      const hand = k('Space')
      // Some windows do not allow game controllers and answer with an error
      let pad = null
      if (!this.noPad)
        try {
          pad = navigator.getGamepads?.()?.[0]
        } catch {
          this.noPad = true
        }
      if (pad) {
        const axis = pad.axes[0] || 0
        steer += Math.sign(axis)*Math.pow(Math.max(0,(Math.abs(axis)-.1)/.9),1.45)
        gas = Math.max(gas, pad.buttons[7]?.value || 0)
        brake = Math.max(brake, pad.buttons[6]?.value || 0)
      }
      if (this.self && (steer || gas || brake || hand)) {
        this.self = false
        this.say('You are driving again')
      }
      if (this.self) {
        this.reverseTime = 0
        this.reverseReady = false
        return this.pilot(dt)
      }
      // Brake to a complete stop before engaging reverse. Forward input
      // also brakes first when backing up. Use the same rule in both modes.
      if (!brake || gas || this.forward > .32) this.reverseTime = 0
      else this.reverseTime += dt
      this.reverseReady = this.reverseTime > .4 || (this.forward < -.25 && !gas)
      if (this.forward < -.25 && gas) this.reverseReady = false
      const input=clamp(steer,-1,1)
      const returning=!input || input*this.steerInput<0
      this.steerInput += (input-this.steerInput)*(1-Math.exp(-dt*(returning?18:10)))
      steer=this.steerInput
      this.motion.steering(this,steer,dt)
      this.gas = gas
      this.brake = brake
      this.hand = hand
    }
    // --- The car drives itself: it keeps to its lane, the speed limit, the lights and the car in front ---
    pilot(dt) {
      if (!this.route || this.route.length - this.leg < 2) this.wander()
      // Nowhere to go from here, for example at the end of the map
      if (!this.route) {
        this.self = false
        return this.say('No road to follow from here')
      }
      const r = this.route
      this.hand = 0
      const v = Math.max(0, this.forward),
        look = this.along(3.6 + v * 0.52)
      let aim = turnTo(Math.atan2(look.z - this.z, look.x - this.x) - this.angle)
      const far = Math.hypot(look.z - this.z, look.x - this.x)
      // The next point lies behind the car, as in a U-turn: full lock until it is in front again
      const want = Math.abs(aim) > 1.35 ? Math.sign(aim) * 0.6 : clamp(Math.atan2(2 * BASE * Math.sin(aim), far), -0.6, 0.6)
      this.steer += clamp(want - this.steer, -dt * 2.4, dt * 2.4)
      // How far is it free ahead?
      let gap = Infinity,
        cap = this.edge.road.speed * this.sim.weather
      const others = this.close || []
      for (let s = 2; s < 55 && gap === Infinity; s += 1.6) {
        const p = this.along(s)
        const soon = s / Math.max(v, 3.2)
        for (const o of others) {
          // Someone who is about to cross my way counts as well, unless we have both been waiting for a while
          const cross = Math.abs(Math.sin(o.angle - this.angle)) > 0.42 && o.c.v > 0.8 && soon < 3 && !(this.wait > 9)
          if (cross && Math.abs(o.y - this.y) < 2.5) {
            const x = o.x + Math.cos(o.angle) * o.c.v * soon,
              z = o.z + Math.sin(o.angle) * o.c.v * soon
            if (Math.hypot(x - p.x, z - p.z) < (o.c.kind === 'bus' ? 4.6 : 3.3)) gap = Math.min(gap, s - 5.5)
          }
          if (Math.abs(o.y - this.y) < 2.5 && Math.hypot(o.x - p.x, o.z - p.z) < (o.c.kind === 'bus' ? 3.4 : 1.9)) gap = Math.min(gap, s - (o.c.kind === 'bus' ? 3 : 1.5) - 4.2)
        }
        if (p.stop) gap = Math.min(gap, s - 3.6)
      }
      // And whatever is right in front of the bumper, also when the lane bends away from it
      if (v > 0.4)
        for (const o of others) {
          const dx = o.x - this.x,
            dz = o.z - this.z,
            on = dx * Math.cos(this.angle) + dz * Math.sin(this.angle),
            off = Math.abs(dz * Math.cos(this.angle) - dx * Math.sin(this.angle))
          if (Math.abs(o.y - this.y) < 2.5 && on > 1.5 && on < 4.6 + v * 0.7 && off < (Math.abs(Math.sin(o.angle - this.angle)) > 0.5 ? 2.9 : 1.75)) gap = Math.min(gap, Math.max(0, on - 4.6))
        }
      let e = r[this.leg],
        ahead = e.length - this.done
      for (let i = this.leg + 1; i < r.length && ahead < 70; i++) {
        const t = r[i],
          dot = e.dx * t.dx + e.dz * t.dz,
          max = Math.min(t.road.speed * this.sim.weather, dot < -0.3 ? 2.4 : dot < 0.3 ? 3.4 : dot < 0.7 ? 4.8 : dot < 0.9 ? 8 : Infinity)
        cap = Math.min(cap, Math.sqrt(max * max + 4.4 * Math.max(0, ahead - 3)))
        ahead += t.length
        e = t
      }
      cap = Math.min(cap, Math.sqrt(4.6 * Math.max(0, gap)), 1.5 + 9 / (0.12 + Math.abs(this.steer) * 1.8))
      const need = (cap - v) * 1.4
      this.gas = clamp(need / 3.4, 0, 1)
      this.brake = clamp(-need / 6, 0, 1)
      if (cap < 0.4) this.brake = 0.7
      // Stuck behind something that does not move: take another way
      this.wait = v < 0.3 && gap < 6 && !this.red ? (this.wait || 0) + dt : v > 2 ? 0 : this.wait || 0
    }
    // The point so many metres further along the route, in the lane
    along(s) {
      const r = this.route
      let i = this.leg,
        d = this.done + s,
        stop = false
      this.red = false
      while (d > r[i].length && i < r.length - 1) {
        const e = r[i]
        if (e.signal && this.sim.light(e.to) !== e.axis) stop = this.red = true
        d -= e.length
        i++
      }
      // Prepare for a left turn before the final short link. Sample the
      // same continuous curve used by traffic for steering and obstacle checks.
      let lane=r[i].lanes-1
      for(let j=i,dist=r[i].length-d; j+1<r.length && dist<36; j++){
        const a=r[j], b=r[j+1], cross=a.dx*b.dz-a.dz*b.dx
        if(Math.abs(cross)>.4) {
          if(cross<0)lane*=clamp((dist-10)/26,0,1)
          break
        }
        dist+=b.length
      }
      const [x,z]=M.lanePose({path:r,k:i,e:r[i],lane},d,1)
      return {x,z,stop}
    }
    wander() {
      const g = this.view.graph
      for (let i = 0; i < 20; i++) {
        const n = g.pool[Math.floor(Math.random() * g.pool.length)],
          d = Math.hypot(n.x - this.x, n.z - this.z)
        if (d < 500 || d > 3500) continue
        if (this.plan(n)) return
      }
    }
    plan(node) {
      // Turning around on the spot is the last choice
      const now = this.edge
      const way = this.view.graph.route(now.to, node, this.sim.closed, (e) => (e.from === now.to && e.to === now.from ? 60 : 1))
      if (!way?.length) return false
      this.route = [this.edge, ...way]
      this.leg = 0
      this.done = clamp((this.x - this.edge.from.x) * this.edge.dx + (this.z - this.edge.from.z) * this.edge.dz, 0, this.edge.length)
      this.lost = 0
      return true
    }
    go(name, x, z) {
      // The nearest node on a proper street, not in a driveway
      let node,
        best = 1e9
      for (const n of this.view.graph.pool) {
        const d = Math.hypot(n.x - x, n.z - z)
        if (d < best) ((best = d), (node = n))
      }
      this.goal = { name, node, x: node.x, z: node.z }
      if (!this.plan(node)) {
        this.goal = null
        this.say('No way to get there from here')
      } else this.say('Follow the blue line to ' + name)
    }
    cancel() {
      this.goal = this.route = null
    }
    say(text, time = 3.2) {
      this.message = text
      this.until = performance.now() + time * 1000
    }
    // Which street is this? Keep the one before when several are possible
    locate() {
      const cx = Math.cos(this.angle),
        cz = Math.sin(this.angle)
      let best = -1e9,
        hit
      for (const o of this.view.graph.over(this.x, this.z, 0.5, true)) {
        if (Math.abs(o.h - this.level) > 1.6) continue
        for (const e of o.e.road.oneway ? [o.e] : [o.e, o.e.road.edges[o.e.road.edges.indexOf(o.e) + 1]]) {
          if (!e) continue
          const fit = (e.dx * cx + e.dz * cz) * 3 - Math.abs(o.side) * 0.22 + (e === this.edge ? 0.8 : 0) + (this.route?.[this.leg] === e || this.route?.[this.leg + 1] === e ? 1.4 : 0)
          if (fit > best) ((best = fit), (hit = e))
        }
      }
      this.offroad = !hit || !this.view.graph.over(this.x,this.z,.4,true).some(o => Math.abs(o.h-this.level)<1.5 && Math.abs(o.side)<o.e.road.width/2+.35)
      if (!hit || hit === this.edge) return
      const old = this.edge
      this.edge = hit
      if (old.signal && old.to === hit.from && this.sim.light(old.to) !== old.axis && this.speed > 3) this.say('That light was red')
    }
    follow() {
      const r = this.route
      if (!r) return
      // Move along the route as the car moves
      let best = 1e9,
        at = -1,
        d = 0
      for (let i = this.leg; i < Math.min(r.length, this.leg + 7); i++) {
        const e = r[i],
          n = near(e.from.x, e.from.z, e.to.x, e.to.z, this.x, this.z)
        const w = n[0] + (i - this.leg) * 0.5
        if (w < best) ((best = w), (at = i), (d = n[3] * e.length))
      }
      // Past the end of this piece: go on to the next one, also when the road bends back
      if (d > r[at].length - 0.6 && at < r.length - 1) {
        at++
        d = 0
      }
      this.leg = at
      this.done = d
      this.lost = best > 16 ? this.lost + 1 : 0
      if (this.goal && (Math.hypot(this.goal.x - this.x, this.goal.z - this.z) < 16 || (this.leg === r.length - 1 && r[this.leg].length - this.done < 9 && best < 12))) {
        this.say('You have arrived at ' + this.goal.name, 5)
        this.goal = this.route = null
        this.self = false
      } else if (this.lost > 40 || this.wait > 14) {
        const stuck = this.wait > 14
        this.wait = this.lost = 0
        if (this.goal) this.plan(this.goal.node)
        else this.route = null
        if (stuck && this.route) this.rescue()
      }
    }
    // Back into the lane, for a car that got stuck somewhere
    rescue(say = true) {
      let best = 1e9,
        e,
        d
      for (const a of this.route ? this.route.slice(this.leg, this.leg + 3) : this.view.graph.edges) {
        if (!this.route && (a.road.rank > 5 || Math.abs(a.from.x - this.x) > 250 || Math.abs(a.from.z - this.z) > 250)) continue
        const n = near(a.from.x, a.from.z, a.to.x, a.to.z, this.x, this.z)
        const w = n[0] + (a.dx * Math.cos(this.angle) + a.dz * Math.sin(this.angle) < 0 ? 6 : 0)
        if (w < best) ((best = w), (e = a), (d = n[3] * a.length))
      }
      if (!e) return
      const { gas, brake } = this
      // Not into another car
      for (let k = 0; k < 6 && (this.close || []).some((o) => Math.hypot(o.x - (e.from.x + e.dx * d), o.z - (e.from.z + e.dz * d)) < 7); k++) d = Math.max(0, d - 8)
      this.place(e, clamp(d, Math.min(3, e.length / 2), e.length))
      Object.assign(this, { gas, brake })
      this.cam = null
      if (this.route) this.follow()
      if (say) this.say('Back on the road')
    }
    // --- Movement ---
    move(dt) {
      this.wetRoad=this.sim.weather<1
      const ticks=Math.max(1,Math.ceil(dt*300))
      for(let i=0;i<ticks;i++) this.motion.step(this,dt/ticks)
      this.slide=Math.max(this.motion.rear,this.motion.front)
      let x = this.x + this.vx * dt,
        z = this.z + this.vz * dt
      const ax = Math.cos(this.angle),
        az = Math.sin(this.angle)
      // Houses and low walls: slide along them
      for (const k of [1.35, -1.35]) {
        const p = this.ground.push(x + ax * k, z + az * k, this.level, 0.96)
        if (!p) continue
        x += p.x * p.by
        z += p.z * p.by
        const into = this.vx * p.x + this.vz * p.z
        if (into < 0) {
          this.vx -= p.x * into * 1.25
          this.vz -= p.z * into * 1.25
          this.spin += clamp((p.z * ax - p.x * az) * k * -into * 0.16, -1.6, 1.6)
          this.hit(-into, 'house')
        }
      }
      // The surface below. Without one there is a drop or a wall, so the car stays where it is
      const a = this.ground.height(x + ax * 1.3, z + az * 1.3, this.level),
        b = this.ground.height(x - ax * 1.3, z - az * 1.3, this.level),
        m = this.ground.height(x, z, this.level)
      // Already half over the edge, for example at a river bank: then every way out is fine
      const bad = (a === null) + (b === null),
        free = m !== null && bad && bad <= (this.ground.height(this.x + ax * 1.3, this.z + az * 1.3, this.level) === null) + (this.ground.height(this.x - ax * 1.3, this.z - az * 1.3, this.level) === null)
      if ((bad || m === null) && !free) {
        this.hit(this.speed * 0.6, 'edge')
        // Slide along the street instead of stopping dead
        const e = this.edge,
          v = (this.vx * e.dx + this.vz * e.dz) * 0.86
        this.vx = e.dx * v
        this.vz = e.dz * v
        const nx = this.x + this.vx * dt,
          nz = this.z + this.vz * dt
        this.angle += turnTo(Math.atan2(e.dz * Math.sign(v || 1), e.dx * Math.sign(v || 1)) - this.angle) * Math.min(1, dt * 3) * (this.forward < 0 ? 0 : 1)
        const h = this.ground.height(nx, nz, this.level)
        if (h !== null) ((this.x = nx), (this.z = nz), (this.level = h))
      } else {
        this.x = x
        this.z = z
        this.level = m
        this.slope = bad ? 0 : Math.atan2(a - b, 2.6)
      }
      const B = this.view.data.bounds
      // Limit only the outward velocity. Leave room to steer back into town.
      for (const [coord, vel, bound] of [['x','vx',B[0]], ['z','vz',B[1]]]) {
        const left=bound-24-Math.abs(this[coord])
        if (left>120) continue
        const sign=Math.sign(this[coord])
        if (this[vel]*sign>0) {
          this[vel]=sign*Math.min(Math.abs(this[vel]),Math.sqrt(10*Math.max(0,left)))
          if (left<75 && !(performance.now()<this.until)) this.say('Turn back towards the city',2)
        }
        if (left<0) this[coord]=sign*(bound-24)
      }
      this.y=this.level
      this.tilt += ((this.slope || 0) - this.tilt) * (1-Math.exp(-dt*23))
      // Other cars
      for (const o of this.close || []) {
        if (Math.abs(o.y - this.y) > 2) continue
        const long = o.c.kind === 'bus' ? 4 : 1.3
        for (const i of [-1, 0, 1])
          for (const k of [-1.35, 1.35]) {
            const dx = this.x + ax * k - (o.x + Math.cos(o.angle) * i * long),
              dz = this.z + az * k - (o.z + Math.sin(o.angle) * i * long),
              d = Math.hypot(dx, dz)
            if (d > 1.86 || !d) continue
            const other = o.c.v || 0
            const into = ((this.vx-other*Math.cos(o.angle))*dx + (this.vz-other*Math.sin(o.angle))*dz) / d
            this.x += (dx / d) * (1.86 - d)
            this.z += (dz / d) * (1.86 - d)
            if (into < 0) {
              this.vx -= (dx / d) * into * 1.15
              this.vz -= (dz / d) * into * 1.15
              this.hit(-into, o)
            }
            if (this.speed > 1 || into < -0.5) o.c.shock = this.sim.t + 3
          }
      }
    }
    hit(v, what) {
      if (v < 2.5 || performance.now() - (this.last || 0) < 900) return
      this.last = performance.now()
      this.crashes++
      this.onHit?.(what)
      this.shake = Math.min(1, v / 14)
      try {
        navigator.vibrate?.(60)
      } catch {}
    }
    // --- One picture ---
    frame(now, dt, alpha, running, hidden = false) {
      const { view, world, sim } = this
      dt = Math.min(dt, .1)
      // Cars around the person
      const near = (this.close = []),
        drawn = []
      for (const c of sim.cars) {
        if (c.blocked || c.parked) continue
        const e = c.e,
          far = Math.max(Math.abs(e.from.x + e.dx * c.d - this.x), Math.abs(e.from.z + e.dz * c.d - this.z))
        if (far > 420) continue
        const [x, z, angle, y] = sim.position(c, alpha)
        c.slow = c.v < (c.was ?? c.v) - 0.25
        if (Math.floor(sim.t) !== c.tick) ((c.tick = Math.floor(sim.t)), (c.was = c.v))
        const o = { c, x, z, y: y+(e.high ? .14:0), angle }
        drawn.push(o)
        if (far < 62) near.push(o)
      }
      // Cars that stand at the kerb
      for (const p of view.street.parked) {
        const far = Math.max(Math.abs(p.x - this.x), Math.abs(p.z - this.z))
        if (far > 170) continue
        const o = { c: p.c, x: p.x, z: p.z, y: 0, angle: p.angle }
        drawn.push(o)
        if (far < 14) near.push(o)
      }
      if (running) {
        const steps=Math.max(1,Math.ceil(dt*100))
        for (let i=0; i<steps && dt>0; i++) {
          if (!this.self || !i) this.input(this.self?dt:dt/steps)
          this.move(dt/steps)
        }
        this.locate()
        this.follow()
        // Full gas and nothing happens
        this.jam = this.self && this.gas > 0.3 && this.speed < 0.6 ? (this.jam || 0) + dt : 0
        if (this.jam > (this.self ? 3 : 2.5)) {
          this.jam = 0
          this.rescue()
        }
      }
      sim.guest = { x: this.x, z: this.z, y: this.level, v: this.speed }
      if (this.frames % 2) view.street.furnish(this.x, this.z, 300, 2)
      if (Math.floor(now / 1000) !== this.sec) {
        this.sec = Math.floor(now / 1000)
        world.wet = sim.weather < 1 ? (sim.weather < 0.6 ? 1 : 0.7) : 0
        world.light()
      }
      const cx = Math.cos(this.angle),
        cz = Math.sin(this.angle)
      // The car on its springs, with small bumps from the road
      const v = this.speed,
        rough = this.offroad ? 0.016 : 0.0003
      this.motion.springs(running ? dt : 0, running && v > 1 ? Math.sin(this.x*1.32+this.z*.81)*rough*Math.min(8,v)*dt*25 : 0)
      const braking = world.mine.pose(this, running ? dt : 0, now)
      M.air.beams.value = view.night || this.level < -3 ? 1 : 0
      M.air.beamAt.value.set(this.x + cx * 1.9, this.y + 0.6, this.z + cz * 1.9)
      M.air.beamDir.value.set(cx * Math.cos(this.tilt), Math.sin(this.tilt) - 0.012, cz * Math.cos(this.tilt)).normalize()
      this.eye(now, dt, cx, cz)
      // Everything that moves
      world.begin(running ? dt : 0)
      world.shadow(this.x - cx * 0.1, this.y+(this.roadLift||0)-.146, this.z - cz * 0.1, this.angle, 5.7, 3.2, this.slope||0)
      for (const o of drawn) {
        const e = o.c.e || this.edge
        world.car(o.c, o.x, o.y, o.z, o.angle, !o.c.idle && e.high ? Math.atan2(e.to.y - e.from.y, e.length) : 0, !o.c.idle && now % 760 < 400 ? M.blinker(o.c) : 0, Math.hypot(o.x - view.eye.position.x, o.z - view.eye.position.z))
      }
      if (view.night) {
        for (const [a, b] of view.street.posts) world.shine(a, 5.8, b, 1, 0.74, 0.4, 5.2)
        if (braking) for (const s of [-1, 1]) world.shine(this.x - cx * 1.7 - cz * s * 0.6, this.y + 1.1, this.z - cz * 1.7 + cx * s * 0.6, 0.9, 0.05, 0.03, 1.7)
      }
      for (const [a, b, e] of view.street.signs) {
        const p = sim.signal(e.to.junction),
          c = p.phase !== e.axis || p.state === 'clear' ? 0 : p.state === 'amber' ? 1 : 2
        world.shine(a, 3.98 - c * 0.49, b, ...[[1, 0.16, 0.12], [1, 0.68, 0.1], [0.12, 1, 0.55]][c], view.night ? 3 : 1.6)
      }
      // Someone behind you loses patience
      if (running && this.loud && now > (this.beep || 0) && near.some((o) => o.c.ahead < 11 && o.c.stuck > 3 && o.c.id % 3)) {
        this.beep = now + 5000 + Math.random() * 7000
        this.sound.honkFrom()
      }
      this.people(now)
      world.fronts.update(this.x, this.z)
      world.commit()
      view.street.lamps(sim, view.street.signs)
      view.street.parts.count = 0
      view.street.parts.commit()
      const floor = M.floor
      floor.real.value = 1
      floor.time.value = (now / 1000) % 3600
      floor.wet.value = world.wet
      walkTime.value = (now / 1000) % 1000
      view.rain.update(world.wet, view.night, view.eye.position.x + cx * 8, view.eye.position.y, view.eye.position.z + cz * 8)
      view.rain.r.size.value = (view.h * view.renderer.getPixelRatio()) / (2 * Math.tan((view.eye.fov * Math.PI) / 360))
      if (view.look === 'photo') view.photo.update(this.x, this.z, 420, 0.16)
      // Houses beyond the haze do not need to be drawn
      if (this.frames % 20 === 0)
        for (const g of [view.city.group.children, view.shades.children])
          for (const m of g) {
            const s = m.geometry.boundingSphere
            if (!s) continue
            const far = Math.hypot(s.center.x - this.x, s.center.z - this.z)
            m.visible = far - s.radius < (g === view.shades.children ? 700 : 1750)
            // The nearest houses first: what they hide does not have to be worked out
            if (g !== view.shades.children) m.renderOrder = far / 1e4 - 1
          }
      view.shades.visible = true
      view.city.group.visible = view.decks.visible = true
      world.sky.position.copy(view.eye.position)
      world.sky.material.uniforms.t.value = now / 1000
      world.glow.material.uniforms.size.value = (view.h * view.renderer.getPixelRatio()) / (2 * Math.tan((view.eye.fov * Math.PI) / 360))
      for (const o of [...view.street.all, view.street.shade]) o.visible = true
      view.street.pools.visible = view.night
      if (this.route !== this.shown || this.leg !== this.shownLeg) this.line()
      if (!hidden) view.edge.street(view.eye,this.x,this.z)
      this.sound.set(this.speed, this.gas, this.slide || 0, this.loud && running, this.motion)
      this.hud(this, now)
      // Lower the resolution at once when this computer cannot keep up, and raise it slowly when it can
      const took = Math.min(120, now - (this.before || now))
      if (this.before) this.pace += (took - this.pace) * (took > 60 ? 0.02 : 0.08)
      this.before = now
      if (++this.frames % 30 === 0) {
        const have = view.renderer.getPixelRatio()
        if (this.pace > 24) this.ratio(have * 0.82)
        else if (this.pace < 17.4 && this.frames % 120 === 0) this.ratio(have * 1.1)
      }
    }
    eye(now, dt, cx, cz) {
      const eye = this.view.eye,
        v = this.speed
      this.shake = Math.max(0, (this.shake || 0) - dt * 2.4)
      const jolt = this.shake * Math.sin(now * 0.07) * 0.16
      if (this.camera === 'driver') {
        const a = this.angle + this.look
        // In the seat, in the middle of this car
        const m = this.motion
        eye.near = 0.08
        eye.position.set(this.x - cx*.04 + cz*.36, this.y + (this.roadLift||0) + 1.085 + m.heave + jolt, this.z - cz*.04 - cx*.36)
        eye.lookAt(eye.position.x + Math.cos(a) * 20, eye.position.y + Math.tan(this.tilt + m.dive * 0.6) * 20 - 1.6, eye.position.z + Math.sin(a) * 20)
        eye.rotateZ(-m.roll * 0.5)
        eye.updateProjectionMatrix()
        this.cam = null
        return
      }
      const top = this.camera === 'high'
      eye.near = 0.4
      // Speed widens the view a little
      const wide = (this.view.w < this.view.h ? 74 : 58) + Math.min(9, v * 0.2)
      eye.fov += (wide - eye.fov) * Math.min(1, dt * 3)
      eye.updateProjectionMatrix()
      const back = top ? 17 : (this.view.w < this.view.h ? 7.6 : 5.95) + v * 0.045,
        up = top ? 15 : 2.22 + Math.min(.6,v * 0.019)
      this.cam ||= { a: this.angle, y: this.y, back }
      const c = this.cam
      c.a += turnTo(this.angle - c.a) * (1-Math.exp(-dt*(top?4:10.8)))
      c.y += (this.y - c.y) * Math.min(1, dt * 6)
      c.back += (back - c.back) * Math.min(1, dt * 3)
      const a = c.a + this.look
      let d = c.back
      // Do not look through a house
      if (!top)
        for (let s = 2.5; s < d; s += 0.7) {
          const x = this.x - Math.cos(a) * s,
            z = this.z - Math.sin(a) * s,
            cell = this.ground.at(x, z)
          if (cell?.house.some((p) => this.ground.inside(p, x, z))) {
            d = Math.max(2.4, s - 0.8)
            break
          }
        }
      c.distance=Math.min(d,(c.distance??d)+dt*5)
      d=c.distance
      eye.position.set(this.x - Math.cos(a)*d, Math.max(this.y+1.1,c.y+up-Math.tan(this.tilt)*d*.7)+jolt*.55,this.z-Math.sin(a)*d)
      const lead=top?6:4+Math.min(5,v*.16)
      const yaw=a+clamp(this.spin*.12,-.16,.16)
      eye.lookAt(this.x+Math.cos(yaw)*lead,this.y+(top?0:.83)+Math.tan(this.tilt)*lead,this.z+Math.sin(yaw)*lead)
    }
    // People on the mapped footways. They step aside for the car
    people(now) {
      const { view, sim } = this
      view.walkers.forEach((w, i) => {
        const p = w.p
        if (Math.abs(p[0] - this.x) > 420 || Math.abs(p[1] - this.z) > 420) return
        const len = w.d.at(-1) || 1,
          s = (sim.t * w.v + w.start) % (2 * len),
          at = Math.abs(s - len)
        let k = 1
        while (k < w.d.length - 1 && w.d[k] < at) k++
        const t = (at - w.d[k - 1]) / Math.max(0.01, w.d[k] - w.d[k - 1])
        let x = p[k * 2 - 2] * (1 - t) + p[k * 2] * t,
          z = p[k * 2 - 1] * (1 - t) + p[k * 2 + 1] * t
        const dx = x - this.x,
          dz = z - this.z,
          far = Math.hypot(dx, dz)
        if (far > 150) return
        if (far < 4 + this.speed * 0.25) {
          const cx = Math.cos(this.angle),
            cz = Math.sin(this.angle),
            side = Math.sign(dz * cx - dx * cz) || 1,
            by = Math.max(0, 2.6 - Math.abs(dz * cx - dx * cz))
          w.aside = Math.min(by, (w.aside || 0) + 0.25)
          x -= cz * side * w.aside
          z += cx * side * w.aside
        } else w.aside = Math.max(0, (w.aside || 0) - 0.05)
        const dir = s < len ? -1 : 1
        this.world.person(x, z, Math.atan2((p[k * 2 + 1] - p[k * 2 - 1]) * dir, (p[k * 2] - p[k * 2 - 2]) * dir), i, Math.abs(Math.sin(now * 0.006 * w.v + i)) * 0.05)
      })
    }
    // The blue line on the road
    line() {
      this.shown = this.route
      this.shownLeg = this.leg
      const paths = this.route && this.goal ? this.route.slice(this.leg, this.leg + 60).map(M.edgePath) : []
      this.view.overlay('guide', paths, '#2f9bff', 0.24, 0.55, 0.6)
    }
    // The next turn: how far, which way, and into which street
    turn() {
      if (!this.route || !this.goal) return null
      const r = this.route
      let d = r[this.leg].length - this.done
      for (let i = this.leg; i + 1 < r.length; i++) {
        const a = r[i],
          b = r[i + 1]
        // A bend is only a turn when there is a choice
        let far = i + 1
        while (far + 1 < r.length && r.slice(i + 1, far + 1).reduce((n, e) => n + e.length, 0) < 12) far++
        const c = r[far],
          angle = Math.atan2(a.dx * c.dz - a.dz * c.dx, a.dx * c.dx + a.dz * c.dz)
        if (Math.abs(angle) > 0.6 && a.to.out.length > (a.road.oneway ? 1 : 2)) return { d, angle, name: c.road.name || r.slice(i + 1).find((e) => e.road.name)?.road.name || '' }
        d += b.length
      }
      return { d, angle: 0, name: this.goal.name }
    }
    left() {
      if (!this.route) return 0
      return this.route.slice(this.leg).reduce((n, e) => n + e.length, 0) - this.done
    }
  }
  Object.assign(M, { Drive })
})(globalThis.Metropolis, THREE)
