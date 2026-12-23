import numpy as np, scipy.sparse as sp
def cc(X,Q):
    """Catmull-Clark sur positions + attributs (matrices pleines, faces quad)."""
    n,m=len(X),len(Q); E=np.sort(np.stack([Q,np.roll(Q,-1,1)],2).reshape(-1,2),1)
    key=E[:,0].astype(np.int64)*n+E[:,1]; uk,inv,cnt=np.unique(key,return_inverse=True,return_counts=True); U=np.stack([uk//n,uk%n],1); e=len(U)
    A=lambda r,c,s:sp.coo_matrix((np.ones(len(r),X.dtype),(r,c)),s).tocsr()
    F=X[Q].mean(1); EF=A(inv,np.repeat(np.arange(m),4),(e,m)); mid=X[U].mean(1); bd=cnt!=2
    Ep=np.where(bd[:,None],mid,(X[U].sum(1)+EF@F)/4)
    VF=A(Q.ravel(),np.repeat(np.arange(m),4),(n,m)); val=np.maximum(np.asarray(VF.sum(1)),1); fa=(VF@F)/val
    VE=A(U.ravel(),np.repeat(np.arange(e),2),(n,e)); ev=np.maximum(np.asarray(VE.sum(1)),1); em=(VE@mid)/ev; N=np.maximum(ev,3); Vp=(fa+2*em+(N-3)*X)/N
    if bd.any():
        bi=np.flatnonzero(bd); VB=A(U[bi].ravel(),np.repeat(np.arange(len(bi)),2),(n,len(bi))); c=np.asarray(VB.sum(1)); b=c[:,0]>0; Vp[b]=(X[b]+(VB@mid[bi])[b]/c[b])/2
    ei=inv.reshape(-1,4)+n; fi=np.arange(m)+n+e
    return np.vstack([Vp,Ep,F]).astype(X.dtype),np.concatenate([np.stack([Q[:,i],ei[:,i],fi,ei[:,i-1]],1) for i in range(4)]),int(bd.sum())
class Mesh:
    def __init__(s,Q,n):
        s.Q,s.n=Q,n; s.T=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]); E=np.sort(np.stack([Q,np.roll(Q,-1,1)],2).reshape(-1,2),1); k=np.unique(E[:,0].astype(np.int64)*n+E[:,1]); s.e=np.stack([k//n,k%n],1); e=s.e
        s.Ad=sp.coo_matrix((np.ones(2*len(e),np.float32),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(n,n)).tocsr(); s.L=sp.diags(1/np.asarray(s.Ad.sum(1)).ravel().astype(np.float32))@s.Ad
        t=s.T; s.VT=sp.coo_matrix((np.ones(3*len(t),np.float32),(t.T.ravel(),np.tile(np.arange(len(t)),3))),(n,len(t))).tocsr()
    def smooth(s,x,k):
        x=np.asarray(x,np.float32)
        for _ in range(k): x=.5*x+.5*(s.L@x)
        return x
    def fn(s,P): T=s.T; return np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    def normals(s,P): N=s.VT@s.fn(P); return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
    def grad(s,P,f):
        T=s.T; n=s.fn(P); a2=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-14); nn=n/a2
        g=sum(f[T[:,i],None]*np.cross(nn,P[T[:,(i+2)%3]]-P[T[:,(i+1)%3]]) for i in range(3))/a2
        w=s.VT@a2; return (s.VT@(g*a2))/np.maximum(w,1e-14)
    def wgraph(s,P):
        e=s.e; ln=np.linalg.norm(P[e[:,0]]-P[e[:,1]],axis=1); return sp.coo_matrix((np.r_[ln,ln],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(s.n,s.n)).tocsr()
def ao(P,N,dirs=64,g=.004,bias=.007):
    """occlusion ambiante par tampons de profondeur orthographiques"""
    i=np.arange(dirs)+.5; ph=np.arccos(1-2*i/dirs); th=np.pi*(1+5**.5)*i; D=np.stack([np.cos(th)*np.sin(ph),np.cos(ph),np.sin(th)*np.sin(ph)],1)
    S=np.zeros(len(P)); W=np.zeros(len(P))
    for d in D:
        a=np.cross(d,[0,1,0] if abs(d[1])<.9 else [1,0,0]); a/=np.linalg.norm(a); b=np.cross(d,a)
        u=((P@a-(P@a).min())/g).astype(int)+1; v=((P@b-(P@b).min())/g).astype(int)+1; w=v.max()+2; z=P@d; k=u*w+v
        o=np.argsort(z); buf=np.full((u.max()+2)*w,-9.); buf[k[o]]=z[o]
        B=buf.reshape(-1,w); c=np.maximum(N@d,0)*(1.25 if d[1]>0 else .75)
        S+=c*(z>buf[k]-bias-g*np.sqrt(np.maximum(1-(N@d)**2,0))/np.maximum(N@d,.15)); W+=c
    return S/np.maximum(W,1e-9)
