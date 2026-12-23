// The pile: every ingredient falls onto what is already there and comes to rest on it.
// A height map remembers how high the food is at every point, so pieces lean, stack and never float.
import * as THREE from 'three'
import { shared } from './looks.js'
import { V, random, clamp, sin, cos, PI, TAU, min, max, hypot, lerp, floor, sqrt } from './shapes.js'

const N = 112, UP = V(0, 1, 0), O = new THREE.Object3D, Q = new THREE.Quaternion, Q2 = new THREE.Quaternion, T = V()

// all pieces of one shape are drawn in one go
class Bunch {
  constructor(parent, geo, mat, cap = 48) { this.parent = parent; this.geo = geo; this.mat = mat; this.items = []; this.grow(cap) }
  grow(cap) {
    const old = this.mesh, g = this.geo.clone(); this.look = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); g.setAttribute('aLook', this.look)
    const m = this.mesh = new THREE.InstancedMesh(g, this.mat, cap); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = this.items.length; this.cap = cap
    this.items.forEach((p, i) => this.write(p, i)); this.parent.add(m); if (old) { this.parent.remove(old); old.dispose(); old.geometry.dispose() }
  }
  add(p) { if (this.items.length === this.cap) this.grow(this.cap * 2); p.i = this.items.push(p) - 1; this.mesh.count = this.items.length; this.write(p) }
  drop(p) { const l = this.items.pop(); if (l !== p) { this.items[p.i] = l; l.i = p.i; this.write(l) } this.mesh.count = this.items.length }
  write(p, i = p.i) { O.position.copy(p.at); O.quaternion.copy(p.q); O.scale.copy(p.s3); O.updateMatrix(); this.mesh.setMatrixAt(i, O.matrix); this.look.setXYZW(i, p.seed, p.heat || 0, p.extra || 0, 0); this.mesh.instanceMatrix.needsUpdate = true; this.look.needsUpdate = true }
}

export class Pile {
  // radius: how far food may lie; ground(x, z): height of the empty dish; edge: how close to the rim pieces may come
  constructor(parent, { radius, ground = () => 0, inside, shade = 5 }) {
    this.parent = parent; this.group = new THREE.Group; parent.add(this.group); this.bunches = new Map; this.pieces = []; this.moving = new Set
    this.set({ radius, ground, inside, shade }); this.rnd = random(7)
    this.half = new Uint16Array(N * N); const t = this.tex = new THREE.DataTexture(this.half, N, N, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter
    this.high = new Float32Array(N * N); this.soft = new Float32Array(N * N); this.clearHeights()
  }
  set({ radius, ground, inside, shade }) { if (radius) { this.radius = radius; this.span = radius * 1.25 } if (ground) this.ground = ground; if (shade != null) this.shade = shade; this.inside = inside || this.inside || ((x, z, r) => hypot(x, z) + r * .7 < this.radius) }
  use() { shared.uHigh.value = this.tex; shared.uSpan.value = this.span; shared.uShade.value = this.shade }
  cell(v) { return (v / this.span / 2 + .5) * N - .5 }
  clearHeights() { for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) this.high[k] = this.ground(((i + .5) / N * 2 - 1) * this.span, ((j + .5) / N * 2 - 1) * this.span); this.stale = true }
  height(x, z) { const a = clamp(this.cell(x), 0, N - 1.001), b = clamp(this.cell(z), 0, N - 1.001), i = floor(a), j = floor(b), u = a - i, v = b - j, h = this.high, k = j * N + i; return lerp(lerp(h[k], h[k + 1], u), lerp(h[k + N], h[k + N + 1], u), v) }

