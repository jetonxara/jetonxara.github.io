// Metric coordinates: x points east and z points south. No DOM dependencies.
;(function (root) {
  'use strict'
  function random(seed) {
    return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  }
  function key(x, z) {
    return (Math.round(x * 10) + 200000) * 500000 + Math.round(z * 10) + 200000
  }
  function distance(a, b) {
    return Math.hypot(a.x - b.x, a.z - b.z)
  }
  class Heap {
    constructor() {
      this.a = []
    }
    push(n, p) {
      const a = this.a,
        item = { n, p }
      let i = a.length
      while (i > 0) {
        let k = (i - 1) >> 1
        if (a[k].p <= p) break
        a[i] = a[k]
        i = k
      }
      a[i] = item
    }
    pop() {
      const a = this.a,
        first = a[0],
        last = a.pop()
      if (a.length) {
        let i = 0
        while (i * 2 + 1 < a.length) {
          let k = i * 2 + 1
          if (k + 1 < a.length && a[k + 1].p < a[k].p) k++
          if (a[k].p >= last.p) break
          a[i] = a[k]
          i = k
        }
        a[i] = last
      }
      return first.n
    }
  }
  class Network {
    constructor(data) {
      this.nodes = []
      this.edges = []
      this.roads = []
      this.names = new Map()
      const crossings = new Set((data.crossings || []).map((p) => key(...p)))
      const controls = new Map(
        (data.controls || []).map(([x, z, id, type, sign, direction, value]) => [
          key(x, z),
          { id, type: type || sign, direction, value },
        ]),
      )
      const coords = new Map(),
        lights = new Set(data.signals.map((p) => key(...p)))
      const node = (x, z) => {
        const k = key(x, z)
        if (!coords.has(k)) {
          const v = {
            id: this.nodes.length,
            x,
            z,
            out: [],
            in: [],
            crossing: crossings.has(k),
            light: lights.has(k),
          }
          coords.set(k, v)
          this.nodes.push(v)
        }
        return coords.get(k)
      }
      const add = (from, to, road, reverse = false) => {
        const length = distance(from, to)
        if (length < 0.1) return
        const dx = (to.x - from.x) / length,
          dz = (to.z - from.z) / length
        const edge = {
          id: this.edges.length,
          lanes: 1,
          offset: 0,
          from,
          to,
          road,
          length,
          dx,
          dz,
          axis: Math.abs(dx) > Math.abs(dz) ? 0 : 1,
          seconds: length / road.speed,
        }
        // Respect explicit direction on two-way roads. One-way paths are already oriented.
        const marker = controls.get(key(to.x, to.z))
        if (
          marker &&
          (road.oneway ||
            !['forward', 'backward'].includes(marker.direction) ||
            reverse === (marker.direction === 'backward'))
        )
          edge.control = marker
        edge.signal = to.light && (!marker || !!edge.control)
        edge.lanes = reverse ? road.back : road.forward
        edge.offset = road.total / 2 - edge.lanes
        from.out.push(edge)
        to.in.push(edge)
        road.edges.push(edge)
        this.edges.push(edge)
      }
      for (const [
        name,
        rank,
        oneway,
        limit,
        path,
        allowed,
        id,
        tagged,
        f,
        b,
        level,
        speedTag,
        junction,
      ] of data.roads) {
        const total = Math.min(
          8,
          tagged || (f && b ? f + b : oneway ? (rank < 3 ? 2 : 1) : rank < 2 ? 4 : rank === 5 ? 1 : 2),
        )
        const forward = oneway
          ? total
          : Math.max(1, Math.min(total - 1, f || (b ? total - b : Math.ceil(total / 2))))
        const back = oneway ? 0 : Math.max(1, total - forward)
        const laneWidth = total === 1 ? 4.2 : rank < 3 ? 3.35 : 3.05
        const r = {
          name,
          rank,
          oneway,
          limit,
          path,
          total,
          forward,
          back,
          laneWidth,
          width: total * laneWidth + 0.55,
          tagged,
          speedTag,
          junction,
          level,
          id,
          speed: limit / 3.6,
          edges: [],
          index: this.roads.length,
        }
        this.roads.push(r)
        if (!allowed) continue
        if (name) {
          if (!this.names.has(name)) this.names.set(name, [])
          this.names.get(name).push(r)
        }
        for (let i = 2; i < path.length; i += 2) {
          const a = node(path[i - 2], path[i - 1]),
            b = node(path[i], path[i + 1])
          if (
            Math.abs(a.x) > data.bounds[0] ||
            Math.abs(a.z) > data.bounds[1] ||
            Math.abs(b.x) > data.bounds[0] ||
            Math.abs(b.z) > data.bounds[1]
          )
            continue
          add(a, b, r)
          if (!oneway) add(b, a, r, true)
        }
      }
      // Separate carriageways can sit closer together than nominal lane widths.
      // Fit opposing one-way ways to the available space, retaining a narrow median.
      for (const ways of this.names.values()) {
        for (const r of ways) {
          if (!r.oneway || r.rank > 3) continue
          for (const s of ways) {
            if (s.index <= r.index || !s.oneway || s.level !== r.level) continue
            for (const a of r.edges) {
              if (a.length < 6) continue
              for (const b of s.edges) {
                if (b.length < 6 || a.dx * b.dx + a.dz * b.dz > -0.985) continue
                const x = (a.from.x + a.to.x) / 2 - b.from.x,
                  z = (a.from.z + a.to.z) / 2 - b.from.z
                const along = x * b.dx + z * b.dz
                if (along < 0 || along > b.length) continue
                const gap = Math.abs(x * b.dz - z * b.dx)
                const fit = (2 * gap - 1.4) / (s.total + r.total)
                if (fit < 2.35 || fit > 3.55) continue
                for (const way of [r, s]) {
                  way.laneWidth = Math.min(way.laneWidth, fit)
                  way.width = way.laneWidth * way.total + 0.55
                }
              }
            }
          }
        }
      }
      this.signals = this.nodes.filter((n) => n.light && n.in.length)
      // Adjacent OSM stop lines often represent separate arms of one junction.
      this.junctions = []
      for (const n of this.signals) {
        let j = this.junctions.find((v) => distance(v, n) <= 52)
        if (!j) {
          j = { x: n.x, z: n.z, id: n.id, arms: [] }
          this.junctions.push(j)
        }
        j.arms.push(...n.in.filter((e) => e.signal))
        n.junction = j
      }
      this.pool = this.nodes.filter(
        (n) =>
          n.out.length &&
          n.in.length &&
          n.out.some((e) => e.road.rank <= 3) &&
          Math.abs(n.x) < 2900 &&
          Math.abs(n.z) < 2300,
      )
      this.center = this.pool.filter((n) => Math.abs(n.x) < 1250 && Math.abs(n.z) < 1200)
      this.cost = new Float64Array(this.nodes.length)
      this.seen = new Uint32Array(this.nodes.length)
      this.prev = []
      this.run = 0
    }
    // A single proposed connection is a virtual two-way link between existing nodes.
    // Crossings in the middle are deliberately grade-separated.
    link(a, b) {
      if (this.proposal) throw Error('Remove the current link first')
      const road = {
        name: 'Proposed link',
        index: -1,
        laneWidth: 3.35,
        total: 2,
        width: 7.25,
        rank: 2,
        speed: 50 / 3.6,
        limit: 50,
        edges: [],
        path: [a.x, a.z, b.x, b.z],
      }
      const length = distance(a, b)
      if (length < 1) throw Error('Select distinct nodes')
      for (const [from, to] of [
        [a, b],
        [b, a],
      ]) {
        const dx = (to.x - from.x) / length,
          dz = (to.z - from.z) / length
        const e = {
          id: this.edges.length,
          lanes: 1,
          offset: 0,
          from,
          to,
          road,
          length,
          dx,
          dz,
          axis: Math.abs(dx) > Math.abs(dz) ? 0 : 1,
          seconds: length / road.speed,
        }
        from.out.push(e)
        to.in.push(e)
        road.edges.push(e)
        this.edges.push(e)
      }
      this.proposal = road
    }
    unlink() {
      if (!this.proposal) return
      for (const e of this.proposal.edges) {
        e.from.out = e.from.out.filter((v) => v !== e)
        e.to.in = e.to.in.filter((v) => v !== e)
      }
      this.edges.length -= 2
      this.proposal = null
    }
    nearest(x, z) {
      let best = Infinity,
        hit
      for (const v of this.nodes) {
        if (!v.in.length || !v.out.length) continue
        const d = (x - v.x) ** 2 + (z - v.z) ** 2
        if (d < best) {
          best = d
          hit = v
        }
      }
      return hit
    }
    // A* with a straight-line lower bound on travel time. Search stamps avoid clearing arrays.
    route(start, end, closed = new Set(), penalty = null) {
      if (!start || !end || start === end) return []
      const q = new Heap(),
        stamp = ++this.run
      const { seen, cost, prev } = this
      cost[start.id] = 0
      seen[start.id] = stamp
      q.push(start, 0)
      while (q.a.length) {
        const u = q.pop()
        if (u === end) {
          const path = []
          for (let v = end; v !== start;) {
            const e = prev[v.id]
            path.push(e)
            v = e.from
          }
          return path.reverse()
        }
        for (const e of u.out) {
          if (closed.has(e.road.index)) continue
          const v = e.to,
            i = v.id
          const g = cost[u.id] + e.seconds * (penalty ? penalty(e) : 1)
          if (seen[i] === stamp && cost[i] <= g) continue
          seen[i] = stamp
          cost[i] = g
          prev[i] = e
          const dx = v.x - end.x,
            dz = v.z - end.z
          q.push(v, g + Math.sqrt(dx * dx + dz * dz) / 31)
        }
      }
      return null
    }
  }
  root.Metropolis = { Network, random, distance }
})(globalThis)
