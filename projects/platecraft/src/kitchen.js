// The kitchen: one ticket per order, with the dish exactly as the guest built it
import { S, act, ing, move, set, watch, example } from './store.js'
import { L, N, esc, TAGS, DISHES } from './lang.js'
import { need } from './art.js'
import { still, DONE } from './plate.js'
import { title } from './customer.js'
import { icon, paint, ago, bell, sheet, close, thumbs, pic } from './ui.js'
export class Kitchen {
  constructor(root) {
    this.root = root; root.innerHTML = '<div class="view"></div>'; this.view = root.firstChild; this.col = 'wait'; this.seen = new Set(S.orders.map(o => o.id)); this.done = new Set()
    root.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; const [k, v] = b.dataset.do.split(':'); this[k]?.(v, b) })
    watch(k => { if (['order', 'move'].includes(k)) for (const o of S.orders) if (['wait', 'new'].includes(o.state) && !this.seen.has(o.id)) { this.seen.add(o.id); this.fresh = o.id; if (!root.closest('[hidden]')) bell() } this.render() })
    setInterval(() => { for (const e of root.querySelectorAll('[data-since]')) { const t = +e.dataset.since; e.textContent = ago(t); e.classList.toggle('late', Date.now() - t > 12 * 60000) } }, 1000); addEventListener('art', () => thumbs(root))
  }
  render() {
    const cols = [['wait', L('New', 'Të reja'), o => ['new', 'wait'].includes(o.state)], ['cook', L('Cooking', 'Po gatuhen'), o => o.state === 'cook'], ['ready', L('Ready', 'Gati'), o => o.state === 'ready']], n = cols.map(c => S.orders.filter(c[2]).length)
    // On a phone one column shows at a time: follow the work when this one is empty
    const at = cols.findIndex(c => c[0] === this.col); if (!n[at] && !this.chosen) { const q = n.findIndex(Boolean); if (q >= 0) this.col = cols[q][0] }
    const none = !n.some(Boolean), html = `<header class="bar"><h1>${L('Kitchen', 'Kuzhina')}</h1><button class="switch" role="switch" aria-checked="${S.pilot}" data-do="pilot">${L('Runs by itself', 'Punon vetë')}<i></i></button></header>
      ${none ? `<div class="empty"><h2>${L('No open orders', 'S’ka porosi të hapura')}</h2><p>${L('Orders from guests show up here the moment they are paid.', 'Porositë e klientëve shfaqen këtu sapo paguhen.')}</p><button class="go" data-do="sample">${L('Send an example order', 'Dërgo një porosi shembull')}</button></div>` : `<div class="tabs" role="tablist">${cols.map((c, k) => `<button role="tab" data-do="show:${c[0]}" aria-selected="${this.col === c[0]}">${c[1]} <i>${n[k]}</i></button>`).join('')}</div>
      <div class="cols">${cols.map((c, k) => `<section class="${this.col === c[0] ? 'now' : ''}" data-keep="k${c[0]}"><h2>${c[1]} <i>${n[k]}</i></h2>${S.orders.filter(c[2]).sort((a, b) => a.at - b.at).map(o => this.ticket(o)).join('')}</section>`).join('')}</div>`}`
    if (paint(this.view, html)) for (const c of this.view.querySelectorAll('[data-dish]')) { const [id, k] = c.dataset.dish.split('/'), o = S.orders.find(o => o.id === id); need(o.dishes[k].type).then(() => c.isConnected && still(c, o.dishes[k], c.clientWidth, c.clientHeight, DONE)) }
    this.fresh = null
  }
  ticket(o) {
    const how = { here: L('Table ', 'Tavolina ') + esc(o.where || '–'), pick: L('Pick up', 'E merr vetë'), home: L('Delivery', 'Dërgesë') }[o.how], next = { new: ['wait', L('Accept', 'Prano')], wait: ['cook', L('Start', 'Nis')], cook: ['ready', L('Ready', 'Gati')], ready: ['done', L('Handed over', 'U dorëzua')] }[o.state]
    return `<article class="ticket ${o.state} ${this.fresh === o.id ? 'fresh' : ''}"><header><b>${o.no}</b><span>${how}<small>${esc(o.who)}</small></span><time data-since="${o.at}">${ago(o.at)}</time></header>${o.tags.length ? `<p class="tags">${o.tags.map(t => `<i>${N(TAGS[t])}</i>`).join('')}</p>` : ''}
      ${o.dishes.map((d, k) => `<div class="dish"><canvas data-dish="${o.id}/${k}"></canvas><div><h3>${esc(title(d))}</h3><ul>${this.lines(o, k).map(([i, n, how]) => { const key = o.id + k + i + n; return `<li><button data-do="tick:${key}" aria-pressed="${this.done.has(key)}"><u>${n}</u>${esc(N(ing(i)?.name || [i, i]))}${how ? `<small>${how}</small>` : ''}</button></li>` }).join('')}</ul></div></div>`).join('')}
      <footer>${o.state === 'new' ? `<button class="soft" data-do="refuse:${o.id}">${L('Refuse', 'Refuzo')}</button>` : ''}<button class="go" data-do="next:${o.id}/${next[0]}"><span>${next[1]}</span></button></footer></article>`
  }
  // In the order the cook needs it: a burger from the bottom up, everything else base first
  lines(o, k) {
    const d = o.dishes[k]; if (d.type === 'burger') return [[d.base, 1, ''], ...d.layers.map((l, n) => [l, n + 1, '+'])].map(([i, n, h]) => [i, h ? n : '•', ''])
    const side = i => { const p = d.items.filter(q => q.i === i); if (p.length < 3) return ''; const l = p.filter(q => q.x < -.08).length / p.length, r = p.filter(q => q.x > .08).length / p.length; return l > .95 ? L('left half', 'gjysma majtas') : r > .95 ? L('right half', 'gjysma djathtas') : '' }
    return o.lines[k].map(([i, n]) => [i, n + '×', side(i)])
  }
  sample() { example() }
  show(c) { this.col = c; this.chosen = true; this.render(); this.chosen = false }
  tick(k) { this.done.has(k) ? this.done.delete(k) : this.done.add(k); this.render() }
  next(v) { const [id, to] = v.split('/'); move(id, to) }
  refuse(id) { move(id, 'no') }
  pilot() { set('pilot', !S.pilot) }
}
