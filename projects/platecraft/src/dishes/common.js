// What all dishes share: plates and boards, pouring, and the book-keeping of portions.
import * as THREE from 'three'
import { V, TAU, PI, sin, cos, min, max, hypot, lerp, clamp, smooth, noise, lathe, tube, shape, random, floor, sqrt } from '../shapes.js'
import { material, food, shared } from '../looks.js'
import { pantry } from '../pantry.js'
import { Pile } from '../pile.js'

export const wood = (a = 0xb98252, b = 0x7d4c28, k = 1) => material({ roughness: .62, clearcoat: .12, clearcoatRoughness: .5 }, { uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uK: { value: k } }, `
  vec3 p=vec3(q.x*1.1,q.y*3.,q.z*.09)*uK; float g=fb(p*2.6+3.); float rings=abs(fract(g*7.+q.x*.9*uK)-.5)*2.; float fine=vn(vec3(q.x*70.,q.y*20.,q.z*2.2)*uK);
  c=mix(uA,uB,smoothstep(.25,1.,rings)*.55+fine*.28); float pl=abs(fract(q.x*.62+.5)-.5); c*=mix(.55,1.,smoothstep(.0,.012,pl)); hgt=(fine*.004+rings*.003)-(1.-smoothstep(0.,.014,pl))*.02; r=.55+.25*fine;`)
export const clay = (a, b = a, speck = 0, shine = .7) => material({ roughness: .38, clearcoat: shine, clearcoatRoughness: .12, side: 2 }, { uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uK: { value: speck } }, `
  float n=fb(q*3.); c=mix(uA,uB,smoothstep(.3,.7,n)*.6); float d=vn(q*46.); c=mix(c,c*.35,smoothstep(.9,.95,d)*uK); hgt=n*.01; r=.35+.2*n;`)
export const steel = (a = 0x4b4a48, rough = .38) => material({ roughness: rough, metalness: .45 }, { uA: { value: new THREE.Color(a) } }, `
  float n=fb(q*2.5); float s2=vn(vec3(q.x*40.,q.y*40.,q.z*3.)); c=uA*(.8+.4*n); r=roughness+.25*n+.1*s2; hgt=s2*.0015;`)
// black cast iron, seasoned: fine casting grain, turned rings on the floor, a film of oil
export const castIron = () => material({ roughness: .6, metalness: .25, clearcoat: 1, clearcoatRoughness: .28 }, {}, `
  float d=length(q.xz),n=fb(q*2.2+3.),f=vn(q*70.); float ring=sin(d*150.+n*3.)*.5+.5; float oil=smoothstep(.42,.62,fb(q*1.7+9.));
  c=mix(vec3(.085,.075,.068),vec3(.15,.13,.115),n); c*=.85+.3*f; c=mix(c,vec3(.17,.115,.07),smoothstep(.55,.8,fb(q*3.4+20.))*.35); hgt=f*.004+ring*.0012*smoothstep(1.,.85,d); r=mix(.72,.5,oil)+.12*(f-.5); wet=oil*.5*smoothstep(.98,.8,d);`)
export const lay = (geo, mat, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; return m }
// bowl or plate from an outline [radius, height]; returns the mesh and the inside height at any radius
export const vessel = (pts, mat, seg = 96) => {
  const g = lathe(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(pts.length * 9).map(p => [max(0, p.x), p.y]), seg)
  g.setIndex([...g.index.array].reverse()); const n = g.attributes.normal.array; for (let k = 0; k < n.length; k++) n[k] = -n[k]      // the outline runs from the inside out
  return lay(g, mat)
}

// a stream of sauce, broth or dressing falling from above
export class Stream {
  constructor(stage, parent, color, r = .035, look = {}) {
    this.stage = stage; this.parent = parent; this.r = r
    const g = tube([...Array(26)].map((_, i) => V(0, i / 25, 0)), () => 1, 10, V(1, 0, 0))
    this.u = { uTop: { value: 1 }, uLow: { value: 0 }, uR: { value: r } }
    this.mesh = new THREE.Mesh(g, material({ color, roughness: .25, clearcoat: 1, clearcoatRoughness: .1, transparent: !!look.clear, opacity: look.clear || 1 }, this.u, 'glow=.5;', 'float y=q.y; float w=uR*(.75+.5*y+.18*sin(y*16.+uTime*22.)+.1*sin(y*31.+uTime*35.)); mv=vec3(q.x*w+sin(y*7.+uTime*9.)*uR*.35*y,mix(uLow,uTop,y),q.z*w);'))
    this.mesh.frustumCulled = false; this.mesh.visible = false; parent.add(this.mesh)
  }
  // path(k) -> [x, y, z] of the point where it lands
  pour(seconds, path, each) {
    this.mesh.visible = true
    return this.stage.run(seconds, k => { const p = path(k), top = p[1] + 8; this.mesh.position.set(p[0], 0, p[2]); this.u.uTop.value = k > .86 ? lerp(top, p[1], (k - .86) / .14) : top; this.u.uLow.value = k < .1 ? lerp(top, p[1], k / .1) : p[1]; each?.(clamp((k - .08) / .84), p) }).then(() => { this.mesh.visible = false; this.parent.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose() })
  }
}

