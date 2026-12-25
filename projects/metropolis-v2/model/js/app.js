'use strict'
const $ = (s) => document.querySelector(s)
const all = (s) => Array.from(document.querySelectorAll(s))
const icons = {
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1 M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0',
  moon: 'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10',
  help: 'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1',
  search: 'M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0m-2 6 6 6',
  pointer: 'M4 3l6 18 3-8 8-3Z',
  barrier: 'M2 6h20v9H2zM5 15v5m14-5v5M3 14l6-8m0 9 7-9m0 9 6-8',
  route:
    'M8 5a3 3 0 1 1-6 0a3 3 0 1 1 6 0m0 0h10a3.5 3.5 0 0 1 0 7H6a3.5 3.5 0 0 0 0 7h10m6 0a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  home: 'M2 11l10-9 10 9M5 9v12h5v-7h4v7h5V9',
  wheel: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 6.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM3.4 10.5l6.2.8m11-.8-6.2.8M12 14.5V21',
  self: 'M4 16v-3l2-5h12l2 5v3m-16 0h16m-16 0v2m16-2v2M8 13h.01M16 13h.01M9 4.5a5 5 0 0 1 6 0',
  camera: 'M3 8h4l2-3h6l2 3h4v11H3Zm9 2a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z',
  sound: 'M4 9v6h4l5 4V5L8 9Zm12.5-.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
  rotate: 'M20 9V3m0 6h-6m6 0a9 9 0 1 0 0 7',
  reset: 'M4 9V3m0 6h6M4 9a9 9 0 1 1 0 7',
  chart: 'M4 20V12m8 8V4m8 16V8',
  collapse: 'M5 9l7 7 7-7',
  download: 'M12 2v14m-5-5 5 5 5-5M4 16v5h16v-5',
  play: 'M6 3l14 9L6 21Z',
  pause: 'M8 5v14M16 5v14',
}
function icon(k) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[k] + '"/></svg>'
}
all('[data-icon]').forEach((e) => (e.innerHTML = icon(e.dataset.icon)))
const M = Metropolis
const small = matchMedia('(max-width: 900px)')
const phone = matchMedia('(max-width: 610px)')
let monitor,
  wallTick = -1,
  syncSun = true
let view,
  graph,
  trips,
  sim,
  baseline,
  mode = 'pick',
  running = true,
  rate = 1,
  busy = false
let scenarioTrips,
  linkUsers = 0,
  autoLight = false,
  synced = true, // the city's clock is the real one
  sky = null, // the weather in Tirana right now
  dayCheck = 0
let last,
  accumulator = 0,
  lastDraw = 0,
  lastStats = -1,
  timer,
  focusRoad
const closed = new Map(),
  locations = [],
  points = []
