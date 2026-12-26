// The weather and the air over Tirana right now, from Open-Meteo (free, no key). Without a connection the sky simply stays clear.
// Rain is drawn on its own thin layer above the city
;(function () {
  'use strict'
  const MT = window.MT, AT = 'latitude=41.3275&longitude=19.8189&timezone=Europe%2FTirane'
  const W = [[0, ['kthjellët', 'clear']], [1, ['pothuaj kthjellët', 'mostly clear']], [2, ['me pak re', 'partly cloudy']], [3, ['vranët', 'cloudy']], [48, ['mjegull', 'fog']], [57, ['shi i imët', 'drizzle']], [67, ['shi', 'rain']], [77, ['borë', 'snow']], [82, ['rrebesh', 'showers']], [86, ['borë', 'snow']], [99, ['stuhi', 'thunderstorm']]]
  const AIR = [[20, ['i mirë', 'good']], [40, ['i pranueshëm', 'fair']], [60, ['mesatar', 'moderate']], [80, ['i keq', 'poor']], [100, ['shumë i keq', 'very poor']], [1e9, ['jashtëzakonisht i keq', 'extremely poor']]]
  const w = (MT.weather = { now: null, air: null, at: 0,
    async load() {
      const get = async (u) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); try { const r = await fetch(u, { signal: c.signal, referrerPolicy: 'no-referrer' }); return r.ok ? (await r.json()).current : null } catch { return null } finally { clearTimeout(t) } }
      const [a, b] = await Promise.all([get('https://api.open-meteo.com/v1/forecast?' + AT + '&current=temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m'), get('https://air-quality-api.open-meteo.com/v1/air-quality?' + AT + '&current=european_aqi,pm2_5')])
      if (a) { const c = a.weather_code, rain = c >= 51 && c <= 67 || c >= 80 && c <= 82 || c >= 95; w.now = { t: Math.round(a.temperature_2m), wind: Math.round(a.wind_speed_10m), text: W.find((v) => c <= v[0])?.[1] || W[3][1], cover: Math.max(rain ? 0.85 : c === 45 || c === 48 ? 0.8 : 0, a.cloud_cover / 100), rain: !rain ? 0 : c === 51 || c === 61 || c === 80 ? 0.4 : c === 65 || c === 82 || c >= 95 ? 1 : 0.7 }; w.at = Date.now() }
      if (b && b.european_aqi !== null) w.air = { v: Math.round(b.european_aqi), pm: b.pm2_5, text: AIR.find((v) => b.european_aqi <= v[0])[1] }
      return w
    },
    // Rain: short bright lines that fall a little to one side
    draw(dt, k, night) {
      let c = w.c; if (k < 0.02) { if (c) { c.remove(); w.c = null } return }
      if (!c) { c = w.c = document.createElement('canvas'); c.id = 'rain'; document.querySelector('main').append(c); w.d = Array.from({ length: 420 }, () => [Math.random(), Math.random(), 0.5 + Math.random() * 0.5]) }
      const W2 = innerWidth, H2 = innerHeight; if (c.width !== W2 || c.height !== H2) { c.width = W2; c.height = H2 } const g = c.getContext('2d'); g.clearRect(0, 0, W2, H2); g.strokeStyle = night > 0.5 ? 'rgba(190,205,235,.30)' : 'rgba(255,255,255,.42)'; g.lineWidth = 1.1; g.beginPath()
      const n = Math.round(w.d.length * k * Math.min(1, (W2 * H2) / 1.4e6)); for (let i = 0; i < n; i++) { const p = w.d[i]; p[1] += dt * (1.5 + p[2]); if (p[1] > 1.05) { p[1] = -0.08; p[0] = Math.random() } const x = p[0] * (W2 + 80) - p[1] * 46, y = p[1] * H2, l = 16 + p[2] * 20; g.moveTo(x, y); g.lineTo(x - l * 0.13, y + l) } g.stroke()
    } })
})()
