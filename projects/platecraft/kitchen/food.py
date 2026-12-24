# One pizza, two looks. real=1: like a photo. real=0: like a good game (rounder, cleaner, stronger colours)
from r import *
R=1.18
def srf(V,F,C,rough,coat,sss): return dict(V=np.asarray(V,float).reshape(-1,3),F=np.asarray(F),C=np.clip(np.asarray(C,float).reshape(-1,3),0,1),r=np.broadcast_to(np.ravel(rough),(np.asarray(V).reshape(-1,3).shape[0],)).copy(),c=np.broadcast_to(np.ravel(coat),(np.asarray(V).reshape(-1,3).shape[0],)).copy(),s=np.broadcast_to(np.ravel(sss),(np.asarray(V).reshape(-1,3).shape[0],)).copy())
def put(m,material): return mesh(m['V'],m['F'],m['C'],m['r'],m['c'],m['s'],material)
def polar(nr,na,edge_of,pw=1.9):
    a=np.arange(na)/na*TAU; s=1-(1-np.linspace(0,1,nr))**pw; s[0]=.0008; E=edge_of(a); return a[None],s[:,None]*E[None],E[None]
def pie(sauce,cheese,bake,real=1,nr=520,na=1500):
    k=1. if real else .35                      # how much fine roughness
    def ed(a): return R*(1+.018*np.sin(a*2+1)+.012*np.sin(a*3+4)+.012*k*(N(np.cos(a)*1.3+3,np.sin(a)*1.3+3,5,1)-.5)*2)
    a,d,edge=polar(nr,na,ed); X=d*np.cos(a); Y=d*np.sin(a); ca,sa=np.broadcast_to(np.cos(a),d.shape),np.broadcast_to(np.sin(a),d.shape)
    w=.245*(1+.28*(N(ca+4,sa+4,9,1.2)-.5)*2*(k**.5)); t=(d-(edge-w))/w
    big=N(X+3,Y+3,11,2.6,octv=4); mid=N(X+3,Y+3,12,7,octv=5); fine=N(X+3,Y+3,13,30,octv=5); pore=N(X+3,Y+3,14,75,octv=3)
    tube=np.sqrt(np.clip(1-np.abs(np.clip(t,0,1)*2-1)**2.3,0,1)); inn=t<.5; h=.045+.012*(big-.5); rimh=(.105+(.065 if real else .085)*bake)*(.72+.62*(big if real else .5+.45*(big-.5)))
    bd,bi=cells(X+5,Y+5,3,4.6); bl=np.clip(1-bd/(.20+.34*bi),0,1)**.6*(bi>(.55 if real else .74))*ss(.12,.4,t)*ss(1.,.72,t)*bake
    top=ss(-.12,.5,t); H=np.where(inn,h+rimh*top,(h+rimh)*tube)+bl*.03+(mid-.5)*.026*top*(.4+bake)*k+(fine-.5)*.007*k+(pore-.5)*.0022*k*k
    C=mix(hexc(0xeadbb9),hexc(0xf6ecd3),ss(.35,.7,mid)) if real else mix(hexc(0xf3dcae),hexc(0xfbeecb),ss(.3,.7,big))
    heat=(.30+.42*top+.5*(big-.5)+.5*k*(mid-.5)+.40*bl)*ss(-.35,.35,t); heat=np.where(t<-.1,.2,heat)*bake
    if real:
        C=mix(C,hexc(0xe6bf82),ss(.05,.3,heat)); C=mix(C,hexc(0xcf8c42),ss(.26,.62,heat)); C=mix(C,hexc(0x99531d),ss(.58,.92,heat+.22*(fine-.5))); C=mix(C,hexc(0x2e160c),ss(.84,1.12,heat+.42*bl+.3*(fine-.5)-.08)*.9); C*=(.9+.2*fine)[...,None]
    else:
        C=mix(C,hexc(0xf0b659),ss(.05,.32,heat)); C=mix(C,hexc(0xdf8a2c),ss(.30,.66,heat)); C=mix(C,hexc(0xa9551b),ss(.70,.95,heat)*.8)
    rough=.60+.2*fine if real else np.full_like(d,.52); coat=np.zeros_like(d)+(0 if real else .12); sss=np.full_like(d,.12)
    if sauce:
        lim=edge-w*(.98+.30*k*(N(ca*2+8,sa*2+8,21,1.6)-.5)+(.06*np.sin(a*7) if not real else 0)); m=ss(.03,-.03,d-lim+.05*k*(mid-.5)); pulp=N(X+7,Y+7,22,15,octv=5); lum=N(X+7,Y+7,23,5)
        if real:
            S=mix(hexc(0x9d1606),hexc(0xc9330d),ss(.3,.75,pulp)); S=mix(S,hexc(0x6d0f05),ss(.6,.85,lum)*.3*(1+bake)); sp,si=cells(X+9,Y+9,8,34); S=mix(S,hexc(0xe08a3a),ss(.16,.06,sp)*(si>.86)); S=mix(S,hexc(0x2d3a10),ss(.2,.1,sp)*((si>.4)&(si<.47)))
        else:
            S=mix(hexc(0xc8200c),hexc(0xe8431a),ss(.25,.75,lum)); sp,si=cells(X+9,Y+9,8,13); S=mix(S,hexc(0x3f6b1c),ss(.13,.09,sp)*(si>.78))
        if real and sauce==2: S=mix(hexc(0xf3e6c6),hexc(0xfff8e4),ss(.3,.75,pulp)); sp,si=cells(X+9,Y+9,8,30); S=mix(S,hexc(0x5c6a2a),ss(.2,.1,sp)*(si>.86)); S=mix(S,hexc(0xe0b878),bake*ss(.6,.85,lum)*.6)
        if real and sauce==3: S=mix(hexc(0x35581a),hexc(0x6d9434),ss(.3,.75,pulp)); sp,si=cells(X+9,Y+9,8,26); S=mix(S,hexc(0xe3cf92),ss(.24,.12,sp)*(si>.74)); S=mix(S,hexc(0x26401a),ss(.2,.1,sp)*(si<.2))
        H=H+m*(.014+.024*k*(pulp-.5)+(.014 if real else .03)*(lum-.5)); C=mix(C,S,m); rough=rough*(1-m)+m*(.38+.25*(1-pulp) if real else .28); coat=np.maximum(coat,m*(.28 if real else .7)); sss=sss*(1-m)+m*.22
    if cheese:
        rr=np.random.default_rng(4); f=np.zeros_like(d); P=[]
        for j in range(400):
            q=rr.random()*TAU; e=math.sqrt(rr.random())*.80; p=np.array((math.cos(q)*e,math.sin(q)*e))
            if all(np.hypot(*(p-o))>.30 for o in P): P.append(p)
        if bake>.5:
            for p in P: s=rr.uniform(.175,.25) if real else rr.uniform(.15,.215); f+=np.exp(-((X-p[0])**2+(Y-p[1])**2)/(s*s*.62))
            f=f*ss(.05,-.07,d-(edge-w*.90)); f+=(.40*(N(X+2,Y+2,31,5)-.5)+.2*(N(X+2,Y+2,32,14)-.5))*(1 if real else .55); m=ss(.34,.52 if real else .46,f); th=np.clip(f-.34,0,1.3)
            wave=N(X+6,Y+6,33,6,octv=4); bub,bi2=cells(X+4,Y+4,17,8.5 if real else 5.5); bump=np.clip(1-bub/(.25+.4*bi2),0,1)**.55*(bi2>(.5 if real else .7))
            H=H+m*((.022 if real else .045)+(.04 if real else .05)*np.tanh(th*1.6)+.03*k*(wave-.5)+.02*bump)
            if real:
                K=mix(hexc(0xf2cb7e),hexc(0xfff0c8),ss(.1,.75,th+.3*(wave-.5))); K=mix(K,hexc(0xe88a35),ss(.30,.02,th)*.55); br=.50*bump+.9*(wave-.46)+.55*(N(X+1,Y+1,34,3)-.5)+.30*(fine-.5); K=mix(K,hexc(0xe8a848),ss(.12,.40,br)*.8); K=mix(K,hexc(0xb0641f),ss(.42,.68,br)*.8); K=mix(K,hexc(0x5a290d),ss(.68,.92,br+.2*(pore-.5))*.75)
                rough=rough*(1-m)+m*(.29+.3*ss(.3,.6,br)); coat=coat*(1-m)+m*.36
            else:
                K=mix(hexc(0xffc64f),hexc(0xffe7a0),ss(.05,.7,th)); K=mix(K,hexc(0xf0962c),ss(.35,.75,bump)*.75); rough=rough*(1-m)+m*.30; coat=coat*(1-m)+m*.55
        else:
            for i,p in enumerate(P):
                an=rr.random()*TAU; u=(X-p[0])*math.cos(an)+(Y-p[1])*math.sin(an); v=-(X-p[0])*math.sin(an)+(Y-p[1])*math.cos(an); q=np.hypot(u/rr.uniform(.13,.17),v/rr.uniform(.10,.13))+.5*k*(N(X+2+i,Y+2,31,6)-.5); f=np.maximum(f,1.2-q)
            m=ss(.18,.24,f); th=np.clip(f-.18,0,1); H=H+m*(.012+.055*np.sqrt(np.clip(th*2.2,0,1))+.012*k*(N(X,Y,37,9)-.5)); K=mix(hexc(0xf4ecd9),hexc(0xfffaf0),ss(0,.5,th)); rough=rough*(1-m)+m*.34; coat=coat*(1-m)+m*.4
            m=m*1.
        C=mix(C,K,m); sss=sss*(1-m)+m*.45
    H=np.maximum(H,.0); V=np.stack([X,Y,H],-1); F=quads(nr,na,True)
    return srf(V,F,C,rough,coat,sss),(lambda x,y:0)
