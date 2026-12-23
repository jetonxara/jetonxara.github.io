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
  }
  M.airCode = `
  uniform float haze,beams; uniform vec3 hazeColor,beamAt,beamDir,sunDir,glow;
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
   float h=1.-exp(-haze*haze*far*far); return mix(c,hazeColor,clamp(h,0.,1.));
  }`
  // Facades. Every house gets its own colour, windows, balconies and, along the street, shops
  M.facadeCode = `
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
  vec3 paint(float s){
   float k=floor(s*11.);
   if(k<1.)return vec3(.93,.87,.74); if(k<2.)return vec3(.87,.71,.52); if(k<3.)return vec3(.80,.55,.42);
   if(k<4.)return vec3(.91,.80,.55); if(k<5.)return vec3(.76,.79,.72); if(k<6.)return vec3(.90,.88,.84);
   if(k<7.)return vec3(.70,.76,.80); if(k<8.)return vec3(.86,.74,.68); if(k<9.)return vec3(.95,.93,.88);
   if(k<10.)return vec3(.78,.70,.60); return vec3(.88,.84,.76);
  }
  vec3 facade(){
   float l=face.x,s=floor(face.y*571.+.5)/571.; vec3 base=paint(s);
   vec3 amb=mix(vec3(1.),vec3(.17,.215,.32),night);
   if(face.z>.5){
    // Low houses mostly have tiled roofs. With the satellite style the roof comes from the photo
    vec3 roof=at3.y<11.5&&s>.3?mix(vec3(.70,.40,.28),vec3(.78,.52,.38),fract(s*23.))*(.93+.07*step(.5,fract((at3.x+at3.z)*.8))):base*vec3(.86,.84,.82)*(.94+.06*hash(floor(at3.xz*.5)));
    if(sat>.5)roof=photo(at3.xz);
    return roof*amb;
   }
   float light=mix(.60+.44*l,.82+.2*l,night);
   vec3 c=base*light; float soft=1.-smoothstep(.55,2.4,fwidth(wall.x)+fwidth(wall.y));
   float floorY=wall.y-4.1, wide=mix(2.7,3.7,hash(vec2(s,1.)));
   vec2 cell=vec2(floor(wall.x/wide),floor(floorY/3.15)), f=vec2(fract(wall.x/wide),fract(floorY/3.15));
   float r=hash(cell+s*91.), column=hash(vec2(cell.x,s*37.));
   vec3 warm=mix(vec3(1.,.74,.42),vec3(.92,.88,.76),hash(cell.yx+s)), sky=mix(hazeColor*.95,hazeColor*.55,.5+.5*sin(cell.x*3.+cell.y));
   vec3 lit=vec3(0.);
   if(wall.y>4.1){
    float px=fwidth(wall.x)+fwidth(wall.y), fine=1.-smoothstep(.035,.13,px); float balcony=step(.52,column)*step(.18,s);
    float x0=mix(.27,.12,balcony), x1=1.-x0, y0=mix(.30,.04,balcony), y1=.80;
    float in1=step(x0,f.x)*step(f.x,x1)*step(y0,f.y)*step(f.y,y1);
    vec2 e=vec2(.035,.028);
    float in2=step(x0+e.x,f.x)*step(f.x,x1-e.x)*step(y0+e.y,f.y)*step(f.y,y1-e.y)*step(.018,abs(f.x-.5));
    vec3 glass=mix(sky*mix(.42,.7,f.y),vec3(.07,.10,.14),night*.8);
    float curtain=step(.55,r)*step(f.x,mix(.42,.6,fract(r*7.)));
    glass=mix(glass,mix(vec3(.80,.77,.70),vec3(.16,.17,.2),night),curtain*.75*(1.-night*.5));
    float on=step(.66,r)*night; lit=warm*on*in2*(.62+.38*f.y)*(1.-curtain*.35);
    c=mix(c,vec3(.93,.92,.89)*light,in1*soft); c=mix(c,glass,in2*soft);
    // the slab of each floor, and a railing with a shadow under it
    c*=1.-.16*step(f.y,.035)*soft;
    float rail=balcony*step(.02,f.y)*step(f.y,.36)*step(.03,f.x)*step(f.x,.97);
    float bars=mix(step(.42,fract(f.x*wide*7.)),step(.3,s),step(.6,s));
    c=mix(c,mix(vec3(.22,.24,.27),base*.82,step(.45,fract(s*17.)))*light,rail*mix(1.,mix(.5,bars,fine),step(fract(s*17.),.45))*soft); lit*=1.-rail*.72;
    c*=1.-balcony*.28*step(.80,f.y)*soft;
   }else{
    // the ground floor
    float shop=step(.38,hash(vec2(floor(wall.x/6.2),s*53.))), g=fract(wall.x/6.2), k=hash(vec2(floor(wall.x/6.2),s*19.));
    vec3 sign=.5+.42*cos(6.28*(k+vec3(0.,.33,.67)));
    float pane=step(.06,g)*step(g,.94)*step(.35,wall.y)*step(wall.y,2.85)*step(.012,abs(g-.38))*step(.012,abs(g-.62));
    float board=step(.04,g)*step(g,.96)*step(3.,wall.y)*step(wall.y,3.65);
    float px=fwidth(wall.x)+fwidth(wall.y), fine=1.-smoothstep(.1,.35,px); vec3 inside=mix(sky*.42,vec3(.1,.12,.15),night);
    vec3 stock=mix(vec3(.35,.3,.26),sign,.35)*mix(.6,step(.4,hash(floor(vec2(wall.x*2.2,wall.y*2.6))+k)),fine)*step(wall.y,2.1);
    c=mix(c,mix(inside,stock*(1.-night*.75),.45),pane*shop*soft); c=mix(c,sign*light*.8,board*shop*soft);
    float open=step(.35,k)*night*shop; lit=(vec3(1.,.86,.62)*(.55+.4*stock)*pane+sign*board*.95)*open;
    float door=(1.-shop)*step(.42,g)*step(g,.58)*step(wall.y,2.4); c=mix(c,vec3(.24,.19,.16),door*soft);
    c*=1.-.1*step(4.02,wall.y);
   }
   c*=.80+.20*smoothstep(0.,2.6,wall.y);
   c=c*amb+c*vec3(1.,.70,.38)*night*.34*exp(-wall.y*.17);
   return mix(c,lit,clamp(max(lit.r,lit.g)*1.2,0.,1.)*mix(.45,1.,soft));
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
  class World {
    constructor(view) {
      this.view = view
      this.phone = Math.min(innerWidth, innerHeight) < 600
      this.group = new T.Group()
      this.group.visible = false
      view.scene.add(this.group)
      this.makeSky()
      this.makeCars()
      this.makeGlow()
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
      this.mirror = { scene, street, make: new T.PMREMGenerator(this.view.renderer) }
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
      this.folk = many(
        merge([
          [new T.CapsuleGeometry(0.2, 0.55, 3, 8).translate(0, 1.13, 0), '#ffffff'],
          [new T.SphereGeometry(0.135, 8, 6).translate(0, 1.72, 0), '#d9ab8c'],
          [box(0.15, 0.78, 0.13, 0.0, 0.4, 0.09), '#2b3442'],
          [box(0.15, 0.78, 0.13, 0.0, 0.4, -0.09), '#2b3442'],
        ]),
        new T.MeshLambertMaterial({ vertexColors: true }),
        160,
      )
      // The person's own car, with wheels that turn
      const mine = (this.mine = new T.Group())
      const k = KINDS.sedan
      this.body = new T.Group()
      this.body.add(new T.Mesh(carShape(k, false), Object.assign(paint(), { color: new T.Color('#d3202f'), metalness: 0.45, roughness: 0.22 })))
      this.frontLamp = new T.Mesh(lampShape(k.l, k.w, 0.64), new T.MeshBasicMaterial({ color: '#fff' }))
      this.backLamp = new T.Mesh(lampShape(k.l, k.w, 0.79, -k.l / 2 - 0.02), new T.MeshBasicMaterial({ color: '#7a1010' }))
      this.body.add(this.frontLamp, this.backLamp)
      mine.add(this.body)
      const tyre = merge([
        [new T.CylinderGeometry(0.335, 0.335, 0.23, 24).rotateX(Math.PI / 2), '#15171a'],
        [new T.CylinderGeometry(0.21, 0.21, 0.25, 18).rotateX(Math.PI / 2), '#8f969d'],
        ...[0, 1, 2, 3, 4].map((i) => [box(0.05, 0.18, 0.262, 0, 0.1, 0).rotateZ((i * 2 * Math.PI) / 5), '#d5dade']),
      ])
      this.wheels = [
        [k.axle, -1],
        [k.axle, 1],
        [-k.axle, -1],
        [-k.axle, 1],
      ].map(([x, s]) => {
        const turn = new T.Group(),
          roll = new T.Mesh(tyre, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }))
        turn.position.set(x, 0.335, s * (k.w / 2 - 0.12))
        turn.add(roll)
        mine.add(turn)
        return { turn, roll, front: x > 0 }
      })
      this.group.add(mine)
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
    begin() {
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
    car(c, x, y, z, angle, tilt, signal) {
      const name = c.kind === 'bus' ? 'bus' : ['sedan', 'hatch', 'suv', 'hatch', 'sedan'][c.id % 5],
        k = this.kinds[name],
        i = k.body.count
      if (i >= k.body.instanceMatrix.count) return
      const night = this.view.night
      const o = this.shadow(x, y, z, angle, k.l * 1.16, k.w * 1.5, tilt)
      o.scale.set(1, 1, 1)
      o.position.y = y + 0.14
      o.updateMatrix()
      const col = (this.c ||= new T.Color())
      const PAINT = ['#e9ebec', '#b9bec4', '#2a2f36', '#8c1f26', '#1f3f6e', '#d9d4c6', '#50565d', '#f4f4f2', '#17191d', '#6f7f8c', '#a33b2a', '#3a5a4a', '#c9a24a']
      k.body.setMatrixAt(i, o.matrix)
      k.body.setColorAt(i, col.set(name === 'bus' ? ['#2f7fc4', '#d8dcdf', '#3b9a5b'][c.id % 3] : PAINT[(c.id * 7) % PAINT.length]))
      k.front.setMatrixAt(i, o.matrix)
      k.front.setColorAt(i, col.set(night ? '#fff6dc' : '#dfe5e8'))
      const brake = c.v < 0.7 || c.slow
      k.back.setMatrixAt(i, o.matrix)
      k.back.setColorAt(i, col.set(brake ? '#ff2a1c' : night ? '#b01812' : '#7d1a18'))
      k.body.count = k.front.count = k.back.count = i + 1
      if (night) {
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
