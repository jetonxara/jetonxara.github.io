# More things to eat: 14 toppings, burger layers, bowls
from food import *
import food
def join(L):
    o=0; Fs=[]
    for m in L: Fs.append(m['F']+o); o+=len(m['V'])
    return {'V':np.concatenate([m['V'] for m in L]),'F':np.concatenate(Fs),**{k:np.concatenate([m[k] for m in L]) for k in'Crcs'}}
def scale(m,s): return {**m,'V':m['V']*np.array(s)}
def tilt(m,ax,a):
    V=m['V']; c,s=math.cos(a),math.sin(a); x,y,z=V.T
    return {**m,'V':np.stack([x,y*c-z*s,y*s+z*c],-1) if ax=='x' else np.stack([x*c+z*s,y,-x*s+z*c],-1)}
def sup(rx,ry,rz,p,col,disp=None,nr=26,na=44):
    """rounded box or ball standing on the ground. p=2 ball, p=6 almost a box"""
    t=np.linspace(-math.pi/2+.05,math.pi/2-.05,nr)[:,None]; a=(np.arange(na)/na*TAU)[None]; f=lambda c,e: np.sign(c)*np.abs(c)**e; e=2/p
    x=f(np.cos(t),e)*f(np.cos(a),e); y=f(np.cos(t),e)*f(np.sin(a),e); z=f(np.sin(t),e)*np.ones_like(a); k=(np.linspace(0,1,8)[:-1]**.8)[:,None]; x=np.concatenate([x[:1]*k,x,x[-1:]*k[::-1]]); y=np.concatenate([y[:1]*k,y,y[-1:]*k[::-1]]); z=np.concatenate([0*k+z[:1],z,0*k+z[-1:]]); nr=len(x); d=1+(disp(x*rx,y*ry,z*rz) if disp is not None else 0)
    X,Y,Z=x*rx*d,y*ry*d,z*rz*d; C,ro,co,s=col(X,Y,Z); return srf(np.stack([X,Y,Z+rz],-1),quads(nr,na,True),C,ro,co,s)
one=np.ones_like
def ham(i,b,real=1):
    rf=lambda a:.165*(1+.09*np.sin(2*a+i)+.07*np.sin(3*a+i*2)+.025*np.sin(9*a+i))
    def disp(x,y,a,s): return .030*np.sin(x*20+i)*np.cos(y*13+i*2)*s+.028*s**3*np.sin(4*a+i)+.02+.002*N(x,y+i,61,40)
    def col(x,y,a,s): g=N(x+i,y,62,9); f=N(x+i,y,63,30); C=mix(hexc(0xe08f86),hexc(0xf0aca0),ss(.3,.7,g)); C=mix(C,hexc(0xf6cfc2),ss(.62,.8,f)*.6); C=mix(C,hexc(0xf3ddcc),ss(.90,.97,s)*.8); C=mix(C,hexc(0xb5533f),b*ss(.6,1,s)*.55); return C,.36+.1*f,.22*one(x),.25*one(x)
    return star(rf,.014,.005,col,disp,nr=44,na=170)
def bacon(i,b,real=1):
    n=80; u=np.linspace(-1,1,n); P=np.stack([u*.19,.012*np.sin(u*5+i),.030+.024*np.sin(u*8.5+i*1.7)],-1); w=.046; sec=np.array([[-w,-.006],[-w*.5,-.007],[0,-.007],[w*.5,-.007],[w,-.006],[w,.006],[w*.6,.008],[w*.2,.008],[-w*.2,.008],[-w*.6,.008],[-w,.006]]); 
    # finer across, so that the stripes are sharp
    q=np.linspace(0,1,33); top=np.stack([-w+2*w*q,.007*one(q)],-1); sec=np.concatenate([top[::-1],top*np.array([1,-1])])
    def col(x,y,z,u,v):
        t=np.broadcast_to(sec[None,:,0]/w,x.shape); g=t+.35*(N(u*1.2+i,v*.2,64,3)-.5); f=N(x+i,y,65,40); fat=ss(.10,.02,np.abs(g+.45))+ss(.13,.03,np.abs(g-.25))+ss(.80,.92,g); C=mix(hexc(0xa8301f),hexc(0x7c1a12),ss(.3,.7,f)); C=mix(C,hexc(0xf0c9a4),np.clip(fat,0,1)*.92); C=mix(C,hexc(0x5e210f),b*.4*ss(.4,.7,f)); return C,.3+.15*f,.45*one(x),.12*one(x)
    return sweep(P,lambda u: sec[None]*np.stack([np.clip(np.minimum(u,1-u)*60,.85,1),np.clip(np.minimum(u,1-u)*60,.02,1)],-1)[:,None],col)
