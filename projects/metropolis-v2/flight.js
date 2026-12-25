// The plane: small, red and calm. It is made for looking at Tirana. Lean to turn, pull to climb, let go and it levels itself and
// holds its height. The speed stays where you set it. It cannot crash: it looks ahead and rises in time. The rings are a choice
;(function () {
  'use strict'
  const MT = window.MT, { clamp, mix, R } = MT, G = 9.81, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), near = (dt, t) => 1 - Math.exp(-dt / t), smooth = (t) => t * t * t * (t * (6 * t - 15) + 10)
  const RINGS = [[-40, -330, 95], [40, 120, 70], [250, -250, 85], [330, -760, 110], [225, -1180, 80], [90, -1900, 60], [-800, -1500, 120], [-1050, -560, 90], [-520, 60, 105], [-190, 520, 90], [120, 980, 110], [700, 420, 100]]
  const SLOW = 20, FAST = 150, AHEAD = [0, 0.3, 0.6, 1, 1.4, 1.9, 2.5, 3.1, 3.8]
  class Flight {
    constructor(cam, toy, solid, keys) { Object.assign(this, { cam, toy, solid, keys, stick: [0, 0], look: [0, 0], best: +(MT.store.get('rings') || 0) || 0, course: false }) }
    start() {
      const n = this.cam.now, a = (90 - n.h) * R, d = clamp(n.d * 0.35, 60, 420), eye = this.cam.eye, f = [Math.sin(n.h * R), Math.cos(n.h * R)]
      this.saved = { ...this.cam.goal, u: 0, roll: 0 }; this.fov0 = this.toy.fov
      this.on = true; this.paused = false
      this.home = { e: clamp(eye[0] + f[0] * d, -5400, 5400), n: clamp(eye[1] + f[1] * d, -4600, 4600), u: clamp(eye[2] * 0.72, 120, 460), a, climb: 0, bank: 0, v: 50, goal: 55 }
      this.under = AHEAD.map(() => 0); this.eyeFloor = 0; this.turnNow = 0
      this.eye = [...eye]; this.view = { h: n.h, p: n.p, roll: 0 }
      this.begin({ eye: [...eye], h: n.h, p: n.p })
      this.smoke = this.toy.smoke ||= { data: new Float32Array(420 * 4), n: 0 }; this.smoke.n = 0; this.puff = 0
      this.cam.locked = true; this.toy.flying = true
    }
    // from: the picture we come from, so that the camera glides into place
    begin(from) { this.s = { ...this.home }; this.in = [0, 0]; this.look = [0, 0]; this.lookAge = 9; this.camA = this.s.a; this.camP = 0; this.lift = 0; this.from = from; this.warm = 0; this.next = 0; this.clock = 0; this.running = false; if (this.smoke) this.smoke.n = 0 }
    reset() { this.paused = false; this.begin({ eye: [...this.eye], h: this.view.h, p: this.view.p }) }
    pause(on = !this.paused) { this.paused = on }
    speed(k) { this.s.goal = clamp(this.s.goal + k, SLOW, FAST) }
    turnHead(dx, dy) { this.look[0] = clamp(this.look[0] - dx * 0.006, -Math.PI, Math.PI); this.look[1] = clamp(this.look[1] + dy * 0.004, -0.5, 0.95); this.lookAge = 0 }
    // The view before the flight comes back. First exactly the present picture, then a glide home
    stop() {
      const { eye, view } = this, f = [Math.sin(view.h * R) * Math.cos(view.p * R), Math.cos(view.h * R) * Math.cos(view.p * R), Math.sin(view.p * R)], d = 300
      this.on = false; this.cam.locked = false; this.toy.flying = false; this.toy.put('plane', []); this.toy.put('ring', []); this.toy.smoke.n = 0; this.stick = [0, 0]
      this.cam.set({ e: eye[0] + f[0] * d, n: eye[1] + f[1] * d, u: eye[2] + f[2] * d, h: view.h, p: view.p, d, roll: view.roll }); this.cam.back(this.saved)
    }
    floorAt(e, n) { return this.solid.roof(e, n) }
    update(dt) {
      const s = this.s, k = (...c) => (c.some((x) => this.keys.has(x)) ? 1 : 0)
      const turn = clamp(k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA') + this.stick[0], -1, 1), pull = clamp(k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS') - this.stick[1], -1, 1), boost = k('ShiftLeft', 'ShiftRight') || this.boost ? 1 : 0
      if (k('Equal', 'NumpadAdd', 'KeyE')) this.speed(dt * 45); if (k('Minus', 'NumpadSubtract', 'KeyQ')) this.speed(-dt * 45)
      const T = this.paused ? 0 : dt, soft = (x) => x * (0.35 + 0.65 * Math.abs(x)) // small movements stay small
      // The hand moves first, then the wing, then the way. Three soft steps make it feel like weight
      this.in[0] += (turn - this.in[0]) * near(dt, 0.16); this.in[1] += (pull - this.in[1]) * near(dt, 0.2)
      const far = MT.small ? Math.hypot(s.e, s.n) / 2700 : Math.max(Math.abs(s.e) / 6000, Math.abs(s.n) / 5200), home = wrap(Math.atan2(-s.n, -s.e) - s.a); this.edge = far > 1 && Math.abs(home) > 0.5
      const bank = this.edge ? -clamp(home * 1.4, -1, 1) * 0.72 : soft(this.in[0]) * 0.86
      s.bank += (bank - s.bank) * near(T, Math.abs(bank) > Math.abs(s.bank) ? 0.42 : 0.62)
      // What lies ahead: a few points in front, one of them looked at in every picture
      const c0 = Math.cos(s.a), s0 = Math.sin(s.a); if (this.beat) this.turnNow = (this.turnNow + 1) % (AHEAD.length + 1)
      this.beat = !this.beat
      if (this.real) { if (this.beat) { const i = this.turnNow, q = i < AHEAD.length ? this.real(s.e + c0 * s.v * AHEAD[i], s.n + s0 * s.v * AHEAD[i]) : this.eye && this.real(this.eye[0], this.eye[1]); if (q !== undefined && q !== null) i < AHEAD.length ? (this.under[i] = q) : (this.eyeFloor = q) } }
      else { AHEAD.forEach((t, i) => (this.under[i] = this.floorAt(s.e + c0 * s.v * t, s.n + s0 * s.v * t))); if (this.eye) this.eyeFloor = this.floorAt(this.eye[0], this.eye[1]) }
      const clear = this.real ? 26 : 16; let need = -1
      AHEAD.forEach((t, i) => { const h = this.under[i] + clear - s.u; if (h > -4) need = Math.max(need, Math.atan2(h, s.v * Math.max(t, 0.6))) })
      const want = Math.max(soft(this.in[1]) * 0.5, need > 0 ? Math.min(need * 1.25, 0.85) : -1), top = clamp((1450 - s.u) / 200, 0, 1)
      s.climb += ((want > 0 ? want * top : want) - s.climb) * near(T, need > 0.05 ? 0.28 : 0.55)
      s.v += (s.goal * (1 + 0.6 * boost) - Math.sin(s.climb) * 12 - s.v) * near(T, 1.3)
      s.a -= ((G * Math.tan(s.bank)) / Math.max(s.v, 30)) * 1.7 * T
      const c = Math.cos(s.climb), f = [Math.cos(s.a) * c, Math.sin(s.a) * c, Math.sin(s.climb)]; s.e += f[0] * s.v * T; s.n += f[1] * s.v * T; s.u += f[2] * s.v * T
      const low = this.under[0] + clear * 0.55; if (s.u < low) s.u += (low - s.u) * near(T, 0.16)
      this.high = Math.max(0, s.u - this.under[0])
      // The camera follows the direction, not the plane: so a turn first shows the wing, then the view swings round
      this.camA += wrap(s.a - this.camA) * near(T, 0.42); this.camP += (s.climb * 0.62 - this.camP) * near(T, 0.5)
      this.lookAge += dt; if (!this.paused && this.lookAge > 1.1) this.look = this.look.map((v) => v * Math.exp(-dt * 2.2))
      const A = this.camA + this.look[0], P = this.camP - 0.17 - this.look[1], back = 38 + s.v * 0.09, dir = [Math.cos(A) * Math.cos(P), Math.sin(A) * Math.cos(P), Math.sin(P)]
      let eye = [s.e - dir[0] * back, s.n - dir[1] * back, s.u + 1.6 - dir[2] * back]
      const up = Math.max(0, this.eyeFloor + (this.real ? 9 : 5) - eye[2]); this.lift += (up - this.lift) * near(dt, up > this.lift ? 0.12 : 0.9); eye[2] += this.lift
      const free = clamp(1 - Math.hypot(...this.look) * 1.4, 0, 1), ahead = 14 * free, t = [s.e + Math.cos(this.camA) * ahead, s.n + Math.sin(this.camA) * ahead, s.u + 0.8 + Math.sin(this.camP) * ahead * 0.8], d = t.map((v, i) => v - eye[i])
      let h = 90 - Math.atan2(d[1], d[0]) / R, p = Math.atan2(d[2], Math.hypot(d[0], d[1])) / R, roll = (-s.bank / R) * 0.36 * free
      this.warm = Math.min(1, this.warm + dt / (MT.calm ? 0.01 : 2.4))
      if (this.warm < 1) { const q = smooth(this.warm), o = this.from; eye = eye.map((v, i) => mix(o.eye[i], v, q)); h = o.h + MT.turn(o.h, h) * q; p = mix(o.p, p, q); roll *= q }
      this.eye = eye; this.view = { h, p, roll }
      this.toy.fov += (this.fov0 + 4 + clamp((s.v - 55) / 95, 0, 1) * 9 - this.toy.fov) * near(dt, 0.8)
      this.cam.eye = eye; this.toy.look(eye, h, p, roll, 620)
      Object.assign(this.cam.now, { e: s.e + Math.cos(s.a) * 200, n: s.n + Math.sin(s.a) * 200, d: 620, h, p })
      const w = this.toy.time
      this.toy.put('plane', [[s.e, s.n, s.u + Math.sin(w * 1.3) * 0.10, s.a, [0.72, 0.12, 0.13], 1, s.climb * 0.9 + Math.sin(w * 0.9) * 0.008, s.bank + Math.sin(w * 1.1) * 0.012]])
      // A thin trail from the wing tips
      const m = this.smoke, D = m.data; let j = 0
      for (let i = 0; i < m.n; i++) { const a = D[i * 4 + 3] + T; if (a > 6) continue; D.copyWithin(j * 4, i * 4, i * 4 + 3); D[j * 4 + 3] = a; j++ } m.n = j
      if (T && (this.puff -= dt) <= 0) { this.puff = 0.04; const cb = Math.cos(s.bank), sb = Math.sin(s.bank); for (const y of [-5.4, 5.4]) if (m.n < 418) { D.set([s.e + Math.sin(s.a) * y * cb - f[0] * 1.5, s.n - Math.cos(s.a) * y * cb - f[1] * 1.5, s.u - y * sb - 0.1, 0], m.n * 4); m.n++ } }
      this.rings(T)
    }
    toggle() { this.course = !this.course; this.next = 0; this.clock = 0; this.running = false; if (!this.course) this.toy.put('ring', []) }
    ring(i) { const [e, n, u] = RINGS[i], [x, y] = RINGS[(i + 1) % RINGS.length], [p, q] = RINGS[(i + RINGS.length - 1) % RINGS.length]; return { e, n, u, a: Math.atan2(y - q, x - p) } }
    rings(dt) {
      if (!this.course) return
      const s = this.s, r = this.ring(this.next), all = RINGS.length
      if (this.running) this.clock += dt
      if (Math.hypot(r.e - s.e, r.n - s.n, r.u - s.u) < 28) { if (!this.next) { this.running = true; this.clock = 0 } this.next++; this.onRing?.(this.next, all); if (this.next === all) { const t = this.clock, won = !this.best || t < this.best; this.next = 0; this.running = false; if (won) { this.best = t; MT.store.set('rings', t.toFixed(1)) } this.onDone?.(t, won) } }
      const show = []
      for (let i = 0; i < 3 && this.next + i < all; i++) { const o = this.ring(this.next + i); show.push([o.e, o.n, o.u, o.a, i ? [0.95, 0.72, 0.30] : [0.82, 0.16, 0.16], i ? 0.8 : 1, 0, 0]) }
      this.toy.put('ring', show)
    }
    // Where the next ring is: distance, and the angle to turn
    guide() { const s = this.s, r = this.ring(this.next); return { d: Math.hypot(r.e - s.e, r.n - s.n, r.u - s.u), turn: wrap(s.a - Math.atan2(r.n - s.n, r.e - s.e)), up: r.u - s.u } }
  }
  MT.Flight = Flight
})()
