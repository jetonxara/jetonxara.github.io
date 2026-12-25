// The cars of the traffic when they are close: smooth bodies, wheels that roll and steer, working lamps
;(function (M, T) {
  'use strict'
  const NAMES = ['sedan', 'hatch', 'suv', 'van'],
    PAINT = ['#e6e8e9', '#b4b9be', '#22262b', '#7d1a20', '#1b3a66', '#cfc9ba', '#474c53', '#f1f1ee', '#121417', '#66757f', '#9a3526', '#33513f', '#8a9096', '#2c5a8c']
  const bytes = (text, Type) => {
    const raw = atob(text),
      b = new Uint8Array(raw.length)
    for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i)
    return new Type(b.buffer)
  }
  function body(k, n) {
    const q = bytes(k.p, Uint16Array),
      m = bytes(k.n, Int8Array),
      uv = bytes(k.u, Uint16Array),
      c = bytes(k.c, Uint8Array),
      count = q.length / 3,
      look = new Float32Array(count * 4) // u, v, kind, shade
    for (let i = 0; i < count; i++) look.set([(uv[i * 2] / 65535 + n) / 4, uv[i * 2 + 1] / 65535, c[i * 2], c[i * 2 + 1] / 255], i * 4)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(Float32Array.from(q, (v) => (v / 65535) * 5.4 - 2.7), 3))
    g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(m, (v) => v / 127), 3))
    g.setAttribute('look', new T.BufferAttribute(look, 4))
    g.setIndex(new T.BufferAttribute(bytes(k.i, Uint16Array), 1))
    return g
  }
  // A tyre with a rounded shoulder and a wheel with ten spokes, radius 1, width 0.62
  function wheel() {
    const tyre = new T.LatheGeometry([[0.66, -0.29], [0.9, -0.31], [1, -0.23], [1, 0.23], [0.9, 0.31], [0.66, 0.29]].map(([r, y]) => new T.Vector2(r, y)), 26).rotateX(Math.PI / 2),
      parts = [
        [tyre, '#1a1b1d'],
        [new T.CylinderGeometry(0.67, 0.67, 0.36, 24, 1, true).rotateX(Math.PI / 2), '#6d7278'],
        [new T.CylinderGeometry(0.62, 0.62, 0.1, 20).rotateX(Math.PI / 2), '#202326'],
        [new T.CylinderGeometry(0.15, 0.15, 0.5, 12).rotateX(Math.PI / 2), '#b9bdc1'],
      ]
    for (let i = 0; i < 5; i++) for (const s of [-0.11, 0.11]) parts.push([new T.BoxGeometry(0.085, 0.58, 0.46).translate(0, 0.38, 0).rotateZ((i * 2 * Math.PI) / 5 + s), '#c9cdd1'])
    return M.merge(parts)
  }
  class Fleet {
    constructor(world) {
      this.world = world
      this.phone = world.phone
      this.reach = this.phone ? 88 : 165
      const art = { value: null },
        mask = { value: null },
        load = (i, slot, srgb) => {
          const t = new T.Texture(i)
          t.flipY = false
          if (srgb) t.colorSpace = T.SRGBColorSpace
          t.anisotropy = 4
          t.needsUpdate = true
          slot.value = t
        }
      // Without the pictures the simple shapes stay
      this.ready = !!M.fleetArt
      this.checkArt=()=>{if(M.fleetArt&&!art.value){
        load(M.fleetArt[0],art,true);load(M.fleetArt[1],mask);this.ready=true
      }}
      this.checkArt()
      const night = world.view.city.mat.uniforms.night
      const paint = new T.MeshStandardMaterial({ metalness: 0.4, roughness: 0.3 })
      paint.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { art, mask, night })
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec4 look; attribute vec4 lamps; varying vec4 vLook; varying vec4 vLamps; varying float side;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n vLook=look; vLamps=lamps; side=position.z;')
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec4 vLook; varying vec4 vLamps; varying float side; uniform sampler2D art,mask; uniform float night; vec4 bits; float sort;')
          .replace(
            '#include <color_fragment>',
            `sort=floor(vLook.z+.5); bits=texture2D(mask,vLook.xy); vec3 thing=texture2D(art,vLook.xy).rgb;
   diffuseColor.rgb=sort<.5?vColor:sort<1.5?vec3(.006,.009,.012):sort<2.5?vec3(.012,.013,.015):vec3(.002);
   if(sort<.5||sort>1.5&&sort<2.5)diffuseColor.rgb=mix(diffuseColor.rgb,thing,bits.r); else bits=vec4(0.);`,
          )
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sort>.5&&sort<1.5?.03:sort<.5?mix(roughness,.45,bits.r):.75;')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=sort<.5?metalness*(1.-bits.r):0.;')
          .replace(
            '#include <emissivemap_fragment>',
            `float tail=bits.g*(1.-bits.b), head=bits.b*(1.-bits.g), turn=bits.g*bits.b;
   totalEmissiveRadiance+=vec3(1.,.035,.02)*tail*(vLamps.x>.5?1.5:night*.42)+vec3(1.,.95,.84)*head*(night*1.6+.06)+vec3(1.,.42,.03)*turn*(side<0.?vLamps.y:vLamps.z)*1.7;`,
          )
          .replace(
            '#include <aomap_fragment>',
            'float ao=vLook.w; reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*ao; reflectedLight.directDiffuse*=mix(.4,1.,ao); reflectedLight.directSpecular*=ao;',
          )
      }
      world.paints.push(paint)
      const n = (this.max = this.phone ? 48 : 140)
      this.kinds = NAMES.map((name, i) => {
        const k = FLEET[name],
          g = body(k, i),
          lamps = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)
        g.setAttribute('lamps', lamps)
        const m = new T.InstancedMesh(g, paint, n)
        m.frustumCulled = false
        m.count = 0
        m.setColorAt(0, new T.Color())
        m.renderOrder = -4
        world.group.add(m)
        return { ...k, p: 0, i: 0, name, m, lamps }
      })
      const dull = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3 })
      world.paints.push(dull)
      this.wheels = new T.InstancedMesh(wheel(), dull, n * 16)
      this.signs = new T.InstancedMesh(new T.BoxGeometry(0.2, 0.13, 0.62), new T.MeshBasicMaterial({ color: '#ffd84a' }), n)
      for (const m of [this.wheels, this.signs]) {
        m.frustumCulled = false
        m.count = 0
        world.group.add(m)
      }
      this.o = new T.Object3D()
      this.o.rotation.order = 'YZX'
      this.w = new T.Object3D()
      this.w.rotation.order = 'YXZ'
      this.a = new T.Matrix4()
      this.c = new T.Color()
      if(M.fleetArt)globalThis.FLEET = null
    }
    begin(dt) {
      if(!this.ready)this.checkArt()
      this.dt = dt
      for (const k of this.kinds) k.m.count = 0
      this.wheels.count = this.signs.count = 0
    }
    kind(id) {
      return id % 9 === 4 ? 0 : [0, 1, 2, 1, 0, 3, 1, 2][id % 8]
    }
    // False: no room or too far, then the simple shape is used
    put(c, x, y, z, angle, tilt, far, brake, blink) {
      if (!this.ready || far > this.reach || c.kind === 'bus') return false
      const k = this.kinds[this.kind(c.id)],
        i = k.m.count
      if (i >= this.max) return false
      const o = this.o,
        dt = this.dt
      // Leaning and diving, from the change of speed
      if (dt > 0) {
        const a = Math.max(-6, Math.min(4, (c.v - (c.vWas ?? c.v)) / Math.max(dt, 0.008)))
        c.vWas = (c.vWas ?? c.v) + (c.v - (c.vWas ?? c.v)) * Math.min(1, dt * 5)
        c.nod = (c.nod || 0) + (Math.max(-0.028, Math.min(0.022, a * 0.0045)) - (c.nod || 0)) * Math.min(1, dt * 5)
        const turn = Math.atan2(Math.sin(angle - (c.aWas ?? angle)), Math.cos(angle - (c.aWas ?? angle)))
        c.aWas = angle
        const want = c.v > 0.4 ? Math.max(-0.55, Math.min(0.55, (turn / (c.v * dt)) * 2.6)) : c.steer || 0
        c.steer = (c.steer || 0) + (want - (c.steer || 0)) * Math.min(1, dt * 6)
        c.rolled = ((c.rolled || 0) + (c.v * dt) / k.r) % (Math.PI * 200)
      }
      o.position.set(x, y, z)
      o.rotation.set((c.steer || 0) * Math.min(1, c.v / 9) * 0.09, -angle, tilt)
      o.updateMatrix()
      const base = this.a.copy(o.matrix)
      o.rotation.z = tilt + (c.nod || 0)
      o.updateMatrix()
      k.m.setMatrixAt(i, o.matrix)
      const taxi = c.id % 9 === 4
      k.m.setColorAt(i, this.c.set(taxi ? '#f2b705' : k.name === 'van' && c.id % 3 ? '#e9eaea' : PAINT[(c.id * 5) % PAINT.length]))
      k.lamps.setXYZW(i, brake ? 1 : 0, blink < 0 ? 1 : 0, blink > 0 ? 1 : 0, 0)
      k.m.count = i + 1
      const w = this.w
      if (taxi) {
        w.position.set(-0.35, k.h + 0.05, 0)
        w.rotation.set(0, 0, 0)
        w.scale.setScalar(1)
        w.updateMatrix()
        this.signs.setMatrixAt(this.signs.count++, w.matrix.premultiply(o.matrix))
      }
      if (far < this.reach * 0.75)
        for (const ax of k.axle)
          for (const s of [-1, 1]) {
            w.position.set(ax, k.r, s * (k.w - k.r * 0.3 - 0.015))
            w.rotation.set(0, ax > 0 ? -(c.steer || 0) : 0, -(c.rolled || 0))
            w.scale.setScalar(k.r)
            w.updateMatrix()
            this.wheels.setMatrixAt(this.wheels.count++, w.matrix.premultiply(base))
          }
      else
        for (const ax of k.axle) {
          // Far away one long roller does for both sides
          w.position.set(ax, k.r, 0)
          w.rotation.set(0, 0, 0)
          w.scale.set(k.r, k.r, (k.w - 0.02) / 0.31)
          w.updateMatrix()
          this.wheels.setMatrixAt(this.wheels.count++, w.matrix.premultiply(base))
        }
      return true
    }
    commit() {
      for (const k of this.kinds) {
        k.m.instanceMatrix.needsUpdate = k.m.instanceColor.needsUpdate = k.lamps.needsUpdate = true
      }
      this.wheels.instanceMatrix.needsUpdate = this.signs.instanceMatrix.needsUpdate = true
    }
  }
  Object.assign(M, { Fleet })
})(globalThis.Metropolis, THREE)
