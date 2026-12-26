// Everything that drives. A simulation, not live traffic: how many cars there are and where they turn comes from the traffic brain, the
// buses come from the timetable of the city. All of them share one road. Every driver looks ahead and decides alone:
//  - distance and speed: the Intelligent Driver Model (Treiber, Hennecke, Helbing), every driver with an own temper
//  - lanes: MOBIL (Kesting, Treiber, Helbing): change if it helps and hurts nobody, and in time for the next turn
//  - junctions: lights, the rank of the street, who comes from the right, who turns left; a gap has to be long enough in seconds.
//    In a roundabout the ones inside go first. Nobody drives into a junction that has no room behind it
//  - people on a zebra crossing go first
//  - last of all, a look at what is really in front of the bonnet, whatever street it belongs to. So nothing drives through anything
;(function () {
  'use strict'
  const MT = window.MT, { clamp, mix, R } = MT, lin = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  const PAINT = 'eeeeea e6e6e3 f2f1ec c3c7ca b2b6b9 8d9296 5b6066 35393f 24272b 24272b 8a2f2a 33506f 4c5a50 b7a98a'.split(' ').map(lin), TAXI = lin('e8b21c'), COAT = 'b5443a 3d5a80 e0d8c8 4a4a4f 7a8b5c c98f4a 6d5a7a 2f3b45'.split(' ').map(lin)
  // front and rear end from the axles, wheelbase, width
  const KIND = { car: { fo: 0.86, ro: 0.92, wb: 2.62, w: 1.86, a: 1.8, b: 2.4 }, bus: { fo: 2.6, ro: 3.4, wb: 6, w: 2.6, a: 1.15, b: 1.9 } }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), soft = (t) => t * t * (3 - 2 * t)
  class Traffic {
    constructor(D, base) {
      const L = D.linkN.length, t = D.linkXY.length / 2
      Object.assign(this, { D, L, base, ways: [], out: [], cars: [], queue: new Map(), clock: 0, on: true })
      const nodes = D.nodeXY.length / 2; this.out = Array.from({ length: nodes }, () => [])
      let at = 0
      for (let i = 0; i < L; i++) {
        let e = 0, n = 0, s = 0; const p = []
        for (let j = 0; j < D.linkN[i]; j++, at++) { e += D.linkXY[at]; n += D.linkXY[t + at]; const x = e / 5, y = n / 5; if (j) s += Math.hypot(x - p[j - 1][0], y - p[j - 1][1]); p.push([x, y, s]) }
        const back = [...p].reverse().map(([x, y, q]) => [x, y, s - q]), f = D.linkL[i] & 15, b = D.linkL[i] >> 4
        for (const [q, k, o] of [[p, f, b], [back, b, f]]) { const m = this.ways.length, last = q.at(-1), pre = q.at(-2) || q[0]; this.ways.push({ p: q, len: Math.max(s, 1), lanes: k, other: o, from: m % 2 ? D.linkB[i] : D.linkA[i], to: m % 2 ? D.linkA[i] : D.linkB[i], light: D.nodeLight[m % 2 ? D.linkA[i] : D.linkB[i]], axis: Math.abs(last[0] - pre[0]) > Math.abs(last[1] - pre[1]) ? 0 : 1, e: p[p.length >> 1][0], n: p[p.length >> 1][1] }); if (k) this.out[this.ways[m].from].push(m) }
      }
      this.roads = this.ways.length
      this.flow = base[0].flow; this.time = base[0].time; this.level = 1; this.size = 1; this.learn()
    }
    // How the streets lie to each other: rank, roundabouts, height on flyovers, zebra crossings and bus stops
    learn() {
      const { D, ways, out } = this, V = D.linkV
      ways.forEach((w, m) => { const i = m >> 1; w.id = m; w.K = D.linkK[i]; w.v = clamp((V[i] || 40) / 3.6, 4, 22); w.rank = (4 - w.K) * 10 + Math.min(w.lanes, 3) + (w.other ? 0 : 1); w.zebra = []; w.stops = [] })
      // One-way pieces that keep turning left and come back to themselves are a roundabout
      const dir = (w, end) => { const p = w.p, a = end ? p.at(-2) : p[0], b = end ? p.at(-1) : p[1]; return Math.atan2(b[1] - a[1], b[0] - a[0]) }
      ways.forEach((w, m) => { if (!w.lanes || w.other || w.ring || w.len > 130) return; let k = m, len = 0, sum = 0; const chain = []; for (let i = 0; i < 18; i++) { const u = ways[k]; chain.push(k); len += u.len; if (len > 330) return; sum += wrap(dir(u, 1) - dir(u, 0)); let best = -1, top = -0.35; for (const q of out[u.to]) { const v = ways[q]; if (v.other || !v.lanes) continue; const t = wrap(dir(v, 0) - dir(u, 1)); if (t > top && t < 1.7) { top = t; best = q } } if (best < 0) return; sum += top; k = best; if (k === m) { if (sum > 5.2 && sum < 7.4) for (const q of chain) { ways[q].ring = true; ways[q].rank += 100 } return } } })
      if (MT.deckAt) for (const w of ways) { if (!w.lanes) continue; const n = Math.max(1, Math.round(w.len / 5)); let any = false, dark = null; const z = new Float32Array(n + 1); for (let i = 0; i <= n; i++) { const s = (w.len * i) / n, [x, y, dx, dy] = this.at(w, s), o = MT.deckAt(x + dy * 1.6, y - dx * 1.6, dx, dy); if (o > 0.05) { z[i] = o; any = true } if (MT.darkAt(x, y, dx, dy)) (dark ||= new Uint8Array(n + 1))[i] = 1 } if (any) w.z = z; if (dark) w.dark = dark }
      const G = 60, grid = new Map(); ways.forEach((w, m) => { if (!w.lanes) return; for (let s = 0; s <= w.len; s += 24) { const q = this.at(w, s), k = Math.floor(q[0] / G) * 1000 + Math.floor(q[1] / G), l = grid.get(k) || (grid.set(k, new Set()), grid.get(k)); l.add(m) } })
      this.nearWays = (x, y) => { const o = new Set(), a = Math.floor(x / G), b = Math.floor(y / G); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const m of grid.get((a + i) * 1000 + b + j) || []) o.add(m); return o }
      const on = (w, x, y) => { let b = 1e9, q; for (let i = 1; i < w.p.length; i++) { const u = w.p[i - 1], v = w.p[i], dx = v[0] - u[0], dy = v[1] - u[1], k = clamp(((x - u[0]) * dx + (y - u[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(u[0] + dx * k - x, u[1] + dy * k - y); if (d < b) { b = d; const l = Math.hypot(dx, dy) || 1; q = [d, u[2] + k * l, dx / l, dy / l] } } return q }
      // An avenue with two separate halves: the lanes start from the middle between them, so that nobody drives on the other side
      for (const w of ways) { if (!w.lanes || w.other || w.ring || w.len < 8) continue; const p = this.at(w, w.len / 2); let left = 1e9; for (const m of this.nearWays(p[0], p[1])) { const u = ways[m]; if (u === w || u.other || !u.lanes) continue; const q = on(u, p[0], p[1]); if (q[0] > 22 || q[0] < 1 || q[2] * p[2] + q[3] * p[3] > -0.9) continue; const f = this.at(u, q[1]), side = -(f[0] - p[0]) * p[3] + (f[1] - p[1]) * p[2]; if (side > 0) left = Math.min(left, side) } const half = this.lanesOf(w) * 1.55, k = (w.lanes / 2) * 3.1; if (left < 1e9) w.off = clamp(k + 0.35 - left / 2, 0, 4.5) }
      const ints = (b) => { try { return new Int16Array(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer) } catch { return [] } }, Z = ints(window.EXTRA || ''), S = ints(window.SIGNS || '')
      this.zebras = []; for (let i = 0; i < Z.length; i += 4) { const x = Z[i] * 0.2, y = Z[i + 1] * 0.2, a = Z[i + 2] * 1e-4, z = { x, y, a, w: Z[i + 3] * 0.01, on: [], next: 0, busy: 0 }; let lit = false; for (const m of this.nearWays(x, y)) { const w = ways[m], q = on(w, x, y); if (q[0] < 5 && Math.abs(q[2] * Math.cos(a) + q[3] * Math.sin(a)) > 0.75) { if (w.light && w.len - q[1] < 26 || ways[m ^ 1]?.light && q[1] < 26) lit = true; z.on.push([m, q[1]]) } } if (!z.on.length || lit) continue; for (const [m, s] of z.on) ways[m].zebra.push({ s, z }); this.zebras.push(z) }
      for (let i = 0; i < S.length; i += 4) { if (S[i + 3] !== 6) continue; const x = S[i] * 0.2, y = S[i + 1] * 0.2, a = S[i + 2] * 1e-4; let b = null, d = 16; for (const m of this.nearWays(x, y)) { const q = on(ways[m], x, y); if (q[0] < d && q[2] * Math.cos(a) + q[3] * Math.sin(a) > 0.7) { d = q[0]; b = [m, q[1]] } } if (b) { const w = ways[b[0]], s = clamp(b[1], 14, Math.max(14, w.len - 14)); if (w.len > 30 && !w.stops.some((v) => Math.abs(v - s) < 60)) w.stops.push(s) } }
      for (const w of ways) w.stops.sort((a, b) => a - b)
    }
    height(w, s) { const z = w.z; if (!z) return 0; const x = clamp((s / w.len) * (z.length - 1), 0, z.length - 1.001), i = Math.floor(x); return z[i] + (z[i + 1] - z[i]) * (x - i) }
    hidden(c) { const d = this.ways[c.m].dark; return d ? d[Math.round((clamp(c.s, 0, this.ways[c.m].len) / this.ways[c.m].len) * (d.length - 1))] : 0 }
    // The four stored hours, mixed for any minute of the day; how lively the city is follows a usual day
    hour(minutes) {
      const h = minutes / 60, key = [[0, 3, 0.35], [5, 3, 0.22], [7, 0, 0.75], [8.2, 0, 1], [10, 1, 0.9], [13, 1, 1], [16, 1, 0.95], [17.5, 2, 1], [19.5, 2, 0.9], [22.5, 3, 1], [24, 3, 0.35]]
      let i = 0; while (i < key.length - 2 && h >= key[i + 1][0]) i++
      const a = key[i], b = key[i + 1], k = (h - a[0]) / (b[0] - a[0])
      return { set: k < 0.5 ? a[1] : b[1], level: mix(a[2], b[2], k) }
    }
    use(minutes, own) { const { set, level } = this.hour(minutes); this.set = set; this.level = level; const s = own || this.base[set]; if (this.flow !== s.flow) { this.flow = s.flow; this.time = s.time; this.picked = null; for (const c of this.cars) if (!c.path && c.t === undefined && c.next >= 0 && !(this.flow[c.next] > 0)) this.choose(c) } }
    // New streets by the visitor
    extra(list, X) { this.into = null; this.ways.length = this.roads; for (const o of this.out) for (let i = o.length - 1; i >= 0; i--) if (o[i] >= this.roads) o.splice(i, 1); for (const [a, b] of list) for (const [u, v] of [[a, b], [b, a]]) { const p = [[...X(u), 0], [...X(v), 0]], l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]); p[1][2] = l; const m = this.ways.length; this.ways.push({ id: m, p, len: l, lanes: 1, other: 1, from: u, to: v, light: this.D.nodeLight[v], axis: 0, e: (p[0][0] + p[1][0]) / 2, n: (p[0][1] + p[1][1]) / 2, K: 2, v: 12, rank: 21, zebra: [], stops: [] }); this.out[u].push(m) } this.cars = this.cars.filter((c) => c.m < this.roads && c.next < this.roads); this.picked = null }
    near(e, n, r) { // the streets around the view, with the number of cars that belong there
      const list = [], sum = []; let s = 0
      for (let m = 0; m < this.ways.length; m++) { const w = this.ways[m], f = this.flow[m]; if (!f || f < 3 || Math.abs(w.e - e) > r + 150 || Math.abs(w.n - n) > r + 150 || Math.hypot(w.e - e, w.n - n) > r + w.len / 2) continue; s += (f * Math.min(this.time[m], (w.len / w.v) * 3 + 20)) / 3600; list.push(m); sum.push(s) }
      this.picked = { e, n, r, list, sum, all: s }
    }
    at(w, s) { const p = w.p; let i = 1; while (i < p.length - 1 && p[i][2] < s) i++; const a = p[i - 1], b = p[i] || a, l = b[2] - a[2] || 1, k = clamp((s - a[2]) / l, 0, 1), dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, dx, dy] }
    side(w, lane) { const W = 3.1; return w.other ? (lane + 0.5) * W + 0.1 : (lane + 0.5 - w.lanes / 2) * W + (w.off || 0) }
    lanesOf(w) { return Math.max(1, Math.min(w.lanes, 3)) }
    // Two directions share 44 seconds, with three seconds between them when nobody goes
    green(w) { const t = (this.clock + (w.to * 7.3) % 44) % 44; return w.axis ? t > 22 && t < 41 : t < 19 }
    // Seconds until this light turns red
    left(w) { const t = (this.clock + (w.to * 7.3) % 44) % 44; return (w.axis ? 41 : 19) - t }
    spot(w, lane, s) { const [x, y, dx, dy] = this.at(w, clamp(s, 0, w.len)), f = this.side(w, lane); return [x + dy * f, y - dx * f, dx, dy] }
    inset(w) { return Math.min(w.light ? 9 : 7, w.len * 0.32) }
    key(m, lane) { return m * 4 + lane }
    in(node) { if (!this.into) { this.into = Array.from({ length: this.out.length }, () => []); this.ways.forEach((w, m) => { if (w.lanes) this.into[w.to].push(m) }) } return this.into[node] }
    /* ---- where to ---- */
    // Chosen early, so that the driver can take the right lane. A bus knows its way from the timetable
    choose(c) {
      const w = this.ways[c.m]; c.next = -1; c.bend = null; c.want = null
      if (c.path) { if (c.i + 1 < c.path.length) c.next = c.path[c.i + 1] }
      else { const o = this.out[w.to]; let s = 0; const ok = (m) => this.ways[m].to !== w.from || o.length === 1; for (const m of o) if (ok(m)) s += this.flow[m] || 0; if (!s) return; let v = Math.random() * s; for (const m of o) if (ok(m)) { v -= this.flow[m] || 0; if (v <= 0) { c.next = m; break } } }
      if (c.next < 0) return
      const n = this.ways[c.next], a = this.at(w, w.len), b = this.at(n, 0), turn = Math.atan2(a[2] * b[3] - a[3] * b[2], a[2] * b[2] + a[3] * b[3]), k = this.lanesOf(w)
      c.turn = turn > 0.5 ? 1 : turn < -0.5 ? -1 : 0; c.want = k === 1 ? null : c.turn > 0 ? [0, 0] : c.turn < 0 ? [k - 1, k - 1] : [0, k - 1]
      this.bend(c)
    }
    // The path over the junction: a soft curve from lane to lane
    bend(c) {
      const w = this.ways[c.m], n = this.ways[c.next], N = this.lanesOf(n), K = this.lanesOf(w), lane = c.turn > 0 ? 0 : c.turn < 0 ? N - 1 : clamp(K === N ? c.lane : c.lane === K - 1 ? N - 1 : c.lane, 0, N - 1), a = this.spot(w, c.lane, w.len - this.inset(w)), b = this.spot(n, lane, this.inset(n))
      const cross = a[2] * b[3] - a[3] * b[2], dot = a[2] * b[2] + a[3] * b[3], gap = Math.hypot(b[0] - a[0], b[1] - a[1]), k = gap * (dot < -0.3 ? 0.62 : 0.4), p = [[a[0], a[1]], [a[0] + a[2] * k, a[1] + a[3] * k], [b[0] - b[2] * k, b[1] - b[3] * k], [b[0], b[1]]], q = []; let len = 0
      for (let i = 0; i <= 10; i++) { const t = i / 10, u = 1 - t, z = [0, 1].map((g) => u * u * u * p[0][g] + 3 * u * u * t * p[1][g] + 3 * u * t * t * p[2][g] + t * t * t * p[3][g]); if (i) len += Math.hypot(z[0] - q[i - 1][0], z[1] - q[i - 1][1]); q.push([...z, len]) }
      // As fast as the curve allows: about 2 m/s² to the side
      const ang = Math.abs(Math.atan2(cross, dot)), r = ang < 0.15 ? 400 : len / ang; c.bend = { q, len: Math.max(len, 0.5), lane, own: c.lane, v: clamp(Math.sqrt(2.1 * r), 3, 22), node: w.to }
    }
    // Do two paths over a junction meet? How far along each of them, or null
    meet(a, b) { let best = 2.7, r = null; for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) { const d = Math.hypot(a[i][0] - b[j][0], a[i][1] - b[j][1]); if (d < best) { best = d; r = [a[i][2], b[j][2]] } } return r }
    /* ---- one step ---- */
    update(dt, view, max, size = 1) {
      this.size = size; let t = Math.min(dt, 0.4); const n = Math.max(1, Math.ceil(t / 0.07)); for (let i = 0; i < n; i++) this.step(t / n, view, max, size, i === 0)
    }
    len(c) { return (c.k.fo + c.k.wb + c.k.ro) * c.f }
    step(dt, view, max, size, first) {
      this.clock += dt
      const reach = clamp(view.d * 1.5 + 260, 420, 3000)
      if (first) this.people(dt, view, reach)
      if (first) this.come(dt, view, max, size, reach)
      // Who drives where, the first one first. Whoever changes lanes counts in both
      const queue = this.queue, { ways } = this; queue.clear(); const bends = (this.bends = new Map())
      const put = (k, c) => { const q = queue.get(k); q ? q.push(c) : queue.set(k, [c]) }
      for (const c of this.cars) { c.f = c.scale * size; c.pos = c.t === undefined ? c.s : ways[c.m].len - this.inset(ways[c.m]) + c.t * c.bend.len; put(this.key(c.m, c.lane), c); if (c.shift < 0.7 && c.was !== c.lane) put(this.key(c.m, c.was), c); if (c.t !== undefined) { const l = bends.get(c.bend.node); l ? l.push(c) : bends.set(c.bend.node, [c]) } }
      for (const q of queue.values()) if (q.length > 1) q.sort((a, b) => b.pos - a.pos)
      this.hash()
      for (const c of this.cars) this.think(c, dt)
      for (const c of this.cars) this.move(c, dt)
    }
    // The last one in this lane, also when its nose is already on the next junction: a bus is long
    tail(m, lane) { const q = this.queue.get(this.key(m, lane)); if (q) for (let i = q.length - 1; i >= 0; i--) if (q[i].m === m && !(q[i].t === undefined && q[i].s < 0)) return q[i] }
    // The Intelligent Driver Model: how hard to press the pedal for a wish speed and one thing ahead
    idm(c, v0, gap, dv) { const v = c.v, a = c.A, b = c.B, free = v <= v0 ? 1 - (v / Math.max(v0, 0.3)) ** 4 : -Math.min(1, (b / a) * (1 - v0 / Math.max(v, 0.1)) * 1.6) * (b / a); if (gap > 400) return a * free; const need = c.jam + Math.max(0, v * c.T + (v * dv) / (2 * Math.sqrt(a * b))); return a * (Math.min(free, 1) - (need / Math.max(gap, 0.25)) ** 2) }
    think(c, dt) {
      const { ways } = this, w = ways[c.m], q = this.queue.get(this.key(c.m, c.lane)), front = c.k.fo * c.f, end = w.len - this.inset(w); let v0 = Math.min(w.v, c.path ? 13.5 : 99) * c.temper, acc = 99, why = ''
      const look = (gap, v, what) => { const a = this.idm(c, v0, Math.max(gap, 0.02), c.v - v); if (a < acc) { acc = a; why = what } }
      const stop = (gap, what) => look(gap + c.jam * 0.75, 0, what)
      if (c.dwell > 0) { c.dwell -= dt; c.acc = -3; c.why = 'stop'; if (c.dwell <= 0) c.halt = null; return }
      // Who is in front, in this lane
      let lead = null; if (q) { const i = q.indexOf(c); if (i > 0) lead = q[i - 1] }
      if (lead && !(lead.t !== undefined && c.t === undefined && lead.next !== c.next && lead.t * lead.bend.len > this.len(lead) + 1)) look(lead.pos - (lead.k.wb + lead.k.ro) * lead.f - c.pos - front, lead.v, 'lead')
      const left = c.t === undefined ? end - c.s : 0
      if (c.next < 0) { if (c.path || left < 30) { c.out = true } c.acc = acc === 99 ? this.idm(c, v0, 1e3, 0) : acc; return }
      const n = ways[c.next], tail = this.tail(c.next, c.bend.lane), room = tail ? tail.pos - (tail.k.wb + tail.k.ro) * tail.f - this.inset(n) : 1e3
      if (c.t !== undefined) {
        v0 = Math.min(v0, c.bend.v)
        if (tail) look((1 - c.t) * c.bend.len + room - front, tail.v, 'tail')
        for (const o of this.bends.get(c.bend.node) || []) if (o !== c && o.t !== undefined && o.next === c.next && o.bend.lane === c.bend.lane) { const mine = (1 - c.t) * c.bend.len, his = (1 - o.t) * o.bend.len; if (his < mine || (his === mine && o.id < c.id)) look(mine - his - (o.k.wb + o.k.ro) * o.f - front, o.v, 'merge') }
      } else {
        // Slow down in time for the curve
        if (left < 90) v0 = Math.min(v0, Math.sqrt(c.bend.v ** 2 + 2 * 1.4 * Math.max(0, left - 1)))
        const brake = (c.v * c.v) / (2 * c.B * 0.8) + 9 + front
        if (left < brake + 6) {
          if (tail) look(left + c.bend.len + room - front, tail.v, 'tail')
          const no = this.may(c, w, n, left, room)
          if (no) { stop(left - front, no); if (c.v < 0.5 && left < front + 6) c.wait += dt } else c.wait = Math.max(0, c.wait - dt * 0.5)
          if (c.wait > 60 && !c.path) c.out = true
        }
        // People on the crossing, or about to step onto it
        for (const { s, z } of w.zebra) { const d = s - 2.6 - c.s - front; if (z.busy && d > -1.2 && d < brake + 10 && (d > (c.v * c.v) / (2 * 4.2) - 1 || c.v < 1)) stop(d, 'zebra') }
        if (c.path) this.service(c, w, stop)
      }
      // What is really there, whatever street it belongs to
      const o = this.ahead(c, lead); if (o) look(o[0], o[1], 'near')
      acc = Math.min(acc, this.idm(c, v0, 1e3, 0)); c.acc = clamp(acc, -8, c.A); c.why = why
      if (c.t === undefined && w.lanes > 1) this.lanes(c, w, left, dt)
    }
    // May this driver enter the junction now?
    may(c, w, n, left, room) {
      const L = this.len(c), node = c.bend.node, lit = w.light
      if (lit) { if (!this.green(w)) return 'red'; if (left > 4 && left / Math.max(c.v, 2) > this.left(w) + 1.5) return 'red' }
      const flowing = tail_(this, c)?.v || 0; if (room + flowing * 2.2 < L + 0.8 && !w.ring) return 'full' // do not block the box
      if (room < 1) return 'full'
      if (left < 14 && this.taken(c, n, L)) return 'cross'
      const mine = (d) => (left + d) / clamp(c.v + 1.2, 2.2, c.bend.v + 0.5)
      for (const o of this.bends.get(node) || []) { if (o === c || o.t === undefined || !o.bend || o.bend.node !== node || (o.m === c.m && o.lane === c.lane)) continue; if (o.next === c.next && o.bend.lane === c.bend.lane) { if (o.t * o.bend.len < o.bend.len * 0.92) { const d = (1 - o.t) * o.bend.len; if (left + c.bend.len - d < L + 3) return 'cross' } continue } const x = this.meet(c.bend.q, o.bend.q); if (x && o.t * o.bend.len - (o.k.wb + o.k.ro) * o.f < x[1] + 1.4) return 'cross' }
      if (c.wait > 26) return '' // somebody has to be the first
      const impatient = clamp(c.wait / 14, 0, 1) * 1.6, need = c.gapTime - impatient, a = this.at(w, w.len)
      for (const m of this.in(node)) {
        if (m === c.m) continue; const u = ways_(this)[m]; if (lit && u.light && !this.green(u)) continue
        for (let lane = 0; lane < this.lanesOf(u); lane++) {
          const q = this.queue.get(this.key(m, lane)); if (!q) continue; let f = null; for (const o of q) if (o.t === undefined && o.m === m) { f = o; break } if (!f || !f.bend) continue
          const x = f.next === c.next ? (f.bend.lane === c.bend.lane ? [c.bend.len, f.bend.len] : null) : this.meet(c.bend.q, f.bend.q); if (!x) continue
          const b = this.at(u, u.len), cos = a[2] * b[2] + a[3] * b[3], right = a[2] * b[3] - a[3] * b[2] > 0.3 // he comes from my right
          let first = u.rank - w.rank; if (Math.abs(first) < 4) first = 0
          if (!first) { if (cos < -0.6) first = (c.turn > 0 ? 1 : 0) - (f.turn > 0 ? 1 : 0); else if (right) first = 1; else if (a[2] * b[3] - a[3] * b[2] < -0.3) first = -1 }
          if (first <= 0) continue
          const far = u.len - this.inset(u) - f.s - f.k.fo * f.f; if (f.v < 0.6 && (f.why === 'full' || f.why === 'zebra' || f.why === 'stop' || f.wait > 6 || far > 12)) continue
          const his = (far + x[1]) / Math.max(f.v, 1.5), me = mine(x[0]) + L / 7; if (his < me + need && his > -1 && far < 75) return 'yield'
        }
      }
      return ''
    }
    // Is somebody standing on the path over the junction, also one from the junction next door?
    taken(c, n, L) {
      const q = c.bend.q, W = (c.k.w * c.f) / 2 + 0.25, pts = []; for (let i = 1; i <= 10; i++) pts.push([q[i][0], q[i][1], q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]]); const s0 = this.inset(n); for (let d = 2.5; d < Math.min(L, n.len - s0); d += 2.5) pts.push(this.spot(n, c.bend.lane, s0 + d))
      const seen = (this.look ||= new Set()); seen.clear(); let hit = false
      const m = pts[5]; for (const p of [m, pts.at(-1)]) this.around(p[0], p[1], (o) => seen.add(o))
      for (const o of seen) { if (o === c || hit || Math.abs((o.z || 0) - (c.z || 0)) > 2.5 || (o.m === c.m && o.t === undefined)) continue; const ca = Math.cos(o.a), sa = Math.sin(o.a), h = this.len(o) / 2 + W, w = (o.k.w * o.f) / 2 + W; for (const [x, y, dx, dy] of pts) { const X = x - o.x, Y = y - o.y; if (Math.abs(X * ca + Y * sa) < h && Math.abs(-X * sa + Y * ca) < w) { const l = Math.hypot(dx, dy) || 1, cos = (dx * ca + dy * sa) / l; if (cos < 0.8 || (o.v < 0.4 && o.next !== c.next && o.m !== c.next)) { hit = true; break } } } }
      return hit
    }
    // A bus and its stops. The stop is on the right, people get in and out, then it goes on
    service(c, w, stop) {
      if (c.halt === null || c.halt === undefined) { const s = w.stops.find((s) => s > c.s + 2 + c.k.fo * c.f && !(c.done === c.m * 1e4 + Math.round(s))); c.halt = s === undefined ? null : s; if (c.halt === null) return }
      const d = c.halt - c.s - c.k.fo * c.f; if (d < -4 || c.halt > w.len) { c.halt = null; return }
      if (d < 70) { stop(d, 'stop'); if (w.lanes > 1 && c.want) c.want = [this.lanesOf(w) - 1, this.lanesOf(w) - 1] }
      if (d < 2.6 && c.v < 0.35) { c.dwell = 9 + Math.random() * 9; c.done = c.m * 1e4 + Math.round(c.halt); if (c.want) c.want = c.turn > 0 ? [0, 0] : c.turn < 0 ? c.want : [0, this.lanesOf(w) - 1] }
    }
    /* ---- lanes: MOBIL ---- */
    lanes(c, w, left, dt) {
      if (c.shift < 1 || left < 22 + this.len(c) + c.v) { if (left < 26 && c.want && c.lane !== clamp(c.lane, ...c.want) && !c.path) this.other(c, w); return }
      if ((c.idea -= dt) > 0) return; c.idea = 0.5 + Math.random() * 0.4
      const N = this.lanesOf(w), must = c.want && (c.lane < c.want[0] ? 1 : c.lane > c.want[1] ? -1 : 0); let best = 0, top = 0.35
      for (const g of [-1, 1]) {
        const lane = c.lane + g; if (lane < 0 || lane >= N || (must && g !== must) || (!must && c.want && (lane < c.want[0] || lane > c.want[1]) && left < 160)) continue
        const q = this.queue.get(this.key(c.m, lane)) || []; let a = null, b = null; for (const o of q) { if (o === c) continue; if (o.pos >= c.pos) a = o; else { b = o; break } }
        const ga = a ? a.pos - (a.k.wb + a.k.ro) * a.f - c.pos - c.k.fo * c.f : 1e3, gb = b ? c.pos - (c.k.wb + c.k.ro) * c.f - b.pos - b.k.fo * b.f : 1e3; if (ga < 1.5 + c.v * 0.3 || gb < 1.5 + (b ? Math.max(0, b.v - c.v) * 1.2 + b.v * 0.25 : 0)) continue
        const v0 = w.v * c.temper, mine = a ? this.idm(c, v0, ga, c.v - a.v) : this.idm(c, v0, 1e3, 0), his = b ? this.idm(b, w.v * b.temper, gb, b.v - c.v) : 0; if (his < (must ? -4 : -2)) continue
        const win = must ? 1 + 60 / Math.max(left, 20) : mine - c.acc + c.polite * Math.min(0, his) - (g < 0 ? 0 : -0.05); if (win > top) { top = win; best = g }
      }
      if (best) { c.was = c.lane; c.lane += best; c.shift = 0; this.bend(c) }
    }
    // Too late for the lane: then the driver goes where this lane goes
    other(c, w) { const o = this.out[w.to].filter((m) => this.flow[m] > 0 && this.ways[m].to !== w.from), a = this.at(w, w.len), N = this.lanesOf(w); let best = -1, top = -1; for (const m of o) { const b = this.at(this.ways[m], 0), t = Math.atan2(a[2] * b[3] - a[3] * b[2], a[2] * b[2] + a[3] * b[3]), k = t > 0.5 ? 1 : t < -0.5 ? -1 : 0, ok = k === 0 || (k > 0 ? c.lane === 0 : c.lane === N - 1); if (ok && this.flow[m] > top) { top = this.flow[m]; best = m; c.turn = k } } if (best >= 0) c.next = best; c.want = null; this.bend(c) }
    /* ---- the eyes: what is really in front ---- */
    hash() { const h = (this.cellsOf ||= new Map()); h.clear(); for (const c of this.cars) { if (c.x === undefined) continue; const k = Math.floor(c.x / 18) * 4096 + Math.floor(c.y / 18), l = h.get(k); l ? l.push(c) : h.set(k, [c]) } }
    around(x, y, fn) { const a = Math.floor(x / 18), b = Math.floor(y / 18); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.cellsOf.get((a + i) * 4096 + b + j); if (l) for (const o of l) fn(o) } }
    ahead(c, lead) {
      if (c.x === undefined) return null
      const ca = Math.cos(c.a), sa = Math.sin(c.a), half = this.len(c) / 2, W = (c.k.w * c.f) / 2, far = 3 + c.v * 1.5 + (c.v * c.v) / 7; let best = null
      const bend = c.t !== undefined ? c.turn * Math.min(1, 6 / Math.max(4, c.bend.len / 2)) * 0.09 : 0
      this.around(c.x + ca * Math.min(far, 10), c.y + sa * Math.min(far, 10), (o) => {
        if (o === c || o === lead || Math.abs((o.z || 0) - (c.z || 0)) > 2.5) return
        const dx = o.x - c.x, dy = o.y - c.y, f0 = dx * ca + dy * sa; if (f0 < 0.3 || f0 > far + half + 9) return
        const s0 = -dx * sa + dy * ca, cr = Math.cos(o.a - c.a), sr = Math.sin(o.a - c.a), h = this.len(o) / 2, w = (o.k.w * o.f) / 2
        // The four corners of the other one, seen from here
        let near = 1e9; for (let i = 0; i <= 4; i++) for (const e of [-1, 1]) { const u = (-1 + i / 2) * h, f = f0 + u * cr - e * w * sr, s = s0 + u * sr + e * w * cr - bend * f * f * 0.5; if (f > half - 0.4 && Math.abs(s) < W + 0.12 && f - half < near) near = f - half }
        if (near > far) return
        const v = Math.max(0, o.v * cr); if (!best || near < best[0]) { best = [near, v]; c.block = o }
      })
      return best
    }
    /* ---- moving ---- */
    move(c, dt) {
      const { ways } = this, w0 = ways[c.m]
      c.v = Math.max(0, c.v + c.acc * dt); if (c.acc < 0 && c.v < 0.06) c.v = 0
      const jam = c.v < 0.2 && c.why === 'near' && c.block && (Math.cos(c.block.a - c.a) < 0.8 || c.t !== undefined || c.block.block === c); c.stuck = jam ? c.stuck + dt : Math.max(0, c.stuck - 4 * dt); if (c.stuck > 6.5) { const o = c.path ? c.block : c; if (o && !o.path && !o.held && !o.out) { o.out = true; this.knots = (this.knots || 0) + 1 } if (c.path && c.stuck > 15) c.out = true } // a knot that does not open: one of them leaves the picture
      c.brake = mix(c.brake, c.acc < -0.9 || (c.v < 0.15 && c.why) ? 1 : 0, 1 - Math.exp(-dt * 9)); c.shift = Math.min(1, c.shift + dt / (c.path ? 3.6 : 2.6) * clamp(c.v / 4, 0.15, 1))
      const go = c.v * dt
      if (c.t === undefined) { c.s += go; const end = w0.len - this.inset(w0); if (c.s >= end) { if (c.next < 0) { c.out = true; c.s = Math.min(c.s, w0.len) } else { const over = c.s - end; c.s = end; const n = ways[c.next], t = this.tail(c.next, c.bend.lane), no = this.may(c, w0, n, 0, t ? t.pos - (t.k.wb + t.k.ro) * t.f - this.inset(n) : 1e3); if (no && !(no === 'red' && this.left(w0) > -2.2 && c.v > 3)) c.v = 0; else { c.slip = (mix(this.side(w0, c.was), this.side(w0, c.lane), soft(c.shift)) - this.side(w0, c.lane)); c.t = over / c.bend.len; c.was = c.lane; c.shift = 1; const l = this.bends.get(c.bend.node); l ? l.push(c) : this.bends.set(c.bend.node, [c]) } } } } else c.t += go / c.bend.len
      if (c.t >= 1) { const over = (c.t - 1) * c.bend.len; c.m = c.next; c.lane = c.was = c.bend.lane; c.s = this.inset(ways[c.m]) + over; c.t = undefined; c.wait = 0; c.halt = undefined; if (c.path) c.i++; this.choose(c) }
      // The front axle follows the lane, the rear axle is drawn behind it, as on a real car
      const w = ways[c.m]; let X, Y, dx, dy, z; if (c.slip) { c.slip *= Math.exp(-c.v * dt * 0.16); if (Math.abs(c.slip) < 0.01) c.slip = 0 } const sway = c.sway + (c.slip || 0)
      if (c.t === undefined) { const p = this.at(w, c.s), k = soft(c.shift), f = mix(this.side(w, c.was), this.side(w, c.lane), k) + sway + (c.pull || 0); X = p[0] + p[3] * f; Y = p[1] - p[2] * f; dx = p[2]; dy = p[3]; z = this.height(w, c.s) }
      else { const q = c.bend.q, s = clamp(c.t, 0, 1) * c.bend.len; let i = 1; while (i < 10 && q[i][2] < s) i++; const a = q[i - 1], b = q[i], l = b[2] - a[2] || 1, f = clamp((s - a[2]) / l, 0, 1), k = 1 - c.t; dx = (b[0] - a[0]) / l; dy = (b[1] - a[1]) / l; X = mix(a[0], b[0], f) + dy * sway; Y = mix(a[1], b[1], f) - dx * sway; z = mix(this.height(w, w.len - this.inset(w)), this.height(ways[c.next], this.inset(ways[c.next])), c.t) }
      if (c.path) { const near = c.halt && c.t === undefined && c.halt - c.s < 26 ? 1 : 0; c.pull = (c.pull || 0) + ((near || c.dwell > 0 ? 0.55 : 0) - (c.pull || 0)) * (1 - Math.exp(-dt * 0.9)) }
      const wb = c.k.wb * c.f
      if (c.rx === undefined || Math.hypot(X - c.fx, Y - c.fy) > 14) { c.rx = X - dx * wb; c.ry = Y - dy * wb; c.fz = z }
      let ax = X - c.rx, ay = Y - c.ry; const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l; c.rx = X - ax * wb; c.ry = Y - ay * wb; c.fx = X; c.fy = Y; c.a = Math.atan2(ay, ax)
      const back = ((c.k.wb + c.k.ro - c.k.fo) / 2) * c.f; c.x = X - ax * back; c.y = Y - ay * back
      if (w.z || c.z) { const zr = c.t === undefined ? this.height(w, c.s - wb) : z, g = clamp((z - zr) / wb, -0.14, 0.14); c.climb = (c.climb || 0) + (Math.atan(g) - (c.climb || 0)) * (1 - Math.exp(-dt * 8)); c.z = z - Math.sin(c.climb) * back } else c.climb = 0
    }
    /* ---- coming and going ---- */
    clear(m, lane, s, len, pad) { const q = this.queue.get(this.key(m, lane)); if (q) for (const o of q) { if (o.m !== m) continue; const g = o.s > s ? o.s - (o.k.wb + o.k.ro) * o.f - s : s - len - o.s; if (g < pad) return false } const p = this.spot(this.ways[m], lane, s - len / 2); let ok = true; if (this.cellsOf) this.around(p[0], p[1], (o) => { if (Math.hypot(o.x - p[0], o.y - p[1]) < (len + this.len(o)) / 2 + 0.5 && Math.abs(-(o.x - p[0]) * p[3] + (o.y - p[1]) * p[2]) < 2.4) ok = false }); return ok }
    make(o) { const r = Math.random, bold = r(); return Object.assign({ id: (this.id = (this.id || 0) + 1), t: undefined, size: 0, scale: 1, f: this.size, shift: 1, wait: 0, stuck: 0, acc: 0, brake: 0, idea: r(), k: KIND.car, temper: 0.84 + bold * 0.30, T: 1.55 - bold * 0.65, A: 1.4 + bold * 0.9, B: 2.0 + bold * 0.8, jam: 1.6 + r() * 0.9, gapTime: 2.6 - bold * 1.1, polite: 0.15 + r() * 0.35, sway: (r() - 0.5) * 0.3 }, o) }
    come(dt, view, max, size, reach) {
      const pk = this.picked; if (!pk || Math.hypot(pk.e - view.e, pk.n - view.n) > reach * 0.12 || Math.abs(pk.r - reach) > reach * 0.15) this.near(view.e, view.n, reach)
      const { list, sum, all } = this.picked, want = this.on ? Math.min(max, (all * this.level * 0.52) / size ** 1.1) : 0, keep = []; let n = 0; for (const c of this.cars) if (!c.path) n++; let extra = n - want
      for (const c of this.cars) {
        const far = Math.hypot((c.x ?? view.e) - view.e, (c.y ?? view.n) - view.n) > reach * (c.path ? 1.45 : 1.25) && !c.held, gone = !c.path && !(this.flow[c.m] > 0)
        if (!c.out && (far || gone || (!c.path && extra > want * 0.06 + 4 && !c.held && Math.random() < dt * 0.9))) { c.out = true; extra-- }
        if (c.out && c.held && !gone) c.out = false
        if (c.out) { c.size -= dt * (far || gone ? 4 : 1.6); if (c.size <= 0) continue } else c.size = Math.min(1, c.size + dt * 1.6)
        keep.push(c)
      }
      this.cars = keep; n = 0; for (const c of keep) if (!c.path) n++
      for (let i = 0, k = Math.min(this.fresh ? 40 : 6000, (want - n) * 1.6); i < k && list.length && n < want; i++) {
        const v = Math.random() * all; let a = 0, b = sum.length - 1; while (a < b) { const m = (a + b) >> 1; sum[m] < v ? (a = m + 1) : (b = m) }
        const m = list[a], w = this.ways[m], lane = Math.floor(Math.random() * this.lanesOf(w)), L = 4.4 * size, s = L + Math.random() * (w.len - this.inset(w) - L); if (s < L || s > w.len - this.inset(w) || !this.clear(m, lane, s, L, 3 + size)) continue
        const c = this.make({ m, s, lane, was: lane, v: w.v * 0.55, paint: Math.random() < 0.07 ? TAXI : PAINT[Math.floor(Math.random() * PAINT.length)] }); this.choose(c); this.add(c); n++
      }
      this.fresh = true
      this.buses?.come(this, dt, view, size, reach)
    }
    add(c) { this.cars.push(c); const k = this.key(c.m, c.lane), q = this.queue.get(k); q ? q.push(c) : this.queue.set(k, [c]); const p = this.spot(this.ways[c.m], c.lane, c.s); c.f = c.scale * this.size; c.pos = c.s; c.a = Math.atan2(p[3], p[2]); const b = ((c.k.wb + c.k.ro - c.k.fo) / 2) * c.f; c.x = p[0] - p[2] * b; c.y = p[1] - p[3] * b; c.z = this.height(this.ways[c.m], c.s); if (this.cellsOf) { const h = Math.floor(c.x / 18) * 4096 + Math.floor(c.y / 18), l = this.cellsOf.get(h); l ? l.push(c) : this.cellsOf.set(h, [c]) } }
    /* ---- people who cross ---- */
    people(dt, view, reach) {
      if (this.alone) { this.walkers = []; for (const z of this.zebras) z.busy = 0; return } // nobody is drawn on foot in the real city
      const W = (this.walkers ||= []), lively = this.level * (this.set === 3 ? 0.4 : 1), near = Math.min(reach, 620)
      for (const z of this.zebras) { z.busy = 0; if (Math.abs(z.x - view.e) > near || Math.abs(z.y - view.n) > near || view.d > 1400) continue; if ((z.next -= dt) < 0) { z.next = (7 + Math.random() * 26) / Math.max(0.2, lively); if (W.length < 90 && this.on) { const n = Math.random() < 0.3 ? 2 : 1; for (let i = 0; i < n; i++) W.push({ z, g: Math.random() < 0.5 ? 1 : -1, u: -1 - Math.random() * 1.5 - i * 0.9, o: (Math.random() - 0.5) * 1.8, v: 1.15 + Math.random() * 0.45, c: COAT[Math.floor(Math.random() * COAT.length)], h: 0.92 + Math.random() * 0.16, wait: 0 }) } } }
      for (let i = W.length - 1; i >= 0; i--) {
        const p = W[i], z = p.z, half = z.w; let go = true
        if (p.u >= -0.4 && p.u < 0.1) { // at the kerb: is it safe to go? A car that is far or already slow lets them pass
          for (const [m, s] of z.on) { const w = this.ways[m]; for (let l = 0; l < this.lanesOf(w) && go; l++) for (const c of this.queue.get(this.key(m, l)) || []) { const d = s - 2 - c.s - c.k.fo * c.f; if (d < -this.len(c) - 1 || c.t !== undefined) continue; if (d < 0 || (d / Math.max(c.v, 0.1) < 2.4 && c.v > 1.2)) { go = false; break } if (d >= 0) break } }
          z.busy++; p.wait += dt }
        else if (p.u > 0) z.busy += p.u < 2 * half + 0.3 ? 1 : 0
        p.step = go; if (go) p.u += p.v * dt
        if (p.u > 2 * half + 3 || p.wait > 40 || Math.abs(z.x - view.e) > near * 1.3) W.splice(i, 1)
      }
    }
    walk(size) { const o = (this.walking ||= []); o.length = 0; for (const p of this.walkers || []) { const { z } = p, c = Math.cos(z.a), s = Math.sin(z.a), y = p.g * (p.u - z.w), fade = clamp(Math.min(p.u + 2.6, 2 * z.w + 3 - p.u) * 1.4, 0.01, 1), out = p.u < 0 || p.u > 2 * z.w ? 0.17 : 0; o.push([z.x + c * p.o - s * y, z.y + s * p.o + c * y, out, z.a + (p.g > 0 ? Math.PI / 2 : -Math.PI / 2), p.c, p.h * fade * Math.min(size, 1.25), 0, p.step ? 1 : 0]) } return o }
    // [east, north, up, direction, colour, size, climb, signals, who]. Signals: 1 brakes, 2 left, 4 right, then eight times the paint of the bus
    signals(c) { const l = c.shift < 0.75 && c.was !== c.lane ? (c.lane < c.was ? 1 : -1) : c.dwell > 0 || (c.halt && c.halt - c.s < 24) ? -1 : c.next >= 0 && c.turn && (c.t !== undefined || this.ways[c.m].len - c.s < 45) ? c.turn : 0; return (c.brake > 0.5 ? 1 : 0) + (l > 0 ? 2 : l < 0 ? 4 : 0) }
    list(size) { const o = (this.shown ||= []); o.length = 0; for (const c of this.cars) if (!c.path && c.x !== undefined) o.push([c.x, c.y, c.z ? c.z + 0.05 : 0, c.a, c.paint, size * Math.max(0.01, c.size * (this.hidden(c) ? 0.01 : 1)), c.climb || 0, this.signals(c), c]); return o }
  }
  const ways_ = (t) => t.ways, tail_ = (t, c) => t.tail(c.next, c.bend.lane)
  // The paint of the real buses, by line: body, skirt, edge of the roof, roof. From photographs of buses in service with their line number;
  // where no photograph was found the bus is white with a stripe in the official colour of its line (true: seen on a photo)
  const L8 = ['f2f1ec', 'df3f24', '78bf3c', 'e9e8e2'], PAINTS = { '1A': ['f2f1ec', 'df3f24', 'd8452f', 'd8452f'], '1B': ['f2f1ec', 'df3f24', 'd8452f', 'd8452f'], 2: ['eef0ef', '4f9fd8', 'cf5a34', 'd5d6d2'], 6: ['d92b20', 'b9bbbd', 'd92b20', 'c5261c'], '8A': L8, '8B': L8, '8C': L8, '9A': ['5cb52c', '5cb52c', '4da324', 'e4e6df'], '9B': ['5cb52c', '5cb52c', '4da324', 'e4e6df'], '10B': ['5cb52c', '5cb52c', '4da324', 'e4e6df'], '12A': ['8fbfd4', 'dfe4e4', '5fb947', '9cc9dc'], '13A': ['f3f3ef', 'eeeeea', 'f3f3ef', 'efefeb'], '13B': ['f3f3ef', 'eeeeea', 'f3f3ef', 'efefeb'], '15A': ['e0713c', 'd96a36', 'e0713c', 'd8683a'], '15B': ['e0713c', 'd96a36', 'e0713c', 'd8683a'], '16A': ['3f9c4a', '3f9c4a', '35883f', 'e6e8e2'], '16B': ['3f9c4a', '3f9c4a', '35883f', 'e6e8e2'] }
  class Buses {
    constructor(D) {
      this.D = D; this.lines = []; const t = D.busXY.length / 2; let at = 0
      for (const k of D.busN) { let e = 0, n = 0, s = 0; const p = []; for (let j = 0; j < k; j++, at++) { e += D.busXY[at]; n += D.busXY[t + at]; const x = e / 5, y = n / 5; if (j) s += Math.hypot(x - p[j - 1][0], y - p[j - 1][1]); p.push([x, y, s]) } this.lines.push({ p, len: s }) }
      this.paint = D.meta.routes.map((r) => { const p = PAINTS[r[0]], q = p || ['f1f1ed', r[2].slice(1).toLowerCase(), 'f1f1ed', 'e6e6e1']; return { seen: !!p, c: q.map(lin) } })
      this.small = D.meta.routes.map((r) => /^(9A|9B|10B)$/.test(r[0]))
      const h = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Tirane', day: '2-digit', month: '2-digit' }).format(new Date()), w = MT.weekday()
      this.kind = w === 0 || ['01/01', '02/01', '14/03', '22/03', '01/05', '05/09', '22/11', '28/11', '29/11', '08/12', '25/12'].includes(h) ? 2 : w === 6 ? 1 : 0
      this.shut = new Set(); this.on = new Map(); this.ways = window.BUSWAYS || []; this.cum = []
    }
    // Where the timetable wants a bus to be, and the real one that goes there through the traffic
    come(T, dt, view, size, reach) {
      const D = this.D, t = (this.minutes ?? 600) * 2, W = T.ways, late = Math.abs((this.was ?? t) - t) > 3; this.was = t
      if (late) for (const c of this.on.values()) c.out = true
      for (const [i, c] of this.on) if (!T.cars.includes(c)) this.on.delete(i)
      if ((this.beat = (this.beat || 0) + 1) % 6 && !late && this.started) return; this.started = true
      if (!T.on) return
      for (let i = 0; i < D.tripD.length; i++) {
        if (D.tripD[i] !== this.kind) continue
        let a = t - D.tripT[i]; if (a < 0) a += 2880; const l = D.tripL[i], r = D.tripR[i], z = D.tripS[i], B = this.ways[z], have = this.on.get(i); if (a >= l || this.shut.has(r) || !B?.length) { if (have && this.shut.has(r)) have.out = true; continue }
        const cum = (this.cum[z] ||= (() => { const o = [-B[2]]; for (let j = 4; j < B.length; j++) o.push(o.at(-1) + W[B[j]].len); return { o, all: o.at(-1) - W[B.at(-1)].len + B[3] } })()), k = (a / l - B[0]) / (B[1] - B[0]); if (k < 0 || k > 1) continue
        const goal = k * cum.all
        if (have) { const d = goal - (cum.o[have.i] + have.s); have.temper = clamp(1 + d / 900, 0.82, 1.18); if (Math.abs(d) > 2600) have.out = true; continue }
        let j = 0; while (j < B.length - 5 && cum.o[j + 1] <= goal) j++; const m = B[4 + j], w = W[m]; if (!w?.lanes || Math.hypot(w.e - view.e, w.n - view.n) > reach + 100) continue
        const scale = this.small[r] ? 0.78 : 1, L = 12 * scale * size, lane = T.lanesOf(w) - 1; let s = clamp(goal - cum.o[j], 0, w.len - T.inset(w) - 1); if (w.len < L + 12 || s < L) s = Math.min(Math.max(s, L), w.len - T.inset(w) - 1); if (s < L * 0.6 || !T.clear(m, lane, s, L, 5)) continue
        const c = T.make({ m, s, lane, was: lane, v: 5, k: KIND.bus, scale, path: B.slice(4), i: j, trip: i, temper: 1, T: 1.5, A: 1.15, B: 1.9, jam: 2.2, gapTime: 2.4, polite: 0.4, sway: 0 }); T.choose(c); T.add(c); this.on.set(i, c)
      }
    }
    list(T, size) { const o = (this.shown ||= []); o.length = 0; for (const c of T.cars) if (c.path && c.x !== undefined) { const r = this.D.tripR[c.trip]; o.push([c.x, c.y, c.z ? c.z + 0.05 : 0, c.a, this.paint[r].c[0], size * c.scale * Math.max(0.01, c.size * (T.hidden(c) ? 0.01 : 1)), c.climb || 0, T.signals(c) + 8 * r, c.trip]) } return o }
    // For the list of lines: buses on the road now, minutes between two of them, and the streets of a line
    active(r) { const D = this.D, t = (this.minutes ?? 600) * 2, o = []; for (let i = 0; i < D.tripD.length; i++) { if (D.tripD[i] !== this.kind || D.tripR[i] !== r) continue; let a = t - D.tripT[i]; if (a < 0) a += 2880; if (a < D.tripL[i]) o.push([i, a / D.tripL[i]]) } return o }
    length_(r) { const l = []; for (let i = 0; i < this.D.tripR.length; i++) if (this.D.tripR[i] === r) l.push(this.D.tripL[i] / 2); l.sort((a, b) => a - b); return Math.round(l[l.length >> 1] || 0) }
    count(r) { return this.shut.has(r) ? 0 : this.active(r).length }
    every(r) { const D = this.D, t = (this.minutes ?? 600) * 2, by = new Map(); for (let i = 0; i < D.tripD.length; i++) if (D.tripD[i] === this.kind && D.tripR[i] === r && Math.abs(D.tripT[i] - t) < 120) by.set(D.tripS[i], (by.get(D.tripS[i]) || 0) + 1); const n = Math.max(0, ...by.values()); return n ? Math.max(1, Math.round(120 / n)) : 0 }
    links(r) { const s = new Set(), o = new Set(); for (let i = 0; i < this.D.tripR.length; i++) if (this.D.tripR[i] === r) s.add(this.D.tripS[i]); for (const z of s) for (const m of (this.ways[z] || []).slice(4)) o.add(m >> 1); return [...o] }
    // A bus of this line that is in the city now, and where
    nextOf(T, r) { let best = null, d = 1e9; for (const [i, k] of this.active(r)) { const z = this.D.tripS[i], B = this.ways[z], l = this.lines[z]; if (!B?.length || k < B[0] + 0.05 || k > B[1] - 0.15) continue; const c = this.on.get(i), p = c?.x !== undefined ? [c.x, c.y] : this.at(l, k * l.len), v = Math.hypot(p[0], p[1]); if (v < d) { d = v; best = { trip: i, e: p[0], n: p[1] } } } return best }
    at(l, s) { return Traffic.prototype.at(l, s) }
    // Which lines run through these points?
    through(points) { const hit = new Set(); this.lines.forEach((l, s) => { for (const [e, n] of points) { for (let i = 1; i < l.p.length; i++) { const a = l.p[i - 1], b = l.p[i], dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy || 1, k = clamp(((e - a[0]) * dx + (n - a[1]) * dy) / q, 0, 1); if (Math.hypot(a[0] + dx * k - e, a[1] + dy * k - n) < 9) { hit.add(s); return } } } }); const o = new Set(); for (let i = 0; i < this.D.tripS.length; i++) if (hit.has(this.D.tripS[i])) o.add(this.D.tripR[i]); return o }
  }
  Object.assign(MT, { Traffic, Buses })
})()
