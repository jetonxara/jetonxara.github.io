// Shapes: small helpers that turn a few numbers into food-like geometry.
import * as THREE from 'three'
import { mergeVertices, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const { sin, cos, PI, abs, min, max, sqrt, floor, pow, atan2, hypot } = Math
export const TAU = PI * 2
export const lerp = (a, b, t) => a + (b - a) * t
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

// one repeatable stream of random numbers, so the same dish looks the same again
export function random(seed = 1) {
  let a = seed >>> 0
  const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  f.in = (a, b) => a + (b - a) * f()
  f.sign = () => f() < .5 ? -1 : 1
  return f
}

const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
export function noise(x, y = 0, z = 0) {           // smooth noise, 0..1
  const i = floor(x), j = floor(y), k = floor(z)
  let u = x - i, v = y - j, w = z - k
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w)
  const a = (q, r) => lerp(hash(i, q, r), hash(i + 1, q, r), u)
  return lerp(lerp(a(j, k), a(j + 1, k), v), lerp(a(j, k + 1), a(j + 1, k + 1), v), w)
}
export const cloud = (x, y = 0, z = 0) => noise(x, y, z) * .55 + noise(x * 2.1 + 5, y * 2.1, z * 2.1) * .28 + noise(x * 4.3, y * 4.3 + 9, z * 4.3) * .17
export function cells(x, y) {                      // distance to the nearest of many scattered points, and its number
  const i = floor(x), j = floor(y); let d = 9, id = 0, e = 9
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
    const p = i + a + hash(i + a, j + b, 1), q = j + b + hash(i + a, j + b, 2), r = hypot(x - p, y - q)
    if (r < d) { e = d; d = r; id = hash(i + a, j + b, 3) } else if (r < e) e = r
  }
  return [d, id, e]
}

