// The cars you see. A simulation, not live traffic. Their number, their speed and where they turn come from the traffic brain: a
// street with twice the traffic shows twice the cars. Each driver keeps a distance that grows with speed, slows down for the bend
// ahead, waits at red lights, and gives way where paths cross
;(function () {
  'use strict'
  const MT = window.MT, { clamp, mix, R } = MT, lin = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  const PAINT = 'eeeeea e6e6e3 f2f1ec c3c7ca b2b6b9 8d9296 5b6066 35393f 24272b 24272b 8a2f2a 33506f 4c5a50 b7a98a'.split(' ').map(lin)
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
      this.flow = base[0].flow; this.time = base[0].time; this.level = 1
    }
    // The four stored hours, mixed for any minute of the day; how lively the city is follows a usual day
    hour(minutes) {
      const h = minutes / 60, key = [[0, 3, 0.35], [5, 3, 0.22], [7, 0, 0.75], [8.2, 0, 1], [10, 1, 0.9], [13, 1, 1], [16, 1, 0.95], [17.5, 2, 1], [19.5, 2, 0.9], [22.5, 3, 1], [24, 3, 0.35]]
      let i = 0; while (i < key.length - 2 && h >= key[i + 1][0]) i++
      const a = key[i], b = key[i + 1], k = (h - a[0]) / (b[0] - a[0])
      return { set: k < 0.5 ? a[1] : b[1], level: mix(a[2], b[2], k) }
    }
    use(minutes, own) { const { set, level } = this.hour(minutes); this.set = set; this.level = level; const s = own || this.base[set]; if (this.flow !== s.flow) { this.flow = s.flow; this.time = s.time; this.picked = null; for (const c of this.cars) if (c.t === undefined && c.next >= 0 && !(this.flow[c.next] > 0)) this.choose(c) } }
    // New streets by the visitor
    extra(list, X) { this.into = null; this.ways.length = this.roads; for (const o of this.out) for (let i = o.length - 1; i >= 0; i--) if (o[i] >= this.roads) o.splice(i, 1); for (const [a, b] of list) for (const [u, v] of [[a, b], [b, a]]) { const p = [[...X(u), 0], [...X(v), 0]], l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]); p[1][2] = l; const m = this.ways.length; this.ways.push({ p, len: l, lanes: 1, other: 1, from: u, to: v, light: this.D.nodeLight[v], axis: 0, e: (p[0][0] + p[1][0]) / 2, n: (p[0][1] + p[1][1]) / 2 }); this.out[u].push(m) } this.cars = this.cars.filter((c) => c.m < this.roads && c.next < this.roads); this.picked = null }
    near(e, n, r) { // the streets around the view, with the number of cars that belong there
      const list = [], sum = []; let s = 0
      for (let m = 0; m < this.ways.length; m++) { const w = this.ways[m], f = this.flow[m]; if (!f || f < 3 || Math.abs(w.e - e) > r + 150 || Math.abs(w.n - n) > r + 150 || Math.hypot(w.e - e, w.n - n) > r + w.len / 2) continue; s += (f * this.time[m]) / 3600; list.push(m); sum.push(s) }
      this.picked = { e, n, r, list, sum, all: s }
    }
    at(w, s) { const p = w.p; let i = 1; while (i < p.length - 1 && p[i][2] < s) i++; const a = p[i - 1], b = p[i] || a, l = b[2] - a[2] || 1, k = clamp((s - a[2]) / l, 0, 1), dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, dx, dy] }
    side(w, lane) { const W = 3.1; return w.other ? (lane + 0.5) * W + 0.1 : (lane + 0.5 - w.lanes / 2) * W }
    // Two directions share 44 seconds, with three seconds between them when nobody goes
    green(w) { const t = (this.clock + (w.to * 7.3) % 44) % 44; return w.axis ? t > 22 && t < 41 : t < 19 }
    // A place on the street, on its lane, with a direction
    spot(w, lane, s) { const [x, y, dx, dy] = this.at(w, clamp(s, 0, w.len)), f = this.side(w, lane); return [x + dy * f, y - dx * f, dx, dy] }
    inset(w) { return Math.min(w.light ? 9 : 7, w.len * 0.32) }
    key(m, lane) { return m * 4 + lane }
    // Which way after this one? Chosen early, so that the driver can look into it
    choose(c) {
      const w = this.ways[c.m], o = this.out[w.to]; let s = 0
      for (const m of o) if (this.ways[m].to !== w.from || o.length === 1) s += this.flow[m] || 0
      c.next = -1; if (!s) return
      let v = Math.random() * s
      for (const m of o) if (this.ways[m].to !== w.from || o.length === 1) { v -= this.flow[m] || 0; if (v <= 0) { c.next = m; break } }
      if (c.next < 0) return
      const n = this.ways[c.next], lane = Math.min(c.lane, Math.max(0, Math.min(n.lanes, 3) - 1)), a = this.spot(w, c.lane, w.len - this.inset(w)), b = this.spot(n, lane, this.inset(n))
      // The path over the junction: a soft curve from lane to lane
      const cross = a[2] * b[3] - a[3] * b[2], dot = a[2] * b[2] + a[3] * b[3], gap = Math.hypot(b[0] - a[0], b[1] - a[1]), k = gap * (dot < -0.3 ? 0.62 : 0.42)
      const p = [[a[0], a[1]], [a[0] + a[2] * k, a[1] + a[3] * k], [b[0] - b[2] * k, b[1] - b[3] * k], [b[0], b[1]]], q = []; let len = 0
      for (let i = 0; i <= 8; i++) { const t = i / 8, u = 1 - t, z = [0, 1].map((g) => u * u * u * p[0][g] + 3 * u * u * t * p[1][g] + 3 * u * t * t * p[2][g] + t * t * t * p[3][g]); if (i) len += Math.hypot(z[0] - q[i - 1][0], z[1] - q[i - 1][1]); q.push([...z, len]) }
      c.bend = { q, len: Math.max(len, 0.5), lane, v: clamp(3.4 + 9 * Math.max(0, dot) + (Math.abs(cross) < 0.2 && dot > 0 ? 12 : 0), 3.4, 22), node: w.to }
    }
    crosses(a, b) { for (let i = 0; i <= 8; i += 2) for (let j = 0; j <= 8; j += 2) if (Math.hypot(a[i][0] - b[j][0], a[i][1] - b[j][1]) < 2.6) return true; return false }
    room(m, lane, s, need) { const q = this.queue.get(this.key(m, lane)); if (q) for (const c of q) if (Math.abs(c.s - s) < need) return false; return true }
    update(dt, view, max, size = 1) {
      this.clock += dt; this.size = size
      const reach = clamp(view.d * 1.5 + 260, 420, 3000), pk = this.picked
      if (!pk || Math.hypot(pk.e - view.e, pk.n - view.n) > reach * 0.12 || Math.abs(pk.r - reach) > reach * 0.15) this.near(view.e, view.n, reach)
      // Seen from high up the cars are drawn larger than they are, so there must be fewer of them
      const { list, sum, all } = this.picked, want = this.on ? Math.min(max, (all * this.level * 0.55) / size ** 1.25) : 0, L = 4.4 * size, jam = L + 2.2 + size * 0.6
      const keep = []; let extra = this.cars.length - want
      for (const c of this.cars) {
        const far = Math.hypot(c.x - view.e, c.y - view.n) > reach * 1.25 && !c.held, gone = !(this.flow[c.m] > 0)
        if (!c.out && (far || gone || (extra > want * 0.06 + 4 && !c.held && Math.random() < dt * 0.9))) { c.out = true; extra-- }
        if (c.out) { c.size -= dt * (far || gone ? 4 : 1.6); if (c.size <= 0) continue } else c.size = Math.min(1, c.size + dt * 1.6)
        keep.push(c)
      }
      this.cars = keep
      const { queue } = this; queue.clear()
      for (const c of this.cars) { const k = this.key(c.m, c.lane), q = queue.get(k); q ? q.push(c) : queue.set(k, [c]) }
      // Newcomers only where there is a real gap
      for (let i = 0, n = Math.min(this.fresh ? 40 : 6000, (want - this.cars.length) * 1.6); i < n && list.length && this.cars.length < want; i++) {
        const v = Math.random() * all; let a = 0, b = sum.length - 1; while (a < b) { const m = (a + b) >> 1; sum[m] < v ? (a = m + 1) : (b = m) }
        const m = list[a], w = this.ways[m], lane = Math.floor(Math.random() * Math.min(w.lanes, 3)), s = Math.random() * (w.len - this.inset(w)), at = this.at(w, s)
        if (!this.room(m, lane, s, jam * 1.7) || this.close(at, jam, m)) continue
        const c = { id: (this.id = (this.id || 0) + 1), m, s, lane, v: this.speed(w) * 0.7, size: 0, k: 0.86 + Math.random() * 0.26, paint: PAINT[Math.floor(Math.random() * PAINT.length)], wait: 0 }; this.choose(c); this.cars.push(c); const k = this.key(m, lane), q = queue.get(k); q ? q.push(c) : queue.set(k, [c])
      }
      this.fresh = true
      for (const q of queue.values()) q.sort((a, b) => b.s - a.s)
      const inBend = new Map(); for (const c of this.cars) if (c.t !== undefined) { const l = inBend.get(c.bend.node); l ? l.push(c) : inBend.set(c.bend.node, [c]) }
      const calm = (c, goal, gap, dv) => { // the intelligent driver model: gentle on the pedal, firm on the brake
        const v = c.v, need = 2.0 + size * 0.5 + Math.max(0, v * 1.25 + (v * dv) / (2 * Math.sqrt(1.7 * 2.6))), a = 1.7 * (1 - (v / Math.max(goal, 0.5)) ** 4 - (gap < 900 ? (need / Math.max(gap, 0.3)) ** 2 : 0)); c.v = clamp(v + clamp(a, -7, 1.7) * dt, 0, 24); if (gap < 0.8) c.v = Math.min(c.v, 0.15) }
      for (const q of queue.values()) {
        const w = this.ways[q[0].m], base = this.speed(w), end = w.len - this.inset(w)
        for (let i = 0; i < q.length; i++) {
          const c = q[i], front = q[i - 1]; let gap = 1e3, dv = 0, goal = base * c.k
          if (front && front.t === undefined) { gap = front.s - c.s - L; dv = c.v - front.v }
          if (c.t !== undefined) { // over the junction
            goal = Math.min(goal, c.bend.v)
            for (const o of inBend.get(c.bend.node)) if (o !== c && o.next === c.next && o.bend.lane === c.bend.lane && o.t > c.t) { const g = o.t * o.bend.len - c.t * c.bend.len - L; if (g < gap) { gap = g; dv = c.v - o.v } }
            const tail = this.last(c.next, c.bend.lane); if (tail) { const g = (1 - c.t) * c.bend.len + tail.s - this.inset(this.ways[c.next]) - L; if (g < gap) { gap = g; dv = c.v - tail.v } }
            calm(c, goal, Math.max(gap, c.v < 0.2 && gap < 0.8 ? 0.8 : gap), dv); c.t += (c.v * dt) / c.bend.len
            if (c.t >= 1) this.enter(c)
            continue
          }
          if (c.next < 0) { c.out = true; continue }
          const left = end - c.s, n = this.ways[c.next]
          if (!front || front.t !== undefined) {
            if (front && front.next === c.next) { const g = left + front.t * front.bend.len - L; if (g < gap) { gap = g; dv = c.v - front.v } }
            const tail = left < 45 && this.last(c.next, c.bend.lane); if (tail) { const g = left + c.bend.len + tail.s - this.inset(n) - L; if (g < gap) { gap = g; dv = c.v - tail.v } }
            // Slow down in time for the bend
            if (left < 70) goal = Math.min(goal, Math.sqrt(c.bend.v ** 2 + 2 * 1.5 * Math.max(0, left)))
            if (left < 40 && !this.free(c, w, inBend, tail, L)) { const g = left - L * 0.5 - 0.6; if (g < gap) { gap = Math.max(g, 0.3); dv = c.v } if (left < L * 0.5 + 4 && c.v < 0.4) c.wait += dt; if (c.wait > 34) c.out = true } else if (left < 40) c.wait = Math.max(0, c.wait - dt)
          }
          calm(c, goal, gap, dv); c.s += c.v * dt
          if (c.s >= end) { c.s = end; c.t = 0; c.wait = 0; const l = inBend.get(c.bend.node); l ? l.push(c) : inBend.set(c.bend.node, [c]) }
        }
      }
    }
    speed(w) { const m = this.ways.indexOf ? w.id ?? (w.id = this.ways.indexOf(w)) : 0; return clamp(w.len / Math.max(1, this.time[m] - (w.light ? 14 : 3)), 3.2, 20) }
    close([x, y], need, m) { for (const c of this.cars) if (c.x !== undefined && c.m !== m && Math.abs(c.x - x) < need && Math.abs(c.y - y) < need * 0.8 && this.ways[c.m].from !== this.ways[m].to && Math.hypot(c.x - x, c.y - y) < 4) return true; return false }
    last(m, lane) { const q = this.queue.get(this.key(m, lane)); if (!q) return; for (let i = q.length - 1; i >= 0; i--) if (q[i].t === undefined) return q[i]; return q.at(-1) }
    // May this driver enter the junction? Green light, nobody on a crossing path, and space behind it
    free(c, w, inBend, tail, L) {
      if (w.light && !this.green(w)) return false
      if (tail && tail.s < this.inset(this.ways[c.next]) + L * 1.05 + 1 && tail.v < 2.5) return false
      const l = inBend.get(c.bend.node); if (l) for (const o of l) if (o.m !== c.m && (o.next !== c.next || o.bend.lane !== c.bend.lane ? this.crosses(o.bend.q, c.bend.q) : o.t < 0.85)) return false
      if (!w.light) for (const m of this.in(w.to)) if (m !== c.m && this.flow[m] > this.flow[c.m] * 1.35) { for (let lane = 0; lane < Math.min(this.ways[m].lanes, 3); lane++) { const q = this.queue.get(this.key(m, lane)), f = q?.find((o) => o.t === undefined); if (f && f.bend && f.next >= 0 && f.v > 1.5) { const d = this.ways[m].len - this.inset(this.ways[m]) - f.s; if (d < f.v * 2.6 && this.crosses(f.bend.q, c.bend.q)) return false } } }
      return true
    }
    in(node) { if (!this.into) { this.into = Array.from({ length: this.out.length }, () => []); this.ways.forEach((w, m) => { if (w.lanes) this.into[w.to].push(m) }) } return this.into[node] }
    enter(c) { const m = c.next, lane = c.bend.lane; const old = this.queue.get(this.key(c.m, c.lane)); c.m = m; c.lane = lane; c.s = this.inset(this.ways[m]); c.t = undefined; this.choose(c); c.fresh = true }
    // [east, north, up, direction, colour, size]
    list(size, dt) {
      const o = (this.shown ||= []); o.length = 0
      const k = 1 - Math.exp(-dt * 14)
      for (const c of this.cars) {
        const w = this.ways[c.m]; let X, Y, A
        if (c.t === undefined) { const [x, y, dx, dy] = this.spot(w, c.lane, c.s); X = x; Y = y; A = Math.atan2(dy, dx) }
        else { const q = c.bend.q, s = clamp(c.t, 0, 1) * c.bend.len; let i = 1; while (i < 8 && q[i][2] < s) i++; const a = q[i - 1], b = q[i], f = clamp((s - a[2]) / (b[2] - a[2] || 1), 0, 1); X = mix(a[0], b[0], f); Y = mix(a[1], b[1], f); A = Math.atan2(b[1] - a[1], b[0] - a[0]) }
        if (c.x === undefined || Math.hypot(X - c.x, Y - c.y) > 25) c.a = A; else c.a += Math.atan2(Math.sin(A - c.a), Math.cos(A - c.a)) * k
        c.x = X; c.y = Y
        o.push([c.x, c.y, 0, c.a, c.paint, size * Math.max(0.01, c.size), 0, 0, c])
      }
      return o
    }
  }
  // Buses, where the timetable of the municipality puts them
  class Buses {
    constructor(D) {
      this.D = D; this.lines = []; const t = D.busXY.length / 2; let at = 0
      for (const k of D.busN) { let e = 0, n = 0, s = 0; const p = []; for (let j = 0; j < k; j++, at++) { e += D.busXY[at]; n += D.busXY[t + at]; const x = e / 5, y = n / 5; if (j) s += Math.hypot(x - p[j - 1][0], y - p[j - 1][1]); p.push([x, y, s]) } this.lines.push({ p, len: s }) }
      this.colour = D.meta.routes.map((r) => lin(r[2].slice(1)))
      const h = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Tirane', day: '2-digit', month: '2-digit' }).format(new Date()), w = MT.weekday()
      this.kind = w === 0 || ['01/01', '02/01', '14/03', '22/03', '01/05', '05/09', '22/11', '28/11', '29/11', '08/12', '25/12'].includes(h) ? 2 : w === 6 ? 1 : 0
      this.shut = new Set()
    }
    at(l, s) { return Traffic.prototype.at(l, s) }
    list(minutes, size) {
      const D = this.D, o = (this.shown ||= []), t = minutes * 2; o.length = 0
      for (let i = 0; i < D.tripD.length; i++) {
        if (D.tripD[i] !== this.kind) continue
        let a = t - D.tripT[i]; if (a < 0) a += 2880; const l = D.tripL[i]; if (a >= l || this.shut.has(D.tripR[i])) continue
        const line = this.lines[D.tripS[i]], stops = Math.max(4, Math.round(line.len / 480)), k = (a / l) * stops, j = Math.floor(k), f = clamp((k - j) / 0.8, 0, 1), s = ((j + f * f * (3 - 2 * f)) / stops) * line.len, [x, y, dx, dy] = this.at(line, s)
        o.push([x + dy * 2.6, y - dx * 2.6, 0, Math.atan2(dy, dx), this.colour[D.tripR[i]], size, 0, 0, i])
      }
      return o
    }
    // Which lines run through these points?
    through(points) { const hit = new Set(); this.lines.forEach((l, s) => { for (const [e, n] of points) { for (let i = 1; i < l.p.length; i++) { const a = l.p[i - 1], b = l.p[i], dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy || 1, k = clamp(((e - a[0]) * dx + (n - a[1]) * dy) / q, 0, 1); if (Math.hypot(a[0] + dx * k - e, a[1] + dy * k - n) < 9) { hit.add(s); return } } } }); const o = new Set(); for (let i = 0; i < this.D.tripS.length; i++) if (hit.has(this.D.tripS[i])) o.add(this.D.tripR[i]); return o }
  }
  Object.assign(MT, { Traffic, Buses })
})()
