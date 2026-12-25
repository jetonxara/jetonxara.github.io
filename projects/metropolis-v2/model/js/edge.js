// The data ends somewhere. Instead of a hard cut, the city goes out of focus there and disappears in mist.
// Map view: a lens blur over the finished picture. Street view: thicker haze (see M.airCode)
;(function (M, T) {
  'use strict'
  // A visual apron only. Continue the local street pattern beyond each
  // side with a shear that grows with distance. Never add phantom routes.
  M.outskirts = function(scene, data, graph) {
    const [bx,bz]=data.bounds, roads=[], tiles=new Map(), depth=2400
    function copies(x,z,emit) {
      const u=bx-Math.abs(x), v=bz-Math.abs(z)
      if (u<0 || v<0 || Math.min(u,v)>depth) return
      const side=Math.sign(x), end=Math.sign(z)
      if (u<depth) emit((a,b)=>[side*2*bx-a,b+.25*(bx-side*a)*Math.sin(b*.001)])
      if (v<depth) emit((a,b)=>[a+.24*(bz-end*b)*Math.cos(a*.001),end*2*bz-b])
      if (u<depth && v<depth) emit((a,b)=>[side*2*bx-a,end*2*bz-b])
    }
    for (const r of graph.flat) {
      for(let i=2;i<r.path.length;i+=2) {
        const [x,z,a,b]=r.path.slice(i-2,i+2)
        copies((x+a)/2,(z+b)/2,fn=>roads.push({path:[...fn(x,z),...fn(a,b)],width:r.width,rank:r.rank}))
      }
    }
    for (const [height,,p] of data.buildings) {
      if (Math.abs(p[0])<bx-depth && Math.abs(p[1])<bz-depth) continue
      let x=p[0], z=p[1], a=x,b=z
      for(let i=2;i<p.length;i+=2) {
        x=Math.min(x,p[i]); a=Math.max(a,p[i]); z=Math.min(z,p[i+1]); b=Math.max(b,p[i+1])
      }
      copies((x+a)/2,(z+b)/2,fn=>{
        const [X,Z]=fn((x+a)/2,(z+b)/2)
        const key=Math.floor(X/800)+100*Math.floor(Z/800)
        if(!tiles.has(key))tiles.set(key,[])
        tiles.get(key).push([X,Z,(a-x)*.83,(b-z)*.83,height])
      })
    }
    const group=new T.Group(), box=new T.BoxGeometry()
    const material=new T.ShaderMaterial({
      uniforms:{ ...M.air, night:M.floor.night },
      vertexShader:`varying vec3 p; varying float lit,dist;
        void main(){p=(instanceMatrix*vec4(position,1.)).xyz;
        lit=.72+.24*normal.y+.13*normal.x-.07*normal.z;
        vec4 v=modelViewMatrix*vec4(p,1.);dist=-v.z;gl_Position=projectionMatrix*v;}`,
      fragmentShader:`varying vec3 p; varying float lit,dist; uniform float night;
        ${M.airCode}
        void main(){
          vec3 base=mix(vec3(.86,.806,.75),vec3(.16,.235,.33),night);
          gl_FragColor=vec4(air(base*lit,p,dist),1.);
        }`})
    const mat=new T.Matrix4()
    for(const rows of tiles.values()) {
      const m=new T.InstancedMesh(box,material,rows.length)
      rows.forEach(([x,z,w,l,h],i)=>m.setMatrixAt(i,mat.makeScale(w,h,l).setPosition(x,h/2,z)))
      m.computeBoundingSphere()
      group.add(m)
    }
    scene.add(group)
    return {roads,group}
  }
  const WIDTH = 950, // metres from the first blur to nothing but mist
    quad = 'varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }'
  class Edge {
    constructor(view) {
      this.view = view
      const [x, z] = view.data.bounds
      M.air.limit.value.set(x, z)
      this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
      this.scene = new T.Scene()
      this.sheet = new T.Mesh(new T.PlaneGeometry(2, 2))
      this.sheet.frustumCulled = false
      this.scene.add(this.sheet)
      const make = (fragmentShader, uniforms) => new T.ShaderMaterial({ vertexShader: quad, fragmentShader, uniforms, depthTest: false, depthWrite: false })
      this.soft = make(
        `varying vec2 at; uniform sampler2D map; uniform vec2 step;
  void main(){ vec3 c=texture2D(map,at).rgb*.1964; 
   c+=(texture2D(map,at+step*1.41).rgb+texture2D(map,at-step*1.41).rgb)*.2969;
   c+=(texture2D(map,at+step*3.29).rgb+texture2D(map,at-step*3.29).rgb)*.0945;
   c+=(texture2D(map,at+step*5.18).rgb+texture2D(map,at-step*5.18).rgb)*.0104;
   gl_FragColor=vec4(c,1.); }`,
        { map: { value: null }, step: { value: new T.Vector2() } },
      )
      this.last = make(
        `varying vec2 at; uniform sampler2D sharp,small,wide,grain; uniform vec2 limit; uniform vec3 o,u,v,mist,deep; uniform float time,width;
  void main(){
   vec2 p=o.xy+u.xy*(at.x*2.-1.)+v.xy*(at.y*2.-1.);
   // Distance to the end of the data, with round corners and an uneven line
   vec2 q=abs(p)-limit+1100.; float d=1100.-length(max(q,0.))-min(max(q.x,q.y),0.);
   float n=texture2D(grain,p*.000021+time*.00006).r+.5*texture2D(grain,p*.00007-time*.0001).r-.75;
   float k=smoothstep(-width,2100.,-d-n*370.);
   vec3 c=texture2D(sharp,at).rgb;
   if(k>0.){
    vec3 a=texture2D(small,at).rgb, b=texture2D(wide,at).rgb;
    c=mix(c,a,smoothstep(0.,.21,k)); c=mix(c,b,smoothstep(.13,.55,k));
    float cloud=texture2D(grain,p*.00005+time*.0002).r*.6+texture2D(grain,p*.00016-time*.0003).r*.4;
    vec3 m=mix(deep,mist,smoothstep(.25,.8,cloud));
    c=mix(c,m,smoothstep(.47,1.,k));
   }
   // Hides the steps between very similar shades
   c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
   gl_FragColor=vec4(c,1.); }`,
        {
          sharp: { value: null }, small: { value: null }, wide: { value: null }, grain: M.floor.grain,
          limit: M.air.limit, width: { value: WIDTH }, time: { value: 0 },
          o: { value: new T.Vector3() }, u: { value: new T.Vector3() }, v: { value: new T.Vector3() },
          mist: { value: new T.Vector3() }, deep: { value: new T.Vector3() },
        },
      )
      this.lens=make(`varying vec2 at; uniform sampler2D src,softened; uniform float strength;
        void main(){
          float mask=1.-smoothstep(.42,.73,abs(at.y-.75));
          gl_FragColor=vec4(mix(texture2D(src,at).rgb,texture2D(softened,at).rgb,strength*mask*smoothstep(.33,.60,at.y)),1.);
        }`,{src:{value:null},softened:{value:null},strength:{value:0}})
      const plain = () => new T.WebGLRenderTarget(2, 2, { depthBuffer: false })
      // The same colours as on the screen: three.js would otherwise change them for a texture
      this.full = new T.WebGLRenderTarget(2, 2, { samples: 4, stencilBuffer: true })
      this.full.isXRRenderTarget = true
      this.full.texture.colorSpace = T.SRGBColorSpace
      this.full.texture.internalFormat = 'RGBA8'
      this.near = [plain(), plain()]
      this.wide = [plain(), plain()]
    }
    // Is the end of the city in the picture?
    seen() {
      const { view } = this,
        [x, z] = view.data.bounds
      return [[0, 0], [view.w, 0], [0, view.h], [view.w, view.h]].some(([a, b]) => {
        const p = view.world(a, b)
        return !p || Math.abs(p.x) > x - WIDTH - 320 || Math.abs(p.z) > z - WIDTH - 320
      })
    }
    pass(material, target) {
      this.sheet.material = material
      this.view.renderer.setRenderTarget(target)
      this.view.renderer.render(this.scene, this.camera)
    }
    blur(from, [a, b], size) {
      const u = this.soft.uniforms
      u.map.value = from
      u.step.value.set(size / a.width, 0)
      this.pass(this.soft, a)
      u.map.value = a.texture
      u.step.value.set(0, size / b.height)
      this.pass(this.soft, b)
      return b.texture
    }
    street(camera,x,z) {
      const {view}=this, r=view.renderer, [bx,bz]=view.data.bounds
      const distance=Math.min(bx-Math.abs(x),bz-Math.abs(z))
      view.fringe.visible=distance<1800
      if(distance>=500) return r.render(view.scene,camera)
      const size=r.getDrawingBufferSize(this.size ||= new T.Vector2())
      this.full.setSize(size.x,size.y)
      for(const t of this.near)t.setSize(Math.max(1,size.x>>1),Math.max(1,size.y>>1))
      r.setRenderTarget(this.full)
      r.render(view.scene,camera)
      const u=this.lens.uniforms
      u.src.value=this.full.texture
      u.softened.value=this.blur(this.full.texture,this.near,.7)
      u.strength.value=Math.min(.82,(500-distance)/490)
      this.pass(this.lens,null)
    }
    render() {
      const { view } = this,
        r = view.renderer
      if (!this.seen()) return r.render(view.scene, view.camera)
      const s = r.getDrawingBufferSize((this.size ||= new T.Vector2()))
      if (this.full.width !== s.x || this.full.height !== s.y || this.near[0].height !== Math.min(s.y,540)) {
        this.full.setSize(s.x, s.y)
        const a = 540 / Math.max(540, s.y)
        for (const t of this.near) t.setSize(Math.round(s.x * a), Math.round(s.y * a))
        for (const t of this.wide) t.setSize(Math.round((s.x * a) / 3), Math.round((s.y * a) / 3))
      }
      r.setRenderTarget(this.full)
      r.render(view.scene, view.camera)
      const near = this.blur(this.full.texture, this.near, 0.8),
        wide = this.blur(this.blur(near, this.wide, 1), this.wide, 1),
        u = this.last.uniforms
      const at = (a, b) => view.world(a * view.w, b * view.h),
        o = at(0.5, 0.5),
        x = at(1, 0.5),
        y = at(0.5, 0)
      u.o.value.set(o.x, o.z, 0)
      u.u.value.set(x.x - o.x, x.z - o.z, 0)
      u.v.value.set(y.x - o.x, y.z - o.z, 0)
      u.sharp.value = this.full.texture
      u.small.value = near
      u.wide.value = wide
      u.time.value = (performance.now() / 1000) % 9000
      u.mist.value.set(...(view.night ? [0.105, 0.165, 0.245] : [0.93, 0.935, 0.92]))
      u.deep.value.set(...(view.night ? [0.055, 0.1, 0.165] : [0.845, 0.86, 0.84]))
      this.pass(this.last, null)
    }
  }
  Object.assign(M, { Edge })
})(globalThis.Metropolis, THREE)

