// Small things everybody uses: maths, the sun, the clock of Tirana, storage, and the worker that builds the city and thinks about traffic
;(function () {
  'use strict'
  const MT = (window.MT ||= {}), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
  const LAT = 41.32748, LON = 19.81878, KX = 1.0014657, KZ = 0.99955, R = Math.PI / 180
  const clockText = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Tirane', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  const clock = () => { const [h, m, s] = clockText.format(new Date()).split(':').map(Number); return h * 60 + m + s / 60 }
  const dayOf = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Tirane' })
  const today = () => { const [y, m, d] = dayOf.format(new Date()).split('-').map(Number); return (Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 864e5 }
  const zone = (() => { const d = new Date(), z = ((clock() - (d.getUTCHours() * 60 + d.getUTCMinutes()) + 2160) % 1440) - 720; return Math.round(z / 60) })()
  const weekday = () => new Date(dayOf.format(new Date()) + 'T12:00Z').getUTCDay()
  // Where the sun really stands over Tirana: height and direction in degrees. on: day of the year, or nothing for today
  function sunAt(minutes, on) {
    const day = on ?? today(), z = on === undefined ? zone : on > 86 && on < 299 ? 2 : 1, b = (2 * Math.PI * (day - 81)) / 364
    const eq = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b), dec = -23.44 * Math.cos((2 * Math.PI * (day + 10)) / 365) * R, t = ((minutes - z * 60 + eq + LON * 4) / 4 - 180) * R, la = LAT * R
    const up = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(t)), az = Math.atan2(Math.sin(t), Math.cos(t) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) + Math.PI
    return { up: up / R, az: az / R }
  }
  function sunTimes(on) { let rise = 0, set = 0, p = sunAt(239, on).up; for (let m = 240; m < 1320; m++) { const u = sunAt(m, on).up; if (p < -0.83 && u >= -0.83) rise = m; if (p >= -0.83 && u < -0.83) set = m; p = u } return [rise, set] }
  const sunVector = (s) => [Math.sin(s.az * R) * Math.cos(s.up * R), Math.cos(s.az * R) * Math.cos(s.up * R), Math.sin(s.up * R)]
  const store = { get: (k) => { try { return localStorage.getItem('mt2.' + k) } catch { return null } }, set: (k, v) => { try { v == null ? localStorage.removeItem('mt2.' + k) : localStorage.setItem('mt2.' + k, v) } catch {} } }
  const stamp = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') }
  Object.assign(MT, { clamp, mix, step, R, LAT, LON, KX, KZ, clock, today, zone, weekday, sunAt, sunTimes, sunVector, store, stamp, toLocal: (x, z) => [x * KX, -z * KZ], toCity: (e, n) => [e / KX, -n / KZ] })
  MT.touchy = matchMedia('(pointer: coarse)').matches
  // Phone or computer? The device counts, not the size of the window. Phones and tablets get the light edition
  const asked = /[?&]edition=(phone|computer)/.exec(location.search)?.[1]
  MT.small = asked ? asked === 'phone' : MT.touchy || /iPhone|iPad|Android/i.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)
  // A phone closes a page that needs too much memory, and then opens it again. So every start is noted here: if the last one did not
  // live for ten seconds, this one is lighter, and after three the page stops trying and says so
  const count = () => { try { return +sessionStorage.getItem('mt2.start') || 0 } catch { return 0 } }, note = (n) => { try { sessionStorage.setItem('mt2.start', n) } catch {} }
  MT.failed = MT.small ? count() : 0
  if (MT.small) { note(MT.failed + 1); MT.alive = () => setTimeout(() => note(0), 10000); addEventListener('pagehide', () => note(0)) } // a crash sends no pagehide, leaving does
  MT.detail = MT.small ? 0 : 2 // 0: the light edition for phones, the inner city only
  MT.calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), inflate = async (b64) => new Response(new Blob([bytes(b64)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  function unpack(ab) {
    const n = new Uint32Array(ab, 0, 1)[0], meta = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n))), D = { meta }, T = { U1: Uint8Array, U2: Uint16Array, I2: Int16Array, I1: Int8Array, F4: Float32Array, U4: Uint32Array }
    for (const [k, t, at, l] of meta.parts) D[k] = new T[t](ab, 4 + n + at, l)
    return D
  }
  // Everything heavy happens here, away from the picture
  function work() {
    let D, B, x0 = [], x, od, dead, days = 0, run = 0, hour = 0, base = []
    const say = (m, t) => postMessage(m, t)
    const stats = (v) => { let s = 0, km = 0; for (let m = 0; m < B.ROADS; m++) if (v[m] && B.on[m]) { s += v[m] * B.slow(m, v[m]); km += (v[m] * B.len[m >> 1] || 0) / 1000 } return { hours: s / 3600, km } }
    const report = (kind, id, d, gap) => { const f = new Float32Array(B.ROADS), t = new Float32Array(B.ROADS); for (let m = 0; m < B.ROADS; m++) { f[m] = x[m]; t[m] = B.on[m] ? B.slow(m, x[m]) : 1e6 } say({ kind, id, day: d, gap, hour, flow: f, time: t, ...stats(x), trips: trips[hour] }, [f.buffer, t.buffer]) }
    const trips = []
    onmessage = ({ data: q }) => {
      if (q.kind === 'open') {
        D = unpack(q.data)
        const town = q.map ? { X: new Int16Array(0) } : buildTown(D, earcut, q.detail, q.more) // the phone version has a flat map and needs no houses
        if (q.map) say({ kind: 'town', meta: D.meta }); else
        say({ kind: 'town', ...town, meta: D.meta }, [town.walls, town.roof, town.rims, town.balc, town.parked.buffer, town.boxes, town.seg.buffer, town.flow.buffer, town.ground.buffer, town.trees.buffer, town.X.buffer, town.Y.buffer, town.start.buffer])
        B = makeBrain(D)
        for (const [e, n, h, j, gate] of q.zones) B.zones.push({ e, n, h, j, gate })
        B.snap(); B.gravity()
        const u = new Uint16Array(q.flows)
        od = [0, 1, 2, 3].map((r) => B.demand(r)); od.forEach((o) => trips.push(o.reduce((a, b) => a + b)))
        x0 = [0, 1, 2, 3].map((r) => B.stored(u, r))
        base = x0.map((v) => { const s = stats(v); return { ...s, flow: Float32Array.from(v.subarray(0, B.ROADS)), time: Float32Array.from({ length: B.ROADS }, (_, m) => (B.on[m] ? B.slow(m, v[m]) : 1e6)) } })
        say({ kind: 'ready', base, trips })
      }
      if (q.kind === 'change') {
        const id = (run = q.id)
        hour = q.hour; days = 0
        dead = B.apply(q.change)
        x = x0[hour].slice()
        const none = !(q.change.shut?.length || q.change.wide?.length || q.change.links?.length)
        if (none) return report('day', id, -1, 0)
        B.detour(x, dead)
        report('day', id, 0, 1)
        const next = () => { if (run !== id) return; const g = B.day(x, od[hour]); days++; report('day', id, days, g.gap); if (days < q.days) setTimeout(next, q.pause || 0); else say({ kind: 'settled', id }) }
        setTimeout(next, q.pause || 0)
      }
    }
  }
  MT.open = async (on) => {
    const code = [unpack, window.makeBrain, window.makeBridges ? 'var makeBridges=' + window.makeBridges : '', window.makeStreet ? 'var makeStreet=' + window.makeStreet : '', window.buildTown || '', window.earcutSource || '', '(' + work + ')()'].map(String).join('\n;'), w = new Worker(URL.createObjectURL(new Blob([code], { type: 'application/javascript' })))
    const [data, flows] = await Promise.all([inflate(window.TIRANA), inflate(window.FLOWS.data), MT.openLand?.()])
    MT.D = unpack(data)
    delete window.TIRANA
    w.onmessage = (e) => on[e.data.kind]?.(e.data)
    w.onerror = (e) => on.error?.(e.message)
    const copy = data.slice(0)
    const ints = (b) => new Int16Array(bytes(b).buffer)
    w.postMessage({ kind: 'open', more: MT.detail > 1 && window.SIGNS ? { signs: ints(window.SIGNS), zebras: ints(window.EXTRA) } : null, detail: MT.detail, map: !!MT.flat, data: copy, flows, zones: window.FLOWS.zones }, [copy, flows])
    window.FLOWS = null
    MT.worker = w
  }
  Object.assign(MT, { inflate, unpack })
})()