def chicken(i,b,real=1):
    L=[]
    for k in range(2):
        def disp(x,y,z,k=k): return .16*(N(x+i+k,y+z,66,9)-.5)*2+.05*(N(x*3+i,y+z+k,67,14)-.5)*2
        def col(x,y,z,k=k):
            g=N(x*2+i+k,y+z,68,12); C=mix(hexc(0xe9c48d),hexc(0xd59a55),ss(.3,.7,g)); m=np.abs(((x+y*.35)/.045+i*.3)%1-.5)*2; C=mix(C,hexc(0x4b2410),ss(.62,.86,m)*ss(.2,.7,z/.05)*.85); C=mix(C,hexc(0xb06a2c),b*.3*g); return C,.42+.15*g,.25*one(x),.18*one(x)
        L.append(turn(sup(.105-.02*k,.055,.040,3,col,disp,40,70),k*1.1+.2,(-.055,.075)[k],(.045,-.055)[k]))
    return join(L)
def prawn(i,b,real=1):
    n=70; a=np.linspace(-.4,4.0,n); R0=.085; P=np.stack([R0*np.cos(a)*(1+.1*a/4),R0*np.sin(a)*1.05,.040-.004*a],-1); q=np.arange(22)/22*TAU
    def sec(u): r=.044*(1-.62*u)*(1+.055*np.abs(np.sin(u*19)))*np.sqrt(np.clip(1-np.clip(1-u*9,0,1)**2,.0004,1)); return np.stack([r[:,None]*np.cos(q)[None],r[:,None]*np.sin(q)[None]],-1)
    def col(x,y,z,u,v): g=N(x*2+i,y*2,69,14); out=.5+.5*np.cos(v*TAU); band=np.abs(np.sin(u*19)); C=mix(hexc(0xf9d9c4),hexc(0xf08a5e),ss(.35,.95,out*.8+.25*g)*(.55+.45*band)); C=mix(C,hexc(0xe2603a),ss(.8,1.,u)*.7); return C,.26+.1*g,.5*one(x),.3*one(x)
    L=[sweep(P,sec,col)]
    for s in(-1,1):
        t=star(lambda a:.055/np.sqrt(np.cos(a)**2+(np.sin(a)/.38)**2),.007,.003,lambda x,y,a,s:(mix(hexc(0xe2603a),hexc(0xb93c22),ss(.4,1,s)),.3*one(x),.5*one(x),.2*one(x)),nr=10,na=40); L.append(turn(t,4.0+1.57+s*.42,P[-1][0]-.045*math.sin(4.0+s*.42),P[-1][1]+.045*math.cos(4.0+s*.42),.016+.006*s))
    return join(L)
def salmon(i,b,real=1):
    def disp(x,y,z): return .05*(N(x+i,y+z,70,8)-.5)*2+.02*(N(x*2+i,y+z,71,26)-.5)*2
    def col(x,y,z): g=N(x+i,y+z,72,9); q=np.abs((((x*.9+.35*np.abs(y)+z*.3)/.030+i*.37+.5*g)%1)-.5)*2; C=mix(hexc(0xf0703c),hexc(0xfb9460),ss(.3,.7,g)); C=mix(C,hexc(0xffd9bd),ss(.80,.97,q)*.8); C=mix(C,hexc(0xf3b494),b*.6); return C,.24+.1*g,.5*one(x),.4*one(x)
    return join([turn(sup(.060,.048,.042,5,col,disp,34,52),.3+i,-.055,.035),turn(sup(.055,.050,.038,5,col,disp,34,52),1.5+i,.060,-.035)])
def egg(i,b,real=1):
    rf=lambda a:.112/np.sqrt((np.cos(a)/1.22)**2+np.sin(a)**2)*(1+.03*np.cos(a))
    w=star(rf,.052,.018,lambda x,y,a,s:(mix(hexc(0xfbf8f0),hexc(0xefe8da),N(x+i,y,73,12)*.6),.30*one(x),.3*one(x),.35*one(x)),nr=36,na=110)
    y=star(lambda a:.066*(1+.02*np.sin(3*a+i)),.012,.010,lambda x,y,a,s:(mix(hexc(0xf59a00),hexc(0xffb81a),ss(.25,.75,N(x+i,y,74,16))*(1-.4*s)),.46*one(x),.12*one(x),.4*one(x)),lambda x,y,a,s:.004*(1-s*s)+.003*(N(x+i,y,75,40)-.5),nr=24,na=90)
    return join([w,turn(y,0,.012,0,.047)])
def corn(i,b,real=1):
    r=np.random.default_rng(i); L=[]
    for k in range(7):
        def col(x,y,z): t=ss(-.026,-.006,x); C=mix(hexc(0xfbeeb8),hexc(0xf8c31f),t); C=mix(C,hexc(0xe79a12),ss(.45,.8,N(x+k,y+i,76,20))*.5); return C,.22*one(x),.5*one(x),.35*one(x)
        L.append(turn(sup(.031,.025,.018,2.8,col,lambda x,y,z:.18*x/.03,16,24),r.random()*6.3,*(np.array([math.cos(k*.9+i),math.sin(k*.9+i)])*(.055+.022*r.random())*(k>0)),z=.0))
    return join(L)
