// Streets in three dimensions: raised pavements with kerbs, parking bays, bridges, and where signs, lamps and people can stand.
// Runs in the worker, called by buildTown. All positions in metres
window.makeStreet = function (o) {
  const { deck, D, seg, segRoad, isHouse, wet, dice, signs, zebras } = o, U = 0.2, C = 24
  const GW = 560, GH = 480, cells = new Array(GW * GH), cell = (e, n) => (Math.floor(n / C) + GH / 2) * GW + Math.floor(e / C) + GW / 2
  const n = seg.length / 8, into = (s, pad) => { const i = s * 8, x0 = Math.floor((Math.min(seg[i], seg[i + 2]) - pad) / C), x1 = Math.floor((Math.max(seg[i], seg[i + 2]) + pad) / C), y0 = Math.floor((Math.min(seg[i + 1], seg[i + 3]) - pad) / C), y1 = Math.floor((Math.max(seg[i + 1], seg[i + 3]) + pad) / C); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = (y + GH / 2) * GW + x + GW / 2; if (k >= 0 && k < cells.length) (cells[k] ||= []).push(s) } }
  for (let s = 0; s < n; s++) if (seg[s * 8 + 5] % 8 < 5) into(s, seg[s * 8 + 4] + 1)
  // Is this point on the asphalt of another street?
  const other = (e, m, own, pad) => { const l = cells[cell(e, m)]; if (!l) return false; for (let q = 0; q < l.length; q++) { const s = l[q]; if (segRoad[s] === own) continue; const i = s * 8, ax = seg[i], ay = seg[i + 1], dx = seg[i + 2] - ax, dy = seg[i + 3] - ay, L = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((e - ax) * dx + (m - ay) * dy) / L)), u = ax + dx * k - e, v = ay + dy * k - m, w = seg[i + 4] + pad; if (u * u + v * v < w * w) return true } return pad > -0.05 && rounded(e, m, own) }
  // Round corners: C the sharp corner, a circle of radius r around O that touches both kerbs at A and B
  const corners = [], round = new Map(), rounded = (e, m) => { const l = round.get(Math.floor(e / C) * 10000 + Math.floor(m / C)); if (l) for (const q of l) { const s = (p, v) => (v[0] - p[0]) * (m - p[1]) - (v[1] - p[1]) * (e - p[0]), a = s(q.C, q.A), b = s(q.A, q.B), c = s(q.B, q.C); if ((a >= 0 && b >= 0 && c >= 0 || a <= 0 && b <= 0 && c <= 0) && Math.hypot(e - q.O[0], m - q.O[1]) > q.r) return true } return false }
  // Zebra crossings lower the kerb
  const zc = new Map(); for (let i = 0; i < zebras.length; i += 4) { const e = zebras[i] * U, m = zebras[i + 1] * U, k = Math.floor(e / C) * 1000 + Math.floor(m / C); if (!zc.has(k)) zc.set(k, []); zc.get(k).push([e, m, Math.cos(zebras[i + 2] * 1e-4), Math.sin(zebras[i + 2] * 1e-4), zebras[i + 3] * 0.01]) }
  const zebra = (e, m) => { const a = Math.floor(e / C), b = Math.floor(m / C); for (let x = a - 1; x <= a + 1; x++) for (let y = b - 1; y <= b + 1; y++) { const l = zc.get(x * 1000 + y); if (l) for (const z of l) { const dx = e - z[0], dy = m - z[1]; if (Math.abs(dx * z[2] + dy * z[3]) < 1.9 && Math.abs(-dx * z[3] + dy * z[2]) < z[4] + 4.5) return true } } return false }
  const rp = D.roadXY.length / 2, first = new Uint32Array(D.roadN.length); { let at = 0; for (let i = 0; i < D.roadN.length; i++) { first[i] = at; at += D.roadN[i] } }
  const lines = [], ends = new Map(), dirOf = (p, j) => { const l = Math.hypot(p[j + 1][0] - p[j][0], p[j + 1][1] - p[j][1]) || 1; return [(p[j + 1][0] - p[j][0]) / l, (p[j + 1][1] - p[j][1]) / l] }, key = (p) => Math.round(p[0] * 5) + ',' + Math.round(p[1] * 5)
  for (let i = 0; i < D.roadN.length; i++) { if (D.roadK[i] > 4) continue; let e = 0, m = 0; const p = []; for (let j = 0; j < D.roadN[i]; j++) { e += D.roadXY[first[i] + j]; m += D.roadXY[rp + first[i] + j]; if (!j || p.at(-1)[0] !== e * U || p.at(-1)[1] !== m * U) p.push([e * U, m * U]) } if (p.length < 2) continue; lines[i] = p; const a = dirOf(p, 0), b = dirOf(p, p.length - 2); for (const [k, d] of [[key(p[0]), [-a[0], -a[1]]], [key(p.at(-1)), b]]) { if (!ends.has(k)) ends.set(k, []); ends.get(k).push([i, d]) } }
  // kerb: inner a, inner b, outer a, outer b, kind, height, way, length. Kinds: 1 pavement, 2 bridge, 3 only a kerb, 4 floor of a parking bay
  const kerb = [], walks = [], bays = [], rails = [], shift = new Float32Array(n * 2), segsOf = new Map(); for (let s = 0; s < n; s++) { const r = segRoad[s]; if (!segsOf.has(r)) segsOf.set(r, []); segsOf.get(r).push(s) }
  const road = (i) => {
    const p = lines[i], K = D.roadK[i], hw = D.roadW[i] / 10, far = Math.hypot(p[0][0], p[0][1]); if (far > 5600) return
    const W = [2.6, 3.0, 2.6, 2.1, 1.6][K], len = p.reduce((a, q, j) => a + (j ? Math.hypot(q[0] - p[j - 1][0], q[1] - p[j - 1][1]) : 0), 0), nor = []
    for (let j = 0; j < p.length; j++) { let a = j ? dirOf(p, j - 1) : null, b = j < p.length - 1 ? dirOf(p, j) : null; if (!a || !b) { const l = ends.get(key(p[j])); if (l.length === 2) { const loop = l[0][0] === l[1][0], q = loop ? l[a ? 0 : 1] : l[0][0] === i ? l[1] : l[0]; if (a) b = [-q[1][0], -q[1][1]]; else a = [q[1][0], q[1][1]] } a ||= b; b ||= a } const g = Math.max(0.55, 1 + a[0] * b[0] + a[1] * b[1]); nor.push([-(a[1] + b[1]) / g, (a[0] + b[0]) / g]) }
    let turn = 0; for (let j = 1; j < p.length - 1; j++) { const a = dirOf(p, j - 1), b = dirOf(p, j); turn += Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])) }
    const ring = turn / len > 0.018 || key(p[0]) === key(p.at(-1)) // nobody parks in a roundabout
    for (const s of [1, -1]) {
      const bare = D.roadP && (D.roadP[i] === 3 || D.roadP[i] === (s > 0 ? 2 : 1)) // the map says: no pavement on this side
      const at = (j, t, off) => { const u = p[j], v = p[j + 1], a = nor[j], b = nor[j + 1]; return [u[0] + (v[0] - u[0]) * t + s * off * (a[0] + (b[0] - a[0]) * t), u[1] + (v[1] - u[1]) * t + s * off * (a[1] + (b[1] - a[1]) * t)] }
      let bay = 0
      if (!deck?.has(i) && K > 1 && !ring && len > 26 && far < 5200 && dice(i, s + 5) < 0.66 - far / 12000) { let ok = 0, all = 0; for (let j = 0; j < p.length - 1; j++) { const l = Math.hypot(p[j + 1][0] - p[j][0], p[j + 1][1] - p[j][1]), m = Math.ceil(l / 4); for (let t = 0; t < m; t++) { const a = at(j, (t + 0.5) / m, hw + 1.1), b = at(j, (t + 0.5) / m, hw + 2.9); all++; if (!isHouse(a[0], a[1]) && !isHouse(b[0], b[1]) && !other(a[0], a[1], i, 1.2) && !wet(a[0], a[1])) ok++ } } if (ok > all * 0.72) bay = 2.1 }
      if (bay) segsOf.get(i)?.forEach((q) => { shift[q * 2 + (s > 0 ? 0 : 1)] = bay })
      const a0 = hw + bay; let way = 0
      for (let j = 0; j < p.length - 1; j++) {
        const l = Math.hypot(p[j + 1][0] - p[j][0], p[j + 1][1] - p[j][1]), m = Math.max(1, Math.round(l / 1.1)); let state = -1, from = 0
        const close = (to) => {
          if (state > 0) { const t0 = from / m, t1 = to / m, z = state > 9 ? 0.045 : 0.17, k = state % 10, w = k === 3 ? 0.5 : k === 2 ? 1.7 : W, a = at(j, t0, a0), b = at(j, t1, a0), c = at(j, t0, a0 + w), d = at(j, t1, a0 + w), L = Math.hypot(b[0] - a[0], b[1] - a[1]), bad = L < 0.3 || (b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1]) <= 0 || Math.max(Math.hypot(c[0] - a[0], c[1] - a[1]), Math.hypot(d[0] - b[0], d[1] - b[1])) > w * 1.75; if (bad) return; kerb.push(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1], k, z, way + t0 * l, L)
            if (bay && state < 10) { const e = at(j, t0, hw - 0.06), f = at(j, t1, hw - 0.06); kerb.push(e[0], e[1], f[0], f[1], a[0], a[1], b[0], b[1], 4, 0.012, way + t0 * l, L); if (L > 6.4) bays.push([(e[0] + a[0]) / 2, (e[1] + a[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0]), L]) }
            if (k === 2) rails.push([c[0], c[1], d[0], d[1]])
            if (k !== 3 && L > 4.5) walks.push([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0]), L, w, z]) }
        }
        for (let t = 0; t < m; t++) { const a = at(j, (t + 0.5) / m, a0 + 0.12); let v = 0
          if (!(deck?.has(i) && deck.height(i, way + ((t + 0.5) / m) * l) > 0.08) && !other(a[0], a[1], i, 0.12) && !isHouse(a[0], a[1])) { const b = at(j, (t + 0.5) / m, a0 + W); v = wet(a[0], a[1]) ? 2 : bare || K === 0 && far > 2600 ? 3 : other(b[0], b[1], i, 0.1) || isHouse(b[0], b[1]) ? 3 : 1; if (zebra(a[0], a[1])) v += 10 }
          if (v !== state) { close(t); state = v; from = t } }
        close(m); way += l
      }
    }
  }
  /* ---- junctions: between two streets that meet, the kerb goes round ---- */
  { const arms = new Map(); lines.forEach((p, i) => { if (Math.hypot(p[0][0], p[0][1]) > 5600 || D.roadS?.[i] === 3 || deck?.has(i)) return; const add = (k, q, d, l) => { const a = arms.get(k); const v = { q, d, l, w: D.roadW[i] / 10, i, K: D.roadK[i] }; a ? a.push(v) : arms.set(k, [v]) }; for (let j = 0; j < p.length; j++) { const k = key(p[j]); let l; if (j < p.length - 1) { l = 0; for (let x = j; x < p.length - 1 && l < 30; x++) l += Math.hypot(p[x + 1][0] - p[x][0], p[x + 1][1] - p[x][1]); add(k, p[j], dirOf(p, j), l) } if (j) { l = 0; for (let x = j; x > 0 && l < 30; x--) l += Math.hypot(p[x][0] - p[x - 1][0], p[x][1] - p[x - 1][1]); const d = dirOf(p, j - 1); add(k, p[j], [-d[0], -d[1]], l) } } })
    for (const l of arms.values()) { if (l.length < 3) continue; for (const v of l) v.a = Math.atan2(v.d[1], v.d[0]); l.sort((p, q) => p.a - q.a)
      for (let x = 0; x < l.length; x++) { const u = l[x], v = l[(x + 1) % l.length]; let f = v.a - u.a; if (f <= 0) f += 2 * Math.PI; if (f < 0.62 || f > 2.55) continue
        const [p0, p1] = u.q, cr = u.d[0] * v.d[1] - u.d[1] * v.d[0]; if (Math.abs(cr) < 0.3) continue
        const a = [p0 - u.d[1] * u.w, p1 + u.d[0] * u.w], b = [p0 + v.d[1] * v.w, p1 - v.d[0] * v.w], t = ((b[0] - a[0]) * v.d[1] - (b[1] - a[1]) * v.d[0]) / cr, C_ = [a[0] + u.d[0] * t, a[1] + u.d[1] * t], s = (C_[0] - b[0]) * v.d[0] + (C_[1] - b[1]) * v.d[1]; if (t < -2 || s < -2 || t > 24 || s > 24) continue
        const big = Math.min(u.K, v.K), T = Math.min(big < 3 ? 8.5 : 5, (u.l - t) * 0.6, (v.l - s) * 0.6); if (T < 1.2) continue
        const r = Math.min(T * Math.tan(f / 2), 26), q = r / Math.tan(f / 2), A = [C_[0] + u.d[0] * q, C_[1] + u.d[1] * q], B = [C_[0] + v.d[0] * q, C_[1] + v.d[1] * q], O = [A[0] - u.d[1] * r, A[1] + u.d[0] * r], mid = [C_[0] + (O[0] - C_[0]) * (1 - r / (Math.hypot(O[0] - C_[0], O[1] - C_[1]) || 1)), C_[1] + (O[1] - C_[1]) * (1 - r / (Math.hypot(O[0] - C_[0], O[1] - C_[1]) || 1))]
        if (isHouse(mid[0], mid[1]) || isHouse(A[0], A[1]) || isHouse(B[0], B[1]) || wet(mid[0], mid[1])) continue
        const c = { C: C_, A, B, O, r }, at0 = Math.atan2(A[1] - O[1], A[0] - O[0]); let w = Math.atan2(B[1] - O[1], B[0] - O[0]) - at0; while (w > Math.PI) w -= 2 * Math.PI; while (w < -Math.PI) w += 2 * Math.PI
        const n_ = 6, arc = Array.from({ length: n_ + 1 }, (_, k) => [O[0] + r * Math.cos(at0 + w * k / n_), O[1] + r * Math.sin(at0 + w * k / n_)]); for (let k = 0; k < n_; k++) corners.push(C_[0], C_[1], 3, arc[k][0], arc[k][1], 3, arc[k + 1][0], arc[k + 1][1], 3)
        const x0 = Math.floor(Math.min(C_[0], A[0], B[0]) / C), x1 = Math.floor(Math.max(C_[0], A[0], B[0]) / C), y0 = Math.floor(Math.min(C_[1], A[1], B[1]) / C), y1 = Math.floor(Math.max(C_[1], A[1], B[1]) / C); for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) { const k = i * 10000 + j, g = round.get(k); g ? g.push(c) : round.set(k, [c]) }
        // The pavement follows the curve
        const pave = (z) => D.roadP?.[z.i] !== 3, wide = Math.min(pave(u) && pave(v) ? [2.6, 3.0, 2.6, 2.1, 1.6][Math.max(u.K, v.K)] : 0.5, r - 0.15); if (wide > 0.3) for (let k = 0; k < n_; k++) { const g = arc[k], h = arc[k + 1], to = (q) => [q[0] + (O[0] - q[0]) * wide / r, q[1] + (O[1] - q[1]) * wide / r], m = to(g), o_ = to(h); if (isHouse(m[0], m[1]) || isHouse(o_[0], o_[1])) continue; const low = zebra((g[0] + h[0]) / 2, (g[1] + h[1]) / 2); kerb.push(g[0], g[1], h[0], h[1], m[0], m[1], o_[0], o_[1], wide < 0.6 ? 3 : 1, low ? 0.045 : 0.17, k, Math.hypot(h[0] - g[0], h[1] - g[1])) }
      } } }
  for (let i = 0; i < D.roadN.length; i++) if (lines[i] && D.roadS?.[i] !== 3) road(i)
  // Beside the street, on the right of somebody who drives this way
  const beside = (e, m, a, out = 0.45, reach = 9) => { const l = cells[cell(e, m)] || []; let b = null, bd = reach; const ca = Math.cos(a), sa = Math.sin(a); for (const s of l) { const i = s * 8, dx = seg[i + 2] - seg[i], dy = seg[i + 3] - seg[i + 1], L = Math.hypot(dx, dy) || 1, c = (dx * ca + dy * sa) / L; if (Math.abs(c) < 0.8) continue; const k = Math.max(0, Math.min(1, ((e - seg[i]) * dx + (m - seg[i + 1]) * dy) / (L * L))), x = seg[i] + dx * k, y = seg[i + 1] + dy * k, d = Math.hypot(x - e, y - m); if (d < bd) { bd = d; const g = c > 0 ? 1 : -1, off = seg[i + 4] + shift[s * 2 + (g > 0 ? 1 : 0)] + out; b = [x + (dy / L) * g * off, y - (dx / L) * g * off, Math.atan2(dy * g, dx * g), seg[i + 4], seg[i + 5] % 8, x, y, s] } } return b }
  // signs: e, n, direction they look to, picture. Pictures: 0 stop, 1 give way, 2 no entry, 3 one way, 4 roundabout, 5 bus, 6 crossing, 7 parking, 8.. speeds
  const plates = [], marks = [], stops = [], speeds = [20, 30, 40, 50, 60, 80, 90, 110]
  for (let i = 0, q = 0; i < signs.length; i += 4) { const t = signs[i + 3], a = signs[i + 2] * 1e-4, b = beside(signs[i] * U, signs[i + 1] * U, a, t === 6 ? 1.0 : 0.45); if (!b) { if (t === 6) q++; continue }
    if (t === 6) { stops.push([...b, q++]); continue }
    let pic = t < 6 ? t - 1 : 8 + speeds.indexOf((t - 20) * 5); if (pic < 0 || (t > 6 && pic === 7)) continue
    if (isHouse(b[0], b[1]) || other(b[0], b[1], -1, -0.1) || deck?.over(b[0], b[1], 1)) continue; plates.push(b[0], b[1], b[2] + Math.PI, pic)
    if (t < 3) marks.push(b[5], b[6], b[2], t === 1 ? 1 : 2, b[3]) }
  for (let i = 0; i < zebras.length; i += 4) for (const g of [0, Math.PI]) { const a = zebras[i + 2] * 1e-4 + g, b = beside(zebras[i] * U - Math.cos(a) * 2.6, zebras[i + 1] * U - Math.sin(a) * 2.6, a); if (b && b[4] < 4 && !isHouse(b[0], b[1]) && !other(b[0], b[1], -1, -0.1)) plates.push(b[0], b[1], b[2] + Math.PI, 6) }
  bays.forEach((b, i) => { if (b[3] > 40 && dice(i, 77) < 0.5) { const q = beside(b[0], b[1], b[2]) || null; if (q && !isHouse(q[0], q[1])) plates.push(q[0], q[1], q[2] + Math.PI, 7) } })
  return { kerb, walks, bays, rails, shift, beside, plates: Float32Array.from(plates), marks: Float32Array.from(marks), stops, other, corners: Float32Array.from(corners) }
}
