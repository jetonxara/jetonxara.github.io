// The car you drive. The model is "Car Concept" by Eric Chadwick, © Darmstadt Graphics Group, CC BY 4.0, simplified for the web.
// Also: the marks and the smoke that its tyres leave behind
;(function (M, T) {
  'use strict'
  const COLOURS = ['#b3121d', '#e9eaeb', '#15171a', '#1c4f9c', '#c9a227', '#3f6b57']
  const bytes = (text, Type) => {
    const raw = atob(text),
      b = new Uint8Array(raw.length)
    for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i)
    return new Type(b.buffer)
  }
  function shape(part) {
    const { lo, hi } = CAR,
      q = bytes(part.p, Uint16Array),
      n = bytes(part.n, Int8Array),
      c = bytes(part.c, Uint8Array),
      count = q.length / 3,
      pos = new Float32Array(q.length),
      nor = new Float32Array(q.length),
      col = new Float32Array(count * 3),
      shade = new Float32Array(count)
    for (let i = 0; i < q.length; i++) ((pos[i] = lo + (q[i] / 65535) * (hi - lo)), (nor[i] = n[i] / 127))
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) col[i * 3 + k] = (c[i * 4 + k] / 255) ** 2.2
      shade[i] = c[i * 4 + 3] / 255
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.BufferAttribute(nor, 3))
    g.setAttribute('color', new T.BufferAttribute(col, 3))
    g.setAttribute('shade', new T.BufferAttribute(shade, 1))
    g.setIndex(new T.BufferAttribute(bytes(part.i, Uint16Array), 1))
    return g
  }
  // Corners and gaps are darker, also in reflections
  function shaded(m, extra) {
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shade; varying float vShade;').replace('#include <color_vertex>', '#include <color_vertex>\n vShade=shade;')
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vShade;')
        .replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>
   reflectedLight.indirectDiffuse*=vShade; reflectedLight.indirectSpecular*=vShade*vShade; reflectedLight.directDiffuse*=mix(.45,1.,vShade); reflectedLight.directSpecular*=vShade;
   #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect*=vShade*vShade; clearcoatSpecularDirect*=vShade;
   #endif`,
        )
      extra?.(s)
    }
    m.customProgramCacheKey = () => 'shaded' + (extra ? 'glass' : '')
    return m
  }
  class MyCar {
    constructor(world) {
      this.world = world
      this.group = new T.Group()
      this.body = new T.Group()
      this.group.add(this.body)
      const S = (o) => {
        const m = shaded(new T.MeshStandardMaterial({ vertexColors: true, ...o }))
        world.paints.push(m)
        return m
      }
      this.paint = shaded(new T.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03 }))
      world.paints.push(this.paint)
      this.colour(0)
      const glass = shaded(new T.MeshStandardMaterial({ color: '#0a0e12', roughness: 0.02, metalness: 0, transparent: true, depthWrite: false }), (s) => {
        s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rim=1.-abs(dot(normal,normalize(vViewPosition))); diffuseColor.a=mix(.50,.96,pow(rim,2.5)); outgoingLight/=max(.2,diffuseColor.a);\n#include <opaque_fragment>')
      })
      world.paints.push(glass)
      const lamp = (c) => new T.MeshBasicMaterial({ color: c })
      this.lamps = { front: lamp('#fff'), brake: lamp('#7a1510'), signal: lamp('#5a2a08') }
      this.screen()
      const inside = S({ roughness: 0.75, metalness: 0 })
      const add = (name, material, to = this.body) => {
        const m = new T.Mesh(shape(CAR[name]), material)
        to.add(m)
        return m
      }
      add('paint', this.paint)
      add('trim', S({ roughness: 0.42, metalness: 0.25 }))
      add('chrome', S({ roughness: 0.12, metalness: 1 }))
      add('inside', inside)
      this.glass = add('glass', glass)
      this.glass.renderOrder = 45
      for (const k of ['front', 'brake', 'signal']) add(k, this.lamps[k])
      const dash = add('dash', new T.MeshBasicMaterial({ map: this.dashMap }))
      this.flat(dash.geometry)
      // The steering wheel turns around its own column
      this.wheel = new T.Group()
      this.wheel.position.set(0.935 - 0.09, 0.65, 0)
      this.column = new T.Vector3(-0.9425, 0.334, 0).normalize()
      add('steer', inside, this.wheel)
      this.body.add(this.wheel)
      // Four wheels. The brakes do not turn with them
      const rim = S({ roughness: 0.28, metalness: 0.9 }),
        rubber = S({ roughness: 0.85, metalness: 0 }),
        pad = S({ roughness: 0.4, metalness: 0.2 }),
        parts = [
          [shape(CAR.tyre), rubber],
          [shape(CAR.rim), rim],
        ],
        brake = shape(CAR.pad)
      this.wheels = [
        [1.4, -1],
        [1.4, 1],
        [-1.4, -1],
        [-1.4, 1],
      ].map(([x, side]) => {
        const turn = new T.Group(),
          roll = new T.Group()
        turn.position.set(x, 0.384, side * 0.98)
        // The model of the wheel is the left one. Turned around it fits on the right
        const flip = new T.Group()
        if (side > 0) flip.rotation.y = Math.PI
        for (const [g, m] of parts) flip.add(new T.Mesh(g, m))
        roll.add(flip)
        const p = new T.Mesh(brake, pad)
        if (side > 0) p.rotation.y = Math.PI
        turn.add(roll, p)
        this.group.add(turn)
        return { turn, roll, front: x > 0, side, x, rolled: 0 }
      })
      this.group.traverse((m) => m.isMesh && m !== this.glass && (m.renderOrder = -5))
      this.marks()
    }
    colour(i = (this.tint + 1) % COLOURS.length) {
      this.tint = i
      this.paint.color.set(COLOURS[i])
    }
    // Lay the screen of the dashboard flat over its surface
    flat(g) {
      g.computeBoundingBox()
      const { min, max } = g.boundingBox,
        p = g.attributes.position,
        uv = new Float32Array(p.count * 2)
      for (let i = 0; i < p.count; i++) {
        uv[i * 2] = (p.getZ(i) - min.z) / (max.z - min.z)
        uv[i * 2 + 1] = (p.getY(i) - min.y) / (max.y - min.y)
      }
      g.setAttribute('uv', new T.BufferAttribute(uv, 2))
    }
    screen() {
      const c = (this.dash = document.createElement('canvas'))
      c.width = 512
      c.height = 192
      this.dashMap = new T.CanvasTexture(c)
      this.dashMap.colorSpace = T.SRGBColorSpace
    }
    drawDash(kmh, gear, rpm, red, left, right) {
      const key = [kmh, gear, Math.round(rpm / 120), left, right].join()
      if (key === this.dashKey) return
      this.dashKey = key
      const g = this.dash.getContext('2d')
      g.fillStyle = '#05080c'
      g.fillRect(0, 0, 512, 192)
      const n = 32,
        on = Math.round((rpm / red) * n)
      for (let i = 0; i < n; i++) {
        g.fillStyle = i < on ? (i > n * 0.86 ? '#ff4031' : i > n * 0.7 ? '#ffb340' : '#5ce7cc') : '#1a242e'
        g.fillRect(38 + i * 13.7, 24, 9, 26)
      }
      g.textAlign = 'center'
      g.fillStyle = '#f3f8fb'
      g.font = '700 104px system-ui, sans-serif'
      g.fillText(kmh, 256, 154)
      g.font = '700 62px system-ui, sans-serif'
      g.fillStyle = '#5ce7cc'
      g.fillText(gear, 420, 146)
      g.fillStyle = '#7f93a3'
      g.font = '500 24px system-ui, sans-serif'
      g.fillText('km/h', 96, 142)
      g.fillStyle = '#39ff8f'
      if (left) g.fillText('◀', 24, 48)
      if (right) g.fillText('▶', 490, 48)
      this.dashMap.needsUpdate = true
    }
    // --- Tyre marks and smoke ---
    marks() {
      const n = (this.max = 900),
        g = new T.BufferGeometry()
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 12), 3))
      g.setAttribute('dark', new T.BufferAttribute(new Float32Array(n * 4), 1))
      const index = []
      for (let i = 0; i < n; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2)
      g.setIndex(index)
      this.trail = new T.Mesh(
        g,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
          uniforms: M.air,
          vertexShader: 'attribute float dark; varying float a,far; void main(){ a=dark; vec4 p=modelViewMatrix*vec4(position,1.); far=-p.z; gl_Position=projectionMatrix*p; }',
          fragmentShader: 'varying float a,far; uniform float haze; void main(){ gl_FragColor=vec4(.03,.03,.035,a*exp(-haze*haze*far*far)); }',
        }),
      )
      this.trail.frustumCulled = false
      this.trail.renderOrder = 33
      this.at = 0
      const s = new T.BufferGeometry(),
        m = 140
      s.setAttribute('position', new T.BufferAttribute(new Float32Array(m * 3), 3))
      s.setAttribute('look', new T.BufferAttribute(new Float32Array(m * 2), 2))
      this.puffs = Array.from({ length: m }, () => ({ life: 0 }))
      this.smoke = new T.Points(
        s,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { size: this.world.glow.material.uniforms.size, tone: { value: new T.Color() } },
          vertexShader: 'attribute vec2 look; varying float a; uniform float size; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; a=look.y*smoothstep(1.2,3.5,-p.z); gl_PointSize=min(420.,look.x*size/max(.5,-p.z)); }',
          fragmentShader: 'varying float a; uniform vec3 tone; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(tone,a*pow(max(0.,1.-r),1.5)); }',
        }),
      )
      this.smoke.frustumCulled = false
      this.smoke.renderOrder = 58
      this.world.group.add(this.trail, this.smoke)
    }
    clear() {
      this.trail.geometry.attributes.dark.array.fill(0)
      this.trail.geometry.attributes.dark.needsUpdate = true
      for (const w of this.wheels) w.last = null
      for (const p of this.puffs) p.life = 0
    }
    tracks(d, dt, m) {
      const cx = Math.cos(d.angle),
        cz = Math.sin(d.angle),
        g = this.trail.geometry,
        wet = this.world.wet
      for (const w of this.wheels) {
        const slide = w.front ? m.front : m.rear
        if (slide < 0.12 || d.easy) {
          w.last = null
          continue
        }
        const x = d.x + cx * w.x - cz * w.side * 0.98,
          z = d.z + cz * w.x + cx * w.side * 0.98,
          y = d.y + 0.16,
          dark = slide * (d.offroad ? 0.25 : wet ? 0.18 : 0.62)
        const now = [x + cz * 0.12, y, z - cx * 0.12, x - cz * 0.12, y, z + cx * 0.12, dark]
        const l = w.last
        if (l && Math.hypot(l[0] - now[0], l[2] - now[2]) < 0.22) continue
        if (l && Math.hypot(l[0] - now[0], l[2] - now[2]) < 4) {
          const i = this.at++ % this.max
          g.attributes.position.array.set([l[0], l[1], l[2], l[3], l[4], l[5], now[0], y, now[2], now[3], y, now[5]], i * 12)
          g.attributes.dark.array.set([l[6], l[6], dark, dark], i * 4)
          for (const [a, k] of [[g.attributes.position, 12], [g.attributes.dark, 4]]) (a.addUpdateRange(i * k, k), (a.needsUpdate = true))
        }
        w.last = now
        if (slide > 0.45 && Math.random() < slide * 0.8) {
          const p = this.puffs[(this.next = ((this.next || 0) + 1) % this.puffs.length)]
          Object.assign(p, { x, y: y + 0.15, z, life: 1, vx: d.vx * 0.12 + Math.random() - 0.5, vz: d.vz * 0.12 + Math.random() - 0.5, a: slide * (d.offroad ? 0.3 : wet ? 0.2 : 0.28) })
        }
      }
      const s = this.smoke.geometry.attributes
      let any = false
      this.puffs.forEach((p, i) => {
        if (p.life <= 0) return s.look.setXY(i, 0, 0)
        any = true
        p.life -= dt * 0.75
        p.x += p.vx * dt
        p.z += p.vz * dt
        p.y += dt * 0.55
        s.position.setXYZ(i, p.x, p.y, p.z)
        s.look.setXY(i, 0.7 + (1 - p.life) * 3.4, Math.max(0, p.life) ** 1.4 * p.a)
      })
      this.smoke.visible = any
      s.position.needsUpdate = s.look.needsUpdate = any
      this.smoke.material.uniforms.tone.value.set(d.offroad ? '#b8a684' : this.world.view.night ? '#6b7486' : '#eceff1')
    }
    // --- One picture ---
    pose(d, dt, now) {
      const m = d.motion,
        night = this.world.view.night
      this.group.position.set(d.x, d.y + 0.14, d.z)
      this.group.rotation.set(0, 0, 0)
      this.group.rotateY(-d.angle)
      this.group.rotateZ(d.tilt)
      this.body.rotation.set(m.roll, 0, m.dive)
      this.body.position.y = m.heave
      for (const w of this.wheels) {
        w.turn.rotation.y = w.front ? -d.steer : 0
        const stuck = !w.front && m.locked && !d.easy
        w.rolled -= stuck ? 0 : ((d.forward + (!w.front && m.spinning && !d.easy ? 9 : 0)) * dt) / 0.384
        w.roll.rotation.z = w.rolled
      }
      this.wheel.quaternion.setFromAxisAngle(this.column, -d.steer * 3.2)
      const flash = now % 760 < 400,
        braking = d.brake > 0.05 && d.forward > -0.2
      this.lamps.brake.color.set(braking ? '#ff2a1c' : night ? '#b01812' : '#5c0f0c')
      this.lamps.front.color.set(night ? '#fffaf0' : '#dfe6ea')
      this.lamps.signal.color.set(d.blink && flash ? '#ffa01e' : '#4a2408')
      this.drawDash(Math.round(d.speed * 3.6), m.gear < 0 ? 'R' : d.speed < 0.3 && !d.gas ? 'N' : m.gear, m.rpm, M.CAR.red, d.blink < 0 && flash, d.blink > 0 && flash)
      this.tracks(d, dt, m)
      return braking
    }
  }
  Object.assign(M, { MyCar })
})(globalThis.Metropolis, THREE)