# --- things on top ---
def star(rf,t,e,colour,disp=None,nr=30,na=120,ne=7,under=True):
    """a flat piece with outline rf(angle), thickness t, rounded edge e. colour(x,y,a,s)->C,rough,coat,sss"""
    a=np.arange(na)/na*TAU; r=rf(a); rows=[]
    for s in np.linspace(.004,1,nr): rows.append(((r-e)*s,np.full(na,t),np.full(na,s)))
    for p in np.linspace(0,math.pi*(.95 if under else .5),ne+1)[1:]: rows.append((r-e+e*math.sin(p),np.full(na,t-e+e*math.cos(p)) if t>e else np.full(na,t*.5+t*.5*math.cos(p)),np.full(na,1.+p/math.pi)))
    rr=np.array([q[0] for q in rows]); Z=np.array([q[1] for q in rows]); S=np.array([q[2] for q in rows]); A=np.broadcast_to(a,rr.shape); X=rr*np.cos(A); Y=rr*np.sin(A)
    if disp is not None: Z=Z+disp(X,Y,A,np.minimum(S,1))
    C,ro,co,ss_=colour(X,Y,A,S); return srf(np.stack([X,Y,Z],-1),quads(len(rows),na,True),C,ro,co,ss_)
def sweep(P,sec,colour,closed=False):
    """a ribbon: section (m x 2: across, up) along a path (n x 3)"""
    P=np.asarray(P,float); n=len(P); T=np.roll(P,-1,0)-np.roll(P,1,0) if closed else np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; U=np.array((0,0,1.)); B=np.cross(T,U); B/=np.linalg.norm(B,axis=1)[:,None]; W=np.cross(B,T)
    sec=np.asarray(sec(np.linspace(0,1,n)) if callable(sec) else np.broadcast_to(sec,(n,*np.shape(sec)))); m=sec.shape[1]; V=P[:,None]+B[:,None]*sec[...,0:1]+W[:,None]*sec[...,1:2]
    u,v=np.meshgrid(np.linspace(0,1,n),np.arange(m)/m,indexing='ij'); j,i=np.mgrid[0:n if closed else n-1,0:m]; F=np.stack([j*m+i,j*m+(i+1)%m,((j+1)%n)*m+(i+1)%m,((j+1)%n)*m+i],-1).reshape(-1,4)[:,::-1]
    C,ro,co,s_=colour(V[...,0],V[...,1],V[...,2],u,v); return srf(V,F,C,ro,co,s_)