const landmarks = [
  ['Skanderbeg Square', 0, 0],
  ['Pyramid of Tirana', 223, 491],
  ['Blloku', -227, 683],
  ['Grand Park', 270, 1860],
  ['Air Albania Stadium', 410, 1040],
  ['New Bazaar', 471, -257],
  ['Rinia Park', -115, 423],
  ['Mother Teresa Square', 225, 1230],
  ['Tirana Lake', -690, 2280],
  ['Ring Center', -1288, -571],
  ['Selvia', 375, -642],
  ['Komuna e Parisit', -1165, 1318],
  ['Astir', -2456, 622],
]
function safe(s) {
  const span = document.createElement('span')
  span.textContent = s
  return span.innerHTML
}
const num = (n) => n.toLocaleString('en-US')
const fold = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
const length = (p) => p.reduce((v, e) => v + e.length, 0)
const eta = (p) => p.reduce((v, e) => v + e.seconds, 0)
const dist = (m) => (m > 999 ? (m / 1000).toFixed(2) + ' km' : Math.round(m) + ' m')
const duration = (s) => Math.floor(Math.round(s) / 60) + 'm ' + (Math.round(s) % 60) + 's'
function notify(message, time = 2700) {
  clearTimeout(timer)
  $('#toast').hidden = false
  $('#toast').textContent = message
  timer = setTimeout(() => ($('#toast').hidden = true), time)
}
function closeInfo() {
  $('#results').hidden = true
  $('#search').setAttribute('aria-expanded', 'false')
  $('#inspect').hidden = true
  $('#layers').classList.remove('active')
  view.overlay('selection', [], 0, 0, 0)
  focusRoad = null
}
function panel(show) {
  $('#dashboard').hidden = !show
  $('#togglePanel').hidden = show
  $('#togglePanel').setAttribute('aria-expanded', show)
  if (show && small.matches) closeInfo()
}
function sheet(title, body) {
  if (small.matches) panel(false)
  $('#results').hidden = true
  $('#search').setAttribute('aria-expanded', 'false')
  const node = $('#inspect')
  node.hidden = false
  node.scrollTop = 0
  node.innerHTML =
    '<div class="sectionHead"><h2>' +
    safe(title) +
    '</h2><button id="exit" aria-label="Close details">×</button></div>' +
    body
  $('#exit').onclick = () => setMode('pick')
}
function row(label, value) {
  return '<div class="setting"><span>' + safe(label) + '</span><b>' + safe(String(value)) + '</b></div>'
}
function pressed(s, value) {
  $(s).setAttribute('aria-pressed', value)
}
function tab(value) {
  for (const b of all('[data-tab]')) {
    const on = b.dataset.tab === value
    b.setAttribute('aria-pressed', on)
    $('#' + b.dataset.tab).hidden = !on
  }
  $('#dashboard').scrollTop = 0
}
function updateSettings() {
  const enabled = $('#adaptive').checked
  if (sim.adaptive !== enabled) sim.lights.clear()
  sim.adaptive = enabled
  const choice = $('#weather').value
  sim.weather = baseline.weather = choice === 'live' ? (sky?.factor ?? 1) : Number(choice)
  view.wet = sim.weather === 1 ? 0 : sim.weather < 0.6 ? 1 : 0.55
  view.dirty = true
}
async function updateWeather() {
  try {
    sky = await M.live.weather()
    $('#sky').textContent = sky.degrees + '° ' + sky.text
    $('#sky').title = 'Weather in Tirana at ' + sky.time + ', from Open-Meteo'
  } catch {
    $('#sky').textContent = sky ? $('#sky').textContent : 'Weather offline'
  }
  $('#weather').options[0].text = sky ? 'Live: ' + sky.text : 'Live'
  if ($('#weather').value === 'live') updateSettings()
}
// The city's own clock, in seconds since midnight
const cityTime = () => sim.offset + sim.t
const behind = () => {
  const d = (M.localSeconds() - cityTime()) % 86400
  return d > 43200 ? d - 86400 : d < -43200 ? d + 86400 : d
}
function goLive() {
  const d = behind()
  sim.offset += d
  baseline.offset += d
  rate = 1
  all('[data-rate]').forEach((a) => a.setAttribute('aria-pressed', a.dataset.rate === '1'))
  if (!running) togglePlay()
  synced = true
  accumulator = 0
  showSync()
}
function showSync() {
  const live = synced && running
  $('#live').setAttribute('aria-pressed', live)
  $('#clockName').textContent = live ? 'Simulation' : 'Simulation'
  $('#runState').textContent = !running ? 'Paused' : live ? 'Simulation · Tirana time' : 'Fast forward'
}
// More cars in the rush hour, few at night. It follows the city's clock, so at 10x you can watch a rush hour build up
function followDay(now = false) {
  if (!$('#rhythm').checked) return
  const n = M.live.cars(cityTime(), M.live.day())
  const step = now ? Infinity : 40,
    have = sim.cars.length
  const next = Math.abs(n - have) <= step ? n : have + Math.sign(n - have) * step
  $('#demand').value = n
  $('#quantity').value = num(n)
  if (next === have) return
  sim.setCount(next)
  baseline.setCount(next)
}
function createRuns() {
  stopTracking()
  view.dispatch = null
  if ($('#rhythm').checked) $('#demand').value = M.live.cars(M.localSeconds(), M.live.day())
  const n = Number($('#demand').value)
  baseline = new M.Simulation(graph, trips, n)
  sim = new M.Simulation(graph, scenarioTrips || trips, n)
  sim.offset = baseline.offset = M.localSeconds()
  synced = rate === 1 && running
  showSync()
  updateSettings()
  if (closed.size) sim.setClosures(new Set(closed.keys()))
  lastStats = -1
  accumulator = 0
  last = performance.now()
  refresh()
}
function refresh() {
  const t = new Date(Math.floor(cityTime() + 0.05) * 1000)
  $('#clock').textContent = t.toISOString().slice(11, 19)
  $('#stopped').textContent = num(sim.stopped)
  $('#speed').textContent = sim.speed.toFixed(1)
  $('#trips').textContent = num(sim.completed)
  $('#rerouted').textContent = num(sim.diversions)
  $('#quantity').value = num(Number($('#demand').value))
  const values = metrics()
  $('#values').innerHTML = values
    .map(([k, a, b]) => '<tr><td>' + k + '</td><td>' + a + '</td><td>' + b + '</td></tr>')
    .join('')
  const series = sim.history.length ? sim.history : [sim.speed]
  const line = series
    .map(
      (v, i) =>
        (i ? 'L' : 'M') + ((i + 90 - series.length) * 279) / 89 + ' ' + Math.max(2, 56 - v * 1.17),
    )
    .join('')
  $('#trace').setAttribute('d', line)
  $('#shade').setAttribute('d', line + 'L279 58L' + ((90 - series.length) * 279) / 89 + ' 58Z')
  $('#closedCount').textContent = 'Closed roads · ' + uniqueClosures().length
  $('#hint').textContent =
    closed.size || sim.adaptive
      ? sim.stranded +
        ' cut off · ' +
        (sim.speed >= baseline.speed ? '+' : '') +
        (sim.speed - baseline.speed).toFixed(1) +
        ' km/h vs reference'
      : 'Try a closure to compare traffic.'
  view.volumes(sim)
}
function metrics() {
  return [
    ['Speed (km/h)', (s) => s.speed.toFixed(1)],
    ['Stopped', (s) => s.stopped],
    ['Trips done', (s) => s.completed],
    ['Rerouted', (s) => s.diversions],
    ['Cut off', (s) => s.stranded],
    ['Jams cleared', (s) => s.cleared],
    ['Delay (min)', (s) => (s.delay / 60).toFixed(1)],
  ].map(([label, get]) => [label, get(baseline), get(sim)])
}
function exportCSV() {
  const header = [
    'elapsed_s',
    'vehicles',
    'weather',
    'adaptive',
    'road_closures',
    'new_link',
    'metric',
    'reference',
    'scenario',
  ]
  const rows = metrics().map(([name, a, b]) => [
    sim.t.toFixed(1),
    sim.cars.length,
    $('#weather').selectedOptions[0].text,
    sim.adaptive,
    uniqueClosures().length,
    !!graph.proposal,
    name,
    a,
    b,
  ])
  const blob = new Blob([[header, ...rows].map((r) => r.join(',')).join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'tirana-' + Math.floor(sim.t) + 's.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function uniqueClosures() {
  return [...new Map([...closed.values()].map((r) => [r.name || r.id, r])).values()]
}
function related(r) {
  return r.name ? graph.names.get(r.name) || [r] : [r]
}
function center(roads) {
  const pts = roads.flatMap((r) => r.edges)
  const mid = pts[Math.floor(pts.length / 2)]?.from
  return mid || { x: roads[0].path[0], z: roads[0].path[1] }
}
const demoName = 'Rruga e Durrësit'
function applyClosure(road, undoAll = false) {
  if (busy) return
  busy = true
  const open = undoAll || closed.has(road.index)
  if (undoAll) closed.clear()
  else for (const r of related(road)) open ? closed.delete(r.index) : closed.set(r.index, r)
  notify('Recalculating routes…')
  setTimeout(() => {
    sim.setClosures(new Set(closed.keys()))
    view.overlay(
      'closed',
      [...closed.values()].map(M.roadPath),
      '#ff4560',
      19,
      1.7,
    )
    const demoClosed = closed.has(graph.names.get(demoName)[0].index)
    $('#demo').innerHTML =
      '<span data-icon="barrier">' +
      icon('barrier') +
      '</span>' +
      (demoClosed ? 'Reopen ' : 'Close ') +
      demoName
    $('#demo').classList.toggle('warn', demoClosed)
    busy = false
    last = performance.now()
    refresh()
    notify(
      open
        ? 'Network updated'
        : sim.diversions + ' vehicles rerouted · ' + sim.stranded + ' cut off',
    )
    if (mode === 'route' && points.length === 2) showRoute()
    else setMode('pick')
  }, 40)
}
function showRoad(r, fly = false) {
  closeInfo()
  focusRoad = r
  const group = related(r),
    pos = center(group)
  if (fly) view.move(pos.x, pos.z, 1.13)
  const meters = group.reduce((n, r) => n + length(r.edges) / (r.oneway ? 1 : 2), 0)
  const open = closed.has(r.index)
  const affected = sim.cars.filter((c) => group.includes(c.e.road))
  view.overlay(
    'selection',
    group.map(M.roadPath),
    '#ffd282',
    2.2,
    0.21,
  )
  const body =
    '<div class="meta">' +
    row('Mapped length', dist(meters)) +
    row('Direction', r.oneway ? 'One way' : 'Two way') +
    row(r.tagged ? 'Mapped lanes' : 'Estimated lanes', String(r.total)) +
    row(r.speedTag ? 'Mapped limit' : 'Estimated limit', r.limit + ' km/h') +
    row(
      'Mapped controls',
      new Set(group.flatMap((v) => v.edges.filter((e) => e.control).map((e) => e.control.id))).size,
    ) +
    row('Vehicles here', affected.length) +
    '</div>'
  sheet(
    r.name || 'Road ' + r.id,
    body +
      '<p>Changes affect all public segments of this street. The reference run stays open.</p><button class="action ' +
      (open ? '' : 'warn') +
      '" id="change">' +
      (open ? 'Reopen road' : 'Close road') +
      '</button><button class="wideButton" id="startHere">Start route here</button><button class="wideButton" id="look">View street detail</button>',
  )
  $('#look').onclick = () => {
    const e = r.edges[Math.floor(r.edges.length / 2)]
    streetCamera(e ? (e.from.x + e.to.x) / 2 : pos.x, e ? (e.from.z + e.to.z) / 2 : pos.z)
  }
  $('#change').onclick = () => applyClosure(r)
  $('#startHere').onclick = () => {
    setMode('route')
    routePoint(pos)
  }
}
// Regenerate itineraries in small batches so the interface can show progress.
async function experiment(a, b) {
  if (busy) return
  busy = true
  const add = !!a
  $('#boot').hidden = false
  await stage(0, add ? 'Testing a new connection…' : 'Restoring the street network…')
  if (add) {
    graph.link(a, b)
    const alternatives = []
    linkUsers = 0
    for (let i = 0; i < trips.length; i++) {
      const t = trips[i],
        path = graph.route(t.a, t.b)
      const uses = path && path.some((e) => e.road.index === -1)
      if (uses) linkUsers++
      alternatives.push(uses ? { ...t, path, length: length(path) } : t)
      if (i % 45 === 0)
        await stage((4 * i) / trips.length, 'Testing route ' + (i + 1) + ' of ' + trips.length + '…')
    }
    scenarioTrips = alternatives
  } else {
    graph.unlink()
    scenarioTrips = null
    linkUsers = 0
  }
  view.overlay('link', add ? [graph.proposal.path] : [], '#c58cff', 22, 1.5)
  $('#undoLink').hidden = !add
  $('#linkStatus').hidden = !add
  $('#linkStatus').textContent =
    linkUsers + ' of ' + trips.length + ' base itineraries use the proposed connection before closures.'
  setMode('pick')
  createRuns()
  tab('compare')
  panel(true)
  $('#boot').hidden = true
  busy = false
  notify(add ? 'Proposed link added · ' + linkUsers + ' itineraries changed' : 'Proposed road removed')
}
function manage() {
  closeInfo()
  const list = uniqueClosures()
  sheet(
    'Road closures',
    '<p>Tap the map or search by street name to inspect a road.</p><div class="list">' +
      list
        .map(
          (r, i) =>
            '<button data-open="' +
            i +
            '">' +
            safe(r.name || 'Road ' + r.id) +
            '<small>Reopen</small></button>',
        )
        .join('') +
      '</div><button id="newBlock" class="action">Choose a road</button>' +
      (list.length ? '<button id="clear" class="wideButton">Reopen all roads</button>' : ''),
  )
  all('[data-open]').forEach((b) => (b.onclick = () => applyClosure(list[Number(b.dataset.open)])))
  $('#newBlock').onclick = () => setMode('close')
  if ($('#clear')) $('#clear').onclick = () => applyClosure(null, true)
}
function setMode(value) {
  stopTracking()
  mode = value
  closeInfo()
  view.dispatch = null
  points.length = 0
  view.overlay('route', [], 0, 0, 0)
  view.overlay('reference', [], 0, 0, 0)
  $('#map').classList.toggle('aim', value !== 'pick')
  all('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === value))
  if (value === 'close') notify('Select a street on the map or use search.')
  if (value === 'route') notify('Pick a starting point on the map.')
  updateLabels()
}
function routePoint(v) {
  if (points.length === 2) setMode('route')
  const n = graph.nearest(v.x, v.z)
  if (!n) return
  if (points[0] === n) {
    notify('Choose a different destination.')
    return
  }
  points.push(n)
  updateLabels()
  if (points.length === 1) notify('Pick a destination on the map.')
  else showRoute()
}
function showRoute() {
  view.dispatch = null
  const [a, b] = points
  const reference = graph.route(a, b, new Set([-1]))
  const route = graph.route(a, b, new Set(closed.keys()))
  view.overlay('reference', (reference || []).map(M.edgePath), '#ffd179', 21, 2.2, 0.8)
  view.overlay('route', (route || []).map(M.edgePath), '#4bdbff', 13, 2.6)
  const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }
  view.move(mid.x, mid.z, Math.min(1.5, 1050 / Math.max(200, M.distance(a, b))))
  let desc = route
    ? '<div class="meta">' +
      row('Route', dist(length(route))) +
      row('Free-flow time', duration(eta(route) / sim.weather)) +
      row('Open network', reference ? dist(length(reference)) : 'Disconnected') +
      '</div><p>Cyan shows the available route. Gold shows any difference from the open network.</p>'
    : '<p>No connecting route in this extract. Try another point or reopen a road.</p>'
  if (route) desc += '<button id="dispatch" class="action">Dispatch emergency vehicle</button>'
  if (!graph.proposal)
    desc +=
      '<button class="wideButton" id="propose">Test a direct road from A to B</button><p>Experimental 50 km/h link with no intermediate junctions. Starts a new comparison.</p>'
  sheet(
    'Route A → B',
    desc +
      '<p>Estimated from model speeds, without queues or turn restrictions.</p><button class="action" id="again">Plan another route</button>',
  )
  if ($('#propose')) $('#propose').onclick = () => experiment(a, b)
  if (route)
    $('#dispatch').onclick = () => {
      const factor = 1.35 * sim.weather
      view.dispatch = { started: sim.t, path: route, factor, duration: eta(route) / factor }
      if (!running) togglePlay()
      notify('Demo dispatch · ' + duration(view.dispatch.duration) + ' model time')
      if (small.matches) {
        $('#inspect').hidden = true
        view.move(mid.x, mid.z, view.zoom)
      }
      view.onArrival = () => notify('Emergency vehicle arrived at B.')
    }
  $('#again').onclick = () => setMode('route')
}
function pick(p) {
  if (!monitor.panel.hidden && mode === 'pick') {
    const hit = monitor.hits.find(([x, y]) => Math.abs(x - p.x) < 14 && Math.abs(y - p.y) < 17)
    if (hit) {
      monitor.list = null
      monitor.select(hit[2])
      return
    }
  }
  if (mode === 'route') {
    routePoint(view.world(p.x, p.y))
    return
  }
  const { building, road } = view.pick(p, mode === 'pick')
  if (building) {
    closeInfo()
    const [h, source, path, name] = building
    view.overlay('selection', [[...path, ...path.slice(0, 2)]], '#72ffe4', 3, h + 0.5)
    sheet(
      name || 'Building footprint',
      '<div class="meta">' +
        row('Height', h + ' m') +
        row('Source', ['Model estimate', 'Mapped floor count', 'Mapped height'][source]) +
        '</div><p>Heights use OSM metres where available, then 3.15 m per mapped floor. Remaining buildings use an estimate based on footprint and type.</p>',
    )
  } else if (road?.index === -1) {
    panel(true)
    tab('compare')
  } else if (road) showRoad(road)
  else {
    closeInfo()
    if (mode === 'close') notify('No public road here. Try closer to a street.')
  }
}
function initSearch() {
  const seen = new Set()
  for (const [name, x, z] of [...landmarks, ...CITY.places.map(([x, z, n]) => [n, x, z])]) {
    if (seen.has(name)) continue
    seen.add(name)
    locations.push({ name, x, z, key: fold(name) })
  }
  for (const [name, roads] of graph.names) {
    if (roads.some((r) => r.edges.length))
      locations.push({ name, key: fold(name), road: roads.find((r) => r.edges.length) })
  }
  const input = $('#search'),
    list = $('#results')
  function search() {
    const value = fold(input.value.trim())
    const results = value
      ? locations
          .filter((l) => l.key.includes(value))
          .sort((a, b) => a.key.indexOf(value) - b.key.indexOf(value))
          .slice(0, 8)
      : [locations.find((l) => l.name === demoName), ...locations.slice(0, 5)]
    if (small.matches) panel(false)
    $('#inspect').hidden = true
    list.hidden = false
    input.setAttribute('aria-expanded', 'true')
    list.innerHTML = results.length
      ? results
          .map(
            (r, i) =>
              '<button data-hit="' +
              i +
              '">' +
              safe(r.name) +
              '<small>' +
              (r.road ? 'Street' : 'Place') +
              '</small></button>',
          )
          .join('')
      : '<p>No match. Try “Durrësit” or “Blloku”.</p>'
    for (const b of all('[data-hit]'))
      b.onclick = () => {
        const r = results[b.dataset.hit]
        input.value = ''
        input.blur()
        closeInfo()
        if (mode === 'route') {
          const pos = r.road ? center(related(r.road)) : r
          view.move(pos.x, pos.z, 1.4)
          routePoint(pos)
        } else if (r.road) showRoad(r.road, true)
        else {
          setMode('pick')
          view.move(r.x, r.z, 1.5)
        }
      }
  }
  input.onfocus = search
  input.oninput = search
  input.onclick = search
  input.onkeydown = (e) => {
    if (e.key === 'Enter') list.querySelector('button')?.click()
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      list.querySelector('button')?.focus()
    }
  }
  list.onkeydown = (e) => {
    if (e.key === 'ArrowDown') e.target.nextElementSibling?.focus()
    if (e.key === 'ArrowUp') (e.target.previousElementSibling || input).focus()
  }
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.lookup')) {
      list.hidden = true
      input.setAttribute('aria-expanded', 'false')
    }
  })
}
function updateLabels() {
  const group = $('#markers')
  if (!view) return
  const occupied = []
  const pins = []
  const add = (name, x, z, type, index) => {
    const [a, b] = view.project(x, z, 6)
    const width = name.length * 6 + 32
    if (
      !type &&
      ((small.matches && a > view.w - width / 2 - 70 && b > view.h - 405) ||
        (a < width / 2 + 72 && b < 284) ||
        a < width / 2 ||
        a > view.w - width / 2 ||
        b < 42 ||
        b > view.h - 40 ||
        occupied.some(([u, v, w]) => Math.abs(u - a) < (width + w) / 2 + 10 && Math.abs(b - v) < 44))
    )
      return
    occupied.push([a, b, width])
    pins.push(
      '<button class="pin ' +
        type +
        '" data-pin="' +
        index +
        '" style="left:' +
        a.toFixed(1) +
        'px;top:' +
        b.toFixed(1) +
        'px">' +
        safe(name) +
        '</button>',
    )
  }
  points.forEach((n, i) => add(i ? 'B' : 'A', n.x, n.z, 'dest', -1 - i))
  if (view.layers.labels && mode === 'pick') {
    landmarks.forEach(([name, x, z], i) => add(name, x, z, '', i))
  }
  group.innerHTML = pins.join('')
  for (const b of group.children)
    b.onclick = () => {
      const i = Number(b.dataset.pin)
      const p = i >= 0 ? landmarks[i] : ['', points[-i - 1].x, points[-i - 1].z]
      view.move(p[1], p[2], Math.min(5, view.zoom * 1.6))
    }
  $('#compass svg').style.transform = 'rotate(' + view.yaw + 'deg)'
  $('#tilt').textContent = view.pitch > 85 ? '3D' : '2D'
  const meters = [10, 20, 50, 100, 200, 500, 1000].find((n) => n / view.mpp > 40) || 1000
  $('#measure').textContent = dist(meters)
  $('.scale div').style.width = meters / view.mpp + 'px'
}
function layers() {
  if ($('#layers').classList.contains('active')) {
    closeInfo()
    return
  }
  setMode('pick')
  const labels = {
    people: 'Pedestrians',
    buildings: '3D buildings',
    traffic: 'Moving vehicles',
    heat: 'Road speeds',
    stops: 'Bus stops',
    labels: 'Landmarks',
  }
  sheet(
    'Map layers',
    Object.entries(labels)
      .map(
        ([key, label]) =>
          '<div class="setting"><label for="l-' +
          key +
          '">' +
          label +
          '</label><input id="l-' +
          key +
          '" type="checkbox" data-layer="' +
          key +
          '" ' +
          (view.layers[key] ? 'checked' : '') +
          '></div>',
      )
      .join('') +
      '<p>Bus stops are mapped locations. Blue vehicles represent simulated buses, without real timetables.</p>',
  )
  $('#layers').classList.add('active')
  all('[data-layer]').forEach(
    (el) =>
      (el.onchange = () => {
        view.layers[el.dataset.layer] = el.checked
        view.dirty = true
        $('.legend').hidden = !view.layers.heat || view.street.props.visible
        view.volumes(sim)
      }),
  )
}
function togglePlay() {
  running = !running
  $('#play span').innerHTML = icon(running ? 'pause' : 'play')
  $('#play').setAttribute('aria-label', running ? 'Pause simulation' : 'Play simulation')
  if (!running) synced = false
  showSync()
  $('.run').classList.toggle('paused', !running)
}
function controls() {
  view.onPick = (p) => {
    pick(p)
    // On a phone the card covers the lower half, so bring the tapped place up
    if (!phone.matches || $('#inspect').hidden || p.y < view.h * 0.42) return
    const at = view.world(p.x, p.y),
      to = view.world(p.x, view.h * 0.3)
    view.move(view.target.x + at.x - to.x, view.target.z + at.z - to.z)
  }
  $('#info').onclick = () => $('#about').showModal()
  $('#dismiss').onclick = () => $('#about').close()
  $('#local').onclick = () => {
    syncSun = !syncSun
    pressed('#local', syncSun)
    if (syncSun) {
      autoLight = false
      $('#auto').checked = false
      $('#solar').textContent = ''
      wallTick = -1
    }
    notify(syncSun ? 'Using estimated daylight in Tirana' : 'Keeping current lighting')
  }
  $('#theme').onclick = () => {
    syncSun = false
    pressed('#local', false)
    autoLight = false
    $('#solar').textContent = ''
    $('#auto').checked = false
    const newNight = !view.night
    view.theme(newNight)
    $('#theme .wide').textContent = newNight ? 'Daylight' : 'Night'
    $('#theme [data-icon]').innerHTML = icon(newNight ? 'sun' : 'moon')
  }
  $('#play').onclick = togglePlay
  $('#live').onclick = goLive
  $('#rhythm').onchange = () => followDay(true)
  $('#restart').onclick = () => {
    createRuns()
    notify('Restarted at Tirana time with current settings.')
  }
  $('#collapse').onclick = () => panel(false)
  $('#togglePanel').onclick = () => panel(true)
  $('#layers').onclick = layers
  $('#manage').onclick = manage
  $('#demo').onclick = () => {
    const r = graph.names.get(demoName)[0]
    const pos = center(related(r))
    view.move(pos.x, pos.z, 1.03)
    if (small.matches) panel(false)
    applyClosure(r)
  }
  $('#export').onclick = exportCSV
  $('#undoLink').onclick = () => experiment()
  $('#auto').onchange = (e) => {
    autoLight = e.target.checked
    if (autoLight) {
      syncSun = false
      pressed('#local', false)
    }
    if (autoLight) lighting(Math.floor(sim.t))
    else $('#solar').textContent = ''
  }
  $('#demand').oninput = (e) => {
    $('#rhythm').checked = false
    $('#quantity').value = num(Number(e.target.value))
  }
  $('#demand').onchange = () => {
    createRuns()
    notify('Demand changed. Both runs restarted.')
  }
  $('#adaptive').onchange = () => {
    updateSettings()
    view.dirty = true
    refresh()
  }
  $('#weather').onchange = () => {
    updateSettings()
    if (mode === 'route' && points.length === 2) showRoute()
    notify('Cars drive at ' + Math.round(sim.weather * 100) + '% of their usual speed')
  }
  all('[data-tab]').forEach((b) => (b.onclick = () => tab(b.dataset.tab)))
  all('[data-tool]').forEach(
    (b) =>
      (b.onclick = () => {
        if (small.matches) panel(false)
        setMode(b.dataset.tool)
      }),
  )
  all('[data-rate]').forEach(
    (b) =>
      (b.onclick = () => {
        rate = Number(b.dataset.rate)
        synced = rate === 1 && running && Math.abs(behind()) < 2
        showSync()
        all('[data-rate]').forEach((a) => a.setAttribute('aria-pressed', a === b))
      }),
  )
  $('#in').onclick = () => view.scale(1.4)
  $('#out').onclick = () => view.scale(1 / 1.4)
  $('#rotate').onclick = () => {
    view.turning = !view.turning
    pressed('#rotate', view.turning)
    notify(view.turning ? 'Drag to turn and tilt. Press again to move the map' : 'Drag to move the map')
  }
  $('#compass').onclick = () => {
    view.yaw = 0
    view.update()
  }
  $('#tilt').onclick = () => {
    view.pitch = view.pitch > 85 ? 52 : 89.99
    view.update()
  }
  $('#track').onclick = () => {
    if (follow) {
      stopTracking()
      return
    }
    const { x, z } = view.target
    const score = (c) =>
      Math.hypot(c.e.from.x + c.d * c.e.dx - x, c.e.from.z + c.d * c.e.dz - z) + (c.v < 1 ? 60 : 0)
    const car = sim.cars.filter((c) => !c.blocked).sort((a, b) => score(a) - score(b))[0]
    if (!car) {
      notify('No available vehicles')
      return
    }
    setMode('pick')
    panel(false)
    follow = { car, done: car.done }
  }
  view.onPan = stopTracking
  $('#map').addEventListener('keydown', () => view.turning || stopTracking())
  $('#map').addEventListener('wheel', stopTracking, { passive: true })
  $('#street').onclick = () => {
    if (view.zoom > 6) {
      resetCamera()
    } else streetCamera(73, 404)
  }
  $('#home').onclick = () => {
    view.turning = false
    pressed('#rotate', false)
    setMode('pick')
    resetCamera()
  }
  window.onresize = () => view.resize()
  small.onchange = () => {
    panel(!small.matches)
    view.resize()
  }
  document.onkeydown = (e) => {
    if ($('#about').open || busy) return
    if (e.key === 'Escape') {
      setMode('pick')
      $('#search').blur()
      if (small.matches) panel(false)
    }
    if (e.target.matches('input,select,textarea')) return
    if (e.key === '/') {
      e.preventDefault()
      $('#search').focus()
    }
    if (e.key === ' ' && !e.target.matches('button')) {
      e.preventDefault()
      togglePlay()
    }
  }
}
let follow = null
// --- Driving ---
let drive = null,
  cityMap = null
