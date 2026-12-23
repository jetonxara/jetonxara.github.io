// WebGL scene. Geometry is shared across buildings and vehicles to reduce draw calls.
;(function (M, T) {
  'use strict'
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x))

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
      const first = pos.length / 3
      for (let j = 0; j < n; j++) {
        pos.push(p[2 * j], h, p[2 * j + 1])
        attr.push(1, seed, 1)
        uv.push(0, 0)
      }
      for (const [a, b, c] of roofs) {
        const up = (verts[b].y - verts[a].y) * (verts[c].x - verts[a].x) - (verts[b].x - verts[a].x) * (verts[c].y - verts[a].y) > 0
        add(first + a, first + (up ? b : c), first + (up ? c : b))
        ids.push(index)
      }
      for (let j = 0; j < n; j++) {
        const k = 2 * j,
          l = (k + 2) % p.length
        const x = p[k],
          z = p[k + 1],
          u = p[l],
          v = p[l + 1]
        const length = Math.hypot(x - u, v - z) || 1
        const light = 0.5 + (0.5 * Math.sign(area) * (0.62 * (u - x) - 0.78 * (v - z))) / length
        const i = pos.length / 3
        pos.push(x, 0, z, u, 0, v, u, h, v, x, h, z)
        uv.push(0, 0, length, 0, length, h, 0, h)
        for (let q = 0; q < 4; q++) attr.push(light, seed, 0)
        if (area > 0) add(i, i + 2, i + 1, i, i + 3, i + 2)
        else add(i, i + 1, i + 2, i, i + 2, i + 3)
        ids.push(index, index)
      }
    })
    const mat = new T.ShaderMaterial({
      uniforms: { night: { value: 1 }, lift: { value: 1 }, real: { value: 0 }, ...M.air, sat: M.floor.sat, satNear: M.floor.satNear, satFar: M.floor.satFar, satNearBox: M.floor.satNearBox, satFarBox: M.floor.satFarBox },
      vertexShader: `
  attribute vec3 details;
  varying vec3 face;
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
  varying vec3 face;
  varying vec2 wall;
  varying vec3 at3;
  varying float far;
  ${M.airCode}
  ${M.satCode}
  ${M.facadeCode}
  float rand(vec2 p){return fract(sin(dot(p,vec2(21.32,73.37)))*1254.215);}
  void main(){
   if(real>.5){gl_FragColor=vec4(air(facade(),at3,far),1.);return;}
   float l=face.x,s=face.y;
   vec3 dark=mix(vec3(.045,.079,.134),vec3(.158,.26,.37),l)*(.76+.45*s);
   vec3 day=mix(vec3(.47,.49,.51),vec3(.88,.85,.8),l)*(.9+.15*s);
   if(face.z>.5){
    dark=mix(vec3(.147,.218,.313),vec3(.27,.371,.469),s);
    day=mix(vec3(.89,.88,.845),vec3(.99,.965,.91),s);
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
      geo.setAttribute('details', new T.Float32BufferAttribute(tile.attr, 3))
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
      this.floor = new M.Floor(this.scene, data, graph)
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
      this.target.x = clamp(x, -this.data.bounds[0], this.data.bounds[0])
      this.target.z = clamp(z, -this.data.bounds[1], this.data.bounds[1])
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
      this.city.group.visible = this.layers.buildings && !past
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
      this.renderer.render(this.scene, this.camera)
      this.dirty = false
    }
  }
  Object.assign(M, { CityView, edgePath, roadPath })
})(globalThis.Metropolis, THREE)
