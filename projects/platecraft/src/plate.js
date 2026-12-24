// Draws a dish like a food photo, piece by piece, always from the same angle
import { pics, put, cell, photoSheet, ART, SAUCE, TOPBUN } from './art.js'
import { ing } from './store.js'
const SIN = Math.sin(52 * Math.PI / 180), COS = Math.cos(52 * Math.PI / 180), LOW = Math.cos(24 * Math.PI / 180), FLAT = Math.sin(24 * Math.PI / 180)
const dome = r => .47 + .17 * (1 - Math.min(1, r / 1.06) ** 2.4)
export const falling = t => { if (t >= 1) return [0, 1]; if (t < .55) { const q = t / .55; return [1 - q * q, 1] } const q = (t - .55) / .45; return [Math.sin(q * Math.PI) * .09 * (1 - q), 1 - .22 * Math.sin(q * 6.283) * (1 - q)] }
export const high = id => { const i = ing(id); return i ? (!i.photo && ART[i.key]?.layer?.[1]) || .07 : .05 }
const SCAT = [[-.5, .1], [.45, .32], [.05, -.42], [.52, -.3], [-.42, -.5], [-.1, .5], [0, 0]]
const shades = {}
function shade(k) { // the soft dark shape a layer throws on what is under it
  if (shades[k]) return shades[k]; const c = document.createElement('canvas'), t = document.createElement('canvas'); t.width = t.height = 44; c.width = c.height = 300; put(t.getContext('2d'), k, 0, 0, 44); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, 300, 300); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#1c0b03'; g.fillRect(0, 0, 300, 300); return shades[k] = c
}
export class Plate {
  constructor(c) { this.c = c; this.g = c.getContext('2d'); this.steam = []; this.zoom = 0 }
  size(w, h, r) { if (this.c.width !== Math.round(w * r)) this.c.width = Math.round(w * r); if (this.c.height !== Math.round(h * r)) this.c.height = Math.round(h * r); Object.assign(this, { w, h, r }); this.zoom = 0 }
  fit(d, v) {
    const { w, h } = this
    if (d.type === 'burger') { let z = high(d.base); for (const l of d.layers) z += high(l); this.tall = z; const [t, m] = this.pad || [h * .04, h * .04], up = (z + TOPBUN) * LOW + .08 + (1 - v.top) * .33, all = Math.max(1.75, up + .5), H = h - t - m, s = Math.min(w / (this.pad ? 2.9 : 2.6), H / all, this.pad ? 250 : 999), q = this.zoom ? this.zoom + (s - this.zoom) * .16 : s; this.busy ||= Math.abs(s - q) > .1; this.S = this.zoom = q; this.cx = w / 2; this.cy = t + (H - (up + .5) * q) / 2 + up * q }
    else { this.S = Math.min(w / (this.pad ? 2.75 : 2.62), h / (d.type === 'bowl' && !this.pad ? 2.85 : this.pad ? 2.75 : 2.5)); this.cx = w / 2; this.cy = h * .5 + (this.pad ? 6 : 0) + (d.type === 'bowl' ? this.S * .14 : 0) }
  }
  at(x, y) { return [(x - this.cx) / this.S, -(y - this.cy) / this.S / SIN] }
  // For the bowl, things lie higher in the middle
  lift(d, x, y) { return d.type === 'bowl' ? (dome(Math.hypot(x, y)) - .02) * COS : .045 }
  point(d, x, y) { let [a, b] = this.at(x, y); if (d.type === 'bowl') for (let i = 0; i < 4; i++) b = (-(y - this.cy) / this.S - this.lift(d, a, b)) / SIN; return [a, b] }
  // Which gap between the layers is under the finger
  gap(d, y) { let z = high(d.base), k = 0; const t = (this.cy - y) / this.S / LOW; for (const l of d.layers) { if (t < z + high(l) / 2) return k; z += high(l); k++ } return k }
  layerAt(d, x, y) { if (Math.abs(x - this.cx) > this.S * 1.25) return -1; let z = high(d.base), best = -1, near = .16; const t = (this.cy + this.S * .36 - y) / this.S / LOW; d.layers.forEach((l, k) => { const m = z + high(l) * .5, q = Math.abs(t - m); if (q < near) { near = q; best = k } z += high(l) }); return best }
  draw(d, v, now = 1e12) {
    const { g, r } = this; this.busy = false; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, this.w, this.h); g.imageSmoothingQuality = 'high'; this.fit(d, v)
    if (d.type === 'burger') this.burger(d, v, now); else this.flat(d, v, now)
    this.vapour(now, v.steam); return this.busy
  }
  base(d, v, b) {
    const { g, cx, cy } = this, S = this.S * 2.75, x = cx - S / 2, y = cy - S / 2, n = SAUCE[ing(d.sauce)?.key] || 0, pie = (s, c, t) => {
      if (t <= 0) return; const k = `pie_${b}${s}${c}`; if (t >= 1) return put(g, k, x, y, S)
      this.busy = true; g.save(); g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.283, r = this.S * 1.32 * t * (1 + .09 * Math.sin(a * 5 + t * 5) + .05 * Math.sin(a * 9)); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * SIN) } g.clip(); put(g, k, x, y, S); g.restore()
    }, s = n ? v.sauce : 0, c = d.cheese ? v.cheese : 0
    if (c < 1) { if (s < 1) pie(0, 0, 1); pie(n, 0, s) } else if (s < 1) pie(0, 1, 1)
    if (c > 0) pie(s > 0 ? n : 0, 1, c < 1 ? c : n ? s : 1)
  }
  flat(d, v, now) {
    const { g } = this, b = d.type === 'pizza' ? v.baked : 0, S = this.S * 2.75
    if (d.type === 'pizza') { if (b < 1) this.base(d, v, 0); if (b > 0) { g.globalAlpha = b; this.base(d, v, 1); g.globalAlpha = 1 } }
    else put(g, 'b_' + (ing(d.base)?.key || 'greens'), this.cx - S / 2, this.cy - S / 2, S)
    const cs = this.S * .46
    for (const p of [...d.items].sort((a, q) => (a.lift ? 1 : 0) - (q.lift ? 1 : 0) || q.y - a.y)) {
      const i = ing(p.i); if (!i) continue; const age = now - (p.born || 0); if (age < 0) { this.busy = true; continue }
      const [up, sq] = falling(age / 460); if (age < 480 || p.lift) this.busy = true
      const x = this.cx + p.x * this.S, y = this.cy - (p.y * SIN + this.lift(d, p.x, p.y) + .02 * b) * this.S, s = cs * (1 + up * .45) * (p.lift ? 1.2 : 1) * (2 - sq)
      g.globalAlpha = Math.min(1, age / 90); cell(g, i, p.v, b, x, y - up * this.S * .9 - (p.lift ? 14 : 0), s); g.globalAlpha = 1
    }
  }
  burger(d, v, now) {
    const W = this.off ||= document.createElement('canvas'), q = W.getContext('2d'), { r, S, cx } = this, P = S * 2.9; if (W.width !== this.c.width || W.height !== this.c.height) { W.width = this.c.width; W.height = this.c.height }
    q.setTransform(r, 0, 0, r, 0, 0); q.clearRect(0, 0, this.w, this.h); q.imageSmoothingQuality = 'high'; let z = 0
    const one = (k, z, up, i, sh = 1) => {
      const y = this.cy - (z + up) * LOW * S
      if (sh && k !== 'l_bunB') { q.globalCompositeOperation = 'source-atop'; q.globalAlpha = .6 * Math.max(0, 1 - up * 2.2); if (k) q.drawImage(shade(k), cx - P / 2 + S * .02, y - P / 2 + S * .035, P, P); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1 }
      if (k) put(q, k, cx - P / 2, y - P / 2, P); else SCAT.slice(0, 7).sort((a, b) => b[1] - a[1]).forEach(([a, b], n) => cell(q, i, n % 6, 0, cx + a * S * 1.15, y - b * FLAT * 1.15 * S - .05 * S, S * .78, S * .78 * .62))
    }
    one('l_bunB', 0, 0); z = high(d.base); const bend = d.layers.length
    d.layers.forEach((l, k) => {
      const i = ing(l), age = now - (d.born?.[k] || 0), [up, sq] = falling(age / 460); if (age < 480) this.busy = true
      if (d.gap === k) z += .16; if (!i || age < 0) return void (z += high(l)); const a = !i.photo && ART[i.key]?.layer; one(a ? 'l_' + a[0] : null, z, up * .9, i); z += high(l)
    })
    if (d.gap === bend) z += .16
    if (v.lid !== 0) one('l_bunT', z, (1 - v.top) * .34 + (v.top < 1 ? .012 * Math.sin(now / 420) * (1 - v.top) : 0), null, v.top > .3)
    this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.drawImage(W, 0, 0); this.g.setTransform(r, 0, 0, r, 0, 0)
  }
  vapour(now, on) {
    const { g } = this; if (!on) { this.steam = []; return } this.busy = true
    if (this.steam.length < 9 && Math.random() < .07) this.steam.push({ x: (Math.random() - .5) * 1.3, y: (Math.random() - .5) * .8, t: now, s: Math.random() })
    this.steam = this.steam.filter(p => now - p.t < 3600)
    for (const p of this.steam) { const t = (now - p.t) / 3600, R = this.S * (.16 + t * .34), x = this.cx + (p.x + Math.sin(t * 5 + p.s * 6) * .07) * this.S, y = this.cy - (p.y * SIN + t) * this.S, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(255,255,255,${.15 * Math.sin(t * Math.PI)})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2) }
  }
}
export const DONE = { sauce: 1, cheese: 1, baked: 1, top: 1 }, RAW = { sauce: 1, cheese: 1, baked: 0, top: 0 }
// A finished dish as a picture. It draws itself again whenever its place on the page changes size or comes back into view
const seen = new ResizeObserver(l => { for (const { target: c } of l) if (c.still && c.clientWidth && c.clientHeight && (Math.abs(c.clientWidth - c.still.w) > 1 || Math.abs(c.clientHeight - c.still.h) > 1)) still(c, c.still.d, c.clientWidth, c.clientHeight, c.still.v) })
export function still(c, d, w, h, v = DONE) {
  if (!c.still) seen.observe(c); c.still = { d, v, w, h }; if (!w || !h) return
  const p = new Plate(c); p.size(w, h, Math.min(2.5, devicePixelRatio)); p.draw({ ...d, gap: undefined, born: undefined, items: d.items.map(i => ({ ...i, born: 0, lift: 0 })) }, v)
}
// A small picture of one ingredient for lists and trays. All are cut to their real edge first, so none looks smaller than the others
const SPOON = { tomatosauce: 'l_spoon1', whitesauce: 'l_spoon2', pesto: 'l_spoon3' }, cutouts = new Map()
function raw(i, type) {
  const c = document.createElement('canvas'), a = ART[i.key] || {}, W = c.width = c.height = 400, g = c.getContext('2d', { willReadFrequently: true }), flat = type === 'burger' || !a.sheet
  if (i.photo) { photoSheet(i); cell(g, i, 0, 0, 200, 200, 400) } else if (a.sheet && !flat) cell(g, i, { onion: 0, pepper: 2 }[i.key] ?? 2, 0, 200, 200, 400)
  else if (SPOON[i.key]) put(g, SPOON[i.key], 0, 0, W); else if (a.layer) put(g, 'l_' + a.layer[0], 0, 0, W); else put(g, i.key === 'dough' ? 'pie_000' : 'b_' + i.key, 0, 0, W)
  const im = g.getImageData(0, 0, W, W), p = im.data; for (let k = 3; k < p.length; k += 4) p[k] = p[k] > 235 ? p[k] : Math.max(0, (p[k] - 165) * 3.35); g.putImageData(im, 0, 0) // without its shadow
  let x0 = W, y0 = W, x1 = 0, y1 = 0; for (let y = 0; y < W; y += 2) for (let x = 0; x < W; x += 2) if (p[(y * W + x) * 4 + 3] > 215) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  return x1 > x0 ? { c, x: x0, y: y0, w: x1 - x0 + 2, h: y1 - y0 + 2 } : null
}
export function thumb(c, i, type) {
  const w = c.width, h = c.height, g = c.getContext('2d'), k = [i.id, type === 'burger', i.photo?.length || i.key].join(); g.clearRect(0, 0, w, h); g.imageSmoothingQuality = 'high'
  let q = cutouts.get(k); if (!q) { q = raw(i, type); if (q) cutouts.set(k, q); else return }
  const s = Math.min(w * .86 / q.w, h * .84 / q.h); g.drawImage(q.c, w / 2 - (q.x + q.w / 2) * s, h / 2 - (q.y + q.h / 2) * s, 400 * s, 400 * s)
}
