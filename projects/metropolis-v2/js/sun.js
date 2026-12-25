// The time control: the sun's true path over the city. Take the sun and pull it, and the shadows follow
;(function () {
  'use strict'
  const MT = window.MT, R = Math.PI / 180, { clamp } = MT, NS = 'http://www.w3.org/2000/svg'
  const make = (n, a, to) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); to.append(e); return e }
  class SunPath {
    constructor(city, cam, svg, set) {
      Object.assign(this, { city, cam, svg, set })
      svg.innerHTML = ''
      const p = (c) => make('path', { class: c }, svg)
      this.ground = p('ground'); this.june = p('year'); this.dec = p('year'); this.night = p('night'); this.under = p('dayback'); this.day = p('day'); this.ray = p('ray')
      this.ticks = p('ticks')
      this.labels = [6, 9, 12, 15, 18].map((h) => [h * 60, make('text', {}, svg)])
      this.ends = [0, 1].map(() => make('text', { class: 'end' }, svg))
      this.sun = make('g', { class: 'sun', tabindex: 0, role: 'slider', 'aria-valuemin': 0, 'aria-valuemax': 1439 }, svg)
      make('circle', { r: 34, class: 'reach' }, this.sun); make('circle', { r: 25, class: 'halo' }, this.sun); make('circle', { r: 15, class: 'core' }, this.sun)
      const move = (e) => this.pull(e.clientX - this.grip[0], e.clientY - this.grip[1])
      this.sun.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.sun.setPointerCapture(e.pointerId); this.sun.focus({ preventScroll: true }); this.grip = [e.clientX - this.at[0], e.clientY - this.at[1]]; svg.classList.add('held'); this.sun.onpointermove = move })
      this.sun.addEventListener('lostpointercapture', () => { this.sun.onpointermove = null; svg.classList.remove('held') })
      this.sun.addEventListener('keydown', (e) => { const d = { ArrowLeft: -10, ArrowRight: 10, ArrowDown: -60, ArrowUp: 60 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); this.set(this.city.minutes + d) } })
    }
    // Below the ground the path is pressed flat, so that the night stays in reach of the hand
    spot(m, day) { const { up, az } = this.city.sunAt(m, day), v = up > 0 ? up : 0, c = Math.cos(v * R), r = this.r; return this.see(this.c[0] + r * c * Math.sin(az * R), this.c[1] + r * c * Math.cos(az * R), this.c[2] + r * Math.sin(v * R) + (up < 0 ? up * r * 0.0016 : 0)) }
    see(e, n, u) { const E = this.cam.eye, { f, r, t } = this.ax, d = [e - E[0], n - E[1], u - E[2]], D = (v) => v[0] * d[0] + v[1] * d[1] + v[2] * d[2], z = Math.max(D(f), 1); return [innerWidth / 2 + (D(r) / z) * this.k, innerHeight / 2 - (D(t) / z) * this.k] }
    pull(x, y) {
      let best = 1e9, m = this.city.minutes
      for (let d = -150; d <= 150; d += 3) { const p = this.spot(this.city.minutes + d), q = Math.hypot(p[0] - x, p[1] - y) + Math.abs(d) * 0.02; if (q < best) { best = q; m = this.city.minutes + d } }
      this.set(m)
    }
    draw(rise, set) {
      const { cam, city } = this, s = cam.now
      if (!cam.eye) return
      this.ax = cam.axes(s); this.k = Math.max(innerWidth, innerHeight) / 2 / Math.tan(city.scene.camera.frustum.fov / 2)
      this.c = [s.e, s.n, Math.max(s.u, 0)]
      this.r = ((Math.min(innerWidth * 0.38, innerHeight * 0.44)) / this.k) * s.d
      const L = (a) => 'M' + a.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L'), run = (a, b, day, by = 10) => { const o = []; for (let m = a; m < b; m += by) o.push(this.spot(m, day)); o.push(this.spot(b, day)); return L(o) }
      const ring = []
      for (let a = 0; a <= 360; a += 6) ring.push(this.see(this.c[0] + this.r * Math.sin(a * R), this.c[1] + this.r * Math.cos(a * R), this.c[2]))
      this.ground.setAttribute('d', L(ring) + 'Z')
      this.day.setAttribute('d', run(rise, set)); this.under.setAttribute('d', this.day.getAttribute('d'))
      this.night.setAttribute('d', run(set, rise + 1440))
      this.june.setAttribute('d', run(318, 1212, 172)); this.dec.setAttribute('d', run(425, 978, 355))
      const o = this.see(...this.c)
      let t = ''
      for (let m = 0; m < 1440; m += 60) { const p = this.spot(m), g = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1, l = m % 180 ? 5 : 9, x = (p[0] - o[0]) / g, y = (p[1] - o[1]) / g; if (m > rise && m < set) t += 'M' + (p[0] - x * l).toFixed(1) + ' ' + (p[1] - y * l).toFixed(1) + 'L' + (p[0] + x * l).toFixed(1) + ' ' + (p[1] + y * l).toFixed(1) }
      this.ticks.setAttribute('d', t)
      const here = (this.at = this.spot(city.minutes)), put = (el, m, text, far) => { const p = this.spot(m), g = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1; el.setAttribute('x', clamp(p[0] + ((p[0] - o[0]) / g) * far, 28, innerWidth - 28)); el.setAttribute('y', p[1] + ((p[1] - o[1]) / g) * far + 5); el.textContent = text; el.style.opacity = Math.hypot(p[0] - here[0], p[1] - here[1]) < 46 ? 0 : 1 }
      for (const [m, el] of this.labels) put(el, m, m > rise + 80 && m < set - 80 ? m / 60 : '', 24)
      const T = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')
      put(this.ends[0], rise, T(rise), 34); put(this.ends[1], set, T(set), 34)
      this.ray.setAttribute('d', city.sun > 0 ? L([here, o]) : '')
      this.sun.setAttribute('transform', 'translate(' + here[0].toFixed(1) + ' ' + here[1].toFixed(1) + ')')
      this.sun.classList.toggle('down', city.sun < -0.8)
      this.sun.setAttribute('aria-valuenow', Math.round(city.minutes)); this.sun.setAttribute('aria-valuetext', T(Math.round(city.minutes) % 1440))
    }
  }
  MT.SunPath = SunPath
})()
