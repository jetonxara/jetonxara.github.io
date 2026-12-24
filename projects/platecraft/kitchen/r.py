# Realistic food: shapes and colours worked out with numpy, light worked out by Cycles.
import bpy, numpy as np, math, sys, time
from scipy.ndimage import zoom, gaussian_filter, map_coordinates
TAU=2*math.pi
_c={}
def grid(seed,n=1024,cells=8,octv=6,gain=.5):
    k=(seed,n,cells,octv,gain)
    if k in _c: return _c[k]
    r=np.random.default_rng(seed); out=np.zeros((n,n),np.float32); a=1; s=0
    for o in range(octv):
        c=int(cells*2**o)
        if c>n//2: break
        g0=r.random((c,c)).astype(np.float32); p=3; q=n//c if n%c==0 else n/c; z=zoom(np.pad(g0,p,mode='wrap'),n/c,order=3,grid_mode=True,mode='grid-constant')[int(p*n/c):int(p*n/c)+n,int(p*n/c):int(p*n/c)+n]; out+=a*z; s+=a; a*=gain
    out/=s; out=(out-out.mean())/(out.std()*4)+.5; _c[k]=out; return out
def N(x,y,seed=1,scale=1.,cells=8,octv=6,gain=.5):     # smooth noise 0..1 at points; one "cell" is 1/scale long
    g=grid(seed,1024,cells,octv,gain); f=scale*1024/cells
    return map_coordinates(g,[(np.asarray(y)*f)%1024,(np.asarray(x)*f)%1024],order=1,mode='wrap')
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def mix(a,b,t): t=np.asarray(t)[...,None]; return a*(1-t)+b*t
def hexc(h): c=np.array([h>>16&255,h>>8&255,h&255])/255; return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def cells(x,y,seed,scale):       # distance to scattered points, and each point's own number
    r=np.random.default_rng(seed); n=64; P=r.random((n,n,2)); I=r.random((n,n)); X=x*scale; Y=y*scale; i=np.floor(X).astype(int); j=np.floor(Y).astype(int); d=np.full(X.shape,9.); k=np.zeros(X.shape)
    for a in (-1,0,1):
        for b in (-1,0,1):
            p=P[(j+b)%n,(i+a)%n]; q=np.hypot(i+a+p[...,0]-X,j+b+p[...,1]-Y); m=q<d; d=np.where(m,q,d); k=np.where(m,I[(j+b)%n,(i+a)%n],k)
    return d,k
def clear():
    for o in list(bpy.data.objects):
        if o.type=='MESH': bpy.data.objects.remove(o,do_unlink=True)
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
def scene(px=900,span=2.7,spp=96,tilt=52):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=8; c.adaptive_threshold=.02
    s.render.film_transparent=True; s.render.resolution_x=s.render.resolution_y=px; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.view_settings.exposure=.35
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=span; o=bpy.data.objects.new('c',cam); t=math.radians(tilt); o.location=(0,-6*math.cos(t),6*math.sin(t)); o.rotation_euler=(math.pi/2-t,0,0); s.collection.objects.link(o); s.camera=o
    def area(loc,size,power,col=(1,1,1)):
        l=bpy.data.lights.new('l','AREA'); l.energy=power; l.size=size; l.color=col; q=bpy.data.objects.new('l',l); q.location=loc; from mathutils import Vector; q.rotation_euler=(Vector((0,0,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); s.collection.objects.link(q)
    area((-2.6,3.2,3.6),2.2,330,(1,.955,.89)); area((3.6,.6,2.6),3.,60,(.93,.96,1)); area((0,-4.5,2.6),3.5,46,(1,.98,.95))
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.8,.9,1); w.node_tree.nodes['Background'].inputs[1].default_value=.28
    return s
_m={}
def mat(sss=.1,sssr=(.05,.025,.012),coat=0,coat_rough=.12,spec=.5):
    m=bpy.data.materials.new('m'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; a=nt.nodes.new('ShaderNodeVertexColor'); a.layer_name='Col'; q=nt.nodes.new('ShaderNodeVertexColor'); q.layer_name='Pro'; sp=nt.nodes.new('ShaderNodeSeparateColor'); L=nt.links.new
    L(a.outputs[0],b.inputs['Base Color']); L(q.outputs[0],sp.inputs[0]); L(sp.outputs[0],b.inputs['Roughness']); L(sp.outputs[1],b.inputs['Coat Weight']); L(sp.outputs[2],b.inputs['Subsurface Weight'])
    b.inputs['Subsurface Radius'].default_value=sssr; b.inputs['Subsurface Scale'].default_value=1; b.inputs['Coat Roughness'].default_value=coat_rough; b.inputs['Specular IOR Level'].default_value=spec
    return m
def mesh(V,F,col,rough,coat,sss,material,name='o'):
    me=bpy.data.meshes.new(name); V=np.asarray(V,np.float32).reshape(-1,3); F=np.asarray(F,np.int32); n=F.shape[1]
    me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,n,dtype=np.int32)); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool)); me.update(calc_edges=True)
    def attr(nm,c): a=me.color_attributes.new(nm,'FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.concatenate([c,np.ones((len(V),1))],1).astype(np.float32).ravel())
    B=lambda v:np.broadcast_to(np.asarray(v,np.float32),(len(V),)).reshape(-1)
    attr('Col',np.clip(np.asarray(col).reshape(-1,3),0,1)); attr('Pro',np.stack([B(np.ravel(rough) if np.ndim(rough) else rough),B(np.ravel(coat) if np.ndim(coat) else coat),B(np.ravel(sss) if np.ndim(sss) else sss)],1))
    me.materials.append(material); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); return o
def quads(ny,nx,wrap=False):
    j,i=np.mgrid[0:ny-1,0:nx if wrap else nx-1]; a=j*nx+i; b=j*nx+(i+1)%nx; return np.stack([a,b,b+nx,a+nx],-1).reshape(-1,4)
def ground(z=0,size=8):
    bpy.ops.mesh.primitive_plane_add(size=size,location=(0,0,z)); o=bpy.context.object; o.is_shadow_catcher=True; return o
def render(path):
    bpy.context.scene.render.filepath=path; t=time.time(); bpy.ops.render.render(write_still=True); print(path,round(time.time()-t,1),'s',flush=True)
