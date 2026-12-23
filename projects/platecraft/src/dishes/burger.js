// Burger. A real stack: each layer lands on the one below, cheese hangs over the edge,
// and the tower sways a little. Closing it presses everything together.
import * as THREE from 'three'
import { Dish, lay, pantry, wood, steel } from './common.js'
import { V, TAU, PI, sin, cos, min, max, hypot, lerp, clamp, smooth, noise, cloud, sqrt, pow, atan2, abs, disc, box, tube, sheet, shape, weld, lathe, join, paint, random, flatUV, curve } from '../shapes.js'
import { material, food } from '../looks.js'
import { tomatoSlice, pickleLook, baconLook, strip } from '../pantry.js'
import { friedEgg } from './egg.js'

const R = .62
const BUN = { brioche: [0xc4742a, 0xf0bd72, 1, 0], sezam: [0xb9651f, 0xe9b060, .75, 1], integrale: [0x7d4a24, 0xb98350, .35, 0] }
const bunLook = () => material({ roughness: .5, clearcoat: 1, clearcoatRoughness: .22 }, { uA: { value: new THREE.Color }, uB: { value: new THREE.Color }, uGloss: { value: 1 }, uSeedy: { value: 0 } }, `
  float n=fb(q*3.),f=fb(q*16.); float cutf=smoothstep(.995,.999,uFlip>.5?-vN1.y:vN1.y); float up=uFlip>.5? smoothstep(-.02,.3,q.y):smoothstep(.0,.2,.2-q.y);
  c=mix(uB,uA,clamp(up+(n-.5)*.5,0.,1.)); c*=.94+.12*f; c=mix(c,c*vec3(.7,.55,.42),smoothstep(.6,.8,n)*up*.6); c=mix(c,vec3(.25,.13,.06),uSeedy*smoothstep(.78,.84,vn(q*38.))); wet=uGloss*up; r=.55; hgt=f*.005+vn(q*60.)*.0015;
  vec2 k=cel(q.xz*13.); float ring=length(q.xz); vec3 crumb=mix(vec3(.98,.88,.66),vec3(.80,.52,.22),smoothstep(.35,.62,ring+(n-.5)*.35)*.75+.12); crumb*=1.-.35*smoothstep(.3,.05,k.x)*k.y;
  c=mix(c,crumb,cutf); wet*=1.-cutf; hgt=mix(hgt,-.016*smoothstep(.35,.05,k.x)*k.y+f*.008,cutf); r=mix(r,.85,cutf); glow=.3+.3*cutf;`, '', 'varying vec3 vN1;')

