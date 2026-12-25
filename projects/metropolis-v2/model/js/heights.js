// Which roads go over and which go under. OpenStreetMap only says "this part is a bridge" or "this part is a tunnel", not
// how high it is. So: find every place where two roads cross without meeting, keep them CLEAR metres apart there, and let
// the roads on both sides climb or fall evenly to the ground.
;(function (M) {
  'use strict'
  const CLEAR = 6,
    RAMP = 115 // metres of road used to get from the ground to a crossing, so about 5% steep
  function crossings(graph) {
    const cell = new Map(),
      found = [],
      seen = new Set()
    graph.edges.forEach((e, i) => {
      if (graph.edges[i - 1]?.road === e.road && graph.edges[i - 1].to === e.from && graph.edges[i - 1].from === e.to) return // the way back
      const x0 = Math.floor(Math.min(e.from.x, e.to.x) / 60),
        x1 = Math.floor(Math.max(e.from.x, e.to.x) / 60),
        z0 = Math.floor(Math.min(e.from.z, e.to.z) / 60),
        z1 = Math.floor(Math.max(e.from.z, e.to.z) / 60)
      for (let x = x0; x <= x1; x++)
        for (let z = z0; z <= z1; z++) {
          const k = x * 4096 + z
          if (!cell.has(k)) cell.set(k, [])
          cell.get(k).push(e)
        }
    })
    for (const group of cell.values()) {
      if (!group.some((e) => e.road.level)) continue
      for (const a of group) {
        if (!a.road.level) continue
        for (const b of group) {
          if (b.road === a.road) continue
          const key = Math.min(a.id, b.id) * 400000 + Math.max(a.id, b.id)
          if (seen.has(key)) continue
          seen.add(key)
          const d = a.dx * b.dz - a.dz * b.dx
          if (Math.abs(d) < 0.02) continue
          const x = b.from.x - a.from.x,
            z = b.from.z - a.from.z
          const s = (x * b.dz - z * b.dx) / d,
            t = (x * a.dz - z * a.dx) / d
          if (s < 0.3 || t < 0.3 || s > a.length - 0.3 || t > b.length - 0.3) continue
          const [up, low] = a.road.level > b.road.level ? [a, b] : [b, a]
          found.push({ up, low, x: a.from.x + a.dx * s, z: a.from.z + a.dz * s, same: a.road.level === b.road.level })
        }
      }
    }
    // Two tunnels can cross each other as well. The map does not say which one is deeper, so the narrower one goes below,
    // and with equal widths the one that crosses the most others
    const same = found.filter((c) => c.same),
      times = (e) => same.filter((c) => c.up.road === e.road || c.low.road === e.road).length
    const deep = (e) => times(e) - 10 * e.road.width
    for (const c of same) if (deep(c.up) > deep(c.low)) [c.up, c.low] = [c.low, c.up]
    return found
  }
  function settle(graph, target) {
    // How far is every node from the nearest crossing, along the road?
    const far = new Map(),
      queue = []
    // A deep place needs a longer ramp, so it starts the count further back
    for (const [n, h] of target) if (h) (far.set(n, Math.min(0, RAMP - (RAMP * Math.abs(h)) / CLEAR)), queue.push(n))
    const around = (n) => [...n.out.map((e) => [e.to, e.length]), ...n.in.map((e) => [e.from, e.length])]
    while (queue.length) {
      queue.sort((a, b) => far.get(b) - far.get(a))
      const n = queue.pop(),
        d = far.get(n)
      for (const [m, l] of around(n)) {
        if (d + l >= (far.get(m) ?? RAMP)) continue
        if (!far.has(m)) queue.push(m)
        far.set(m, d + l)
      }
    }
    // Between the crossings and the ground every node takes the average of its neighbours. That gives an even slope.
    // At a crossing the height is only a limit: a road may go deeper there if it needs to
    const free = [...far.keys()].filter((n) => target.get(n) !== 0)
    for (const n of graph.nodes) n.y = target.get(n) || 0
    const street = free.map((n) => [...n.out, ...n.in].some((e) => e.road.level >= 0))
    const links = free.map((n) => around(n).map(([m, l]) => [m, 1 / Math.max(1, l)]))
    for (let k = 0; k < 1500; k++)
      free.forEach((n, i) => {
        let sum = 0,
          weight = 0
        for (const [m, w] of links[i]) {
          sum += m.y * w
          weight += w
        }
        const limit = target.get(n),
          mean = sum / weight
        // Only a real tunnel goes deeper than one level
        if (street[i]) n.y = Math.max(-CLEAR, limit < 0 ? Math.min(limit, mean) : limit > 0 ? Math.max(limit, mean) : mean)
        else n.y = limit === undefined ? mean : limit < 0 ? Math.min(limit, mean) : Math.max(limit, mean)
      })
  }
  function lift(graph) {
    const target = new Map()
    graph.grades = crossings(graph)
    const want = (e, h) => {
      for (const n of [e.from, e.to]) if (!target.has(n) || Math.abs(target.get(n)) < Math.abs(h)) target.set(n, h)
    }
    // Does this road lead into a tunnel within a short distance?
    const ramp = (e) => {
      if (e.road.rank > 1 || e.road.level < 0) return false
      const look = (n, side, left) =>
        left > 0 && n[side].length < 3 && n[side].some((o) => o.road.rank < 2 && (o.road.level < 0 || look(side === 'out' ? o.to : o.from, side, left - o.length)))
      return look(e.to, 'out', 90) || look(e.from, 'in', 90)
    }
    for (const c of graph.grades) {
      // A small street over the ring road stays level and the ring road dips. So does everything marked as a tunnel.
      // Otherwise the upper road is the one that climbs
      c.dips = c.low.road.level < 0 || (c.low.road.rank === 0 && c.up.road.rank > 0)
      if (c.dips) {
        want(c.low, c.same ? -2 * CLEAR : -CLEAR)
        // The upper road stays level, unless it is itself on its way down into an underpass
        if (c.same || !ramp(c.up)) want(c.up, c.same ? -CLEAR : 0)
      } else {
        want(c.up, CLEAR)
        want(c.low, 0)
      }
    }
    settle(graph, target)
    // Where a road is caught between two crossings, the lower one gives way
    for (let round = 0, tight = true; tight && round < 10; round++) {
      tight = false
      for (const c of graph.grades) {
        const at = (e) => height(e, Math.hypot(c.x - e.from.x, c.z - e.from.z))
        if (at(c.up) - at(c.low) > CLEAR - 0.9) continue
        tight = true
        for (const n of [c.low.from, c.low.to]) target.set(n, Math.min(n.y, at(c.up) - CLEAR))
      }
      if (tight) settle(graph, target)
    }
    for (const n of graph.nodes) if (Math.abs(n.y) < 0.12) n.y = 0
    for (const e of graph.edges) e.high = Math.abs(e.from.y) > 0.3 || Math.abs(e.to.y) > 0.3
    index(graph)
    // The ground picture may only show the flat parts, so roads are cut into pieces
    // Trees that the map puts on a ramp or in an underpass are left out
    const near = new Set()
    for (const e of graph.edges)
      if (e.high) for (let d = 0; d <= e.length; d += 4) near.add(Math.round((e.from.x + e.dx * d) / 8) * 9001 + Math.round((e.from.z + e.dz * d) / 8))
    graph.onDeck = (x, z) => near.has(Math.round(x / 8) * 9001 + Math.round(z / 8))
    graph.flat = []
    graph.decks = []
    for (const r of graph.roads) {
      if (!r.edges.some((e) => e.high)) {
        graph.flat.push(r)
        continue
      }
      const step = r.oneway ? 1 : 2
      let piece = null
      for (let i = 0; i < r.edges.length; i += step) {
        const e = r.edges[i]
        if (!piece || piece.high !== e.high || piece.end !== e.from) {
          if (piece) piece.cut = [piece.cut?.[0], piece.high !== e.high]
          // Where a ramp begins, the flat picture must end straight and not with a round end
          piece = Object.assign(Object.create(r), { high: e.high, edges: [], path: [e.from.x, e.from.z], cut: [!!piece && piece.end === e.from, false] })
          ;(e.high ? graph.decks : graph.flat).push(piece)
        }
        piece.edges.push(...r.edges.slice(i, i + step))
        piece.path.push(e.to.x, e.to.z)
        piece.end = e.to
      }
    }
    joints(graph)
  }
  // Where a road changes its width or splits, the wide end runs smoothly into the narrow ones
  const TAPER = 14
  function joints(graph) {
    const at = new Map()
    for (const p of [...graph.flat, ...graph.decks]) {
      if (!p.edges.length) continue
      const last = p.edges.at(p.oneway ? -1 : -2) || p.edges[0],
        first = p.edges[0]
      p.skip = [0, 0]
      p.widen = [0, 0]
      p.hulls = []
      ;[
        [first.from, first.dx, first.dz, first],
        [last.to, -last.dx, -last.dz, last],
      ].forEach(([n, dx, dz, e], end) => {
        if (!at.has(n)) at.set(n, [])
        at.get(n).push({ p, end, dx, dz, e, n })
      })
    }
    for (const [n, ends] of at) {
      if (ends.length < 2 || n.out.length + n.in.length > ends.reduce((k, a) => k + (a.p.oneway ? 1 : 2), 0)) continue
      const wide = ends.reduce((a, b) => (b.p.width > a.p.width ? b : a)),
        rest = ends.filter((a) => a !== wide)
      if (rest.some((a) => a.dx * wide.dx + a.dz * wide.dz > -0.5)) continue
      if (rest.every((a) => a.p.width > wide.p.width - 0.3)) {
        if (rest.length < 2) continue
      }
      if (!wide.p.high) {
        wide.p.cut = [wide.p.cut?.[0], wide.p.cut?.[1]]
        wide.p.cut[wide.end] = true
      }
      for (const a of rest) {
        const l = Math.min(TAPER, a.e.length)
        if (a.p.high) {
          if (rest.length === 1) a.p.widen[a.end] = wide.p.width / 2
          continue
        }
        a.p.skip[a.end] = l
        if (!wide.p.high) wide.p.hulls.push({ x: n.x, z: n.z, ax: -wide.dx, az: -wide.dz, bx: a.dx, bz: a.dz, l, w: a.p.width })
      }
    }
  }
  // How far the surface of a road reaches from its middle, with the pavement
  const reach = (e) => e.road.width / 2 + (e.high ? (e.road.rank < 4 ? 1.1 : 0.5) : e.road.rank < 4 ? 2 : 0.8)
  // Every road surface at a point: which road, how high, how far from its middle
  function index(graph) {
    const cell = new Map(),
      SIZE = 24
    for (const r of graph.roads)
      for (let i = 0; i < r.edges.length; i += r.oneway ? 1 : 2) {
        const e = r.edges[i],
          w = reach(e) + 1
        for (let x = Math.floor((Math.min(e.from.x, e.to.x) - w) / SIZE); x <= Math.floor((Math.max(e.from.x, e.to.x) + w) / SIZE); x++)
          for (let z = Math.floor((Math.min(e.from.z, e.to.z) - w) / SIZE); z <= Math.floor((Math.max(e.from.z, e.to.z) + w) / SIZE); z++) {
            const k = x * 4096 + z
            if (!cell.has(k)) cell.set(k, [])
            cell.get(k).push(e)
          }
      }
    // pad: how much wider the road counts. ends: also count the round end of a road
    graph.over = (x, z, pad = 0, ends = false) => {
      const list = cell.get(Math.floor(x / SIZE) * 4096 + Math.floor(z / SIZE)),
        found = []
      if (list)
        for (const e of list) {
          const u = x - e.from.x,
            v = z - e.from.z
          let d = u * e.dx + v * e.dz,
            side = v * e.dx - u * e.dz
          if (d < 0 || d > e.length) {
            if (!ends && (d < -0.4 || d > e.length + 0.4)) continue
            const k = d < 0 ? 0 : e.length
            const away = Math.hypot(side, d - k)
            side = away * (Math.sign(side) || 1)
            d = k
          }
          if (Math.abs(side) < reach(e) + pad) found.push({ e, d, side, h: height(e, d) })
        }
      return found
    }
  }
  // Drawn roads are a little wider than some real ones, so a mapped tree can end up in a lane. Move it to the pavement
  function plant(graph, trees) {
    return trees.flatMap(([x, z, ...more]) => {
      for (let i = 0; i < 3; i++) {
        const o = graph.over(x, z).filter((o) => Math.abs(o.side) < o.e.road.width / 2 + 0.9).sort((a, b) => Math.abs(b.side) - Math.abs(a.side))[0]
        if (!o) return [[x, z, ...more]]
        if (o.e.high) return []
        const k = (Math.sign(o.side) || 1) * (o.e.road.width / 2 + 1.35) - o.side
        x -= o.e.dz * k
        z += o.e.dx * k
      }
      return []
    })
  }
  const height = (e, d) => e.from.y + ((e.to.y - e.from.y) * Math.max(0, Math.min(e.length, d))) / e.length
  Object.assign(M, { lift, height, reach, plant, CLEAR })
})(globalThis.Metropolis)
