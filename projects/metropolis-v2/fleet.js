// Vehicles as small 3D bodies, drawn in one go: every kind has one shape and a list of places
;(function () {
  'use strict'
  const MT = (window.MT ||= {})
  function build(kind) {
    const pos = [], nor = [], part = []
    const quad = (a, b, c, d, k) => {
      const u = [0, 1, 2].map((i) => b[i] - a[i]), v = [0, 1, 2].map((i) => d[i] - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1
      for (const p of [a, b, c, a, c, d]) (pos.push(...p), nor.push(n[0] / l, n[1] / l, n[2] / l), part.push(k))
    }
    const box = (x0, y0, z0, x1, y1, z1, k) => { quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], k); quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], k); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], k); quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], k) }
    // A body drawn from the side, narrower towards the top. kinds: one number for each edge of the outline
    const slab = (p, w0, w1, k, flank) => {
      const lo = Math.min(...p.map((q) => q[1])), hi = Math.max(...p.map((q) => q[1])), W = (y) => w0 + ((w1 - w0) * (y - lo)) / (hi - lo || 1), n = p.length
      p.forEach((a, i) => { const b = p[(i + 1) % n]; quad([a[0], a[1], W(a[1])], [b[0], b[1], W(b[1])], [b[0], b[1], -W(b[1])], [a[0], a[1], -W(a[1])], Array.isArray(k) ? k[i] : k) })
      for (const s of [1, -1]) for (let i = 1; i < n - 1; i++) { const q = [p[0], p[i], p[i + 1]].map((v) => [v[0], v[1], s * W(v[1])]), z = pos.length; quad(q[0], q[1], q[2], q[2], flank); for (let e = z; e < pos.length; e += 3) (nor[e] = 0, nor[e + 1] = 0.12, nor[e + 2] = s) }
    }
    const round = (x, r, z0, z1, k) => { for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, b = ((i + 1) * Math.PI) / 5, P = (t, z) => [x + Math.cos(t) * r, r + Math.sin(t) * r, z]; quad(P(a, z0), P(b, z0), P(b, z1), P(a, z1), k); quad([x, r, z1], P(a, z1), P(b, z1), P(b, z1), k); quad([x, r, z0], P(b, z0), P(a, z0), P(a, z0), k) } }
    // parts: 0 paint, 1 glass, 2 black, 3 front lamp, 4 rear lamp, 5 white, 6 lit window
    if (kind === 'car') {
      slab([[-2.12, 0.3], [-2.2, 0.62], [-2.08, 0.93], [0.95, 0.95], [1.8, 0.82], [2.14, 0.62], [2.12, 0.3]], 0.9, 0.84, 0, 0)
      slab([[-1.75, 0.92], [-1.25, 1.42], [0.15, 1.46], [1.02, 0.94]], 0.8, 0.6, [1, 0, 1, 1], 1)
      for (const s of [-1, 1]) { box(2.0, 0.56, s * 0.62 - 0.17, 2.17, 0.7, s * 0.62 + 0.17, 3); box(-2.21, 0.64, s * 0.64 - 0.16, -2.04, 0.78, s * 0.64 + 0.16, 4); for (const x of [-1.34, 1.36]) round(x, 0.32, s > 0 ? 0.66 : -0.92, s > 0 ? 0.92 : -0.66, 2) }
    }
    if (kind === 'bus') {
      slab([[-6, 0.3], [-6.01, 0.72], [6.03, 0.72], [6.06, 0.3]], 1.27, 1.27, 11, 11); slab([[-6.01, 0.72], [-6.02, 1.15], [6.0, 1.15], [6.03, 0.72]], 1.27, 1.27, 10, 10); slab([[-5.98, 1.15], [-5.94, 2.5], [5.8, 2.5], [5.98, 1.15]], 1.25, 1.22, 6, 6); slab([[-5.98, 2.5], [-5.9, 3.02], [5.6, 3.02], [5.8, 2.5]], 1.27, 1.2, [12, 13, 12, 12], 12)
      for (let x = -4.6; x < 5.6; x += 1.45) for (const s of [-1, 1]) box(x, 1.15, s * 1.255 - 0.02, x + 0.12, 2.5, s * 1.255 + 0.02, 2)
      box(-3.4, 3.0, -0.75, 0.6, 3.28, 0.75, 13)
      for (const s of [-1, 1]) { box(5.98, 0.6, s * 0.95 - 0.2, 6.1, 0.82, s * 0.95 + 0.2, 3); box(-6.08, 0.7, s * 1.0 - 0.14, -5.98, 1.05, s * 1.0 + 0.14, 4); for (const x of [-3.2, 3.5]) round(x, 0.5, s > 0 ? 0.98 : -1.3, s > 0 ? 1.3 : -0.98, 2) }
    }
    if (false) {
      const ring = [[-6.2, 0.10, 0.75], [-4.5, 0.32, 0.55], [-1.5, 0.72, 0.2], [0.8, 0.82, 0.1], [2.6, 0.74, 0], [3.8, 0.5, -0.05], [4.3, 0.16, -0.08]], N = 12
      for (let i = 1; i < ring.length; i++) for (let j = 0; j < N; j++) { const P = ([x, r, y], a) => [x, y + Math.sin(a) * r, Math.cos(a) * r * 0.86], a = (j * 2 * Math.PI) / N, b = ((j + 1) * 2 * Math.PI) / N, top = Math.sin((a + b) / 2) > 0.35; quad(P(ring[i - 1], a), P(ring[i - 1], b), P(ring[i], b), P(ring[i], a), top && (i === 3 || i === 4) ? 1 : i === 6 ? 2 : Math.sin((a + b) / 2) < -0.2 ? 0 : 5) }
      const wing = (x0, x1, x2, x3, z, y0, y1, h, k) => { for (const s of [-1, 1]) { const a = [x0, y0, 0], b = [x1, y0, 0], c = [x2, y1, s * z], d = [x3, y1, s * z], up = ([p, q, r]) => [p, q + h, r]; quad(...(s > 0 ? [up(a), up(d), up(c), up(b)] : [up(b), up(c), up(d), up(a)]), k); quad(...(s > 0 ? [b, c, d, a] : [a, d, c, b]), k); quad(b, up(b), up(c), c, k); quad(a, d, up(d), up(a), k); const m = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t); quad(up(m(a, d, 0.86)), up(d), up(c), up(m(b, c, 0.86)), 0) } }
      wing(-0.6, 1.5, 1.1, -0.1, 6.4, -0.28, 0.35, 0.14, 5); wing(-6.0, -4.9, -5.3, -6.0, 2.1, 0.85, 0.9, 0.08, 5)
      quad([-6.1, 0.8, 0.05], [-4.8, 0.8, 0.05], [-5.6, 2.5, 0.03], [-6.3, 2.5, 0.03], 0); quad([-4.8, 0.8, -0.05], [-6.1, 0.8, -0.05], [-6.3, 2.5, -0.03], [-5.6, 2.5, -0.03], 0)
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), part: new Float32Array(part), n: part.length }
  }
  const VS = `in vec3 position; in vec3 normal; in float part; in vec4 iA; in vec4 iC; in vec4 iR; uniform vec3 u_livery[112]; out vec3 v_n; out vec3 v_c; out float v_k; out vec3 v_eye;
void main(){ float a=iA.w, s=iC.w; vec3 f=vec3(cos(a),sin(a),0.), r=vec3(sin(a),-cos(a),0.), u=vec3(0.,0.,1.);
 float cp=cos(iR.x), sp=sin(iR.x), cr=1., sr=0.; int S=int(iR.y+.5); vec3 f2=f*cp+u*sp, u2=u*cp-f*sp, r2=r*cr-u2*sr, u3=u2*cr+r*sr;
 vec3 p=iA.xyz+(f2*position.x+u3*position.y+r2*position.z)*s; v_n=f2*normal.x+u3*normal.y+r2*normal.z; v_c=iC.rgb; v_k=part; if(part>9.5){ v_c=u_livery[(S>>3)*4+int(part-9.5)]; v_k=0.; } if(part>3.5&&part<4.5&&(S&1)==1)v_k=7.;
 vec4 e=czm_modelView*vec4(p,1.); v_eye=e.xyz; gl_Position=czm_projection*e; }`
  const FS = `in vec3 v_n; in vec3 v_c; in float v_k; in vec3 v_eye; uniform vec3 u_sun; uniform float u_night; uniform float u_low; uniform vec3 u_haze; uniform float u_air;
void main(){ vec3 n=normalize(v_n); float k=v_k; vec3 a=k<.5?v_c:k<1.5?vec3(.05,.07,.09):k<2.5?vec3(.05):k<3.5?vec3(.9):k<4.5?vec3(.55,.03,.02):k<5.5?vec3(.86,.87,.88):k<6.5?vec3(.10,.13,.16):vec3(1.,.16,.08);
 float d=max(dot(n,u_sun),0.); vec3 day=a*(mix(vec3(.62,.66,.74),vec3(.50,.50,.62),u_low)+mix(vec3(.55),vec3(.95,.55,.28),u_low)*d); if(k>6.5)day=a; else if(k<.5||k>.9&&k<1.5||k>5.5)day+=(.05+.16*max(n.z,0.))*mix(vec3(.8,.9,1.),vec3(1.,.7,.5),u_low);
 vec3 night=a*(vec3(.17,.16,.20)+vec3(.42,.27,.13)*max(n.z,.25)); if(k>2.5&&k<3.5)night=vec3(1.,.96,.84); else if(k>6.5)night=vec3(1.3,.22,.10); else if(k>3.5&&k<4.5)night=vec3(.7,.07,.04); else if(k>5.5)night=vec3(.95,.80,.52);
 vec3 o=mix(day,night,u_night); o=mix(o,u_haze,min(.94,1.-exp(-pow(length(v_eye)*u_air,1.4)))); out_FragColor=vec4(o,1.); }`
  // Soft shade below a car by day, and the pools of its lamps at night
  const GV = `in vec3 position; in vec4 iA; in vec4 iC; in vec4 iR; out vec2 v_q; out float v_far; uniform float u_night;
void main(){ float a=iA.w,s=iC.w,L=iR.z; vec3 f=vec3(cos(a),sin(a),0.), r=vec3(sin(a),-cos(a),0.); vec2 q=position.xy; v_q=q; vec3 p=iA.xyz+vec3(0.,0.,.12);
 p+=mix(f*q.x*L*.62*s+r*q.y*1.45*s, f*(q.x*9.+L*.5+7.5)*s+r*q.y*3.4*s, step(.5,u_night)); vec4 e=czm_modelView*vec4(p,1.); v_far=-e.z; gl_Position=czm_projection*e; gl_Position.z-=.0006*gl_Position.w; }`
  const GF = `in vec2 v_q; in float v_far; uniform float u_night; void main(){ float n=step(.5,u_night); vec2 q=abs(v_q);
 float shade=(1.-smoothstep(.55,1.,q.x))*(1.-smoothstep(.45,1.,q.y)); float t=(v_q.x+1.)*.5; float beam=smoothstep(0.,.12,t)*pow(1.-t,1.4)*(1.-smoothstep(.15+.6*t,.35+.65*t,q.y));
 out_FragColor=n<.5?vec4(.01,.012,.025,shade*.5):vec4(1.,.90,.66,1.)*beam*.27*exp(-v_far*.0006); if(n>.5)out_FragColor.a=0.; }`
  class Fleet {
    constructor(city) { this.city = city; this.kinds = {}; for (const k of ['car', 'bus']) this.kinds[k] = { max: k === 'car' ? 1400 : k === 'bus' ? 260 : 1, n: 0, shape: build(k), long: k === 'car' ? 4.4 : k === 'bus' ? 12 : 9 }; this.show = true }
    // list: [east, north, up, direction, colour, size, climb, bank]
    put(kind, list) {
      const k = this.kinds[kind], n = Math.min(k.max, list.length), d = (k.data ||= new Float32Array(k.max * 12))
      for (let i = 0; i < n; i++) { const v = list[i], c = v[4], j = i * 12; d[j] = v[0]; d[j + 1] = v[1]; d[j + 2] = v[2]; d[j + 3] = v[3]; d[j + 4] = c[0]; d[j + 5] = c[1]; d[j + 6] = c[2]; d[j + 7] = v[5] || 1; d[j + 8] = v[6] || 0; d[j + 9] = v[7] || 0; d[j + 10] = k.long; d[j + 11] = 0 }
      k.n = n
      k.fresh = true
    }
    make(context) {
      const C = Cesium, F = C.ComponentDatatype.FLOAT, U = C.BufferUsage, buf = (a, usage = U.STATIC_DRAW) => C.Buffer.createVertexBuffer({ context, typedArray: a, usage }), u = () => this.city.paint.uniforms
      const map = {}
      for (const n of ['u_sun', 'u_night', 'u_low', 'u_haze', 'u_air']) map[n] = () => u()[n].value
      map.u_livery = () => (this.livery ||= Array.from({ length: 112 }, (_, i) => new C.Cartesian3(...[0, 1, 2].map((j) => MT.toy.livery[i * 3 + j]))))
      const sphere = new C.BoundingSphere(this.city.earth(0, 0, 0), 9000)
      this.commands = []
      for (const [name, k] of Object.entries(this.kinds)) {
        k.data ||= new Float32Array(k.max * 12)
        k.buffer = C.Buffer.createVertexBuffer({ context, sizeInBytes: k.data.byteLength, usage: U.DYNAMIC_DRAW })
        const inst = (i) => [0, 16, 32].map((o, j) => ({ index: i + j, vertexBuffer: k.buffer, componentsPerAttribute: 4, componentDatatype: F, offsetInBytes: o, strideInBytes: 48, instanceDivisor: 1 }))
        const at = (index, b, n) => ({ index, vertexBuffer: b, componentsPerAttribute: n, componentDatatype: F })
        const body = new C.VertexArray({ context, attributes: [at(0, buf(k.shape.pos), 3), at(1, buf(k.shape.nor), 3), at(2, buf(k.shape.part), 1), ...inst(3)] })
        const flat = new C.VertexArray({ context, attributes: [at(0, buf(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0])), 3), ...inst(1)] })
        const command = (vertexArray, vs, fs, names, state, count) => new C.DrawCommand({ owner: this, vertexArray, primitiveType: C.PrimitiveType.TRIANGLES, count, instanceCount: 0, modelMatrix: this.city.toEarth, boundingVolume: sphere, cull: false, pass: C.Pass.OPAQUE, uniformMap: map, renderState: C.RenderState.fromCache(state), shaderProgram: C.ShaderProgram.fromCache({ context, vertexShaderSource: vs, fragmentShaderSource: fs, attributeLocations: Object.fromEntries(names.map((n, i) => [n, i])) }) })
        k.body = command(body, VS, FS, ['position', 'normal', 'part', 'iA', 'iC', 'iR'], { depthTest: { enabled: true }, depthMask: true, cull: { enabled: false } }, k.shape.n)
        k.flat = command(flat, GV, GF, ['position', 'iA', 'iC', 'iR'], { depthTest: { enabled: true }, depthMask: false, cull: { enabled: false }, blending: { enabled: true, equationRgb: C.BlendEquation.ADD, equationAlpha: C.BlendEquation.ADD, functionSourceRgb: C.BlendFunction.ONE, functionSourceAlpha: C.BlendFunction.ZERO, functionDestinationRgb: C.BlendFunction.ONE_MINUS_SOURCE_ALPHA, functionDestinationAlpha: C.BlendFunction.ONE } }, 6)
      }
    }
    update(frame) {
      if (!this.show || !frame.passes.render) return
      if (!this.commands) this.make(frame.context)
      for (const [name, k] of Object.entries(this.kinds)) {
        if (!k.n) continue
        if (k.fresh) { k.buffer.copyFromArrayView(k.data); k.fresh = false }
        k.body.instanceCount = k.flat.instanceCount = k.n
        if (name !== 'plane') frame.commandList.push(k.flat)
        frame.commandList.push(k.body)
      }
    }
    isDestroyed() { return false }
    destroy() {}
  }
  MT.Fleet = Fleet
})()