def pepperoni(i,b,real):
    k=1 if real else .3; r0=.158 if real else .172
    rf=lambda a: r0*(1+.02*np.sin(2*a+i)+.02*k*np.sin(5*a+i*2)); cup=(.024+.009*math.sin(i*2.1))*b
    def disp(x,y,a,s): return cup*s**2.6*(1+.45*np.sin(2*a+i*1.3))+.0045*k*(N(x+i,y+3,41,26)-.5)*2
    def col(x,y,a,s):
        f,fi=cells(x+i*3+4,y+6,43,30 if real else 15); g=N(x+i,y+8,42,30); C=mix(hexc(0x9c1f12),hexc(0xb93420),ss(.3,.7,g)) if real else mix(hexc(0xc62a18),hexc(0xd93b22),ss(.3,.7,g)); C=mix(C,hexc(0xe9a184) if real else hexc(0xf5a184),ss(.34,.18,f)*(fi>.52)*(.85-.35*b)); C=mix(C,hexc(0x5b0f08),ss(.35,.2,f)*(fi<.16)*.7*k)
        C=mix(C,hexc(0x70160b) if real else hexc(0x9d1d10),ss(.86,1.02,s)*(.5+.4*b)); C=mix(C,hexc(0x3a0f07),ss(.93,1.0,s)*ss(.3,.75,.5+.5*np.sin(2*a+i*1.3))*b*(.8 if real else .35)); return C,.30+.18*g,.25+.5*b,np.full_like(x,.14)
    return star(rf,.028 if real else .044,.012 if real else .020,col,disp,nr=44,na=140)
