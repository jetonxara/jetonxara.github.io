// Looks: one food material for almost everything, plus the light it shares with the special ones.
import * as THREE from 'three'
import { noise } from './shapes.js'

// shared by every food shader: the height map of the current dish (for soft shade between pieces), heat and time
const blank = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RedFormat, THREE.FloatType); blank.needsUpdate = true
export const shared = { uHigh: { value: blank }, uSpan: { value: 1 }, uShade: { value: 0 }, uTime: { value: 0 }, uHeat: { value: 0 } }

export const NOISE = `
float h13(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.52+vn(p*2.03+7.1)*.26+vn(p*4.1+3.7)*.14+vn(p*8.3+1.3)*.08;}
vec2 cel(vec2 x){vec2 i=floor(x),f=fract(x);float d=9.,k=0.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 g=vec2(a,b);
 vec2 o=vec2(h13(vec3(i+g,1.7)),h13(vec3(i+g,5.3)));float r=length(g+o-f);if(r<d){d=r;k=h13(vec3(i+g,9.1));}}return vec2(d,k);}
`

// Every shader gets: q (point on the piece), s (its own random number), c (colour), r (roughness), hgt (fine relief)
export function material(o, uniforms, look, move = '', head = '') {
  uniforms.uOpen ??= { value: 1 }      // how strongly neighbours shade it (strands let light through)
  const m = new THREE.MeshPhysicalMaterial(o)
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, uniforms)
    const decl = Object.keys(uniforms).map(k => { const v = uniforms[k].value; return `uniform ${typeof v === 'number' ? 'float' : v.isTexture ? 'sampler2D' : v.isColor ? 'vec3' : 'vec' + v.toArray().length} ${k};` }).join('\n')
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      ${decl}
      uniform float uHeat,uTime; varying vec3 vO,vW; varying float vS;
      varying vec4 vLook;
      #ifdef USE_INSTANCING
      attribute vec4 aLook;
      #endif
      ${NOISE}${head}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nvec3 q=position; float s=0.; vLook=vec4(0.);
      #ifdef USE_INSTANCING
      s=aLook.x; vLook=aLook;
      #endif
      vec3 mv=position; {${move}}`)
      .replace('#include <begin_vertex>', 'vec3 transformed=mv; vO=q; vS=s;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      w=instanceMatrix*w;
      #endif
      vW=(modelMatrix*w).xyz; }`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      ${decl}
      uniform sampler2D uHigh; uniform float uSpan,uShade,uHeat,uTime; varying vec3 vO,vW; varying float vS;
      varying vec4 vLook;
      ${NOISE}${head}
      vec3 relief(vec3 P,vec3 N,float h,float f){vec3 X=dFdx(P),Y=dFdy(P),R1=cross(Y,N),R2=cross(N,X);float D=dot(X,R1)*f;vec3 G=sign(D)*(dFdx(h)*R1+dFdy(h)*R2);return normalize(abs(D)*N-G);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q=vO,c=diffuseColor.rgb; float s=vS,r=roughness,hgt=0.,glow=0.,wet=1.,al=diffuseColor.a; {${look}} diffuseColor=vec4(c,al);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=r;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=relief(-vViewPosition,normal,hgt,faceDirection);')
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal=normalize(mix(clearcoatNormal,normal,.5));\n#endif')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=wet;\n#endif')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { float hi=texture2D(uHigh,vW.xz/(2.*uSpan)+.5).r; float a=1.-clamp((hi-vW.y)*uShade*uOpen,0.,.78*uOpen);
        reflectedLight.indirectDiffuse*=a; reflectedLight.indirectSpecular*=a*a; reflectedLight.directDiffuse*=mix(1.,a,.45); reflectedLight.directSpecular*=a;
        #if NUM_DIR_LIGHTS>0
        float L=dot(normal,directionalLights[0].direction); float W=clamp((L+.7)/1.7,0.,1.)-clamp(L,0.,1.);
        reflectedLight.directDiffuse+=glow*W*W*directionalLights[0].color*diffuseColor.rgb*.9*a;
        #endif
      }`)
  }
  const key = look + move + head + Object.keys(uniforms); m.customProgramCacheKey = () => key
  m.userData.u = uniforms
  return m
}

// The general food material. All pieces share one shader, so a new ingredient costs no loading time.
//  a, b    two colours that mix through the piece      grain  [size, contrast, sharpness]
//  dots    [colour, amount, size]                      bump   [size, height]
//  soft    light that glows through (0..1)             shine  wet coat (0..1)
//  baked   [colour, amount] what the oven does to it
const C = x => new THREE.Color(x), V4 = (...a) => new THREE.Vector4(...a)
export function food({ a, b = a, grain = [6, 1, .5], dots = [0, 0, 20], bump = [20, .004], soft = .25, shine = 0, rough = .6, baked = [0x5a2a10, .25], map = null, side = THREE.FrontSide, colors = false, stretch = [1, 1, 1], curl = 0, clear, open = 1 }) {
  return material({ color: 0xffffff, roughness: rough, map, side, vertexColors: colors, clearcoat: shine, clearcoatRoughness: .22, specularIntensity: .7, envMapIntensity: 1, transparent: !!clear, opacity: clear || 1 }, {
    uA: { value: C(a) }, uB: { value: C(b) }, uDot: { value: C(dots[0]) }, uBaked: { value: C(baked[0]) },
    uG: { value: V4(grain[0], grain[1], grain[2], baked[1]) }, uD: { value: V4(dots[1], dots[2], bump[0], bump[1]) }, uS: { value: V4(...stretch, soft) }, uCurl: { value: curl }, uOpen: { value: open },
  }, `
    vec3 p=q*uS.xyz+s*17.; float n=fb(p*uG.x); float w=clamp((n-.5)*mix(1.5,9.,uG.z)+.5,0.,1.)*uG.y;
    c*=mix(uA,uB,w); c*=.93+.14*s;
    if(uD.x>0.){ float k=vn(p*uD.y+31.); c=mix(c,uDot,smoothstep(1.-uD.x,1.-uD.x+.1,k)); }
    hgt=fb(p*uD.z+11.)*uD.w; r=clamp(r+(n-.5)*.25,.05,1.); glow=uS.w;
    float hot=vLook.y;
    float bk=smoothstep(.2,.75,n+hot*.6-.25)*hot*uG.w; c=mix(c,uBaked*(.6+.6*n),bk);
  `, `
    #ifdef USE_INSTANCING
    if(uCurl<0.) mv*=1.-smoothstep(s*.45,s*.45+.4,aLook.y); else mv.y+=uCurl*aLook.y*dot(q.xz,q.xz)*(.7+.6*s);
    #endif
  `)
}

// pictures drawn by code, one colour per point: fn(x, y) with x, y in -1..1
export function picture(n, fn, { wrap = false } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n)
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = fn((i + .5) / n * 2 - 1, 1 - (j + .5) / n * 2); d.data[k++] = p[0]; d.data[k++] = p[1]; d.data[k++] = p[2]; d.data[k++] = p[3] ?? 255 }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
export const rgb = h => [h >> 16 & 255, h >> 8 & 255, h & 255]
export const mix3 = (a, b, t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] }
export const grainy = (p, x, y, amt = 14, f = 40) => { const k = (noise(x * f + 50, y * f + 50) - .5) * amt; return [p[0] + k, p[1] + k, p[2] + k] }
