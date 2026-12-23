// Photos of Tirana from above, straight from the public viewing service of the State Authority for Geospatial Information
// (ASIG). They are loaded while you look and never stored in the project. The pieces are put together on the graphics card
// into two pictures: one for the whole city and a sharp one for the part you see. Ground and roofs both read from them
;(function (M, T) {
  'use strict'
  const URL = 'https://geoportal.asig.gov.al/service/wmts?service=WMTS&request=GetTile&version=1.0.0&style=&tilematrixset=EPSG:4326&format=image/jpeg'
  const YEARS = {
    2018: 'ortofoto_2018:Ortofoto_2018',
    2015: 'orthophoto_2015:OrthoImagery_8cm',
    2007: 'orthophoto_2007:OrthoImagery',
    1999: 'Orthophoto:Ortofoto_1999',
    1994: 'Orthophoto:ortofoto_94',
    1976: 'Orthophoto:Orthofoto_1976_1980',
  }
  const FINEST = { 2018: 20, 2015: 20, 2007: 18, 1999: 17, 1994: 17, 1976: 16 }
  class Photo {
    constructor(view, onState) {
      this.view = view
      this.onState = onState
      this.year = '2018'
      this.on = false
      this.tiles = new Map()
      this.queue = []
      this.busy = this.good = this.bad = 0
      const max = view.renderer.capabilities.maxTextureSize,
        phone = Math.min(innerWidth, innerHeight) < 600
      const target = (w, h) => {
        const t = new T.WebGLRenderTarget(w, h, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter })
        t.texture.anisotropy = 8
        return t
      }
      const B = view.data.bounds,
        wide = Math.min(max, phone ? 2048 : 4096)
      this.far = target(wide, Math.round((wide * B[1]) / B[0]))
      this.near = target(...(phone ? [1536, 1536] : [3072, 3072]))
      this.farBox = [-B[0], -B[1], B[0], B[1]]
      this.nearBox = null
      this.scene = new T.Scene()
      this.camera = new T.Camera()
      this.quad = new T.Mesh(
        new T.PlaneGeometry(1, 1).translate(0.5, 0.5, 0),
        new T.ShaderMaterial({
          depthTest: false,
          depthWrite: false,
          side: T.DoubleSide,
          uniforms: { map: { value: null }, at: { value: new T.Vector4() }, part: { value: new T.Vector4(0, 0, 1, 1) } },
          vertexShader: 'varying vec2 p; uniform vec4 at,part; void main(){ p=mix(part.xy,part.zw,position.xy); gl_Position=vec4(mix(at.xy,at.zw,position.xy)*2.-1.,0.,1.); }',
          fragmentShader: 'varying vec2 p; uniform sampler2D map; void main(){ gl_FragColor=vec4(texture2D(map,p).rgb,1.); }',
        }),
      )
      this.quad.frustumCulled = false
      this.scene.add(this.quad)
    }
    start(year = this.year) {
      this.year = String(year)
      this.on = true
      this.nearBox = null
      this.queue = []
      this.bad = this.good = 0
      this.dirtyFar = true
      M.floor.satFar.value = this.far.texture
      M.floor.satNear.value = this.near.texture
      M.floor.satFarBox.value.set(...this.farBox)
      M.floor.satNearBox.value.set(0, 0, -1, -1)
      this.want(this.farBox, 12)
      this.want(this.farBox, 14)
    }
    stop() {
      this.on = false
      this.queue = []
    }
    // The pieces of the photo that cover an area. One piece is a rectangle in our metres too
    cover(box, z) {
      const { origin, scale } = this.view.data,
        d = 180 / 2 ** z,
        out = []
      const c0 = Math.floor((origin[1] + box[0] / scale[0] + 180) / d),
        c1 = Math.floor((origin[1] + box[2] / scale[0] + 180) / d),
        r0 = Math.floor((90 - (origin[0] - box[1] / scale[1])) / d),
        r1 = Math.floor((90 - (origin[0] - box[3] / scale[1])) / d)
      for (let r = r0; r <= r1; r++)
        for (let c = c0; c <= c1; c++)
          out.push({
            key: this.year + '/' + z + '/' + r + '/' + c,
            z,
            r,
            c,
            box: [(c * d - 180 - origin[1]) * scale[0], (origin[0] - (90 - r * d)) * scale[1], ((c + 1) * d - 180 - origin[1]) * scale[0], (origin[0] - (90 - (r + 1) * d)) * scale[1]],
          })
      return out
    }
    want(box, z) {
      const mx = (box[0] + box[2]) / 2,
        mz = (box[1] + box[3]) / 2
      const list = this.cover(box, z).filter((t) => !this.tiles.has(t.key))
      list.sort((a, b) => Math.hypot(a.box[0] - mx, a.box[1] - mz) - Math.hypot(b.box[0] - mx, b.box[1] - mz))
      this.queue.push(...list)
      this.pump()
    }
    pump() {
      while (this.on && this.busy < 10 && this.queue.length) {
        const t = this.queue.shift()
        if (this.tiles.has(t.key)) continue
        this.tiles.set(t.key, t)
        this.busy++
        const url = URL + '&layer=' + YEARS[this.year] + '&tilematrix=EPSG:4326:' + t.z + '&tilerow=' + t.r + '&tilecol=' + t.c
        fetch(url, { referrerPolicy: 'no-referrer' })
          .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
          .then((b) => createImageBitmap(b))
          .then((image) => {
            t.map = new T.Texture(image)
            t.map.flipY = false
            t.map.generateMipmaps = false
            t.map.minFilter = t.map.magFilter = T.LinearFilter
            t.map.needsUpdate = true
            this.good++
            if (t.z <= 14) this.dirtyFar = true
            this.dirty = true
            this.view.dirty = true
            if (this.good === 1) this.onState('ok')
          })
          .catch(() => {
            this.bad++
            // Try a missing piece once more later
            if (!t.again) setTimeout(() => ((t.again = true), this.tiles.delete(t.key), this.on && t.key.startsWith(this.year + '/') && this.good && (this.queue.push(t), this.pump())), 2500)
            // Not one piece arrives: this window does not allow it, or there is no connection
            if (!this.good && this.bad === 6) {
              this.queue = []
              this.onState('blocked')
            }
          })
          .finally(() => {
            this.busy--
            this.pump()
          })
      }
    }
    draw(target, box, zooms, under) {
      const { renderer } = this.view,
        u = this.quad.material.uniforms,
        w = box[2] - box[0],
        h = box[3] - box[1],
        auto = renderer.autoClear
      renderer.setRenderTarget(target)
      renderer.autoClear = false
      renderer.setClearColor('#5b625c', 1)
      renderer.clear()
      const mips = target.texture.generateMipmaps
      target.texture.generateMipmaps = false
      if (under) {
        const f = this.farBox
        u.map.value = this.far.texture
        u.at.value.set(0, 0, 1, 1)
        u.part.value.set((box[0] - f[0]) / (f[2] - f[0]), (box[1] - f[1]) / (f[3] - f[1]), (box[2] - f[0]) / (f[2] - f[0]), (box[3] - f[1]) / (f[3] - f[1]))
        renderer.render(this.scene, this.camera)
      }
      u.part.value.set(0, 0, 1, 1)
      const list = zooms.flatMap((z) => this.cover(box, z).map((t) => this.tiles.get(t.key)).filter((t) => t?.map))
      list.forEach((t, i) => {
        t.used = performance.now()
        u.map.value = t.map
        u.at.value.set((t.box[0] - box[0]) / w, (t.box[1] - box[1]) / h, (t.box[2] - box[0]) / w, (t.box[3] - box[1]) / h)
        if (i === list.length - 1) target.texture.generateMipmaps = mips // once, at the end
        renderer.render(this.scene, this.camera)
      })
      target.texture.generateMipmaps = mips
      renderer.setRenderTarget(null)
      renderer.autoClear = auto
    }
    // Follow the view. size: how many metres must be sharp, texel: how many metres one point of the screen shows
    update(x, z, size, texel) {
      if (!this.on) return
      const now = performance.now()
      if (this.dirtyFar && now - (this.farAt || 0) > 250) {
        this.farAt = now
        this.dirtyFar = false
        this.draw(this.far, this.farBox, [12, 14])
        this.dirty = true
        this.view.dirty = true
      }
      const n = this.nearBox
      const grown = Math.max(120, Math.min(5200, size * 1.35))
      if (!n || x - size / 2 < n[0] || x + size / 2 > n[2] || z - size / 2 < n[1] || z + size / 2 > n[3] || grown < (n[2] - n[0]) * 0.62) {
        this.nearBox = [x - grown / 2, z - grown / 2, x + grown / 2, z + grown / 2]
        const best = Math.max(texel, grown / this.near.width)
        // One piece is 256 points high and 111110 m * 180 / 2^zoom
        this.zoom = Math.max(14, Math.min(FINEST[this.year], Math.round(Math.log2((111110 * 180) / 256 / best))))
        this.queue = this.queue.filter((t) => t.z <= 14)
        if (this.zoom > 15) this.want(this.nearBox, this.zoom - 2)
        if (this.zoom > 14) this.want(this.nearBox, this.zoom)
        this.dirty = true
      }
      if (this.dirty && now - (this.nearAt || 0) > (this.busy ? 160 : 0)) {
        this.nearAt = now
        this.dirty = false
        this.draw(this.near, this.nearBox, [this.zoom - 2, this.zoom].filter((z) => z >= 13), true)
        M.floor.satNearBox.value.set(...this.nearBox)
        this.view.dirty = true
      } else if (this.dirty) this.view.dirty = true
      if (this.tiles.size > 700) {
        const old = [...this.tiles.values()].filter((t) => t.map && t.z > 14).sort((a, b) => (a.used || 0) - (b.used || 0))
        for (const t of old.slice(0, 250)) {
          t.map.image.close?.()
          t.map.dispose()
          this.tiles.delete(t.key)
        }
      }
    }
  }
  Photo.YEARS = Object.keys(YEARS).sort()
  Object.assign(M, { Photo })
})(globalThis.Metropolis, THREE)
