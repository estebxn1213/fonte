"""Coiffures, barbes et lunettes de Fonte, sculptees en volumes pleins (imprimables) autour de la tete.
usage : hair.py <dossier avec {male,female}.p/.n/.i> <sexe> <piece> ; ecrit <dossier>/<sexe>-<piece>.v.bin / .i.bin
Repere local en mm : x (gauche +), d (vers le bas depuis le sommet du crane), z (vers l'avant depuis le centre du crane)."""
import sys,zlib,numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates,gaussian_filter,label,distance_transform_edt as edt
from skimage.measure import marching_cubes
A=np.asarray; un=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9); sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((A(x)-a)/(b-a),0,1))
FACE={'male':dict(zc=-.069,eye=(31,109,84),mouth=178,nose=146,chin=219,brow=97),'female':dict(zc=-.042,eye=(31,106,80),mouth=170,nose=134,chin=205,brow=95)}
class Head:
    def __init__(s,D,sex):
        p=np.fromfile(f'{D}/{sex}.p','f4').reshape(-1,3).astype(float); n=np.fromfile(f'{D}/{sex}.n','f4').reshape(-1,3).astype(float); T=np.fromfile(f'{D}/{sex}.i','u4').reshape(-1,3).astype(int)
        s.f=FACE[sex]; s.sex=sex; s.top=float(p[:,1].max()); s.P=np.c_[p[:,0],s.top-p[:,1],p[:,2]-s.f['zc']]*1000; s.N=n*[1,-1,1]; s.rng=np.random.default_rng(zlib.crc32(b'fonte'))
        k=(s.P[T][:,:,1].min(1)<470)&(np.abs(s.P[T][:,:,0]).min(1)<175); T=T[k]; a,b,c=s.P[T[:,0]],s.P[T[:,1]],s.P[T[:,2]]; ar=np.linalg.norm(np.cross(b-a,c-a),axis=1)/2; m=np.maximum(1,(ar/2.2).astype(int)); i=np.repeat(np.arange(len(T)),m); r=s.rng.random((len(i),2)); f=r.sum(1)>1; r[f]=1-r[f]; w=np.c_[1-r.sum(1),r]
        s.S=np.einsum('ij,ijk->ik',w,s.P[T[i]]); s.SN=un(np.einsum('ij,ijk->ik',w,s.N[T[i]])); s.S=np.r_[s.S,s.P[s.P[:,1]<470]]; s.SN=np.r_[s.SN,s.N[s.P[:,1]<470]]; s.tree=cKDTree(s.S)
        g=3.; s.g=g; s.lo=A([-168.,-105.,-215.]); s.n=((A([168.,450.,165.])-s.lo)/g).astype(int)+1; G=np.stack(np.meshgrid(*[s.lo[k]+g*np.arange(s.n[k]) for k in range(3)],indexing='ij'),-1).reshape(-1,3)
        dd,j=s.tree.query(G,k=4,workers=-1); pl=((G[:,None]-s.S[j])*s.SN[j]).sum(2).mean(1); near=dd[:,0]<6; s.D=np.where(near,pl,np.sign(pl)*dd[:,0]).reshape(s.n); s.D=gaussian_filter(s.D,.5); grow=lambda D,r:gaussian_filter((edt(D>r)-edt(D<=r)+.5*np.sign(D-r))*g,1.) # surface decalee de r mm
        bare=grow(s.D,-13.)-13.; bare=np.where(np.abs(s.D-bare)<4,s.D,bare); hull=grow(np.minimum(bare,s.D+8),26.)+26. # sans oreilles ; puis enveloppe douce, oreilles plaquees
        s.V={'skin':s.D,'bare':gaussian_filter(np.maximum(bare,s.D),.7),'hull':np.minimum(hull,s.D+8)}; s.G={k:np.stack(np.gradient(gaussian_filter(v,.6),g),0) for k,v in s.V.items()}; s.use='skin'
    def sd(s,p): return map_coordinates(s.V[s.use],((p-s.lo)/s.g).T,order=1,mode='nearest')
    def gr(s,p): c=((p-s.lo)/s.g).T; return un(np.stack([map_coordinates(s.G[s.use][k],c,order=1,mode='nearest') for k in range(3)],-1))
    def line(s,p,up=0):
        """distance (mm, approx.) a l'interieur de la ligne des cheveux"""
        t=np.degrees(np.arctan2(np.abs(p[...,0]),p[...,2]+4)); fem=s.sex=='female'
        X=[0,14,28,40,50,58,66,73,80,84,88,104,112,124,150,180]; Y=[46,45,43,46,58,76,100,122,130,128,94,92,120,158,180,184] if not fem else [44,44,45,50,60,76,96,112,118,114,94,92,118,152,170,173]
        return np.interp(t,X,A(Y)-up)-p[...,1]
