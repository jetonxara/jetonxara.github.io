// The data ends somewhere. Instead of a hard cut, the city goes out of focus there and disappears in mist.
// Map view: a lens blur over the finished picture. Street view: thicker haze (see M.airCode)
;(function (M, T) {
  'use strict'
  const WIDTH = 1300, // metres from the first blur to nothing but mist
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
   float k=1.-clamp((d+n*620.)/width,0.,1.);
   vec3 c=texture2D(sharp,at).rgb;
   if(k>0.){
    vec3 a=texture2D(small,at).rgb, b=texture2D(wide,at).rgb;
    c=mix(c,a,smoothstep(0.,.30,k)); c=mix(c,b,smoothstep(.22,.62,k));
    float cloud=texture2D(grain,p*.00005+time*.0002).r*.6+texture2D(grain,p*.00016-time*.0003).r*.4;
    vec3 m=mix(deep,mist,smoothstep(.25,.8,cloud));
    c=mix(c,m,smoothstep(.30,.94,k));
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
    render() {
      const { view } = this,
        r = view.renderer
      if (!this.seen()) return r.render(view.scene, view.camera)
      const s = r.getDrawingBufferSize((this.size ||= new T.Vector2()))
      if (this.full.width !== s.x || this.full.height !== s.y) {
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