  // where does a piece of radius r come to rest at x, z?
  rest(x, z, r, k) {
    let a = 0, bx = 0, bz = 0, sx = 0; const pts = []
    for (let i = 0; i < 13; i++) { const d = i ? (i < 7 ? .5 : .92) * r : 0, q = i * TAU / 6 + (i < 7 ? 0 : .52), px = cos(q) * d, pz = sin(q) * d, h = this.height(x + px, z + pz); pts.push([px, pz, h]); a += h; bx += px * h; bz += pz * h; sx += px * px }
    a /= 13; let gx = bx / sx, gz = bz / sx; const g = hypot(gx, gz), lim = k.lean ?? .75; if (g > lim) { gx *= lim / g; gz *= lim / g }
    let up = -9; for (const p of pts) up = max(up, p[2] - a - gx * p[0] - gz * p[1])
    return { y: a + up * (k.stiff ?? .6), gx, gz }
  }
  stamp(x, z, r, y, gx, gz, h, dome) {
    const a = max(0, floor(this.cell(x - r))), b = min(N - 1, floor(this.cell(x + r)) + 1), c = max(0, floor(this.cell(z - r))), d = min(N - 1, floor(this.cell(z + r)) + 1), w = 2 * this.span / N
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const px = (i + .5) * w - this.span - x, pz = (j + .5) * w - this.span - z, e = (px * px + pz * pz) / (r * r); if (e < 1) { const t = y + gx * px + gz * pz + h * (dome ? sqrt(1 - e) : 1), k = j * N + i; if (t > this.high[k]) this.high[k] = t } }
    this.stale = true
  }
  publish() {     // blurred copy for the soft shade between pieces
    const { high: h, soft: s, half } = this, r = 4
    const t = this.tmp ??= new Float32Array(N * N)
    for (let j = 0; j < N; j++) { let a = 0; const o = j * N; for (let i = -r; i <= r; i++) a += h[o + clamp(i, 0, N - 1)]; for (let i = 0; i < N; i++) { t[o + i] = a / (r * 2 + 1); a += h[o + min(N - 1, i + r + 1)] - h[o + max(0, i - r)] } }
    for (let i = 0; i < N; i++) { let a = 0; for (let j = -r; j <= r; j++) a += t[clamp(j, 0, N - 1) * N + i]; for (let j = 0; j < N; j++) { s[j * N + i] = a / (r * 2 + 1); a += t[min(N - 1, j + r + 1) * N + i] - t[max(0, j - r) * N + i] } }
    for (let i = 0; i < N * N; i++) half[i] = THREE.DataUtils.toHalfFloat(s[i])
    this.tex.needsUpdate = true; this.stale = false
  }

  spot(k, r, near) {
    if (near && hypot(near.x, near.z) > this.radius * 1.15) near = null      // dropped beside the dish
    const R = this.rnd; let best = null, score = -1e9
    for (let i = 0; i < (k.tries ?? 14); i++) {
      let x, z
      if (near) { const a = R() * TAU, d = sqrt(R()) * near.r; x = near.x + cos(a) * d; z = near.z + sin(a) * d }
      else { const a = R() * TAU, d = sqrt(R()) * this.radius; x = cos(a) * d; z = sin(a) * d }
      if (!this.inside(x, z, r)) continue
      let v = (this.ground(x, z) - this.height(x, z)) * (k.low ?? 1) + R() * .02; const w = (k.space ?? 1) * r * 2.2
      for (const p of this.pieces) if (p.k === k) { const d = hypot(p.x - x, p.z - z); if (d < w) v -= (1 - d / w) * .5 }
      if (v > score) { score = v; best = [x, z] }
    }
    return best || (near ? this.spot(k, r) : r > .03 ? this.spot(k, r * .6) : [0, 0])
  }
  bunch(k, v) { const id = k.id + v; let b = this.bunches.get(id); if (!b) this.bunches.set(id, b = new Bunch(this.group, k.geo[v], k.mat, k.cap || 48)); return b }

  // add n pieces; they rain down one after another
  add(k, n, o = {}) {
    const R = this.rnd, list = []
    for (let i = 0; i < n; i++) {
      const v = floor(R() * k.geo.length), s = lerp(...(k.size || [.9, 1.1]), R()) * (o.scale || 1), r = k.r * s, xz = o.at?.[i] || this.spot(k, r, o.near)
      const p = { k, v, s, r, x: xz[0], z: xz[1], spin: xz[2] ?? R() * TAU, seed: R(), flip: k.flip && R() < .5 ? PI : 0, tumble: k.tumble ? new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * TAU, R() * TAU, R() * TAU)) : null, tag: o.tag, at: V(), q: new THREE.Quaternion, s3: V(s, s, s), to: V(), tq: new THREE.Quaternion, heat: o.heat || 0 }
      this.settle(p); this.pieces.push(p); this.bunch(k, v).add(p)
      const fall = (o.from ?? 2.6) + R() * .8
      p.move = o.still ? null : { t: -(o.wait || 0) - (o.over ?? .5) * i / max(1, n), T: .42 + fall * .05, fall, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)) }
      if (p.move) { p.at.set(p.to.x, -50, p.to.z); this.moving.add(p) } else { p.at.copy(p.to); p.q.copy(p.tq) }
      this.bunch(k, v).write(p); list.push(p)
    }
    return list
  }
  settle(p) {
    const { k, s, r } = p, h = (k.h ?? .04) * s, e = this.rest(p.x, p.z, k.foot ? k.foot * s : r, k), sink = (k.sink ?? .15) * h
    p.to.set(p.x, e.y + h * (k.base ?? .5) - sink, p.z)
    if (k.stand) p.tq.setFromAxisAngle(UP, p.spin)
    else { T.set(-e.gx, 1, -e.gz).normalize(); p.tq.setFromUnitVectors(UP, T).multiply(Q.setFromAxisAngle(UP, p.spin)); if (p.tumble) p.tq.multiply(Q2.copy(p.tumble)); else if (p.flip) p.tq.multiply(Q2.setFromAxisAngle(V(1, 0, 0), PI)) }
    this.stamp(p.x, p.z, r, e.y - sink, k.stand ? 0 : e.gx, k.stand ? 0 : e.gz, h * (k.fill ?? .85), k.dome ?? k.tumble)
  }
  take(p) { const i = this.pieces.indexOf(p); if (i >= 0) this.pieces.splice(i, 1); p.move = { gone: true, t: 0, T: .22, s: p.s }; this.moving.add(p) }
  // let everything come to rest again, for example after a piece was taken away
  resettle(o = {}) {
    this.clearHeights()
    this.pieces.forEach((p, i) => { const y = p.to.clone(), q = p.tq.clone(); this.settle(p); if (p.to.distanceToSquared(y) > 1e-6 || o.hop) { p.move = { ease: true, t: o.hop ? -this.rnd() * .12 : 0, T: o.hop ? .55 + this.rnd() * .2 : .3, a: p.at.y < -20 ? p.to.clone() : p.at.clone(), qa: p.q.clone(), hop: (o.hop || 0) * (.6 + this.rnd() * .7), roll: o.hop ? (this.rnd() - .5) * 9 : 0 }; this.moving.add(p) } })
  }
  heat(v) { for (const p of this.pieces) { p.heat = v; if (!p.move) this.bunch(p.k, p.v).write(p) } }
  shake(hop) { this.clearHeights(); for (const p of this.pieces) { const [x, z] = this.spot({ tries: 8, low: 1, space: 0 }, p.r); p.x = x; p.z = z; this.stamp(x, z, p.r, this.height(x, z), 0, 0, (p.k.h ?? .04) * p.s * .6, true) } this.resettle({ hop }) }

  update(dt) {
    if (this.stale) this.publish()
    for (const p of this.moving) {
      const m = p.move, b = this.bunch(p.k, p.v); if (!m) { this.moving.delete(p); continue }
      m.t += dt; const t = m.t; if (t < 0) continue
      if (m.gone) { const k = min(1, t / m.T); p.s3.setScalar(m.s * (1 - k * k)); p.at.y += dt * 2.2; b.write(p); if (k === 1) { b.drop(p); this.moving.delete(p) } continue }
      if (m.ease) { let k = min(1, t / m.T); const e = k * k * (3 - 2 * k); p.at.lerpVectors(m.a, p.to, e); p.at.y += m.hop * 4 * k * (1 - k); p.q.slerpQuaternions(m.qa, p.tq, e); if (m.roll) p.q.multiply(Q.setFromAxisAngle(V(1, 0, 0), m.roll * sin(k * PI) * .5)); b.write(p); if (k === 1) { p.move = null; this.moving.delete(p) } continue }
      const k = t / m.T
      if (k < 1) { p.at.copy(p.to); p.at.y += m.fall * (1 - k * k); p.q.slerpQuaternions(m.q, p.tq, k * k); p.s3.setScalar(p.s) }
      else { const u = (t - m.T) / .3, d = u < 1 ? (1 - u) * (1 - u) : 0; if (!m.hit) { m.hit = true; this.onhit?.(p) } p.at.copy(p.to); p.at.y += d * abs(sin(u * PI * 1.6)) * min(.09, m.fall * .03); p.q.copy(p.tq); const sq = (p.k.squash ?? .12) * d * cos(u * PI * 2); p.s3.set(p.s * (1 + sq * .6), p.s * (1 - sq), p.s * (1 + sq * .6)); if (u >= 1) { p.s3.setScalar(p.s); p.move = null; this.moving.delete(p) } }
      b.write(p)
    }
    return this.moving.size > 0
  }
  dispose() { this.parent.remove(this.group); for (const b of this.bunches.values()) { b.mesh.geometry.dispose(); b.mesh.dispose() } this.tex.dispose() }
}
const abs = Math.abs
