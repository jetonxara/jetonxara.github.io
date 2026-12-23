// The app: home page, builder, basket and the order ticket.
import './style.css'
import { MENU } from './menu.js'
import { RECIPES } from './recipes.js'
import { DISHES, COLORS } from './dishes/index.js'
import { Stage } from './stage.js'
import { t, n, setLang, getLang } from './words.js'
import { FEE, ALLERGENS, dishOf, itemsOf, fresh, sum, free, allergens, pack, unpack } from './order.js'
import * as snd from './sound.js'
import thumbs from '../art/thumbs.webp'
import pizza from '../art/pizza.webp'
import burger from '../art/burger.webp'
import byrek from '../art/byrek.webp'
import pasta from '../art/pasta.webp'
import ramen from '../art/ramen.webp'
import salad from '../art/salad.webp'
import breakfast from '../art/breakfast.webp'
import drinks from '../art/drinks.webp'

const ART = { pizza, burger, byrek, pasta, ramen, salad, breakfast, drinks }, DARK = ['pizza', 'ramen'], ALL = MENU.flatMap(itemsOf), MAX = 12
const $ = s => document.querySelector(s), app = $('#app'), sheet = $('#sheet'), body = document.body, root = document.documentElement
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), money = x => x.toLocaleString('de-DE') + ' L'
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('platecraft.' + k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem('platecraft.' + k, JSON.stringify(v)) } catch { } } }
root.style.setProperty('--thumbs', `url("${thumbs}")`)

let stage = null, now = null, dish = null, tab = 0, busy = false, editing = -1, ready = false
let cart = store.get('cart', []), mine = store.get('mine', []), avoid = new Set(store.get('avoid', []))
setLang(store.get('lang', (navigator.language || '').startsWith('en') ? 1 : 0))
cart = cart.filter(x => unpack(x.code)); mine = mine.filter(x => unpack(x.code))

const go = (hash, swap) => { try { history[swap ? 'replaceState' : 'pushState'](null, '', hash || location.pathname + location.search) } catch { } }      // locked preview windows refuse this
let sayT; const say = s => { const e = $('#say'); e.textContent = s; e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), 2400) }
const clash = tags => tags.filter(x => avoid.has(x)), nameOf = x => { const a = ALLERGENS.find(a => a[0] === x); return a[1 + getLang()] }
const basketButton = () => `<button data-do="basket">${t('basket')}${cart.length ? `<span class="count">${cart.reduce((s, x) => s + x.n, 0)}</span>` : ''}</button>`
const allergyButton = () => `<button data-do="allergies">${t('allergies')}${avoid.size ? `<span class="count">${avoid.size}</span>` : ''}</button>`
const tint = id => { root.style.setProperty('--table', COLORS[id]); root.style.setProperty('--on', DARK.includes(id) ? '#fff' : '#1d2422'); $('meta[name=theme-color]').content = COLORS[id] }
const about = s => { const m = dishOf(s.dish), l = {}; for (const i of s.items) l[i] = (l[i] || 0) + 1; return [n(m.sizes.find(x => x.id === s.size).name), n(m.bases.find(x => x.id === s.base).name), ...Object.entries(l).map(([i, k]) => n(ALL.find(x => x.id === i).name) + (k > 1 ? ' ×' + k : ''))].join(', ') }

