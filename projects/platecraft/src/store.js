// One restaurant, shared by all three sides and by every open tab of this browser. No server: this is a demo
import { INGREDIENTS, IDEAS } from './seed.js'
import { usage, priceOf, costOf, allergens, empty, piece, spot, per } from './dish.js'
const KEY = 'platecraft-3', watchers = new Set()
const fresh = () => ({ v: 1, name: 'Zjarr', open: true, accept: true, reorder: true, pilot: true, margin: 65, types: { pizza: true, burger: true, bowl: true }, ingredients: structuredClone(INGREDIENTS), orders: [], buys: [], log: [], next: 101 })
export let S = fresh()
let bus
const read = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v === 1) return void (S = s) } catch {} day() }
const tell = kind => watchers.forEach(f => f(kind))
export function connect() {
  read()
  try { bus = new BroadcastChannel(KEY); bus.onmessage = e => { S = e.data.s; tell(e.data.k) } } catch {}
  setInterval(tick, 1000)
}
export const watch = f => (watchers.add(f), () => watchers.delete(f))
// Every change goes through here: save, tell the other sides, tell the other tabs
export function act(kind, fn) {
  const r = fn(S)
  try { localStorage.setItem(KEY, JSON.stringify(S)) } catch { S.full = true }
  try { bus?.postMessage({ k: kind, s: S }) } catch {}
  tell(kind); return r
}
export const ing = id => S.ingredients.find(i => i.id === id)
export const note = (s, icon, en, sq) => { s.log.unshift({ at: Date.now(), icon, text: [en, sq] }); s.log.length = Math.min(s.log.length, 60) }
export const reset = () => act('reset', () => { S = fresh(); day() })
// Dishes somebody could have ordered
function ready(k) {
  const q = IDEAS[k % IDEAS.length], d = empty(q.type, q.base || { pizza: 'dough', burger: 'bun', bowl: 'greens' }[q.type]); d.sauce = q.sauce || null; d.cheese = q.cheese || null; d.text = q.name[0]
  for (const a of q.add) if (q.type === 'burger') d.layers.push(a); else for (let n = per(ing(a)); n--;) d.items.push(piece(a, ...spot(d, a))); return d
}
const GUESTS = ['Ana', 'Besnik', 'Drita', 'Erion', 'Mira', 'Luan', 'Sara', 'Gent', 'Elira']
// The demo starts in the middle of a normal day, so that every screen has something to show
function day() {
  const now = Date.now(), put = (k, ago, state, dishes) => { const o = { id: 'day' + k, no: S.next++, at: now - ago, who: GUESTS[k % GUESTS.length], how: ['here', 'here', 'pick'][k % 3], where: k % 3 === 2 ? '' : String(2 + (k * 5) % 11), dishes, lines: dishes.map(d => [...usage(d)]), prices: dishes.map(priceOf), state, slow: true, wait: 14, t: { [state]: now } }; o.total = o.prices.reduce((a, b) => a + b, 0); o.cost = dishes.reduce((a, d) => a + costOf(d), 0); o.tags = [...new Set(dishes.flatMap(allergens))]; for (const l of o.lines) for (const [i, n] of l) ing(i).stock -= n; S.orders.unshift(o); return o }
  ;[[0], [1, 4], [3], [2], [5, 0], [4], [1]].forEach((l, k) => put(k, (190 - k * 24) * 60000, 'done', l.map(ready))); put(7, 6 * 60000, 'cook', [ready(1)]); put(8, 80000, 'wait', [ready(3), ready(4)])
  for (const i of S.ingredients) i.stock = Math.max(i.low + 2, i.stock)
  note(S, 'van', '24 portions of Mozzarella arrived', 'Erdhën 24 porcione Mocarela'); note(S, 'cook', 'Kitchen started order 108', 'Kuzhina nisi porosinë 108'); note(S, 'order', `Order 109 came in and was paid: ${S.orders[0].total}\u00a0L`, `Erdhi porosia 109, e paguar: ${S.orders[0].total}\u00a0L`)
  S.log.slice(0, 3).forEach((l, k) => l.at = now - [80000, 6 * 60000, 41 * 60000][k])
}
export const example = () => place({ dishes: [ready(Math.floor(Math.random() * IDEAS.length))], who: GUESTS[Math.floor(Math.random() * 9)], how: 'here', where: String(1 + Math.floor(Math.random() * 12)), card: true })
// How many portions can still be sold, with what is already in a basket taken off
export const left = (id, basket = []) => { const i = ing(id); if (!i || i.gone || !i.on) return 0; let n = i.stock; for (const d of basket) n -= usage(d).get(id) || 0; return Math.max(0, n) }
export const missing = (dishes) => { const need = new Map(); for (const d of dishes) for (const [k, n] of usage(d)) need.set(k, (need.get(k) || 0) + n); return [...need].filter(([k, n]) => left(k) < n).map(([k]) => k) }

