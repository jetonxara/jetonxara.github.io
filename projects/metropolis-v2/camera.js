// One camera for both cities: a point on the land, a direction, a tilt and a distance. The visitor takes hold of a point of the city
// and that point stays under the finger. The height comes from the map of the land alone, never from the model that is still
// loading, so nothing can make the picture jump
;(function () {
  'use strict'
  const MT = window.MT, { clamp, mix, R } = MT, turn = (a, b) => ((((b - a) % 360) + 540) % 360) - 180, ease = (t) => t * t * t * (t * (6 * t - 15) + 10)
  class Camera {
    constructor(toy, el) { this.toy = toy; this.el = el; this.now = { e: 0, n: 0, u: 0, h: 0, p: -30, d: 900, roll: 0 }; this.goal = { ...this.now }; this.calm = MT.calm; this.speed = [0, 0]; this.real = this.tight = false; this.off = 0; MT.ground = (e, n) => this.land(e, n); this.lift = 0; this.hands() }
    // How high the land lies at this point, in the city that is shown
    land(e, n, real = this.real) { return MT.land(e, n) * (real ? 1 : MT.RISE) + (real ? this.off : 0) }
    set(s) { Object.assign(this.now, s); Object.assign(this.goal, s) }
    // Glide to a view. Long ways rise a little on the way
    to(s, seconds = 2.6) {
      this.stop(); this.follow = null
      const a = { ...this.now }, b = { ...this.goal, u: 0, ...s }, way = Math.hypot(b.e - a.e, b.n - a.n)
      if (MT.small) { b.e = clamp(b.e, -2900, 2900); b.n = clamp(b.n, -2900, 2900); b.d = Math.min(b.d, 3600) } if (this.tight) { b.e = clamp(b.e, -3300, 3000); b.n = clamp(b.n, -3000, 2100); b.d = clamp(b.d, 130, 4200) } b.p = clamp(b.p, -89, this.top(b.d)); a.h = b.h - turn(a.h, b.h)
      this.move = { a, b, t: 0, s: this.calm ? 0.01 : seconds * (this.tight ? 1.25 : 1) * clamp(0.6 + way / 2800, 0.6, 1.6), rise: clamp(way / Math.max(a.d, b.d) / 3, 0, 0.8) }
      return new Promise((ok) => (this.move.done = ok))
    }
    // Glide back to a saved view, from any point in the air
    back(v, seconds = 2.6) { return this.to({ ...v, u: 0 }, seconds) }
    stop() { const m = this.move; this.move = null; this.orbit = 0; if (m) { Object.assign(this.goal, this.now); m.done?.(false) } }
    // From far away the city is always seen from above, so the end of the map never comes into the picture
    top(d) { if (MT.small) return mix(-14, -34, clamp((d - 500) / 2200, 0, 1)); return this.tight ? mix(-15, -40, clamp((d - 500) / 3500, 0, 1)) : mix(-8, -30, clamp((d - 1200) / 5000, 0, 1)) }
    least() { return this.tight ? 130 : 60 }
    most() { return MT.small ? 3600 : this.tight ? 4200 : 6800 }
    bound() { const g = this.goal, X = MT.small ? 2900 : 4900, Y = MT.small ? 2900 : 4100; if (this.tight) { g.e = clamp(g.e, -3300, 3000); g.n = clamp(g.n, -3000, 2100) } else { g.e = clamp(g.e, -X, X); g.n = clamp(g.n, -Y, Y) } g.d = clamp(g.d, this.least(), this.most()); g.p = clamp(g.p, -89, this.top(g.d)) }
    unit() { return (2 * this.goal.d * this.toy.ky) / this.toy.h } // metres for one dot at the centre
    // The eye and the direction of any state of the camera
    view(s, real) { const H = s.h * R, P = s.p * R, f = [Math.sin(H) * Math.cos(P), Math.cos(H) * Math.cos(P), Math.sin(P)], z = this.land(s.e, s.n, real) + (s.u || 0); return { f, eye: [s.e - f[0] * s.d, s.n - f[1] * s.d, z - f[2] * s.d] } }
    // The point of the land under a dot of the screen. s: which state of the camera, otherwise what is on the screen now
    ground(x, y, s) {
      const { toy } = this; let o, d
      if (s) { const v = this.view(s), f = v.f, H = s.h * R, r = [Math.cos(H), -Math.sin(H), 0], t = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]], a = ((x / toy.w) * 2 - 1) * toy.kx, b = (1 - (y / toy.h) * 2) * toy.ky; o = v.eye; d = [0, 1, 2].map((i) => f[i] + r[i] * a + t[i] * b); const l = Math.hypot(...d); d = d.map((v) => v / l) } else { o = toy.eye; d = toy.ray(x, y) }
      let a = 0, b = 0; const over = (t) => o[2] + d[2] * t - this.land(o[0] + d[0] * t, o[1] + d[1] * t)
      for (let t = 20; t < 16000; t *= 1.22) { if (over(t) < 0) { b = t; break } a = t }
      if (!b) return null
      for (let i = 0; i < 14; i++) { const m = (a + b) / 2; over(m) < 0 ? (b = m) : (a = m) }
      return [o[0] + d[0] * b, o[1] + d[1] * b]
    }
    pan(dx, dy) { const g = this.goal, k = this.unit(), f = (dy * k) / Math.max(0.42, Math.sin(-g.p * R)), s = -dx * k, a = g.h * R; g.e += Math.cos(a) * s + Math.sin(a) * f; g.n += -Math.sin(a) * s + Math.cos(a) * f; this.bound() }
    // Hold the city at one point and move it. Far away towards the horizon a dot is a long way, so there the hand is slower
    drag(x, y, dx, dy) {
      const g = this.goal, q = this.held && this.ground(x, y, g); if (!q) { this.pan(dx, dy); this.held = this.ground(x, y, g); return }
      let e = this.held[0] - q[0], n = this.held[1] - q[1]; const l = Math.hypot(e, n), top = Math.hypot(dx, dy) * this.unit() * 4 + 0.01
      if (l > top) { e *= top / l; n *= top / l } g.e += e; g.n += n; this.bound(); if (l > top) this.held = this.ground(x, y, g)
    }
    zoom(k, x = this.toy.w / 2, y = this.toy.h / 2) { const g = this.goal, d = g.d, a = this.ground(x, y, g); g.d = clamp(d * k, this.least(), this.most()); this.bound(); if (!a || Math.abs(g.d - d) < 0.01) return; const b = this.ground(x, y, g); if (!b) return; let e = a[0] - b[0], n = a[1] - b[1]; const l = Math.hypot(e, n), top = Math.abs(g.d - d) * 1.6; if (l > top) { e *= top / l; n *= top / l } g.e += e; g.n += n; this.bound() }
    spin(dx, dy) { this.goal.h -= dx * 0.22; this.goal.p -= dy * 0.16; this.bound() }
    touch() { this.stop(); if (this.follow) { const n = this.now; this.follow = null; Object.assign(this.goal, n, { u: 0 }) } this.speed = [0, 0]; this.onTouch?.() }
    hands() {
      const { el } = this, on = new Map(); let moved = 0, two = null, last = 0
      el.oncontextmenu = (e) => e.preventDefault()
      el.addEventListener('wheel', (e) => { e.preventDefault(); if (this.locked) return void this.onWheel?.(e.deltaY); const k = Math.exp(clamp(e.deltaY * (e.ctrlKey ? 0.01 : e.deltaMode ? 0.04 : 0.0013), -0.5, 0.5)); if (this.follow) { this.follow.d = clamp(this.follow.d * k, 30, 900); return } this.touch(); this.zoom(k, e.offsetX, e.offsetY) }, { passive: false })
      el.addEventListener('pointerdown', (e) => { try { el.setPointerCapture(e.pointerId) } catch {} on.set(e.pointerId, [e.clientX, e.clientY]); if (on.size === 1) { moved = 0; this.speed = [0, 0]; this.held = this.locked || this.follow ? null : this.ground(e.clientX, e.clientY, this.goal); this.hold = true; if (!this.locked) this.onDown?.(e) } two = null; el.classList.add('held') })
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
          else { this.touch(); if (e.buttons === 2 || e.buttons === 4 || e.shiftKey || e.ctrlKey) this.spin(dx, dy); else { const e0 = this.goal.e, n0 = this.goal.n, t = performance.now(); this.drag(x, y, dx, dy); const dt = clamp((t - (this.flick?.[2] || t - 16)) / 1000, 0.008, 0.1); this.flick = [mix(this.flick?.[0] || 0, (this.goal.e - e0) / dt, 0.4), mix(this.flick?.[1] || 0, (this.goal.n - n0) / dt, 0.4), t] } }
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
        this.hold = false; this.held = null; el.classList.remove('held')
        if (this.locked) return
        if (this.grab) { this.grab = null; this.onDrop?.(); if (moved > 8) return }
        if (moved < (e.pointerType === 'mouse' ? 4 : 9) && e.type === 'pointerup') { if (e.button === 2) return; const t = performance.now(); if (t - last < 320 && !this.busy) { last = 0; const g = this.ground(e.clientX, e.clientY); if (g && !this.follow) { this.touch(); this.to({ e: g[0], n: g[1], d: Math.max(110, this.goal.d * 0.45) }, 1.2) } return } last = t; this.onTap?.(e.clientX, e.clientY) }
        else if (this.flick && performance.now() - this.flick[2] < 60 && !this.calm) { const v = Math.hypot(this.flick[0], this.flick[1]), top = this.goal.d * 0.9, f = 0.55 * Math.min(1, top / (v || 1)); this.speed = v > this.goal.d * 0.12 ? [this.flick[0] * f, this.flick[1] * f] : [0, 0] }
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
        else { const k = 1 - Math.exp(-dt * 9), s = 1 - Math.exp(-dt * 2); goal.h = 90 - v.a / R + (f.turn || 0); now.e += (v.e - now.e) * k; now.n += (v.n - now.n) * k; now.u += (v.u + 2 - now.u) * k; /* metres above the street */ now.h += turn(now.h, goal.h) * s; now.p += ((f.p ?? -17) - now.p) * s; now.d *= Math.exp(Math.log(f.d / now.d) * s) }
      } else if (this.move) {
        const m = this.move; m.t = Math.min(1, m.t + dt / m.s)
        const k = ease(m.t), { a, b } = m
        for (const q of ['e', 'n', 'u', 'h', 'p']) now[q] = mix(a[q], b[q], k)
        now.d = Math.exp(mix(Math.log(a.d), Math.log(b.d), k)) * (1 + m.rise * Math.sin(Math.PI * k))
        if (m.t === 1) { Object.assign(goal, b); this.move = null; m.done(true) }
      } else {
        if (this.orbit && !this.calm) goal.h += this.orbit * dt
        if (Math.abs(this.speed[0]) + Math.abs(this.speed[1]) > goal.d * 0.004) { goal.e += this.speed[0] * dt; goal.n += this.speed[1] * dt; this.bound(); const f = Math.exp(-dt * 5); this.speed = this.speed.map((v) => v * f) }
        const k = 1 - Math.exp(-dt * (this.hold ? 26 : 11))
        for (const q of ['e', 'n', 'u', 'p']) now[q] += (goal[q] - now[q]) * k
        now.h += turn(now.h, goal.h) * k
        now.d *= Math.exp(Math.log(goal.d / now.d) * k)
      }
      now.roll += (0 - now.roll) * (1 - Math.exp(-dt * 4))
      this.place(dt)
    }
    // never inside a hill or a house: where one is in the way, the eye rises over it softly
    clear(e, n) { return this.land(e, n) + (this.roof?.(e, n) || 0) + (this.real ? 14 : 5) }
    place(dt = 0.016) { const s = this.now, v = this.view(s), need = Math.max(0, this.clear(v.eye[0], v.eye[1]) - v.eye[2]); this.lift += (need - this.lift) * (1 - Math.exp(-dt * (need > this.lift ? 7 : 1.6))); v.eye[2] += this.lift; this.eye = v.eye; if (this.tight) { const w = this.view(s, true).eye; w[2] += this.lift; this.eyeReal = w } this.toy.look(this.eye, s.h, s.p, s.roll, s.d) }
  }
  MT.turn = turn; MT.Camera = Camera
})()