export class Burger extends Dish {
  whole = true      // once finished, a change means opening it again
  constructor(...a) {
    super(...a)
    const paper = sheet(40, 40, (u, v) => { const x = (u - .5) * 2.7, z = (v - .5) * 2.7; return V(x, .012 + .05 * pow(noise(x * 2.2 + 9, z * 2.2 + 9), 2) * smooth(.7, 1.3, hypot(x, z)) + .12 * pow(max(0, max(abs(x), abs(z)) - .95), 2) * noise(x * 2 + 5, z * 2), z) })
    this.paper = lay(paper, food({ a: 0xeee4d0, b: 0xdccdb0, grain: [3, .9, .1], side: 2, rough: .85, bump: [6, .07], soft: .2 })); this.paper.rotation.y = .5
    this.board = lay(disc(1.95, .12, .35, 90, 8), wood(0x8b5a34, 0x4f2f1a), -.062)
    this.group.add(this.board, this.paper); this.tower = new THREE.Group; this.tower.position.y = .03; this.group.add(this.tower)
    this.heap({ radius: 2, shade: .55, ground: (x, z) => this.topY ? this.topY * smooth(R * 1.02, R * .72, hypot(x, z)) : 0 })
    this.layers = []; this.sway = [0, 0, 0, 0]; this.press = 0
    // buns
    const bun = (pts, flip) => { const g = shape(weld(lathe(pts, 72)), v => { const a = atan2(v.z, v.x), k = 1 + (noise(cos(a) * 2 + 5, sin(a) * 2 + 5, flip) - .5) * .05; v.x *= k; v.z *= k }); const m = bunLook(); m.userData.u.uFlip = { value: flip }; const o = m.onBeforeCompile; m.onBeforeCompile = s => { o(s); s.vertexShader = s.vertexShader.replace('vO=q; vS=s;', 'vO=q; vS=s; vN1=normal;') }; const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k; return lay(g, m) }
    const P = (list, n = 40) => new THREE.SplineCurve(list.map(p => new THREE.Vector2(...p))).getPoints(n).map(p => [max(0, p.x), p.y])
    this.heel = bun([[0, 0], [R * .5, 0], ...P([[R * .86, 0], [R * .98, .05], [R * 1.0, .13], [R * .955, .2]], 14), [R * .93, .205], [R * .5, .205], [0, .205]], 0)
    this.hat = new THREE.Group; this.crown = bun([[0, 0], [R * .5, 0], [R * .9, 0], ...P([[R * .95, .008], [R * 1.05, .1], [R * .98, .27], [R * .72, .43], [R * .36, .5], [.0, .515]], 34)], 1); this.hat.add(this.crown); const prof = P([[R * 1.05, .1], [R * .98, .27], [R * .72, .43], [R * .36, .5], [.0, .515]], 60), at = d => { let j = prof.length - 2; while (j > 0 && prof[j][0] < d) j--; const [a, b] = [prof[j], prof[j + 1]], t = clamp((a[0] - d) / (a[0] - b[0] || 1)); return [lerp(a[1], b[1], t), (a[1] - b[1]) / (a[0] - b[0] || 1)] }
    this.seeds = new THREE.InstancedMesh(pantry('susam').geo[0], this.plain('susam'), 130); const rnd = random(4), O = new THREE.Object3D
    for (let i = 0; i < 130; i++) { const a = i * 2.39996, d = sqrt((i + .5) / 130) * R * .86 * rnd.in(.93, 1.05), [y0, s] = at(d), y = y0 - .003; O.position.set(cos(a) * d, y, sin(a) * d); O.up.set(0, 1, 0); O.quaternion.setFromUnitVectors(V(0, 1, 0), V(-cos(a) * s, 1, -sin(a) * s).normalize()); O.rotateY(rnd() * TAU); O.scale.setScalar(1.35); O.updateMatrix(); this.seeds.setMatrixAt(i, O.matrix) }
    this.seeds.castShadow = true; this.hat.add(this.seeds); this.group.add(this.hat); this.tower.add(this.heel)
    this.sides = new THREE.Group; this.group.add(this.sides); this.hatPose(0); this.refresh(true)
  }
  plain(id) { return pantry(id).mat }
  get height() { return .205 + this.layers.reduce((s, l) => s + l.h, 0) }
  // the top bun waits beside the burger (0) and jumps onto it (1)
  hatPose(k) { const h = this.height * (1 - this.press * .1) + .03 - .02, a = [1.13, .3, -.44], y = lerp(a[1], h, k) + sin(k * PI) * .7; this.hat.position.set(lerp(a[0], this.sway[0] * h * .5, k), y, lerp(a[2], 0, k)); this.hat.rotation.set(lerp(.35, 0, k), k * 2.2, lerp(-.95, 0, k)); this.hatK = k }
  refresh(first) {
    const [a, b, g, s] = BUN[this.state.base]; for (const m of [this.heel, this.crown]) { const u = m.material.userData.u; u.uA.value.set(a); u.uB.value.set(b); u.uGloss.value = g; u.uSeedy.value = this.state.base === 'integrale' ? 1 : 0 } this.seeds.visible = !!s
    for (const l of this.layers) if (l.sear) l.sear(this.slider('sear'))
    const menu = this.state.size === 'menu'; if (menu && !this.sides.children.length) this.extras(); this.sides.visible = menu
    this.fit(first)
  }
  fit() { const h = this.height + (this.done ? .5 : .15), menu = this.state.size === 'menu'; this.view = { radius: max(menu ? 1.75 : 1.25, h * .72), aim: h * .5, lift: this.done ? .3 : .42, turn: .45 }; this.stage.frame({}, this.view.radius, this.view.aim); this.topY = this.height; this.pile.clearHeights(); this.stage.steamOver(R, h) }

