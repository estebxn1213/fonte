# Tours du corps « au metre ruban » (enveloppe convexe d'une coupe perpendiculaire au membre), en cm.
# usage: measure.py <dossier> s2-male s2-female ; niveaux 0 (jamais entraine), .5 et 1 (le plus entraine)
import sys,json,numpy as np
from scipy.spatial import ConvexHull
from mesh import Mesh
def tape(P,c,ax,w=.004):
    ax=ax/np.linalg.norm(ax); q=P[abs((P-c)@ax)<w]-c; b=np.cross(ax,[0,0,1] if abs(ax[2])<.8 else [1,0,0]); b/=np.linalg.norm(b); return ConvexHull(np.stack([q@b,q@np.cross(ax,b)],1)).area*100 if len(q)>9 else np.nan
def measure(U,SG,mh,H):
    L=U[:,0]>0; r={}; J={k:np.array(v) for k,v in mh.items()}
    def limb(s,a,b,ts,f): return f([tape(U[L&np.isin(SG,s)],a+(b-a)*t,b-a) for t in ts])
    r['bras']=limb(['ua'],J['sho'],J['elb'],np.linspace(.5,.7,5),np.nanmax); r['avant-bras']=limb(['fa'],J['elb'],J['wri'],np.linspace(.12,.4,6),np.nanmax)
    r['cuisse']=limb(['th'],J['hip'],J['kne'],np.linspace(.25,.5,6),np.nanmax); r['mollet']=limb(['sh'],J['kne'],J['ank'],np.linspace(.15,.45,7),np.nanmax)
    up=np.array([0,1.,0]); to=SG=='to'; sy,hy=J['sho'][1],J['hip'][1]; T=lambda h,m:tape(U[m],np.array([0,h,0]),up)
    r['poitrine']=max(T(h,to) for h in np.linspace(sy-.14,sy-.07,6)); r['taille']=min(T(h,to) for h in np.linspace(hy+.14,hy+.26,9)); r['hanches']=max(T(h,np.isin(SG,['to','th'])) for h in np.linspace(hy-.08,hy+.04,7))
    n=np.array([0,1,.35]); hd=np.isin(SG,['hd','to']); r['cou']=min(tape(U[hd&(abs(U[:,0])<.085)],np.array([0,sy+q,U[hd&(abs(U[:,1]-sy-q)<.01),2].mean()]),n) for q in np.linspace(.07,.13,9))
    return r
def vol(P,T): a,b,c=P[T[:,0]],P[T[:,1]],P[T[:,2]]; return abs((a*np.cross(b,c)).sum()/6)*1000
if __name__=='__main__':
    for s in sys.argv[2:]:
        z=np.load(f'{sys.argv[1]}/{s}.npz',allow_pickle=True); U,sw,T,SG,mh=z['U0'].astype(float),z['sw'],z['T'].astype(int),z['SG'],json.loads(str(z['mh'])); H=float(np.ptp(z['P'][:,1])); N=np.zeros_like(U); fn=np.cross(U[T[:,1]]-U[T[:,0]],U[T[:,2]]-U[T[:,0]])
        for i in range(3):
            for k in range(3): N[:,k]+=np.bincount(T[:,i],fn[:,k],len(U))
        N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12); print(f'{s} taille {H*100:.0f} cm')
        for j,(t,k) in enumerate(((0,-.3),(.5,-.3+1.3*.5**.8),(1,1.))):
            Q=U+N*(sw*k)[:,None]; r=measure(Q,SG,mh,H); r['larg.epaules']=np.ptp((z['P']+z['N']*(sw*k)[:,None])[z['zone']==list(z['names']).index('shoulders')][:,0])*100
            if not j: print('niveau '+' '.join(f'{k:>12}' for k in r)+'       litres')
            print(f'{t:<6} '+' '.join(f'{x:12.1f}' for x in r.values())+f'{vol(Q,T):13.1f}')