def cucumber(i,b,real=1):
    r0=.118*(1+.06*math.sin(i*2.3))
    def col(x,y,a,s):
        d=np.hypot(x,y)/r0; g=N(x+i,y,77,14); th=((a+i)/TAU*3)%1; C=mix(hexc(0xdfe9b0),hexc(0xc2d98a),ss(.2,.85,d)); C=mix(C,hexc(0xeef2cf),ss(.50,.30,d)*.6); sd=np.abs(((a+i)/TAU*21)%1-.5)*2; C=mix(C,hexc(0xb9c98a),ss(.45,.2,sd)*ss(.07,.03,np.abs(d-.42))*.8); C=mix(C,hexc(0xa9cc68),ss(.84,.92,d)); C=mix(C,hexc(0x2c5a1c) if (i%2) else hexc(0x35681f),ss(.95,.985,s)); return C,.24+.1*g,.5*one(x),.4*one(x)
    return star(lambda a:r0*(1+.012*np.sin(5*a+i)),.020,.005,col,lambda x,y,a,s:.004*np.sin(x*18+i)+.0015*N(x,y,78,30),nr=44,na=130)
def avocado(i,b,real=1):
    n=60; a=np.linspace(-1.15,1.15,n); P=np.stack([.17*np.sin(a),.13-.17*np.cos(a),.030*one(a)],-1); q=np.arange(30)/30*TAU; c,s=np.cos(q),np.sin(q); l=(np.abs(c)**3+np.abs(s)**3)**(-1/3)
    def sec(u): w=np.sin(np.clip(u*math.pi,.02,math.pi-.02))**.55; return np.stack([w[:,None]*.040*(c*l)[None],(.35+.65*w[:,None])*.029*(s*l)[None]],-1)
    def col(x,y,z,u,v): t=.5+.5*np.cos(v*TAU); g=N(x*2+i,y*2,79,9); C=mix(hexc(0xf2e98f),hexc(0xb7cc55),ss(.25,.8,t+.15*(g-.5))); C=mix(C,hexc(0x6f9a35),ss(.86,.97,t)); C=mix(C,hexc(0x33501f),ss(.965,.995,t)); return C,.38+.1*g,.22*one(x),.3*one(x)
    one_=sweep(P,sec,col); return join([one_,turn(one_,.12,.01,-.055,.012)])
def feta(i,b,real=1):
    def disp(x,y,z): return .07*(N(x*2+i,y+z*2,80,10)-.5)*2+.06*(N(x*2+i,y*2+z*2,81,34)-.5)*2-.10*ss(.62,.8,N(x*3+i,y*3+z*3,82,20))
    def col(x,y,z): g=N(x*3+i,y*3+z*3,82,20); C=mix(hexc(0xfffcf4),hexc(0xefe6d2),ss(.5,.8,g)); C=mix(C,hexc(0xe9b765),b*ss(.45,.7,g)*.6); return C,.62*one(x),.05*one(x),.35*one(x)
    return join([turn(sup(.052,.050,.044,7,col,disp,40,64),.4+i,-.052,.032),turn(sup(.044,.047,.038,7,col,disp,40,64),1.3+i,.058,-.034)])
def parmesan(i,b,real=1):
    L=[]
    for k in range(3):
        rf=lambda a,k=k:.105/np.sqrt(np.cos(a)**2+(np.sin(a)/.42)**2)*(1+.12*np.sin(3*a+i+k)+.10*np.sin(7*a+i*2+k)+.05*np.sin(12*a+k))
        L.append(turn(star(rf,.006,.0025,lambda x,y,a,s,k=k:(mix(hexc(0xeccb72),hexc(0xf9e3a0),N(x+i+k,y,83,18)),.44*one(x),.12*one(x),.4*one(x)),lambda x,y,a,s,k=k:.9*(x*x)*(1+.8*math.sin(i*1.7+k))+.008*np.sin(y*40+k)+.002*N(x,y+k,84,40),nr=24,na=90),k*1.3+i*.8,.060*math.cos(k*2.1+i),.055*math.sin(k*2.1+i),.012*k))
    return join(L)
def chili(i,b,real=1):
    L=[]
    for k in range(3):
        def col(x,y,z,u,v): out=.5+.5*np.cos(v*TAU); g=N(x*3+i,y*3,85,12); C=mix(hexc(0xf08a5a),hexc(0xc4160d),ss(.25,.7,out)); return C,.2+.1*g,.6*one(x),.25*one(x)
        s=1-.17*k; m=ring(i+k,.052*s,.034*s,.030,col,n=40,m=16,wob=.06); sd=[turn(sup(.010,.007,.004,2,lambda x,y,z:(mix(hexc(0xf7e3a4),hexc(0xe9c66e),.5*one(x)),.4*one(x),.2*one(x),.2*one(x)),None,8,12),q,.018*s*math.cos(q*2.1+i),.018*s*math.sin(q*2.1+i),.008) for q in(0,1,2)]
        L.append(turn(join([m,*sd]),i+k,.065*math.cos(k*2.09+i),.060*math.sin(k*2.09+i)))
    return join(L)