  extras() {      // fries and a drink
    const card = food({ a: 0xd8412f, b: 0xc93727, grain: [3, .4, 0], rough: .7, side: 2 }), g = this.sides
    const boxy = sheet(40, 10, (u, v) => { const a = u * TAU, w = .3 + v * .1, d = .17 + v * .05, c = cos(a), s = sin(a), k = pow(pow(abs(c), 5) + pow(abs(s), 5), -.2); return V(c * k * w, v * (.62 + (s > 0 ? -.14 * pow(1 - abs(c), .8) : .16 * pow(1 - abs(c), .6))), s * k * d) }, true)
    const f = lay(boxy, card); f.position.set(-1.12, .02, -.5); f.rotation.y = .75; g.add(f)
    const rnd = random(12), fr = []; for (let i = 0; i < 44; i++) { const q = box(.06, rnd.in(.5, .74), .06, .012, .03, i % 5); q.rotateX(rnd.in(-.16, .2)); q.rotateZ(rnd.in(-.24, .24)); q.rotateY(rnd() * 3); q.translate(rnd.in(-.27, .27), .6 + rnd.in(-.05, .15), rnd.in(-.13, .13)); fr.push(q) }
    const chips = lay(join(fr), food({ a: 0xf6cf6c, b: 0xe0a23c, grain: [7, 1, .2], bump: [26, .008], rough: .6, soft: .5 })); f.add(chips)
    const cup = lay(lathe([[0, 0], [.27, 0], [.36, .98], [.375, 1], [.36, 1.01]], 48), food({ a: 0xfff6e8, b: 0xf6e7cc, grain: [2, .3, 0], rough: .55, side: 2, shine: .3 })); cup.position.set(-.35, .02, -1.25)
    const band = lay(lathe([[.302, .32], [.334, .66]], 48), card); cup.add(band); const lid = lay(lathe([[0, 1.05], [.3, 1.05], [.32, 1.03], [.39, 1.02], [.39, .97], [.37, .96]], 48), food({ a: 0xffffff, rough: .3, shine: .6, side: 2 })); cup.add(lid)
    const straw = lay(tube(curve([[0, .5, 0], [.02, 1.1, 0], [.05, 1.42, 0], [.16, 1.56, .02], [.28, 1.62, .04]], 30), () => .03, 12, V(0, 0, 1)), card); cup.add(straw); g.add(cup)
  }

