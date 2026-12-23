// Salad. Leaves fill the bowl, the rest falls in, dressing runs over it; tossing really mixes it.
import * as THREE from 'three'
import { material } from '../looks.js'
import { Dish, drizzle, scribble, wood, lay, vessel, pantry, clay } from './common.js'
import { hypot, smooth, max, min, PI, TAU, V, sin, sheet, cloud } from '../shapes.js'

const WET = { balsamik: [0x2a0d08, 1], vaj_ulliri: [0xc9a51e, .7] }
export class Salad extends Dish {
  constructor(...a) {
    super(...a); this.bowl = vessel([[0, .1], [.45, .11], [.9, .27], [1.2, .58], [1.36, .88], [1.4, .91], [1.44, .88], [1.3, .52], [.98, .16], [.55, 0], [0, 0]], wood(0xc99a63, 0x8a5a30, .8)); this.group.add(this.bowl); this.lines = []
    this.heap({ radius: 1.17, shade: 2.6 }); this.refresh(true)
  }
  refresh(first) {
    this.big = this.state.size === 'big_s'; const b = this.state.base, key = b + this.big, R = this.big ? 1.26 : 1.17
    if (key !== this.key) {
      this.key = key; const keep = this.pile.pieces.filter(p => p.tag); for (const p of this.pile.pieces) if (!p.tag) this.pile.bunch(p.k, p.v).drop(p); this.pile.pieces = []
      const up = this.big ? .16 : 0, grain = b === 'quinoa'
      this.pile.set({ radius: R, ground: (x, z) => { const d = hypot(x, z); return max(.1 + .72 * smooth(.45, 1.4, d), (grain ? .55 : .3) + up + (grain ? .1 : .12) * (1 - d * d)) }, inside: (x, z, r) => hypot(x, z) + r * .55 < R }); this.pile.clearHeights()
      this.bed?.geometry.dispose(); if (this.bed) this.group.remove(this.bed); this.bed = null
      if (grain) { const g = this.pile.ground; this.bed = lay(sheet(120, 50, (u, v) => { const a = u * TAU, r = v * (R + .06), x = Math.cos(a) * r, z = Math.sin(a) * r; return V(x, g(x, z) - .012 + (cloud(x * 5 + 9, z * 5 + 9) - .5) * .09, z) }, true), this.grains ??= material({ roughness: .65, side: 2 }, {}, 'vec2 k=cel(q.xz*21.),m=cel(q.xz*21.+vec2(3.7,9.1)); float t=min(k.x,m.x); c=mix(vec3(.93,.83,.62),vec3(.80,.64,.40),k.y*.7); c=mix(c,vec3(.55,.27,.17),step(.93,k.y)); c*=mix(1.,.42,smoothstep(.3,.62,t)); hgt=(1.-smoothstep(0.,.55,t))*.03; glow=.5;')); this.group.add(this.bed) }
      const add = (id, n) => this.pile.add(pantry(id), n, first === true && !this.stage.still ? { over: .8, from: 1.6 } : { still: true })
      if (grain) add(b, this.big ? 2100 : 1700); else { add(b, this.big ? 60 : 46); if (b === 'marule_s') add('radicchio', 9) }
      this.pile.pieces.push(...keep); if (!first) { this.pile.shake(.4); this.redraw() }
    }
    this.view = { radius: 1.6, aim: .5, lift: .9, turn: .4 }
  }
  put(id, o) { const w = WET[id]; if (!w) return super.put(id, { much: 1.15, ...o }); const L = o.tag.line = { id, k: this.lines.length + 1 }; this.lines.push(L); this.draw(L, o.still); return [] }
  draw(L, still) { const w = WET[L.id]; L.m = drizzle(this.stage, this.group, w[0], { pts: scribble(1, L.k * 7 + 1, 15), height: (x, z) => this.pile.height(x, z) - .02, r: (.014 + .02 * this.slider('dressing')) * (L.id === 'vaj_ulliri' ? .6 : 1) * (this.mixed ? .5 : 1), still, look: { clear: w[1] } }) }
  redraw() { for (const L of this.lines) { this.group.remove(L.m); L.m.geometry.dispose(); this.draw(L, true) } }
  lift(p) { if (p.line) { this.lines.splice(this.lines.indexOf(p.line), 1); this.group.remove(p.line.m) } super.lift(p) }
  async finish() {
    const s = this.stage; s.look(s.eye.turn + .5, .75)
    for (let i = 0; i < 3; i++) { for (const L of this.lines) L.m.visible = false; const P = this.pile, green = P.pieces.filter(p => !p.tag), rest = P.pieces.filter(p => p.tag); for (const p of rest) green.splice(Math.floor(green.length * (.68 + .32 * P.rnd())), 0, p); P.pieces = green; this.pile.shake(.85); await s.run(.85, k => { this.bowl.position.y = sin(k * PI) * .06 }); if (!this.live) return }
    for (const p of this.pile.pieces) { p.extra = this.lines.length ? 1 : 0 } this.mixed = true; this.redraw(); this.done = true; s.look(s.eye.turn + .4, .78, .1)
  }
  reopen() { this.done = this.mixed = false; this.stage.eye.spin = 0; this.stage.look(this.stage.eye.turn, this.view.lift) }
}
