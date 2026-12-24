import './style.css'
import { connect, watch, S } from './store.js'
import { setLang, getLang, L } from './lang.js'
import { load } from './art.js'
import { Customer } from './customer.js'
import { Kitchen } from './kitchen.js'
import { Restaurant } from './restaurant.js'
import { icon, quiet, thumbs } from './ui.js'
const $ = s => document.querySelector(s), body = document.body, wide = matchMedia('(min-width: 1120px)')
const saved = (k, v) => { try { return v === undefined ? localStorage.getItem('platecraft-' + k) : localStorage.setItem('platecraft-' + k, v) } catch {} }
connect(); setLang(saved('lang') || (navigator.language?.startsWith('sq') ? 'sq' : 'en'))
let side = new URLSearchParams(location.search).get('side') || 'guest'
const panes = { guest: new Customer($('#guest')), kitchen: new Kitchen($('#kitchen')), owner: new Restaurant($('#owner')) }
function shell() {
  const n = S.orders.filter(o => ['new', 'wait'].includes(o.state)).length, names = { guest: L('Guest', 'Klienti'), kitchen: L('Kitchen', 'Kuzhina'), owner: L('Restaurant', 'Restoranti'), all: L('Side by side', 'Krah për krah') }
  $('#sides').innerHTML = Object.entries(names).map(([k, v]) => `<button data-side="${k}" aria-pressed="${side === k}">${v}${k === 'kitchen' && n ? `<i>${n}</i>` : ''}</button>`).join(''); $('#lang').textContent = getLang() === 'en' ? 'Shqip' : 'English'; $('#sound').setAttribute('aria-pressed', !quiet()); $('#sound').setAttribute('aria-label', L('Sound', 'Zëri')); $('#about').textContent = L('Demo. No real orders or payments.', 'Demonstrim. Pa porosi dhe pagesa të vërteta.')
}
function show(s) {
  if (s === 'all' && !wide.matches) s = 'guest'; side = s; body.dataset.side = s; for (const k in panes) $('#' + k).hidden = s !== 'all' && s !== k; shell(); for (const k in panes) if (s === 'all' || s === k) panes[k].render()
}
$('#sides').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.side) }
$('#lang').onclick = () => { setLang(getLang() === 'en' ? 'sq' : 'en'); saved('lang', getLang()); for (const p of Object.values(panes)) { p.view._h = null; if (p.screen === 'build') p.plate = null; p.root.querySelector('.sheet')?.remove(); if (p.form) p.form = null } show(side) }
$('#sound').onclick = () => { quiet(!quiet()); saved('quiet', quiet() ? 1 : ''); shell() }; quiet(!!saved('quiet')); wide.onchange = () => show(side); addEventListener('side', e => show(wide.matches ? 'all' : e.detail))
watch(shell); show(side)
Promise.all(['top0', 'topA0', 'topB0'].map(load)).then(() => dispatchEvent(new Event('art'))); setTimeout(async () => { for (const k of ['l_spoon1', 'l_spoon2', 'l_spoon3', 'pie_000', 'b_greens', 'b_rice', 'b_pasta', 'l_bunB', 'l_beef', 'l_crispy', 'l_veggie', 'l_cheddar', 'l_mozzarella', 'l_lettuce', 'l_ketchup', 'l_mayo', 'l_bacon', 'l_tomato', 'l_onion', 'l_pickle', 'l_egg']) await load(k); dispatchEvent(new Event('art')) }, 60)
window.lab = { S: () => S, panes, show }
