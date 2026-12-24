// The whole city as a map while you drive. Drag, zoom, and tap where you want to go
;(function (M) {
  'use strict'
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
    CHUNK = 800
  class BigMap {
    constructor(view, places, go) {
      this.view = view
      this.places = places
      this.go = go
      this.box = document.querySelector('#city')
      this.canvas = this.box.querySelector('canvas')
      this.open = false
      this.scale = 0.35 // pixels for one metre
      this.chunks = new Map()
      const at = (x, z) => {
        const k = Math.floor(x / CHUNK) * 1000 + Math.floor(z / CHUNK)
        if (!this.chunks.has(k)) this.chunks.set(k, { x: Math.floor(x / CHUNK) * CHUNK, z: Math.floor(z / CHUNK) * CHUNK, roads: [new Path2D(), new Path2D(), new Path2D()], homes: new Path2D() })
        return this.chunks.get(k)
      }
      const line = (path, p) => {
        path.moveTo(p[0], p[1])
        for (let i = 2; i < p.length; i += 2) path.lineTo(p[i], p[i + 1])
      }
      const g = view.graph
      for (const r of [...g.flat, ...g.decks]) for (let i = 2; i < r.path.length; i += 2) line(at(r.path[i - 2], r.path[i - 1]).roads[r.rank <= 2 ? 0 : r.rank <= 4 ? 1 : 2], r.path.slice(i - 2, i + 2))
      for (const [, , p] of view.data.buildings) {
        const c = at(p[0], p[1]).homes
        line(c, p)
        c.closePath()
      }
      this.green = new Path2D()
      this.blue = new Path2D()
      this.rivers = new Path2D()
      for (const [k, p] of view.data.ground) {
        if (k === 'river' || k === 'stream') line(this.rivers, p)
        else if (k === 'park' || k === 'water') {
          const t = k === 'park' ? this.green : this.blue
          line(t, p)
          t.closePath()
        }
      }
      this.controls()
    }
    controls() {
      const c = this.canvas,
        points = new Map()
      let moved = 0,
        size = 0
      const spot = (e) => {
        const b = c.getBoundingClientRect()
        return { x: e.clientX - b.left, y: e.clientY - b.top }
      }
      c.addEventListener('pointerdown', (e) => {
        c.setPointerCapture(e.pointerId)
        points.set(e.pointerId, spot(e))
        if (points.size === 1) moved = 0
        size = 0
      })
      c.addEventListener('pointermove', (e) => {
        const was = points.get(e.pointerId)
        if (!was) return
        const now = spot(e)
        this.x -= (now.x - was.x) / this.scale / points.size
        this.z -= (now.y - was.y) / this.scale / points.size
        moved += Math.hypot(now.x - was.x, now.y - was.y)
        points.set(e.pointerId, now)
        if (points.size === 2) {
          const [a, b] = [...points.values()],
            l = Math.hypot(a.x - b.x, a.y - b.y)
          if (size) this.zoom(l / size, (a.x + b.x) / 2, (a.y + b.y) / 2)
          size = l
          moved = 99
        }
        this.follow = false
      })
      const up = (e) => {
        const p = points.get(e.pointerId)
        points.delete(e.pointerId)
        size = 0
        if (p && e.type === 'pointerup' && moved < 7 && !points.size) this.tap(p)
      }
      c.addEventListener('pointerup', up)
      c.addEventListener('pointercancel', up)
      c.addEventListener('wheel', (e) => (e.preventDefault(), this.zoom(Math.exp(-e.deltaY * 0.0014), spot(e).x, spot(e).y)), { passive: false })
      c.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false })
      this.box.querySelector('.in').onclick = () => this.zoom(1.6)
      this.box.querySelector('.out').onclick = () => this.zoom(1 / 1.6)
      this.box.querySelector('.me').onclick = () => (this.follow = true)
      this.box.querySelector('.close').onclick = () => this.show(false)
    }
    zoom(k, x = this.w / 2, y = this.h / 2) {
      const s = clamp(this.scale * k, 0.05, 3),
        dx = x - this.w / 2,
        dy = y - this.h / 2
      if (!this.follow) {
        this.x += dx / this.scale - dx / s
        this.z += dy / this.scale - dy / s
      }
      this.scale = s
    }
    show(on) {
      this.open = on
      this.box.hidden = !on
      this.follow = true
      if (on) this.box.querySelector('.close').focus({ preventScroll: true })
      else document.querySelector('#map').focus({ preventScroll: true })
    }
    tap(p) {
      const x = this.x + (p.x - this.w / 2) / this.scale,
        z = this.z + (p.y - this.h / 2) / this.scale
      // A place, when the tap was near its dot
      const near = this.places.map((l) => [Math.hypot(l[1] - x, l[2] - z) * this.scale, l]).sort((a, b) => a[0] - b[0])[0]
      if (near && near[0] < 24) return this.go(...near[1])
      const o = this.view.graph.nearest(x, z)
      const name = o?.out?.concat(o.in).map((e) => e.road.name).find(Boolean)
      this.go(name || 'the marked place', x, z)
    }
    draw(d, sim, night) {
      const c = this.canvas,
        k = Math.min(devicePixelRatio, 2),
        w = (this.w = c.clientWidth),
        h = (this.h = c.clientHeight),
        g = c.getContext('2d')
      if (!w) return
      if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) ((c.width = Math.round(w * k)), (c.height = Math.round(h * k)))
      if (this.follow) ((this.x = d.x), (this.z = d.z))
      const [bx, bz] = this.view.data.bounds
      this.x = clamp(this.x, -bx, bx)
      this.z = clamp(this.z, -bz, bz)
      const s = this.scale,
        x0 = this.x - w / 2 / s,
        x1 = this.x + w / 2 / s,
        z0 = this.z - h / 2 / s,
        z1 = this.z + h / 2 / s
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.fillStyle = night ? '#122033' : '#e6e8e1'
      g.fillRect(0, 0, c.width, c.height)
      g.setTransform(k * s, 0, 0, k * s, (w / 2 - this.x * s) * k, (h / 2 - this.z * s) * k)
      g.lineCap = g.lineJoin = 'round'
      const water = night ? '#17607a' : '#8cc7d3'
      g.fillStyle = night ? '#1a4a43' : '#bfd9ae'
      g.fill(this.green)
      g.fillStyle = g.strokeStyle = water
      g.fill(this.blue)
      g.lineWidth = Math.max(8, 1.6 / s)
      g.stroke(this.rivers)
      const seen = [...this.chunks.values()].filter((q) => q.x < x1 + 60 && q.x + CHUNK > x0 - 60 && q.z < z1 + 60 && q.z + CHUNK > z0 - 60)
      if (s > 0.42) {
        g.fillStyle = night ? '#223650' : '#d2d1c8'
        for (const q of seen) g.fill(q.homes)
      }
      const wide = [Math.max(13, 3.6 / s), Math.max(7.5, 2 / s), Math.max(4.6, 0.8 / s)]
      if (s > 0.18)
        for (const i of [2, 1, 0]) {
          g.strokeStyle = night ? '#0c1624' : '#aeb3b4'
          g.lineWidth = wide[i] + 2 / s
          for (const q of seen) g.stroke(q.roads[i])
        }
      for (const i of [2, 1, 0]) {
        if (i === 2 && s < 0.1) continue
        g.strokeStyle = night ? ['#c79a4b', '#6d829c', '#465a73'][i] : ['#f7c667', '#ffffff', s > 0.18 ? '#ffffff' : '#cfd1cc'][i]
        g.lineWidth = wide[i]
        for (const q of seen) g.stroke(q.roads[i])
      }
      if (d.goal && d.route) {
        g.beginPath()
        g.moveTo(d.x, d.z)
        for (const e of d.route.slice(d.leg)) g.lineTo(e.to.x, e.to.z)
        g.strokeStyle = '#ffffff'
        g.lineWidth = 10 / s
        g.stroke()
        g.strokeStyle = '#2f8dff'
        g.lineWidth = 6.5 / s
        g.stroke()
      }
      if (s > 0.25)
        for (const o of sim.cars) {
          if (o.blocked || o.parked) continue
          const x = o.e.from.x + o.e.dx * o.d,
            z = o.e.from.z + o.e.dz * o.d
          if (x < x0 || x > x1 || z < z0 || z > z1) continue
          g.fillStyle = o.v < 0.7 ? '#e5483c' : night ? '#ffe7a8' : '#3a4b5f'
          g.beginPath()
          g.arc(x, z, 2.6 / s, 0, 7)
          g.fill()
        }
      // Names and markers keep their size
      const at = (x, z) => [(x - this.x) * s + w / 2, (z - this.z) * s + h / 2]
      g.setTransform(k, 0, 0, k, 0, 0)
      g.font = '600 13px system-ui, sans-serif'
      g.textBaseline = 'middle'
      const taken = []
      for (const [name, x, z] of this.places) {
        const [a, b] = at(x, z)
        if (a < -20 || a > w + 20 || b < 0 || b > h) continue
        const l = g.measureText(name).width
        g.fillStyle = '#0d1826'
        g.beginPath()
        g.arc(a, b, 6, 0, 7)
        g.fill()
        g.fillStyle = '#5ce7cc'
        g.beginPath()
        g.arc(a, b, 3.4, 0, 7)
        g.fill()
        if (taken.some((t) => Math.abs(t[1] - b) < 18 && a < t[2] && a + l + 14 > t[0])) continue
        taken.push([a, b, a + l + 14])
        g.lineWidth = 4
        g.lineJoin = 'round'
        g.strokeStyle = night ? '#0c1624' : '#ffffff'
        g.strokeText(name, a + 11, b)
        g.fillStyle = night ? '#eaf1f8' : '#142232'
        g.fillText(name, a + 11, b)
      }
      if (d.goal) {
        const [a, b] = at(d.goal.x, d.goal.z)
        g.fillStyle = '#e5322d'
        g.strokeStyle = '#fff'
        g.lineWidth = 2.5
        g.beginPath()
        g.moveTo(a, b)
        g.bezierCurveTo(a - 4, b - 12, a - 12, b - 15, a - 12, b - 24)
        g.arc(a, b - 24, 12, Math.PI, 0)
        g.bezierCurveTo(a + 12, b - 15, a + 4, b - 12, a, b)
        g.fill()
        g.stroke()
        g.fillStyle = '#fff'
        g.beginPath()
        g.arc(a, b - 24, 4.5, 0, 7)
        g.fill()
      }
      const [a, b] = at(d.x, d.z)
      g.translate(a, b)
      g.rotate(d.angle)
      g.fillStyle = '#ff3b30'
      g.strokeStyle = '#fff'
      g.lineWidth = 2.5
      g.beginPath()
      g.moveTo(15, 0)
      g.lineTo(-10, 10)
      g.lineTo(-5, 0)
      g.lineTo(-10, -10)
      g.closePath()
      g.fill()
      g.stroke()
    }
  }
  Object.assign(M, { BigMap })
})(globalThis.Metropolis)
