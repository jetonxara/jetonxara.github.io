// The pantry: every ingredient, modelled in code. Sizes are in decimetres (1 = 10 cm).
//  geo   one or more shapes          mat   its look                 r, h  footprint radius and thickness
//  n     pieces in one portion       tumble / flip / stand          how it may land
import * as THREE from 'three'
import { V, TAU, PI, sin, cos, abs, min, max, sqrt, pow, hypot, atan2, lerp, clamp, smooth, random, noise, cloud, cells, shape, weld, flatUV, paint, join, blob, disc, box, tube, sheet, lathe, cut, curve } from './shapes.js'
import { food, picture, rgb, mix3, grainy } from './looks.js'

const made = {}
export const pantry = id => made[id] ??= (k => Array.isArray(k) ? k.map((x, i) => ({ id: id + '_' + i, ...x })) : { id, ...k })(shelf[id]())
const moved = (g, x, y, z) => g.clone().translate(x, y, z)
const col = h => rgb(h)

/* ---------- pictures ---------- */
const tomatoFace = () => picture(256, (x, y) => {
  const d = hypot(x, y), a = atan2(y, x), skin = col(0xc4200f), flesh = col(0xe5482c), gel = col(0xd8531f)
  if (d > .97) return skin
  let c = mix3(col(0xf6a07c), flesh, smooth(.08, .34, d)); c = mix3(c, col(0xf29a78), smooth(.62, .8, noise(d * 5 + 9, a * 9 + 40)) * .5); const seg = a / TAU * 6 + .22 * noise(d * 3 + 9, 4) + .1 * noise(a * 2 + 9, 2), f = seg - Math.floor(seg), wall = abs(f - .5) * 2
  const room = smooth(.84, .6, wall + smooth(.55, .3, d) * .25) * smooth(.28, .42, d) * smooth(.84, .72, d); c = mix3(c, gel, room); c = mix3(c, col(0xb52a10), room * smooth(.45, .75, cloud(x * 6 + 9, y * 6 + 9)) * .6)
  if (room > .35) { const [s, id] = cells(seg * 2.6 + 40, d * 5.2 + 40); if (id > .3) { c = mix3(c, col(0xf0a052), smooth(.42, .22, s) * .55); c = mix3(c, col(0xf6dfa0), smooth(.24, .15, s)); c = mix3(c, col(0xd9a85a), smooth(.09, .02, s) * .6) } }
  c = mix3(c, skin, smooth(.9, .97, d)); return grainy(c, x, y, 16, 14)
})
const salamiFace = (base, fat, n, amt) => picture(256, (x, y) => { const d = hypot(x, y), [s, id] = cells(x * n + 30, y * n + 30); let c = mix3(col(base), col(0xd2553a), cloud(x * 5 + 9, y * 5 + 9) * .5); const u = noise(x * n * 1.7 + 70, y * n * 1.7 + 70), sz = (.1 + id * amt) * (.5 + u); c = mix3(c, col(fat), id > .25 ? smooth(sz + .13, sz * .6, s + (noise(x * 24 + 60, y * 24 + 60) - .5) * .28) * (.55 + .45 * u) : 0); c = mix3(c, col(0x6d160c), smooth(.86, 1, d) * .75); return grainy(c, x, y, 26, 30) })
const cucumberFace = pickle => picture(256, (x, y) => {
  const d = hypot(x, y), a = atan2(y, x); let c = mix3(col(pickle ? 0xb9b95a : 0xdcebb0), col(pickle ? 0xa3aa3e : 0xc5de8f), smooth(.4, .85, d))
  const t = a / TAU * 3, f = abs(t - Math.round(t)) * 2, core = smooth(.62, .5, d) * smooth(.06, .2, d); c = mix3(c, col(pickle ? 0xc9c670 : 0xe9f3cc), core * .7)
  const q = a / TAU * 21, e = hypot((q - Math.round(q)) * d * .9, (d - .42 - .07 * (Math.round(q) % 2)) * 1.6); c = mix3(c, col(pickle ? 0xe6dfa0 : 0xf7f6dd), smooth(.1, .06, e) * core)
  c = mix3(c, col(pickle ? 0x59661a : 0x2c6b27), smooth(.91, .97, d)); return grainy(c, x, y, 12, 20)
})
const baconPic = () => picture(256, (x, y) => { const w = y + (cloud(x * 2.2 + 9, 3) - .5) * .7, s = noise(w * 4.2 + 3, x * .8 + 5); let c = mix3(col(0xa32b1e), col(0x7c1c12), noise(x * 5 + 9, y * 9 + 9)); c = mix3(c, col(0xf3cfa8), smooth(.52, .62, s)); c = mix3(c, col(0xe2a977), smooth(.55, .7, s) * cloud(x * 8 + 9, y * 8 + 9)); c = mix3(c, col(0x5b150d), smooth(.82, 1, abs(y)) * .5); return grainy(c, x, y, 24, 26) })
const hamPic = () => picture(256, (x, y) => { let c = mix3(col(0xf0a6a0), col(0xe07f7c), cloud(x * 3 + 9, y * 3 + 9)); c = mix3(c, col(0xf9d9cf), smooth(.6, .74, cloud(x * 5 + 40, y * 2 + 9))); const e = max(abs(x), abs(y)); c = mix3(c, col(0xf8e4d4), smooth(.86, .93, e)); c = mix3(c, col(0xa8582f), smooth(.95, .99, e)); return grainy(c, x, y, 14, 30) })
const chickenPic = () => picture(256, (x, y) => { let c = mix3(col(0xeec38a), col(0xd2914c), cloud(x * 3 + 9, y * 3 + 9)); const s = (x * .9 + y * .35) * 2.5, f = abs(s - Math.round(s)); c = mix3(c, col(0x4a210c), smooth(.2, .1, f + (noise(x * 9 + 9, y * 9) - .5) * .12) * .9); c = mix3(c, col(0xb0672b), smooth(.7, 1, max(abs(x), abs(y))) * .6); return grainy(c, x, y, 26, 40) })
const mushroomPic = () => picture(256, (x, y) => { let c = mix3(col(0xf6ead6), col(0xead6b6), cloud(x * 4 + 9, y * 4 + 9)); const cap = y > -.05, g = abs(hypot(x * .95, (y + .28) * 1.25) - .52); if (y > -.3) c = mix3(c, col(0x6a4630), smooth(.09, .02, g) * smooth(.12, .3, abs(x))); const e = hypot(x, y * 1.05 + .02); if (cap) c = mix3(c, col(0xa27a52), smooth(.84, .97, e)); return grainy(c, x, y, 14, 30) })
const avocadoPic = () => picture(256, (x, y) => { const d = clamp((y + 1) / 2); let c = mix3(col(0xf3e79a), col(0xb9cf55), smooth(.3, .82, d)); c = mix3(c, col(0x86ab35), smooth(.82, .93, d)); c = mix3(c, col(0x33481a), smooth(.93, .975, d)); return grainy(c, x, y, 12, 16) })
const chashuPic = () => picture(256, (x, y) => { const d = hypot(x, y), a = atan2(y, x), w = d * 2.7 - a / TAU + (cloud(x * 4 + 9, y * 4 + 9) - .5) * .5, f = w - Math.floor(w); let c = mix3(col(0xcf9a78), col(0xb77a5a), cloud(x * 9 + 9, y * 9 + 9)); c = mix3(c, col(0xf6e6d2), smooth(.62, .76, f) * smooth(1.02, .9, f)); c = mix3(c, col(0x5a2511), smooth(.84, .97, d)); return grainy(c, x, y, 26, 24) })
const eggPic = () => picture(256, (x, y) => { const d = hypot(x, y), y1 = hypot(x + .02, y - .03); let c = mix3(col(0xfdf8ec), col(0xf6ecd8), cloud(x * 5 + 9, y * 5 + 9)); c = mix3(c, mix3(col(0xf39a12), col(0xe0670a), smooth(.42, .1, y1)), smooth(.56, .52, y1)); c = mix3(c, col(0xb9773c), smooth(.95, .985, d)); return c })
const bananaPic = () => picture(256, (x, y) => { const d = hypot(x, y), a = atan2(y, x); let c = mix3(col(0xf3e2a2), col(0xfbf1c9), smooth(.2, .8, d)); const t = a / TAU * 3; c = mix3(c, col(0xd9bd6a), smooth(.09, .02, abs(t - Math.round(t)) * d) * smooth(.65, .4, d)); const q = a / TAU * 12, e = hypot((q - Math.round(q)) * d * .8, d - .24); c = mix3(c, col(0x3b2a14), smooth(.05, .02, e)); return grainy(c, x, y, 10, 30) })
const breadPic = () => picture(256, (x, y) => { let c = mix3(col(0xf0c98a), col(0xc98a42), smooth(.35, .7, cloud(x * 2.4 + 9, y * 2.4 + 9))); const [s, id] = cells(x * 13 + 30, y * 13 + 30); c = mix3(c, col(0x9a602a), smooth(.28 * id, .02, s) * .8); c = mix3(c, col(0x7a4218), smooth(.8, 1, max(abs(x), abs(y))) * .6); return grainy(c, x, y, 34, 40) })
const shrimpPic = () => picture(256, (x, y) => { const u = (x + 1) / 2, f = u * 6.5 - Math.floor(u * 6.5); let c = mix3(col(0xfbe2d0), col(0xf08a5d), smooth(.25, .0, f) + smooth(.7, 1, f)); c = mix3(c, col(0xe85f35), abs(y) * .45); return grainy(c, x, y, 18, 24) })

