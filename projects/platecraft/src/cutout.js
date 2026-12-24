// Cuts the food out of a photo: the background is whatever looks like the border and is connected to it
const lab = (r, g, b) => { const f = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, R = f(r), G = f(g), B = f(b), q = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + .1379, x = q((.4124 * R + .3576 * G + .1805 * B) / .9505), y = q(.2126 * R + .7152 * G + .0722 * B), z = q((.0193 * R + .1192 * G + .9505 * B) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)] }
export function cut(img, strength = 50, round = false) {
  const k = Math.min(1, 300 / Math.max(img.width, img.height)), w = Math.max(8, Math.round(img.width * k)), h = Math.max(8, Math.round(img.height * k)), c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h), p = d.data, n = w * h, alpha = new Float32Array(n).fill(1); let clear = false
  for (let i = 3; i < p.length; i += 4) if (p[i] < 200) { clear = true; break }
  if (clear) for (let i = 0; i < n; i++) alpha[i] = p[i * 4 + 3] / 255
  else if (round) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const m = Math.min(w, h) / 2, r = Math.hypot(x - w / 2, y - h / 2); alpha[y * w + x] = Math.max(0, Math.min(1, m * .97 - r)) }
  else {
    const Q = new Float32Array(n * 3); for (let i = 0; i < n; i++) Q.set(lab(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]), i * 3)
    // Up to three background colours, found along the border
    const edge = []; for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1)
    const D = (i, q) => Math.hypot((Q[i * 3] - q[0]) * .8, Q[i * 3 + 1] - q[1], Q[i * 3 + 2] - q[2]); let K = [0, 1, 2].map(j => { const e = edge[Math.floor((j + .5) / 3 * edge.length)]; return [Q[e * 3], Q[e * 3 + 1], Q[e * 3 + 2]] })
    for (let t = 0; t < 6; t++) { const s = K.map(() => [0, 0, 0, 0]); for (const e of edge) { const j = K.map(q => D(e, q)).reduce((a, v, i, l) => v < l[a] ? i : a, 0); s[j][0] += Q[e * 3]; s[j][1] += Q[e * 3 + 1]; s[j][2] += Q[e * 3 + 2]; s[j][3]++ } K = K.map((q, j) => s[j][3] ? s[j].slice(0, 3).map(v => v / s[j][3]) : q); K.n = s.map(v => v[3] / edge.length) }
    // An even table with light falling off: describe it as a slope, which is much more exact
    const slope = [0, 1, 2].map(k => plane(edge, w, e => Q[e * 3 + k])), at = i => { const x = i % w / w, y = Math.floor(i / w) / w; return slope.map(s => s[0] + s[1] * x + s[2] * y) }, rest = Math.sqrt(edge.reduce((a, e) => a + D(e, at(e)) ** 2, 0) / edge.length)
    if (rest < 9) for (let i = 0; i < n; i++) { const b = at(i); Q[i * 3] -= b[0] - 60; Q[i * 3 + 1] -= b[1]; Q[i * 3 + 2] -= b[2] }
    const B = rest < 9 ? [[60, 0, 0]] : K.filter((_, j) => K.n[j] > .12), wild = Math.sqrt(edge.reduce((a, e) => a + Math.min(...B.map(q => D(e, q))) ** 2, 0) / edge.length), lim = 2.5 + Math.min(14, wild * 2) + strength * (rest < 4 ? .07 : .1), step = 1.6 + Math.min(4, wild * .5) + strength * .03, seen = new Uint8Array(n), list = []
    const back = i => Math.min(...B.map(q => D(i, q)))
    for (const e of edge) if (!seen[e] && back(e) < lim * 1.5) { seen[e] = 1; list.push(e) }
    while (list.length) { const i = list.pop(), x = i % w; for (const j of [x && i - 1, x < w - 1 && i + 1, i - w, i + w]) if (j > 0 && j < n && !seen[j]) { // A soft shadow is darker, but has the colour of the table
      const dark = Math.min(...B.map(q => Q[j * 3] > q[0] ? 99 : Math.hypot((q[0] - Q[j * 3]) * .22, Q[j * 3 + 1] - q[1], Q[j * 3 + 2] - q[2]))), q = Math.hypot(Q[i * 3] - Q[j * 3], Q[i * 3 + 1] - Q[j * 3 + 1], Q[i * 3 + 2] - Q[j * 3 + 2]), b = back(j); if (b < lim || (b < lim * (rest < 4 ? 1.1 : 1.8) && q < step) || (dark < lim && q < step * 1.3)) { seen[j] = 1; list.push(j) } } }
    for (let i = 0; i < n; i++) alpha[i] = seen[i] ? 0 : 1
    keepBiggest(alpha, w, h)
  }
  for (let t = 0; t < 2 && !clear; t++) soft(alpha, w, h)
  let x0 = w, y0 = h, x1 = 0, y1 = 0, sum = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, a = clear ? alpha[i] : Math.max(0, Math.min(1, (alpha[i] - .52) / .4)); p[i * 4 + 3] = a * 255; sum += a; if (a > .1) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } }
  if (x1 <= x0 || sum < n * .01) return null
  g.putImageData(d, 0, 0); const o = document.createElement('canvas'), m = Math.min(1, 220 / Math.max(x1 - x0, y1 - y0)); o.width = Math.ceil((x1 - x0 + 1) * m); o.height = Math.ceil((y1 - y0 + 1) * m); const q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, o.width, o.height)
  return { src: o.toDataURL('image/webp', .86), part: sum / n }
}
function plane(edge, w, f) {
  const M = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (const e of edge) { const v = [1, e % w / w, Math.floor(e / w) / w], t = f(e); for (let a = 0; a < 3; a++) { for (let b = 0; b < 3; b++) M[a][b] += v[a] * v[b]; M[a][3] += v[a] * t } }
  for (let a = 0; a < 3; a++) { M[a][a] += 1e-6; for (let b = 0; b < 3; b++) if (b !== a) { const k = M[b][a] / M[a][a]; for (let c = a; c < 4; c++) M[b][c] -= k * M[a][c] } } return M.map((r, a) => r[3] / r[a])
}
function soft(a, w, h) { const b = a.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; a[i] = (b[i] * 4 + (b[i - 1] + b[i + 1] + b[i - w] + b[i + w]) * 2 + b[i - w - 1] + b[i - w + 1] + b[i + w - 1] + b[i + w + 1]) / 16 } }
function keepBiggest(a, w, h) { // crumbs and dust away, holes inside closed
  const n = w * h, id = new Int32Array(n).fill(-1), sizes = []; for (let s = 0; s < n; s++) if (a[s] && id[s] < 0) { const l = [s], k = sizes.length; let c = 0; id[s] = k; while (l.length) { const i = l.pop(), x = i % w; c++; for (const j of [x && i - 1, x < w - 1 && i + 1, i - w, i + w]) if (j > 0 && j < n && a[j] && id[j] < 0) { id[j] = k; l.push(j) } } sizes.push(c) }
  const top = Math.max(0, ...sizes); for (let i = 0; i < n; i++) if (a[i] && sizes[id[i]] < top * .08) a[i] = 0
}
