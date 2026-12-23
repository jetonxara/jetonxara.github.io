// Rain: thousands of short lines that the graphics card moves by itself, and rings where drops land
;(function (M, T) {
  'use strict'
  const N = 5200,
    RINGS = 1500
  class Rain {
    constructor(scene) {
      const rng = M.random(31),
        a = new Float32Array(N * 8)
      for (let i = 0; i < N; i++) {
        const r = [rng(), rng(), rng(), rng()]
        a.set([r[0], r[1], r[2], r[3]], i * 8)
        a.set([r[0], r[1], r[2], r[3]], i * 8 + 4)
      }
      const g = new T.BufferGeometry()
      g.setAttribute('seed', new T.BufferAttribute(a, 4))
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6).map((_, i) => (Math.floor(i / 3) % 2 ? 1 : 0)), 3))
      this.u = {
        center: { value: new T.Vector3() },
        box: { value: new T.Vector3(1, 1, 1) },
        fall: { value: new T.Vector3() },
        time: M.floor.time,
        length: { value: 1 },
        color: { value: new T.Vector4(1, 1, 1, 0.3) },
      }
      this.lines = new T.LineSegments(
        g,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: this.u,
          vertexShader: `attribute vec4 seed; uniform vec3 center,box,fall; uniform float time,length; varying float a;
  void main(){
   vec3 p=seed.xyz*box+fall*time*(.82+.36*seed.w);
   p=center+mod(p-center,box)-.5*box; p.y+=box.y*.5-min(center.y,0.);
   p-=normalize(fall)*length*position.x*(.7+.6*seed.w); a=1.-position.x*.85;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,
          fragmentShader: 'varying float a; uniform vec4 color; void main(){ gl_FragColor=vec4(color.rgb,color.a*a); }',
        }),
      )
      this.lines.frustumCulled = false
      this.lines.renderOrder = 70
      const s = new T.BufferGeometry(),
        b = new Float32Array(RINGS * 3).map(() => rng())
      s.setAttribute('position', new T.BufferAttribute(b, 3))
      this.r = { center: this.u.center, time: M.floor.time, area: { value: 40 }, size: { value: 500 }, color: this.u.color }
      this.rings = new T.Points(
        s,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: this.r,
          vertexShader: `uniform vec3 center; uniform float time,area,size; varying float age;
  void main(){ age=fract(time*1.7+position.y); float turn=floor(time*1.7+position.y);
   vec2 q=fract(position.xz+vec2(.37,.71)*turn)*area; q=center.xz+mod(q-center.xz,area)-.5*area;
   vec4 p=viewMatrix*vec4(q.x,.12,q.y,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(26.,size*.34*age/max(1.,-p.z))+1.; }`,
          fragmentShader: 'varying float age; uniform vec4 color; void main(){ vec2 p=(gl_PointCoord-.5)*2.; p.y*=2.2; float r=length(p); gl_FragColor=vec4(color.rgb,color.a*1.3*(1.-age)*smoothstep(.55,.8,r)*(1.-smoothstep(.85,1.,r))); }',
        }),
      )
      this.rings.frustumCulled = false
      this.rings.renderOrder = 24
      this.lines.visible = this.rings.visible = false
      scene.add(this.lines, this.rings)
    }
    // strength 0 to 1. scale: metres for one point of the screen on the map, 0 at street level
    update(strength, night, x, y, z, map) {
      const on = strength > 0,
        u = this.u
      this.lines.visible = on
      this.rings.visible = on && !map
      if (!on) return
      this.lines.geometry.setDrawRange(0, 2 * Math.round(N * (0.35 + 0.65 * strength)))
      this.rings.geometry.setDrawRange(0, Math.round(RINGS * (0.4 + 0.6 * strength)))
      u.color.value.set(...(night ? [0.62, 0.72, 0.9] : [0.93, 0.96, 1]), (night ? 0.2 : 0.3) + strength * 0.12)
      if (map) {
        const w = map.mpp
        u.center.value.set(x, 0, z)
        u.box.value.set(map.w * w * 1.7, map.h * w * 1.3, map.w * w * 1.7)
        u.fall.value.set(110 * w, -760 * w, 60 * w)
        u.length.value = (13 + 12 * strength) * w
      } else {
        u.center.value.set(x, y - 5, z)
        u.box.value.set(34, 17, 34)
        u.fall.value.set(1.6, -17, 0.9)
        u.length.value = 0.32 + strength * 0.38
      }
    }
  }
  Object.assign(M, { Rain })
})(globalThis.Metropolis, THREE)
