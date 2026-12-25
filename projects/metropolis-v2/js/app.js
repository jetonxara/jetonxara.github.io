// Puts the pieces together: opening, places, light, buses, flight and the round trip
;(function () {
  'use strict'
  const MT = window.MT, $ = (id) => document.getElementById(id), { clamp, mix, toLocal } = MT, R = Math.PI / 180
  const hash = new URLSearchParams(location.hash.slice(1)), store = { get: (k) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch {} } }
  let lang = (hash.get('lang') || store.get('metropolis.lang') || (/^sq/.test(navigator.language) ? 'sq' : 'en')) === 'en' ? 1 : 0
  const tr = (a, b) => (lang ? b : a), small = () => innerWidth <= 860
  const clockText = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Tirane', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  MT.clock = () => { const [h, m, s] = clockText.format(new Date()).split(':').map(Number); return h * 60 + m + s / 60 }
  { const d = new Date(), z = ((MT.clock() - (d.getUTCHours() * 60 + d.getUTCMinutes()) + 2160) % 1440) - 720; MT.zone = Math.round(z / 60) }
  const stamp = (m) => { m = Math.round(m) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') }

  let city, cam, fleet, life, here = null, open = '', live = false, minutes = 930, target = null, tour = null, flight = null, ride = null, arc = null, last = 0, frames = 0, slow = 0.02, before = 0, calm = 150, eased = false, season, turnYear = null, sunPath = null, sunNow = [420, 980], waiting = '', readyData = false
  const names = new Map()

  /* ---------- light ---------- */
  function setTime(m) {
    minutes = ((m % 1440) + 1440) % 1440
    city.setTime(minutes)
    document.documentElement.className = city.night > 0.55 ? 'night' : city.low > 0.55 || city.night > 0.05 ? 'dusk' : ''
    $('note').textContent = live ? tr('Tani ', 'Now ') + stamp(minutes) : stamp(minutes)
    arc?.()
  }
  // Runs the day to an hour, like a time lapse
  function runTo(m, keep) { live = !!keep; let d = m - minutes; if (d < -720) d += 1440; if (d > 720) d -= 1440; target = { from: minutes, d, t: 0, s: cam.calm ? 0.01 : clamp(Math.abs(d) / 160, 0.8, 4.5) } }
  function sunTimes() { let rise = 0, set = 0; for (let m = 240, p = city.sunAt(239).up; m < 1320; m++) { const u = city.sunAt(m).up; if (p < -0.83 && u >= -0.83) rise = m; if (p >= -0.83 && u < -0.83) set = m; p = u } return [rise, set] }

  /* ---------- title ---------- */
  function title(name, text, acts = []) {
    document.body.classList.add('swap')
    setTimeout(() => {
      $('tName').textContent = name
      $('tText').textContent = text || ''
      $('tActs').replaceChildren(...acts.map(([label, fn]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; return b }))
      document.body.classList.remove('swap')
    }, 260)
  }
  const viewOf = (p, more = {}) => { const [e, n] = toLocal(p.x, p.z), [h, pitch, d, up] = p.v, g = city.height(e, n); cam.subject = up; return { e, n, u: (g === undefined ? cam.base ?? 0 : Math.min(g, (cam.base ?? g) + 8)) + up * 0.5, h, p: pitch, d: d * (innerWidth < innerHeight ? 1.45 : 1), ...more } }
  async function visit(p, quiet) {
    leave()
    here = p
    title(p.n[lang], p.t[lang], quiet ? [] : [[tr('Vendi tjetër', 'Next place'), () => visit(PLACES[(PLACES.indexOf(p) + 1) % PLACES.length])], [tr('Shihe natën', 'See it at night'), () => runTo(city.night > 0.5 ? 760 : 1170)]])
    if (open === 'places') sheet('places')
    const there = await cam.to(viewOf(p), 3.4)
    if (there && here === p) { const g = city.height(...toLocal(p.x, p.z)); if (g !== undefined && cam.base !== undefined) cam.goal.u = Math.min(g, cam.base + 8) + p.v[3] * 0.5; cam.orbit = 2.2 }
  }
  function leave() { ride = null; cam.follow = null; if (tour) { clearTimeout(tour.timer); tour = null; press() } }
  function free() { const was = here || ride || tour; leave(); cam.subject = undefined; if (was) { here = null; title('Tirana', '', []); if (open === 'places') sheet('places') } }

  /* ---------- names on the city ---------- */
  function nameTags() {
    $('names').replaceChildren()
    for (const p of PLACES) { const b = document.createElement('button'); b.className = 'name'; b.textContent = p.n[lang]; b.tabIndex = -1; b.onclick = () => visit(p); $('names').append(b); names.set(p, { b, h: undefined, w: 0 }) }
  }
  function placeNames() {
    const done = [], W = innerWidth, H = innerHeight, box = !$('sheet').hidden && !small() ? $('sheet').getBoundingClientRect() : null, tb = $('title').getBoundingClientRect()
    for (const p of [...PLACES].sort((a, b) => (b === here) - (a === here))) {
      const t = names.get(p), [e, n] = toLocal(p.x, p.z), far = Math.hypot(e - cam.eye[0], n - cam.eye[1])
      if (p.id === 'dajti') { t.b.classList.remove('on'); continue }
      if (t.h === undefined && frames % 20 === 0) t.h = city.height(e, n)
      const s = Cesium.SceneTransforms.worldToWindowCoordinates(city.scene, city.earth(e, n, Math.max((t.h ?? 0), 0) + (p.id === 'downtown' ? 60 : p.v[3] * 1.5 + 8))), w = (t.w ||= t.b.offsetWidth)
      const ok = s && p !== here && !ride && far < 5200 && far > 160 && open !== 'light' && s.x > w / 2 + 8 && s.x < W - w / 2 - 8 && s.y > 84 && s.y < H - 90 && !(box && s.x + w / 2 > box.left && s.y > box.top - 10) && !(s.y > tb.top - 6 && s.x - w / 2 < tb.right) && !done.some(([x, y, r]) => Math.abs(y - s.y) < 32 && Math.abs(x - s.x) < r + w / 2 + 8)
      t.b.classList.toggle('on', !!ok)
      if (ok) { t.b.style.transform = 'translate(' + (s.x - w / 2).toFixed(1) + 'px,' + (s.y - 38).toFixed(1) + 'px)'; done.push([s.x, s.y, w / 2]) }
    }
  }

  /* ---------- sheets ---------- */
  function press() { for (const b of document.querySelectorAll('#dock button')) b.setAttribute('aria-pressed', b.dataset.go === open || (b.dataset.go === 'tour' && !!tour)) }
  function sheet(name) {
    const again = open === name
    open = name
    arc = null
    $('sheet').hidden = !name
    document.body.classList.toggle('sheeted', !!name)
    const sunny = name === 'light'
    if (sunny && !again) { if (tour || ride) free(); cam.stop(); cam.goal.p > -20 || cam.goal.p < -62 || cam.goal.d > 1600 ? cam.to({ p: clamp(cam.goal.p, -46, -30), d: Math.min(cam.goal.d, 1300) }, 1.6) : 0 }
    document.body.classList.toggle('sunny', sunny)
    $('path').toggleAttribute('hidden', !sunny)
    press()
    const box = $('sheetIn'), top = again ? box.scrollTop : 0
    if (name) ({ places: places_, light: light_, buses: buses_, about: about_ })[name](box)
    box.scrollTop = top
  }
  function places_(box) {
    const old = box.querySelector('.find')?.value || ''
    box.innerHTML = '<input class="find" type="search" autocomplete="off"><div></div><p class="hint"></p>'
    const [q, list, hint] = box.children, fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    q.placeholder = tr('Kërko një adresë ose vend', 'Find an address or place')
    q.setAttribute('aria-label', q.placeholder)
    q.value = old
    const draw = () => {
      const t = fold(q.value.trim())
      list.replaceChildren(...PLACES.filter((p) => !t || fold(p.n.join(' ')).includes(t)).map((p) => { const b = document.createElement('button'), s = document.createElement('small'), d = Math.hypot(p.x, p.z); b.className = 'row' + (p === here ? ' here' : ''); b.textContent = p.n[lang]; s.textContent = p.id === 'dajti' ? '1 613 m' : p.id === 'square' ? '' : d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km'; b.append(s); b.onpointerenter = () => { if (!cam.move) { const u = cam.subject; city.prepare(viewOf(p)); cam.subject = u; waiting = 'place' } }; b.onpointerleave = () => { if (waiting === 'place') { waiting = ''; if (!cam.move) city.prepare(null) } }; b.onclick = () => { if (small()) sheet(''); waiting = ''; visit(p) }; return b }))
      hint.textContent = t ? tr('Shtyp Enter për ta kërkuar në gjithë Tiranën.', 'Press Enter to look for it in all of Tirana.') : tr('Largësitë maten nga Sheshi Skënderbej.', 'Distances are measured from Skanderbeg Square.')
    }
    q.oninput = draw
    q.onkeydown = async (e) => {
      if (e.key !== 'Enter' || !q.value.trim()) return
      const only = list.children.length === 1
      if (only) return list.firstChild.click()
      hint.textContent = tr('Po kërkoj', 'Searching')
      try {
        // The rules of the 3D model allow only Google's own address search
        const g = (MT.finder ||= new Cesium.IonGeocoderService({ scene: city.scene, geocodeProviderType: Cesium.IonGeocodeProviderType.GOOGLE })), hits = await g.geocode(q.value + ', Tirana, Albania'), hit = hits[0]
        let c = hit?.destination
        if (c instanceof Cesium.Rectangle) c = Cesium.Cartesian3.fromRadians((c.west + c.east) / 2, (c.south + c.north) / 2)
        const l = c && Cesium.Matrix4.multiplyByPoint(city.toCity, c, new Cesium.Cartesian3())
        if (!l || Math.hypot(l.x, l.y) > 8500) throw 0
        hint.textContent = ''
        if (small()) sheet('')
        leave(); here = null; cam.subject = undefined
        title(hit.displayName.split(',')[0], hit.displayName.split(',').slice(1).join(',').trim())
        cam.to({ e: l.x, n: l.y, d: 420, p: -34 })
      } catch { hint.textContent = tr('Nuk u gjet në Tiranë. Provo emrin e rrugës ose një vend pranë.', 'Not found in Tirana. Try the street name or somewhere close to it.') }
    }
    draw()
    if (!small() && !old) q.focus({ preventScroll: true })
  }
  function light_(box) {
    const [rise, set] = sunTimes(), row = (...l) => { const d = document.createElement('div'); d.className = 'chips'; d.append(...l.map(([t, on, fn]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = fn; if (on !== undefined) b.setAttribute('aria-pressed', on); return b })); return d }
    const near = (d) => season === d, go = (d) => { season = d; const from = city.day ?? city.today(); turnYear = { from, d: (d ?? city.today()) - from, t: 0, to: d }; if (live) live = false; light_(box) }
    box.replaceChildren(
      row([tr('Tani', 'Now'), live, () => { if (season) go(undefined); runTo(MT.clock(), true); light_(box) }], ...[[tr('Agim', 'Sunrise'), rise + 22], [tr('Mesditë', 'Midday'), Math.round((rise + set) / 2)], [tr('Perëndim', 'Sunset'), set - 26], [tr('Natë', 'Night'), Math.max(1245, set + 90)]].map(([l, m]) => [l, undefined, () => { runTo(m); light_(box) }])),
      row([tr('Sot', 'Today'), near(undefined), () => go(undefined)], [tr('21 mars', '21 March'), near(80), () => go(80)], [tr('21 qershor', '21 June'), near(172), () => go(172)], [tr('21 dhjetor', '21 Dec'), near(355), () => go(355)]))
    const play = document.createElement('button')
    play.className = 'play'
    play.textContent = target?.play ? tr('Ndal', 'Stop') : tr('Luaj gjithë ditën', 'Play the whole day')
    play.onclick = () => { live = false; target = target?.play ? null : { from: minutes, d: 1440, t: 0, s: 26, play: true }; light_(box) }
    box.append(play)
    if (!small()) {
      const sw = document.createElement('label')
      sw.className = 'sw'
      sw.innerHTML = '<span>' + tr('Hije të vërteta', 'Real shadows') + '</span><input type="checkbox" role="switch">'
      const i = sw.lastChild
      i.checked = !city.plain && city.ease < 5
      i.onchange = () => { city.plain = !i.checked; if (i.checked && city.ease > 4) { city.ease = 4; calm = 1e9 } setTime(minutes) }
      box.append(sw)
    }
    const [clock, note] = $('clock').children
    const words = () => {
      const [rise, set] = sunNow, a = set - minutes, c = rise - minutes
      if (a > 0 && minutes >= rise) return a < 90 ? tr('Dielli perëndon për ' + Math.round(a) + ' minuta', 'The sun sets in ' + Math.round(a) + ' minutes') : tr('Dielli ' + Math.round(city.sun) + '° mbi horizont', 'The sun is ' + Math.round(city.sun) + '° above the horizon')
      const k = c > 0 ? c : c + 1440
      return k < 90 ? tr('Dielli lind për ' + Math.round(k) + ' minuta', 'The sun rises in ' + Math.round(k) + ' minutes') : tr('Dielli lind për ' + Math.round(k / 60) + ' orë', 'The sun rises in ' + Math.round(k / 60) + ' hours')
    }
    arc = () => { clock.textContent = stamp(minutes); note.textContent = words() }
    if (!sunPath) { sunPath = new MT.SunPath(city, cam, $('path'), (m) => { target = null; if (live) { live = false; light_(box) } setTime(m) }); MT.sunPath = sunPath }
    sunPath.sun.setAttribute('aria-label', tr('Ora e ditës', 'Time of day'))
    sunNow = sunTimes()
    arc()
  }
  function buses_(box) {
    if (!readyData) { box.innerHTML = '<h3></h3><p class="hint"></p>'; box.firstChild.textContent = tr('Autobusët', 'Buses'); box.lastChild.textContent = tr('Orari po ngarkohet. Kjo zgjat disa sekonda.', 'The timetable is loading. This takes a few seconds.'); return }
    box.innerHTML = '<h3></h3><p class="hint"></p><div class="lines"></div><div id="stops"></div><label class="sw"><span>' + tr('Makinat në rrugë', 'Cars in the streets') + '</span><input type="checkbox" role="switch"></label><p class="hint"></p>'
    const [h, sub, grid, stops, sw, credit] = box.children, cars = sw.querySelector('input')
    const routes = Object.entries(TRANSIT.routes).sort((a, b) => a[1][0].localeCompare(b[1][0], 'en', { numeric: true }))
    grid.replaceChildren(...routes.map(([id, r]) => { const b = document.createElement('button'); b.textContent = r[0]; b.style.setProperty('--c', r[2]); { const v = parseInt(r[2].slice(1), 16), l = 0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255); if (l > 150) b.style.color = '#0d1b2e' } b.setAttribute('aria-pressed', life.line === id); b.setAttribute('aria-label', r[0] + ' ' + r[1]); b.title = r[1]; b.onclick = () => { chooseLine(life.line === id ? '' : id); sheet('buses') }; return b }))
    cars.checked = life.cars
    cars.onchange = () => (life.cars = cars.checked)
    credit.innerHTML = tr('Autobusët ndjekin orarin e Bashkisë së Tiranës, jo GPS. Makinat janë simulim.', 'Buses follow the timetable of the Municipality of Tirana, not GPS. The cars are a simulation.')
    life.onSecond = () => {
      if (open !== 'buses' || !h.isConnected) return
      const all = life.line ? life.rows.filter((r) => r.line === life.line) : life.rows
      h.textContent = life.line ? tr('Linja ', 'Line ') + TRANSIT.routes[life.line][0] : tr('Autobusët', 'Buses')
      sub.textContent = (life.line ? TRANSIT.routes[life.line][1] + '. ' : '') + (all.length ? all.length + tr(all.length === 1 ? ' autobus në rrugë tani.' : ' autobusë në rrugë tani.', all.length === 1 ? ' bus on the road now.' : ' buses on the road now.') : tr('Asnjë autobus nuk qarkullon në këtë orë.', 'No bus runs at this hour.'))
      stops.replaceChildren(...(life.line ? all.slice(0, 4) : []).map((v) => { const b = document.createElement('button'), s = document.createElement('small'); b.className = 'row'; b.style.fontSize = '15px'; b.textContent = TRANSIT.stops[v.stop][0]; s.textContent = Math.max(1, Math.ceil(v.eta / 60)) + ' min'; b.append(s); b.title = tr('Udhëto me këtë autobus', 'Ride this bus'); b.onclick = () => board({ kind: 'bus', v }); return b }))
    }
    life.onSecond()
  }
  function chooseLine(id) {
    leave(); here = null; cam.subject = undefined
    life.drawLine(id)
    if (!id) return title('Tirana', '')
    const r = TRANSIT.routes[id], pts = TRANSIT.patterns.filter((p) => p[1] === id).slice(0, 1).flatMap((p) => TRANSIT.shapes[p[0]]).map(([x, z]) => toLocal(x, z)).filter(([e, n]) => Math.abs(e) < 6000 && Math.abs(n) < 5200)
    if (pts.length) { const es = pts.map((p) => p[0]), ns = pts.map((p) => p[1]), a = Math.min(...es), b = Math.max(...es), c = Math.min(...ns), d = Math.max(...ns); cam.to({ e: (a + b) / 2, n: (c + d) / 2, d: clamp(Math.max(b - a, (d - c) * 1.35) * 1.25, 900, 8200), p: -52 }) }
    title(tr('Linja ', 'Line ') + r[0], r[1], [[tr('Hip në një autobus', 'Board a bus'), () => { const v = life.rows.find((q) => q.line === id); v ? board({ kind: 'bus', v }) : title(tr('Linja ', 'Line ') + r[0], tr('Asnjë autobus i kësaj linje nuk qarkullon tani.', 'No bus of this line is running now.')) }]])
  }
  // Travel along with a car or a bus
  async function board(hit) {
    const r = hit.kind === 'bus' ? TRANSIT.routes[hit.v.line] : null
    leave(); here = null; cam.subject = undefined
    if (small()) sheet('')
    if (hit.kind === 'bus') { const p = Metropolis.mobility.sample(hit.v), [e, n] = toLocal(p.x, p.z); if (Math.hypot(e - cam.now.e, n - cam.now.n) > 500 || cam.now.d > 900) await cam.to({ e, n, d: 260, p: -30 }, 2.6) }
    ride = hit
    title(r ? tr('Linja ', 'Line ') + r[0] : tr('Në trafik', 'In traffic'), r ? r[1] : tr('Po ndjek një makinë të simulimit.', 'Following a car of the simulation.'), [[r ? tr('Zbrit', 'Get off') : tr('Mjaft', 'Stop'), () => { cam.set({ ...cam.now }); free() }]])
    cam.follow = { d: hit.kind === 'bus' ? 105 : 75, p: -19, where: () => { const w = life.where(hit); if (w) ride && (ride.lost = 0); else if (ride && (ride.lost = (ride.lost || 0) + 1) < 400) return ride.at; if (w && ride) ride.at = w; return w } }
    cam.onLost = () => free()
  }
  function about_(box) {
    box.innerHTML = '<div class="about">' + (lang
      ? '<h3>What you are looking at</h3><p>The buildings, trees and hills come from Google Maps: a 3D model made from aerial photographs. It shows Tirana as it was when the photographs were taken.</p><h3>What Metropolis adds</h3><p>The light of every hour, shadows, lit windows and street lamps, buses, cars and the flight. Lamps and windows are invented, from the street and building outlines of OpenStreetMap. The sun stands where it really stands in Tirana today.</p><h3>Controls</h3><p>Drag to move. Right-drag, or hold Shift, to turn and tilt. Scroll to come closer. Tap a bus or a car to travel with it. Keys: arrows, Q and E, + and −.</p>'
      : '<h3>Çfarë po shikon</h3><p>Ndërtesat, pemët dhe kodrat vijnë nga Google Maps: një model 3D i bërë nga fotografi ajrore. Ai tregon Tiranën siç ishte kur u bënë fotografitë.</p><h3>Çfarë shton Metropolis</h3><p>Dritën e çdo ore, hijet, dritaret dhe llambat e ndezura, autobusët, makinat dhe fluturimin. Llambat dhe dritaret janë të shpikura, sipas rrugëve dhe ndërtesave të OpenStreetMap. Dielli qëndron aty ku është vërtet sot në Tiranë.</p><h3>Komandat</h3><p>Zvarrit për të lëvizur. Zvarrit me butonin e djathtë, ose mbaj Shift, për të rrotulluar e anuar. Rrotulla të afron. Prek një autobus ose makinë për të udhëtuar me të. Tastet: shigjetat, Q dhe E, + dhe −.</p>') +
      '<p>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. ' + tr('Orari: Bashkia e Tiranës, CC BY-SA 4.0. Motori: ', 'Timetable: Municipality of Tirana, CC BY-SA 4.0. Engine: ') + '<a href="https://cesium.com/platform/cesiumjs/" target="_blank" rel="noopener">CesiumJS</a>.</p><p><a href="model/index.html">' + tr('Hap modelin e vizatuar të Tiranës', 'Open the drawn model of Tirana') + '</a></p></div>'
  }

  /* ---------- round trip ---------- */
  function startTour() {
    if (tour) { free(); return }
    sheet('')
    leave()
    const me = (tour = { i: 0 })
    press()
    const next = async () => {
      if (tour !== me) return
      const [id, m] = TOUR[me.i], p = PLACES.find((q) => q.id === id)
      here = p
      title(p.n[lang], p.t[lang], [[tr('Ndal xhiron', 'End the tour'), free]])
      runTo(m)
      const there = await cam.to(viewOf(p, { p: p.v[1] - 3, d: p.v[2] * (innerWidth < innerHeight ? 1.6 : 1.12) }), me.i ? 4.6 : 3)
      if (tour !== me || !there) return
      cam.orbit = 3.4
      me.timer = setTimeout(() => { if (tour !== me) return; me.i++; if (me.i < TOUR.length) next(); else { tour = null; press(); title(p.n[lang], tr('Fundi i xhiros.', 'The end of the tour.'), [[tr('Nga fillimi', 'Again'), startTour]]) } }, 7600)
    }
    next()
  }

  /* ---------- flight ---------- */
  const keys = new Set()
  let stick = [0, 0]
  function startFlight() {
    leave(); sheet(''); here = null; cam.subject = undefined; cam.stop()
    const n = cam.now, a = (90 - n.h) * R
    flight = { e: n.e - Math.cos(a) * 500, n: n.n - Math.sin(a) * 500, u: Math.max(230, (cam.base || 0) + 210), a, climb: 0, bank: 0, v: 62, eye: null }
    cam.locked = true
    document.body.classList.add('flying')
    $('hud').hidden = false
    $('stick').hidden = !matchMedia('(pointer: coarse)').matches
    $('hNear').textContent = tr('Shigjetat drejtojnë, W dhe S shpejtësia', 'Arrows steer, W and S change speed')
    flight.help = 6
  }
  function endFlight() {
    const f = flight
    flight = null
    fleet.put('plane', [])
    cam.locked = false
    document.body.classList.remove('flying')
    $('hud').hidden = $('stick').hidden = true
    keys.clear(); stick = [0, 0]
    cam.set({ e: f.e + Math.cos(f.a) * 300, n: f.n + Math.sin(f.a) * 300, h: 90 - f.a / R, p: -24, d: 640, roll: 0 })
    title('Tirana', '')
  }
  function fly(dt) {
    const f = flight, k = (c) => +keys.has(c), t = clamp(k('ArrowRight') - k('ArrowLeft') + stick[0], -1, 1), c = clamp(k('ArrowUp') - k('ArrowDown') - stick[1], -1, 1)
    f.bank += (t * 0.95 - f.bank) * (1 - Math.exp(-dt * 2.6))
    f.climb += (c * 0.42 - f.climb) * (1 - Math.exp(-dt * 2.2))
    f.a -= f.bank * dt * 0.62
    f.v = clamp(f.v + (k('KeyW') - k('KeyS')) * dt * 28 - f.climb * dt * 9, 34, 135)
    f.e += Math.cos(f.a) * Math.cos(f.climb) * f.v * dt; f.n += Math.sin(f.a) * Math.cos(f.climb) * f.v * dt; f.u += Math.sin(f.climb) * f.v * dt
    if (frames % 8 === 0) { const g = city.height(f.e + Math.cos(f.a) * 90, f.n + Math.sin(f.a) * 90); if (g !== undefined) f.ground = g }
    const floor = (f.ground ?? 0) + 34
    if (f.u < floor) { f.u += (floor - f.u) * (1 - Math.exp(-dt * 4)); f.climb = Math.max(f.climb, 0.08) }
    f.u = Math.min(f.u, 2400)
    if (Math.hypot(f.e, f.n) > 11000) f.a = Math.atan2(-f.n, -f.e)
    fleet.put('plane', [[f.e, f.n, f.u, f.a, [0.86, 0.12, 0.10], 1.15, f.climb, f.bank]])
    // The camera hangs back a little, so that turns can be felt
    const s = 1 - Math.exp(-dt * 3.2), ga = f.a, back = 27 + f.v * 0.06, want = [f.e - Math.cos(ga) * back, f.n - Math.sin(ga) * back, f.u + 6.5 - f.climb * 9]
    f.eye = f.eye ? f.eye.map((v, i) => v + (want[i] - v) * (i < 2 ? 1 - Math.exp(-dt * 6.500) : s)) : want
    const dx = f.e + Math.cos(f.a) * 40 - f.eye[0], dy = f.n + Math.sin(f.a) * 40 - f.eye[1], dz = f.u + 1 + f.climb * 16 - f.eye[2]
    cam.look(...f.eye, 90 - Math.atan2(dy, dx) / R, Math.atan2(dz, Math.hypot(dx, dy)) / R, f.bank * 14)
    Object.assign(cam.now, { e: f.e, n: f.n, u: f.u, d: 700 }); Object.assign(cam.goal, cam.now); cam.eye = f.eye
    $('hSpeed').textContent = Math.round(f.v * 3.6)
    $('hUp').textContent = Math.max(0, Math.round(f.u - (f.ground ?? 0)))
    f.help -= dt
    if (f.help < 0 && frames % 15 === 0) { let d = 1e9, b; for (const p of PLACES) { if (p.id === 'dajti') continue; const [e, n] = toLocal(p.x, p.z), q = Math.hypot(e - f.e, n - f.n); if (q < d) { d = q; b = p } } $('hNear').textContent = d < 220 ? tr('Mbi ', 'Over ') + b.n[lang] : b.n[lang] + ', ' + (d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 10) * 10 + ' m') }
  }
  $('hExit').onclick = endFlight
  $('stick').onpointerdown = (e) => { $('stick').setPointerCapture(e.pointerId); $('stick').onpointermove(e) }
  $('stick').onpointermove = (e) => { if (!$('stick').hasPointerCapture(e.pointerId)) return; const r = $('stick').getBoundingClientRect(); stick = [e.clientX - r.left - 62, e.clientY - r.top - 62].map((v) => clamp(v / 40, -1, 1)); $('stick').firstChild.style.transform = 'translate(' + stick[0] * 36 + 'px,' + stick[1] * 36 + 'px)' }
  $('stick').onlostpointercapture = () => { stick = [0, 0]; $('stick').firstChild.style.transform = '' }

  /* ---------- keys and buttons ---------- */
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox') return
    if (flight) { if (e.code === 'Escape') return endFlight(); if (/Arrow|KeyW|KeyS/.test(e.code)) { e.preventDefault(); keys.add(e.code) } return }
    if (!city) return
    if (e.key === 'Escape') return open ? sheet('') : free()
    if (/Arrow|Key[QE]/.test(e.code)) { e.preventDefault(); keys.add(e.code); cam.touch() }
    if (e.key === '+' || e.key === '=') { cam.touch(); cam.zoom(0.7) }
    if (e.key === '-') { cam.touch(); cam.zoom(1.4) }
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', () => keys.clear())
  document.querySelectorAll('#dock button').forEach((b) => (b.onclick = () => { const g = b.dataset.go; if (g === 'fly') return startFlight(); if (g === 'tour') return startTour(); sheet(open === g ? '' : g) }))
  $('mark').onclick = () => { sheet(''); visit(PLACES[0]) }
  $('north').onclick = () => { cam.touch(); cam.to({ h: 0 }, 1.2) }
  $('tilt').onclick = () => { const flat = cam.goal.p < -70; cam.touch(); cam.to({ p: flat ? -30 : -88 }, 1.9) }
  $('lang').onclick = () => { lang = 1 - lang; store.set('metropolis.lang', lang ? 'en' : 'sq'); words(); if (here) title(here.n[lang], here.t[lang]); if (open) sheet(open) }
  function words() {
    document.documentElement.lang = lang ? 'en' : 'sq'
    const w = { places: tr('Vendet', 'Places'), light: tr('Drita', 'Light'), buses: tr('Autobusët', 'Buses'), fly: tr('Fluturo', 'Fly'), tour: tr('Xhiro', 'Tour') }
    document.querySelectorAll('#dock button').forEach((b) => (b.lastElementChild.textContent = w[b.dataset.go]))
    $('lang').textContent = lang ? 'SQ' : 'EN'
    $('lang').setAttribute('aria-label', tr('Switch to English', 'Kalo në shqip'))
    $('north').title = tr('Kthe nga veriu', 'Face north'); $('north').setAttribute('aria-label', $('north').title)
    $('tilt').title = tr('Pamje nga lart', 'View from above'); $('tilt').setAttribute('aria-label', $('tilt').title)
    $('hExit').textContent = tr('Ulu', 'Land')
    $('hand').setAttribute('aria-label', tr('Tirana në 3D', 'Tirana in 3D'))
    $('own').innerHTML = '<button><span class="l"></span><span class="s"></span></button>'
    $('own').querySelector('.l').textContent = tr('Ndërtesat: Google Maps. Drita dhe lëvizja: Metropolis', 'Buildings: Google Maps. Light and movement: Metropolis')
    $('own').querySelector('.s').textContent = tr('Rreth pamjes', 'About this view')
    $('own').firstChild.onclick = () => sheet(open === 'about' ? '' : 'about')
    nameTags()
  }

  /* ---------- each picture ---------- */
  function step(at) {
    const dt = Math.min(0.08, (at - last) / 1000 || 0.016)
    last = at
    frames++
    if (target) { target.t = Math.min(1, target.t + dt / target.s); const k = target.play ? target.t : target.t * target.t * (3 - 2 * target.t), { from, d, play } = target; if (target.t === 1) { target = null; if (play && open === 'light') sheet('light') } setTime(from + d * k) }
    else if (live && frames % 240 === 0) setTime(MT.clock())
    if (turnYear) { const y = turnYear; y.t = Math.min(1, y.t + dt / 1.1); city.day = y.from + y.d * y.t * y.t * (3 - 2 * y.t); if (y.t === 1) { city.day = y.to; turnYear = null } sunNow = sunTimes(); setTime(minutes) }
    if (flight) fly(dt)
    else {
      const k = (c) => +keys.has(c), g = cam.goal
      if (keys.size) { const v = g.d * dt * 0.9, a = g.h * R, x = k('ArrowRight') - k('ArrowLeft'), y = k('ArrowUp') - k('ArrowDown'); g.e += (Math.cos(a) * x + Math.sin(a) * y) * v; g.n += (-Math.sin(a) * x + Math.cos(a) * y) * v; g.h += (k('KeyE') - k('KeyQ')) * dt * 70; cam.bound() }
      cam.update(dt)
    }
    life.update(at / 1000, dt)
    if (frames % 20 === 0) city.reach(cam.now.d)
    if (frames % 4 === 0) city.tend()
    $('needle').setAttribute('transform', 'rotate(' + (-cam.now.h).toFixed(1) + ')')
    if (!flight && frames % 2 === 0) placeNames()
    if (open === 'light' && sunPath) sunPath.draw(...sunNow)
    // Looking straight down, the tilted view is kept ready, so that it stands there at once
    if (frames % 20 === 0 && !flight) {
      const flat = cam.goal.p < -70, still = !cam.move && !cam.follow
      $('tilt').textContent = flat ? '3D' : '2D'
      if (flat && still && city.tiles.tilesLoaded) { waiting = 'tilt'; city.prepare({ ...cam.now, p: -30 }) } else if (waiting === 'tilt' && !flat) { waiting = ''; if (!cam.move) city.prepare(null) }
    }
    // On a slower computer the picture gets a little coarser instead of jerky
    if (!MT.stub && !document.hidden && frames > 90) {
      slow += (Math.min(0.12, (at - before) / 1000) - slow) * 0.04
      if (frames > calm && city.ease < 5 && slow > 0.031) { city.ease++; calm = frames + 70; city.fit(); if (city.ease === 5) setTime(minutes); store.set('metropolis.ease', city.ease) }
      else if (frames > calm + 900 && city.ease > 0 && slow < 0.0172 && !eased) { eased = true; city.ease--; calm = frames + 200; city.fit(); if (city.ease === 4) setTime(minutes); store.set('metropolis.ease', city.ease) }
    }
    before = at
  }
  const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error(src)); document.head.append(s) })

  /* ---------- opening ---------- */
  function ask(problem, code) {
    if (MT.cover) MT.cover.load = 1
    clearInterval(MT.count)
    $('veil').classList.add('asks')
    $('iText').textContent = !problem ? tr('Qyteti i vërtetë ka nevojë për një çelës falas, vetëm një herë.', 'The real city needs a free key, once.') : {
      token: tr('Çelësi nuk u pranua. Kopjoje të gjithin dhe provo përsëri.', 'The key was not accepted. Copy all of it and try again.'),
      asset: tr('Çelësi punon, por llogaria nuk e ka ende qytetin 3D. Te Cesium ion hap Asset Depot, shto “Google Photorealistic 3D Tiles” dhe provo përsëri.', 'The key works, but the account does not have the 3D city yet. In Cesium ion open Asset Depot, add “Google Photorealistic 3D Tiles”, then try again.'),
      denied: tr('Çelësi nuk lejohet për këtë faqe. Te Cesium ion hiq kufizimin “Allowed URLs” ose përdor Default Token.', 'The key is not allowed on this page. In Cesium ion remove its “Allowed URLs” limit or use the default token.'),
      quota: tr('Kuota falas e muajit mbaroi.', 'The free quota of the month is used up.'),
      net: tr('Qyteti nuk u ngarkua. Kontrollo lidhjen dhe provo përsëri.', 'The city did not load. Check the connection and try again.'),
    }[problem] + (code ? ' (' + code + ')' : '')
    const box = $('setup')
    box.hidden = false
    box.innerHTML = '<h3>' + tr('Lidh qytetin e vërtetë', 'Connect the real city') + '</h3><ol>' + (lang ? '<li>Create a free account at <a href="https://ion.cesium.com/signup" target="_blank" rel="noopener">Cesium ion</a>.</li><li>Open <a href="https://ion.cesium.com/tokens" target="_blank" rel="noopener">Access Tokens</a> and copy the default token.</li><li>Paste it here.</li>' : '<li>Krijo një llogari falas te <a href="https://ion.cesium.com/signup" target="_blank" rel="noopener">Cesium ion</a>.</li><li>Hap <a href="https://ion.cesium.com/tokens" target="_blank" rel="noopener">Access Tokens</a> dhe kopjo çelësin “Default Token”.</li><li>Ngjite këtu.</li>') + '</ol><form><input id="ionToken" autocomplete="off" spellcheck="false" aria-label="Cesium ion token" placeholder="eyJ…" value="' + (problem && problem !== 'token' ? (store.get('metropolis.ion') || '').replace(/[^\w.-]/g, '') : '') + '"><button>' + tr('Hap Tiranën', 'Open Tirana') + '</button></form><p>' + tr('Çelësi ruhet vetëm në këtë shfletues. Për ta hapur faqen për të gjithë, vendose te config.js. ', 'The key stays in this browser. To open the page for everybody, put it in config.js. ') + '<a href="model/index.html">' + tr('Ose hap modelin e vizatuar, pa çelës', 'Or open the drawn model, without a key') + '</a></p>'
    // On the web a visitor has no key. Offer the drawn model first and keep the key for whoever has one
    if (location.protocol === 'https:') {
      const d = document.createElement('details'), sum = document.createElement('summary')
      sum.textContent = tr('Kam një çelës Cesium ion', 'I have a Cesium ion key')
      d.append(sum, box.querySelector('ol'), box.querySelector('form'))
      box.innerHTML = '<h3>' + tr('Shihe Tiranën tani', 'See Tirana now') + '</h3><p>' + tr('Modeli i vizatuar hapet menjëherë, me ndërtesat, rrugët, autobusët dhe dritën e çdo ore.', 'The drawn model opens right away, with the buildings, streets, buses and the light of every hour.') + '</p><a class="go" href="model/index.html">' + tr('Hap modelin e vizatuar', 'Open the drawn model') + '</a>'
      box.append(d)
      if (!problem) $('iText').textContent = tr('Qyteti i drejtpërdrejtë nuk është lidhur ende.', 'The live city is not connected yet.')
      else if (problem !== 'net') $('iText').textContent = tr('Qyteti i drejtpërdrejtë nuk hapet dot tani.', 'The live city cannot open right now.') + (code ? ' (' + code + ')' : '')
    }
    box.querySelector('form').onsubmit = (e) => { e.preventDefault(); const v = $('ionToken').value.trim(); if (v) { store.set('metropolis.ion', v); location.reload() } }
  }
  async function begin() {
    words()
    const token = window.METROPOLIS?.ionToken || store.get('metropolis.ion'), key = window.METROPOLIS?.googleKey
    if (!token && !key && !MT.stub && !MT.demo) return ask()
    const total = window.STREETS?.km || 0, tell = () => { $('iText').textContent = tr(Math.round(MT.cover?.km || 0).toLocaleString('sq') + ' nga ' + total.toLocaleString('sq') + ' km rrugë', Math.round(MT.cover?.km || 0).toLocaleString('en') + ' of ' + total.toLocaleString('en') + ' km of streets') }
    tell(); MT.count = setInterval(tell, 60)
    if (typeof Cesium === 'undefined') return ask('net')
    city = new MT.City()
    city.ease = clamp(+store.get('metropolis.ease') || 0, 0, 4)
    MT.city = city
    try { await city.open('globe', { token, key }, small() || matchMedia('(pointer: coarse)').matches) }
    catch (e) {
      console.error(e)
      const code = e?.statusCode || 0, why = String(e?.message || e?.response?.message || e)
      if (code === 401 || /Unauthorized|InvalidCredentials|Invalid access token/i.test(why)) { store.set('metropolis.ion', null); return ask('token') }
      return ask(code === 404 ? 'asset' : code === 403 ? 'denied' : code === 429 ? 'quota' : 'net', code || why.slice(0, 120))
    }
    cam = MT.cam = new MT.Director(city, $('hand'))
    fleet = MT.fleet = new MT.Fleet(city)
    city.scene.primitives.add(fleet)
    life = MT.life = new MT.Life(city, fleet, cam)
    cam.onTouch = () => { if (here || ride || tour) free() }
    cam.onTap = (x, y) => { if (open && small()) return sheet(''); const hit = readyData && life.pick(x, y); if (hit) board(hit) }
    const [rise, set] = sunTimes(), t = MT.clock(), want = hash.has('ora') ? +hash.get('ora') : NaN
    live = !Number.isFinite(want) && t > rise + 30 && t < set - 10
    setTime(Number.isFinite(want) ? want : live ? t : set - 70)
    const p = PLACES.find((q) => q.id === hash.get('at')) || PLACES[0], [e, n] = toLocal(p.x, p.z)
    cam.base = 0
    // The city is loaded for exactly the view that opens, and nothing else
    cam.set({ ...viewOf(p) })
    cam.update(0.016)
    city.scene.preUpdate.addEventListener(() => step(performance.now()))
    // Lift the curtain when the city is there. Then the camera comes down to the square
    const born = performance.now()
    const came = await new Promise((ok) => {
      let most = 1
      const look = () => {
        const s = city.tiles.statistics || {}, wait = (s.numberOfPendingRequests || 0) + (s.numberOfTilesProcessing || 0), age = performance.now() - born, some = MT.stub || s.numberOfTilesWithContentReady > 0, left = MT.stub ? 0 : city.under.length
        most = Math.max(most, wait)
        // The drawing grows with the city: around it, all of Tirana, then the view that opens
        if (MT.cover) MT.cover.load = Math.max(MT.cover.load, Math.min(1, age / 2500, 1 - (left + wait / (most + 1)) / 3))
        if (some && ((!left && age > 1500 && (city.tiles.tilesLoaded || wait < most * 0.15)) || age > 18000)) ok(true)
        else if (age > 45000) ok(false)
        else setTimeout(look, 150)
      }
      look()
    })
    if (!came) return ask('net', tr('modeli 3D nuk erdhi', 'the 3D model did not arrive'))
    const ground = city.height(e, n)
    if (ground !== undefined) { cam.base = ground; cam.set({ u: ground + p.v[3] * 0.5 }) }
    if (MT.cover?.count) { MT.cover.load = 1; MT.cover.full = true; for (let i = 0; i < 20 && MT.cover.part < 0.985; i++) await new Promise((ok) => setTimeout(ok, 70)) }
    clearInterval(MT.count)
    $('veil').classList.add('gone')
    if (MT.cover) await MT.cover.leave(() => cam.now)
    document.body.classList.remove('closed')
    $('veil').remove()
    visit(p)
    // Streets and timetable come afterwards, so that they do not hold up the picture
    if (MT.noData) return
    try {
      for (const f of ['data/streets.js', 'data/transit.js', 'data/bus-paths.js', 'data/policy.js', 'data/trips.js', 'js/network.js', 'js/heights.js', 'js/traffic.js', 'js/live.js', 'feeds.js', 'js/mobility.js']) await script(f)
      setTimeout(() => { life.start(); readyData = true; if (open === 'buses') sheet('buses') }, 600)
    } catch (err) { console.error(err) }
  }
  MT.begin = begin
  Object.assign(MT, { setTime, runTo, visit, sheet, board, startTour, startFlight, endFlight, chooseLine, free, keys, get flight() { return flight }, PLACES })
  if (!MT.hold) begin()
})()
