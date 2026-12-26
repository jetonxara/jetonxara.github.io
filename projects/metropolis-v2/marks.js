// Changes shown on the real city: lines on the ground and see-through boxes. They are drawn over Google's model, which stays as it is
;(function () {
  'use strict'
  const MT = window.MT
  class Marks {
    constructor(real, D, plan, land) { Object.assign(this, { real, D, plan, land, parts: {}, sig: {}, visible: true, base: new Map() }) }
    async open() { try { await Cesium.GroundPolylinePrimitive.initializeTerrainHeights(); this.ready = Cesium.GroundPolylinePrimitive.isSupported(this.real.scene) } catch (e) { console.error(e); this.ready = false } this.flat = !this.ready; this.draw() }
    // what: { shut, wide, pick: [street], links: [[a, b]], towers, more, less, full, half, easy: [street] }
    set(what) { this.what = what; this.draw() }
    show(on) { this.visible = on; for (const p of Object.values(this.parts)) if (p) p.show = on; this.real.scene.requestRender?.() }
    swap(name, make, sig) { if (this.sig[name] === sig) return; this.sig[name] = sig; const old = this.parts[name], p = make(); this.parts[name] = p; if (p) { p.show = this.visible; this.real.scene.primitives.add(p) } if (old) this.real.scene.primitives.remove(old) }
    line(points) { const C = Cesium, r = this.real; return points.map(([e, n]) => r.earth(e, n, 0)) }
    ground(list, width, material) {
      const C = Cesium, geometryInstances = []
      for (const p of list) { const q = p.filter((v, i) => !i || Math.hypot(v[0] - p[i - 1][0], v[1] - p[i - 1][1]) > 0.5); if (q.length > 1) geometryInstances.push(new C.GeometryInstance({ geometry: new C.GroundPolylineGeometry({ positions: this.line(q), width }) })) }
      if (!geometryInstances.length) return null
      return new C.GroundPolylinePrimitive({ geometryInstances, appearance: new C.PolylineMaterialAppearance({ material }), classificationType: C.ClassificationType.CESIUM_3D_TILE, asynchronous: false })
    }
    // The same line once more, faint and never hidden, for streets that stand behind houses. It lies at the height of the junctions
    ghost(name, ids, sig, color, pairs) {
      this.swap(name + '2', () => {
        const C = Cesium, G = this.land, D = this.D, at = (n) => { G.begin(0); G.until = Infinity; return G.node(n) ?? G.map(D.nodeXY[n] / 5, D.nodeXY[D.nodeXY.length / 2 + n] / 5) }, list = pairs ? pairs.map(([a, b]) => [[this.plan.spot(a), this.plan.spot(b)], at(a), at(b)]) : (ids || []).slice(0, 160).map((i) => [this.plan.line[i], at(D.linkA[i]), at(D.linkB[i])]), geometryInstances = []
        for (const [p, h0, h1] of list) { if (Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 1) continue; const lo = Math.min(h0, h1), top = (h) => Math.min(h, lo + 6), n = p.length - 1; geometryInstances.push(new C.GeometryInstance({ geometry: new C.PolylineGeometry({ positions: p.map(([e, m], i) => this.real.earth(e, m, top(h0) + ((top(h1) - top(h0)) * i) / n + 1)), width: 9, arcType: C.ArcType.NONE, vertexFormat: C.PolylineMaterialAppearance.VERTEX_FORMAT }) })) }
        if (!geometryInstances.length) return null
        return new C.Primitive({ geometryInstances, appearance: new C.PolylineMaterialAppearance({ translucent: true, material: C.Material.fromType('Color', { color: C.Color.fromCssColorString(color).withAlpha(0.42) }), renderState: { depthTest: { enabled: false }, depthMask: false, blending: C.BlendingState.ALPHA_BLEND } }), asynchronous: false })
      }, sig)
    }
    draw() {
      const w = this.what; if (!w || !this.ready) return this.boxes()
      const C = Cesium, col = (h, a = 1) => C.Color.fromCssColorString(h).withAlpha(a), plain = (h, a) => C.Material.fromType('Color', { color: col(h, a) }), dash = (a, b, l) => C.Material.fromType('PolylineDash', { color: col(a), gapColor: col(b), dashLength: l, dashPattern: 0xff00 }), edge = (a, b, k) => C.Material.fromType('PolylineOutline', { color: col(a), outlineColor: col(b), outlineWidth: k })
      const S = (ids) => (ids || []).map((i) => this.plan.line[i]), key = (a) => (a || []).join()
      const put = (name, list, sig, width, material) => this.swap(name, () => this.ground(list, width, material()), sig)
      put('easy', S(w.easy), key(w.easy), 5, () => plain('#2f9e63', 0.8)); put('half', S(w.half), key(w.half), 6, () => plain('#f0b429', 0.85)); put('full', S(w.full), key(w.full), 7, () => plain('#d7263d', 0.85))
      put('less', S(w.less), key(w.less), 7, () => plain('#0c9a80', 0.85)); put('more', S(w.more), key(w.more), 8, () => plain('#e0323a', 0.85))
      put('pick', S(w.pick), key(w.pick), 12, () => edge('#ffffff', '#1772d6', 3)); put('wide', S(w.wide), key(w.wide), 12, () => dash('#1772d6', '#ffffff', 26)); put('shut', S(w.shut), key(w.shut), 13, () => dash('#d2141c', '#ffffff', 22))
      this.ghost('shut', w.shut, key(w.shut), '#e8232b'); this.ghost('wide', w.wide, key(w.wide), '#3a8df0'); this.ghost('pick', w.pick, key(w.pick), '#ffffff'); this.ghost('links', null, JSON.stringify(w.links || []), '#3a8df0', w.links || [])
      put('links', (w.links || []).map(([a, b]) => [this.plan.spot(a), this.plan.spot(b)]), JSON.stringify(w.links || []), 14, () => edge('#1772d6', '#ffffff', 3))
      this.boxes()
    }
    // How high the land is at the foot of a planned tower: the lowest point around it, so that roofs and trees do not count
    foot(t) { const k = Math.round(t.e / 6) + ',' + Math.round(t.n / 6), old = this.base.get(k); if (old !== undefined) return old; let h; for (let i = 0; i < 6; i++) { const a = i * 1.257, r = i ? t.w * 0.5 + 9 : 0, v = this.real.height(t.e + Math.cos(a) * r, t.n + Math.sin(a) * r); if (v !== undefined && (h === undefined || v < h)) h = v } if (h !== undefined) this.base.set(k, h); return h ?? MT.land(t.e, t.n) + this.real.off }
    boxes() {
      const list = this.what?.towers || [], C = Cesium, foot = list.map((t) => this.foot(t))
      this.swap('towers', () => {
        if (!list.length) return null
        const group = new C.PrimitiveCollection(), fill = [], wire = []
        list.forEach((t, i) => {
          const at = (h) => C.Matrix4.multiply(this.real.toEarth, C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationZ(t.a || 0), new C.Cartesian3(t.e, t.n, foot[i] - 2 + h)), new C.Matrix4()), H = t.h + 2
          fill.push(new C.GeometryInstance({ geometry: C.BoxGeometry.fromDimensions({ dimensions: new C.Cartesian3(t.w, t.d, H), vertexFormat: C.PerInstanceColorAppearance.VERTEX_FORMAT }), modelMatrix: at(H / 2), attributes: { color: C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString('#4f9be8').withAlpha(0.62)) } }))
          const n = Math.max(1, Math.round(H / 9)); for (let j = 0; j < n; j++) wire.push(new C.GeometryInstance({ geometry: C.BoxOutlineGeometry.fromDimensions({ dimensions: new C.Cartesian3(t.w + 0.2, t.d + 0.2, H / n) }), modelMatrix: at(((j + 0.5) * H) / n), attributes: { color: C.ColorGeometryInstanceAttribute.fromColor(C.Color.WHITE.withAlpha(0.9)) } }))
        })
        group.add(new C.Primitive({ geometryInstances: fill, appearance: new C.PerInstanceColorAppearance({ translucent: true, closed: true }), asynchronous: false }))
        group.add(new C.Primitive({ geometryInstances: wire, appearance: new C.PerInstanceColorAppearance({ flat: true, translucent: false }), asynchronous: false }))
        return group
      }, JSON.stringify([list, foot.map((v) => Math.round(v))]))
    }
  }
  MT.Marks = Marks
})()