def pineapple(i,b,real=1):
    def rf(a): h=.52; c=np.cos(a); s=np.abs(np.sin(a)); # a rounded wedge around its middle
    def rf(a):
        q=[(math.pi/2+.30,.060),(-math.pi/2-.30,.060),(0,.085),(math.pi,.085)]; r=np.full_like(a,9.)
        for t,d in q: k=np.cos(a-t); r=np.minimum(r,np.where(k>.05,d/np.maximum(k,.05),9.))
        r=np.minimum(r,.125); K=np.ones(9)/9; return np.convolve(np.r_[r[-4:],r,r[:4]],K,'valid')*1.12
    def col(x,y,a,s): t=np.arctan2(y,x+.21); g=N(t*2.2+i,np.hypot(x+.21,y)*.35,86,16); C=mix(hexc(0xf4b81c),hexc(0xfde071),ss(.25,.75,g)); C=mix(C,hexc(0xc9791c),b*ss(.5,.8,g)*.55); C=mix(C,hexc(0xe3a21a),ss(.9,1.,s)*.6); return C,.26+.15*g,.45*one(x),.4*one(x)
    return star(rf,.044,.012,col,lambda x,y,a,s:-.010*ss(.5,.8,N(np.arctan2(y,x+.21)*2.2+i,np.hypot(x+.21,y)*.35,86,16))+.004*N(x,y,87,20),nr=44,na=150)
def crouton(i,b,real=1):
    def disp(x,y,z): return .05*(N(x*2+i,y*2+z*2,88,9)-.5)*2-.12*ss(.60,.75,N(x*3+i+z*2,y*3+z*3,89,18))
    def col(x,y,z): g=N(x*3+i+z*2,y*3+z*3,89,18); e=np.maximum(np.maximum(np.abs(x)/.052,np.abs(y)/.05),np.abs(z)/.045); C=mix(hexc(0xecc27c),hexc(0xd39748),ss(.3,.7,N(x+i,y+z,90,10))); C=mix(C,hexc(0x9a5a22),ss(.86,1.05,e)*.55+b*.2); C=mix(C,hexc(0xf3dcaa),ss(.6,.75,g)*.6); return C,.62*one(x),.06*one(x),.15*one(x)
    return join([turn(sup(.055,.052,.047,8,col,disp,44,72),.5+i,-.056,.034),turn(sup(.048,.050,.042,8,col,disp,44,72),1.5+i*2,.060,-.036)])
MORE=dict(ham=ham,bacon=bacon,chicken=chicken,prawn=prawn,salmon=salmon,egg=egg,corn=corn,cucumber=cucumber,avocado=avocado,feta=feta,parmesan=parmesan,chili=chili,pineapple=pineapple,crouton=crouton)
# The camera look bleaches colours, so start deeper, and let less light through
def rich(m,sat=1.42,deep=1.12,sss=.35):
    C=np.clip(m['C'],1e-5,1); l=(C*np.array([.25,.65,.10])).sum(1,keepdims=True); return {**m,'C':np.clip(np.maximum(l+(C-l)*sat,0)**deep,0,1),'s':m['s']*sss}
for _k in list(MORE): MORE[_k]=(lambda f:(lambda i,b,real=1:rich(f(i,b,real))))(MORE[_k])
MORE['corn']=lambda i,b,real=1:rich(corn(i,b,real),1.12,.92,.35); MORE['pineapple']=lambda i,b,real=1:rich(pineapple(i,b,real),1.15,.92,.35)
MORE['cucumber']=(lambda f:lambda i,b,real=1:rich(f(i,b,real),1.25,1.35,.3))(cucumber); MORE['avocado']=(lambda f:lambda i,b,real=1:rich(f(i,b,real),1.3,1.45,.3))(avocado); MORE['feta']=lambda i,b,real=1:rich(feta(i,b,real),1,1,.6)
# --- Burger layers, radius about 1 ---
def lathe(prof,na,col,disp=None):
    P=np.array(prof,float); a=np.arange(na)/na*TAU; d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; u=d/d[-1]; q=np.linspace(0,1,int(len(P)*14)); r=np.interp(q,u,P[:,0])[:,None]; z=np.interp(q,u,P[:,1])[:,None]; K=np.ones(9)/9
    for v in(r,z): v[:,0]=np.convolve(np.pad(v[:,0],4,mode='edge'),K,'valid')
    r[0]=r[-1]=1e-4
    A=a[None]; X=r*np.cos(A); Y=r*np.sin(A); Z=np.broadcast_to(z,X.shape).copy(); U=np.broadcast_to(q[:,None],X.shape)
    if disp is not None: k,dz=disp(X,Y,Z,A,U); X=X*k; Y=Y*k; Z=Z+dz
    A=np.broadcast_to(A,X.shape); C,ro,co,s=col(X,Y,Z,A,U); return srf(np.stack([X,Y,Z],-1),quads(len(q),na,True)[:,::-1],C,ro,co,s)
