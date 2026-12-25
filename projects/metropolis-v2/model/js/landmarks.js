// The buildings everybody in Tirana knows, modelled by hand in place of their plain outlines.
// Positions and outlines come from OpenStreetMap. Shapes and colours are simplified, from general knowledge of the buildings
;(function (M) {
  'use strict'
  const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2)
  const C = { white: lin('#e8e3d8'), stone: lin('#d9cbb0'), warm: lin('#e3d6bd'), brick: lin('#a5735c'), ochre: lin('#cdb083'), red: lin('#b3574a'), bronze: lin('#2f3b35'), lead: lin('#7d868a'), pale: lin('#cfd6d3'), dark: lin('#33383b'), grey: lin('#a7a6a1'), gold: lin('#c9a042'), clay: lin('#a85c40'), black: lin('#1c1d1f') }
  const NAMES = { museum: 'Muzeu Historik Kombëtar', palace: 'Pallati i Kulturës', pyramid: 'Piramida e Tiranës', eyes: 'Eyes of Tirana', downtown: 'Downtown One', marriott: 'Marriott Tirana', forest: 'Tirana Vertical Forest', clock: 'Kulla e Sahatit', mosque: "Xhamia e Et'hem Beut", namazgah: 'Xhamia e Namazgjasë', hotel: 'Tirana International Hotel & Conference Centre', cathedral: 'Katedralja Ngjallja e Krishtit', plaza: 'The Plaza' }
  const STADIUM = 13703, SQUARE = [-79, -89, -52, -144, 100, -116, 49, -19, 9, 1, -39, -27, -91, -62]
  let at = {}
  const paint = {}, clay = new Set()
  const middle = (p) => { let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1] } return [(2 * x) / p.length, (2 * z) / p.length] }
  // A frame along a building: a to the right, b outwards
  const frame = (ox, oz, dx, dz) => { const l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l; return { a: Math.atan2(uz, ux), p: (a, b) => [ox + ux * a - uz * b, oz + uz * a + ux * b], poly: (l) => l.flatMap(([a, b]) => [ox + ux * a - uz * b, oz + uz * a + ux * b]) } }
  const rect = (a0, b0, a1, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]

  function museum(k, p, MAT) {
    // The front looks south to the square: from its west corner to its east corner
    const f = frame(-178.1, -174.4, 84.2, -17.9), W = 88, D = 64
    const wing = (a0, b0, a1, b1, h) => k.block(f.poly(rect(a0, b0, a1, b1)), 0, h, MAT.PLAIN, C.white, MAT.FLAT, C.stone)
    wing(-2, -D, 18, 0, 13); wing(70, -D, 87, 0, 13); wing(18, -D, 70, -44, 13); wing(18, -20, 70, -2, 13)
    k.flat(f.poly(rect(18, -44, 70, -20)), 0.12, MAT.PLAZA, C.grey)
    k.block(f.poly(rect(28, -40, 60, -25)), 0, 5, MAT.GLASS, lin('#8fa6a8'), MAT.SOLAR, C.grey)
    // Tall narrow windows
    for (let i = 0; i < 88; i += 4.4) if (i < 22 || i > 66) k.box(...at3(f.p(i, 0.05), 3), f.a, 1.1, 8, 0.25, MAT.GLASS, C.dark)
    for (const [a, w] of [[-2.05, 1], [87.05, 1]]) for (let b = -4; b > -62; b -= 4.6) k.box(...at3(f.p(a, b), 3), f.a, 0.25, 8, 1.1, MAT.GLASS, C.dark)
    // Front block with the mosaic over an open porch
    const w0 = 25.5, w1 = 63.5
    k.block(f.poly(rect(w0, -12, w1, 3)), 7.2, 16.2, MAT.PLAIN, C.white, MAT.FLAT, C.stone)
    k.block(f.poly(rect(w0 + 1, -12, w1 - 1, -5)), 0, 7.2, MAT.GLASS, lin('#5a6668'), MAT.FLAT, C.stone)
    const [x0, z0] = f.p(w0 + 0.6, 3.12), [x1, z1] = f.p(w1 - 0.6, 3.12)
    k.quad([x0, 7.7, z0], [x1, 7.7, z1], [x1, 15.8, z1], [x0, 15.8, z0], [[0, 0], [37, 0], [37, 8.1], [0, 8.1]], MAT.MOSAIC, C.ochre)
    for (let i = 0; i <= 6; i++) k.box(...at3(f.p(w0 + 1 + i * 6, 2), 0), f.a, 1.1, 7.2, 1.1, MAT.PLAIN, C.white)
    k.box(...at3(f.p(44.5, 5), 0), f.a, 40, 0.5, 12, MAT.PLAIN, C.stone)
    for (let i = 0; i < 9; i++) k.box(...at3(f.p(30 + i * 3.6, -5), 16.2), f.a, 1.8, 0.5, 5, MAT.GLASS, C.dark)
  }
  const at3 = ([x, z], y) => [x, y, z]
  function palace(k, p, MAT) {
    k.block(p, 0, 11.5, MAT.WALL, C.white, MAT.FLAT, lin('#cbbda6'), 208)
    // The colonnade faces west to the square
    const f = frame(16.2, -183.7, 20, 93.2), L = 95
    k.block(f.poly(rect(-1, 0, L + 1, 7.5)), 11.5, 14.6, MAT.PLAIN, C.white, MAT.FLAT, C.stone)
    k.block(f.poly(rect(-1, 6.4, 1.2, 7.5)), 0, 11.5, MAT.PLAIN, C.white); k.block(f.poly(rect(L - 1.2, 6.4, L + 1, 7.5)), 0, 11.5, MAT.PLAIN, C.white)
    for (let i = 1; i < 24; i++) k.box(...at3(f.p((i * L) / 24, 6.9), 0), f.a, 0.95, 11.5, 1.1, MAT.PLAIN, C.white)
    k.box(...at3(f.p(L / 2, 5), 0), f.a, L + 6, 0.6, 9, MAT.PLAIN, C.stone)
    // Hall and stage tower of the opera
    const g = frame(70, -172, 93, -20), [mx, mz] = [74, -178]
    k.box(mx - 14, 11.5, mz + 2, g.a, 26, 5.5, 26, MAT.PLAIN, C.warm)
    k.dome(mx - 14, 17, mz + 2, g.a, 25, 2.4, 25, MAT.LEAD, lin('#c2a878'))
    k.box(mx + 13, 11.5, mz - 4, g.a, 24, 13, 26, MAT.PLAIN, C.white)
    for (let i = 0; i < 7; i++) k.box(mx + 4 + i * 3, 24.5, mz - 6, g.a, 1.6, 1.1, 2, MAT.METAL, C.grey)
  }
  function minaret(k, x, z, h, r, MAT, col = C.stone) {
    k.box(x, 0, z, 0.2, r * 2.7, h * 0.22, r * 2.7, MAT.STONE, col)
    k.cyl(x, h * 0.22, z, 0, r * 2, h * 0.56, r * 2, MAT.PLAIN, col)
    k.cyl(x, h * 0.70, z, 0, r * 3.3, h * 0.025, r * 3.3, MAT.PLAIN, C.white); k.cyl(x, h * 0.725, z, 0, r * 3.3, 1, r * 3.3, MAT.PLAIN, col)
    k.cyl(x, h * 0.74, z, 0, r * 1.6, h * 0.12, r * 1.6, MAT.PLAIN, col)
    k.cyl(x, h * 0.86, z, 0, r * 2.1, h * 0.14, r * 2.1, MAT.LEAD, C.lead, -0.97)
  }
  function mosque(k, p, MAT) {
    const [x, z] = [46, -35.6], a = -0.1
    k.box(x + 1.5, 0, z, a, 17, 6, 21, MAT.PLAIN, C.warm); k.box(x + 1.5, 6, z, a, 18.4, 0.35, 22.4, MAT.PLAIN, C.clay)
    k.box(x + 2.5, 6, z, a, 13, 3, 13, MAT.PLAIN, C.warm)
    k.cyl(x + 2.5, 9, z, 0, 12, 1.6, 12, MAT.PLAIN, C.warm); k.dome(x + 2.5, 10.4, z, 0, 12.6, 5.2, 12.6, MAT.LEAD, C.lead); k.cyl(x + 2.5, 15.4, z, 0, 0.35, 2.4, 0.35, MAT.METAL, C.gold)
    for (let i = 0; i < 6; i++) { k.cyl(x - 9, 0, z - 9 + i * 3.6, 0, 0.7, 5, 0.7, MAT.PLAIN, C.white); if (i < 5) k.dome(x - 7.6, 6.3, z - 7.2 + i * 3.6, 0, 3.4, 1.3, 3.4, MAT.LEAD, C.lead) }
    minaret(k, x - 5.5, z + 12.4, 37, 1.15, MAT)
  }
  function clock(k, p, MAT) {
    const [x, z] = middle(p), a = -0.1
    k.box(x, 0, z, a, 5.8, 3, 5.8, MAT.STONE, C.stone); k.box(x, 3, z, a, 5, 21, 5, MAT.STONE, C.warm)
    k.box(x, 24, z, a, 6, 0.5, 6, MAT.PLAIN, C.white); k.box(x, 24.5, z, a, 5, 6, 5, MAT.PLAIN, C.warm)
    for (let q = 0; q < 4; q++) { const t = a + (q * Math.PI) / 2, c = Math.cos(t), s = Math.sin(t); k.box(x + c * 2.55, 25.8, z + s * 2.55, t, 0.16, 3, 3, MAT.CLOCK, C.white); k.box(x + c * 2.66, 27.2, z + s * 2.66, t, 0.1, 1.3, 0.22, MAT.PLAIN, C.black); k.box(x + c * 2.66 - s * 0.45, 27.1, z + s * 2.66 + c * 0.45, t, 0.1, 0.22, 1, MAT.PLAIN, C.black); k.box(x + c * 2.55, 8, z + s * 2.55, t, 0.12, 2, 0.9, MAT.PLAIN, C.black); k.box(x + c * 2.55, 16, z + s * 2.55, t, 0.12, 2, 0.9, MAT.PLAIN, C.black) }
    k.box(x, 30.5, z, a, 6.2, 0.4, 6.2, MAT.PLAIN, C.stone)
    const f = frame(x, z, Math.cos(a), Math.sin(a)), t = [x, 35.4, z], q = rect(-3.2, -3.2, 3.2, 3.2).map(([m, n]) => at3(f.p(m, n), 30.9))
    for (let i = 0; i < 4; i++) k.quad(q[(i + 1) % 4], q[i], t, t, [[0, 0], [6.4, 0], [3.2, 5], [3.2, 5]], MAT.TILES, C.clay)
  }
  function rider(k, MAT) {
    const a = 0.5, c = Math.cos(a), s = Math.sin(a), P = (u, y, v = 0) => [u * c - v * s, y, u * s + v * c], b = C.bronze
    k.box(0, 0, 0, a, 11, 0.8, 7, MAT.PLAIN, C.grey); k.box(0, 0.8, 0, a, 8.4, 1.2, 4.8, MAT.PLAIN, C.stone); k.box(0, 2, 0, a, 6.6, 3, 3.2, MAT.STONE, C.stone)
    const part = (u, y, l, h, w, tilt = 0, v = 0) => k.dome(...P(u, y, v), a + tilt * 0, l, h, w, MAT.METAL, b)
    part(0, 7.1, 4.6, 1.1, 1.7); k.box(...P(0, 6.4), a, 3.6, 0.9, 1.2, MAT.METAL, b)
    for (const [u, v] of [[-1.5, 0.4], [-1.4, -0.4], [1.4, 0.4], [1.7, -0.4]]) k.cyl(...P(u, 5, v), 0, 0.4, 2, 0.4, MAT.METAL, b)
    k.box(...P(2.2, 7.4), a, 0.9, 1.9, 0.7, MAT.METAL, b); k.box(...P(2.8, 8.8), a, 1.6, 0.7, 0.6, MAT.METAL, b); k.box(...P(-2.4, 5.9), a, 0.4, 1.7, 0.3, MAT.METAL, b)
    k.cyl(...P(0.1, 7.7), 0, 1.1, 1.9, 1, MAT.METAL, b); k.dome(...P(0.1, 9.7), 0, 0.75, 0.8, 0.75, MAT.METAL, b); k.box(...P(0.8, 8.7, 0.7), a, 1.5, 0.25, 0.25, MAT.METAL, b); k.box(...P(-0.5, 7.2), a, 0.7, 2, 1.4, MAT.METAL, b)
  }
  function pyramid(k, p, MAT) {
    const x = 230, z = 487, N = 14, top = 21, R = 41
    k.cyl(x, 0, z, 0, R * 2.15, 0.7, R * 2.15, MAT.PLAIN, C.stone)
    for (let i = 0; i < N; i++) {
      const a0 = ((i - 0.31) * 2 * Math.PI) / N + 0.2, a1 = ((i + 0.31) * 2 * Math.PI) / N + 0.2, a2 = ((i + 0.69) * 2 * Math.PI) / N + 0.2, P = (r, y, a) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r]
      // White stepped beams with glass between them
      const S = 30
      for (let j = 0; j < S; j++) { const r0 = R * (1 - j / S) + 4 * (j / S), r1 = R * (1 - (j + 1) / S) + (4 * (j + 1)) / S, y0 = 0.7 + (top * j) / S, y1 = 0.7 + (top * (j + 1)) / S; k.quad(P(r0, y0, a1), P(r0, y0, a0), P(r0, y1, a0), P(r0, y1, a1), [[0, 0], [0, 0], [0, 0], [0, 0]], MAT.PLAIN, C.white); k.quad(P(r0, y1, a1), P(r0, y1, a0), P(r1, y1, a0), P(r1, y1, a1), [[0, 0], [0, 0], [0, 0], [0, 0]], MAT.PLAIN, C.white) }
      for (const [s, a] of [[1, a1], [-1, a0]]) { const q = [P(R, 0, a), P(4, 0, a), P(4, top + 0.7, a), P(R, 0.8, a)]; if (s < 0) q.reverse(); k.quad(...q, [[0, 0], [0, 0], [0, 0], [0, 0]], MAT.PLAIN, C.white) }
      k.quad(P(R * 0.88, 0.7, a2), P(R * 0.88, 0.7, a1), P(4, top - 1.2, a1), P(4, top - 1.2, a2), [[0, 0], [9, 0], [9, 36], [0, 36]], MAT.GLASS, lin('#4d5f66'))
    }
    k.cyl(x, top - 1, z, 0, 9.4, 1.8, 9.4, MAT.PLAIN, C.white); k.cyl(x, top + 0.8, z, 0, 5, 1.6, 5, MAT.GLASS, lin('#51646a'))
    // The coloured boxes in and around it
    const col = ['#b8483a', '#cfa23c', '#4a7fa3', '#5d8f6c', '#c97b45', '#e6e0d3', '#7f6a8c'].map(lin)
    for (let i = 0; i < 19; i++) { const a = i * 2.4 + 0.3, r = i % 3 === 0 ? 27 + (i % 5) : 46 + (i % 4) * 3, y = i % 3 === 0 ? 0.7 + (top * (R - r)) / (R - 4) - 1.2 : 0, w = 4.4 + (i % 3) * 1.3; k.box(x + Math.cos(a) * r, y, z + Math.sin(a) * r, a + i, w, 3.3 + (i % 2) * 1.6, w * 0.8, MAT.PLAIN, col[i % 7]); k.box(x + Math.cos(a) * r, y + 0.7, z + Math.sin(a) * r, a + i, w * 0.72, 1.9, w * 0.83, MAT.GLASS, C.dark) }
  }
  function stadium(k, p, MAT) {
    // The pitch follows the long axis of the ground
    const cx = 433, cz = 1010, f = frame(cx, cz, 0.197, 0.98), n = 72, ring = []
    const hit = (a) => { let best = 0; const dx = Math.cos(a), dz = Math.sin(a); for (let i = 0; i < p.length; i += 2) { const l = (i + 2) % p.length, ax = p[i] - cx, az = p[i + 1] - cz, ex = p[l] - p[i], ez = p[l + 1] - p[i + 1], d = dx * ez - dz * ex; if (Math.abs(d) < 1e-6) continue; const t = (ax * ez - az * ex) / d, s = (ax * dz - az * dx) / d; if (s >= 0 && s <= 1 && t > best) best = t } return best }
    const inner = (a) => { const r = a - f.a, c = Math.abs(Math.cos(r)) / 58, s = Math.abs(Math.sin(r)) / 40; return 1 / Math.pow(c ** 5 + s ** 5, 0.2) }
    for (let i = 0; i <= n; i++) { const a = (i * 2 * Math.PI) / n; ring.push([a, inner(a), Math.min(Math.max(hit(a), inner(a) + 14), inner(a) + 34)]) }
    const [x0, z0] = f.p(-60, 42)
    k.quad(at3(f.p(-60, 42), 0.3), at3(f.p(60, 42), 0.3), at3(f.p(60, -42), 0.3), at3(f.p(-60, -42), 0.3), [[-60, 42], [60, 42], [60, -42], [-60, -42]], MAT.PITCH, C.white)
    let run = 0
    for (let i = 0; i < n; i++) {
      const [a, r, o] = ring[i], [b, s, q] = ring[i + 1], P = (t, m, y) => [cx + Math.cos(t) * m, y, cz + Math.sin(t) * m], seg = o * (b - a), col = i % 9 < 5 ? lin('#a3161c') : i % 9 < 7 ? lin('#26272a') : lin('#8e1217')
      const lo = (r + o) / 2, lq = (s + q) / 2, u0 = run, u1 = run + seg
      k.quad(P(a, lo - 1, 8), P(b, lq - 1, 8), P(b, s, 1), P(a, r, 1), [[u0, 14], [u1, 14], [u1, 0], [u0, 0]], MAT.SEATS, col); k.quad(P(a, lo - 1, 10), P(b, lq - 1, 10), P(b, lq - 1, 8), P(a, lo - 1, 8), [[0, 0], [0, 0], [0, 0], [0, 0]], MAT.PLAIN, C.grey)
      k.quad(P(a, o - 1, 21), P(b, q - 1, 21), P(b, lq - 1, 10), P(a, lo - 1, 10), [[u0, 18], [u1, 18], [u1, 0], [u0, 0]], MAT.SEATS, col)
      k.quad(P(b, q, 0), P(a, o, 0), P(a, o, 25), P(b, q, 25), [[u1, 0], [u0, 0], [u0, 25], [u1, 25]], MAT.ARENA, C.red, [7, seg, 25]); k.quad(P(a, o - 0.8, 0), P(b, q - 0.8, 0), P(b, q - 0.8, 25), P(a, o - 0.8, 25), [[0, 0], [0, 0], [0, 0], [0, 0]], MAT.PLAIN, C.dark)
      const ra = o - (o - r) * 0.62, rb = q - (q - s) * 0.62
      k.quad(P(a, o + 0.4, 25), P(b, q + 0.4, 25), P(b, rb, 27), P(a, ra, 27), [[0, 0], [0, 0], [0, 0], [0, 0]], MAT.PLAIN, i % 2 ? C.white : C.pale)
      run += seg
    }
  }
  function towers(k, MAT, c, name, p) {
    const [x, z] = middle(p)
    if (name === 'eyes') { // shifted boxes
      const f = frame(-257, -109, 1, 0.01), s = [[0, 0, 24, 26, 0, 30], [2, 1, 27, 27, 30, 26], [-2, -1, 24, 28, 56, 24], [2, 2, 27, 26, 80, 28], [0, -1, 23, 25, 108, 24]]
      k.block(p, 0, 9, MAT.GLASS, lin('#77898f'), MAT.FLAT, C.grey)
      s.forEach(([a, b, w, d, y, h], i) => { k.block(f.poly(rect(a - w / 2, b - d / 2, a + w / 2, b + d / 2)), y + (i ? 1.4 : 0), y + h, MAT.PIXELS, i % 2 ? lin('#e9e7e1') : lin('#c9c6bf'), MAT.FLAT, C.grey, 40 + i); if (i) k.block(f.poly(rect(a - w / 2 + 2, b - d / 2 + 2, a + w / 2 - 2, b + d / 2 - 2)), y, y + 1.4, MAT.GLASS, C.dark) })
      k.box(x, 132, z + 4, 0, 12, 4, 10, MAT.PLAIN, C.grey)
    }
    if (name === 'downtown') { // a relief of boxes that step out of the wall
      k.block(p, 0, 140, MAT.PIXELS, lin('#e4dfd4'), MAT.FLAT, C.grey, 61)
      const f = frame(397.1, 389.8, 58.5, -13.7), mx = middle(p)
      for (let q = 0; q < 4; q++) { const l = (q * 2 + 2) % 8, ax = p[q * 2], az = p[q * 2 + 1], L = Math.hypot(p[l] - ax, p[l + 1] - az), g = frame(ax, az, p[l] - ax, p[l + 1] - az), out = (mx[0] - g.p(L / 2, 1)[0]) ** 2 + (mx[1] - g.p(L / 2, 1)[1]) ** 2 > (mx[0] - g.p(L / 2, -1)[0]) ** 2 + (mx[1] - g.p(L / 2, -1)[1]) ** 2 ? 1 : -1
        for (let j = 5; j < 40; j++) for (let i = 0; i < Math.floor(L / 3.2); i++) { const v = (j - 5) / 35, m = L / 6.4 + Math.sin(v * 7) * 1.1, half = (0.9 + 1.5 * Math.sin(v * Math.PI)) * 1.05; if (Math.abs(i - m) > half) continue; const e = 0.8 + 1.7 * M.dice(i + q * 9, j, 5); k.box(...at3(g.p(i * 3.2 + 1.9, (out * e) / 2), 3.3 * j + 1), g.a, 3.1, 3.1, e, MAT.PIXELS, lin(['#d9d2c3', '#c8bfae', '#efeae0'][(i + j) % 3])) } }
      k.box(x, 140, z, f.a, 12, 4, 12, MAT.PLAIN, C.white)
    }
    if (name === 'marriott') { k.block(p, 0, 112, MAT.ARENA, C.red, MAT.FLAT, C.grey, 7); k.box(x - 1, 112, z, 0.2, 9, 4, 9, MAT.PLAIN, C.dark) }
    if (name === 'plaza') {
      k.block(p, 0, 8, MAT.GLASS, lin('#6f7d80'), MAT.FLAT, C.grey)
      const f = frame(x, z, 30.7, -6)
      for (let j = 0; j < 23; j++) { const w = 21 + 5 * Math.sin((j / 23) * 3.0), d = 20 + 4 * Math.sin((j / 23) * 3.0 + 0.4); k.box(x, 8 + j * 3.3, z, f.a, w, 2.5, d, MAT.GLASS, lin('#6b7a80')); k.box(x, 10.5 + j * 3.3, z, f.a, w + 0.6, 0.8, d + 0.6, MAT.PLAIN, lin('#8f8d88')) }
      k.box(x, 83.9, z, f.a, 12, 3, 10, MAT.PLAIN, C.grey)
    }
    if (name === 'forest') {
      k.block(p, 0, 75, MAT.PIXELS, lin('#d9d6cd'), MAT.FLAT, C.grey, 77)
      for (let q = 0; q < p.length; q += 2) { const l = (q + 2) % p.length, dx = p[l] - p[q], dz = p[l + 1] - p[q + 1], L = Math.hypot(dx, dz), a = Math.atan2(-dz, -dx); for (let j = 1; j < 22; j++) for (let i = 0; i < Math.floor(L / 5); i++) { if (M.dice(i + q * 7, j, 3) < 0.4) continue; let t = ((i + 0.5) * 5) / L; const s = [p[q] + dx * t, p[q + 1] + dz * t], o = Math.hypot(s[0] - dz / L - x, s[1] + dx / L - z) > Math.hypot(s[0] + dz / L - x, s[1] - dx / L - z) ? 1 : -1, nx = (-dz / L) * o, nz = (dx / L) * o; k.box(s[0] + nx, j * 3.3, s[1] + nz, a, 4.4, 0.9, 2, MAT.PLAIN, C.white); k.tree(s[0] + nx * 1.3, s[1] + nz * 1.3, 3.4 + M.dice(i, j, q) * 1.6, 25 + ((i + j) % 4), [0.07, 0.13, 0.03], j * 3.3 + 0.8) } }
      for (let i = 0; i < 12; i++) k.tree(x + ((i % 4) - 1.5) * 7, z + (Math.floor(i / 4) - 1) * 6, 5, 1 + i % 9, [0.08, 0.14, 0.03], 75)
    }
    if (name === 'hotel') {
      k.block(p, 0, 9, MAT.SHOP, C.white, MAT.FLAT, C.stone, 120)
      const f = frame(x + 2, z - 3, 0.978, -0.208), slab = f.poly(rect(-14, -9, 14, 9))
      k.walls(slab, 9, 56, MAT.PLAIN, C.white); for (let j = 0; j < 14; j++) k.box(...at3(f.p(0, 0), 10.2 + j * 3.3), f.a, 27.2, 1.7, 18.5, MAT.GLASS, C.dark)
      for (const a of [-14, 14]) k.box(...at3(f.p(a, 0), 9), f.a, 0.9, 47, 18.9, MAT.PLAIN, C.white); k.flat(slab, 56, MAT.FLAT, C.grey); k.box(...at3(f.p(3, 0), 56), f.a, 12, 4.5, 9, MAT.PLAIN, C.white)
    }
  }
  function namazgah(k, p, MAT) {
    const x = 462, z = 200, a = 0.78, f = frame(x, z, Math.cos(a), Math.sin(a))
    k.block(p, 0, 2.4, MAT.STONE, C.stone, MAT.PLAZA, C.white)
    const B = (s, y, h, m = MAT.PLAIN, col = C.white) => k.box(x, y, z, a, s, h, s, m, col)
    B(50, 2.4, 11, MAT.STONE, C.warm); B(40, 13.4, 5, MAT.STONE, C.warm); k.cyl(x, 18.4, z, 0, 29, 4.6, 29, MAT.PLAIN, C.warm); k.dome(x, 23, z, 0, 29.6, 12.8, 29.6, MAT.LEAD, C.lead); k.cyl(x, 35.6, z, 0, 0.6, 4, 0.6, MAT.METAL, C.gold)
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const [m, n] = f.p(u * 16, v * 16); k.dome(m, 14.4, n, a, 21, 7.6, 21, MAT.LEAD, C.lead) }
    for (const [u, v] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const [m, n] = f.p(u * 18.5, v * 18.5); k.dome(m, 13.4, n, 0, 9.5, 4.8, 9.5, MAT.LEAD, C.lead); const [s, t] = f.p(u * 26, v * 26); minaret(k, s, t, 50, 1.5, MAT, C.white) }
    for (let q = 0; q < 4; q++) for (let i = -4; i <= 4; i++) { const g = frame(x, z, Math.cos(a + (q * Math.PI) / 2), Math.sin(a + (q * Math.PI) / 2)); k.box(...at3(g.p(i * 5, 25.05), 4.4), g.a, 2, 6, 0.3, MAT.GLASS, C.dark) }
  }
  function cathedral(k, p, MAT) {
    const [x, z] = [-113, 108]
    k.walls(p, 0, 10, MAT.STONE, C.warm); k.flat(p, 10, MAT.LEAD, lin('#c5b48e'))
    k.cyl(x, 10, z, 0, 33, 5, 33, MAT.STONE, C.warm); k.dome(x, 15, z, 0, 33.6, 12.5, 33.6, MAT.LEAD, lin('#cdbd97')); k.cyl(x, 27.2, z, 0, 5, 2.6, 5, MAT.PLAIN, C.white); k.dome(x, 29.8, z, 0, 5.4, 2.6, 5.4, MAT.LEAD, C.gold); k.box(x, 32.2, z, 0, 0.35, 3, 0.35, MAT.METAL, C.gold); k.box(x, 33.8, z, 0, 1.6, 0.3, 0.3, MAT.METAL, C.gold)
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; k.box(x + Math.cos(a) * 16.5, 11, z + Math.sin(a) * 16.5, a, 0.3, 3.2, 1.5, MAT.GLASS, C.dark) }
    for (let i = 0; i < 5; i++) { const a = -0.5 + (i * 2 * Math.PI) / 5; k.dome(x + Math.cos(a) * 18.5, 9.8, z + Math.sin(a) * 18.5, 0, 10, 4.6, 10, MAT.LEAD, lin('#cdbd97')) }
  }

  M.landmarks = {
    paint, clay,
    skip(data) {
      at = {}
      const find = new Map(Object.entries(NAMES).map(([k, v]) => [v, k]))
      data.buildings.forEach((b, i) => { const k = find.get(b[3]); if (k === 'cathedral' ? !at.cathedral : k && !at[k]) at[k] = i })
      at.stadium = STADIUM
      // The ministries around the square, the town hall and the bank keep their outlines and get their own colours
      const near = (n, x, z) => { let b = -1, d = 1e9; data.buildings.forEach((v, i) => { if (v[3] === n) { const m = middle(v[2]), e = Math.hypot(m[0] - x, m[1] - z); if (e < d) { d = e; b = i } } }); return b }
      for (const [n, x, z, c, r] of [['Banka e Shqipërisë', -170, -30, C.brick, 1], ['Bashkia Tiranë', 53, 1, C.ochre, 1], ['Ministria e Brëndshme', 53, 134, C.ochre, 1], ['Ministria e Financave dhe Ekonomisë', -50, 160, lin('#d9b98c'), 1], ['Regency Casino Tirana', -91, 311, lin('#e4c9a0'), 0], ['Kuvendi i Shqipërisë', 359, 167, lin('#d8b77f'), 1], ['Rogner Hotel Tirana', 210, 745, lin('#d9a26a'), 1], ['Pallati i Kongreseve', 265, 914, C.white, 0], ['Mak Albania', 383, 1208, C.white, 0], ['Teatri Kombëtar Shqiptar i Fëmijëve', -105, 24, C.ochre, 1]]) { const i = near(n, x, z); if (i >= 0) { paint[i] = c; if (r) clay.add(i) } }
      const s = new Set(Object.values(at))
      data.buildings.forEach((b, i) => { if (b[3] === NAMES.cathedral) s.add(i) })
      return s
    },
    place(city, cell, grow) {
      const { buildings } = city.data, MAT = M.Relief ? M.Relief.MAT : null
      const put = (i, h, fn) => { const p = buildings[i][2], [x, z] = middle(p), c = cell(x, z); c.h = Math.max(c.h, h); for (let j = 0; j < p.length; j += 2) grow(c, p[j], p[j + 1], 4); (c.extra ||= []).push((k) => fn(k, p, M.Relief.MAT)) }
      const has = (n) => at[n] !== undefined
      if (has('museum')) put(at.museum, 20, museum)
      if (has('palace')) put(at.palace, 28, palace)
      if (has('mosque')) put(at.mosque, 40, mosque)
      if (has('clock')) put(at.clock, 38, clock)
      if (has('pyramid')) put(at.pyramid, 26, pyramid)
      if (has('namazgah')) put(at.namazgah, 54, namazgah)
      if (has('cathedral')) put(at.cathedral, 38, cathedral)
      put(at.stadium, 30, stadium)
      for (const [n, h] of [['eyes', 140], ['downtown', 148], ['marriott', 118], ['plaza', 90], ['forest', 82], ['hotel', 64]]) if (has(n)) put(at[n], h, (k, p, MAT) => towers(k, MAT, null, n, p))
      ;(cell(1, 1).extra ||= []).push((k) => rider(k, M.Relief.MAT))
      // People on the squares
      const crowd = (x0, z0, x1, z1, n, test) => { const c = cell((x0 + x1) / 2, (z0 + z1) / 2); (c.extra ||= []).push((k, r) => { for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (test && !test(x, z)) continue; const m = 1 + (r() < 0.35 ? 1 : 0); for (let j = 0; j < m; j++) k.add('person', x + j * 0.7, 0.05, z + j * 0.3, r() * 6.3, 1, 0.94 + r() * 0.12, 1, 16, lin(['#b8453a', '#33507a', '#d9cfbb', '#3f5b46', '#22262d', '#c98d3f', '#e8e6e0', '#5a5f68'][Math.floor(r() * 8)])) } }) }
      crowd(-130, -170, 15, -5, 230, (x, z) => M.landmarks.onSquare(x, z)); crowd(180, 1150, 270, 1185, 70); crowd(178, 440, 282, 540, 60, (x, z) => Math.hypot(x - 230, z - 487) > 47); crowd(484, -250, 545, -180, 90)
    },
    // The square: paved with small stones from all over the country
    square: [-160.5, -152, -148, -168, -93, -181, -60, -200, 9, -196, 17, -170, 33, -92, 30, -52, 26, -12, 6, 8, -14, 12, -44, 2, -88, -12, -112, -26, -132, -52, -146, -84],
    onSquare(x, z) { const p = this.square; let hit = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < p[i] + ((z - p[i + 1]) / (p[j + 1] - p[i + 1])) * (p[j] - p[i])) hit = !hit; return hit },
    ground(k) { k.flat(this.square, 0.045, M.Relief.MAT.SQUARE, C.white) },
    block(fill) { fill(this.square, 3) },
  }
})(globalThis.Metropolis)