/* ---------- shapes used more than once ---------- */
// a leaf: length, width, how wavy the edge, outline(t) = half width along the length
const leaf = (len, wide, wave, seed, outline, cup = .2, bend = .25, nu = 12, nv = 16) => sheet(nu, nv, (u, v) => {
  const a = (u - .5) * 2, w = outline(v, a) * wide, e = pow(abs(a), 1.5)
  return V(a * w, cup * wide * a * a + e * wave * sin(v * 17 + seed * 5 + a * 2) * (.5 + v * .5) + bend * len * pow(v, 1.6) * .5 - bend * len * .16 + (noise(u * 4 + seed * 9, v * 5) - .5) * wave * .8, (v - .5) * len)
})
const leafPic = (body, rib, dark) => picture(128, (x, y) => { const v = (1 - y) / 2; let c = mix3(col(body), col(dark), cloud(x * 4 + 9, y * 4 + 9) * .9); const side = abs((v * 7 + abs(x) * 2.6) % 1 - .5) * 2; c = mix3(c, col(rib), smooth(.82, .97, side) * .45 * smooth(1, .4, abs(x))); c = mix3(c, col(rib), smooth(.13 * (1.2 - v), .03, abs(x))); return grainy(c, x, y, 12, 20) })
const oval = v => sqrt(max(0, sin(pow(v, .8) * PI))) * .98 + .02
// a frilly salad leaf: flat and ribbed in the middle, small soft waves running along the edge
const frill = (len, wide, seed, amp) => sheet(34, 46, (u, v) => {
  const a = (u - .5) * 2, e = abs(a), rim = smooth(.45, 1, max(e, (v - .55) * 2.1)), p = v * 22 + seed * 5 + (a > 0 ? 2 : 0) + sin(v * 9 + seed) * 1.6, w = wide * (.24 + .76 * sqrt(max(0, sin(pow(v, .72) * PI * .93 + .08)))) * (1 + rim * .05 * sin(p * 1.7 + 1))
  const y = .32 * wide * a * a + rim * amp * sin(p + a * 3) + rim * rim * amp * .45 * sin(p * 2.3 + 1.3) + len * .2 * pow(v, 1.7) - .06 * len + (noise(u * 3 + seed * 9, v * 4) - .5) * .035 - .014 * smooth(.16, 0, e) * (1 - v)
  return V(a * w, y, (v - .5) * len + rim * amp * .5 * sin(p * 1.4))
})
const halfTomato = r => {
  const top = disc(r * .97, r * .06, .5, 26, 6); top.translate(0, r * .02, 0); const p = top.attributes.position, uv = top.attributes.uv
  const dome = weld(new THREE.SphereGeometry(r, 26, 14, 0, TAU, PI / 2, PI / 2)); shape(dome, v => { v.y *= .82 }); flatUV(dome, r); dome.attributes.uv.array.fill(.004)
  return join(top, dome)
}
const strand = (len, r, bendy, seed, seg = 7, sides = 5) => { const R = random(seed), a = R() * TAU, k = R.in(-1, 1) * bendy; const pts = []; for (let i = 0; i <= seg; i++) { const t = i / seg - .5; pts.push(V(t * len, k * .3 * t * t * len + sin(t * 5 + a) * r * .8, k * t * t * len * 1.6)) } return tube(pts, () => r, sides) }

