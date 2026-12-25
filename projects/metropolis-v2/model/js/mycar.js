// Ardin GT. Custom parametric coupé in metres. X forward, Y up, Z right.
;(function(M,T){
  'use strict'
  const COLOURS=['#126bdf','#ff6224','#c41024','#e5e6df','#1a2736','#0a644d','#b09b71']
  const TAU=Math.PI*2
  class MyCar {
    constructor(world) {
      this.world=world
      const group=(parent)=>{const obj=new T.Group();parent?.add(obj);return obj}
      const main=this.group=group(), body=this.body=group(main)
      const basic=color=>new T.MeshBasicMaterial({color})
      const mat=(color,metalness,roughness,extra={})=>{
        const material=new T.MeshPhysicalMaterial({color,metalness,roughness,side:T.DoubleSide,...extra})
        world.paints.push(material)
        return material
      }
      const paint=this.paint=mat(COLOURS[0],.54,.215,{clearcoat:1,clearcoatRoughness:.065})
      this.colour(0)
      const gloss=mat('#10151e',.36,.22), alloy=mat('#b8bec6',.86,.19), black=mat('#0e1116',.04,.64),
        dark=mat('#282e38',.73,.31), tyre=mat('#17191d',0,.88), rotor=mat('#646a73',.62,.44),
        pad=mat('#fdb730',.39,.32), glass=mat('#102033',.48,.115,{clearcoat:1}),
        voidMat=basic('#06080b'), ruby=basic('#680510'), led=basic('#ff2138'), running=basic('#fffafa'),
        amber=basic('#3d2018'), reverse=basic('#303743')
      this.lamps={front:running,brake:led,signal:amber,reverse}
      this.panes=group(body)
      const mesh=(geo,material,parent=body)=>{
        const obj=new T.Mesh(geo,material)
        parent.add(obj)
        obj.renderOrder=-5
        return obj
      }
      const box=(p,size,m,parent=body)=>{
        const obj=mesh(new T.BoxGeometry(...size),m,parent)
        obj.position.set(...p)
        return obj
      }
      const oval=(p,size,m,parent=body)=>{
        const o=mesh(new T.SphereGeometry(1,24,14),m,parent)
        o.scale.set(...size);o.position.set(...p)
        return o
      }
      const curve=(path,r,m,parent=body)=>{
        const spline=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
        return mesh(new T.TubeGeometry(spline,Math.max(6,path.length*3),r,8,false),m,parent)
      }
      const panel=(rows,m,parent=body)=>{
        const points=[],tri=[],n=rows[0].length
        rows.forEach((row,i)=>row.forEach((p,j)=>{
          points.push(...p)
          if(i&&j){const k=i*n+j;tri.push(k-n-1,k-n,k,k,k-1,k-n-1)}
        }))
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.Float32BufferAttribute(points,3))
        g.setIndex(tri);g.computeVertexNormals()
        return mesh(g,m,parent)
      }
      const disc=(p,r,depth,m,parent,ax='z')=>{
        const obj=mesh(new T.CylinderGeometry(r,r,depth,48),m,parent)
        obj.position.set(...p)
        if(ax==='z')obj.rotation.x=Math.PI/2
        else obj.rotation.z=Math.PI/2
        return obj
      }
      const label=(txt,x,y,w,h,fg,bg,parent=body)=>{
        const canvas=document.createElement('canvas')
        canvas.width=768;canvas.height=160
        const ctx=canvas.getContext('2d')
        ctx.fillStyle=bg;ctx.fillRect(0,0,768,160)
        ctx.fillStyle=fg;ctx.font='bold 125px Arial';ctx.textAlign='center'
        ctx.fillText(txt,384,126,710)
        if(txt.includes('041')){
          ctx.fillStyle='#1346af';ctx.fillRect(0,0,55,160);ctx.fillRect(713,0,55,160)
          ctx.font='bold 31px Arial';ctx.fillStyle='white';ctx.fillText('AL',27,137)
        }
        const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace; map.anisotropy=4
        const o=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),parent)
        o.rotation.y=-Math.PI/2;o.position.set(x,y,0)
      }
      // Body stations: x, half width, shoulder and centre heights.
      const stations=[[-2.32,.78,.82,.865],[-2.25,.91,.85,.889],[-2.08,.974,.884,.886],
        [-1.77,.994,.91,.898],[-1.44,1.006,.924,.918],[-1.12,.98,.901,.884],[-.7,.936,.862,.851],
        [0,.914,.815,.825],[.69,.946,.804,.802],[1.11,.978,.826,.77],[1.36,.986,.827,.751],
        [1.65,.977,.792,.707],[1.98,.935,.695,.646],[2.22,.851,.579,.584],[2.3,.712,.515,.539]]
      function station(x){
        const i=stations.findIndex(r=>r[0]>=x)
        if(i<=0)return stations[i===0?0:stations.length-1]
        const a=stations[i-1],b=stations[i]
        return a.map((v,j)=>v+(b[j]-v)*(x-a[0])/(b[0]-a[0]))
      }
      const axles=[-M.CAR.b,M.CAR.a], radius=.405
      const xs=stations.map(r=>r[0])
      for(const x of axles)for(let i=0;i<=36;i++)xs.push(x-radius*Math.cos(Math.PI*i/36))
      xs.sort((a,b)=>a-b)
      const arch=x=>{
        const d=Math.min(...axles.map(a=>Math.abs(x-a)))
        return d<=radius+.00001 ? .348+Math.sqrt(Math.max(0,radius**2-d*d)):.157
      }
      for(const x of axles) for(const s of [-1,1])xs.push(x+s*(radius+.013))
      xs.sort((a,b)=>a-b)
      for(const s of [-1,1]){
        const shoulders=[],sides=[],tops=[]
        for(const x of xs){
          const [,w,h,t]=station(x),low=arch(x)
          const shoulder=[x,h-.042,s*w]
          shoulders.push(shoulder)
          sides.push([shoulder,[x,low+(h-low)*.71,s*(w-.009)],[x,low+(h-low)*.29,s*(w-.048)],[x,low,s*(w-.024)]])
          tops.push([shoulder,[x,h-.006,s*(w-.024)],[x,h+.009,s*(w-.092)],[x,t+.014,s*w*.56],[x,t,0]])
        }
        panel(sides,paint)
        const cowl=xs.findIndex(x=>x>=.69)
        panel(tops.slice(cowl),paint)
        panel(tops.slice(0,cowl+1),paint,this.panes)
        for(const x of axles){
          const lip=[]
          for(let j=0;j<=26;j++){
            const a=j*Math.PI/26,u=x-radius*Math.cos(a)
            lip.push([u,.348+radius*Math.sin(a),s*(station(u)[1]-.022)])
          }
          lip.unshift([x-radius-.01,.165,lip[0][2]])
          lip.push([x+radius+.01,.165,lip.at(-1)[2]])
          curve(lip,.014,paint)
          panel(lip.map(([x,y,z])=>[[x,y,z],[x,y-.008,z*.71]]),black)
          disc([x,.36,.673*s],.393,.045,voidMat,body)
        }
        curve([[-1.008,.157,.912*s],[-.35,.137,.925*s],[.83,.139,.946*s],[.944,.185,.95*s]],.049,gloss)
        curve([[-.995,.201,.912*s],[-.28,.192,.929*s],[.87,.189,.956*s]],.013,paint)
        curve([[-1.96,.822,.982*s],[-1.19,.81,.987*s],[-.16,.738,.921*s],[.65,.738,.951*s],[1.6,.758,.979*s]],.006,paint)
        curve([[-.76,.85,.915*s],[-.789,.65,.941*s],[-.761,.38,.925*s],[-.62,.211,.898*s],[.614,.21,.923*s],[.709,.52,.933*s],[.698,.8,.921*s]],.005,black)
        box([-.528,.734,.94*s],[.171,.027,.019],gloss)
        curve([[.568,.836,.845*s],[.576,.903,1.014*s]],.035,gloss)
        oval([.595,.944,1.049*s],[.128,.065,.139],gloss)
        oval([.555,.962,1.054*s],[.11,.046,.14],paint)
        oval([.493,.938,1.052*s],[.013,.046,.107],alloy)
      }
      box([0,.285,0],[4.44,.24,1.295],black)
      // Greenhouse: curved panoramic roof, separate glazing and pillars.
      const cabin=[[-1.87,.897,.722],[-1.59,1.002,.727],[-1.17,1.179,.707],[-.86,1.292,.673],
        [-.61,1.34,.651],[-.32,1.368,.64],[.043,1.365,.641],[.272,1.331,.664],
        [.5,1.212,.71],[.774,1.014,.77],[1.028,.801,.824]]
      const roof=cabin.map(([x,y,w])=>[-1,-.9,-.57,0,.57,.9,1].map(f=>[x,y-.061*f*f,w*f]))
      panel(roof.slice(0,5),glass,this.panes)
      panel(roof.slice(4,8),gloss)
      panel(roof.slice(7),glass,this.panes)
      for(const s of [-1,1]){
        const top=cabin.map(([x,y,w])=>[x,y-.061,w*s])
        const bottom=cabin.map(([x])=>[x,station(x)[2]+.006,(station(x)[1]-.068)*s])
        const window=top.map((p,i)=>[p,bottom[i]])
        panel(window.slice(0,4),paint)
        panel(window.slice(3,8),glass,this.panes)
        panel(window.slice(7),glass,this.panes)
        curve(top,.032,paint)
        curve(top.slice(7),.045,paint)
        curve(bottom,.022,gloss)
        curve([top[3],bottom[2]],.053,paint)
        curve([top[5],bottom[5]],.027,gloss)
        curve([[.983,.821,s*.68],[1.5,.776,s*.62],[2.165,.635,s*.44]],.009,paint)
      }
      // Kamm tail, graphite light surround and rear valance.
      const rear=[[-2.32,.78],[-2.295,.837],[-2.24,.918],[-2.08,.962]]
      for(const s of [-1,1]){
        const tail=rear.map(([x,w],j)=>[[x,.16,s*w*.945],[x-.028,.35,s*w],[x-.012,.57,s*w],[x,.825+j*.018,s*w]])
        panel(tail,paint)
        panel([[[-2.32,.16,0],[-2.348,.35,0],[-2.332,.57,0],[-2.32,.866,0]],tail[0]],paint)
        const lamp=[[-2.344,.69,0],[-2.345,.703,.48*s],[-2.342,.733,.764*s],[-2.303,.764,.854*s],[-2.219,.78,.948*s],[-2.003,.783,.981*s]]
        curve(lamp,.063,gloss)
        curve(lamp.map(([x,y,z])=>[x-.052,y+.009,z*1.012]),.021,ruby)
        curve(lamp.map(([x,y,z])=>[x-.071,y+.011,z*1.019]),.012,led)
        curve([[-2.408,.72,s*.419],[-2.402,.665,s*.49],[-2.396,.655,s*.721],[-2.376,.695,s*.823]],.014,led)
        curve([[-2.398,.642,s*.534],[-2.397,.637,s*.733]],.009,amber)
        curve([[-2.336,.423,s*.57],[-2.343,.447,s*.763],[-2.285,.456,s*.883]],.017,ruby)
        curve([[-2.326,.357,s*.18],[-2.342,.36,s*.441],[-2.339,.392,s*.763],[-2.309,.426,s*.873],[-2.185,.464,s*.929]],.035,gloss)
        curve([[-2.336,.555,s*.32],[-2.35,.552,s*.702],[-2.314,.568,s*.842],[-2.204,.601,s*.926]],.012,paint)
        box([-2.35,.417,s*.397],[.04,.032,.108],reverse)
        box([-2.312,.28,s*.638],[.147,.174,.377],gloss)
        for(const z of [.56,.725]){
          disc([-2.367,.271,s*z],.081,.125,alloy,body,'x')
          disc([-2.432,.271,s*z],.065,.009,voidMat,body,'x')
        }
        // Front lamps, grille and splitter
        panel([[[2.3,.53,0],[2.3,.16,0]],[[2.3,.517,s*.712],[2.3,.16,s*.688]],[[2.22,.548,s*.85],[2.22,.16,s*.833]],[[2,.61,s*.926],[2,.16,s*.916]]],paint)
        const beam=[[2.322,.517,s*.398],[2.318,.533,s*.67],[2.227,.596,s*.838],[2.031,.673,s*.922]]
        curve(beam,.067,gloss)
        curve(beam.map(([x,y,z])=>[x+.049,y+.033,z*1.019]),.016,running)
        curve([[2.36,.486,s*.44],[2.362,.503,s*.684],[2.26,.563,s*.83]],.011,running)
        box([2.274,.327,.714*s],[.133,.197,.211],black)
        for(let i=0;i<3;i++)box([2.345,.256+i*.058,.71*s],[.015,.011,.18],dark)
      }
      box([2.314,.312,0],[.063,.27,1.078],voidMat)
      for(let j=-9;j<=9;j++)box([2.351,.31,j*.054],[.017,.244,.012],dark)
      box([2.237,.137,0],[.285,.046,1.702],gloss)
      box([-2.304,.252,0],[.165,.197,1.587],black)
      for(let j=-3;j<=3;j++)box([-2.225,.189,j*.134],[.417,.101,.019],dark).rotation.z=.113
      curve([[-2.286,.161,-.859],[-2.398,.147,-.722],[-2.387,.164,-.375],[-2.384,.217,0],[-2.387,.164,.375],[-2.398,.147,.722],[-2.286,.161,.859]],.021,gloss)
      box([-2.355,.475,0],[.06,.156,.576],gloss)
      label('TR 041 GT',-2.389,.475,.529,.117,'#121820','#f4f6f6')
      label('A R D I N',-2.408,.66,.415,.067,'#ebf0f8','#10131a')
      const lip=[]
      for(let i=-12;i<=12;i++){
        const t=i/12
        lip.push([[-2.326+.126*t*t,.923-.054*t*t,.903*t],[-2.177+.079*t*t,.894-.028*t*t,.903*t]])
      }
      panel(lip,gloss)
      curve(lip.map(p=>p[0]),.016,gloss)
      box([-2.242,.886,0],[.086,.054,1.31],gloss)
      box([-2.34,.867,0],[.021,.017,.559],led)
      this.cockpit=group(body)
      const cab=this.cockpit
      box([.784,.686,0],[.477,.26,1.59],black,cab)
      box([.544,.752,0],[.031,.024,1.541],alloy,cab)
      // A padded brow and full-width dash prevent the bonnet from clipping into the cockpit.
      box([.669,.723,0],[.277,.19,1.705],black,cab)
      box([.591,.945,-.36],[.166,.019,.506],dark,cab)
      box([.516,.782,.019],[.023,.015,1.529],dark,cab)
      box([.515,.793,.248],[.018,.009,.74],paint,cab)
      for(let i=0;i<5;i++)box([.507,.72+i*.011,.19],[.017,.005,.51],dark,cab)
      this.screen()
      const dash=mesh(new T.PlaneGeometry(.424,.144),new T.MeshBasicMaterial({map:this.dashMap}),cab)
      dash.position.set(.525,.864,-.36);dash.rotation.y=-Math.PI/2
      this.wheel=group(cab)
      this.wheel.position.set(.388,.672,-.36)
      this.column=new T.Vector3(-1,.26,0).normalize()
      const steering=mesh(new T.TorusGeometry(.171,.018,12,56),black,this.wheel)
      steering.rotation.y=Math.PI/2
      disc([0,0,0],.064,.05,black,this.wheel,'x')
      box([0,0,0],[.029,.028,.31],dark,this.wheel)
      box([0,-.092,0],[.023,.16,.029],alloy,this.wheel)
      this.wheels=this.buildWheels(main,{group,box,disc,mesh,tyre,gloss,pad,rotor,dark,alloy,voidMat})
      // Batch fixed pieces by material to keep the draw call count modest.
      for(const part of [body,this.panes,...this.wheels.map(w=>w.roll)])this.batch(part)
      // Dense contact shadows directly under the tyres, with a feathered sill shadow.
      const occlusion=new T.ShaderMaterial({
        transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
        vertexShader:`varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 p;void main(){
          vec2 d=abs(p)*vec2(3.08,1.55);
          float tyre=length((d-vec2(1.4,.81))*vec2(1.8,3.9));
          float a=(1.-smoothstep(.68,1.,pow(pow(abs(p.x),5.)+pow(abs(p.y),5.),.2)))*.64;
          gl_FragColor=vec4(.012,.014,.023,max(a,.92*(1.-smoothstep(.39,1.1,tyre))));}`
      })
      const footprint=mesh(new T.PlaneGeometry(6.16,3.1).rotateX(-Math.PI/2),occlusion,main)
      footprint.renderOrder=35
      footprint.position.y=.015
      this.marks()
    }
    batch(parent){
      const batches=new Map()
      for(const obj of parent.children.slice()){
        if(!obj.isMesh || obj.material.map)continue
        obj.updateMatrix()
        const g=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone()
        g.applyMatrix4(obj.matrix)
        let buf=batches.get(obj.material)
        if(!buf)batches.set(obj.material,buf=[[],[]])
        for(const [i,attr] of ['position','normal'].entries())for(const val of g.attributes[attr].array)buf[i].push(val)
        parent.remove(obj)
        g.dispose()
        obj.geometry.dispose()
      }
      for(const [m,[positions,normals]] of batches){
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
        g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
        const obj=new T.Mesh(g,m)
        obj.renderOrder=-5
        parent.add(obj)
      }
    }
    buildWheels(main,{group,box,disc,mesh,tyre,gloss,pad,rotor,dark,alloy,voidMat}){
      return this.worldTyres().map(({x,side,front})=>{
        const turn=group(main),roll=group(turn)
        turn.position.set(x,M.CAR.wheel,side*M.CAR.track/2)
        const ring=(r,w,z,m)=>{
          const a=mesh(new T.TorusGeometry(r,w,12,56),m,roll)
          a.position.z=z*side
        }
        disc([0,0,0],.347,.222,tyre,roll)
        ring(.301,.047,.096,tyre)
        ring(.301,.047,-.096,tyre)
        ring(.261,.015,.138,dark)
        ring(.25,.006,.151,alloy)
        disc([0,0,side*.128],.251,.013,voidMat,roll)
        disc([0,0,side*.137],.193,.007,rotor,roll)
        box([-.142,.024,side*.149],[.073,.177,.019],pad,turn)
        for(let j=0;j<10;j++){
          const a=TAU*j/10
          const spoke=box([.139*Math.cos(a),.139*Math.sin(a),side*.164],[.213,.024,.022],dark,roll)
          spoke.rotation.z=a+.14*(j%2?1:-1)
          const edge=box([.155*Math.cos(a),.155*Math.sin(a),side*.178],[.187,.006,.004],alloy,roll)
          edge.rotation.z=spoke.rotation.z
        }
        disc([0,0,.171*side],.055,.028,dark,roll)
        disc([0,0,.187*side],.023,.006,alloy,roll)
        return {x,side,turn,roll,front}
      })
    }
    worldTyres(){
      return [M.CAR.a,-M.CAR.b].flatMap(x=>[-1,1].map(side=>({x,side,front:x>0})))
    }
    colour(i=(this.tint+1)%COLOURS.length){
      this.tint=i
      this.paint.color.set(COLOURS[i])
    }

    screen() {
      const c = (this.dash = document.createElement('canvas'))
      c.width = 512
      c.height = 192
      this.dashMap = new T.CanvasTexture(c)
      this.dashMap.colorSpace = T.SRGBColorSpace
    }
    drawDash(kmh, gear, rpm, red, left, right) {
      const key = [kmh, gear, Math.round(rpm / 120), left, right].join()
      if (key === this.dashKey) return
      this.dashKey = key
      const g = this.dash.getContext('2d')
      g.fillStyle = '#05080c'
      g.fillRect(0, 0, 512, 192)
      const n = 32,
        on = Math.round((rpm / red) * n)
      for (let i = 0; i < n; i++) {
        g.fillStyle = i < on ? (i > n * 0.86 ? '#ff4031' : i > n * 0.7 ? '#ffb340' : '#5ce7cc') : '#1a242e'
        g.fillRect(38 + i * 13.7, 24, 9, 26)
      }
      g.textAlign = 'center'
      g.fillStyle = '#f3f8fb'
      g.font = '700 104px system-ui, sans-serif'
      g.fillText(kmh, 256, 154)
      g.font = '700 62px system-ui, sans-serif'
      g.fillStyle = '#5ce7cc'
      g.fillText(gear, 420, 146)
      g.fillStyle = '#7f93a3'
      g.font = '500 24px system-ui, sans-serif'
      g.fillText('km/h', 96, 142)
      g.fillStyle = '#39ff8f'
      if (left) g.fillText('◀', 24, 48)
      if (right) g.fillText('▶', 490, 48)
      this.dashMap.needsUpdate = true
    }
    // --- Tyre marks and smoke ---
    marks() {
      const n = (this.max = 900),
        g = new T.BufferGeometry()
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 12), 3))
      g.setAttribute('dark', new T.BufferAttribute(new Float32Array(n * 4), 1))
      const index = []
      for (let i = 0; i < n; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2)
      g.setIndex(index)
      this.trail = new T.Mesh(
        g,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
          uniforms: M.air,
          vertexShader: 'attribute float dark; varying float a,far; void main(){ a=dark; vec4 p=modelViewMatrix*vec4(position,1.); far=-p.z; gl_Position=projectionMatrix*p; }',
          fragmentShader: 'varying float a,far; uniform float haze; void main(){ gl_FragColor=vec4(.03,.03,.035,a*exp(-haze*haze*far*far)); }',
        }),
      )
      this.trail.frustumCulled = false
      this.trail.renderOrder = 33
      this.at = 0
      const s = new T.BufferGeometry(),
        m = 140
      s.setAttribute('position', new T.BufferAttribute(new Float32Array(m * 3), 3))
      s.setAttribute('look', new T.BufferAttribute(new Float32Array(m * 2), 2))
      this.puffs = Array.from({ length: m }, () => ({ life: 0 }))
      this.smoke = new T.Points(
        s,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { size: this.world.glow.material.uniforms.size, tone: { value: new T.Color() } },
          vertexShader: 'attribute vec2 look; varying float a; uniform float size; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; a=look.y*smoothstep(1.2,3.5,-p.z); gl_PointSize=min(420.,look.x*size/max(.5,-p.z)); }',
          fragmentShader: 'varying float a; uniform vec3 tone; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(tone,a*pow(max(0.,1.-r),1.5)); }',
        }),
      )
      this.smoke.frustumCulled = false
      this.smoke.renderOrder = 58
      this.world.group.add(this.trail, this.smoke)
    }
    clear() {
      this.trail.geometry.attributes.dark.array.fill(0)
      this.trail.geometry.attributes.dark.needsUpdate = true
      for (const w of this.wheels) w.last = null
      for (const p of this.puffs) p.life = 0
    }
    tracks(d, dt, m) {
      const cx = Math.cos(d.angle),
        cz = Math.sin(d.angle),
        g = this.trail.geometry,
        wet = this.world.wet
      for (const w of this.wheels) {
        const slide = w.skid
        if (slide < 0.12 || !dt) {
          w.last = null
          continue
        }
        const x = d.x + cx * w.x - cz * w.side * M.CAR.track/2,
          z = d.z + cz * w.x + cx * w.side * M.CAR.track/2,
          y = w.ground + .012,
          dark = slide * (d.offroad ? 0.25 : wet ? 0.18 : 0.62)
        const now = [x + cz * 0.12, y, z - cx * 0.12, x - cz * 0.12, y, z + cx * 0.12, dark]
        const l = w.last
        if (l && Math.hypot(l[0] - now[0], l[2] - now[2]) < 0.22) continue
        if (l && Math.hypot(l[0] - now[0], l[2] - now[2]) < 4) {
          const i = this.at++ % this.max
          g.attributes.position.array.set([l[0], l[1], l[2], l[3], l[4], l[5], now[0], y, now[2], now[3], y, now[5]], i * 12)
          g.attributes.dark.array.set([l[6], l[6], dark, dark], i * 4)
          for (const [a, k] of [[g.attributes.position, 12], [g.attributes.dark, 4]]) (a.addUpdateRange(i * k, k), (a.needsUpdate = true))
        }
        w.last = now
        if (slide > 0.45 && Math.random() < slide * 0.8) {
          const p = this.puffs[(this.next = ((this.next || 0) + 1) % this.puffs.length)]
          Object.assign(p, { x, y: y + 0.15, z, life: 1, vx: d.vx * 0.12 + Math.random() - 0.5, vz: d.vz * 0.12 + Math.random() - 0.5, a: slide * (d.offroad ? 0.3 : wet ? 0.2 : 0.28) })
        }
      }
      const s = this.smoke.geometry.attributes
      let any = false
      this.puffs.forEach((p, i) => {
        if (p.life <= 0) return s.look.setXY(i, 0, 0)
        any = true
        p.life -= dt * 0.75
        p.x += p.vx * dt
        p.z += p.vz * dt
        p.y += dt * 0.55
        s.position.setXYZ(i, p.x, p.y, p.z)
        s.look.setXY(i, 0.7 + (1 - p.life) * 3.4, Math.max(0, p.life) ** 1.4 * p.a)
      })
      this.smoke.visible = any
      s.position.needsUpdate = s.look.needsUpdate = any
      this.smoke.material.uniforms.tone.value.set(d.offroad ? '#b8a684' : this.world.view.night ? '#6b7486' : '#eceff1')
    }
    // --- One picture ---
    pose(d, dt, now) {
      const m = d.motion,
        night = this.world.view.night

      this.panes.visible=d.camera!=='driver'
      this.cockpit.visible=d.camera==='driver'
      const cx=Math.cos(d.angle),cz=Math.sin(d.angle)
      // Flat shader asphalt is at y=0. Elevated mesh decks sit .14 m above their reference line.
      const wheelHeight=(x,z)=>{
        const level=d.ground.height(x,z,d.level)??d.level
        const deck=d.view.graph.over(x,z,.12,true).some(o=>o.e.high && Math.abs(o.h-level)<.15)
        return level+(deck ? .14 : 0)
      }
      let front=0,rear=0
      for (const w of this.wheels) {
        const z=w.side*M.CAR.track/2
        w.ground=wheelHeight(d.x+cx*w.x-cz*z,d.z+cz*w.x+cx*z)
        if(w.front)front+=w.ground/2
        else rear+=w.ground/2
      }
      const pitch=Math.atan2(front-rear,M.CAR.a+M.CAR.b)
      const base=(front*M.CAR.b+rear*M.CAR.a)/(M.CAR.a+M.CAR.b)
      d.roadLift=base-d.y
      this.group.position.set(d.x,base,d.z)
      this.group.rotation.set(0,-d.angle,pitch,'YXZ')
      this.body.rotation.set(m.roll*.78,0,m.dive*.78)
      this.body.position.y=m.heave-Math.abs(m.roll)*.05
      this.wheels.forEach((w,i)=>{
        const state=m.tyres[i]
        w.skid=state.skid
        w.turn.rotation.y=-state.angle
        w.turn.position.y=M.CAR.wheel+Math.max(-.12,Math.min(.12,w.ground-base-w.x*Math.sin(pitch)))
        w.roll.rotation.z=-state.rotation
      })
      this.wheel.quaternion.setFromAxisAngle(this.column,-d.steer*12)
      const braking=(d.brake>.05 && d.forward>-.2)||d.hand||(d.gas && d.forward<-.2)
      this.lamps.brake.color.set(braking?'#ff553a':night?'#ff1429':'#e80a26')
      this.lamps.front.color.set(night?'#ffffff':'#def3ff')
      this.lamps.signal.color.set(d.blink && now%760<400?'#ffac14':'#520916')
      this.lamps.reverse.color.set(m.gear<0?'#ffffff':'#393e47')
      if(this.cockpit.visible)this.drawDash(Math.round(d.speed*3.6),m.gear<0?'R':d.speed<.3&&!d.gas?'N':m.gear,m.rpm,M.CAR.red,d.blink<0,d.blink>0)
      this.tracks(d,dt,m)
      return braking
    }
  }
  Object.assign(M,{MyCar})
})(globalThis.Metropolis,THREE)
