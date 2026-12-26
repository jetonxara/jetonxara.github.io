// Extra pieces for places the map knows only as an outline. Drawn by hand from what stands there; sizes are estimates
;(function () {
  'use strict'
  const MT = (window.MT ||= {})
  MT.addDetail = (D) => {
    const P = [], C = [], N = []
    const tri = (a, b, c, k, col) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; for (const v of [a, b, c]) { P.push(...v.map((q) => Math.round(q * 20)), k); C.push(...col, 255); N.push(...n.map((q) => Math.round((q / l) * 127)), 0) } }
    const quad = (a, b, c, d, k, col) => { tri(a, b, c, k, col); tri(a, c, d, k, col) }
    // a frame with its own directions: x along, y across, z up
    const frame = (e, n, a) => { const c = Math.cos(a), s = Math.sin(a), at = (x, y, z) => [e + x * c - y * s, n + x * s + y * c, z]; return { at, box(x0, x1, y0, y1, z0, z1, k, col, top = k) { const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; for (let i = 0; i < 4; i++) { const [p, r] = [q[i], q[(i + 1) % 4]]; quad(at(...p, z0), at(...r, z0), at(...r, z1), at(...p, z1), k, col) } quad(...q.map((p) => at(...p, z1)), top, col) } } }
    const STEEL = [58, 60, 64], STONE = [214, 203, 180], WOOD = [120, 92, 66]
    // New Bazaar: two rows of folded roofs in steel and glass over the stalls
    { const f = frame(515.4, 218, 0.16)
      for (const y of [-10.6, 10.6]) for (let i = 0; i < 5; i++) { const x = -27.5 + i * 11, w = 5.5, lo = 4.6, hi = 9.4
        quad(f.at(x - w, y - 8, lo), f.at(x, y - 8, hi), f.at(x, y + 8, hi), f.at(x - w, y + 8, lo), 7, STEEL); quad(f.at(x, y - 8, hi), f.at(x + w, y - 8, lo), f.at(x + w, y + 8, lo), f.at(x, y + 8, hi), 7, STEEL)
        for (const s of [-8, 8]) { tri(f.at(x - w, y + s, lo), f.at(x + w, y + s, lo), f.at(x, y + s, hi), 7, STEEL); f.box(x - w - 0.16, x - w + 0.16, y + s - 0.16, y + s + 0.16, 0, lo, 0, STEEL) }
        const col = [[176, 74, 58], [72, 112, 84], [196, 156, 84], [90, 104, 132], [168, 118, 86]][(i + (y > 0 ? 2 : 0)) % 5]
        for (const s of [-4.6, 0, 4.6]) { f.box(x - 3.6, x + 3.6, y + s - 1, y + s + 1, 0, 0.95, 0, WOOD, 8); quad(f.at(x - 3.9, y + s - 1.5, 2.3), f.at(x + 3.9, y + s - 1.5, 2.3), f.at(x + 3.9, y + s + 1.3, 2.8), f.at(x - 3.9, y + s + 1.3, 2.8), 9, col) }
      } }
    // Polytechnic: steps, a frame of stone around the tower and its flag
    { const f = frame(234.4, -1181.2, Math.atan2(-1191.8 + 1196, 247.6 - 226.2) ), y = 13.6
      for (let i = 0; i < 5; i++) f.box(-12 - i * 0.7, 12 + i * 0.7, y + i * 0.7 - 0.3, y + i * 0.7 + 0.5, 0, 1 - i * 0.2, 0, STONE)
      f.box(-11.6, 11.6, -13.6, 13.6, 23, 23.7, 0, [226, 214, 190]); f.box(-0.12, 0.12, 9.9, 10.1, 23.7, 32, 0, STEEL); quad(f.at(0.1, 10, 29.2), f.at(4.2, 10, 29.2), f.at(4.2, 10, 31.8), f.at(0.1, 10, 31.8), 0, [198, 30, 34]) }
    // Air conditioning and skylights on the big flat roofs of the landmarks
    const units = (e, n, a, z, list) => { const f = frame(e, n, a); for (const [x, y, w, d, h, c] of list) f.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z, z + h, 0, c || [186, 184, 176]) }
    units(-136, 210, 0.205, 15.9, [[-34, 4, 3, 2, 1.3], [-29, 4, 3, 2, 1.3], [36, 6, 4, 2.4, 1.6], [42, 6, 2, 2, 1]])
    units(80, 116, 0.2, 13.2, [[-20, -14, 3, 2, 1.2], [-15, -14, 3, 2, 1.2], [18, -14, 4, 2, 1.4], [26, -12, 3, 3, 0.7]])
    // Two triangles are one upright panel when they stand on the same two points
    const panel = (X, i) => { const at = new Set(); for (let o = 0; o < 24; o += 4) at.add(X[i + o] + ',' + X[i + o + 1]); return at.size === 2 }
    // The exact direction a wall faces, from its corners; the stored one is rounded
    const facing = (q, a, b) => { let u = 0, v = 0, l = 0; for (const p of q) for (const o of q) { const m = Math.hypot(p[0] - o[0], p[1] - o[1]); if (m > l) { l = m; u = (p[0] - o[0]) / m; v = (p[1] - o[1]) / m } } return v * a - u * b > 0 ? [v, -u] : [-v, u] }
    // Palace of Culture: a deep edge over the row of columns
    { const X = D.lmP, seen = new Set(); for (let i = 0; i + 24 <= X.length; i += 12) { if (!panel(X, i)) continue; const q = [0, 4, 8, 12, 16, 20].map((o) => [X[i + o] / 20, X[i + o + 1] / 20, X[i + o + 2] / 20]); if (X[i + 3] !== 2 || Math.hypot(q[0][0] - 78, q[0][1] - 150) > 90 || Math.min(...q.map((v) => v[2])) > 0.1 || Math.abs(Math.max(...q.map((v) => v[2])) - 11.5) > 0.2) continue
        const [nx, ny] = facing(q, D.lmN[i], D.lmN[i + 1]), t = q.map((v) => -v[0] * ny + v[1] * nx), a = Math.min(...t), b = Math.max(...t), d = q[0][0] * nx + q[0][1] * ny, key = [a, b, d].map(Math.round).join(); if (b - a < 1.5 || seen.has(key)) continue; seen.add(key)
        const at = (s, o, z) => [nx * (d + o) - ny * s, ny * (d + o) + nx * s, z], c = [238, 231, 214]; quad(at(a, 0.35, 10.5), at(b, 0.35, 10.5), at(b, 0.35, 11.9), at(a, 0.35, 11.9), 0, c); quad(at(a, 0.35, 11.9), at(b, 0.35, 11.9), at(b, -0.4, 11.9), at(a, -0.4, 11.9), 0, c) } }
    // Orthodox cathedral: arched windows with pale frames, a foot of darker stone and an edge under the roof
    { const X = D.lmP; for (let i = 0; i + 24 <= X.length; i += 12) { if (!panel(X, i)) continue; const q = [0, 4, 8, 12, 16, 20].map((o) => [X[i + o] / 20, X[i + o + 1] / 20, X[i + o + 2] / 20]), z0 = Math.min(...q.map((v) => v[2])), z1 = Math.max(...q.map((v) => v[2])); if (X[i + 3] !== 0 || Math.abs(D.lmN[i + 2]) > 12 || Math.hypot(q[0][0] + 112, q[0][1] + 108) > 27 || z0 > 0.1 || Math.abs(z1 - 10) > 0.2) continue
        const [nx, ny] = facing(q, D.lmN[i], D.lmN[i + 1]), t = q.map((v) => -v[0] * ny + v[1] * nx), a = Math.min(...t), b = Math.max(...t), d = q[0][0] * nx + q[0][1] * ny; if (b - a < 0.6) continue
        const at = (s, o, z) => [nx * (d + o) - ny * s, ny * (d + o) + nx * s, z], band = (z, h, o, c) => { quad(at(a - o * 0.6, o, z), at(b + o * 0.6, o, z), at(b + o * 0.6, o, z + h), at(a - o * 0.6, o, z + h), 0, c); quad(at(a - o * 0.6, o, z + h), at(b + o * 0.6, o, z + h), at(b, -0.3, z + h), at(a, -0.3, z + h), 0, c) }
        band(9.35, 0.6, 0.18, [250, 240, 214]); band(0, 1.1, 0.14, [204, 182, 146]); band(7.9, 0.22, 0.10, [204, 170, 120])
        const k = Math.max(1, Math.floor((b - a) / 3.2)); if (b - a < 1.7) continue
        for (let j = 0; j < k; j++) { const m = a + ((j + 0.5) / k) * (b - a); for (const [w, o, lo, mid, kind, c] of [[0.82, 0.10, 2.3, 5.9, 0, [250, 242, 222]], [0.55, 0.16, 2.6, 5.9, 10, [60, 70, 80]]]) { quad(at(m - w, o, lo), at(m + w, o, lo), at(m + w, o, mid), at(m - w, o, mid), kind, c); for (let s = 0; s < 8; s++) { const u = (s / 8) * Math.PI, v = ((s + 1) / 8) * Math.PI; tri(at(m, o, mid), at(m + w * Math.cos(u), o, mid + w * Math.sin(u)), at(m + w * Math.cos(v), o, mid + w * Math.sin(v)), kind, c) } } } } }
    const join = (a, b, T) => { const o = new T(a.length + b.length); o.set(a); o.set(b, a.length); return o }
    D.lmP = join(D.lmP, P, Int16Array); D.lmC = join(D.lmC, C, Uint8Array); D.lmN = join(D.lmN, N, Int8Array)
    // The wall behind the columns of the Palace of Culture is darker than the columns
    for (let i = 0; i < D.lmP.length / 4; i++) if (D.lmP[i * 4 + 3] === 2 && Math.hypot(D.lmP[i * 4] / 20 - 78, D.lmP[i * 4 + 1] / 20 - 150) < 90) { D.lmC[i * 4] = 206; D.lmC[i * 4 + 1] = 190; D.lmC[i * 4 + 2] = 164 }
    // Domes come as flat pieces. Their light becomes round: every corner takes the average of the pieces that meet there
    { const X = D.lmP, V = D.lmN, at = new Map(), n = X.length / 4, key = (i) => X[i * 4] + ',' + X[i * 4 + 1] + ',' + X[i * 4 + 2], old = V.slice()
      for (let i = 0; i < n; i++) if (X[i * 4 + 3] === 6) { const k = key(i); if (!at.has(k)) at.set(k, []); at.get(k).push(i) }
      for (const l of at.values()) for (const i of l) { let a = 0, b = 0, c = 0; for (const j of l) { const s = old[i * 4] * old[j * 4] + old[i * 4 + 1] * old[j * 4 + 1] + old[i * 4 + 2] * old[j * 4 + 2]; if (s > 0.76 * 16129) { a += old[j * 4]; b += old[j * 4 + 1]; c += old[j * 4 + 2] } } const m = Math.hypot(a, b, c) || 1; V[i * 4] = (a / m) * 127; V[i * 4 + 1] = (b / m) * 127; V[i * 4 + 2] = (c / m) * 127 } }
  }
})()
