// Pizza. Sauce and cheese are painted into two small maps; the dough shader turns them into
// a wet layer that melts, bubbles and browns in the oven.
import * as THREE from 'three'
import { Dish, Stream, wood, lay, pantry } from './common.js'
import { V, TAU, PI, sin, cos, min, max, hypot, lerp, clamp, smooth, noise, sqrt, pow, lathe, disc, atan2 } from '../shapes.js'
import { material } from '../looks.js'

const SIZE = { s: 1.25, m: 1.6, l: 2.25 }, MAP = 512
const DOUGH = { klasik: [.24, .125, .06, 0xf4e8cc], 'hollë': [.13, .06, .04, 0xf5ead0], kore: [.36, .19, .07, 0xf4e8cc], integral: [.24, .115, .065, 0xcfab80] }
const SAUCE = { domate: '#b3210d', e_bardhe: '#f6ecd2', pikante: '#8e1204' }, CHEESE = { mozzarella: '#fbf1d6', kackavall: '#f4cf6c', djathe_tym: '#e2ac66' }

const HEAD = `
  float doughR(vec2 p){ float a=atan(p.y,p.x); return uR*(1.+.011*sin(a*2.+1.)+.008*sin(a*3.+4.)+.005*sin(a*5.+2.)); }
  float hump(float t){ return pow(clamp(1.-pow(abs(t*2.-1.),2.4),0.,1.),.5); }
  float doughH(vec2 p){ float R=doughR(p),t=(length(p)-(R-uRim.x))/uRim.x; float puff=fb(vec3(p*2.4,2.)); float h=uRim.y*(.55+.5*uBake)*(.55+1.*puff);
    if(t<=0.) return uRim.z*(1.+.25*(puff-.5)); if(t<.5) return uRim.z*(1.+.25*(puff-.5))+h*smoothstep(-.05,.5,t)*(1.+.12*smoothstep(.2,.5,t)*(puff-.5)); return (uRim.z+h)*hump(min(t,1.)); }
  vec4 cheeseAt(vec2 p){ return texture2D(tCheese,p/(uR*2.3)+.5); }
  float cover(float k,vec2 p){ return smoothstep(.1,.42,k+(fb(vec3(p*5.,5.))-.5)*.34*smoothstep(0.,.1,k)); }
  float topH(vec2 p){ float k=cheeseAt(p).a,cv=cover(k,p)*uMelt; float s0=texture2D(tSauce,p/(uR*2.3)+.5).a; float b=fb(vec3(p*4.5,uTime*.25*uBub)); 
    return s0*.014+cv*(.018+.045*k+.026*uBake*smoothstep(.5,.75,b)+.03*uBub*smoothstep(.5,.7,vn(vec3(p*9.,uTime*1.6)))); }
`
export class Pizza extends Dish {
  constructor(...a) {
    super(...a)
    const cv = () => { const c = document.createElement('canvas'); c.width = c.height = MAP; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = false; t.flipY = false; return { x: c.getContext('2d'), t } }
    this.sauce = cv(); this.cheese = cv()
    const u = this.u = { uR: { value: 1.6 }, uRim: { value: V(.25, .15, .07) }, uBake: { value: 0 }, uMelt: { value: 0 }, uBub: { value: 0 }, uChar: { value: .5 }, uDough: { value: new THREE.Color }, uBran: { value: 0 }, uCut: { value: 0 }, uStuff: { value: 0 }, tSauce: { value: this.sauce.t }, tCheese: { value: this.cheese.t } }
    this.mat = material({ roughness: .8, clearcoat: 1, clearcoatRoughness: .3 }, u, `
      vec2 p=q.xz; float d=length(p),R=doughR(p),t=(d-(R-uRim.x))/uRim.x; float n=fb(vec3(p*3.,1.)),f=fb(vec3(p*13.,4.));
      // dough, raw and floury, then baked
      c=uDough*(.94+.12*n); c=mix(c,vec3(1.),smoothstep(.52,.8,f)*.45*(1.-uBake)); c=mix(c,uDough*.45,uBran*smoothstep(.74,.8,vn(vec3(p*34.,2.))));
      float top=smoothstep(.02,.5,t)*(1.-.5*smoothstep(.8,1.,t)), heat=uBake*(.42+.5*top+.55*(n-.5)+.35*(uChar-.5));
      c=mix(c,vec3(.80,.50,.20)*mix(1.,.8,uBran),smoothstep(.08,.5,heat)); c=mix(c,vec3(.52,.23,.065),smoothstep(.45,.95,heat+.25*(f-.5)));
      vec2 k1=cel(p*4.6+3.); float leo=smoothstep(.42,.1,k1.x+.5*(f-.5))*step(1.-uChar*.95,k1.y)*top*smoothstep(.45,.9,uBake); c=mix(c,vec3(.055,.028,.015),leo*.9*uChar);
      wet=0.; r=.82; hgt=fb(vec3(p*16.,1.))*.012+vn(vec3(p*50.,1.))*.002; glow=.35*(1.-uBake*.6);
      if(uStuff>.5){ float ooze=smoothstep(.66,.74,fb(vec3(p*3.4,9.)))*smoothstep(.12,.3,t)*smoothstep(.75,.5,t)*uBake; c=mix(c,vec3(.98,.80,.42),ooze); wet=ooze*.7; r=mix(r,.35,ooze); }
      // sauce
      vec4 sc=texture2D(tSauce,p/(uR*2.3)+.5); float sa=smoothstep(.2,.6,sc.a+(f-.5)*.4); vec3 scol=sc.rgb*(.78+.5*fb(vec3(p*9.,2.))); scol=mix(scol,scol*vec3(.72,.6,.5),uBake*.7);
      c=mix(c,scol,sa); wet=mix(wet,mix(.28,.15,uBake),sa); r=mix(r,.5,sa); hgt+=sa*fb(vec3(p*13.,8.))*.011;
      // melted cheese
      vec4 ch=cheeseAt(p); float k=ch.a,cv=cover(k,p)*uMelt; vec3 cc=ch.rgb; float b=fb(vec3(p*4.5,0.)); cc=mix(mix(cc,sc.rgb*vec3(1.,1.3,1.4),.22*sa*smoothstep(.75,.2,k)),cc,smoothstep(.2,.9,k)); cc*=.93+.14*n;
      float brown=uBake*(smoothstep(.44,.7,b+.22*(uChar-.4))*.9+.12+.2*uChar); cc=mix(cc,vec3(.86,.52,.16),brown*.8); cc=mix(cc,vec3(.36,.13,.03),smoothstep(.66,.84,b+.24*(uChar-.4)+(f-.5)*.12)*uBake*.85);
      c=mix(c,cc,cv); wet=mix(wet,.42,cv); r=mix(r,.46,cv); glow=mix(glow,.6,cv*.8); hgt+=cv*(fb(vec3(p*7.,3.))*.02+.004*fb(vec3(p*26.,3.)));
      // the cuts
      float an=atan(p.y,p.x)*4./3.14159265; float ln=abs(fract(an)-.5)*3.14159*.25*d*2./2.; ln=(.5-abs(fract(an)-.5))*.7854*d; float ct=smoothstep(.014,.004,ln+(f-.5)*.01)*uCut*smoothstep(1.,.9,t); c=mix(c,c*vec3(.38,.24,.16),ct*.6); wet*=1.-ct;
    `, 'float hh=doughH(q.xz),R=doughR(q.xz); mv=vec3(q.x*R/uR,0.,q.z*R/uR); mv.y=doughH(mv.xz)+topH(mv.xz); q=mv;', HEAD)
    // the surface: normals come from the height, so they are worked out in the shader
    this.mat.onBeforeCompile = (old => s => { old(s); s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n').replace(/vec3 mv=position; \{([\s\S]*?)\}/, (m) => m + ` { vec2 e=vec2(.012,0.); float a=doughH(q.xz+e.xy)+topH(q.xz+e.xy)-doughH(q.xz-e.xy)-topH(q.xz-e.xy),b=doughH(q.xz+e.yx)+topH(q.xz+e.yx)-doughH(q.xz-e.yx)-topH(q.xz-e.yx); objectNormal=normalize(vec3(-a,2.*e.x,-b)); }`) })(this.mat.onBeforeCompile)
    this.mat.userData.own = 1
    this.board = lay(new THREE.BufferGeometry, wood(0xc08a57, 0x80502b)); this.board.receiveShadow = true
    this.crust = lay(new THREE.BufferGeometry, this.mat); this.crust.frustumCulled = false; this.group.add(this.board, this.crust)
    this.heap({ radius: 1, shade: 6 }); this.refresh(true)
    this.view = { radius: this.R * 1.06, aim: .08, lift: 1.02, turn: .5 }
  }
  get R() { return SIZE[this.state.size] }
  refresh(first) {
    const R = this.R, [w, h, t, col] = DOUGH[this.state.base], u = this.u; const was = this.was; this.amount = 1.55 * (R / 1.6) ** 1.8
    if (was !== R + this.state.base) {
      const rad = []; for (let i = 0; i <= 64; i++) rad.push((R - w) * i / 64); for (let i = 1; i <= 30; i++) rad.push(R - w + w * (i < 30 ? .5 - .5 * cos(i / 30 * PI) : 1))
      const S = 176, P = [], I = []; for (const r of rad) for (let j = 0; j < S; j++) P.push(cos(j / S * TAU) * r, 0, sin(j / S * TAU) * r)
      for (let i = 0; i < rad.length - 1; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S; I.push(a, b, a + S, b, b + S, a + S) }
      const g = new THREE.BufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I)
      this.crust.geometry.dispose(); this.crust.geometry = g
      this.board.geometry.dispose(); this.board.geometry = disc(R * 1.13, .14, .35, 90, 10); this.board.position.y = -.071
      const old = this.pile.radius, k = first ? 1 : (R - w) / this.inner; this.inner = R - w
      this.pile.set({ radius: this.inner, ground: (x, z) => { const d = hypot(x, z); return (d > R ? 0 : t) + this.melted * this.dense(x, z) }, inside: (x, z, r) => hypot(x, z) + min(r, .16) * .8 < this.inner })
      u.uR.value = R; u.uRim.value.set(w, h, t)
      if (!first) { for (const p of this.pile.pieces) { p.x *= k; p.z *= k } this.pile.resettle() } else this.pile.clearHeights()
      this.was = R + this.state.base
    }
    u.uDough.value.set(col); u.uBran.value = this.state.base === 'integral' ? 1 : 0; u.uStuff.value = this.state.base === 'kore' ? 1 : 0
    u.uChar.value = this.slider('crisp'); this.view = { ...this.view, radius: R * 1.06 }; this.stage.steamOver(R * .8, .1)
  }
  get melted() { return this.u ? this.u.uMelt.value : 0 }
  dense(x, z) { if (!this.grid) return 0; const m = MAP / 8, i = clamp(Math.floor((x / this.R / 2.3 + .5) * m), 0, m - 1), j = clamp(Math.floor((z / this.R / 2.3 + .5) * m), 0, m - 1); return smooth(0, .3, this.grid[j * m + i]) * .05 + min(1, this.grid[j * m + i] * 1.4) * .055 }

  put(id, o) {
    if (SAUCE[id]) { this.ladle(id, o); return [] }
    if (CHEESE[id]) {
      const list = super.put(id, o); o.tag.id = id
      for (const p of list) this.melt1(id, p)
      this.cheese.t.needsUpdate = true; return list
    }
    return super.put(id, o)
  }
  px(v) { return (v / this.R / 2.3 + .5) * MAP }
  // each shred leaves a soft spot in the cheese map; it shows once the oven melts it
  melt1(id, p) { const c = this.cheese.x, r = .24 * p.s * MAP / this.R / 2.3, X = this.px(p.x), Y = this.px(p.z), g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, CHEESE[id] + '3a'); g.addColorStop(.6, CHEESE[id] + '20'); g.addColorStop(1, CHEESE[id] + '00'); c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2); const m = MAP / 8, G = this.grid ??= new Float32Array(m * m), a = (X / 8) | 0, b = (Y / 8) | 0; for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) if (a + i >= 0 && a + i < m && b + j >= 0 && b + j < m) G[(b + j) * m + a + i] += .05 }
  dab(c, col, x, z, r, a) { const X = this.px(x), Y = this.px(z), q = r * MAP / this.R / 2.3, g = c.createRadialGradient(X, Y, 0, X, Y, q), h = k => col + Math.round(a * k * 255).toString(16).padStart(2, '0'); g.addColorStop(0, h(1)); g.addColorStop(.55, h(.75)); g.addColorStop(1, h(0)); c.fillStyle = g; c.fillRect(X - q, Y - q, q * 2, q * 2) }
  ladle(id, o) {
    const col = SAUCE[id], R = this.inner, n = o.near, turns = 5.2, start = this.count(id) * 1.7, rich = this.count(id) > 1 ? .22 : .34; let last = 0
    const path = k => { const s = sqrt(k); if (n) return [n.x + cos(k * 9) * .22 * s, .1, n.z + sin(k * 9) * .22 * s]; const a = s * turns * TAU + start; return [cos(a) * s * (R - .06), .1, sin(a) * s * (R - .06)] }
    const draw = to => { const N = n ? 40 : 330; for (; last < to * N; last++) { const p = path(last / N); this.dab(this.sauce.x, col, p[0] + (noise(last * .7, 1) - .5) * .06, p[2] + (noise(last * .7, 9) - .5) * .06, n ? .17 : .2, rich) } this.sauce.t.needsUpdate = true }
    if (o.still) { draw(1); return }
    this.u.uMelt.value > .5 && 0
    new Stream(this.stage, this.group, col, .05).pour(n ? .7 : 1.5, path, k => draw(k)).then(() => this.live && draw(1))
  }
  repaint() {
    this.sauce.x.clearRect(0, 0, MAP, MAP); this.cheese.x.clearRect(0, 0, MAP, MAP); this.grid = null
    const all = this.portions; this.portions = []
    for (const p of all) { this.portions.push(p); if (SAUCE[p.id]) this.ladle(p.id, { still: true, near: p.near }); if (CHEESE[p.id]) for (const x of p.list) this.melt1(p.id, x) }
    this.sauce.t.needsUpdate = this.cheese.t.needsUpdate = true
  }
  lift(p) { super.lift(p); if (SAUCE[p.id] || CHEESE[p.id]) { this.repaint(); this.pile.resettle() } }

  async finish() {      // the oven
    const s = this.stage, u = this.u; s.ovenTo = 1; s.look(s.eye.turn + .9, .62); const b0 = u.uBake.value, m0 = u.uMelt.value; await s.wait(1.1); if (!this.live) return
    let sunk = false
    await s.run(5.2, k => {
      u.uMelt.value = max(m0, smooth(.05, .5, k)); u.uBake.value = lerp(b0, 1, smooth(.15, 1, k)); u.uBub.value = smooth(.15, .4, k) * smooth(1, .8, k)
      for (const p of this.pile.pieces) { p.heat = max(p.heat, smooth(.05, CHEESE[p.k.id] ? .55 : 1, k)); if (!p.move) this.pile.bunch(p.k, p.v).write(p) }
      if (k > .5 && !sunk) { sunk = true; for (const p of this.pile.pieces) if (CHEESE[p.k.id]) p.k = { ...p.k, h: 0, id: p.k.id }; this.pile.resettle() }
    })
    if (!this.live) return
    s.ovenTo = 0; s.steamTo = 1; s.look(s.eye.turn + .8, .74, .12); this.done = true; await s.wait(.9); await s.run(.5, k => u.uCut.value = k)
  }
  reopen() { this.done = false; this.stage.steamTo = 0; this.stage.eye.spin = 0; this.stage.look(this.stage.eye.turn, this.view.lift) }
  dispose() { super.dispose(); this.sauce.t.dispose(); this.cheese.t.dispose() }
}
