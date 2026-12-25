// Bridges, ramps and underpasses as real 3D shapes: a road surface at its true height, walls or pillars under it,
// and a low wall along both sides. The lane markings are drawn by the graphics card, so they stay sharp at every zoom
;(function (M, T) {
  'use strict'
  const ROAD = 0,
    WALL = 1,
    TOP = 2
  function decks(graph) {
    const pos = [],
      at = [], // metres across the road from its middle, metres along it, what it is, brightness
      road = [] // half width, lanes, lanes going back, lane width
    const quad = (p, q, r, s, along, kind, light, info, cross = [0, 0, 0, 0]) => {
      const v = [p, q, r, p, r, s],
        a = [0, 1, 2, 0, 2, 3]
      v.forEach((c, i) => {
        pos.push(c[0], c[1], c[2])
        at.push(cross[a[i]], along[a[i]], kind, light)
        road.push(...info)
      })
    }
    const mix = (p, q, t, y) => [p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t]
    const walls = []
    // One side of a road. What stands there depends on what is around it, so look at every metre:
    //  open     another road joins here, so nothing may stand in the way
    //  bridge   there is a drop: a low wall, and the side of the bridge below it
    //  wall     the side of an underpass, up to the street, with a low wall around the hole
    //  under    the same, but another road passes above: the wall ends below that road
    const look = (p, y) => {
      let kind = Math.abs(y) < 0.9 && y > 0 ? 'open' : y > 0 ? 'bridge' : 'wall',
        top = 0
      for (const o of graph.over(p[0], p[2], -0.3)) {
        const d = o.h - y
        if (Math.abs(d) < 1.9) return 'open|0'
        if (d < 0 && (y > 0 || o.h < -0.3)) {
          if (kind !== 'under') kind = 'bridge'
        } else if (y < 0 && d > 0) {
          top = Math.min(kind === 'under' ? top : 0, o.h - 0.05)
          kind = 'under'
        }
      }
      return kind + '|' + top.toFixed(1)
    }
    // Pieces of a metre or two look like rubble, so they take over what stands before them
    const smooth = (all, least) => {
      for (let i = 0, j; i < all.length; i = j) {
        for (j = i + 1; j < all.length && all[j] === all[i]; j++);
        if (j - i < least && i > 0 && j < all.length && all[i - 1].split('|')[0] === all[j].split('|')[0]) all.fill(all[i - 1], i, j)
      }
      return all
    }
    const count = (l) => Math.max(1, Math.round(l / 0.8))
    function border(line, inner, outer, start, l, light, info, kinds) {
      const n = kinds.length
      for (let i = 0, j; i < n; i = j) {
        for (j = i + 1; j < n && kinds[j] === kinds[i]; j++);
        const [kind, high] = kinds[i].split('|'),
          t0 = i / n,
          t1 = j / n
        if (kind === 'open') continue
        const ya = line[0][1] + (line[1][1] - line[0][1]) * t0,
          yb = line[0][1] + (line[1][1] - line[0][1]) * t1
        const at = (l, a, b) => [mix(l[0], l[1], t0, a), mix(l[0], l[1], t1, b)]
        const u = start + l * t0,
          v = start + l * t1
        const face = (p, q, light, r) => quad(p[0], p[1], q[1], q[0], r || [u, v, v, u], WALL, light, info)
        const cap = (p, q) => quad(p[0], q[0], q[1], p[1], [u, u, v, v], TOP, 1, info)
        const close = (l, k, lo, hi) => {
          // the short ends of a low wall
          for (const e of [0, 1]) quad(at(l, lo[0], lo[1])[e], at(k, lo[0], lo[1])[e], at(k, hi[0], hi[1])[e], at(l, hi[0], hi[1])[e], [0, 0.3, 0.3, 0], WALL, light * 0.9, info)
        }
        if (kind === 'bridge') {
          const thick = (y) => (y > 0 && y < 3 ? 0 : y - 1.1) // ramps are filled with earth, bridges are open below
          cap(at(line, ya + 0.95, yb + 0.95), at(inner, ya + 0.95, yb + 0.95))
          face(at(inner, ya + 0.95, yb + 0.95), at(inner, ya + 0.14, yb + 0.14), light * 0.92)
          face(at(line, ya + 0.95, yb + 0.95), at(line, thick(ya), thick(yb)), light)
          close(line, inner, [ya, yb], [ya + 0.95, yb + 0.95])
          walls.push([...at(line, ya, yb), ya, yb, 0.95])
        } else {
          const top = kind === 'under' ? Number(high) : 0.1
          if (top <= Math.min(ya, yb)) continue
          face(at(line, top, top), at(line, ya, yb), light * 0.8)
          if (kind === 'under' || Math.min(ya, yb) > -0.9) continue
          // the low wall around the hole
          cap(at(line, 0.85, 0.85), at(outer, 0.85, 0.85))
          face(at(line, 0.85, 0.85), at(line, 0.1, 0.1), light * 0.9)
          face(at(outer, 0.85, 0.85), at(outer, 0.06, 0.06), light)
          close(line, outer, [0, 0], [0.85, 0.85])
          walls.push([...at(outer, 0, 0), 0, 0, 0.85])
        }
      }
    }
    for (const r of graph.decks) {
      const step = r.oneway ? 1 : 2,
        half = r.width / 2,
        verge = r.rank < 4 ? 1.1 : 0.5,
        info = [half, r.total, r.oneway ? 0 : r.back, r.laneWidth],
        pts = [r.edges[0].from]
      for (let i = 0; i < r.edges.length; i += step) pts.push(r.edges[i].to)
      // A narrow road that continues a wide one begins at the full width
      const wide = new Map()
      ;[0, 1].forEach((end) => {
        if (!r.widen[end]) return
        const i = end ? pts.length - 1 : 0,
          j = end ? i - 1 : 1,
          a = pts[i],
          b = pts[j],
          l = Math.hypot(b.x - a.x, b.z - a.z)
        wide.set(a, r.widen[end] - half)
        if (l > 18) pts.splice(end ? i : 1, 0, { x: a.x + ((b.x - a.x) * 14) / l, z: a.z + ((b.z - a.z) * 14) / l, y: a.y + ((b.y - a.y) * 14) / l })
      })
      const more = (p) => wide.get(p) || 0
      // The two edges of the road, with corners that fit together
      const side = pts.map((p, i) => {
        const a = pts[i - 1] || p,
          b = pts[i + 1] || p
        let ax = p.x - a.x,
          az = p.z - a.z,
          bx = b.x - p.x,
          bz = b.z - p.z
        const la = Math.hypot(ax, az),
          lb = Math.hypot(bx, bz)
        if (!la) ((ax = bx / lb), (az = bz / lb))
        else ((ax /= la), (az /= la))
        if (!lb) ((bx = ax), (bz = az))
        else ((bx /= lb), (bz /= lb))
        let nx = -(az + bz),
          nz = ax + bx
        const l = Math.hypot(nx, nz) || 1
        nx /= l
        nz /= l
        const grow = 1 / Math.max(0.6, nx * -az + nz * ax)
        return [nx * grow, nz * grow]
      })
      const kinds = {}
      for (const s of [-1, 1]) {
        const all = [],
          w = s * (half + verge)
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = pts[i],
            b = pts[i + 1],
            n = count(Math.hypot(b.x - a.x, b.z - a.z))
          for (let k = 0; k < n; k++) {
            const t = (k + 0.5) / n
            const u = w + s * more(a),
              v = w + s * more(b)
            const p = [a.x + side[i][0] * u, 0, a.z + side[i][1] * u],
              q = [b.x + side[i + 1][0] * v, 0, b.z + side[i + 1][1] * v]
            all.push(look(mix(p, q, t, 0), a.y + (b.y - a.y) * t))
          }
        }
        kinds[s] = smooth(smooth(all, 4), 4)
      }
      let along = 0
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i],
          b = pts[i + 1],
          l = Math.hypot(b.x - a.x, b.z - a.z),
          run = [along, along, along + l, along + l]
        along += l
        const edge = (w, up) => [
          [a.x + side[i][0] * (w + Math.sign(w) * more(a)), a.y + up, a.z + side[i][1] * (w + Math.sign(w) * more(a))],
          [b.x + side[i + 1][0] * (w + Math.sign(w) * more(b)), b.y + up, b.z + side[i + 1][1] * (w + Math.sign(w) * more(b))],
        ]
        const w = half + verge,
          mean = (a.y + b.y) / 2
        const [la, lb] = edge(-w, 0.14),
          [ra, rb] = edge(w, 0.14)
        quad(la, ra, rb, lb, run, ROAD, 1, info, [-w, w, w, -w])
        for (const s of [-1, 1]) {
          const light = 0.72 + 0.2 * Math.sign(s) * ((b.z - a.z) / l) * 0.62 - 0.2 * Math.sign(s) * ((b.x - a.x) / l) * 0.78
          const n = count(l)
          border(edge(s * w, 0), edge(s * (w - 0.3), 0), edge(s * (w + 0.35), 0), along - l, l, light, info, kinds[s].splice(0, n))
        }
        // Pillars, unless a road passes there
        for (let s = 9; mean > 3 && s < l - 3; s += 18) {
          const y = a.y + ((b.y - a.y) * s) / l - 0.9,
            x = a.x + ((b.x - a.x) * s) / l,
            z = a.z + ((b.z - a.z) * s) / l
          if (y < 2 || graph.grades.some((c) => Math.hypot(c.x - x, c.z - z) < c.low.road.width / 2 + 2.5)) continue
          const dx = ((b.x - a.x) / l) * 0.6,
            dz = ((b.z - a.z) / l) * 0.6,
            k = half * 0.6
          const c = [
            [x - dx + dz * k, z - dz - dx * k],
            [x + dx + dz * k, z + dz - dx * k],
            [x + dx - dz * k, z + dz + dx * k],
            [x - dx - dz * k, z - dz + dx * k],
          ]
          c.forEach(([u, v], n) => {
            const [p, q] = c[(n + 1) % 4]
            quad([u, 0, v], [p, 0, q], [p, y, q], [u, y, v], [0, 1, 1, 0], WALL, n % 2 ? 0.62 : 0.5, info)
          })
        }
      }
    }
    // Flat streets that cross a hole get a railing and the side of a bridge, but only over the hole
    const near = new Set()
    for (const e of graph.edges)
      if (e.high) for (let d = 0; d <= e.length; d += 10) near.add(Math.round((e.from.x + e.dx * d) / 40) * 9001 + Math.round((e.from.z + e.dz * d) / 40))
    const close = (x, z) => {
      for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if (near.has((Math.round(x / 40) + i) * 9001 + Math.round(z / 40) + j)) return true
    }
    for (const r of graph.flat) {
      const info = [r.width / 2, r.total, r.oneway ? 0 : r.back, r.laneWidth]
      for (let i = 0; i < r.edges.length; i += r.oneway ? 1 : 2) {
        const e = r.edges[i]
        if (!close(e.from.x, e.from.z) && !close(e.to.x, e.to.z) && !close((e.from.x + e.to.x) / 2, (e.from.z + e.to.z) / 2)) continue
        const w = M.reach(e),
          n = Math.max(1, Math.round(e.length / 0.8))
        for (const s of [-1, 1]) {
          const point = (t, k, y) => [e.from.x + e.dx * e.length * t - e.dz * s * k, y, e.from.z + e.dz * e.length * t + e.dx * s * k]
          const holes = Array.from({ length: n }, (_, k) => {
            const p = point((k + 0.5) / n, w + 0.25, 0),
              all = graph.over(p[0], p[2])
            return String(all.some((o) => o.e.high && o.h < -1.9) && !all.some((o) => o.h > -1.9))
          })
          smooth(holes, 5)
          let from = -1
          for (let k = 0; k <= n; k++) {
            const hole = holes[k] === 'true'
            if (hole && from < 0) from = k
            if (hole || from < 0) continue
            const t0 = from / n,
              t1 = k / n,
              u = t0 * e.length,
              v = t1 * e.length,
              light = 0.72 + 0.2 * s * (e.dz * 0.62 - e.dx * 0.78)
            from = -1
            const box = (k0, k1, y0, y1) => {
              const a = [point(t0, k0, y0), point(t1, k0, y0), point(t1, k0, y1), point(t0, k0, y1)],
                b = [point(t0, k1, y0), point(t1, k1, y0), point(t1, k1, y1), point(t0, k1, y1)]
              quad(a[0], a[1], a[2], a[3], [u, v, v, u], WALL, light * 0.9, info)
              quad(b[0], b[1], b[2], b[3], [u, v, v, u], WALL, light, info)
              quad(a[3], a[2], b[2], b[3], [u, v, v, u], TOP, 1, info)
              quad(a[0], b[0], b[3], a[3], [0, 0.2, 0.2, 0], WALL, light * 0.8, info)
              quad(a[1], b[1], b[2], a[2], [0, 0.2, 0.2, 0], WALL, light * 0.8, info)
            }
            box(w - 0.3, w, 0.06, 0.95)
            quad(point(t0, w, 0.1), point(t1, w, 0.1), point(t1, w, -1), point(t0, w, -1), [u, v, v, u], WALL, light, info)
            quad(point(t0, w, -1), point(t1, w, -1), point(t1, -w, -1), point(t0, -w, -1), [u, v, v, u], WALL, 0.45, info)
            walls.push([point(t0, w, 0), point(t1, w, 0), 0, 0, 0.95])
          }
        }
      }
    }
    graph.walls = walls // for the tests and for driving
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('at', new T.Float32BufferAttribute(at, 4))
    geo.setAttribute('road', new T.Float32BufferAttribute(road, 4))
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { night: { value: 0 }, ...M.air },
      vertexShader: `
  attribute vec4 at; attribute vec4 road;
  varying vec4 a; varying vec4 r; varying float y; varying vec3 at3; varying float far;
  void main(){ a=at; r=road; y=position.y; at3=position; far=-(modelViewMatrix*vec4(position,1.)).z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `
  uniform float night;
  varying vec4 a; varying vec4 r; varying float y; varying vec3 at3; varying float far;
  ${M.airCode}
  float line(float d,float w,float px){ return clamp((w-abs(d))/px+.5,0.,1.); }
  void main(){
   vec3 c;
   if(a.z<.5){
    c=mix(vec3(.388,.412,.451),vec3(.15,.19,.26),night);
    vec3 kerb=mix(vec3(.74,.73,.7),vec3(.3,.36,.44),night), ink=mix(vec3(1.,.985,.94),vec3(.74,.77,.8),night);
    float px=max(fwidth(a.x),.0001), seen=1.-smoothstep(.35,1.1,px);
    float s=a.x+r.y*r.w*.5, lane=floor(s/r.w+.5), d=s-lane*r.w;
    if(lane>.5&&lane<r.y-.5){
     float mid=step(.5,r.z)*(1.-step(.5,abs(lane-r.z)));
     float py=max(.001,fwidth(a.y));
     float dash=mix(mix(clamp((1.5-abs(fract(a.y/8.)*8.-1.5))/py+.5,0.,1.),.375,smoothstep(1.,4.,py)),1.,mid);
     c=mix(c,ink,line(d,.08,px)*dash*seen);
    }
    c=mix(c,ink,line(abs(a.x)-r.x+.27,.08,px)*seen);
    c=mix(c,kerb,step(r.x,abs(a.x)));
    // an underpass is darker by day and has warm lamps by night
    if(y<0.)c=mix(c*mix(1.,.8,clamp(-y/6.,0.,1.)*(1.-night)),vec3(.62,.44,.24),night*clamp(-y/6.,0.,1.)*(.16+.4*exp(-30.*pow(fract(a.y/16.)-.5,2.))));
   }else if(a.z<1.5){
    c=mix(vec3(.79,.78,.755),vec3(.25,.31,.39),night)*a.w;
    float px=fwidth(a.y); c*=1.-.14*line(fract(a.y/6.)*6.-.1,.05,max(px,.0001))*(1.-smoothstep(.3,1.5,px));
    if(y<0.)c=mix(c*mix(1.,.62,clamp(-y/6.,0.,1.)*(1.-night)),vec3(.95,.7,.38),night*(.2+.55*exp(-30.*pow(fract(a.y/16.)-.5,2.))*exp(-pow(y+2.5,2.)*.3)));
   }else c=mix(vec3(.93,.915,.88),vec3(.5,.58,.66),night);
   gl_FragColor=vec4(air(c,at3,far),1.);
  }`,
    })
    const mesh = new T.Mesh(geo, mat)
    mesh.frustumCulled = false
    return mesh
  }
  Object.assign(M, { decks })
})(globalThis.Metropolis, THREE)
