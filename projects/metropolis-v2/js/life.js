// What moves: simulated cars on the mapped streets, and the buses of the municipality where the timetable puts them
;(function () {
  'use strict'
  const MT = (window.MT ||= {}), { clamp, toLocal } = MT, lin = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  const PAINT = ['#eceeee', '#e6e7e6', '#c5c9cc', '#2b3038', '#17191d', '#565b63', '#8f2027', '#23436f', '#8f9499', '#d8d2c4', '#75848f', '#f2f2f0', '#1f2329', '#a53c2c'].map(lin)
  class Life {
    constructor(city, fleet, director) { Object.assign(this, { city, fleet, director, cars: true, buses: true, heights: new Map(), cells: new Map(), lag: 0, rows: [], list: { car: [], bus: [] } }) }
    // The street network is large, so it is worked out after the first picture is there
    start() {
      const M = Metropolis, graph = (this.graph = new M.Network(CITY))
      M.lift(graph)
      M.mobility.assign(graph)
      const trips = TRIPS.map((ids) => { const path = ids.map((i) => graph.edges[i]); return { path, a: path[0].from, b: path.at(-1).to, length: path.reduce((s, e) => s + e.length, 0) } })
      const s = MT.clock() * 60
      this.sim = new M.Simulation(graph, trips, M.live.cars(s, M.live.day()))
      this.sim.offset = s
      this.sim.adaptive = true
      for (let i = 0; i < 60; i++) this.sim.step()
    }
    // Asks the city model how high the street is. A few questions for each picture, and only what is on screen
    ask(e, n) { if (this.budget <= 0 || performance.now() > this.until) return; this.budget--; return this.city.height(e, n) }
    node(n) {
      let h = this.heights.get(n)
      const near = this.director.now.d
      if (h === undefined || near < h.d * 0.45) { const [e, m] = toLocal(n.x, n.z), v = this.ask(e, m); if (v !== undefined) this.heights.set(n, (h = { h: v, d: near })) }
      if (!h) return
      // Trees, vans and roofs stand on the street in the model. The street itself cannot be much higher than its neighbours
      let v = h.h
      for (const e of n.out) { const o = this.heights.get(e.to); if (o) v = Math.min(v, o.h + 0.6 + e.length * 0.07) }
      for (const e of n.in) { const o = this.heights.get(e.from); if (o) v = Math.min(v, o.h + 0.6 + e.length * 0.07) }
      return v
    }
    cell(e, n) {
      const near = this.director.now.d, at = (i, j) => { const k = i * 100000 + j; let c = this.cells.get(k); if (!c || near < c.d * 0.45) { const v = this.ask(i * 12, j * 12); if (v !== undefined) this.cells.set(k, (c = { h: v, d: near })) } return c?.h }
      const i = Math.floor(e / 12), j = Math.floor(n / 12), a = e / 12 - i, b = n / 12 - j, q = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)], ok = q.filter((v) => v !== undefined)
      if (!ok.length) return
      const low = Math.min(...ok), v = q.map((h) => (h === undefined ? low : Math.min(h, low + 1.1)))
      return (v[0] * (1 - a) + v[1] * a) * (1 - b) + (v[2] * (1 - a) + v[3] * a) * b
    }
    update(t, dt) {
      const { now } = this.director, reach = Math.min(3200, now.d * 1.7 + 500), size = clamp(now.d / 900, 1, 2.1)
      this.budget = 6
      this.until = performance.now() + 2.5
      const list = this.list, close = now.d < 3600
      list.car.length = list.bus.length = 0
      if (this.sim) {
        this.lag = Math.min(0.4, this.lag + dt)
        while (this.lag >= 0.2) { this.sim.step(); this.lag -= 0.2 }
      }
      if (this.sim && Math.floor(t) !== this.second) { this.second = Math.floor(t); this.rows = Metropolis.mobility.vehicles(); this.onSecond?.() }
      if (this.buses && close) for (const v of this.rows) {
        if (this.line && v.line !== this.line) continue
        const p = Metropolis.mobility.sample(v, (Date.now() % 1000) / 1000), [e, n] = toLocal(p.x, p.z)
        if (Math.hypot(e - now.e, n - now.n) > reach * 1.3) continue
        const g = this.cell(e, n)
        if (g === undefined) continue
        const m = (this.memory ||= new Map()), o = m.get(v.id) || { h: g, a: -p.angle }
        o.h += (g - o.h) * 0.12
        o.a += Math.atan2(Math.sin(-p.angle - o.a), Math.cos(-p.angle - o.a)) * 0.12
        m.set(v.id, o)
        list.bus.push([e, n, o.h + 0.15, o.a, lin(TRANSIT.routes[v.line][2]), Math.min(size, 1.6), 0, 0, v])
      }
      if (this.sim) {
        if (this.cars && close) for (const c of this.sim.cars) {
          if (c.parked || c.blocked || c.kind === 'bus') continue
          const { from, to, length } = c.e
          let [e, n] = toLocal(from.x, from.z)
          if (Math.abs(e - now.e) > reach + 200 || Math.abs(n - now.n) > reach + 200) continue
          const [x, z, a] = this.sim.position(c, this.lag / 0.2);
          [e, n] = toLocal(x, z)
          if (Math.hypot(e - now.e, n - now.n) > reach) continue
          const p = this.node(from), q = this.node(to)
          if (p === undefined && q === undefined) continue
          const k = clamp(c.d / Math.max(1, length), 0, 1), g = (p ?? q) + ((q ?? p) - (p ?? q)) * k
          c.shown = c.shown === undefined || Math.abs(c.shown - g) > 6 ? g : c.shown + (g - c.shown) * 0.15
          list.car.push([e, n, c.shown + 0.15, -a, PAINT[(c.id * 7919) % PAINT.length], size, 0, 0, c])
        }
      }
      this.fleet.put('car', list.car)
      this.fleet.put('bus', list.bus)
    }
    // The vehicle nearest to a tap
    pick(x, y) {
      let best = 26, hit = null
      for (const k of ['bus', 'car']) for (const v of this.list[k]) { const s = Cesium.SceneTransforms.worldToWindowCoordinates(this.city.scene, this.city.earth(v[0], v[1], v[2] + 1)); if (!s) continue; const d = Math.hypot(s.x - x, s.y - y) - (k === 'bus' ? 8 : 0); if (d < best) { best = d; hit = { kind: k, v: v[8] } } }
      return hit
    }
    where({ kind, v }) {
      for (const o of this.list[kind]) if (kind === 'bus' ? o[8].id === v.id : o[8] === v) return { e: o[0], n: o[1], u: o[2], a: o[3] }
      return null
    }
    // One bus line, laid over the real streets
    drawLine(id) {
      const C = Cesium, { scene } = this.city
      if (this.path) { scene.groundPrimitives.remove(this.path); this.path = null }
      this.line = id || ''
      if (!id || MT.stub) return
      const shapes = [...new Set(TRANSIT.patterns.filter((p) => p[1] === id).map((p) => p[0]))].map((k) => TRANSIT.shapes[k]), color = C.Color.fromCssColorString(TRANSIT.routes[id][2])
      const make = (w, c) => shapes.map((s) => new C.GeometryInstance({ geometry: new C.GroundPolylineGeometry({ positions: C.Cartesian3.fromDegreesArray(s.flatMap(([x, z]) => [CITY.origin[1] + x / CITY.scale[0], CITY.origin[0] - z / CITY.scale[1]])), width: w }), attributes: { color: C.ColorGeometryInstanceAttribute.fromColor(c) } }))
      this.path = scene.groundPrimitives.add(new C.GroundPolylinePrimitive({ geometryInstances: make(7, color.withAlpha(0.85)), appearance: new C.PolylineColorAppearance(), classificationType: C.ClassificationType.CESIUM_3D_TILE }))
    }
  }
  MT.Life = Life
})()
