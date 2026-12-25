// Puts the pieces together: the two cities, light, places, changes to the streets, towers, tasks and the flight
;(function () {
  'use strict'
  const MT = window.MT, $ = (id) => document.getElementById(id), { clamp, mix, R, toLocal, store, stamp } = MT, body = document.body
  const inside = /claude/.test(location.hostname), pair = window.METROPOLIS?.compare !== false && !MT.small, web = /^https?:$/.test(location.protocol) && !inside // inside: a private preview page that cannot reach Google
  let lang = (store.get('lang') || (/^(sq|al)/i.test(navigator.language) ? 'sq' : 'en')) === 'en' ? 1 : 0
  const tr = (a, b) => (lang ? b : a), small = () => innerWidth <= 860, num = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, lang ? ',' : '\u00a0')
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }
  const button = (text, fn, cls) => { const b = el('button', cls || '', text); b.onclick = fn; return b }

  let toy, cam, solid, traffic, buses, flight, plan, real = null, fleet = null, ground = null, marks = null, D
  let minutes = 600, day, live = true, target = null, turnYear = null, sunPath = null, sunNow = [420, 980], arc = null
  let open = '', here = null, ride = null, tool = '', first = null, last = 0, frames = 0, slow = 0.016, calmUntil = 150, mode = 'toy', cut = 1, wipe = null, opening = false, ready = false
  const keys = new Set(), names = new Map()

  /* ------------------------------------------------ words */
  function say(text, big) { const s = $('say'); s.textContent = text; s.className = 'on' + (big ? ' big' : ''); clearTimeout(say.t); say.t = setTimeout(() => (s.className = big ? 'big' : ''), big ? 1500 : 3800) }
  function title(name, text, acts = []) {
    body.classList.add('swap'); clearTimeout(title.t)
    title.t = setTimeout(() => { $('tName').textContent = name; $('tText').textContent = text || ''; $('tActs').replaceChildren(...acts.map(([l, f]) => button(l, f))); body.classList.remove('swap') }, 220)
  }
  const welcome = () => title('Tirana', tr('Prek një rrugë dhe mbylle, zvarrit diellin, ndërto një kullë ose fluturo mbi qytet.', 'Tap a street and close it, pull the sun, build a tower or fly over the city.'), [[tr('Ndrysho Tiranën', 'Change Tirana'), () => go('change')], [tr('Fluturo', 'Fly'), startFlight]])

  /* ------------------------------------------------ light */
  function setTime(m) {
    minutes = ((m % 1440) + 1440) % 1440
    toy.setTime(minutes, day)
    if (real) { real.day = day; real.setTime(minutes) }
    traffic?.use(minutes, edit.now)
    document.documentElement.className = toy.night > 0.5 ? 'night' : ''
    $('note').textContent = live ? tr('Tani ', 'Now ') + stamp(minutes) : stamp(minutes)
    arc?.()
  }
  function runTo(m, keep) { live = !!keep; let d = m - minutes; if (d < -720) d += 1440; if (d > 720) d -= 1440; target = { from: minutes, d, t: 0, s: MT.calm ? 0.01 : clamp(Math.abs(d) / 170, 0.7, 4) } }

  /* ------------------------------------------------ the two cities. The camera never moves when you switch */
  function press() {
    for (const b of document.querySelectorAll('#dock button')) b.setAttribute('aria-pressed', b.dataset.go === open)
    for (const b of document.querySelectorAll('#mode button')) b.setAttribute('aria-pressed', b.dataset.mode === mode)
  }
  const script = (src) => new Promise((ok, no) => { const s = el('script'); s.src = src; s.onload = ok; s.onerror = () => no(Object.assign(Error('net'), { kind: 'net' })); document.head.append(s) })
  async function loadReal() {
    if (inside) throw Object.assign(Error('preview'), { kind: 'host' })
    // The key from the first version of V2 still counts
    let old = null; try { old = localStorage.getItem('metropolis.ion') } catch {}
    const key = window.METROPOLIS?.ionToken || store.get('ion') || (loadReal.tried ? null : old); if (key === old) loadReal.tried = true
    if (!key) throw Object.assign(Error('no key'), { kind: 'key' })
    if (!window.Cesium) {
      // Opened from the disk, Chrome blocks some parts of the engine. They are kept in the file as text
      const kept = $('disk'); if (location.protocol === 'file:') { if (kept) { const s = el('script'); s.textContent = kept.textContent; document.head.append(s) } else await script('disk.js') }
      const css = el('link'); css.rel = 'stylesheet'; css.href = 'https://cdn.jsdelivr.net/npm/cesium@1.148.1/Build/Cesium/Widgets/widgets.css'; document.head.append(css)
      await script('https://cdn.jsdelivr.net/npm/cesium@1.148.1/Build/Cesium/Cesium.js')
    }
    const r = new MT.Real()
    try { await r.open('globe', { token: key }, MT.small) }
    catch (e) {
      console.error(e)
      const code = e?.statusCode || 0, why = String(e?.message || e?.response?.message || e)
      $('globe').replaceChildren(); $('logos').replaceChildren()
      if (code === 401 || /Unauthorized|InvalidCredentials|Invalid access token/i.test(why)) store.set('ion', null)
      throw Object.assign(Error(why), { code, kind: code === 401 || /Unauthorized|InvalidCredentials|Invalid access token/i.test(why) ? 'token' : code === 404 ? 'asset' : code === 403 ? 'denied' : code === 429 ? 'quota' : 'net' })
    }
    r.day = day; r.setTime(minutes)
    fleet = new MT.Fleet(r); r.scene.primitives.add(fleet); ground = new MT.Ground(r, D); marks = new MT.Marks(r, D, plan, ground); marks.open().then(colours)
    return r
  }
  if (!pair) document.querySelector('#mode [data-mode=both]').remove()
  if (MT.small) $('mode').hidden = true // Google's model is too heavy for a phone beside the miniature
  async function choose(m) {
    if (MT.small && m !== 'toy') return
    if (m === 'both' && !pair) return
    if (!ready || opening) return
    if (m === mode) return
    if (m !== 'toy' && !real) {
      opening = true
      const b = document.querySelector('#mode [data-mode=' + m + ']'); b.classList.add('wait')
      try {
        real = await loadReal(); MT.real = real
        say(tr('Po vjen qyteti i vërtetë. Vizatimi mbetet derisa të jetë gati.', 'The real city is coming. The drawing stays until it is ready.'))
        // Keep the drawing in front until the real city below it is sharp enough
        const born = performance.now(); body.classList.add('isreal'); warm = true
        await new Promise((ok, no) => { const look = () => { const s = real.tiles.statistics || {}, age = performance.now() - born; if ((s.numberOfTilesWithContentReady > 0 && (real.known || age > 12000) && ((age > 2500 && real.tiles.tilesLoaded) || age > 9000))) ok(); else if (age > 40000) no(Object.assign(Error('slow'), { kind: 'net' })); else setTimeout(look, 200) }; look() })
      } catch (e) { warm = false; body.classList.remove('isreal'); if (real) { try { real.viewer.destroy() } catch {} real = null; fleet = null; marks = null; $('globe').replaceChildren() } b.classList.remove('wait'); opening = false; sheet(''); open = ''; keySheet(e.kind, e.code); return }
      warm = false; b.classList.remove('wait'); opening = false
    }
    const from = mode === 'toy' ? 1 : mode === 'real' ? 0 : cut
    mode = m; press(); cam.gentle = m !== 'toy'; calmUntil = frames + 90
    body.classList.toggle('isreal', m !== 'toy'); body.classList.toggle('both', m === 'both')
    colours(); overlay(); if (open === 'change') tools()
    const to = m === 'toy' ? 1 : m === 'real' ? 0 : 0.5
    wipe = { from, to, t: 0 }
    $('split').hidden = false; $('split').classList.toggle('auto', m !== 'both')
  }
  let warm = false
  const showsToy = () => cut > 0.001, showsReal = () => real && (cut < 0.999 || warm)
  $('split').onpointerdown = (e) => { $('split').setPointerCapture(e.pointerId); wipe = null; $('split').onpointermove = (v) => (cut = clamp(v.clientX / innerWidth, 0.04, 0.96)) }
  $('split').onlostpointercapture = () => ($('split').onpointermove = null)

  function keySheet(problem, code) {
    if (problem === 'host') return say(tr('Kjo faqe prove nuk e arrin dot Google. Qyteti i vërtetë hapet në skedarin Metropolis V2.1.html ose në faqen tënde.', 'This test page cannot reach Google. The real city opens in the file Metropolis V2.1.html or on your website.'))
    const box = panel('key'), form = el('form', 'key'), input = el('input'), send = el('button', '', tr('Lidhe', 'Connect'))
    input.id = 'ionToken'; input.placeholder = 'eyJ…'; input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('aria-label', 'Cesium ion token')
    form.append(input, send)
    form.onsubmit = (e) => { e.preventDefault(); const v = input.value.trim(); if (!v) return; store.set('ion', v); if (!store.get('ion')) window.METROPOLIS = { ionToken: v }; go(''); choose('real') }
    const wrong = { token: tr('Çelësi nuk u pranua. Kopjoje të gjithin dhe provo përsëri.', 'The key was not accepted. Copy all of it and try again.'), asset: tr('Çelësi punon, por llogaria nuk e ka ende qytetin 3D. Te Cesium ion hap Asset Depot dhe shto “Google Photorealistic 3D Tiles”.', 'The key works, but the account does not have the 3D city yet. In Cesium ion open Asset Depot and add “Google Photorealistic 3D Tiles”.'), denied: tr('Çelësi nuk lejohet për këtë faqe. Kontrollo “Allowed URLs” te Cesium ion.', 'The key is not allowed on this page. Check “Allowed URLs” in Cesium ion.'), quota: tr('Kuota falas e muajit mbaroi. Qyteti i vizatuar punon gjithmonë.', 'The free quota of the month is used up. The drawn city always works.'), net: tr('Qyteti i vërtetë nuk erdhi. Kontrollo internetin dhe provo përsëri.', 'The real city did not arrive. Check the internet and try again.') }[problem]
    const wrap = el('div', 'about'); wrap.append(el('h3', '', tr('Lidh qytetin e vërtetë', 'Connect the real city')), el('p', '', (wrong ? wrong + (code ? ' (' + code + ')' : '') + ' ' : '') + tr('Ai vjen drejtpërdrejt nga Google dhe kërkon një çelës falas, vetëm një herë. Qyteti i vizatuar mbetet këtu dhe ndërron mes tyre kur të duash.', 'It streams from Google and needs a free key, once. The drawn city stays, and you can switch between them whenever you want.')))
    const ol = el('ul'); for (const [a, href, b] of [[tr('Krijo llogari te ', 'Create an account at '), 'https://ion.cesium.com/signup', 'Cesium ion'], [tr('Hap ', 'Open '), 'https://ion.cesium.com/tokens', 'Access Tokens'], [tr('Kopjo çelësin dhe ngjite këtu.', 'Copy the token and paste it here.')]]) { const li = el('li', '', a); if (href) { const l = el('a', '', b); l.href = href; l.target = '_blank'; l.rel = 'noopener'; li.append(l) } ol.append(li) }
    wrap.append(ol, form); wrap.append(el('p', '', tr('Çelësi ruhet vetëm në këtë shfletues.', 'The key stays in this browser only.'))); box.replaceChildren(wrap)
  }

  /* ------------------------------------------------ places */
  const placeView = (p) => { const [e, n] = toLocal(p.x, p.z), [h, pitch, d, up] = p.v, tall = innerWidth < innerHeight, D = d * (tall ? 1.45 : 1), low = tall && small() ? D * 0.17 : 0, side = small() ? 0 : Math.min(240, innerWidth * 0.18) * 2 * D * toy.ky / toy.h; /* the page stands on the right, so the place moves to the left */ return { e: e - Math.sin(h * R) * low + Math.cos(h * R) * side, n: n - Math.cos(h * R) * low - Math.sin(h * R) * side, u: up * 0.5, h, p: pitch, d: D } }
  let trail = [], came = null
  // how: 'list' from the list of places, 'back' while going back, or nothing
  async function visit(p, how) {
    if (flight?.on) return
    if (how === 'list') trail = ['list']; else if (how !== 'back') { if (here && !$('info').hidden && here !== p) trail.push(here); else trail = [] }
    if ($('info').hidden) came = document.activeElement
    leave(); here = p; info(p); showResult()
    if (await cam.to(placeView(p), 3)) if (here === p) cam.orbit = MT.calm ? 0 : 1.5
  }
  /* ---- the page of a place ---- */
  const icon = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>', out = (text, href) => { const a = el('a', '', text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a }
  const LICENCE = { CC0: 'https://creativecommons.org/publicdomain/zero/1.0/', 'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/', 'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/', 'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/' }
  const photo = (p, w) => 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(p.img.f) + (w ? '?width=' + w : ''), page = (p) => 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(p.img.f.replace(/ /g, '_'))
  function info(p) {
    const box = $('info'), top = el('div', 'iTop'), back = button('', goBack, 'x'), close = button('', closeInfo, 'x'), body_ = el('div', 'iBody')
    back.innerHTML = icon('M15 5l-7 7 7 7'); back.hidden = !trail.length; back.setAttribute('aria-label', trail.at(-1) === 'list' ? tr('Kthehu te vendet', 'Back to places') : tr('Kthehu', 'Back')); back.title = back.ariaLabel || ''
    close.innerHTML = icon('M6 6l12 12M18 6 6 18'); close.setAttribute('aria-label', tr('Mbyll', 'Close')); close.id = 'iClose'
    top.append(back, el('span', 'iKind', p.c[lang]), close)
    const fig = el('figure'), im = el('img'), cap = el('figcaption')
    im.alt = p.n[lang]; im.decoding = 'async'; im.referrerPolicy = 'no-referrer'; im.onload = () => fig.classList.add('ok'); im.onerror = () => { im.remove(); fig.classList.add('none') }
    im.src = photo(p, 900)
    cap.append(tr('Foto: ', 'Photo: '), out(p.img.by, page(p)), ', ', LICENCE[p.img.lic] ? out(p.img.lic, LICENCE[p.img.lic]) : p.img.lic, tr(', Wikimedia Commons', ', Wikimedia Commons')); fig.append(im, cap)
    const h = el('h2', '', p.n[lang]); h.id = 'iName'; h.tabIndex = -1
    const facts = el('ul', 'iFacts'); for (const f of p.facts) facts.append(el('li', '', f[lang]))
    const src = el('p', 'iSrc', tr('Burimet: ', 'Sources: ')); p.src.forEach(([n, u], i) => { if (i) src.append(', '); src.append(out(n, u)) })
    const i = PLACES.indexOf(p), acts = el('div', 'chips'); acts.append(button(toy.night > 0.5 ? tr('Shihe ditën', 'See it by day') : tr('Shihe natën', 'See it at night'), () => runTo(toy.night > 0.5 ? 640 : 1200)), button(tr('Vendi tjetër', 'Next place'), () => visit(PLACES[(i + 1) % PLACES.length])))
    body_.append(fig, h, el('p', 'iYear', p.year), el('p', 'iText', p.t[lang]), facts, el('h3', '', p.id === 'dajti' ? tr('Në këtë model', 'In this model') : p.id === 'lake' ? tr('Pse ka rëndësi', 'Why it matters') : tr('Arkitektura', 'Architecture')), el('p', 'iText', p.why[lang]), acts, src)
    box.replaceChildren(top, body_); box.hidden = false; body_.scrollTop = 0; body.classList.add('info'); if (small()) { if (open && open !== 'change') sheet('') }
    h.focus({ preventScroll: true })
  }
  function closeInfo() { if ($('info').hidden) return; $('info').hidden = true; $('info').replaceChildren(); body.classList.remove('info'); here = null; trail = []; cam.orbit = 0; title('Tirana', ''); showResult(); if (came?.isConnected) came.focus({ preventScroll: true }); came = null }
  function goBack() { const t = trail.pop(); if (t === 'list') { closeInfo(); go('places') } else if (t) visit(t, 'back') }
  function leave() { ride = null; cam.follow = null; closeCard() }
  function free() { const was = ride; leave(); if (was) title('Tirana', '') }
  function tags() { $('names').replaceChildren(); names.clear(); for (const p of PLACES) { const b = button(p.short[lang], () => visit(p), 'name'); b.setAttribute('aria-label', p.n[lang] + ', ' + tr('hap informacionin', 'open information')); b.tabIndex = -1; $('names').append(b); names.set(p, { b }) } }
  // In the real city the land has hills: the name stands on the land, not on a flat map
  function rise(p, e, n) { if (mode === 'toy' || !real) return 0; if (frames % 90 === PLACES.indexOf(p) * 6 || p.land === undefined && frames % 14 === PLACES.indexOf(p)) { const h = ground.node(D.linkA[(p.link ??= Math.max(0, plan.nearest(e, n, 400)))]); if (h !== undefined) p.land = h } return p.land === undefined ? 0 : p.land - real.base }
  function placeNames() {
    const done = [], W = innerWidth, H = innerHeight, hide = flight.on || open === 'light' || ride || tool, boxes = ['sheet', 'card', 'info', 'over', 'result', 'title', 'turn', 'dock', 'tools', 'foot'].map((i) => $(i)).filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed' && !e.hidden && e.offsetWidth).map((e) => e.getBoundingClientRect())
    for (const p of [...PLACES].sort((a, b) => (b === here) - (a === here))) {
      const t = names.get(p), [e, n] = toLocal(p.x, p.z), s = hide || p.id === 'dajti' ? null : toy.see(e, n, (p.id === 'downtown' ? 145 : p.v[3] * 1.5 + 8) + 4 + rise(p, e, n)), w = (t.w ||= t.b.offsetWidth)
      const ok = s && p !== here && s[2] < 5200 && s[2] > 160 && s[0] > w / 2 + 8 && s[0] < W - w / 2 - 8 && s[1] > 100 && s[1] < H - 20 && !boxes.some((b) => s[0] + w / 2 > b.left && s[0] - w / 2 < b.right && s[1] > b.top - 4 && s[1] - 38 < b.bottom) && !done.some(([x, y, r]) => Math.abs(y - s[1]) < 34 && Math.abs(x - s[0]) < r + w / 2 + 8)
      t.b.classList.toggle('on', !!ok); t.b.tabIndex = ok ? 0 : -1
      if (ok) { t.b.style.transform = 'translate(' + (s[0] - w / 2).toFixed(1) + 'px,' + (s[1] - 38).toFixed(1) + 'px)'; done.push([s[0], s[1], w / 2]) }
    }
  }
  const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  let index = null
  function lookup() { // streets, quarters and named buildings, all inside the page
    if (index) return index
    index = []; const seen = new Map(), t = D.roadXY.length / 2; let at = 0
    for (let i = 0; i < D.roadN.length; i++) { let e = 0, n = 0; const p = []; for (let j = 0; j < D.roadN[i]; j++, at++) { e += D.roadXY[at]; n += D.roadXY[t + at]; p.push([e / 5, n / 5]) } const s = D.meta.names[D.roadName[i]]; if (!s || Math.abs(p[0][0]) > 6200) continue; const m = p[p.length >> 1]; if (!seen.has(s)) { const o = { s, k: 0, all: [m] }; seen.set(s, o); index.push(o) } else seen.get(s).all.push(m) }
    for (const o of index) { const c = o.all.reduce((a, b) => [a[0] + b[0] / o.all.length, a[1] + b[1] / o.all.length], [0, 0]); [o.e, o.n] = o.all.reduce((a, b) => (Math.hypot(b[0] - c[0], b[1] - c[1]) < Math.hypot(a[0] - c[0], a[1] - c[1]) ? b : a)); delete o.all }
    for (const [e, n, s] of D.meta.areas) index.push({ s, e, n, k: 1 })
    for (const [i, s] of solid.names) { const p = solid.ring(i)[0]; index.push({ s, e: p[0], n: p[1], k: 2, i }) }
    for (const o of index) o.f = fold(o.s)
    return index
  }
  function places_(box) {
    const q = el('input', 'find'), list = el('div'), hint = el('p', 'hint'); q.type = 'search'; q.id = 'find'; q.autocomplete = 'off'; q.placeholder = tr('Kërko rrugë, lagje ose ndërtesë', 'Find a street, quarter or building'); q.setAttribute('aria-label', q.placeholder)
    box.replaceChildren(q, list, hint)
    const row = (name, note, fn, on) => { const b = button(name, fn, 'row' + (on ? ' here' : '')); b.append(el('small', '', note)); return b }
    const draw = () => {
      const t = fold(q.value.trim())
      if (!t) { list.replaceChildren(...PLACES.map((p) => { const d = Math.hypot(p.x, p.z); return row(p.short[lang], p.id === 'dajti' ? '1 613 m' : p.id === 'square' ? '' : d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km', () => { if (small()) go(''); visit(p, 'list') }, p === here) })); hint.textContent = tr('Largësitë maten nga Sheshi Skënderbej.', 'Distances are measured from Skanderbeg Square.'); return }
      const words = t.split(/\s+/), hits = lookup().filter((o) => words.every((w) => o.f.includes(w))).sort((a, b) => b.f.startsWith(t) - a.f.startsWith(t) || a.s.length - b.s.length).slice(0, 12), mine = PLACES.filter((p) => words.every((w) => fold(p.n.join(' ')).includes(w)))
      list.replaceChildren(...mine.map((p) => row(p.n[lang], tr('vend', 'place'), () => { if (small()) go(''); visit(p, 'list') })), ...hits.map((o) => row(o.s, [tr('rrugë', 'street'), tr('lagje', 'quarter'), tr('ndërtesë', 'building')][o.k], () => { if (small()) go(''); closeInfo(); leave(); here = null; title(o.s, ''); cam.to({ e: o.e, n: o.n, d: [520, 1100, 230][o.k], p: [-42, -45, -30][o.k] }) })))
      hint.textContent = mine.length + hits.length ? '' : tr('Nuk u gjet. Provo vetëm një pjesë të emrit.', 'Not found. Try only a part of the name.')
    }
    q.oninput = draw; q.onkeydown = (e) => { if (e.key === 'Enter') list.firstChild?.click() }
    draw(); if (!small()) q.focus({ preventScroll: true })
  }

  /* ------------------------------------------------ sheets */
  function panel(name) { open = name; $('sheet').hidden = !name; body.classList.toggle('up1', !!name); press(); return $('sheetIn') }
  function sheet(name) { arc = null; const box = panel(name); body.classList.toggle('sunny', name === 'light'); $('path').toggleAttribute('hidden', name !== 'light'); box.scrollTop = 0; if (name) ({ places: places_, light: light_, about: about_, credits: credits_ })[name](box) }
  function go(name) {
    if (flight?.on) return
    closeCard(); setTool(''); if (name) closeInfo()
    if (open === 'change' && name !== 'change') { body.classList.remove('busy'); $('tools').hidden = true; if (task) endTask() }
    if (name === 'fly') return startFlight()
    if (name === 'change') { sheet(''); if (ride) { ride = null; cam.follow = null } open = 'change'; colours(); overlay(); body.classList.add('busy'); $('tools').hidden = false; tools(); press(); showResult(); if (cam.goal.d > 3200 || cam.goal.p > -32) cam.to({ p: Math.min(cam.goal.p, -46), d: clamp(cam.goal.d, 700, 2300) }, 1.4); return }
    sheet(name); colours(); overlay()
    if (name === 'light') { if (ride) free(); cam.stop(); if (cam.goal.p > -20 || cam.goal.p < -62 || cam.goal.d > 1700) cam.to({ p: clamp(cam.goal.p, -46, -30), d: Math.min(cam.goal.d, 1300) }, 1.4) }
    showResult()
  }
  function light_(box) {
    const [rise, set] = (sunNow = MT.sunTimes(day)), chips = (...l) => { const d = el('div', 'chips'); d.append(...l.map(([t, on, fn]) => { const b = button(t, fn); if (on !== undefined) b.setAttribute('aria-pressed', on); return b })); return d }
    const season = (d) => { const from = day ?? MT.today(); turnYear = { from, d: (d ?? MT.today()) - from, t: 0, to: d }; live = false; day = d; light_(box) }
    box.replaceChildren(
      chips([tr('Tani', 'Now'), live, () => { day = undefined; runTo(MT.clock(), true); light_(box) }], ...[[tr('Agim', 'Sunrise'), rise + 24], [tr('Mesditë', 'Midday'), Math.round((rise + set) / 2)], [tr('Perëndim', 'Sunset'), set - 24], [tr('Natë', 'Night'), Math.max(1245, set + 90)]].map(([l, m]) => [l, undefined, () => { runTo(m); light_(box) }])),
      chips([tr('Sot', 'Today'), day === undefined, () => season(undefined)], [tr('21 mars', '21 March'), day === 80, () => season(80)], [tr('21 qershor', '21 June'), day === 172, () => season(172)], [tr('21 dhjetor', '21 Dec'), day === 355, () => season(355)]),
      button(target?.play ? tr('Ndal', 'Stop') : tr('Luaj gjithë ditën', 'Play the whole day'), () => { live = false; target = target?.play ? null : { from: minutes, d: 1440, t: 0, s: 26, play: true }; light_(box) }, 'main'),
      el('p', 'hint', tr('Prek një ndërtesë për të parë sa orë diell ka.', 'Tap a building to see how many hours of sun it gets.')))
    const [clock, note] = $('clock').children
    arc = () => { clock.textContent = stamp(minutes); const [r, s] = sunNow, a = s - minutes, up = toy.sunUp, c = r - minutes, k = c > 0 ? c : c + 1440; note.textContent = a > 0 && minutes >= r ? (a < 90 ? tr('Dielli perëndon për ' + Math.round(a) + ' minuta', 'The sun sets in ' + Math.round(a) + ' minutes') : tr('Dielli ' + Math.round(up) + '° mbi horizont', 'The sun is ' + Math.round(up) + '° above the horizon')) : k < 90 ? tr('Dielli lind për ' + Math.round(k) + ' minuta', 'The sun rises in ' + Math.round(k) + ' minutes') : tr('Dielli lind për ' + Math.round(k / 60) + ' orë', 'The sun rises in ' + Math.round(k / 60) + ' hours') }
    if (!sunPath) sunPath = new MT.SunPath({ get minutes() { return minutes }, get day() { return day }, get sun() { return toy.sunUp } }, cam, $('path'), (m) => { target = null; if (live) { live = false; light_(box) } setTime(m) })
    sunPath.sun.setAttribute('aria-label', tr('Ora e ditës', 'Time of day'))
    arc()
  }
  const page_ = (box) => { const h = el('div', 'about'); box.replaceChildren(h); return { h, P: (...t) => { const p = el('p'); p.append(...t); h.append(p) }, H: (t) => h.append(el('h3', '', t)), L: (rows) => { const u = el('ul', 'src'); for (const [name, href, note] of rows) { const li = el('li'); li.append(href ? out(name, href) : el('b', '', name), el('span', '', note)); u.append(li) } h.append(u) } } }
  function about_(box) { credits_(box) }
  // Everything that need not stand on the map itself: sources, licences, and what is real
  function credits_(box) {
    const { h, P, H, L } = page_(box), t = el('h2', 'cTitle', tr('Burimet', 'Credits')); h.append(t)
    H(tr('E vërtetë', 'Real')); P(tr('Rrugët, format e ndërtesave, parqet, semaforët, vendkalimet dhe pemët e shënuara vijnë nga harta. Dielli qëndron aty ku është vërtet mbi Tiranë. Modeli “E vërtetë” është fotografi 3D nga Google Maps.', 'Streets, building outlines, parks, traffic lights, crossings and mapped trees come from the map. The sun stands where it really is over Tirana. The “Real” model is 3D photography from Google Maps.'))
    H(tr('E simuluar', 'Simulated')); P(tr('Makinat nuk janë trafik live. Rreth 50 000 udhëtime të orës së pikut llogariten nga shtëpitë drejt punës dhe dyqaneve, dhe shoferët mësojnë çdo ditë rrugën më të shpejtë. Autobusët ndjekin orarin e botuar, jo GPS.', 'The cars are not live traffic. About 50,000 rush-hour trips are worked out from homes to jobs and shops, and every day drivers learn the quickest way. Buses follow the published timetable, not GPS.'))
    H(tr('E vizatuar', 'Drawn')); P(tr('Në “Miniaturë” fasadat, dritaret, ballkonet, çatitë, makinat e parkuara dhe shumica e pemëve janë krijuar nga programi. Lartësitë që mungojnë në hartë janë vlerësime. Toka është e sheshtë dhe kodrat janë vizatim.', 'In “Miniature” the façades, windows, balconies, roofs, parked cars and most trees are made by the program. Heights missing from the map are estimates. The ground is flat and the hills are a drawing.'))
    H(tr('Ndryshimet e tua', 'Your changes')); P(tr('Rrugët e mbyllura, rrugët e reja dhe kullat mbi qytetin e vërtetë janë shenja të Metropolis. Modeli i Google nuk ndryshon dhe shenjat hiqen me “Kthe”.', 'Closed streets, new streets and towers on the real city are marks by Metropolis. Google’s model stays as it is, and “Undo” takes the marks away.'))
    H(tr('Të dhënat', 'Data')); L([['© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright', tr('Harta, 22 dhjetor 2026. Licenca ODbL.', 'Map, 22 December 2026. ODbL licence.')], [tr('Bashkia e Tiranës', 'Municipality of Tirana'), 'https://opendata.tirana.al', tr('Orari i autobusëve. CC BY-SA 4.0.', 'Bus timetable. CC BY-SA 4.0.')], ['Google Maps', 'https://cloud.google.com/maps-platform/terms', tr('Modeli 3D, vetëm në “E vërtetë”' + (pair ? ' dhe në krahasim' : '') + '. Ofruesit e pamjes në ekran shkruhen poshtë hartës.', '3D model, only in “Real”' + (pair ? ' and in the comparison' : '') + '. The providers of the picture on screen are named under the map.')], ['Cesium ion', 'https://cesium.com/legal/terms-of-service/', tr('Transmetimi i modelit 3D.', 'Streaming of the 3D model.')]])
    const g = el('p'); g.append(out(tr('Kushtet e Google Maps', 'Google Maps terms'), 'https://maps.google.com/help/terms_maps/'), ', ', out(tr('privatësia e Google', 'Google privacy'), 'https://policies.google.com/privacy'), '.'); h.append(g)
    H(tr('Programet', 'Software')); L([['CesiumJS 1.148.1', 'https://cesium.com/platform/cesiumjs/', 'Apache 2.0'], ['earcut', 'https://github.com/mapbox/earcut', 'ISC'], ['Mona Sans', 'https://github.com/github/mona-sans', 'SIL OFL 1.1']])
    H(tr('Fotot e vendeve', 'Photos of the places')); L(PLACES.map((p) => [p.img.by, page(p), p.short[lang] + '. ' + p.img.lic + ', Wikimedia Commons.']))
    H(tr('Komandat', 'Controls')); P(tr('Zvarrit për të lëvizur. Zvarrit me butonin e djathtë, ose mbaj Shift, për të rrotulluar e anuar. Në telefon: dy gishta për zmadhim, rrotullim dhe anim. Tastet: shigjetat, Q dhe E, + dhe −.', 'Drag to move. Right-drag, or hold Shift, to turn and tilt. On a phone: two fingers to zoom, turn and tilt. Keys: arrows, Q and E, + and −.'))
    if (store.get('ion')) h.append(button(tr('Hiq çelësin e Cesium nga ky shfletues', 'Remove the Cesium key from this browser'), () => { store.set('ion', null); say(tr('Çelësi u hoq.', 'The key was removed.')); go('') }, 'main'))
  }

  /* ------------------------------------------------ changing the city */
  const edit = { plan: { shut: [], wide: [], links: [], towers: [] }, past: [], now: null, days: [], id: 0, day: -1, hour: 0, any() { const p = this.plan; return !!(p.shut.length || p.wide.length || p.links.length || p.towers.length) }, roads() { const p = this.plan; return !!(p.shut.length || p.wide.length || p.links.length) } }
  const CAP = [1750, 1150, 850, 620, 380, 200], DAYS = 14
  const copy = () => JSON.parse(JSON.stringify(edit.plan))
  function change(fn, quiet) { edit.past.push(copy()); if (edit.past.length > 60) edit.past.shift(); fn(edit.plan); apply(quiet) }
  function undo() { const p = edit.past.pop(); if (!p) return; edit.plan = p; if (task && edit.past.length < task.floor) task.floor = edit.past.length; apply() }
  function reset() { if (task) return startTask(task.t); change((p) => { p.shut = []; p.wide = []; p.links = []; p.towers = [] }) ; closeCard() }
  const towersNow = () => { solid.towers = edit.plan.towers; toy.setTowers(edit.plan.towers); if (marks) { marks.what = { ...(marks.what || {}), towers: edit.plan.towers }; marks.boxes() } }
  let before = ''
  function apply() {
    const p = edit.plan, roads = JSON.stringify([p.shut, p.wide, p.links])
    towersNow()
    if (roads !== before) {
      before = roads
      toy.setLinks(p.links.map(([a, b]) => [...plan.spot(a), ...plan.spot(b)])); traffic.extra(p.links, plan.spot)
      buses.shut = p.shut.length ? buses.through(p.shut.map(plan.middle)) : new Set()
      edit.days = []; edit.day = 0; edit.hour = task ? 0 : traffic.hour(minutes).set
      MT.worker.postMessage({ kind: 'change', id: ++edit.id, hour: edit.hour, days: DAYS, pause: MT.calm ? 0 : 420, change: { shut: p.shut, wide: p.wide, links: p.links } })
    }
    colours(); showResult(); recount()
  }
  function onDay(m) {
    if (m.id !== edit.id) return
    edit.day = m.day
    if (m.day < 0) { edit.now = null; edit.days = [] }
    else { edit.now = { flow: m.flow, time: m.time, hours: m.hours }; edit.days.push(m.hours - traffic.base[m.hour].hours) }
    traffic.use(minutes, edit.now); colours(); showResult(); if (open === 'change' && m.day < 1 && !tool) tools()
  }
  // Colours of the streets: how full they are, or what changed
  function colours() {
    const s = toy.state, L = plan.L, now = edit.now || traffic.base[traffic.hour(minutes).set], base = traffic.base[edit.now ? edit.hour : traffic.hour(minutes).set], shut = new Set(edit.plan.shut), wide = new Set(edit.plan.wide), pick = new Set(chosen)
    for (let i = 0; i < L + 24; i++) {
      const j = i * 4, a = 2 * i, f = now.flow[a] + now.flow[a + 1]
      if (i >= L) { const on = i - L < edit.plan.links.length; s[j] = 0; s[j + 1] = 128; s[j + 2] = on ? 153 : 0; s[j + 3] = on ? 255 : 0; continue }
      const n1 = Math.max(1, D.linkL[i] & 15), n2 = D.linkL[i] >> 4, c = CAP[D.linkK[i]], w = wide.has(i) ? 1 : 0, full = Math.max(now.flow[a] / (c * (n1 + w)), n2 ? now.flow[a + 1] / (c * (n2 + w)) : 0), d = f - base.flow[a] - base.flow[a + 1]
      s[j] = clamp(full / 1.4, 0, 1) * 255; s[j + 1] = 128 + clamp(Math.abs(d) < 22 ? 0 : d / 480, -1, 1) * 127; s[j + 2] = shut.has(i) ? 255 : pick.has(i) ? 102 : w ? 204 : 0; s[j + 3] = clamp(f / 160, 0, 1) * 255
    }
    toy.flowMode = edit.now ? 1 : 0; toy.marked = shut.size || wide.size || edit.plan.links.length || pick.size; toy.showState()
    if (!marks || mode === 'toy') return
    // The same on the real city, as lines on Google's ground
    const w = { shut: [...shut], wide: [...wide], links: edit.plan.links, towers: edit.plan.towers, pick: chosen.filter((i) => !shut.has(i) && !wide.has(i)) }, on = open === 'change' || edit.roads()
    if (on && edit.now && edit.day % 3 !== 1) { const d = []; for (let i = 0; i < L; i++) { const q = now.flow[2 * i] + now.flow[2 * i + 1] - base.flow[2 * i] - base.flow[2 * i + 1]; if (Math.abs(q) > 45 && !shut.has(i)) d.push([i, q]) } d.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])); marks.near = { more: d.slice(0, 190).filter((q) => q[1] > 0).map((q) => q[0]), less: d.slice(0, 190).filter((q) => q[1] < 0).map((q) => q[0]) } }
    else if (!edit.now) marks.near = open !== 'change' ? null : (() => { const d = []; for (let i = 0; i < L; i++) { const f = now.flow[2 * i] + now.flow[2 * i + 1]; if (f > 260) d.push([i, f, s[i * 4] / 255 * 1.4]) } d.sort((a, b) => b[1] - a[1]); const t = d.slice(0, 380), g = (a, b) => t.filter((q) => q[2] >= a && q[2] < b).map((q) => q[0]); return { easy: g(0, 0.45), half: g(0.45, 0.8), full: g(0.8, 9) } })()
    marks.set({ ...w, ...(marks.near || {}) }); overlay()
  }
  // The note over the real city: what is drawn there, and the way to the miniature if the visitor wants it
  function overlay() {
    const on = marks && mode !== 'toy' && !flight?.on && (open === 'change' || edit.any()), box = $('over'); box.hidden = !on; body.classList.toggle('marked', !!on); if (!on) return
    const wide = edit.plan.wide.length || edit.plan.links.length, text = marks.flat ? tr('Kjo pajisje nuk i vizaton dot shenjat mbi rrugë. Kullat dhe numrat punojnë.', 'This device cannot draw marks on the streets. Towers and numbers work.') : wide ? tr('Shenja të simulimit. Korsitë dhe rrugët e reja nuk i shton dot modeli i Google.', 'Simulation marks. Google’s model cannot show the new lanes and streets themselves.') : tr('Shenja të simulimit mbi modelin e Google, që vetë nuk ndryshon.', 'Simulation marks on Google’s model, which itself does not change.')
    box.replaceChildren(el('p', '', text), button(marks.visible ? tr('Fshih shenjat', 'Hide marks') : tr('Shfaq shenjat', 'Show marks'), () => { marks.show(!marks.visible); overlay() }), ...(mode === 'real' ? [button(tr('Shihe në miniaturë', 'See it in miniature'), () => choose('toy'))] : []))
  }
  function showResult() {
    const on = open === 'change' && (edit.roads() || task) || (edit.roads() && !open && !here && !flight.on && !ride)
    $('result').hidden = !on; body.classList.toggle('busy', open === 'change' || on)
    if (!on) return
    const d = edit.days, v = d.length ? d[d.length - 1] : 0, big = $('rBig'), base = traffic.base[edit.hour]
    big.textContent = (v > 0.5 ? '+' : v < -0.5 ? '−' : '') + num(Math.abs(v)) + tr(' orë', ' hours'); big.className = v > 8 ? 'up' : v < -8 ? 'down' : ''
    const pc = Math.abs((v / base.hours) * 100), pct = pc.toFixed(1).replace('.', lang ? '.' : ',')
    $('rText').textContent = v > 8 ? tr('më shumë në trafik, çdo orë. Udhëtimet zgjasin ' + pct + '% më gjatë.', 'more in traffic, every hour. Trips take ' + pct + '% longer.') : v < -8 ? tr('më pak në trafik, çdo orë. Udhëtimet janë ' + pct + '% më të shkurtra.', 'less in traffic, every hour. Trips are ' + pct + '% shorter.') : edit.roads() ? tr('Qyteti pothuaj nuk e ndjen.', 'The city hardly feels it.') : tr('Asgjë e ndryshuar ende.', 'Nothing changed yet.')
    $('rDay').textContent = !edit.roads() ? '' : edit.day <= 0 ? tr('Dita e parë: shoferët kërkojnë rrugë tjetër.', 'First day: drivers look for another way.') : edit.day < DAYS ? tr('Dita ' + (edit.day + 1) + ': po mësojnë rrugët e reja.', 'Day ' + (edit.day + 1) + ': they are learning the new ways.') : tr('Pas dy javësh trafiku u qetësua.', 'After two weeks traffic has settled.')
    // The two weeks as a line, from the moment of the change
    const pts = [0, ...d], lo = Math.min(0, ...pts), hi = Math.max(1, ...pts), Y = (q) => (40 - ((q - lo) / (hi - lo || 1)) * 36).toFixed(1), X = (i) => ((i / (DAYS + 1)) * 118 + 1).toFixed(1)
    $('rLine').innerHTML = '<path d="M0 ' + Y(0) + 'H120" stroke="var(--line)" stroke-width="2"/><path d="M' + pts.map((q, i) => X(i) + ' ' + Y(q)).join('L') + '" stroke="' + (v > 8 ? 'var(--red)' : v < -8 ? 'var(--good)' : 'var(--soft)') + '" stroke-width="3"/>'
    // Which streets feel it most
    const sum = new Map(), B = base.flow
    if (edit.now) for (let i = 0; i < plan.L; i++) { const nm = D.linkName[i]; if (!nm || plan.len[i] < 25 || edit.plan.shut.includes(i)) continue; const q = edit.now.flow[2 * i] + edit.now.flow[2 * i + 1] - B[2 * i] - B[2 * i + 1], o = sum.get(nm); if (!o || Math.abs(q) > Math.abs(o.q)) sum.set(nm, { q, i, b: B[2 * i] + B[2 * i + 1] }) }
    const top = [...sum.values()].filter((o) => Math.abs(o.q) > 30).sort((a, b) => b.q - a.q), rows = [...top.slice(0, 3), ...top.slice(-1).filter((o) => o.q < 0)]
    $('rList').replaceChildren(...rows.map((o) => { const li = el('li'), b = button(plan.name(o.i), () => { const [e, n] = plan.middle(o.i); cam.to({ e, n, d: 620, p: -46 }) }); b.append(el('b', o.q > 0 ? 'up' : 'down', (o.q > 0 ? '+' : '−') + num(Math.abs(o.q)) + tr(' makina', ' cars'))); li.append(b); return li }))
    const acts = [[tr('Kthe', 'Undo'), undo]]
    acts.push([task ? tr('Nga fillimi', 'Restart') : tr('Pastro', 'Clear'), reset]); if (web && !task) acts.push([tr('Ndaj', 'Share'), share])
    $('rActs').replaceChildren(...acts.map(([l, f]) => { const b = button(l, f); if (f === undo) b.disabled = edit.past.length <= (task?.floor || 0); return b }))
    taskBox(v / base.hours * 100)
  }
  async function share() {
    const g = cam.goal, code = plan.write(edit.plan, { e: g.e, n: g.n, d: g.d, h: g.h, p: g.p, m: Math.round(minutes), day }), url = location.href.split('#')[0] + '#' + code
    try { history.replaceState(null, '', '#' + code) } catch {}
    if (MT.touchy && navigator.share) { try { await navigator.share({ title: 'Metropolis', text: tr('Shiko çfarë i bëra Tiranës', 'See what I did to Tirana'), url }); return } catch (e) { if (e?.name === 'AbortError') return } }
    try { await navigator.clipboard.writeText(url); say(tr('Lidhja u kopjua. Kush e hap, sheh Tiranën tënde.', 'Link copied. Whoever opens it sees your Tirana.')) } catch { say(url) }
  }

  /* ---- tools ---- */
  function tools() {
    const T = [['street', tr('Rrugët', 'Streets')], ['link', tr('Rrugë e re', 'New street')], ['tower', tr('Kullë', 'Tower')], ['tasks', tr('Sfida', 'Challenges')]]
    const now = tool || 'street'
    $('tools').replaceChildren(...T.filter((t) => !(task && (t[0] === 'tower' || t[0] === 'tasks'))).map(([k, l]) => { const b = button(l, () => (k === 'tasks' ? taskList() : (closeCard(), panel('change'), $('sheet').hidden = true, setTool(k === 'street' ? '' : k)))); b.setAttribute('aria-pressed', k === now); return b }), el('p', '', { street: edit.now ? tr('E kuqe: më shumë makina. E gjelbër: më pak.', 'Red: more cars. Green: fewer.') : tr('Prek një rrugë. E kuqe do të thotë plot.', 'Tap a street. Red means full.'), link: first === null ? tr('Prek kryqëzimin ku nis.', 'Tap the junction where it starts.') : tr('Tani prek ku mbaron.', 'Now tap where it ends.'), tower: tr('Prek vendin e kullës.', 'Tap where the tower goes.') }[now]))
  }
  function setTool(t) { tool = t; first = null; $('dots').replaceChildren(); body.classList.toggle('aim', !!t); cam && (cam.busy = !!t); if (open === 'change') tools(); if (t && small()) say({ link: tr('Prek kryqëzimin ku nis rruga.', 'Tap the junction where the street starts.'), tower: tr('Prek vendin e kullës.', 'Tap where the tower goes.') }[t]) }

  let chosen = []
  function closeCard() { if (!$('card').hidden) { $('card').hidden = true; body.classList.remove('carded') } if (chosen.length) { chosen = []; colours() } picked = null }
  function card(...parts) { const x = button('', closeCard, 'x'); x.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'; x.setAttribute('aria-label', tr('Mbyll', 'Close')); $('card').replaceChildren(x, ...parts); $('card').hidden = false; body.classList.add('carded'); if (small() && !$('sheet').hidden) sheet('') }
  const chips = (...l) => { const d = el('div', 'chips'); d.append(...l.filter(Boolean).map(([t, fn, on]) => { const b = button(t, fn); if (on) b.setAttribute('aria-pressed', true); return b })); return d }
  let picked = null
  function streetCard(i) {
    closeCard()
    const part = plan.stretch(i), all = plan.street(i), now = edit.now || traffic.base[traffic.hour(minutes).set], p = edit.plan, shut = p.shut.includes(i), wide = p.wide.includes(i), f = now.flow[2 * i] + now.flow[2 * i + 1], v = Math.max(...[0, 1].map((k) => (now.flow[2 * i + k] ? (plan.len[i] / now.time[2 * i + k]) * 3.6 : 0)))
    chosen = part; colours()
    const lines = [...buses.through(part.map(plan.middle))].map((r) => D.meta.routes[r][0])
    const act = (fn) => () => { const n = moves(); if (task && n >= task.t.moves) return say(tr('Nuk ke më ndryshime. Kthe një dhe provo ndryshe.', 'No changes left. Undo one and try something else.')); const was = open; change(fn); closeCard(); if (was !== 'change' && !edit.toured) { edit.toured = true; if (!small()) go('change') } }
    const less = (list, drop) => list.filter((q) => !drop.includes(q)), more = (list, add) => [...new Set([...list, ...add])], given = task ? task.given : []
    const locked = shut && given.includes(i), big = all.length > part.length
    card(el('h3', '', plan.name(i) || tr('Rrugë pa emër', 'Street without a name')),
      el('p', 'hint', shut ? (locked ? tr('E mbyllur nga sfida.', 'Closed by the challenge.') : tr('E mbyllur. Askush nuk kalon.', 'Closed. Nobody passes.')) : num(f) + tr(' makina në orë', ' cars an hour') + (v ? ', ' + Math.round(v) + ' km/h' : '')),
      ...(lines.length ? [el('p', 'hint', (shut ? tr('Linjat që duhet të devijojnë: ', 'Bus lines that need a detour: ') : tr('Kalojnë linjat ', 'Bus lines ')) + lines.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).join(', '))] : []),
      locked ? el('span') : shut ? chips([tr('Hape këtu', 'Open here'), act((q) => (q.shut = less(q.shut, part)))], big && [tr('Hape të gjithën', 'Open all of it'), act((q) => (q.shut = less(q.shut, less(all, given))))])
        : chips([tr('Mbylle këtu', 'Close here'), act((q) => { q.shut = more(q.shut, part); q.wide = less(q.wide, part) })], big && !task && [tr('Mbylle të gjithën', 'Close all of it'), act((q) => { q.shut = more(q.shut, all); q.wide = less(q.wide, all) })]),
      shut ? el('span') : chips(wide ? [tr('Ktheje si ishte', 'Back to normal'), act((q) => (q.wide = less(q.wide, part)))] : [tr('Shto nga një korsi', 'Add a lane each way'), act((q) => (q.wide = more(q.wide, part)))], big && !wide && !task && [tr('Në gjithë rrugën', 'Along all of it'), act((q) => (q.wide = more(q.wide, all)))]))
  }
  // How much sun a house gets. The best side counts, at the height of the chosen floor
  function sunRows(i, z) {
    const box = el('div', 'sun3')
    for (const [name, d] of [[tr('Dimër', 'Winter'), 355], [tr('Pranverë', 'Spring'), 80], [tr('Verë', 'Summer'), 172]]) {
      const r = solid.sun(i, z, d), any = new Set(r.sides.flatMap((s) => s.lit)), row = el('div'), bar = el('i'), a = 240, w = 1020
      bar.append(Object.assign(el('s'), { style: 'left:0;width:' + ((r.rise - a) / w) * 100 + '%' }), Object.assign(el('s'), { style: 'right:0;width:' + ((a + w - r.set) / w) * 100 + '%' }))
      for (const m of any) { const u = el('u'); u.style.cssText = 'left:' + ((m - a) / w) * 100 + '%;width:' + (r.by / w) * 104 + '%'; bar.append(u) }
      const h = (any.size * r.by) / 60; row.append(el('span', '', name), bar, el('b', '', h.toFixed(1).replace('.', lang ? '.' : ',') + ' h')); box.append(row)
    }
    return box
  }
  function houseCard(i) {
    closeCard(); picked = i
    const H = solid.height(i), floors = Math.max(1, Math.round(H / 3.05)), nm = solid.name(i); let f = Math.min(floors, 2)
    const out = el('div'), r = el('input'), lab = el('label', 'slide'), val = el('b')
    const draw = () => { val.textContent = f; out.replaceChildren(sunRows(i, (f - 1) * 3.05 + 1.6)) }
    r.type = 'range'; r.id = 'floor'; r.min = 1; r.max = floors; r.value = f; r.oninput = () => { f = +r.value; val.textContent = f; clearTimeout(r.t); r.t = setTimeout(draw, 60) }
    lab.append(el('span', '', tr('Kati', 'Floor')), val, r)
    card(el('h3', '', nm || (floors > 3 ? tr('Pallat', 'Block of flats') : tr('Shtëpi', 'House'))), el('p', 'hint', Math.round(H) + ' m, ' + tr(floors === 1 ? '1 kat' : floors + ' kate', floors === 1 ? '1 floor' : floors + ' floors') + '. ' + tr('Orët me diell mbi fasadë:', 'Hours of sun on its walls:')), ...(floors > 1 ? [lab] : []), out)
    draw()
  }
  function towerCard(k) {
    closeCard(); picked = 'tower' + k
    const t = edit.plan.towers[k]; if (!t) return
    const slide = (id, name, unit, min, max, v, fn) => { const l = el('label', 'slide'), b = el('b', '', v + unit), r = el('input'); r.type = 'range'; r.id = id; r.min = min; r.max = max; r.value = v; r.onpointerdown = () => edit.past.push(copy()); r.oninput = () => { b.textContent = r.value + unit; fn(+r.value); towersNow(); recount() }; l.append(el('span', '', name), b, r); return l }
    const note = el('p', 'hint'); note.id = 'loss'
    card(el('h3', '', tr('Kulla jote', 'Your tower')), slide('tH', tr('Lartësia', 'Height'), ' m', 12, 220, t.h, (v) => (t.h = v)), slide('tW', tr('Gjerësia', 'Width'), ' m', 12, 60, t.w, (v) => (t.w = t.d = v)), slide('tA', tr('Kthimi', 'Turn'), '°', 0, 90, Math.round(t.a / R), (v) => (t.a = v * R)), note,
      chips([tr('Hiqe', 'Remove'), () => { change((p) => p.towers.splice(k, 1)); closeCard() }], [tr('Gati', 'Done'), closeCard]))
    recount()
  }
  // Which houses lose an hour of sun or more in December because of the visitor's towers. Counted in small steps
  let count = 0
  function recount() {
    const me = ++count, note = $('loss'); if (!note) return
    const T = edit.plan.towers, k = +String(picked).slice(5), t = T[k]; if (!t) return
    note.textContent = tr('Po numëroj shtëpitë nën hije.', 'Counting the houses in its shade.')
    const day0 = 355, [rise, set] = MT.sunTimes(day0), sky = []; for (let m = rise + 20; m < set - 20; m += 20) { const s = MT.sunAt(m, day0); if (s.up > 4) sky.push(MT.sunVector(s)) }
    const near = [], far = Math.min(900, t.h * 5)
    for (let i = 0; i < solid.n; i++) { const b = i * 4, x = (solid.boxes[b] + solid.boxes[b + 1]) / 2, y = (solid.boxes[b + 2] + solid.boxes[b + 3]) / 2; if (y > t.n - 60 && Math.abs(x - t.e) < far && y - t.n < far) near.push([i, x, y]) }
    let at = 0, lose = 0
    const alone = Object.create(solid); alone.towers = [t]
    const work = () => {
      if (me !== count || !$('loss')) return
      const end = performance.now() + 9
      while (at < near.length && performance.now() < end) {
        const [i, x, y] = near[at++], z = Math.min(solid.height(i) * 0.5, 7); let lost = 0
        for (const v of sky) { const dx = t.e - x, dy = t.n - y, side = Math.abs(dx * v[1] - dy * v[0]) / Math.hypot(v[0], v[1]); if (side > t.w) continue; const o = [x + v[0] * 9, y + v[1] * 9, z], dist = Math.hypot(dx, dy) / Math.hypot(v[0], v[1]); if (dx * v[0] + dy * v[1] < 0 || z + v[2] * dist > t.h) continue; solid.towers = T.filter((q) => q !== t); const old = solid.cast(o, v, 1500, true, i); solid.towers = T; if (!old) lost += 20 }
        if (lost >= 60) lose++
      }
      if (at < near.length) return setTimeout(work, 0)
      note.textContent = lose ? tr('Në dhjetor, ' + num(lose) + (lose === 1 ? ' ndërtesë humbet' : ' ndërtesa humbin') + ' të paktën një orë diell.', 'In December, ' + num(lose) + (lose === 1 ? ' building loses' : ' buildings lose') + ' at least an hour of sun.') : tr('Asnjë ndërtesë nuk humbet një orë diell.', 'No building loses an hour of sun.')
    }
    setTimeout(work, 120)
  }

  /* ---- three tasks for a mayor ---- */
  let task = null
  const TASK = { centre: [['Qendra pa makina', 'A centre without cars'], ['Sheshi dhe bulevardi mbyllen. Mbaje qytetin në lëvizje me 4 ndryshime.', 'The square and the boulevard are closed. Keep the city moving with 4 changes.']], three: [['Tre ndryshime', 'Three changes'], ['Ke vetëm 3 ndryshime. Hiq sa më shumë orë nga trafiku.', 'You have only 3 changes. Take as many hours out of traffic as you can.']], durres: [['Rruga e Durrësit u mbyll', 'Durrës Street is closed'], ['Kanali po riparohet. Me 3 ndryshime ktheje trafikun si ishte.', 'The sewer is being repaired. Bring traffic back to normal with 3 changes.']] }
  const moves = () => (task ? edit.past.length - task.floor : 0)
  const starBox = (n) => { const s = el('div', 'stars'); s.innerHTML = [1, 2, 3].map((i) => '<svg class="' + (i <= n ? 'on' : '') + '" viewBox="0 0 24 24"><path d="m12 3 2.800 5.800 6.200.9-4.500 4.400 1.100 6.300L12 17.400l-5.600 3 1.100-6.300L3 9.700l6.200-.9Z"/></svg>').join(''); s.setAttribute('role', 'img'); s.setAttribute('aria-label', n + '/3'); return s }
  const starsFor = (t, pc) => t.stars.filter((v) => pc <= v).length
  function taskList() {
    setTool(''); const box = panel('change'); $('sheet').hidden = false
    const wrap = el('div', 'about'); wrap.append(el('h3', '', tr('Je kryebashkiaku', 'You are the mayor')), el('p', '', tr('Ora 8:12 e mëngjesit, kur Tirana është më plot.', '8:12 in the morning, when Tirana is at its fullest.')))
    for (const t of plan.tasks) { const b = button('', () => startTask(t), 'row'); b.style.alignItems = 'center'; const d = el('span', '', TASK[t.id][0][lang]); b.append(d, Object.assign(starBox(+store.get('task.' + t.id) || 0), { style: 'margin-left:auto' })); wrap.append(b) }
    box.replaceChildren(wrap)
  }
  function startTask(t) {
    closeCard(); sheet(''); open = 'change'; press(); edit.plan = { shut: t.shut(), wide: [], links: [], towers: [] }; edit.past = []; task = { t, floor: 0, given: t.shut() }; before = ''
    live = false; day = undefined; runTo(492); setTool(''); apply(); cam.to(t.at, 2.4); say(TASK[t.id][1][lang])
  }
  function endTask() { task = null; edit.plan = { shut: [], wide: [], links: [], towers: [] }; edit.past = []; apply(); if (open === 'change') tools() }
  function taskBox(pc) {
    const box = $('rTask'); if (!task) return box.replaceChildren()
    const { t } = task, left = t.moves - moves(), n = starsFor(t, pc), done = edit.day >= DAYS && moves() > 0, nxt = t.stars.find((v) => pc > v), base = traffic.base[0].hours
    if (done && n > (+store.get('task.' + t.id) || 0)) { store.set('task.' + t.id, n); say([tr('Një yll!', 'One star!'), tr('Dy yje!', 'Two stars!'), tr('Tre yje! Tirana të do kryebashkiak.', 'Three stars! Tirana wants you as mayor.')][n - 1], true) }
    const goal = nxt === undefined ? tr('Më mirë se kaq s’bëhet.', 'It does not get better than this.') : tr('Ylli tjetër: ', 'Next star: ') + (nxt > 0 ? tr('nën +', 'below +') + num(nxt * base / 100) : tr('nën −', 'below −') + num(-nxt * base / 100)) + tr(' orë.', ' hours.')
    const row = el('div'); row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px'; row.append(el('b', '', TASK[t.id][0][lang]), starBox(moves() ? n : 0))
    box.replaceChildren(row, el('p', '', (left > 0 ? tr('Të mbeten ' + left + (left === 1 ? ' ndryshim. ' : ' ndryshime. '), left + (left === 1 ? ' change left. ' : ' changes left. ')) : tr('Ndryshimet mbaruan. ', 'No changes left. ')) + goal), chips([tr('Mbaro sfidën', 'End the challenge'), () => { endTask(); closeCard() }]))
  }

  /* ------------------------------------------------ taps */
  function vehicleAt(x, y) { let best = 24, hit = null; for (const [k, l] of [['bus', buses.shown || []], ['car', traffic.shown || []]]) for (const v of l) { const s = toy.see(v[0], v[1], v[2] + 1); if (!s || s[2] > 1500) continue; const d = Math.hypot(s[0] - x, s[1] - y) - (k === 'bus' ? 6 : 0); if (d < best) { best = d; hit = { kind: k, v: v[8] } } } return hit }
  function board(hit) {
    closeInfo(); leave(); here = null; ride = hit; if (hit.kind === 'car') hit.v.held = true
    const r = hit.kind === 'bus' ? D.meta.routes[D.tripR[hit.v]] : null
    const where = () => { const v = (hit.kind === 'bus' ? buses.shown : traffic.shown).find((o) => o[8] === hit.v); return v && { e: v[0], n: v[1], u: v[2] + 2, a: v[3] } }
    title(r ? tr('Linja ', 'Line ') + r[0] : tr('Në trafik', 'In traffic'), r ? r[1] : tr('Po ndjek një makinë të simulimit.', 'Following a car of the simulation.'), [[r ? tr('Zbrit', 'Get off') : tr('Mjaft', 'Stop'), () => { cam.set({ ...cam.now, u: 0 }); free() }]])
    cam.stop(); cam.follow = { d: r ? 95 : 62, p: -18, where }; cam.onLost = free
  }
  // The hand-made model of a landmark opens the page of that place
  function landmark(i) { const p = solid.ring(i), e = p.reduce((a, v) => a + v[0], 0) / p.length, n = p.reduce((a, v) => a + v[1], 0) / p.length; let best = null, d = 95; for (const q of PLACES) { if (q.id === 'dajti' || q.id === 'square' || q.id === 'blloku' || q.id === 'lake') continue; const [x, y] = toLocal(q.x, q.z), v = Math.hypot(x - e, y - n); if (v < d) { d = v; best = q } } return best }
  function tap(x, y) {
    if (!ready) return
    let g = cam.ground(x, y); const unit = cam.unit()
    if (tool === 'link' && real && (mode === 'real' || (mode === 'both' && x > cut * innerWidth))) g = real.pick(x, y) || g
    if (tool === 'link' && g) {
      const n = plan.node(g[0], g[1], Math.max(26, unit * 34)); if (n < 0) return say(tr('Prek më afër një kryqëzimi.', 'Tap closer to a junction.'))
      if (first === null) { first = n; const d = el('div', 'dot'); $('dots').replaceChildren(d); tools(); return }
      const a = plan.spot(first), b = plan.spot(n), l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (n === first || l < 30) return say(tr('Zgjidh një kryqëzim tjetër.', 'Choose another junction.')); if (l > 2500) return say(tr('Shumë e gjatë. Deri në 2,5 km.', 'Too long. Up to 2.5 km.'))
      if (task && moves() >= task.t.moves) return say(tr('Nuk ke më ndryshime.', 'No changes left.')); const f = first; setTool(''); change((p) => p.links.push([f, n])); return
    }
    const ray = toy.ray(x, y), hit = solid.cast(toy.eye, ray, 9000)
    const spot = real && (mode === 'real' || (mode === 'both' && x > cut * innerWidth)) ? real.pick(x, y) : null; if (spot) g = spot
    if (tool === 'tower' && g) { const p = spot || (hit ? toy.eye.map((v, i) => v + ray[i] * hit.t) : g); if (edit.plan.towers.length >= 40) return; const near = plan.nearest(p[0], p[1], 90), w = near >= 0 ? plan.way(near) : [1, 0], a = Math.atan2(w[1], w[0]); setTool(''); change((q) => q.towers.push({ e: Math.round(p[0]), n: Math.round(p[1]), w: 26, d: 26, h: 90, a: ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2) })); towerCard(edit.plan.towers.length - 1); return }
    if (open !== 'change' && !task) { const v = vehicleAt(x, y); if (v) return board(v) }
    if (ride) return
    if (hit && String(hit.i).startsWith('tower')) return towerCard(+hit.i.slice(5))
    const s = g ? plan.nearest(g[0], g[1], clamp(unit * (MT.touchy ? 20 : 13), 7, 60)) : -1, walls = spot ? (() => { ground.begin(cam.now.d); const h = s >= 0 ? ground.node(D.linkA[s]) : undefined; return spot[2] - (h ?? real.base) > 7 })() : hit && g && hit.t < Math.hypot(...toy.eye.map((v, i) => v - [g[0], g[1], 0][i])) - 6
    if (s >= 0 && (!walls || unit > 1.6 || (open === 'change' && unit > 0.9))) return streetCard(s)
    if (hit) { const own = hit.i < 0 && landmark(hit.i); return own ? visit(own) : houseCard(hit.i) }
    if (!$('info').hidden && small()) return closeInfo()
    if (!$('card').hidden) return closeCard()
    if (small() && open && open !== 'change') sheet('')
  }

  /* ------------------------------------------------ flight */
  function startFlight() {
    if (flight.on) return
    // The comparison has two cities and the plane needs one. The visitor says which
    if (mode === 'both') { const box = panel('which'), w = el('div', 'about'); w.append(el('h3', '', tr('Mbi cilën Tiranë?', 'Over which Tirana?')), el('p', '', tr('Krahasimi mbyllet gjatë fluturimit.', 'The comparison closes during the flight.'))); const c = chips([tr('Miniaturë', 'Miniature'), () => { sheet(''); choose('toy'); startFlight() }], [tr('E vërtetë', 'Real'), () => { sheet(''); choose('real'); startFlight() }]); w.append(c); box.replaceChildren(w); return }
    if (open === 'change') { if (task) endTask(); $('tools').hidden = true }
    closeInfo(); leave(); sheet(''); body.classList.remove('busy'); here = null; cam.stop()
    flight.real = mode === 'real' ? (e, n) => { const g = real.height(e, n); return g === undefined ? undefined : g - real.base } : null
    keys.clear(); flight.start(); body.classList.add('flying'); $('hud').hidden = false; $('stick').hidden = !MT.touchy; overlay(); hudWords(); help(true); $('hand').focus({ preventScroll: true })
  }
  function endFlight() { flight.stop(); keys.clear(); clearTimeout(help.t); body.classList.remove('flying'); $('hud').hidden = $('stick').hidden = $('help').hidden = true; title('Tirana', ''); showResult(); overlay() }
  function help(on) {
    clearTimeout(help.t); const box = $('help'); box.hidden = !on; $('hHelp').setAttribute('aria-pressed', !!on); if (!on) return
    const rows = MT.touchy ? [[tr('Rrethi majtas', 'Left circle'), tr('kthehu, ngjitu, ulu', 'turn, climb, descend')], [tr('Zvarrit pamjen', 'Drag the view'), tr('shiko përreth', 'look around')], ['− +', tr('shpejtësia', 'speed')]] : [['A D  ← →', tr('kthehu', 'turn')], ['W S  ↑ ↓', tr('ngjitu, ulu', 'climb, descend')], [tr('Zvarrit miun', 'Drag the mouse'), tr('shiko përreth', 'look around')], [tr('Rrotëza, + −', 'Wheel, + −'), tr('shpejtësia', 'speed')], ['Shift', tr('më shpejt për pak', 'faster for a moment')], [tr('Hapësira', 'Space'), tr('ndalo pak', 'pause')], ['R', tr('nga fillimi', 'start again')], ['Esc', tr('dil', 'leave')]]
    const dl = el('dl'); for (const [k, v] of rows) dl.append(el('dt', '', k), el('dd', '', v)); const x = button('', () => help(false), 'x'); x.innerHTML = icon('M6 6l12 12M18 6 6 18'); x.setAttribute('aria-label', tr('Mbyll', 'Close')); box.replaceChildren(x, dl); help.t = setTimeout(() => help(false), 14000)
  }
  function hudWords() {
    const set = (id, d, label, on) => { const b = $(id); b.innerHTML = d; b.title = label; b.setAttribute('aria-label', label); if (on !== undefined) b.setAttribute('aria-pressed', on) }
    set('hSlow', icon('M5 12h14'), tr('Më ngadalë', 'Slower')); set('hFast', icon('M12 5v14M5 12h14'), tr('Më shpejt', 'Faster')); set('hPause', icon(flight?.paused ? 'M8 5l11 7-11 7Z' : 'M8 5v14M16 5v14'), flight?.paused ? tr('Vazhdo', 'Continue') : tr('Ndalo pak', 'Pause'), !!flight?.paused)
    set('hReset', icon('M4 5v5h5M4.600 10a8 8 0 1 1-.6 4'), tr('Nga fillimi', 'Start again')); set('hHelp', '<b>?</b>', tr('Komandat', 'Controls'), !$('help').hidden); set('hCourse', '<span>' + tr('Unazat', 'Rings') + '</span>', tr('Unazat', 'Rings'), !!flight?.course); $('hExit').textContent = tr('Dil', 'Leave')
  }
  $('hExit').onclick = endFlight; $('hPause').onclick = () => { flight.pause(); hudWords() }; $('hReset').onclick = () => { flight.reset(); hudWords() }; $('hHelp').onclick = () => { help($('help').hidden); hudWords() }; $('hCourse').onclick = () => { flight.toggle(); help(false); hudWords(); if (flight.course) say(tr('Dymbëdhjetë unaza mbi qytet. Koha nis tek e para.', 'Twelve rings over the city. The clock starts at the first.')) }
  for (const [id, k] of [['hSlow', -1], ['hFast', 1]]) { const b = $(id); b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); flight.speed(k * 6); b.t = setInterval(() => flight.speed(k * 3), 110) }; b.onlostpointercapture = () => clearInterval(b.t); b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); flight.speed(k * 6) } } }
  const stickTo = (e) => { const r = $('stick').getBoundingClientRect(), v = [e.clientX - r.left - 66, e.clientY - r.top - 66], l = Math.hypot(...v), k = l > 46 ? 46 / l : 1; flight.stick = [(v[0] * k) / 46, (v[1] * k) / 46]; $('stick').firstChild.style.transform = 'translate(' + v[0] * k + 'px,' + v[1] * k + 'px)' }
  $('stick').onpointerdown = (e) => { $('stick').setPointerCapture(e.pointerId); stickTo(e) }; $('stick').onpointermove = (e) => { if ($('stick').hasPointerCapture(e.pointerId)) stickTo(e) }
  $('stick').onlostpointercapture = () => { flight.stick = [0, 0]; $('stick').firstChild.style.transform = '' }

  /* ------------------------------------------------ keys and buttons */
  addEventListener('keydown', (e) => {
    if (!ready || e.ctrlKey && e.key !== 'z' || e.metaKey && e.key !== 'z' || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return
    if (flight.on) { if (e.code === 'Escape') return endFlight(); if (e.target.closest?.('#hud,#help') && /Enter|Space/.test(e.code)) return; if (e.code === 'Space' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) { flight.pause(); hudWords() } return } if (e.code === 'KeyR') { flight.reset(); hudWords(); return } if (/Arrow|Key[WASDQE]|Shift|Equal|Minus|Numpad(Add|Subtract)/.test(e.code)) { e.preventDefault(); keys.add(e.code) } return }
    if (e.key === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); return undo() }
    if (e.key === 'Escape') return tool ? setTool('') : !$('card').hidden ? closeCard() : !$('info').hidden ? closeInfo() : open ? go('') : free()
    if (/Arrow|Key[QE]/.test(e.code)) { e.preventDefault(); keys.add(e.code); cam.touch() }
    if (e.key === '+' || e.key === '=') { cam.touch(); cam.zoom(0.7) } if (e.key === '-') { cam.touch(); cam.zoom(1.4) }
  })
  addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear())
  document.querySelectorAll('#dock button').forEach((b) => (b.onclick = () => { const g = b.dataset.go; go(open === g ? '' : g) }))
  document.querySelectorAll('#mode button').forEach((b) => (b.onclick = () => { if (flight?.on) endFlight(); choose(b.dataset.mode) }))
  $('mark').onclick = () => { if (flight?.on) endFlight(); go(''); visit(PLACES[0]) }
  $('north').onclick = () => { cam.touch(); cam.to({ h: 0 }, 1) }
  $('tilt').onclick = () => { const flat = cam.goal.p < -70; if (cam.follow) free(); cam.to({ p: flat ? -34 : -88.5 }, 1.5) }
  $('plus').onclick = () => { cam.touch(); cam.zoom(0.62) }; $('minus').onclick = () => { cam.touch(); cam.zoom(1.6) }
  $('own').onclick = () => go(open === 'credits' ? '' : 'credits')
  $('lang').onclick = () => { lang = 1 - lang; store.set('lang', lang ? 'en' : 'sq'); words(); closeCard(); if (here) info(here); else if (!ride) welcome(); hudWords(); if (!$('help').hidden) help(true); overlay(); if (open === 'change') { $('sheet').hidden = true; tools() } else if (open === 'key') go(''); else if (open) sheet(open); showResult(); setTime(minutes) }
  function words() {
    document.documentElement.lang = lang ? 'en' : 'sq'
    const w = { places: tr('Vendet', 'Places'), light: tr('Drita', 'Light'), change: tr('Ndrysho', 'Change'), fly: tr('Fluturo', 'Fly') }, m = { toy: tr('Miniaturë', 'Miniature'), real: tr('E vërtetë', 'Real') }
    document.querySelectorAll('#dock button').forEach((b) => (b.lastElementChild.textContent = w[b.dataset.go]))
    document.querySelectorAll('#mode button').forEach((b) => { if (m[b.dataset.mode]) b.textContent = m[b.dataset.mode]; else b.title = b.ariaLabel = tr('Krahaso të dyja', 'Compare both') })
    $('mode').setAttribute('aria-label', tr('Cila Tiranë', 'Which Tirana')); $('lang').textContent = lang ? 'SQ' : 'EN'; $('lang').setAttribute('aria-label', tr('Switch to English', 'Kalo në shqip'))
    for (const [id, t] of [['north', tr('Kthe nga veriu', 'Face north')], ['tilt', tr('Nga lart ose 3D', 'From above or 3D')], ['plus', tr('Afro', 'Zoom in')], ['minus', tr('Largo', 'Zoom out')]]) { $(id).title = t; $(id).setAttribute('aria-label', t) }
    $('hand').setAttribute('aria-label', tr('Tirana në 3D', 'Tirana in 3D')); $('own').textContent = tr('Burimet', 'Credits'); $('own').setAttribute('aria-label', tr('Burimet dhe licencat', 'Credits and licences')); $('sim').textContent = small() ? tr('Trafik i simuluar', 'Simulated traffic') : tr('Trafik i simuluar, jo live', 'Simulated traffic, not live'); $('logos').setAttribute('aria-label', tr('Burimet e qytetit të vërtetë: Google Maps dhe Cesium ion', 'Sources of the real city: Google Maps and Cesium ion'))
    tags()
  }

  /* ------------------------------------------------ every picture */
  // A phone draws at most 30 pictures a second, and 8 when nobody touches it and nothing glides. That keeps it cool
  let awake = 0
  if (MT.small) for (const k of ['pointerdown', 'pointermove', 'keydown']) addEventListener(k, () => (awake = performance.now()), { passive: true })
  function frame(at) {
    requestAnimationFrame(frame)
    if (MT.small) { const moving = at - awake < 2500 || cam.move || cam.follow || flight.on || target || turnYear || wipe; toy.busy = moving; if (at - last < (moving ? 31 : 120)) return }
    if (document.hidden) { last = at; return }
    const raw = (at - last) / 1000 || 0.016, dt = Math.min(0.06, raw); last = at; frames++
    draw(dt)
    if (MT.hold || frames < 70) return
    pace(raw)
  }
  // On a slower device the picture gets a little coarser instead of jerky, and sharp again when there is time to spare. Loading does
  // not count: it ends by itself
  const gear = { bad: 0, good: 0, wait: 7 }
  function pace(raw) {
    const isReal = showsReal() && !warm, t = isReal ? real : toy, most = isReal ? real.most : 4
    if (raw > 0.6 || frames < calmUntil || (isReal && real.waiting > 3)) { gear.good = 0; return }
    if (MT.small && !cam.move && !flight.on && performance.now() - awake > 2000) return; const slow = MT.small ? 0.05 : 0.031
    gear.bad = raw > slow ? gear.bad + raw : Math.max(0, gear.bad - raw * 0.6); gear.good = raw < (MT.small ? 0.036 : 0.0195) ? gear.good + raw : Math.max(0, gear.good - raw * 3)
    const to = gear.bad > 1.4 && t.ease < most ? t.ease + 1 : gear.good > gear.wait && t.ease > 0 ? t.ease - 1 : t.ease
    if (to === t.ease) return
    if (to > t.ease) gear.wait = Math.min(90, gear.wait * 1.8)
    t.ease = to; gear.bad = gear.good = 0; calmUntil = frames + 60; if (isReal) { real.fit(); setTime(minutes) } else { toy.resize(); toy.stale = true; store.set('ease21', toy.ease) }
  }
  // One quiet line while the real city sharpens, and a clear one when pieces are missing
  function loading() {
    const box = $('load'), on = mode !== 'toy' && real && !warm, n = on ? real.waiting : 0, lost = on && real.failed > 5, state = lost ? 'lost' : n > 5 ? 'wait' : ''
    if (state) loading.since ??= performance.now(); else loading.since = undefined
    const show = lost || (state && performance.now() - loading.since > 700); box.hidden = !show; if (!show || box.dataset.s === state + lang) return
    box.dataset.s = state + lang; box.className = state; box.replaceChildren(el('i'), el('span', '', lost ? tr('Disa pjesë nuk erdhën.', 'Some pieces did not arrive.') : tr('Pamja po mprehet', 'Sharpening the view')), ...(lost ? [button(tr('Provo përsëri', 'Try again'), () => real.again().catch((e) => console.error(e)))] : []))
  }
  function draw(dt) {
    if (target) { target.t = Math.min(1, target.t + dt / target.s); const k = target.play ? target.t : target.t * target.t * (3 - 2 * target.t), { from, d, play } = target; toy.dragging = true; if (target.t === 1) { target = null; toy.dragging = false; if (play && open === 'light') sheet('light') } setTime(from + d * k) }
    else { toy.dragging = !!sunPath?.sun.onpointermove; if (live && frames % 200 === 0) setTime(MT.clock()) }
    if (turnYear) { const y = turnYear; y.t = Math.min(1, y.t + dt / 1.1); day = y.from + y.d * y.t * y.t * (3 - 2 * y.t); if (y.t === 1) { day = y.to; turnYear = null } sunNow = MT.sunTimes(day); toy.stale = true; setTime(minutes) }
    if (wipe) { wipe.t = Math.min(1, wipe.t + dt / (MT.calm ? 0.01 : 0.9)); const k = wipe.t * wipe.t * (3 - 2 * wipe.t); cut = mix(wipe.from, wipe.to, k); if (wipe.t === 1) { wipe = null; if (mode !== 'both') $('split').hidden = true } }
    if (flight.on) { flight.update(dt); if (frames % 4 === 0) hud() }
    else {
      const fov = MT.small ? 52 : 46; if (Math.abs(toy.fov - fov) > 0.01) toy.fov += (fov - toy.fov) * (1 - Math.exp(-dt * 2.2))
      const k = (c) => +keys.has(c), g = cam.goal
      if (keys.size) { const v = g.d * dt * 0.9, a = g.h * R, x = k('ArrowRight') - k('ArrowLeft'), y = k('ArrowUp') - k('ArrowDown'); g.e += (Math.cos(a) * x + Math.sin(a) * y) * v; g.n += (-Math.sin(a) * x + Math.cos(a) * y) * v; g.h += (k('KeyE') - k('KeyQ')) * dt * 70; cam.bound() }
      cam.update(dt)
    }
    // What moves
    const n = cam.now, fast = target?.play, seen = n.d < 4200 && !fast, size = clamp(0.55 + n.d / 1050, 1, 2.4)
    traffic.on = seen; traffic.update(dt, n, MT.small ? 170 : 820, size)
    const cars = traffic.list(size, dt), bus = seen ? buses.list(live ? MT.clock() : minutes, Math.min(size, 2)) : []
    if (!seen) buses.shown = []
    const toyOn = showsToy(), realOn = showsReal()
    if (toyOn) { toy.put('car', cars); toy.put('bus', bus) }
    const want = open === 'change' ? 1 : 0; toy.flowShow += (want - toy.flowShow) * (1 - Math.exp(-dt * 6))
    if (toyOn) toy.render(dt, false); else if (flight.on) toy.render(dt, true)
    const c = $('city').style, vis = toyOn || flight.on ? 'visible' : 'hidden'; if (c.visibility !== vis) c.visibility = vis
    const clip = toyOn && cut < 0.999 ? 'inset(0 ' + ((1 - cut) * 100).toFixed(2) + '% 0 0)' : 'none'; if (c.clipPath !== clip) c.clipPath = clip
    if (!$('split').hidden) $('split').style.left = cut * innerWidth + 'px'
    if (realOn) drawReal(dt, cars, bus)
    if (frames % 12 === 0) { loading(); const c = cars.length > 0; if ($('sim').hidden === c) $('sim').hidden = !c }
    if (frames % 6 === 0) { $('needle').setAttribute('transform', 'rotate(' + (-n.h).toFixed(1) + ')'); $('tilt').textContent = cam.goal.p < -70 ? '3D' : '2D' }
    if (!flight.on && frames % 2 === 0) placeNames()
    if (first !== null && $('dots').firstChild) { const [e, m] = plan.spot(first), s = toy.see(e, m, 0); $('dots').firstChild.style.transform = s ? 'translate(' + s[0] + 'px,' + s[1] + 'px)' : 'translate(-99px,-99px)' }
    if (open === 'light' && sunPath) sunPath.draw(...sunNow)
  }
  function drawReal(dt, cars, bus) {
    const v = flight.on ? flight.view : cam.now
    real.look(cam.eye, v.h, v.p, v.roll || 0, toy.fov)
    real.follow(dt, cam.now, !!cam.move || !!cam.follow || $('hand').classList.contains('held'), flight.on)
    if (frames % 20 === 0) real.reach(cam.now.d);
    ground.begin(cam.now.d)
    const near = (o) => Math.hypot(o[0] - cam.now.e, o[1] - cam.now.n) < cam.now.d * 1.6 + 400, a = [], b = []
    for (const o of cars) { if (!near(o)) continue; const c = o[8], h = ground.car(traffic.ways[c.m], c.s, o[0], o[1]); if (h === undefined) continue; const q = o.slice(); c.z = c.z === undefined || Math.abs(c.z - h) > 6 ? h : c.z + (h - c.z) * 0.12; q[2] = c.z + 0.08; a.push(q) }
    const mem = (real.mem ||= new Map()); for (const o of bus) { if (!near(o)) continue; const h = ground.cell(o[0], o[1]); if (h === undefined) continue; const z = mem.has(o[8]) ? mem.get(o[8]) + (h - mem.get(o[8])) * 0.12 : h; mem.set(o[8], z); const q = o.slice(); q[2] = z; q[5] = Math.min(o[5], 1.6); b.push(q) }
    fleet.put('car', a); fleet.put('bus', b)
    try { real.viewer.resize(); real.viewer.render(); drawReal.bad = 0 } catch (e) { console.error(e); if ((drawReal.bad = (drawReal.bad || 0) + 1) === 8 && mode !== 'toy') { say(tr('Qyteti i vërtetë u ndal nga një gabim grafik. U kthye miniatura.', 'The real city stopped after a graphics error. The miniature is back.')); choose('toy') } }
  }
  function hud() {
    const s = flight.s, g = flight.course && flight.guide(); $('hSpeed').textContent = Math.round((flight.paused ? 0 : s.v) * 3.6); $('hUp').textContent = Math.round(flight.high || 0); $('hRing').hidden = !g; if (!g) return
    $('hArrow').setAttribute('transform', 'rotate(' + ((g.turn / R) | 0) + ')'); $('hRing').lastElementChild.textContent = flight.running ? flight.next + '/12, ' + flight.clock.toFixed(1) + ' s' : num(g.d) + ' m'
  }

  /* ------------------------------------------------ opening */
  function fail(text) { clearInterval(MT.count); $('iText').textContent = text }
  function stopped(text) { const v = el('div', 'halt'), b = button(tr('Hape më lehtë', 'Open a lighter version'), () => { store.set('light', 1); try { sessionStorage.removeItem('mt2.start') } catch {} location.reload() }); v.append(el('h2', '', 'Tirana'), el('p', '', text), b); body.append(v) }
  async function begin() {
    words()
    if (MT.failed > 2) return stopped(tr('Ky telefon e mbylli faqen disa herë, sepse qyteti kërkon më shumë memorie se sa ka lirë. Mbyll aplikacionet e tjera dhe provo përsëri, ose hape në kompjuter.', 'This phone closed the page several times, because the city needs more memory than it has free. Close other apps and try again, or open it on a computer.'))
    const total = window.STREETS?.km || 0, tell = () => { $('iText').textContent = MT.small ? tr('Po hapet Tirana…', 'Opening Tirana…') : tr(num(MT.cover?.km || 0) + ' nga ' + num(total) + ' km rrugë', num(MT.cover?.km || 0) + ' of ' + num(total) + ' km of streets') }
    tell(); MT.count = setInterval(tell, 60)
    try { toy = MT.toy = new MT.Toy($('city')) } catch { return fail(tr('Ky shfletues nuk e hap dot grafikën 3D. Provo Chrome, Edge ose Safari të përditësuar.', 'This browser cannot open 3D graphics. Try an up-to-date Chrome, Edge or Safari.')) }
    // Never reload by itself: on a phone that would go round in circles
    toy.onLost = () => { if (ready) stopped(tr('Grafika u ndal nga telefoni ose shfletuesi.', 'The phone or browser stopped the graphics.')); else fail(tr('Grafika u ndal gjatë hapjes.', 'The graphics stopped while opening.')) }
    cam = MT.cam = new MT.Camera(toy, $('hand'))
    const got = {}, need = (k) => new Promise((ok) => (got[k] = ok)), town = need('town'), think = need('ready')
    try { await MT.open({ town: got.town, ready: got.ready, day: onDay, settled() {}, error: (e) => fail(e) }) } catch (e) { console.error(e); return fail(tr('Të dhënat e qytetit nuk u hapën. Rifresko faqen.', 'The city data did not open. Reload the page.')) }
    const t = await town
    D = MT.D; plan = MT.plan = MT.makePlan(D)
    try { toy.load(t, D) } catch (e) { console.error(e); return fail(tr('Karta grafike nuk e pranoi qytetin.', 'The graphics card did not accept the city.') + ' ' + String(e.message).slice(0, 160)) }
    if (MT.cover) MT.cover.load = 0.8
    solid = MT.solid = new MT.Solid(t, D)
    const m = await think
    traffic = MT.traffic = new MT.Traffic(D, m.base); buses = MT.buses = new MT.Buses(D); flight = MT.flight = new MT.Flight(cam, toy, solid, keys)
    flight.onRing = (n, all) => { if (n < all) say(n + '/' + all, true) }; flight.onDone = (s, won) => say(s.toFixed(1) + ' s. ' + (won ? tr('Rekord i ri!', 'New record!') : tr('Rekordi: ', 'Record: ') + flight.best.toFixed(1) + ' s'), true)
    cam.onTouch = () => { if (ride) free() }; cam.onTap = tap; cam.onLook = (x, y) => flight.turnHead(x, y); cam.onWheel = (y) => flight.speed(clamp(-y * 0.05, -8, 8))
    // A tower can be taken and moved
    cam.onDown = (e) => { if (open !== 'change' || tool || task || !edit.plan.towers.length) return; const h = solid.cast(toy.eye, toy.ray(e.clientX, e.clientY), 9000); if (!h || !String(h.i).startsWith('tower')) return; const k = +h.i.slice(5), g = cam.ground(e.clientX, e.clientY), w = edit.plan.towers[k], off = g ? [w.e - g[0], w.n - g[1]] : [0, 0], old = copy(); let moved = false; cam.grab = (x, y) => { const q = cam.ground(x, y); if (!q) return; if (!moved) { moved = true; edit.past.push(old) } w.e = Math.round(clamp(q[0] + off[0], -5900, 5900)); w.n = Math.round(clamp(q[1] + off[1], -5000, 5000)); towersNow() }; cam.onDrop = () => { if (moved) towerCard(k) } }
    const code = plan.read(location.hash.slice(1)), now = MT.clock(), [rise, set] = MT.sunTimes()
    live = now > rise + 20 && now < set - 6
    if (code?.view) { live = false; day = code.view.day }
    apply()
    setTime(code?.view ? code.view.m : live ? now : set - 100)
    const start = code?.view || { e: -40, n: 80, h: 12, d: innerWidth < innerHeight ? 1150 : 820, p: -31 }
    cam.set({ e: start.e, n: start.n, u: 0, h: start.h, p: start.p, d: start.d }); cam.update(0.016)
    while (!toy.linked()) await new Promise((ok) => setTimeout(ok, 40))
    ready = MT.ready = true
    draw(0.016)
    if (MT.cover?.count) { MT.cover.load = 1; MT.cover.full = true; for (let i = 0; i < 26 && MT.cover.part < 0.985; i++) await new Promise((ok) => setTimeout(ok, 60)) }
    clearInterval(MT.count)
    last = performance.now(); if (!MT.hold) requestAnimationFrame(frame)
    $('veil').classList.add('gone')
    if (MT.cover) await MT.cover.leave(() => cam.now)
    body.classList.remove('closed'); $('veil').remove()
    if (code && (code.plan.shut.length || code.plan.wide.length || code.plan.links.length || code.plan.towers.length)) { edit.plan = code.plan; apply(); go('change') } else welcome()
    press(); if (!code) cam.orbit = 1.2; MT.alive?.()
  }
  // The strip of credits has its own place at the bottom. Everything else stands above it, however many lines it needs
  const strip = () => document.documentElement.style.setProperty('--foot', Math.ceil($('foot').getBoundingClientRect().height) + 'px')
  new ResizeObserver(strip).observe($('foot')); strip()
  Object.assign(MT, { closeInfo, goBack, marks: () => marks, setTime, runTo, visit, go, choose, tap, streetCard, houseCard, towerCard, startTask, startFlight, endFlight, change, undo, share, edit, draw, keys, setTool, state: () => ({ mode, cut, open, minutes, task: task && task.t.id, moves: moves(), day: edit.day, days: edit.days }) })
  begin()
})()
