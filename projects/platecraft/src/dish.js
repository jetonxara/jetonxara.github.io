// What a dish is: a type, a base, and the things on it. Prices, portions, allergens, and good places for the next piece
import { ing } from './store.js'
import { ART } from './art.js'
export const per = i => i.per || ART[i.key]?.per || 5
export const size = i => ART[i.key]?.size || .14
export const FREE = { pizza: .86, bowl: .84 }
export const empty = (type, base) => ({ id: Math.random().toString(36).slice(2), type, base, sauce: null, cheese: null, items: [], layers: [], text: '' })
export function usage(d) {
  const m = new Map(), add = (k, n) => k && m.set(k, (m.get(k) || 0) + n), c = new Map()
  add(d.base, 1); add(d.sauce, 1); add(d.cheese, 1); for (const l of d.layers) add(l, 1)
  for (const p of d.items) c.set(p.i, (c.get(p.i) || 0) + 1)
  for (const [k, n] of c) add(k, Math.ceil(n / per(ing(k)))); return m
}
const sum = (d, f) => { let t = 0; for (const [k, n] of usage(d)) t += (ing(k)?.[f] || 0) * n; return t }
export const priceOf = d => sum(d, 'price'), costOf = d => sum(d, 'cost')
export const allergens = d => [...new Set([...usage(d).keys()].flatMap(k => ing(k)?.tags || []))]
export const things = d => d.items.length + d.layers.length + !!d.sauce + !!d.cheese
export function spot(d, id) {
  const s = size(ing(id)), R = FREE[d.type]; let best, top = -1
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (R - s * .5), x = Math.cos(a) * r, y = Math.sin(a) * r; let near = 2
    for (const p of d.items) near = Math.min(near, Math.hypot(p.x - x, p.y - y) / (size(ing(p.i)) + s) * (p.i === id ? .72 : 1))
    near += Math.random() * .12; if (near > top) { top = near; best = [x, y] }
  }
  return best
}
export const piece = (i, x, y, born = 0) => ({ i, x: +x.toFixed(3), y: +y.toFixed(3), v: Math.floor(Math.random() * 6), born })
// Can it go on this dish at all, and does it lie loose or fill a whole layer?
export const role = (i, type) => i.group === 'base' ? 'base' : type === 'pizza' && i.group === 'sauce' ? 'sauce' : type === 'pizza' && i.key === 'mozzarella' ? 'cheese' : type === 'burger' ? 'layer' : 'loose'