/* ---------- home ---------- */
function home() {
  now = null; body.classList.remove('build', 'oven'); root.style.setProperty('--side', '0px'); if (stage) { stage.paused = true; dish?.dispose(); dish = stage.dish = null }
  document.title = 'PlateCraft: ' + (getLang() ? 'build your own dish' : 'krijoje vetë pjatën')
  app.innerHTML = `<div class="home"><div class="bar"><b>PlateCraft</b>${allergyButton()}${basketButton()}<button data-do="lang" lang="${getLang() ? 'sq' : 'en'}">${getLang() ? 'Shqip' : 'English'}</button></div>
    <div class="hello"><h1>${t('title')}</h1><p>${t('intro')}</p></div>
    <div class="tables">${MENU.map(m => `<button data-open="${m.id}" style="--c:${COLORS[m.id]};--f:${DARK.includes(m.id) ? '#fff' : '#1d2422'}"><span>${n(m.name)}</span><i>${getLang() ? 'from' : 'nga'} ${money(m.sizes[0].price)}</i><img src="${ART[m.id]}" alt=""></button>`).join('')}</div>
    ${mine.length ? `<div class="mine"><h2>${t('mine')}</h2><ul>${mine.map((x, i) => { const s = unpack(x.code); return `<li><button data-mine="${i}"><img src="${x.img || ART[s.dish]}" alt="" style="--c:${COLORS[s.dish]}"><span><strong>${n(dishOf(s.dish).name)}</strong><small>${s.items.length} × , ${money(sum(s).price)}</small></span></button><button class="x" data-drop="${i}">${t('remove')}</button></li>`.replace(' × ,', getLang() ? ' ingredients,' : ' përbërës,') }).join('')}</ul></div>` : ''}
    <div class="foot"><span>${t('demo')}</span><span>${t('about')} <a href="https://jetonxara.github.io/">Jeton Xara</a></span></div></div>`
}

