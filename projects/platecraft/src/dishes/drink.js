// Drinks. Fruit falls into the glass; blending spins it all into one smoothie whose colour
// is worked out from what you put in.
import * as THREE from 'three'
import { Dish, Stream, lay, pantry } from './common.js'
import { V, TAU, PI, sin, cos, min, max, hypot, lerp, clamp, smooth, noise, lathe, sheet, tube, join, curve, disc } from '../shapes.js'
import { material, food } from '../looks.js'

const BASE = { qumesht_bajame: 0xf3e6d0, uje_kokosi: 0xdfeae0, kos_g: 0xfdf8ee }
const JUICE = { banane: [0xf4e2a4, .8], luleshtrydhe: [0xe8294a, 2.4], boronica: [0x4b2a6e, 1.9], mango: [0xff9d12, 1.4], spinaq_d: [0x4f9a2a, 1.8], gjalpe_kikiriku: [0xb4783c, 1], mjalte: [0xe9a31c, .2], proteine_pluhur: [0xefdcc0, .7] }
export class Drink extends Dish {
  whole = true      // once finished, a change means opening it again
  constructor(...a) {
    super(...a); this.u = { uCol: { value: new THREE.Color(0xf3e6d0) }, uOld: { value: new THREE.Color(0xf3e6d0) }, uMix: { value: 0 }, uSwirl: { value: 0 }, uChia: { value: 0 }, uThickness: { value: .5 }, uTopY: { value: 1 } }
    this.liquid = lay(new THREE.BufferGeometry, material({ roughness: .3, clearcoat: .6, side: 2 }, this.u, `float a=atan(q.z,q.x),n=fb(vec3(cos(a+q.y*3.*uSwirl-uTime*6.*uSwirl)*1.6,q.y*2.2,sin(a+q.y*3.*uSwirl-uTime*6.*uSwirl)*1.6)),f=fb(q*22.); float k=smoothstep(uMix*1.5-.5,uMix*1.5-.1,n); c=mix(uCol,uOld,k)*(.9+.18*n); c=mix(c,c*1.25+.05,smoothstep(.6,.75,f)*.25*uMix); c=mix(c,vec3(.10,.08,.07),smoothstep(.86-.1*uChia,.9-.1*uChia,vn(q*30.))*step(.01,uChia)*.85); float foam=smoothstep(uTopY-.16,uTopY,q.y)*uMix; vec2 bb=cel(vec2(a*6.,q.y*13.)); float bub=step(.45,bb.y)*foam; c=mix(c,c*1.18+.05,foam*.45); c=mix(c,c*1.3+.09,smoothstep(.05,.0,abs(bb.x-.1-.12*bb.y))*bub*.55); float flat1=step(uTopY-.004,q.y); vec2 b2=cel(q.xz*17.); c=mix(c,c*1.22+.05,flat1*uMix*smoothstep(.05,.0,abs(b2.x-.12-.15*b2.y))*step(.5,b2.y)*.6); hgt=f*.0016; r=.3; glow=1.;`))
    this.glass = lay(new THREE.BufferGeometry, material({ color: 0xffffff, roughness: .03, transparent: true, side: 2, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 2.2, depthWrite: false }, { uOpen: { value: 0 } }, 'vec3 N=normalize(vNormal),E=normalize(vViewPosition); float k=1.-abs(dot(N,E)); al=.045+.62*pow(k,2.6); vec3 F=reflect(-E,N*sign(dot(N,E))); float bar=smoothstep(.10,.03,abs(F.x+.52))*smoothstep(-.75,.1,F.y)+.5*smoothstep(.05,.01,abs(F.x-.60)); al+=bar*.42; c=mix(vec3(.80,.90,.92),vec3(1.),clamp(bar*1.4+pow(k,5.),0.,1.)); r=.03;')); this.glass.renderOrder = 5; this.glass.castShadow = false; this.glass.receiveShadow = false
    this.coaster = lay(disc(.78, .08, .4, 70, 6), food({ a: 0xd9a878, b: 0xb98454, grain: [18, 1, .6], bump: [34, .02], rough: .9 }), -.042)
    this.group.add(this.coaster, this.liquid, this.glass); this.heap({ radius: .4, shade: 1.6 }); this.refresh(true); this.pourIn()
  }
  rad(y) { return lerp(.42, .56, y / this.H) }
  refresh(first) {
    const big = this.state.size === 'big_d'; this.H = big ? 1.75 : 1.4; const H = this.H
    this.glass.geometry.dispose(); this.glass.geometry = lathe([[0, 0], [.42, 0], [.47, .02], [.475, .1], [.6, H], [.585, H + .02], [.57, H], [.445, .12], [.4, .09], [0, .09]].map(p => p), 90)
    this.pile.set({ radius: .42, ground: (x, z) => hypot(x, z) > .5 ? 0 : .1, inside: (x, z, r) => hypot(x, z) + r * .9 < .47 + .02 }); if (first) this.pile.clearHeights(); else { this.pile.resettle(); this.setLevel(this.done ? .9 : this.base()) }
    const c = new THREE.Color(BASE[this.state.base]); if (!this.done) { this.u.uOld.value.copy(c); this.u.uCol.value.copy(c) } else this.u.uCol.value.copy(this.juice())
    this.u.uThickness.value = this.slider('thick'); this.iced(first); this.view = { radius: H * .74, aim: H * .5, lift: .38, turn: .3 }
  }
  base() { return .17 }
  iced(first) { const n = Math.round(this.slider('ice') * 6), now = this.pile.pieces.filter(p => p.k.id === 'ice'); if (first === true) { this.stage.wait(1.4).then(() => this.live && this.pile.add(pantry('ice'), n - this.pile.pieces.filter(p => p.k.id === 'ice').length, { over: .4 })); return } if (this.done) { this.top(); return } for (const p of now.slice(n)) this.pile.take(p); if (now.length > n) this.pile.resettle(); if (now.length < n) this.pile.add(pantry('ice'), n - now.length, { over: .3 }) }
  setLevel(k) {
    this.lev = k; const y = .1 + (this.H - .1) * k; this.u.uTopY.value = y; const pk = this.done || this.u.uMix.value > .5 ? this.slider('thick') : 0; this.liquid.geometry.dispose(); const r = v => lerp(.436, .572, (v - .1) / (this.H - .1)) - .004
    const w = sheet(60, 26, (u, v) => { const a = u * TAU; if (v < .5) { const h = lerp(.095, y, v * 2); return V(cos(a) * r(h), h, sin(a) * r(h)) } const d = 1 - (v - .5) * 2; return V(cos(a) * r(y) * d, y + pk * .12 * (1 - d) * (1 + .5 * sin(d * 16 - a)) + (d > .9 ? .012 * (d - .9) * 10 : 0), sin(a) * r(y) * d) }, true); w.setIndex([...w.index.array].reverse()); w.computeVertexNormals(); this.liquid.geometry = w; this.liquid.visible = k > .01
  }
  pourIn() { this.setLevel(0); new Stream(this.stage, this.group, BASE[this.state.base], .05).pour(1.3, k => [0, .1 + this.H * k * this.base(), 0], k => this.setLevel(k * this.base())) }
  juice() { const c = new THREE.Color(0, 0, 0), b = new THREE.Color(BASE[this.state.base]); let w = 1.1; c.add(b.multiplyScalar(1.1)); for (const p of this.portions) { const j = JUICE[p.id]; if (j) { c.add(new THREE.Color(j[0]).multiplyScalar(j[1])); w += j[1] } } c.multiplyScalar(1 / w); const h = {}; c.getHSL(h); return c.setHSL(h.h, min(1, h.s * 1.6 + .05), h.l * 1.02) }
  put(id, o) {
    if (this.done) { this.reopen() }
    const y = () => .1 + this.H * this.lev
    if (id === 'gjalpe_kikiriku' || id === 'mjalte') { const honey = id === 'mjalte', n = this.count(id), sp = curve([...Array(26)].map((_, i) => { const t = i / 25, a = t * 13 + n * 2, yy = lerp(this.H * .93, this.H * .32, t); return [cos(a) * (this.rad(yy) - .022), yy, sin(a) * (this.rad(yy) - .022)] }), 150), drips = [...Array(7)].map((_, i) => { const p = sp[Math.floor(14 + i * 19)], L = .08 + .24 * noise(i * 3.7, n); return tube([...Array(9)].map((_, j) => { const t = j / 8, yy = p.y - L * t, k = (this.rad(yy) - .018) / hypot(p.x, p.z); return V(p.x * k, yy, p.z * k) }), t => [.017 + .012 * smooth(.6, 1, t), .012], 8, V(-p.z, 0, p.x)) }), m = lay(join(tube(sp, t => { const e = min(1, t * 9, (1 - t) * 9); return [.013 * e + .002, (.024 + .03 * noise(t * 17, n)) * e + .003] }, 10), drips), material({ color: honey ? 0xf0a010 : 0xb77a3e, roughness: .2, clearcoat: 1, transparent: honey, opacity: honey ? .8 : 1 }, {}, 'glow=.9;hgt=fb(q*14.)*.01;')); this.group.add(m); o.tag.line = m; if (!o.still) { const c = m.geometry.index.count; this.stage.run(1.2, k => m.geometry.setDrawRange(0, Math.floor(k * c / 48) * 48)).then(() => m.geometry.setDrawRange(0, Infinity)) } return [] }
    if (id === 'fara_chia') { this.u.uChia.value = this.count(id); this.seed ??= { id: 'chia', geo: [new THREE.SphereGeometry(.013, 6, 5)], mat: food({ a: 0x4a4038, b: 0x1c1613, grain: [4, 1, .8] }), r: .014, h: .014, tries: 2, space: 0, cap: 128 }; return this.pile.add(this.seed, 60, { over: .8, ...o }) }
    if (id === 'proteine_pluhur') { this.dust ??= { id: 'dust', geo: [new THREE.SphereGeometry(.016, 6, 4)], mat: food({ a: 0xf6e7cd, b: 0xe6cfa6, rough: 1 }), r: .02, h: .017, tries: 2, space: 0, cap: 256 }; return this.pile.add(this.dust, 190, { over: .8, ...o }) }
    const k = pantry(id); k.stiff = .95; k.sink = .02; return this.pile.add(k, Math.round(k.n * (this.H > 1.5 ? 1.7 : 1.35)), { over: .5, scale: .92, much: 1, ...o })
  }
  lift(p) { if (p.line) { this.group.remove(p.line); p.line.geometry.dispose() } super.lift(p); this.u.uChia.value = this.count('fara_chia') }
  top() { if (this.crown) { this.crown.dispose(); this.crown = null } }
  async finish() {
    const s = this.stage, u = this.u, P = this.pile; u.uCol.value.copy(this.juice()); s.look(s.eye.turn + .4, .3); const l0 = this.lev, at = P.pieces.map(p => [p, p.at.clone(), hypot(p.at.x, p.at.z), Math.atan2(p.at.z, p.at.x)]), lines = this.portions.filter(p => p.line).map(p => p.line)
    for (const p of P.pieces) p.move = null; P.moving.clear()
    await s.run(3.2, k => {
      const sp = smooth(0, .25, k) * smooth(1, .85, k); u.uSwirl.value = sp; u.uMix.value = smooth(.15, .8, k); this.setLevel(lerp(l0, .9, smooth(.05, .7, k)))
      at.forEach(([p, a, r, w], i) => { const t = k * 3.2, ang = w + (t * t * 5 + i), rr = lerp(r, .3 * (i % 5) / 5 + .06, smooth(0, .3, k)), z = max(.0001, 1 - smooth(.25 + .4 * p.seed, .5 + .4 * p.seed, k)); p.at.set(cos(ang) * rr, lerp(a.y, .3 + (i * .37 % 1) * this.H * .5, smooth(0, .35, k)) + sin(t * 9 + i) * .06, sin(ang) * rr); p.q.setFromEuler(new THREE.Euler(t * 9 + i, t * 7, i)); p.s3.setScalar(p.s * z); P.bunch(p.k, p.v).write(p) })
      for (const m of lines) { m.scale.setScalar(max(.001, 1 - smooth(.1, .4, k))); m.visible = k < .4 } this.group.position.x = sin(k * 200) * .004 * sp
    }); if (!this.live) return
    this.group.position.x = 0; this.done = true; this.setLevel(.9); this.garnish(); s.frame({}, this.H * .95, this.H * .64); s.look(s.eye.turn + .4, .42, .12)
  }
  garnish() {
    const g = this.extra = new THREE.Group; const y = .1 + (this.H - .1) * .9; const st = lay(tube([V(.1, .3, .06), V(-.12, y + .1, -.06), V(-.3, this.H + .62, -.16)], () => .036, 14, V(0, 0, 1)), this.pipe ??= material({ roughness: .4, clearcoat: .5 }, {}, 'float k=step(.5,fract(q.y*4.+atan(q.z,q.x)*.16)); c=mix(vec3(.98),vec3(.10,.35,.42),k);')); g.add(st)
    const n = Math.round(this.slider('ice') * 3); for (let i = 0; i < n; i++) { const k = pantry('ice'), m = lay(k.geo[i % 2], k.mat); const a = i * 2.1 + 1; m.position.set(cos(a) * .24, y + .05, sin(a) * .24); m.rotation.set(i, a, .4 * i); g.add(m) }
    const f = this.portions.map(p => p.id).filter(i => ['luleshtrydhe', 'banane', 'mango', 'boronica'].includes(i))[0]; if (f) { const k = pantry(f), many = f === 'boronica' ? 3 : 1; for (let i = 0; i < many; i++) { const m = lay(k.geo[0], k.mat); if (many > 1) m.position.set(.28 + i * .1 - .1, y + .1 + (i === 1 ? .06 : 0), .2 - i * .12); else { m.position.set(.5, this.H + .08, .28); m.rotation.set(1.1, 0, -.5); m.scale.setScalar(1.05) } g.add(m) } }
    for (const m of g.children) m.castShadow = true; this.group.add(g); const top = g.position; this.stage.run(.5, k => top.y = 1.4 * (1 - k) ** 2)
  }
  reopen() { this.done = false; this.stage.frame({}, this.view.radius, this.view.aim); if (this.extra) this.group.remove(this.extra); this.extra = null; const s = this.stage; s.eye.spin = 0; this.u.uMix.value = 0; this.u.uSwirl.value = 0; this.u.uOld.value.set(BASE[this.state.base]); this.u.uCol.value.copy(this.u.uOld.value); this.setLevel(this.base()); for (const p of this.pile.pieces) { p.s3.setScalar(p.s); p.at.copy(p.to); p.q.copy(p.tq); this.pile.bunch(p.k, p.v).write(p) } for (const p of this.portions) if (p.line) { p.line.visible = true; p.line.scale.setScalar(1) } s.look(s.eye.turn, this.view.lift) }
}