def crumb(X,Y): p=N(X,Y,91,22); q=N(X,Y,92,7); C=mix(hexc(0xf5dfae),hexc(0xe2ae62),ss(.35,.75,q)); return mix(C,hexc(0xa9672a),ss(.55,.8,p*.6+q*.4)*.75),p
def bunskin(X,Y,Z,lo): g=N(X+3,Y+Z,93,3); f=N(X+3,Y+Z,94,22); C=mix(hexc(0xcb8436),hexc(0xa9581d),ss(.10,.60,Z)*(.75+.25*g)); C=mix(hexc(0xefcf97),C,lo); return mix(C,hexc(0x7c3b10),ss(.45,.95,g)*ss(.25,.6,Z)*.35),f
def l_bunB():
    def col(X,Y,Z,A,U): t=ss(.93,.97,U+0*X); C1,f=bunskin(X,Y,Z,ss(.24,.05,Z)); C2,p=crumb(X,Y); top=(Z>.225)&(np.hypot(X,Y)<.955); C=np.where(top[...,None],C2,C1); return C,np.where(top,.75,.42+.1*f),np.where(top,0,.12),.12*one(X)
    return lathe([(.0,0),(.82,0),(.95,.03),(1.0,.12),(.985,.22),(.96,.245),(.93,.25),(.0,.25)],420,col,lambda X,Y,Z,A,U:(1+.012*np.sin(3*A+1),(Z>.22)*(.018*(N(X,Y,91,22)-.5)*2+.01)))
def l_bunT():
    def col(X,Y,Z,A,U): C,f=bunskin(X,Y,Z,ss(.02,.13,Z)); C2,p=crumb(X,Y); under=Z<.006; return np.where(under[...,None],C2,C),np.where(under,.7,.30+.08*f),np.where(under,0,.32),.12*one(X)
    r=lambda x:.60*(1-np.clip(x/1.03,0,1)**2.5)**.5
    xs=np.linspace(.995,0,22); prof=[(0,0),(.90,0),(1.0,.03),(1.035,.09)]+[(x,.09+r(x)*.97) for x in xs]
    m=lathe(prof,460,col,lambda X,Y,Z,A,U:(1+.010*np.sin(2*A+2)+.008*(N(np.cos(A)+2,np.sin(A)+2,95,2)-.5),.012*(N(X,Y,96,5)-.5)*(Z>.1)+.0025*(N(X,Y,97,40)-.5)*(Z>.1))); L=[m]; g=np.random.default_rng(5)
    for k in range(150):
        q=g.random()*TAU; x=.90*math.sqrt(g.random()); z=.09+float(r(x))*.97; n=np.array([x*2.2,1.0]); a=math.atan2(x*1.25,1.35-x*.9)
        s=sup(.034,.020,.011,2.2,lambda x,y,z:(mix(hexc(0xf8e6bd),hexc(0xe7c384),ss(-.02,.03,x)),.4*one(x),.15*one(x),.2*one(x)),lambda x,y,z:-.22*x/.03,10,16); s=turn(s,g.random()*6.3); s=tilt(s,'y',a); s=turn(s,0,x,0,z-.004); L.append(turn(s,q))
    return join(L)
def patty(r0,t,colf,rough,bump,seed,na=520,nr=190):
    rf=lambda a:r0*(1+.018*np.sin(3*a+seed)+.035*(N(np.cos(a)+3,np.sin(a)+3,seed,3)-.5)*2+.02*(N(np.cos(a)+3,np.sin(a)+3,seed+1,12)-.5)*2)
    def disp(x,y,a,s): return bump*(N(x,y,seed+2,9)-.5)*2+bump*.6*(N(x,y,seed+3,26)-.5)*2
    m=star(rf,t,t*.42,lambda x,y,a,s:(np.zeros((*x.shape,3)),.5*one(x),0*x,0*x),disp,nr=nr,na=na,ne=26); V=m['V'].copy(); X,Y,Z=V.T; A=np.arctan2(Y,X); side=N(A*1.0+9,Z*1.1+9,seed+4,10); side2=N(A+9,Z+9,seed+5,26); R=np.hypot(X,Y); w=ss(r0*.86,r0*.97,R); V[:,0]*=1+w*bump*1.5*((side-.5)*2+.6*(side2-.5)*2); V[:,1]*=1+w*bump*1.5*((side-.5)*2+.6*(side2-.5)*2)
    f1=np.where(w>.5,side,N(X,Y,seed+2,9)); f2=np.where(w>.5,side2,N(X,Y,seed+3,26)); C,ro,co=colf(X,Y,Z,f1,f2,w); return srf(V,m['F'],C,ro,co,.06*one(X))
def l_beef():
    def c(X,Y,Z,f,g,w): C=mix(hexc(0x4a2312),hexc(0x7f4324),ss(.3,.75,f)); C=mix(C,hexc(0x2a1209),ss(.45,.2,g)*.7); C=mix(C,hexc(0x9c5c36),ss(.65,.85,g)*.5); m=np.abs((X*.8+Y*.6)/.30%1-.5)*2; C=mix(C,hexc(0x190b06),ss(.74,.9,m)*(1-w)*.8); return C,.40+.25*(1-f),.32*ss(.4,.7,f)+.08
    return patty(1.02,.27,c,.5,.011,101)
