// Flyovers. The map says which streets lie one level up. Where such a street really crosses another one it is lifted here, and the
// streets that lead to it climb to it in a soft curve. Bridges over the river stay level. Runs in the worker, called by buildTown
window.makeBridges = function (D) {
  const U = 0.2, C = 60, STEP = 4, HIGH = 6.4, t = D.roadXY.length / 2, R = [], grid = new Map()
  let at = 0
  for (let i = 0; i < D.roadN.length; i++) {
    let e = 0, n = 0, s = 0; const p = []; for (let j = 0; j < D.roadN[i]; j++, at++) { e += D.roadXY[at]; n += D.roadXY[t + at]; const x = e * U, y = n * U; if (j) s += Math.hypot(x - p[j - 1][0], y - p[j - 1][1]); p.push([x, y, s, e * 100003 + n]) }
    if (D.roadK[i] > 4 || p.length < 2) continue; const r = { i, p, k: D.roadK[i], w: D.roadW[i] / 10, up: !!(D.roadF[i] & 2), down: !!(D.roadF[i] & 4), len: s }; R.push(r)
  }
  const cells = (a, b, fn) => { for (let x = Math.floor(Math.min(a[0], b[0]) / C); x <= Math.floor(Math.max(a[0], b[0]) / C); x++) for (let y = Math.floor(Math.min(a[1], b[1]) / C); y <= Math.floor(Math.max(a[1], b[1]) / C); y++) fn(x * 1000 + y) }
  for (const r of R) for (let j = 1; j < r.p.length; j++) cells(r.p[j - 1], r.p[j], (k) => { const l = grid.get(k); l ? l.push([r, j]) : grid.set(k, [[r, j]]) })
  const meet = (a, b, c, d) => { const x = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]), l = Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(d[0] - c[0], d[1] - c[1]); if (Math.abs(x) < 0.3 * l) return null; const s = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / x, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / x; return s > 0.001 && s < 0.999 && u > 0.001 && u < 0.999 ? u : null }
  // Which ones cross something, and what lies below them
  const low = new Map(), raised = []
  for (const r of R) { if (!r.up) continue; const hit = new Map(); for (let j = 1; j < r.p.length; j++) cells(r.p[j - 1], r.p[j], (k) => { for (const [q, m] of grid.get(k) || []) { if (q === r) continue; const u = meet(r.p[j - 1], r.p[j], q.p[m - 1], q.p[m]); if (u !== null) hit.set(q, q.p[m - 1][2] + u * (q.p[m][2] - q.p[m - 1][2])) } })
    const under = [...hit].filter(([q]) => !q.up); if (!hit.size || (r.len < 26 && [...hit.keys()].every((q) => q.k === 4))) continue
    r.high = under.length ? HIGH : HIGH * 1.9; r.ramp = under.length ? 115 : 190; raised.push(r); for (const [q, s] of under) { const l = low.get(q); l ? l.push(s) : low.set(q, [s]) } }
  // Underpasses: here the cars go out of sight below the crossing street
  const dark = []; for (const r of R) if (r.down) for (let j = 1; j < r.p.length; j++) cells(r.p[j - 1], r.p[j], (k) => { for (const [q, m] of grid.get(k) || []) if (q !== r && !q.down && q.k < 4) { const a = r.p[j - 1], b = r.p[j], u = meet(q.p[m - 1], q.p[m], a, b); if (u !== null) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; dark.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (b[0] - a[0]) / l, (b[1] - a[1]) / l, q.w + 2.5]) } } })
  // The way along the streets from every bridge
  const link = new Map(); for (const r of R) for (let j = 0; j < r.p.length; j++) { const k = r.p[j][3], l = link.get(k) || (link.set(k, []), link.get(k)); if (j) l.push([r.p[j - 1][3], r.p[j][2] - r.p[j - 1][2]]); if (j < r.p.length - 1) l.push([r.p[j + 1][3], r.p[j + 1][2] - r.p[j][2]]) }
  const spread = (from, far) => { const d = new Map(), todo = []; for (const k of from) { d.set(k, 0); todo.push([k, 0]) } while (todo.length) { let b = 0; for (let i = 1; i < todo.length; i++) if (todo[i][1] < todo[b][1]) b = i; const [k, s] = todo.splice(b, 1)[0]; if (s > d.get(k)) continue; for (const [q, l] of link.get(k)) { const v = s + l; if (v < far && v < (d.get(q) ?? 1e9)) { d.set(q, v); todo.push([q, v]) } } } return d }
  const sets = []; for (const h of [HIGH, HIGH * 1.9]) { const l = raised.filter((r) => r.high === h); if (l.length) sets.push({ h, ramp: l[0].ramp, d: spread(new Set(l.flatMap((r) => r.p.map((q) => q[3]))), l[0].ramp) }) }
  const soft = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)), high = new Map(), pieces = []
  for (const r of R) {
    const n = Math.max(1, Math.round(r.len / STEP)), H = new Float32Array(n + 1), below = low.get(r); let any = false, j = 1; const own = r.high
    for (let q = 0; q <= n; q++) { const s = (r.len * q) / n; while (j < r.p.length - 1 && r.p[j][2] < s) j++; const a = r.p[j - 1], b = r.p[j]; let h = own || 0
      if (!own) for (const S of sets) { const d = Math.min((S.d.get(a[3]) ?? 1e9) + s - a[2], (S.d.get(b[3]) ?? 1e9) + b[2] - s); if (d < S.ramp) h = Math.max(h, S.h * soft(1 - d / S.ramp)) }
      if (below) for (const x of below) h = Math.min(h, Math.max(0, Math.abs(s - x) - 16) * 0.12)
      H[q] = h; if (h > 0.06) any = true }
    if (!any) continue
    high.set(r.i, { H, n, len: r.len })
    let run = null; const end = () => { if (run && run.p.length > 1) pieces.push(run); run = null }; j = 1
    for (let q = 0; q <= n; q++) { const on = H[q] > 0.06 || H[q + 1] > 0.06 || (q && H[q - 1] > 0.06); if (!on) { end(); continue } const s = (r.len * q) / n; while (j < r.p.length - 1 && r.p[j][2] < s) j++; const a = r.p[j - 1], b = r.p[j], f = (s - a[2]) / (b[2] - a[2] || 1); run ||= { i: r.i, k: r.k, w: r.w, open: !!own, one: D.roadF[r.i] & 1, p: [] }; run.p.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, H[q], s]) } end()
  }
  const G = 24, near = new Map(); for (const P of pieces) for (let j = 1; j < P.p.length; j++) { const a = P.p[j - 1], b = P.p[j]; for (let x = Math.floor((Math.min(a[0], b[0]) - 9) / G); x <= Math.floor((Math.max(a[0], b[0]) + 9) / G); x++) for (let y = Math.floor((Math.min(a[1], b[1]) - 9) / G); y <= Math.floor((Math.max(a[1], b[1]) + 9) / G); y++) { const k = x * 10000 + y, l = near.get(k); l ? l.push([P, j]) : near.set(k, [[P, j]]) } }
  // The deck above this point: height, distance from its middle, direction
  const over = (e, n, pad = 0, skip) => { let best = null; for (const [P, j] of near.get(Math.floor(e / G) * 10000 + Math.floor(n / G)) || []) { if (P === skip) continue; const a = P.p[j - 1], b = P.p[j], dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy || 1, f = Math.max(0, Math.min(1, ((e - a[0]) * dx + (n - a[1]) * dy) / q)), d = Math.hypot(a[0] + dx * f - e, a[1] + dy * f - n); if (d < P.w + pad && (!best || a[2] + (b[2] - a[2]) * f > best.h)) best = { h: a[2] + (b[2] - a[2]) * f, d, P } } return best }
  const height = (i, s) => { const o = high.get(i); if (!o) return 0; const x = Math.max(0, Math.min(o.n - 1e-6, (s / o.len) * o.n)), a = Math.floor(x); return o.H[a] + (o.H[a + 1] - o.H[a]) * (x - a) }
  /* ---- the body: roadway, parapets, walls or a slab, pillars. x, y, z, normal, kind, across, along, half width ---- */
  const v = [], quad = (a, b, c, d, n, k, w) => { for (const q of [a, b, c, a, c, d]) v.push(q[0], q[1], q[2], n[0], n[1], n[2], k, q[3], q[4], w) }
  pieces.forEach((P, z) => {
    const p = P.p, W = P.w + 0.45, lift = 0.03 + (z % 7) * 0.012, nor = p.map((q, j) => { const a = p[Math.max(0, j - 1)], b = p[Math.min(p.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] })
    const at = (j, o, h) => [p[j][0] + nor[j][0] * o, p[j][1] + nor[j][1] * o, h, o, p[j][3]], K = 1 + P.k + (P.one ? 8 : 0)
    for (let j = 1; j < p.length; j++) {
      const a = p[j - 1], b = p[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, g = (b[2] - a[2]) / l, up = [(-g * (b[0] - a[0])) / l, (-g * (b[1] - a[1])) / l, 1]
      quad(at(j - 1, -W, a[2] + lift), at(j, -W, b[2] + lift), at(j, W, b[2] + lift), at(j - 1, W, a[2] + lift), up, K, P.w)
      if (Math.max(a[2], b[2]) < 0.35) continue
      if (P.open) quad(at(j - 1, W, a[2] - 1.0), at(j, W, b[2] - 1.0), at(j, -W, b[2] - 1.0), at(j - 1, -W, a[2] - 1.0), [0, 0, -1], 20, W)
      for (const s of [1, -1]) {
        const mx = (a[0] + b[0]) / 2 + nor[j][0] * s * (W + 0.3), my = (a[1] + b[1]) / 2 + nor[j][1] * s * (W + 0.3), o = over(mx, my, 0.3, P), h0 = (a[2] + b[2]) / 2; if (o && Math.abs(o.h - h0) < 1.6) continue // another roadway joins here
        const T = 0.3, y0 = W, y1 = W + T, top = 0.85, foot = (h) => (P.open ? h - 1.0 : 0), n = [nor[j][0] * s, nor[j][1] * s, 0], m = [-n[0], -n[1], 0]
        quad(at(j - 1, s * y1, foot(a[2])), at(j, s * y1, foot(b[2])), at(j, s * y1, b[2] + top), at(j - 1, s * y1, a[2] + top), n, 21, W)
        quad(at(j - 1, s * y0, a[2] + lift), at(j, s * y0, b[2] + lift), at(j, s * y0, b[2] + top), at(j - 1, s * y0, a[2] + top), m, 22, W)
        quad(at(j - 1, s * y0, a[2] + top), at(j, s * y0, b[2] + top), at(j, s * y1, b[2] + top), at(j - 1, s * y1, a[2] + top), [0, 0, 1], 22, W)
      }
    }
    if (!P.open) return
    // Pillars where no street passes below, and a wall at both ends
    const len = p.at(-1)[3] - p[0][3], S = 18, n = Math.floor((len - 6) / S)
    const free = (x, y) => { let ok = true; cells([x - 7, y - 7], [x + 7, y + 7], (k) => { for (const [r, m] of grid.get(k) || []) { if (r.up) continue; const a = r.p[m - 1], b = r.p[m], dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy || 1, f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / q)); if (Math.hypot(a[0] + dx * f - x, a[1] + dy * f - y) < r.w + 1.6) ok = false } }); return ok }
    const post = (j, wide, thick) => { const q = p[j], t = [nor[j][1], -nor[j][0]], c = [[-wide, -thick], [wide, -thick], [wide, thick], [-wide, thick]].map(([o, f]) => [q[0] + nor[j][0] * o + t[0] * f, q[1] + nor[j][1] * o + t[1] * f]); for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0], z = q[2] - 0.95; quad([a[0], a[1], 0, 0, 0], [b[0], b[1], 0, l, 0], [b[0], b[1], z, l, z], [a[0], a[1], z, 0, z], m, 23, W) } }
    for (let i = 0; i <= n; i++) { const j = Math.round(((3 + (len - 6) * (n ? (i + 0.5) / (n + 1) : 0.5)) / len) * (p.length - 1)); if (n > 0 && free(p[j][0], p[j][1])) post(j, W * 0.62, 0.55) }
  })
  // For the other side: all the heights, short
  const list = pieces.map((P) => ({ w: P.w, open: P.open, p: P.p.map((q) => [q[0], q[1], q[2]]) }))
  return { dark, over, height, has: (i) => high.has(i), mesh: Float32Array.from(v), list, count: raised.length }
}
