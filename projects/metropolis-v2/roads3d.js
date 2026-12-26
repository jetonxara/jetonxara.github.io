// What stands and lies on the streets: raised pavements, signs, lane arrows, stop lines, street names, and traffic lights that run on
// the same clock as the cars. The geometry comes from street.js, the drawing is here
;(function () {
  'use strict'
  const MT = (window.MT ||= {})
  MT.roadShaders = (HEAD, LIGHT) => ({
    // one entry per piece of kerb, eight points from it: inner foot, inner edge, outer edge, outer foot
    kerb: [HEAD + `layout(location=1) in vec4 a; layout(location=2) in vec4 b; layout(location=3) in vec4 k; out vec3 P; out vec2 S; flat out float K,H;
void main(){ int i=gl_VertexID,p=i>>1; bool e=(i&1)==1; vec2 q=p<2?(e?a.zw:a.xy):(e?b.zw:b.xy); float w=distance(a.xy,b.xy); K=k.x; H=k.y; S=vec2(k.z+(e?k.w:0.),p<2?0.:w); P=vec3(q,p==1||p==2?k.y:0.); gl_Position=put(P); }`,
    HEAD + LIGHT + `in vec3 P; in vec2 S; flat in float K,H; out vec4 o; void main(){ vec3 n=normalize(cross(dFdx(P),dFdy(P))); if(dot(n,uEye-P)<0.)n=-n; float px=length(fwidth(S)),near=1.-smoothstep(.06,.30,px),mid=1.-smoothstep(.3,1.2,px); vec3 a;
 if(K>3.5){ a=vec3(.375,.375,.385)*(1.+.22*(noise(P.xy*2.1)-.5)*mid); float m=abs(fract(S.x/5.7+.5)-.5)*5.7,aw=fwidth(S.x)+.01; a=mix(a,vec3(.84,.83,.79),(1.-smoothstep(.06,.06+aw,m))*mid*.85); a=mix(a,vec3(.84,.83,.79),(1.-smoothstep(.07,.07+fwidth(S.y),S.y))*mid*.8); a*=1.-.18*smoothstep(1.4,2.1,S.y); }
 else if(n.z>.5){ float stone=1.-smoothstep(.27,.27+fwidth(S.y),S.y); vec2 t=vec2(S.x,S.y)/.5; vec2 id=floor(t),f=abs(fract(t)-.5); float h=hash(id+floor(S.x/40.)); a=mix(vec3(.60,.575,.54),h<.3?vec3(.64,.58,.53):h<.6?vec3(.56,.55,.53):vec3(.62,.60,.565),near); a*=1.-near*.16*smoothstep(.44,.49,max(f.x,f.y)); a*=.93+.14*noise(P.xy*.35);
  vec3 g=vec3(.72,.71,.68)*(1.-near*.25*smoothstep(.475,.495,abs(fract(S.x)-.5))); a=mix(a,g,stone*mix(.7,1.,mid)); if(H<.1){ vec2 d=abs(fract(P.xy/.22)-.5); a=mix(a,vec3(.80,.66,.24)*(1.-.3*near*smoothstep(.2,.3,length(d))),(1.-stone)*step(S.y,1.0)*.9); } }
 else a=vec3(.62,.61,.58)*(1.-near*.25*smoothstep(.475,.495,abs(fract(S.x)-.5)));
 float ao=1.-clamp(high(P.xy)*.030,0.,.5); vec3 c=shade(a,n,P,ao*(n.z>.5?1.:.72)); c+=uNight*a*vec3(1.05,.66,.30)*.42; o=vec4(fog(c,P),1.); }`],
    decal: [HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 t; layout(location=2) in vec2 h; out vec2 L; out vec3 P; flat out float K; flat out vec2 Z; void main(){ L=(q*2.-1.)*h; K=t.w; Z=h; vec2 d=vec2(cos(t.z),sin(t.z)); P=vec3(t.xy+d*L.x+vec2(d.y,-d.x)*L.y,0.); gl_Position=distance(uEye,P)>1500.?vec4(2.,2.,2.,1.):lay(P); }`,
    HEAD + LIGHT + `in vec2 L; in vec3 P; flat in float K; flat in vec2 Z; out vec4 o; float tri(vec2 p,float tip,float base,float w,float a){ float k=(tip-p.x)/(tip-base); return smoothstep(-a,a,p.x-base)*smoothstep(-a,a,w*k-abs(p.y)); }
void main(){ float a=fwidth(L.x)+fwidth(L.y)+.004,m=0.; vec2 p=L; // x forward, y to the right
 #define BAR(x0,x1,y0,y1) (smoothstep(-a,a,p.x-(x0))*smoothstep(-a,a,(x1)-p.x)*smoothstep(-a,a,p.y-(y0))*smoothstep(-a,a,(y1)-p.y))
 if(K<1.5)m=1.; else if(K<2.5){ float f=fract(L.y/.75+.5)-.5; m=smoothstep(-a,a,(L.x+Z.x)/(2.*Z.x)*.30-abs(f*.75)); }
 else { bool s=K<3.5||K>5.5,l=(K>3.5&&K<4.5)||(K>5.5&&K<6.5),r=(K>4.5&&K<5.5)||K>6.5; m=BAR(-2.1,s?.9:.35,-.08,.08); if(s)m=max(m,tri(p,2.1,.8,.36,a)); if(l){ m=max(m,BAR(.19,.35,-.42,.08)); m=max(m,tri(vec2(-p.y,p.x-.27),.95,.38,.40,a)); } if(r){ m=max(m,BAR(.19,.35,-.08,.42)); m=max(m,tri(vec2(p.y,p.x-.27),.95,.38,.40,a)); } }
 m*=.70+.25*noise(P.xy*2.6); m*=1.-smoothstep(.5,1.6,a); if(m<.01)discard; vec3 c=shade(vec3(.86,.85,.81),vec3(0.,0.,1.),P,1.-clamp(high(P.xy)*.030,0.,.5)); o=vec4(fog(c+uNight*vec3(.34,.23,.11),P),m); }`],
    // names of streets, written on the asphalt
    label: [HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 t; layout(location=2) in vec4 s; out vec2 T; out vec3 P; flat out float A; void main(){ vec2 d=vec2(cos(t.z),sin(t.z)),l=(q-.5)*vec2(s.x,s.y); P=vec3(t.xy+d*l.x+vec2(-d.y,d.x)*l.y,.02); float slot=t.w; T=vec2((mod(slot,2.)+q.x*s.z)*.5,(floor(slot/2.)+1.-q.y)/32.); A=s.w; gl_Position=lay(P); }`,
    HEAD + LIGHT + `in vec2 T; in vec3 P; flat in float A; uniform sampler2D uT; out vec4 o; void main(){ vec4 c=texture(uT,T); float a=c.a*A; if(a<.01)discard; float sh=mix(.72,1.,shadow(P,vec3(0.,0.,1.))*uSunny); float ink=smoothstep(.25,.75,c.g/max(c.a,.01)); o=vec4(mix(vec3(.11,.115,.12),vec3(.93,.925,.89),ink)*mix(sh,1.,uNight),a*mix(.5,.92,ink)); }`],
    plate: [HEAD + `layout(location=0) in vec4 q; layout(location=1) in vec4 t; out vec3 P; out vec2 T; flat out vec3 N; flat out float K; void main(){ vec2 d=vec2(cos(t.z),sin(t.z)); K=q.w; vec3 l=q.xyz; vec2 z=vec2(0.); if(K>.5){ z=l.yz; l=vec3(.06,(z.x-.5)*.92,2.15+z.y*.92); } T=vec2((mod(t.w,8.)+z.x)/8.,(floor(t.w/8.)+1.-z.y)/2.); P=vec3(t.xy+d*l.x+vec2(-d.y,d.x)*l.y,l.z+.1); N=vec3(d,0.); gl_Position=put(P); }`,
    HEAD + LIGHT + `in vec3 P; in vec2 T; flat in vec3 N; flat in float K; uniform sampler2D uT; out vec4 o; void main(){ vec3 n=normalize(cross(dFdx(P),dFdy(P))); if(dot(n,uEye-P)<0.)n=-n; vec3 a=vec3(.55,.57,.58),g=vec3(0.); if(K>.5){ vec4 c=texture(uT,T); if(c.a<.5)discard; if(dot(N,uEye-P)>0.){ a=c.rgb/c.a; g=a*.55; } else a=vec3(.50,.52,.53); } vec3 c=shade(a,n,P,1.); o=vec4(fog(c+uNight*(g+a*.12),P),1.); }`],
    signal: [HEAD + `layout(location=0) in vec4 q; layout(location=1) in vec4 n; layout(location=2) in vec4 t; layout(location=3) in vec2 u; out vec3 P,N; flat out float K,Z; uniform float uClock; void main(){ vec2 d=vec2(cos(t.z),sin(t.z)),r=vec2(d.y,-d.x); vec3 l=q.xyz; l.y-=n.w*t.w; if(t.w<.1&&n.w!=0.)l=vec3(0.,0.,-5.); if(t.w<.1&&q.z>5.2)l.z=4.2; K=q.w; float c=mod(uClock+u.x,44.); Z=u.y>.5?(c>22.&&c<41.?2.:c>=41.?1.:0.):(c<19.?2.:c<22.?1.:0.); P=vec3(t.xy+d*l.x+r*l.y,l.z); N=vec3(d*n.x+r*n.y,n.z); gl_Position=put(P); }`,
    HEAD + LIGHT + `in vec3 P,N; flat in float K,Z; out vec4 o; void main(){ if(K>1.5){ float k=K-2.; bool on=abs(k-Z)<.5; vec3 c=k<.5?vec3(1.,.13,.08):k<1.5?vec3(1.,.68,.10):vec3(.16,1.,.42); o=vec4(on?c*1.12:c*.16+.03,1.); return; } vec3 a=K<.5?vec3(.42,.44,.45):vec3(.09,.095,.10); vec3 c=shade(a,normalize(N),P,1.)+uNight*a*vec3(.3,.2,.1); o=vec4(fog(c,P),1.); }`],
    halo: [HEAD + `layout(location=0) in vec2 q; layout(location=2) in vec4 t; layout(location=3) in vec2 u; uniform float uClock,uArm; out vec2 Q; flat out vec3 C; void main(){ float c=mod(uClock+u.x,44.); float Z=u.y>.5?(c>22.&&c<41.?2.:c>=41.?1.:0.):(c<19.?2.:c<22.?1.:0.); C=Z<.5?vec3(1.,.16,.10):Z<1.5?vec3(1.,.66,.12):vec3(.18,1.,.45); vec2 d=vec2(cos(t.z),sin(t.z)),r=vec2(d.y,-d.x); bool arm=uArm>.5; vec3 p=vec3(t.xy-d*.3-r*(arm?t.w:0.),(arm?5.85:3.55)-Z*.34); vec3 f=normalize(p-uEye),R=normalize(cross(f,vec3(0.,0.,1.))),U=cross(R,f); Q=q*2.-1.; float D=distance(p,uEye),w=max(.75,D*uScreen.y*5.); if((arm&&t.w<.1)||dot(f.xy,d)<.12||D>1500.)w=0.; gl_Position=uVP*vec4(p+vec3(0.,0.,land(p.xy))+(R*Q.x+U*Q.y)*w-f*.3,1.); }`,
    HEAD + `in vec2 Q; flat in vec3 C; out vec4 o; void main(){ float l=dot(Q,Q); if(l>1.)discard; float a=(.55*exp(-l*9.)+.25*exp(-l*3.))*(1.-l)*mix(.55,1.,uNight); o=vec4(C*a,0.); }`],
  })
  // The signs, drawn here with lines and letters
  function signs() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'), at = (i, f) => { g.save(); g.translate((i % 8) * 128 + 64, (i >> 3) * 128 + 64); f(); g.restore() }
    const RED = '#c4161c', BLUE = '#0f55a5', poly = (n, r, t) => { g.beginPath(); for (let i = 0; i < n; i++) g.lineTo(Math.cos(t + (i * 2 * Math.PI) / n) * r, Math.sin(t + (i * 2 * Math.PI) / n) * r); g.closePath() }, disc = (r, f) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = f; g.fill() }, box = (r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(-r, -r, 2 * r, 2 * r, 9); g.fill() }, text = (s, px, y = 0, f = '#111') => { g.fillStyle = f; g.font = '800 ' + px + 'px Mona, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, y + px * 0.04) }
    at(0, () => { poly(8, 62, Math.PI / 8); g.fillStyle = '#fff'; g.fill(); poly(8, 56, Math.PI / 8); g.fillStyle = RED; g.fill(); text('STOP', 36, 0, '#fff') })
    at(1, () => { g.translate(0, -12); g.lineJoin = 'round'; poly(3, 58, Math.PI / 2); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = RED; g.lineWidth = 15; g.stroke() })
    at(2, () => { disc(61, '#fff'); disc(57, RED); g.fillStyle = '#fff'; g.fillRect(-40, -11, 80, 22) })
    at(3, () => { box(60, '#fff'); box(55, BLUE); g.fillStyle = '#fff'; g.fillRect(-10, -8, 20, 48); g.beginPath(); g.moveTo(0, -46); g.lineTo(32, -4); g.lineTo(-32, -4); g.fill() })
    at(4, () => { disc(61, '#fff'); disc(57, BLUE); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 10; for (let i = 0; i < 3; i++) { g.save(); g.rotate((i * 2 * Math.PI) / 3); g.beginPath(); g.arc(0, 0, 32, -1.2, 0.35); g.stroke(); g.translate(Math.cos(-1.35) * 32, Math.sin(-1.35) * 32); g.rotate(-1.35 - Math.PI / 2 + 0.1); g.beginPath(); g.moveTo(16, 0); g.lineTo(-6, 15); g.lineTo(-6, -15); g.fill(); g.restore() } })
    at(5, () => { box(60, '#fff'); box(55, BLUE); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-32, -38, 64, 66, 8); g.fill(); g.fillStyle = BLUE; g.fillRect(-25, -26, 50, 26); g.beginPath(); g.arc(-18, 14, 6, 0, 7); g.arc(18, 14, 6, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(-26, 28, 13, 11); g.fillRect(13, 28, 13, 11) })
    at(6, () => { box(60, '#fff'); box(55, BLUE); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -48); g.lineTo(50, 42); g.lineTo(-50, 42); g.fill(); g.strokeStyle = g.fillStyle = '#111'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(3, -16, 6, 0, 7); g.fill(); g.beginPath(); g.moveTo(2, -6); g.lineTo(-1, 12); g.lineTo(-13, 30); g.moveTo(-1, 12); g.lineTo(11, 30); g.moveTo(2, -3); g.lineTo(14, 6); g.moveTo(2, -3); g.lineTo(-11, 6); g.stroke(); for (const x of [-34, -17, 0, 17, 34]) g.fillRect(x - 4, 35, 8, 5) })
    at(7, () => { box(60, '#fff'); box(55, BLUE); text('P', 92, 0, '#fff') })
    ;[20, 30, 40, 50, 60, 80, 90, 110].forEach((v, i) => at(8 + i, () => { disc(61, '#fff'); disc(59, RED); disc(45, '#fff'); text(String(v), v > 99 ? 42 : 58) }))
    return c
  }
  class Roads {
    constructor(toy, town, D) {
      const { gl } = toy, F = gl.FLOAT, q = toy.quad; Object.assign(this, { toy, D, tiles: town.pavers, slots: new Map(), tick: 0 })
      const kb = (this.kb = toy.buffer(town.kerbs)); this.kerb = toy.array([[1, kb, 4, F, 0, 48, 0, 1], [2, kb, 4, F, 0, 48, 16, 1], [3, kb, 4, F, 0, 48, 32, 1]])
      const pl = [], add = (x0, x1, y0, y1, z0, z1) => { const a = [x0, y0, z0], b = [x1, y0, z0], c = [x1, y1, z0], d = [x0, y1, z0], e = [x0, y0, z1], f = [x1, y0, z1], g = [x1, y1, z1], h = [x0, y1, z1]; for (const [p, q, r, s] of [[a, b, f, e], [b, c, g, f], [c, d, h, g], [d, a, e, h]]) for (const v of [p, q, r, p, r, s]) pl.push(...v, 0) }
      add(-0.035, 0.035, -0.035, 0.035, 0, 3.1); for (const [y, z] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) pl.push(0, y, z, 1)
      const all = new Float32Array(town.plates.length + town.stopSigns.length); all.set(town.plates); for (let i = 0; i < town.stopSigns.length; i += 4) all.set([town.stopSigns[i], town.stopSigns[i + 1], town.stopSigns[i + 2] + Math.PI, 5], town.plates.length + i)
      // by square, so that only the near ones are drawn
      const m = new Map(); for (let i = 0; i < all.length; i += 4) { const k = Math.floor(all[i] / 300) * 1000 + Math.floor(all[i + 1] / 300); if (!m.has(k)) m.set(k, []); m.get(k).push(i) } const sorted = new Float32Array(all.length); this.signs = []; let at = 0
      for (const l of m.values()) { const c = { s: at, sn: l.length, e0: 1e9, e1: -1e9, n0: 1e9, n1: -1e9, h: 4 }; for (const i of l) { sorted.set(all.subarray(i, i + 4), at++ * 4); c.e0 = Math.min(c.e0, all[i]); c.e1 = Math.max(c.e1, all[i]); c.n0 = Math.min(c.n0, all[i + 1]); c.n1 = Math.max(c.n1, all[i + 1]) } this.signs.push(c) }
      this.plateB = toy.buffer(sorted); this.plateK = pl.length / 4; this.plate = toy.array([[0, toy.buffer(new Float32Array(pl)), 4, F], [1, this.plateB, 4, F, 0, 16, 0, 1]]); this.signCount = at
      this.signT = this.picture(signs()); document.fonts?.load?.('800 40px Mona').then(() => { if (!toy.lost) { gl.bindTexture(gl.TEXTURE_2D, this.signT); this.upload(signs()); gl.generateMipmap(gl.TEXTURE_2D) } }).catch(() => {})
      this.marks = town.marks
    }
    upload(c) { const { gl } = this.toy; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false) }
    picture(c) { const { gl } = this.toy, t = gl.createTexture(), x = gl.getExtension('EXT_texture_filter_anisotropic'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); this.upload(c); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t }
    // Lights, stop lines and arrows need the network the cars drive on
    attach(traffic) {
      this.traffic = traffic; const { toy, D } = this, { gl } = toy, F = gl.FLOAT, lights = [], marks = []
      for (let i = 0; i < this.marks.length; i += 5) { const [e, n, a, k, hw] = this.marks.subarray(i, i + 5), o = hw / 2; if (MT.deckAt?.(e, n) > 0.2) continue; marks.push(e + Math.sin(a) * o, n - Math.cos(a) * o, a, k, k === 1 ? 0.2 : 0.4, Math.max(0.8, o - 0.25)) }
      for (let m = 0; m < traffic.roads; m++) {
        const w = traffic.ways[m], K = D.linkK[m >> 1]; if (!w.lanes || w.len < 7) continue
        const end = w.len - traffic.inset(w), [x, y, dx, dy] = traffic.at(w, end), a = Math.atan2(dy, dx), n = Math.min(w.lanes, 8), W = 3.1, L = w.other ? 0.1 : -n * W / 2, right = L + n * W, mid = (L + right) / 2, off = (o, f = 0) => [x + dy * o + dx * f, y - dx * o + dy * f]
        if (w.light && !(traffic.height(w, end) > 0.3)) { const p = off(right + 0.75, 0.9), s = off(mid, 0.7); lights.push(...p, a, n > 1 ? Math.min(n * 1.55 + 1.2, 6.5) : 0, (w.to * 7.3) % 44, w.axis); marks.push(...s, a, 1, 0.24, (right - L) / 2 - 0.15) }
        const real = D.meta.turn?.[m]; if (real && w.len > 24) { for (let g = 0; g < Math.min(n, real.length); g++) if (real[g]) for (const back of [8, 30]) if (back + 10 < w.len && !(traffic.height(w, end - back) > 0.05)) { const [u, v, cx, cy] = traffic.at(w, end - back), o = traffic.side(w, g); marks.push(u + cy * o, v - cx * o, Math.atan2(cy, cx), real[g], 2.3, 1.05) } } // as painted on the real street
        else if (n > 1 && K < 4 && w.len > 34) { let l = 0, r = 0, s = 0; for (const q of traffic.out[w.to]) { const v = traffic.ways[q]; if (v.to === w.from) continue; const [, , ex, ey] = traffic.at(v, Math.min(6, v.len / 2)), t = Math.atan2(dx * ey - dy * ex, dx * ex + dy * ey); t > 0.55 ? (l = 1) : t < -0.55 ? (r = 1) : (s = 1) } if (l + r + s < 2) continue
          for (let g = 0; g < n; g++) { const first = g === 0, last = g === n - 1; let k = 3; if (first && l) k = s && n === 2 ? 6 : 4; else if (last && r) k = s && n === 2 ? 7 : 5; else if (!s) k = l && !r ? 4 : r && !l ? 5 : first ? 4 : 5; for (const back of [8, 30]) if (back + 12 < w.len && !(traffic.height(w, end - back) > 0.05)) { const [u, v, cx, cy] = traffic.at(w, end - back), o = traffic.side(w, g); marks.push(u + cy * o, v - cx * o, Math.atan2(cy, cx), k, 2.3, 1.05) } } }
      }
      this.markN = marks.length / 6; this.kinds = marks.reduce((o, v, i) => (i % 6 === 3 && (o[v] = (o[v] || 0) + 1), o), {}); this.arrow = [...Array(this.markN).keys()].filter((i) => marks[i * 6 + 3] > 3).map((i) => marks.slice(i * 6, i * 6 + 4)).sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])).slice(0, 6); const mb = toy.buffer(new Float32Array(marks)); this.mark = toy.array([[0, toy.quad, 2, F], [1, mb, 4, F, 0, 24, 0, 1], [2, mb, 2, F, 0, 24, 16, 1]])
      const v = [], box = (x0, x1, y0, y1, z0, z1, k, m0 = 0, m1 = m0) => { const P = (x, y, z) => [x, y, z, y === y0 ? m0 : m1], a = P(x0, y0, z0), b = P(x1, y0, z0), c = P(x1, y1, z0), d = P(x0, y1, z0), e = P(x0, y0, z1), f = P(x1, y0, z1), g = P(x1, y1, z1), h = P(x0, y1, z1); for (const [p, q, r, s, N] of [[a, b, f, e, [0, -1, 0]], [b, c, g, f, [1, 0, 0]], [c, d, h, g, [0, 1, 0]], [d, a, e, h, [-1, 0, 0]], [e, f, g, h, [0, 0, 1]], [d, c, b, a, [0, 0, -1]]]) for (const u of [p, q, r, p, r, s]) v.push(u[0], u[1], u[2], k, ...N, u[3]) }
      box(-0.08, 0.08, -0.08, 0.08, 0, 6.1, 0); box(-0.2, 0.2, -0.2, 0.2, 0.17, 0.75, 0)
      const head = (z, m) => { box(-0.2, 0.08, -0.2, 0.2, z - 0.86, z + 0.24, 1, m); for (let i = 0; i < 3; i++) { const h = z - i * 0.34; box(-0.24, -0.2, -0.13, 0.13, h - 0.13, h + 0.13, 2 + i, m); box(-0.42, -0.2, -0.16, 0.16, h + 0.14, h + 0.17, 1, m) } box(0.08, 0.1, -0.26, 0.26, z - 0.94, z + 0.32, 1, m) }
      head(3.55, 0); head(5.85, 1); box(-0.06, 0.06, 0, 0.001, 5.95, 6.08, 0, 1, 0)
      const lb = toy.buffer(new Float32Array(lights)); this.lightN = lights.length / 6; this.lightK = v.length / 8; const g = toy.buffer(new Float32Array(v)); this.light = toy.array([[0, g, 4, F, 0, 32, 0], [1, g, 4, F, 0, 32, 16], [2, lb, 4, F, 0, 24, 0, 1], [3, lb, 2, F, 0, 24, 16, 1]]); this.halo = toy.array([[0, toy.quad, 2, F], [2, lb, 4, F, 0, 24, 0, 1], [3, lb, 2, F, 0, 24, 16, 1]])
      // Places for street names: every 230 m, where the street is straight enough to write on
      this.words = []; for (let i = 0; i < D.linkN.length; i++) { const t = D.meta.names[D.linkName[i]]; if (!t || D.linkName[i] === 0 && !t) continue; const w = traffic.ways[2 * i]; if (w.len < 34) continue; const k = Math.max(1, Math.round(w.len / 230)); for (let j = 0; j < k; j++) { const s = ((j + 0.5) / k) * w.len, [e, n, dx, dy] = traffic.at(w, s), r = Math.min(20, w.len * 0.4), a = traffic.at(w, s - r), b = traffic.at(w, s + r); if (traffic.height(w, s) > 0.05 || a[2] * dx + a[3] * dy < 0.985 || b[2] * dx + b[3] * dy < 0.985) continue; this.words.push({ t, e, n, a: Math.atan2(dy, dx), room: w.len, K: D.linkK[i], f: w.other ? 1 : 0 }) } }
      const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; this.wordT = this.picture(c); this.pen = document.createElement('canvas'); this.pen.width = 512; this.pen.height = 32; this.wordB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.wordB); gl.bufferData(gl.ARRAY_BUFFER, 64 * 32, gl.DYNAMIC_DRAW); this.word = toy.array([[0, toy.quad, 2, F], [1, this.wordB, 4, F, 0, 32, 0, 1], [2, this.wordB, 4, F, 0, 32, 16, 1]]); this.wordN = 0
    }
    // The nearest names get a place in the picture; what is already written there stays
    write() {
      const { toy } = this, { gl } = toy, d = toy.dist, eye = toy.eye, f = toy.axes.f, q = eye[2] / Math.max(0.12, -f[2]), far = Math.min(q, 900), ce = eye[0] + f[0] * far, cn = eye[1] + f[1] * far, reach = MT.clamp(d * 1.25, 160, 1100)
      if (d > 1500 || !this.words) { this.wordN = 0; return }
      const near = []; for (const w of this.words) { const l = Math.hypot(w.e - ce, w.n - cn); if (l < reach) near.push([l * (1 + w.K * 0.22), w]) } near.sort((a, b) => a[0] - b[0])
      const size = MT.clamp(d * 0.0105 - 0.45, 0.55, 8), use = [], seen = [], ax = toy.axes.r
      for (const [, w] of near) { if (use.length > 63) break; const long = w.t.length * size * 0.56; if (long > w.room * 0.92) continue; if (seen.some((s) => s.t === w.t && Math.hypot(s.e - w.e, s.n - w.n) < Math.max(160, long * 2.6)) || seen.some((s) => Math.hypot(s.e - w.e, s.n - w.n) < size * 3)) continue; seen.push(w); use.push(w) }
      const names = new Set(use.map((w) => w.t)), free = []; const busy = new Set(); for (const [t, s] of this.slots) names.has(t) ? busy.add(s.i) : this.slots.delete(t); for (let i = 0; i < 64; i++) if (!busy.has(i)) free.push(i)
      let fresh = false; const g = this.pen.getContext('2d', { willReadFrequently: true }); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.wordT)
      for (const t of names) if (!this.slots.has(t) && free.length) { const i = free.pop(); g.clearRect(0, 0, 512, 32); g.font = '700 24px Mona, Arial, sans-serif'; const w = Math.min(500, g.measureText(t).width + 10); g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = 'rgba(28,30,34,.85)'; g.strokeText(t, 5, 17, 500); g.fillStyle = '#f7f4ec'; g.fillText(t, 5, 17, 500); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, (i % 2) * 512, (i >> 1) * 32, gl.RGBA, gl.UNSIGNED_BYTE, this.pen); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); this.slots.set(t, { i, w }); fresh = true }
      if (fresh) gl.generateMipmap(gl.TEXTURE_2D)
      const o = []; for (const w of use) { const s = this.slots.get(w.t); if (!s) continue; let a = w.a; if (Math.cos(a) * ax[0] + Math.sin(a) * ax[1] < 0) a += Math.PI; o.push(w.e, w.n, a, s.i, (s.w / 32) * size * 1.25, size * 1.25, s.w / 512, MT.clamp((1500 - d) / 300, 0, 1) * MT.clamp((d - 50) / 60, 0, 1) * 0.94) }
      this.wordN = o.length / 8; gl.bindBuffer(gl.ARRAY_BUFFER, this.wordB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(o))
    }
    paint(set) { // flat things, after the streets
      const { toy } = this, { gl } = toy; if (!this.traffic) return
      if (toy.dist < 1500 && this.markN) { set('decal'); gl.bindVertexArray(this.mark); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.markN) }
      if (this.quiet) return
      if (!(this.tick++ % 18)) this.write()
      if (this.wordN) { gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const u = set('label'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.wordT); gl.uniform1i(u.uT, 0); gl.bindVertexArray(this.word); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.wordN) }
    }
    solid(set) {
      const { toy } = this, { gl } = toy, cut = [1, 0.8, 0.6, 0.4, 0.3][toy.ease], F = gl.FLOAT
      if (toy.dist < 1900) { set('kerb'); gl.bindVertexArray(this.kerb); gl.bindBuffer(gl.ARRAY_BUFFER, this.kb); for (const q of this.tiles) if (toy.inView(q, toy.planes) && toy.away(q) < 1300 * cut) { const o = q.k * 48; gl.vertexAttribPointer(1, 4, F, false, 48, o); gl.vertexAttribPointer(2, 4, F, false, 48, o + 16); gl.vertexAttribPointer(3, 4, F, false, 48, o + 32); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 8, q.kn) } }
      const near = this.signs.filter((q) => toy.inView(q, toy.planes) && toy.away(q) < 520 * cut)
      if (near.length) { const u = set('plate'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.signT); gl.uniform1i(u.uT, 0); gl.bindVertexArray(this.plate); gl.bindBuffer(gl.ARRAY_BUFFER, this.plateB); for (const q of near) { gl.vertexAttribPointer(1, 4, F, false, 16, q.s * 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.plateK, q.sn) } }
      if (this.lightN && toy.dist < 1500) { const u = set('signal'); gl.uniform1f(u.uClock, this.traffic.clock); gl.bindVertexArray(this.light); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.lightK, this.lightN) }
    }
    // The shine of the lights, after everything solid
    shine(set) {
      const { toy } = this, { gl } = toy
      if (this.lightN && toy.dist < 1500) { const u = set('halo'); gl.uniform1f(u.uClock, this.traffic.clock); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.bindVertexArray(this.halo); for (const a of [0, 1]) { gl.uniform1f(u.uArm, a); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.lightN) } gl.disable(gl.BLEND); gl.depthMask(true) }
    }
  }
  MT.Roads = Roads
})()