class Vol:
    def __init__(s,h,lo,hi,g=1.5): s.h,s.g=h,g; s.lo=A(lo,float); s.n=((A(hi)-s.lo)/g).astype(int)+1; s.ax=[s.lo[k]+g*np.arange(s.n[k]) for k in range(3)]; s.F=np.full(s.n,30.,np.float32); s.B=None
    def grid(s): return np.stack(np.meshgrid(*s.ax,indexing='ij'),-1)
    def body(s):
        if s.B is None: c=[(a-s.h.lo[k])/s.h.g for k,a in enumerate(s.ax)]; s.B=np.stack([map_coordinates(s.h.D,np.stack(np.meshgrid([x],c[1],c[2],indexing='ij'),0).reshape(3,-1),order=1,mode='nearest').reshape(s.n[1],s.n[2]) for x in c[0]]).astype(np.float32)
        return s.B
    def add(s,F): s.F=np.minimum(s.F,F.astype(np.float32))
    def shell(s,thick,line=None,lo=-3.):
        """couche posee sur la peau ; thick(p, m) en mm"""
        G=s.grid(); B=s.body(); m=(line or s.h.line)(G); near=(B<40); t=np.full(s.n,-6.,np.float32); t[near]=thick(G[near],m[near]); s.add(np.maximum(B-t,-(B+400)))
    def stroke(s,pts,rad,nrm=None,ridge=0.,lobes=5):
        g=s.g
        for i in range(len(pts)-1):
            a,b,ra,rb=pts[i],pts[i+1],rad[i],rad[i+1]; R=max(ra,rb)+2.5*g; i0=np.maximum(0,np.ceil((np.minimum(a,b)-R-s.lo)/g).astype(int)); i1=np.minimum(s.n,np.floor((np.maximum(a,b)+R-s.lo)/g).astype(int)+1)
            if (i1<=i0).any(): continue
            x=s.ax[0][i0[0]:i1[0]][:,None,None]-a[0]; y=s.ax[1][i0[1]:i1[1]][None,:,None]-a[1]; z=s.ax[2][i0[2]:i1[2]][None,None,:]-a[2]; v=b-a; q=max(v@v,1e-9); t=np.clip((x*v[0]+y*v[1]+z*v[2])/q,0,1); wx,wy,wz=x-t*v[0],y-t*v[1],z-t*v[2]; L=np.sqrt(wx*wx+wy*wy+wz*wz); r=ra+(rb-ra)*t
            if ridge and nrm is not None:
                n=nrm[i]; c=np.cross(un(v),n); ph=np.arctan2(wx*c[0]+wy*c[1]+wz*c[2],wx*n[0]+wy*n[1]+wz*n[2]); r=r+ridge*np.minimum(1,r/3)*np.cos(lobes*ph)
            S=s.F[i0[0]:i1[0],i0[1]:i1[1],i0[2]:i1[2]]; np.minimum(S,(L-r).astype(np.float32),out=S)
    def balls(s,C,R):
        g=s.g
        for c,r in zip(C,R):
            q=r+2.5*g; i0=np.maximum(0,np.ceil((c-q-s.lo)/g).astype(int)); i1=np.minimum(s.n,np.floor((c+q-s.lo)/g).astype(int)+1)
            if (i1<=i0).any(): continue
            x=s.ax[0][i0[0]:i1[0]][:,None,None]-c[0]; y=s.ax[1][i0[1]:i1[1]][None,:,None]-c[1]; z=s.ax[2][i0[2]:i1[2]][None,None,:]-c[2]; S=s.F[i0[0]:i1[0],i0[1]:i1[1],i0[2]:i1[2]]; np.minimum(S,(np.sqrt(x*x+y*y+z*z)-r).astype(np.float32),out=S)