/* ---------- builder ---------- */
const phone = () => matchMedia('(max-width: 820px)').matches
function room() {      // tell the stage which part of the window is free for the food
  const W = innerWidth, H = innerHeight; let f
  if (phone()) { const low = Math.round(Math.max(280, Math.min(350, H * .42))); root.style.setProperty('--low', low + 'px'); root.style.setProperty('--side', '0px'); f = { x: 0, y: 66, w: W, h: H - low - 66 } }
  else { const side = Math.round(Math.max(340, Math.min(430, W * .29))); root.style.setProperty('--side', side + 'px'); f = { x: 0, y: H * .1, w: W - side, h: H * .88 } }
  stage?.frame(f)
}
async function open(state, edit = -1) {
  now = state; editing = edit; tab = state.items.length ? 1 : 0; busy = false; ready = false; closeSheet(); const id = now.dish; tint(id); body.classList.add('build'); draw(); document.title = 'PlateCraft: ' + n(dishOf(id).name)
  if (!stage) try { stage = new Stage($('#stage')); stage.ontap = () => { }; stage.onoven = o => { const v = o > .01 ? `color-mix(in srgb, #1c0a05 ${Math.round(o * 100)}%, ${COLORS[now?.dish || 'pizza']})` : ''; if (v !== stage.sky) { stage.sky = v; body.style.backgroundColor = v; body.style.transitionDuration = v ? '0s' : ''; body.classList.toggle('oven', o > .4) } } } catch (e) { console.error(e); app.innerHTML = `<div class="fail">${t('broken')}<button data-do="home">${t('back')}</button></div>`; return }
  const s = stage; s.paused = false; dish?.dispose(); s.tasks.clear(); s.oven = s.ovenTo = s.steam = s.steamTo = 0; room(); s.tint(COLORS[id]); s.eye.zoom = 1; s.eye.spin = 0
  const D = dish = s.dish = new DISHES[id](s, dishOf(id), now); if (D.pile) D.pile.onhit = p => snd.plop(Math.min(1, p.r * 3)); Object.assign(s.eye, { turn: D.view.turn - .5, lift: Math.min(1.4, D.view.lift + .25), turnTo: D.view.turn, liftTo: D.view.lift, aimY: D.view.aim }); s.frame({}, D.view.radius, D.view.aim); s.eye.far = 0; s.place(9)
  if (now.dish === 'burger' && !now.items.length && edit < 0) now.items = Array(free(now)).fill('viç')
  now.items.forEach((x, i) => D.add(x, { wait: .5 + i * .16 })); ready = true; draw()
}
function draw() {
  const m = dishOf(now.dish), dn = dish?.done && ready, { price, cal } = sum(now), bad = clash([...allergens(now)]), baseBad = m.bases.every(b => clash(b.tags).length), tabs = [t('base'), ...m.groups.map(g => n(g.name)), t('taste')], old = $('.panel'), keep = [$('.tray')?.scrollTop, $('.grid')?.scrollLeft, $('.tabs')?.scrollLeft], count = id => now.items.filter(i => i === id).length
  const slotsLeft = free(now), group = g => `<div class="grid">${g.items.map(i => { const c = clash(i.tags), k = count(i.id), at = ALL.indexOf(i), gift = slotsLeft && ['viç', 'pule', 'vegan'].includes(i.id); return `<div class="ing ${k ? 'on' : ''} ${c.length ? 'no' : ''}" data-ing="${esc(i.id)}"><button ${c.length ? 'disabled' : ''} data-add="${esc(i.id)}"><span class="pic" style="background-position:${(at % 10) / 9 * 100}% ${Math.floor(at / 10) / 8 * 100}%"></span><strong>${n(i.name)}</strong><small>${c.length ? t('has') + ' ' + c.map(nameOf).join(', ').toLowerCase() : gift ? t('free') : i.price ? '+' + money(i.price) : i.cal + ' kcal'}</small></button>${k ? `<button class="less" data-less="${esc(i.id)}" aria-label="${t('remove1')}: ${n(i.name)}">${k}</button>` : ''}</div>` }).join('')}</div>`
  const parts = [
    `<fieldset class="pick"><legend>${t('size')}</legend>${m.sizes.map(s => `<label><input type="radio" name="size" value="${esc(s.id)}" ${s.id === now.size ? 'checked' : ''}><span>${n(s.name)}</span><small>${money(s.price)}</small></label>`).join('')}</fieldset><fieldset class="pick"><legend>${t('base')}</legend>${m.bases.map(b => { const c = clash(b.tags); return `<label class="${c.length ? 'no' : ''}"><input type="radio" name="base" value="${esc(b.id)}" ${b.id === now.base ? 'checked' : ''} ${c.length ? 'disabled' : ''}><span>${n(b.name)}</span><small>${c.length ? t('has') + ' ' + c.map(nameOf).join(', ').toLowerCase() : ''}</small></label>` }).join('')}</fieldset>`,
    ...m.groups.map(group),
    m.sliders.map(s => `<div class="taste"><div><b>${n(s.name)}</b><span data-word="${s.id}">${word(s)}</span></div><input type="range" min="0" max="100" value="${now.sliders[s.id]}" data-slide="${s.id}" aria-label="${n(s.name)}"><div><span>${n(s.from)}</span><span>${n(s.to)}</span></div></div>`).join('')]
  const small = phone(), mid = small ? parts[tab] : parts.map((x, i) => `<section data-part="${i}">${i ? `<h2>${tabs[i]}</h2>` : ''}${x}</section>`).join('')
  const main = busy ? `<button class="go" disabled>${now.dish === 'pizza' || now.dish === 'byrek' ? t(now.dish + 'B') : t('busy')}</button>` : dn ? `<button class="go" data-do="add" ${bad.length ? 'disabled' : ''}>${editing >= 0 ? t('update') : t('add')}</button>` : `<button class="go" data-do="finish" ${now.items.length && !bad.length ? '' : 'disabled'}>${now.items.length ? t(now.dish) : t('first')}</button>`
  const html = `<div class="tabs" role="tablist">${tabs.map((x, i) => { const k = i && i < tabs.length - 1 ? m.groups[i - 1].items.reduce((s, y) => s + count(y.id), 0) : 0; return `<button role="tab" aria-selected="${i === tab}" data-tab="${i}">${x}${k ? `<em>${k}</em>` : ''}</button>` }).join('')}</div><div class="tray">${mid}</div>
    <div class="pay">${bad.length ? `<p class="warn">${baseBad ? t('nobase') : t('stop')} ${bad.map(nameOf).join(', ').toLowerCase()}</p>` : ''}<div class="tools">${dn ? `<button data-do="change">${t('again')}</button><button data-do="save">${t('save')}</button><button data-do="share">${t('share')}</button>` : `<button data-do="surprise" ${busy ? 'disabled' : ''}>${t('surprise')}</button><button data-do="undo" ${now.items.length && !busy ? '' : 'disabled'}>${t('undo')}</button><button data-do="clear" ${now.items.length && !busy ? '' : 'disabled'}>${t('clear')}</button>`}</div><div class="sum"><b>${money(price)}</b><span>${cal.toLocaleString('de-DE')} ${t('cal')}</span></div>${main}</div>`
  const head = `<div><button data-do="home">${t('back')}</button><h1>${n(m.name)}</h1>${now.items.length ? '' : `<p>${t('hint')}</p>`}</div><nav><button data-do="sound" aria-pressed="${snd.sound.on}">${t('sound')}: ${snd.sound.on ? (getLang() ? 'on' : 'po') : (getLang() ? 'off' : 'jo')}</button>${allergyButton()}${basketButton()}</nav>`
  const focus = document.activeElement?.closest?.('.panel') && document.activeElement, key = focus && [...focus.attributes].find(a => a.name.startsWith('data-'))
  if (old && $('.top')) { old.innerHTML = html; $('.top').innerHTML = head } else app.innerHTML = `<div class="top">${head}</div><div class="panel">${html}</div>`
  if (old && old.small === small && (!small || old.tab === tab) && old.dish === now.dish) { $('.tray').scrollTop = keep[0]; if ($('.grid')) $('.grid').scrollLeft = keep[1] } if (keep[2]) $('.tabs').scrollLeft = keep[2]; const P = $('.panel'); P.tab = tab; P.dish = now.dish; P.small = small; if (!small && !$('.tray').onscroll) $('.tray').onscroll = spy
  if (key) P.querySelector(`[${key.name}="${CSS.escape(key.value)}"]`)?.focus()
}
// laptop: the marked tab follows what you scroll to
let jump = 0
function spy() { if (performance.now() < jump) return; const T = $('.tray'), top = T.getBoundingClientRect().top; let i = 0; for (const p of T.children) if (p.getBoundingClientRect().top - top < 90) i = +p.dataset.part; if (T.scrollTop + T.clientHeight > T.scrollHeight - 4) i = T.children.length - 1; mark(i) }
function mark(i) { tab = i; for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-selected', +b.dataset.tab === i) }
function goTab(i) { if (phone()) { tab = i; draw(); $('.tabs [aria-selected=true]').scrollIntoView({ block: 'nearest', inline: 'center' }) } else { jump = performance.now() + 700; mark(i); const T = $('.tray'), p = T.children[i]; T.scrollTo({ top: i ? p.offsetTop - 4 : 0, behavior: 'smooth' }) } }
const word = s => { const v = now.sliders[s.id]; return v < 34 ? n(s.from) : v > 66 ? n(s.to) : t('balanced') }

const POUR = ['domate', 'e_bardhe', 'pikante', 'pomodoro', 'alfredo', 'vaj_hudhra', 'vaj_chili', 'balsamik', 'vaj_ulliri', 'mjalte', 'gjalpe_kikiriku']
function addItem(id, near) {
  if (busy || !dish) return; if (now.items.filter(i => i === id).length >= MAX) return say(t('enough')); if (clash(ALL.find(i => i.id === id).tags).length) return
  now.items.push(id); dish.add(id, { near }); if (POUR.includes(id)) snd.pour(); else if (now.dish === 'burger') setTimeout(() => snd.plop(.8), 480); draw()
}
function lessItem(id) { const i = now.items.lastIndexOf(id); if (busy || i < 0) return; now.items.splice(i, 1); dish.remove(id); draw() }
async function finish() {
  if (busy || !now.items.length) return; busy = true; draw(); const D = dish, d = now.dish; if (d === 'pizza' || d === 'byrek') setTimeout(() => D.live && snd.sizzle(5.4, .1), 900); else if (d === 'breakfast') snd.sizzle(3.6, .2); else if (d === 'drinks') snd.whirr(); else snd.plop(.9)
  try { await D.finish() } catch (e) { console.error(e) } if (!D.live) return; busy = false; if (d === 'pizza' || d === 'byrek') snd.ding(); draw()
}
function surprise() {
  if (busy) return; const m = dishOf(now.dish), ok = RECIPES[now.dish].filter(r => !clash(m.bases.find(b => b.id === r[1]).tags).length); let r = ok[(surprise.k = (surprise.k ?? Math.floor(Math.random() * 9)) + 1) % ok.length]; if (!r) return say(t('nobase') + ' ' + clash(m.bases[0].tags).map(nameOf).join(', '))
  let items = r[2].split(' ').filter(i => !clash(ALL.find(x => x.id === i).tags).length); if (now.dish === 'burger') { const k = items.filter(i => ['viç', 'pule', 'vegan'].includes(i)).length; now.size = k > 1 ? 'double' : now.size === 'double' ? 'single' : now.size }
  open({ ...now, base: r[1], items }, editing).then(() => say(n(r[0])))
}
function snap() {      // a small picture of the finished dish for the basket
  try { const s = stage, f = s.free, st = s.steam; s.steamMesh.visible = false; s.draw(); const c = document.createElement('canvas'), k = s.renderer.domElement.width / s.size[0], w = Math.min(f.w, f.h * 1.2), h = w / 1.2; c.width = 240; c.height = 200; c.getContext('2d').drawImage(s.renderer.domElement, (f.x + (f.w - w) / 2) * k, (f.y + (f.h - h) / 2) * k, w * k, h * k, 0, 0, 240, 200); s.steamMesh.visible = st > .01; const u = c.toDataURL('image/webp', .82); return u.length > 1500 ? u : '' } catch { return '' }
}
const link = () => location.href.split('#')[0] + '#' + pack(now)

/* ---------- sheets ---------- */
let from = null
function showSheet(html) { if (sheet.hidden) from = document.activeElement; sheet.innerHTML = `<section role="dialog" aria-modal="true">${html}</section>`; sheet.hidden = false; sheet.querySelector('header button')?.focus({ preventScroll: true }) }
function closeSheet() { if (sheet.hidden) return; sheet.hidden = true; sheet.innerHTML = ''; from?.isConnected && from.focus(); from = null }
const headLine = s => `<header><h2>${s}</h2><button data-do="close">${t('close')}</button></header>`
function allergyView() { const y = sheet.firstChild?.scrollTop; showSheet(`${headLine(t('allergies'))}<p>${t('allergyHelp')}</p><ul class="al">${ALLERGENS.map(a => `<li><button data-avoid="${a[0]}" aria-pressed="${avoid.has(a[0])}">${a[1 + getLang()]}</button></li>`).join('')}</ul><p class="note">${t('allergyNote')}</p>`); if (y) sheet.firstChild.scrollTop = y }
let slot = '', street = ''
const times = () => { const d = new Date; d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15 + 45, 0, 0); return [0, 1, 2, 3, 4, 5].map(i => new Date(+d + i * 18e5).toTimeString().slice(0, 5)) }
function basketView() {
  const all = cart.reduce((s, x) => s + sum(unpack(x.code)).price * x.n, 0), y = sheet.firstChild?.scrollTop
  showSheet(headLine(t('basket')) + (cart.length ? `${cart.map((x, i) => { const s = unpack(x.code); return `<div class="line"><img src="${x.img || ART[s.dish]}" alt="" style="--c:${COLORS[s.dish]}"><div><b><span>${n(dishOf(s.dish).name)}</span><span>${money(sum(s).price * x.n)}</span></b><p>${about(s)}</p>${clash([...allergens(s)]).length ? `<p class="warn">${t('stop')} ${clash([...allergens(s)]).map(nameOf).join(', ').toLowerCase()}</p>` : ''}<nav><button class="q" data-q="${i},-1" aria-label="${t('less')}">−</button>${x.n}<button class="q" data-q="${i},1" aria-label="${t('more')}">+</button><button data-edit="${i}">${t('edit')}</button><button data-out="${i}">${t('remove')}</button></nav></div></div>` }).join('')}
    <h3>${t('when')}</h3><div class="slots"><button data-slot="" aria-pressed="${!slot}">${t('asap')}</button>${times().map(x => `<button data-slot="${x}" aria-pressed="${slot === x}">${x}</button>`).join('')}</div>
    <h3><label for="street">${t('where')}</label></h3><input class="field" id="street" maxlength="90" autocomplete="off" placeholder="${t('street')}" value="${esc(street)}">
    <div class="totals"><div><span>${t('fee')}</span><span>${money(FEE)}</span></div><div><span>${t('total')}</span><span>${money(all + FEE)}</span></div></div><button class="go" data-do="order">${t('order')}</button><p class="note">${t('demo')}</p>` : `<p>${t('empty')}</p>`)); if (y) sheet.firstChild.scrollTop = y
}
let tick
function ticket(no, step, where, when) {
  clearTimeout(tick); showSheet(`${headLine(t('ticket') + ' ' + no)}<p>${t('to')}: ${esc(where)}<br>${t('at')}: ${when || t('soon')}</p><ol class="steps">${[0, 1, 2, 3].map(i => `<li class="${i <= step ? 'ok' : ''} ${i === step ? 'now' : ''}">${t('s' + i)}</li>`).join('')}</ol><p class="note">${t('demo')}</p><button class="go" data-do="home">${t('fresh')}</button>`)
  if (step === 3) snd.ding(); else tick = setTimeout(() => !sheet.hidden && sheet.querySelector('.steps') && ticket(no, step + 1, where, when), 2600 + step * 1200)
}

