// The real city: Google's 3D model of Tirana, streamed while you look, and the light on it.
// The model is a photograph of one afternoon. It has its own shadows, so none are added. The shader below turns it into any hour of the day: it finds out which way every
// surface looks, gives it the sun of that hour, and at night lights the windows, using OpenStreetMap outlines to know what is a house.
// It loads only when the visitor asks for it, and it never replaces the cartoon city
;(function () {
  'use strict'
  const MT = window.MT, { clamp, mix, step } = MT, LAT = MT.LAT, LON = MT.LON, H0 = 150, KX = MT.KX, KZ = MT.KZ

  const FRAGMENT = `
float hash(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material){
  vec3 view=fsInput.attributes.positionEC, p=(u_toCity*vec4(view,1.)).xyz, eye=(u_toCity*vec4(0.,0.,0.,1.)).xyz;
  vec3 n=normalize(cross(dFdx(p),dFdy(p))); if(dot(n,eye-p)<0.)n=-n;
  vec3 c=material.diffuse; float far=length(view), grey=dot(c,vec3(.3,.59,.11));
  float wall=smoothstep(.5,.85,1.-abs(n.z)), sun=max(dot(n,u_sun),0.);
  // Day. The photo already has its own light, so by noon almost nothing changes
  vec3 lit=u_sunColor*smoothstep(0.,.8,sun), day=c*mix(vec3(1.),u_shade+lit,u_low);
  day=mix(vec3(dot(day,vec3(.3,.59,.11))),day,1.06);
  // Night
  vec2 m=vec2(p.x*${(1 / KX).toFixed(7)}/12500.+.5, p.y*${(1 / KZ).toFixed(7)}/10700.+.5); vec3 map=vec3(0.); if(m.x>0.&&m.x<1.&&m.y>0.&&m.y<1.)map=texture(u_map,m).rgb; else map=vec3(.25,.0,.0);
  vec3 cell=floor(p/vec3(3.3,3.3,3.05)); float r=hash(cell+9.), q=hash(cell.yzx+3.), floorOn=hash(floor(vec3(p.xy/26.,p.z/3.05))+5.);
  float glass=1.-smoothstep(.12,.40,grey), house=map.r;
  vec2 px=vec2(3.6/12500.,3.6/10700.); house=max(house,max(max(texture(u_map,m+vec2(px.x,0.)).r,texture(u_map,m-vec2(px.x,0.)).r),max(texture(u_map,m+vec2(0.,px.y)).r,texture(u_map,m-vec2(0.,px.y)).r)));
  // Towers newer than the outlines: anything this high in the centre is a house
  house=max(smoothstep(.3,.6,house),smoothstep(32.,42.,p.z)*step(-900.,p.y)*step(length(p.xy),2600.));
  float side=abs(n.x)>abs(n.y)?p.y:p.x; vec2 w=vec2(fract(side/3.3),fract(p.z/3.05)), aa=min(vec2(.45),vec2(fwidth(side)/3.3,fwidth(p.z)/3.05));
  float frame=smoothstep(.10-aa.x,.10+aa.x,w.x)*(1.-smoothstep(.86-aa.x,.86+aa.x,w.x))*smoothstep(.24-aa.y,.24+aa.y,w.y)*(1.-smoothstep(.84-aa.y,.84+aa.y,w.y));
  glass=max(glass,.55*smoothstep(.35,.6,frame))*mix(.25,1.,frame);
  float on=step(.47+.30*u_late,r*.75+floorOn*.25)*wall*house*glass;
  vec3 warm=mix(vec3(1.,.50,.16),vec3(1.,.80,.52),q); if(q>.93)warm=vec3(.62,.80,1.);
  float up=.62+.38*n.z;
  vec3 night=c*vec3(.038,.056,.118)*up;
  night+=(c*vec3(1.75,.98,.42)+vec3(.085,.042,.012))*map.g*(.45+.55*up)+c*vec3(1.1,.80,.52)*map.b;
  night+=warm*on*(.42+.75*q);
  vec3 o=mix(day,night,u_night);
  float air=1.-exp(-pow(far*u_air,1.4)); o=mix(o,u_haze,min(air,.94));
  // Google's sharp pictures end behind the last quarters. Valley mist lies there, and the mountains look out of it
  vec2 beyond=vec2(max(abs(p.x-500.)-4000.,0.),max(p.y-2600.,0.)+max(-p.y-4100.,0.)); o=mix(o,u_haze*mix(1.,.97,u_night),smoothstep(0.,1700.,length(beyond))*(1.-smoothstep(180.,520.,p.z))*.92);
  material.diffuse=o;
}`

  class Real {
    async open(box, { token, key }, small) {
      const C = Cesium
      this.small = small
      this.box = document.getElementById(box)
      if (token) C.Ion.defaultAccessToken = token
      if (key) C.GoogleMaps.defaultApiKey = key
      this.viewer = new C.Viewer(box, { animation: false, timeline: false, sceneModePicker: false, baseLayerPicker: false, geocoder: false, homeButton: false, navigationHelpButton: false, fullscreenButton: false, infoBox: false, selectionIndicator: false, globe: false, baseLayer: false, shadows: false, msaaSamples: small ? 1 : 2, orderIndependentTranslucency: false, useDefaultRenderLoop: false, contextOptions: { webgl: { alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' } }, creditContainer: document.getElementById('logos'), creditViewport: document.body, scene3DOnly: true, requestRenderMode: false, showRenderLoopErrors: false })
      const { scene } = this.viewer
      this.scene = scene
      scene.screenSpaceCameraController.enableInputs = false
      scene.highDynamicRange = false
      scene.skyAtmosphere.show = false
      if (scene.sun) scene.sun.show = false
      if (scene.moon) scene.moon.show = false
      if (scene.skyBox) scene.skyBox.show = false
      scene.backgroundColor = new C.Color(0, 0, 0, 0)
      scene.postProcessStages.fxaa.enabled = small
      scene.camera.frustum.fov = C.Math.toRadians(small ? 52 : 46)
      scene.camera.frustum.near = 4
      this.viewer.clock.shouldAnimate = false
      this.fit()
      addEventListener('resize', () => this.fit())
      this.viewer.useBrowserRecommendedResolution = false
      const o = C.Cartesian3.fromDegrees(LON, LAT, H0)
      this.toEarth = C.Transforms.eastNorthUpToFixedFrame(o)
      this.toCity = C.Matrix4.inverse(this.toEarth, new C.Matrix4())
      const V3 = (x, y, z) => ({ type: C.UniformType.VEC3, value: new C.Cartesian3(x, y, z) }), F = (v) => ({ type: C.UniformType.FLOAT, value: v })
      this.paint = new C.CustomShader({
        lightingModel: C.LightingModel.UNLIT,
        uniforms: { u_toCity: { type: C.UniformType.MAT4, value: C.Matrix4.clone(C.Matrix4.IDENTITY) }, u_sun: V3(0, 0, 1), u_sunColor: V3(1, 1, 1), u_shade: V3(1, 1, 1), u_haze: V3(0.75, 0.84, 0.93), u_low: F(0), u_night: F(0), u_late: F(0), u_air: F(0.00005), u_map: { type: C.UniformType.SAMPLER_2D, value: new C.TextureUniform(MT.nightMap || { url: window.METRO_NIGHT || MT.nightUrl || 'data/night-map.webp', minificationFilter: C.TextureMinificationFilter.LINEAR, magnificationFilter: C.TextureMagnificationFilter.LINEAR }) } },
        fragmentShaderText: FRAGMENT,
      })
      const m = new C.Matrix4()
      scene.preRender.addEventListener(() => this.paint.setUniform('u_toCity', C.Matrix4.multiply(this.toCity, scene.camera.inverseViewMatrix, m)))
      this.sunLight = new C.DirectionalLight({ direction: new C.Cartesian3(0, 0, -1), intensity: 2 })
      scene.light = this.sunLight
      C.RequestScheduler.maximumRequests = small ? 28 : 60
      C.RequestScheduler.requestsByServer['tile.googleapis.com:443'] = small ? 14 : 28
      await this.stream()
      this.minutes = -1
    }
    // Google's model. The coarse pieces come first and stay until all the finer pieces of a place are there, so there are no holes and
    // no half-finished corners. The whole picture counts, not only its centre; only
    // the far distance of a low view may stay coarser. Only what the camera needs now is asked for, and
    // requests that fell out of view are dropped by Cesium. Nothing is fetched in advance or stored by us
    async stream() {
      const C = Cesium, { scene, small } = this, MB = 1048576
      const tiles = await (MT.stub ? MT.stub(scene, this) : C.createGooglePhotorealistic3DTileset({ onlyUsingWithGoogleGeocoder: true }, { maximumScreenSpaceError: this.detail(), skipLevelOfDetail: false, loadSiblings: false, dynamicScreenSpaceError: true, dynamicScreenSpaceErrorDensity: 1e-3, dynamicScreenSpaceErrorFactor: 24, dynamicScreenSpaceErrorHeightFalloff: 0.25, foveatedScreenSpaceError: false, foveatedTimeDelay: 0, progressiveResolutionHeightFraction: 0.35, cullRequestsWhileMoving: true, cullRequestsWhileMovingMultiplier: 30, cacheBytes: (small ? 340 : 1200) * MB, maximumCacheOverflowBytes: (small ? 220 : 700) * MB, showCreditsOnScreen: true, customShader: this.paint }))
      this.waiting = 0; this.failed = 0; this.tiles = tiles
      tiles.loadProgress?.addEventListener((a, b) => (this.waiting = a + b))
      tiles.tileFailed?.addEventListener((e) => { this.failed++; this.lastFail = String(e?.message || '') })
      this.unlock(tiles)
      scene.primitives.add(tiles)
    }
    // Two gaps in how Cesium walks through Google's model, found on the real tiles of Tirana. A tile that is empty but has finer tiles
    // below it stops all its neighbours from getting sharp: such a tile is always walked through. And a very coarse tile whose finer
    // tiles all lie outside the picture is drawn as a blurred plate: it is left out
    unlock(tiles) {
      if (!tiles.tileLoad || !tiles.tileVisible) return
      const open = (root) => { const all = [root]; while (all.length) { const q = all.pop(); for (const k of q.children) all.push(k); if (q.hasEmptyContent && q.children.length && q.parent) q.geometricError = Math.max(q.geometricError, 1e6) } }
      if (tiles.root) open(tiles.root)
      tiles.tileLoad.addEventListener((q) => { if (!q.hasRenderableContent) open(q) })
      tiles.tileVisible.addEventListener((q) => { const m = q.content?._model; if (!m) return; const plate = q._screenSpaceError > tiles.maximumScreenSpaceError * 3 && q.children.length > 0 && q.children.every((k) => !k._visible && (k.contentReady || k.hasEmptyContent)); if (m.show === plate) m.show = !plate })
    }
    // Start the stream again after the connection was lost
    async again() { const old = this.tiles; await this.stream(); this.scene.primitives.remove(old); if (this.minutes >= 0) this.setTime(this.minutes) }
    // The same camera as the cartoon city. ground: how high the real land is under the view
    look(eye, h, p, roll, fov) {
      const C = Cesium, r = Math.PI / 180, cam = this.scene.camera
      cam.frustum.fov = fov * r
      this.at = eye
      cam.setView({ destination: this.earth(...this.at), orientation: { heading: h * r, pitch: p * r, roll: roll * r } })
      // The sky is a plain colour behind the city, so no planet edge can ever show through
      const key = Math.round(p * 4) + ',' + Math.round(roll * 2) + ',' + Math.round(this.minutes)
      if (key !== this.skyDrawn) { this.skyDrawn = key; const k = innerHeight / 2 / Math.tan(fov * r / 2) * Math.max(innerWidth, innerHeight) / innerHeight, y = innerHeight / 2 - Math.tan(-p * r) * k, rgb = (c) => 'rgb(' + c.map((v) => Math.round(clamp(v, 0, 1) * 255)).join(',') + ')'; this.box.style.background = 'linear-gradient(' + (180 + roll).toFixed(1) + 'deg,' + rgb(this.skyTop) + ' ' + Math.round(y - 520) + 'px,' + rgb(this.haze) + ' ' + Math.round(y) + 'px)' }
    }
    // The camera takes the height of the land from our own map. The only thing to learn from Google's model is the difference between
    // the two at the square, a wide open place without roofs. It is measured before the visitor sees the picture and then only
    // corrected by a hair, so the ground never moves
    // Measured against Google's model at 34 places on 26 December 2026: it lies 2.4 m lower than our map, most places within 5 m of that
    off = -2.4
    settle(dt, flying) {
      if (!!this.flying !== !!flying) { this.flying = flying; this.fit() }
      this.tick = (this.tick || 0) + 1
      if (this.tick % 20 === 0) { const h = []; for (const [e, n] of [[0, 0], [-25, 12], [22, 18], [-18, -22], [30, -14], [5, 34], [-34, -4]]) { const v = this.height(e, n); if (v !== undefined) h.push(v - MT.land(e, n)) } if (h.length > 3) { h.sort((a, b) => a - b); this.aim = clamp(h[h.length >> 1], -4.4, -0.4); if (!this.known) { this.known = true; this.off = this.aim } } else if (this.tick > 500) this.known = true }
      if (this.aim !== undefined) this.off += clamp(this.aim - this.off, -0.4 * dt, 0.4 * dt)
      return true
    }
    // How heavy the picture may be: 0 is best. app.js goes up a step when the computer is slow and back down when it is not. The model
    // itself loses little: at most a third
    ease = 0; most = 3
    fit() {
      const dots = innerWidth * innerHeight * devicePixelRatio ** 2, most = [2.4e6, 1.8e6, 1.4e6, 1.1e6][this.ease] * (this.small ? 0.62 : 1)
      this.viewer.resolutionScale = clamp(Math.sqrt(most / dots), 0.4, 1)
      if (this.tiles?.maximumScreenSpaceError) this.tiles.maximumScreenSpaceError = this.detail()
    }
    detail() { return (this.small ? 18 : clamp(innerHeight * devicePixelRatio * this.viewer.resolutionScale / 85, 11, 15)) * [1, 1, 1.15, 1.3][this.ease] * (this.flying ? 1.25 : 1) }
    earth(e, n, u) { return Cesium.Matrix4.multiplyByPoint(this.toEarth, new Cesium.Cartesian3(e, n, u), new Cesium.Cartesian3()) }
    // The point of the model under the finger: [east, north, up] or nothing
    pick(x, y) { try { const C = Cesium, p = this.scene.pickPosition(new C.Cartesian2(x, y)); if (!p) return null; const q = C.Matrix4.multiplyByPoint(this.toCity, p, new C.Cartesian3()); return Math.hypot(q.x, q.y) < 40000 ? [q.x, q.y, q.z] : null } catch { return null } }
    // How high the model is here, in metres above our zero. Only what is loaded right now can answer
    height(e, n) {
      const c = Cesium.Cartographic.fromCartesian(this.earth(e, n, 0)), h = this.tiles.getHeight(c, this.scene)
      if (h === undefined) return
      const v = h - H0 - (e * e + n * n) / 12742000
      // While the model is still coarse it can answer with 17 km below the ground. Such an answer is none
      return Math.abs(v - MT.land(e, n)) > 160 ? undefined : v
    }
    setTime(minutes) {
      minutes = ((minutes % 1440) + 1440) % 1440
      this.minutes = minutes
      const C = Cesium, { up, az } = MT.sunAt(minutes, this.day), u = this.paint, r = Math.PI / 180, night = step(2.5, -8, up), low = step(20, 3, up), dusk = step(5, -2, up) * (1 - step(-4, -12, up))
      const e = Math.max(up, 6.5) * r, S = new C.Cartesian3(Math.sin(az * r) * Math.cos(e), Math.cos(az * r) * Math.cos(e), Math.sin(e)), V = (a) => new C.Cartesian3(...a), L = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
      u.setUniform('u_sun', S)
      u.setUniform('u_low', Math.max(low, 0.12))
      u.setUniform('u_night', night)
      u.setUniform('u_late', minutes < 330 || minutes > 1380 ? 1 : minutes > 1290 ? (minutes - 1290) / 90 : 0)
      const glow = clamp((up + 1.5) / 6, 0, 1)
      u.setUniform('u_sunColor', V(L([0.10, 0.06, 0.08], [1.32, 0.72, 0.30], glow)))
      u.setUniform('u_shade', V(L([0.42, 0.42, 0.62], [0.60, 0.61, 0.76], glow)))
      const day = L([0.74, 0.83, 0.92], [0.94, 0.71, 0.52], step(16, 3, up)), eve = L(day, [0.40, 0.33, 0.46], step(3, -4, up)), haze = L(eve, [0.016, 0.023, 0.050], step(-3, -10, up))
      u.setUniform('u_haze', V(haze))
      u.setUniform('u_air', mix(0.000088, 0.00013, Math.max(low, night)))
      this.haze = haze
      this.night = night
      this.low = low
      this.sun = up
      this.sunVector = S
      this.sunLight.direction = C.Cartesian3.negate(C.Matrix4.multiplyByPointAsVector(this.toEarth, S, new C.Cartesian3()), new C.Cartesian3())
      const d = new Date()
      d.setUTCHours(0, 0, 0, 0)
      const zone = this.day === undefined ? MT.zone : this.day > 86 && this.day < 299 ? 2 : 1
      if (this.day !== undefined) d.setUTCMonth(0, Math.round(this.day))
      this.viewer.clock.currentTime = C.JulianDate.fromDate(new Date(+d + (minutes - zone * 60) * 60000))
      this.skyTop = L(L([0.36, 0.62, 0.90], [0.42, 0.58, 0.82], low), [0.012, 0.020, 0.062], night)
      this.skyDrawn = null
      const bloom = this.scene.postProcessStages.bloom
      if (!this.small) { bloom.enabled = night > 0.3; if (bloom.enabled) Object.assign(bloom.uniforms, { contrast: 119, brightness: -0.32, delta: 1.1, sigma: 2.6, stepSize: 1.2, glowOnly: false }) }
    }
  }
  // Cars and buses need the height of the real street below them. A few questions for each picture, and only what is in view
  class Ground {
    constructor(city, D) { this.city = city; this.D = D; this.nodes = new Map(); this.cells = new Map(); this.t = D.nodeXY.length / 2 }
    begin(d) { this.d = d; this.budget = 6; this.until = performance.now() + 2.5 }
    ask(e, n) { if (this.budget <= 0 || performance.now() > this.until) return; this.budget--; const v = this.city.height(e, n), m = this.map(e, n); return v === undefined ? undefined : Math.abs(v - m) > 16 ? m : v }
    map(e, n) { return MT.land(e, n) + this.city.off }
    node(i) { let h = this.nodes.get(i); if (!h || this.d < h.d * 0.45) { const v = this.ask(this.D.nodeXY[i] / 5, this.D.nodeXY[this.t + i] / 5); if (v !== undefined) this.nodes.set(i, (h = { h: v, d: this.d })) } return h?.h }
    way(w, s) { const a = this.node(w.from), b = this.node(w.to); if (a === undefined && b === undefined) return; const p = a ?? b, q = b ?? a, lo = Math.min(p, q), roof = (v) => Math.min(v, lo + 1 + w.len * 0.07); return roof(p) + (roof(q) - roof(p)) * clamp(s / w.len, 0, 1) }
    // The road height from its two ends, corrected by what lies right below: hills yes, trees, roofs and bridges above no
    car(w, s, e, n) { const a = this.way(w, s); if (a === undefined) return; const b = this.cell(e, n); return b === undefined ? a : clamp(b - 0.4, a - 5, a + 1.2) }
    cell(e, n) {
      const at = (i, j) => { const k = i * 100000 + j; let c = this.cells.get(k); if (!c || this.d < c.d * 0.45) { const v = this.ask(i * 12, j * 12); if (v !== undefined) this.cells.set(k, (c = { h: v, d: this.d })) } return c?.h }
      const i = Math.floor(e / 12), j = Math.floor(n / 12), q = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)].filter((v) => v !== undefined); if (q.length) return Math.min(...q) + 0.4 }
  }
  MT.Real = Real; MT.Ground = Ground
})()
