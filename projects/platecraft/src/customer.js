// The guest: build anything from what the restaurant has right now, order it, follow it
import { S, act, ing, left, missing, place, watch } from './store.js'
import { L, N, money, esc, TAGS, GROUPS, DISHES } from './lang.js'
import { IDEAS } from './seed.js'
import { need, ART } from './art.js'
import { Plate, still, RAW, DONE, thumb } from './plate.js'
import { empty, usage, priceOf, allergens, things, spot, piece, per, size, role, FREE } from './dish.js'
import { icon, paint, pic, pop, bell, sheet, close, toast, thumbs } from './ui.js'
export const title = d => d.text || L(`My ${DISHES[d.type][0].toLowerCase()}`, 'Krijimi im')
const ME = 'platecraft-me', BURGER = 9, LOOSE = 90
export class Customer {
  constructor(root) {
    this.root = root; this.me = { cart: [], orders: [], avoid: [], who: '', how: 'here', here: '4', pick: '', home: '' }; try { Object.assign(this.me, JSON.parse(localStorage.getItem(ME))) } catch {}
    this.screen = 'home'; this.group = null; this.log = []; root.innerHTML = '<div class="view"></div>'; this.view = root.firstChild
    root.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || b.disabled || b.closest('.bye')) return; const [k, v] = b.dataset.do.split(':'); this[k]?.(v, b, e) })
    root.addEventListener('input', e => { const k = e.target.dataset.f; if (k === 'who') this.me.who = e.target.value; if (k === 'where') this.me[this.me.how] = e.target.value; this.keep(); if (k === 'text' && this.dish) this.dish.text = e.target.value })
    this.states = new Map(this.mine().map(o => [o.id, o.state])); watch(k => this.changed(k)); this.pointers()
    new ResizeObserver(() => this.fit()).observe(root); const loop = t => { this.frame(t); requestAnimationFrame(loop) }; requestAnimationFrame(loop); addEventListener('art', () => { thumbs(this.root); this.dirty = true })
  }
  keep() { try { localStorage.setItem(ME, JSON.stringify(this.me)) } catch {} }
  mine() { return this.me.orders.map(id => S.orders.find(o => o.id === id)).filter(Boolean) }
  say(t) { toast(this.root, t) }
  changed(kind) {
    if (kind === 'reset') { this.me = { cart: [], orders: [], avoid: [], who: '', how: 'here', here: '4', pick: '', home: '' }; this.keep(); this.dish = null; this.screen = 'home'; close(this.root, true) }
    for (const o of this.mine()) { const was = this.states.get(o.id); if (was && was !== o.state) { const m = { cook: L('The kitchen started your order', 'Kuzhina nisi porosinë tënde'), ready: L('Your order is ready!', 'Porosia jote është gati!'), no: L('The restaurant could not take your order. Nothing was charged', 'Restoranti nuk e mori dot porosinë. Nuk u pagua asgjë') }[o.state]; if (m) { this.say(m); if (o.state === 'ready') bell() } } this.states.set(o.id, o.state) }
    this.render(); if (this.root.querySelector('.sheet:not(.bye) .basket') && ['stock', 'menu', 'order', 'set'].includes(kind)) this.basket()
  }
  bad(i) { return i.tags.some(t => this.me.avoid.includes(t)) }
  usable(type) { return S.ingredients.filter(i => !i.gone && i.on && i.uses.includes(type)) }
  baseOf(type) { return this.usable(type).filter(i => i.group === 'base' && left(i.id, this.me.cart) > 0 && !this.bad(i)) }
  render() { this[this.screen](); this.root.dataset.screen = this.screen }
  // --- Start ---
  home() {
    const on = this.mine().filter(o => !['done', 'no'].includes(o.state)), n = this.me.cart.length
    const card = t => { const b = this.baseOf(t)[0], off = !S.types[t] || !b; return `<button class="made" data-do="start:${t}" ${off || !S.open ? 'disabled' : ''}><canvas data-hero="${t}"></canvas><span><b>${N(DISHES[t])}</b><small>${off ? L('Not available now', 'Tani nuk ka') : L('from ', 'nga ') + money(b.price)}</small></span></button>` }
    if (paint(this.view, `<div class="home" data-keep="home"><header class="hi"><b>${esc(S.name)}</b><button class="plain" data-do="allergy">${icon('shield')}<span>${L('Allergies', 'Alergjitë')}</span>${this.me.avoid.length ? `<i>${this.me.avoid.length}</i>` : ''}</button></header>
      ${on.map(o => `<button class="live" data-do="track:${o.id}"><span class="dot"></span><b>${this.stateText(o)}</b><small>${L('Order', 'Porosia')} ${o.no}</small></button>`).join('')}
      <h1>${S.open ? L('What are you making?', 'Çfarë do të krijosh?') : L('We are closed right now', 'Tani jemi mbyllur')}</h1><p>${L('Every dish starts empty. You decide what goes on it and where, and we cook it exactly like that.', 'Çdo pjatë nis bosh. Ti vendos çfarë vihet dhe ku, dhe ne e gatuajmë pikërisht ashtu.')}</p>
      <div class="table">${['pizza', 'burger', 'bowl'].map(card).join('')}</div>
      <h2>${L('Or change one of ours', 'Ose ndrysho një tonën')}</h2><div class="ideas" data-keep="ideas">${IDEAS.map((d, k) => [d, k]).filter(([d]) => S.types[d.type] && this.idea(d)).map(([d, k]) => `<button data-do="use:${k}"><canvas data-idea="${k}"></canvas><b>${N(d.name)}</b><small>${money(priceOf(this.idea(d)))}</small></button>`).join('')}</div></div>
      ${n ? `<button class="basketbar" data-do="basket"><b>${L('Basket', 'Shporta')}</b><i>${n}</i><span>${money(this.me.cart.reduce((a, d) => a + priceOf(d), 0))}</span></button>` : ''}`)) this.heroes()
  }
  // One finished dish for every type, made only from things that are in stock
  idea(q) {
    const b = q.base ? ing(q.base) : this.baseOf(q.type)[0]; if (!b || !left(b.id) || this.bad(b)) return null; const d = empty(q.type, b.id), ok = id => { const i = ing(id); return i && left(id) > 0 && i.uses.includes(q.type) && !this.bad(i) }; d.id = 'idea' + q.name[0]
    if (q.sauce && ok(q.sauce)) d.sauce = q.sauce; if (q.cheese && ok(q.cheese)) d.cheese = q.cheese; for (const a of q.add) if (ok(a)) q.type === 'burger' ? d.layers.push(a) : this.scatter(d, a); return things(d) > 1 ? d : null
  }
  scatter(d, id) { for (let n = per(ing(id)); n--;) d.items.push(piece(id, ...spot(d, id))) }
  heroes() {
    this.ideaDraw ||= {}; const run = async () => {
      for (const c of this.view.querySelectorAll('[data-hero]')) { const t = c.dataset.hero, q = { pizza: IDEAS[3], burger: IDEAS[1], bowl: IDEAS[4] }[t]; await need(t); const d = this.ideaDraw['h' + t] ||= this.idea(q) || empty(t, this.baseOf(t)[0]?.id || ({ pizza: 'dough', burger: 'bun', bowl: 'greens' })[t]); if (c.isConnected) still(c, d, c.clientWidth, c.clientHeight) }
      for (const c of this.view.querySelectorAll('[data-idea]')) { const k = c.dataset.idea, q = IDEAS[k]; await need(q.type); const d = this.ideaDraw[k] ||= this.idea(q); if (d && c.isConnected) still(c, d, c.clientWidth, c.clientHeight) }
    }; run()
  }
  // --- Building ---
  async start(type, el, e, dish) {
    const b = this.baseOf(type)[0]; if (!dish && !b) return this.say(L('Nothing to build on: every base contains something you cannot eat', 'S’ka bazë: secila ka diçka që nuk mund ta hash'))
    this.dish = dish || empty(type, b.id); this.v = { ...RAW, sauce: dish ? 1 : 0, cheese: dish ? 1 : 0 }; this.log = []; this.group = null; this.phase = 'make'; this.screen = 'build'; this.view._h = null; this.plate = null; pop(260, .12); this.render(); await need(type); thumbs(this.view); this.ready = true; this.dirty = true
  }
  use(k) { const d = this.idea(IDEAS[k]); if (d) { d.id = empty('pizza').id; this.start(d.type, null, null, d) } }
  build() {
    const d = this.dish, u = usage(d), list = this.usable(d.type).filter(i => !(d.type !== 'bowl' && i.group === 'base')), groups = [...new Set(list.map(i => i.group))].sort((a, b) => Object.keys(GROUPS).indexOf(a) - Object.keys(GROUPS).indexOf(b)); if (!groups.includes(this.group)) this.group = groups[0]; const wide = this.wide = this.root.clientWidth >= 760
    const warn = allergens(d).filter(t => this.me.avoid.includes(t)), chip = i => { const n = u.get(i.id) || 0, l = left(i.id, this.me.cart) - n, no = this.bad(i), r = role(i, d.type), off = (l <= 0 && !n) || no, nm = esc(N(i.name)); return `<div class="chip ${n ? 'on' : ''} ${off ? 'off' : ''}" data-ing="${i.id}"><button data-do="add:${i.id}" data-f="a${i.id}" ${off ? 'aria-disabled="true"' : ''}>${pic(i, 88, 66, d.type)}<b>${nm}</b><small>${no ? L('has ', 'ka ') + i.tags.filter(t => this.me.avoid.includes(t)).map(t => N(TAGS[t]).toLowerCase()).join(', ') : l <= 0 && !n ? L('Sold out', 'Mbaroi') : l + n <= 3 ? L(`Only ${l + n} left`, `Vetëm ${l + n}`) : money(i.price)}</small></button>${!n ? '' : ['sauce', 'cheese', 'base'].includes(r) ? `<span class="qty one">${r === 'base' ? icon('check') : `<button data-do="less:${i.id}" data-f="l${i.id}" aria-label="${L('Remove', 'Hiqe')} ${nm}">${L('Remove', 'Hiqe')}</button>`}</span>` : `<span class="qty"><button data-do="less:${i.id}" data-f="l${i.id}" aria-label="${L('Less', 'Më pak')} ${nm}">${icon('minus')}</button><b>${n}</b><button data-do="add:${i.id}" data-f="m${i.id}" aria-label="${L('More', 'Më shumë')} ${nm}">${icon('plus')}</button></span>`}</div>` }
    const go = { pizza: [L('Bake it', 'Piqe'), L('In the oven', 'Në furrë')], burger: [L('Close it', 'Mbylle'), L('Almost there', 'Edhe pak')], bowl: [L('Serve it', 'Shërbeje'), L('Almost there', 'Edhe pak')] }[d.type]
    const panel = this.phase === 'done' ? `<div class="after"><h2>${L('Ready', 'Gati')}</h2><label>${L('Give it a name', 'Vëri një emër')}<input data-f="text" maxlength="28" value="${esc(d.text)}" placeholder="${title({ type: d.type })}"></label><p>${[...u].map(([k, n]) => (n > 1 ? n + '× ' : '') + esc(N(ing(k).name))).join(', ')}</p><div class="acts"><button class="soft" data-do="reopen">${L('Change it', 'Ndryshoje')}</button><button class="go" data-do="put"><span>${L('Add to basket', 'Shto në shportë')}</span><em>${money(priceOf(d))}</em></button></div></div>`
      : `${wide ? '' : `<div class="groups" role="tablist" data-keep="g">${groups.map(g => `<button role="tab" aria-selected="${g === this.group}" data-do="tab:${g}" data-f="g${g}">${N(GROUPS[g])}</button>`).join('')}</div>`}<div class="tray" data-keep="t${wide ? '' : this.group}">${wide ? groups.map(g => `<h2>${N(GROUPS[g])}</h2>${list.filter(i => i.group === g).map(chip).join('')}`).join('') : list.filter(i => i.group === this.group).map(chip).join('')}</div>${warn.length ? `<p class="warn">${L('Contains ', 'Përmban ') + warn.map(t => N(TAGS[t]).toLowerCase()).join(', ')}</p>` : ''}
        <div class="acts"><button class="round" data-do="undo" data-f="undo" ${this.log.length ? '' : 'disabled'} aria-label="${L('Undo', 'Zhbëje')}">${icon('undo')}</button><button class="round" data-do="surprise" data-f="dice" aria-label="${L('Surprise me', 'Më befaso')}">${icon('dice')}</button><button class="go" data-do="finish" data-f="go" ${this.phase === 'busy' || !things(d) || warn.length ? 'disabled' : ''}><span>${this.phase === 'busy' ? go[1] + '…' : go[0]}</span><em>${money(priceOf(d))}</em></button></div>`
    if (!this.plate || !this.view.querySelector('.stage')) {
      this.view._h = null; this.view.innerHTML = `<div class="build"><div class="stage"><canvas class="food" aria-label="${L('Your dish', 'Pjata jote')}"></canvas><div class="glow"></div><header><button class="round" data-do="leave" aria-label="${L('Back', 'Kthehu')}">${icon('back')}</button><h1>${N(DISHES[d.type])}</h1><button class="round" data-do="clear" aria-label="${L('Start again', 'Nga e para')}">${icon('bin')}</button></header><p class="tip"></p></div><section class="panel"></section></div>`
      this.stage = this.view.querySelector('.stage'); this.plate = new Plate(this.stage.querySelector('.food')); this.plate.pad = [74, 46]; this.fit(); this.tip(L('Tap to add, or pull it onto the dish', 'Prek për të shtuar, ose tërhiqe mbi pjatë'))
    }
    paint(this.view.querySelector('.panel'), panel); this.view.querySelector('.build').dataset.phase = this.phase; this.dirty = true
  }
  fit() { if (this.screen === 'build' && this.wide !== undefined && this.wide !== (this.root.clientWidth >= 760) && this.root.clientWidth) this.build(); if (!this.plate || !this.stage?.isConnected) return; const w = this.stage.clientWidth, h = this.stage.clientHeight; if (w && h) { this.plate.size(w, h, Math.min(3, devicePixelRatio)); this.plate.pad = this.wide ? [100, 60] : [78, 48]; this.plate.top = 0; this.dirty = true } }
  tip(t) { const p = this.view.querySelector('.tip'); if (!p) return; p.textContent = t; p.classList.add('on'); clearTimeout(this.tipT); this.tipT = setTimeout(() => p.classList.remove('on'), 3600) }
  frame(now) {
    if (this.screen !== 'build' || !this.plate || !this.ready || !this.stage.isConnected || !this.stage.clientWidth) return; if (Math.abs(this.stage.clientHeight - this.plate.h) > 1 || Math.abs(this.stage.clientWidth - this.plate.w) > 1) this.fit(); const dt = Math.min(.05, (now - (this.last || now)) / 1000), d = this.dish, v = this.v; this.last = now
    for (const k of ['sauce', 'cheese']) if (d[k] && v[k] < 1) { v[k] = Math.min(1, v[k] + dt * 1.9); this.dirty = true } else if (!d[k]) v[k] = 0
    if (this.phase === 'busy') {
      const T = d.type === 'pizza' ? 3200 : 1100, t = Math.min(1, (now - this.t0) / T); this.dirty = true
      if (d.type === 'pizza') v.baked = t * t * (3 - 2 * t); else v.top = t < .7 ? (t / .7) ** 2 : 1 - .06 * Math.sin((t - .7) / .3 * Math.PI); this.view.querySelector('.go')?.style.setProperty('--p', t)
      if (t >= 1) { v.baked = v.top = 1; v.steam = d.type !== 'bowl'; this.phase = 'done'; this.view.querySelector('.glow')?.classList.remove('on'); bell(); this.build() }
    }
    if (d.type === 'burger' && this.phase === 'make' && now - (this.idle || 0) > 40) { this.idle = now; this.dirty = true }
    if (this.dirty) { this.dirty = false; if (this.plate.draw(d, v, now)) this.dirty = true }
  }
  save() { const { sauce, cheese, base, items, layers } = this.dish; this.log.push(JSON.stringify({ sauce, cheese, base, items: items.map(({ lift, ...p }) => ({ ...p, born: 0 })), layers })); if (this.log.length > 60) this.log.shift(); this.dish.born = undefined }
  can(id, n = 1) { const i = ing(id); if (this.phase !== 'make') return false; if (this.bad(i)) { this.say(L('This contains something you cannot eat', 'Kjo ka diçka që nuk mund ta hash')); return false } if (left(id, this.me.cart) - (usage(this.dish).get(id) || 0) < n) { this.say(L(`${N(i.name)}: no more left today`, `${N(i.name)}: sot nuk ka më`)); return false } return true }
  room() { const d = this.dish; if (d.type === 'burger' ? d.layers.length >= BURGER : d.items.length >= LOOSE) { this.say(d.type === 'burger' ? L('Nine layers is as high as we dare', 'Nëntë shtresa është maksimumi') : L('The dish is full', 'Pjata u mbush')); return false } return true }
  add(id) {
    const d = this.dish, i = ing(id), r = role(i, d.type); if (performance.now() - (this.stop || 0) < 60) return
    if (d[r] === id && r !== 'base') { this.save(); d[r] = null; pop(190, .12); return this.build() }
    if (r === 'base' && d.base === id) return; if (!this.can(id)) return; if (!['base', 'sauce', 'cheese'].includes(r) && !this.room()) return; this.save(); const now = performance.now()
    if (r === 'base') { d.base = id; pop(200, .16) }
    else if (r === 'sauce' || r === 'cheese') { d[r] = id; this.v[r] = 0; pop(180, .2) }
    else if (r === 'layer') { d.layers.push(id); d.born = d.layers.map((_, k) => k === d.layers.length - 1 ? now : 0); setTimeout(() => pop(230, .1), 240) }
    else { const full = d.items.filter(p => p.i === id).length % per(i); for (let k = 0, n = full ? per(i) - full : per(i); k < n; k++) { d.items.push(piece(id, ...spot(d, id), now + k * 60)); setTimeout(() => pop(420 + Math.random() * 160, .06, .03), k * 60 + 250) } }
    this.build()
  }
  less(id) { const d = this.dish, r = role(ing(id), d.type); if (this.phase !== 'make') return; this.save(); if (d[r] === id) d[r] = null; else if (r === 'layer') d.layers.splice(d.layers.lastIndexOf(id), 1); else { let n = d.items.filter(p => p.i === id).length % per(ing(id)) || per(ing(id)); for (let k = d.items.length; k-- && n;) if (d.items[k].i === id) { d.items.splice(k, 1); n-- } } pop(300, .08); this.build() }
  undo() { if (!this.log.length || this.phase !== 'make') return; Object.assign(this.dish, JSON.parse(this.log.pop()), { born: undefined }); this.v.sauce = this.v.cheese = 1; pop(240); this.build() }
  clear() { if (this.phase === 'busy') return; if (things(this.dish)) this.save(); Object.assign(this.dish, { sauce: null, cheese: null, items: [], layers: [], born: undefined }); this.v = { ...RAW, sauce: 0, cheese: 0 }; this.phase = 'make'; pop(150, .2); this.build() }
  tab(g) { this.group = g; this.build() }
  surprise() {
    if (this.phase !== 'make') return; const d = this.dish, ok = this.usable(d.type).filter(i => left(i.id, this.me.cart) > 0 && !this.bad(i)), some = (g, n) => ok.filter(i => i.group === g && !['base', 'sauce', 'cheese'].includes(role(i, d.type))).sort(() => Math.random() - .5).slice(0, n), now = performance.now(); this.save(); d.items = []; d.layers = []
    const b = ok.filter(i => i.group === 'base'); if (d.type === 'bowl' && b.length) d.base = b[Math.floor(Math.random() * b.length)].id
    if (d.type === 'pizza') { const s = ok.filter(i => role(i, 'pizza') === 'sauce'), c = ok.find(i => role(i, 'pizza') === 'cheese'); d.sauce = s[Math.floor(Math.random() ** 1.6 * s.length)]?.id || null; d.cheese = c?.id || null; this.v.sauce = this.v.cheese = 0 }
    if (d.type === 'burger') { const L1 = [...some('sauce', 1), ...ok.filter(i => i.id === 'lettuce'), ...some('meat', 1), ...some('cheese', 1), ...some('veg', 2).filter(i => i.id !== 'lettuce'), ...some('extra', Math.random() < .3 ? 1 : 0)]; d.layers = L1.map(i => i.id); d.born = d.layers.map((_, k) => now + k * 130) }
    else [...some('meat', 1 + (Math.random() < .4)), ...some('veg', 2 + Math.floor(Math.random() * 2)), ...some('cheese', d.type === 'bowl' ? 1 : 0), ...some('extra', Math.random() < .5 ? 1 : 0)].forEach((i, k) => { for (let n = per(i); n--;) d.items.push(piece(i.id, ...spot(d, i.id), now + k * 220 + n * 35)) })
    for (let k = 0; k < 6; k++) setTimeout(() => pop(380 + k * 60, .06, .03), k * 130 + 200); this.build()
  }
  finish() { const m = missing([...this.me.cart, this.dish]); if (m.length) return this.say(L(`Sold out meanwhile: ${N(ing(m[0]).name)}`, `Ndërkohë mbaroi: ${N(ing(m[0]).name)}`)); this.phase = 'busy'; this.t0 = performance.now(); this.dish.born = undefined; if (this.dish.type === 'pizza') { this.view.querySelector('.glow').classList.add('on'); this.tip(L('450 °C, stone oven', '450 °C, furrë guri')) } pop(140, .4, .05); this.build() }
  reopen() { this.phase = 'make'; Object.assign(this.v, { baked: 0, top: 0, steam: false }); this.build() }
  put() { const d = this.dish, k = this.me.cart.findIndex(c => c.id === d.id), q = { ...d, born: undefined, gap: undefined, items: d.items.map(({ lift, ...p }) => ({ ...p, born: 0 })) }; if (k >= 0) this.me.cart[k] = q; else this.me.cart.push(q); this.keep(); this.screen = 'home'; this.plate = null; this.render(); this.basket(); pop(520, .1) }
  leave() { this.screen = 'home'; this.plate = null; this.render() }
  // Fingers and mouse: pull things on, move them, take them off
  pointers() {
    const root = this.root, held = document.createElement('canvas'); held.className = 'held'; held.width = held.height = 220; document.body.append(held); let hold = null, grab = null
    const xy = e => { const b = this.stage.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] }, over = e => { const b = this.stage.getBoundingClientRect(); return e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom }
    const show = (i, e) => { held.style.display = 'block'; held.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; if (i) thumb(held, i, this.dish.type) }
    root.addEventListener('pointerdown', e => {
      if (this.screen !== 'build' || this.phase !== 'make' || e.button) return; const c = e.target.closest('.chip'); if (c && !e.target.closest('.qty') && !c.classList.contains('off')) return void (hold = { i: c.dataset.ing, x: e.clientX, y: e.clientY, id: e.pointerId, side: this.root.clientWidth >= 760 })
      if (!e.target.classList.contains('food')) return; const d = this.dish, [x, y] = xy(e)
      if (d.type === 'burger') { const k = this.plate.layerAt(d, x, y); if (k < 0) return; this.save(); const i = d.layers.splice(k, 1)[0]; d.gap = k; grab = { layer: i, id: e.pointerId, x: e.clientX, y: e.clientY, k }; show(ing(i), e) }
      else { const [a, b] = this.plate.point(d, x, y); let p = null; for (const q of d.items) { const r = Math.hypot(q.x - a, q.y - b); if (r < size(ing(q.i)) * 1.15 && (!p || r < Math.hypot(p.x - a, p.y - b))) p = q } if (!p) return; this.save(); p.lift = 1; grab = { p, dx: p.x - a, dy: p.y - b, id: e.pointerId, x: e.clientX, y: e.clientY } }
      e.target.setPointerCapture(e.pointerId); this.dirty = true
    })
    addEventListener('pointermove', e => {
      const d = this.dish
      if (hold?.id === e.pointerId) {
        const dx = e.clientX - hold.x, dy = e.clientY - hold.y, r = role(ing(hold.i), d.type)
        if (!hold.out && ['layer', 'loose'].includes(r) && (hold.side && e.pointerType === 'mouse' ? Math.hypot(dx, dy) > 10 : -dy > 12 && -dy > Math.abs(dx) * 1.1 || (hold.side && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy)))) { if (!this.can(hold.i) || !this.room()) return void (hold = null); hold.out = true; show(ing(hold.i), e) }
        if (hold.out) { show(null, e); if (r === 'layer') { d.gap = over(e) ? this.plate.gap(d, xy(e)[1]) : undefined; this.dirty = true } }
      }
      if (grab?.id === e.pointerId) {
        grab.far ||= Math.hypot(e.clientX - grab.x, e.clientY - grab.y) > 6
        if (grab.layer) { show(null, e); grab.off = !over(e) || Math.abs(xy(e)[0] - this.plate.cx) > this.plate.S * 1.5; d.gap = grab.off ? undefined : grab.far ? this.plate.gap(d, xy(e)[1]) : grab.k }
        else { let [a, b] = this.plate.point(d, ...xy(e)); a += grab.dx; b += grab.dy; const r = Math.hypot(a, b); grab.off = r > 1.32 || !over(e); const q = grab.off ? 1 : Math.min(1, FREE[d.type] / r); grab.p.x = a * q; grab.p.y = b * q }
        this.dirty = true
      }
    })
    const up = e => {
      const d = this.dish, now = performance.now()
      if (hold?.id === e.pointerId) { const h = hold; hold = null; held.style.display = 'none'; if (h.out) { this.stop = now; const gap = d.gap; d.gap = undefined; if (e.type === 'pointerup' && over(e)) { const i = ing(h.i); if (role(i, d.type) === 'layer') { this.save(); const k = gap ?? d.layers.length; d.layers.splice(k, 0, h.i); d.born = d.layers.map((_, n) => n === k ? now - 200 : 0); pop(230, .1) } else { const [a, b] = this.plate.point(d, ...xy(e)), r = Math.hypot(a, b); if (r < 1.2) { this.save(); const q = Math.min(1, FREE[d.type] / r); d.items.push(piece(h.i, a * q, b * q, now - 200)); pop(480, .07) } } } this.build() } }
      if (grab?.id === e.pointerId) { const h = grab; grab = null; held.style.display = 'none'; if (h.layer) { const k = d.gap ?? h.k; d.gap = undefined; if (!h.off || e.type !== 'pointerup') { d.layers.splice(k, 0, h.layer); d.born = d.layers.map((_, n) => n === k ? now - 253 : 0); if (!h.far) this.log.pop() } pop(230, .09) } else { h.p.lift = 0; if (h.off && e.type === 'pointerup') d.items.splice(d.items.indexOf(h.p), 1); else { h.p.born = now - 253; if (!h.far) this.log.pop() } pop(300, .07, .04) } this.build() }
    }
    addEventListener('pointerup', up); addEventListener('pointercancel', up); root.addEventListener('touchmove', e => { if ((hold?.out || grab) && e.cancelable) e.preventDefault() }, { passive: false }); root.addEventListener('contextmenu', e => { if (e.target.closest('.chip,.food')) e.preventDefault() })
  }
  // --- Allergies, basket, order ---
  allergy() { sheet(this.root, L('What can you not eat?', 'Çfarë nuk mund të hash?'), `<p>${L('We lock every ingredient that contains it.', 'E mbyllim çdo përbërës që e përmban.')}</p><div class="picks">${Object.entries(TAGS).map(([k, v]) => `<button data-do="avoid:${k}" aria-pressed="${this.me.avoid.includes(k)}">${N(v)}</button>`).join('')}</div>`, `<button class="go" data-do="close"><span>${L('Done', 'Gati')}</span></button>`) }
  avoid(k, b) { const a = this.me.avoid; a.includes(k) ? a.splice(a.indexOf(k), 1) : a.push(k); b.setAttribute('aria-pressed', a.includes(k)); this.keep(); this.ideaDraw = {}; this.view._h = null; this.render() }
  close() { close(this.root) }
  basket() {
    const c = this.me.cart, miss = missing(c), sum = c.reduce((a, d) => a + priceOf(d), 0), fee = this.me.how === 'home' ? 150 : 0, how = { here: L('Eat here', 'Këtu'), pick: L('Pick up', 'E marr vetë'), home: L('Delivery', 'Në shtëpi') }, ok = c.length && !miss.length && S.open
    const body = `<div class="basket">${c.length ? c.map((d, k) => `<div class="line"><canvas data-cart="${k}"></canvas><div><b>${esc(title(d))}</b><small>${[...usage(d)].map(([k, n]) => `${miss.includes(k) ? '<s>' : ''}${n > 1 ? n + '× ' : ''}${esc(N(ing(k).name))}${miss.includes(k) ? '</s>' : ''}`).join(', ')}</small><div><button data-do="edit:${k}">${L('Change', 'Ndrysho')}</button><button data-do="twice:${k}">${L('One more', 'Edhe një')}</button><button data-do="remove:${k}">${L('Remove', 'Hiqe')}</button></div></div><em>${money(priceOf(d))}</em></div>`).join('') : `<p>${L('Empty. Build something first.', 'Bosh. Krijo diçka më parë.')}</p>`}
      ${miss.length ? `<p class="warn">${L('Sold out meanwhile: ', 'Ndërkohë mbaroi: ') + miss.map(k => esc(N(ing(k).name))).join(', ')}</p>` : ''}
      ${c.length ? `<div class="picks three">${Object.entries(how).map(([k, v]) => `<button data-do="way:${k}" aria-pressed="${this.me.how === k}">${v}</button>`).join('')}</div><label>${L('Your name', 'Emri yt')}<input data-f="who" autocomplete="off" maxlength="30" value="${esc(this.me.who || '')}"></label><label>${{ here: L('Table number', 'Numri i tavolinës'), pick: L('Phone', 'Telefoni'), home: L('Street and floor', 'Rruga dhe kati') }[this.me.how]}<input data-f="where" autocomplete="off" maxlength="60" value="${esc(this.me[this.me.how] || '')}"></label><p class="fine">${L('This is a demo. No real order, no real payment.', 'Ky është demonstrim. Pa porosi dhe pa pagesë të vërtetë.')}</p>` : ''}</div>`
    const old = this.root.querySelector('.sheet:not(.bye) .body'), foot = `<button class="go" data-do="order" ${ok ? '' : 'disabled'}><span>${L('Order and pay', 'Porosit dhe paguaj')}</span><em>${money(sum + fee)}</em></button>`
    if (old?.querySelector('.basket')) { const f = document.activeElement?.dataset?.f; old.innerHTML = body; old.nextElementSibling.innerHTML = foot; if (f) { const q = old.querySelector(`[data-f="${f}"]`); q?.focus(); q?.setSelectionRange?.(99, 99) } } else sheet(this.root, L('Basket', 'Shporta'), body, foot)
    for (const q of this.root.querySelectorAll('.sheet:not(.bye) [data-cart]')) { const d = c[q.dataset.cart]; need(d.type).then(() => q.isConnected && still(q, d, 84, 74)) }
  }
  way(k) { this.me.how = k; this.keep(); this.basket() }
  edit(k) { const d = structuredClone(this.me.cart[k]); close(this.root); this.me.cart.splice(k, 1); this.keep(); this.start(d.type, null, null, d) }
  twice(k) { const d = { ...structuredClone(this.me.cart[k]), id: empty('pizza').id }; if (missing([...this.me.cart, d]).length) return this.say(L('Not enough left for one more', 'Nuk mjafton për edhe një')); this.me.cart.push(d); this.keep(); this.basket(); this.render() }
  remove(k) { this.me.cart.splice(k, 1); this.keep(); this.basket(); this.render() }
  order() {
    const o = place({ dishes: this.me.cart, who: (this.me.who || '').trim() || L('Guest', 'Klient'), how: this.me.how, where: (this.me[this.me.how] || '').trim(), card: true }); if (!o) { this.basket(); return this.say(L('Something sold out just now', 'Diçka sapo mbaroi')) }
    this.me.orders.unshift(o.id); this.me.orders.length = Math.min(8, this.me.orders.length); this.me.cart = []; this.states.set(o.id, o.state); this.keep(); close(this.root); this.track(o.id); bell()
  }
  stateText(o) { return { new: L('Waiting for the restaurant', 'Në pritje të restorantit'), wait: L('Order accepted', 'Porosia u pranua'), cook: L('Being cooked', 'Po gatuhet'), ready: { here: L('On its way to your table', 'Po vjen në tavolinë'), pick: L('Ready to pick up', 'Gati për ta marrë'), home: L('On its way to you', 'Rrugës për te ti') }[o.how], done: L('Enjoy your meal', 'Të bëftë mirë'), no: L('Order refused, nothing charged', 'U refuzua, nuk u pagua gjë') }[o.state] }
  peek() { dispatchEvent(new CustomEvent('side', { detail: 'kitchen' })) }
  track(id) { this.now = id; this.screen = 'follow'; this.view._h = null; this.render() }
  follow() {
    const o = S.orders.find(o => o.id === this.now); if (!o) { this.screen = 'home'; return this.render() } const at = ['new', 'wait', 'cook', 'ready', 'done'].indexOf(o.state), min = Math.max(1, o.wait - Math.floor((Date.now() - o.at) / 60000)), steps = [L('Paid', 'Paguar'), L('Accepted', 'Pranuar'), L('Cooking', 'Gatuhet'), L('Ready', 'Gati'), L('Enjoy', 'Të bëftë mirë')]
    if (paint(this.view, `<div class="follow" data-keep="f"><header><button class="round" data-do="leave" aria-label="${L('Back', 'Kthehu')}">${icon('back')}</button><h1>${L('Order', 'Porosia')} ${o.no}</h1><span></span></header><canvas data-big></canvas><section><h2>${this.stateText(o)}</h2><p>${at < 3 && at >= 0 ? L(`About ${min} minutes`, `Rreth ${min} minuta`) : { here: L('Table ', 'Tavolina ') + esc(o.where || '–'), pick: L('At the counter', 'Te banaku'), home: esc(o.where) }[o.how]}</p><ol>${steps.map((s, k) => `<li class="${k < at ? 'was' : k === at ? 'is' : ''}">${s}</li>`).join('')}</ol>${o.dishes.map((d, k) => `<div class="line"><div><b>${esc(title(d))}</b><small>${o.lines[k].map(([i, n]) => (n > 1 ? n + '× ' : '') + esc(N(ing(i).name))).join(', ')}</small></div><em>${money(o.prices[k])}</em></div>`).join('')}<div class="line sum"><b>${L('Paid', 'Paguar')}</b><em>${money(o.total)}</em></div><div class="acts two"><button class="soft" data-do="leave">${L('Make another', 'Krijo tjetër')}</button><button class="soft" data-do="peek">${L('See it in the kitchen', 'Shihe në kuzhinë')}</button></div></section></div>`)) { const c = this.view.querySelector('[data-big]'); need(o.dishes[0].type).then(() => c.isConnected && still(c, o.dishes[0], c.clientWidth || 340, c.clientHeight || 260)) }
  }
}
