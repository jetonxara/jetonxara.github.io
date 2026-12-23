// Prices, calories, allergens and the short code that stores a dish in a link.
import { MENU } from './menu.js'

export const FEE = 100
export const ALLERGENS = [['gluten', 'Gluten', 'Gluten'], ['dairy', 'Bulmet', 'Dairy'], ['egg', 'Vezë', 'Egg'], ['nuts', 'Arra', 'Nuts'], ['fish', 'Peshk e fruta deti', 'Fish and seafood'], ['sesame', 'Susam', 'Sesame'], ['soy', 'Sojë', 'Soy'], ['mustard', 'Mustardë', 'Mustard']]
export const dishOf = id => MENU.find(m => m.id === id)
export const itemsOf = m => m.groups.flatMap(g => g.items)
const BEEF = 260, PATTIES = { single: 1, double: 2, menu: 1 }, PATTY = ['viç', 'pule', 'vegan']

export const fresh = (id, o = {}) => { const m = dishOf(id); return { dish: id, size: m.sizes[Math.min(1, m.sizes.length - 1)].id, base: m.bases[0].id, sliders: Object.fromEntries(m.sliders.map(s => [s.id, s.start])), items: [], ...o } }

// The burger's size price already holds one patty (or two). The first ones you choose are free, whichever kind.
export const free = s => s.dish === 'burger' ? Math.max(0, PATTIES[s.size] - s.items.filter(i => PATTY.includes(i)).length) : 0
export function sum(s) {
  const m = dishOf(s.dish), size = m.sizes.find(x => x.id === s.size), all = itemsOf(m); let price = size.price, cal = size.cal, gift = s.dish === 'burger' ? PATTIES[s.size] : 0
  cal -= gift * BEEF
  for (const id of s.items) { const i = all.find(x => x.id === id); cal += i.cal; if (gift && PATTY.includes(id)) gift--; else price += i.price }
  return { price, cal }
}
export function allergens(s) { const m = dishOf(s.dish), all = itemsOf(m), t = new Set(m.bases.find(b => b.id === s.base).tags); for (const id of s.items) for (const x of all.find(i => i.id === id).tags) t.add(x); return t }

// pizza!m!klasik!55-15-50!0*1_3*2  (ingredients by their place in the menu)
export function pack(s) {
  const m = dishOf(s.dish), all = itemsOf(m), runs = []
  for (const id of s.items) { const n = all.findIndex(i => i.id === id), l = runs.at(-1); if (l && l[0] === n) l[1]++; else runs.push([n, 1]) }
  return [s.dish, m.sizes.findIndex(x => x.id === s.size), m.bases.findIndex(x => x.id === s.base), m.sliders.map(x => s.sliders[x.id]).join('-'), runs.map(r => r[1] > 1 ? r.join('x') : r[0]).join('_')].join('.')
}
export function unpack(code) {
  try {
    const [d, a, b, c, l] = code.split('.'), m = dishOf(d); if (!m) return null; const all = itemsOf(m), v = c.split('-').map(Number), items = []
    for (const r of l ? l.split('_') : []) { const [n, k = 1] = r.split('x').map(Number); if (!all[n]) return null; for (let i = 0; i < Math.min(12, k); i++) items.push(all[n].id) }
    if (!m.sizes[a] || !m.bases[b] || items.length > 60) return null
    return { dish: d, size: m.sizes[a].id, base: m.bases[b].id, sliders: Object.fromEntries(m.sliders.map((s, i) => [s.id, Math.max(0, Math.min(100, v[i] >= 0 ? v[i] : s.start))])), items }
  } catch { return null }
}
