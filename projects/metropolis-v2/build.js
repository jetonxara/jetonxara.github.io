// Turns the packed map into the lists the graphics card draws. Runs in a worker, so that the page stays smooth
// detail: 2 everything, 1 without far balconies and cars, 0 a phone: only the city within 3.2 km, without the small things
function buildTown(D, earcut, detail, more) {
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
  // Buildings of the Italian years and some that followed them: pale stone and arches
  const old = new Set(); for (let i = 0; i < D.bldName.length; i += 2) if (/fakulteti i teknologjisë së inf|fakulteti i inxhinierisë mek|kryeminist|universiteti i arteve|akademia e shkencave|muzeu arkeologjik|pallati i brigadave|presidenca|bashkia tiran|banka e shqip|ministria|ministry/i.test(D.meta.names[D.bldName[i + 1]] || '')) old.add(D.bldName[i])
  for (const i of [7687, 7689, 7690, 7693, 7694]) old.add(i)
  const walls = new DataView(new ArrayBuffer(all * 16)), tiles = [], yards = []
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
    if (!h || !inside(X[s] * U, Y[s] * U)) continue // height nothing: a model stands there instead
    const t = tileOf(i)
    if (t !== last) { last = t; tile = { w, r: roof.n, b: boxes.n, m: rims.n, c: balc.n, e0: 1e9, e1: -1e9, n0: 1e9, n1: -1e9, h: 0 }; tiles.push(tile) }
    let area = 0, e0 = 1e9, e1 = -1e9, n0 = 1e9, n1 = -1e9
    for (let j = 0; j < k; j++) { const a = s + j, b = s + ((j + 1) % k); area += X[a] * Y[b] - Y[a] * X[b]; e0 = Math.min(e0, X[a]); e1 = Math.max(e1, X[a]); n0 = Math.min(n0, Y[a]); n1 = Math.max(n1, Y[a]) }
    area *= 0.02
    tile.e0 = Math.min(tile.e0, e0 * U); tile.e1 = Math.max(tile.e1, e1 * U); tile.n0 = Math.min(tile.n0, n0 * U); tile.n1 = Math.max(tile.n1, n1 * U); tile.h = Math.max(tile.h, H)
    // Style: 0 house, 1 flats, 2 painted flats, 3 glass tower, 4 hall. Plus 8 when there are shops below
    const big = H > 38 && area > 250, known = D.meta.tint?.[i], style = known ? known[3] : old.has(i) ? 5 : kind === 2 && H < 20 ? 4 : big || (kind === 2 && H >= 20) ? (r < 0.75 ? 3 : 1) : H > 11 && area > 130 ? (r < 0.2 ? 2 : 1) : 0
    const c = known ? known.slice(0, 3) : style === 5 ? [[222, 210, 184], [216, 202, 174], [226, 216, 194]][i % 3] : style === 4 ? [226, 229, 226] : style === 3 ? hex('bfe0ea cfd8e6 f3efe6 e9d9c4 a9cfe0')[Math.floor(r2 * 5)] : style ? FLATS[Math.floor(r2 * FLATS.length)] : HOUSE[Math.floor(r2 * HOUSE.length)]
    const second = Math.floor(dice(i, 3) * PAINT.length)
    // Four-sided houses get a tiled roof
    let hip = null
    if (H < 13 && area < 420 && kind !== 2 && !known) {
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
      if (detail > 1 && area < 300) yards.push([hip.x * U, hip.y * U, Math.atan2(hip.uy, hip.ux), hip.a * U, hip.b * U, r2, tiles.length - 1])
      if (r < 0.5) { const v = P(R * 0.6 + 2, B * 0.35); box(v[0] * U, v[1] * U, H + B * U * 0.2, Math.atan2(hip.uy, hip.ux), 0.8, 0.8, B * U * 0.3 + 1, 0xe9d8c4, 0) }
    } else {
      const flat = []
      for (let j = 0; j < k; j++) flat.push(X[s + j], Y[s + j])
      const c2 = known && style === 4 ? c.map((v) => v * 0.8 + 40) : style === 5 ? [196, 188, 172] : style === 3 ? [214, 222, 226] : DECK[Math.floor(dice(i, 5) * DECK.length)]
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
  // Building sites: floors of concrete on pillars, open to the wind, a fence around them and a crane above. How far they are is not known, so the height is a guess
  if (detail > 1) for (const [e, n, F, , , , p] of D.meta.sites || []) {
    if (!inside(e, n)) continue
    let L = 0, an = 0; p.forEach((a, j) => { const b = p[(j + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > L) { L = l; an = Math.atan2(b[1] - a[1], b[0] - a[0]) } })
    const ca = Math.cos(an), sa = Math.sin(an), q = p.map(([a, b]) => [(a - e) * ca + (b - n) * sa, -(a - e) * sa + (b - n) * ca]), hit = (x, y) => { let v = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if (q[i][1] > y !== q[j][1] > y && x < q[i][0] + ((y - q[i][1]) / (q[j][1] - q[i][1])) * (q[j][0] - q[i][0])) v = !v; return v }
    const x0 = Math.min(...q.map((v) => v[0])), x1 = Math.max(...q.map((v) => v[0])), y0 = Math.min(...q.map((v) => v[1])), y1 = Math.max(...q.map((v) => v[1])), nx = Math.max(1, Math.round((x1 - x0) / 7)), ny = Math.max(1, Math.round((y1 - y0) / 7)), wx = (x1 - x0) / nx, wy = (y1 - y0) / ny, at = (x, y) => [e + x * ca - y * sa, n + x * sa + y * ca], r = dice(e, n)
    tiles.push({ w, r: roof.n, b: boxes.n, m: rims.n, c: balc.n, e0: e - 45, e1: e + 45, n0: n - 45, n1: n + 45, h: F * 3.2 + 26 })
    const GREY = [0xb9b4aa, 0xaeaaa2, 0xc2bcb0]
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = x0 + (i + 0.5) * wx, y = y0 + (j + 0.5) * wy; if (!hit(x, y)) continue; const c = at(x, y), top = F - (dice(i + 3, j + e) < 0.25 && F > 3 ? 1 : 0)
      for (let f = 1; f <= top; f++) box(c[0], c[1], f * 3.2 - 0.3, an, wx + 0.02, wy + 0.02, 0.3, GREY[(i + j + f) % 3], 0)
      for (const [a, b] of [[-0.42, -0.42], [0.42, 0.42]]) { const k = at(x + a * wx, y + b * wy); box(k[0], k[1], 0, an, 0.5, 0.5, top * 3.2 + (top < F ? 0 : 1.1), 0xa8a49b, 0) }
      if (dice(i * 7 + e, j) < 0.35) for (let f = 0; f < top - 1; f++) if (dice(f + i, j + n) < 0.7) box(c[0], c[1], f * 3.2, an, wx * 0.96, 0.25, 2.9, 0xb5694a, 0) } // first brick walls
    p.forEach((a, j) => { const b = p[(j + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[1] - a[1]) / l * 2.5, dy = -(b[0] - a[0]) / l * 2.5; box((a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 + dy, 0, Math.atan2(b[1] - a[1], b[0] - a[0]), l + 2, 0.12, 2, r < 0.5 ? 0x3f7a5a : 0x4d6f9a, 0) })
    { const k = at(x1 + 1.5, y0 - 1), H = F * 3.2 + 16, t = an + r * 6.28, cx = Math.cos(t), cy = Math.sin(t), Y = 0xc99b45; box(k[0], k[1], 0, t, 1.5, 1.5, H, Y, 0); box(k[0] + cx * 14, k[1] + cy * 14, H, t, 34, 1.0, 1.1, Y, 0); box(k[0] - cx * 7, k[1] - cy * 7, H, t, 10, 1.3, 0.8, Y, 0); box(k[0] - cx * 10.5, k[1] - cy * 10.5, H - 2.2, t, 2.6, 1.8, 2.4, 0x8f8c86, 0); box(k[0], k[1], H, t, 1, 1, 5.5, Y, 0); box(k[0] + cx * 1.6, k[1] + cy * 1.6, H - 2.2, t, 1.6, 1.4, 2.1, 0xe9e6de, 0); const g = 12 + r * 14; box(k[0] + cx * g, k[1] + cy * g, H - 14, t, 0.12, 0.12, 14, 0x55524d, 0) }
  }
  function convex(p) { for (let i = 0; i < 4; i++) { const a = i * 2, b = ((i + 1) % 4) * 2, c = ((i + 2) % 4) * 2; if ((p[b] - p[a]) * (p[c + 1] - p[b + 1]) - (p[b + 1] - p[a + 1]) * (p[c] - p[b]) <= 0) return false } return true }
  tiles.forEach((t, i) => { const u = tiles[i + 1]; t.wn = (u ? u.w : w) - t.w; t.rn = (u ? u.r : roof.n) - t.r; t.bn = (u ? u.b : boxes.n) - t.b; t.mn = (u ? u.m : rims.n) - t.m; t.cn = (u ? u.c : balc.n) - t.c })
  /* ---- streets as capsules: from, to, half width, class, way along, length of the whole street ---- */
  const rp = D.roadXY.length / 2, seg = [], segRoad = [], order = [...D.roadN.keys()], first = new Uint32Array(D.roadN.length)
  { let at = 0; for (let i = 0; i < D.roadN.length; i++) { first[i] = at; at += D.roadN[i] } }
  order.sort((a, b) => (D.roadF[b] & 4) - (D.roadF[a] & 4) || D.roadK[b] - D.roadK[a]) // what lies in a tunnel is painted first
  const deck = detail > 1 && typeof makeBridges !== 'undefined' ? makeBridges(D) : null, over = (e, n, pad) => { const o = deck?.over(e, n, pad); return o && o.h > 0.3 }
  for (const i of order) {
    let e = 0, n = 0, way = 0, len = 0; if (!detail && !(D.roadK[i] < 5)) continue
    const p = []; for (let j = 0; j < D.roadN[i]; j++) { const a = first[i] + j; e += D.roadXY[a]; n += D.roadXY[rp + a]; p.push([e * U, n * U]); if (j) len += Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]) }
    if (!p.some((q) => inside(q[0], q[1]))) continue
    for (let j = 1; j < p.length; j++) { segRoad.push(i); seg.push(p[j - 1][0], p[j - 1][1], p[j][0], p[j][1], D.roadW[i] / 10, D.roadK[i] + (D.roadF[i] & 1) * 8 + (D.roadF[i] & 2) * 8 + (D.roadF[i] & 4) * 8 + (D.roadS ? D.roadS[i] * 64 + D.roadM[i] * 256 + D.roadB[i] * 512 : 256), way, len); way += Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]) }
  }
  /* ---- ground: 0 park, 1 water, 2 square; rivers go with the streets as capsules ---- */
  const gp = D.gndXY.length / 2, ground = [], flow = []
  { let at = 0; for (let i = 0; i < D.gndN.length; i++) { let e = 0, n = 0; const p = []; for (let j = 0; j < D.gndN[i]; j++, at++) { e += D.gndXY[at]; n += D.gndXY[gp + at]; p.push(e * U, n * U) } const k = D.gndK[i]; if (k > 2) { for (let j = 2; j < p.length; j += 2) flow.push(p[j - 2], p[j - 1], p[j], p[j + 1], k === 3 ? 9 : 2.6, 6, 0, 0) } else for (const v of earcut(p)) ground.push(p[v * 2], p[v * 2 + 1], k) } }
  const order2 = []; for (const want of [0, 2, 1]) for (let i = 0; i < ground.length; i += 9) if (ground[i + 2] === want) for (let j = 0; j < 9; j++) order2.push(ground[i + j])
  /* ---- parked cars: two small blocks each, beside the smaller streets, never on a road or in a house. Invented, not counted ---- */
  const G = 1.5, GW = 8800, GH = 7600, house = new Uint8Array(detail ? (GW * GH) >> 3 : 1), way2 = new Uint8Array(house.length), square = new Uint8Array(house.length), put = (m, i) => { m[i >> 3] |= 1 << (i & 7) }, has = (i) => (house[i >> 3] | way2[i >> 3]) & (1 << (i & 7)), gx = (e) => Math.floor(e / G) + GW / 2, gy = (n) => Math.floor(n / G) + GH / 2
  if (detail) for (let i = 0; i < N; i++) { const s = start[i], k = start[i + 1] - s; let n0 = 1e9, n1 = -1e9; for (let j = 0; j < k; j++) { n0 = Math.min(n0, Y[s + j]); n1 = Math.max(n1, Y[s + j]) } for (let y = gy(n0 * U); y <= gy(n1 * U); y++) { const m = (y - GH / 2 + 0.5) * G, cut = []; for (let j = 0; j < k; j++) { const a = s + j, b = s + ((j + 1) % k), p = Y[a] * U, q = Y[b] * U; if (p > m !== q > m) cut.push(X[a] * U + ((m - p) / (q - p)) * (X[b] - X[a]) * U) } cut.sort((a, b) => a - b); for (let q = 1; q < cut.length; q += 2) for (let x = gx(cut[q - 1]); x <= gx(cut[q]); x++) put(house, y * GW + x) } }
  if (detail) for (let i = 0; i < seg.length; i += 8) if (seg[i + 5] % 8 < 5) { const [a, b, c, d, hw] = [seg[i], seg[i + 1], seg[i + 2], seg[i + 3], seg[i + 4]], l = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / l, ny = (c - a) / l; for (let t = 0; t <= l; t += 1) for (let o = -hw; o <= hw; o += 1) { const x = gx(a + ((c - a) * t) / l + nx * o), y = gy(b + ((d - b) * t) / l + ny * o); if (x >= 0 && y >= 0 && x < GW && y < GH) put(way2, y * GW + x) } }
  // Walls of the landmarks, so that nobody and no tree stands in them
  if (detail && D.lmP) for (let i = 0; i < D.lmP.length; i += 12) { const q = [0, 4, 8].map((o) => [D.lmP[i + o] / 20, D.lmP[i + o + 1] / 20, D.lmP[i + o + 2] / 20]); if (Math.min(q[0][2], q[1][2], q[2][2]) > 2 || Math.abs(D.lmN[i + 2]) > 60) continue; for (let a = 0; a < 3; a++) { const p = q[a], r = q[(a + 1) % 3], l = Math.hypot(r[0] - p[0], r[1] - p[1]); for (let t = 0; t <= l; t += 1) put(house, gy(p[1] + ((r[1] - p[1]) * t) / (l || 1)) * GW + gx(p[0] + ((r[0] - p[0]) * t) / (l || 1))) } }
  const road = way2.slice()
  // Water and squares are taken too
  if (detail) for (let i = 0; i < order2.length; i += 9) { if (order2[i + 2] < 1) continue; const q = [0, 3, 6].map((o) => [order2[i + o], order2[i + o + 1]]), y0 = Math.min(...q.map((v) => v[1])), y1 = Math.max(...q.map((v) => v[1])); for (let y = gy(y0); y <= gy(y1); y++) { const m = (y - GH / 2 + 0.5) * G, cut = []; for (let a = 0; a < 3; a++) { const p = q[a], r = q[(a + 1) % 3]; if (p[1] > m !== r[1] > m) cut.push(p[0] + ((m - p[1]) / (r[1] - p[1])) * (r[0] - p[0])) } if (cut.length > 1) for (let x = gx(Math.min(...cut)); x <= gx(Math.max(...cut)); x++) { put(way2, y * GW + x); if (order2[i + 2] === 2) put(square, y * GW + x) } } }
  if (detail) for (let i = 0; i < flow.length; i += 8) { const [a, b, c, d, hw] = [flow[i], flow[i + 1], flow[i + 2], flow[i + 3], flow[i + 4] + 1.5], l = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / l, ny = (c - a) / l; for (let t = 0; t <= l; t += 1.2) for (let o = -hw; o <= hw; o += 1.2) { const x = gx(a + ((c - a) * t) / l + nx * o), y = gy(b + ((d - b) * t) / l + ny * o); if (x >= 0 && y >= 0 && x < GW && y < GH) put(way2, y * GW + x) } }
  const free = (e, n, r) => { for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]]) if (has(gy(n + b) * GW + gx(e + a))) return false; return true }, isHouse = (e, n) => { const i = gy(n) * GW + gx(e); return house[i >> 3] & (1 << (i & 7)) }
  // Water of rivers, and then the streets in three dimensions
  const river = new Uint8Array(house.length), bayMap = new Uint8Array(house.length), stroke = (map, a, b, c, d, hw) => { const l = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / l, ny = (c - a) / l; for (let t = 0; t <= l; t += 1) for (let o = -hw; o <= hw; o += 1) { const x = gx(a + ((c - a) * t) / l + nx * o), y = gy(b + ((d - b) * t) / l + ny * o); if (x >= 0 && y >= 0 && x < GW && y < GH) put(map, y * GW + x) } }
  const on = (map, e, n) => { const i = gy(n) * GW + gx(e); return map[i >> 3] & (1 << (i & 7)) }
  let street = null
  if (detail > 1 && more) {
    for (let i = 0; i < flow.length; i += 8) stroke(river, flow[i], flow[i + 1], flow[i + 2], flow[i + 3], flow[i + 4])
    street = makeStreet({ deck, D, seg, segRoad, isHouse, wet: (e, n) => on(river, e, n), dice, signs: more.signs, zebras: more.zebras })
    const k = street.kerb; for (let i = 0; i < k.length; i += 12) { const a = (k[i] + k[i + 4]) / 2, b = (k[i + 1] + k[i + 5]) / 2, c = (k[i + 2] + k[i + 6]) / 2, d = (k[i + 3] + k[i + 7]) / 2; stroke(way2, a, b, c, d, 1); if (k[i + 8] === 4) stroke(bayMap, a, b, c, d, 1.4) }
  }
  // Gardens: a low wall around many houses, where there is room. It goes into the list of its own square
  const fence = []
  for (const [e, n, a, A, B, r] of yards) { if (r > 0.72) continue; const ca = Math.cos(a), sa = Math.sin(a), P = A + 2.6 + r * 3, Q2 = B + 2.6 + r * 3, col = [0xd9cfbd, 0xc9c2b4, 0xe2dccf, 0xb9a893][Math.floor(r * 97) % 4]; for (const [x, y, w, d] of [[0, Q2, 2 * P, 0.22], [0, -Q2, 2 * P, 0.22], [P, 0, 0.22, 2 * Q2], [-P, 0, 0.22, 2 * Q2]]) { const along = w > d ? w : d, at = (t) => (w > d ? [x + t, y] : [x, y + t]); let ok = true; for (let t = -along / 2; t <= along / 2; t += 1.4) { const [p, q] = at(t); if (has(gy(n + p * sa + q * ca) * GW + gx(e + p * ca - q * sa))) { ok = false; break } } if (ok) fence.push([e + x * ca - y * sa, n + x * sa + y * ca, 0, a, w, d, 1.15, col]) } }
  // Yards between the blocks: trees, bushes and hedges where the map shows nothing. Invented
  const green = []
  const plant = () => { for (let y = -4900; y < 4900; y += 6.6) for (let x = -5600; x < 5600; x += 6.6) {
    const a = dice(x, y), b = dice(y, x + 3), e = x + (a - 0.4) * 6, n = y + (b - 0.5) * 6, far = Math.hypot(e, n); if (a > 0.74 - far / 11000 || !free(e, n, 1.9)) continue
    let close = false; for (let q = 0; q < 8 && !close; q++) { const t = q * 0.785; close = isHouse(e + Math.cos(t) * 17, n + Math.sin(t) * 17) || isHouse(e + Math.cos(t) * 9, n + Math.sin(t) * 9) } if (!close) continue
    const tall = b < 0.46; green.push([e, n, tall ? 4.6 + b * 7 : 1.5 + b * 1.3, 0.14 + 0.8 * dice(e, n)]); if (!tall && b > 0.7) for (const q of [1.6, 3.2]) if (free(e + q, n, 1)) green.push([e + q, n + a - 0.5, 1.5 + a, 0.14 + 0.7 * dice(n, e)])
  } }
  if (detail > 1) plant()
  // The Grand Park is a forest: more trees than the map has points for. Clearings stay open
  if (detail > 1) { let at = 0; for (let i = 0; i < D.gndN.length; i++) { let e = 0, n = 0, area = 0; const p = []; for (let j = 0; j < D.gndN[i]; j++, at++) { e += D.gndXY[at]; n += D.gndXY[gp + at]; p.push([e * U, n * U]) } if (D.gndK[i] !== 0) continue
    p.forEach((a, j) => { const b = p[(j + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1] }); if (Math.abs(area) < 160000) continue; const e0 = Math.max(-5600, Math.min(...p.map((q) => q[0]))), e1 = Math.min(5600, Math.max(...p.map((q) => q[0]))), n0 = Math.max(-4900, Math.min(...p.map((q) => q[1]))), n1 = Math.min(4900, Math.max(...p.map((q) => q[1]))); let put_ = 0
    for (let y = n0; y < n1; y += 9.5) { const cut = []; for (let j = 0; j < p.length; j++) { const a = p[j], b = p[(j + 1) % p.length]; if (a[1] > y !== b[1] > y) cut.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) } cut.sort((a, b) => a - b)
      for (let q = 0; q + 1 < cut.length; q += 2) for (let x = Math.max(e0, cut[q] + 3); x < cut[q + 1] - 3 && put_ < 11000; x += 9.5) { const r = dice(x, y), t = dice(y, x), X_ = x + (r - 0.5) * 7, Y_ = y + (t - 0.5) * 7, glade = Math.sin(X_ / 61) + Math.sin(Y_ / 47 + X_ / 90) + Math.sin((X_ + Y_) / 38); if (glade > 1.35 || r > 0.66 || on(river, X_, Y_) || !free(X_, Y_, 1.6)) continue; green.push([X_, Y_, 7 + t * 6, 0.06 + 0.9 * dice(X_, Y_)]); put_++ } } } }
  const CAR = [0xe8e8e4, 0xdadcdc, 0xb9bdc0, 0x8d9296, 0x3a3e44, 0x23262a, 0x7f2f2b, 0x34506f, 0x9b9a90, 0xf0efe9], spots = new Map()
  let cars = 0
  const lots = new Map(), addCar = (e, n, an, p) => { const c = Math.floor((n + 5632) / 256) * 64 + Math.floor((e + 6656) / 256); if (!lots.has(c)) lots.set(c, []); lots.get(c).push([e, n, an, p]); cars++ }
  // In a bay the cars stand one behind the other, some places are free
  if (street) street.bays.forEach(([e, n, an, l], i) => { const k = Math.floor((l - 0.6) / 5.7), ca = Math.cos(an), sa = Math.sin(an); for (let q = 0; q < k; q++) { const r = dice(i, q + 3), t = l / 2; if (r > 0.80 - Math.min(0.5, Math.hypot(e, n) / 9000)) continue; const u = (q + 0.5) * 5.7 + 0.3 + (l - 0.6 - k * 5.7) / 2 + (r - 0.4) * 0.5; addCar(e + ca * u - sa * (r - 0.4) * 0.25, n + sa * u + ca * (r - 0.4) * 0.25, an + (r * 13 % 1 > 0.5 ? Math.PI : 0) + (r * 7 % 0.05) - 0.025, CAR[Math.floor(dice(q, i) * CAR.length)]) } })
  const parkYards = () => { for (let y = -4200; y < 4200; y += 27) for (let x = -5000; x < 5000; x += 27) {
    const a = dice(x + 1, y), b = dice(y, x); if (a > 0.55 || cars > 34000) continue
    const e = x + b * 12, n = y + a * 12, an = Math.floor(b * 40) * 0.157, ca = Math.cos(an), sa = Math.sin(an), k = 3 + Math.floor(a * 9) % 4; let ok = true
    for (let q = -k * 1.35; q <= k * 1.35 && ok; q += 1.4) for (const r of [-2.8, 0, 2.8]) if (has(gy(n + q * sa + r * ca) * GW + gx(e + q * ca - r * sa))) { ok = false; break }
    let flat = false; for (let q = 0; q < 8 && !flat; q++) flat = isHouse(e + Math.cos(q * 0.785) * 15, n + Math.sin(q * 0.785) * 15); if (!ok || !flat) continue
    for (let i = 0; i < k; i++) { if (dice(i + x, y) > 0.8) continue; const q = (i - (k - 1) / 2) * 2.6, E = e + q * ca, M = n + q * sa, d = an + Math.PI / 2 + (dice(i, x) > 0.5 ? Math.PI : 0), p = CAR[Math.floor(dice(x, y + i) * CAR.length)]; addCar(E, M, d, p) }
  } }
  if (detail > 1) parkYards()
  /* ---- street lamps: they stand where the shader of the streets lays the light ---- */
  const LAMP = 0xffeec4, POLE = 0x4a4d50, glow = []; let lamps = 0
  // Long loops are functions of their own: browsers do not speed up a very large function
  const setLamps = () => { for (let i = 0; i < seg.length; i += 8) { const K = seg[i + 5] % 8, a = seg[i], b = seg[i + 1], c = seg[i + 2], d = seg[i + 3], hw = seg[i + 4], l = Math.hypot(c - a, d - b); if (K > 3 || Math.hypot(a, b) > (K > 2 ? 2600 : 4200)) continue
    const per = K < 3 ? 28 : 36, ux = (c - a) / l, uy = (d - b) / l, w0 = seg[i + 6]; for (let m = Math.ceil(w0 / per - 0.5); (m + 0.5) * per < w0 + l; m++) { const t = (m + 0.5) * per - w0, side = m % 2 ? 1 : -1; for (const g of [side, -side]) { const O = hw + 0.5 + (street ? street.shift[(i >> 3) * 2 + (g > 0 ? 0 : 1)] : 0), e = a + ux * t - uy * g * O, n = b + uy * t + ux * g * O; if (isHouse(e, n) || over(e, n, 1.4) || on(river, e, n) || (street && street.other(e, n, segRoad[i >> 3], 0.2))) continue; const an = Math.atan2(-ux * g, uy * g), q = [Math.cos(an), Math.sin(an)]; fence.push([e, n, 0, an, 0.15, 0.15, 7.4, POLE], [e + q[0] * 0.8, n + q[1] * 0.8, 7.35, an, 1.8, 0.1, 0.1, POLE], [e + q[0] * 1.55, n + q[1] * 1.55, 7.22, an, 0.75, 0.3, 0.13, LAMP]); glow.push(e + q[0] * 1.55, n + q[1] * 1.55, 7.2); lamps++; break } } } }
  if (detail > 1) setLamps()
  /* ---- the big squares: lamps, benches, green tubs and café umbrellas. Invented ---- */
  const inSquare = (e, n) => { const i = gy(n) * GW + gx(e); return square[i >> 3] & ~road[i >> 3] & (1 << (i & 7)) }, roomy = (e, n, r) => { for (let q = 0; q < 8; q++) { const x = e + Math.cos(q * 0.785) * r, y = n + Math.sin(q * 0.785) * r; if (!inSquare(x, y) || isHouse(x, y)) return false } return !isHouse(e, n) }
  const things = []
  const furnish = () => {
    for (let y = -4209; y < 4200; y += 23) for (let x = -4600; x < 4600; x += 23) { const e = x * 0.978 - y * 0.208, n = x * 0.208 + y * 0.978, a = dice(x, y), an = 0.21; if (!inSquare(e, n) || !roomy(e, n, 2.6)) continue; things.push([e, n])
      if (Math.round((x + y) / 23) % 3 === 0) { glow.push(e, n, 5.3); fence.push([e, n, 0, an, 0.16, 0.16, 5.2, POLE], [e, n, 5.2, an, 0.62, 0.62, 0.16, LAMP], [e, n, 5.36, an, 0.75, 0.75, 0.07, POLE]) }
      else if (a < 0.62) { for (const s of [-2, 2]) fence.push([e, n + s, 0.38, an + (a > 0.5 ? 1.57 : 0), 2.3, 0.55, 0.1, 0x9b6f48], [e, n + s, 0, an + (a > 0.5 ? 1.57 : 0), 1.7, 0.4, 0.38, 0x8c8a86]) }
      else if (a < 0.74) { fence.push([e, n, 0, an, 1.9, 1.9, 0.75, 0xb9b1a4], [e, n, 0.75, an, 1.6, 1.6, 0.55, 0x55753a]) } }
    // Umbrellas stand together, near walls
    let caf = 0; for (let y = -3000; y < 3000 && caf < 260; y += 9) for (let x = -3000; x < 3000 && caf < 260; x += 9) { const e = x + dice(x, y) * 3, n = y + dice(y, x) * 3; if (!inSquare(e, n) || !roomy(e, n, 4.5) || dice(Math.floor(x / 36), Math.floor(y / 36)) > 0.42) continue; let wall = false; for (let q = 0; q < 8; q++) wall ||= !!isHouse(e + Math.cos(q * 0.785) * 11, n + Math.sin(q * 0.785) * 11); if (!wall) continue
      caf++; things.push([e, n]); const col = [0xb8483a, 0xe9e2d2, 0x3f6f62, 0xd2a24a][Math.floor(dice(Math.floor(x / 36), 7) * 4)]; fence.push([e, n, 0, 0.21, 0.09, 0.09, 2.5, POLE], [e, n, 2.3, 0.21, 3, 3, 0.12, col], [e, n, 2.42, 0.21, 2, 2, 0.16, col], [e, n, 2.58, 0.21, 0.9, 0.9, 0.14, col], [e, n, 0, 0.21, 0.9, 0.9, 0.74, 0xd8d2c6]); for (const [p, q] of [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]]) fence.push([e + p, n + q, 0, 0.21, 0.45, 0.45, 0.46, 0x5a4a3c]) }
  }
  if (detail > 1) furnish()
  for (const [e, n] of things) for (const a of [-1.5, 0, 1.5]) for (const b of [-1.5, 0, 1.5]) put(house, gy(n + b) * GW + gx(e + a))
  /* ---- people: where they start, which way and how far they walk, and who they are ---- */
  const people = [], line = (e, n, a, l, ok) => { for (let t = 0; t <= l; t += 1.3) if (!ok(e + Math.cos(a) * t, n + Math.sin(a) * t)) return false; return ok(e + Math.cos(a) * l, n + Math.sin(a) * l) }
  const populate = () => {
    const clear = (x, y) => inSquare(x, y) && !isHouse(x, y)
    for (let y = -4200; y < 4200; y += 7.5) for (let x = -4600; x < 4600; x += 7.5) { const a = dice(x + 5, y), b = dice(y, x + 5), e = x + a * 7, n = y + b * 7; if (!inSquare(e, n)) continue; const g = dice(Math.floor(e / 19), Math.floor(n / 19)) * 0.7 + dice(Math.floor(e / 47), Math.floor(n / 47)) * 0.5; if (a > (0.05 + 0.5 * g * g * g) * (1 - Math.min(0.6, Math.hypot(e, n) / 6000)) * 1.5) continue; const an = b * 6.283, l = a < 0.10 ? 0 : 5 + dice(e, n) * 22; if (!line(e, n, an, l, clear)) continue; people.push([e, n, an, l, dice(n, e)]); if (a < 0.17) people.push([e - Math.sin(an) * 0.75, n + Math.cos(an) * 0.75, a < 0.10 ? an + 3.1 : an, l, a < 0.10 ? dice(e, x) : dice(n, e) + 1e-4]) }
    if (street) street.walks.forEach(([e, n, an, l, w, z], i) => { const far = Math.hypot(e, n), rate = 0.085 * Math.exp(-far / 1300) + 0.005; for (let t = 0; t < l - 3; t += 5) { const r = dice(i, t + 9); if (r > rate * 5) continue; const o = ((r * 91) % 1 - 0.5) * (w - 0.7), L = Math.min(l - t, 30); people.push([e + Math.cos(an) * t - Math.sin(an) * o, n + Math.sin(an) * t + Math.cos(an) * o, an, L, dice(t, i), z]) } })
    for (let i = 0; i < seg.length && people.length < 24000; i += 8) { const K = seg[i + 5] % 8, a = seg[i], b = seg[i + 1], c = seg[i + 2], d = seg[i + 3], hw = seg[i + 4], l = Math.hypot(c - a, d - b), far = Math.hypot(a, b); if (K !== 5 || l < 7 || far > 3600) continue
      const an = Math.atan2(d - b, c - a), rate = 0.04 * Math.exp(-far / 1300) + 0.004; for (let t = 0; t < l - 5; t += 6) { const r = dice(i + t, 9); if (r > rate * 6) continue; const o = (r * 40 % 1 - 0.5) * hw, e = a + Math.cos(an) * t - Math.sin(an) * o, n = b + Math.sin(an) * t + Math.cos(an) * o, L = Math.min(l - t, 8 + ((r * 517) % 1) * 34); if (line(e, n, an, L, (x, y) => !isHouse(x, y) && !on(road, x, y))) people.push([e, n, an, L, dice(t, i), 0]) } }
  }
  if (detail > 1) populate()
  const crowds = [], folk = new Float32Array(people.length * 6)
  { const m = new Map(); for (const p of people) { const k = Math.floor(p[0] / 200) * 1000 + Math.floor(p[1] / 200); if (!m.has(k)) m.set(k, []); m.get(k).push(p) } let at = 0; for (const l of m.values()) { const c = { f: at, fn: l.length, e0: 1e9, e1: -1e9, n0: 1e9, n1: -1e9, h: 2 }; for (const p of l) { folk.set(p, at++ * 6); c.e0 = Math.min(c.e0, p[0] - p[3]); c.e1 = Math.max(c.e1, p[0] + p[3]); c.n0 = Math.min(c.n0, p[1] - p[3]); c.n1 = Math.max(c.n1, p[1] + p[3]) } crowds.push(c) } }
  const stopSigns = []
  if (street) {
    for (const [a, b, c, d] of street.rails) { const l = Math.hypot(c - a, d - b), an = Math.atan2(d - b, c - a); if (l < 0.8) continue; const e = (a + c) / 2, n = (b + d) / 2; fence.push([e, n, 0, an, l, 0.24, 0.42, 0xb9b6ae], [e, n, 1.05, an, l, 0.09, 0.08, 0x3d5a4c], [e, n, 0.75, an, l, 0.05, 0.05, 0x3d5a4c]); for (let t = 0.4; t < l; t += 1.6) fence.push([a + ((c - a) * t) / l, b + ((d - b) * t) / l, 0.42, an, 0.07, 0.07, 0.65, 0x3d5a4c]) }
    // A bus stop: on wide pavements a shelter with glass, a bench and a roof, everywhere its sign
    for (const [e, n, a, hw, K, x, y, , id] of street.stops) { if (isHouse(e, n)) continue; stopSigns.push(e, n, a, id); const f = [Math.cos(a), Math.sin(a)], r = [f[1], -f[0]], at = (p, q) => [e - f[0] * (p + 2.6) + r[0] * q, n - f[1] * (p + 2.6) + r[1] * q]; let ok = K < 4; for (const p of [-2, 0, 2]) for (const q of [0.4, 1.5]) { const v = at(p, q); if (isHouse(...v) || street.other(...v, -1, 0)) ok = false } if (!ok) continue
      const put3 = (p, q, z, w, d, h, c) => { const v = at(p, q); fence.push([v[0], v[1], z, a, w, d, h, c]) }; put3(0, 0.75, 2.45, 4.4, 1.7, 0.12, 0x3c4246); put3(0, 1.45, 0.5, 4.1, 0.05, 1.9, 0x9fbcc6); put3(-2.05, 0.95, 0.5, 0.05, 0.95, 1.9, 0x9fbcc6); for (const p of [-2.05, 2.05]) put3(p, 1.45, 0.15, 0.09, 0.09, 2.3, 0x3c4246); put3(2.05, 0.35, 0.15, 0.09, 0.09, 2.3, 0x3c4246); put3(-0.2, 1.15, 0.55, 2.6, 0.42, 0.08, 0x9b6f48); put3(-0.2, 1.15, 0.17, 0.1, 0.3, 0.38, 0x3c4246); put3(1.85, 1.2, 0.4, 0.1, 0.95, 1.8, 0xe9e2d2); put3(2.9, 0.6, 0.17, 0.42, 0.42, 0.85, 0x3f6b4d) }
    // Litter bins, bollards and boxes for post and electricity along the pavements of the centre
    street.walks.forEach(([e, n, an, l, w, z], i) => { const far = Math.hypot(e, n); if (far > 3000 || l < 14 || z < 0.1 || w < 1.9) return; const r = dice(i, 41), ca = Math.cos(an), sa = Math.sin(an), P = (t, o) => [e + ca * t - sa * o, n + sa * t + ca * o]; const v = P(l * (0.3 + 0.4 * r), 0); let side = 0; for (const s of [1, -1]) { const q = P(l * 0.5, s * (w / 2 + 0.6)); if (on(road, ...q) || on(bayMap, ...q)) side = s }; if (!side) return
      if (r < 0.34) { const q = P(l * (0.3 + r), side * (w / 2 - 0.4)); fence.push([q[0], q[1], z, an, 0.4, 0.4, 0.85, 0x3f6b4d], [q[0], q[1], z + 0.85, an, 0.46, 0.46, 0.08, 0x2f3335]) } else if (r < 0.46) { const q = P(l * 0.5, -side * (w / 2 - 0.3)); fence.push([q[0], q[1], z, an, 1.1, 0.4, 1.25, 0x8d9693]) } else if (r > 0.82) for (let t = 1.2; t < l - 1; t += 2.1) { const q = P(t, side * (w / 2 - 0.25)); fence.push([q[0], q[1], z, an, 0.13, 0.13, 0.75, 0x4a4d50], [q[0], q[1], z + 0.62, an, 0.15, 0.15, 0.08, 0xe8e4d8]) } })
  }
  for (const f of fence) { const c = Math.floor((f[1] + 5632) / 512) * 32 + Math.floor((f[0] + 6656) / 512); if (!spots.has(c)) spots.set(c, []); spots.get(c).push(f) }
  const pavers = []
  let kerbs = new Float32Array(0)
  if (street) { const m = new Map(), k = street.kerb; for (let i = 0; i < k.length; i += 12) { const c = Math.floor((k[i + 1] + 5632) / 256) * 64 + Math.floor((k[i] + 6656) / 256); if (!m.has(c)) m.set(c, []); m.get(c).push(i) } kerbs = new Float32Array(k.length); let at = 0; for (const l of m.values()) { const c = { k: at, kn: l.length, e0: 1e9, e1: -1e9, n0: 1e9, n1: -1e9, h: 1 }; for (const i of l) { for (let q = 0; q < 12; q++) kerbs[at * 12 + q] = k[i + q]; at++; c.e0 = Math.min(c.e0, k[i], k[i + 2]); c.e1 = Math.max(c.e1, k[i], k[i + 2]); c.n0 = Math.min(c.n0, k[i + 1], k[i + 3]); c.n1 = Math.max(c.n1, k[i + 1], k[i + 3]) } pavers.push(c) } }
  // Parked cars twice: as three blocks for the distance and the shadows, and as a list for the car model close by
  const lotCars = new Float32Array(cars * 12), lotBoxes = new Float32Array(cars * 24), lotTiles = []
  { let at = 0; for (const l of lots.values()) { const c = { c: at, cn: l.length, b: at * 3, bn: l.length * 3, e0: 1e9, e1: -1e9, n0: 1e9, n1: -1e9, h: 2 }; for (const [e, n, an, p] of l) { const x = Math.cos(an) * 0.2, y = Math.sin(an) * 0.2; lotCars.set([e, n, 0, an, (p >> 16) / 255, ((p >> 8) & 255) / 255, (p & 255) / 255, 1, 0, 0, 4.4, 2], at * 12); lotBoxes.set([e, n, 0.22, an, 4.1, 1.72, 0.72, p, e - x, n - y, 0.94, an, 2.2, 1.5, 0.5, 0x2c343b, e - x, n - y, 1.42, an, 1.8, 1.42, 0.06, p], at * 24); at++; c.e0 = Math.min(c.e0, e - 3); c.e1 = Math.max(c.e1, e + 3); c.n0 = Math.min(c.n0, n - 3); c.n1 = Math.max(c.n1, n + 3) } lotTiles.push(c) } }
  const parks = [], parked = new Float32Array([...spots.values()].reduce((a, l) => a + l.length, 0) * 8)
  { let at = 0; for (const list of spots.values()) { const c = { b: at, bn: list.length, e0: 1e9, e1: -1e9, n0: 1e9, n1: -1e9, h: 2 }; for (const v of list) { parked.set(v, at++ * 8); c.e0 = Math.min(c.e0, v[0]); c.e1 = Math.max(c.e1, v[0]); c.n0 = Math.min(c.n0, v[1]); c.n1 = Math.max(c.n1, v[1]) } parks.push(c) } }
  /* ---- trees by square, in mixed order, so that far squares can draw only some of them ---- */
  const tn = D.treeS.length, cells = new Map()
  { let e = 0, n = 0; for (let i = 0; i < tn; i++) { e = ((e + D.treeXY[i]) << 16) >> 16; n = ((n + D.treeXY[tn + i]) << 16) >> 16; if (!inside(e * U, n * U) || (!detail && i % 3 === 0) || (street && (on(river, e * U, n * U) || on(bayMap, e * U, n * U) || on(road, e * U, n * U)))) continue; const k = Math.floor((n * U + 5632) / 512) * 32 + Math.floor((e * U + 6656) / 512); if (!cells.has(k)) cells.set(k, []); cells.get(k).push([e * U, n * U, D.treeS[i] / 10, dice(i, 9)]) }
    for (const [e, n, h, q] of green) { const k = Math.floor((n + 5632) / 512) * 32 + Math.floor((e + 6656) / 512); if (!cells.has(k)) cells.set(k, []); cells.get(k).push([e, n, h, dice(e, n * 3), q]) } }
  const trees = new Float32Array((tn + green.length) * 4), woods = []
  // Which tree? Stone pines line the great boulevard and grow in the park by the lake, elsewhere it is a mixture
  const kindOf = (v) => { const k = v[4] ?? dice(v[0], v[1]), t = clamp01(((v[0] - 30) * 270 + (v[1] + 60) * -1070) / 1217800), d = Math.hypot(30 + 270 * t - v[0], -60 - 1070 * t - v[1]), r = dice(v[1], v[0]); return d < 36 && r < 0.62 || v[1] < -1230 && v[1] > -2700 && Math.abs(v[0] - 250) < 1100 && r < 0.42 ? 0.10 + 0.139 * k : k }, clamp01 = (x) => Math.max(0, Math.min(1, x))
  { let at = 0; for (const list of cells.values()) { list.sort((a, b) => a[3] - b[3]); const c = { t: at, tn: list.length, e0: 1e9, e1: -1e9, n0: 1e9, n1: -1e9, h: 12 }; for (const v of list) { trees.set([v[0], v[1], v[2], kindOf(v)], at++ * 4); c.e0 = Math.min(c.e0, v[0]); c.e1 = Math.max(c.e1, v[0]); c.n0 = Math.min(c.n0, v[1]); c.n1 = Math.max(c.n1, v[1]) } woods.push(c) } }
  // The flat picture of a street ends where its flyover begins
  let paint = seg
  if (deck) { paint = []; for (let i = 0; i < seg.length; i += 8) { const r = segRoad[i >> 3]; if (!deck.has(r)) { for (let j = 0; j < 8; j++) paint.push(seg[i + j]); continue } const l = Math.hypot(seg[i + 2] - seg[i], seg[i + 3] - seg[i + 1]), m = Math.max(1, Math.round(l / 4)), at = (t) => [seg[i] + (seg[i + 2] - seg[i]) * t, seg[i + 1] + (seg[i + 3] - seg[i + 1]) * t]; let from = -1; for (let q = 0; q <= m; q++) { const low = q < m && deck.height(r, seg[i + 6] + ((q + 0.5) / m) * l) < 0.12; if (low && from < 0) from = q; if (!low && from >= 0) { paint.push(...at(from / m), ...at(q / m), seg[i + 4], seg[i + 5], seg[i + 6] + (from / m) * l, seg[i + 7]); from = -1 } } } }
  // Large areas in pieces, so that they can follow the land
  const fine = (list) => { const o = [], L2 = 70 * 70, cut = (a, b, c, k, z) => { const d = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2, m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], A = d(a, b) > L2, B = d(b, c) > L2, X = d(c, a) > L2; if (z > 7 || !(A || B || X)) { o.push(a[0], a[1], k, b[0], b[1], k, c[0], c[1], k); return } const ab = m(a, b), bc = m(b, c), ca = m(c, a); z++
    if (A && B && X) { cut(a, ab, ca, k, z); cut(ab, b, bc, k, z); cut(ca, bc, c, k, z); cut(ab, bc, ca, k, z) } else if (A && B) { cut(ab, b, bc, k, z); cut(a, ab, bc, k, z); cut(a, bc, c, k, z) } else if (B && X) { cut(ca, bc, c, k, z); cut(a, b, bc, k, z); cut(a, bc, ca, k, z) } else if (A && X) { cut(a, ab, ca, k, z); cut(ab, b, c, k, z); cut(ab, c, ca, k, z) } else if (A) { cut(a, ab, c, k, z); cut(ab, b, c, k, z) } else if (B) { cut(a, b, bc, k, z); cut(a, bc, c, k, z) } else { cut(a, b, ca, k, z); cut(ca, b, c, k, z) } }
    for (let i = 0; i < list.length; i += 9) cut([list[i], list[i + 1]], [list[i + 3], list[i + 4]], [list[i + 6], list[i + 7]], list[i + 2], 0); return o }
  return { corners: street?.corners || null, deck: deck ? deck.mesh : null, decks: deck ? { list: deck.list, dark: deck.dark } : null, walls: detail ? walls.buffer : walls.buffer.slice(0, w * 16), wallN: w, roof: roof.done(), roofN: roof.n, tiles, boxes: boxes.done(), seg: Float32Array.from(paint), flow: Float32Array.from(flow), ground: Float32Array.from(fine(order2)), trees, woods, rims: rims.done(), balc: balc.done(), parked, parks, folk, crowds, lamps, glow: Float32Array.from(glow), kerbs, pavers, lotCars, lotBoxes, lotTiles, plates: street ? street.plates : null, marks: street ? street.marks : null, stopSigns: Float32Array.from(stopSigns), cars, X, Y, start }
}
if (typeof module !== 'undefined') module.exports = buildTown