// a thin line of dressing or syrup that lies on whatever is below it
export function drizzle(stage, parent, color, { pts, height, r = .022, seconds = 1.3, still, look = {} }) {
  const line = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], 0, p[1]))).getPoints(pts.length * 9); for (const p of line) p.y = height(p.x, p.z) + r * .3; for (let k = 0; k < 2; k++) for (let i = 1; i < line.length - 1; i++) line[i].y = max(line[i].y, (line[i - 1].y + line[i + 1].y) / 2)
  const g = tube(line, t => { const e = r * (.7 + .8 * noise(t * pts.length * 2.2, 3)); return [e * 1.25, e * .8] }, 8), n = g.index.count
  const m = lay(g, material({ color, roughness: .18, clearcoat: 1, clearcoatRoughness: .08, transparent: !!look.clear, opacity: look.clear || 1 }, {}, 'glow=.7;')); parent.add(m)
  if (!still) { g.setDrawRange(0, 0); new Stream(stage, parent, color, r * .8, look).pour(seconds, k => { const p = line[min(line.length - 1, floor(k * line.length))]; return [p.x, p.y, p.z] }, k => g.setDrawRange(0, floor(k * n / 48) * 48)).then(() => g.setDrawRange(0, Infinity)) }
  return m
}
export const scribble = (R, seed, n = 13) => { const rnd = random(seed), a = rnd() * TAU, out = []; for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, w = sqrt(max(0, 1 - t * t)), x = t * R, z = (i % 2 ? 1 : -1) * w * R * rnd.in(.55, .95); out.push([x * cos(a) - z * sin(a), x * sin(a) + z * cos(a)]) } return out }

export class Dish {
  constructor(stage, menu, state) { this.stage = stage; this.menu = menu; this.state = state; this.group = new THREE.Group; stage.scene.add(this.group); this.portions = []; this.done = false; this.live = true; this.view = { radius: 2, aim: .1, lift: .95, turn: .5 } }
  slider(id) { return (this.state.sliders[id] ?? 50) / 100 }
  // new piles share one height map per dish
  heap(o) { this.pile = new Pile(this.group, o); this.pile.use(); return this.pile }
  count(id) { return this.portions.filter(p => p.id === id).length }
  add(id, o = {}) {
    const portion = { id, list: [] }; this.portions.push(portion); if (o.near && this.pile) o.near = { ...o.near, x: o.near.x - this.pile.group.position.x, z: o.near.z - this.pile.group.position.z }
    portion.list = this.put(id, { ...o, tag: portion }) || []; portion.near = o.near; this.stage.dirty = 2; return portion
  }
  put(id, o) { return [].concat(pantry(id)).flatMap(k => this.pile.add(k, Math.round(k.n * (this.amount ?? 1) * (o.much || 1)), { over: .55, ...o })) }
  remove(id) { if (this.done && this.whole) this.reopen(); for (let i = this.portions.length - 1; i >= 0; i--) if (this.portions[i].id === id) { const [p] = this.portions.splice(i, 1); this.lift(p); this.stage.dirty = 2; return } }
  lift(p) { if (!p.list.length) return; for (const x of p.list) this.pile.take(x); this.pile.resettle() }
  clear() { const l = this.portions; this.portions = []; for (const p of l) this.lift(p) }
  update(dt) { return this.pile ? this.pile.update(dt) : false }
  refresh() { }
  dispose() { this.live = false; this.pile?.dispose(); this.stage.scene.remove(this.group); this.group.traverse(o => { if (o.geometry && !o.isInstancedMesh) o.geometry.dispose(); if (o.material?.userData.own) o.material.dispose() }) }
}
export { pantry, shared }
