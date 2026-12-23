// The civil clock never drives a claim about live traffic. The simulation has its own timeline.
;(function (M) {
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Tirane',
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const civil = (date = new Date()) => clock.format(date)
  function localSeconds() {
    const now = new Date(),
      [h, m, s] = civil(now).split(':').map(Number)
    return h * 3600 + m * 60 + s + now.getMilliseconds() / 1000
  }
  // Approximate solar altitude from the day of year, equation of time and longitude.
  function sun(date = new Date()) {
    const day = (date - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000
    const b = (2 * Math.PI * (day - 80)) / 365.242
    const correction = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)
    const rad = Math.PI / 180,
      latitude = 41.32748 * rad
    const hour =
      ((date.getUTCHours() + date.getUTCMinutes() / 60 + correction / 60 - 12) * 15 + 19.81878) * rad
    const dec = 23.44 * rad * Math.sin(b)
    const up = Math.sin(latitude) * Math.sin(dec) + Math.cos(latitude) * Math.cos(dec) * Math.cos(hour)
    return {
      up,
      night: up < -0.05,
      x: (Math.cos(dec) * Math.sin(hour)) / Math.max(0.25, up),
      z:
        (Math.cos(latitude) * Math.sin(dec) - Math.sin(latitude) * Math.cos(dec) * Math.cos(hour)) /
        Math.max(0.25, up),
    }
  }
  function setup(graph, data) {
    const seen = new Set(),
      markers = []
    for (const e of graph.edges) {
      if (!e.control) continue
      const { type: kind, id, value } = e.control
      const shift = e.road.width / 2 + 0.5
      const d = e.signal ? Math.min(e.length * 0.8, 3.6) : 0.55
      markers.push({
        kind,
        id,
        value,
        e,
        x: e.to.x - e.dx * d - e.dz * shift,
        z: e.to.z - e.dz * d + e.dx * shift,
      })
      seen.add(id)
    }
    // A standalone sign need not be connected to the routing graph.
    for (const [x, z, id, type, sign, dir, value] of data.controls) {
      if (!seen.has(id)) markers.push({ kind: type || sign, x, z, id, value })
    }
    graph.markers = markers
  }
  function polygon(g, sides, angle) {
    g.beginPath()
    for (let i = 0; i < sides; i++)
      g.lineTo(
        11 * Math.cos(angle + (i * 2 * Math.PI) / sides),
        11 * Math.sin(angle + (i * 2 * Math.PI) / sides),
      )
    g.closePath()
    g.fill()
    g.stroke()
  }
  function face(g, m, x, y, size, sim, selected) {
    g.save()
    g.translate(x, y)
    g.scale(size, size)
    if (selected) {
      g.strokeStyle = '#7cffe2'
      g.lineWidth = 1.35
      g.beginPath()
      g.arc(0, 0, 18, 0, 2 * Math.PI)
      g.stroke()
    }
    g.shadowColor = '#030c18a0'
    g.shadowBlur = 4
    g.shadowOffsetY = 2
    g.fillStyle = '#fcfcf6'
    g.strokeStyle = '#d62b30'
    g.lineWidth = 2.4
    g.lineJoin = 'round'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    if (m.kind === 'traffic_signals') {
      const s = m.e ? sim.signal(m.e.to.junction) : null
      const active = !s
        ? -1
        : s.phase !== m.e.axis || s.state === 'clear'
          ? 0
          : s.state === 'amber'
            ? 1
            : 2
      g.fillStyle = '#091421'
      g.strokeStyle = '#92a4af'
      g.lineWidth = 0.75
      g.beginPath()
      g.roundRect(-5.6, -13, 11.2, 26, 3)
      g.fill()
      g.stroke()
      for (let i = 0; i < 3; i++) {
        g.shadowOffsetY = 0
        g.fillStyle = i === active ? ['#ff443f', '#ffd045', '#37ff9b'][i] : '#344350'
        g.shadowColor = g.fillStyle
        g.shadowBlur = i === active ? 6 : 0
        g.beginPath()
        g.arc(0, (i - 1) * 8, 3.25, 0, 2 * Math.PI)
        g.fill()
      }
    } else if (m.kind === 'stop') {
      g.fillStyle = '#d3242d'
      g.strokeStyle = 'white'
      g.lineWidth = 1.3
      polygon(g, 8, Math.PI / 8)
      g.shadowBlur = 0
      g.shadowOffsetY = 0
      g.fillStyle = 'white'
      g.font = '900 6.7px Arial'
      g.fillText('STOP', 0, 0.5)
    } else if (m.kind === 'give_way') {
      polygon(g, 3, Math.PI / 2)
    } else {
      polygon(g, 40, 0)
      g.shadowBlur = 0
      g.shadowOffsetY = 0
      g.fillStyle = '#111'
      g.font = 'bold 12px Arial'
      g.fillText(m.value, 0, 0.5, 16)
    }
    g.restore()
  }
  class Monitor {
    constructor(graph, move) {
      this.graph = graph
      this.canvas = document.querySelector('#faces')
      this.panel = document.querySelector('#monitor')
      this.kind = document.querySelector('#kind')
      this.title = document.querySelector('#streetName')
      this.phase = document.querySelector('#phase')
      this.select = (m) => {
        this.focus = m
        this.kind.value = m.kind
        move(m.x, m.z)
      }
      this.jump = () => {
        const { x, z } = this.target
        const choices = graph.markers.filter((m) => m.kind === this.kind.value && m.e)
        const distance = (m) => Math.hypot(m.x - x, m.z - z)
        if (!this.list || this.list[0]?.kind !== this.kind.value) {
          this.list = choices.sort((a, b) => distance(a) - distance(b))
          this.i = 0
        }
        const m = this.list[this.i++ % this.list.length]
        if (!m) return
        this.select(m)
      }
      this.kind.onchange = this.jump
      document.querySelector('#nextSign').onclick = this.jump
    }
    draw(view, sim, show) {
      this.target = view.target
      const canvas = this.canvas
      this.panel.hidden = !show
      canvas.hidden = !show
      if (!show) {
        this.focus = null
        this.list = null
        return
      }
      const { x, z } = view.target
      const ratio = Math.min(devicePixelRatio, 2)
      if (canvas.width !== Math.round(view.w * ratio) || canvas.height !== Math.round(view.h * ratio)) {
        canvas.width = Math.round(view.w * ratio)
        canvas.height = Math.round(view.h * ratio)
      }
      const g = canvas.getContext('2d')
      g.setTransform(ratio, 0, 0, ratio, 0, 0)
      g.clearRect(0, 0, view.w, view.h)
      if (this.focus && Math.hypot(x - this.focus.x, z - this.focus.z) > 6) {
        this.focus = null
        this.list = null
      }
      const visible = []
      for (const m of this.graph.markers) {
        const distance = Math.hypot(m.x - x, m.z - z)
        if (distance > view.mpp * (view.w + view.h) * 1.25) continue
        const [a, b] = view.project(m.x, m.z, m.kind === 'traffic_signals' ? 3.5 : 2.8)
        if (a < 0 || b < 0 || a > view.w || b > view.h) continue
        visible.push({ m, a, b, distance: m === this.focus ? -1 : distance })
      }
      visible.sort((a, b) => a.distance - b.distance)
      const placed = (this.hits = [])
      for (const { m, a, b } of visible) {
        if (placed.some(([u, v]) => Math.abs(u - a) < 22 && Math.abs(v - b) < 27)) continue
        face(g, m, a, b, Math.min(1.25, Math.max(0.7, 0.108 / view.mpp)), sim, m === visible[0].m)
        placed.push([a, b, m])
      }
      const m = visible[0]?.m
      const name = m?.e?.road.name || (m ? 'OSM node ' + m.id : 'Explore Tirana')
      if (this.title.textContent !== name) this.title.textContent = name
      let info = 'Choose a control to visit'
      if (m?.kind === 'traffic_signals' && m.e) {
        const s = sim.signal(m.e.to.junction)
        const color =
          s.state === 'clear'
            ? 'All red'
            : s.phase !== m.e.axis
              ? 'Red'
              : s.state === 'amber'
                ? 'Amber'
                : 'Green'
        info =
          'Simulated ' +
          color.toLowerCase() +
          ' · ' +
          (s.review ? 'review in ' : 'phase in ') +
          s.left +
          's'
      } else if (m)
        info =
          'Mapped ' +
          {
            stop: 'stop sign',
            give_way: 'give way',
            maxspeed: m.value + ' km/h',
            traffic_signals: 'signal · off network',
          }[m.kind]
      const detail = document.querySelector('#detailStats')
      detail.hidden = !this.focus
      if (this.focus && m) {
        const e = m.e
        const q = e ? (sim.groups.get(e.id) || []).filter((c) => c.v < 0.7).length : 0
        const line = e
          ? e.lanes + ' lane' + (e.lanes === 1 ? '' : 's') + ' / ' + q + ' stopped'
          : 'Off network'
        const stats = document.querySelector('#approach')
        if (stats.textContent !== line) stats.textContent = line
        const url = 'https://www.openstreetmap.org/node/' + m.id
        const link = document.querySelector('#osmNode')
        if (link.href !== url) link.href = url
      }
      if (this.phase.textContent !== info) this.phase.textContent = info
    }
  }
  Object.assign(M, { Monitor, setup, civil, localSeconds, sun })
})(globalThis.Metropolis)
