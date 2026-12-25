// Low-floor urban bus. Fleet instances are recycled in camera range.
;(function(M,T){
 class CityBus {
   constructor(world){this.world=world;this.pool=[]}
   begin(){this.used=0;for(const b of this.pool)b.group.visible=false}
   build(){
     const group=new T.Group(),glass='#182635',rim='#bfc5c9',trim='#20262c',body='#eae9dc'
     const paint=new T.MeshStandardMaterial({color:'#23a776',roughness:.37,metalness:.36})
     const lights=new T.MeshBasicMaterial({color:'#b72823'})
     const geometry=[],batches=new Map()
     function part(g,x,y,z,color){
       g.translate(x,y,z)
       if(!batches.has(color))batches.set(color,[])
       batches.get(color).push(g)
     }
     const bar=(x,y,z,l,h,w,c)=>part(new T.BoxGeometry(l,h,w),x,y,z,c)
     bar(0,1.55,0,10.58,2.4,2.41,body)
     bar(0,1.93,0,10.65,1.33,2.44,glass)
     bar(0,.69,0,10.63,.63,2.44,paint)
     bar(0,1.22,0,10.61,.075,2.45,paint)
     bar(0,2.71,0,10.56,.14,2.45,paint)
     bar(-.44,2.842,0,7.8,.17,2.16,'#d5dbdd')
     bar(-2.7,3.02,0,2.98,.28,1.88,'#c0c7c8')
     for(let j=0;j<8;j++)bar(-3.8+j*.31,3.168,0,.17,.016,1.57,'#505966')
     for(const s of [-1,1]){
       for(let j=0;j<9;j++)bar(-5.09+j*1.22,1.94,1.23*s,.055,1.33,.03,trim)
       bar(.06,2.26,1.237*s,10.32,.04,.019,'#698296')
       bar(5.08,2.34,s*1.36,.06,.06,.32,trim)
       bar(5.07,2.15,s*1.49,.19,.41,.12,trim)
       for(const x of [-3.26,3.29]){
         for(const [r,off,col] of [[.508,1.16,'#0e1118'],[.32,1.266,rim],[.183,1.279,'#646d75'],[.092,1.298,trim]]){
           part(new T.CylinderGeometry(r,r,r>.45?.235:.034,28).rotateX(Math.PI/2),x,.505,off*s,col)
         }
       }
       bar(-5.349,.858,.996*s,.05,.36,.189,lights)
       bar(5.36,.796,.92*s,.046,.18,.41,'#ffffff')
       bar(-5.34,1.17,.87*s,.042,.083,.4,'#ffb635')
     }
     for(const x of [-4.55,-.18,4.47]){
       bar(x,1.39,1.259,1.12,2.16,.039,trim)
       for(const k of [-1,1]){
         bar(x+k*.26,1.47,1.289,.437,1.85,.019,'#334553')
         bar(x+k*.26,1.22,1.303,.437,.064,.019,'#ebaf34')
       }
     }
     for(let j=0;j<5;j++)bar(-5.333,1.31+j*.074,0,.04,.037,1.99,trim)
     bar(5.345,.46,0,.056,.18,2.39,trim)
     bar(-5.367,.45,0,.066,.16,2.38,trim)
     bar(-5.353,.67,0,.035,.15,.56,'#fff3ba')
     for(const [c,gs] of batches){
       const g=new T.BufferGeometry()
       for(const attr of ['position','normal']){
         const data=[]
         for(const item of gs){const a=item.attributes[attr];for(const i of item.index.array)data.push(a.getX(i),a.getY(i),a.getZ(i))}
         g.setAttribute(attr,new T.Float32BufferAttribute(data,3))
       }
       const mesh=new T.Mesh(g,typeof c==='string'?new T.MeshStandardMaterial({color:c,roughness:c===glass?.17:.63,metalness:c===glass?.5:.14}):c)
       group.add(mesh)
     }
     const face=document.createElement('canvas');face.width=512;face.height=80
     const map=new T.CanvasTexture(face);map.colorSpace=T.SRGBColorSpace
     const sign=new T.MeshBasicMaterial({map})
     for(const s of [-1,1]){
       const m=new T.Mesh(new T.PlaneGeometry(2.17,.34),sign)
       m.rotation.y=s*Math.PI/2;m.position.set(s*5.36,2.39,0);group.add(m)
     }
     this.world.group.add(group)
     return {group,paint,lights,face,map}
   }
   put(c,x,y,z,heading,tilt,brake){
     if(this.used>=14)return false
     const o=this.pool[this.used] ||= this.build()
     this.used++
     o.group.visible=true;o.group.position.set(x,y,z);o.group.rotation.set(0,-heading,tilt,'YXZ')
     o.lights.color.set(brake?'#ff3421':'#93131b')
     const r=window.TRANSIT.routes[c.service?.route],text=r?r[0]+'   '+c.service.head:'TIRANA'
     if(o.label!==text){
       o.label=text;o.paint.color.set(r?.[2]||'#138469')
       const g=o.face.getContext('2d');g.fillStyle='#0c111a';g.fillRect(0,0,512,80)
       g.fillStyle='#ffc453';g.textBaseline='middle';g.textAlign='center';g.font='bold 56px monospace'
       g.fillText(text,256,42,486);o.map.needsUpdate=true
     }
     return true
   }
 }
 M.CityBus=CityBus
})(window.Metropolis,THREE)