def roots(h,rho,ok,seed=1):
    """points repartis sur le cuir chevelu, a au moins rho mm les uns des autres"""
    r=np.random.default_rng(seed); i=np.flatnonzero((h.S[:,1]<200)&ok(h.S)); r.shuffle(i); P=h.S[i]; t=cKDTree(P); dead=np.zeros(len(P),bool); k=[]
    for a in range(len(P)):
        if dead[a]: continue
        k.append(a); dead[t.query_ball_point(P[a],rho)]=True
    return P[k],h.SN[i][k]
def trace(h,p,field,n,step,height,stick=.6,v0=None):
    """meches : suivent un champ de direction, a la hauteur voulue au-dessus de la peau"""
    p=p.copy(); g=h.gr(p); p=p+g*np.maximum(0,height(0.)-h.sd(p))[:,None]; out=[p.copy()]; no=[g]; v=np.zeros_like(p) if v0 is None else v0.copy()
    for k in range(n):
        t=(k+1)/n; w=field(p,v,t); g=h.gr(p); dist=h.sd(p); want=height(t)*np.ones(len(p)); near=np.clip(1.4-dist/45,0,1)[:,None]; w=w-g*(w*g).sum(1,keepdims=True)*near; w=un(w); e=(want-dist)/step; w=un(w+g*np.where(e>0,np.minimum(e,2.),np.maximum(e,-1.)*stick*near[:,0])[:,None]); v=w; st=step if np.isscalar(step) else step[:,None]; p=p+w*st; out.append(p.copy()); no.append(g)
    return np.stack(out,1),np.stack(no,1)
def lockset(V,P,N,prof,ridge=.45,lobes=5,seed=3,jit=.18,size=None):
    r=np.random.default_rng(seed); n=P.shape[1]; t=np.linspace(0,1,n)
    for k in range(len(P)): V.stroke(P[k],prof(t)*(1+jit*(r.random()*2-1))*(1 if size is None else size[k]),N[k],ridge,lobes)
def wob(P,N,amp,wave,seed=5):
    """ondule les meches"""
    r=np.random.default_rng(seed); n=P.shape[1]; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P[0],axis=0),axis=1))]; T=un(np.gradient(P,axis=1)); B=un(np.cross(T,N)); M=np.cross(B,T); ph=r.random(len(P))[:,None]*6.28; a=amp*np.minimum(1,np.linspace(0,3,n))[None]; k=6.28*s[None]/wave+ph; return P+B*(a*np.cos(k))[...,None]+M*(a*np.sin(k))[...,None]
UP=A([0,-1.,0]); DN=-UP; FW=A([0,0,1.]); BK=-FW
def cap(T,edge=7,lo=-3.): return lambda p,m:np.where(m<-2,-6,lo+(T-lo)*sst(-2,edge,m))
side=lambda p:sst(38,72,p[...,1])
HI={'buzz':(110,205,115),'short':(118,205,128),'curly':(132,205,140),'afro':(150,215,150),'locks':(140,300,150),'long':(140,440,150),'ponytail':(110,400,115),'bun':(110,205,115)}
def box(h,k): x,y,z=HI[k]; return Vol(h,[-x,-104 if k in('afro','bun') else -60,-200],[x,y,z],1.5 if k not in('long',) else 1.8)
def buzz(h):
    V=box(h,'buzz'); V.shell(cap(3.6,9)); r=np.random.default_rng(2); P,N=roots(h,3.6,lambda p:h.line(p)>3,2); V.balls(P+N*2.3,1.7+.7*r.random(len(P))); return V