def l_crispy():
    def c(X,Y,Z,f,g,w): C=mix(hexc(0xb8641c),hexc(0xe9a544),ss(.28,.72,f)); C=mix(C,hexc(0x8a4512),ss(.42,.2,g)*.6); C=mix(C,hexc(0xf6cc7c),ss(.66,.85,g)*.6); return C,.55+.15*(1-f),.12*one(f)
    return patty(1.0,.27,c,.6,.021,121)
def l_veggie():
    def c(X,Y,Z,f,g,w): C=mix(hexc(0x7b5a24),hexc(0xb08a3f),ss(.3,.7,f)); C=mix(C,hexc(0x4c7a26),ss(.60,.72,g)); C=mix(C,hexc(0xe08b2a),ss(.32,.22,g)*.9); C=mix(C,hexc(0x4f3213),ss(.6,.85,f)*(1-w)*.45); return C,.6*one(f),.08*one(f)
    return patty(1.0,.24,c,.6,.012,141)
def l_cheddar(c0=0xf5a51c,c1=0xf9b02a):
    n=260; g=np.linspace(-1,1,n); u,v=np.meshgrid(g,g); q=.93; x,y=u*q*(1-.03*v*v),v*q*(1-.03*u*u); c,s=math.cos(.62),math.sin(.62); X,Y=x*c-y*s,x*s+y*c; r=np.hypot(X,Y); o=np.maximum(r-.985,0); k=np.where(r>0,(r-o*.80)/np.maximum(r,1e-6),1); Z=.030-o*1.05*(1+.2*np.sin(3*np.arctan2(Y,X)))-.02*ss(.8,1.,r)+.004*(N(X,Y,151,4)-.5); X,Y=X*k,Y*k
    e=ss(1.,.985,np.maximum(np.abs(u),np.abs(v))); C=mix(hexc(c0),hexc(c1),ss(.3,.7,N(X,Y,152,4))); a=srf(np.stack([X,Y,Z],-1),quads(n,n),C,.32*one(X),.3*one(X),.5*one(X)); b=srf(np.stack([X*.995,Y*.995,Z-.032*np.maximum(e,.55)],-1),quads(n,n)[:,::-1],C*.86,.4*one(X),.1*one(X),.5*one(X))
    # the rim that joins both sides
    I=np.r_[np.arange(n),np.arange(1,n)*n+n-1,(n-1)*n+np.arange(n-2,-1,-1),np.arange(n-2,0,-1)*n]; m=len(I); V=np.concatenate([a['V'][I],b['V'][I]]); w=np.concatenate([a['C'][I]]*2); j=np.arange(m); F=np.stack([j,j+m,(j+1)%m+m,(j+1)%m],-1); return join([a,b,srf(V,F,w*.95,.35*np.ones(2*m),.2*np.ones(2*m),.5*np.ones(2*m))])
def l_mozz(): return l_cheddar(0xf6eed8,0xfffaf0)
def leafy(seed,R0,c1,c2,amp,z0=0.,nr=110,na=640,hole=.0008):
    a=np.arange(na)/na*TAU; s=np.linspace(hole,1,nr)[:,None]; A=np.broadcast_to(a[None],(nr,na)); r=R0*(1+.05*np.sin(3*a+seed)+.05*np.sin(7*a+seed*2)+.03*np.sin(17*a+seed*3))[None]*s; X,Y=r*np.cos(A),r*np.sin(A); q=s**4
    Z=z0+.045+q*amp*(np.sin(13*A+seed+3*s)+.6*np.sin(23*A+seed*2)+.35*np.sin(41*A+seed))-q*amp*1.2+.02*(N(X,Y,seed+160,5)-.5)+.010*(N(X,Y,seed+161,18)-.5); vn=np.abs(((A/TAU*9+.2*N(X,Y,162,4))%1)-.5)*2; ve=ss(.93,.995,vn)*(1-s*.6)
    C=mix(hexc(c2),hexc(c1),ss(.15,.95,s*one(A)+.25*(N(X,Y,seed+163,6)-.5))); C=mix(C,hexc(0xe6efb4),ve*.7); C=C*(.88+.24*N(X,Y,seed+164,24))[...,None]; F=quads(nr,na,True); t=srf(np.stack([X,Y,Z],-1),F,C,.34*one(X),.3*one(X),.3*one(X)); return t
