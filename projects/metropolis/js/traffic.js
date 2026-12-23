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
    return c.kind === 'bus' ? e.lanes - 1 : c.id % e.lanes
  }
  function sample(c, d) {
    let k = c.k,
      e = c.e
    while (d < 0 && k > 0) {
      e = c.path[--k]
      d += e.length
    }
    while (d > e.length && k < c.path.length - 1) {
      d -= e.length
      e = c.path[++k]
    }
    const side = (e.offset + laneOf(c, e) + 0.5) * e.road.laneWidth
    return [e.from.x + d * e.dx - side * e.dz, e.from.z + d * e.dz + side * e.dx, M.height(e, d)]
  }
  function makeCar(id, trips, offset) {
    const trip = trips[(id * 73 + offset * 137) % trips.length]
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
      kind: id % 23 === 0 ? 'bus' : 'car',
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
    // Is there room behind the junction for this car?
    exit(c) {
      for (let k = c.k + 1, far = 0; k < c.path.length && far < 14; k++) {
        const e = c.path[k]
        for (const v of this.groups.get(e.id) || []) if (v.v < 1 && laneOf(v, e) === laneOf(c, e) && far + v.d < 11) return false
        far += e.length
      }
      return true
    }
    step() {
      const dt = 0.2
      this.t = ++this.tickIndex * dt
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
        const half = c.kind === 'bus' ? 5 : 2.2
        // OSM often divides a junction into links shorter than a vehicle.
        // Look ahead through them so the queue and stop line remain continuous.
        let gap = Infinity
        for (let k = c.k, start = -c.d; k < c.path.length && start < 55; k++) {
          const link = c.path[k]
          const leader =
            k === c.k
              ? c.leader
              : this.groups
                  .get(link.id)
                  ?.findLast((v) => v !== c && v.e === link && laneOf(v, link) === laneOf(c, link))
          if (leader && leader.e === link) {
            gap = start + leader.d - half - (leader.kind === 'bus' ? 5 : 2.2) - 0.6
          }
          start += link.length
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
            if ((stop && c.cleared !== token) || conflict) gap = Math.min(gap, line)
          }
          if (link.signal && k + 1 < c.path.length && this.light(link.to) !== link.axis) {
            gap = Math.min(gap, start - Math.min(3.6, link.length * 0.8) - half)
          }
          if (gap !== Infinity) break
        }
        // The person who drives through the city is a car like any other
        const you = this.guest
        if (you && !(c.stuck > 9) && Math.abs(you.x - e.from.x) < 170 && Math.abs(you.z - e.from.z) < 170) {
          const side = (e.offset + laneOf(c, e) + 0.5) * e.road.laneWidth,
            px = you.x - (e.from.x + c.d * e.dx - side * e.dz),
            pz = you.z - (e.from.z + c.d * e.dz + side * e.dx),
            ahead = px * e.dx + pz * e.dz
          if (ahead > 0 && ahead < 50 && Math.abs(pz * e.dx - px * e.dz) < 1.95 && Math.abs(you.y - M.height(e, c.d)) < 2.2) gap = Math.min(gap, ahead - half - 2.8)
          if (c.shock > this.t) gap = Math.min(gap, 0)
        }
        const desired = e.road.speed * this.weather * (c.kind === 'bus' ? 0.76 : 1)
        // Look beyond short OSM subdivisions to brake before tight bends.
        let target = Math.min(desired, Math.sqrt(5 * Math.max(0, gap - 1)), gap > 0 ? gap / 1.1 : 0)
        for (let k = c.k + 1, ahead = e.length - c.d; k < c.path.length && ahead < 45; k++) {
          const turn = c.path[k],
            dot = e.dx * turn.dx + e.dz * turn.dz
          const cap = Math.min(
            turn.road.speed * this.weather,
            dot < 0.5 ? 4.4 : dot < 0.85 ? 7.5 : Infinity,
          )
          target = Math.min(target, Math.sqrt(cap * cap + 5 * ahead))
          ahead += turn.length
        }
        c.v = Math.max(
          0,
          Math.min(c.v + dt * 2.3, Math.max(c.v - dt * 5, target), Math.max(0, gap) / dt),
        )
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
      const a = sample(c, d - 2.6),
        b = sample(c, d + 2.6),
        m = sample(c, d)
      return [
        (a[0] + 2 * m[0] + b[0]) / 4,
        (a[1] + 2 * m[1] + b[1]) / 4,
        Math.atan2(b[1] - a[1], b[0] - a[0]),
        m[2],
      ]
    }
  }
  Object.assign(M, { Simulation, demand })
})(globalThis.Metropolis)