def short(h):
    """coupe courte, raie sur le cote, volume a l'avant"""
    V=box(h,'short'); V.shell(lambda p,m:np.where(m<-2,-6,-3+(3+3.+4.5*(1-side(p)))*sst(-2,8,m))); h.use='bare'
    P,N=roots(h,5.2,lambda p:(h.line(p)>3)&(p[:,1]>44)&(p[:,2]<58),4); f=lambda p,v,t:DN*.9+BK*(.55+.5*(p[:,2:3]<-10))
    L,M=trace(h,P,f,5,3.4,lambda t:2.4+1.*np.sin(3.14*t)); lockset(V,L,M,lambda t:3.4*(1-t)**.55*(.75+.5*t)+.5,.3,4)
    P,N=roots(h,7.2,lambda p:(h.line(p)>2)&(p[:,1]<=66),6); r=np.random.default_rng(8); j=r.normal(0,.13,(len(P),3)); e=1-sst(20,54,P[:,1]); fr=sst(10,80,P[:,2])
    def f(p,v,t):
        rt=sst(-46,-26,p[:,0:1]); bk=1-sst(-60,10,p[:,2:3]); lo=sst(30,60,p[:,1:2]); return rt*(1-bk*.75)*A([1.,0,0])+(1-rt)*DN*.9+BK*(.28+.9*bk)+DN*(.9*lo)+j
    H_=lambda t:1.6+1.8*e+(2.2+13*fr*e+4.6*e)*np.sin(3.14*min(1,.22+.72*t)**1.15)
    L,M=trace(h,P,f,9,3.4+2.4*e,H_,.9); lockset(V,L,M,lambda t:6.6*(1-t**1.8)**.8*(.72+.6*t)+.7,.6,5,size=.52+.48*np.maximum(e,.55*fr)); return V
def curly(h):
    V=box(h,'curly'); T=lambda p:6+11*(1-side(p)); V.shell(lambda p,m:np.where(m<-2,-6,-3+(3+T(p))*sst(-2,16,m)))
    P,N=roots(h,10.5,lambda p:h.line(p)>4,5); r=np.random.default_rng(9)
    for p,n in zip(P,N):
        k=1-float(side(p)); R=6.2+2.6*k+r.random()*1.6; m=h.line(p[None])[0]; b=T(p)*float(sst(-2,16,m)); a=un(np.cross(n,r.normal(size=3))); c=np.cross(n,a); w=np.linspace(0,2.35*np.pi*(1+.35*r.random()),17); s=np.linspace(1,.18,17); hh=b-1.5+np.linspace(0,1,17)*(5.5+5*k); q=p+n*hh[:,None]+(a*np.cos(w)[:,None]+c*np.sin(w)[:,None])*(R*s)[:,None]; V.stroke(q,np.linspace(3.2,2.5,17)*(1+.25*k),np.tile(n,(17,1)),.25,4)
    return V
def afro(h):
    V=box(h,'afro'); i=np.flatnonzero(h.line(h.S)>1); i=i[h.S[i,1]<200]; r=np.random.default_rng(4); r.shuffle(i); P,N=roots(h,5,lambda p:h.line(p)>2,3); m=h.line(P); R=np.minimum(50-14*side(P),7+1.05*m)
    G=V.grid(); q=G.reshape(-1,3); near=V.body().reshape(-1)<62; F=np.full(len(q),30.,np.float32); t=cKDTree(P); idx=np.flatnonzero(near); dd,j=t.query(q[idx],k=40,workers=-1); F[idx]=(dd-R[j]).min(1); F=gaussian_filter(F.reshape(V.n),2.2); V.add(np.maximum(F,-(V.body()+400)))
    # petites boucles serrees en surface
    vs,fs,_,_=marching_cubes(V.F,0,spacing=(V.g,)*3); vs=vs+V.lo; out=(h.sd(vs)>5); vs=vs[out]; r.shuffle(vs); t=cKDTree(vs); dead=np.zeros(len(vs),bool); C=[]
    for a in range(len(vs)):
        if dead[a]: continue
        C.append(vs[a]); dead[t.query_ball_point(vs[a],5.4)]=True
    V.balls(A(C),3.1+1.1*r.random(len(C))); return V
