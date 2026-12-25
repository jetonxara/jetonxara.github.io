// Fixed-time microscopic traffic model. Separate queues for parallel lanes.
;(function (M) {
  'use strict'
  function demand(graph, number = 360, seed = 712) {
    const rng = M.random(seed),
      trips = []
    const pick = (a) => a[Math.floor(rng() * a.length)]
    for (let trial = 0; trial < number * 4 && trips.length < number; trial++) {
      const a = pick(trial % 2 ? graph.pool : graph.center),
        b = pick(trial % 2 ? graph.center : graph.pool)
      const dist = M.distance(a, b)
      if (dist < 550 || dist > 4700) continue
      const path = graph.route(a, b)
      if (!path || !path.length) continue
      trips.push({ a, b, path, length: path.reduce((n, e) => n + e.length, 0) })
    }
    return trips
  }
  // Lane zero is the inside lane. Buses keep to the outer lane.
  function laneOf(c, e) {
    if (c.kind === 'bus') return e.lanes - 1
    return c.lane == null ? c.id % e.lanes : Math.min(c.lane, e.lanes - 1)
  }
  // Blend the two offset centre lines over a finite approach. Integrate
  // smoothstep for the tangent change, so both position and yaw are continuous
  // even when several tiny OSM links fall inside one wheelbase.
  function pose(c, d, alpha) {
    const path = c.path, radius = c.kind === 'bus' ? 8 : 5.6
    let i = c.k
    while (i && d < radius) d += path[--i].length
    const lane = (c.prevLane ?? laneOf(c,c.e)) + ((c.visualLane ?? laneOf(c,c.e)) - (c.prevLane ?? laneOf(c,c.e))) * alpha
    const dodge = (c.prevDodge ?? 0) * (1-alpha) + (c.dodge || 0)*alpha
    const offset = e => (e.offset + (c.kind === 'bus' ? e.lanes-1 : Math.min(lane,e.lanes-1)) + .5)*e.road.laneWidth - dodge
    let e=path[i], side=offset(e), dx=e.dx, dz=e.dz
    let x=e.from.x+d*dx-side*dz, z=e.from.z+d*dz+side*dx, h=M.height(e,Math.max(0,Math.min(e.length,d)))
    while (++i < path.length && d-e.length > -radius) {
      d-=e.length
      const next=path[i], after=offset(next)
      const t=Math.min(1,(d+radius)/(2*radius)), blend=t*t*(3-2*t)
      const integral=t===1 ? d : radius*t*t*t*(2-t)
      const ox=side*e.dz-after*next.dz, oz=after*next.dx-side*e.dx
      x+=ox*blend+(next.dx-e.dx)*integral
      z+=oz*blend+(next.dz-e.dz)*integral
      dx+=(next.dx-e.dx)*blend
      dz+=(next.dz-e.dz)*blend
      e=next
      side=after
      if(d>=0) h=M.height(e,Math.min(d,e.length))
    }
    const travel=Math.max(1,c.travel||0)
    const lateral=((c.visualLane??lane)-(c.prevLane??lane))*c.e.road.laneWidth-((c.dodge||0)-(c.prevDodge||0))
    return [x,z,Math.atan2(dz,dx)+Math.atan(Math.max(-.3,Math.min(.3,lateral/travel))),h]
  }
  // Which way will this car turn soon? -1 left, 1 right, 0 straight on
  function blinker(c) {
    if (c.shift) return c.shift.to > c.shift.from ? 1 : -1
    for (let k = c.k, ahead = c.e.length - c.d; k + 1 < c.path.length && ahead < 32; k++) {
      const a = c.path[k],
        b = c.path[k + 1],
        cross = a.dx * b.dz - a.dz * b.dx
      if (Math.abs(cross) > 0.5 && a.to.out.length > (a.road.oneway ? 1 : 2)) return Math.sign(cross)
      ahead += b.length
    }
    return 0
  }
  function makeCar(id, trips, offset) {
    const runs=id%23===0 && M.activeBusRuns ? M.activeBusRuns() : []
    const service=runs[(Math.floor(id/23)+offset*7)%runs.length]
    const trip=service || trips[(id * 73 + offset * 137) % trips.length]
    const path = trip.path
    let d = offset === 0 ? trip.length * ((id * 0.61803398875 + 0.021) % 1) : 0,
      k = 0
    while (k + 1 < path.length && d > path[k].length) {
      d -= path[k].length
      k++
    }
    return {
      id,
      path,
      k,
      d,
      e: path[k],
      v: offset ? 0 : path[k].road.speed * 0.78,
      done: offset,
      waiting: 0,
      hold: null,
      cleared: null,
      kind: (service||(!M.activeBusRuns&&id%23===0))?'bus':'car',
      service,served:-1,dwell:0,shift:null,lane:null,visualLane:null,prevLane:null,accel:0,dodge:0,passing:false,
    }
  }
  // A car that waits this long looks for another way. After GIVE_UP it leaves the jam and joins again further on, as
  // professional simulators do too: without this, cars that wait for each other in a circle would wait forever
  const LOOK = 45,
    GIVE_UP = 180
  class Simulation {
    constructor(graph, trips, count = 900) {
      this.graph = graph
      this.trips = trips
      this.closed = new Set()
      this.cars = []
      this.groups = new Map()
      this.lights = new Map()
      this.t = 0
      this.completed = 0
      this.diversions = 0
      this.stranded = 0
      this.cleared = 0
      this.entering = []
      this.turn = 0
      this.adaptive = false
      this.weather = 1
      this.history = []
      this.distance = 0
      this.delay = 0
      this.tickIndex = 0
      this.setCount(count)
      this.stats()
    }
    setCount(n) {
      this.cars.length = Math.min(this.cars.length, n)
      this.entering = this.entering.filter((c) => c.id < n)
      while (this.cars.length < n) {
        // While the city runs, new cars join at the start of their trip and not in the middle of a street
        const c = makeCar(this.cars.length, this.future || this.trips, this.t ? 1 : 0)
        this.cars.push(c)
        if (this.t) this.park(c)
      }
      this.refresh()
      this.stats()
    }
    refresh() {
      this.groups.clear()
      for (const car of this.cars) {
        if (car.blocked || car.parked) continue
        const id = car.e.id
        if (!this.groups.has(id)) this.groups.set(id, [])
        this.groups.get(id).push(car)
      }
      for (const lane of this.groups.values()) {
        lane.sort((a, b) => b.d - a.d)
        const front = []
        for (const car of lane) {
          const n = laneOf(car, car.e)
          car.leader = front[n]
          if (car.shift) {
            const previous = front[car.shift.from]
            if (previous && (!car.leader || previous.d < car.leader.d)) car.leader = previous
            front[car.shift.from] = car
          }
          front[n] = car
        }
      }
    }
    // Waiting beside the road until there is room to join it
    park(c) {
      c.parked = true
      c.v = c.travel = c.stuck = 0
      this.entering.push(c)
    }
    room(c, e, d) {
      const need = c.kind === 'bus' ? 13 : 8
      for (const v of this.groups.get(e.id) || []) if (laneOf(v, e) === laneOf(c, e) && Math.abs(v.d - d) < need) return false
      return true
    }
    join() {
      // Cars that left a jam come first. A trip starts only where there is room
      const waiting = this.entering
      this.entering = []
      for (const c of waiting) {
        let k = c.k,
          d = c.d
        for (let tries = 0; tries < 12 && k < c.path.length; tries++) {
          const e = c.path[k]
          if (d <= e.length && !this.closed.has(e.road.index) && this.room(c, e, d)) {
            c.k = k
            c.e = e
            c.d = d
            c.parked = false
            if (!this.groups.has(e.id)) this.groups.set(e.id, [])
            this.groups.get(e.id).push(c)
            this.groups.get(e.id).sort((a, b) => b.d - a.d)
            break
          }
          if (!c.jumped) break
          d = 0
          k++
        }
        if (c.parked) this.entering.push(c)
        else c.jumped = false
      }
    }
    // The road to choose when the usual one is full: every car already there makes a street less attractive
    detour(c) {
      if(c.service)return
      const busy = (e) => {
        const n = this.groups.get(e.id)?.length || 0
        return (this.closed.has(e.road.index) ? 40 : 1) * (1 + (n ? Math.min(12, (n * 60) / (e.length * e.lanes + 20)) : 0))
      }
      const way = this.graph.route(c.e.to, c.path.at(-1).to, undefined, busy)
      if (!way || !way.length) return
      const before = c.path.slice(c.k + 1)
      if (way.length !== before.length || way.some((e, i) => e !== before[i])) this.avoided = (this.avoided || 0) + 1
      c.path = [c.e, ...way]
      c.k = 0
    }
    // A closure reroutes affected vehicles at the next junction.
    // Vehicles already inside an edge are allowed to clear it.
    setClosures(closed) {
      this.closed = new Set(closed)
      this.diversions = 0
      const cache = new Map()
      const reroute = (start, end) => {
        const key = start.id + ':' + end.id
        // Who lives in a closed street may still use it for the last metres
        if (!cache.has(key))
          cache.set(
            key,
            this.graph.route(start, end, this.closed) ||
              this.graph.route(start, end, undefined, (e) => (this.closed.has(e.road.index) ? 40 : 1)),
          )
        return cache.get(key)
      }
      this.future = this.trips.map((t) => {
        if (!t.path.some((e) => closed.has(e.road.index))) return t
        const path = closed.size ? reroute(t.a, t.b) : t.path
        return path?.length ? { ...t, path } : null
      })
      for (const c of this.cars) {
        if (c.finished) {
          const next = (this.future || this.trips)[(c.id * 73 + (c.done + 1) * 137) % this.trips.length]
          if (next) {
            Object.assign(c, makeCar(c.id, this.future || this.trips, c.done + 1))
            c.finished = c.blocked = false
          }
          continue
        }
        if (!c.blocked && !c.path.slice(c.k).some((e) => closed.has(e.road.index)) && closed.size)
          continue
        const end = c.path.at(-1).to
        const alt = c.e.to === end ? [] : reroute(c.e.to, end)
        c.blocked = !alt
        if (c.blocked) c.v = 0
        if (alt) {
          if (closed.size) this.diversions++
          c.path = [c.e, ...alt]
          c.k = 0
        }
      }
      this.refresh()
      this.stats()
    }
    // Shared phase state for the driver model, roadside lamps and inspector.
    // Each simulated approach has three seconds of amber and one all-red second.
    signal(j) {
      if (!this.adaptive) {
        const t = (this.t + (this.offset || 0) + (j.id % 48)) % 48
        const age = t % 24
        return {
          phase: t < 24 ? 0 : 1,
          state: age < 20 ? 'green' : age < 23 ? 'amber' : 'clear',
          left: Math.ceil((age < 20 ? 20 : age < 23 ? 23 : 24) - age),
          review: false,
        }
      }
      const c = this.lights.get(j.id)
      if (!c) return { phase: j.id % 2, state: 'green', left: 10, review: true }
      const age = this.t - c.since
      return {
        phase: c.phase,
        state: c.end == null ? 'green' : this.t < c.end - 1 ? 'amber' : 'clear',
        left: Math.ceil((c.end == null ? c.check : this.t < c.end - 1 ? c.end - 1 : c.end) - this.t),
        review: c.end == null && age < 20,
      }
    }
    light(n) {
      const s = this.signal(n.junction)
      return s.state === 'green' ? s.phase : -1
    }
    updateSignal(j) {
      let ctrl = this.lights.get(j.id)
      if (!ctrl) {
        ctrl = { phase: j.id % 2, since: this.t - 0.2, check: this.t + 9.8 }
        this.lights.set(j.id, ctrl)
      }
      if (ctrl.end != null) {
        if (this.t >= ctrl.end) {
          ctrl.phase = 1 - ctrl.phase
          ctrl.since = this.t
          ctrl.check = this.t + 10
          ctrl.end = null
        }
        return
      }
      if (this.t >= ctrl.check) {
        const age = Math.floor((this.t - ctrl.since) / 5)
        const q = [0, 0]
        for (const arm of j.arms) {
          // Only cars that have somewhere to go are worth a green light
          for (const car of this.groups.get(arm.id) || []) if (car.v < 4 && this.exit(car)) q[arm.axis]++
        }
        const green = Math.min(6, q[ctrl.phase]),
          red = Math.min(6, q[1 - ctrl.phase])
        const state = green * 42 + red * 6 + Math.min(age, 5)
        if (age >= 5 || globalThis.POLICY[state]) {
          ctrl.end = this.t + 4
        } else ctrl.check = this.t + 5
      }
    }
    // Nobody comes towards us on the other side
    free(e, d) {
      const back = e.to.out.find((r) => r.to === e.from && r.road === e.road)
      if (!back) return true
      const at = back.length - d
      return !(this.groups.get(back.id) || []).some((v) => v.d < at + 6 && at - v.d < 32)
    }
    // Is there room behind the junction for this car?
    exit(c) {
      for (let k = c.k + 1, far = 0; k < c.path.length && far < 14; k++) {
        const e = c.path[k]
        for (const v of this.groups.get(e.id) || []) if (v.v < 1 && laneOf(v, e) === laneOf(c, e) && far + v.d < 11) return false
        far += e.length
      }
      return true
    }
    // The next car ahead of a point in a lane, and the one behind it, in metres
    room2(c, lane) {
      const e = c.e
      let front = 90,
        back = 90,
        fast = 0
      for (const v of this.groups.get(e.id) || []) {
        if (v === c || (laneOf(v, e) !== lane && v.shift?.from !== lane)) continue
        const d = v.d - c.d
        if (d >= 0) front = Math.min(front, d)
        else if (-d < back) ((back = -d), (fast = v.v))
      }
      const next = c.path[c.k + 1]
      if (front === 90 && next) for (const v of this.groups.get(next.id) || []) if (laneOf(v, next) === Math.min(lane, next.lanes - 1)) front = Math.min(front, e.length - c.d + v.d)
      return { front, back, fast }
    }
    // Change the lane: because the next turn needs it, or because the car ahead is slow
    lanes(c) {
      const e = c.e,
        now = laneOf(c, e)
      let want = null
      for (let k = c.k, far = e.length - c.d; k + 1 < c.path.length && far < 90; k++) {
        const a = c.path[k],
          b = c.path[k + 1],
          cross = a.dx * b.dz - a.dz * b.dx
        if (Math.abs(cross) > 0.5) {
          want = cross < 0 ? 0 : e.lanes - 1
          break
        }
        far += b.length
      }
      const mine = this.room2(c, now),
        you = c.ahead < 34
      const slow = mine.front < 24 && c.v < e.road.speed * 0.62
      let to = null
      if (want !== null && want !== now) to = now + Math.sign(want - now)
      else if (want === null && (slow || you)) {
        for (const n of [now - 1, now + 1]) if (n >= 0 && n < e.lanes && (you || this.room2(c, n).front > mine.front + 12)) to = n
      }
      if (to === null) return
      const r = this.room2(c, to)
      if (r.front < 9 + c.v * 0.5 || r.back < 7 + Math.max(0, r.fast - c.v) * 1.6) return
      c.nextChange = this.t + 6
      c.shift = { from: now, to, s: 0 }
      c.lane = to
      this.changes = (this.changes || 0) + 1
    }
    step() {
      const dt = 0.2
      this.t = ++this.tickIndex * dt
      const wall=Date.now()
      this.refresh()
      if (this.tickIndex % 5 === 0 && this.entering.length) this.join()
      if (this.adaptive) for (const j of this.graph.junctions) this.updateSignal(j)
      for (const c of this.cars) {
        if (c.blocked || c.parked) {
          c.v = 0
          this.delay += dt // time spent waiting to join the road counts as well
          continue
        }
        c.travel = 0
        const e = c.e
        const half = c.kind === 'bus' ? 5 : 2.2,
          // Everybody drives a little differently, from careful to in a hurry
          nerve = c.kind === 'bus' ? 0.3 : (c.id * 0.7548776662) % 1
        c.prevLane = c.visualLane ?? laneOf(c,e)
        c.prevDodge = c.dodge || 0
        if (c.shift && (c.shift.s += dt / 2.2) >= 1) c.shift = null
        if (e.lanes > 1 && c.kind !== 'bus' && !c.shift && c.v > 1.2 && e.length - c.d > 6 + c.v*2.2 && this.t >= (c.nextChange || 0) && c.d > 4 && (this.tickIndex + c.id) % 5 === 0) this.lanes(c)
        const u = c.shift?.s ?? 1
        c.visualLane = c.shift ? c.shift.from + (c.shift.to-c.shift.from)*u*u*(3-2*u) : laneOf(c,e)
        // OSM often divides a junction into links shorter than a vehicle.
        // Look ahead through them so the queue and stop line remain continuous.
        let gap = Infinity, leadSpeed = 0
        for (let k = c.k, start = -c.d; k < c.path.length && start < 55; k++) {
          const link = c.path[k]
          const leader =
            k === c.k
              ? c.leader
              : this.groups
                  .get(link.id)
                  ?.findLast((v) => v !== c && v.e === link && laneOf(v, link) === laneOf(c, link))
          if (leader && leader.e === link) {
            leadSpeed = leader.v
            gap = start + leader.d - half - (leader.kind === 'bus' ? 5 : 2.2) - 0.6
          }
          start += link.length
          // First arrival has priority at unregulated crossing and merging arms.
          if (!link.signal && link.to.in.length > 1 && start < 26 && start > half+1 && k+1<c.path.length) {
            const eta=(start-half)/Math.max(2,c.v)
            for (const arm of link.to.in) {
              if (arm===link || arm.from===c.path[k+1].to || arm.dx*link.dx+arm.dz*link.dz < -.88) continue
              const other=this.groups.get(arm.id)?.[0]
              if (!other || other===c || other.e!==arm || other.v<.5) continue
              const their=(arm.length-other.d-(other.kind==='bus'?5:2.2))/other.v
              if (their<eta+1.1 && (their<eta-.35 || (Math.abs(their-eta)<=.35 && other.id<c.id))) {
                gap=Math.min(gap,start-half-2.2)
                leadSpeed=0
              }
            }
          }
          // Stop once per approach, then wait for nearby crossing traffic.
          if (link.control?.type === 'stop' || link.control?.type === 'give_way') {
            const line = start - half - 0.65
            const stop = link.control.type === 'stop'
            const token = c.done + ':' + k
            if (stop && line <= 1.15 && c.v < 0.35 && c.cleared !== token) {
              if (c.hold?.token !== token) c.hold = { token, until: this.t + 1.2 }
              if (this.t >= c.hold.until) c.cleared = token
            }
            const exit = c.path[k + 1]?.to
            const conflict = exit?.in.some(
              (arm) =>
                arm !== c.path[k + 1] &&
                Math.abs(arm.dx * link.dx + arm.dz * link.dz) < 0.83 &&
                this.groups.get(arm.id)?.some((v) => v !== c && v.v > 1 && arm.length - v.d < v.v * 2.8),
            )
            if (((stop && c.cleared !== token) || conflict) && line < gap) { gap=line; leadSpeed=0 }
          }
          if (link.signal && k + 1 < c.path.length && this.light(link.to) !== link.axis) {
            const line = start - Math.min(3.6, link.length * 0.8) - half
            if (line > -0.4 && line < gap) { gap=line; leadSpeed=0 }
          }
          if (gap !== Infinity) break
        }
        // The person who drives through the city is a car like any other
        const you = this.guest
        c.ahead = Infinity
        let around = 0
        if (you && Math.abs(you.x - e.from.x - c.d*e.dx) < 65 && Math.abs(you.z - e.from.z - c.d*e.dz) < 65) {
          const side = (e.offset + laneOf(c, e) + 0.5) * e.road.laneWidth,
            px = you.x - (e.from.x + c.d * e.dx - side * e.dz),
            pz = you.z - (e.from.z + c.d * e.dz + side * e.dx),
            ahead = px * e.dx + pz * e.dz
          if (ahead > 0 && ahead < 50 && Math.abs(pz * e.dx - px * e.dz) < 1.95 && Math.abs(you.y - M.height(e, c.d)) < 2.2) c.ahead = ahead
          // You stand in the way and the other side is free: drive around you, slowly
          const standing = Math.abs(ahead) < 17 && (you.v || 0) < 1.2 && Math.abs(you.y - M.height(e, c.d)) < 2.2
          if (c.passing ? standing && ahead > -8 : standing && e.lanes===1 && e.road.total>1 && e.length-c.d>18 && c.stuck > 3.5 && c.ahead < 14 && this.free(e, c.d)) {
            c.passing = true
            around = Math.max(0, 2.75 - (pz * e.dx - px * e.dz))
            gap = Math.min(gap, 14)
          } else {
            c.passing = false
            if (c.ahead < Infinity) gap = Math.min(gap, ahead - half - 2.8)
          }
          if (c.shock > this.t) gap = Math.min(gap, 0)
        }
        if (!you) c.passing = false
        c.dodge = (c.dodge || 0) + Math.max(-dt * 1.5, Math.min(dt * 1.5, Math.min(3.4, around) - (c.dodge || 0)))
        if (c.ahead < Infinity || c.shock > this.t || c.passing) leadSpeed=0
        const desired = e.road.speed * this.weather * (c.kind === 'bus' ? 0.76 : 0.9 + nerve * 0.2)
        // Look beyond short OSM subdivisions to brake before tight bends.
        let target = Math.min(desired, Math.sqrt(leadSpeed*leadSpeed + 5.6 * Math.max(0, gap - .75)), gap > 0 ? gap / (1.22 - nerve * 0.24) : 0, c.passing ? 4 : Infinity)
        for (let k = c.k + 1, ahead = e.length - c.d; k < c.path.length && ahead < 45; k++) {
          const turn = c.path[k],
            prev = c.path[k-1], dot = prev.dx * turn.dx + prev.dz * turn.dz
          const cap = Math.min(
            turn.road.speed * this.weather,
            dot < -.4 ? 2.5 : dot < 0.5 ? 4 : dot < 0.85 ? 6.8 : Infinity,
          )
          target = Math.min(target, Math.sqrt(cap * cap + 5 * Math.max(0,ahead-4)))
          ahead += turn.length
        }
        // Predict closing speed. Keep a reserve of stopping distance in wet conditions.
        if(gap<65 && c.v>leadSpeed){
          const safe=Math.sqrt(leadSpeed**2+2*3.4*this.weather*Math.max(0,gap-1))
          target=Math.min(target,safe)
        }
        if(e.observation?.until>wall) target=Math.min(target,e.observation.speed)
        if(c.service && c.path===c.service.path){
          const stops=c.service.stops
          while(c.served+1<stops.length && (stops[c.served+1][0]<c.k ||
            (stops[c.served+1][0]===c.k&&stops[c.served+1][1]<c.d-1.5)))c.served++
          const stop=stops[c.served+1]
          if(stop&&stop[0]-c.k<18){
            let dist=stop[1]-c.d
            for(let j=c.k;j<stop[0];j++)dist+=c.path[j].length
            target=Math.min(target,Math.sqrt(3.6*Math.max(0,dist-.45)),Math.max(0,dist*.87))
            if(dist<1.4&&c.v<.8){c.served++;c.dwell=this.t+7+(c.id%6)}
          }
          if(this.t<c.dwell){target=0;c.v=0;c.stuck=0}
        }
        const accel=Math.max(-6,Math.min(c.service?1.4:1.8+nerve,(target-c.v)*2.6))
        const old=c.accel || 0
        c.accel = gap < 2+c.v*.7 ? Math.min(accel,0) : Math.max(old-2,Math.min(old+1.1,accel))
        if (target>c.v && c.v<1) c.accel=accel
        c.v=Math.max(0,Math.min(c.v+dt*c.accel, Math.max(0,gap)/dt))
        if (c.v<.05 && target<.05) c.v=0
        c.travel = c.v * dt
        c.d += c.travel
        this.distance += c.v * dt
        this.delay += dt * (1 - Math.min(1, c.v / desired))
        if (c.v < 0.7) {
          c.waiting += dt
          c.stuck = (c.stuck || 0) + dt
          if (c.stuck > GIVE_UP) {
            this.cleared++
            c.jumped = true
            c.d = c.e.length + 1
            this.park(c)
            continue
          }
          if (c.stuck > LOOK && !c.looked && this.turn < this.tickIndex) {
            this.turn = this.tickIndex + 3 // one search every fourth step is enough, and keeps the picture smooth
            c.looked = true
            this.detour(c)
          }
        } else if (c.v > 3) {
          c.stuck = 0
          c.looked = false
        }
        // Re-evaluate sustained queues while still approaching the junction.
        // A bounded search budget avoids rerouting an entire queue at once.
        if(!c.service && !c.shift && c.stuck>12 && e.length-c.d>8 && !e.signal &&
          this.tickIndex%20===c.id%20 && this.t>(c.retryAfter||0) && this.tickIndex>(this.lastPlan||0)+6 &&
          !this.closed.size && c.path.length-c.k>5){
          c.retryAfter=this.t+50;this.lastPlan=this.tickIndex
          const cost=r=>1+Math.min(5,(this.groups.get(r.id)?.length||0)*12/Math.max(12,r.length*r.lanes))
          const path=this.graph.route(e.to,c.path.at(-1).to,this.closed,cost)
          const time=links=>links.reduce((s,r)=>s+cost(r)*r.seconds,0)
          if(path?.length && path[0].to!==e.from && time(path)+15<time(c.path.slice(c.k+1))*.86){
            c.path=[e,...path];c.k=0;this.avoided=(this.avoided||0)+1
          }
        }
        while (c.d >= c.e.length) {
          c.d -= c.e.length
          if (c.k + 1 < c.path.length) {
            c.e = c.path[++c.k]
            continue
          }
          this.completed++
          c.travel = 0
          const routes = this.future || this.trips
          const index = (c.id * 73 + (c.done + 1) * 137) % routes.length
          if (routes[index]) {
            Object.assign(c, makeCar(c.id, routes, c.done + 1), { looked: false, stuck: 0 })
            this.park(c)
          }
          else {
            c.blocked = true
            c.d = c.e.length
            c.v = 0
            c.finished = true
          }
          break
        }
      }
      if (this.tickIndex % 5 === 0) {
        this.stats()
        this.history.push(this.speed)
        if (this.history.length > 90) this.history.shift()
      }
    }
    stats() {
      let speed = 0,
        stopped = 0,
        blocked = 0
      for (const c of this.cars) {
        speed += c.v
        if (c.v < 0.7) stopped++
        if (c.blocked) blocked++
      }
      this.speed = (speed * 3.6) / Math.max(1, this.cars.length)
      this.stopped = stopped
      this.stranded = blocked
    }
    position(c, alpha = 1) {
      const d = c.d - (c.travel || 0) * (1 - alpha)
      return pose(c,d,alpha)
    }
  }
  Object.assign(M, { Simulation, demand, blinker, lanePose:pose })
})(globalThis.Metropolis)
