// Eggs: fried, scrambled and omelette. uCook goes from raw (0) to done (1).
import * as THREE from 'three'
import { V, TAU, PI, sin, cos, min, max, hypot, pow, sqrt, atan2, clamp, smooth, lerp, noise, cloud, sheet, shape, weld, paint, join, random } from '../shapes.js'
import { material } from '../looks.js'

const FN = `float egg(vec3 p){return fb(p);} `
const whiteLook = u => material({ roughness: .35, clearcoat: .7, clearcoatRoughness: .2, side: 2, transparent: true }, u, `
  float n=fb(q*7.),d=q.y; vec2 k=uv2; float e=k.x; c=mix(vec3(.80,.78,.66),vec3(.90,.875,.82),uCook); c*=.86+.2*n; c=mix(c,vec3(.97,.90,.74),smoothstep(.5,.75,n)*.35*uCook);
  float lace=smoothstep(.72,1.,e+(n-.5)*.35)*smoothstep(.45,1.,uCook)*(.35+uDone); c=mix(c,vec3(.80,.50,.20),lace*.8); c=mix(c,vec3(.35,.15,.04),smoothstep(.93,1.05,e+(n-.5)*.3)*smoothstep(.55,1.,uCook)*uDone);
  hgt=fb(q*9.)*.05*uCook+vn(q*30.)*.004; al=mix(.55,1.,smoothstep(.0,.6,uCook+.25*(1.-e))); r=mix(.12,.42,uCook); wet=mix(1.,.6,uCook); glow=.35;`)
const yolkLook = u => material({ roughness: .25, clearcoat: 1, clearcoatRoughness: .08 }, u, `
  float n=fb(q*8.); c=mix(vec3(1.,.56,.05),vec3(.98,.72,.22),uDone*uCook); c*=.94+.1*n; c=mix(c,vec3(1.,.90,.70),.3*uCook*uDone*uDone*smoothstep(.4,.7,n)); r=.22+.35*uDone*uCook; wet=1.-.75*uDone*uCook; glow=1.; hgt=n*.006*uCook;`)