def fall(h,back=.9,part=0.,front=0.):
    """cheveux qui tombent : de part et d'autre de la raie, puis derriere les epaules"""
    def f(p,v,t):
        s=np.sign(p[:,0:1]-part); s[s==0]=1; high=np.clip(1-p[:,1:2]/62,0,1); zz=np.clip((p[:,2:3]+22)/60,-.2,1.5); low=sst(150,215,p[:,1:2]); inw=-np.clip(p[:,0:1]/60,-1,1)*sst(235,330,p[:,1:2])*.35
        bk=sst(-72,-28,p[:,2:3]); beh=sst(112,160,p[:,1:2])*sst(-62,-14,p[:,2:3]); return .9*v+A([1.,0,0])*(s*high*1.6*bk)+DN*(1.0-.55*high*bk)+BK*(back*zz*(1-high*.6)+1.5*beh)+A([1.,0,0])*(inw-np.sign(p[:,0:1])*sst(58,80,np.abs(p[:,0:1]))*sst(150,200,p[:,1:2])*.8)
    return f
def reach(h,P,side_,back,jit):
    """longueur de meche : s'arrete au-dessus des epaules sur les cotes, plus bas dans le dos"""
    k=.92 if h.sex=='female' else 1.; end=side_*k+(back-side_)*k*(1-sst(-88,-42,P[:,2]))*(1-sst(30,62,np.abs(P[:,0]))); return end-P[:,1]+.62*np.maximum(0,74-np.abs(P[:,0]))*sst(-80,-20,P[:,2])+jit
def long(h):
    h.use='hull'; V=box(h,'long'); V.shell(cap(6.5,9)); r=np.random.default_rng(12)
    P,N=roots(h,8.2,lambda p:h.line(p)>2,12); n=48; ln=reach(h,P,214,322,r.normal(0,7,len(P)))/n; o=1.5+6*r.random(len(P))
    H_=lambda t:o+4*min(1,t/.4)+9*max(0,t-.6)/.4
    side_=np.sign(P[:,0]+1e-6)*sst(-72,-28,P[:,2])
    L,M=trace(h,P,fall(h,part=0.),n,ln,H_,.8,v0=np.c_[side_,0*side_,0*side_]); lockset(V,L,M,lambda t:6.4*(1-t**5)**.7*(.8+.2*np.minimum(1,5*t))+.8,.75,6); return V
def locks(h):
    h.use='hull'; V=box(h,'locks'); V.shell(cap(4,8)); r=np.random.default_rng(14); P,N=roots(h,11.5,lambda p:(h.line(p)>3),14); n=36; ln=reach(h,P,210,252,r.normal(0,10,len(P)))/n; o=4+9*r.random(len(P)); j=r.normal(0,.16,(len(P),3)); b=fall(h,.75,part=0.)
    L,M=trace(h,P,lambda p,v,t:b(p,v,t)+j,n,ln,lambda t:o+7*min(1,2*t),.75,v0=np.c_[np.sign(P[:,0]+1e-6),0*P[:,0],0*P[:,0]]); L=wob(L,M,1.2,26); t_=np.linspace(0,1,n+1)
    for k in range(len(L)): V.stroke(L[k],(4.9+.5*np.sin(t_*ln[k]*n/2.6+k))*(1-.25*t_)*(1+.12*r.normal()),M[k],0)
    return V