def l_lettuce(): return join([leafy(1,1.17,0x4f9a22,0xcfe08a,.052),leafy(4,1.10,0x62ad2c,0xdbe79a,.045,.02)])
def big(fn,i,s,x,y,z=0,a=0,sz=None): return turn(scale(fn(i,0.,1),(s,s,sz or s)),a,x,y,z)
def l_tomato(): return join([big(tomato,i,4.35,.47*math.cos(i*2.094+.5),.47*math.sin(i*2.094+.5),.02*i,i,2.4) for i in range(3)])
def l_onion():
    def col(x,y,z,u,v): g=N(x+3,y,170,6); out=ss(.55,.95,.5+.5*np.cos(v*TAU)); return mix(mix(hexc(0xf6e9ee),hexc(0xe9ccd9),g),hexc(0x8f2a60),out),.24+.1*g,.45*one(x),.4*one(x)
    L=[]
    for k,(x,y,r) in enumerate([(-.45,.25,.46),(.42,.34,.42),(.05,-.45,.48),(-.45,.25,.32),(.42,.34,.28),(.05,-.45,.33),(.55,-.35,.30),(-.55,-.42,.30)]): L.append(turn(ring(k,r,r-.05,.075,col,n=120,m=22,wob=.03),k,x,y,.012*k))
    return join(L)
def l_pickle(): return join([big(cucumber,i,2.55,.62*math.cos(i*1.047+.2),.62*math.sin(i*1.047+.2),.012*(i%3),i,3.2) for i in range(6)]+[big(cucumber,7,2.5,0,0,.03,1,3.2)])
def l_bacon():
    return join([turn(scale(bacon(i,.6),(6.3,4.9,2.9)),.35+(-1)**i*.12,[.05,-.05,.0][i]-.22*(i-1),.52*(i-1),.0) for i in range(3)])
def l_egg():
    rf=lambda a:.93*(1+.10*np.sin(2*a+1)+.07*np.sin(3*a+4)+.035*np.sin(7*a)+.02*np.sin(13*a+2))
    def disp(x,y,a,s): return .020*(N(x,y,181,4)-.5)*2+.04*np.exp(-((x-.05)**2+(y+.02)**2)/.16)-.05*ss(.9,1,s)
    def col(x,y,a,s): g=N(x,y,182,8); C=mix(hexc(0xfffdf6),hexc(0xf2ece0),g*.6); C=mix(C,hexc(0xd99a4a),ss(.93,1.02,s+.10*(N(x,y,183,10)-.5))*.85); C=mix(C,hexc(0x8a4d1c),ss(.99,1.04,s+.12*(N(x,y,184,14)-.5))*.6); return C,.24+.12*g,.4*one(x),.4*one(x)
    w=star(rf,.060,.022,col,disp,nr=120,na=420); y=turn(sup(.34,.33,.13,2.2,lambda x,y,z:(mix(hexc(0xf28d0a),hexc(0xffb52a),ss(-.05,.13,z)),.14*one(x),.8*one(x),.45*one(x)),None,60,110),0,.05,-.02,-.01); return join([w,y])
def l_sauce(c0,c1,seed):
    rf=lambda a:.80*(1+.09*np.sin(3*a+seed)+.08*np.sin(5*a+seed*2)+.06*np.sin(8*a+seed))
    return star(rf,.060,.030,lambda x,y,a,s:(mix(hexc(c0),hexc(c1),N(x,y,190+seed,5)),.16*one(x),.7*one(x),.3*one(x)),lambda x,y,a,s:.030*np.sin(np.hypot(x,y)*22+a)*(1-s**4)+.01*N(x,y,195,6),nr=110,na=360)
def l_pool(c0,c1,c2,c3):
    rf=lambda a:.86*(1+.05*np.sin(2*a+1)+.05*np.sin(3*a)+.03*np.sin(7*a+2)+.015*np.sin(13*a))
    def col(x,y,a,s): p=N(x+7,y+7,22,8,octv=5); q,qi=cells(x+9,y+9,8,9); C=mix(hexc(c0),hexc(c1),ss(.3,.75,p)); C=mix(C,hexc(c2),ss(.26,.14,q)*(qi>.72)); C=mix(C,hexc(c3),ss(.22,.1,q)*(qi<.14)); return C,.30+.2*(1-p),.35*one(x),.2*one(x)
    return star(rf,.10,.05,col,lambda x,y,a,s:.055*(N(x+7,y+7,22,8,octv=5)-.5)*(1-s**6)+.05*np.sin(np.hypot(x,y)*7)*(1-s**4),nr=150,na=420)
LAYERS=dict(bunB=(l_bunB,.25),beef=(l_beef,.27),crispy=(l_crispy,.27),veggie=(l_veggie,.24),cheddar=(l_cheddar,.035),mozzarella=(l_mozz,.035),lettuce=(l_lettuce,.085),tomato=(l_tomato,.10),onion=(l_onion,.09),pickle=(l_pickle,.07),bacon=(l_bacon,.10),egg=(l_egg,.10),ketchup=(lambda:l_sauce(0xb81408,0xd92a12,1),.035),mayo=(lambda:l_sauce(0xf3e6bd,0xfff6d8,3),.035),bunT=(l_bunT,.66),spoon1=(lambda:l_pool(0x9d1606,0xc9330d,0xe08a3a,0x2d3a10),.03),spoon2=(lambda:l_pool(0xefe0ba,0xfff8e4,0xe6d3a4,0x5c6a2a),.03),spoon3=(lambda:l_pool(0x35581a,0x6d9434,0xe3cf92,0x26401a),.03))
# --- Bowls ---
def l_bowl():
    def col(X,Y,Z,A,U): g=N(A*.6+3,Z,201,5); sp=ss(.70,.76,N(A*1.5+3,Z*1.5+U*2,202,26)); C=mix(hexc(0xefe8da),hexc(0xfaf5ea),g); C=mix(C,hexc(0x9c6a3f),ss(.592,.606,Z)*.75); return C,.30+.1*g,.35*one(X),.1*one(X)
    return lathe([(0,.10),(.6,.10),(.98,.24),(1.14,.50),(1.165,.60),(1.19,.615),(1.215,.60),(1.19,.48),(1.04,.18),(.66,.0),(.60,-.0),(.0,.0)],460,col)
