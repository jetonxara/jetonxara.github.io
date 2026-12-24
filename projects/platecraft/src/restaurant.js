// The owner: ingredients, prices, stock, photos, and what the app does by itself
import { S, act, ing, set, restock, saveIngredient, drop, watch, reset } from './store.js'
import { L, N, money, esc, TAGS, GROUPS, DISHES } from './lang.js'
import { LIBRARY } from './seed.js'
import { ART } from './art.js'
import { cut } from './cutout.js'
import { thumb } from './plate.js'
import { icon, paint, pic, pop, sheet, close, toast, thumbs, ago } from './ui.js'
export class Restaurant {
  constructor(root) {
    this.root = root; root.innerHTML = '<div class="view"></div>'; this.view = root.firstChild; this.tab = 'today'; this.find = ''
    root.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || b.disabled || b.closest('.bye')) return; const [k, v] = b.dataset.do.split(':'); this[k]?.(v, b) })
    root.addEventListener('input', e => this.typed(e.target)); root.addEventListener('change', e => { const t = e.target; if (t.type === 'file') this.file(t.files[0]); if (t.dataset.f === 'margin') set('margin', +t.value); if (t.dataset.f === 'name') set('name', t.value.trim() || 'Zjarr') })
    root.addEventListener('dragover', e => { if (this.form) e.preventDefault() }); root.addEventListener('drop', e => { if (this.form) { e.preventDefault(); this.file(e.dataTransfer.files[0]) } })
    root.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])][0]; if (this.form && f) this.file(f) })
    watch(() => this.render()); addEventListener('art', () => thumbs(root)); setInterval(() => { if (S.buys.some(b => !b.done)) for (const e of root.querySelectorAll('[data-due]')) e.textContent = Math.max(0, Math.ceil((e.dataset.due - Date.now()) / 1000)) + ' s' }, 1000)
  }
  close() { this.form = null; close(this.root) }
  go(t) { this.tab = t; this.render() }
  render() {
    const T = { today: L('Today', 'Sot'), menu: L('Ingredients', 'Përbërësit'), rules: L('Automation', 'Automatika') }
    paint(this.view, `<header class="bar"><h1>${L('Restaurant', 'Restoranti')}</h1><button class="switch" role="switch" aria-checked="${S.open}" data-do="flip:open">${S.open ? L('Open', 'Hapur') : L('Closed', 'Mbyllur')}<i></i></button></header><div class="tabs" role="tablist">${Object.entries(T).map(([k, v]) => `<button role="tab" data-do="go:${k}" data-f="t${k}" aria-selected="${this.tab === k}">${v}</button>`).join('')}</div><div class="page" data-keep="p${this.tab}">${this[this.tab]()}</div>`)
  }
  today() {
    const ok = S.orders.filter(o => o.state !== 'no'), sum = ok.reduce((a, o) => a + o.total, 0), cost = ok.reduce((a, o) => a + o.cost, 0), use = new Map(); for (const o of ok) for (const l of o.lines) for (const [k, n] of l) if (ing(k)?.group !== 'base') use.set(k, (use.get(k) || 0) + n)
    const top = [...use].sort((a, b) => b[1] - a[1]).slice(0, 5), buys = S.buys.filter(b => !b.done)
    return `<div class="split"><div><div class="sums"><div><b>${ok.length}</b><span>${L('orders', 'porosi')}</span></div><div><b>${money(sum)}</b><span>${L('sold', 'shitje')}</span></div><div><b>${sum ? Math.round((1 - cost / sum) * 100) + ' %' : '–'}</b><span>${L('left after ingredients', 'mbetet pas përbërësve')}</span></div></div>
      ${top.length ? `<h2>${L('Most wanted', 'Më të kërkuarat')}</h2><ul class="bars">${top.map(([k, n]) => `<li>${pic(k, 44, 38)}<span>${esc(N(ing(k).name))}</span><i style="--w:${n / top[0][1]}"></i><b>${n}</b></li>`).join('')}</ul>` : ''}
      ${buys.length ? `<h2>${L('On the way from the supplier', 'Po vijnë nga furnitori')}</h2><ul class="buys">${buys.map(b => `<li>${icon('van')}<span>${b.n} × ${esc(N(ing(b.i).name))}</span><b data-due="${b.due}">${Math.max(0, Math.ceil((b.due - Date.now()) / 1000))} s</b></li>`).join('')}</ul>` : ''}
      </div><div><h2>${L('What the app did by itself', 'Çfarë bëri aplikacioni vetë')}</h2>${S.log.length ? `<ol class="feed">${S.log.slice(0, 30).map(l => `<li class="f-${l.icon}">${icon(l.icon)}<span>${esc(N(l.text))}</span><time>${new Date(l.at).toTimeString().slice(0, 5)}</time></li>`).join('')}</ol>` : `<p class="none">${L('Nothing yet. Order something on the guest side and watch.', 'Ende asgjë. Porosit diçka te klienti dhe shiko.')}</p>`}</div></div>`
  }
  menu() {
    const list = S.ingredients.filter(i => !i.gone && (!this.find || i.name.join(' ').toLowerCase().includes(this.find.toLowerCase())))
    return `<div class="tools"><input type="search" data-f="find" placeholder="${L('Search', 'Kërko')}" aria-label="${L('Search', 'Kërko')}" value="${esc(this.find)}"><button class="go" data-do="make">${icon('plus')}<span>${L('Add ingredient', 'Shto përbërës')}</span></button></div>${Object.keys(GROUPS).map(g => { const l = list.filter(i => i.group === g); return l.length ? `<h2>${N(GROUPS[g])}</h2><ul class="stock">${l.map(i => `<li class="${i.on ? '' : 'off'} ${i.stock <= 0 ? 'out' : i.stock <= i.low ? 'low' : ''}"><button class="who" data-do="open:${i.id}" data-f="o${i.id}">${pic(i, 56, 48)}<span><b>${esc(N(i.name))}</b><small>${i.uses.map(u => N(DISHES[u])).join(', ')}</small></span></button><span class="num">${money(i.cost)}<small>${L('costs you', 'kosto')}</small></span><span class="num">${money(i.price)}<small>${L('price', 'çmimi')}</small></span><div class="step"><button data-do="minus:${i.id}" data-f="m${i.id}" aria-label="−">${icon('minus')}</button><b>${i.stock}</b><button data-do="plus:${i.id}" data-f="p${i.id}" aria-label="+">${icon('plus')}</button></div><button class="switch" role="switch" aria-label="${L('On the menu', 'Në menu')}" aria-checked="${i.on}" data-do="onoff:${i.id}" data-f="s${i.id}"><i></i></button></li>`).join('')}</ul>` : '' }).join('') || `<p class="none">${L('Nothing found', 'Nuk u gjet asgjë')}</p>`}`
  }
  rules() {
    const row = (k, a, b) => `<li><div><b>${a}</b><small>${b}</small></div><button class="switch" role="switch" aria-label="${a}" aria-checked="${S[k]}" data-do="flip:${k}" data-f="r${k}"><i></i></button></li>`
    return `<ul class="rules">${row('accept', L('Accept orders by itself', 'Prano porositë vetë'), L('Only when everything is in stock. Off: you press Accept in the kitchen.', 'Vetëm kur çdo gjë është në stok. Fikur: shtyp Prano në kuzhinë.'))}${row('reorder', L('Order from the supplier by itself', 'Porosit te furnitori vetë'), L('When an ingredient reaches its low mark, it is filled up again.', 'Kur një përbërës arrin kufirin e ulët, mbushet përsëri.'))}${row('pilot', L('Kitchen runs by itself', 'Kuzhina punon vetë'), L('Only for this demo: tickets move on without a cook.', 'Vetëm për demonstrim: faturat ecin pa kuzhinier.'))}</ul>
      <h2>${L('What guests can build', 'Çfarë mund të krijojnë klientët')}</h2><ul class="rules">${Object.keys(DISHES).map(t => `<li><div><b>${N(DISHES[t])}</b><small>${S.ingredients.filter(i => !i.gone && i.on && i.uses.includes(t)).length} ${L('ingredients', 'përbërës')}</small></div><button class="switch" role="switch" aria-label="${N(DISHES[t])}" aria-checked="${S.types[t]}" data-do="type:${t}" data-f="y${t}"><i></i></button></li>`).join('')}</ul>
      <h2>${L('Price help', 'Ndihmë për çmimin')}</h2><label class="slide">${L('Keep', 'Mbaj')} <b>${S.margin} %</b> ${L('of every price', 'nga çdo çmim')}<input type="range" min="40" max="85" step="5" data-f="margin" value="${S.margin}"></label><p class="fine">${L('New ingredients get a price from what they cost you.', 'Përbërësit e rinj marrin çmim nga kostoja jote.')}</p>
      <label>${L('Restaurant name', 'Emri i restorantit')}<input data-f="name" maxlength="24" value="${esc(S.name)}"></label><button class="soft wide" data-do="again">${L('Reset the whole demo', 'Rinis gjithë demonstrimin')}</button>`
  }
  flip(k) { set(k, !S[k]) }
  type(t) { act('menu', s => { s.types[t] = !s.types[t] }) }
  plus(id) { restock(id, 1) } minus(id) { restock(id, -1) }
  onoff(id) { act('menu', () => { const i = ing(id); i.on = !i.on }) }
  again(v, b) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = L('Press again to reset everything', 'Shtyp përsëri për të rinisur'); return } reset(); toast(this.root, L('Fresh start', 'Nga fillimi')) }
  typed(t) { const k = t.dataset.f; if (k === 'find') { this.find = t.value; this.render(); const e = this.view.querySelector('[data-f=find]'); e.focus(); e.setSelectionRange(99, 99) } if (k === 'margin') t.parentElement.querySelector('b').textContent = t.value + ' %'; if (this.form && t.name) this.filled(t) }
  // --- One ingredient ---
  suggest(c) { return Math.max(10, Math.ceil(c / (1 - S.margin / 100) / 10) * 10) }
  make() { this.edit({ id: 'x' + Date.now().toString(36), name: ['', ''], group: 'veg', uses: ['pizza', 'bowl', 'burger'], price: 0, cost: 0, stock: 20, par: 30, low: 5, tags: [], on: true, key: null, per: 5, fresh: true }) }
  open(id) { this.edit(structuredClone(ing(id))) }
  edit(i) {
    this.form = i; this.auto = !!i.fresh; const base = i.group === 'base', chips = (o, on, k) => Object.entries(o).map(([v, n]) => `<button type="button" data-do="${k}:${v}" aria-pressed="${on.includes(v)}">${N(n)}</button>`).join('')
    const s = sheet(this.root, i.fresh ? L('New ingredient', 'Përbërës i ri') : esc(N(i.name)), `<form class="ingform" onsubmit="return false">
      ${base ? '' : `<div class="photo"><canvas width="280" height="250" data-look></canvas><div><label class="soft file">${icon('photo')}${L('Use my photo', 'Foto ime')}<input type="file" accept="image/*"></label><button type="button" class="soft" data-do="shelf">${L('Pick a picture', 'Zgjidh foto')}</button></div></div><div class="cutter" hidden><label>${L('Cut out more or less', 'Prit më shumë ose më pak')}<input type="range" name="strength" min="0" max="100" value="50"></label><button type="button" class="soft" data-do="round" aria-pressed="false">${L('Cut a circle instead', 'Prit rreth')}</button></div><div class="shelf" hidden></div>`}
      <div class="two"><label>${L('Name', 'Emri')}<input name="en" maxlength="24" value="${esc(i.name[0])}" placeholder="${L('For example: Truffle', 'P.sh. Truffle')}"></label><label>${L('Name in Albanian', 'Emri shqip')}<input name="sq" maxlength="24" value="${esc(i.name[1])}" placeholder="${L('Optional', 'Për shembull: Tartuf')}"></label></div>
      <div class="two three"><label>${L('Costs you', 'Kostoja')}<input name="cost" type="number" inputmode="numeric" min="0" max="9999" value="${i.cost || ''}"></label><label>${L('Price', 'Çmimi')}<input name="price" type="number" inputmode="numeric" min="0" max="9999" value="${i.price || ''}"></label><label>${L('In stock', 'Në stok')}<input name="stock" type="number" inputmode="numeric" min="0" max="999" value="${i.stock}"></label></div>
      <p class="fine" data-hint></p>${base ? '' : `<b class="cap">${L('Goes on', 'Shkon te')}</b><div class="picks">${chips(DISHES, i.uses, 'uses')}</div><b class="cap">${L('Shelf', 'Rafti')}</b><div class="picks">${chips(Object.fromEntries(Object.entries(GROUPS).filter(([k]) => k !== 'base' && (k !== 'sauce' || i.group === 'sauce'))), [i.group], 'group')}</div>`}<b class="cap">${L('Contains', 'Përmban')}</b><div class="picks">${chips(TAGS, i.tags, 'tags')}</div>
      <div class="two"><label>${L('Low mark', 'Kufiri i ulët')}<input name="low" type="number" inputmode="numeric" min="0" max="99" value="${i.low}"></label><label>${L('Fill up to', 'Mbush deri në')}<input name="par" type="number" inputmode="numeric" min="1" max="999" value="${i.par}"></label></div></form>`,
      `${i.fresh ? '' : `<button class="soft" data-do="remove">${L('Remove', 'Hiqe')}</button>`}<button class="go" data-do="save"><span>${i.fresh ? L('Put it on the menu', 'Shtoje në menu') : L('Save', 'Ruaj')}</span></button>`)
    this.look(); this.hint(); if (i.fresh) this.shelf()
  }
  look() { const c = this.root.querySelector('.sheet:not(.bye) [data-look]'); if (!c) return; const i = this.form; if (i.photo) { const m = new Image(); m.onload = () => { const g = c.getContext('2d'), k = Math.min(230 / m.width, 210 / m.height); g.clearRect(0, 0, 280, 250); g.shadowColor = 'rgba(20,8,0,.4)'; g.shadowBlur = 14; g.shadowOffsetY = 8; g.drawImage(m, 140 - m.width * k / 2, 122 - m.height * k / 2, m.width * k, m.height * k); g.shadowColor = 'transparent' }; m.src = i.photo } else if (i.key) thumb(c, i); else c.getContext('2d').clearRect(0, 0, 280, 250) }
  shelf(v, b) { const e = this.root.querySelector('.sheet:not(.bye) .shelf'); if (!e) return; if (b && !e.hidden) return void (e.hidden = true); e.hidden = false; const lib = [...LIBRARY.filter(l => !S.ingredients.some(i => i.id === l.id && !i.gone)), ...S.ingredients.filter(i => i.group !== 'base' && ART[i.key])]; const seen = new Set(); e.innerHTML = lib.filter(l => !seen.has(l.key) && seen.add(l.key)).map(l => `<button type="button" data-do="take:${l.key}" aria-label="${esc(N(l.name))}"><canvas width="128" height="112" data-lib="${l.key}"></canvas></button>`).join(''); for (const c of e.querySelectorAll('canvas')) thumb(c, lib.find(l => l.key === c.dataset.lib)) }
  take(key) {
    const l = LIBRARY.find(l => l.key === key) || S.ingredients.find(i => i.key === key), i = this.form, f = this.root.querySelector('.ingform'); i.key = key; delete i.photo; f.querySelector('.cutter').hidden = true; f.querySelector('.shelf').hidden = true
    // A picture that is new here also brings a name, a cost and allergens. All of it can be changed
    if (i.fresh && !f.en.value && LIBRARY.includes(l)) { f.en.value = l.name[0]; f.sq.value = l.name[1]; f.cost.value = l.cost; i.name = [...l.name]; i.cost = l.cost; i.group = l.group; i.tags = [...l.tags]; if (this.auto) f.price.value = i.price = this.suggest(l.cost); this.press() }
    i.uses = i.uses.filter(u => l.uses.includes(u)); if (!i.uses.length) i.uses = [...l.uses]; this.press(); this.look(); this.hint(); pop(520, .06)
  }
  press() { const i = this.form; for (const b of this.root.querySelectorAll('.ingform .picks button')) { const [k, v] = b.dataset.do.split(':'); b.setAttribute('aria-pressed', k === 'group' ? i.group === v : i[k].includes(v)) } }
  uses(v) { this.toggle('uses', v) } tags(v) { this.toggle('tags', v) } group(v) { this.form.group = v; this.press() }
  toggle(k, v) { const a = this.form[k]; a.includes(v) ? a.splice(a.indexOf(v), 1) : a.push(v); this.press() }
  filled(t) {
    const i = this.form, v = t.value; if (t.name === 'en') i.name[0] = v; else if (t.name === 'sq') i.name[1] = v; else if (t.name === 'strength') return this.recut(); else if (['cost', 'price', 'stock', 'low', 'par'].includes(t.name)) { i[t.name] = Math.max(0, Math.min(9999, Math.round(+v || 0))); if (t.name === 'price') this.auto = !v; if (t.name === 'cost' && this.auto) { i.price = i.cost ? this.suggest(i.cost) : 0; t.form.price.value = i.price || '' } this.hint() }
  }
  hint() { const e = this.root.querySelector('.sheet:not(.bye) [data-hint]'), i = this.form; if (e) e.textContent = i.cost && i.price ? (i.price > i.cost ? L(`You keep ${money(i.price - i.cost)} of every portion (${Math.round((1 - i.cost / i.price) * 100)} %)`, `Të mbeten ${money(i.price - i.cost)} për porcion (${Math.round((1 - i.cost / i.price) * 100)} %)`) : L('This price is lower than what it costs you', 'Ky çmim është më i ulët se kostoja')) : L(`Type the cost and we suggest a price that keeps ${S.margin} %`, `Shkruaj koston dhe ne propozojmë çmimin që mban ${S.margin} %`) }
  file(f) { if (!f?.type.startsWith('image/')) return toast(this.root, L('That is not a picture', 'Kjo nuk është foto')); const m = new Image(), u = URL.createObjectURL(f); m.onload = () => { this.raw = m; this.isRound = false; const c = this.root.querySelector('.cutter'); if (!c) return; c.hidden = false; this.root.querySelector('.shelf').hidden = true; c.querySelector('[data-do=round]').setAttribute('aria-pressed', 'false'); this.recut() }; m.onerror = () => toast(this.root, L('This picture cannot be opened', 'Kjo foto nuk hapet')); m.src = u }
  round(v, b) { this.isRound = !this.isRound; b.setAttribute('aria-pressed', this.isRound); this.recut() }
  recut() { const f = this.root.querySelector('.ingform'); if (!this.raw || !f) return; let r = cut(this.raw, +f.strength.value, this.isRound); if (!r && !this.isRound) { r = cut(this.raw, 10); if (!r) { this.isRound = true; f.querySelector('[data-do=round]').setAttribute('aria-pressed', 'true'); r = cut(this.raw, 0, true) } } if (r) { this.form.photo = r.src; this.form.key = null; this.look() } }
  save() {
    const i = this.form, no = t => toast(this.root, t); i.name = i.name.map(n => n.trim()); if (!i.name[0] && !i.name[1]) return no(L('Give it a name first', 'Vëri një emër më parë')); if (!i.name[0]) i.name[0] = i.name[1]; if (!i.name[1]) i.name[1] = i.name[0]
    if (!i.key && !i.photo) return no(L('Choose a picture or use your photo', 'Zgjidh një foto ose përdor tënden')); if (!i.price) return no(L('Give it a price', 'Vëri një çmim')); if (!i.uses.length) return no(L('Choose where it can go', 'Zgjidh ku mund të shkojë'))
    if (i.photo) { i.per = 5; i.key = null } delete i.fresh; saveIngredient(i); this.close(); toast(this.root, L(`${i.name[0]} is live for guests`, `${i.name[1]} tani shihet nga klientët`)); pop(700, .2)
  }
  remove() { const id = this.form.id; drop(id); this.close() }
}