def mushroom(i,b,real):
    # half outline of a sliced champignon, seen from the middle
    def rf(a):
        c,s=np.cos(a),np.sin(a); cap=.150/np.power(np.abs(c/1.12)**2.6+np.abs(np.maximum(s,0)/.86)**2.2+1e-9,1/2.4); q=np.maximum(-s,0); stem=np.where(s<0,np.minimum(.055/np.maximum(np.abs(c),1e-3),.150/np.maximum(q,1e-3)),9); low=np.where(s<0,.030/np.maximum(q,1e-3)+0*.0,9); capd=np.where(s<0,np.minimum(cap,np.maximum(low,0)),cap)
        r=np.where(s<0,np.maximum(np.where(np.abs(c)>.0,capd,0),stem),cap); r=np.minimum(r,.17); kk=np.array([1,2,3,2,1.])/9; r=np.convolve(np.r_[r[-2:],r,r[:2]],kk,'valid'); return r*(.92+.12*((i*7)%5)/5)*(1-.08*b)
    k=1 if real else .3
    def disp(x,y,a,s): return (.012+.02*b)*np.sin(x*14+i)*s+.004*k*(N(x+i,y,45,24)-.5)*2
    def col(x,y,a,s):
        g=N(x*.6+i,y*3+4,44,16); C=mix(hexc(0xefe3cd),hexc(0xfbf4e6),g); C=mix(C,hexc(0xd9a860) if real else hexc(0xeac07c),b*ss(.25,.75,g*.6+.4*s)*.75); gill=ss(.012,.0,np.abs(y+.004+.5*x*x*5-.03*0)-.012)*ss(.13,.10,np.abs(x))*ss(.045,.055,np.abs(x)); C=mix(C,hexc(0x6b4a33),gill*.8)
        C=mix(C,hexc(0xb58a5c) if real else hexc(0xc79a66),ss(.97,1.06,s)*ss(-.02,.03,y)*.85); return C,.55-.2*b+.1*g,.15+.25*b,np.full_like(x,.25)
    return star(rf,.034 if real else .05,.012 if real else .019,col,disp,nr=34,na=170)
def ring(i,ro,rin,h,colour,sq=.7,n=64,m=22,wob=0,cut=0,z=0):
    q=np.arange(m)/m*TAU; p=2.8; c,s=np.cos(q),np.sin(q); l=(np.abs(c)**p+np.abs(s)**p)**(-1/p); sec=np.stack([c*l*(ro-rin)/2,s*l*h/2],-1); a=np.linspace(0,TAU*(1-cut),n,endpoint=bool(cut)); rm=(ro+rin)/2*(1+wob*np.sin(2*a+i)+wob*.6*np.sin(3*a+i*2)); P=np.stack([rm*np.cos(a),rm*np.sin(a),np.full(n,h/2+z)+wob*.1*np.sin(a+i)],-1)
    if cut:
        f=lambda u: sec[None]*np.clip(np.minimum(u,1-u)*14+.12,0,1)[:,None,None]**.5; return sweep(P,f,colour)
    return sweep(P,sec,colour,True)
def olive(i,b,real):
    def col(x,y,z,u,v):
        g=N(x+i,y+2,46,30); C=mix(hexc(0x17131a),hexc(0x2c2227),g); d=np.hypot(x,y); C=mix(C,hexc(0x4a3a33),ss(.045,.038,d)*.6); return C,.24+.15*g,np.full_like(x,.55),np.full_like(x,.05)
    s=.95+.1*((i*3)%4)/4; return ring(i,.072*s*(1 if real else 1.12),.034*s,.042 if real else .055,col)
def pepper(i,b,real):
    def col(x,y,z,u,v):
        g=N(x*2+i,y*2,47,12); out=ss(.10,.55,.5+.5*np.cos(v*TAU)); C=mix(hexc(0x79ad3c),hexc(0x226518) if real else hexc(0x349326),out); C=mix(C,hexc(0x6f7a2a),b*.3); C=mix(C,hexc(0x3b2a12),b*ss(.62,.8,g)*out*.6*(1 if real else .3)); return C,.26+.12*g,.35+.3*out,np.full_like(x,.2)
    return ring(i,  .188+.02*math.sin(i*3),.140+.02*math.sin(i*3),.052 if real else .062,col,wob=.11,cut=.42+.12*math.sin(i*2),n=70)