  layer(id, k) {
    const sd = k * 1.7 + 1, rnd = random(k * 31 + 7), M = (geo, mat, h, y = 0) => { const o = new THREE.Group; o.add(lay(geo, mat, y)); return { o, h } }
    if (id === 'viç' || id === 'pule' || id === 'vegan') {
      const g = shape(disc(R * 1.0, .2, .9, 90, 16), (v, n) => { const a = atan2(v.z, v.x), d = hypot(v.x, v.z) / R, w = 1 + (noise(cos(a) * 3 + 5, sin(a) * 3 + 5, sd) - .5) * .13; v.x *= w; v.z *= w; v.addScaledVector(n, (cloud(v.x * 7 + 20, v.y * 7 + 20, v.z * 7 + sd * 5) - .5) * .1) })
      const L = { 'viç': { a: 0x8a4e30, b: 0x4e2817, dots: [0x2a120a, .32, 17], bump: [15, .045], shine: .6 }, pule: { a: 0xe6b471, b: 0xc08140, dots: [0x7d4316, .25, 9], bump: [13, .03], shine: .4 }, vegan: { a: 0x9a6b3a, b: 0x6d4a24, dots: [0x5f8a2c, .22, 15], bump: [18, .035], shine: .25 } }[id]
      const m = food({ ...L, grain: [6, 1, .25], rough: .5, soft: .15, baked: [0x1e0b05, .9] }), r = M(g, m, .185, .1); r.sear = v => { const base = new THREE.Color(L.a), b2 = new THREE.Color(L.b), d = lerp(1.18, .62, v); m.userData.u.uA.value.copy(base).multiplyScalar(d); m.userData.u.uB.value.copy(b2).multiplyScalar(d) }; r.sear(this.slider('sear')); return r
    }
    if (id === 'cheddar' || id === 'kackavall_b') {
      const g = weld(new THREE.BoxGeometry(1.24, .034, 1.24, 40, 2, 40)); const turn = rnd() * 1.5
      shape(g, v => { const d = hypot(v.x, v.z), lim = R * .97; if (d > lim) { const o = d - lim, s = min(1, o * 6); const nd = lim + .045 * s + o * .12, k2 = nd / d; const y = v.y; v.x *= k2; v.z *= k2; v.x += v.x / nd * y * s; v.z += v.z / nd * y * s; v.y = y * (1 - s) - o * .92 } v.y += (noise(v.x * 4 + sd, v.z * 4) - .5) * .02 })
      const col = id === 'cheddar' ? [0xffa21c, 0xf58a0a] : [0xffe08a, 0xf3c75c], r = M(g, food({ a: col[0], b: col[1], grain: [3, .5, 0], shine: .5, rough: .38, soft: .9, bump: [9, .005] }), .034, .02); r.o.rotation.y = turn; return r
    }
    if (id === 'marule') {
      const leafs = [...Array(4)].map((_, i) => { const a0 = i / 4 * TAU + rnd(); return sheet(120, 26, (u, v) => { const a = a0 + (u - .5) * 2.1, e = smooth(.66, 1, v), w = sin(u * 26 + i * 2 + sin(u * 9)) * .06 * e + sin(u * 57 + i) * .022 * e * e + (noise(u * 9 + i * 7, v * 3) - .5) * .08 * e, rr = v * R * (1.2 + .07 * sin(u * 9 + i) + .025 * sin(u * 43 + i)); return V(cos(a) * rr, .045 + i * .01 + .02 * e + w - max(0, rr - R * 1.05) * .9, sin(a) * rr) }) })
      for (const g of leafs) paint(g, v => { const d = clamp(hypot(v.x, v.z) / R / 1.2), c = new THREE.Color(0xe4f0b4).lerp(new THREE.Color(0x58a52c), smooth(.35, 1, d)); return c })
      return M(join(leafs), food({ a: 0xffffff, b: 0xd9e8c0, colors: true, side: 2, grain: [6, .4, .2], shine: .5, rough: .4, soft: 1.1, bump: [16, .012] }), .075)
    }
    if (id === 'domate_b') { const a = rnd() * 3, l = [0, 1, 2].map(i => { const g = disc(.31, .065, .4, 44, 10); g.rotateX(rnd.in(-.07, .07)); g.translate(cos(a + i * 2.094) * .33, .035 + i * .012, sin(a + i * 2.094) * .33); return g }); return M(join(l), tomatoSlice(), .078) }
    if (id === 'turshi') { const a = rnd() * 3, l = [0, 1, 2, 3, 4].map(i => { const g = shape(disc(.19, .045, .4, 48, 10), v => { v.y += sin(v.x * 62) * .008 }); g.rotateX(rnd.in(-.1, .1)); g.rotateY(rnd() * 3); const d = i ? .4 : 0; g.translate(cos(a + i * TAU / 4) * d, .03 + (i % 2) * .012, sin(a + i * TAU / 4) * d); return g }); return M(join(l), pickleLook(), .056) }
    if (id === 'qepe_karam') { const l = []; for (let i = 0; i < 46; i++) { const a = rnd() * TAU, d = sqrt(rnd()) * R * .92, r = rnd.in(.09, .24), q = rnd() * TAU, s = rnd.in(1.5, 4); l.push(tube([...Array(16)].map((_, j) => { const t = q + j / 15 * s; const x = cos(a) * d + cos(t) * r, z = sin(a) * d + sin(t) * r, o = hypot(x, z); return V(x, .045 + sin(t * 2 + i) * .025 - max(0, o - R) * .9, z) }), t => [.011, .024], 6)) } return M(join(l), food({ a: 0xc9822f, b: 0x7c3e12, grain: [6, 1, .3], shine: 1, rough: .28, soft: 1, bump: [30, .003] }), .07) }
    if (id === 'vezë_b') { const o = friedEgg(R * .98, k + 2, { uCook: { value: 1 }, uDone: { value: .35 } }, R * .95, .12); o.position.y = 0; const g = new THREE.Group; g.add(o); return { o: g, h: .06, bulge: .1 } }
    if (id === 'proshute_b') { const l = [-1, 0, 1].map(i => { const g = strip(1.5, .24, k * 3 + i + 5, 12); g.translate(0, .012, i * .29); g.rotateY(.2 * i); return shape(g, v => { const d = hypot(v.x, v.z); if (d > R) v.y -= (d - R) * .55 }) }); const r = M(join(l), baconLook(), .07); r.o.rotation.y = rnd() * 3; return r }
    // sauces: a glossy puddle with drips over the edge
    const col = { ketchup: [0xc01a0c, 0x9c1006], mustard: [0xf2b211, 0xd99505], special: [0xf2a878, 0xe48a57] }[id], drips = [...Array(6)].map(() => [rnd() * TAU, rnd.in(.08, .3), rnd.in(.09, .16)])
    const g = sheet(110, 24, (u, v) => { const a = u * TAU, wob = .9 + (noise(cos(a) * 2 + 5, sin(a) * 2 + 5, sd) - .5) * .28; let drip = 0; for (const [d, l, w] of drips) { const q = abs(atan2(sin(a - d), cos(a - d))) / w; if (q < 1) drip = max(drip, l * pow(1 - q * q, .6)) } const full = R * wob + drip * 1.3, r = v * full, lim = R * .985, o = max(0, r - lim), rr = min(r, lim) + (o > 0 ? .02 : 0), th = .035 * pow(1 - pow(v, 6), .5); return V(cos(a) * (rr + (o ? th : 0)), .004 + (o ? 0 : th) - o, sin(a) * (rr + (o ? th : 0))) }, true)
    g.setIndex([...g.index.array].reverse()); g.computeVertexNormals(); return M(g, food({ a: col[0], b: col[1], grain: [5, .6, .1], shine: 1, rough: .22, soft: .5, side: 2, bump: [12, .006] }), .024)
  }