let W, Y; export const eggU = { uCook: { value: 1 }, uDone: { value: .5 } }
const addUV2 = m => { const o = m.onBeforeCompile; m.onBeforeCompile = s => { o(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 edge; varying vec2 uv2;').replace('vO=q; vS=s;', 'vO=q; vS=s; uv2=edge;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 uv2;') }; const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + 'e'; return m }

export function friedEgg(R, seed, u = eggU, drop = 0, at = .0) {
  const rad = a => R * (1 + (noise(cos(a) * 1.3 + 5 + seed * 9, sin(a) * 1.3 + 5) - .5) * .5 + (noise(cos(a) * 4 + 5 + seed * 5, sin(a) * 4 + 5) - .5) * .16)
  const g = sheet(72, 20, (i, j) => { const a = i * TAU, r = rad(a) * j; let x = cos(a) * r, z = sin(a) * r, y = .012 + .05 * smooth(1, .72, j) * (1 + (cloud(x * 5 + 9, z * 5 + seed * 3) - .5) * 1.1) + .05 * smooth(.62, .3, j); y *= smooth(1.02, .9, j) * .8 + .2; if (drop && r > drop) { const o = r - drop; const k = (drop + o * .3) / r; x *= k; z *= k; y -= o * .8 } return V(x, y, z) }, true)
  const e = new Float32Array(g.attributes.position.count * 2); for (let k = 0; k < e.length / 2; k++) e[k * 2] = Math.floor(k / 73) / 20; g.setAttribute('edge', new THREE.BufferAttribute(e, 2)); g.setIndex([...g.index.array].reverse()); g.computeVertexNormals()
  const y = shape(weld(new THREE.SphereGeometry(R * .36, 36, 18, 0, TAU, 0, PI * .55)), v => { v.y *= .72 })
  const o = new THREE.Group, w = new THREE.Mesh(g, addUV2(whiteLook(u))), k = new THREE.Mesh(y, yolkLook(u)); k.position.set(at * R, .055, at * R * .6); for (const m of [w, k]) m.castShadow = m.receiveShadow = true; o.add(w, k); return o
}

export function scrambled(R, seed, u = eggU) {
  const R0 = random(seed + 3), lumps = [...Array(46)].map(() => { const a = R0() * TAU, d = sqrt(R0()) * R * .92; return [cos(a) * d, sin(a) * d * .86, R0.in(.1, .2), R0.in(.06, .17)] })
  const g = sheet(110, 44, (i, j) => { const a = i * TAU, r = R * j * (1 + (noise(cos(a) * 2 + 5, sin(a) * 2 + seed) - .5) * .35); const x = cos(a) * r, z = sin(a) * r * .88; let h = 0; for (const l of lumps) { const d = hypot(x - l[0], z - l[1]) / l[2]; if (d < 1) h = max(h, l[3] * sqrt(1 - d * d)) } h = h * 1.15 + .1 * cloud(x * 6 + 9, z * 6 + 9) + .05; return V(x, h * smooth(1, .82, j), z) }, true)
  g.setIndex([...g.index.array].reverse()); g.computeVertexNormals()
  const m = new THREE.Mesh(g, material({ roughness: .5, clearcoat: .5, clearcoatRoughness: .3, side: 2 }, u, `float n=fb(q*6.),f=fb(q*17.); c=mix(vec3(1.,.70,.14),vec3(1.,.83,.36),smoothstep(.3,.7,n)); c=mix(c,vec3(1.,.95,.76),smoothstep(.6,.72,f)*.6); c=mix(c,vec3(.72,.42,.12),smoothstep(.62,.8,n+.2*uDone)*uDone*uCook*.75); r=mix(.12,.5,uCook); wet=mix(1.,.35,uCook); hgt=f*.03*uCook+vn(q*40.)*.004; glow=.9;`, 'mv.y*=mix(.35,1.,uCook);'))
  m.castShadow = m.receiveShadow = true; return m
}
// folded in half over cheese and herbs, browned in patches
export function omelette(R, seed, u = eggU) {
  const O = new THREE.Group, lip = i => .05 * sin(i * 19 + seed) + .06 * (noise(i * 9 + 3, seed) - .5), edge = x => pow(max(0, 1 - x * x), .55)
  const fold = (h, out, low) => sheet(84, 34, (i, j) => { const x = (i - .5) * 2, w = edge(x), bow = .16 * x * x, a = j * PI, puff = (.35 + .65 * w) * h; const z = lerp(-.36, .44 * out + lip(i), smooth(0, 1, j)) * (.25 + .75 * w), back = 1 - smooth(0, .22, j); const y = low + puff * pow(max(0, sin(clamp(lerp(.12, 1.02, j)) * PI)), .55) + (cloud(i * 9 + 9, j * 7 + 9, low * 9) - .5) * .07 * w; return V(x * R * 1.08, y * (1 - back * .75) + .02, (z + bow) * R) })
  const look = material({ roughness: .5, clearcoat: .5, clearcoatRoughness: .3, side: 2 }, u, `float n=fb(q*vec3(3.,5.,4.)),f=fb(q*22.),m=fb(q*8.+4.); c=mix(vec3(1.,.70,.13),vec3(1.,.83,.34),m); c=mix(c,vec3(1.,.93,.68),smoothstep(.6,.72,f)*.45);
    float b=smoothstep(.44,.66,n+.22*(uDone-.4)+(f-.5)*.16)*uCook; c=mix(c,vec3(.86,.50,.11),b*.8); c=mix(c,vec3(.45,.20,.05),smoothstep(.62,.8,n+.24*(uDone-.45)+(f-.5)*.25)*uCook*.8); vec2 k=cel(q.xz*19.); c=mix(c,vec3(.16,.36,.08),smoothstep(.17,.08,k.x+(f-.5)*.2)*step(.8,k.y)*.8); hgt=f*.02+m*.035; glow=.75; wet=.55; r=.45;`)
  const add = (g, m) => { const e = new THREE.Mesh(g, m); e.castShadow = e.receiveShadow = true; O.add(e) }
  add(fold(.05, 1.18, .02), look); const ooze = sheet(70, 8, (i, j) => { const x = (i - .5) * 1.75, w = edge(x); return V(x * R, .1 + .03 * sin(j * PI) + .02 * noise(i * 14, 3) - .05 * j * noise(i * 11, 7), (lerp(.2, .49 + .07 * noise(i * 12, 1), j) * (.25 + .75 * w) + .16 * x * x) * R) })
  add(ooze, material({ roughness: .3, clearcoat: .8, side: 2 }, {}, 'float n=fb(q*9.); c=mix(vec3(1.,.90,.62),vec3(1.,.80,.36),n); vec2 k=cel(q.xz*14.); c=mix(c,vec3(.18,.42,.10),smoothstep(.3,.2,k.x)*step(.6,k.y)); hgt=n*.03; glow=.9;'))
  add(fold(.27, .98, .1), look); return O
}
