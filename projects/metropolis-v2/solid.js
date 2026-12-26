// The city as solid blocks: what did the visitor tap, does the sun reach this window, how high is the roof below the plane
;(function () {
  'use strict'
  const MT = window.MT, C = 48, key = (i, j) => (i + 500) * 1000 + j + 500
  class Solid {
    constructor(town, D) {
      this.X = town.X; this.Y = town.Y; this.start = town.start; this.H = D.bldH; this.D = D; this.n = D.bldN.length; this.towers = []
      this.names = new Map(); for (let i = 0; i < D.bldName.length; i += 2) this.names.set(D.bldName[i], D.meta.names[D.bldName[i + 1]])
      this.marks = []; { const t = D.lrXY.length / 2; let at = 0; for (let i = 0; i < D.lrN.length; i++) { let e = 0, n = 0; const p = []; for (let j = 0; j < D.lrN[i]; j++, at++) { e += D.lrXY[at]; n += D.lrXY[t + at]; p.push([e / 5, n / 5]) } this.marks.push({ p, h: D.lrH[i] / 10, name: D.meta.names[D.lrName[i]] }) } }
      this.cells = new Map(); this.boxes = new Float32Array(this.n * 4)
      for (let i = 0; i < this.n; i++) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let k = this.start[i]; k < this.start[i + 1]; k++) { a = Math.min(a, this.X[k]); b = Math.max(b, this.X[k]); c = Math.min(c, this.Y[k]); d = Math.max(d, this.Y[k]) } this.boxes.set([a / 5, b / 5, c / 5, d / 5], i * 4); if (this.H[i]) this.enter(i, a / 5, b / 5, c / 5, d / 5) }
      this.marks.forEach((m, q) => { const e = m.p.map((v) => v[0]), n = m.p.map((v) => v[1]); this.enter(-1 - q, Math.min(...e), Math.max(...e), Math.min(...n), Math.max(...n)) })
      this.seen = new Int32Array(this.n + 200); this.mark = 0
    }
    enter(i, a, b, c, d) { for (let x = Math.floor(a / C); x <= Math.floor(b / C); x++) for (let y = Math.floor(c / C); y <= Math.floor(d / C); y++) { const k = key(x, y); let l = this.cells.get(k); if (!l) this.cells.set(k, (l = [])); l.push(i) } }
    ring(i) { if (i < 0) return this.marks[-1 - i].p; const o = []; for (let k = this.start[i]; k < this.start[i + 1]; k++) o.push([this.X[k] / 5, this.Y[k] / 5]); return o }
    height(i) { return i < 0 ? this.marks[-1 - i].h : this.H[i] / 10 }
    name(i) { return i < 0 ? this.marks[-1 - i].name : this.names.get(i) || '' }
    inside(p, x, y) { let v = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < p[i][0] + ((y - p[i][1]) / (p[j][1] - p[i][1])) * (p[j][0] - p[i][0])) v = !v; return v }
    roof(e, n) { let h = 0; for (const t of this.towers) if (t.h > h && this.inside(MT.towerRing(t), e, n)) h = t.h; for (const i of this.cells.get(key(Math.floor(e / C), Math.floor(n / C))) || []) { const v = this.height(i); if (v > h && this.inside(this.ring(i), e, n)) h = v } return h }
    base(i) { if (i < 0) { const p = this.marks[-1 - i].p[0]; return MT.ground(p[0], p[1]) } const B = i * 4, b = this.boxes; return MT.ground((b[B] + b[B + 1]) / 2, (b[B + 2] + b[B + 3]) / 2) }
    // Where a line of sight meets the first wall or roof: { t, i } or null. any: stop at the first hit, whatever it is
    cast(o, d, far, any, skip) {
      const flat = Math.hypot(d[0], d[1]) || 1e-6, m = ++this.mark, step = C * 0.5
      let best = null
      const test = (p, H, i, low) => {
        // walls
        for (let a = 0; a < p.length; a++) { const b = p[(a + 1) % p.length], q = p[a], ex = b[0] - q[0], ey = b[1] - q[1], det = d[0] * ey - d[1] * ex; if (Math.abs(det) < 1e-9) continue; const wx = q[0] - o[0], wy = q[1] - o[1], t = (wx * ey - wy * ex) / det, s = (wx * d[1] - wy * d[0]) / det; if (t > 0.05 && t < far && s >= 0 && s <= 1) { const z = o[2] + d[2] * t - low; if (z >= 0 && z <= H && (!best || t < best.t)) best = { t, i } } }
        if (d[2] < 0 && !any) { const t = (H + low - o[2]) / d[2]; if (t > 0.05 && t < far && (!best || t < best.t) && this.inside(p, o[0] + d[0] * t, o[1] + d[1] * t)) best = { t, i } }
      }
      this.towers.forEach((t, k) => { if (!(any && best)) test(MT.towerRing(t), t.h, 'tower' + k, MT.ground(t.e, t.n)) })
      if (any && best) return best
      for (let s = 0; s <= far * flat; s += step) {
        const t = s / flat, z = o[2] + d[2] * t - MT.ground(o[0] + d[0] * t, o[1] + d[1] * t)
        if (d[2] > 0 && z > 190) break
        if (d[2] < 0 && z < -30) break
        if (best && t > best.t + C / flat) break
        if (d[2] < 0 && z > 190) continue
        const x = Math.floor((o[0] + d[0] * t) / C), y = Math.floor((o[1] + d[1] * t) / C)
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (any && (a || b) && s > 0 && false) continue; for (const i of this.cells.get(key(x + a, y + b)) || []) { const q = i < 0 ? this.n - 1 - i : i; if (this.seen[q] === m || i === skip) continue; this.seen[q] = m; if (i >= 0) { const B = i * 4, H = this.H[i] / 10; if (any) { /* quick look at the box around the house */ const bx = this.boxes; let t0 = 0, t1 = far; for (const [p, v, lo, hi] of [[o[0], d[0], bx[B], bx[B + 1]], [o[1], d[1], bx[B + 2], bx[B + 3]]]) { if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) t1 = -1; continue } const u = (lo - p) / v, w = (hi - p) / v; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)) } if (t1 < t0 || o[2] + d[2] * t0 > H + this.base(i)) continue } } test(this.ring(i), this.height(i), i, this.base(i)); if (any && best) return best } }
      }
      return best
    }
    // Sunlight on every side of a house at height z over one day: [{ side, len, lit: [minutes] }]
    sun(i, z, day, by = 10) {
      const p = i === undefined ? [] : this.ring(i), sides = [], [rise, set] = MT.sunTimes(day), sky = []
      for (let m = Math.ceil(rise / by) * by; m < set; m += by) { const s = MT.sunAt(m, day); if (s.up > 0.5) sky.push([m, MT.sunVector(s)]) }
      for (let a = 0; a < p.length; a++) {
        const b = p[(a + 1) % p.length], q = p[a], l = Math.hypot(b[0] - q[0], b[1] - q[1]); if (l < 3) continue
        const nx = (b[1] - q[1]) / l, ny = -(b[0] - q[0]) / l, o = [(q[0] + b[0]) / 2 + nx * 0.3, (q[1] + b[1]) / 2 + ny * 0.3, z + this.base(i)], lit = []
        for (const [m, v] of sky) if (v[0] * nx + v[1] * ny > 0.06 && !this.cast(o, v, 2600, true)) lit.push(m)
        sides.push({ az: ((Math.atan2(nx, ny) / MT.R) + 360) % 360, len: l, lit })
      }
      return { sides, rise, set, by, sky: sky.length }
    }
  }
  MT.Solid = Solid
})()
