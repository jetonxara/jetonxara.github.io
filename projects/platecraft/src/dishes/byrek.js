// Byrek in its tray. The sheets go down, the filling goes in, the top goes on, the oven does the rest.
// Afterwards one slice is lifted out, so you see your own layers.
import * as THREE from 'three'
import { Dish, lay, castIron, wood, vessel, clay, pantry } from './common.js'
import { V, TAU, PI, sin, cos, min, max, hypot, lerp, clamp, smooth, atan2, abs, noise, sheet, disc, lathe, join } from '../shapes.js'
import { material } from '../looks.js'

const R = 1.5, FILL = { spinaq_gjize: [0x33691e, 0xf6f1e0], djathe_gjize: [0xfffaf0, 0xf2dfae], mish_grire: [0x8a5130, 0x5d3018], kungull: [0xf58a14, 0xd96a08], presh: [0xa9cc7a, 0xeef0cc] }
export class Byrek extends Dish {
  whole = true      // once finished, a change means opening it again
  constructor(...a) {
    super(...a); this.u = { uBake: { value: 0 }, uCrisp: { value: .6 }, uThick: { value: 0 }, uTop: { value: .2 }, uC1: { value: new THREE.Color(0xf7edd8) }, uC2: { value: new THREE.Color(0xf7edd8) }, uC3: { value: new THREE.Color(0xf7edd8) }, uC4: { value: new THREE.Color(0xf7edd8) } }
    const brown = `float heat=uBake*(.6+.75*uCrisp); `
    // sheets seen from above: folds and flakes
    const top = m => material({ roughness: .6, clearcoat: .6, clearcoatRoughness: .35, side: 2 }, this.u, `${brown}
      vec2 p=q.xz; float sc=mix(1.,.62,uThick); vec2 w=p*2.2*sc+vec2(fb(vec3(p*1.6,1.)),fb(vec3(p*1.6,7.)))*2.4; float r1=1.-abs(vn(vec3(w*1.3,2.))*2.-1.),r2=1.-abs(vn(vec3(w*2.9,5.))*2.-1.); float fold=smoothstep(.45,1.,r1)*.6+smoothstep(.6,1.,r2)*.4; float st=fb(vec3(p*1.15*sc+vec2(3.,8.),3.))*9.+atan(p.y,p.x)*.0; float lay=fract(st),step1=smoothstep(.0,.14,lay)*(1.-smoothstep(.2,1.,lay)),rim=step1; float n=fb(vec3(p*3.,4.)),f=fb(vec3(p*14.,2.));
      c=mix(vec3(.96,.90,.77),vec3(1.,.97,.89),fold); c=mix(c,vec3(.98,.84,.52),smoothstep(.55,.7,n)*.35*(1.-uBake));
      vec3 gold=mix(vec3(.88,.60,.23),vec3(.68,.34,.09),smoothstep(.25,.8,n*.6+fold*.5)); c=mix(c,gold,smoothstep(.05,.45,heat)); c=mix(c,vec3(.66,.30,.07),smoothstep(.5,.95,heat*.6+fold*.35+(f-.5)*.5)*.8); c=mix(c,vec3(.33,.13,.03),smoothstep(.85,1.3,heat*.62+fold*.5+(f-.5)*.7)*.8);
      c=mix(c,vec3(.99,.82,.50),rim*.24*heat); hgt=fold*mix(.045,.07,uThick)+step1*.02*(.3+.7*uBake)+f*.014+uBake*.018*smoothstep(.45,.55,vn(vec3(w*4.5,1.))); r=mix(.55,.48,uBake)+.2*(f-.5); wet=.35+.5*smoothstep(.5,.7,n); glow=.45;`)
    // the cut side: petë on petë with your filling between them
    const cutLook = material({ roughness: .7, clearcoat: .3, side: 2 }, { ...this.u }, `${brown}
      float y=uvc.y, x=uvc.x, H=uTop; float wob=(fb(vec3(x*3.,y*4.,2.))-.5)*.05; float t=y/H; float low=mix(.16,.22,uThick),hi=1.-mix(.24,.34,uThick); float inn=smoothstep(low-.03,low+.03,t+wob)*smoothstep(hi+.03,hi-.03,t+wob);
      float lf=mix(40.,24.,uThick); float ln=mix(abs(fract((y+wob*.35)*lf)-.5)*2.,.55,clamp(fwidth(y)*lf*1.6-.3,0.,1.)); c=mix(vec3(.80,.55,.27),vec3(.99,.92,.74),smoothstep(.15,.75,ln)); c=mix(c,vec3(.66,.34,.10),smoothstep(.75,1.,abs(t*2.-1.))*smoothstep(.1,.6,heat)*.8);
      vec2 g=cel(vec2(x*15.,y*20.)+fb(vec3(x*8.,y*8.,3.))*1.5); float k=g.y; vec3 fl=k<.25?uC1:k<.5?uC2:k<.75?uC3:uC4; fl*=.7+.5*fb(vec3(x*20.,y*20.,1.)); fl*=1.-.45*smoothstep(.35,.7,g.x); c=mix(c,fl,inn); hgt=mix((1.-ln)*-.012,-g.x*.03,inn); r=mix(.75,.5,inn); wet=inn; glow=.4;`, '', 'varying vec2 uvc;')
    const o = cutLook.onBeforeCompile; cutLook.onBeforeCompile = s => { o(s); s.vertexShader = s.vertexShader.replace('vO=q; vS=s;', 'vO=q; vS=s; uvc=vec2(length(position.xz),position.y);') }
    this.topLook = top(); this.cutLook = cutLook; cutLook.userData.own = this.topLook.userData.own = 1
    this.tray = vessel([[0, .0], [.6, .0], [1.2, .0], [1.52, .01], [1.6, .06], [1.68, .3], [1.72, .33], [1.75, .3], [1.66, .0], [1.5, -.05], [0, -.05]], castIron()); this.board = lay(disc(1.95, .1, .35, 90, 8), wood(0x9a6a40, 0x5c3a20), -.1); this.group.add(this.board, this.tray)
    this.body = new THREE.Group; this.group.add(this.body); this.close = 0; this.cups = new THREE.Group; this.group.add(this.cups)
    this.heap({ radius: R * .93, shade: 5 }); this.refresh(true)
  }
  get arc() { return { 'fetë': PI * .27, gjysme: PI, tere: TAU }[this.state.size] }
  get level() { return this.portions.filter(p => FILL[p.id]).length }
  get tall() { return .13 + .07 * min(6, this.level) + this.u.uThick.value * .06 }
  refresh(first) {
    const slice = this.state.size === 'fetë', A = this.arc; this.u.uThick.value = this.state.base === 'peta_gjelle' ? 1 : 0; this.u.uCrisp.value = this.slider('crisp')
    this.tray.visible = !slice; this.board.scale.setScalar(slice ? .62 : 1); this.board.position.y = slice ? -.06 : -.1; this.off = slice ? -.86 : 0; for (const g of [this.body, this.pile.group]) g.position.z = this.off
    const inA = (x, z, r) => { const d = hypot(x, z); if (d + r * .6 > R * .93) return false; if (A > 6) return true; const a = abs(atan2(x, z)); return a < A / 2 && d * sin(A / 2 - a) > r * .7 }
    this.inA = inA; this.setGround()
    if (this.size !== this.state.size) { this.size = this.state.size; if (!first) { for (const p of this.pile.pieces) [p.x, p.z] = this.pile.spot(p.k, p.r); this.pile.resettle({ hop: .3 }) } }
    this.wrap(); this.view = slice ? { radius: 1.12, aim: .12, lift: .7, turn: .5 } : { radius: 1.95, aim: .05, lift: .92, turn: .4 }; this.stage.steamOver(slice ? .7 : R * .8, .3)
  }
  setGround() { const slice = this.state.size === 'fetë'; this.pile.span = R * 1.3; this.pile.set({ ground: (x, z) => this.close > .5 ? (this.inA(x, z, 0) ? this.surface(hypot(x, z)) : 0) : .05 + (slice ? 0 : smooth(R * .86, R * 1.02, hypot(x, z)) * .16), inside: this.inA }) }
  surface(d) { return this.tall * (1 - .62 * smooth(R * .84, R, d)) + .02 }
  // the pastry between two angles: base sheet, top, cut sides
  part(a0, a1, closed) {
    const g = new THREE.Group, n = max(6, Math.round((a1 - a0) * 26)), H = this.tall, ang = u => lerp(a0, a1, u), at = (a, r, y) => V(sin(a) * r, y, cos(a) * r), full = a1 - a0 > 6.2
    const crumple = (a, r) => (noise(sin(a) * r * 3 + 9, cos(a) * r * 3 + 9, 3) - .5) * .05 + (noise(sin(a) * r * 8 + 30, cos(a) * r * 8 + 30, 5) - .5) * .026
    if (!closed) { const s = lay(sheet(n, 36, (u, v) => { const a = ang(u), r = v * R * (1.06 + .05 * noise(sin(a) * 5 + 9, cos(a) * 5 + 9)); return at(a, r, .03 + crumple(a, r) * .5 + smooth(R * .86, R * 1.05, r) * .27 * (.75 + .5 * noise(sin(a) * 4 + 9, cos(a) * 4 + 3))) }), this.topLook); g.add(s); return g }
    const t = lay(sheet(n * 2, 64, (u, v) => { const a = ang(u), r = v * R; return at(a, r, this.surface(r) + crumple(a, r) * (1 - smooth(.95, 1, v))) }), this.topLook)
    const rim = lay(sheet(n, 6, (u, v) => { const a = ang(u); return at(a, R + sin(v * PI) * .04, this.surface(R) * (1 - v)) }), this.topLook); g.add(t, rim)
    if (!full) for (const a of [a0, a1]) g.add(lay(sheet(50, 10, (u, v) => { const r = u * R; return at(a, r, v * (this.surface(r) + crumple(a, r) * (1 - smooth(.95, 1, u)))) }), this.cutLook))
    return g
  }
  wrap() {
    this.body.traverse(o => o.geometry?.dispose()); this.body.clear(); const A = this.arc, c = this.close, cols = this.portions.filter(p => FILL[p.id]).flatMap(p => FILL[p.id]); for (let i = 0; i < 4; i++) this.u['uC' + (i + 1)].value.set(cols.length ? cols[(i * 2 + (i > 1 ? 1 : 0)) % cols.length] : 0xf7edd8); this.u.uTop.value = this.tall
    this.slice = null
    if (c < .5) this.body.add(this.part(-A / 2, A / 2, false))
    else if (this.state.size === 'fetë') this.body.add(this.part(-A / 2, A / 2, true))
    else { const w = PI / 10, m = this.state.size === 'gjysme' ? .0 : .0; if (A > 6) this.body.add(this.part(m + w, m + TAU - w, true)); else this.body.add(this.part(-A / 2, m - w, true), this.part(m + w, A / 2, true)); this.slice = this.part(m - w, m + w, true); this.body.add(this.slice) }
    for (const p of this.portions) if (FILL[p.id]) for (const x of p.list) { const b = this.pile.bunch(x.k, x.v); b.mesh.visible = c < .5 }
  }
  put(id, o) {
    if (id === 'kos') { this.yogurt(); return [] }
    if (this.done && FILL[id]) this.reopen()
    const part = { 'fetë': .45, gjysme: 1.1, tere: 2 }[this.state.size]; const l = super.put(id, { ...o, much: part }); if (FILL[id]) queueMicrotask(() => { if (this.live) { this.wrap() } }); return l
  }
  yogurt() {
    const n = this.count('kos'); this.cups.clear(); const slice = this.state.size === 'fetë'
    for (let i = 0; i < min(3, n); i++) { const g = new THREE.Group, a = (slice ? 1.45 : .95) + i * .62, d = slice ? 1.34 : 2.22, b = vessel([[0, .03], [.2, .04], [.34, .16], [.38, .3], [.4, .31], [.41, .29], [.36, .1], [.2, 0], [0, 0]], this.bowl ??= clay(0xe9f0f4, 0xd6e2ea, .3), 60); const y = lay(sheet(50, 16, (u, v) => V(cos(u * TAU) * v * .355, .235 + .035 * sin(v * 9 - u * TAU) * (1 - v) + .02 * (1 - v), sin(u * TAU) * v * .355), true), this.white ??= material({ color: 0xffffff, roughness: .35, clearcoat: .6 }, {}, 'glow=.8; hgt=fb(q*9.)*.012; c=vec3(.985,.975,.94);')); y.material.side = 2; g.add(b, y); g.position.set(sin(a) * d, -.09, cos(a) * d); this.cups.add(g) }
    this.stage.frame({}, this.view.radius + (n ? (this.state.size === 'fetë' ? .3 : .42) : 0), this.view.aim)
  }
  lift(p) { super.lift(p); if (p.id === 'kos') this.yogurt(); else this.wrap() }
  fillHide(v) { for (const b of this.pile.bunches.values()) if (!b.mesh.material.userData.keep) b.mesh.visible = v }
  async finish() {
    const s = this.stage; if (this.close < .5) {
      this.close = 1; this.wrap(); this.fillHide(false); const g = this.body; s.look(s.eye.turn + .2, .8)
      const seeds = this.pile.pieces.filter(p => p.k.id === 'susam_b'); this.kept = this.pile.pieces.filter(p => p.k.id !== 'susam_b'); this.pile.pieces = seeds; this.setGround(); this.pile.resettle(); if (seeds[0]) for (const b of this.pile.bunches.values()) if (b.geo === seeds[0].k.geo[0]) b.mesh.visible = true
      await s.run(.7, k => { const e = k * k; g.position.y = 2.6 * (1 - e); g.scale.set(1, lerp(.3, 1, e), 1) }); if (!this.live) return
    }
    s.ovenTo = 1; const b0 = this.u.uBake.value; s.look(s.eye.turn + .7, .6); await s.wait(.7); if (!this.live) return
    await s.run(4.6, k => { this.u.uBake.value = lerp(b0, 1, smooth(0, 1, k)); this.body.scale.y = this.pile.group.scale.y = 1 + .16 * smooth(.1, .8, k); for (const p of this.pile.pieces) { p.heat = k; if (!p.move) this.pile.bunch(p.k, p.v).write(p) } })
    if (!this.live) return; s.ovenTo = 0; s.steamTo = 1; this.done = true
    if (this.slice) { const m = this.slice, on = this.pile.pieces.filter(p => abs(atan2(p.x, p.z)) < PI / 10).map(p => [p, p.at.clone()]); s.look(1.0 + Math.round((s.eye.turn - 1.0) / TAU) * TAU, .55, 0); await s.wait(.7); await s.run(1.3, k => { const e = smooth(0, 1, k), y = sin(min(1, k * 1.15) * PI * .5) * .34, z = e * 1.0; m.position.set(0, y, z); for (const [p, a] of on) { p.at.set(a.x, a.y + y / 1.16, a.z + z); this.pile.bunch(p.k, p.v).write(p) } }) }
    s.look(s.eye.turn - .2, .5, 0)
  }
  reopen() { this.done = false; this.close = 0; this.u.uBake.value = 0; this.body.position.y = 0; this.body.scale.y = this.pile.group.scale.y = 1; if (this.kept) { this.pile.pieces = [...this.kept, ...this.pile.pieces]; this.kept = null } this.setGround(); this.pile.resettle(); this.fillHide(true); this.wrap(); const s = this.stage; s.steamTo = 0; s.eye.spin = 0; s.look(s.eye.turn, this.view.lift) }
}
