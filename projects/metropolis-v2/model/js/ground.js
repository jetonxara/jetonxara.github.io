// The flat ground, drawn directly by the graphics card: every piece of road is one small rectangle, and the shader
// works out its round ends, lanes, zebra crossings and arrows. Nothing is painted into a picture first, so there is
// nothing to wait for when the map moves, and every line stays sharp
;(function (M, T) {
  'use strict'
  const CHUNK = 900
  // A small picture of soft noise, shared by sky, ground and water. Much cheaper than working it out for every pixel
  function noise() {
    const n = 256,
      out = new Uint8Array(n * n * 4),
      rng = M.random(5)
    const layer = (cells) => {
      const g = Float32Array.from({ length: cells * cells }, rng),
        s = (t) => t * t * (3 - 2 * t)
      return (x, y) => {
        const u = (x / n) * cells,
          v = (y / n) * cells,
          i = Math.floor(u),
          j = Math.floor(v),
          a = s(u - i),
          b = s(v - j),
          at = (p, q) => g[(p % cells) + (q % cells) * cells]
        return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
      }
    }
    const o = [4, 8, 16, 32, 64].map(layer),
      fine = layer(128)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const k = (y * n + x) * 4
        let f = 0
        o.forEach((l, i) => (f += l(x, y) / 2 ** (i + 1)))
        out[k] = Math.min(255, f * 263)
        out[k + 1] = fine(x, y) * 255
        out[k + 2] = o[2](x, y) * 255
        out[k + 3] = 255
      }
    const t = new T.DataTexture(out, n, n, T.RGBAFormat)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.magFilter = T.LinearFilter
    t.minFilter = T.LinearMipmapLinearFilter
    t.generateMipmaps = true
    t.needsUpdate = true
    return t
  }
  M.softNoise = noise
  const u = (M.floor = {
    night: { value: 0 },
    real: { value: 0 }, // 1 at street level
    wet: { value: 0 },
    time: { value: 0 },
    grain: { value: null },
    sat: { value: 0 },
    satNear: { value: null },
    satFar: { value: null },
    satNearBox: { value: new T.Vector4(0, 0, 1, 1) },
    satFarBox: { value: new T.Vector4(0, 0, 1, 1) },
  })
  // What the photo from above shows at a point
  M.satCode = `
  uniform float sat; uniform sampler2D satNear,satFar; uniform vec4 satNearBox,satFarBox;
  vec3 photo(vec2 p){
   vec2 a=(p-satNearBox.xy)/(satNearBox.zw-satNearBox.xy), b=(p-satFarBox.xy)/(satFarBox.zw-satFarBox.xy);
   vec3 near=texture2D(satNear,a).rgb, far=texture2D(satFar,b).rgb; vec2 e=min(a,1.-a);
   return mix(far,near,step(0.,min(e.x,e.y)));
  }`
  const ending = `
  uniform float night,real,wet,time,ready,lay,size; uniform sampler2D grain; uniform sampler2DArray floorC;
  ${M.airCode}
  ${M.satCode}
  // A real surface, laid twice in different sizes so that no pattern repeats
  const vec3 MID[6]=vec3[6](vec3(0.427,0.430,0.436),vec3(0.667,0.650,0.617),vec3(0.272,0.364,0.138),vec3(0.605,0.569,0.489),vec3(0.672,0.412,0.311),vec3(0.498,0.498,0.498));
  vec2 SX,SY; float away;
  vec3 surface(vec3 p,float id,float m){
   vec2 q=p.xz/m; vec3 a=textureGrad(floorC,vec3(q,id),SX/m,SY/m).rgb; float w=.55*(1.-smoothstep(22.,48.,away));
   if(w>0.)a*=mix(vec3(1.),textureGrad(floorC,vec3(q.yx*.23+.37,id),SX.yx*.23/m,SY.yx*.23/m).rgb/MID[int(id+.5)],w);
   return a*mix(vec3(1.),vec3(.27,.33,.47),night);
  }
  vec3 wild(vec3 p){
   float g=.75*smoothstep(.50,.62,texture2D(grain,p.xz*.0061).r), h=smoothstep(.56,.60,texture2D(grain,p.zx*.0043+.4).r); vec3 c=vec3(0.);
   if(h<1.&&g<1.)c=surface(p,3.,5.); if(g>0.&&h<1.)c=mix(c,surface(p,2.,4.),g); if(h>0.)c=mix(c,surface(p,0.,4.)*1.42,h); return c;
  }
  vec3 finish(vec3 c,vec3 p,float far){
   if(real>.5){ SX=dFdx(p.xz); SY=dFdy(p.xz); away=far; }
   if(real>.5&&ready>.5&&lay>-.5){ c=lay>8.5?wild(p):surface(p,lay,size); c*=.86+.28*texture2D(grain,p.xz*.0052).r; }
   else
   if(real>.5){ float w=fwidth(p.x)+fwidth(p.z);
    c*=.90+.12*texture2D(grain,p.xz*.0042).r+.10*texture2D(grain,p.xz*.061).r;
    c*=1.+.20*(texture2D(grain,p.xz*.47).g-.5)*(1.-smoothstep(.05,.3,w)); }
   if(real>.5 && lay==0.){
     // Mip-filtered asphalt aggregate, with broad, subtle patches of wear.
     float closeUp=1.-smoothstep(12.,55.,away);
     float speckle=texture2D(grain,p.xz*.095).g-.5;
     float patina=texture2D(grain,p.xz*.012).r-.5;
     c=mix(c,mix(vec3(.323,.347,.376),vec3(.113,.146,.211),night),.45);
     c*=.94+.18*patina+.15*speckle*closeUp;
   }
   if(wet>0.){ c*=mix(1.,.66,wet);
    if(real>.5){ vec3 v=normalize(cameraPosition-p); float f=pow(1.-abs(v.y),3.), pool=smoothstep(.42,.62,texture2D(grain,p.xz*.021).r);
     float ring=texture2D(grain,p.xz*.9+vec2(time*.7,-time*.5)).g*texture2D(grain,p.xz*.7-vec2(time*.6,time*.8)).g;
     c=mix(c,hazeColor*(.75+ring*.5),wet*f*mix(.30,.78,pool)); } }
   return air(c,p,far);
  }`
  const vary = 'varying vec3 at3; varying float far;'
  // Stencil: 1 marks a hole for an underpass, 2 marks a point that is already in the shade
  const layer = (o) =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      stencilWrite: true,
      stencilFunc: T.EqualStencilFunc,
      stencilRef: 0,
      stencilFuncMask: 1,
      stencilWriteMask: 0,
      side: T.DoubleSide,
      ...o,
    })
  const rect = new T.PlaneGeometry(1, 1).translate(0.5, 0, 0) // x from 0 to 1, y from -.5 to .5
  // Many rectangles from one short list each, cut into chunks so that only the visible part of the city is drawn
  function pieces(list, sizes) {
    const chunks = new Map()
    for (const v of list) {
      const k = Math.floor((v[0] + v[2]) / 2 / CHUNK) * 1000 + Math.floor((v[1] + v[3]) / 2 / CHUNK)
      if (!chunks.has(k)) chunks.set(k, [])
      chunks.get(k).push(v)
    }
    const out = []
    for (const part of chunks.values()) {
      const g = new T.InstancedBufferGeometry()
      g.index = rect.index
      g.setAttribute('position', rect.attributes.position)
      let from = 0
      let box = [1e9, 1e9, -1e9, -1e9]
      for (const [name, size] of sizes) {
        const a = new Float32Array(part.length * size)
        part.forEach((v, i) => {
          for (let k = 0; k < size; k++) a[i * size + k] = v[from + k]
        })
        g.setAttribute(name, new T.InstancedBufferAttribute(a, size))
        from += size
      }
      for (const v of part) box = [Math.min(box[0], v[0], v[2]), Math.min(box[1], v[1], v[3]), Math.max(box[2], v[0], v[2]), Math.max(box[3], v[1], v[3])]
      g.instanceCount = part.length
      g.boundingSphere = new T.Sphere(new T.Vector3((box[0] + box[2]) / 2, 0, (box[1] + box[3]) / 2), Math.hypot(box[2] - box[0], box[3] - box[1]) / 2 + 25)
      out.push(g)
    }
    return out
  }
  const stripShader = {
    vertexShader: `
  attribute vec4 A; attribute vec4 B; uniform vec2 pad; ${vary}
  varying vec2 q; varying vec4 k;
  void main(){
   vec2 d=A.zw-A.xy; float l=max(length(d),.001); vec2 t=d/l, n=vec2(-t.y,t.x);
   float h=B.x+mix(pad.x,pad.y,B.y), e=h+.6;
   float s=mix(-e,l+e,position.x), v=position.y*2.*e;
   at3=vec3(A.x+t.x*s+n.x*v,0.,A.y+t.y*s+n.y*v); q=vec2(s,v); k=vec4(l,h,B.z,B.w);
   vec4 p=modelViewMatrix*vec4(at3,1.); far=-p.z; gl_Position=projectionMatrix*p;
  }`,
    // Distance from the edge of a strip with round or straight ends
    edge: `
  varying vec2 q; varying vec4 k;
  float strip(){
   float over=q.x<0.?-q.x:max(0.,q.x-k.x); float first=mod(k.z,2.), last=step(1.5,k.z);
   float cut=q.x<0.?first:last;
   return over>0.&&cut>.5?max(abs(q.y)-k.y,over-.12):length(vec2(q.y,over))-k.y;
  }`,
  }
  const lie = (id = -1, size = 1) => ({ lay: { value: id }, size: { value: size } })
  const strips = (day, dark, pad, extra = {}) =>
    layer({
      uniforms: { ...u, ...M.air, ...M.looks, ...lie(extra.lay, extra.size), pad: { value: new T.Vector2(...pad) }, day: { value: new T.Color().setStyle(day, T.LinearSRGBColorSpace) }, dark: { value: new T.Color().setStyle(dark, T.LinearSRGBColorSpace) }, day2: { value: new T.Color().setStyle(extra.day || day, T.LinearSRGBColorSpace) }, dark2: { value: new T.Color().setStyle(extra.dark || dark, T.LinearSRGBColorSpace) }, show: { value: 1 } },
      vertexShader: stripShader.vertexShader.replace('varying vec2 q;', 'varying float grade; varying vec2 q;').replace('void main(){', 'void main(){ grade=B.y;'),
      fragmentShader: `
  ${vary} varying float grade; uniform vec3 day,dark,day2,dark2; uniform float show;
  ${stripShader.edge}
  ${ending}
  void main(){
   float d=strip(), a=clamp(.5-d/max(length(vec2(dFdx(d),dFdy(d))),.0001),0.,1.)*show; if(a<.004)discard;
   vec3 c=mix(mix(day,dark,night),mix(day2,dark2,night),step(.5,grade));
   gl_FragColor=vec4(finish(c,at3,far),a);
  }`,
    })

  class Floor {
    constructor(scene, data, graph, fringe=[]) {
      this.group = new T.Group()
      scene.add(this.group)
      u.grain.value = noise()
      const blank = new T.DataTexture(new Uint8Array([90, 95, 90, 255]), 1, 1)
      blank.needsUpdate = true
      u.satNear.value = u.satFar.value = blank
      this.photoOnly = []
      this.drawn = []
      this.holes(graph)
      this.base(data)
      this.areas(data)
      this.roads(graph,fringe)
      this.paint(graph)
    }
    add(geometry, material, order, list) {
      const m = new T.Mesh(geometry, material)
      m.renderOrder = order
      this.group.add(m)
      list?.push(m)
      return m
    }
    // Where an underpass opens. Streets above it close the hole again
    holes(graph) {
      const make = (list, ref, order, pad) => {
        const mat = new T.ShaderMaterial({
          uniforms: { pad: { value: new T.Vector2(...pad) } },
          vertexShader: stripShader.vertexShader,
          fragmentShader: `${vary} ${stripShader.edge} void main(){ if(strip()>0.)discard; gl_FragColor=vec4(1.); }`,
          colorWrite: false,
          depthWrite: false,
          depthTest: false,
          side: T.DoubleSide,
          stencilWrite: true,
          stencilFunc: T.AlwaysStencilFunc,
          stencilRef: ref,
          stencilZPass: T.ReplaceStencilOp,
          stencilWriteMask: 1,
        })
        for (const g of pieces(list, [['A', 4], ['B', 4]])) this.add(g, mat, order)
      }
      const open = [],
        near = new Set(),
        key = (x, z) => Math.round(x / 40) * 9001 + Math.round(z / 40)
      for (const r of graph.decks) {
        const step = r.oneway ? 1 : 2
        for (let i = 0; i < r.edges.length; i += step) {
          const e = r.edges[i]
          if (e.from.y >= 0 && e.to.y >= 0) continue
          open.push([e.from.x, e.from.z, e.to.x, e.to.z, r.width / 2, r.rank < 4 ? 1 : 0, (i ? 0 : 1) + (i + step >= r.edges.length ? 2 : 0), 0])
          for (let d = 0; d <= e.length + 10; d += 10)
            for (const a of [-40, 0, 40]) for (const b of [-40, 0, 40]) near.add(key(e.from.x + e.dx * d + a, e.from.z + e.dz * d + b))
        }
      }
      const close = []
      for (const r of graph.flat)
        for (let i = 2; i < r.path.length; i += 2) {
          const [a, b, c, d] = r.path.slice(i - 2, i + 2)
          const n = Math.ceil(Math.hypot(c - a, d - b) / 30)
          let hit = false
          for (let k = 0; k <= n; k++) hit ||= near.has(key(a + ((c - a) * k) / n, b + ((d - b) * k) / n))
          if (hit) close.push([a, b, c, d, r.width / 2, r.rank < 4 ? 1 : 0, (i === 2 && r.cut?.[0] ? 1 : 0) + (i === r.path.length - 2 && r.cut?.[1] ? 2 : 0), 0])
        }
      make(open, 1, -30, [0.5, 1.1])
      make(close, 0, -29, [0.8, 2])
    }
    base(data) {
      const g = new T.PlaneGeometry(26000, 26000).rotateX(-Math.PI / 2)
      const mat = layer({
        transparent: false,
        uniforms: { ...u, ...M.air, ...M.looks, ...lie(9) },
        vertexShader: `${vary} void main(){ at3=position; vec4 p=modelViewMatrix*vec4(position,1.); far=-p.z; gl_Position=projectionMatrix*p; }`,
        fragmentShader: `${vary} ${ending}
  void main(){
   vec3 c=mix(vec3(.773,.769,.718),vec3(.075,.137,.220),night);
   if(sat>.5){ gl_FragColor=vec4(air(photo(at3.xz)*mix(vec3(1.),vec3(.20,.25,.38),night),at3,far),1.); return; }
   gl_FragColor=vec4(finish(c,at3,far),1.);
  }`,
      })
      this.add(g, mat, 20).frustumCulled = false
    }
    areas(data) {
      const pos = [],
        kind = []
      for (const [id, which] of ['park', 'plaza', 'water'].entries())
        for (const [k, p] of data.ground) {
          if (k !== which) continue
          const pts = []
          for (let i = 0; i < p.length; i += 2) pts.push(new T.Vector2(p[i], p[i + 1]))
          for (const t of T.ShapeUtils.triangulateShape(pts, [])) for (const i of t) (pos.push(pts[i].x, 0, pts[i].y), kind.push(id))
        }
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.setAttribute('kind', new T.Float32BufferAttribute(kind, 1))
      const water = `
  vec3 waves(vec3 c,vec3 p){
   if(real<.5)return c; vec3 v=normalize(cameraPosition-p); float f=pow(1.-abs(v.y),2.5);
   float w=texture2D(grain,p.xz*.035+time*.008).r+texture2D(grain,p.xz*.11-time*.012).r;
   return mix(c*(.75+.25*w),hazeColor,f*.6*smoothstep(.7,1.2,w)+f*.2);
  }`
      const mat = layer({
        uniforms: { ...u, ...M.air, ...M.looks, ...lie() },
        vertexShader: `attribute float kind; varying float id; ${vary} void main(){ id=kind; at3=position; vec4 p=modelViewMatrix*vec4(position,1.); far=-p.z; gl_Position=projectionMatrix*p; }`,
        fragmentShader: `${vary} varying float id; ${ending} ${water}
  void main(){
   vec3 c=id<.5?mix(vec3(.561,.690,.506),vec3(.063,.239,.243),night):id<1.5?mix(vec3(.925,.863,.733),vec3(.188,.263,.349),night):waves(mix(vec3(.353,.655,.694),vec3(.027,.325,.416),night),at3);
   if(real>.5&&ready>.5&&id<1.5){ SX=dFdx(at3.xz); SY=dFdy(at3.xz); away=far; c=id<.5?surface(at3,2.,4.):surface(at3,1.,3.2); gl_FragColor=vec4(air(c,at3,far),1.); return; }
   gl_FragColor=vec4(finish(c,at3,far),1.);
  }`,
      })
      this.add(g, mat, 1, this.drawn)
      const river = [],
        walks = []
      const line = (list, p, half) => {
        for (let i = 2; i < p.length; i += 2) list.push([p[i - 2], p[i - 1], p[i], p[i + 1], half, 0, 0, 0])
      }
      for (const [k, p] of data.ground) if (k === 'river' || k === 'stream') line(river, p, k === 'river' ? 9 : 2.5)
      for (const p of data.walks) line(walks, p, 1.2)
      const blue = strips('#5aa7b1', '#07536a', [0, 0])
      blue.fragmentShader = blue.fragmentShader.replace('void main(){', water + 'void main(){').replace('finish(c,at3,far)', 'finish(waves(c,at3),at3,far)')
      const S = [['A', 4], ['B', 4]]
      for (const g of pieces(river, S)) this.add(g, blue, 2, this.drawn)
      const path = strips('#ede3cb', '#28374a', [0, 0], { lay: 1, size: 2.4 })
      for (const g of pieces(walks, S)) this.add(g, path, 3, this.drawn)
    }
    roads(graph,fringe) {
      const list = []
      for (const r of graph.flat.concat(fringe).sort((a, b) => b.rank - a.rank))
        for (let i = 2; i < r.path.length; i += 2)
          list.push([...r.path.slice(i - 2, i + 2), r.width / 2, r.rank < 4 ? 1 : 0, (i === 2 && r.cut?.[0] ? 1 : 0) + (i === r.path.length - 2 && r.cut?.[1] ? 2 : 0), 0])
      const geo = pieces(list, [['A', 4], ['B', 4]])
      const mats = [
        strips('#bdbab4', '#465366', [0.8, 2], { lay: 1, size: 3.2 }),
        strips('#e1ded5', '#83909f', [0.275, 0.275], { lay: 5, size: 2.2 }),
        strips('#757983', '#202c40', [0, 0], { day: '#636973', dark: '#222e41', lay: 0, size: 3 }),
      ]
      this.asphalt = mats[2].uniforms.show
      mats.forEach((m, i) => {
        for (const g of geo) this.add(g, m, 4 + i, i < 2 ? this.drawn : null)
      })
      // Tapers: where a wide road runs into a narrower one
      ;[[0.8, 2], [0.275, 0.275], [0, 0]].forEach((pad, i) => {
        const pos = [],
          grade = []
        for (const r of graph.flat)
          for (const h of r.hulls || []) {
            const p = pad[r.rank < 4 ? 1 : 0],
              a = r.width / 2 + p,
              b = h.w / 2 + p,
              x = h.x + h.bx * h.l,
              z = h.z + h.bz * h.l
            const q = [
              [h.x - h.az * a - h.ax * 0.3, h.z + h.ax * a - h.az * 0.3],
              [x - h.bz * b, z + h.bx * b],
              [x + h.bz * b, z - h.bx * b],
              [h.x + h.az * a - h.ax * 0.3, h.z - h.ax * a - h.az * 0.3],
            ]
            for (const k of [0, 1, 2, 0, 2, 3]) (pos.push(q[k][0], 0, q[k][1]), grade.push(r.rank < 4 ? 1 : 0))
          }
        const g = new T.BufferGeometry()
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
        g.setAttribute('g', new T.Float32BufferAttribute(grade, 1))
        const m = layer({
          uniforms: mats[i].uniforms,
          vertexShader: `attribute float g; varying float grade; ${vary} void main(){ grade=g; at3=position; vec4 p=modelViewMatrix*vec4(position,1.); far=-p.z; gl_Position=projectionMatrix*p; }`,
          fragmentShader: `${vary} varying float grade; uniform vec3 day,dark,day2,dark2; uniform float show; ${ending}
  void main(){ vec3 c=mix(mix(day,dark,night),mix(day2,dark2,night),step(.5,grade)); gl_FragColor=vec4(finish(c,at3,far),show); }`,
        })
        this.add(g, m, 4 + i, i < 2 ? this.drawn : null)
      })
    }
    // Lane lines, stop lines, zebra crossings and arrows
    paint(graph) {
      const list = [[], [], [], [], []],
        crossed = new Set()
      const put = (kind, ax, az, bx, bz, half, r, along = 0) => list[kind].push([ax, az, bx, bz, half, r.total, r.oneway ? 0 : r.back, r.laneWidth, kind, along, r.rank < 4 ? 1 : 0, 0])
      for (const r of graph.flat) {
        if (r.rank > 4) continue
        let along = 0
        const h = r.width / 2
        for (let i = 0; i < r.edges.length; i += r.oneway ? 1 : 2) {
          const e = r.edges[i],
            { from: a, to: b, length: l, dx, dz } = e
          const { left, right } = M.span(r, i)
          if (right - left > 0.3 && (r.total > 1 || r.rank < 4)) put(0, a.x + dx * left, a.z + dz * left, a.x + dx * right, a.z + dz * right, h, r, along + left)
          if (r.rank < 4 && right - left > 38 && (r.oneway || r.total > 2))
            for (let j = 0; j < r.total; j++) {
              const s = (left + right) / 2,
                y = (j + 0.5 - r.total / 2) * r.laneWidth,
                back = j < r.back && !r.oneway ? -1 : 1
              const at = (k) => [a.x + dx * (s + back * k) - dz * y, a.z + dz * (s + back * k) + dx * y]
              put(4, ...at(-1.9), ...at(2), 0.61, r)
            }
          for (const arm of r.oneway ? [e] : [e, r.edges[i + 1]]) {
            if (!arm) continue
            const n = arm.to
            if (arm.signal) {
              const d = Math.min(arm.length * 0.8, 3.6),
                w = (arm.lanes * r.laneWidth) / 2,
                y = h - 0.2 - w,
                x = n.x - arm.dx * d - arm.dz * y,
                z = n.z - arm.dz * d + arm.dx * y
              put(3, x - arm.dx * 0.3, z - arm.dz * 0.3, x + arm.dx * 0.05, z + arm.dz * 0.05, w, r)
            }
            if (n.crossing && !crossed.has(n)) {
              crossed.add(n)
              put(1, n.x - arm.dx * 2, n.z - arm.dz * 2, n.x + arm.dx * 2, n.z + arm.dz * 2, h - 0.2, r)
              put(2, n.x - arm.dx * 1.6, n.z - arm.dz * 1.6, n.x + arm.dx * 1.6, n.z + arm.dz * 1.6, h - 0.35, r)
            }
          }
          along += l
        }
      }
      const mat = layer({
        uniforms: { ...u, ...M.air, ...M.looks, ...lie(), show: this.asphalt },
        vertexShader: `
  attribute vec4 A; attribute vec4 B; attribute vec4 C; ${vary} varying vec4 b; varying vec4 k; varying vec2 q;
  void main(){
   vec2 d=A.zw-A.xy; float l=max(length(d),.001); vec2 t=d/l, n=vec2(-t.y,t.x);
   float s=position.x*l, v=position.y*2.*B.x; at3=vec3(A.x+t.x*s+n.x*v,0.,A.y+t.y*s+n.y*v);
   q=vec2(s,v); b=B; k=vec4(C.x,C.y,C.z,l); vec4 p=modelViewMatrix*vec4(at3,1.); far=-p.z; gl_Position=projectionMatrix*p;
  }`,
        fragmentShader: `${vary} varying vec4 b; varying vec4 k; varying vec2 q; uniform float show; ${ending}
  float line(float d,float w,float px){ return clamp((w-abs(d))/px+.5,0.,1.); }
  void main(){
   vec3 ink=mix(vec3(1.,.988,.941),vec3(.74,.77,.80),night), c=ink; float a=0.;
   float px=max(fwidth(q.y),.0001), py=max(fwidth(q.x),.0001), seen=1.-smoothstep(.45,1.5,max(px,py*.5));
   if(k.x<.5){
    float s=q.y+b.y*b.w*.5, lane=floor(s/b.w+.5), d=s-lane*b.w, al=k.y+q.x;
    if(lane>.5&&lane<b.y-.5){
     bool mid=b.z>.5&&abs(lane-b.z)<.5;
     if(mid&&b.y>3.5)a=line(abs(d)-.16,.065,px); else if(mid)a=line(d,.085,px);
     else { float f=fract(al/8.)*8.; a=line(d,.07,px)*mix(clamp((1.5-abs(f-1.5))/max(fwidth(al),.0001)+.5,0.,1.),.375,smoothstep(1.5,4.,py)); }
    }
    if(k.z>.5 || (real>.5 && b.y>=2.))a=max(a,line(abs(q.y)-b.x+.27,.076,px));
    a*=seen;
    float m=abs(abs((fract(s/b.w)-.5)*b.w)-.74); float worn=.115*(1.-smoothstep(.12,.30,m))*seen*step(abs(q.y),b.x-.4);
    if(a<worn){ c=vec3(.03,.05,.09); a=worn; }
   }else if(k.x<1.5){ c=mix(mix(vec3(.459,.475,.514),vec3(.388,.412,.451),k.z),mix(vec3(.125,.173,.251),vec3(.133,.180,.255),k.z),night); a=show; if(real>.5&&ready>.5){ SX=dFdx(at3.xz); SY=dFdy(at3.xz); away=far; gl_FragColor=vec4(finish(surface(at3,0.,3.),at3,far),a); return; } }
   else if(k.x<2.5){ float f=fract((q.y+b.x-.09)/.91)*.91; a=mix(clamp((.23-abs(f-.23))/px+.5,0.,1.),.5,smoothstep(.3,.7,px)); a*=1.-smoothstep(1.2,3.,max(px,py)); }
   else if(k.x<3.5)a=seen;
   else { float x=q.x, y=abs(q.y), head=.61*(3.9-x)/1.73, tail=.61*(2.6-x)/.43;
    a=max(x<3.?step(y,.115):0.,x>2.17?step(y,head)*step(tail,y):0.)*seen; }
   if(a<.004)discard;
   // Traffic has worn the paint
   if(real>.5&&ready>.5&&a>.1)a*=.52+.48*smoothstep(.30,.50,texture(floorC,vec3(at3.xz/3.,0.)).r+.12*texture2D(grain,at3.xz*.05).r);
   gl_FragColor=vec4(finish(c,at3,far),a);
  }`,
      })
      for (const g of pieces(list.flat(), [['A', 4], ['B', 4], ['C', 4]])) this.add(g, mat, 7)
    }
    style(sat, past) {
      this.past = past
      u.sat.value = sat ? 1 : 0
      this.photo = sat
      this.level = null
    }
    // Leave out what would be smaller than one point of the screen. mpp: metres for one point
    detail(mpp) {
      const level = [mpp < 0.45, mpp < 0.9, mpp < 2.4].join() + this.photo + this.past
      if (level === this.level) return
      this.level = level
      for (const m of this.group.children) {
        const o = m.renderOrder
        m.visible = (o < 0 || o > 7 || o === 6 || (o === 7 ? mpp < 0.9 && !this.past : !this.photo && (o === 5 ? mpp < 0.45 : o === 3 ? mpp < 2.4 : true)))
      }
    }
  }
  // Which part of a road has lines and kerbs: not the mouth of a junction, and not where it gets wider
  M.span = (r, i) => {
    const e = r.edges[i],
      h = r.width / 2,
      junction = (n) => n.out.length + n.in.length > (r.oneway ? 2 : 4),
      last = i + (r.oneway ? 1 : 2) >= r.edges.length
    return {
      left: Math.max(junction(e.from) ? h + 0.5 : 0, i ? 0 : r.skip?.[0] || 0),
      right: e.length - Math.max(junction(e.to) ? h + 0.5 : 0, last ? r.skip?.[1] || 0 : 0),
    }
  }
  // Shade: the same shapes as the houses, bridges and trees, pressed flat in the direction away from the sun
  M.sunShift = { value: new T.Vector2() }
  M.shadeAlpha = { value: 0.29 }
  M.shadeMaterial = (instanced) =>
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { shift: M.sunShift, alpha: M.shadeAlpha, night: u.night, haze: M.air.haze },
      stencilWrite: true,
      stencilFunc: T.EqualStencilFunc,
      stencilRef: 0,
      stencilFuncMask: 3,
      stencilWriteMask: 2,
      stencilZPass: T.InvertStencilOp,
      vertexShader: `uniform vec2 shift; varying float y; varying float far;
  void main(){ vec4 p=${instanced ? 'instanceMatrix*' : ''}vec4(position,1.); y=p.y; float h=clamp(p.y,0.,60.);
   vec4 e=viewMatrix*vec4(p.x+shift.x*h,0.,p.z+shift.y*h,1.); far=-e.z; gl_Position=projectionMatrix*e; }`,
      fragmentShader: `uniform float alpha,night,haze; varying float y; varying float far;
  void main(){ if(y<-.01)discard; float a=alpha*exp(-haze*haze*far*far); gl_FragColor=vec4(mix(vec3(.20,.22,.25),vec3(.008,.024,.067),night),a); }`,
    })
  Object.assign(M, { Floor })
})(globalThis.Metropolis, THREE)

