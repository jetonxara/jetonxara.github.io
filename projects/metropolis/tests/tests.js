// node tests/tests.js            checks the heights, the live data and 30 minutes of traffic (about 6 minutes)
// node tests/tests.js --long     the same with 60 minutes and routes the signals were not tuned on
const fs = require('fs'),
  path = require('path'),
  root = path.join(__dirname, '..')
globalThis.window = globalThis
for (const f of ['data/city-1', 'data/city-2', 'data/city-3', 'data/city-4', 'data/policy', 'data/trips', 'js/network', 'js/heights', 'js/traffic', 'js/live'])
  (0, eval)(fs.readFileSync(path.join(root, f + '.js'), 'utf8'))
const M = Metropolis,
  long = process.argv.includes('--long')
let passed = 0
const check = (ok, what) => {
  if (!ok) {
    console.error('FAILED: ' + what)
    process.exit(1)
  }
  passed++
}
// 1. Roads that cross without meeting must be far enough apart, and roads must not have steps
const graph = new M.Network(CITY)
M.lift(graph)
check(graph.grades.length > 100, 'crossings were found')
for (const c of graph.grades) {
  const at = (e) => M.height(e, Math.hypot(c.x - e.from.x, c.z - e.from.z))
  check(at(c.up) - at(c.low) > 4.5, `clearance of ${c.up.road.name} over ${c.low.road.name}`)
}
for (const e of graph.edges) if (e.from.y > M.CLEAR + 0.01 || e.from.y < -15) check(false, 'no road is higher than one level or deeper than three')
const steep = graph.edges.filter((e) => e.high && e.length > 12 && Math.abs(e.to.y - e.from.y) / e.length > 0.12)
check(steep.length < 60, `${steep.length} steep pieces`)
const flat = graph.flat.reduce((n, r) => n + r.edges.length, 0) + graph.decks.reduce((n, r) => n + r.edges.length, 0)
check(flat === graph.edges.length, 'every piece of road is drawn once')
// Walls and railings: none may stand on a road that passes at the same height
class Stub { setAttribute() {} }
globalThis.THREE = { BufferGeometry: Stub, Float32BufferAttribute: Stub, ShaderMaterial: Stub, Mesh: Stub, DoubleSide: 2 }
M.air = {}
;(0, eval)(fs.readFileSync(path.join(root, 'js/decks.js'), 'utf8'))
M.decks(graph)
let points = 0,
  wrong = 0
for (const [a, b, ya, yb] of graph.walls) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2])
  for (let s = 0.4; s < l; s += 0.8) {
    const k = s / l,
      x = a[0] + (b[0] - a[0]) * k,
      z = a[2] + (b[2] - a[2]) * k
    points++
    if (graph.over(x, z).some((o) => Math.abs(o.side) < o.e.road.width / 2 - 0.3 && Math.abs(o.h - (ya + (yb - ya) * k)) < 1.5)) wrong++
  }
}
check(points > 50000 && wrong <= 5, `${wrong} of ${points} wall points stand on a road`)
const trees = M.plant(graph, CITY.trees)
check(trees.length > CITY.trees.length * 0.9 && !trees.some(([x, z]) => graph.over(x, z).some((o) => Math.abs(o.side) < o.e.road.width / 2)), 'no tree stands in a lane')
// 2. The time of day and the weather
check(M.live.cars(8 * 3600, 2) === 2200 && M.live.cars(3 * 3600, 2) <= 150, 'rush hour and night')
check(M.live.cars(8 * 3600, 0) < 1000, 'Sunday morning is quiet')
const sky = (code, rain) => M.live.read({ current: { time: '2026-12-23T14:00', interval: 900, temperature_2m: 9.4, precipitation: rain, weather_code: code } })
check(sky(0, 0).factor === 1 && sky(61, 0.3).factor === 0.76 && sky(65, 3).factor === 0.53 && sky(61, 0.3).text === 'Rain', 'weather')
// 3. Traffic keeps moving, also when it is very busy
const given = TRIPS.map((ids) => {
  const p = ids.map((i) => graph.edges[i])
  return { path: p, a: p[0].from, b: p.at(-1).to, length: p.reduce((n, e) => n + e.length, 0) }
})
const minutes = long ? 60 : 30
for (const [name, trips] of long ? [['given routes', given], ['new routes', M.demand(graph, 360, 4711)]] : [['given routes', given]])
  for (const cars of [1200, 1800, 2400, 3000]) {
    const done = []
    for (const adaptive of [false, true]) {
      const s = new M.Simulation(graph, trips, cars)
      s.adaptive = adaptive
      for (let i = 0; i < 300 * minutes; i++) s.step()
      let mean = 0
      for (const v of s.history) mean += v / s.history.length
      check(mean > 5, `${cars} cars still move after ${minutes} minutes: ${mean.toFixed(1)} km/h`)
      check(s.stranded === 0 && s.cars.length === cars, 'no car is lost')
      done.push(`${mean.toFixed(1)} km/h, ${s.completed} trips, ${s.cleared} moved out of jams`)
    }
    console.log(`${name}, ${cars} cars: fixed signals ${done[0]} | learned signals ${done[1]}`)
  }
// 4. Closing a street never leaves cars without a way
{
  const s = new M.Simulation(graph, given, 1200),
    street = new Set(graph.names.get('Rruga e Durrësit').map((r) => r.index))
  for (let i = 0; i < 300; i++) s.step()
  const before = s.delay
  s.setClosures(street)
  check(s.stranded === 0 && s.diversions > 0, `${s.stranded} cars cut off after a closure`)
  for (let i = 0; i < 1500; i++) s.step()
  check(s.delay > before && s.completed > 0, 'the city goes on')
  s.setClosures(new Set())
  for (let i = 0; i < 300; i++) s.step()
  s.setCount(300)
  s.setCount(900)
  for (let i = 0; i < 600; i++) s.step()
  check(s.cars.length === 900 && s.cars.filter((c) => c.parked).length < 60, 'cars can be added while it runs')
}
console.log(`${passed} checks passed.`)
