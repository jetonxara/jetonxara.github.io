// One camera for both cities: a point on the ground, a direction, a tilt and a distance. Whatever the visitor does moves the
// goal, and the picture follows softly
;(function () {
  'use strict'
  const MT = window.MT, { clamp, mix, R } = MT, turn = (a, b) => ((((b - a) % 360) + 540) % 360) - 180, ease = (t) => t * t * t * (t * (6 * t - 15) + 10)
  class Camera {
    constructor(toy, el) { this.toy = toy; this.el = el; this.now = { e: 0, n: 0, u: 0, h: 0, p: -30, d: 900, roll: 0 }; this.goal = { ...this.now }; this.calm = MT.calm; this.speed = [0, 0]; this.hands() }
    set(s) { Object.assign(this.now, s); Object.assign(this.goal, s) }
    // Glide to a view. Long ways rise a little on the way
    to(s, seconds = 2.6) {
      this.stop(); this.follow = null
      const a = { ...this.now }, b = { ...this.goal, u: 0, ...s }, way = Math.hypot(b.e - a.e, b.n - a.n)
      if (MT.small) { b.e = clamp(b.e, -2900, 2900); b.n = clamp(b.n, -2900, 2900); b.d = Math.min(b.d, 3600) } b.p = clamp(b.p, -89, this.top(b.d)); a.h = b.h - turn(a.h, b.h)
      this.move = { a, b, t: 0, s: this.calm ? 0.01 : seconds * (this.gentle ? 1.35 : 1) * clamp(0.6 + way / 2800, 0.6, 1.6), rise: clamp(way / Math.max(a.d, b.d) / 3, 0, 0.8) }
      return new Promise((ok) => (this.move.done = ok))
    }
    // Glide back to a saved view, from any point in the air
    back(v, seconds = 2.6) { return this.to({ ...v, u: 0 }, seconds) }
    stop() { const m = this.move; this.move = null; this.orbit = 0; if (m) { Object.assign(this.goal, this.now); m.done?.(false) } }
    // From far away the city is always seen from above: looking flat over the edge of the map shows nothing good
    top(d) { if (MT.small) return mix(-14, -34, clamp((d - 500) / 2200, 0, 1)); return mix(-7, -24, clamp((d - 1500) / 5500, 0, 1)) }
    bound() { const g = this.goal; const X = MT.small ? 2900 : 5900, Y = MT.small ? 2900 : 5000, F = MT.small ? 3600 : 9000; g.e = clamp(g.e, -X, X); g.n = clamp(g.n, -Y, Y); g.d = clamp(g.d, 60, F); g.p = clamp(g.p, -89, this.top(g.d)) }
    unit() { return (2 * this.goal.d * this.toy.ky) / this.toy.h } // metres for one dot at the centre
    pan(dx, dy) { const g = this.goal, k = this.unit(), f = (dy * k) / Math.max(0.42, Math.sin(-g.p * R)), s = -dx * k, a = g.h * R; g.e += Math.cos(a) * s + Math.sin(a) * f; g.n += -Math.sin(a) * s + Math.cos(a) * f; this.bound() }
    zoom(k, x = this.toy.w / 2, y = this.toy.h / 2) { const g = this.goal, d = g.d; g.d = clamp(d * k, 60, MT.small ? 3600 : 9000); const f = 1 - g.d / d, X = x - this.toy.w / 2, Y = y - this.toy.h / 2, u = (2 * d * this.toy.ky) / this.toy.h, a = g.h * R, s = X * u * f, v = clamp((-Y * u) / Math.max(0.42, Math.sin(-g.p * R)), -d, d) * f; g.e += Math.cos(a) * s + Math.sin(a) * v; g.n += -Math.sin(a) * s + Math.cos(a) * v; this.bound() }
    spin(dx, dy) { this.goal.h -= dx * 0.25; this.goal.p -= dy * 0.2; this.bound() }
    touch() { this.stop(); if (this.follow) { const n = this.now; this.follow = null; Object.assign(this.goal, n, { u: 0 }) } this.speed = [0, 0]; this.onTouch?.() }
    ground(x, y) { const r = this.toy.ray(x, y), z = this.toy.eye[2]; if (r[2] > -0.01) return null; const t = -z / r[2]; return [this.toy.eye[0] + r[0] * t, this.toy.eye[1] + r[1] * t] }
    hands() {
      const { el } = this, on = new Map(); let moved = 0, two = null, last = 0
      el.oncontextmenu = (e) => e.preventDefault()
      el.addEventListener('wheel', (e) => { e.preventDefault(); if (this.locked) return void this.onWheel?.(e.deltaY); const k = Math.exp(clamp(e.deltaY * (e.ctrlKey ? 0.01 : e.deltaMode ? 0.04 : 0.0013), -0.5, 0.5)); if (this.follow) { this.follow.d = clamp(this.follow.d * k, 30, 900); return } this.touch(); this.zoom(k, e.offsetX, e.offsetY) }, { passive: false })
      el.addEventListener('pointerdown', (e) => { try { el.setPointerCapture(e.pointerId) } catch {} on.set(e.pointerId, [e.clientX, e.clientY]); if (on.size === 1) { moved = 0; this.speed = [0, 0]; if (!this.locked) this.onDown?.(e) } two = null; el.classList.add('held') })
      el.addEventListener('pointermove', (e) => {
        const p = on.get(e.pointerId)
        if (!p) { if (e.pointerType === 'mouse' && !this.locked) this.onHover?.(e.clientX, e.clientY); return }
        if (this.locked) { this.onLook?.(e.clientX - p[0], e.clientY - p[1]); p[0] = e.clientX; p[1] = e.clientY; return }
        const x = e.clientX, y = e.clientY, dx = x - p[0], dy = y - p[1]
        moved += Math.abs(dx) + Math.abs(dy)
        if (moved < (e.pointerType === 'mouse' ? 4 : 9)) return
        if (on.size === 1) {
          if (this.grab) this.grab(x, y)
          else if (this.follow) this.follow.turn = (this.follow.turn || 0) - dx * 0.25
          else { this.touch(); if (e.buttons === 2 || e.buttons === 4 || e.shiftKey || e.ctrlKey) this.spin(dx, dy); else { this.pan(dx, dy); this.flick = [mix(this.flick?.[0] || 0, dx, 0.5), mix(this.flick?.[1] || 0, dy, 0.5), performance.now()] } }
        } else if (on.size === 2) {
          this.touch(); this.flick = null
          p[0] = x; p[1] = y
          const [a, b] = [...on.values()], n = { l: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), w: Math.atan2(b[1] - a[1], b[0] - a[0]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }
          if (two) {
            // Two fingers: apart is closer, twisting turns, and moving both up or down tilts
            const w = Math.atan2(Math.sin(n.w - two.w), Math.cos(n.w - two.w)) / R, k = two.l / n.l
            two.sum = (two.sum || 0) + Math.abs(Math.log(k)) * 260; two.lift = (two.lift || 0) + (n.y - two.y); two.twist = (two.twist || 0) + w
            two.kind ||= two.sum > 16 || Math.abs(two.twist) > 7 ? 'zoom' : Math.abs(two.lift) > 18 ? 'tilt' : ''
            if (two.kind === 'tilt') this.spin(0, -(n.y - two.y) * 1.1)
            else if (two.kind === 'zoom') { this.zoom(clamp(k, 0.7, 1.4), n.x, n.y); if (Math.abs(two.twist) > 7) this.goal.h -= w; this.pan(n.x - two.x, n.y - two.y) }
            Object.assign(two, n)
          } else two = n
          return
        }
        p[0] = x; p[1] = y
      })
      const up = (e) => {
        if (!on.delete(e.pointerId)) return
        two = null
        if (on.size) return
        el.classList.remove('held')
        if (this.locked) return
        if (this.grab) { this.grab = null; this.onDrop?.(); if (moved > 8) return }
        if (moved < (e.pointerType === 'mouse' ? 4 : 9) && e.type === 'pointerup') { if (e.button === 2) return; const t = performance.now(); if (t - last < 320 && !this.busy) { last = 0; const g = this.ground(e.clientX, e.clientY); if (g && !this.follow) { this.touch(); this.to({ e: g[0], n: g[1], d: Math.max(110, this.goal.d * 0.45) }, 1.2) } return } last = t; this.onTap?.(e.clientX, e.clientY) }
        else if (this.flick && performance.now() - this.flick[2] < 60 && !this.calm) this.speed = [clamp(this.flick[0], -60, 60), clamp(this.flick[1], -60, 60)]
        this.flick = null
      }
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    }
    update(dt) {
      const { now, goal } = this
      if (this.locked) return
      if (this.follow) {
        const f = this.follow, v = f.where()
        if (!v) { const n = this.now; this.follow = null; Object.assign(goal, n, { u: 0 }); this.onLost?.() }
        else { const k = 1 - Math.exp(-dt * 9), s = 1 - Math.exp(-dt * 2); goal.h = 90 - v.a / R + (f.turn || 0); now.e += (v.e - now.e) * k; now.n += (v.n - now.n) * k; now.u += (v.u + 2 - now.u) * k; now.h += turn(now.h, goal.h) * s; now.p += ((f.p ?? -17) - now.p) * s; now.d *= Math.exp(Math.log(f.d / now.d) * s) }
      } else if (this.move) {
        const m = this.move; m.t = Math.min(1, m.t + dt / m.s)
        const k = ease(m.t), { a, b } = m
        for (const q of ['e', 'n', 'u', 'h', 'p']) now[q] = mix(a[q], b[q], k)
        now.d = Math.exp(mix(Math.log(a.d), Math.log(b.d), k)) * (1 + m.rise * Math.sin(Math.PI * k))
        if (m.t === 1) { Object.assign(goal, b); this.move = null; m.done(true) }
      } else {
        if (this.orbit && !this.calm) goal.h += this.orbit * dt
        if (Math.abs(this.speed[0]) + Math.abs(this.speed[1]) > 0.2) { this.pan(this.speed[0] * dt * 60, this.speed[1] * dt * 60); const f = Math.exp(-dt * 5); this.speed = this.speed.map((v) => v * f) }
        const k = 1 - Math.exp(-dt * (this.gentle ? 9 : 13)), was = this.gentle && { ...now }
        for (const q of ['e', 'n', 'u', 'p']) now[q] += (goal[q] - now[q]) * k
        now.h += turn(now.h, goal.h) * k
        now.d *= Math.exp(Math.log(goal.d / now.d) * k)
        // Over the real city the camera has a top speed, so that the model can keep up: about one and a half screens a second
        if (was) {
          const far = Math.hypot(now.e - was.e, now.n - was.n), top = was.d * 1.5 * dt, z = Math.log(now.d / was.d), zt = 1.9 * dt, t = turn(was.h, now.h), tt = 120 * dt
          if (far > top) { const f = top / far; now.e = was.e + (now.e - was.e) * f; now.n = was.n + (now.n - was.n) * f }
          if (Math.abs(z) > zt) now.d = was.d * Math.exp(Math.sign(z) * zt); if (Math.abs(t) > tt) now.h = was.h + Math.sign(t) * tt
          const lag = Math.hypot(goal.e - now.e, goal.n - now.n), most = now.d * 1.6; if (lag > most) { const f = most / lag; goal.e = now.e + (goal.e - now.e) * f; goal.n = now.n + (goal.n - now.n) * f }
        }
      }
      now.roll += (0 - now.roll) * (1 - Math.exp(-dt * 4))
      this.place()
    }
    place() { const s = this.now, H = s.h * R, P = s.p * R, f = [Math.sin(H) * Math.cos(P), Math.cos(H) * Math.cos(P), Math.sin(P)]; this.eye = [s.e - f[0] * s.d, s.n - f[1] * s.d, Math.max(3, s.u - f[2] * s.d)]; this.toy.look(this.eye, s.h, s.p, s.roll, s.d) }
  }
  MT.turn = turn; MT.Camera = Camera
})()
