// Ramen. Hot broth with shining drops of oil; noodles fold in and out of it, toppings float on top.
import * as THREE from 'three'
import { Dish, Stream, lay, vessel, clay, pantry } from './common.js'
import { V, TAU, PI, sin, cos, min, max, hypot, lerp, smooth, noise, random, tube, sheet, join, lathe, sqrt } from '../shapes.js'
import { material, food } from '../looks.js'

const BROTH = { tonkotsu: [0xe9d3a6, 0xf8e9c8], miso: [0xbf7f35, 0xe0a857], shoyu: [0x5c2f12, 0x9a5a26] }
export class Ramen extends Dish {
  constructor(...a) {
    super(...a); this.big = this.state.size === 'big_r'
    this.u = { uA: { value: new THREE.Color }, uB: { value: new THREE.Color }, uRich: { value: .5 }, uChili: { value: 0 }, uWave: { value: 0 } }
    this.bowl = vessel([[0, .12], [.4, .13], [.85, .3], [1.14, .66], [1.24, .98], [1.27, 1.0], [1.3, .98], [1.2, .6], [.92, .22], [.56, .07], [.54, -.02], [.46, -.03], [.44, .05], [0, .06]], material({ roughness: .35, clearcoat: .9, clearcoatRoughness: .1, side: 2 }, {}, `float n=fb(q*3.); float d=length(q.xz); vec3 dark=vec3(.055,.07,.09),red=vec3(.62,.10,.06); float a=atan(q.z,q.x)*14./6.2831853; float inside=step(dot(normalize(vN2),normalize(vec3(q.x,-.2,q.z))),0.); c=mix(dark,red,inside);
      vec2 g=vec2(fract(a)-.5,(q.y-.68)*4.2); float key=max(abs(g.x)*1.15,abs(g.y)*1.0); float ln=smoothstep(.05,.03,abs(key-.38))+smoothstep(.05,.03,abs(key-.2))*step(-.1,g.x); float bnd=smoothstep(.012,.006,abs(abs(q.y-.68)-.14)); c=mix(c,vec3(.93,.87,.74),(1.-inside)*clamp(ln*step(abs(g.y),.42)+bnd,0.,1.)*.95); c=mix(c,vec3(.93,.87,.74),smoothstep(.975,.985,q.y)*.0); hgt=n*.008; r=.3+.2*n;`, '', 'varying vec3 vN2;'))
    const bm = this.bowl.material, o = bm.onBeforeCompile; bm.onBeforeCompile = s => { o(s); s.vertexShader = s.vertexShader.replace('vO=q; vS=s;', 'vO=q; vS=s; vN2=normal;') }
    this.soup = lay(sheet(90, 40, (u, v) => V(cos(u * TAU) * v, 0, sin(u * TAU) * v), true), material({ roughness: .1, clearcoat: 1, clearcoatRoughness: .04, side: 2 }, this.u, `vec2 p=q.xz*1.2; float n=fb(vec3(p*2.2+uTime*.015,uTime*.03)),f=fb(vec3(p*7.,uTime*.04)); c=mix(uA,uB,smoothstep(.25,.75,n)*(.4+.6*uRich)); 
      vec2 d1=p+vec2(sin(uTime*.12),cos(uTime*.1))*.03; float oil=0.,edge=0.; for(int i=0;i<3;i++){ float sc=3.+float(i)*3.4; vec2 k=cel(d1*sc+float(i)*7.); float rad=.12+.3*k.y; float on=step(.35,k.y); oil=max(oil,on*smoothstep(rad,rad-.04,k.x)); edge=max(edge,on*smoothstep(.05,.0,abs(k.x-rad))); }
      vec3 oc=mix(mix(uB,vec3(1.,.78,.30),.45),vec3(.78,.09,.02),clamp(uChili*1.2,0.,1.)); c=mix(c,oc,oil*(.38+.5*min(1.,uChili))); c=mix(c,oc*1.2,edge*.22); c=mix(c,vec3(.72,.10,.02),smoothstep(1.05-uChili*.55,1.1-uChili*.4,n+f*.5)*step(.01,uChili)*.7);
      hgt=uWave*.03*sin(length(p)*26.-uTime*14.)*exp(-length(p)*1.2); r=.08; glow=.4;`))
    this.group.add(this.bowl, this.soup); this.nests = new THREE.Group; this.group.add(this.nests); this.level = 0
    this.heap({ radius: 1.02, shade: 4 }); this.refresh(true); this.pourIn()
  }
  get Y() { return this.big ? .84 : .74 }
  setLevel(k) { const y = lerp(.16, this.Y, k), r = [[.13, .4], [.3, .85], [.66, 1.14], [.98, 1.24]]; let w = .4; for (let i = 0; i < 3; i++) if (y >= r[i][0]) w = lerp(r[i][1], r[i + 1][1], min(1, (y - r[i][0]) / (r[i + 1][0] - r[i][0]))); this.soup.position.y = y; this.soup.scale.set(w + .012, 1, w + .012); this.soup.visible = k > .02; this.nests.position.y = y; this.level = k }
  pourIn() { this.setLevel(0); const s = this.stage; new Stream(s, this.group, BROTH[this.state.base][0], .09).pour(2.2, k => [.25 * cos(k * 3), this.soup.position.y, .25 * sin(k * 3)], k => { this.setLevel(k); this.u.uWave.value = .7 * (1 - k * .5) }).then(() => { if (!this.live) return; this.setLevel(1); s.steamTo = .8; s.run(1.2, k => this.u.uWave.value = .35 * (1 - k)) }) }
  refresh(first) {
    const big = this.state.size === 'big_r'; this.big = big; const [a, b] = BROTH[this.state.base]; this.u.uA.value.set(a); this.u.uB.value.set(b); this.u.uRich.value = this.slider('richness'); this.heatUp()
    this.pile.set({ ground: (x, z) => this.Y - .014 + (hypot(x, z) > 1.1 ? .1 : 0) }); if (!first) { this.setLevel(1); this.pile.resettle() } else this.pile.clearHeights()
    this.view = { radius: 1.5, aim: .55, lift: .85, turn: .35 }; this.stage.steamOver(1.0, this.Y + .1); this.bumps()
  }
  heatUp() { this.u.uChili.value = min(1, this.count('vaj_chili') * .3 + max(0, this.slider('spice') - .3) * .6) }
  // a folded bundle of wavy noodles, half above the broth
  nest(k) {
    const rnd = random(k * 13 + 3), l = [], N = 46, a = k * 2.3 + .5, d = k ? .4 : .12, dx = cos(a) * d, dz = sin(a) * d
    for (let i = 0; i < N; i++) {
      const lvl = i / N, r = rnd.in(.12, .46) * (1.15 - lvl * .4), cd = sqrt(rnd()) * (.72 - r) * (1 - lvl * .5), ca = rnd() * TAU, cx = cos(ca) * cd, cz = sin(ca) * cd, a0 = rnd() * TAU, turn = rnd.in(2.5, 6) * rnd.sign(), sd = rnd() * 90, n = 72, pts = []
      for (let j = 0; j < n; j++) { const t = j / (n - 1), q = a0 + turn * t, rr = r * (1 + .25 * sin(t * 5 + sd)) + sin(t * 24 + sd) * .014, x = cx + cos(q) * rr, z = cz + sin(q) * rr, m = 1 - min(1, hypot(x, z) / .76) ** 2; pts.push(V(x, -.05 + m * (.09 + .13 * lvl) + .016 * sin(t * 24 + sd) + .03 * (noise(t * 6 + sd, 3) - .5) - .12 * smooth(.9, 1, Math.abs(t * 2 - 1)), z)) }
      l.push(tube(pts, () => .0285, 8))
    }
    const m = lay(join(l), this.wheat ??= food({ a: 0xffe6a0, b: 0xf7cf72, grain: [4, .8, .1], shine: .8, rough: .3, soft: 1.5, bump: [30, .001], open: .28 })); m.position.set(dx, 0, dz); return m
  }
  bumps() { for (const m of this.nests.children) this.pile.stamp(m.position.x, m.position.z, .62, this.Y - .03, 0, 0, .16, true) }
  put(id, o) {
    if (id === 'nudla') { const m = this.nest(this.count(id) - 1); o.tag.nest = m; this.nests.add(m); if (!o.still) { this.stage.run(.5, k => { m.position.y = 2.4 * (1 - k * k); if (k === 1) this.splash() }); } this.bumps(); this.pile.resettle(); return [] }
    if (id === 'vaj_chili') { if (o.still) { this.heatUp(); return [] } const c0 = this.u.uChili.value; this.heatUp(); const c1 = this.u.uChili.value; this.u.uChili.value = c0; new Stream(this.stage, this.group, 0xb81a04, .022).pour(1.1, k => [cos(k * 12) * .75, this.Y, sin(k * 12) * .75], k => this.u.uChili.value = lerp(c0, c1, k)); return [] }
    if (id === 'alga') { const n = this.count(id) - 1; return this.pile.add(pantry(id), 2, { ...o, at: [0, 1].map(i => { const a = -2.2 + (n * 2 + i) * .24; return [cos(a) * .93, sin(a) * .93, -a - PI / 2 + PI] }) }) }
    const l = super.put(id, { ...o }); if (!o.still) this.stage.wait(.6).then(() => this.live && this.splash()); return l
  }
  lift(p) { if (p.nest) { this.nests.remove(p.nest); p.nest.geometry.dispose(); this.pile.resettle(); this.bumps(); this.pile.resettle() } super.lift(p); this.heatUp() }
  splash() { this.stage.run(1.4, k => this.u.uWave.value = .3 * (1 - k)) }
  update(dt) { const r = super.update(dt); return r || this.stage.steam > .01 }
  async finish() {
    const s = this.stage; s.steamTo = 1; if (!this.sticks) { this.sticks = new THREE.Group; const m = food({ a: 0x7c2a1a, b: 0x4d150c, grain: [4, 1, .2], stretch: [.3, 1, 6], shine: .6, rough: .4 }); for (const i of [0, 1]) { const c = lay(tube([V(-1.55, 0, 0), V(0, 0, 0), V(1.45, 0, 0)], t => .042 - t * .02, 8), m); c.position.set(0, 0, i * .15); c.rotation.y = i * .05; this.sticks.add(c) } this.sticks.rotation.y = .55; this.group.add(this.sticks) }
    this.sticks.visible = true; s.look(s.eye.turn + .5, .68); await s.run(.7, k => this.sticks.position.set(.55, 1.045 + 1.6 * (1 - k * k), .62)); this.done = true; s.look(s.eye.turn + .3, .66, .1)
  }
  reopen() { this.done = false; if (this.sticks) this.sticks.visible = false; this.stage.eye.spin = 0; this.stage.look(this.stage.eye.turn, this.view.lift) }
}
const abs2 = Math.abs
