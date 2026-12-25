// WebGL scene. Geometry is shared across buildings and vehicles to reduce draw calls.
;(function (M, T) {
  'use strict'
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x))

  // The rectangle around a house, along its longest wall. Null when the house is not nearly a rectangle
  function hip(p, area) {
    let long = 0,
      ux = 1,
      uz = 0
    for (let k = 0; k < p.length; k += 2) {
      const l = (k + 2) % p.length,
        d = Math.hypot(p[l] - p[k], p[l + 1] - p[k + 1])
      if (d > long) ((long = d), (ux = (p[l] - p[k]) / d), (uz = (p[l + 1] - p[k + 1]) / d))
    }
    let s0 = 1e9,
      s1 = -1e9,
      t0 = 1e9,
      t1 = -1e9
    for (let k = 0; k < p.length; k += 2) {
      const s = p[k] * ux + p[k + 1] * uz,
        t = -p[k] * uz + p[k + 1] * ux
      s0 = Math.min(s0, s)
      s1 = Math.max(s1, s)
      t0 = Math.min(t0, t)
      t1 = Math.max(t1, t)
    }
    let a = (s1 - s0) / 2,
      b = (t1 - t0) / 2
    const s = (s0 + s1) / 2,
      t = (t0 + t1) / 2
    if (area < a * b * 4 * 0.8 || Math.min(a, b) < 2.4 || Math.min(a, b) > 8 || Math.max(a, b) > 17) return null
    const x = s * ux - t * uz,
      z = s * uz + t * ux
    if (b > a) {
      ;[ux, uz] = [-uz, ux]
      ;[a, b] = [b, a]
    }
    return { x, z, ux, uz, a, b }
  }
  M.hipOf = hip
  function blocks(city) {
    // Store local facade coordinates for procedural illuminated windows.
    const tiles = new Map()
    city.buildings.forEach(([h, source, p], index) => {
      const id = Math.floor(p[0] / 600) + 32 * Math.floor(p[1] / 600)
      if (!tiles.has(id)) tiles.set(id, { pos: [], attr: [], uv: [], ids: [], index: [], tall: [] })
      const { pos, attr, uv, ids, index: order, tall } = tiles.get(id)
      const add = (...t) => {
        order.push(...t)
        if (h > 15) tall.push(...t)
      }
      const n = p.length / 2,
        verts = []
      let area = 0
      for (let j = 0; j < n; j++) {
        const k = 2 * j,
          l = (k + 2) % p.length
        area += p[k] * p[l + 1] - p[k + 1] * p[l]
        verts.push(new T.Vector2(p[k], p[k + 1]))
      }
      const seed = ((index * 7919) % 571) / 571
      const roofs = T.ShapeUtils.triangulateShape(verts, [])
      // Corners are shared, and every face looks outwards. That halves the work for the graphics card
      // details: light, number of the house plus kind (0 wall, 1 flat roof, 2 tiles, 3 under the eaves, 4 wall with shops), length, height
      const first = pos.length / 3,
        put = (x, y, z, light, kind, s = 0, t = 0, length = 0) => {
          pos.push(x, y, z)
          attr.push(light, seed + kind, length, h)
          uv.push(s, t)
          return pos.length / 3 - 1
        }
      for (let j = 0; j < n; j++) put(p[2 * j], h, p[2 * j + 1], 1, 1)
      for (const [a, b, c] of roofs) {
        const up = (verts[b].y - verts[a].y) * (verts[c].x - verts[a].x) - (verts[b].x - verts[a].x) * (verts[c].y - verts[a].y) > 0
        add(first + a, first + (up ? b : c), first + (up ? c : b))
        ids.push(index)
      }
      // Low houses with a simple outline get a real tiled roof
      const box = h < 11.5 && seed > 0.24 && Math.abs(area) > 60 && n <= 9 ? hip(p, Math.abs(area) / 2) : null
      if (box) {
        const { x, z, ux, uz, a, b } = box,
          at = (s, t, y) => [x + ux * s - uz * t, y, z + uz * s + ux * t],
          A = a + 0.45,
          B = b + 0.45,
          top = h + B * 0.46,
          low = h - 0.02,
          slope = Math.hypot(B, top - low),
          r = Math.max(0, A - B * 0.92)
        // Each side of the roof: eave, ridge, and which way it looks
        for (const [e, f, g, k, side] of [
          [[-A, B], [A, B], [r, 0], [-r, 0], [0, 1]],
          [[A, -B], [-A, -B], [-r, 0], [r, 0], [0, -1]],
          [[A, B], [A, -B], [r, 0], null, [1, 0]],
          [[-A, -B], [-A, B], [-r, 0], null, [-1, 0]],
        ]) {
          const nx = ux * side[0] - uz * side[1],
            nz = uz * side[0] + ux * side[1],
            light = 0.72 + 0.28 * (0.62 * -nx - 0.78 * nz),
            w = Math.hypot(f[0] - e[0], f[1] - e[1]),
            q = [e, f, g, k].filter(Boolean).map((c, i) => put(...at(c[0], c[1], i > 1 ? top : low), light, 2, i === 0 ? 0 : i === 1 ? w : k ? (i === 2 ? w / 2 + r : w / 2 - r) : w / 2, i > 1 ? slope : 0))
          add(q[0], q[1], q[2])
          ids.push(index)
          if (k) (add(q[0], q[2], q[3]), ids.push(index))
        }
        const q = [[-A, -B], [A, -B], [A, B], [-A, B]].map((c) => put(...at(c[0], c[1], low), 0.5, 3))
        add(q[0], q[1], q[2])
        add(q[0], q[2], q[3])
        ids.push(index, index)
      }
      for (let j = 0; j < n; j++) {
        const k = 2 * j,
          l = (k + 2) % p.length
        const x = p[k],
          z = p[k + 1],
          u = p[l],
          v = p[l + 1]
        const real = Math.hypot(x - u, v - z) || 1,
          length = M.even(real)
        const light = 0.5 + (0.5 * Math.sign(area) * (0.62 * (u - x) - 0.78 * (v - z))) / real
        const kind = (h > 8.5 || seed < 0.42) && M.shopWall(x, z, u, v, area) ? 4 : 0,
          // Letters must not be the wrong way round
          [s, t] = area > 0 ? [length, 0] : [0, length]
        const i = put(x, 0, z, light, kind, s, 0, length)
        put(u, 0, v, light, kind, t, 0, length)
        put(u, h, v, light, kind, t, h, length)
        put(x, h, z, light, kind, s, h, length)
        if (area > 0) add(i, i + 2, i + 1, i, i + 3, i + 2)
        else add(i, i + 1, i + 2, i, i + 2, i + 3)
        ids.push(index, index)
      }
    })
    const mat = new T.ShaderMaterial({
      uniforms: { night: { value: 1 }, lift: { value: 1 }, real: { value: 0 }, ...M.air, ...M.looks, grain: M.floor.grain, sat: M.floor.sat, satNear: M.floor.satNear, satFar: M.floor.satFar, satNearBox: M.floor.satNearBox, satFarBox: M.floor.satFarBox },
      vertexShader: `
  attribute vec4 details;
  varying vec4 face;
  varying vec2 wall;
  varying vec3 at3;
  varying float far;
  uniform float lift;
  void main(){
   wall=uv;face=details;at3=position;far=-(modelViewMatrix*vec4(position,1.)).z;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,position.y*lift,position.z,1.);
  }`,
      fragmentShader: `
  uniform float night,real;
  varying vec4 face;
  varying vec2 wall;
  varying vec3 at3;
  varying float far;
  ${M.airCode}
  ${M.satCode}
  ${M.facadeCode}
  float rand(vec2 p){return fract(sin(dot(p,vec2(21.32,73.37)))*1254.215);}
  void main(){
   if(real>.5){gl_FragColor=vec4(air(facade(),at3,far),1.);return;}
   float l=face.x,s=fract(face.y+.0001),kind=floor(face.y+.0001);
   vec3 dark=mix(vec3(.045,.079,.134),vec3(.158,.26,.37),l)*(.76+.45*s);
   vec3 day=mix(vec3(.47,.49,.51),vec3(.88,.85,.8),l)*(.9+.15*s);
   if(kind>.5&&kind<3.5){
    dark=mix(vec3(.147,.218,.313),vec3(.27,.371,.469),s);
    day=mix(vec3(.89,.88,.845),vec3(.99,.965,.91),s);
    if(kind>1.5){ day*=.80+.22*l; dark*=.72+.34*l; }
   }else{
    vec2 w=wall/vec2(3.6,3.3);
    vec2 f=fract(w);
    float k=rand(floor(w)+s*100.);
    float win=step(.21,f.x)*step(f.x,.74)*step(.24,f.y)*step(f.y,.69);
    float fade=1.-smoothstep(.45,1.8,fwidth(w.x)+fwidth(w.y));
    dark=mix(dark,k>.8?vec3(.99,.76,.44):vec3(.12,.23,.31),fade*win*.84);
    day*=1.-fade*win*.32;
    dark*=.73+.27*smoothstep(0.,14.,wall.y);
   }
   gl_FragColor=vec4(mix(day,dark,night),1.);
  }`,
    })
    const group = new T.Group()
    for (const tile of tiles.values()) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(tile.pos, 3))
      geo.setAttribute('details', new T.Float32BufferAttribute(tile.attr, 4))
      geo.setAttribute('uv', new T.Float32BufferAttribute(tile.uv, 2))
      geo.setIndex(tile.index)
      geo.computeBoundingSphere()
      const mesh = new T.Mesh(geo, mat)
      mesh.userData.ids = tile.ids
      // From far away only high houses need a shade
      const high = new T.BufferGeometry()
      high.setAttribute('position', geo.attributes.position)
      high.setIndex(tile.tall)
      high.boundingSphere = geo.boundingSphere
      mesh.userData.high = high
      group.add(mesh)
    }
    return { group, mat }
  }
  function ribbons(paths, color, width, y, opacity = 1) {
    const pts = []
    for (const p of paths)
      for (let i = 2; i < p.length; i += 2) {
        // Overlays follow the height of the road
        const ya = y + (p.heights ? p.heights[i / 2 - 1] : 0),
          yb = y + (p.heights ? p.heights[i / 2] : 0)
        const x = p[i - 2],
          z = p[i - 1],
          a = p[i],
          b = p[i + 1]
        const f = (width * 0.5) / (Math.hypot(a - x, b - z) || 1),
          dx = (b - z) * f,
          dz = (x - a) * f
        pts.push(
          x - dx,
          ya,
          z - dz,
          x + dx,
          ya,
          z + dz,
          a + dx,
          yb,
          b + dz,
          x - dx,
          ya,
          z - dz,
          a + dx,
          yb,
          b + dz,
          a - dx,
          yb,
          b - dz,
        )
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    return new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        color,
        side: T.DoubleSide,
        transparent: opacity < 1,
        opacity,
        depthWrite: false,
      }),
    )
  }
  const edgePath = (e) => {
    const p = [e.from.x, e.from.z, e.to.x, e.to.z]
    if (e.high) p.heights = [e.from.y, e.to.y]
    return p
  }
  // The same for a whole road
  const roadPath = (r) => {
    if (!r.edges.some((e) => e.high)) return r.path
    const step = r.oneway ? 1 : 2,
      p = [r.edges[0].from.x, r.edges[0].from.z]
    p.heights = [r.edges[0].from.y]
    for (let i = 0; i < r.edges.length; i += step) {
      p.push(r.edges[i].to.x, r.edges[i].to.z)
      p.heights.push(r.edges[i].to.y)
    }
    return p
  }
  class CityView {
    constructor(canvas, data, graph) {
      this.data = data
      this.graph = graph
      this.el = canvas
      this.renderer = new T.WebGLRenderer({
        canvas,
        antialias: true,
        stencil: true,
        alpha: false,
        powerPreference: 'high-performance',
      })
      this.scene = new T.Scene()
      this.scene.fog = new T.FogExp2('#a4babb', 0) // only used at street level
      this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 34000)
      this.ray = new T.Raycaster()
      this.plane = new T.Plane(new T.Vector3(0, 1, 0), 0)
      this.target = { x: 0, z: 0 }
      this.zoom = 1
      this.pitch = 52
      this.yaw = -18
      this.night = graph.solar.night
      this.layers = { buildings: true, traffic: true, heat: true, stops: false, labels: true }
      this.scene.background = new T.Color('#0a1625')
      this.cells = M.squares(data, graph)
      const fringe=M.outskirts(this.scene,data,graph)
      this.fringe=fringe.group
      this.floor = new M.Floor(this.scene, data, graph, fringe.roads)
      this.decks = M.decks(graph)
      this.decks.material.uniforms.night.value = this.night ? 1 : 0
      this.scene.add(this.decks)
      this.street = new M.StreetScene(this.scene, this)
      this.rain = new M.Rain(this.scene)
      this.sunlight = new T.DirectionalLight('#fff', 2.2)
      this.sunlight.position.set(-0.62, 1, -0.78)
      this.skylight = new T.HemisphereLight('#fff', '#8a8f86', 2)
      this.scene.add(this.sunlight, this.skylight)
      this.look = 'plain'
      this.wet = 0
      M.markStreets(graph)
      this.city = blocks(data)
      this.city.mat.uniforms.night.value = this.night ? 1 : 0
      this.scene.background.set(this.night ? '#0a1625' : '#a4babb')
      this.scene.add(this.city.group)
      // The shade of houses and bridges: the same shapes, pressed flat
      this.shades = new T.Group()
      const dark = M.shadeMaterial(false)
      for (const m of [...this.city.group.children, this.decks]) {
        const s = new T.Mesh(m.geometry, dark)
        s.renderOrder = 20
        s.userData = { all: m.geometry, high: m.userData.high || m.geometry }
        if (m === this.decks) s.frustumCulled = false
        this.shades.add(s)
      }
      this.scene.add(this.shades)
      M.floor.night.value = this.night ? 1 : 0
      this.sun()
      this.overlays = {}
      this.cars = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 3500)
      this.cars.frustumCulled = false
      this.scene.add(this.cars)
      const dots = new T.BufferGeometry().setFromPoints(
        data.stops.map(([x, z]) => new T.Vector3(x, 6, z)),
      )
      this.stops = new T.Points(
        dots,
        new T.PointsMaterial({ color: 0x65d7ff, size: 5, sizeAttenuation: false }),
      )
      this.scene.add(this.stops)
      this.stops.visible = false
      this.dummy = new T.Object3D()
      this.dye = new T.Color()
      // Walkers are illustrative agents following mapped footways.
      const rng = M.random(920),
        paths = data.walks.filter((p) => p.length >= 6)
      this.walkers = Array.from({ length: 1100 }, () => {
        const p = paths[Math.floor(rng() * paths.length)],
          d = [0]
        for (let i = 2; i < p.length; i += 2)
          d.push(d.at(-1) + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]))
        return { p, d, v: 1.05 + rng() * 0.55, start: rng() * d.at(-1) }
      })
      const feet = new T.BufferGeometry()
      feet.setAttribute('position', new T.BufferAttribute(new Float32Array(this.walkers.length * 3), 3))
      this.people = new T.Points(
        feet,
        new T.PointsMaterial({ color: 0xffb296, size: 3, sizeAttenuation: false }),
      )
      this.people.frustumCulled = false
      this.scene.add(this.people)
      this.responder = new T.Mesh(
        new T.BoxGeometry(12, 5, 6),
        new T.MeshBasicMaterial({ color: 0xff4444 }),
      )
      this.responder.visible = false
      this.scene.add(this.responder)
      this.edge = new M.Edge(this)
      this.mapLight()
      this.resize()
      this.controls()
    }
    resize() {
      this.w = Math.max(1, this.el.clientWidth)
      this.h = Math.max(1, this.el.clientHeight)
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6) * (this.sharp || 1))
      this.renderer.setSize(this.w, this.h, false)
      this.onResize?.()
      this.update()
    }
    update() {
      const r = (this.yaw * Math.PI) / 180,
        p = (this.pitch * Math.PI) / 180
      const { x, z } = this.target
      this.mpp = 2100 / (Math.min(this.w, this.h * 1.6) * this.zoom)
      const xhalf = this.w * this.mpp * 0.5,
        zhalf = this.h * this.mpp * 0.5
      Object.assign(this.camera, { left: -xhalf, right: xhalf, top: zhalf, bottom: -zhalf })
      this.camera.position.set(
        x + 11500 * Math.sin(r) * Math.cos(p),
        11500 * Math.sin(p),
        z + 11500 * Math.cos(r) * Math.cos(p),
      )
      this.camera.lookAt(x, 0, z)
      this.camera.updateProjectionMatrix()
      this.camera.updateMatrixWorld()
      this.dirty = true
    }
    // Shade falls away from the sun and gets longer in the evening
    sun() {
      const s = this.graph.solar
      if (this.night || !s || s.night) M.sunShift.value.set(0.42, 0.56)
      else M.sunShift.value.set(s.x, s.z).clampLength(0, 2.4)
      M.shadeAlpha.value = this.night ? (this.driving ? 0.22 : 0.45) : 0.29
      this.dirty = true
    }
    // Map styles: plain, textured, or a photo from above
    style(name, past = false) {
      this.look = name
      this.past = past
      this.floor.style(name === 'photo', past)
      this.city.mat.uniforms.real.value = this.driving || name !== 'plain' ? 1 : 0
      this.floor.asphalt.value = name === 'photo' ? (past ? 0 : 0.45) : 1
      this.dirty = true
    }
    // The even light of the map view
    mapLight() {
      this.sunlight.intensity = this.night ? 0.9 : 2.2
      this.skylight.intensity = this.night ? 1.5 : 2
    }
    project(x, z, h = 0) {
      const pos = new T.Vector3(x, h, z).project(this.camera)
      return [((pos.x + 1) * this.w) / 2, ((1 - pos.y) * this.h) / 2]
    }
    world(x, y) {
      this.ray.setFromCamera(new T.Vector2((x * 2) / this.w - 1, 1 - (y * 2) / this.h), this.camera)
      return this.ray.ray.intersectPlane(this.plane, new T.Vector3())
    }
    move(x, z, zoom = this.zoom) {
      // Not into the mist where nothing is left to see
      const [bx, bz] = this.data.bounds
      this.target.x = clamp(x, 1200 - bx, bx - 1200)
      this.target.z = clamp(z, 1200 - bz, bz - 1200)
      this.zoom = clamp(zoom, 0.18, 34)
      this.update()
    }
    scale(factor, x = this.w / 2, y = this.h / 2) {
      const a = this.world(x, y)
      this.zoom = clamp(this.zoom * factor, 0.18, 34)
      this.update()
      const b = this.world(x, y)
      this.move(this.target.x + a.x - b.x, this.target.z + a.z - b.z)
    }
    // Turn and tilt around the middle of the picture, for a drag of so many pixels
    orbit(dx, dy) {
      this.yaw -= dx * 0.36
      this.pitch = clamp(this.pitch + dy * 0.32, 25, 89.99)
      this.update()
    }
    // After a quick swipe the map rolls on for a moment
    roll(now) {
      const g = this.glide
      if (!g) return
      const dt = Math.min(50, now - g.at)
      if (dt <= 0) return
      g.at = now
      this.move(this.target.x + g.x * dt, this.target.z + g.z * dt)
      const slow = Math.exp(-dt / 190)
      g.x *= slow
      g.z *= slow
      if (Math.hypot(g.x, g.z) < this.mpp * 0.02) this.glide = null
    }
    controls() {
      const canvas = this.el,
        points = new Map(),
        starts = new Map(),
        calm = matchMedia('(prefers-reduced-motion: reduce)')
      let down,
        last,
        speed,
        gesture = '',
        twist = 0,
        drag = false
      const local = (e) => {
        const b = canvas.getBoundingClientRect()
        return { x: e.clientX - b.left, y: e.clientY - b.top }
      }
      canvas.oncontextmenu = (e) => e.preventDefault()
      canvas.onwheel = (e) => {
        e.preventDefault()
        const p = local(e)
        this.scale(Math.exp(-e.deltaY * 0.00135), p.x, p.y)
      }
      // The preview around the page must not take the finger for its own scrolling
      for (const name of ['touchstart', 'touchmove'])
        canvas.addEventListener(name, (e) => e.cancelable && e.preventDefault(), { passive: false })
      const pair = () => {
        const [a, b] = [...points.values()]
        return {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          size: Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)),
          angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
        }
      }
      // Two fingers side by side in the same direction turn and tilt the city. Otherwise they zoom, twist and move it
      const choose = () => {
        const [a, b] = [...points.keys()].map((id) => {
          const p = points.get(id),
            s = starts.get(id)
          return { x: p.x - s.x, y: p.y - s.y }
        })
        const la = Math.hypot(a.x, a.y),
          lb = Math.hypot(b.x, b.y)
        if (Math.max(la, lb) < 8) return ''
        if (Math.min(la, lb) < 4) return Math.max(la, lb) < 20 ? '' : 'pinch'
        const same = (a.x * b.x + a.y * b.y) / (la * lb)
        return same > 0.75 && Math.min(la, lb) / Math.max(la, lb) > 0.35 ? 'orbit' : 'pinch'
      }
      const begin = () => {
        gesture = ''
        twist = 0
        starts.clear()
        for (const [id, p] of points) starts.set(id, p)
        last = points.size === 2 ? pair() : null
      }
      const pan = (from, to) => {
        const a = this.world(from.x, from.y),
          b = this.world(to.x, to.y)
        this.onPan?.()
        this.move(this.target.x + a.x - b.x, this.target.z + a.z - b.z)
        return { x: a.x - b.x, z: a.z - b.z }
      }
      canvas.onpointerdown = (e) => {
        const p = local(e)
        canvas.setPointerCapture(e.pointerId)
        if (points.size === 2) return
        this.glide = null
        points.set(e.pointerId, p)
        down = p
        drag = points.size > 1
        speed = { x: 0, z: 0, at: e.timeStamp }
        begin()
        canvas.classList.add('dragging')
      }
      canvas.onpointermove = (e) => {
        if (!points.has(e.pointerId)) return
        const old = points.get(e.pointerId),
          p = local(e)
        // A finger is never perfectly still, a mouse is
        if (!drag && Math.hypot(p.x - down.x, p.y - down.y) <= (e.pointerType === 'touch' ? 9 : 4)) return
        points.set(e.pointerId, p)
        if (points.size === 2) {
          const now = pair()
          if (!gesture) {
            gesture = choose()
            if (gesture === 'orbit') last = now
          }
          if (!gesture) return
          if (gesture === 'orbit') this.orbit(now.x - last.x, now.y - last.y)
          else {
            const turn = ((now.angle - last.angle + 540) % 360) - 180
            const before = Math.abs(twist)
            twist += turn
            // Small twists happen by accident while zooming
            const yaw = before > 9 ? turn : Math.abs(twist) > 9 ? Math.sign(twist) * (Math.abs(twist) - 9) : 0
            const hold = this.world(last.x, last.y)
            this.yaw += yaw
            this.zoom = clamp((this.zoom * now.size) / last.size, 0.18, 34)
            this.update()
            const to = this.world(now.x, now.y)
            this.onPan?.()
            this.move(this.target.x + hold.x - to.x, this.target.z + hold.z - to.z)
          }
          last = now
          return
        }
        drag = true
        if (e.buttons === 2 || e.shiftKey || this.turning) {
          this.orbit(p.x - old.x, p.y - old.y)
          return
        }
        const d = pan(old, p),
          dt = Math.max(1, e.timeStamp - speed.at),
          k = Math.min(1, dt / 60)
        speed = { x: speed.x + (d.x / dt - speed.x) * k, z: speed.z + (d.z / dt - speed.z) * k, at: e.timeStamp }
      }
      canvas.onpointerup = (e) => {
        if (!points.delete(e.pointerId)) return
        begin()
        if (points.size) {
          speed = { x: 0, z: 0, at: e.timeStamp }
          return
        }
        canvas.classList.remove('dragging')
        if (!drag && e.button === 0) this.onPick?.(local(e))
        else if (e.pointerType === 'touch' && e.timeStamp - speed.at < 60 && !calm.matches)
          this.glide = { x: speed.x, z: speed.z, at: performance.now() }
      }
      canvas.onpointercancel = (e) => {
        points.delete(e.pointerId)
        begin()
        drag = true
        if (!points.size) canvas.classList.remove('dragging')
      }
      canvas.onkeydown = (e) => {
        if (e.key === '+' || e.key === '=') this.scale(1.25)
        if (e.key === '-') this.scale(0.8)
        if (!e.key.startsWith('Arrow')) return
        e.preventDefault()
        if (this.turning) {
          this.orbit(
            e.key === 'ArrowLeft' ? -28 : e.key === 'ArrowRight' ? 28 : 0,
            e.key === 'ArrowUp' ? -16 : e.key === 'ArrowDown' ? 16 : 0,
          )
          return
        }
        const at = this.world(
          this.w / 2 + (e.key === 'ArrowLeft' ? -85 : e.key === 'ArrowRight' ? 85 : 0),
          this.h / 2 + (e.key === 'ArrowUp' ? -85 : e.key === 'ArrowDown' ? 85 : 0),
        )
        this.move(at.x, at.z)
      }
    }
    pick(p, allowBuildings = true) {
      const v = this.world(p.x, p.y)
      if (allowBuildings && this.layers.buildings) {
        const hit = this.ray.intersectObjects(this.city.group.children, false)[0]
        if (hit) return { building: this.data.buildings[hit.object.userData.ids[hit.faceIndex]] }
      }
      let best = Math.max(11, this.mpp * 16),
        road
      for (const e of this.graph.edges) {
        const dx = v.x - e.from.x,
          dz = v.z - e.from.z
        if (Math.abs(dx) > best + e.length || Math.abs(dz) > best + e.length) continue
        const t = clamp(dx * e.dx + dz * e.dz, 0, e.length)
        const dist = Math.hypot(dx - e.dx * t, dz - e.dz * t)
        if (dist < best) {
          best = dist
          road = e.road
        }
      }
      return { road }
    }
    overlay(name, paths, color, width, y, opacity = 1) {
      const old = this.overlays[name]
      if (old) {
        this.scene.remove(old)
        old.geometry.dispose()
        old.material.dispose()
        delete this.overlays[name]
      }
      if (paths.length) {
        const mesh = ribbons(paths, color, width, y, opacity)
        mesh.renderOrder = 35 + Math.round(y)
        this.overlays[name] = mesh
        this.scene.add(mesh)
      }
      this.dirty = true
    }
    theme(night) {
      if (night === this.night) return
      this.night = night
      this.city.mat.uniforms.night.value = night ? 1 : 0
      this.decks.material.uniforms.night.value = night ? 1 : 0
      this.mapLight()
      M.floor.night.value = night ? 1 : 0
      this.sun()
      this.scene.background.set(night ? '#0a1625' : '#a4babb')
      this.dirty = true
    }
    volumes(sim) {
      if (this.driving) return // no traffic colours at street level
      const levels = [[], [], []]
      if (this.layers.heat) {
        for (const lane of sim.groups.values()) {
          const c = lane[0]
          if (sim.closed.has(c.e.road.index)) continue
          const speed = lane.reduce((n, v) => n + v.v, 0) / lane.length / c.e.road.speed
          levels[speed < 0.32 ? 2 : speed < 0.68 ? 1 : 0].push(edgePath(c.e))
        }
      }
      levels.forEach((paths, i) =>
        this.overlay(
          'heat' + i,
          paths,
          ['#28d9b4', '#ffb54d', '#ff4a5e'][i],
          4.8 + i * 0.55,
          0.4 + i * 0.1,
          0.57,
        ),
      )
    }
    draw(sim, alpha = 1) {
      this.more = false
      const past = this.look === 'photo' && this.past
      const detail = this.street.update(this, sim)
      const f = M.floor
      f.real.value = 0
      f.time.value = (performance.now() / 1000) % 3600
      f.wet.value = this.wet ? 0.45 + this.wet * 0.4 : 0
      if (this.look === 'photo') this.photo.update(this.target.x, this.target.z, this.street.reach * 1.9, this.mpp / this.renderer.getPixelRatio())
      this.rain.update(past ? 0 : this.wet || 0, this.night, this.target.x, 0, this.target.z, { mpp: this.mpp, w: this.w, h: this.h / Math.sin((this.pitch * Math.PI) / 180) })
      this.shades.visible = this.mpp < 2.2 && !past
      if (this.farShade !== this.mpp > 0.75) {
        this.farShade = this.mpp > 0.75
        for (const s of this.shades.children) s.geometry = this.farShade ? s.userData.high : s.userData.all
      }
      this.floor.detail(this.mpp)
      this.shades.children.forEach((s) => (s.visible = this.layers.buildings || s.geometry === this.decks.geometry))
      this.decks.visible = !past
      if (past) for (const m of [...this.street.all, this.street.shade]) m.visible = false
      for (let i = 0; i < 3; i++) {
        const o = this.overlays['heat' + i]
        if (o) o.visible = !detail && !past
      }
      this.people.visible = !!this.layers.people
      if (this.people.visible) {
        const attr = this.people.geometry.attributes.position
        this.walkers.forEach(({ p, d, start, v }, index) => {
          const len = d.at(-1) || 1
          const at = Math.abs(((sim.t * v + start) % (2 * len)) - len)
          let k = 1
          while (k < d.length - 1 && d[k] < at) k++
          const t = (at - d[k - 1]) / Math.max(0.01, d[k] - d[k - 1])
          attr.setXYZ(
            index,
            p[k * 2 - 2] * (1 - t) + p[k * 2] * t,
            2,
            p[k * 2 - 1] * (1 - t) + p[k * 2 + 1] * t,
          )
        })
        attr.needsUpdate = true
      }
      this.responder.visible = !!this.dispatch
      if (this.dispatch) {
        const job = this.dispatch
        let elapsed = (sim.t - job.started) * job.factor
        let edge = job.path[0]
        for (const part of job.path) {
          edge = part
          if (elapsed <= part.seconds) break
          elapsed -= part.seconds
        }
        if (sim.t - job.started >= job.duration) {
          this.dispatch = null
          this.onArrival?.()
        } else {
          const d = (elapsed / edge.seconds) * edge.length
          const unit = this.responder
          unit.position.set(edge.from.x + d * edge.dx, 7 + M.height(edge, d), edge.from.z + d * edge.dz)
          unit.scale.setScalar(clamp(2 * this.mpp, 1, 5))
          unit.rotation.y = -Math.atan2(edge.dz, edge.dx)
          unit.material.color.set(Math.floor(sim.t * 2) % 2 ? '#ff4949' : '#ffffff')
        }
      }
      this.fringe.visible = this.city.group.visible = this.layers.buildings && !past
      this.stops.visible = this.layers.stops
      this.cars.visible = this.layers.traffic && !past
      if (this.cars.visible) {
        let i = 0
        const scale = clamp(this.mpp * 1.16, 1, 4)
        for (const c of sim.cars) {
          if (c.blocked || c.parked) continue
          const [x, z, angle, y] = sim.position(c, alpha),
            d = this.dummy
          if (detail) {
            if (
              Math.max(Math.abs(x - this.target.x), Math.abs(z - this.target.z)) < this.street.reach
            )
              this.street.car(c, x, z, angle, this.night, y)
            continue
          }
          d.position.set(x, 1.6 + y, z)
          d.rotation.y = -angle
          d.scale.set((c.kind === 'bus' ? 10 : 5.2) * scale, 2.4, 2.65 * scale)
          d.updateMatrix()
          this.cars.setMatrixAt(i, d.matrix)
          this.cars.setColorAt(
            i++,
            this.dye.set(
              c.kind === 'bus' ? '#56baff' : c.v < 1 ? '#ff4c45' : this.night ? '#fff1bf' : '#2e3a54',
            ),
          )
        }
        this.cars.count = i
        this.cars.instanceMatrix.needsUpdate = true
        if (this.cars.instanceColor) this.cars.instanceColor.needsUpdate = true
      }
      this.street.parts.commit()
      this.edge.render()
      this.dirty = false
    }
  }
  Object.assign(M, { CityView, edgePath, roadPath })
})(globalThis.Metropolis, THREE)
