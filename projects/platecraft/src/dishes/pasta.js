// Pasta. Around 130 real strands (or a bowl full of penne); sauce lies on top until you toss it.
import * as THREE from 'three'
import { Dish, Stream, drizzle, scribble, lay, vessel, clay, pantry } from './common.js'
import { V, TAU, PI, sin, cos, min, max, hypot, lerp, clamp, smooth, noise, cloud, sqrt, pow, abs, random, tube, sheet, lathe, join, shape, disc } from '../shapes.js'
import { material } from '../looks.js'

const SAUCE = { pomodoro: 0xc4310f, alfredo: 0xffdc9c, vaj_hudhra: 0xe0b23a }
export class Pasta extends Dish {
  constructor(...a) {
    super(...a); this.u = { uDry: { value: new THREE.Color(0xf6d58a) }, uSauce: { value: new THREE.Color(0xb5240c) }, uCoat: { value: 0 }, uOil: { value: 0 }, uOpen: { value: .5 } }
    this.look = material({ roughness: .45, clearcoat: 1, clearcoatRoughness: .2 }, this.u, `float n=fb(vW*7.+s*9.),f=fb(vW*19.); c=uDry*(.88+.2*n+.1*s); float k=smoothstep(.62-uCoat*.75,.95-uCoat*.75,n*.8+f*.3)*step(.01,uCoat); c=mix(c,min(uSauce*(.80+.42*f),vec3(.95,.86,.68)),k*.88); r=mix(.42,.3,k); wet=.3+.25*k+.4*uOil; glow=.7; hgt=k*f*.012;`)
    this.bowl = vessel([[0, .06], [.5, .06], [.85, .14], [1.05, .32], [1.12, .46], [1.38, .52], [1.62, .55], [1.66, .53], [1.62, .49], [1.36, .45], [1.16, .36], [.95, .1], [.7, 0], [0, 0]], clay(0xf7f3ea, 0xefe8da, .35))
    this.food = new THREE.Group; this.group.add(this.bowl, this.food); this.pools = []
    this.heap({ radius: .98, shade: 4 }); this.refresh(true)
  }
  bed(d) { return .06 + .4 * smooth(.45, 1.15, d) }
  mound(x, z) { const d = hypot(x, z), r = this.big ? 1.08 : 1; return this.bed(d) + (this.big ? .62 : .46) * pow(max(0, 1 - (d / r) ** 2), .8) }
  refresh(first) {
    this.big = this.state.size === 'big'; const b = this.state.base, key = b + this.big; this.u.uDry.value.set(b === 'integrale_p' ? 0xb98350 : 0xf6d58a)
    if (key !== this.key) {
      this.key = key; this.food.traverse(o => o.geometry?.dispose()); this.food.clear(); const keep = this.pile.pieces.filter(p => p.tag); for (const p of this.pile.pieces) if (!p.tag) this.pile.bunch(p.k, p.v).drop(p); this.pile.pieces = []
      const R = this.big ? 1.08 : 1, dry = b === 'pena'
      this.pile.set({ radius: R, ground: dry ? (x, z) => this.bed(hypot(x, z)) + .12 * max(0, 1 - hypot(x, z)) : (x, z) => this.mound(x, z), inside: (x, z, r) => hypot(x, z) + r * .75 < R }); this.pile.clearHeights()
      if (dry) {
        const g = shape(sheet(26, 5, (u, v) => { const a = u * TAU, r = .056 * (1 + .05 * cos(a * 8)), y = (v - .5) * (.34 + .0 * a) + cos(a) * .05; return V(cos(a) * r, sin(a) * r, y) }, true), v => v), rims = [0, 1].map(e => sheet(26, 1, (u, v) => { const a = u * TAU, r = lerp(.056, .04, e ? v : 1 - v); return V(cos(a) * r, sin(a) * r, (e - .5) * .34 + cos(a) * .05) }, true)), inn = sheet(20, 1, (u, v) => { const a = -u * TAU; return V(cos(a) * .04, sin(a) * .04, (v - .5) * .34 + cos(a) * .045) }, true)
        this.penne ??= { id: 'penne', geo: [join(g, inn, ...rims)], mat: this.look, r: .13, h: .11, tries: 5, size: [.92, 1.08], cap: 256, foot: .12, stiff: .35, sink: .28, lean: .9, space: .2 }; this.look.side = 2
        this.pile.add(this.penne, this.big ? 250 : 185, { still: true })
      } else {
        const rnd = random(5), N = this.big ? 125 : 100, l = []
        for (let i = 0; i < N; i++) {
          const lvl = pow(i / N, .7), r = rnd.in(.18, .6) * (1.15 - lvl * .45), cd = sqrt(rnd()) * (R * 1.12 - r) * (1 - lvl * .25), ca = rnd() * TAU, cx = cos(ca) * cd, cz = sin(ca) * cd, a0 = rnd() * TAU, turn = rnd.in(4, 8.5) * rnd.sign(), e = rnd.in(.7, 1), sd = rnd() * 90, n = 60, pts = []
          for (let j = 0; j < n; j++) { const t = j / (n - 1), a = a0 + turn * t, rr = r * (1 + .25 * sin(t * 5 + sd)), x = cx + cos(a) * rr, z = cz + sin(a) * rr * e, d = hypot(x, z), k = d > R * 1.02 ? R * 1.02 / d : 1, h = this.mound(x * k, z * k), bd = this.bed(d * k); pts.push(V(x * k, bd + .03 + (h - bd) * (lvl * .93 + .1 * (noise(t * 5 + sd, 4) - .3)) + .02 * sin(t * 13 + sd) - .16 * smooth(.88, 1, abs(t * 2 - 1)), z * k)) }
          l.push(tube(pts, () => .0245, 8))
        }
        this.food.add(lay(join(l), this.look))
      }
      this.pile.pieces.push(...keep); if (!first) { this.pile.shake(.3); this.remakePools() }
    }
    this.view = { radius: 1.72, aim: .3, lift: .8, turn: .4 }; this.stage.steamOver(.95, .7)
  }
  pool(id, k, still) {
    const col = SAUCE[id], sd = k * 3.1 + 1, R = (.52 + .1 * this.slider('richness')) * (1 + .12 * k), thick = .05 + .05 * this.slider('richness'), u = { uK: { value: still ? 1.2 : 0 }, uCol: { value: new THREE.Color(col) }, uChunk: { value: id === 'pomodoro' ? 1 : .25 } }
    const g = sheet(80, 28, (a, v) => { const t = a * TAU, w = .8 + .45 * noise(cos(t) * 1.6 + 5, sin(t) * 1.6 + 5, sd) + .16 * noise(cos(t) * 5 + 9, sin(t) * 5 + 9, sd), r = R * w * v, x = cos(t) * r, z = sin(t) * r; return V(x, this.pile.height(x, z) + .03 + thick * pow(1 - pow(v, 4), .5) + (cloud(x * 6 + 9, z * 6 + 9, sd) - .5) * .06 * (1 - v ** 3) - .035 * smooth(.85, 1, v), z) }, true); g.setIndex([...g.index.array].reverse()); g.computeVertexNormals()
    const m = lay(g, material({ roughness: .3, clearcoat: 1, clearcoatRoughness: .15, side: 2 }, u, 'float n=fb(q*9.),f=fb(q*24.); if(length(q.xz)>uK*.9+(n-.5)*.25) discard; c=uCol*(.8+.4*n); vec2 ch=cel(q.xz*8.); c=mix(c,uCol*vec3(1.35,1.7,1.3),smoothstep(.28,.12,ch.x)*uChunk*.6*step(.4,ch.y)); r=.4; hgt=(n*.05+f*.012+smoothstep(.35,.1,ch.x)*.03*step(.4,ch.y))*(.35+uChunk*.65); glow=.45; wet=.45;')); m.scale.y = 1; this.food.add(m); return { m, u }
  }
  put(id, o) {
    if (!SAUCE[id]) return super.put(id, { much: 1.2, ...o }); const k = this.count(id) + this.pools.length, P = { id }; o.tag.pool = P; this.pools.push(P); this.u.uSauce.value.set(this.mixed())
    if (id === 'vaj_hudhra') { this.u.uOil.value = 1; P.m = drizzle(this.stage, this.food, SAUCE[id], { pts: scribble(.8, k + 3, 15), height: (x, z) => this.pile.height(x, z), r: .02, still: o.still, look: { clear: .75 } }); const h = pantry('hudhra'); return this.pile.add(h, 40, { ...o, wait: o.still ? 0 : .5 }) }
    Object.assign(P, this.pool(id, k, o.still)); if (this.u.uCoat.value > .5) this.u.uCoat.value = 1
    if (!o.still) new Stream(this.stage, this.food, SAUCE[id], .07).pour(1.4, q => [cos(q * 9) * .2 * q, this.pile.height(0, 0) + .05, sin(q * 9) * .2 * q], q => P.u.uK.value = q * 1.2)
    this.stampPool(); return []
  }
  stampPool() { this.pile.stamp(0, 0, .5, this.pile.height(0, 0), 0, 0, .05, true) }
  mixed() { const c = new THREE.Color(0, 0, 0), l = this.pools; for (const p of l) c.add(new THREE.Color(SAUCE[p.id])); return l.length ? c.multiplyScalar(1 / l.length) : new THREE.Color(0xf6d58a) }
  remakePools() { this.pools.forEach((P, k) => { if (!P.m) return; this.food.remove(P.m); P.m.geometry.dispose(); if (P.u) { if (!this.done) Object.assign(P, this.pool(P.id, k, true)) } else P.m = drizzle(this.stage, this.food, SAUCE[P.id], { pts: scribble(.8, k + 3, 15), height: (x, z) => this.pile.height(x, z), r: .02, still: true, look: { clear: .75 } }) }) }
  lift(p) { if (p.pool) { this.pools.splice(this.pools.indexOf(p.pool), 1); if (p.pool.m) this.food.remove(p.pool.m); this.u.uSauce.value.set(this.mixed()); this.u.uOil.value = this.pools.some(q => q.id === 'vaj_hudhra') ? 1 : 0; if (!this.pools.length) this.u.uCoat.value = 0 } super.lift(p) }
  async finish() {      // toss: everything jumps, the sauce gets everywhere
    const s = this.stage; s.look(s.eye.turn + .4, .62); s.steamTo = .9; const wet = this.pools.some(p => p.u), c0 = this.u.uCoat.value
    for (let i = 0; i < 3; i++) { this.pile.shake(.55); await s.run(.62, k => { this.food.position.y = sin(k * PI) * .2; this.food.rotation.y += .02 * sin(k * PI); this.food.scale.set(1 - .05 * sin(k * PI), 1 + .12 * sin(k * PI), 1 - .05 * sin(k * PI)); if (wet) this.u.uCoat.value = max(c0, (i + k) / 3 * (.55 + .45 * this.slider('richness'))); for (const p of this.pools) if (p.m) p.m.scale.set(1, max(.001, 1 - (i + k) / 2.2), 1), p.m.visible = (i + k) < 1.9 }); if (!this.live) return }
    this.food.position.y = 0; this.food.scale.setScalar(1); this.done = true; s.look(s.eye.turn + .4, .6, .1)
  }
  reopen() { this.done = false; this.stage.steamTo = 0; this.stage.eye.spin = 0; this.stage.look(this.stage.eye.turn, this.view.lift) }
}