/* ---------- the shelf ---------- */
const shelf = {
  /* cheese before the oven */
  mozzarella: () => shreds(0xfffaf0, 0xf6ecd4), kackavall: () => shreds(0xf8dc84, 0xefc75c), djathe_tym: () => shreds(0xeec48a, 0xd49a55),

  sallam: () => ({ geo: [1, 2].map(k => shape(disc(.205, .034, .5, 30), v => { v.y += (noise(v.x * 6 + k * 9, v.z * 6) - .5) * .022 })), mat: food({ a: 0xffffff, grain: [8, 0, 0], bump: [26, .006], map: salamiFace(0x9c2412, 0xe59a70, 7, .1), shine: .5, rough: .42, baked: [0x5a1408, .45], curl: 1.5, soft: .2 }), r: .2, h: .034, n: 7, flip: true, size: [.92, 1.06], sink: .1 }),
  suxhuk: () => ({ geo: [1, 2].map(k => shape(disc(.15, .055, .5, 24), v => { v.x *= 1.16; const n = 1 + (noise(v.x * 9 + k * 9, v.z * 9) - .5) * .12; v.x *= n; v.z *= n })), mat: food({ a: 0xffffff, grain: [8, 0, 0], bump: [30, .012], map: salamiFace(0x7c2113, 0xdc9a6a, 5, .3), shine: .5, rough: .45, baked: [0x340a04, .5], curl: .4 }), r: .15, h: .055, n: 8, flip: true, sink: .1 }),
  proshute: () => ({ geo: [1, 2, 3].map(k => sheet(22, 14, (u, v) => { const x = (u - .5) * .52, z = (v - .5) * .36, w = sin(u * 13 + k * 2 + v * 1.5) * .035 * (1 + .6 * sin(k * 3 + v * 4)); return V(x * .82, w + (noise(u * 5 + k * 9, v * 4) - .5) * .05 + .03, z * (1 + .15 * sin(u * 5 + k))) })), mat: food({ a: 0xffffff, grain: [8, 0, 0], bump: [22, .004], map: hamPic(), side: 2, shine: .3, rough: .5, soft: .5, baked: [0x8c3a20, .4] }), r: .2, h: .06, n: 5, base: .12, sink: .2, size: [.95, 1.15] }),
  gjeldeti: () => ({ geo: [1, 2, 3].map(k => blob(.062, .5, 2.2, k, 2, .75)), mat: food({ a: 0xb98560, b: 0x7f5136, grain: [22, .9, .4], bump: [50, .014], shine: .25, rough: .6, baked: [0x3b1c0c, .5] }), r: .055, h: .09, n: 22, tumble: true, size: [.7, 1.5], sink: .25 }),
  kerpudha: () => mushrooms(1), kerpudha_p: () => mushrooms(.9),
  spec: () => ({ geo: [0xc9200f, 0x3f8f1f, 0xd8300f, 0x57a02a].map((c, k) => { const R = random(k + 3), a = R.in(1.5, 2.6), r = .2; const g = tube(curve([...Array(9)].map((_, i) => { const q = (i / 8 - .5) * a; return V(sin(q) * r * 1.25, (noise(i * .6, k) - .5) * .03, (cos(q) - .8) * r * (1 + .12 * sin(i * 1.7 + k))) }), 20), t => { const e = pow(sin(clamp(t, .02, .98) * PI), .25); return [.014 * e + .003, .036 * e] }, 8); return paint(g, () => c) }), mat: food({ a: 0xffffff, b: 0xe8dccc, colors: true, grain: [9, .5, .3], shine: .75, rough: .35, soft: .55, bump: [30, .002], baked: [0x3a1408, .35] }), r: .16, h: .06, n: 9, sink: .1 }),
  domate_rozana: () => cherry(.15, 7), domate_p: () => cherry(.15, 6), domate_s: () => cherry(.155, 6),
  qepe: () => ({ geo: [[.2, 1], [.15, 1], [.22, .55], [.17, .45], [.11, 1]].map(([r, part], k) => { const n = 34, pts = []; for (let i = 0; i < n; i++) { const q = i / (part === 1 ? n : n - 1) * TAU * part; pts.push(V(cos(q) * r * (1 + .05 * sin(q * 3 + k)), sin(q * 2 + k) * .012, sin(q) * r)) } return paint(tube(pts, t => [.007, .02], 8, V(0, 1, 0), part === 1), v => hypot(v.x, v.z) > r + .002 ? 0x9b3f78 : v.y > .012 ? 0xe3bfd6 : 0xf6eef2) }), mat: food({ a: 0xffffff, colors: true, grain: [6, 0, 0], shine: .5, rough: .4, soft: .8, bump: [30, .002], baked: [0x7a4416, .5] }), r: .17, h: .036, n: 10, sink: .05, stiff: .4 }),
  ullinj: () => ({ geo: [1].map(() => paint(shape(weld(new THREE.TorusGeometry(.066, .034, 12, 24).rotateX(PI / 2)), v => { v.y *= 1.15 }), v => hypot(v.x, v.z) < .046 ? 0x6b4a48 : 0x231a22)), mat: food({ a: 0xffffff, b: 0xb7a2a6, colors: true, grain: [16, .6, .3], shine: .85, rough: .3, soft: .15, bump: [40, .003], baked: [0x120a0a, .3] }), r: .1, h: .075, n: 10, sink: .15 }),
  misra: () => corn(20), misra_r: () => corn(34), misra_s: () => corn(26),
  spinaq: () => spinach(6), spinaq_bf: () => spinach(10), spinaq_d: () => spinach(8),
  arugula: () => ({ geo: [1, 2, 3].map(k => leaf(.55, .15, .03, k, (v, a) => (v < .4 ? .1 + .05 * v : .1 + .9 * pow(sin((v - .4) / .6 * PI), .7) * (.55 + .45 * abs(sin(v * 15 + k)))), .3, .45, 10, 26)), mat: food({ a: 0xffffff, grain: [5, 0, 0], map: leafPic(0x5d9a32, 0xc4dc98, 0x34701c), side: 2, shine: .15, rough: .5, soft: .9, bump: [30, .003], baked: [0x2d3a10, .5] }), r: .18, h: .07, n: 9, base: .3, sink: .1, stiff: .7 }),
  origano: () => flakes(0x5d6b2c, 0x8c9450, .02, 70), chili: () => flakes(0xb3200c, 0xe8a83c, .018, 46),
  susam: () => sesame(60), susam_b: () => sesame(110),
  hudhra: () => ({ geo: [1, 2].map(k => box(.035, .022, .028, .008, .1, k)), mat: food({ a: 0xf7edcf, b: 0xe8d199, soft: .7, shine: .3, baked: [0xa8702a, .8] }), r: .02, h: .022, n: 34, size: [.7, 1.3], cap: 96, tries: 4 }),

  /* pasta, ramen, salad, breakfast */
  pule_p: () => chicken(6), pule_s: () => chicken(7),
  karkaleca: () => ({ geo: [1, 2].map(k => { const n = 26, pts = []; for (let i = 0; i < n; i++) { const q = i / (n - 1) * 4.1 - .4, r = .165 - i / n * .035; pts.push(V(cos(q) * r, 0, sin(q) * r)) } const body = tube(pts, t => { const s = .065 * pow(sin(clamp(.16 + t * .8, 0, 1) * PI), .55) * (1 + .07 * abs(sin(t * 6.5 * PI))); return [s, s * .95] }, 12), e = pts[n - 1], tl = [-1, 1].map(s => { const g = leaf(.15, .05, .01, s, oval, .3, .1, 4, 6); g.rotateY(PI + 1 + s * .45); g.translate(e.x + .03, 0, e.z + .04 + s * .012); g.attributes.uv.array.fill(.03); return g }); return join(body, ...tl) }), mat: food({ a: 0xffffff, grain: [8, 0, 0], map: shrimpPic(), side: 2, shine: .6, rough: .35, soft: .9, bump: [24, .004], baked: [0xa03a12, .2] }), r: .22, h: .13, n: 5, base: .5, sink: .15, stiff: .5 }),
  proshute_p: () => ({ geo: [1, 2, 3].map(k => strip(.26, .15, k, 3)), mat: baconLook(), r: .13, h: .05, n: 10, base: .3, tumble: false }),
  proshute_bf: () => ({ geo: [1, 2].map(k => strip(1.15, .22, k, 11)), mat: baconLook(), r: .42, h: .08, n: 2, base: .3, stiff: .5 }),
  borzilok: () => ({ geo: [1, 2, 3].map(k => leaf(.36, .13, .008, k, oval, -.75, .35, 18, 28)), mat: food({ a: 0xffffff, grain: [5, 0, 0], map: leafPic(0x3f9a2a, 0xa8d880, 0x1f6b18), side: 2, shine: .5, rough: .4, soft: .8, bump: [18, .008], baked: [0x24380e, .4] }), r: .15, h: .08, n: 4, base: .5, sink: .1 }),
  parmixhano: () => ({ geo: [1, 2, 3].map(k => strand(.14, .0065, 1, k, 5, 4)), mat: food({ a: 0xfdf0c4, b: 0xf2d98c, soft: .7, rough: .55 }), r: .05, h: .012, n: 90, cap: 128, tries: 3, size: [.6, 1.2] }),
  chashu: () => ({ geo: [1, 2].map(k => shape(disc(.4, .085, .4, 34, 8), v => { v.y += (noise(v.x * 4 + k * 9, v.z * 4) - .5) * .05; v.x *= 1.08 })), mat: food({ a: 0xffffff, grain: [8, 0, 0], map: chashuPic(), shine: .75, rough: .38, soft: .4, bump: [16, .016], baked: [0x3a1206, .2] }), r: .38, h: .085, n: 2, stiff: .5, lean: .6 }),
  'vezë_marinuar': () => ({ geo: [(() => { const top = disc(.27, .02, .5, 32, 8), dome = weld(new THREE.SphereGeometry(.272, 32, 16, 0, TAU, PI / 2, PI / 2)); shape(dome, v => { v.y *= .8 }); const uv = flatUV(dome, .27).attributes.uv.array; uv.fill(.004); const yolk = shape(disc(.14, .03, .5, 24, 6), v => { v.y += .012 }); flatUV(yolk, .27); return shape(join(top, dome, yolk), v => { v.x *= 1.22 }) })()], mat: food({ a: 0xffffff, grain: [5, 0, 0], map: eggPic(), shine: .75, rough: .3, soft: .7, bump: [6, .006] }), r: .27, h: .25, n: 2, base: .78, sink: .35, lean: .5, stiff: .2, space: 1.3 }),
  tofu: () => ({ geo: [1, 2].map(k => box(.21, .17, .21, .02, .02, k)), mat: food({ a: 0xfdf6e4, b: 0xf1e2c0, grain: [12, .7, .2], soft: .8, shine: .35, rough: .5, bump: [40, .006] }), r: .14, h: .17, n: 6, sink: .05 }),
  lakerza: () => ({ geo: [1, 2, 3].map(k => { const g = strand(.42, .02, 1.6, k, 12, 7), h = blob(.036, .15, 1, k, 2, .8); h.scale(1.5, 1, 1); const p = g.attributes.position; h.translate(p.getX(0), p.getY(0), p.getZ(0)); return join(paint(g, () => 0xfdfbf0), paint(h, () => 0xf1dc86)) }), mat: food({ a: 0xffffff, colors: true, grain: [5, 0, 0], soft: 1, shine: .5, rough: .35, bump: [20, .003] }), r: .13, h: .05, n: 14, size: [.8, 1.2], sink: .1, stiff: .4 }),
  presh_r: () => ({ geo: [[.05, 0x4c9a34], [.036, 0x86bd58], [.058, 0x3c8527]].map(([r, c]) => paint(lathe([[r, -.02], [r, .02], [r * .72, .02], [r * .72, -.02], [r, -.02]], 16), v => hypot(v.x, v.z) > r * .9 ? c : 0xd8ecae)), mat: food({ a: 0xffffff, colors: true, grain: [9, 0, 0], side: 2, soft: .9, shine: .3, rough: .45 }), r: .05, h: .04, n: 26, size: [.7, 1.25], tries: 5 }),
  alga: () => ({ geo: [1, 2].map(k => sheet(10, 12, (u, v) => V((u - .5) * .62, (v - .28) * .78, sin(u * 3 + k) * .03 + (noise(u * 4 + k * 5, v * 4) - .5) * .05 + pow(v, 2) * .1))), mat: food({ a: 0x17301f, b: 0x0c1a12, grain: [14, 1, .5], side: 2, shine: .35, rough: .45, soft: .5, bump: [40, .008] }), r: .2, h: .2, n: 2, stand: true, base: 0, rim: true }),
  fjeta: () => ({ geo: [1, 2, 3].map(k => box(.13, .1, .12, .022, .22, k)), mat: food({ a: 0xf6f3ea, b: 0xe6decb, grain: [16, .6, .3], soft: .6, rough: .75, bump: [34, .014] }), r: .07, h: .1, n: 20, tumble: true, size: [.35, .95], sink: .2 }),
  ton: () => ({ geo: [1, 2, 3].map(k => shape(box(.3, .1, .16, .03, .2, k), v => { v.y += sin(v.x * 46 + k) * .006 })), mat: food({ a: 0xe3b9a0, b: 0xc48f76, grain: [9, 1, .3], stretch: [3, 1, .6], soft: .35, rough: .55, shine: .25, bump: [30, .016] }), r: .14, h: .1, n: 7, size: [.6, 1.1], sink: .2 }),
  kastravec: () => ({ geo: [shape(disc(.2, .035, .4, 34), v => { const a = atan2(v.z, v.x); const k = 1 + .012 * sin(a * 12); v.x *= k; v.z *= k })], mat: food({ a: 0xffffff, grain: [5, 0, 0], map: cucumberFace(), shine: .55, rough: .35, soft: 1, bump: [30, .002] }), r: .2, h: .035, n: 7, flip: true, stiff: .5 }),
  avokado: () => avocado(6), avokado_bf: () => avocado(5),
  arra: () => ({ geo: [1, 2, 3].map(k => shape(blob(.075, .55, 2.4, k + 20, 3, .8), v => { v.multiplyScalar(1 + .12 * sin(v.x * 60 + k) * sin(v.z * 50)) })), mat: food({ a: 0xc0854a, b: 0x7a4a22, grain: [14, 1, .5], bump: [30, .014], rough: .6, soft: .15 }), r: .07, h: .1, n: 13, tumble: true, size: [.5, 1.2] }),
  krutona: () => ({ geo: [1, 2].map(k => box(.17, .15, .17, .02, .035, k)), mat: food({ a: 0xe9b566, b: 0xb06f28, grain: [9, 1, .4], dots: [0x7a4314, .3, 26], bump: [34, .02], rough: .75, soft: .2 }), r: .11, h: .16, n: 8, tumble: true, size: [.75, 1.1] }),
  suxhuk_bf: () => ({ geo: [1, 2].map(k => shape(disc(.17, .1, .3, 26), v => { v.x *= 1.3; v.y += (noise(v.x * 7 + k * 9, v.z * 7) - .5) * .02 })), mat: food({ a: 0xffffff, grain: [8, 0, 0], bump: [30, .014], map: salamiFace(0x85301a, 0xdc9a6a, 5, .28), shine: .7, rough: .38, baked: [0x340a04, .4] }), r: .19, h: .1, n: 6, flip: true }),
  djathe_bf: () => ({ geo: [1, 2].map(k => box(.36, .17, .28, .022, .05, k)), mat: food({ a: 0xffffff, b: 0xf0e8d6, grain: [14, .6, .3], dots: [0xe6dcc4, .25, 22], soft: .6, rough: .65, shine: .15, bump: [30, .01] }), r: .2, h: .17, n: 3, size: [.85, 1.1] }),
  domate_bf: () => ({ geo: [disc(.27, .07, .5, 34, 8)], mat: tomatoLook(), r: .27, h: .07, n: 3, flip: true, stiff: .5 }),
  'bukë_thekur': () => ({ geo: [cut([[-.36, -.36], [0, -.39], [.36, -.36], [.37, 0], [.4, .2], [.3, .4], [0, .44], [-.3, .4], [-.4, .2], [-.37, 0]], .13, .03, 4)].map(g => flatUV(g, .44)), mat: food({ a: 0xffffff, grain: [8, 0, 0], map: breadPic(), rough: .8, soft: .15, bump: [30, .014] }), r: .42, h: .13, n: 1, stiff: .5, lean: .5 }),

  /* byrek fillings */
  spinaq_gjize: () => [bits(0x2f6b22, 0x16440f, 64, 'g'), curd(46)],
  djathe_gjize: () => [curd(80), { geo: [1, 2].map(k => box(.13, .08, .11, .02, .2, k)), mat: food({ a: 0xfff3cf, b: 0xf0dca6, soft: .7, bump: [30, .008] }), r: .07, h: .08, n: 26, tumble: true, size: [.6, 1.2] }],
  mish_grire: () => [{ geo: [1, 2, 3].map(k => blob(.055, .55, 2.4, k, 2, .8)), mat: food({ a: 0x9a5e3a, b: 0x5d3018, grain: [22, 1, .4], bump: [50, .014], shine: .35, rough: .5 }), r: .05, h: .08, n: 105, cap: 128, tumble: true, size: [.7, 1.5], sink: .25, tries: 5 }],
  kungull: () => [{ geo: [1, 2, 3].map(k => strand(.26, .02, 1.6, k + 9, 7, 5)), mat: food({ a: 0xff9a1f, b: 0xe06c08, grain: [8, 1, .2], soft: .9, shine: .5, rough: .4 }), r: .08, h: .036, n: 120, cap: 128, size: [.6, 1.2], tries: 4 }],
  presh: () => [{ geo: [[.09, 0x8fbf62], [.065, 0xc9e0a0], [.105, 0x6fa646]].map(([r, c]) => join(...[1, .7, .42].map(k => paint(lathe([[r * k, -.02], [r * k, .02], [r * k - .012, .02], [r * k - .012, -.02], [r * k, -.02]], 18), () => k === 1 ? c : 0xeff3cf)))), mat: food({ a: 0xffffff, colors: true, side: 2, grain: [8, 0, 0], soft: .9, shine: .35, rough: .45 }), r: .09, h: .04, n: 80, cap: 128, size: [.7, 1.3], tries: 5 }],

  /* salad greens and pasta */
  marule_s: () => ({ geo: [1, 2, 3, 4].map(k => frill(.84, .3, k, .055)), mat: food({ a: 0xffffff, b: 0xcfe0b0, grain: [3, .6, .2], map: leafPic(0x7dbb3e, 0xe9f2c2, 0x4d9428), side: 2, shine: .35, rough: .45, soft: 1, bump: [14, .014] }), r: .3, h: .13, n: 46, base: .4, stiff: .45, lean: 1, tries: 6 }),
  radicchio: () => ({ geo: [1, 2].map(k => frill(.62, .23, k + 5, .028)), mat: food({ a: 0xffffff, grain: [3, 0, 0], map: leafPic(0x7c1f3f, 0xf3d6dc, 0x571029), side: 2, shine: .3, rough: .45, soft: .8, bump: [14, .012] }), r: .24, h: .11, n: 9, base: .4, stiff: .45, lean: 1 }),
  lakra_s: () => ({ geo: [1, 2, 3].map(k => leaf(.8, .27, .19, k, v => .2 + .8 * sqrt(max(0, sin(pow(v, .8) * PI * .92 + .1))) * (.85 + .15 * sin(v * 40 + k)), .3, .4, 26, 30)), mat: food({ a: 0xffffff, b: 0xa8c89a, grain: [4, .6, .3], map: leafPic(0x2f6a34, 0xb7d3a0, 0x174522), side: 2, shine: .2, rough: .55, soft: .7, bump: [26, .02] }), r: .28, h: .15, n: 48, base: .4, stiff: .45, lean: 1, tries: 6 }),
  quinoa: () => ({ geo: [weld(new THREE.SphereGeometry(.024, 7, 5)).scale(1, .72, 1)], mat: food({ a: 0xf2e3bd, b: 0xd7b981, grain: [4, 1, .5], soft: .7, rough: .6, dots: [0x8a4a30, .12, 3] }), r: .024, h: .03, n: 1700, cap: 1800, tumble: true, size: [.8, 1.25], tries: 2, space: 0 }),

  /* drinks */
  ice: () => ({ geo: [1, 2].map(k => box(.27, .25, .27, .04, .03, k)), mat: food({ a: 0xf4fbff, b: 0xcfe6f2, grain: [6, .5, .2], dots: [0xffffff, .3, 8], shine: 1, rough: .12, soft: .6, clear: .5, bump: [9, .012] }), r: .17, h: .25, n: 1, tumble: true }),
  banane: () => ({ geo: [disc(.17, .1, .35, 26, 6)], mat: food({ a: 0xffffff, grain: [5, 0, 0], map: bananaPic(), soft: .8, rough: .5, shine: .2, bump: [16, .004] }), r: .17, h: .1, n: 5, tumble: true }),
  luleshtrydhe: () => ({ geo: [strawberry()], mat: food({ a: 0xffffff, colors: true, grain: [6, 0, 0], shine: .8, rough: .3, soft: .5, bump: [30, .003] }), r: .17, h: .34, n: 4, tumble: true, size: [.85, 1.1] }),
  boronica: () => ({ geo: [shape(weld(new THREE.SphereGeometry(.085, 20, 14)), v => { const d = hypot(v.x, v.z); if (v.y > 0 && d < .036) v.y -= .03 * (1 - d / .036) + .004 * sin(atan2(v.z, v.x) * 5) })], mat: food({ a: 0x3b4a86, b: 0x232a57, grain: [9, 1, .3], dots: [0x8c9bcb, .35, 9], rough: .55, soft: .15, bump: [30, .002] }), r: .085, h: .17, n: 12, tumble: true, size: [.8, 1.15] }),
  mango: () => ({ geo: [1, 2].map(k => box(.2, .19, .2, .035, .05, k)), mat: food({ a: 0xffb01f, b: 0xf78a0c, grain: [7, 1, .1], stretch: [3, 1, 1], shine: .6, rough: .35, soft: 1, bump: [22, .005] }), r: .13, h: .19, n: 6, tumble: true, size: [.8, 1.1] }),
}

