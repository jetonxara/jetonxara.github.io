// The camera: a point on the ground, a direction, a tilt and a distance. Everything the visitor does moves the goal, and the
// picture follows softly
;(function () {
  'use strict'
  const MT = (window.MT ||= {}), { clamp, mix } = MT, R = Math.PI / 180
  const turn = (a, b) => ((b - a + 540) % 360) - 180, ease = (t) => t * t * t * (t * (6 * t - 15) + 10)
  class Director {
    constructor(city, el) {
      this.city = city
      this.el = el
      this.now = { e: 0, n: 0, u: 0, h: 0, p: -30, d: 900, roll: 0 }
      this.goal = { ...this.now }
      this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches
      this.hands()
    }
    set(s) { Object.assign(this.now, s); Object.assign(this.goal, s) }
    // Glide to a view. Long ways rise a little on the way
    to(s, seconds = 3.2) {
      this.orbit = 0
      this.follow = null
      const a = { ...this.now }, b = { ...this.goal, ...s }, way = Math.hypot(b.e - a.e, b.n - a.n)
      a.h = b.h - turn(a.h, b.h)
      this.move = { a, b, t: 0, s: this.calm ? 0.01 : seconds * clamp(0.65 + way / 2600, 0.65, 1.7), rise: clamp(way / Math.max(a.d, b.d) / 3, 0, 0.75) }
      this.city.prepare?.({ ...b })
      return new Promise((ok) => (this.move.done = ok))
    }
    stop() { const m = this.move; this.city.prepare?.(null); this.move = null; this.orbit = 0; m?.done?.(false) }
    axes(s) { const h = s.h * R, p = s.p * R; return { f: [Math.sin(h) * Math.cos(p), Math.cos(h) * Math.cos(p), Math.sin(p)], r: [Math.cos(h), -Math.sin(h), 0], t: [-Math.sin(h) * Math.sin(p), -Math.cos(h) * Math.sin(p), Math.cos(p)] } }
    // The point of the ground below a place on the screen
    point(x, y, s = this.goal) {
      const w = this.el.clientWidth, h = this.el.clientHeight, fov = this.city.scene.camera.frustum.fov, k = Math.tan(fov / 2) / Math.max(w, h) * 2, { f, r, t } = this.axes(s), a = (x - w / 2) * k, b = (h / 2 - y) * k
      const d = [0, 1, 2].map((i) => f[i] + r[i] * a + t[i] * b), z = -Math.min(d[2], -0.06), up = -s.d * f[2], q = Math.min(up / z, s.d * 5)
      return [s.e - f[0] * s.d + d[0] * q, s.n - f[1] * s.d + d[1] * q]
    }
    bound() { const g = this.goal; g.e = clamp(g.e, -6000, 6000); g.n = clamp(g.n, -5200, 5200); g.d = clamp(g.d, 70, 9500); g.p = clamp(g.p, -89, -4) }
    zoom(k, x = this.el.clientWidth / 2, y = this.el.clientHeight / 2) {
      const g = this.goal, a = this.point(x, y), d = g.d
      g.d = clamp(g.d * k, 70, 9500)
      const b = this.point(x, y), c = clamp(Math.abs(Math.log(g.d / d)) * 9, 0, 1)
      g.e += clamp(a[0] - b[0], -d, d) * c; g.n += clamp(a[1] - b[1], -d, d) * c
      this.bound()
    }
    pan(dx, dy) { const w = this.el.clientWidth / 2, h = this.el.clientHeight / 2, a = this.point(w, h), b = this.point(w + dx, h + dy); this.goal.e += a[0] - b[0]; this.goal.n += a[1] - b[1]; this.bound() }
    spin(dx, dy) { this.goal.h -= dx * 0.25; this.goal.p = clamp(this.goal.p - dy * 0.18, -89, -4) }
    touch() { this.stop(); this.follow = null; this.onTouch?.() }
    hands() {
      const { el } = this, on = new Map()
      let moved = 0
      el.oncontextmenu = (e) => e.preventDefault()
      el.addEventListener('wheel', (e) => { e.preventDefault(); if (this.locked) return; if (this.follow) { this.follow.d = clamp(this.follow.d * Math.exp(e.deltaY * 0.001), 40, 900); return } this.touch(); this.zoom(Math.exp(clamp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0012), -0.5, 0.5)), e.offsetX, e.offsetY) }, { passive: false })
      el.addEventListener('pointerdown', (e) => { if (this.locked) return; try { el.setPointerCapture(e.pointerId) } catch {} on.set(e.pointerId, [e.clientX, e.clientY]); if (on.size === 1) moved = 0; el.classList.add('held') })
      el.addEventListener('pointermove', (e) => {
        const p = on.get(e.pointerId)
        if (!p || this.locked) return
        const x = e.clientX, y = e.clientY, dx = x - p[0], dy = y - p[1]
        moved += Math.abs(dx) + Math.abs(dy)
        if (moved < 5) return
        if (on.size === 1) {
          if (this.follow) this.follow.turn = (this.follow.turn || 0) - dx * 0.25
          else { this.touch(); e.buttons === 2 || e.buttons === 4 || e.shiftKey || e.ctrlKey ? this.spin(dx, dy) : this.pan(dx * 1.0, dy * 1.0) }
        } else if (on.size === 2) {
          this.touch()
          const o = [...on].find(([i]) => i !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(x - o[0], y - o[1]), w = Math.atan2(y - o[1], x - o[0]) - Math.atan2(p[1] - o[1], p[0] - o[0]), mx = (x + o[0]) / 2, my = (y + o[1]) / 2
          this.zoom(clamp(a / Math.max(20, b), 0.7, 1.4), mx, my)
          this.goal.h -= (Math.atan2(Math.sin(w), Math.cos(w)) / R)
          if (Math.abs(b - a) < Math.abs(dy) * 0.5) this.goal.p = clamp(this.goal.p - dy * 0.12, -89, -4)
          else this.pan(dx / 2, dy / 2)
        }
        p[0] = x; p[1] = y
      })
      const up = (e) => { if (!on.delete(e.pointerId)) return; if (!on.size) el.classList.remove('held'); if (moved < 5 && e.type === 'pointerup' && !on.size) this.onTap?.(e.clientX, e.clientY) }
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
      el.addEventListener('dblclick', (e) => { if (this.locked || this.follow) return; this.touch(); const [a, b] = this.point(e.offsetX, e.offsetY); this.to({ e: a, n: b, d: Math.max(110, this.goal.d * 0.5) }, 1.3) })
    }
    update(dt) {
      const { now, goal, city } = this
      if (this.follow) {
        const f = this.follow, v = f.where()
        if (!v) { this.follow = null; this.onLost?.() }
        else { goal.e = v.e; goal.n = v.n; goal.u = v.u + 2; goal.d = f.d; goal.p = f.p ?? -17; goal.h = 90 - v.a / R + (f.turn || 0); const k = 1 - Math.exp(-dt * 7), s = 1 - Math.exp(-dt * 1.8); now.e += (goal.e - now.e) * k; now.n += (goal.n - now.n) * k; now.u += (goal.u - now.u) * k; now.h += turn(now.h, goal.h) * s; now.p += (goal.p - now.p) * s; now.d *= Math.exp(Math.log(goal.d / now.d) * s) }
      } else if (this.move) {
        const m = this.move
        m.t = Math.min(1, m.t + dt / m.s)
        const k = ease(m.t), a = m.a, b = m.b
        for (const q of ['e', 'n', 'u', 'h', 'p']) now[q] = mix(a[q], b[q], k)
        now.d = Math.exp(mix(Math.log(a.d), Math.log(b.d), k)) * (1 + m.rise * Math.sin(Math.PI * k))
        Object.assign(goal, now)
        if (m.t === 1) { Object.assign(goal, b); this.move = null; this.city.prepare?.(null); m.done(true) }
      } else {
        if (this.orbit && !this.calm) goal.h += this.orbit * dt
        const k = 1 - Math.exp(-dt * 8)
        for (const q of ['e', 'n', 'p']) now[q] += (goal[q] - now[q]) * k
        now.u += (goal.u - now.u) * (1 - Math.exp(-dt * 2.5))
        now.h += turn(now.h, goal.h) * k
        now.d *= Math.exp(Math.log(goal.d / now.d) * k)
      }
      now.roll += ((goal.roll || 0) - now.roll) * (1 - Math.exp(-dt * 4))
      // The ground is not flat: keep the point of view on it, and the camera above it
      this.tick = (this.tick || 0) + 1
      const { f } = this.axes(now)
      let e = now.e - f[0] * now.d, n = now.n - f[1] * now.d, u = now.u - f[2] * now.d
      if (this.tick % 12 === 0) { const g = city.height(e, n); if (g !== undefined) this.floor = g }
      if (this.tick % 12 === 6 && !this.follow && !this.locked && !this.move) { const g = city.height(goal.e, goal.n); if (g !== undefined && this.subject === undefined) { const v = Math.min(g, (this.base ?? g) + 12); this.base = this.base === undefined ? g : mix(this.base, g, 0.2); goal.u = v } }
      const need = Math.max(0, (this.floor ?? -200) + 14 - u)
      this.lift = mix(this.lift || 0, need, 1 - Math.exp(-dt * 3))
      u += this.lift
      this.eye = [e, n, u]
      this.look(e, n, u, now.h, now.p, now.roll)
    }
    look(e, n, u, h, p, roll = 0) { this.city.scene.camera.setView({ destination: this.city.earth(e, n, u), orientation: { heading: h * R, pitch: p * R, roll: roll * R } }) }
  }
  MT.Director = Director
})()
