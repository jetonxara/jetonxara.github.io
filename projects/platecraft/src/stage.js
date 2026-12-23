// The stage: light, table, camera and the draw loop. It only draws when something moves.
import * as THREE from 'three'
import { shared, NOISE } from './looks.js'
import { V, lerp, clamp, sin, cos, PI, TAU, min, max } from './shapes.js'

export class Stage {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false })
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = .96
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setClearColor(0, 0)
    this.scene = new THREE.Scene; this.camera = new THREE.PerspectiveCamera(26, 1, .5, 60)
    this.scene.environment = this.room(); this.scene.environmentIntensity = .62
    const key = this.key = new THREE.DirectionalLight(0xfff1dc, 2.7); key.castShadow = true
    key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .012; key.shadow.radius = 5
    this.bounce = new THREE.HemisphereLight(0xffffff, 0x888888, .55)
    this.fire = [new THREE.PointLight(0xff7426, 0, 14, 1.4), new THREE.PointLight(0xff9438, 0, 14, 1.4)]
    this.fill = new THREE.DirectionalLight(0xfff2e4, .75); this.scene.add(key, key.target, this.fill, this.bounce, ...this.fire)
    const table = this.table = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: 0x000000, opacity: .34 }))
    table.rotation.x = -PI / 2; table.receiveShadow = true; this.scene.add(table)
    this.eye = { turn: .5, lift: .85, far: 9, aim: V(0, .2, 0), radius: 2, spin: 0, turnTo: null, liftTo: null }
    this.free = { x: 0, y: 0, w: 1, h: 1 }; this.oven = 0; this.ovenTo = 0; this.steam = 0; this.steamTo = 0
    this.tasks = new Set; this.dirty = 3; this.sharp = min(devicePixelRatio || 1, 2); this.slow = 0; this.last = 0
    this.makeSteam(); this.pointer(canvas); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop)
  }

  // a photo studio of glowing panels, used for all reflections
  room() {
    const s = new THREE.Scene, put = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) }
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float y=normalize(p).y;gl_FragColor=vec4(mix(vec3(.30,.27,.24),vec3(.62,.64,.68),smoothstep(-.5,.9,y)),1.);}' })))
    put(9, 9, -4, 11, -6, 0xfff4e4, 4.6); put(3, 10, 12, 5, -2, 0xffffff, 5); put(10, 3, 0, 5, 13, 0xe8f0ff, 2.2); put(2, 7, -13, 4, 3, 0xffe2c0, 2)
    const p = new THREE.PMREMGenerator(this.renderer), t = p.fromScene(s, .015).texture; p.dispose(); return t
  }

  makeSteam() {
    const g = new THREE.PlaneGeometry(1, 1, 8, 16), u = this.steamU = { uTime: shared.uTime, uK: { value: 0 }, uFire: { value: 0 } }
    const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `uniform float uTime; varying vec2 v; attribute float k; varying float w; void main(){ v=uv; w=float(gl_InstanceID); vec3 p=position; p.y+=.5; float b=uv.y; p.x+=sin(b*4.+uTime*.7+w*2.)*.18*b; p.x*=1.+b*.8; vec4 o=modelViewMatrix*instanceMatrix*vec4(0,0,0,1); vec3 up=(viewMatrix*vec4(0,1,0,0)).xyz; float sx=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz); o.xyz+=vec3(1,0,0)*p.x*sx+up*p.y*sy; gl_Position=projectionMatrix*o; }`,
      fragmentShader: `uniform float uTime,uK; varying vec2 v; varying float w; ${NOISE} void main(){ vec3 p=vec3(v.x*2.2,v.y*2.6-uTime*.32,w*9.+uTime*.05); float n=fb(p+fb(p*1.3)*1.2); float a=smoothstep(.42,.85,n); vec2 e=v*(1.-v)*4.; a*=smoothstep(0.,.9,e.x)*smoothstep(0.,.35,v.y)*smoothstep(1.,.35,v.y); gl_FragColor=vec4(vec3(1.),a*uK*.5); }` })
    const s = this.steamMesh = new THREE.InstancedMesh(g, m, 6); s.frustumCulled = false; s.renderOrder = 9; s.visible = false; this.scene.add(s)
  }
  steamOver(r, y) { const o = new THREE.Object3D; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .4, d = i ? r * .5 : 0; o.position.set(cos(a) * d, y, sin(a) * d); o.scale.set(r * .95, r * 1.6, 1); o.updateMatrix(); this.steamMesh.setMatrixAt(i, o.matrix) } this.steamMesh.instanceMatrix.needsUpdate = true }

  tint(hex) { this.bounce.groundColor.set(hex); const c = new THREE.Color(hex), k = {}; c.getHSL(k); c.setHSL(k.h, min(1, k.s * 1.1), k.l * .16); this.table.material.color.copy(c); this.dirty = 2 }

  // which part of the window is free for the food, and how big the dish is
  frame(free, radius, aimY) { Object.assign(this.free, free); if (radius) { this.eye.radius = radius; this.eye.aimTo = aimY } this.resize() }
  resize() {
    const w = this.renderer.domElement.clientWidth || innerWidth, h = this.renderer.domElement.clientHeight || innerHeight, f = this.free
    this.renderer.setPixelRatio(this.sharp); this.renderer.setSize(w, h, false); this.camera.aspect = w / h
    this.camera.setViewOffset(w, h, w / 2 - (f.x + f.w / 2), h / 2 - (f.y + f.h / 2), w, h); this.size = [w, h]; this.dirty = 3
  }
  look(turn, lift, spin = 0) { this.eye.turnTo = turn; this.eye.liftTo = lift; this.eye.spin = spin; this.dirty = 2 }

  pointer(el) {
    const on = new Map; let pinch = 0, moved = 0
    el.addEventListener('pointerdown', e => { this.eye.zoom ??= 1; on.set(e.pointerId, [e.clientX, e.clientY]); try { el.setPointerCapture(e.pointerId) } catch { } this.eye.spin = 0; this.eye.turnTo = this.eye.liftTo = null; moved = 0; pinch = 0 })
    el.addEventListener('pointermove', e => {
      const p = on.get(e.pointerId); if (!p) return
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy)
      if (on.size === 1) { this.eye.turn -= dx * .0075; this.eye.lift = clamp(this.eye.lift + dy * .006, .12, 1.5); this.glide = -dx * .0075 }
      else { const [a, b] = [...on.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoom(pinch / d); pinch = d }
      this.dirty = 2
    })
    const up = e => { on.delete(e.pointerId); pinch = 0; if (e.type === 'pointerup' && moved < 6 && this.ontap) this.ontap(e) }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * .001)) }, { passive: false })
  }
  zoom(k) { this.eye.zoom = clamp((this.eye.zoom || 1) * k, .45, 1.6); this.dirty = 2 }

  // the spot on the dish under a point of the window
  point(x, y, h) { const [w, H] = this.size, r = new THREE.Raycaster; r.setFromCamera(new THREE.Vector2(x / w * 2 - 1, 1 - y / H * 2), this.camera); const p = r.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -h), new THREE.Vector3); return p && { x: p.x, z: p.z, r: .45 } }

  place(dt) {
    const e = this.eye, k = 1 - Math.exp(-dt * 5); let go = false
    const near = (key, to, s = k) => { const d = to - e[key]; if (Math.abs(d) > .0006) { e[key] += d * s; go = true } else e[key] = to }
    if (e.turnTo != null) { near('turn', e.turnTo, k * .6); if (e.turn === e.turnTo) e.turnTo = null }
    if (e.liftTo != null) { near('lift', e.liftTo, k * .6); if (e.lift === e.liftTo) e.liftTo = null }
    if (e.spin && e.turnTo == null) { e.turn += e.spin * dt; go = true }
    if (this.glide) { e.turn += this.glide * .25; this.glide *= .9; if (Math.abs(this.glide) < .0005) this.glide = 0; go = true }
    const c = this.camera, f = this.free, t = Math.tan(c.fov * PI / 360), part = min(f.h, f.w * 1.02) / (this.size?.[1] || 1)
    near('far', e.radius / t / part * 1.13 * (e.zoom || 1)); e.aimY ??= .2; near('aimY', e.aimTo ?? .2)
    c.position.set(sin(e.turn) * cos(e.lift), sin(e.lift), cos(e.turn) * cos(e.lift)).multiplyScalar(e.far); c.position.y += e.aimY; c.lookAt(0, e.aimY, 0)
    c.near = max(.3, e.far - 9); c.far = e.far + 12; c.updateProjectionMatrix()
    const l = this.key, R = max(e.radius, 1.4) * 1.5, a = e.turn - 2.25      // the light comes from behind the food, as in food photos
    l.position.set(sin(a) * 6, 7.4, cos(a) * 6).add(l.target.position); this.fill.position.set(sin(e.turn + .5) * 5, 3, cos(e.turn + .5) * 5); const s = l.shadow.camera
    if (s.right !== R) { s.left = s.bottom = -R; s.right = s.top = R; s.near = 1; s.far = 18; s.updateProjectionMatrix() }
    return go
  }

  run(seconds, fn, ease) { return new Promise(done => { const t = { t: 0, T: seconds, fn: k => fn(ease ? ease(k) : k), done }; this.tasks.add(t); this.dirty = 2 }) }
  wait(s) { return this.run(s, () => { }) }

  step(dt) {
    let go = this.place(dt)
    shared.uTime.value += dt
    for (const t of [...this.tasks]) { t.t += dt; const k = min(1, t.t / t.T); t.fn(k); go = true; if (k === 1) { this.tasks.delete(t); t.done() } }
    if (this.dish?.update(dt)) go = true
    const m = 1 - Math.exp(-dt * 2.2)
    for (const [k, to] of [['oven', this.ovenTo], ['steam', this.steamTo]]) if (Math.abs(this[k] - to) > .004) { this[k] += (to - this[k]) * m; go = true } else this[k] = to
    const o = this.oven, fl = .85 + .15 * sin(shared.uTime.value * 11) * sin(shared.uTime.value * 7.3), R = this.eye.radius
    this.key.intensity = lerp(2.7, .2, o); this.key.color.setRGB(1, lerp(.88, .55, o), lerp(.73, .25, o)); this.bounce.intensity = lerp(.55, .12, o); this.fill.intensity = lerp(.7, .05, o); this.scene.environmentIntensity = lerp(.62, .13, o)
    this.fire[0].position.set(-R * 1.6, 1.1, -R * 1.1); this.fire[1].position.set(R * 1.7, 1, .4); this.fire[0].intensity = o * 20 * fl; this.fire[1].intensity = o * 20 * fl
    this.fire[0].visible = this.fire[1].visible = true
    this.steamU.uK.value = this.steam; this.steamMesh.visible = this.steam > .01; if (this.steam > .01) go = true
    this.onoven?.(o)
    return go || o > .01
  }
  draw() { this.renderer.render(this.scene, this.camera) }

  loop(now) {
    requestAnimationFrame(this.loop); if (this.paused) return
    const dt = min(.05, (now - this.last) / 1000 || .016); const real = now - this.last; this.last = now
    try { if (this.step(dt)) this.dirty = 2 } catch (e) { console.error(e) }
    if (this.dirty > 0) {
      this.dirty--; this.draw()
      // keep it smooth on slower machines: fewer pixels when frames take too long, more again when there is time
      this.slow = this.slow * .95 + (real > 24 && real < 200 ? 1 : 0) * .05
      if (this.slow > .55 && this.sharp > .8) { this.sharp = max(.8, this.sharp * .85); this.slow = 0; this.resize() }
    }
  }
}
