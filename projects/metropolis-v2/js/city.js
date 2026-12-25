// The real city: Google's 3D model of Tirana, streamed while you look, and the light on it.
// The model is a photograph of one afternoon. The shader below turns it into any hour of the day: it finds out which way every
// surface looks, gives it the sun of that hour, and at night lights the windows, using OpenStreetMap outlines to know what is a house.
;(function () {
  'use strict'
  const MT = (window.MT ||= {}), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
  const LAT = 41.32748, LON = 19.81878, H0 = 150, KX = 1.0014657, KZ = 0.99955
  // City data counts metres east and south. Here: metres east, north and up
  const toLocal = (x, z) => [x * KX, -z * KZ], toCity = (e, n) => [e / KX, -n / KZ]
  Object.assign(MT, { clamp, mix, step, toLocal, toCity, H0 })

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
  material.diffuse=o;
}`

  class City {
    async open(box, { token, key }, small) {
      const C = Cesium
      this.small = small
      if (token) C.Ion.defaultAccessToken = token
      if (key) C.GoogleMaps.defaultApiKey = key
      this.viewer = new C.Viewer(box, { animation: false, timeline: false, sceneModePicker: false, baseLayerPicker: false, geocoder: false, homeButton: false, navigationHelpButton: false, fullscreenButton: false, infoBox: false, selectionIndicator: false, globe: false, baseLayer: false, shadows: false, msaaSamples: small ? 1 : 2, contextOptions: { webgl: { powerPreference: 'high-performance' } }, creditContainer: document.getElementById('logos'), creditViewport: document.body, scene3DOnly: true, requestRenderMode: false, showRenderLoopErrors: false })
      const { scene } = this.viewer
      this.scene = scene
      scene.screenSpaceCameraController.enableInputs = false
      scene.highDynamicRange = false
      scene.skyAtmosphere.show = true
      scene.atmosphere.dynamicLighting = C.DynamicAtmosphereLightingType.SUNLIGHT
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
        uniforms: { u_toCity: { type: C.UniformType.MAT4, value: C.Matrix4.clone(C.Matrix4.IDENTITY) }, u_sun: V3(0, 0, 1), u_sunColor: V3(1, 1, 1), u_shade: V3(1, 1, 1), u_haze: V3(0.75, 0.84, 0.93), u_low: F(0), u_night: F(0), u_late: F(0), u_air: F(0.00005), u_map: { type: C.UniformType.SAMPLER_2D, value: new C.TextureUniform(MT.nightMap || { url: window.METRO_NIGHT || 'data/night-map.webp', minificationFilter: C.TextureMinificationFilter.LINEAR, magnificationFilter: C.TextureMagnificationFilter.LINEAR }) } },
        fragmentShaderText: FRAGMENT,
      })
      const m = new C.Matrix4()
      scene.preRender.addEventListener(() => this.paint.setUniform('u_toCity', C.Matrix4.multiply(this.toCity, scene.camera.inverseViewMatrix, m)))
      this.sunLight = new C.DirectionalLight({ direction: new C.Cartesian3(0, 0, -1), intensity: 2 })
      scene.light = this.sunLight
      // One shadow picture instead of four: half the work, and it fits the part of the city in view
      if (!small) {
        const s = new C.ShadowMap({ context: scene.context, lightCamera: scene._shadowMapCamera, enabled: false, numberOfCascades: 1, size: 4096, softShadows: true, maximumDistance: 1700, darkness: 0.5 })
        Object.assign(s._primitiveBias, { depthBias: 0.0012, normalOffsetScale: 1.2, normalShadingSmooth: 0.12, polygonOffsetFactor: 6, polygonOffsetUnits: 14 })
        s.debugCreateRenderStates?.()
        scene.shadowMap = s
      }
      C.RequestScheduler.maximumRequests = 80
      C.RequestScheduler.requestsByServer['tile.googleapis.com:443'] = 40
      // Where the camera goes next is fetched before it arrives
      scene.camera.canPreloadFlight = () => !!this.ahead
      this.tiles = MT.stub ? MT.stub(scene, this) : await C.createGooglePhotorealistic3DTileset({ onlyUsingWithGoogleGeocoder: true }, { maximumScreenSpaceError: this.detail(), skipLevelOfDetail: true, immediatelyLoadDesiredLevelOfDetail: true, dynamicScreenSpaceError: true, dynamicScreenSpaceErrorDensity: 4.5e-4, dynamicScreenSpaceErrorFactor: 40, foveatedTimeDelay: 0.1, cacheBytes: (small ? 350 : 1200) * 1048576, maximumCacheOverflowBytes: (small ? 200 : 700) * 1048576, showCreditsOnScreen: true, customShader: this.paint })
      scene.primitives.add(this.tiles)
      this.minutes = -1
    }
    // A view the camera will need soon: { e, n, u, h, p, d }
    prepare(v) {
      this.next = v
      this.ahead = !!v
      if (!v) return
      const C = Cesium, cam = this.scene.preloadFlightCamera, r = Math.PI / 180, a = v.h * r, p = v.p * r, f = [Math.sin(a) * Math.cos(p), Math.cos(a) * Math.cos(p), Math.sin(p)]
      cam.frustum = this.scene.camera.frustum.clone()
      cam.setView({ destination: this.earth(v.e - f[0] * v.d, v.n - f[1] * v.d, v.u - f[2] * v.d), orientation: { heading: a, pitch: p, roll: 0 } })
      this.scene.preloadFlightCullingVolume = cam.frustum.computeCullingVolume(cam.positionWC, cam.directionWC, cam.upWC)
    }
    // The whole city in medium quality, fetched once and kept: first the land around it, then Tirana. Whatever is still on its way
    // later has this below it, so there are never holes or melted ground
    under = [[16000, 0.05], [4500, 0.4]]
    tend() {
      if (this.next || !this.under.length || MT.stub) return
      const C = Cesium, [half, sharp] = this.under[0], high = 5000, cam = this.scene.preloadFlightCamera, st = this.tiles.statistics
      const whole = new C.PerspectiveFrustum({ fov: 2 * Math.atan(half / high), aspectRatio: 1, near: 4, far: 1e6 }), close = whole.clone()
      cam.frustum = whole
      cam.setView({ destination: this.earth(0, 0, high), orientation: { heading: 0, pitch: -1.569, roll: 0 } })
      this.scene.preloadFlightCullingVolume = whole.computeCullingVolume(cam.positionWC, cam.directionWC, cam.upWC)
      close.fov = 2 * Math.atan(this.scene.drawingBufferHeight / (2 * high * sharp * (this.small ? 0.5 : 1)))
      cam.frustum = close
      if (!this.ahead) { this.ahead = true; this.quiet = 0; return }
      this.quiet = st.numberOfPendingRequests + st.numberOfTilesProcessing ? 0 : this.quiet + 1
      if (this.quiet > 4) { this.under.shift(); this.quiet = 0; this.ahead = false }
    }
    // How heavy the picture may be. app.js raises "ease" on a slower computer: fewer dots, then larger pieces, at last no shadows
    ease = 0
    fit() {
      const dots = innerWidth * innerHeight * devicePixelRatio ** 2, most = [2.3e6, 1.7e6, 1.4e6, 1.15e6, 1e6, 1e6][this.ease]
      this.viewer.resolutionScale = clamp(Math.sqrt(most / dots), 0.4, 1)
      if (this.tiles?.maximumScreenSpaceError) this.tiles.maximumScreenSpaceError = this.detail()
    }
    detail() { return (this.small ? 18 : clamp(innerHeight * devicePixelRatio * this.viewer.resolutionScale / 85, 11, 15)) * [1, 1, 1.3, 1.6, 1.9, 1.9][this.ease] }
    // The nearer the camera, the smaller and sharper the shaded area
    reach(d) { const v = clamp(d * 2.7, 800, 4200), s = this.scene.shadowMap; if (Math.abs(s.maximumDistance - v) > v * 0.12) s.maximumDistance = v }
    earth(e, n, u) { return Cesium.Matrix4.multiplyByPoint(this.toEarth, new Cesium.Cartesian3(e, n, u), new Cesium.Cartesian3()) }
    // How high the model is here, in metres above our zero. Only what is loaded right now can answer
    height(e, n) {
      const c = Cesium.Cartographic.fromCartesian(this.earth(e, n, 0)), h = this.tiles.getHeight(c, this.scene)
      return h === undefined ? undefined : h - H0 - (e * e + n * n) / 12742000
    }
    // Where the sun really stands over Tirana: height and direction in degrees
    today() { const now = new Date(); return (now - new Date(now.getFullYear(), 0, 0)) / 864e5 }
    sunAt(minutes, on = this.day) {
      const day = on ?? this.today(), zone = on === undefined ? MT.zone : on > 86 && on < 299 ? 2 : 1, r = Math.PI / 180, b = (2 * Math.PI * (day - 81)) / 364
      const eq = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b), dec = -23.44 * Math.cos((2 * Math.PI * (day + 10)) / 365) * r, t = (((minutes - zone * 60 + eq + LON * 4) / 4 - 180) * r), la = LAT * r
      const up = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(t)), az = Math.atan2(Math.sin(t), Math.cos(t) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) + Math.PI
      return { up: up / r, az: az / r }
    }
    setTime(minutes) {
      minutes = ((minutes % 1440) + 1440) % 1440
      this.minutes = minutes
      const C = Cesium, { up, az } = this.sunAt(minutes), u = this.paint, r = Math.PI / 180, night = step(2.5, -8, up), low = step(20, 3, up), dusk = step(5, -2, up) * (1 - step(-4, -12, up))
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
      u.setUniform('u_air', mix(0.00005, 0.000085, Math.max(low, night)))
      this.haze = haze
      this.night = night
      this.low = low
      this.sun = up
      this.sunVector = S
      this.sunLight.direction = C.Cartesian3.negate(C.Matrix4.multiplyByPointAsVector(this.toEarth, S, new C.Cartesian3()), new C.Cartesian3())
      const shade = this.scene.shadowMap, on = !this.small && !this.plain && this.ease < 5 && up > -0.5
      shade.enabled = on
      this.tiles.shadows = on ? C.ShadowMode.ENABLED : C.ShadowMode.DISABLED
      shade.darkness = mix(1, mix(0.78, 0.5, low), clamp((up + 0.5) / 3, 0, 1))
      const d = new Date()
      d.setUTCHours(0, 0, 0, 0)
      const zone = this.day === undefined ? MT.zone : this.day > 86 && this.day < 299 ? 2 : 1
      if (this.day !== undefined) d.setUTCMonth(0, Math.round(this.day))
      this.viewer.clock.currentTime = C.JulianDate.fromDate(new Date(+d + (minutes - zone * 60) * 60000))
      this.scene.skyBox.show = false
      this.scene.backgroundColor = new C.Color(...haze.map((v) => v * 0.8), 1)
      const bloom = this.scene.postProcessStages.bloom
      if (!this.small) { bloom.enabled = night > 0.3; if (bloom.enabled) Object.assign(bloom.uniforms, { contrast: 119, brightness: -0.32, delta: 1.1, sigma: 2.6, stepSize: 1.2, glowOnly: false }) }
    }
  }
  MT.City = City
})()
