// What is really live: the clock and the weather. How many cars there are follows the time of day, but that is a typical
// pattern for a city and not a measurement, because no provider with open terms sells live traffic for Albania
;(function (M) {
  'use strict'
  // Share of the busiest hour, from midnight. The peaks are the ways to work and back
  const WORKDAY = [10, 7, 5, 5, 7, 16, 38, 78, 100, 92, 82, 82, 86, 90, 90, 94, 100, 100, 92, 78, 62, 46, 30, 18]
  const WEEKEND = [22, 16, 11, 8, 7, 9, 15, 25, 40, 54, 66, 72, 74, 70, 64, 62, 64, 68, 72, 70, 62, 52, 42, 32]
  const BUSIEST = 2200
  function cars(seconds, day) {
    const list = day === 0 || day === 6 ? WEEKEND : WORKDAY,
      h = (((seconds / 3600) % 24) + 24) % 24,
      a = list[Math.floor(h)],
      b = list[(Math.floor(h) + 1) % 24]
    return Math.max(100, Math.round(((a + (b - a) * (h % 1)) * BUSIEST) / 100 / 50) * 50)
  }
  const day = (date = new Date()) =>
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(
      new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Tirane', weekday: 'short' }).format(date),
    )
  const SKY = [
    [0, 'Clear'],
    [1, 'Mostly clear'],
    [2, 'Partly cloudy'],
    [3, 'Cloudy'],
    [45, 'Fog'],
    [51, 'Drizzle'],
    [61, 'Rain'],
    [71, 'Snow'],
    [80, 'Showers'],
    [85, 'Snow showers'],
    [95, 'Thunderstorm'],
  ]
  // Turns the answer of the weather service into what the city needs
  function read(json) {
    const c = json.current,
      code = c.weather_code,
      rain = c.precipitation / ((c.interval || 900) / 3600), // millimetres an hour
      wet = code >= 51
    return {
      text: SKY.filter(([n]) => n <= code).at(-1)[1],
      degrees: Math.round(c.temperature_2m),
      time: c.time.slice(11, 16),
      rain,
      // The same three steps as in the menu: clear, rain, heavy rain
      factor: rain > 4 || code === 65 || code === 82 || code >= 95 || (code >= 71 && code < 80) ? 0.53 : rain > 0.1 || wet ? 0.76 : 1,
    }
  }
  async function weather() {
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=41.3275&longitude=19.8188&current=temperature_2m,precipitation,weather_code&timezone=Europe%2FTirane'
    const answer = await fetch(url, { signal: AbortSignal.timeout(12000) })
    if (!answer.ok) throw Error('Weather service answered ' + answer.status)
    return read(await answer.json())
  }
  Object.assign(M, { live: { cars, day, weather, read } })
})(globalThis.Metropolis)
