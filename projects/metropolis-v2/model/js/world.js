// The city as you see it from a car: sky, haze, facades, sharp ground around you, car bodies, people and lights at night.
// The map view shares the same geometry. It simply runs with the haze at zero
;(function (M, T) {
  'use strict'
  const v3 = (...a) => new T.Vector3(...a)
  // Shared by all shaders. Changing a value here changes it everywhere
  M.air = {
    haze: { value: 0 },
    hazeColor: { value: v3(0.7, 0.76, 0.8) },
    beamAt: { value: v3() },
    beamDir: { value: v3(1, 0, 0) },
    beams: { value: 0 },
    sunDir: { value: v3(-0.5, 0.7, -0.5) },
    glow: { value: v3(1, 1, 1) },
    limit: { value: new T.Vector2(1e6, 1e6) }, // where the data ends
  }
  M.airCode = `
  uniform float haze,beams; uniform vec2 limit; uniform vec3 hazeColor,beamAt,beamDir,sunDir,glow;
  // Two headlights: bright close by, longer in the middle, cut off above
  vec3 headlights(vec3 p){
   if(beams<.5)return vec3(0.);
   vec3 d=p-beamAt; float f=dot(d,beamDir), s=dot(d,vec3(-beamDir.z,0.,beamDir.x));
   float w=1.1+f*.24, a=exp(-pow((s-.55)/w,2.)*1.6)+exp(-pow((s+.55)/w,2.)*1.6);
   float up=exp(-pow(max(0.,d.y-.2)/(1.+f*.05),2.));
   return vec3(1.,.93,.78)*a*up*smoothstep(1.,6.,f)*exp(-f*.036)*.62;
  }
  vec3 air(vec3 c,vec3 p,float far){
   vec3 beam=headlights(p); c+=c*beam*3.4+beam*.07;
   float h=1.-exp(-haze*haze*far*far);
   // The city ends in mist
   if(haze>0.){ vec2 q=limit-abs(p.xz); float m=1.-smoothstep(-300.,590.,min(q.x,q.y)); h=max(h,m*(1.-exp(-far*.006))); }
   return mix(c,hazeColor,clamp(h,0.,1.));
  }`
  // --- Shapes ---
  // Several geometries become one, each with its own colour
  function merge(parts) {
    const pos = [],
      nor = [],
      col = []
    const c = new T.Color()
    for (const [geo, tint, fit] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo
      if (fit) {
        const p = g.attributes.position
        for (let i = 0; i < p.count; i++) {
          const q = fit(p.getX(i), p.getY(i), p.getZ(i))
          p.setXYZ(i, ...q)
        }
        g.computeVertexNormals()
      }
      c.set(tint)
      pos.push(...g.attributes.position.array)
      nor.push(...g.attributes.normal.array)
      for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
    return g
  }
  M.merge = merge
  // A side view, pulled to the width of the car, with rounded edges
  function pull(points, width, bevel, arches = []) {
    const s = new T.Shape()
    points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
    for (const [x, y, r] of arches) {
      s.lineTo(x + r, y)
      s.absarc(x, y, r, 0, Math.PI, false)
    }
    s.closePath()
    const g = new T.ExtrudeGeometry(s, { depth: width - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 })
    g.translate(0, 0, bevel - width / 2)
    return g
  }
  const box = (l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y, z)
  const wheel = (x, z, r = 0.33, w = 0.22) => new T.CylinderGeometry(r, r, w, 18).rotateX(Math.PI / 2).translate(x, r, z)
  const KINDS = {
    sedan: { l: 4.5, w: 1.8, axle: 1.36, low: [[-2.18, 0.34], [-2.24, 0.62], [-2.16, 0.92], [-1.35, 0.97], [0.95, 0.93], [1.75, 0.82], [2.16, 0.66], [2.24, 0.45], [2.16, 0.3]], top: [[-1.72, 0.94], [-1.05, 1.4], [0.12, 1.43], [1.05, 0.92]] },
    hatch: { l: 4.05, w: 1.76, axle: 1.24, low: [[-1.95, 0.34], [-2.0, 0.62], [-1.9, 0.98], [0.9, 0.96], [1.62, 0.86], [1.95, 0.68], [2.02, 0.45], [1.95, 0.3]], top: [[-1.88, 0.95], [-1.6, 1.45], [0.05, 1.49], [0.98, 0.94]] },
    suv: { l: 4.6, w: 1.9, axle: 1.4, low: [[-2.22, 0.42], [-2.28, 0.7], [-2.2, 1.1], [1.0, 1.08], [1.9, 0.98], [2.24, 0.8], [2.3, 0.55], [2.2, 0.4]], top: [[-2.14, 1.06], [-1.86, 1.68], [0.1, 1.72], [1.1, 1.06]] },
  }
  function carShape({ l, w, axle, low, top }, wheels = true) {
    const glass = '#1b2530',
      tyre = '#16181b',
      shrink = (y0) => (x, y, z) => [x, y, y > y0 ? z * (1 - (y - y0) * 0.36) : z]
    const y0 = top[0][1],
      yt = top[1][1]
    const parts = [
      [pull(low, w, 0.07, [[axle, low.at(-1)[1], 0.4], [-axle, low.at(-1)[1], 0.4]].map((a) => a)), '#ffffff'],
      [pull(top, w - 0.16, 0.05), glass, shrink(y0)],
      // the roof and the pillars in the colour of the car
      [pull([[top[1][0] - 0.03, yt - 0.02], [top[1][0] + 0.02, yt + 0.035], [top[2][0], top[2][1] + 0.04], [top[2][0] + 0.06, top[2][1] - 0.02]], w - 0.18, 0.04), '#ffffff', shrink(y0)],
      [pull([[-0.52, y0], [-0.52, yt], [-0.42, yt], [-0.42, y0]], w - 0.12, 0.01), '#ffffff', shrink(y0)],
      [box(l - 0.5, 0.1, w - 0.16, 0, 0.27, 0), '#0e1013'],
      [box(0.06, 0.17, w * 0.56, l / 2 + 0.055, low.at(-1)[1] + 0.12, 0), '#15181c'],
      [box(0.05, 0.12, 0.5, l / 2 + 0.075, low.at(-1)[1] + 0.12, 0), '#d8dadb'],
      [box(0.05, 0.12, 0.5, -l / 2 - 0.075, low[1][1] + 0.02, 0), '#d8dadb'],
      [box(0.05, 0.12, w * 0.8, -l / 2 - 0.02, low[0][1] + 0.05, 0), '#15181c'],
    ]
    for (const s of [-1, 1]) {
      parts.push([box(0.12, 0.13, 0.17, top[3][0] - 0.28, y0 + 0.07, s * (w / 2 + 0.04)), '#ffffff'])
      if (wheels)
        for (const x of [-axle, axle]) {
          parts.push([wheel(x, s * (w / 2 - 0.13)), tyre])
          parts.push([wheel(x, s * (w / 2 - 0.11), 0.2, 0.24).translate(0, 0.13, 0), '#9aa1a8'])
        }
    }
    return merge(parts)
  }
  const lampShape = (l, w, y, x = l / 2 - 0.02, h = 0.15) => merge([-1, 1].map((s) => [box(0.16, h, 0.4, x, y, s * (w / 2 - 0.27)), '#ffffff']))
  function busShape() {
    const parts = [
      [pull([[-5, 0.35], [-5.05, 1.2], [-4.95, 2.95], [4.9, 2.95], [5.05, 1.3], [5, 0.35]], 2.45, 0.08), '#ffffff'],
      [box(9.3, 0.95, 2.49, -0.1, 1.95, 0), '#1b2530'],
      [box(0.1, 1.35, 2.15, 5.02, 1.85, 0), '#1b2530'],
      [box(9.6, 0.12, 2.5, 0, 0.42, 0), '#0e1013'],
      [box(3, 0.22, 1.5, -1, 3.08, 0), '#d5d9dc'],
    ]
    for (const x of [-3, 3.1]) for (const s of [-1, 1]) parts.push([wheel(x, s * 1.12, 0.48, 0.28), '#16181b'])
    return merge(parts)
  }

  // --- The street view itself ---
  M.walkTime = { value: 0 }
  class World {
    constructor(view) {
      this.view = view
      this.phone = Math.min(innerWidth, innerHeight) < 600
      this.group = new T.Group()
      this.group.visible = false
      view.scene.add(this.group)
      this.makeSky()
      this.makeCars()
      this.fronts = new M.Fronts(view, this.group)
      this.makeGlow()
      this.fleet = new M.Fleet(this)
      this.busFleet=new M.CityBus(this)
      this.mine = new M.MyCar(this)
      this.group.add(this.mine.group)
    }
    makeSky() {
      const mat = new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { ...M.air, grain: M.floor.grain, t: { value: 0 }, night: { value: 0 }, cover: { value: 0.45 } },
        vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww; }',
        fragmentShader: `
  uniform sampler2D grain; varying vec3 d; uniform float t,night,cover; uniform vec3 hazeColor,sunDir,glow;
  float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
  float n2(vec2 p){return texture2D(grain,p/128.).g;}
  float fbm(vec2 p){return texture2D(grain,p*.11).r;}
  void main(){
   vec3 v=normalize(d); float up=max(v.y,0.), s=max(dot(v,sunDir),0.);
   vec3 top=mix(vec3(.20,.42,.74),vec3(.012,.024,.062),night);
   vec3 c=mix(hazeColor,top,1.-exp(-up*mix(3.2,4.5,night)));
   float low=1.-clamp(sunDir.y*2.6,0.,1.);
   c+=(1.-night)*glow*(pow(s,6.)*.30*low+pow(s,64.)*.35);
   c+=(1.-night)*vec3(1.,.95,.85)*smoothstep(.9994,.9997,s)*2.;
   if(up>.015){
    vec2 q=v.xz/(up+.12)*1.15+t*.004; float k=smoothstep(1.-cover,1.35-cover,fbm(q)+.12);
    float thick=fbm(q+sunDir.xz*.22); vec3 white=mix(mix(vec3(1.),glow,.45)*(1.08-.42*thick),vec3(.06,.075,.115),night);
    c=mix(c,white,k*smoothstep(.015,.2,up)*.86);
    vec2 g=v.xz/(1.+v.y)*170.; float star=h2(floor(g)); float dist=length(fract(g)-.5);
    c+=night*(1.-k)*step(.984,star)*smoothstep(.34,.0,dist)*(.35+.65*h2(floor(g)+3.))*smoothstep(.03,.3,up);
   }
   // Mount Dajti in the east, lower hills around the rest of the plain
   float az=atan(v.z,v.x), e=v.y/max(length(v.xz),.001);
   float ridge=.118*exp(-pow((az+.12)/.62,2.))+.07*exp(-pow((az-.75)/.5,2.))+.055*exp(-pow((az+1.1)/.45,2.))+.022;
   ridge*=.80+.34*fbm(vec2(az*4.6,2.))+.07*n2(vec2(az*38.,5.));
   if(e<ridge){ float deep=1.-e/ridge; vec3 m=mix(vec3(.30,.40,.44),vec3(.022,.034,.06),night)*(.86+.3*fbm(vec2(az*16.,e*42.)));
    c=mix(m,hazeColor,mix(.50,.93,pow(deep,1.4)));
    c+=night*vec3(1.,.72,.4)*step(.9925,h2(floor(vec2(az*420.,e*520.))))*step(.35,deep)*.5; }
   gl_FragColor=vec4(c,1.);
  }`,
      })
      this.sky = new T.Mesh(new T.SphereGeometry(1000, 32, 20), mat)
      this.sky.renderOrder = 10 // after everything solid, so hidden sky costs nothing
      this.sky.frustumCulled = false
      this.group.add(this.sky)
      // The car paint mirrors this sky
      const scene = new T.Scene(),
        copy = new T.Mesh(this.sky.geometry, mat),
        street = new T.Mesh(new T.CircleGeometry(900, 24).rotateX(-Math.PI / 2).translate(0, -30, 0), new T.MeshBasicMaterial({ color: '#4a4e55' }))
      copy.renderOrder = -1
      scene.add(copy, street)
      // Dark shapes of houses near the horizon make the reflections believable
      const row = new T.MeshBasicMaterial({ color: '#6d6a66' })
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + Math.sin(i * 7) * 0.08,
          h = 60 + 70 * Math.abs(Math.sin(i * 5.3)),
          b = new T.Mesh(new T.BoxGeometry(60, h, 75), row)
        b.position.set(Math.cos(a) * 420, h / 2 - 34, Math.sin(a) * 420)
        b.lookAt(0, b.position.y, 0)
        scene.add(b)
      }
      this.mirror = { scene, street, row, make: new T.PMREMGenerator(this.view.renderer) }
    }
    // Where the sun stands decides the colours of everything
    light(now = false) {
      const { view } = this,
        // Daylight chosen in the evening: take an afternoon sun
        real = view.graph.solar,
        solar = !view.night && !(real.up > 0.03) ? { up: 0.55, x: -0.9, z: 0.75 } : real,
        up = solar.up ?? 0.5
      const sun = M.air.sunDir.value
      if (view.night) sun.set(-0.45, 0.5, 0.5).normalize()
      else {
        const k = Math.max(0.25, solar.up ?? 0.5)
        sun.set(-solar.x * k, Math.max(0.06, up), -solar.z * k).normalize()
      }
      const low = Math.max(0, Math.min(1, 1 - (up - 0.05) / 0.4)),
        wet = this.wet || 0
      const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
      let haze = view.night ? [0.055, 0.085, 0.145] : mix([0.70, 0.79, 0.86], [0.93, 0.74, 0.60], low * 0.75)
      if (!view.night) haze = mix(haze, [0.62, 0.66, 0.70], wet)
      M.air.hazeColor.value.set(...haze)
      M.air.glow.value.set(...mix([1, 0.97, 0.9], [1, 0.62, 0.34], low))
      M.air.haze.value = (view.night ? 0.0011 : 0.00085) * (1 + wet * 1.3)
      view.scene.fog.density = M.air.haze.value
      view.scene.fog.color.setRGB(...haze, T.SRGBColorSpace)
      const u = this.sky.material.uniforms
      u.night.value = view.night ? 1 : 0
      u.cover.value = 0.42 + wet * 0.45
      view.sunlight.position.copy(sun)
      view.sunlight.color.setRGB(...mix([1, 0.97, 0.92], [1, 0.7, 0.45], low), T.SRGBColorSpace)
      view.sunlight.intensity = view.night ? 0.5 : 2.6 - wet * 1.7
      view.skylight.color.set(view.night ? '#6b85b8' : '#dbe7f3')
      view.skylight.groundColor.set(view.night ? '#3b2f22' : '#8c877c')
      view.skylight.intensity = view.night ? 1.7 : 1.7
      const key = [view.night, Math.round(up * 25), Math.round(wet * 4)].join()
      if (key === this.lit && !now) return
      this.lit = key
      this.mirror.street.material.color.set(view.night ? '#0d1320' : '#565a60')
      this.mirror.row.color.set(view.night ? '#1b2231' : '#8f867b')
      this.mirror.map?.dispose()
      this.mirror.map = this.mirror.make.fromScene(this.mirror.scene, 0, 1, 3000)
      for (const m of this.paints) m.envMap = this.mirror.map.texture
      for (const m of this.paints) m.envMapIntensity = view.night ? 2.6 : 0.95
    }
    makeCars() {
      this.paints = []
      const paint = () => {
        const m = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.32 })
        this.paints.push(m)
        return m
      }
      const many = (geo, mat, n) => {
        const m = new T.InstancedMesh(geo, mat, n)
        m.count = 0
        m.frustumCulled = false
        this.group.add(m)
        m.setColorAt(0, new T.Color())
        return m
      }
      this.kinds = {}
      const N = 260
      for (const [name, k] of Object.entries(KINDS)) {
        const y = k.low.at(-3)[1]
        this.kinds[name] = {
          body: many(carShape(k), paint(), N),
          front: many(lampShape(k.l, k.w, y - 0.02), new T.MeshBasicMaterial(), N),
          back: many(lampShape(k.l, k.w, k.low[2][1] - 0.13, -k.l / 2 - 0.02), new T.MeshBasicMaterial(), N),
          ...k,
        }
      }
      this.kinds.bus = {
        l: 10.1, w: 2.45,
        body: many(busShape(), paint(), 60),
        front: many(lampShape(10.1, 2.45, 0.75, 5.0, 0.2), new T.MeshBasicMaterial(), 60),
        back: many(lampShape(10.1, 2.45, 0.9, -5.0, 0.24), new T.MeshBasicMaterial(), 60),
      }
      // A soft dark patch below every car
      const c = document.createElement('canvas')
      c.width = c.height = 64
      const g = c.getContext('2d'),
        r = g.createRadialGradient(32, 32, 6, 32, 32, 32)
      r.addColorStop(0, '#000000b8')
      r.addColorStop(0.55, '#00000078')
      r.addColorStop(1, '#00000000')
      g.fillStyle = r
      g.fillRect(0, 0, 64, 64)
      this.shade = new T.InstancedMesh(
        new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
        900,
      )
      this.shade.frustumCulled = false
      this.shade.renderOrder = 34
      this.group.add(this.shade)
      // People: a body and a head
      const limb = (r0, r1, l, x, y, z) => new T.CylinderGeometry(r0, r1, l, 7).translate(x, y - l / 2, z)
      const figure = [
        [new T.CylinderGeometry(0.17, 0.135, 0.56, 10).scale(0.72, 1, 1.1).translate(0, 1.18, 0), '#ffffff', 0],
        [new T.SphereGeometry(0.17, 10, 6, 0, 7, 0, 1.6).scale(0.72, 0.42, 1.1).translate(0, 1.455, 0), '#ffffff', 0],
        [new T.CylinderGeometry(0.05, 0.055, 0.12, 8).translate(0, 1.55, 0), '#d2a183', 0],
        [new T.SphereGeometry(0.105, 12, 9).scale(0.95, 1.18, 0.88).translate(0, 1.69, 0), '#d9ab8c', 0],
        [new T.SphereGeometry(0.114, 10, 6, 0, 7, 0, 1.75).scale(1, 1.12, 0.93).rotateZ(0.35).translate(-0.012, 1.71, 0), '#2a1e18', 0],
        [new T.CylinderGeometry(0.135, 0.145, 0.16, 10).scale(0.75, 1, 1.05).translate(0, 0.9, 0), '#2b3442', 0],
      ]
      for (const k of [1, -1])
        figure.push(
          [limb(0.075, 0.05, 0.84, 0, 0.9, 0.075 * k), '#2b3442', k],
          [new T.BoxGeometry(0.24, 0.07, 0.09).translate(0.05, 0.035, 0.075 * k), '#1b1c1f', k],
          [limb(0.05, 0.04, 0.56, 0, 1.42, 0.215 * k), '#ffffff', -k],
          [new T.SphereGeometry(0.043, 6, 5).translate(0, 0.83, 0.215 * k), '#d9ab8c', -k],
        )
      const human = merge(figure.map(([g, c]) => [g, c])),
        swing = figure.flatMap(([g, , k]) => new Array(g.index ? g.index.count : g.attributes.position.count).fill(k))
      human.setAttribute('swing', new T.Float32BufferAttribute(swing, 1))
      const cloth = new T.MeshLambertMaterial({ vertexColors: true })
      cloth.onBeforeCompile = (s) => {
        s.uniforms.walk = M.walkTime
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float swing; uniform float walk;').replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
   float hip=position.y>.95||abs(position.z)>.16?1.42:.9, step2=swing*.46*sin(walk*6.4+float(gl_InstanceID)*1.7); float arm=hip-position.y;
   transformed.x+=arm*sin(step2); transformed.y+=arm*(1.-cos(step2));`,
        )
      }
      this.folk = many(human, cloth, 160)
    }
    makeGlow() {
      const n = 5000,
        g = new T.BufferGeometry()
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3))
      g.setAttribute('tint', new T.BufferAttribute(new Float32Array(n * 4), 4))
      this.glow = new T.Points(
        g,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          uniforms: { size: { value: 500 }, haze: M.air.haze },
          vertexShader: `attribute vec4 tint; varying vec3 c; uniform float size,haze;
  void main(){ vec4 p=modelViewMatrix*vec4(position,1.); p.xyz*=1.-.35/max(1.,length(p.xyz)); gl_Position=projectionMatrix*p; float d=-p.z; gl_PointSize=min(130.,tint.w*size/max(d,1.)); c=tint.rgb*exp(-haze*haze*d*d*1.2)*smoothstep(1.,5.,d); }`,
          fragmentShader: 'varying vec3 c; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=exp(-r*r*5.)*.5+exp(-r*r*60.)*.9; gl_FragColor=vec4(c*a*(1.-smoothstep(.8,1.,r)),1.); }',
        }),
      )
      this.glow.frustumCulled = false
      this.glow.renderOrder = 60
      this.group.add(this.glow)
      this.shine = (x, y, z, r, gr, b, size) => {
        if (this.count >= n) return
        const i = this.count++
        g.attributes.position.setXYZ(i, x, y, z)
        g.attributes.tint.setXYZW(i, r, gr, b, size)
      }
    }
    begin(dt = 0) {
      this.fleet.begin(dt)
      this.busFleet.begin()
      this.count = 0
      this.shades = 0
      for (const k of Object.values(this.kinds)) k.body.count = k.front.count = k.back.count = 0
      this.folk.count = 0
    }
    shadow(x, y, z, angle, l, w, tilt = 0) {
      const o = (this.o ||= new T.Object3D())
      o.rotation.set(0, -angle, 0)
      o.rotateZ(tilt)
      o.position.set(x, y + 0.17, z)
      o.scale.set(l, 1, w)
      o.updateMatrix()
      if (this.shades < 900) this.shade.setMatrixAt(this.shades++, o.matrix)
      return o
    }
    car(c, x, y, z, angle, tilt, blink = 0, far = 1e3) {
      const name = c.kind === 'bus' ? 'bus' : ['sedan', 'hatch', 'suv', 'hatch', 'sedan'][c.id % 5],
        k = this.kinds[name],
        i = k.body.count
      if (i >= k.body.instanceMatrix.count) return
      const night = this.view.night,
        brake = !c.idle && (c.v < 0.7 || c.slow)
      const o = this.shadow(x, y-.147, z, angle, k.l * 1.16, k.w * 1.5, tilt)
      const fine = (c.kind==='bus'&&far<205&&this.busFleet.put(c,x,y,z,angle,tilt,brake)) || this.fleet.put(c, x, y, z, angle, tilt, far, brake, blink)
      o.scale.set(1, 1, 1)
      o.position.y = y
      o.updateMatrix()
      if (!fine) {
        const col = (this.c ||= new T.Color())
        const PAINT = ['#e9ebec', '#b9bec4', '#2a2f36', '#8c1f26', '#1f3f6e', '#d9d4c6', '#50565d', '#f4f4f2', '#17191d', '#6f7f8c', '#a33b2a', '#3a5a4a', '#c9a24a']
        k.body.setMatrixAt(i, o.matrix)
        k.body.setColorAt(i, col.set(name === 'bus' ? ['#2f7fc4', '#d8dcdf', '#3b9a5b'][c.id % 3] : PAINT[(c.id * 7) % PAINT.length]))
        k.front.setMatrixAt(i, o.matrix)
        k.front.setColorAt(i, col.set(night ? '#fff6dc' : '#dfe5e8'))
        k.back.setMatrixAt(i, o.matrix)
        k.back.setColorAt(i, col.set(brake ? '#ff2a1c' : night ? '#b01812' : '#7d1a18'))
        k.body.count = k.front.count = k.back.count = i + 1
      }
      if (night && !c.idle) {
        const cx = Math.cos(angle),
          cz = Math.sin(angle),
          f = k.l / 2
        // How much a lamp shows depends on where you look from
        const eye = this.view.eye.position,
          dx = eye.x - x,
          dz = eye.z - z,
          to = (dx * cx + dz * cz) / (Math.hypot(dx, dz) || 1)
        for (const s of [-1, 1]) {
          const a = s * (k.w / 2 - 0.26)
          if (to > 0.05) this.shine(x + cx * (f + 0.05) - cz * a, y + 0.78, z + cz * (f + 0.05) + cx * a, to, to * 0.93, to * 0.76, 1.1 + 2.6 * to * to)
          if (to < -0.05) this.shine(x - cx * (f + 0.05) - cz * a, y + 0.92, z - cz * (f + 0.05) + cx * a, brake ? 1 : 0.5, 0.06, 0.03, brake ? 2 : 1.1)
        }
      }
    }
    person(x, z, angle, seed, bob) {
      const i = this.folk.count
      if (i >= 160) return
      const o = this.shadow(x, 0, z, angle, 0.9, 0.9)
      o.scale.setScalar(0.92 + (seed % 7) * 0.025)
      o.position.y = 0.1 + bob
      o.updateMatrix()
      this.folk.setMatrixAt(i, o.matrix)
      this.folk.setColorAt(i, (this.c ||= new T.Color()).set(['#b8453a', '#33507a', '#d9cfbb', '#3f5b46', '#22262d', '#c98d3f', '#7d5a86'][seed % 7]))
      this.folk.count = i + 1
    }
    commit() {
      this.fleet.commit()
      for (const k of Object.values(this.kinds))
        for (const m of [k.body, k.front, k.back]) {
          m.instanceMatrix.needsUpdate = true
          m.instanceColor.needsUpdate = true
        }
      this.shade.count = this.shades
      this.shade.instanceMatrix.needsUpdate = true
      this.folk.instanceMatrix.needsUpdate = true
      this.folk.instanceColor.needsUpdate = true
      this.glow.geometry.setDrawRange(0, this.count)
      this.glow.geometry.attributes.position.needsUpdate = true
      this.glow.geometry.attributes.tint.needsUpdate = true
    }
    show(on) {
      const { view } = this
      this.group.visible = on
      view.driving = on
      view.city.mat.uniforms.real.value = on || view.look !== 'plain' ? 1 : 0
      M.floor.real.value = on ? 1 : 0
      if (on) {
        view.floor.detail(0.01)
        view.farShade = false
        for (const s of view.shades.children) s.geometry = s.userData.all
      }
      view.floor.asphalt.value = on || view.look !== 'photo' ? 1 : 0.45
      view.street.low = on
      view.sun()
      M.air.beams.value = 0
      if (on) {
        for (const k of ['heat0', 'heat1', 'heat2']) if (view.overlays[k]) view.overlays[k].visible = false
        view.cars.visible = view.people.visible = view.stops.visible = false
        this.light(true)
        return
      }
      M.air.haze.value = 0
      M.looks.near.value = 0
      view.scene.fog.density = 0
      view.sunlight.position.set(-0.62, 1, -0.78)
      view.sunlight.color.set('#fff')
      view.skylight.color.set('#fff')
      view.skylight.groundColor.set('#8a8f86')
      view.mapLight()
      for (const m of view.city.group.children) m.visible = true
    }
  }
  Object.assign(M, { World })
})(globalThis.Metropolis, THREE)