/* ---------- families ---------- */
function curd(n) { return { geo: [1, 2, 3].map(k => blob(.045, .5, 2, k + 4, 2, .85)), mat: food({ a: 0xfffdf4, b: 0xf0e7d0, grain: [18, .6, .2], soft: .7, rough: .65, bump: [40, .01] }), r: .045, h: .07, n, cap: 128, tumble: true, size: [.6, 1.7], sink: .2, tries: 5 } }
function bits(a, b, n) { return { geo: [1, 2, 3].map(k => leaf(.17, .06, .025, k, oval, .3, .6, 5, 6)), mat: food({ a, b, grain: [9, 1, .3], side: 2, soft: .6, rough: .5, shine: .3 }), r: .07, h: .045, n, cap: 128, size: [.6, 1.4], tries: 4 } }
function shreds(a, b) { return { geo: [1, 2, 3].map(k => strand(.24, .017, 1.1, k, 6, 5)), mat: food({ a, b, grain: [8, .7, .2], soft: .8, rough: .5, shine: .15, bump: [30, .002], curl: -1 }), r: .085, h: .03, n: 85, cap: 256, tries: 3, size: [.7, 1.25], space: .4 } }
function flakes(a, b, r, n) { return { geo: [1, 2, 3].map(k => sheet(2, 3, (u, v) => V((u - .5) * r * 1.6 * (.4 + sin(v * PI)), (noise(u * 3 + k * 7, v * 3) - .5) * r * .8 + r * .25, (v - .5) * r * 2.4))), mat: food({ a, b, grain: [3, 1, 1], side: 2, soft: .4, rough: .7 }), r, h: r * .4, n, cap: 128, tries: 2, size: [.6, 1.4], space: .5 } }
function sesame(n) { return { geo: [shape(weld(new THREE.SphereGeometry(.017, 9, 7)), v => { v.y *= .55; v.x *= 1.55; v.z *= 1 - v.x * 14 })], mat: food({ a: 0xfaeccb, b: 0xe2c486, grain: [3, 1, .3], soft: .5, shine: .2, baked: [0xa5682a, .5] }), r: .02, h: .016, n, cap: 128, tries: 2, space: .6 } }
function mushrooms(s) { const o = [[0, .93], [.45, .84], [.8, .52], [.95, .1], [.86, -.16], [.5, -.12], [.27, -.1], [.24, -.5], [.27, -.84], [0, -.92], [-.27, -.84], [-.24, -.5], [-.27, -.1], [-.5, -.12], [-.86, -.16], [-.95, .1], [-.8, .52], [-.45, .84]].map(p => [p[0] * .19 * s, p[1] * .19 * s]); return { geo: [1, 2].map(k => flatUV(shape(cut(o, .038, .01, 3), v => { v.y += (noise(v.x * 7 + k * 9, v.z * 7) - .5) * .03 }), .19 * s)), mat: food({ a: 0xffffff, grain: [6, 0, 0], map: mushroomPic(), soft: .6, rough: .6, shine: .15, bump: [26, .003], baked: [0xc98a42, .8] }), r: .165 * s, h: .038, n: 9, flip: false, size: [.8, 1.15], sink: .1 } }
function tomatoLook() { return shelf._t ??= food({ a: 0xffffff, grain: [5, 0, 0], map: shelf._tp ??= tomatoFace(), shine: .75, rough: .3, soft: .7, bump: [24, .004], baked: [0x7a1c0a, .4] }) }
export const tomatoSlice = () => tomatoLook()
export const pickleLook = () => food({ a: 0xffffff, grain: [5, 0, 0], map: cucumberFace(true), shine: .6, rough: .35, soft: .7, bump: [30, .005] })
function cherry(r, n) { return { geo: [halfTomato(r)], mat: tomatoLook(), r, h: r * .84, n, base: .97, sink: .3, lean: .4, stiff: .3, foot: .7, dome: false } }
function corn(n) { return { geo: [1, 2].map(k => shape(weld(new THREE.SphereGeometry(.044, 12, 9)), v => { v.z *= 1.15 - v.y * 4 * .6; v.x *= .82; v.y *= .85; v.multiplyScalar(1 + (noise(v.x * 30 + k * 9, v.y * 30, v.z * 30 + 9) - .5) * .12) })), mat: food({ a: 0xffcf33, b: 0xf3a814, grain: [9, .8, .2], dots: [0xffeaa0, .2, 9], shine: .7, rough: .32, soft: .9, bump: [20, .002], baked: [0x9a5a10, .35] }), r: .042, h: .07, n, tumble: true, cap: 64, tries: 5, size: [.85, 1.15] } }
function spinach(n) { return { geo: [1, 2, 3].map(k => leaf(.42, .15, .024, k, oval, .15, .3, 18, 30)), mat: food({ a: 0xffffff, grain: [5, 0, 0], map: leafPic(0x2f7a24, 0x9cc878, 0x174f14), side: 2, shine: .35, rough: .45, soft: .8, bump: [16, .01], baked: [0x18300c, .7] }), r: .17, h: .06, n, base: .35, sink: .15 } }
function chicken(n) { return { geo: [1, 2].map(k => shape(box(.56, .1, .19, .035, .1, k), v => { v.z *= 1 - abs(v.x) * .5; v.y += v.x * v.x * .12 })), mat: food({ a: 0xffffff, grain: [8, 0, 0], map: chickenPic(), rough: .5, shine: .35, soft: .25, bump: [30, .012] }), r: .2, h: .1, n, size: [.8, 1.05], sink: .15, stiff: .45 } }
// a wedge of avocado: rounded cross-section swept along the curve, dark skin outside, pale at the stone
function avocado(n) {
  return { geo: [1, 2].map(k => { const N = 44, M = 22, g = sheet(M, N, (u, v) => {
    const q = lerp(.04, .96, v) * PI, tip = pow(sin(clamp(v, .003, .997) * PI), .42), ro = 1 / sqrt(pow(cos(q) / .33, 2) + pow(sin(q) / .27, 2)), ri = 1 / sqrt(pow(cos(q) / .27, 2) + pow(sin(q) / .115, 2)), m = (ro + ri) / 2, w = (ro - ri) / 2 * tip, c = u * TAU, cx = Math.sign(cos(c)) * pow(abs(cos(c)), .62), sy = Math.sign(sin(c)) * pow(abs(sin(c)), .62)
    const r = m + cx * w; return V(-cos(q) * r, sy * .034 * (.35 + .65 * tip) * (1 + cx * .35) + (noise(v * 4 + k * 7, 2) - .5) * .02, .13 - sin(q) * r) }, true)
    const uv = g.attributes.uv.array; for (let i = 0; i < uv.length; i += 2) { const c = uv[i] * TAU; uv[i] = uv[i + 1]; uv[i + 1] = clamp(.5 + .49 * Math.sign(cos(c)) * pow(abs(cos(c)), .62), .01, .99) } return g }),
    mat: food({ a: 0xffffff, grain: [5, 0, 0], map: avocadoPic(), side: 2, soft: .7, shine: .4, rough: .4, bump: [18, .003] }), r: .22, h: .06, n, flip: true, stiff: .4, size: [.85, 1.05] }
}
export const strip = (len, wide, seed, waves) => sheet(max(8, waves * 7), 6, (u, v) => V((u - .5) * len, sin(u * waves * 2.6 + seed * 2 + v * .8) * .035 + (noise(u * waves + seed * 9, v * 2) - .5) * .05 + .04, (v - .5) * wide * (1 + .22 * (noise(u * waves * .8 + seed * 5, 3) - .5)) + (noise(u * 3 + seed * 3, 8) - .5) * wide * .5))
export function baconLook() { return shelf._b ??= food({ a: 0xffffff, grain: [8, 0, 0], map: baconPic(), side: 2, shine: .65, rough: .35, soft: .4, bump: [22, .01], baked: [0x3a0c05, .3] }) }
function strawberry() {
  const seeds = []; for (let i = 0; i < 90; i++) { const t = (i + .5) / 90; seeds.push([t, i * 2.39996]) }
  const prof = t => .165 * pow(sin(clamp(.03 + t * .95, 0, 1) * PI * .92 + .1), .72) * (1 - .32 * (1 - t)), g = weld(lathe([...Array(41)].map((_, i) => { const t = i / 40; return [max(.0005, i && i < 40 ? prof(t) : 0), (t - .5) * .38] }), 40)), where = []
  for (const [t, a] of seeds) where.push(V(cos(a) * prof(t), (t - .5) * .38, sin(a) * prof(t)))
  const near = v => { let d = 9; for (const s of where) d = min(d, s.distanceTo(v)); return d }, dist = []
  shape(g, (v, n, i) => { const d = near(v); dist[i] = d; v.multiplyScalar(1 - .045 * smooth(.024, .004, d)) })
  paint(g, (v, i) => dist[i] < .0095 ? 0xf3cd62 : v.y > .15 ? 0xef8a6a : 0xd0140f)
  const crown = [...Array(7)].map((_, i) => paint(leaf(.17, .035, .006, i, oval, .3, -.5, 4, 6).translate(0, .012, .085).rotateY(i / 7 * TAU).translate(0, .185, 0), () => 0x4f9a2c))
  return join(g, ...crown)
}
