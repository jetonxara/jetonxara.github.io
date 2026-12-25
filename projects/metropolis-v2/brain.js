// The traffic brain. Runs in a worker (and in Node for the tests).
// Drivers choose the quickest way at the speeds of the day before. Every "day" some of them change their mind, until nobody
// gains by changing: the user equilibrium, found with Frank-Wolfe steps. Speeds follow the usual volume-delay curve (BPR)
function makeBrain(D) {
  'use strict'
  const KMH = 1 / 3.6, CAP = [1750, 1150, 850, 620, 380, 200] // cars per hour and lane, by class of street
  const nodeN = D.nodeXY.length / 2, X = new Float64Array(nodeN), Y = new Float64Array(nodeN)
  for (let i = 0; i < nodeN; i++) { X[i] = D.nodeXY[i] / 5; Y[i] = D.nodeXY[nodeN + i] / 5 }
  const L = D.linkA.length, total = D.linkXY.length / 2, len = new Float64Array(L)
  { let at = 0; for (let i = 0; i < L; i++) { let s = 0; for (let j = 0; j < D.linkN[i]; j++, at++) if (j) s += Math.hypot(D.linkXY[at], D.linkXY[total + at]) / 5; len[i] = Math.max(s, 4) } }
  const EXTRA = 24, ZMAX = 160, DOORS = 4, ROADS = 2 * (L + EXTRA), M = ROADS + ZMAX * DOORS * 2, V = nodeN + ZMAX // arc 2i runs along street i, 2i+1 against it. After the streets come the doors of the quarters
  const from = new Int32Array(M).fill(-1), to = new Int32Array(M).fill(-1), t0 = new Float64Array(M), cap = new Float64Array(M), on = new Uint8Array(M), lanes = new Float64Array(M)
  for (let i = 0; i < L; i++) {
    const f = D.linkL[i] & 15, b = D.linkL[i] >> 4, k = D.linkK[i], v = Math.max(12, D.linkV[i] * (k < 1 ? 0.95 : k < 3 ? 0.88 : k < 4 ? 0.75 : 0.52)) * KMH
    for (const [m, a, z, n] of [[2 * i, D.linkA[i], D.linkB[i], f], [2 * i + 1, D.linkB[i], D.linkA[i], b]]) {
      from[m] = a; to[m] = z; lanes[m] = n; on[m] = n ? 1 : 0
      t0[m] = len[i] / v + (D.nodeLight[z] ? 14 : k > 3 ? 9 : k > 2 ? 4 : 1.5); cap[m] = Math.max(1, n) * CAP[k]
    }
  }
  // Dead ends carry only their own people: leave them out of the search
  const deg = new Int32Array(nodeN), touch = Array.from({ length: nodeN }, () => [])
  for (let i = 0; i < L; i++) if (D.linkA[i] !== D.linkB[i]) { touch[D.linkA[i]].push(i); touch[D.linkB[i]].push(i); deg[D.linkA[i]]++; deg[D.linkB[i]]++ }
  const core = new Uint8Array(nodeN).fill(1), gone = new Uint8Array(L), st = []
  for (let i = 0; i < nodeN; i++) if (deg[i] < 2) st.push(i)
  while (st.length) { const n = st.pop(); if (!core[n] || deg[n] > 1) continue; core[n] = 0; for (const l of touch[n]) if (!gone[l]) { gone[l] = 1; const o = D.linkA[l] === n ? D.linkB[l] : D.linkA[l]; if (--deg[o] < 2) st.push(o) } }
  let head, next = new Int32Array(M)
  const index = () => { head = new Int32Array(V).fill(-1); for (let m = 0; m < M; m++) if (on[m] && from[m] >= 0 && !(m < 2 * L && gone[m >> 1])) { next[m] = head[from[m]]; head[from[m]] = m } }
  index()
  const cap0 = cap.slice(), on0 = on.slice(), t00 = t0.slice()

  /* ---- where people start and where they go ---- */
  const zones = [] // [node, homes, jobs, gate]
  function makeZones(blocks) { // blocks: [e, n, floor area, kind of use 0..1]
    const S = 1000, cells = new Map()
    for (const [e, n, a, w] of blocks) { const k = Math.round(e / S) + ',' + Math.round(n / S); let c = cells.get(k); if (!c) cells.set(k, (c = { e: 0, n: 0, h: 0, j: 0, w: 0 })); const mid = Math.exp(-((Math.hypot(e, n) / 1700) ** 2)); c.h += a * (1 - 0.35 * w - 0.25 * mid); c.j += a * (0.16 + 0.9 * w + 1.3 * mid); c.e += e * a; c.n += n * a; c.w += a }
    const all = [...cells.values()].filter((c) => c.w > 9000)
    for (const c of all) zones.push({ e: c.e / c.w, n: c.n / c.w, h: c.h, j: c.j, gate: 0 })
    const H = zones.reduce((s, z) => s + z.h, 0), J = zones.reduce((s, z) => s + z.j, 0)
    for (const z of zones) { z.h /= H; z.j /= J }
    // Roads that leave the map bring people from outside
    const gates = []
    for (let i = 0; i < L; i++) if (!gone[i] && D.linkK[i] < 3) for (const n of [D.linkA[i], D.linkB[i]]) if ((Math.abs(X[n]) > 5000 || Math.abs(Y[n]) > 4500) && !gates.some((g) => Math.hypot(X[g.n] - X[n], Y[g.n] - Y[n]) < 1500)) gates.push({ n, k: D.linkK[i] })
    for (const g of gates) zones.push({ e: X[g.n], n: Y[g.n], h: [0.045, 0.028, 0.012][g.k], j: [0.018, 0.012, 0.006][g.k], gate: 1 })
    return snap()
  }
  // Every quarter opens onto its nearest junctions, so that one closed street never cuts it off
  function snap() {
    zones.forEach((z, q) => {
      const near = []
      for (let i = 0; i < nodeN; i++) if (core[i] && touch[i].some((l) => D.linkK[l] < (z.gate ? 3 : 5) && !gone[l])) { const d = Math.hypot(X[i] - z.e, Y[i] - z.n); if (d < 1500) near.push([d, i]) }
      near.sort((a, b) => a[0] - b[0])
      const used = [], pick = []
      for (const [d, i] of near) { if (used.some((u) => Math.hypot(X[u] - X[i], Y[u] - Y[i]) < (z.gate ? 20 : 110))) continue; used.push(i); pick.push([d, i]); if (pick.length === DOORS) break }
      z.node = nodeN + q
      pick.forEach(([d, i], k) => { const m = ROADS + (q * DOORS + k) * 2; for (const [r, u, v] of [[m, z.node, i], [m + 1, i, z.node]]) { from[r] = u; to[r] = v; on[r] = 1; t0[r] = 20 + d / 4; cap[r] = 1e9 } })
    })
    for (const [a, b] of [[on0, on], [t00, t0], [cap0, cap]]) a.set(b)
    index()
    return zones
  }
  let Z = 0, OD = null
  // Trips from homes to jobs, fewer the farther away. "Morning" as a matrix; the evening is the way back
  function gravity() {
    Z = zones.length; OD = new Float64Array(Z * Z)
    let s = 0
    for (let i = 0; i < Z; i++) for (let j = 0; j < Z; j++) { if (i === j || (zones[i].gate && zones[j].gate && Math.hypot(zones[i].e - zones[j].e, zones[i].n - zones[j].n) < 4000)) continue; const d = Math.hypot(zones[i].e - zones[j].e, zones[i].n - zones[j].n); const v = zones[i].h * zones[j].j * Math.exp(-d / 2600) * Math.min(1, d / 900); OD[i * Z + j] = v; s += v }
    for (let i = 0; i < OD.length; i++) OD[i] /= s
  }
  const HOURS = [ // [trips per hour, share that goes "to work", share that goes "home"]
    { id: 'am', h: 8.2, n: 1.0, w: 0.78 }, { id: 'mid', h: 13, n: 0.78, w: 0.5 }, { id: 'pm', h: 17.5, n: 1.04, w: 0.24 }, { id: 'late', h: 22.5, n: 0.3, w: 0.32 }]
  let TRIPS = 50000
  const demand = (r) => { const R = HOURS[r], o = new Float64Array(Z * Z); for (let i = 0; i < Z; i++) for (let j = 0; j < Z; j++) o[i * Z + j] = TRIPS * R.n * (R.w * OD[i * Z + j] + (1 - R.w) * OD[j * Z + i]); return o }

  /* ---- shortest ways ---- */
  const dist = new Float64Array(V), prev = new Int32Array(V), order = new Int32Array(V), hp = new Float64Array(M * 2), hn = new Int32Array(M * 2), acc = new Float64Array(V), done = new Uint8Array(V)
  function tree(s, t, stop = -1) {
    dist.fill(Infinity); prev.fill(-1); done.fill(0)
    let n = 0, k = 0
    const push = (v, d) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (hp[p] <= d) break; hp[i] = hp[p]; hn[i] = hn[p]; i = p } hp[i] = d; hn[i] = v }
    dist[s] = 0; push(s, 0)
    while (n) {
      const u = hn[0], lp = hp[--n], ln = hn[n]
      let i = 0
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hp[c + 1] < hp[c]) c++; if (hp[c] >= lp) break; hp[i] = hp[c]; hn[i] = hn[c]; i = c }
      hp[i] = lp; hn[i] = ln
      if (done[u]) continue
      done[u] = 1; order[k++] = u
      if (u === stop) break
      if (u >= nodeN && u !== s) continue // nobody drives through a front door
      const d = dist[u]
      for (let m = head[u]; m >= 0; m = next[m]) { const v = to[m], w = d + t[m]; if (w < dist[v]) { dist[v] = w; prev[v] = m; push(v, w) } }
    }
    return k
  }
  // Everybody takes the quickest way at speeds t. Returns the cars on every arc and the total time
  function everybody(t, od, y) {
    y.fill(0)
    let sum = 0, lost = 0
    for (let i = 0; i < Z; i++) {
      const k = tree(zones[i].node, t)
      acc.fill(0)
      for (let j = 0; j < Z; j++) { const v = od[i * Z + j], n = zones[j].node; if (!v) continue; if (dist[n] === Infinity) { lost += v; continue } acc[n] += v; sum += v * dist[n] }
      for (let q = k - 1; q > 0; q--) { const u = order[q], a = acc[u], m = prev[u]; if (a) { y[m] += a; acc[from[m]] += a } }
    }
    return { sum, lost }
  }
  const slow = (m, v) => { const r = v / cap[m]; return t0[m] * (1 + 0.6 * r * r * r * r) }
  const times = (x, t) => { for (let m = 0; m < M; m++) t[m] = on[m] ? slow(m, x[m]) : 1e9 }
  const load = (x) => { let s = 0; for (let m = 0; m < ROADS; m++) if (x[m] && on[m]) s += x[m] * slow(m, x[m]); return s }
  const y = new Float64Array(M), t = new Float64Array(M), old = new Float64Array(M)
  let fresh = false
  function day(x, od, first) { // one step of learning. Returns how much time drivers still could save
    times(x, t)
    const { sum, lost } = everybody(t, od, y)
    if (first) { x.set(y); fresh = false; return { gap: 1, l: 1, lost } }
    let now = 0
    for (let m = 0; m < M; m++) now += on[m] ? x[m] * t[m] : 0
    // Conjugate direction: remember yesterday's advice, so that the days do not zigzag
    if (fresh) { let N = 0, Q = 0; for (let m = 0; m < M; m++) if (on[m]) { const h = (2.4 * t0[m] * x[m] ** 3) / cap[m] ** 4, a = old[m] - x[m]; N += a * h * (y[m] - x[m]); Q += a * h * (y[m] - old[m]) } const c = Q ? Math.max(0, Math.min(0.97, N / Q)) : 0; for (let m = 0; m < M; m++) y[m] = c * old[m] + (1 - c) * y[m] }
    let a = 0, b = 1
    const g = (l) => { let s = 0; for (let m = 0; m < M; m++) { const d = y[m] - x[m]; if (d && on[m]) s += d * slow(m, x[m] + l * d) } return s }
    if (g(1) > 0) for (let i = 0; i < 14; i++) { const c = (a + b) / 2; g(c) > 0 ? (b = c) : (a = c) } else a = b = 1
    let l = (a + b) / 2
    if (now < sum * 0.999) l = Math.max(l, 0.25)
    for (let m = 0; m < M; m++) x[m] += l * (y[m] - x[m])
    old.set(y); fresh = l < 0.98
    return { gap: (now - sum) / now, l, lost }
  }
  // First day of a closed street: whoever arrives there looks for the nearest way around it
  function detour(x, shut) {
    times(x, t)
    const more = new Map(), add = (n, v) => more.set(n, (more.get(n) || 0) + v)
    for (const m of shut) if (x[m] > 0) { add(from[m], x[m]); add(to[m], -x[m]); x[m] = 0 }
    for (const [n, v] of [...more].sort((a, b) => b[1] - a[1])) {
      let left = v; if (left < 0.01) continue
      const k = tree(n, t)
      for (let i = 0; i < k && left > 0.01; i++) { const u = order[i], w = more.get(u) || 0; if (w > -0.01) continue; const c = Math.min(left, -w); left -= c; more.set(u, w + c); for (let r = u; r !== n;) { const e = prev[r]; x[e] += c; r = from[e] } }
    }
    fresh = false
  }

  /* ---- changes ---- */
  // changes: { shut: [street], wide: [street], links: [[nodeA, nodeB]] }
  function apply(c) {
    cap.set(cap0); on.set(on0); t0.set(t00); fresh = false
    for (let q = 0; q < EXTRA; q++) for (const m of [2 * (L + q), 2 * (L + q) + 1]) { from[m] = to[m] = -1; on[m] = 0 }
    for (const s of c.shut || []) on[2 * s] = on[2 * s + 1] = 0
    for (const s of c.wide || []) for (const m of [2 * s, 2 * s + 1]) if (on0[m]) cap[m] = ((lanes[m] + 1) / Math.max(1, lanes[m])) * cap0[m]
    ;(c.links || []).slice(0, EXTRA).forEach(([a, b], q) => { const d = Math.hypot(X[a] - X[b], Y[a] - Y[b]), i = 2 * (L + q); for (const [m, u, v] of [[i, a, b], [i + 1, b, a]]) { from[m] = u; to[m] = v; on[m] = 1; t0[m] = d / (50 * 0.85 * KMH) + (D.nodeLight[v] ? 14 : 4); cap[m] = CAP[2] } })
    index()
    // Junctions that are now cut off lose their doors; those people use the next door
    if ((c.shut || []).length) {
      const flood = (hub, a, b) => { const list = Array.from({ length: nodeN }, () => []), s = new Uint8Array(nodeN), q = [hub]; let n = 1; for (let m = 0; m < ROADS; m++) if (on[m] && a[m] >= 0 && !(m < 2 * L && gone[m >> 1])) list[a[m]].push(b[m]); s[hub] = 1; while (q.length) for (const v of list[q.pop()]) if (!s[v]) { s[v] = 1; n++; q.push(v) } return { s, n } }
      let best = null
      for (const [e, n] of [[-1300, 0], [1500, 900], [-300, -1500], [2300, -700]]) { let h = 0, d = 1e18; for (let i = 0; i < nodeN; i++) if (core[i]) { const v = (X[i] - e) ** 2 + (Y[i] - n) ** 2; if (v < d) { d = v; h = i } } const f = flood(h, from, to), g = flood(h, to, from); if (!best || f.n + g.n > best.k) best = { k: f.n + g.n, f: f.s, g: g.s } }
      const fine = (n) => best.f[n] && best.g[n]
      for (let m = 0; m < ROADS; m++) if (on[m] && !(m < 2 * L && gone[m >> 1]) && !(fine(from[m]) && fine(to[m]))) on[m] = 0
      for (let m = ROADS; m < M; m += 2) if (on[m] && !fine(to[m])) on[m] = on[m + 1] = 0
      index()
    }
    const dead = []; for (let m = 0; m < M; m++) if (on0[m] && !on[m]) dead.push(m)
    return dead
  }
  // The stored everyday traffic, back in one list per hour
  const width = 2 * L + (M - ROADS)
  const stored = (u, r) => { const x = new Float64Array(M), o = r * width; for (let m = 0; m < 2 * L; m++) x[m] = u[o + m] / 8; for (let m = ROADS; m < M; m++) x[m] = u[o + 2 * L + m - ROADS] / 8; return x }
  return { L, M, ROADS, width, stored, X, Y, len, from, to, on, cap, t0, core, gone, zones, snap, makeZones, gravity, demand, day, detour, apply, load, times, tree, dist, prev, HOURS, EXTRA, get OD() { return OD }, set OD(v) { OD = v; Z = zones.length }, setTrips(v) { TRIPS = v }, get trips() { return TRIPS }, slow }
}
if (typeof module !== 'undefined') module.exports = makeBrain
