// Breakfast in a black iron pan: eggs in the middle, everything else around them.
import * as THREE from 'three'
import { Dish, lay, castIron, wood, vessel, pantry } from './common.js'
import { V, TAU, PI, sin, cos, min, max, hypot, lerp, smooth, atan2, disc, tube, curve, shape, weld, box, lathe } from '../shapes.js'
import { friedEgg, scrambled, omelette } from './egg.js'

export class Breakfast extends Dish {
  constructor(...a) {
    super(...a); this.u = { uCook: { value: .08 }, uDone: { value: .5 } }
    this.pan = new THREE.Group; const iron = castIron(); this.body = vessel([[0, .02], [.3, .02], [.6, .02], [.8, .02], [.9, .03], [.975, .065], [1.03, .13], [1.09, .26], [1.13, .3], [1.16, .28], [1.08, .06], [.98, -.04], [.5, -.05], [0, -.05]], iron)
    const grip = lay(shape(tube([...Array(30)].map((_, i) => V(1.08 + i / 29 * 1.05, .23 + i / 29 * .14, 0)), t => [.09 + .06 * smooth(.15, .7, t) - .05 * smooth(.92, 1, t), .035], 16), v => v), iron); this.pan.add(this.body, grip); this.pan.rotation.y = 1.0
    this.group.add(this.pan, lay(disc(1.55, .1, .3, 80, 6), wood(0xd9b48a, 0xa87c52), -.1))
    this.heap({ radius: 1, shade: 3.2 }); this.eggs = new THREE.Group; this.group.add(this.eggs); this.refresh(true)
  }
  refresh(first) {
    const big = this.state.size === 'big_bf', K = this.K = big ? 1.55 : 1.3, key = this.state.base + K; this.pan.scale.setScalar(K); this.group.children[1].scale.set(K, 1, K); this.group.children[1].position.y = -.05 * K - .052
    if (this.key !== key) {
      this.key = key; this.eggs.clear(); const b = this.state.base, u = this.u, put = (m, x, z, r = 0) => { m.position.set(x, .025 * K, z); m.rotation.y = r; this.eggs.add(m) }
      this.zones = []
      if (b === 'vezë_syzi') (big ? [[-.52, -.5, .62], [.42, -.62, .6], [-.12, .22, .56]] : [[-.42, -.34, .6], [.42, -.36, .58]]).forEach(([x, z, r], i) => { put(friedEgg(r, i + 1, u), x, z, i * 2); this.zones.push([x, z, r * .92, .07]) })
      else if (b === 'omëletë') { put(omelette(big ? 1.02 : .86, 2, u), 0, -.38, -.12); this.zones.push([-.42, -.34, .42, .24], [.42, -.4, .42, .24], [0, -.34, .52, .26]) }
      else { put(scrambled(big ? .88 : .7, 4, u), -.05, -.3); this.zones.push([-.05, -.3, big ? .74 : .6, .15]) }
      const Rr = K * .97, egg = (x, z) => { let h = 0; for (const [a, c, r, t] of this.zones) { const d = hypot(x - a, z - c) / r; if (d < 1) h = max(h, t * Math.sqrt(1 - d * d * .8)) } return h }
      this.pile.set({ radius: Rr, ground: (x, z) => { const d = hypot(x, z); return d > Rr * 1.2 ? 0 : .025 * K + egg(x, z) + smooth(Rr * .98, Rr * 1.16, d) * .26 * K }, inside: (x, z, r) => { if (hypot(x, z) + r * .85 > Rr) return false; for (const [a, c, q] of this.zones) if (hypot(x - a, z - c) < q * .85 + r * .5) return false; return true } })
      if (first) this.pile.clearHeights(); else this.pile.shake(.35)
    }
    this.u.uDone.value = this.slider('doneness'); this.view = { radius: K * 1.2, aim: .1, lift: .92, turn: .1 }; this.stage.steamOver(K * .8, .15)
  }
  put(id, o) { const k = pantry(id), list = this.pile.add(k, Math.round(k.n * (k.n > 3 ? 1.35 : 1)), { over: .35, scale: 1.18, ...o }); return list }
  async finish() {
    const s = this.stage; s.look(s.eye.turn + .5, .7); s.steamTo = 1; const c0 = this.u.uCook.value, base = this.pan.position.clone()
    await s.run(3.4, k => { this.u.uCook.value = max(c0, smooth(0, .85, k)); const j = sin(k * 90) * .004 * smooth(0, .1, k) * smooth(1, .8, k); this.eggs.position.y = Math.abs(j); for (const p of this.pile.pieces) { p.heat = max(p.heat, k * .8); if (!p.move) this.pile.bunch(p.k, p.v).write(p) } })
    if (!this.live) return; this.done = true; s.look(s.eye.turn + .4, .75, .1)
  }
  reopen() { this.done = false; this.stage.steamTo = 0; this.stage.eye.spin = 0 }
}