/* ---------- what the buttons do ---------- */
const goHome = () => { closeSheet(); clearTimeout(tick); if (location.hash) go(''); home() }
const DO = {
  home: goHome, close: closeSheet, basket: basketView, allergies: allergyView, finish, surprise,
  lang() { setLang(1 - getLang()); store.set('lang', getLang()); now ? draw() : home() },
  sound() { snd.toggle(); draw() },
  undo() { const id = now.items.pop(); dish.remove(id); draw() },
  clear() { open(fresh(now.dish, { size: now.size, base: now.base, sliders: now.sliders }), editing) },
  change() { dish.reopen(); tab = Math.max(1, tab); draw() },
  add() { const x = { code: pack(now), n: 1, img: snap() }; if (editing >= 0 && cart[editing]) { x.n = cart[editing].n; cart[editing] = x } else cart.push(x); editing = -1; store.set('cart', cart); draw(); basketView() },
  save() { mine = [{ code: pack(now), img: snap() }, ...mine.filter(x => x.code !== pack(now))].slice(0, 12); store.set('mine', mine); say(t('saved')) },
  async share() { const u = link(); go(u, 1); try { if (navigator.share && phone()) await navigator.share({ title: 'PlateCraft', url: u }); else { await navigator.clipboard.writeText(u); say(t('copied')) } } catch (e) { if (e.name !== 'AbortError') say(t('nocopy')) } },
  order() { street = $('#street').value.trim(); if (!street) { $('#street').focus(); return say(t('needstreet')) } const no = 100 + Math.floor(Math.random() * 900); cart = []; store.set('cart', cart); if (now) draw(); else home(); ticket(no, 0, street, slot) },
}
let dragged = false
document.addEventListener('click', e => {
  if (e.target === sheet) return closeSheet(); const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (dragged) { dragged = false; if (d.add) return }
  if (d.do) DO[d.do](); else if (d.open) { go('#' + d.open); open(fresh(d.open)) } else if (d.tab) goTab(+d.tab); else if (d.add) addItem(d.add); else if (d.less) lessItem(d.less)
  else if (d.avoid) { avoid.has(d.avoid) ? avoid.delete(d.avoid) : avoid.add(d.avoid); store.set('avoid', [...avoid]); allergyView(); if (now) { const m = dishOf(now.dish), ok = m.bases.find(x => !clash(x.tags).length); if (ok && clash(m.bases.find(x => x.id === now.base).tags).length) { now.base = ok.id; dish?.refresh() } draw() } else { const p = $('.home').scrollTop; home(); $('.home').scrollTop = p } }
  else if (d.q) { const [i, k] = d.q.split(',').map(Number); cart[i].n = Math.max(1, Math.min(20, cart[i].n + k)); saveCart() } else if (d.out) { cart.splice(+d.out, 1); editing = -1; saveCart() } else if (d.edit) { const s = unpack(cart[+d.edit].code); go('#' + s.dish); open(s, +d.edit) }
  else if (d.slot != null) { street = $('#street').value; slot = d.slot; basketView() } else if (d.mine) { const s = unpack(mine[+d.mine].code); go('#' + s.dish); open(s) } else if (d.drop) { mine.splice(+d.drop, 1); store.set('mine', mine); home() }
})
const saveCart = () => { street = $('#street')?.value ?? street; store.set('cart', cart); basketView(); if (now) draw(); else { const p = $('.home').scrollTop; home(); $('.home').scrollTop = p } }
document.addEventListener('input', e => { const d = e.target.dataset; if (d.slide) { now.sliders[d.slide] = +e.target.value; $(`[data-word="${d.slide}"]`).textContent = word(dishOf(now.dish).sliders.find(s => s.id === d.slide)); dish.refresh(); stage.dirty = 2 } })
document.addEventListener('change', e => { const i = e.target; if (busy) return draw(); if (i.name === 'size' || i.name === 'base') { now[i.name] = i.value; if (dish.done && dish.whole) dish.reopen(); dish.refresh(); stage.frame({}, dish.view.radius, dish.view.aim); draw() } })
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); if (e.key === 'Tab' && !sheet.hidden) { const l = [...sheet.querySelectorAll('button:not(:disabled),input')], a = l[0], z = l.at(-1); if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault() } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault() } } })