function startDrive() {
  // Traffic and the driver must use the same clock, even after a 10x simulation.
  if (!running) togglePlay()
  if (rate !== 1) {
    rate=1
    accumulator=0
    all('[data-rate]').forEach(a=>a.setAttribute('aria-pressed',a.dataset.rate==='1'))
    showSync()
  }
  setMode('pick')
  stopTracking()
  if (small.matches) panel(false)
  drive ||= new M.Drive(view, dashboard)
  document.body.classList.add('driving')
  view.resize()
  $('#hud').hidden = false
  $('#goal').innerHTML =
    '<option value="">Where to?</option>' + landmarks.map((l, i) => '<option value="' + i + '">' + safe(l[0]) + '</option>').join('')
  $('#keys').style.opacity = 1
  setTimeout(() => ($('#keys').style.opacity = 0), 9000)
  drive.start(sim)
  pressed('#self', false)
  pressed('#mode', !drive.easy)
  $('#mode b').textContent=drive.easy?'Assisted':'Realistic'
  $('#map').focus({ preventScroll: true })
}
function stopDrive() {
  if (!drive?.on) return
  drive.stop()
  if (new URLSearchParams(location.search).get('drive')==='1') {
    location.href='index.html#x='+Math.round(drive.x)+'&z='+Math.round(drive.z)+'&zom=2.15&lang='+(new URLSearchParams(location.search).get('lang')==='en'?'en':'sq')
    return
  }
  document.body.classList.remove('driving')
  if (cityMap?.open) cityMap.show(false)
  $('#hud').hidden = true
  view.overlay('guide', [], 0, 0, 0)
  $('#map').blur()
  view.resize()
  view.pitch = 49
  view.move(drive.x, drive.z, small.matches ? 14 : 9)
  last = performance.now()
}
function driveControls() {
  $('#drive').onclick = startDrive
  $('#leave').onclick = stopDrive
  $('#goal').onchange = (e) => {
    if (e.target.value === '') drive.cancel()
    else drive.go(...landmarks[e.target.value])
    e.target.blur()
  }
  const self = () => {
    drive.self = !drive.self
    drive.say(drive.self ? 'The car drives itself. Steer to take over' : 'You are driving again')
  }
  const camera = () => {
    drive.camera = { chase: 'driver', driver: 'high', high: 'chase' }[drive.camera]
  }
  const mode = () => {
    drive.mode()
    pressed('#mode', !drive.easy)
  $('#mode b').textContent=drive.easy?'Assisted':'Realistic'
  }
  $('#mode').onclick = (e) => (mode(), e.currentTarget.blur())
  $('#self').onclick = (e) => (self(), e.currentTarget.blur())
  const big = () => {
    if (!cityMap) {
      cityMap = new M.BigMap(view, landmarks, (...to) => {
        drive.go(...to)
        cityMap.show(false)
      })
    }
    drive.keys.clear()
    cityMap.show(!cityMap.open)
  }
  $('#miniOpen').onclick = big
  $('#camera').onclick = (e) => (camera(), e.currentTarget.blur())
  $('#sound').onclick = (e) => {
    drive.loud = !drive.loud
    if (drive.loud) drive.sound.start()
    pressed('#sound', drive.loud)
    e.currentTarget.blur()
  }
  const used = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']
  addEventListener(
    'keydown',
    (e) => {
      if (!drive?.on || e.target.matches('select') || e.ctrlKey || e.metaKey) return
      e.stopPropagation()
      if (cityMap?.open) {
        if (['Escape', 'KeyM'].includes(e.code)) cityMap.show(false)
        return
      }
      if (used.includes(e.code)) {
        drive.keys.add(e.code)
        e.preventDefault()
      }
      if (e.repeat) return
      if (e.code === 'Escape') stopDrive()
      if (e.code === 'KeyC') camera()
      if (e.code === 'KeyP') self()
      if (e.code === 'KeyM') big()
      if (e.code === 'KeyT') mode()
      if (e.code === 'KeyV') drive.world.mine.colour()
      if (e.code === 'KeyG') {
        drive.motion.auto = !drive.motion.auto
        drive.say(drive.motion.auto ? 'Automatic gears' : 'Gears by hand: E up, Q down')
      }
      if (e.code === 'KeyE') drive.motion.change(1)
      if (e.code === 'KeyQ') drive.motion.change(-1)
      if (e.code === 'KeyR') drive.rescue()
      if (e.code === 'KeyH') drive.sound.horn(true)
    },
    true,
  )
  addEventListener('keyup', (e) => {
    if (!drive) return
    drive.keys.delete(e.code)
    if (e.code === 'KeyH') drive.sound.horn(false)
  })
  addEventListener('blur', () => {
    if(!drive?.on) return
    drive.keys.clear()
    Object.assign(drive.touch,{gas:0,brake:0,steer:0})
    drive.sound.horn(false)
  })
  // Look around: drag anywhere on the picture. It turns back by itself
  const map = $('#map')
  let from = null
  for (const [name, f] of [
    ['pointerdown', (e) => (from = { x: e.clientX, look: drive.look, id: e.pointerId })],
    ['pointermove', (e) => from?.id === e.pointerId && ((drive.look = from.look + (e.clientX - from.x) * 0.008), (drive.looked = performance.now()))],
    ['pointerup', () => (from = null)],
    ['pointercancel', () => (from = null)],
    ['wheel', () => {}],
  ])
    map.addEventListener(
      name,
      (e) => {
        if (!drive?.on) return
        e.stopImmediatePropagation()
        if (e.cancelable && name === 'wheel') e.preventDefault()
        f(e)
      },
      { capture: true, passive: false },
    )
  // Thumb controls
  const pad = $('#pad'),
    knob = pad.firstElementChild
  let thumb = null
  const steer = (e) => {
    const k = Math.max(-1, Math.min(1, (e.clientX - thumb.x) / 50))
    drive.touch.steer = Math.sign(k) * Math.abs(k) ** 1.5
    knob.style.transform = 'translateX(' + k * 48 + 'px)'
  }
  pad.onpointerdown = (e) => {
    const b = pad.getBoundingClientRect()
    pad.setPointerCapture(e.pointerId)
    thumb = { id: e.pointerId, x: b.left + b.width / 2 }
    steer(e)
  }
  pad.onpointermove = (e) => thumb?.id === e.pointerId && steer(e)
  pad.onpointerup = pad.onpointercancel = () => {
    thumb = null
    drive.touch.steer = 0
    knob.style.transform = ''
  }
  for (const id of ['gas', 'brake']) {
    const b = $('#' + id),
      set = (v) => {
        drive.touch[id] = v
        b.classList.toggle('down', !!v)
      }
    b.onpointerdown = (e) => (b.setPointerCapture(e.pointerId), set(1))
    b.onpointerup = b.onpointercancel = () => set(0)
  }
  for (const el of [pad, $('#gas'), $('#brake')]) {
    el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false })
    el.oncontextmenu = (e) => e.preventDefault()
  }
}
// --- Map styles ---
function mapStyle(name, year) {
  const photo = name === 'photo'
  if (photo) {
    view.photo ||= new M.Photo(view, (state) => {
      if (state !== 'blocked') return
      mapStyle('real')
      notify('This window does not let the photos through. Open the file in Chrome to see them. Here is the textured style instead.', 7000)
    })
    if (year || view.look !== 'photo') view.photo.start(year)
  } else view.photo?.stop()
  const y = view.photo?.year
  view.style(name, photo && Number(y) < 2007)
  all('[data-style]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.style === name))
  all('[data-year]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.year === y))
  $('#years').hidden = !photo
  $('#photoCredit').hidden = !photo
  $('#photoCredit').innerHTML = photo ? ' · Photo ' + y + ' © <a href="https://geoportal.asig.gov.al/en" target="_blank" rel="noopener">ASIG</a>' : ''
}
function styleControls() {
  if (window.PHOTOS === false) {
    $('[data-style=photo]').remove()
    $('.photoText').remove()
  }
  $('#years').innerHTML = M.Photo.YEARS.map((y) => '<button data-year="' + y + '">' + y + '</button>').join('')
  all('[data-style]').forEach((b) => (b.onclick = () => mapStyle(b.dataset.style)))
  all('[data-year]').forEach((b) => (b.onclick = () => mapStyle('photo', b.dataset.year)))
}
const ARROWS = {
  ahead: 'M12 21V4m-6 6 6-6 6 6',
  right: 'M6 21v-8a4 4 0 0 1 4-4h9m-5-5 5 5-5 5',
  left: 'M18 21v-8a4 4 0 0 0-4-4H5m5-5L5 9l5 5',
  back: 'M17 21V9a5 5 0 0 0-10 0v8m-4-4 4 4 4-4',
}
function dashboard(d, now) {
  if (drive.look && now - drive.looked > 1600) drive.look *= 0.92
  const kmh = Math.round(d.speed * 3.6)
  if(kmh>4 && $('#keys').style.opacity==='1') $('#keys').style.opacity=0
  if ($('#kmh').textContent !== String(kmh)) $('#kmh').textContent = kmh
  const talk = now < d.until
  if ($('#say').classList.contains('on') !== talk) $('#say').classList.toggle('on', talk)
  if (talk && $('#say').textContent !== d.message) $('#say').textContent = d.message
  const m = d.motion
  $('#revs .now').style.strokeDasharray = Math.min(100, (m.rpm / M.CAR.red) * 100).toFixed(1) + ' 200'
  $('#revs').classList.toggle('high', m.rpm > M.CAR.red * 0.88)
  const gear = m.gear < 0 ? 'R' : d.speed < 0.3 && !d.gas ? 'N' : String(m.gear)
  if ($('#gear').textContent !== gear) $('#gear').textContent = gear
  if (now - (dashboard.at || 0) < 80) return
  dashboard.at = now
  pressed('#self', d.self)
  const r = d.edge.road
  $('#limit').textContent = r.limit
  $('#limit').title = r.speedTag ? 'Mapped speed limit' : 'Estimated speed limit'
  $('.kmh').classList.toggle('over', kmh > r.limit + 5)
  $('#where').textContent = d.offroad ? 'Off the road' : r.name || 'Street without a name'
  if (!d.goal && $('#goal').value !== '' && document.activeElement !== $('#goal')) $('#goal').value = ''
  const t = d.turn()
  $('#turn').hidden = !t
  if (t) {
    const kind = !t.angle ? 'ahead' : Math.abs(t.angle) > 2.6 ? 'back' : t.angle > 0 ? 'right' : 'left'
    $('#arrow').setAttribute('d', ARROWS[kind])
    $('#turnIn').textContent = t.d > 950 ? (t.d / 1000).toFixed(1) + ' km' : Math.max(10, Math.round(t.d / 10) * 10) + ' m'
    $('#turnTo').textContent = t.name || (kind === 'back' ? 'Turn around' : 'Turn ' + kind)
  }
  $('#tripLeft').textContent = d.goal ? dist(d.left()) + ' to ' + d.goal.name : ''
  miniMap(d)
}
function miniMap(d) {
  const c = $('#mini'),
    size = c.clientWidth
  if (!size) return
  const k = Math.min(devicePixelRatio, 2),
    g = c.getContext('2d')
  if (c.width !== size * k) c.width = c.height = size * k
  const RANGE = 165
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = view.night ? '#152234' : '#dfe3dc'
  g.fillRect(0, 0, c.width, c.height)
  g.translate(c.width / 2, c.height * 0.62)
  g.scale((c.width / 2 / RANGE) * 1.05, (c.width / 2 / RANGE) * 1.05)
  g.rotate(-d.angle - Math.PI / 2)
  g.translate(-d.x, -d.z)
  g.lineCap = g.lineJoin = 'round'
  const seen = new Set(),
    roads = [],
    water = []
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const cell = view.cells.get((Math.floor(d.x / 96) + i) * 1000 + Math.floor(d.z / 96) + j)
      if (!cell) continue
      for (const r of [...cell.flat, ...cell.decks]) if (!seen.has(r)) (seen.add(r), roads.push(r))
      for (const w of cell.ground) if (!seen.has(w)) (seen.add(w), water.push(w))
    }
  const path = (p) => {
    g.beginPath()
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1])
  }
  for (const [kind, p] of water) {
    if (kind === 'plaza') continue
    path(p)
    const blue = view.night ? '#17607a' : '#8cc7d3'
    if (kind === 'river' || kind === 'stream') ((g.strokeStyle = blue), (g.lineWidth = kind === 'river' ? 16 : 5), g.stroke())
    else ((g.fillStyle = kind === 'park' ? (view.night ? '#1a4a43' : '#b5d3a4') : blue), g.fill())
  }
  roads.sort((a, b) => b.rank - a.rank)
  for (const [pad, tint] of [
    [3.5, view.night ? '#0c1624' : '#aab0b3'],
    [0, view.night ? '#5b6f88' : '#ffffff'],
  ])
    for (const r of roads) {
      path(r.path)
      g.strokeStyle = tint
      g.lineWidth = Math.max(4.5, r.width) + pad
      g.stroke()
    }
  if (d.goal && d.route) {
    g.beginPath()
    g.moveTo(d.x, d.z)
    for (const e of d.route.slice(d.leg, d.leg + 60)) g.lineTo(e.to.x, e.to.z)
    g.strokeStyle = '#2f8dff'
    g.lineWidth = 9
    g.stroke()
  }
  for (const o of sim.cars) {
    if (o.blocked || o.parked) continue
    const e = o.e,
      x = e.from.x + e.dx * o.d,
      z = e.from.z + e.dz * o.d
    if (Math.abs(x - d.x) > 260 || Math.abs(z - d.z) > 260) continue
    g.fillStyle = o.v < 0.7 ? '#e5483c' : view.night ? '#ffe7a8' : '#3a4b5f'
    g.beginPath()
    g.arc(x, z, 4.2, 0, 7)
    g.fill()
  }
  g.translate(d.x, d.z)
  g.rotate(d.angle)
  g.fillStyle = '#ff3b30'
  g.strokeStyle = '#fff'
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(15, 0)
  g.lineTo(-10, 9.5)
  g.lineTo(-5, 0)
  g.lineTo(-10, -9.5)
  g.closePath()
  g.stroke()
  g.fill()
}
function stopTracking() {
  follow = null
  $('#track').textContent = 'Follow a vehicle'
}
function streetCamera(x, z) {
  setMode('pick')
  panel(false)
  view.pitch = 49
  view.yaw = -36
  view.move(x, z, small.matches ? 27 : 17)
}
function resetCamera() {
  stopTracking()
  view.pitch = 52
  view.yaw = -18
  view.move(small.matches ? 0 : 210, 160, small.matches ? 1.55 : 1)
}
// With cycle enabled one simulated minute represents one solar hour.
function lighting(second) {
  const hour = (8 + Math.floor(second / 60)) % 24
  const night = hour < 6 || hour >= 19
  if (view.night !== night) {
    view.theme(night)
    $('#theme .wide').textContent = night ? 'Daylight' : 'Night'
    $('#theme [data-icon]').innerHTML = icon(night ? 'sun' : 'moon')
  }
  $('#solar').textContent = String(hour).padStart(2, '0') + ':00'
}
// One error must never stop the picture
let trouble = 0
function animate(now) {
  requestAnimationFrame(animate)
  try {
    picture(now)
    trouble = 0
  } catch (error) {
    console.error(error)
    if (++trouble === 3 && drive?.on) {
      stopDrive()
      notify('Driving stopped because of an error: ' + error.message, 8000)
    }
  }
}
// How long pictures take while something moves. A slow computer gets fewer points, a fast one the full sharpness
const pace = { mean: 16, count: 0, last: 0 }
function measurePace(now) {
  const took = now - pace.last
  pace.last = now
  if (took > 250) return
  pace.mean += (took - pace.mean) * 0.07
  if (++pace.count % 40) return
  const had = view.sharp || 1
  if (pace.mean > 27) view.sharp = Math.max(0.55, had * 0.85)
  else if (pace.mean < 18 && pace.count % 240 === 0) view.sharp = Math.min(1, had * 1.12)
  if ((view.sharp || 1) !== had) view.resize()
}
function picture(now) {
  const wall = Math.floor(Date.now() / 1000)
  if (wall !== wallTick) {
    wallTick = wall
    $('#wall').textContent = M.civil()
    if (syncSun) {
      // Daylight follows the city's clock, also when it runs ahead
      const sun = M.sun(new Date(Date.now() - behind() * 1000))
      graph.solar = sun
      if (sun.night !== view.night) view.theme(sun.night)
      else if (wall % 20 === 0 || rate > 1) view.sun()
      $('#theme .wide').textContent = view.night ? 'Daylight' : 'Night'
      $('#theme [data-icon]').innerHTML = icon(view.night ? 'sun' : 'moon')
    }
  }
  const elapsed = Math.min(0.25, Math.max(0, (now - last) / 1000))
  last = now
  if (running && !busy) {
    if (synced) {
      // Keep up with the real clock, also after a slow picture. After a long break, jump
      const late = behind()
      if (Math.abs(late) > 30) goLive()
      else accumulator = Math.max(0, Math.min(3, late))
    } else accumulator += elapsed * rate
    const until = performance.now() + 60
    while (accumulator >= 0.2) {
      if (performance.now() > until) {
        accumulator = Math.min(accumulator, 0.4) // this computer is not fast enough for more
        break
      }
      sim.step()
      baseline.step()
      accumulator -= 0.2
    }
    const second = Math.floor(sim.t)
    if (second !== lastStats) {
      lastStats = second
      if (second % 2 === 0) followDay()
      refresh()
      if (autoLight) lighting(second)
    }
  }
  if (drive?.on) {
    if (drive.themed !== view.night) {
      if (drive.themed !== undefined) {
        view.street.furnish(drive.x, drive.z, 300, 60)
        drive.world.light(true)
      }
      drive.themed = view.night
    }
    if (drive.sim !== sim) drive.sim = sim
    // While you look at the map your car waits, unless it drives itself
    const map = cityMap?.open
    if (map) cityMap.draw(drive, sim, view.night)
    drive.frame(now, elapsed, Math.min(1, accumulator / 0.2), running && (!map || drive.self), map)
    return
  }
  view.roll(now)
  const track = $('#track')
  track.hidden =
    view.zoom <= 6 ||
    mode !== 'pick' ||
    !view.layers.traffic ||
    !$('#inspect').hidden ||
    !$('#results').hidden ||
    (small.matches && !$('#dashboard').hidden)
  if (follow) {
    const c = follow.car
    if (track.hidden || c.done !== follow.done || c.blocked) stopTracking()
    else if (now - lastDraw > 14 || view.dirty || !running) {
      const [x, z] = sim.position(c, Math.min(1, accumulator / 0.2))
      if (view.target.x !== x || view.target.z !== z) view.move(x, z)
      const label =
        (c.kind === 'bus' ? 'Bus ' : 'Car ') +
        (c.id + 1) +
        '  /  ' +
        Math.round(c.v * 3.6) +
        ' km/h  /  Stop following'
      if (track.textContent !== label) track.textContent = label
    }
  }
  const cameraKey = [
    view.target.x,
    view.target.z,
    view.pitch,
    view.yaw,
    view.zoom,
    view.w,
    view.h,
    view.layers.labels,
  ].join(':')
  if (cameraKey !== view.lastCamera) {
    view.lastCamera = cameraKey
    const lat = CITY.origin[0] - view.target.z / CITY.scale[1],
      lon = CITY.origin[1] + view.target.x / CITY.scale[0]
    const zoom = Math.max(11, Math.min(19, Math.round(Math.log2(117500 / view.mpp))))
    for (const link of all('.trafficLink'))
      link.href =
        'https://www.google.com/maps/@?api=1&map_action=map&layer=traffic&center=' +
        lat.toFixed(6) +
        '%2C' +
        lon.toFixed(6) +
        '&zoom=' +
        zoom
    $('#street').textContent = view.zoom > 6 ? 'City' : small.matches ? 'Street' : 'Street detail'
    $('.legend').hidden =
      !view.layers.heat ||
      view.mpp * Math.hypot(view.w, view.h / Math.sin((view.pitch * Math.PI) / 180)) < 1650
    updateLabels()
  }
  if (monitor.panel.hidden !== track.hidden) view.dirty = true
  // Moving the map: every picture. Otherwise 30 a second are enough for the cars
  const moving = view.dirty
  if (moving) {
    pace.moved = now
    // Coming from standing still: back to the size that this computer can move smoothly
    if (pace.still) {
      pace.still = false
      view.sharp = pace.fast
      if (pace.fast < 0.97) view.resize()
      pace.last = now
    } else measurePace(now)
  } else {
    pace.last = now
    if (!pace.still && now - (pace.moved || 0) > 350) {
      // Standing still: full sharpness
      pace.still = true
      pace.fast = view.sharp || 1
      if (pace.fast < 0.97) {
        view.sharp = 1
        view.resize()
        view.dirty = false
      }
    }
  }
  if (moving || (running && now - lastDraw > (follow || view.wet ? 15 : 30))) {
    monitor.draw(view, sim, !track.hidden)
    view.draw(sim, Math.min(1, accumulator / 0.2))
    if (view.more) view.dirty = true
    lastDraw = now
  }
}
async function stage(n, label) {
  $('#loading').textContent = label
  $('progress').value = n
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 5)))
}
async function boot() {
  await stage(1, 'Linking the street network…')
  graph = new M.Network(CITY)
  M.lift(graph)
  M.mobility.assign(graph)
  M.mobility.connect(graph)
  CITY.trees = M.plant(graph, CITY.trees)
  graph.solar = M.sun()
  M.setup(graph, CITY)
  monitor = new M.Monitor(graph, (x, z) => {
    streetCamera(x, z)
    view.move(x, z, small.matches ? 33 : 24)
  })
  trips = TRIPS.map((ids) => {
    const path = ids.map((id) => graph.edges[id])
    return { path, a: path[0].from, b: path.at(-1).to, length: length(path) }
  })
  await stage(2, 'Building ' + num(CITY.buildings.length) + ' footprints…')
  view = new M.CityView($('#map'), CITY, graph)
  M.loadLooks()
    .then(() => (view.dirty = true))
    .catch(() => {}) // without the pictures the walls stay plain
  await stage(3, 'Preparing the morning commute…')
  resetCamera()
  createRuns()
  initSearch()
  controls()
  driveControls()
  styleControls()
  panel(!small.matches)
  $('#coverage').textContent =
    'Tirana core · 12.5 × 10.7 km · ' +
    CITY.date +
    '. ' +
    num(CITY.buildings.length) +
    ' buildings, ' +
    num(graph.signals.length) +
    ' mapped signal nodes and ' +
    num(CITY.stops.length) +
    ' bus stops. ' +
    num(CITY.buildings.filter((b) => !b[1]).length) +
    ' heights estimated without mapped levels.'
  showSync()
  updateWeather()
  setInterval(updateWeather, 900000)
  $('#boot').hidden = true
  if (matchMedia('(pointer: coarse)').matches) notify('Drag with two fingers to turn and tilt the city', 5000)
  const launchQuery=new URLSearchParams(location.search)
  if(launchQuery.has('x')&&launchQuery.has('z')){
    const x=Number(launchQuery.get('x')),z=Number(launchQuery.get('z'))
    if(Number.isFinite(x)&&Number.isFinite(z)){
      view.move(x,z,4)
      if(launchQuery.get('drive')==='1'){
        view.target.x=x;view.target.z=z
        startDrive()
      }
    }
  }
  last = performance.now()
  requestAnimationFrame(animate)
}
boot().catch((err) => {
  console.error(err)
  const c = document.createElement('canvas')
  $('#loading').textContent =
    c.getContext('webgl2') || c.getContext('webgl')
      ? 'Could not start. Please reload the page.'
      : 'This page needs 3D graphics (WebGL), and your browser has it turned off.'
  $('progress').hidden = true
})
