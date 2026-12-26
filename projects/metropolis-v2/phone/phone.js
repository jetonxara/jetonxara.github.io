// Metropolis for phones. No 3D graphics run here: the city is a turn of 72 pictures taken from the full miniature, and the streets
// are a flat drawing. The traffic model is the same one the computer version uses; it is small and runs in a worker
;(function () {
  'use strict'
  const $ = (i) => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e }, clamp = (v, a, b) => Math.min(b, Math.max(a, v))
  const save = (k, v) => { try { v === undefined ? localStorage.getItem('mt2.' + k) : localStorage.setItem('mt2.' + k, v) } catch {} }, load = (k) => { try { return localStorage.getItem('mt2.' + k) } catch { return null } }
  let en = (load('lang') || (/^(sq|al)/i.test(navigator.language) ? 'sq' : 'en')) === 'en' ? 1 : 0, tab = 'look'
  const tr = (a, b) => (en ? b : a), num = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, en ? ',' : '\u00a0')
  const button = (t, fn, c) => { const b = el('button', c, t); b.onclick = fn; return b }, X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>', BACK = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', ic = (h, l, fn) => { const b = button('', fn, 'x'); b.innerHTML = h; b.setAttribute('aria-label', l); return b }, link = (t, h) => { const a = el('a', '', t); a.href = h; a.target = '_blank'; a.rel = 'noopener'; return a }

  /* ---- turning the city ---- */
  const N = 72, spin = $('spin'), ctx = spin.getContext('2d', { alpha: false }), files = { d: [], n: [] }, open = new Map() // files stay packed; only a few pictures are unpacked at a time
  let time = (() => { const h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Tirane', hour: '2-digit', hourCycle: 'h23' }).format(new Date()); return h > 6 && h < 17 ? 'd' : 'n' })(), at = 2, want = 2, speed = 0, shown = '', auto = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.045, held = null
  const name = (t, i) => 'phone/' + t + String(i).padStart(2, '0') + '.webp'
  async function fetchAll(t) { // first a rough turn, then the steps between
    if (files[t].busy) return; files[t].busy = true
    const order = [...new Set([2, ...[8, 4, 2, 1].flatMap((s) => [...Array(N / s)].map((_, i) => (i * s + 2) % N))])]
    let next = 0; const work = async () => { while (next < order.length) { const i = order[next++]; if (files[t][i]) continue; try { const r = await fetch(name(t, i)); if (r.ok) files[t][i] = await r.blob() } catch { await new Promise((ok) => setTimeout(ok, 1500)) } } }
    await Promise.all([work(), work(), work()])
  }
  const nearest = (t, i) => { for (let d = 0; d <= N / 2; d++) for (const s of [i + d, i - d]) { const k = ((s % N) + N) % N; if (files[t][k]) return k } return -1 }
  async function paint(key, t, k) {
    let b = open.get(key)
    if (!b) { if (paint.busy) return; paint.busy = true; try { b = await createImageBitmap(files[t][k]); open.set(key, b); while (open.size > 6) { const [o, v] = open.entries().next().value; open.delete(o); v.close?.() } } catch { files[t][k] = null } paint.busy = false; if (!b) return }
    const W = spin.width, H = spin.height, s = Math.max(W / b.width, H / b.height), w = b.width * s, h = b.height * s
    ctx.drawImage(b, (W - w) / 2, (H - h) * 0.42, w, h); shown = key
  }
  function size() { const r = Math.min(devicePixelRatio || 1, 2); for (const c of [spin, $('map')]) { const w = Math.round(c.clientWidth * r), h = Math.round(c.clientHeight * r); if (w && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; shown = ''; M.dirty = true } } M.r = r }
  function frame() {
    requestAnimationFrame(frame); if (document.hidden) return
    if (tab === 'look' && $('page').hidden) { if (!held) { want += speed + auto; speed *= 0.94 } at += (want - at) * 0.35; const i = ((Math.round(at) % N) + N) % N, k = nearest(time, i), key = time + k; if (k >= 0 && key !== shown) paint(key, time, k) }
    if (tab === 'change' && M.dirty && M.plan) { M.dirty = false; draw() }
  }
  spin.onpointerdown = (e) => { spin.setPointerCapture(e.pointerId); held = { x: e.clientX, w: want, l: e.clientX, v: 0 }; auto = 0 }
  spin.onpointermove = (e) => { if (!held) return; want = held.w - ((e.clientX - held.x) / innerWidth) * N * 0.62; held.v = held.l - e.clientX; held.l = e.clientX }
  spin.onpointerup = spin.onpointercancel = () => { if (held) speed = clamp(held.v * 0.05, -1.6, 1.6); held = null }
  spin.onkeydown = (e) => { if (e.key === 'ArrowLeft') { want--; auto = 0 } if (e.key === 'ArrowRight') { want++; auto = 0 } }

  /* ---- places ---- */
  const LIC = { CC0: 'https://creativecommons.org/publicdomain/zero/1.0/', 'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/', 'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/', 'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/' }
  let from = null
  function cards() { $('cards').replaceChildren(...PLACES.map((p) => { const b = button('', () => page(p), 'card'), im = el('img'), s = el('span', '', p.short[en]); im.src = 'phone/p-' + p.id + '.webp'; im.loading = 'lazy'; im.alt = ''; im.width = 640; im.height = 480; s.append(el('small', '', p.year)); b.append(im, s); return b })) }
  function page(p) {
    if ($('page').hidden) { from = document.activeElement; history.pushState({ p: 1 }, '') } page.p = p
    const bar = el('div', 'bar'), top = el('img'), box = el('div', 'in'), h = el('h2', '', p.n[en]), ul = el('ul'), f = el('figure'), im = el('img'), cap = el('figcaption'), src = el('p', 'src', tr('Burimet: ', 'Sources: ')), next = PLACES[(PLACES.indexOf(p) + 1) % PLACES.length]
    bar.append(ic(BACK, tr('Kthehu', 'Back'), () => history.back()), el('span', '', p.c[en]), ic(X, tr('Mbyll', 'Close'), () => history.back()))
    top.src = 'phone/p-' + p.id + '.webp'; top.alt = p.n[en] + tr(', miniaturë', ', miniature'); h.id = 'gName'; h.tabIndex = -1
    for (const t of p.facts) ul.append(el('li', '', t[en]))
    im.loading = 'lazy'; im.alt = p.n[en]; im.referrerPolicy = 'no-referrer'; im.onerror = () => f.remove(); im.src = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(p.img.f) + '?width=800'
    cap.append(tr('Foto: ', 'Photo: '), link(p.img.by, 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(p.img.f.replace(/ /g, '_'))), ', ', link(p.img.lic, LIC[p.img.lic] || '#'), ', Wikimedia Commons'); f.append(im, cap)
    p.src.forEach(([n, u], i) => { if (i) src.append(', '); src.append(link(n, u)) })
    const row = el('div', 'row'); row.append(button(tr('Vendi tjetër: ', 'Next: ') + next.short[en], () => page(next)))
    box.append(h, el('p', 'year', p.year), el('p', '', p.t[en]), ul, el('h3', '', tr('Arkitektura dhe vendi', 'Architecture and place')), el('p', '', p.why[en])); const end = el('div', 'in'); end.append(row, src)
    $('page').replaceChildren(bar, top, box, f, end); $('page').hidden = false; $('page').scrollTop = 0; h.focus({ preventScroll: true })
  }
  addEventListener('popstate', () => { if (!$('page').hidden) { $('page').hidden = true; $('page').replaceChildren(); from?.focus?.({ preventScroll: true }) } })
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('page').hidden) history.back() })

  /* ---- streets ---- */
  const M = { e: 0, n: -100, z: 0, r: 1, dirty: true, shut: [], past: [], chosen: [], now: null, days: [], id: 0 }, CAP = [1750, 1150, 850, 620, 380, 200], COL = ['#fff', '#fff', '#fff', '#fff', '#fbf8f4', '#fbf8f4'], WIDE = [15, 13, 11, 8.5, 6.5, 5]
  const script = (s) => new Promise((ok, no) => { const e = el('script'); e.src = s; e.onload = ok; e.onerror = () => no(Error(s)); document.head.append(e) })
  async function openMap() {
    if (M.busy || M.plan) return; M.busy = true; $('wait').firstElementChild.textContent = tr('Po hapen rrugët…', 'Opening the streets…')
    try {
      window.MT = { flat: true }; for (const f of ['core.js', 'data.js', 'flows.js', 'brain.js', 'plan.js', 'traffic.js']) await script(f + '?v=8')
      const ready = new Promise((ok, no) => { MT.open({ town() {}, ready: ok, day: onDay, settled() {}, error: (e) => no(Error(e)) }).catch(no) }), m = await ready
      M.D = MT.D; M.plan = MT.makePlan(M.D); M.base = m.base; M.trips = m.trips; M.set = MT.Traffic.prototype.hour(MT.clock()).set; ground(); $('wait').hidden = true; M.z = M.z || (innerWidth * M.r) / 2600; M.dirty = true; keyText()
    } catch (e) { console.error(e); M.busy = false; $('wait').firstElementChild.textContent = tr('Rrugët nuk u hapën. Kontrollo internetin dhe provo përsëri.', 'The streets did not open. Check the internet and try again.') }
  }
  function ground() { // parks, water and squares once, as paths in metres
    const D = M.D, t = D.gndXY.length / 2, P = [new Path2D(), new Path2D(), new Path2D(), new Path2D()]; let a = 0
    for (let i = 0; i < D.gndN.length; i++) { let e = 0, n = 0; const k = D.gndK[i], p = P[Math.min(k, 3)]; for (let j = 0; j < D.gndN[i]; j++, a++) { e += D.gndXY[a]; n += D.gndXY[t + a]; j ? p.lineTo(e / 5, -n / 5) : p.moveTo(e / 5, -n / 5) } if (k < 3) p.closePath() }
    M.ground = P; const L = M.plan.L; M.path = [...Array(L)].map((_, i) => { const p = new Path2D(); M.plan.line[i].forEach(([e, n], j) => (j ? p.lineTo(e, -n) : p.moveTo(e, -n))); return p }); M.kind = CAP.map(() => new Path2D()); for (let i = 0; i < L; i++) M.kind[D.linkK[i]].addPath(M.path[i])
    M.box = [...Array(L)].map((_, i) => { const l = M.plan.line[i], E = l.map((v) => v[0]), Q = l.map((v) => v[1]); return [Math.min(...E), Math.max(...E), Math.min(...Q), Math.max(...Q)] })
  }
  function draw() {
    const c = $('map'), g = c.getContext('2d', { alpha: false }), W = c.width, H = c.height, { z, D, plan } = M, now = M.now || M.base[M.set], base = M.base[M.now ? M.hour : M.set], shut = new Set(M.shut), pick = new Set(M.chosen)
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#e4ddd3'; g.fillRect(0, 0, W, H); g.setTransform(z, 0, 0, z, W / 2 - M.e * z, H / 2 + M.n * z); g.lineCap = g.lineJoin = 'round'
    g.fillStyle = '#c9d8b0'; g.fill(M.ground[0]); g.fillStyle = '#e6d3c6'; g.fill(M.ground[2]); g.fillStyle = '#a9cdd2'; g.fill(M.ground[1]); g.strokeStyle = '#a9cdd2'; g.lineWidth = 16; g.stroke(M.ground[3])
    for (let k = 5; k >= 0; k--) { if (k > 3 && z / M.r < 0.16) continue; g.strokeStyle = COL[k]; g.lineWidth = Math.max(WIDE[k], ([2.6, 2.2, 1.8, 1.2, 0.8, 0.7][k] * M.r) / z); g.stroke(M.kind[k]) }
    // only what is on the screen gets its own colour
    const e0 = M.e - W / 2 / z, e1 = M.e + W / 2 / z, n0 = M.n - H / 2 / z, n1 = M.n + H / 2 / z, least = (1.6 * M.r) / z
    for (let i = 0; i < plan.L; i++) {
      const b = M.box[i]; if (b[0] > e1 || b[1] < e0 || b[2] > n1 || b[3] < n0) continue
      const a = 2 * i, f = now.flow[a] + now.flow[a + 1], w = Math.max(WIDE[D.linkK[i]] * 0.62, least); let col = null, wide = w
      if (shut.has(i)) continue
      if (M.now) { const d = f - base.flow[a] - base.flow[a + 1]; if (Math.abs(d) > 28) { const s = clamp(Math.abs(d) / 420, 0.25, 1); col = d > 0 ? 'rgba(214,30,40,' + s + ')' : 'rgba(12,154,128,' + s + ')'; wide = w * (0.8 + s) } }
      else if (D.linkK[i] < 4 && f > 40) { const n1_ = Math.max(1, D.linkL[i] & 15), n2 = D.linkL[i] >> 4, q = Math.max(now.flow[a] / (CAP[D.linkK[i]] * n1_), n2 ? now.flow[a + 1] / (CAP[D.linkK[i]] * n2) : 0); col = q > 0.8 ? '#d7263d' : q > 0.45 ? '#f0a51f' : '#5fae74' }
      if (pick.has(i)) { g.strokeStyle = '#1772d6'; g.lineWidth = wide + (5 * M.r) / z; g.stroke(M.path[i]); col ||= '#fff' }
      if (col) { g.strokeStyle = col; g.lineWidth = wide; g.stroke(M.path[i]) }
    }
    for (const i of shut) { const w = Math.max(9, (5 * M.r) / z); g.strokeStyle = '#d2141c'; g.lineWidth = w; g.stroke(M.path[i]); g.strokeStyle = '#fff'; g.lineWidth = w * 0.55; g.lineCap = 'butt'; g.setLineDash([w, w]); g.stroke(M.path[i]); g.setLineDash([]); g.lineCap = 'round' }
    g.setTransform(1, 0, 0, 1, 0, 0); g.font = '700 ' + 13 * M.r + 'px Mona,sans-serif'; g.textAlign = 'center'; g.lineWidth = 3.5 * M.r; g.strokeStyle = '#ffffffd9'; g.fillStyle = '#1c1220'; const done = []
    for (const p of PLACES) { if (p.id === 'dajti') continue; const x = W / 2 + (p.x * 1.0014657 - M.e) * z, y = H / 2 - (-p.z * 0.99955 - M.n) * z, t = p.short[en], w = g.measureText(t).width / 2; if (x < w || x > W - w || y < 60 * M.r || y > H || done.some(([a, b, c]) => Math.abs(b - y) < 20 * M.r && Math.abs(a - x) < c + w + 8)) continue; done.push([x, y, w]); g.strokeText(t, x, y); g.fillText(t, x, y) }
  }
  const change = (fn) => { M.past.push([...M.shut]); fn(); M.chosen = []; $('street').hidden = true; send() }
  function send() { M.now = null; M.days = []; M.day = 0; M.hour = M.set; MT.worker.postMessage({ kind: 'change', id: ++M.id, hour: M.hour, days: 14, pause: 260, change: { shut: M.shut, wide: [], links: [] } }); result(); M.dirty = true }
  function onDay(m) { if (m.id !== M.id) return; M.day = m.day; if (m.day < 0) { M.now = null; M.days = [] } else { M.now = { flow: m.flow, time: m.time }; M.days.push(m.hours - M.base[m.hour].hours) } result(); keyText(); M.dirty = true }
  function result() {
    const on = M.shut.length > 0; $('res').hidden = !on && !M.past.length; const v = M.days.at(-1) || 0, big = $('big'), H = M.base[M.hour ?? 0]?.hours || 1, pc = v / H * 100, k = pc > 0.25 ? 1 : pc < -0.25 ? -1 : 0, secs = Math.max(1, Math.round(Math.abs(v) / (M.trips?.[M.hour ?? 0] || 50000) * 3600)); big.textContent = !on ? tr('Asgjë e mbyllur', 'Nothing closed') : !M.now ? tr('Po llogaritet…', 'Working it out…') : k > 0 ? (pc > 5 ? tr('Trafiku shumë më keq', 'Traffic much worse') : pc > 1.5 ? tr('Trafiku më keq', 'Traffic is worse') : tr('Trafiku pak më keq', 'Traffic a bit worse')) : k < 0 ? tr('Trafiku pak më mirë', 'Traffic a bit better') : tr('Pothuaj njësoj', 'Almost the same'); big.className = !on ? '' : k > 0 ? 'up' : k < 0 ? 'down' : ''
    $('why').textContent = !on ? '' : (k ? tr('Çdo udhëtim zgjat mesatarisht ', 'Every trip takes on average ') + secs + tr(' sekonda ', ' seconds ') + (k > 0 ? tr('më shumë. ', 'more. ') : tr('më pak. ', 'less. ')) : tr('Në gjithë qytetin nuk ndihet. ', 'The city as a whole does not feel it. ')) + (M.day >= 14 ? tr('Pas dy javësh, kur shoferët janë mësuar.', 'After two weeks, when drivers have got used to it.') : tr('Shoferët po provojnë rrugë të tjera: dita ', 'Drivers are trying other ways: day ') + ((M.day || 0) + 1) + tr(' nga 15.', ' of 15.'))
    const u = button(tr('Kthe', 'Undo'), () => { M.shut = M.past.pop() || []; send() }); u.disabled = !M.past.length; $('acts').replaceChildren(u, button(tr('Pastro', 'Clear'), () => { M.shut = []; M.past = []; send() }))
  }
  function keyText() { $('key').textContent = M.now ? tr('E kuqe: më shumë makina. E gjelbër: më pak.', 'Red: more cars. Green: fewer.') : tr('Prek një rrugë për ta mbyllur. E kuqja është plot.', 'Tap a street to close it. Red is full.') }
  function tap(x, y) {
    const c = $('map').getBoundingClientRect(), z = M.z / M.r, e = M.e + (x - c.left - c.width / 2) / z, n = M.n - (y - c.top - c.height / 2) / z, i = M.plan.nearest(e, n, Math.max(14, 24 / z)); if (i < 0) { M.chosen = []; $('street').hidden = true; M.dirty = true; return }
    const part = M.plan.stretch(i), all = M.plan.street(i), off = M.shut.includes(i), now = M.now || M.base[M.set], f = now.flow[2 * i] + now.flow[2 * i + 1], box = $('street'), row = el('div', 'row'), less = (d) => (M.shut = M.shut.filter((q) => !d.includes(q))), more = (a) => (M.shut = [...new Set([...M.shut, ...a])]); M.chosen = part
    if (off) { row.append(button(tr('Hape këtu', 'Open here'), () => change(() => less(part)), 'main')); if (all.length > part.length) row.append(button(tr('Hape të gjithën', 'Open all of it'), () => change(() => less(all)))) } else { row.append(button(tr('Mbylle këtu', 'Close here'), () => change(() => more(part)), 'main')); if (all.length > part.length) row.append(button(tr('Mbylle të gjithën', 'Close all of it'), () => change(() => more(all)))) }
    box.replaceChildren(ic(X, tr('Mbyll kartën', 'Close the card'), () => { box.hidden = true; M.chosen = []; M.dirty = true }), el('h3', '', M.plan.name(i) || tr('Rrugë pa emër', 'Street without a name')), el('p', '', off ? tr('E mbyllur. Askush nuk kalon.', 'Closed. Nobody passes.') : num(f) + tr(' makina në orë, simulim', ' cars an hour, simulated')), row); box.hidden = false; M.dirty = true
  }
  { const m = $('map'), on = new Map(); let moved = 0, two = null
    const zoom = (k, x, y) => { const c = m.getBoundingClientRect(), dx = (x - c.left - c.width / 2) * M.r, dy = (y - c.top - c.height / 2) * M.r, z = clamp(M.z * k, 0.09 * M.r, 4 * M.r); M.e += dx / M.z - dx / z; M.n -= dy / M.z - dy / z; M.z = z; M.dirty = true }
    m.onpointerdown = (e) => { m.setPointerCapture(e.pointerId); on.set(e.pointerId, [e.clientX, e.clientY]); if (on.size === 1) moved = 0; two = null }
    m.onpointermove = (e) => { const p = on.get(e.pointerId); if (!p || !M.plan) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy)
      if (on.size === 1) { if (moved > 8) { M.e = clamp(M.e - (dx * M.r) / M.z, -6200, 6200); M.n = clamp(M.n + (dy * M.r) / M.z, -5300, 5300); M.dirty = true } } else { const [a, b] = [...on.values()], n = [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (two) { zoom(n[0] / Math.max(10, two[0]), n[1], n[2]); M.e -= ((n[1] - two[1]) * M.r) / M.z; M.n += ((n[2] - two[2]) * M.r) / M.z } two = n; moved = 99 } }
    m.onpointerup = m.onpointercancel = (e) => { if (!on.delete(e.pointerId)) return; two = null; if (e.type === 'pointerup' && moved < 9 && !on.size && M.plan) tap(e.clientX, e.clientY) }
    m.addEventListener('wheel', (e) => { e.preventDefault(); if (M.plan) zoom(Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY) }, { passive: false }) }

  /* ---- words and tabs ---- */
  function go(t) { tab = t; for (const s of ['look', 'places', 'change']) $(s).hidden = s !== t; document.body.classList.toggle('light', t !== 'look'); document.body.classList.toggle('onplaces', t === 'places'); for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-pressed', b.dataset.go === t); $('sim').hidden = t === 'places'; size(); if (t === 'look') shown = ''; if (t === 'change') openMap(); M.dirty = true }
  function setTime(t) { time = t; for (const b of $('time').children) b.setAttribute('aria-pressed', b.dataset.t === t); fetchAll(t) }
  function words() {
    document.documentElement.lang = en ? 'en' : 'sq'; $('lang').textContent = en ? 'SQ' : 'EN'; $('lang').setAttribute('aria-label', tr('Switch to English', 'Kalo në shqip'))
    const n = { look: tr('Shiko', 'Look'), places: tr('Vendet', 'Places'), change: tr('Rrugët', 'Streets') }; for (const b of document.querySelectorAll('nav button')) b.lastElementChild.textContent = n[b.dataset.go]
    $('hint').textContent = tr('Zvarrit për ta rrotulluar qytetin. Qyteti i plotë 3D hapet në kompjuter.', 'Drag to turn the city. The full 3D city opens on a computer.'); $('time').children[0].textContent = tr('Ditë', 'Day'); $('time').children[1].textContent = tr('Natë', 'Night')
    $('pTitle').textContent = tr('14 vende në Tiranë', '14 places in Tirana'); $('sim').textContent = tr('Trafik i simuluar', 'Simulated traffic'); spin.setAttribute('aria-label', tr('Tirana si miniaturë. Shigjetat e rrotullojnë', 'Tirana as a miniature. Arrow keys turn it')); $('map').setAttribute('aria-label', tr('Harta e rrugëve', 'Map of the streets'))
    $('credit').replaceChildren(tr('Harta: ', 'Map: '), link('OpenStreetMap', 'https://www.openstreetmap.org/copyright'), tr(', ODbL. Pamjet janë një miniaturë e vizatuar nga programi; fasadat, oborret dhe shumë lartësi janë vlerësime. Fotot: Wikimedia Commons, me autorin poshtë secilës. Shkronjat: Mona Sans.', ', ODbL. The views are a miniature drawn by a program; façades, yards and many heights are estimates. Photos: Wikimedia Commons, with the author below each. Font: Mona Sans.')); cards(); if (M.plan) { result(); keyText(); $('street').hidden = true; M.chosen = []; M.dirty = true } if (!$('page').hidden) page(page.p)
  }
  $('lang').onclick = () => { en = 1 - en; save('lang', en ? 'en' : 'sq'); words() }; $('mark').onclick = () => go('look')
  for (const b of document.querySelectorAll('nav button')) b.onclick = () => go(b.dataset.go); for (const b of $('time').children) b.onclick = () => setTime(b.dataset.t)
  addEventListener('resize', size); words(); setTime(time); go('look'); requestAnimationFrame(frame)
  window.PHONE = { go, tap, page, M, setTime, files }
})()