def onion(i,b,real):
    def col(x,y,z,u,v):
        g=N(x*2+i,y*2,48,12); out=ss(.35,.9,.5+.5*np.cos(v*TAU)); C=mix(hexc(0xf3dfe6),hexc(0x8d2459) if real else hexc(0xb0306f),out); C=mix(C,hexc(0xb98a4e),b*.35*ss(.4,.7,g)); return C,.28+.1*g,.4*np.ones_like(x),np.full_like(x,.4)
    s=.12+.055*((i*5)%7)/7; return ring(i,s,s-.017,.036 if real else .046,col,wob=.08,cut=.0 if i%3==0 else .35+.1*math.sin(i),n=70)
def tomato(i,b,real):
    r0=.118*(1+.06*math.sin(i*2)); k=1 if real else .4
    def pocket(x,y):
        a=np.arctan2(y,x)+i; d=np.hypot(x,y); s=np.abs(((a/TAU*3)%1)-.5)*2; return ss(.86,.62,s)*ss(.80,.66,d/r0)*ss(.24,.38,d/r0)
    def disp(x,y,a,s): p=pocket(x,y); f,fi=cells(x*1+i*2+3,y+3,50,30); return -.012*p+.010*ss(.42,.1,f)*(fi>.35)*p+.004*k*(N(x+i,y,49,20)-.5)+.012*s*s*b
    def col(x,y,a,s):
        p=pocket(x,y); g=N(x+i,y,49,14); f,fi=cells(x*1+i*2+3,y+3,50,30); C=mix(hexc(0xd8361b),hexc(0xee5a2f),ss(.3,.7,g)); C=mix(C,hexc(0xb5200d) if real else hexc(0xc92a12),p*.8); C=mix(C,hexc(0xf3d48a),ss(.30,.18,f)*(fi>.35)*p); C=mix(C,hexc(0xbb1a0c),ss(.88,1.,s)); C=mix(C,hexc(0x5e1a0a),b*ss(.6,.9,g)*ss(.6,1.,s)*.6*k); return C,.20+.1*g,np.full_like(x,.6),np.full_like(x,.3)
    return star(lambda a:r0*(1+.015*np.sin(3*a+i)),.036 if real else .05,.014,col,disp,nr=40,na=130)
def basil(i,b,real):
    L=.150*(1+.18*math.sin(i*1.7))
    def rf(a):
        # pointed oval
        c,s=np.cos(a),np.sin(a); w=.60+.06*math.sin(i); r=L/np.sqrt(c*c+(s/w)**2); return r*(1+.20*np.maximum(c,0)**14+.05*np.maximum(-c,0)**10)*(1+.02*np.sin(9*a+i))
    k=1 if real else .5
    def vein(x,y): u=np.abs(y)*1.15-x*.72; q=np.abs((u/.036)%1-.5)*2; return np.maximum(ss(.010,.002,np.abs(y)),ss(.80,.97,q)*.7*ss(.0,.02,np.abs(y)))
    def disp(x,y,a,s): return .040*(np.abs(y)/L)**1.3*(1.2-.4*b)-.022*(x/L)**2*(1+.6*math.sin(i))+.012*np.sin(x*26+i)*np.abs(y)/L-.007*vein(x,y)+.010*k*(N(x+i,y,52,12)-.5)+.03
    def col(x,y,a,s):
        v=vein(x,y); g=N(x+i,y,51,14); C=mix(hexc(0x2c6b1c),hexc(0x4c9a2c),ss(.25,.75,g)) if real else mix(hexc(0x3b9a26),hexc(0x62bf3a),ss(.25,.75,g)); C=mix(C,hexc(0x9ccb62),v*.5); C=mix(C,hexc(0x26401a),b*.45*ss(.5,1.,s)*(1 if real else .4)); return C,.34+.12*g,np.full_like(x,.25),np.full_like(x,.25)
    return star(rf,.008 if real else .016,.004 if real else .008,col,disp,nr=40,na=140)
KINDS=dict(pepperoni=pepperoni,mushroom=mushroom,olive=olive,pepper=pepper,onion=onion,tomato=tomato,basil=basil)
def turn(m,a,x=0,y=0,z=0,tip=0):
    V=m['V'].copy(); c,s=math.cos(a),math.sin(a); V=np.stack([V[:,0]*c-V[:,1]*s+x,V[:,0]*s+V[:,1]*c+y,V[:,2]+z],-1); return {**m,'V':V}
