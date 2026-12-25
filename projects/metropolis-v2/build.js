// Turns the packed map into the lists the graphics card draws. Runs in a worker, so that the page stays smooth
// detail: 2 everything, 1 without far balconies and cars, 0 a phone: only the city within 3.2 km, without the small things
function buildTown(D, earcut, detail) {
  'use strict'
  if (detail === undefined) detail = 2
  const RIM = detail ? 1e9 : 3200, inside = (e, n) => Math.hypot(e, n) < RIM
  const U = 0.2, dice = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }
  const hex = (s) => s.split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)))
  // Houses are light with red roofs. Blocks of flats wear the colours Tirana painted them in, a little faded by the sun
  const HOUSE = hex('efe7d8 e9ddc7 e4d3b6 f0e8dc dfd4c3 e8d9ba dcc9ae dfe0d5 e4d3c1 ece8df'), FLATS = hex('e2d2ae dbbb90 cb9f7e c08d72 d7c0aa e5dbc3 b5c2b3 a7b9b4 b6c1c8 cad2d7 cda99d d3ccd2 bec7a8 eae3d3 e8e3da dbc7b2 ceaa7e ba8e79'), PAINT = hex('b0523f d39a45 4f8a7c 5f85ab c0788a 7d6e98 f2eee4 c7794a 4a5d7c 6f9468')
  const TILE = hex('a5624f 9a5744 ab6e58 90503f a1674f 965c49'), DECK = hex('bab5aa aca89f c5beb1 b4ab9d bcae9f b8b6b3 a8abac c8c1b4')
  const N = D.bldN.length, all = D.bldXY.length / 2, X = new Int16Array(all), Y = new Int16Array(all), start = new Uint32Array(N + 1)
  { let at = 0, e = 0, n = 0; for (let i = 0; i < N; i++) { start[i] = at; for (let j = 0; j < D.bldN[i]; j++, at++) { e = ((e + D.bldXY[at]) << 16) >> 16; n = ((n + D.bldXY[all + at]) << 16) >> 16; X[at] = e; Y[at] = n } } start[N] = at }
  const walls = new DataView(new ArrayBuffer(all * 16)), tiles = []
  // Lists go straight into packed bytes. Millions of loose numbers would need ten times the memory, and phones close such a page
  const rows = (size, first) => ({ n: 0, v: new DataView(new ArrayBuffer(size * first)), next() { const o = this.n++ * size; if (o + size > this.v.byteLength) { const b = new Uint8Array(Math.ceil(this.n * 1.35) * size); b.set(new Uint8Array(this.v.buffer)); this.v = new DataView(b.buffer) } return o }, done() { return this.v.buffer.slice(0, this.n * size) } })
  const roof = rows(16, detail ? 860000 : 330000), boxes = rows(32, detail > 1 ? 112000 : detail ? 60000 : 16000), rims = rows(20, detail ? 104000 : 1), balc = rows(16, detail > 1 ? 470000 : detail ? 150000 : 1)
  // Which windows of a wall have a balcony. The same rule stands in the wall shader
  const bays = (l) => Math.max(1, Math.floor(l / 3.3 + 0.001)), hasBalcony = (i, n, p) => (p === 1 ? true : p === 2 ? i % 2 === 0 : p === 3 ? i % 2 === 1 : p === 4 ? i === 0 || i === n - 1 : p === 5 ? i > 0 && i < n - 1 : p === 6 ? i % 3 !== 0 : p === 7 ? i % 3 === 1 : false)
  let w = 0
  const tileOf = (i) => { const s = start[i], k = start[i + 1] - s; let e = 0, n = 0; for (let j = 0; j < k; j++) { e += X[s + j]; n += Y[s + j] } return Math.floor(((n / k) * U + 5632) / 512) * 32 + Math.floor(((e / k) * U + 6656) / 512) }
  let tile = null, last = -1
  // roof list: e, n, height (dm), seed, r, g, b, kind, normal
  const corner = (e, n, h, seed, c, kind, nx, ny, nz) => { const o = roof.next(), v = roof.v; v.setInt16(o, Math.round(e), true); v.setInt16(o + 2, Math.round(n), true); v.setInt16(o + 4, Math.round(h), true); v.setInt16(o + 6, seed >> 1, true); v.setUint8(o + 8, c[0]); v.setUint8(o + 9, c[1]); v.setUint8(o + 10, c[2]); v.setUint8(o + 11, kind); v.setInt8(o + 12, Math.round(nx)); v.setInt8(o + 13, Math.round(ny)); v.setInt8(o + 14, Math.round(nz)) }
  const box = (...b) => { const o = boxes.next(); for (let q = 0; q < 7; q++) boxes.v.setFloat32(o + q * 4, b[q], true); boxes.v.setFloat32(o + 28, b[7] + b[8] * 16777216, true) }
  for (let i = 0; i < N; i++) {
    const s = start[i], k = start[i + 1] - s, h = D.bldH[i], H = h / 10, kind = D.bldK[i] & 3, shop = D.bldK[i] & 4, seed = (i * 40503) & 0xffff, r = dice(i, 1), r2 = dice(i, 2)
    if (!inside(X[s] * U, Y[s] * U)) continue
    const t = tileOf(i)
    if (t !== last) { last = t; tile = { w, r: roof.n, b: boxes.n, m: rims.n, c: balc.n, e0: 1e9, e1: -1e9, n0: 1e9, n1: -1e9, h: 0 }; tiles.push(tile) }
    let area = 0, e0 = 1e9, e1 = -1e9, n0 = 1e9, n1 = -1e9
    for (let j = 0; j < k; j++) { const a = s + j, b = s + ((j + 1) % k); area += X[a] * Y[b] - Y[a] * X[b]; e0 = Math.min(e0, X[a]); e1 = Math.max(e1, X[a]); n0 = Math.min(n0, Y[a]); n1 = Math.max(n1, Y[a]) }
    area *= 0.02
    tile.e0 = Math.min(tile.e0, e0 * U); tile.e1 = Math.max(tile.e1, e1 * U); tile.n0 = Math.min(tile.n0, n0 * U); tile.n1 = Math.max(tile.n1, n1 * U); tile.h = Math.max(tile.h, H)
    // Style: 0 house, 1 flats, 2 painted flats, 3 glass tower, 4 hall. Plus 8 when there are shops below
    const big = H > 38 && area > 250, style = kind === 2 && H < 20 ? 4 : big || (kind === 2 && H >= 20) ? (r < 0.75 ? 3 : 1) : H > 11 && area > 130 ? (r < 0.2 ? 2 : 1) : 0
    const c = style === 4 ? [226, 229, 226] : style === 3 ? hex('bfe0ea cfd8e6 f3efe6 e9d9c4 a9cfe0')[Math.floor(r2 * 5)] : style ? FLATS[Math.floor(r2 * FLATS.length)] : HOUSE[Math.floor(r2 * HOUSE.length)]
    const second = Math.floor(dice(i, 3) * PAINT.length)
    // Four-sided houses get a tiled roof
    let hip = null
    if (H < 13 && area < 420 && kind !== 2) {
      let L = 0, m = 0
      for (let j = 0; j < k; j++) { const a = s + j, b = s + ((j + 1) % k), l = Math.hypot(X[b] - X[a], Y[b] - Y[a]); if (l > L) { L = l; m = j } }
      const a = s + m, b = s + ((m + 1) % k), ux = (X[b] - X[a]) / L, uy = (Y[b] - Y[a]) / L
      let p0 = 1e9, p1 = -1e9, q0 = 1e9, q1 = -1e9
      for (let j = 0; j < k; j++) { const p = X[s + j] * ux + Y[s + j] * uy, q = -X[s + j] * uy + Y[s + j] * ux; p0 = Math.min(p0, p); p1 = Math.max(p1, p); q0 = Math.min(q0, q); q1 = Math.max(q1, q) }
      const full = (p1 - p0) * (q1 - q0) * 0.04
      if (area > full * 0.84 && (H < 7 || r < 0.72)) hip = { x: ((p0 + p1) / 2) * ux - ((q0 + q1) / 2) * uy, y: ((p0 + p1) / 2) * uy + ((q0 + q1) / 2) * ux, ux, uy, a: (p1 - p0) / 2, b: (q1 - q0) / 2 }
      if (hip && hip.b > hip.a) { [hip.a, hip.b] = [hip.b, hip.a]; [hip.ux, hip.uy] = [-hip.uy, hip.ux] }
    }
    // Flat roofs have a raised edge, as nearly every block in Tirana does
    const away = Math.hypot(e0 + e1, n0 + n1) * U * 0.5, rim = detail && !hip && H > 5.5 && area > 60 ? 8 : 0, HW = H + rim / 10, floors = Math.floor(HW / 3.05 + 0.1)
    for (let j = 0; j < k; j++) {
      const a = s + j, b = s + ((j + 1) % k), o = w++ * 16, dx = (X[b] - X[a]) * U, dy = (Y[b] - Y[a]) * U, len = Math.hypot(dx, dy) || 0.01, dir = dice(i * 3 + 1, j * 7 + 2)
      const flat = (style === 1 || style === 2) && H > 9 && len > 5, bal = !flat || dir < (len > 11 ? 0.12 : 0.5) ? 0 : 1 + Math.floor(dice(i, 61) * 6.99)
      if (bal && (detail > 1 || (detail && away < 2100))) {
        const n = bays(len), cw = len / n, an = Math.atan2(dy, dx), nx = dy / len, ny = -dx / len, rail = dice(i, 62), col = rail < 0.55 ? c.map((v, q) => v * 0.55 + 248 * 0.45) : rail < 0.75 ? PAINT[second].map((v) => v * 0.65 + 235 * 0.35) : [92, 96, 100]
        for (let x = 0; x < n; x++) if (hasBalcony(x, n, bal)) for (let f = 1; f < floors; f++) { const q = balc.next(), v = balc.v; v.setFloat32(q, X[a] * U + (dx * (x + 0.5)) / n + nx * 0.02, true); v.setFloat32(q + 4, Y[a] * U + (dy * (x + 0.5)) / n + ny * 0.02, true); v.setUint16(q + 8, f * 3.05 * 20, true); v.setInt16(q + 10, an * 10000, true); for (let g = 0; g < 3; g++) v.setUint8(q + 12 + g, col[g]); v.setUint8(q + 15, Math.round(cw * 0.9 * 20) | (rail >= 0.75 ? 128 : 0)) }
      }
      if (rim) {
        const z = s + ((j + k - 1) % k), y = s + ((j + 2) % k), nor = (p, q) => { const l = Math.hypot(X[q] - X[p], Y[q] - Y[p]) || 1; return [-(Y[q] - Y[p]) / l, (X[q] - X[p]) / l] }, mit = (p, q) => { const g = Math.max(0.35, 1 + p[0] * q[0] + p[1] * q[1]); return [(p[0] + q[0]) / g, (p[1] + q[1]) / g] }, me = nor(a, b), A = mit(nor(z, a), me), B2 = mit(me, nor(b, y))
        const q = rims.next(), v = rims.v; [X[a], Y[a], X[b], Y[b]].forEach((g, i) => v.setInt16(q + i * 2, g, true)); v.setUint16(q + 8, h, true); [A[0], A[1], B2[0], B2[1]].forEach((g, i) => v.setInt8(q + 12 + i, Math.max(-127, Math.min(127, Math.round(g * 40))))); [105, 103, 99].forEach((g, i) => v.setUint8(q + 16 + i, c[i] * 0.55 + g))
      }
      walls.setInt16(o, X[a], true); walls.setInt16(o + 2, Y[a], true); walls.setInt16(o + 4, X[b], true); walls.setInt16(o + 6, Y[b], true)
      walls.setUint16(o + 8, h + rim, true); walls.setUint16(o + 10, (seed & 0xfff0) | second, true)
      walls.setUint8(o + 12, c[0]); walls.setUint8(o + 13, c[1]); walls.setUint8(o + 14, c[2]); walls.setUint8(o + 15, style | (shop ? 8 : 0) | (bal << 4))
    }
    if (hip) {
      const T = TILE[Math.floor(r2 * 97) % TILE.length], A = hip.a + 2.6, B = hip.b + 2.6, top = h + B * U * 0.5 * 10, low = h - 1, R = Math.max(0, A - B * 0.95)
      const P = (p, q) => [hip.x + hip.ux * p - hip.uy * q, hip.y + hip.uy * p + hip.ux * q], f = (pts, nx, ny) => { const ex = hip.ux * nx - hip.uy * ny, ey = hip.uy * nx + hip.ux * ny; for (const [[p, q], z] of pts) { const v = P(p, q); corner(v[0], v[1], z, seed, T, 1, ex * 57, ey * 57, 113) } }
      const a = [[-A, B], low], b = [[A, B], low], c1 = [[A, -B], low], d = [[-A, -B], low], g = [[-R, 0], top], q = [[R, 0], top]
      f([a, q, b, a, g, q].reverse(), 0, 1); f([c1, g, d, c1, q, g].reverse(), 0, -1); f([b, q, c1].reverse(), 1, 0); f([d, g, a].reverse(), -1, 0)
      tile.h = Math.max(tile.h, top / 10)
      if (r < 0.5) { const v = P(R * 0.6 + 2, B * 0.35); box(v[0] * U, v[1] * U, H + B * U * 0.2, Math.atan2(hip.uy, hip.ux), 0.8, 0.8, B * U * 0.3 + 1, 0xe9d8c4, 0) }
    } else {
      const flat = []
      for (let j = 0; j < k; j++) flat.push(X[s + j], Y[s + j])
      const c2 = style === 3 ? [214, 222, 226] : DECK[Math.floor(dice(i, 5) * DECK.length)]
      for (const v of k === 3 ? [0, 1, 2] : k === 4 && area > 0 && convex(flat) ? [0, 1, 2, 0, 2, 3] : earcut(flat)) corner(flat[v * 2], flat[v * 2 + 1], h, seed, c2, 0, 0, 0, 127)
      // What stands on a roof in Tirana: the stairs, water tanks and a few things nobody can name
      if (H > 8 && area > 90 && kind !== 2) {
        let ex = 0, ny = 0, L = 0, an = 0; for (let j = 0; j < k; j++) { ex += X[s + j] * U; ny += Y[s + j] * U; const b = s + ((j + 1) % k), l = Math.hypot(X[b] - X[s + j], Y[b] - Y[s + j]); if (l > L) { L = l; an = Math.atan2(Y[b] - Y[s + j], X[b] - X[s + j]) } }
        ex /= k; ny /= k
        const hit = (x, y) => { let v = false; for (let j = 0, q = k - 1; j < k; q = j++) { const yi = Y[s + j] * U, yj = Y[s + q] * U, xi = X[s + j] * U, xj = X[s + q] * U; if (yi > y !== yj > y && x < xi + ((y - yi) / (yj - yi)) * (xj - xi)) v = !v } return v }, ca = Math.cos(an), sa = Math.sin(an)
        const set = (p, q, sx, sy, z, col, round) => { const x = ex + p * ca - q * sa, y = ny + p * sa + q * ca; for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (!hit(x + (a * sx * ca) / 1.8 - (b * sy * sa) / 1.8, y + (a * sx * sa) / 1.8 + (b * sy * ca) / 1.8)) return; box(x, y, H, an, sx, sy, z, col, round); tile.h = Math.max(tile.h, H + z) }
        set((r - 0.5) * 6, (r2 - 0.5) * 3, 4.6, 3.4, 2.7, (c[0] << 16) | (c[1] << 8) | c[2], 0)
        const size = detail > 1 || (detail && away < 2600) ? Math.min(9, Math.floor(area / 45)) : 0, P = Math.sqrt(area) * 0.42
        for (let q = 0; q < size; q++) {
          const a = (dice(i, 20 + q) - 0.5) * 2 * P * 1.3, b = (dice(i, 40 + q) - 0.5) * 2 * P * 0.8, t = dice(i, 70 + q)
          if (t < 0.24) { set(a, b, 1.35, 1.35, 1.5, 0xe9e7e0, 1) } // water tank
          else if (t < 0.5) { set(a, b, 1.0, 0.55, 0.8, 0xd6d6d1, 0); set(a + 1.3, b, 1.0, 0.55, 0.8, 0xc9cac7, 0) } // air conditioners
          else if (t < 0.7) { set(a, b, 2.1, 1.2, 0.28, 0x263447, 0); if (area > 220) { set(a + 2.4, b, 2.1, 1.2, 0.28, 0x2a394e, 0); set(a, b + 1.6, 2.1, 1.2, 0.28, 0x263447, 0) } } // sun collectors
          else if (t < 0.85) set(a, b, 1.6, 1.6, 0.4, 0x9fb2ba, 0) // skylight
          else set(a, b, 0.7, 0.7, 1.3, 0x9a8f84, 0) // chimney
        }
      }
    }
  }
  function convex(p) { for (let i = 0; i < 4; i++) { const a = i * 2, b = ((i + 1) % 4) * 2, c = ((i + 2) % 4) * 2; if ((p[b] - p[a]) * (p[c + 1] - p[b + 1]) - (p[b + 1] - p[a + 1]) * (p[c] - p[b]) <= 0) return false } return true }
  tiles.forEach((t, i) => { const u = tiles[i + 1]; t.wn = (u ? u.w : w) - t.w; t.rn = (u ? u.r : roof.n) - t.r; t.bn = (u ? u.b : boxes.n) - t.b; t.mn = (u ? u.m : rims.n) - t.m; t.cn = (u ? u.c : balc.n) - t.c })
  /* ---- streets as capsules: from, to, half width, class, way along, length of the whole street ---- */
  const rp = D.roadXY.length / 2, seg = [], order = [...D.roadN.keys()], first = new Uint32Array(D.roadN.length)
  { let at = 0; for (let i = 0; i < D.roadN.length; i++) { first[i] = at; at += D.roadN[i] } }
  order.sort((a, b) => D.roadK[b] - D.roadK[a])
  for (const i of order) {
    let e = 0, n = 0, way = 0, len = 0; if (!detail && !(D.roadK[i] < 5)) continue
    const p = []; for (let j = 0; j < D.roadN[i]; j++) { const a = first[i] + j; e += D.roadXY[a]; n += D.roadXY[rp + a]; p.push([e * U, n * U]); if (j) len += Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]) }
    if (!p.some((q) => inside(q[0], q[1]))) continue
    for (let j = 1; j < p.length; j++) { seg.push(p[j - 1][0], p[j - 1][1], p[j][0], p[j][1], D.roadW[i] / 10, D.roadK[i] + (D.roadF[i] & 1) * 8 + (D.roadF[i] & 2) * 8 + (D.roadF[i] & 4) * 8, way, len); way += Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]) }
  }
  /* ---- parked cars: two small blocks each, beside the smaller streets, never on a road or in a house. Invented, not counted ---- */
  const G = 1.5, GW = 8800, GH = 7600, house = new Uint8Array(detail ? (GW * GH) >> 3 : 1), way2 = new Uint8Array(house.length), put = (m, i) => { m[i >> 3] |= 1 << (i & 7) }, has = (i) => (house[i >> 3] | way2[i >> 3]) & (1 << (i & 7)), gx = (e) => Math.floor(e / G) + GW / 2, gy = (n) => Math.floor(n / G) + GH / 2
  if (detail) for (let i = 0; i < N; i++) { const s = start[i], k = start[i + 1] - s; let n0 = 1e9, n1 = -1e9; for (let j = 0; j < k; j++) { n0 = Math.min(n0, Y[s + j]); n1 = Math.max(n1, Y[s + j]) } for (let y = gy(n0 * U); y <= gy(n1 * U); y++) { const m = (y - GH / 2 + 0.5) * G, cut = []; for (let j = 0; j < k; j++) { const a = s + j, b = s + ((j + 1) % k), p = Y[a] * U, q = Y[b] * U; if (p > m !== q > m) cut.push(X[a] * U + ((m - p) / (q - p)) * (X[b] - X[a]) * U) } cut.sort((a, b) => a - b); for (let q = 1; q < cut.length; q += 2) for (let x = gx(cut[q - 1]); x <= gx(cut[q]); x++) put(house, y * GW + x) } }
  if (detail) for (let i = 0; i < seg.length; i += 8) if (seg[i + 5] % 8 < 5) { const [a, b, c, d, hw] = [seg[i], seg[i + 1], seg[i + 2], seg[i + 3], seg[i + 4]], l = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / l, ny = (c - a) / l; for (let t = 0; t <= l; t += 1) for (let o = -hw; o <= hw; o += 1) { const x = gx(a + ((c - a) * t) / l + nx * o), y = gy(b + ((d - b) * t) / l + ny * o); if (x >= 0 && y >= 0 && x < GW && y < GH) put(way2, y * GW + x) } }
  const CAR = [0xe8e8e4, 0xdadcdc, 0xb9bdc0, 0x8d9296, 0x3a3e44, 0x23262a, 0x7f2f2b, 0x34506f, 0x9b9a90, 0xf0efe9], spots = new Map()
  let cars = 0
  for (let i = 0; i < seg.length && cars < [0, 5000, 26000][detail]; i += 8) {
    const K = seg[i + 5] % 8, [a, b, c, d, hw] = [seg[i], seg[i + 1], seg[i + 2], seg[i + 3], seg[i + 4]], l = Math.hypot(c - a, d - b); if (K < 2 || K > 4 || l < 9 || Math.hypot(a, b) > (detail > 1 ? 5200 : 2300)) continue
    const ux = (c - a) / l, uy = (d - b) / l, busy = 0.62 - Math.min(0.42, Math.hypot(a, b) / 8000)
    for (const side of [1, -1]) for (let t = 5; t < l - 5; t += 5.7) {
      const q = dice(i + t, side * 3), o = hw + 0.75; if (q > busy) continue
      const e = a + ux * (t + q) - uy * o * side, n = b + uy * (t + q) + ux * o * side; let bad = 0; for (const f of [-1.9, 0, 1.9]) for (const g of [0, 0.6]) bad |= has(gy(n + uy * f + ux * g * side) * GW + gx(e + ux * f - uy * g * side)); if (bad) continue
      const k = Math.floor((n + 5632) / 512) * 32 + Math.floor((e + 6656) / 512), an = Math.atan2(uy, ux) + (q > busy / 2 ? Math.PI : 0) + (q * 7 % 0.06) - 0.03, p = CAR[Math.floor(dice(t, i) * CAR.length)]; if (!spots.has(k)) spots.set(k, []); cars++
      spots.get(k).push([e, n, 0.22, an, 4.1, 1.72, 0.72, p], [e - Math.cos(an) * 0.2, n - Math.sin(an) * 0.2, 0.94, an, 2.2, 1.5, 0.5, 0x2c343b], [e - Math.cos(an) * 0.2, n - Math.sin(an) * 0.2, 1.42, an, 1.8, 1.42, 0.06, p])
    }
  }
  const parks = [], parked = new Float32Array(cars * 24)
  { let at = 0; for (const list of spots.values()) { const c = { b: at, bn: list.length, e0: 1e9, e1: -1e9, n0: 1e9, n1: -1e9, h: 2 }; for (const v of list) { parked.set(v, at++ * 8); c.e0 = Math.min(c.e0, v[0]); c.e1 = Math.max(c.e1, v[0]); c.n0 = Math.min(c.n0, v[1]); c.n1 = Math.max(c.n1, v[1]) } parks.push(c) } }
  /* ---- ground: 0 park, 1 water, 2 square; rivers go with the streets as capsules ---- */
  const gp = D.gndXY.length / 2, ground = [], flow = []
  { let at = 0; for (let i = 0; i < D.gndN.length; i++) { let e = 0, n = 0; const p = []; for (let j = 0; j < D.gndN[i]; j++, at++) { e += D.gndXY[at]; n += D.gndXY[gp + at]; p.push(e * U, n * U) } const k = D.gndK[i]; if (k > 2) { for (let j = 2; j < p.length; j += 2) flow.push(p[j - 2], p[j - 1], p[j], p[j + 1], k === 3 ? 9 : 2.6, 6, 0, 0) } else for (const v of earcut(p)) ground.push(p[v * 2], p[v * 2 + 1], k) } }
  const order2 = []; for (const want of [0, 2, 1]) for (let i = 0; i < ground.length; i += 9) if (ground[i + 2] === want) for (let j = 0; j < 9; j++) order2.push(ground[i + j])
  /* ---- trees by square, in mixed order, so that far squares can draw only some of them ---- */
  const tn = D.treeS.length, cells = new Map()
  { let e = 0, n = 0; for (let i = 0; i < tn; i++) { e = ((e + D.treeXY[i]) << 16) >> 16; n = ((n + D.treeXY[tn + i]) << 16) >> 16; if (!inside(e * U, n * U) || (!detail && i % 3 === 0)) continue; const k = Math.floor((n * U + 5632) / 512) * 32 + Math.floor((e * U + 6656) / 512); if (!cells.has(k)) cells.set(k, []); cells.get(k).push([e * U, n * U, D.treeS[i] / 10, dice(i, 9)]) } }
  const trees = new Float32Array(tn * 4), woods = []
  { let at = 0; for (const list of cells.values()) { list.sort((a, b) => a[3] - b[3]); const c = { t: at, tn: list.length, e0: 1e9, e1: -1e9, n0: 1e9, n1: -1e9, h: 12 }; for (const v of list) { trees.set([v[0], v[1], v[2], dice(v[0], v[1])], at++ * 4); c.e0 = Math.min(c.e0, v[0]); c.e1 = Math.max(c.e1, v[0]); c.n0 = Math.min(c.n0, v[1]); c.n1 = Math.max(c.n1, v[1]) } woods.push(c) } }
  return { walls: detail ? walls.buffer : walls.buffer.slice(0, w * 16), wallN: w, roof: roof.done(), roofN: roof.n, tiles, boxes: boxes.done(), seg: Float32Array.from(seg), flow: Float32Array.from(flow), ground: Float32Array.from(order2), trees, woods, rims: rims.done(), balc: balc.done(), parked, parks, X, Y, start }
}
if (typeof module !== 'undefined') module.exports = buildTown