// dragging an ingredient onto the exact spot
let drag = null
document.addEventListener('pointerdown', e => { const b = e.target.closest?.('[data-add]'); dragged = false; if (b && !b.disabled && !busy) drag = { id: b.dataset.add, x: e.clientX, y: e.clientY, pic: b.querySelector('.pic'), touch: e.pointerType === 'touch' } })
document.addEventListener('pointermove', e => {
  if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y
  if (!drag.g) { const go = drag.touch ? (phone() ? dy < -14 && -dy > Math.abs(dx) : dx < -14 && -dx > Math.abs(dy)) : Math.hypot(dx, dy) > 8; if (!go) return; drag.g = drag.pic.cloneNode(); drag.g.className = 'pic ghost'; body.append(drag.g) }
  drag.g.style.left = e.clientX + 'px'; drag.g.style.top = e.clientY - (drag.touch ? 40 : 0) + 'px'
})
const endDrag = e => {
  if (!drag) return; const d = drag; drag = null; if (!d.g) return; d.g.remove(); dragged = true; setTimeout(() => dragged = false, 60); if (e.type === 'pointercancel') return
  const y = e.clientY - (d.touch ? 40 : 0); if (document.elementFromPoint(e.clientX, y)?.closest('.panel')) return; addItem(d.id, stage.point(e.clientX, y, dish.view.aim * (now.dish === 'pizza' ? 1 : 1.4)))
}
document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag); document.addEventListener('dragstart', e => e.preventDefault())
document.addEventListener('touchmove', e => { if (drag?.g) e.preventDefault() }, { passive: false })

const route = () => { const h = decodeURIComponent(location.hash.slice(1)), s = unpack(h); if (s) return open(s); if (dishOf(h)) return open(fresh(h)); home() }
addEventListener('popstate', () => { closeSheet(); route() }); addEventListener('resize', () => { if (now) { room(); draw() } }); document.addEventListener('visibilitychange', () => { if (document.hidden) snd.hush() })
route()
window.platecraft = { get stage() { return stage }, get dish() { return dish }, get state() { return now }, open, pack, unpack, sum, MENU, itemsOf }
