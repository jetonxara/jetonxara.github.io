// The graphics unit. Vatra puts numbers into its places (from 0xFF20) and then an order into the last one. The unit draws
// into its own pictures, with smooth edges, while the processor goes on. Like the memory, it is simulated as one block, not
// as gates. Every dot is one word: 5 bits red, 6 bits green, 5 bits blue
(function (root) {
'use strict';
const LETTERS = typeof module === 'object' ? require('./letters.js').LETTERS : root.LETTERS;
const AT = 0xFF20, [X, Y, W, H, C, R, A, TO, FROM, N, SY, SW, SH, C2, ANSWER, FONT, ORDER] = Array.from({ length: 17 }, (_, i) => AT + i);
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', two = (s, i) => DIGITS.indexOf(s[i]) << 6 | DIGITS.indexOf(s[i + 1]);
const outlines = LETTERS.map(all => new Map(all.split(' ').map(t => { const k = t.indexOf(':'); return [+t.slice(0, k), t.slice(k + 1)]; })));
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(x => x / 16);
const LETTER_WIDTH = two(outlines[2].get(97), 0) / 1000; // every letter of the typewriter font is as wide as this
const clamp = x => x < 0 ? 0 : x > 1 ? 1 : x;

class Graphics {
  constructor(words) { this.words = words; this.k = 1; this.letters = new Map(); this.reset(); }
  reset() { this.pictures = []; this.screen = { w: 640, h: 400, lw: 640, lh: 400, dots: new Uint16Array(256000) }; this.orders = 0; this.fresh = true; }
  // Mixes a colour into one dot. a goes from 0 to 1
  mix(p, i, c, a) {
    if (a >= 0.998) { p.dots[i] = c; return; } if (a <= 0.002) return; const d = p.dots[i], r = d >> 11, g = d >> 5 & 63, b = d & 31;
    p.dots[i] = r + ((c >> 11) - r) * a + 0.5 << 11 | g + ((c >> 5 & 63) - g) * a + 0.5 << 5 | b + ((c & 31) - b) * a + 0.5;
  }
  span(p, y, x0, x1, c, a) { // whole dots from x0 up to x1
    if (y < 0 || y >= p.h) return; if (x0 < 0) x0 = 0; if (x1 > p.w) x1 = p.w; if (x0 >= x1) return; const k = y * p.w;
    if (a >= 0.998) p.dots.fill(c, k + x0, k + x1); else for (let i = k + x0; i < k + x1; i++) this.mix(p, i, c, a);
  }
  dot(p, x, y, c, a) { if (x >= 0 && y >= 0 && x < p.w && y < p.h) this.mix(p, y * p.w + x, c, a); }
  // How much of the dot (x, y) lies inside a rectangle with round corners
  static corner(x, y, w, h, r) { const dx = x < r ? r - x - 0.5 : x >= w - r ? x + 0.5 - w + r : 0, dy = y < r ? r - y - 0.5 : y >= h - r ? y + 0.5 - h + r : 0; return dx > 0 && dy > 0 ? clamp(r + 0.5 - Math.sqrt(dx * dx + dy * dy)) : 1; }
  rectangle(p, x, y, w, h, r, c, a) {
    r = Math.min(r, w >> 1, h >> 1);
    for (let j = Math.max(0, -y); j < h && y + j < p.h; j++) {
      const e = r && (j < r || j >= h - r) ? r : 0; this.span(p, y + j, x + e, x + w - e, c, a);
      for (let i = 0; i < e; i++) { const k = Graphics.corner(i, j, w, h, r) * a; if (k > 0) { this.dot(p, x + i, y + j, c, k); this.dot(p, x + w - 1 - i, y + j, c, k); } }
    }
  }
  gradient(p, x, y, w, h, r, c, e, a) { // from the colour c at the top to e at the bottom
    r = Math.min(r, w >> 1, h >> 1); const f = [c >> 11, c >> 5 & 63, c & 31], t = [e >> 11, e >> 5 & 63, e & 31];
    for (let j = Math.max(0, -y); j < h && y + j < p.h; j++) {
      const k = h > 1 ? j / (h - 1) : 0, q = f.map((v, i) => v + (t[i] - v) * k), four = DITHER.slice((y + j & 3) * 4, (y + j & 3) * 4 + 4).map(d => (q[0] + d | 0) << 11 | (q[1] + d | 0) << 5 | q[2] + d | 0);
      for (let i = Math.max(0, -x); i < w && x + i < p.w; i++) this.mix(p, (y + j) * p.w + x + i, four[x + i & 3], r && (j < r || j >= h - r) ? Graphics.corner(i, j, w, h, r) * a : a);
    }
  }
  shadow(p, x, y, w, h, r, a, soft) { // a dark, soft edge around the rectangle. The window itself covers the rest
    const x0 = Math.max(0, x - soft), x1 = Math.min(p.w, x + w + soft), y0 = Math.max(0, y - soft), y1 = Math.min(p.h, y + h + soft), cx = x + w / 2, cy = y + h / 2, hw = w / 2 - r, hh = h / 2 - r, d = p.dots;
    if (x1 <= x0) return; const row = new Int32Array(x1 - x0), side = Float64Array.from(row, (_, i) => Math.max(0, Math.abs(x0 + i + 0.5 - cx) - hw)), l = x + r - x0, e = x + w - r - x0; let before = -1;
    for (let j = y0; j < y1; j++) {
      const dy = Math.max(0, Math.abs(j + 0.5 - cy) - hh); if (dy !== before) { before = dy; for (let i = 0; i < row.length; i++) { const dx = side[i], q = 1 - ((dx && dy ? Math.sqrt(dx * dx + dy * dy) : dx + dy) - r) / soft; row[i] = q <= 0 ? 256 : 256 - (q >= 1 ? 1 : q * q) * a * 256; } }
      const skip = j >= y && j < y + h - 14 * this.k; for (let i = 0, k = j * p.w + x0; i < row.length; i++) { if (skip && i === l && e > l) i = e; const t = row[i]; if (t < 256) { const o = d[k + i]; d[k + i] = ((o >> 11) * t + 128 >> 8) << 11 | ((o >> 5 & 63) * t + 128 >> 8) << 5 | (o & 31) * t + 128 >> 8; } }
    }
  }
  outline(p, x, y, w, h, r, c, a, t) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (j >= Math.max(r, t) && j < h - Math.max(r, t) && i === t) i = w - t; const inner = i >= t && j >= t && i < w - t && j < h - t ? Graphics.corner(i - t, j - t, w - 2 * t, h - 2 * t, Math.max(0, r - t)) : 0, k = Graphics.corner(i, j, w, h, r) - inner;
      if (k > 0) this.dot(p, x + i, y + j, c, k * a);
    }
  }
  circle(p, x, y, r, c, a) {
    for (let j = Math.max(0, Math.floor(y - r - 1)); j <= y + r + 1 && j < p.h; j++) {
      const dy = j + 0.5 - y, out = (r + 0.5) ** 2 - dy * dy; if (out <= 0) continue; const o = Math.sqrt(out), q = (r - 0.5) ** 2 - dy * dy, n = r > 0.5 && q > 0 ? Math.sqrt(q) : 0;
      const l = Math.floor(x - o), e = Math.ceil(x + o), a0 = n ? Math.ceil(x - n - 0.5) : e, a1 = n ? Math.floor(x + n + 0.5) : e;
      if (a0 < a1) this.span(p, j, a0, a1, c, a);
      for (let i = l; i <= e; i++) { if (n && i >= a0 && i < a1) { i = a1 - 1; continue; } const k = clamp(r + 0.5 - Math.sqrt((i + 0.5 - x) ** 2 + dy * dy)); if (k > 0) this.dot(p, i, j, c, k * a); }
    }
  }
  line(p, x0, y0, x1, y1, t, c, a) { // with round ends, t thick
    const r = Math.max(t / 2, 0.5), thin = t < 1 ? t : 1, dx = x1 - x0, dy = y1 - y0, long = dx * dx + dy * dy, m = r + 1;
    if (long > 4e7) return; if (long < 1e-9) return this.circle(p, x0, y0, r, c, a * thin);
    for (let j = Math.max(0, Math.floor(Math.min(y0, y1) - m)); j <= Math.max(y0, y1) + m && j < p.h; j++) {
      const cy = j + 0.5; let s = 0, e = 1; if (Math.abs(dy) > 1e-9) { s = (cy - m - y0) / dy; e = (cy + m - y0) / dy; if (s > e) [s, e] = [e, s]; s = clamp(s); e = clamp(e); }
      const xa = x0 + dx * s, xb = x0 + dx * e, from = Math.max(0, Math.floor(Math.min(xa, xb) - m)), to = Math.min(p.w - 1, Math.ceil(Math.max(xa, xb) + m));
      for (let i = from; i <= to; i++) { const px = i + 0.5 - x0, py = cy - y0, k = clamp((px * dx + py * dy) / long), ex = px - k * dx, ey = py - k * dy, d = clamp(r + 0.5 - Math.sqrt(ex * ex + ey * ey)); if (d > 0) this.mix(p, j * p.w + i, c, d * a * thin); }
    }
  }
  triangle(p, x0, y0, x1, y1, x2, y2, c, a) {
    if ((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0) < 0) [x1, y1, x2, y2] = [x2, y2, x1, y1];
    const side = [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]].map(([a, b, e, f]) => { const l = Math.hypot(e - a, f - b) || 1; return [-(f - b) / l, (e - a) / l, ((f - b) * a - (e - a) * b) / l]; });
    for (let j = Math.max(0, Math.floor(Math.min(y0, y1, y2) - 1)); j <= Math.max(y0, y1, y2) + 1 && j < p.h; j++) for (let i = Math.max(0, Math.floor(Math.min(x0, x1, x2) - 1)); i <= Math.max(x0, x1, x2) + 1 && i < p.w; i++) {
      const k = Math.min(...side.map(s => clamp(s[0] * (i + 0.5) + s[1] * (j + 0.5) + s[2] + 0.5))); if (k > 0) this.mix(p, j * p.w + i, c, k * a); }
  }
  // Fills the outline of a letter. Every edge adds how much of each dot lies to its right, so the edges come out smooth
  letter(font, size, code, part) {
    size = Math.round(size * 4) / 4; const key = ((font << 12 | size * 4) << 8 | code) << 2 | part, old = this.letters.get(key); if (old) return old;
    const s = outlines[font].get(code) || outlines[font].get(63), k = size / 1000, contours = []; let now = [];
    for (let i = 2; i < s.length; i += 4) { const x = two(s, i), y = two(s, i + 2); now.push([((x >> 1) - 512) * k + part / 4, -((y >> 1) - 512) * k, y & 1]); if (x & 1) { contours.push(now); now = []; } }
    const all = contours.flat(), g = { step: two(s, 0) * k, x: 0, y: 0, w: 0, h: 0, a: null };
    if (all.length) {
      g.x = Math.floor(Math.min(...all.map(q => q[0]))); g.y = Math.floor(Math.min(...all.map(q => q[1]))); g.w = Math.ceil(Math.max(...all.map(q => q[0]))) - g.x + 1; g.h = Math.ceil(Math.max(...all.map(q => q[1]))) - g.y + 1;
      const w = g.w + 1, sum = new Float32Array(w * g.h + 2), edge = (x0, y0, x1, y1) => {
        if (y0 === y1) return; const dir = y0 < y1 ? 1 : -1; if (dir < 0) [x0, y0, x1, y1] = [x1, y1, x0, y0]; const slope = (x1 - x0) / (y1 - y0);
        for (let y = Math.floor(y0); y < y1; y++) {
          const a = Math.max(y0, y), b = Math.min(y1, y + 1), d = (b - a) * dir; let xa = x0 + (a - y0) * slope, xb = x0 + (b - y0) * slope; if (xa > xb) [xa, xb] = [xb, xa]; const f = Math.floor(xa), row = y * w;
          if (xb <= f + 1) { const m = (xa + xb) / 2 - f; sum[row + f] += d * (1 - m); sum[row + f + 1] += d * m; }
          else { let before = 0; for (let x = f; x < xb; x++) { const l = Math.max(xa, x), r = Math.min(xb, x + 1), share = (r - l) / (xb - xa), area = share * (x + 1 - (l + r) / 2) + (l - xa) / (xb - xa); sum[row + x] += d * (area - before); before = area; } sum[row + Math.ceil(xb)] += d * (1 - before); }
        }
      };
      for (const c of contours) for (let i = 0; i < c.length; i++) { const p = c[i], q = c[(i + 1) % c.length]; if (!p[2]) continue; if (q[2]) edge(p[0] - g.x, p[1] - g.y, q[0] - g.x, q[1] - g.y); else { const e = c[(i + 2) % c.length], n = Math.max(2, Math.ceil(Math.sqrt(size) / 2)); let px = p[0], py = p[1]; for (let j = 1; j <= n; j++) { const t = j / n, u = 1 - t, nx = u * u * p[0] + 2 * u * t * q[0] + t * t * e[0], ny = u * u * p[1] + 2 * u * t * q[1] + t * t * e[1]; edge(px - g.x, py - g.y, nx - g.x, ny - g.y); px = nx; py = ny; } } }
      g.a = new Float32Array(g.w * g.h); for (let y = 0; y < g.h; y++) { let t = 0; for (let x = 0; x < g.w; x++) { t += sum[y * w + x]; g.a[y * g.w + x] = Math.min(1, Math.abs(t)) ** 0.85; } }
    }
    if (this.letters.size > 6000) this.letters.clear(); this.letters.set(key, g); return g;
  }
  text(p, x, y, at, n, c, a, font, size) { // y is the line the letters stand on. Without a picture it only measures
    let pen = x; if (n > 2100) n = 0; size = Math.max(4, Math.min(400, size)); const cell = font === 2 ? Math.round(LETTER_WIDTH * size / this.k) * this.k : 0;
    for (let i = 0; i < n; i++) {
      const g = this.letter(font, size, this.words[at + i & 65535] & 255, Math.floor((pen - Math.floor(pen)) * 4)), left = Math.floor(pen) + g.x; pen += cell || g.step;
      if (p && g.a && left < p.w && left + g.w > 0) for (let j = 0; j < g.h; j++) { const v = y + g.y + j; if (v < 0 || v >= p.h) continue; for (let k = 0; k < g.w; k++) { const q = g.a[j * g.w + k]; if (q > 0 && left + k >= 0 && left + k < p.w) this.mix(p, v * p.w + left + k, c, q * a); } }
    }
    return Math.ceil(pen - x);
  }
  copy(p, x, y, w, h, q, sx, sy, sw, sh, r, a) {
    const same = sw === w && sh === h; r = Math.min(r, w >> 1, h >> 1);
    for (let j = Math.max(0, -y); j < h && y + j < p.h; j++) {
      const to = (y + j) * p.w + x, round = r && (j < r || j >= h - r), i0 = Math.max(0, -x), i1 = Math.min(w, p.w - x); if (i0 >= i1) return;
      if (same) {
        if (sy + j < 0 || sy + j >= q.h) continue; const from = (sy + j) * q.w + sx, last = Math.min(i1, q.w - sx);
        if (!round && a > 0.998) { p.dots.set(q.dots.subarray(from + i0, from + last), to + i0); continue; }
        for (let i = i0; i < last; i++) this.mix(p, to + i, q.dots[from + i], round ? Graphics.corner(i, j, w, h, r) * a : a);
      } else { // stretched, with smooth steps between the dots
        const v = Math.max(0, Math.min(sh - 1.001, (j + 0.5) * sh / h - 0.5)), v0 = v | 0, fv = v - v0, a0 = (sy + v0) * q.w + sx, a1 = Math.min(q.h - 1, sy + v0 + 1) * q.w + sx, d = q.dots;
        for (let i = i0; i < i1; i++) {
          const u = Math.max(0, Math.min(sw - 1.001, (i + 0.5) * sw / w - 0.5)), u0 = u | 0, fu = u - u0, A = d[a0 + u0], B = d[a0 + u0 + 1], E = d[a1 + u0], F = d[a1 + u0 + 1]; let c = A;
          if (A !== B || A !== E || A !== F) { const k0 = (1 - fu) * (1 - fv), k1 = fu * (1 - fv), k2 = (1 - fu) * fv, k3 = fu * fv; c = (A >> 11) * k0 + (B >> 11) * k1 + (E >> 11) * k2 + (F >> 11) * k3 + 0.5 << 11 | (A >> 5 & 63) * k0 + (B >> 5 & 63) * k1 + (E >> 5 & 63) * k2 + (F >> 5 & 63) * k3 + 0.5 << 5 | (A & 31) * k0 + (B & 31) * k1 + (E & 31) * k2 + (F & 31) * k3 + 0.5; }
          this.mix(p, to + i, c, round ? Graphics.corner(i, j, w, h, r) * a : a);
        }
      }
    }
  }
  blur(p, x, y, w, h, n) { // frosted glass: every dot becomes the average of its neighbours, along the rows and then along the columns
    if (x < 0) { w += x; x = 0; } if (y < 0) { h += y; y = 0; } w = Math.min(w, p.w - x); h = Math.min(h, p.h - y); if (w < 2 || h < 2) return;
    const run = (first, step, len) => { const at = i => p.dots[first + step * (i < 0 ? 0 : i >= len ? len - 1 : i)], out = this.row ||= new Uint16Array(4096); let r = 0, g = 0, b = 0; const m = 2 * n + 1; for (let i = -n; i <= n; i++) { const c = at(i); r += c >> 11; g += c >> 5 & 63; b += c & 31; }
      for (let i = 0; i < len; i++) { out[i] = (r / m + 0.5 | 0) << 11 | (g / m + 0.5 | 0) << 5 | (b / m + 0.5 | 0); const o = at(i - n), c = at(i + n + 1); r += (c >> 11) - (o >> 11); g += (c >> 5 & 63) - (o >> 5 & 63); b += (c & 31) - (o & 31); } for (let i = 0; i < len; i++) p.dots[first + step * i] = out[i]; };
    for (let twice = 0; twice < 2; twice++) { for (let j = 0; j < h; j++) run((y + j) * p.w + x, 1, w); for (let i = 0; i < w; i++) run(y * p.w + x + i, p.w, h); }
  }
  // Vatra works on a screen of, say, 960 by 600. The unit draws everything k times finer, so that every dot of the real
  // display gets its own dot. When k changes, the pictures are stretched, and Vatra is asked to draw again
  zoom(k) {
    if (Math.abs(k - this.k) < 0.001) return false; this.k = k; this.letters.clear();
    this.pictures = this.pictures.map(q => { const w = Math.round(q.lw * k), h = Math.round(q.lh * k), p = { w, h, lw: q.lw, lh: q.lh, dots: new Uint16Array(w * h) }; this.copy(p, 0, 0, w, h, q, 0, 0, q.w, q.h, 0, 1); return p; }); return true;
  }
  run(order) {
    const m = this.words, k = this.k, s = n => m[n] << 16 >> 16, e = v => Math.round(v * k), size = (from, n) => n === 1 ? Math.max(1, Math.round(k)) : e(from + n) - e(from), lx = s(X), ly = s(Y), lw = s(W), lh = s(H), c = m[C], r = Math.round(s(R) * k), a = Math.min(256, m[A]) / 256, id = m[TO] & 63, f = k / 8; this.orders++;
    if (order === 1) { if (lw > 0 && lh > 0 && lw <= 2048 && lh <= 2048) { const w = e(lw), h = e(lh), p = this.pictures[id], dots = p && p.w * p.h === w * h ? p.dots : new Uint16Array(w * h); dots.fill(c); this.pictures[id] = { w, h, lw, lh, dots }; } return; }
    const font = Math.min(2, m[FONT] & 3), px = (m[FONT] >> 2) * k; if (order === 8) { m[ANSWER] = Math.ceil(this.text(null, 0, 0, m[FROM], m[N], 0, 0, font, px) / k); return; }
    const p = this.pictures[id]; if (!p) return; const x = e(lx), y = e(ly), w = size(lx, lw), h = size(ly, lh);
    switch (order) {
      case 2: return this.rectangle(p, x, y, w, h, r, c, a);
      case 3: return this.gradient(p, x, y, w, h, r, c, m[C2], a);
      case 4: return this.shadow(p, x, y, w, h, r, a, Math.max(1, Math.round(s(N) * k)));
      case 5: return this.circle(p, lx * f, ly * f, s(R) * f, c, a);
      case 6: return this.line(p, lx * f, ly * f, lw * f, lh * f, s(R) * f, c, a);
      case 7: m[ANSWER] = Math.ceil(this.text(p, lx * k, y, m[FROM], m[N], c, a, font, px) / k); return;
      case 9: { const q = this.pictures[m[FROM] & 63]; if (!q) return; const sx = s(N), sy = s(SY), sw = s(SW), sh = s(SH), one = sw === lw && sh === lh; this.copy(p, x, y, w, h, q, e(sx), e(sy), one ? w : size(sx, sw), one ? h : size(sy, sh), r, a); return; }
      case 11: { const up = Math.min(p.h, Math.max(0, e(s(N)))); p.dots.copyWithin(0, up * p.w); p.dots.fill(c, (p.h - up) * p.w); return; }
      case 12: return this.outline(p, x, y, w, h, r, c, a, Math.max(1, Math.round(s(N) * k)));
      case 13: return this.triangle(p, lx * f, ly * f, lw * f, lh * f, s(N) * f, s(SY) * f, c, a);
      case 14: return this.blur(p, x, y, w, h, Math.max(1, Math.min(60, Math.round(s(N) * k))));
    }
  }
  show() { const p = this.pictures[0]; if (!p) return; if (p.w !== this.screen.w || p.h !== this.screen.h) this.screen = { w: p.w, h: p.h, dots: new Uint16Array(p.w * p.h) }; this.screen.dots.set(p.dots); this.screen.lw = p.lw; this.screen.lh = p.lh; this.fresh = true; }
}
Object.assign(root, { Graphics, GPU: { X, Y, W, H, C, R, A, TO, FROM, N, SY, SW, SH, C2, ANSWER, FONT, ORDER } });
})(typeof module === 'object' ? module.exports : window);
