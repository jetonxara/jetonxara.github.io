// What you see beside the road: real-looking house fronts, ground, roof tiles, and balconies that stick out of the wall.
// The pictures were modelled and rendered for this project (data/looks.js). Which window goes where is worked out
// from the number of the house, so nothing has to be stored for the 47,930 buildings
;(function (M, T) {
  'use strict'
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
  const blank = (layers) => {
    const t = new T.DataArrayTexture(new Uint8Array(4 * layers).fill(200), 1, 1, layers)
    t.needsUpdate = true
    return t
  }
  const u = (M.looks = {
    upC: { value: blank(1) },
    upM: { value: blank(1) },
    gdC: { value: blank(1) },
    gdM: { value: blank(1) },
    floorC: { value: blank(1) },
    ready: { value: 0 },
    near: { value: 0 }, // within this distance the balconies are solid things
  })
  // The same dice in the shader and here
  const dice = (a, b, c) => {
    let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0
    h = (h ^ (h >>> 13)) >>> 0
    h = Math.imul(h, 0x5bd1e995) >>> 0
    h = (h ^ (h >>> 15)) >>> 0
    return (h % 4096) / 4096
  }
  // How a wall is divided: windows across, floors up
  const divide = (length, h, shop) => {
    const gh = shop ? 4.1 : 3.3,
      n = Math.round((h - gh) / 3.1)
    return { across: Math.max(1, Math.round(length / 3.2)), ground: n > 0 ? gh : h, floors: Math.max(0, n), tall: n > 0 ? (h - gh) / n : 0 }
  }
  // The window for one place in a wall. Has a twin in the shader below
  const pick = (id, i, j, h, length) => {
    const style = dice(id, 7, 1),
      col = dice(id, i, 99 + Math.floor(length * 4)),
      r = dice(id * 31 + Math.floor(length * 4), i, j)
    if (h > 26 && style > 0.62) return r > 0.5 ? 14 : 15
    if (h > 8.5 && length > 5 && col < 0.46) {
      if (r < 0.13) return 7
      if (r < 0.26) return 8
      return style < 0.3 ? 4 : style < 0.5 ? 5 : style < 0.62 ? 6 : style < 0.8 ? 4 : 5
    }
    if (col > 0.93) return 9
    if (style < 0.2 && r < 0.8) return 13
    return r < 0.36 ? 0 : r < 0.54 ? 1 : r < 0.63 ? 2 : r < 0.8 ? 3 : r < 0.94 ? 11 : 12
  }
  M.facadeCode = `
  uniform sampler2DArray upC,upM,gdC,gdM,floorC; uniform sampler2D grain; uniform float ready,near;
  float dice(uint a,uint b,uint c){ uint h=(a*73856093u)^(b*19349663u)^(c*83492791u); h^=h>>13; h*=0x5bd1e995u; h^=h>>15; return float(h%4096u)/4096.; }
  vec3 paint(float s){
   float k=floor(s*13.);
   if(k<1.)return vec3(.95,.89,.76); if(k<2.)return vec3(.92,.77,.58); if(k<3.)return vec3(.84,.60,.47);
   if(k<4.)return vec3(.95,.85,.61); if(k<5.)return vec3(.80,.84,.76); if(k<6.)return vec3(.93,.91,.87);
   if(k<7.)return vec3(.75,.81,.86); if(k<8.)return vec3(.90,.79,.73); if(k<9.)return vec3(.97,.95,.91);
   if(k<10.)return vec3(.82,.74,.64); if(k<11.)return vec3(.72,.66,.60); if(k<12.)return vec3(.96,.93,.84); return vec3(.88,.70,.62);
  }
  float window(uint id,float i,float j,float h,float len,float r){
   float style=dice(id,7u,1u), col=dice(id,uint(i),99u+uint(len*4.));
   if(h>26.&&style>.62)return r>.5?14.:15.;
   if(h>8.5&&len>5.&&col<.46){ if(r<.13)return 7.; if(r<.26)return 8.; return style<.3?4.:style<.5?5.:style<.62?6.:style<.8?4.:5.; }
   if(col>.93)return 9.; if(style<.2&&r<.8)return 13.;
   return r<.36?0.:r<.54?1.:r<.63?2.:r<.8?3.:r<.94?11.:12.;
  }
  vec3 facade(){
   float kind=floor(face.y+.0001), seed=fract(face.y+.0001), len=face.z, h=face.w; uint id=uint(seed*571.+.5); float s=dice(id,3u,5u);
   vec3 n=normalize(cross(dFdx(at3),dFdy(at3))); vec3 v=normalize(cameraPosition-at3);
   float day=1.-night, sun=max(dot(n,sunDir),0.);
   // light of the sky, more from above, and of the sun
   vec3 light=mix(mix(vec3(.63,.67,.74),vec3(.60,.58,.55),.5-.5*n.y)+glow*sun*.60,vec3(.17,.215,.32),night);
   if(kind>.5&&kind<3.5){
    vec3 roof;
    if(sat>.5)return photo(at3.xz)*mix(vec3(1.),vec3(.2,.25,.38),night);
    if(kind>1.5){ roof=texture(floorC,vec3(wall/3.2,4.)).rgb*mix(.72,1.05,s)*mix(vec3(1.),vec3(.86,.95,1.02),step(.7,s)*.6); }
    else roof=mix(paint(s)*.72,vec3(.62,.61,.60),.6)*(.86+.28*texture2D(grain,at3.xz*.03).r);
    if(kind>2.5)roof*=.55;
    return roof*light*1.12;
   }
   bool shop=kind>3.5; vec3 base=paint(s); vec2 dx=dFdx(wall), dy=dFdy(wall);
   float gh=shop?4.1:3.3, fl=floor((h-gh)/3.1+.5), tall=0.; if(fl<.5){gh=h;fl=0.;}else tall=(h-gh)/fl;
   vec3 c,m; float r, lamp=0., level;
   if(wall.y>gh){
    float na=max(1.,floor(len/3.2+.5)), w=len/na; vec2 p=vec2(wall.x/w,(wall.y-gh)/tall); float i=min(floor(p.x),na-1.), j=min(floor(p.y),fl-1.); vec2 f=p-vec2(i,j);
    r=dice(id*31u+uint(len*4.),uint(i),uint(j)); float t=window(id,i,j,h,len,r);
    if(len<2.4){ t=10.; f.x*=.3; }
    // Close by the railings are real, so only the door behind them is drawn
    float far2=distance(cameraPosition.xz,at3.xz); if(near>0.&&far2<near){ if(t==4.||t==8.)t=16.; else if(t==5.)t=17.; else if(t==6.)t=18.; }
    vec2 k=vec2(1./w,-1./tall); vec3 q=vec3(f.x,1.-f.y,t); c=textureGrad(upC,q,dx*k,dy*k).rgb; m=textureGrad(upM,q,dx*k,dy*k).rgb; level=j+1.;
   }else{
    float na=max(1.,floor(len/6.4+.5)), w=len/na; vec2 p=vec2(wall.x/w,wall.y/gh); float i=min(floor(p.x),na-1.); vec2 f=vec2(p.x-i,p.y);
    r=fract(dice(id*17u+uint(len*4.),3u,77u)+i*.618); float t=11.;
    if(shop)t=r<.17?0.:r<.23?1.:r<.36?2.:r<.45?3.:r<.53?4.:r<.63?5.:r<.70?8.:r<.77?9.:r<.84?10.:r<.93?6.:7.;
    else if(na>1.5&&i==floor(na*.5))t=6.; else if(r<.16)t=7.; else if(r>.86)t=6.;
    if(len<3.4){ t=11.; f.x=.02+f.x*.06; f.y=mix(.16,1.,f.y); }
    vec2 k=vec2(1./w,-1./gh); vec3 q=vec3(f.x,1.-f.y,t); c=textureGrad(gdC,q,dx*k,dy*k).rgb; m=textureGrad(gdM,q,dx*k,dy*k).rgb; level=0.;
   }
   if(ready<.5){ c=vec3(.85); m=vec3(1.,0.,0.); }
   // plaster in the colour of the house, with weather on it
   float px=length(dx)+length(dy); vec3 fine=texture(floorC,vec3(wall/2.6,5.)).rgb; float big=texture2D(grain,vec2(wall.x*.021+s*9.,wall.y*.013)).r, run=texture2D(grain,vec2(wall.x*.07+s*3.,wall.y*.004)).g;
   vec3 coat=base*(.80+.40*fine.r)*(.88+.22*big)*(1.-.09*smoothstep(.45,1.,run)*smoothstep(0.,6.,h-gh));
   coat*=mix(.70,1.,smoothstep(0.,1.5,wall.y+big))*(1.-.22*smoothstep(h-.9,h,wall.y));
   c*=mix(vec3(1.),coat*1.12,m.r);
   vec3 inside=c; c*=light*1.16;
   // glass mirrors the sky and, lower down, the houses across the street
   if(m.g>.02){
    vec2 wob=(texture2D(grain,wall*.13+r*7.).rg-.5)*.03; vec3 e=reflect(-v,normalize(n+vec3(wob.x,wob.y,-wob.x))); float fres=.10+.80*pow(1.-max(dot(n,v),0.),3.5);
    vec3 sky=mix(hazeColor,mix(vec3(.30,.50,.78),vec3(.012,.024,.062),night),1.-exp(-max(e.y,0.)*3.)); float house=smoothstep(.10,.26,e.y+.05*texture2D(grain,vec2(atan(e.z,e.x)*1.3,.3)).g);
    sky=mix(mix(vec3(.42,.39,.36),vec3(.04,.05,.08),night),sky,house)+glow*day*pow(max(dot(e,sunDir),0.),220.)*3.;
    c=mix(c,mix(c,sky,fres)+sky*.05,m.g);
   }
   if(night>.5){
    float on=level>.5?step(.62,dice(id+5u,uint(r*4096.),11u)):step(.3,r); vec3 warm=mix(vec3(1.,.72,.40),vec3(.95,.90,.78),fract(r*17.)); float lum=dot(inside,vec3(.33));
    if(level>.5)c=mix(c,warm*(.42+lum*.95),m.g*on*.92); else if(shop){ c=mix(c,inside*vec3(1.25,1.15,.98)+vec3(.10,.08,.05),m.g*on); c=mix(c,inside*1.12,m.b*on); }
    c+=inside*vec3(1.,.66,.34)*.30*exp(-wall.y*.2);
   }
   return c;
  }`
  // Lengths in steps of 25 cm, so that the shader and this file throw the same dice
  M.even = (l) => (Math.floor(l * 4) + 0.5) / 4
  // Shops belong to busier streets. Is there one in front of this wall?
  const streets = new Set()
  M.markStreets = (graph) => {
    streets.clear()
    for (const e of graph.edges) {
      if (e.road.rank > 4 || (e.road.level || 0) < 0) continue
      const w = e.road.width / 2 + 13
      for (let d = 0; d <= e.length; d += 7) for (let s = -w; s <= w; s += 7) streets.add(Math.floor((e.from.x + e.dx * d - e.dz * s) / 8) * 8192 + Math.floor((e.from.z + e.dz * d + e.dx * s) / 8))
    }
  }
  M.shopWall = (x, z, u, v, area) => {
    const l = Math.hypot(u - x, v - z) || 1,
      k = (area > 0 ? 3 : -3) / l
    return l > 4 && streets.has(Math.floor(((x + u) / 2 + (v - z) * k) / 8) * 8192 + Math.floor(((z + v) / 2 - (u - x) * k) / 8))
  }
  // --- Load the pictures ---
  const open = (src) =>
    new Promise((ok, no) => {
      const i = new Image()
      i.onload = () => ok(i)
      i.onerror = no
      i.src = src
    })
  function layers(img, w, h, count, x0 = 0) {
    const across = (img.width - x0) / w,
      data = new Uint8Array(w * h * 4 * count),
      c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const g = c.getContext('2d', { willReadFrequently: true })
    g.drawImage(img, 0, 0)
    for (let i = 0; i < count; i++) data.set(g.getImageData(x0 + (i % across) * w, Math.floor(i / across) * h, w, h).data, i * w * h * 4)
    const t = new T.DataArrayTexture(data, w, h, count)
    t.magFilter = T.LinearFilter
    t.minFilter = T.LinearMipmapLinearFilter
    t.generateMipmaps = true
    t.anisotropy = 4
    t.needsUpdate = true
    return t
  }
  M.pictureLayers = layers
  M.loadLooks = async () => {
    const [upC, upM, gdC, gdM, floor, leaf] = await Promise.all(['upc', 'upm', 'gdc', 'gdm', 'floor', 'leaf'].map((k) => open(LOOKS[k])))
    u.upC.value = layers(upC, 256, 256, 19)
    u.upM.value = layers(upM, 256, 256, 19)
    u.gdC.value = layers(gdC, 512, 256, 12)
    u.gdM.value = layers(gdM, 512, 256, 12)
    const f = layers(floor, 512, 512, 6)
    f.wrapS = f.wrapT = T.RepeatWrapping
    f.anisotropy = 6
    u.floorC.value = f
    // Leaves: colour on the left, shape on the right
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d', { willReadFrequently: true })
    g.drawImage(leaf, -256, 0)
    const a = g.getImageData(0, 0, 256, 256).data
    g.drawImage(leaf, 0, 0)
    const p = g.getImageData(0, 0, 256, 256)
    for (let i = 0; i < a.length; i += 4) p.data[i + 3] = a[i]
    const t = new T.DataTexture(new Uint8Array(p.data.buffer), 256, 256)
    t.colorSpace = T.SRGBColorSpace
    t.magFilter = T.LinearFilter
    t.minFilter = T.LinearMipmapLinearFilter
    t.generateMipmaps = true
    t.anisotropy = 4
    t.needsUpdate = true
    M.leaf.value = t
    M.fleetArt = await Promise.all([FLEET.art, FLEET.mask].map(open))
    u.ready.value = 1
    globalThis.LOOKS = null
  }
  M.leaf = { value: null }

  // --- Balconies as solid things, only around the car ---
  class Fronts {
    constructor(view, group) {
      this.view = view
      this.grid = new Map()
      this.made = new Map()
      this.reach = Math.min(innerWidth, innerHeight) < 600 ? 60 : 95
      view.data.buildings.forEach(([h, , p], i) => {
        if (h <= 8.5) return
        const k = Math.floor(p[0] / 60) * 4096 + Math.floor(p[1] / 60)
        if (!this.grid.has(k)) this.grid.set(k, [])
        this.grid.get(k).push(i)
      })
      // One balcony, 1 wide: a slab and three sides of railing. part: 0 slab, 1 railing
      const pos = [],
        nor = [],
        uv = [],
        part = [],
        quad = (a, b, c, d, n, kind, w) => {
          for (const [q, s, t] of [[a, 0, 0], [b, 1, 0], [c, 1, 1], [a, 0, 0], [c, 1, 1], [d, 0, 1]]) (pos.push(...q), nor.push(...n), uv.push(s, t), part.push(kind, w))
        }
      const [l, r, d, t] = [-0.46, 0.46, 1.15, -0.16],
        top = 1.02
      quad([l, 0, 0], [l, 0, d], [r, 0, d], [r, 0, 0], [0, 1, 0], 0, 0)
      quad([l, t, 0], [r, t, 0], [r, t, d], [l, t, d], [0, -1, 0], 0, 0)
      quad([l, t, d], [r, t, d], [r, 0, d], [l, 0, d], [0, 0, 1], 0, 0)
      quad([l, t, 0], [l, t, d], [l, 0, d], [l, 0, 0], [-1, 0, 0], 0, 0)
      quad([r, t, d], [r, t, 0], [r, 0, 0], [r, 0, d], [1, 0, 0], 0, 0)
      quad([l, 0, d - 0.06], [r, 0, d - 0.06], [r, top, d - 0.06], [l, top, d - 0.06], [0, 0, 1], 1, 1)
      quad([l + 0.01, 0, 0], [l + 0.01, 0, d - 0.06], [l + 0.01, top, d - 0.06], [l + 0.01, top, 0], [-1, 0, 0], 1, 0.38)
      quad([r - 0.01, 0, d - 0.06], [r - 0.01, 0, 0], [r - 0.01, top, 0], [r - 0.01, top, d - 0.06], [1, 0, 0], 1, 0.38)
      const g = new T.InstancedBufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.setAttribute('part', new T.Float32BufferAttribute(part, 2))
      this.max = 5200
      g.setAttribute('at', (this.at = new T.InstancedBufferAttribute(new Float32Array(this.max * 4), 4)))
      g.setAttribute('how', (this.how = new T.InstancedBufferAttribute(new Float32Array(this.max * 4), 4)))
      g.instanceCount = 0
      this.geometry = g
      this.mesh = new T.Mesh(
        g,
        new T.ShaderMaterial({
          side: T.DoubleSide,
          transparent: true,
          uniforms: { ...M.air, ...u, night: view.city.mat.uniforms.night, grain: M.floor.grain },
          // at: position and direction. how: width, kind, house, height of a floor
          vertexShader: `attribute vec4 at,how; attribute vec2 part; varying vec3 at3,n; varying vec2 q; varying vec4 k; varying float far;
  void main(){ float a=at.w; vec2 along=vec2(cos(a),sin(a)), out2=vec2(sin(a),-cos(a)); vec3 p=vec3(at.x+along.x*position.x*how.x+out2.x*position.z,at.y+position.y,at.z+along.y*position.x*how.x+out2.y*position.z);
   n=vec3(along.x*normal.x+out2.x*normal.z,normal.y,along.y*normal.x+out2.y*normal.z); at3=p; q=vec2(uv.x*(part.y<.5?1.15:how.x*.92),uv.y); k=vec4(part.x,how.y,how.z,part.y); vec4 e=viewMatrix*vec4(p,1.); far=-e.z; gl_Position=projectionMatrix*e; }`,
          fragmentShader: `varying vec3 at3,n; varying vec2 q; varying vec4 k; varying float far; uniform float night,near;
  ${M.airCode}
  ${M.facadeCode.slice(0, M.facadeCode.indexOf('float window(')).replace('uniform float ready,near;', 'uniform float ready;')}
  void main(){
   if(distance(cameraPosition.xz,at3.xz)>near)discard;
   vec3 m=gl_FrontFacing?n:-n; float s=dice(uint(k.z),3u,5u); vec3 light=mix(mix(vec3(.63,.67,.74),vec3(.42,.42,.43),.5-.5*m.y)+glow*max(dot(m,sunDir),0.)*.60,vec3(.17,.215,.32),night);
   vec3 c=vec3(.80,.79,.77)*(.84+.3*texture2D(grain,at3.xz*.2).r); float a=1.;
   if(k.x>.5){
    float rail=step(.95,q.y);
    if(k.y<4.5||k.y>7.5){ // bars
     c=k.y<4.5?vec3(.16,.17,.18):vec3(.76,.75,.72); float w=fwidth(q.x), f=abs(fract(q.x/.12)-.5)*.12, bar=clamp((.011-f)/max(w,.0001)+.5,0.,1.); bar=mix(bar,.18,smoothstep(.02,.07,w)); a=max(bar,max(rail,step(.09,q.y)*step(q.y,.12)));
     if(k.y>7.5&&k.w>.9){ // washing
      float t=q.x/.62, i=floor(t), e=dice(uint(k.z),uint(i),41u), low=.95-.3-.42*e; if(e>.35&&fract(t)<.82&&q.y>low&&q.y<.97){ c=.62+.24*cos(6.28*(e*3.+vec3(0.,.33,.6))); c*=.9+.1*sin(q.x*40.); a=1.; } } }
    else if(k.y<5.5){ c=mix(paint(s)*.98,vec3(.78,.77,.75),rail)*(.84+.3*texture2D(grain,vec2(q.x*.3,q.y*.2)+s).r); }
    else { c=vec3(.50,.62,.62); a=mix(.55,1.,rail); }
   }
   if(a<.02)discard;
   c*=light*1.1+vec3(1.,.66,.34)*night*.25*exp(-at3.y*.2);
   gl_FragColor=vec4(air(c,at3,far),a);
  }`,
        }),
      )
      this.mesh.frustumCulled = false
      this.mesh.renderOrder = 30
      group.add(this.mesh)
    }
    // All balconies of one house
    house(i) {
      const old = this.made.get(i)
      if (old) return old
      const [h, , p] = this.view.data.buildings[i],
        id = (i * 7919) % 571,
        out = []
      let area = 0
      for (let k = 0; k < p.length; k += 2) {
        const l = (k + 2) % p.length
        area += p[k] * p[l + 1] - p[k + 1] * p[l]
      }
      for (let k = 0; k < p.length; k += 2) {
        const l = (k + 2) % p.length,
          dx = p[l] - p[k],
          dz = p[l + 1] - p[k + 1],
          real = Math.hypot(dx, dz),
          len = M.even(real)
        if (len <= 5) continue
        const d = divide(len, h, M.shopWall(p[k], p[k + 1], p[l], p[l + 1], area)),
          w = len / d.across,
          a = Math.atan2(dz, dx)
        for (let c = 0; c < d.across; c++)
          for (let j = 0; j < d.floors; j++) {
            const t = pick(id, c, j, h, len)
            if (t !== 4 && t !== 5 && t !== 6 && t !== 8) continue
            const s = area > 0 ? real - (c + 0.5) * w : (c + 0.5) * w
            // The outside is on the other side when the outline runs the other way round
            out.push([p[k] + (dx / real) * s, d.ground + j * d.tall, p[k + 1] + (dz / real) * s, area > 0 ? a : a + Math.PI, w, t, id, 0])
          }
      }
      this.made.set(i, out)
      return out
    }
    update(x, z) {
      if (!u.ready.value) return
      if (this.x !== undefined && Math.hypot(x - this.x, z - this.z) < 9) return
      this.x = x
      this.z = z
      const R = this.reach + 12,
        near = []
      for (let i = Math.floor((x - R - 40) / 60); i <= Math.floor((x + R + 40) / 60); i++) for (let j = Math.floor((z - R - 40) / 60); j <= Math.floor((z + R + 40) / 60); j++) for (const b of this.grid.get(i * 4096 + j) || []) near.push(b)
      let n = 0
      for (const b of near)
        for (const o of this.house(b)) {
          // Only the sides that can be seen from the road
          const dx = x - o[0],
            dz = z - o[2],
            d = Math.hypot(dx, dz)
          if (d > R || n >= this.max || dx * Math.sin(o[3]) - dz * Math.cos(o[3]) < -14) continue
          this.at.array.set([o[0], o[1], o[2], o[3]], n * 4)
          this.how.array.set([o[4], o[5], o[6], 0], n * 4)
          n++
        }
      this.geometry.instanceCount = n
      this.at.needsUpdate = this.how.needsUpdate = true
      if (this.made.size > 4000) this.made.clear()
      u.near.value = this.reach
    }
  }
  Object.assign(M, { Fronts, dice })
})(globalThis.Metropolis, THREE)
