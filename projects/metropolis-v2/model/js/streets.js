// Kerbs, lamps, signs, trees and the simple cars of the map view. Everything is worked out once per square of 96 metres
// and kept. When the view moves, the finished lists are only copied together
;(function (M, T) {
  'use strict'
  const S = 96
  const tints = new Map(),
    tone = new T.Color()
  const tint = (c) => {
    if (!tints.has(c)) tints.set(c, tone.set(c).toArray())
    return tints.get(c)
  }
  // What lies in which square
  function squares(data, graph) {
    const cells = new Map()
    const put = (kind, item, p, pad) => {
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9
      for (let i = 0; i < p.length; i += 2) {
        x0 = Math.min(x0, p[i])
        x1 = Math.max(x1, p[i])
        z0 = Math.min(z0, p[i + 1])
        z1 = Math.max(z1, p[i + 1])
      }
      for (let x = Math.floor((x0 - pad) / S); x <= Math.floor((x1 + pad) / S); x++)
        for (let z = Math.floor((z0 - pad) / S); z <= Math.floor((z1 + pad) / S); z++) {
          const k = x * 1000 + z
          let c = cells.get(k)
          if (!c) cells.set(k, (c = { ground: [], trees: [], flat: [], decks: [], edges: [], markers: [] }))
          if (c[kind].at(-1) !== item) c[kind].push(item)
        }
    }
    for (const a of data.ground) put('ground', a, a[1], 12)
    for (const t of data.trees) put('trees', t, t, 0)
    for (const kind of ['flat', 'decks'])
      for (const r of graph[kind]) for (let i = 2; i < r.path.length; i += 2) put(kind, r, r.path.slice(i - 2, i + 2), 16)
    for (const r of graph.flat) {
      let along = 0
      for (let i = 0; i < r.edges.length; i += r.oneway ? 1 : 2) {
        const e = r.edges[i]
        put('edges', { r, i, e, along }, [e.from.x, e.from.z, e.to.x, e.to.z], 6)
        along += e.length
      }
    }
    for (const m of graph.markers || []) put('markers', m, [m.x, m.z], 0)
    return cells
  }
  // A list of boxes (or balls, or patches) that can be copied into a mesh in one go
  class Batch {
    constructor() {
      this.m = []
      this.c = []
      this.count = 0
    }
    put(x, y, z, w, h, d, color, angle = 0) {
      const a = Math.cos(angle),
        b = Math.sin(angle)
      this.m.push(a * w, 0, b * w, 0, 0, h, 0, 0, -b * d, 0, a * d, 0, x, y, z, 1)
      this.c.push(...tint(color))
      this.count++
    }
    done() {
      this.m = new Float32Array(this.m)
      this.c = new Float32Array(this.c)
      return this
    }
  }
  function instances(scene, geometry, max, material = new T.MeshBasicMaterial()) {
    const m = new T.InstancedMesh(geometry, material, max)
    m.count = 0
    m.frustumCulled = false
    m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3)
    scene.add(m)
    const at = m.instanceMatrix.array,
      col = m.instanceColor.array
    at.fill(0)
    m.put = (x, y, z, w, h, d, color, angle = 0) => {
      if (m.count >= max) return
      const a = Math.cos(angle),
        b = Math.sin(angle),
        c = tint(color)
      let i = m.count * 16
      at[i] = a * w
      at[i + 2] = b * w
      at[i + 5] = h
      at[i + 8] = -b * d
      at[i + 10] = a * d
      at[i + 12] = x
      at[i + 13] = y
      at[i + 14] = z
      at[i + 15] = 1
      i = m.count++ * 3
      col[i] = c[0]
      col[i + 1] = c[1]
      col[i + 2] = c[2]
    }
    m.fill = (batches) => {
      m.count = 0
      for (const b of batches) {
        const n = Math.min(b.count, max - m.count)
        if (n <= 0) break
        at.set(n < b.count ? b.m.subarray(0, n * 16) : b.m, m.count * 16)
        col.set(n < b.count ? b.c.subarray(0, n * 3) : b.c, m.count * 3)
        m.count += n
      }
      m.commit()
    }
    // Only the used part travels to the graphics card
    m.commit = () => {
      for (const [a, size] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) {
        a.clearUpdateRanges()
        a.addUpdateRange(0, Math.max(1, m.count) * size)
        a.needsUpdate = true
      }
    }
    return m
  }
  // A leafy ball that is not quite round
  function crown(detail) {
    const g = new T.IcosahedronGeometry(1, detail),
      p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        k = 1 + 0.13 * Math.sin(x * 7.1 + y * 3.3) * Math.cos(z * 6.3 - y * 4.7)
      p.setXYZ(i, x * k, y * k, z * k)
    }
    g.computeVertexNormals()
    return g
  }
  // A crown of twigs: flat pictures that point in all directions, lit as one round thing
  function twigs() {
    const pos = [],
      nor = [],
      uv = [],
      rng = M.random(77),
      o = new T.Object3D(),
      v = new T.Vector3()
    for (let i = 0; i < 24; i++) {
      const y = 1 - (2 * (i + 0.5)) / 24,
        a = i * 2.39996,
        r = Math.sqrt(1 - y * y),
        d = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
        size = 0.62 + rng() * 0.2
      o.position.copy(d).multiplyScalar(0.55 + rng() * 0.14)
      o.lookAt(d.x * 3 + rng() - 0.5, d.y * 3 + rng() - 0.5, d.z * 3 + rng() - 0.5)
      o.rotateX((rng() - 0.5) * 1.1)
      o.rotateY((rng() - 0.5) * 1.1)
      o.rotateZ(rng() * 6)
      o.updateMatrix()
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        v.set(x * size, z * size, 0).applyMatrix4(o.matrix)
        pos.push(v.x, v.y, v.z)
        v.normalize().lerp(d, 0.4).normalize()
        nor.push(v.x, v.y, v.z)
        uv.push((x + 1) / 2, (z + 1) / 2)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    return g
  }
  class StreetScene {
    constructor(scene, view) {
      this.view = view
      this.phone = Math.min(innerWidth, innerHeight) < 600
      this.props = instances(scene, new T.BoxGeometry(), 14000)
      this.edges = instances(scene, new T.BoxGeometry(), 26000)
      this.trunks = instances(scene, new T.CylinderGeometry(0.34, 0.5, 1, 8, 1, true), 4000, new T.MeshLambertMaterial())
      this.crowns = [crown(0), crown(1)]
      this.leaves = instances(scene, this.crowns[0], 7000, new T.MeshLambertMaterial({ flatShading: true }))
      // Close to the car the trees have real leaves. They share the places of the plain ones, which step aside for them
      this.leafy = { value: 0 }
      this.leaves.material.onBeforeCompile = (s) => {
        s.uniforms.leafy = this.leafy
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform int leafy;').replace('#include <begin_vertex>', '#include <begin_vertex>\n if(gl_InstanceID<leafy)transformed*=0.;')
      }
      this.foliage = new T.InstancedMesh(twigs(), new T.MeshLambertMaterial({ alphaTest: 0.42, side: T.DoubleSide }), 7000)
      this.foliage.material.color.setRGB(3.3, 2.8, 2.9)
      this.foliage.instanceMatrix = this.leaves.instanceMatrix
      this.foliage.instanceColor = this.leaves.instanceColor
      this.foliage.count = 0
      this.foliage.frustumCulled = false
      // Leaves look the same from both sides
      this.foliage.material.onBeforeCompile = (s) => (s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'))
      scene.add(this.foliage)
      this.shade = new T.InstancedMesh(this.crowns[0], M.shadeMaterial(true), 7000)
      this.shade.instanceMatrix = this.leaves.instanceMatrix
      this.shade.frustumCulled = false
      this.shade.renderOrder = 21
      scene.add(this.shade)
      this.bulbs = instances(scene, new T.SphereGeometry(0.32, 8, 6), 1200)
      this.parts = instances(scene, new T.BoxGeometry(), 36000)
      // Light on the ground below the street lamps
      this.pools = instances(
        scene,
        new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        2500,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          stencilWrite: true,
          stencilFunc: T.EqualStencilFunc,
          stencilRef: 0,
          stencilFuncMask: 1,
          stencilWriteMask: 0,
          uniforms: { haze: M.air.haze },
          vertexShader: 'varying vec2 p; varying float far; void main(){ p=uv-.5; vec4 v=viewMatrix*instanceMatrix*vec4(position,1.); far=-v.z; gl_Position=projectionMatrix*v; }',
          fragmentShader: 'varying vec2 p; varying float far; uniform float haze; void main(){ float r=length(p)*2.; gl_FragColor=vec4(vec3(.30,.215,.115)*pow(max(0.,1.-r),1.6)*exp(-haze*haze*far*far),1.); }',
        }),
      )
      this.pools.renderOrder = 23
      this.all = [this.props, this.foliage, this.leaves, this.bulbs, this.edges, this.trunks, this.pools]
      this.made = new Map()
      this.signs = []
      this.posts = []
      this.parked = []
    }
    // Everything that stands in one square
    square(k) {
      const { view } = this,
        night = view.night,
        low = this.low,
        name = k + (night ? 'n' : 'd') + (low ? 'l' : 'h')
      const old = this.made.get(name)
      if (old) return old
      const c = view.cells.get(k),
        graph = view.graph,
        out = { props: new Batch(), edges: new Batch(), leaves: new Batch(), pools: new Batch(), trunks: new Batch(), signs: [], posts: [], parked: [] }
      const x0 = Math.floor((k + 500) / 1000) * S,
        z0 = (k - Math.floor((k + 500) / 1000) * 1000) * S
      const inside = (x, z) => x >= x0 && x < x0 + S && z >= z0 && z < z0 + S
      const p = out.props
      for (const { r, i, e, along } of c?.edges || []) {
        if (r.rank > 4) continue
        const { from: a, to: b, length: l, dx, dz } = e,
          h = r.width / 2,
          { left, right } = M.span(r, i)
        // Raised kerbs, open at crossings and where another street joins
        const lo = Math.max(left, a.crossing ? 2.2 : 0),
          hi = Math.min(right, b.crossing ? l - 2.2 : l)
        if (hi - lo > 0.45 && (r.level || 0) >= 0) {
          const n = Math.max(1, Math.round((hi - lo) / 1.5)),
            cell = (hi - lo) / n
          for (const side of [-1, 1]) {
            if (r.oneway && side < 0 && r.total > 1) continue
            const off = side * (h + 0.18),
              at = (s) => [a.x + dx * s - dz * off, a.z + dz * s + dx * off]
            for (let j = 0, from = -1; j <= n; j++) {
              let ok = j < n
              if (ok) {
                const q = at(lo + (j + 0.5) * cell)
                ok = inside(...q) && !graph.over(...q, 0, true).some((o) => o.e !== e && !o.e.high && Math.abs(o.side) < o.e.road.width / 2 - 0.1)
              }
              if (ok && from < 0) from = j
              if (ok || from < 0) continue
              const [x, z] = at(lo + ((from + j) / 2) * cell),
                len = (j - from) * cell,
                t = Math.atan2(dz, dx)
              out.edges.put(x, 0.12, z, len, 0.14, 0.34, night ? '#445369' : '#888984', t)
              out.edges.put(x, 0.205, z, len, 0.03, 0.34, night ? '#5c6a7a' : low ? '#aaa69c' : '#d3cec1', t)
              from = -1
            }
          }
        }
        // Parked cars, half on the pavement as usual here. Only where there is really room for them
        if (low && this.solid && (r.level || 0) === 0 && r.rank >= 3 && !e.high)
          for (const side of r.oneway ? [1] : [1, -1])
            for (let s = Math.max(left, 5) + 3, n = 0; s < Math.min(right, l - 5) - 3; s += 6.4, n++) {
              if (M.dice(Math.round(a.x * 3 + 90000), Math.round(a.z * 3 + 90000), n * 2 + (side > 0 ? 1 : 0)) > (r.rank === 5 ? 0.3 : 0.4)) continue
              const off = side * (h + 0.95),
                x = a.x + dx * s - dz * off,
                z = a.z + dz * s + dx * off
              if (!inside(x, z) || (e.from.crossing && s < 9) || (e.to.crossing && l - s < 9)) continue
              if ([-2.6, 0, 2.6].some((k) => this.solid.push(x + dx * k, z + dz * k, 0, 1.15) || this.solid.wet(x + dx * k, z + dz * k) || graph.over(x + dx * k, z + dz * k, 0.4, true).some((o) => o.e.road !== r && Math.abs(o.side) < o.e.road.width / 2 + 0.9))) continue
              const id = Math.floor(M.dice(Math.round(x * 4 + 90000), Math.round(z * 4 + 90000), 5) * 4096)
              out.parked.push({ x, z, angle: Math.atan2(dz, dx) + (side < 0 ? Math.PI : 0), c: { id: id % 9 === 4 ? id + 1 : id, idle: true, v: 0, kind: 'car' } })
            }
        if ((r.level || 0) === 0 && r.rank < 4)
          for (let s = 15 + ((32 - (along % 32)) % 32); s < l - 3; s += 32) {
            const side = (r.oneway || Math.floor((s + along) / 32) % 2 ? 1 : -1) * (h + 0.8),
              x = a.x + dx * s - dz * side,
              z = a.z + dz * s + dx * side
            if (!inside(x, z)) continue
            const u = -dz * Math.sign(side),
              v = dx * Math.sign(side)
            p.put(x, 3, z, 0.16, 6, 0.16, '#526173')
            p.put(x - u, 6, z - v, 0.18, 0.14, 2.2, '#77899a', Math.atan2(-u, v))
            p.put(x - 2 * u, 5.91, z - 2 * v, 0.68, 0.2, 0.68, night ? '#fff2ba' : '#dae3e9')
            if (night) out.pools.put(x - 2 * u, 0.02, z - 2 * v, 24, 1, 24, '#ffffff')
            out.posts.push([x - 2 * u, z - 2 * v])
          }
        for (const arm of r.oneway ? [e] : [e, r.edges[i + 1]]) {
          if (!arm?.signal) continue
          const d = Math.min(arm.length * 0.8, 3.6),
            x = arm.to.x - arm.dx * d - arm.dz * (h + 0.5),
            z = arm.to.z - arm.dz * d + arm.dx * (h + 0.5)
          if (!inside(x, z)) continue
          out.signs.push([x, z, arm])
          p.put(x, 1.7, z, 0.18, 3.4, 0.18, '#788488')
          p.put(x, 3.45, z, 0.58, 1.3, 0.58, '#101824')
        }
      }
      for (const m of c?.markers || []) if (m.kind !== 'traffic_signals' && inside(m.x, m.z)) p.put(m.x, 1.36, m.z, 0.105, 2.72, 0.105, '#96a4ad')
      for (const [a, b] of c?.trees || []) {
        if (!inside(a, b) || graph.onDeck(a, b)) continue
        // At street level the crowns are smaller and higher, so they do not hang in front of the car
        const h = (2.1 + Math.abs(Math.sin(a * b)) * 1.8) * (low ? 0.74 : 1),
          up = low ? 1.5 : 0
        out.trunks.put(a, 2 + up / 2, b, 0.36, 4 + up, 0.36, low && !night ? ['#6f6455', '#7c7263', '#5f564a'][Math.floor(a * 7 + b) & 1] : '#52493c')
        out.leaves.put(a, h + 2 + up, b, h, h * 1.24, h, night ? '#1d6156' : '#54854b')
        out.leaves.put(a - 0.4, h * 1.6 + 2 + up, b - 0.6, h * 0.79, h * 0.79, h * 0.79, night ? '#2f7868' : '#80a858')
      }
      for (const n of ['props', 'edges', 'leaves', 'trunks', 'pools']) out[n].done()
      if (this.made.size > 1600) this.made.clear()
      this.made.set(name, out)
      return out
    }
    // Furnish everything within so many metres. Says true while there is more to do
    furnish(x, z, reach, budget = 4) {
      const until = performance.now() + budget,
        list = []
      for (let i = Math.floor((x - reach) / S); i <= Math.floor((x + reach) / S); i++)
        for (let j = Math.floor((z - reach) / S); j <= Math.floor((z + reach) / S); j++)
          if (this.view.cells.has(i * 1000 + j)) list.push([i * 1000 + j, Math.hypot((i + 0.5) * S - x, (j + 0.5) * S - z)])
      const near = list.filter((a) => a[1] < reach + S * 0.7).sort((a, b) => a[1] - b[1])
      const parts = []
      let more = false
      const tail = (this.view.night ? 'n' : 'd') + (this.low ? 'l' : 'h')
      for (const [k, far] of near) {
        const part = this.made.get(k + tail) || (performance.now() < until ? this.square(k) : null)
        if (part) ((part.far = far), parts.push(part))
        else more = true
      }
      const key = near.length + tail + ':' + parts.length + ':' + (near[0]?.[0] || 0)
      if (key !== this.key && (!more || performance.now() - (this.filled || 0) > 140)) {
        this.key = key
        this.filled = performance.now()
        this.fine = this.low || near.length < 40
        this.leaves.geometry = this.shade.geometry = this.crowns[this.fine ? 1 : 0]
        for (const n of ['props', 'edges', 'leaves', 'trunks', 'pools']) this[n].fill(parts.map((a) => a[n]))
        this.shade.count = this.leaves.count
        const real = this.low && M.leaf.value
        if (real && !this.foliage.material.map) ((this.foliage.material.map = M.leaf.value), (this.foliage.material.needsUpdate = true))
        this.foliage.count = this.leafy.value = real ? Math.min(this.leaves.count, parts.reduce((n, a) => n + (a.far < (this.phone ? 75 : 130) ? a.leaves.count : 0), 0)) : 0
        this.signs = parts.flatMap((a) => a.signs)
        this.posts = parts.flatMap((a) => a.posts)
        this.parked = parts.flatMap((a) => a.parked)
      }
      return more
    }
    update(view, sim) {
      const { x, z } = view.target
      const extent = view.mpp * Math.hypot(view.w, view.h / Math.sin((view.pitch * Math.PI) / 180))
      const active = extent < 1400
      for (const m of this.all) m.visible = active
      this.shade.visible = active
      this.pools.visible = active && view.night
      this.parts.count = 0
      this.reach = extent * 0.55
      if (!active) return false
      this.low = false
      if (this.furnish(x, z, Math.min(560, extent * 0.5))) view.dirty = view.more = true
      this.lamps(sim, this.signs)
      return true
    }
    lamps(sim, signs) {
      this.bulbs.count = 0
      for (const [a, b, e] of signs) {
        const phase = sim.signal(e.to.junction)
        const lit = phase.phase !== e.axis || phase.state === 'clear' ? 0 : phase.state === 'amber' ? 1 : 2
        for (let i = 0; i < 3; i++) this.bulbs.put(a, 3.98 - i * 0.49, b, 1.1, 0.72, 1.1, lit === i ? ['#ff393d', '#ffbc22', '#36ffaa'][i] : '#202d34')
      }
      this.bulbs.commit()
    }
    car(c, x, z, angle, night, base = 0) {
      const bus = c.kind === 'bus',
        l = bus ? 10 : 4.35,
        w = bus ? 2.45 : 1.84
      const color = bus
        ? '#379ee5'
        : ['#e8ecf0', '#6384af', '#dc604a', '#99b9c5', '#dec183', '#516581', '#ece4d6'][c.id % 7]
      const dx = Math.cos(angle),
        dz = Math.sin(angle)
      const part = (s, y, k, a, b, d, t) =>
        this.parts.put(x + s * dx - k * dz, y + base, z + s * dz + k * dx, a, b, d, t, angle)
      part(0, 0.27, 0, l - 0.34, 0.36, w + 0.04, '#121b28')
      part(0, 0.72, 0, l, 0.82, w, color)
      part(-0.18, bus ? 1.74 : 1.24, 0, bus ? 9.9 : 2.82, bus ? 1.38 : 0.64, w - 0.12, '#18293a')
      part(-0.22, bus ? 2.52 : 1.59, 0, bus ? 10 : 2.09, 0.17, w - 0.22, color)
      for (const k of [-1, 1]) {
        part(l / 2, 0.8, k * w * 0.33, 0.13, 0.24, 0.44, night ? '#fff5bb' : '#f0f5f6')
        part(-l / 2, 0.81, k * w * 0.33, 0.14, 0.26, 0.48, c.v < 1 ? '#ff3725' : '#a82d2d')
        for (const s of [-1, 1]) part(s * l * 0.32, 0.46, k * w * 0.47, 0.68, 0.59, 0.23, '#101823')
      }
    }
  }
  Object.assign(M, { squares, StreetScene })
})(globalThis.Metropolis, THREE)