export function place({ dishes, who, how, where, card }) {
  if (!S.open || !dishes.length || missing(dishes).length) return null
  return act('order', s => {
    const o = { id: crypto.randomUUID?.() || String(Math.random()).slice(2), no: s.next++, at: Date.now(), who, how, where, card, dishes: structuredClone(dishes), lines: dishes.map(d => [...usage(d)].map(([k, n]) => [k, n])), prices: dishes.map(priceOf), total: 0, cost: 0, tags: [...new Set(dishes.flatMap(allergens))], state: 'new', t: {} }
    o.total = o.prices.reduce((a, b) => a + b, 0) + (how === 'home' ? 150 : 0); o.cost = dishes.reduce((a, d) => a + costOf(d), 0); o.wait = Math.min(45, 12 + 4 * s.orders.filter(x => ['new', 'cook'].includes(x.state)).length + 2 * dishes.length); s.orders.unshift(o); s.orders.length = Math.min(s.orders.length, 60)
    note(s, 'order', `Order ${o.no} came in and was paid: ${Math.round(o.total)} L`, `Erdhi porosia ${o.no}, e paguar: ${Math.round(o.total)} L`)
    let n = 0
    for (const l of o.lines) for (const [k, q] of l) { const i = ing(k); i.stock = Math.max(0, i.stock - q); n += q; check(s, i) }
    note(s, 'stock', `${n} portions taken off the stock`, `U hoqën ${n} porcione nga stoku`)
    if (s.accept) { o.state = 'wait'; o.t.wait = Date.now(); note(s, 'ticket', `Ticket ${o.no} sent to the kitchen`, `Fatura ${o.no} shkoi në kuzhinë`) }
    return o
  })
}
// Running low: order more by itself. Empty: it leaves the menu at once, because everybody looks at the same stock
function check(s, i) {
  if (i.stock <= 0) note(s, 'out', `${i.name[0]} sold out and left the menu`, `${i.name[1] || i.name[0]} mbaroi dhe u hoq nga menuja`)
  if (s.reorder && i.stock <= i.low && !s.buys.some(b => b.i === i.id && !b.done)) {
    s.buys.unshift({ i: i.id, n: Math.max(5, i.par - i.stock), at: Date.now(), due: Date.now() + 45000 }); s.buys.length = Math.min(s.buys.length, 40)
    note(s, 'buy', `${i.name[0]} is low: ${s.buys[0].n} portions ordered from the supplier`, `${i.name[1] || i.name[0]} po mbaron: u porositën ${s.buys[0].n} porcione`)
  }
}
export const STEPS = ['new', 'wait', 'cook', 'ready', 'done']
export const move = (id, to) => act('move', s => {
  const o = s.orders.find(o => o.id === id); if (!o || o.state === 'no' || STEPS.indexOf(to) <= STEPS.indexOf(o.state) && to !== 'no') return
  if (to === 'no') { for (const l of o.lines) for (const [k, q] of l) { const i = ing(k); if (i) i.stock += q } note(s, 'no', `Order ${o.no} refused, money and stock returned`, `Porosia ${o.no} u refuzua, u kthyen paratë dhe stoku`) }
  o.state = to; o.t[to] = Date.now()
  const m = { wait: [`Order ${o.no} accepted`, `Porosia ${o.no} u pranua`], cook: [`Kitchen started order ${o.no}`, `Kuzhina nisi porosinë ${o.no}`], ready: [`Order ${o.no} is ready, customer told`, `Porosia ${o.no} është gati, klienti u njoftua`], done: [`Order ${o.no} handed over`, `Porosia ${o.no} u dorëzua`] }[to]
  if (m) note(s, to, ...m)
})
export const restock = (id, n) => act('stock', s => { const i = ing(id); i.stock = Math.max(0, Math.min(999, i.stock + n)); if (n < 0) check(s, i) })
export function saveIngredient(d) { return act('menu', s => { const old = ing(d.id); if (old) Object.assign(old, d); else { s.ingredients.push(d); note(s, 'new', `${d.name[0]} is new on the menu`, `${d.name[1] || d.name[0]} u shtua në menu`) } return d.id }) }
export const drop = id => act('menu', s => { const i = ing(id); i.gone = true; note(s, 'no', `${i.name[0]} removed from the menu`, `${i.name[1] || i.name[0]} u hoq nga menuja`) })
export const set = (k, v) => act('set', s => { s[k] = v })
// Time passes: deliveries arrive, and the kitchen can run by itself for the demo
function tick() {
  const now = Date.now()
  if (S.buys.some(b => !b.done && b.due <= now)) act('stock', s => { for (const b of s.buys) if (!b.done && b.due <= now) { b.done = now; const i = ing(b.i); if (i) { i.stock += b.n; note(s, 'van', `${b.n} portions of ${i.name[0]} arrived`, `Erdhën ${b.n} porcione ${i.name[1] || i.name[0]}`) } } })
  if (S.pilot) for (const o of [...S.orders]) { const age = (now - (o.t[o.state] || o.at)) / (o.slow ? 6 : 1); if (o.state === 'wait' && age > 7000) return move(o.id, 'cook'); if (o.state === 'cook' && age > 14000) return move(o.id, 'ready') ; if (o.state === 'ready' && age > 30000) return move(o.id, 'done') }
}