def swept(h,V,T,rho=6.2,rad=4.4,lift=3.6,seed=16,thick=3.4):
    """cheveux tires vers le point d'attache T"""
    V.shell(cap(thick,8)); h.use='bare'; P,N=roots(h,rho,lambda p:(h.line(p)>1.5),seed); r=np.random.default_rng(seed); D=np.linalg.norm(P-T,axis=1); n=26; o=lift+1.6*r.random(len(P)); st=D/n*1.12
    L,M=trace(h,P,lambda p,v,t:un(T-p)*np.minimum(1,np.linalg.norm(T-p,axis=1,keepdims=True)/6),n,st,lambda t:o,.9)
    d=np.linalg.norm(L-T,axis=2)
    for k in range(len(L)):
        e=np.argmax(d[k]<9) if (d[k]<9).any() else n; e=max(e,3); t=np.linspace(0,1,e+1); V.stroke(L[k,:e+1],rad*(.62+.38*np.sin(3.14*np.minimum(1,.15+t*.75)))*(1-.35*t**4),M[k,:e+1],.5,5)
def ring(V,c,ax,R,r,n=40): a=un(np.cross(ax,[.3,.2,.9])); b=np.cross(un(ax),a); w=np.linspace(0,2*np.pi,n); V.stroke(c+(a*np.cos(w)[:,None]+b*np.sin(w)[:,None])*R,np.full(n,r))
def ponytail(h):
    V=box(h,'ponytail'); s0=h.tree.query([0,44,-150])[1]; T=h.S[s0]*[0,1,1]; n0=un(h.SN[s0]*[0,1,1]); swept(h,V,T+n0*3); r=np.random.default_rng(18); ax=un(n0+UP*.45); ring(V,T+ax*11,ax,9.5,4.2)
    a=A([1.,0,0]); b=np.cross(ax,a); K=46; n=34
    for k in range(K):
        u=np.sqrt((k+.5)/K); w=k*2.39996; o=(a*np.cos(w)+b*np.sin(w))*u; p=T+ax*6+o*7; v=ax*1.; q=[p]; ln=(262+r.normal(0,14))/n; amp=22*(1+.12*r.normal())
        for i in range(n):
            t=(i+1)/n; v=un(v+DN*.42*min(1,.35+t*3)); c=q[-1]+v*ln; g=h.gr(c[None])[0]; dd=h.sd(c[None])[0]; want=9+10*(1+u*np.dot(o,-BK)/max(u,.1)); c=c+g*max(0,want-dd)*.5; q.append(c)
        q=A(q); t=np.linspace(0,1,n+1); fan=np.interp(t,[0,.1,.35,.75,1],[7,8,21,19,6])/7.; e=np.outer(fan-1,o*7); e[:,0]*=1.25; q=q+e; nn=np.tile(un(o+1e-6),(n+1,1)); V.stroke(q,(5.4*(1-t**6)**.8+.7)*(.75+.25*np.minimum(1,t*6)),nn,.7,6)
    return V
def bun(h):
    V=box(h,'bun'); s0=h.tree.query([0,8,-52])[1]; T=h.S[s0]*[0,1,1]; n0=un(h.SN[s0]*[0,1,1]); swept(h,V,T+n0*3); C=T+n0*27; ax=n0; a=A([1.,0,0]); b=np.cross(ax,a); R=30.; V.balls([C],[R-4]); ring(V,T+n0*5,n0,20,5)
    for k in range(13): # meches enroulees
        w0=k*2*np.pi/13; t=np.linspace(0,1,40); la=np.interp(t,[0,1],[-1.05,1.45]); w=w0+t*4.2; q=C+(a*np.cos(w)[:,None]+b*np.sin(w)[:,None])*(R*np.cos(la))[:,None]*1.08+ax*(R*np.sin(la)*.92)[:,None]; V.stroke(q,5.6*(.55+.45*np.sin(3.14*np.clip(t*.92+.04,0,1))),un(q-C),.55,5)
    return V
