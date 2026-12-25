// The opening: Tirana's streets draw themselves outward from Skanderbeg Square, black on red, while the real city loads.
// At the end the drawing tilts until it lies exactly on the real streets, and the red dissolves
;(function () {
  'use strict'
  const MT = window.MT, local = MT.toLocal, R = Math.PI / 180, { clamp, mix } = MT, soft = (t) => t * t * t * (t * (6 * t - 15) + 10)
  const VS = `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec3 a; layout(location=2) in vec3 b; layout(location=3) in float k;
uniform mat4 M; uniform vec2 size; uniform float front, dot1, thin; out float t; out float s; flat out float kind;
void main(){
  vec4 A=M*vec4(a.x,a.y,0.,1.), B=M*vec4(b.x,b.y,0.,1.); const float n=2.;
  if(A.w<n&&B.w<n){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(A.w<n)A=mix(A,B,(n-A.w)/(B.w-A.w)); if(B.w<n)B=mix(B,A,(n-B.w)/(A.w-B.w));
  vec2 pa=A.xy/A.w*size*.5, pb=B.xy/B.w*size*.5, d=pb-pa; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.);
  vec4 P=mix(A,B,q.x); float wide=k<.5?15.:k<1.5?13.:k<2.5?11.:k<3.5?8.:5.;
  float px=max(wide*thin*size.y*dot1/P.w,(k<2.5?2.:k<3.5?1.5:.9)*size.y/1000.), h=px*.5+.75;
  vec2 e=mix(pa,pb,q.x)+vec2(-d.y,d.x)*q.y*h+d*(q.x*2.-1.)*px*.35;
  gl_Position=vec4(e/(size*.5)*P.w,0.,P.w); t=mix(a.z,b.z,q.x); s=q.y*h; kind=px*.5;
}`
  const FS = `#version 300 es
precision highp float; in float t; in float s; flat in float kind; uniform float front, fade, white; out vec4 o;
void main(){ float d=front-t; if(d<0.)discard; float edge=clamp(kind+.75-abs(s),0.,1.); float hot=exp(-d/170.);
  vec3 c=mix(mix(vec3(.075,.012,.02),vec3(1.),white),vec3(1.,.97,.9),hot); float a=edge*fade; o=vec4(c*a,a); }`
  class Cover {
    constructor(canvas) {
      this.canvas = canvas
      this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches
      this.born = performance.now()
      this.front = 0; this.red = 1; this.fade = 1; this.white = 0; this.load = 0; this.alive = true
      this.km = 0
      const gl = (this.gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true }))
      if (gl && window.STREETS) this.open().catch(() => {})
    }
    async open() {
      const gl = this.gl, raw = Uint8Array.from(atob(STREETS.data), (c) => c.charCodeAt(0)), buf = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      const [roads, n] = new Uint32Array(buf, 0, 2)
      let at = 8
      const N = new Uint16Array(buf, at, roads); at += roads * 2
      const K = new Uint8Array(buf, at, roads); at += roads + (roads % 2)
      const X = new Int16Array(buf, at, n), Z = new Int16Array(buf, at + n * 2, n), T = new Int16Array(buf, at + n * 4, n), out = new Float32Array((n - roads) * 7)
      let i = 0, o = 0, total = 0
      const per = new Float64Array(400)
      for (let r = 0; r < roads; r++) {
        let x = 0, z = 0, t = 0
        for (let j = 0; j < N[r]; j++, i++) {
          const px = x, pz = z, pt = t
          x += X[i]; z += Z[i]; t += T[i]
          if (!j) continue
          const A = local(px * 2, pz * 2), B = local(x * 2, z * 2), l = Math.hypot(A[0] - B[0], A[1] - B[1])
          out.set([A[0], A[1], pt * 4, B[0], B[1], t * 4, K[r]], o); o += 7
          per[Math.min(399, (Math.max(t, pt) * 4) / 40 | 0)] += l; total += l
        }
      }
      let sum = 0
      this.sums = per.map((v) => (sum += v) / total)
      this.count = o / 7
      const sh = (k, s) => { const q = gl.createShader(k); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(q)); return q }
      const p = (this.p = gl.createProgram())
      gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p)
      this.u = Object.fromEntries(['M', 'size', 'front', 'dot1', 'thin', 'fade', 'white'].map((k) => [k, gl.getUniformLocation(p, k)]))
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW)
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, out.subarray(0, o), gl.STATIC_DRAW)
      for (const [l, c, off] of [[1, 3, 0], [2, 3, 12], [3, 1, 24]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, 28, off); gl.vertexAttribDivisor(l, 1) }
      this.born = performance.now()
      const step = () => { if (!this.alive) return; this.draw(); requestAnimationFrame(step) }
      step()
    }
    // Same lens as the camera of the city: the angle belongs to the longer side
    lens() { return MT.small ? 52 : 46 }
    start() { const tall = innerWidth < innerHeight; return { e: tall ? 0 : -500, n: tall ? -500 : -250, u: 0, h: 0, p: -89.9, d: tall ? 7600 : 5600 } }
    matrix(s, w, h) {
      const H = s.h * R, P = s.p * R, f = [Math.sin(H) * Math.cos(P), Math.cos(H) * Math.cos(P), Math.sin(P)], r = [Math.cos(H), -Math.sin(H), 0], t = [-Math.sin(H) * Math.sin(P), -Math.cos(H) * Math.sin(P), Math.cos(P)]
      const eye = [s.e - f[0] * s.d, s.n - f[1] * s.d, s.u - f[2] * s.d], k = Math.tan((this.lens() * R) / 2) / Math.max(w, h), a = 1 / (k * w), b = 1 / (k * h), D = (v) => v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]
      this.dot1 = 0.5 / (k * h)
      return new Float32Array([r[0] * a, t[0] * b, 0, f[0], r[1] * a, t[1] * b, 0, f[1], r[2] * a, t[2] * b, 0, f[2], -D(r) * a, -D(t) * b, 0, -D(f)])
    }
    draw() {
      const { gl, canvas: c } = this, k = Math.min(devicePixelRatio, MT.small ? 1.5 : 2), w = Math.round(innerWidth * k), h = Math.round(innerHeight * k), age = (performance.now() - this.born) / 1000
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
      // The first streets come at once. How far the drawing gets after that follows the real loading
      const goal = this.calm || this.full ? 1 : Math.min(soft(clamp(age / 6.5, 0, 1)) * 0.94 + 0.06 * clamp(age / 0.6, 0, 1), mix(0.5, 1, this.load))
      this.part = mix(this.part || 0, goal, this.calm ? 1 : 0.07)
      this.front = 160 + 12600 * this.part ** 1.15
      this.km = STREETS.km * (this.sums[clamp((this.front / 40) | 0, 0, 399)] || 0)
      let s = this.start()
      s.d *= 1 - 0.04 * Math.min(1, age / 9)
      if (this.leaving) {
        const q = clamp((performance.now() - this.leaving.at) / this.leaving.ms, 0, 1), m = soft(clamp(q / 0.72, 0, 1)), b = this.leaving.view()
        s = { e: mix(s.e, b.e, m), n: mix(s.n, b.n, m), u: b.u * m, h: b.h * m, p: mix(s.p, b.p, m), d: Math.exp(mix(Math.log(s.d), Math.log(b.d), m)) }
        this.red = 1 - soft(clamp((q - 0.42) / 0.34, 0, 1)); this.white = clamp((q - 0.4) / 0.22, 0, 1); this.fade = 1 - soft(clamp((q - 0.72) / 0.28, 0, 1)); this.front = 14000
        if (q === 1) { this.close(); this.leaving.done() }
      }
      document.getElementById('veil')?.classList.add('inked')
      const a = this.red
      gl.viewport(0, 0, w, h)
      gl.clearColor(0.855 * a, 0.102 * a, 0.125 * a, a); gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.useProgram(this.p)
      gl.uniformMatrix4fv(this.u.M, false, this.matrix(s, w, h)); gl.uniform2f(this.u.size, w, h); gl.uniform1f(this.u.front, this.front); gl.uniform1f(this.u.dot1, this.dot1); gl.uniform1f(this.u.fade, this.fade); gl.uniform1f(this.u.thin, 1 - 0.68 * this.white); gl.blendEquation(this.red < 0.01 ? gl.MAX : gl.FUNC_ADD); gl.uniform1f(this.u.white, this.white)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count)
    }
    close() { this.alive = false; this.canvas.remove(); this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.canvas.width = this.canvas.height = 1; window.STREETS = null }
    leave(view) { return new Promise((done) => { if (!this.count || this.calm) { this.close(); return done() } this.leaving = { at: performance.now(), ms: 3000, view, done } }) }
  }
  // A phone opens with a plain red page: a second graphics canvas would cost it too much
  if (MT.small) window.STREETS = null; else MT.cover = new Cover(document.getElementById('ink'))
})()
