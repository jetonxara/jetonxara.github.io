// What the visitor changed: closed, wider and new streets, and towers. Also the short code that puts all of it into a link
;(function (root) {
  'use strict'
  function makePlan(D) {
    const L = D.linkN.length, t = D.linkXY.length / 2, N = D.nodeXY.length / 2, line = [], len = [], touch = Array.from({ length: N }, () => [])
    let at = 0
    for (let i = 0; i < L; i++) { let e = 0, n = 0, s = 0; const p = []; for (let j = 0; j < D.linkN[i]; j++, at++) { e += D.linkXY[at]; n += D.linkXY[t + at]; const q = [e / 5, n / 5]; if (j) s += Math.hypot(q[0] - p[j - 1][0], q[1] - p[j - 1][1]); p.push(q) } line.push(p); len.push(s); touch[D.linkA[i]].push(i); touch[D.linkB[i]].push(i) }
    const name = (i) => D.meta.names[D.linkName[i]] || '', middle = (i) => { const p = line[i], a = p[(p.length - 1) >> 1], b = p[p.length >> 1]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }, way = (i) => { const p = line[i], a = p[0], b = p.at(-1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
    const gap = (i, e, n) => { let b = 1e9; const p = line[i]; for (let j = 1; j < p.length; j++) { const u = p[j - 1], v = p[j], dx = v[0] - u[0], dy = v[1] - u[1], k = Math.max(0, Math.min(1, ((e - u[0]) * dx + (n - u[1]) * dy) / (dx * dx + dy * dy || 1))); b = Math.min(b, Math.hypot(u[0] + dx * k - e, u[1] + dy * k - n)) } return b }
    // The part of a street around one piece: the same name, at most this far, and the lanes across the median
    function stretch(i, far = 260) {
      const o = new Map([[i, len[i] / 2]]), st = [i], nm = D.linkName[i]
      while (st.length) { const a = st.shift(); for (const n of [D.linkA[a], D.linkB[a]]) for (const b of touch[n]) if (!o.has(b) && nm && D.linkName[b] === nm) { const d = o.get(a) + len[b]; if (d <= far) { o.set(b, d); st.push(b) } } }
      if (nm) for (const a of [...o.keys()]) if (!(D.linkL[a] >> 4)) { const m = middle(a), w = way(a); for (let b = 0; b < L; b++) if (!o.has(b) && D.linkName[b] === nm && !(D.linkL[b] >> 4)) { const v = way(b), c = middle(b); if (w[0] * v[0] + w[1] * v[1] < -0.8 && (gap(b, ...m) < 32 || gap(a, ...c) < 32)) o.set(b, 0) } }
      return [...o.keys()]
    }
    const street = (i) => (D.linkName[i] ? [...Array(L).keys()].filter((b) => D.linkName[b] === D.linkName[i]) : stretch(i))
    const nearest = (e, n, far) => { let b = -1, d = far; for (let i = 0; i < L; i++) { const m = line[i][0]; if (Math.abs(m[0] - e) > len[i] + far || Math.abs(m[1] - n) > len[i] + far) continue; const v = gap(i, e, n) - (D.linkK[i] < 3 ? far * 0.12 : 0); if (v < d) { d = v; b = i } } return b }
    const node = (e, n, far) => { let b = -1, d = far; for (let i = 0; i < N; i++) { const v = Math.hypot(D.nodeXY[i] / 5 - e, D.nodeXY[N + i] / 5 - n); if (v < d && touch[i].length) { d = v; b = i } } return b }
    const spot = (i) => [D.nodeXY[i] / 5, D.nodeXY[N + i] / 5]
    // Only letters, digits and hyphens, so the link survives everywhere
    const B = (v, w) => Math.max(0, Math.round(v)).toString(36).padStart(w, '0').slice(-w), I = (s) => parseInt(s, 36)
    function write(p, view) {
      const o = []
      for (const i of p.shut) o.push('s' + B(i, 3)); for (const i of p.wide) o.push('w' + B(i, 3)); for (const [a, b] of p.links) o.push('l' + B(a, 3) + B(b, 3))
      for (const v of p.towers) o.push('t' + B(v.e + 6500, 3) + B(v.n + 6500, 3) + B(v.h, 2) + B(((v.a % Math.PI) + Math.PI) % Math.PI * 100, 2) + B(v.w, 2) + B(v.d, 2))
      if (view) o.push('v' + B(view.e + 6500, 3) + B(view.n + 6500, 3) + B(view.d, 3) + B(((view.h % 360) + 360) % 360, 2) + B(-view.p, 2) + B(view.m, 3) + B(view.day || 0, 2) + (view.real ? 'r' : ''))
      return 'mt-' + o.join('-')
    }
    function read(h) {
      const p = { shut: [], wide: [], links: [], towers: [] }; let view = null
      if (!/^mt-/.test(h)) return null
      for (const s of h.slice(3).split('-').slice(0, 900)) {
        const k = s[0], b = s.slice(1), c = (a, z) => I(b.slice(a, z))
        if (k === 's' && c(0, 3) < L) p.shut.push(c(0, 3)); if (k === 'w' && c(0, 3) < L) p.wide.push(c(0, 3)); if (k === 'l' && c(0, 3) < N && c(3, 6) < N && p.links.length < 24) p.links.push([c(0, 3), c(3, 6)])
        if (k === 't' && b.length === 14 && p.towers.length < 40) p.towers.push({ e: c(0, 3) - 6500, n: c(3, 6) - 6500, h: Math.min(c(6, 8), 300), a: c(8, 10) / 100, w: c(10, 12), d: c(12, 14) })
        if (k === 'v' && b.length >= 18) view = { e: c(0, 3) - 6500, n: c(3, 6) - 6500, d: c(6, 9), h: c(9, 11), p: -c(11, 13), m: c(13, 16), day: c(16, 18) || undefined, real: b[18] === 'r' }
      }
      return { plan: p, view }
    }
    // The fastest way by car, with the times of the traffic model: { time in seconds, len in metres, links }
    function route(a, b, time) {
      const best = new Float64Array(N).fill(1e9), via = new Int32Array(N).fill(-1), heap = [[0, a]], push = (v) => { heap.push(v); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m } } return t }
      best[a] = 0
      while (heap.length) { const [t, n] = pop(); if (n === b) break; if (t > best[n]) continue; for (const i of touch[n]) for (const k of [0, 1]) { const from = k ? D.linkB[i] : D.linkA[i], to = k ? D.linkA[i] : D.linkB[i]; if (from !== n || !(k ? D.linkL[i] >> 4 : D.linkL[i] & 15)) continue; const s = time[2 * i + k]; if (!(s < 1e5)) continue; const v = t + s; if (v < best[to]) { best[to] = v; via[to] = 2 * i + k; push([v, to]) } } }
      if (best[b] > 1e8) return null
      const links = []; let l = 0, n = b; while (n !== a) { const m = via[n], i = m >> 1; links.unshift(i); l += len[i]; n = m & 1 ? D.linkB[i] : D.linkA[i] } return { time: best[b], len: l, links }
    }
    return { L, N, line, len, name, middle, way, gap, stretch, street, nearest, node, spot, write, read, route }
  }
  if (typeof module !== 'undefined') module.exports = makePlan; else (root.MT ||= {}).makePlan = makePlan
})(typeof window !== 'undefined' ? window : globalThis)