// move every point with fn(v, normal), then work the normals out again
export function shape(g, fn) {
  const p = g.attributes.position, v = V(), n = V(), nn = g.attributes.normal
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (nn) n.fromBufferAttribute(nn, i); fn(v, n, i); p.setXYZ(i, v.x, v.y, v.z) }
  g.computeVertexNormals(); return g
}
export function weld(g) { g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); return g }
export const flatUV = (g, r, rz = r) => { const p = g.attributes.position, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { a[i * 2] = p.getX(i) / r / 2 + .5; a[i * 2 + 1] = p.getZ(i) / rz / 2 + .5 } g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); return g }
export const paint = (g, fn) => { const p = g.attributes.position, a = new Float32Array(p.count * 3), v = V(), c = new THREE.Color; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(fn(v, i)); a.set([c.r, c.g, c.b], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
export function join(...list) {
  list = list.flat()
  const col = list.some(g => g.attributes.color)
  list = list.map(g => { if (!g.index) { g = g.clone(); g.setIndex([...Array(g.attributes.position.count).keys()]) } if (col && !g.attributes.color) paint(g, () => 0xffffff); if (!g.attributes.uv) flatUV(g, 1); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g })
  return mergeGeometries(list)
}

export const blob = (r, amp, freq, seed = 0, detail = 3, sy = 1) => shape(weld(new THREE.IcosahedronGeometry(r, detail)), v => { const k = 1 + (cloud(v.x / r * freq + seed * 7.1 + 20, v.y / r * freq + 20, v.z / r * freq + seed * 3.3 + 20) - .5) * 2 * amp; v.multiplyScalar(k); v.y *= sy })
// round slice: radius, thickness, how soft the edge is
export function disc(r, h, soft = .5, seg = 28, rings = 5) {
  const pts = [], e = min(h * soft, r * .5)
  for (let i = 0; i <= rings; i++) pts.push(new THREE.Vector2((r - e) * i / rings, h / 2))
  for (let i = 1; i <= 5; i++) { const a = i / 5 * PI / 2; pts.push(new THREE.Vector2(r - e + sin(a) * e, h / 2 - e + cos(a) * e)) }
  const n = pts.length; for (let i = n - 1; i >= 0; i--) pts.push(new THREE.Vector2(pts[i].x, -pts[i].y))
  pts.reverse()
  return flatUV(weld(new THREE.LatheGeometry(pts, seg)), r)
}
export const box = (w, h, d, soft = .03, amp = 0, seed = 0) => {     // soft-edged block
  const n = 7, g = weld(new THREE.BoxGeometry(1, 1, 1, n, n, n)), s = V(w / 2, h / 2, d / 2)
  return flatUV(shape(g, v => {
    v.multiply(V(w, h, d)); const q = v.clone(), c = V(clamp(q.x, -s.x + soft, s.x - soft), clamp(q.y, -s.y + soft, s.y - soft), clamp(q.z, -s.z + soft, s.z - soft)), e = q.sub(c), l = e.length()
    if (l > 1e-6) v.copy(c.add(e.multiplyScalar(soft / max(l, soft))))
    if (amp) { const k = (cloud(v.x * 9 + seed * 9 + 30, v.y * 9 + 30, v.z * 9 + 30) - .5) * amp * 2; v.addScaledVector(v.clone().normalize(), k) }
  }), w / 2, d / 2)
}
// tube along points; size(t) gives [half width, half height]
export function tube(pts, size, sides = 8, up = V(0, 1, 0), closed = false) {
  const n = pts.length, P = [], I = [], U = [], t = V(), a = V(), b = V()
  for (let i = 0; i < n; i++) {
    t.copy(pts[closed ? (i + 1) % n : min(i + 1, n - 1)]).sub(pts[closed ? (i + n - 1) % n : max(i - 1, 0)]).normalize()
    a.crossVectors(t, up); if (a.lengthSq() < 1e-6) a.set(1, 0, 0); a.normalize(); b.crossVectors(a, t).normalize()
    const [w, h] = [].concat(size(i / (n - 1))), hh = h ?? w
    for (let j = 0; j < sides; j++) { const q = j / sides * TAU, c = cos(q) * w, s = sin(q) * hh; P.push(pts[i].x + a.x * c + b.x * s, pts[i].y + a.y * c + b.y * s, pts[i].z + a.z * c + b.z * s); U.push(i / (n - 1), j / sides) }
  }
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < sides; j++) { const c = i * sides + j, d = i * sides + (j + 1) % sides, e = ((i + 1) % n) * sides + j, f = ((i + 1) % n) * sides + (j + 1) % sides; I.push(c, d, e, d, f, e) }
  if (!closed) for (const [r, f] of [[0, 1], [n - 1, 0]]) { const k = P.length / 3; P.push(pts[r].x, pts[r].y, pts[r].z); U.push(r ? 1 : 0, .5); for (let j = 0; j < sides; j++) f ? I.push(k, r * sides + (j + 1) % sides, r * sides + j) : I.push(k, r * sides + j, r * sides + (j + 1) % sides) }
  const g = new THREE.BufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I.reverse()); g.computeVertexNormals(); return g
}
// thin sheet from fn(u, v) -> point
export function sheet(nu, nv, fn, wrapU = false) {
  const P = [], U = [], I = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = fn(i / nu, j / nv); P.push(p.x, p.y, p.z); U.push(i / nu, j / nv) }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, b, a + 1, a + 1, b, b + 1) }
  const g = new THREE.BufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals()
  if (wrapU) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l) } }
  return g
}
export const lathe = (pts, seg = 64) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); return g }
// smooth outline -> flat cut slice lying down
export function cut(points, h, soft = .012, step = 5) {
  const s = new THREE.Shape(new THREE.SplineCurve([...points, points[0]].map(p => new THREE.Vector2(p[0], p[1]))).getPoints(points.length * step))
  const g = new THREE.ExtrudeGeometry(s, { depth: h - soft * 2, bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelSegments: 2, curveSegments: 6 })
  g.translate(0, 0, -(h - soft * 2) / 2); g.rotateX(-PI / 2); return g
}
export const curve = (list, n = 24) => new THREE.CatmullRomCurve3(list.map(p => p.isVector3 ? p : V(...p))).getPoints(n)
