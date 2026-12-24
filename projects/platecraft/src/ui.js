// Small helpers all three sides use
import { ing } from './store.js'
import { thumb } from './plate.js'
export const ICON = {
  back: 'M15 5l-7 7 7 7', undo: 'M9 6 4 11l5 5M4.5 11H14a5.5 5.5 0 0 1 0 11h-3', bin: 'M5 7h14M10 7V4h4v3M6.5 7l1 13h9l1-13', dice: 'M5 5h14v14H5zM9 9h.01M15 15h.01M12 12h.01M15 9h.01M9 15h.01', bag: 'M6 8h12l1 12H5L6 8Zm3 0V7a3 3 0 0 1 6 0v1', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', close: 'M6 6l12 12M18 6 6 18', check: 'M5 12.5 10 17.5 19 7', photo: 'M4 8h4l1.5-2.500h5L16 8h4v11H4zM12 16.500a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.400Z', shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3Z',
  order: 'M6 8h12l1 12H5L6 8Zm3 0V7a3 3 0 0 1 6 0v1', stock: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', ticket: 'M6 4h12v16l-3-2-3 2-3-2-3 2zM9 9h6M9 13h6', wait: 'M5 12.5 10 17.5 19 7', cook: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 2 1.5 2 2 2 .5-3-.5-5 1-8Z', ready: 'M4 17h16M6 17a6 6 0 0 1 12 0M12 11V8', done: 'M5 12.5 10 17.5 19 7', out: 'M12 8v5M12 16.500h.01M12 3 2.5 20h19z', buy: 'M3 5h2l2.5 11h10L20 8H6.500M9 20h.01M17 20h.01', van: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 18.500h.01M17.5 18.500h.01', new: 'M12 5v14M5 12h14', no: 'M6 6l12 12M18 6 6 18',
}
export const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k] || ''}"/></svg>`
// Changes the page only where it differs, and keeps scroll positions
export function paint(el, html) {
  if (el._h === html) return false; const keep = [...el.querySelectorAll('[data-keep]')].map(e => [e.dataset.keep, e.scrollLeft, e.scrollTop]), f = el.contains(document.activeElement) && document.activeElement.dataset.f
  el._h = html; el.innerHTML = html; for (const [k, x, y] of keep) { const e = el.querySelector(`[data-keep="${k}"]`); if (e) { e.scrollLeft = x; e.scrollTop = y } }
  if (f) el.querySelector(`[data-f="${CSS.escape(f)}"]`)?.focus({ preventScroll: true }); thumbs(el); return true
}
export const pic = (i, w = 112, h = 100, type = '') => `<canvas class="pic" width="${w * 2}" height="${h * 2}" data-ing="${i.id || i}" data-type="${type}"></canvas>`
export function thumbs(el) { for (const c of el.querySelectorAll('canvas[data-ing]')) { const i = ing(c.dataset.ing); if (i) thumb(c, i, c.dataset.type) } }
let ac, mute = false
export const quiet = v => (v === undefined ? mute : (mute = v))
export function pop(f = 320, d = .09, v = .06, to = .45) { if (mute) return; try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') return ac.resume(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d) } catch {} }
export const bell = () => { pop(880, .5, .05, .98); setTimeout(() => pop(1175, .7, .05, .98), 150) }
// A panel that slides up inside one side of the app
export function sheet(pane, title, body, foot = '') {
  close(pane, true); const s = document.createElement('div'); s.className = 'sheet'; s.innerHTML = `<div class="dim" data-do="close"></div><section role="dialog" aria-modal="true" aria-label="${title}"><header><h2>${title}</h2><button class="round" data-do="close" aria-label="×">${icon('close')}</button></header><div class="body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</section>`
  pane.append(s); thumbs(s); s._from = document.activeElement; requestAnimationFrame(() => s.classList.add('in')); s.querySelector('section').tabIndex = -1; s.querySelector('section').focus({ preventScroll: true })
  s.addEventListener('keydown', e => { if (e.key === 'Escape') close(pane); if (e.key === 'Tab') { const f = [...s.querySelectorAll('button,input,select,textarea')].filter(x => x.offsetParent && !x.disabled); if (!f.length) return; if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus() } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus() } } }); return s
}
export function close(pane, now) { for (const s of pane.querySelectorAll(':scope > .sheet:not(.bye)')) { s.classList.add('bye'); s.classList.remove('in'); if (now) s.remove(); else setTimeout(() => s.remove(), 280); s._from?.isConnected && s._from.focus({ preventScroll: true }) } }
export function toast(pane, text) { pane.querySelector(':scope > .toast')?.remove(); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text; pane.append(t); setTimeout(() => t.remove(), 3200) }
export const ago = t => { const s = Math.max(0, Math.floor((Date.now() - t) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