  put(id, o) { const l = this.layer(id, this.made = (this.made || 0) + 1); l.y = this.height; l.id = id; this.layers.push(l); o.tag.layer = l; l.o.children.forEach(m => m.traverse(x => x.castShadow = x.receiveShadow = true)); this.tower.add(l.o); l.vy = 0; l.at = o.still ? l.y : l.y + 2.6 + (o.wait || 0) * 3; l.sq = 0; l.off = [(noise(this.made * 3.3, 2) - .5) * .07, (noise(this.made * 3.3, 8) - .5) * .07]; l.o.position.set(l.off[0], l.at, l.off[1]); if (this.done) this.reopen(); this.fit(); return [] }
  lift(p) { const l = p.layer, i = this.layers.indexOf(l); if (i < 0) return; this.layers.splice(i, 1); this.tower.remove(l.o); l.o.traverse(m => m.geometry?.dispose()); this.fit() }
  update(dt) {
    let go = super.update(dt), y = .205; const s = this.sway
    for (const l of this.layers) {
      if (l.at > y + 1e-4 || l.vy) { l.vy -= 16 * dt; l.at += l.vy * dt; if (l.at <= y) { if (l.vy < -1) { l.sq = min(1, -l.vy * .16); s[2] += (l.off[0] - .01) * 3.2; s[3] += l.off[1] * 3.2 } l.at = y; l.vy = 0 } go = true } else if (l.at < y) l.at = y
      if (l.sq > .003) { l.sq *= Math.exp(-dt * 9); go = true } else l.sq = 0
      const k = (1 - l.sq * .35) * (1 - this.press * .1), h = l.at * (1 - this.press * .1); l.o.scale.set(1 + l.sq * .06 + this.press * .025, k, 1 + l.sq * .06 + this.press * .025); l.o.position.set(l.off[0] + s[0] * h * h * .5, h, l.off[1] + s[1] * h * h * .5); l.o.rotation.x = s[1] * h * .8; l.o.rotation.z = -s[0] * h * .8; y += l.h
    }
    for (const i of [0, 1]) { s[i + 2] += (-s[i] * 90 - s[i + 2] * 3.2) * dt; s[i] += s[i + 2] * dt * .5; if (abs(s[i]) + abs(s[i + 2]) > .002) go = true; else s[i] = s[i + 2] = 0 }
    if (this.hatK === 1) this.hatPose(1)
    return go
  }
  async finish() {
    const s = this.stage; this.done = true; this.fit(); s.look(s.eye.turn + .5, .3); await s.run(.75, k => this.hatPose(smooth(0, 1, k))); if (!this.live) return
    this.sway[2] += .5; await s.run(.7, k => { this.press = k < .3 ? smooth(0, .3, k) * 1.5 : 1 + .5 * (1 - smooth(.3, 1, k)) * cos((k - .3) * 14); this.hatPose(1) }); s.steamTo = .55; s.look(s.eye.turn + .6, .26, .16)
  }
  reopen() { this.done = false; const s = this.stage; s.steamTo = 0; s.eye.spin = 0; this.press = 0; if (this.hatK) { const k0 = this.hatK; s.run(.6, k => this.live && !this.done && this.hatPose(k0 * (1 - smooth(0, 1, k)))) } this.fit(); s.look(s.eye.turn, this.view.lift) }
}