DOME=lambda r:.47+.17*(1-np.clip(r/1.06,0,1)**2.4)
def floor_(c): return srf(*(lambda r,a:(np.stack([(r*np.cos(a)),(r*np.sin(a)),DOME(r)-.10+0*a],-1),quads(30,90,True),np.broadcast_to(hexc(c),(30,90,3)),.6*np.ones((30,90)),np.zeros((30,90)),.1*np.ones((30,90))))(np.linspace(.01,1.12,30)[:,None],(np.arange(90)/90*TAU)[None]))
def on_dome(g,rm=1.0): a=g.random()*TAU; r=rm*math.sqrt(g.random()); return r*math.cos(a),r*math.sin(a),float(DOME(r)),a,r
def b_greens():
    g=np.random.default_rng(3); L=[l_bowl(),floor_(0x38611c)]; K=[]
    for j in range(9):
        c=[(0x3f8a1f,0xb5d272),(0x58a52a,0xd2e48e),(0x2f7420,0x86b84c),(0x4c9624,0xc4dc7e),(0x63b031,0xdcea9c),(0x2a6a22,0x6da044),(0x529c28,0xc9de84),(0x6d2350,0xd9b6cc),(0x5a1d44,0xcfa2bd)][j]; m=leafy(j*3+2,.24,*c,.030,0,22,110,.03); q=m['V']; m['V']=np.stack([q[:,0]*1.25,q[:,1]*(.62+.04*j),q[:,2]+.9*q[:,1]**2-.5*q[:,0]**2],-1); K.append(m)
    for k in range(250): x,y,z,a,r=on_dome(g,.90); m=K[int(g.integers(0,9)) if g.random()<.75 else int(g.integers(0,7))]; s=g.uniform(.75,1.2); m=tilt(tilt(scale(turn(m,g.random()*6.3),(s,s,s)),'x',g.uniform(-.75,.75)),'y',g.uniform(-.75,.75)); L.append(turn(m,0,x,y,z-.10+.10*k/250))
    return join(L)
def b_rice():
    g=np.random.default_rng(4); L=[l_bowl(),floor_(0xe8dfca)]; K=[sup(.0145,.0145,.046,2.3,lambda x,y,z:(mix(hexc(0xf6ead0),hexc(0xfff7e6),.5*one(x)),.36*one(x),.12*one(x),.5*one(x)),None,9,9) for _ in range(1)]
    for k in range(9500): x,y,z,a,r=on_dome(g,1.06); m=tilt(turn(K[0],0,0,0,-.046),'x',1.57+g.uniform(-.45,.45)); L.append(turn(m,g.random()*6.3,x,y,z-.055+.06*k/9500))
    return join(L)
def b_pasta():
    g=np.random.default_rng(6); L=[l_bowl(),floor_(0xb9822c)]
    def tube(i):
        na=44; a=np.arange(na)/na*TAU; P=[(.050,-.13),(.056,-.128),(.0575,-.10),(.0575,.10),(.056,.128),(.050,.13),(.043,.125),(.042,.0),(.043,-.125),(.050,-.13)]; q=np.array(P); u=np.linspace(0,len(P)-1,60); r=np.interp(u,np.arange(len(P)),q[:,0])[:,None]; z=np.interp(u,np.arange(len(P)),q[:,1])[:,None]; r=r*(1+(r>.0555)*.028*np.cos(a*22)[None]); X,Y=r*np.cos(a),r*np.sin(a); Z=z+X*.85*(z/.13); f=N(X*2+i,Z+Y,210,8); C=mix(hexc(0xeebb55),hexc(0xf9d88a),ss(.3,.7,f)); C=mix(C,hexc(0x9a5f1c),(r<.0465)*.5); return srf(np.stack([X,Y,Z],-1),quads(60,na,True),C,.28+.1*f,.45*one(X),.35*one(X))
    K=[tube(i) for i in range(4)]
    for k in range(400): x,y,z,a,r=on_dome(g,1.0); m=tilt(K[k%4],'x',1.57+g.uniform(-.5,.5)); L.append(turn(m,g.random()*6.3,x,y,z-.09+.10*k/230))
    return join(L)
BOWLS=dict(greens=b_greens,rice=b_rice,pasta=b_pasta)