def beard(h):
    """barbe courte : joues, machoire, moustache"""
    V=Vol(h,[-92,120,-40],[92,268,140],1.3); f=h.f; mo,no,ch=f['mouth'],f['nose'],f['chin']; h.use='skin'
    def ln(p):
        x=np.abs(p[...,0]); d=p[...,1]; z=p[...,2]; t=np.degrees(np.arctan2(x,z+4)); up=np.interp(t,[0,12,20,30,45,62,72,80],[no+13,no+14,no+19,mo-4,mo-12,no-10,no-26,no-46]); dn=np.interp(t,[0,20,45,70,80],[ch+8,ch+7,ch+1,ch-24,ch-60]); m=np.minimum(np.minimum(d-up,dn-d),(82-t)*1.3)
        lip=np.sqrt((x/27)**2+((d-mo-1)/10.5)**2); return np.minimum(m,(lip-1)*12)
    chin=lambda p:sst(mo-4,ch-4,p[...,1])*sst(20,75,p[...,2]); V.shell(lambda p,m:np.where(m<-1.5,-6,-3+(3+3.4+5.2*chin(p))*sst(-1.5,8,m)),line=ln); r=np.random.default_rng(21)
    i=np.flatnonzero((h.S[:,1]>120)&(h.S[:,1]<262)&(ln(h.S)>1.5)&(h.S[:,2]>-20)); r.shuffle(i); P=h.S[i]; t=cKDTree(P); dead=np.zeros(len(P),bool); k=[]
    for a in range(len(P)):
        if dead[a]: continue
        k.append(a); dead[t.query_ball_point(P[a],4.2)]=True
    P=P[k]; o=2.+4.4*chin(P); L,M=trace(h,P,lambda p,v,t:DN+FW*.25*chin(p)[:,None]+A([1.,0,0])*(-.35*p[:,0:1]/45)*chin(p)[:,None]+r.normal(0,.10,(len(p),3)),4,3.,lambda t:o+.8*np.sin(3.14*t)); lockset(V,L,M,lambda t:2.7*(1-t)**.5+.4,.2,4); return V
def specs(h,kind,solid=False):
    """lunettes ; solid = verres pleins, colles au visage, pour l'impression"""
    V=Vol(h,[-92,66,-28],[92,150,122],1.); ex,ed,ez=h.f['eye']; h.use='skin'; rr=4.1 if solid else 2.7; w=np.linspace(0,2*np.pi,65)
    a,b,e=(23.5,20.5,2.3) if kind=='round' else (26.5,18.5,4.2); front=max(h.P[(np.abs(h.P[:,0])<4)&(np.abs(h.P[:,1]-(ed-2))<5),2].max()+4,ez+13)+(1.5 if solid else 0); zof=lambda x:front-(np.abs(x)/62)**2*9
    sg=lambda c:np.sign(c)*np.abs(c)**(2/e)
    for s_ in(-1,1):
        x=s_*(ex+1.5)+a*sg(np.cos(w)); d=ed+1+b*sg(np.sin(w))-(2.2 if kind!='round' else 0)*np.clip(s_*(x-s_*(ex+1.5))/a,0,1); q=np.c_[x,d,zof(x)]; V.stroke(q,np.full(65,rr))
        if solid:
            G=V.grid(); u=(G[...,0]-s_*(ex+1.5))/a; v_=(G[...,1]-ed-1)/b; q2=((np.abs(u)**e+np.abs(v_)**e)**(1/e)-1)*b; V.add(np.maximum(np.maximum(q2,G[...,2]-(zof(G[...,0])-5.2)),np.maximum(-(V.body()+4),zof(G[...,0])-48-G[...,2])))
        x0=s_*(ex+1.5+a-.5); d0=ed-5; P0=A([x0,d0,zof(x0)]); ear=A([s_*73.,ed-9.,6.]); t=np.linspace(0,1,15)[:,None]; arm=P0*(1-t)+ear*t+A([s_*1.,0,0])*(9*np.sin(3.14*t**.6)*(1-t*.6)); g=h.gr(arm); arm=arm+g*np.maximum(0,1.2-h.sd(arm))[:,None]; hook=A([arm[-1]+[s_*1.,2,-9],arm[-1]+[-s_*1.,14,-20]]); g=h.gr(hook); hook=hook+g*np.maximum(-3,.8-h.sd(hook))[:,None]; arm=np.r_[arm,hook]; V.stroke(arm,np.r_[np.linspace(rr,3.2 if solid else 2.3,15),[2.2,2.]])
        if solid:
            for q in arm[:15]:
                k=h.S[h.tree.query(q)[1]]; V.stroke(A([q,k]),[2.6,2.9])
    x=np.linspace(-(ex+2-a)*.99,(ex+2-a)*.99,11); V.stroke(np.c_[x,ed-5-3.*np.cos(x/(ex+2-a)*1.5),zof(x)+.4],np.full(11,rr*.95))
    if solid:
        for u in x: V.stroke(A([[u,ed-4,zof(u)],[u,ed-2,front-22]]),[2.6,3.2])
    return V
