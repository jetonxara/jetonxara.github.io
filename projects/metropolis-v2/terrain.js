// The land under the city: how high every point of Tirana is, from public elevation data (land.js, made by bake/land.py).
// The square is zero. Both cities use the same numbers. The miniature lifts the land a little more than nature did, so that the
// hills can be read from above, as on a relief map
;(function (root) {
  'use strict'
  const MT = (root.MT ||= {}), F = 25, HALF = 7400, clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  MT.RISE = 1.6; MT.ground = (e, n) => MT.land(e, n) * MT.RISE
  let fine, fn, wide, wn, ws
  const row = (d, n) => { const o = new Float32Array(n * n); for (let j = 0, k = 0; j < n; j++) for (let i = 0, v = 0; i < n; i++, k++) { v += d[k]; o[k] = v / 10 } return o }
  const at = (a, n, half, s, e, m) => { const x = clamp((e + half) / s, 0, n - 1.001), y = clamp((m + half) / s, 0, n - 1.001), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * n + i; return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + n] * (1 - u) + a[k + n + 1] * u) * v }
  MT.setLand = (near, far, L) => {
    wide = row(far, (wn = L.n2)); ws = L.step2; const half = ((wn - 1) / 2) * ws, n = L.n, rough = row(near, n)
    // Outside the data there is nothing to see: the land runs out softly behind the last ridge
    for (let j = 0, k = 0; j < wn; j++) for (let i = 0; i < wn; i++, k++) { const e = i * ws - half, m = j * ws - half, out = Math.max(e - 17600, m - 19400, 0); if (out) { const q = Math.min(1, out / 2500); wide[k] = wide[k] * (1 - q) + 250 * q } }
    MT.wide = { a: wide, n: wn, s: ws, half }
    // Towards its edge the near map goes over into the wide one, so there is no step between them
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const e = (i - (n - 1) / 2) * L.step, m = (j - (n - 1) / 2) * L.step, q = clamp((Math.max(Math.abs(e), Math.abs(m)) - 6500) / 700, 0, 1); if (q) rough[k] = rough[k] * (1 - q) + at(wide, wn, half, ws, e, m) * q }
    // Twice as fine, with a smooth curve through the points, so that no slope has a crease
    fn = 2 * (n - 1) + 1; fine = new Float32Array(fn * fn); const g = (i, j) => rough[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)], mid = (a, b, c, d) => (9 * (b + c) - a - d) / 16
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { fine[2 * j * fn + 2 * i] = g(i, j); if (i < n - 1) fine[2 * j * fn + 2 * i + 1] = mid(g(i - 1, j), g(i, j), g(i + 1, j), g(i + 2, j)) }
    for (let j = 1; j < fn; j += 2) for (let i = 0; i < fn; i++) { const r = (y) => fine[clamp(y, 0, fn - 1) * fn + i]; fine[j * fn + i] = mid(r(j - 3), r(j - 1), r(j + 1), r(j + 3)) }
    MT.fine = { a: fine, n: fn, s: F, half: HALF }
  }
  // Metres above the square, true to nature
  MT.land = (e, n) => (!fine ? 0 : Math.abs(e) < 7200 && Math.abs(n) < 7200 ? at(fine, fn, HALF, F, e, n) : at(wide, wn, ((wn - 1) / 2) * ws, ws, e, n))
  // Flyovers, as the builder made them: how high is the roadway here, for somebody who drives in this direction?
  MT.setDecks = (D) => {
    const G = 24, near = new Map(); for (const P of D.list) for (let j = 1; j < P.p.length; j++) { const a = P.p[j - 1], b = P.p[j]; for (let x = Math.floor((Math.min(a[0], b[0]) - 6) / G); x <= Math.floor((Math.max(a[0], b[0]) + 6) / G); x++) for (let y = Math.floor((Math.min(a[1], b[1]) - 6) / G); y <= Math.floor((Math.max(a[1], b[1]) + 6) / G); y++) { const k = x * 10000 + y, l = near.get(k); l ? l.push([P, j]) : near.set(k, [[P, j]]) } }
    MT.deckAt = (e, n, dx, dy) => { let h = 0, bd = 1e9; for (const [P, j] of near.get(Math.floor(e / G) * 10000 + Math.floor(n / G)) || []) { const a = P.p[j - 1], b = P.p[j], ux = b[0] - a[0], uy = b[1] - a[1], q = ux * ux + uy * uy || 1; if (dx !== undefined && Math.abs(ux * dx + uy * dy) < 0.72 * Math.sqrt(q)) continue; const f = clamp(((e - a[0]) * ux + (n - a[1]) * uy) / q, 0, 1), d = Math.hypot(a[0] + ux * f - e, a[1] + uy * f - n); if (d < P.w + 1.2 && d < bd) { bd = d; h = a[2] + (b[2] - a[2]) * f } } return h }
    MT.darkAt = (e, n, dx, dy) => { for (const [x, y, ux, uy, r] of D.dark) { const a = e - x, b = n - y; if (Math.abs(a) < 14 && Math.abs(b) < 14 && Math.abs(ux * dx + uy * dy) > 0.8 && Math.abs(a * ux + b * uy) < r && Math.abs(-a * uy + b * ux) < 5) return true } return false }
  }
  MT.openLand = async () => {
    const L = root.LAND, open = async (b64) => { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); return new Int16Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) }
    if (!L) return
    const [a, b] = await Promise.all([open(L.near), open(L.far)]); MT.setLand(a, b, L); root.LAND = null
  }
})(typeof window === 'undefined' ? globalThis : window)
