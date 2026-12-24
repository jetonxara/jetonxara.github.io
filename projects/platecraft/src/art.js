// The pictures. Loose things lie in sheets of 7 kinds by 6 variants, first raw, then baked
import meta from '../art/meta.json'
import files from '../art/files.gen.js'
const sheets = [['top', 'pepperoni mushroom olive pepper onion tomato basil'], ['topA', 'ham bacon chicken prawn salmon egg corn'], ['topB', 'cucumber avocado feta parmesan chili pineapple crouton']]
const loose = { pepperoni: [6, .16], mushroom: [6, .14], olive: [9, .07], pepper: [5, .17], onion: [5, .14], tomato: [6, .12], basil: [5, .13], ham: [5, .17], bacon: [5, .17], chicken: [5, .15], prawn: [4, .13], salmon: [5, .13], egg: [4, .13], corn: [7, .09], cucumber: [6, .12], avocado: [4, .17], feta: [6, .12], parmesan: [5, .13], chili: [5, .11], pineapple: [5, .12], crouton: [6, .12] }
export const ART = {}
for (const [s, names] of sheets) names.split(' ').forEach((k, i) => (ART[k] = { sheet: s, i, per: loose[k][0], size: loose[k][1] }))
// Whole layers of a burger: picture and height
const T = { bun: ['bunB', .25], beef: ['beef', .24], crispy: ['crispy', .24], veggie: ['veggie', .22], cheddar: ['cheddar', .035], mozzarella: ['mozzarella', .035], lettuce: ['lettuce', .085], tomato: ['tomato', .1], onion: ['onion', .08], cucumber: ['pickle', .05], bacon: ['bacon', .1], egg: ['egg', .09], ketchup: ['ketchup', .03], mayo: ['mayo', .03] }
for (const k in T) (ART[k] ||= {}).layer = T[k]
export const SAUCE = { tomatosauce: 1, whitesauce: 2, pesto: 3 }
export const TOPBUN = .66, pics = {}, wait = {}
export const load = k => wait[k] ||= new Promise(async ok => { const i = new Image(); i.src = files[k]; try { await i.decode() } catch {} pics[k] = i; ok(i) })
export const need = type => Promise.all([...sheets.flatMap(([s]) => type === 'burger' ? [s + 0] : type === 'bowl' ? [s + 0] : [s + 0, s + 1]), ...(type === 'pizza' ? ['pie_000', 'pie_010', 'pie_011', 'pie_001', 'pie_100', 'pie_110', 'pie_111', 'pie_101', 'pie_020', 'pie_021', 'pie_120', 'pie_121', 'pie_030', 'pie_031', 'pie_130', 'pie_131'] : type === 'bowl' ? ['b_greens', 'b_rice', 'b_pasta'] : [...Object.values(T).map(t => 'l_' + t[0]), 'l_bunT'])].map(load))
// Pictures are stored without their empty borders
export function put(g, k, x, y, s) { const m = meta[k], i = pics[k]; if (!i) return; const q = s / m.W; g.drawImage(i, x + m.x * q, y + m.y * q, m.w * q, m.h * q) }
export const CELL = 200
// A photo of the restaurant becomes a sheet like the others: six turns, laid flat, with a shadow
const own = new Map()
export function photoSheet(i) {
  const old = own.get(i.id); if (old && old.src === i.photo) return old.c
  const c = document.createElement('canvas'); c.width = CELL; c.height = CELL * 6; const o = { src: i.photo, c }; own.set(i.id, o)
  const im = new Image(); im.onload = () => {
    const g = c.getContext('2d'), k = Math.min(CELL * .74 / im.width, CELL * .74 / im.height)
    for (let v = 0; v < 6; v++) {
      const t = document.createElement('canvas'); t.width = t.height = CELL; const q = t.getContext('2d'); q.translate(CELL / 2, CELL / 2); q.scale(1, .82); q.rotate(v * 1.047 + (v % 2) * .2); q.drawImage(im, -im.width * k / 2, -im.height * k / 2, im.width * k, im.height * k)
      g.save(); g.beginPath(); g.rect(0, v * CELL, CELL, CELL); g.clip(); g.shadowColor = 'rgba(20,8,0,.55)'; g.shadowBlur = 9; g.shadowOffsetX = 5; g.shadowOffsetY = 7; g.drawImage(t, 0, v * CELL); g.restore()
      // a thin side, so that it does not look like paper
      q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(30,14,4,.45)'; q.fillRect(0, 0, CELL, CELL); g.globalCompositeOperation = 'destination-over'; g.drawImage(t, 0, v * CELL + 3); g.globalCompositeOperation = 'source-over'
    }
    dispatchEvent(new Event('art'))
  }; im.src = i.photo; return c
}
export function cell(g, i, v, baked, x, y, w, h = w) {
  if (i.photo) return g.drawImage(photoSheet(i), 0, v * CELL, CELL, CELL, x - w / 2, y - h / 2, w, h)
  const a = ART[i.key]; if (!a?.sheet) return
  const d = n => { const p = pics[a.sheet + n]; if (p) g.drawImage(p, a.i * CELL, v * CELL, CELL, CELL, x - w / 2, y - h / 2, w, h) }
  if (baked < 1) d(0)
  if (baked > 0) { const o = g.globalAlpha; g.globalAlpha = o * baked; d(1); g.globalAlpha = o }
}