def finish(h,V,name,out,inner=True):
    B=V.body(); F=V.F
    if name in HI:
        G1=V.ax[1][None,:,None]; F=np.minimum(F,np.maximum(B+3.2,G1-62)) # noyau cache dans le crane : le volume est plein
    F=gaussian_filter(F,.55); lb,n=label(F<0); 
    if n>1: c=np.bincount(lb.ravel()); c[0]=0; keep=c.argmax(); F=np.where((lb>0)&(lb!=keep),1.,F)
    F=np.pad(F,1,constant_values=9.); v,f,_,_=marching_cubes(F,0,spacing=(V.g,)*3); v=v+V.lo-V.g
    occ=np.minimum(np.pad(B,1,constant_values=9.),F)<0; o1,o2=gaussian_filter(occ.astype(np.float32),1.6),gaussian_filter(occ.astype(np.float32),6.); gF=np.stack([gaussian_filter(x,.6) for x in np.gradient(gaussian_filter(F,.7))]); c=((v-V.lo+V.g)/V.g).T; nr=un(np.stack([map_coordinates(gF[k],c,order=1) for k in range(3)],-1)); at=lambda O,k:map_coordinates(O,((v+nr*k-V.lo+V.g)/V.g).T,order=1,mode='nearest')
    ao=np.clip(1-1.5*np.maximum(at(o1,2.6)-.16,0),.12,1)*np.clip(1-1.5*np.maximum(at(o2,8)-.26,0),.2,1)
    P=np.c_[v[:,0],-v[:,1],v[:,2]]/1000+[0,h.top,h.f['zc']]; N=nr*[1,-1,1]; a,b,c_=P[f[:,0]],P[f[:,1]],P[f[:,2]]
    if (np.cross(b-a,c_-a)*N[f[:,0]]).sum(1).mean()<0: f=f[:,::-1]
    np.c_[P,N,ao].astype('f4').tofile(out+'.v.bin'); f.astype('u4').tofile(out+'.i.bin'); print(name,h.sex,'sommets',len(P),'faces',len(f)); return P,N,f,ao
PARTS={'buzz':buzz,'short':short,'curly':curly,'afro':afro,'locks':locks,'long':long,'ponytail':ponytail,'bun':bun,'beard':beard,'square':lambda h:specs(h,'square'),'round':lambda h:specs(h,'round'),'square-solid':lambda h:specs(h,'square',True),'round-solid':lambda h:specs(h,'round',True)}
if __name__=='__main__':
    D,sex=sys.argv[1:3]; h=Head(D,sex)
    for k in sys.argv[3].split(','): finish(h,PARTS[k](h),k,f'{D}/{sex}-{k}')
