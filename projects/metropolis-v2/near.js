// What lies around a house: bus stops, shops, schools, parks (OpenStreetMap), how loud the street is (from the traffic model), how far
// it is on foot. And the map of where one could live well. Walking times are estimates: the straight line and a third more, at 4.7 km/h
;(function () {
  'use strict'
  const MT = window.MT, { clamp } = MT, B = 200, walk = (d) => Math.max(1, Math.round((d * 1.3) / 78))
  // kind: Albanian, English, and what it is called when it has no name of its own
  const KINDS = [
    ['Stacion autobusi', 'Bus stop'], ['Farmaci', 'Pharmacy'], ['Market', 'Supermarket'], ['Bukë, fruta, mish', 'Bread, fruit, meat'], ['Shkollë', 'School'], ['Kopsht fëmijësh', 'Kindergarten'], ['Spital ose klinikë', 'Hospital or clinic'], ['Bankë ose bankomat', 'Bank or cash machine'], ['Kafe', 'Café'], ['Restorant', 'Restaurant'], ['Park', 'Park'],
    ['Kënd lojërash', 'Playground'], ['Palestër ose fushë', 'Gym or sports pitch'], ['Postë', 'Post office'], ['Bibliotekë', 'Library'], ['Universitet', 'University'], ['Karikim makine', 'Car charging'], ['Dentist', 'Dentist'], ['Polici', 'Police'], ['Kinema ose teatër', 'Cinema or theatre'], ['Qendër tregtare', 'Shopping centre']]
  // The wishes of the map: which kind, minutes that are perfect, minutes that are too far
  const WISH = { quiet: null, park: [10, 1, 14], bus: [0, 1, 9], shop: [2, 1, 8], school: [4, 2, 14], kinder: [5, 2, 15], health: [6, 3, 20], centre: [-1, 5, 45] }
  // Finished high-rises and a few others: height, floors, year, architect (Wikipedia: List of tallest buildings in Albania, December 2026)
  const KNOWN = {
    'Downtown One': [150, 40, '2024', 'MVRDV'], 'Eyes of Tirana': [135, 31, '2025', 'Henning Larsen, X-Plan Studio'], 'InterContinental Hotel Tirana': [133.5, 33, '2023', 'Bolles+Wilson, Atelier 4'], 'Marriott Tirana': [112, 25, '2019', 'Archea Associati'], 'Alban Tower Tirana': [107, 25, '2022', 'Archea Associati'], 'The Plaza': [85, 24, '2015', '51N4E'], 'Tirana Garden Building': [85, 24, '2023', 'Archea Associati'], 'ABA Business Center': [83, 21, '2008', 'Bolles+Wilson'], 'Ambasador 3': [82, 23, '2016', 'Atelier 4'], 'Book Building': [77, 21, '2024', '51N4E'], 'Sky Tower': [76, 20, '2000', 'Ilir Shijaku'], 'Tirana Vertical Forest': [75, 21, '2024', 'Stefano Boeri'],
    'Galeria ETC (European trade center)': [56, 16, '2006', ''], 'Tirana International Hotel & Conference Centre': [56, 15, '1979', 'Valentina Pistoli'], 'Twin Towers': [52, 15, '2005', ''], 'MET Tirana Building': [48.7, 15, '2024', 'Mario Cucinella'], 'Tirana’s Rock': [89.5, 26, '', 'MVRDV'], 'Nobu Hotel': [0, 10, '', ''] }
  const RANK = Object.entries(KNOWN).filter(([, v]) => v[2] && v[0] >= 60).sort((a, b) => b[1][0] - a[1][0]).map(([k]) => k)
  class Near {
    constructor(D, plan, buses, flow) {
      this.D = D; this.plan = plan; this.buses = buses; this.at = new Map(); this.m = D.poiK.length; this.fields = {}
      const m = this.m; this.by = KINDS.map(() => []); for (let i = 0; i < m; i++) { const k = D.poiK[i], o = { k, e: D.poiXY[i] / 2, n: D.poiXY[m + i] / 2, s: D.meta.poi[D.poiN[i]] }; this.by[k].push(o) }
      this.use(flow)
    }
    // Which traffic counts for the noise: the mean of the day
    use(flow) {
      this.fields.quiet = null; const P = (this.noisy = new Map()), { plan } = this
      for (let i = 0; i < plan.L; i++) { const q = flow[2 * i] + flow[2 * i + 1]; if (q < 15) continue; const p = plan.line[i]; for (let j = 1; j < p.length; j++) { const a = p[j - 1], b = p[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 14)); for (let k = 0; k < n; k++) { const e = a[0] + ((b[0] - a[0]) * (k + 0.5)) / n, m = a[1] + ((b[1] - a[1]) * (k + 0.5)) / n, c = Math.floor(e / B) * 1000 + Math.floor(m / B), o = P.get(c); o ? o.push(e, m, q * (l / n)) : P.set(c, [e, m, q * (l / n)]) } } }
    }
    // Road noise in front of the house, roughly in decibels. Houses in between are only guessed
    noise(e, n) { let E = 0; const x = Math.floor(e / B), y = Math.floor(n / B); for (let i = x - 1; i <= x + 1; i++) for (let j = y - 1; j <= y + 1; j++) { const l = this.noisy.get(i * 1000 + j); if (l) for (let k = 0; k < l.length; k += 3) { const d2 = (l[k] - e) ** 2 + (l[k + 1] - n) ** 2; if (d2 < 40000) { const d = Math.sqrt(d2); E += (l[k + 2] / (d2 + 60)) * (d > 25 ? Math.exp((25 - d) / 38) : 1) } } } return 48 + 10 * Math.log10(E / Math.PI + 1e-3) }
    loud(e, n) { const v = this.noise(e, n); return v < 55 ? 0 : v < 64 ? 1 : 2 }
    find(k, e, n) { let b = null, bd = 1e9; for (const o of this.by[k]) { const d = (o.e - e) ** 2 + (o.n - n) ** 2; if (d < bd) { bd = d; b = o } } if (!b) return null; const d = Math.sqrt(bd); return { ...b, d, min: walk(d) } }
    // How many of a kind within so many minutes on foot
    count(k, e, n, min) { const r = ((min * 78) / 1.3) ** 2; let c = 0; for (const o of this.by[k]) if ((o.e - e) ** 2 + (o.n - n) ** 2 < r) c++; return c }
    // The bus lines within some minutes, each with its nearest stop
    lines(e, n, min = 6) {
      const stops = this.by[0].filter((o) => walk(Math.hypot(o.e - e, o.n - n)) <= min).sort((a, b) => Math.hypot(a.e - e, a.n - n) - Math.hypot(b.e - e, b.n - n)), out = new Map()
      for (const o of stops) { if (!o.r) { o.r = new Set(); this.buses.lines.forEach((l, s) => { const p = l.p; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy || 1, k = clamp(((o.e - a[0]) * dx + (o.n - a[1]) * dy) / q, 0, 1); if (Math.hypot(a[0] + dx * k - o.e, a[1] + dy * k - o.n) < 20) { const r = this.lineOf(s); if (r >= 0) o.r.add(r); break } } }) } for (const r of o.r) if (!out.has(r)) out.set(r, o) }
      return out
    }
    lineOf(s) { this.of ||= (() => { const m = new Map(); for (let i = 0; i < this.D.tripS.length; i++) if (!m.has(this.D.tripS[i])) m.set(this.D.tripS[i], this.D.tripR[i]); return m })(); return this.of.get(s) ?? -1 }
    quarter(e, n) { let b = '', d = 1100; for (const [x, y, s] of this.D.meta.areas) { const v = Math.hypot(x - e, y - n); if (v < d) { d = v; b = s } } return b }
    /* ---- the map: how well does every place fit the wishes? 0 to 1 ---- */
    field(w) {
      if (this.fields[w]) return this.fields[w]
      const { W, H, S } = Near, f = new Float32Array(W * H), wish = WISH[w]
      if (!wish) for (let j = 0, i = 0; j < H; j++) for (let k = 0; k < W; k++, i++) { if (this.built && !this.built[i]) continue; f[i] = clamp((67 - this.noise((k + 0.5 - W / 2) * S, (j + 0.5 - H / 2) * S)) / 17, 0, 1) }
      else { const P = wish[0] < 0 ? [{ e: 0, n: 0 }] : this.by[wish[0]], X = Float32Array.from(P, (o) => o.e), Y = Float32Array.from(P, (o) => o.n), g = 1.3 / 78; for (let j = 0, i = 0; j < H; j++) for (let k = 0; k < W; k++, i++) { if (this.built && !this.built[i]) continue; const e = (k + 0.5 - W / 2) * S, n = (j + 0.5 - H / 2) * S; let d = 1e12; for (let q = 0; q < X.length; q++) { const v = (X[q] - e) ** 2 + (Y[q] - n) ** 2; if (v < d) d = v } f[i] = clamp(1 - (Math.sqrt(d) * g - wish[1]) / (wish[2] - wish[1]), 0, 1) } }
      return (this.fields[w] = f)
    }
    // Where houses stand. solid: the houses
    houses(solid) { const { W, H, S } = Near, b = (this.built = new Uint8Array(W * H)); for (let i = 0; i < solid.n; i++) { if (!solid.H[i]) continue; const q = i * 4, x = Math.floor((solid.boxes[q] + solid.boxes[q + 1]) / 2 / S + W / 2), y = Math.floor((solid.boxes[q + 2] + solid.boxes[q + 3]) / 2 / S + H / 2); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if (x + a >= 0 && x + a < W && y + c >= 0 && y + c < H) b[(y + c) * W + x + a] |= a || c ? 1 : 3 } }
    // wishes: a list. Gives the map and the quarters that fit best. Every wish counts, and the worst one counts double
    map(wishes) {
      const { W, H, S } = Near, F = wishes.map((w) => this.field(w)), out = new Float32Array(W * H); for (let i = 0; i < out.length; i++) { if (!this.built[i] || !F.length) continue; let s = 0, lo = 1; for (const f of F) { s += f[i]; lo = Math.min(lo, f[i]) } out[i] = (s + lo) / (F.length + 1) }
      // Compared with the whole city: 0.9 means better than nine houses out of ten
      { const l = []; for (let i = 0; i < out.length; i++) if (this.built[i] & 2) l.push(out[i]); this.order = Float32Array.from(l).sort(); for (let i = 0; i < out.length; i++) if (this.built[i]) out[i] = this.rank(out[i]) }
      const best = []; for (const [e, n, s] of this.D.meta.areas) { let a = 0, c = 0; const x = Math.floor(e / S + W / 2), y = Math.floor(n / S + H / 2), v = []; for (let q = -8; q <= 8; q++) for (let r = -8; r <= 8; r++) { if (q * q + r * r > 64) continue; const X = x + q, Y = y + r; if (X < 0 || Y < 0 || X >= W || Y >= H || !(this.built[Y * W + X] & 2)) continue; v.push(out[Y * W + X]) } if (v.length < 40) continue; v.sort((p, q) => q - p); const m = v.slice(0, v.length >> 1); a = m.reduce((p, q) => p + q, 0) / m.length; best.push({ s, e, n, v: a }) }
      best.sort((a, b) => b.v - a.v); const top = []; for (const b of best) if (top.length < 6 && !top.some((t) => t.s === b.s || Math.hypot(t.e - b.e, t.n - b.n) < 450)) top.push(b)
      return { out, top }
    }
    rank(v) { const l = this.order; let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; l[m] < v ? (a = m + 1) : (b = m) } return l.length ? a / l.length : 0 }
    score(wishes, e, n) { const { W, H, S } = Near, i = Math.floor(n / S + H / 2) * W + Math.floor(e / S + W / 2); let s = 0, lo = 1; for (const w of wishes) { const v = this.field(w)[i] || 0; s += v; lo = Math.min(lo, v) } return this.rank((s + lo) / (wishes.length + 1)) }
  }
  Near.W = 256; Near.H = 224; Near.S = 40
  Object.assign(MT, { Near, NEAR: { KINDS, WISH, KNOWN, RANK, walk } })
})()
