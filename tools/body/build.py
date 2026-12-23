# Corps athlete : MakeHuman (CC0) + regions musculaires transferees de Z-Anatomy (CC BY-SA 4.0)
import sys,json,re,numpy as np,scipy.sparse as sp
from scipy.spatial import cKDTree
import glbio
D,sex,out=sys.argv[1],sys.argv[2],sys.argv[3]; LV=2
# --- base
V=[];Q=[];g=None
for l in open(D+'/mh/base.obj'):
    if l[:2]=='v ': V.append([float(x) for x in l.split()[1:4]])
    elif l[:2]=='g ': g=l[2:].strip()
    elif l[:2]=='f ' and g in('body','helper-l-eye','helper-r-eye'): Q.append([int(x.split('/')[0])-1 for x in l.split()[1:]])
V=np.array(V)
def tgt(n,w):
    for l in open(D+'/mh/'+n):
        if l.strip() and l[0]!='#': p=l.split(); V[int(p[0])]+=w*np.array([float(x) for x in p[1:4]])
# corps de depart : sportif ordinaire. MU melange la musculature moyenne (0) et maximale (1) de MakeHuman
MU=dict(male=.04,female=.04)[sex]
tgt(f'caucasian-{sex}-young.target',1); tgt(f'universal-{sex}-young-averagemuscle-averageweight.target',1-MU); tgt(f'universal-{sex}-young-maxmuscle-averageweight.target',MU)
tgt(f'{sex}-young-maxmuscle-averageweight-idealproportions.target',.35)
M_=sex=='male'
MODS={'torso-vshape-incr':(.12,.05)}
for t,w in MODS.items(): tgt(t+'.target',w[0] if M_ else w[1])
if not M_: tgt('female-young-maxmuscle-averageweight-mincup-maxfirmness.target',.7)
sk=json.load(open(D+'/mh/default.mhskel')); J={n:V[i].mean(0) for n,i in sk['joints'].items()}
W=json.load(open(D+'/mh/default_weights.mhw'))['weights']
B=sk['bones']; bj=lambda b,e='head':J[B[b][e]]
def chain(b):
    r=[]
    while b: r.append(b); b=B[b]['parent']
    return r
wt={b:np.zeros(len(V)) for b in W}
for b,l in W.items():
    for i,w in l: wt[b][int(i)]=w
def under(root): return sum((wt[b] for b in wt if root in chain(b)),np.zeros(len(V)))
seg={}
for s in 'LR':
    seg['ua'+s]=under('upperarm01.'+s)-under('lowerarm01.'+s); seg['fa'+s]=under('lowerarm01.'+s)-under('wrist.'+s); seg['ha'+s]=under('wrist.'+s)
    seg['th'+s]=under('upperleg01.'+s)-under('lowerleg01.'+s); seg['sh'+s]=under('lowerleg01.'+s)-under('foot.'+s); seg['fo'+s]=under('foot.'+s)
seg['hd']=under('neck01'); seg['to']=np.maximum(0,1-sum(seg.values()))
SN=list(seg); A0=np.stack([seg[n] for n in SN],1)
# poids de pose (epaule, coude)
P0=np.stack([under(b+'.'+s) for s in 'LR' for b in('clavicle','shoulder01','upperarm01','upperarm02','lowerarm01')],1)
FK=[f'finger{f}-{k}.{s}' for s in 'LR' for f in range(1,6) for k in(1,2,3)]
F0=np.stack([under(b) for b in FK],1)
# --- subdivision Catmull-Clark en matrices creuses
Q=[q if len(q)==4 else q+[q[-1]] for q in Q]
# --- bouche : la poche interieure est coupee a l'anneau des levres (520 en haut, 523 en bas) puis fermee, sinon la statue est creuse derriere les levres
def close_mouth(Q,a=520,z=523,inner=588):
    from collections import defaultdict
    nb=defaultdict(set); vf=defaultdict(list)
    for i,q in enumerate(Q):
        for k in range(4): nb[q[k]].add(q[k-1]); nb[q[k-1]].add(q[k]); vf[q[k]].append(i)
    r=[a,next(b for b in nb[a] if V[b,0]>1e-3)]
    while True:
        c=r[-1]; near={x for i in vf[c] if r[-2] in Q[i] for x in Q[i]}; b=next(x for x in nb[c] if x not in near)
        if b==a: break
        r.append(b)
    m=len(r)//2; assert r[m]==z and len(r)==38,(len(r),r[m])
    ring=set(r); seen={inner}; todo=[inner]
    while todo:
        for b in nb[todo.pop()]:
            if b not in seen and b not in ring: seen.add(b); todo.append(b)
    assert len(seen)<2000,len(seen)
    K=[q for q in Q if not seen&set(q)]; E={(q[k-1],q[k]) for q in K for k in range(4)}; h=m//2
    cap=[[r[i],r[i+1],r[m-i-1],r[m-i]] for i in range(-h,h)]
    if (r[0],r[1]) in E: cap=[q[::-1] for q in cap]
    print('bouche : faces retirees',len(Q)-len(K),'ajoutees',len(cap)); return K+cap
Q=np.array(close_mouth(Q)); used=np.unique(Q); mp=-np.ones(len(V),int); mp[used]=np.arange(len(used)); Q=mp[Q]
X=np.hstack([V[used],A0[used],P0[used],F0[used]])
def cc(X,Q):
    n,m=len(X),len(Q); E=np.sort(np.stack([Q,np.roll(Q,-1,1)],2).reshape(-1,2),1); U,inv,cnt=np.unique(E,axis=0,return_inverse=True,return_counts=True); inv=inv.ravel(); e=len(U)
    F=X[Q].mean(1); fs=np.zeros((e,X.shape[1])); np.add.at(fs,inv,np.repeat(F,4,0)); mid=X[U].mean(1); bd=cnt!=2
    Ep=np.where(bd[:,None],mid,(X[U].sum(1)+fs)/4)
    val=np.zeros(n); np.add.at(val,Q.ravel(),1); fa=np.zeros_like(X); np.add.at(fa,Q.ravel(),np.repeat(F,4,0)); fa/=np.maximum(val,1)[:,None]
    ev=np.zeros(n); np.add.at(ev,U.ravel(),1); em=np.zeros_like(X); np.add.at(em,U.ravel(),np.repeat(mid,2,0)); em/=np.maximum(ev,1)[:,None]
    N=np.maximum(ev,3)[:,None]; Vp=(fa+2*em+(N-3)*X)/N
    bv=np.zeros(n,bool); bv[U[bd].ravel()]=1; b=np.zeros_like(X); c=np.zeros(n); np.add.at(b,U[bd].ravel(),np.repeat(mid[bd],2,0)); np.add.at(c,U[bd].ravel(),1)
    Vp[bv]=(X[bv]+b[bv]/c[bv][:,None])/2
    ei=inv.reshape(-1,4)+n; fi=np.arange(m)+n+e
    return np.vstack([Vp,Ep,F]),np.concatenate([np.stack([Q[:,i],ei[:,i],fi,ei[:,i-1]],1) for i in range(4)])
for _ in range(LV): X,Q=cc(X,Q)
P,S,PW=X[:,:3].copy(),np.clip(X[:,3:3+len(SN)],0,1),np.clip(X[:,3+len(SN):13+len(SN)],0,1); FW=np.clip(X[:,13+len(SN):],0,1); S/=S.sum(1,keepdims=1)
T=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]); n=len(P)
def normals(P):
    fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); N=np.zeros_like(P)
    for i in range(3): np.add.at(N,T[:,i],fn)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=1),1e-12)
e=np.concatenate([Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]]); Ad=sp.coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(n,n)).tocsr(); Ad.data[:]=1
L=sp.diags(1/np.asarray(Ad.sum(1)).ravel())@Ad
def smooth(x,k):
    for _ in range(k): x=.5*x+.5*(L@x)
    return x
SC=.1; P*=SC; J={a:b*SC for a,b in J.items()}   # metres
# --- repere commun avec l'atlas
_,ms=glbio.meshes(D+'/atlas/male.glb'); M=[(x[1]['key'],x[1]['side'][0],x[2],x[3]) for x in ms if x[1].get('key') and x[1].get('layer')=='superficial']
def mv(k,s='l'): return next(v for a,b,v,f in M if a==k and b==s)
def low(v,q=.03): return v[v[:,1]<=np.quantile(v[:,1],q)].mean(0)
def top(v,q=.97): return v[v[:,1]>=np.quantile(v[:,1],q)].mean(0)
aj={}
aj['sho']=np.array([.172,top(mv('deltoid_lateral'))[1]-.025,-.035]); aj['elb']=(low(mv('triceps_lateral'))+low(mv('biceps_brachii_long')))/2; aj['wri']=low(mv('pronator_quadratus'))
aj['hip']=np.array([.088,.87,-.01]); aj['kne']=np.array([.088,.455,-.02]); aj['ank']=np.array([.085,.075,-.035])
print('atlas joints',{k:np.round(v,3).tolist() for k,v in aj.items()})
mj=lambda b:J[B[b]['head']]
mh={'sho':mj('upperarm01.L'),'elb':mj('lowerarm01.L'),'wri':mj('wrist.L'),'hip':mj('upperleg01.L'),'kne':mj('lowerleg01.L'),'ank':mj('foot.L')}
print('mh joints',{k:np.round(v,3).tolist() for k,v in mh.items()},'height',np.ptp(P[:,1]))
mir=np.array([-1,1,1.])
def frame(a,b,fw=np.array([0,0,1.])):
    y=(b-a)/np.linalg.norm(b-a); x=np.cross(y,fw); x/=np.linalg.norm(x); return np.stack([x,y,np.cross(x,y)]),np.linalg.norm(b-a)
AL=np.concatenate([m[2] for m in M])
Y=np.zeros((n,3)); 
def seglim(a,b,m1,m2,rad):
    Fm,lm=frame(a,b); Fa,la=frame(m1,m2); s=np.array([rad,la/lm,rad]); return lambda p:((p-a)@Fm.T*s)@Fa+m1
# torse : affine par tranches de hauteur (epaule/hanche) + largeur
def torso(p):
    y=np.interp(p[:,1],[mh['kne'][1],mh['hip'][1],mh['sho'][1],P[:,1].max()],[aj['kne'][1],aj['hip'][1],aj['sho'][1],1.705]); q=p.copy(); q[:,1]=y
    sx=np.interp(p[:,1],[mh['hip'][1],mh['sho'][1]],[aj['hip'][0]/mh['hip'][0],aj['sho'][0]/mh['sho'][0]]); q[:,0]*=sx; q[:,2]=(p[:,2]-CZ[0])*.92+CZ[1]; return q
tm=S[:,SN.index('to')]>.8; band=lambda Z,y0,y1:Z[(Z[:,1]>y0)&(Z[:,1]<y1)&(abs(Z[:,0])<.12)][:,2]
hy=mh['sho'][1]; ay=aj['sho'][1]; zb=band(P[tm],mh['hip'][1]+.1,hy-.1); za=band(AL,aj['hip'][1]+.1,ay-.1); CZ=((zb.min()+zb.max())/2,(za.min()+za.max())/2); print('CZ',CZ,np.ptp(zb),np.ptp(za))
for i,nm in enumerate(SN):
    s=nm[-1] if nm not in('hd','to') else 'L'; m=mir if s=='R' else np.ones(3); p=P*m
    f={'ua':('sho','elb',.80),'fa':('elb','wri',.95),'ha':('elb','wri',.95),'th':('hip','kne',.92),'sh':('kne','ank',.95),'fo':('kne','ank',.95)}.get(nm[:2])
    q=torso(p) if not f else seglim(mh[f[0]],mh[f[1]],aj[f[0]],aj[f[1]],f[2])(p)
    Y+=S[:,[i]]*(q*m)
# recalage non rigide doux sur la surface superficielle
sv=[];sl=[]; names=[f'{k}|{s}' for k,s,_,_ in M]
rng=np.random.default_rng(1)
for i,(k_,s,v,f) in enumerate(M):
    a=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1)/2; c=max(300,int(a.sum()*250000)); fi=rng.choice(len(f),c,p=a/a.sum()); r=rng.random((c,2)); z=r.sum(1)>1; r[z]=1-r[z]
    t=v[f[fi]]; sv.append(t[:,0]+r[:,:1]*(t[:,1]-t[:,0])+r[:,1:]*(t[:,2]-t[:,0])); sl.append(np.full(c,i))
sv=np.concatenate(sv); sl=np.concatenate(sl); tree=cKDTree(sv)
NA=normals(P); no=S[:,[SN.index(x) for x in SN if x[:2] in('ha','fo','hd')]].sum(1)
for it in range(4):
    # vise la surface vue de l'exterieur
    d,j=tree.query(Y+NA*.03,workers=6); dl=sv[j]-Y; dl*=(1-no)[:,None]; Y+=smooth(np.clip(dl,-.05,.05),60)*.7
    print('it',it,'median mm',round(float(np.median(np.linalg.norm(dl,axis=1))*1000),1))
# --- etiquettes : vote de voisins vus de l'exterieur, puis distance a la frontiere
d,j=tree.query(Y+NA*.012,k=12,workers=6); lab=sl[j]; onehot=sp.coo_matrix(((1/(d+.002)).ravel(),(np.repeat(np.arange(n),12),lab.ravel())),(n,len(M))).tocsr()
for _ in range(10): onehot=.5*onehot+.5*(L@onehot)
O=onehot.toarray(); O/=O.sum(1,keepdims=1); own=O.argmax(1)
np.savez(out+'.npz',FW=FW,FJ=np.array([bj(b) for b in FK]+[bj('wrist.L'),bj('wrist.R')])*SC,FT=np.array([bj(b,'tail') for b in FK])*SC,P=P,Q=Q,T=T,S=S,PW=PW,own=own,O=np.sort(O,1)[:,-2:],names=np.array(names),SN=np.array(SN),no=no,mh=json.dumps({k:v.tolist() for k,v in mh.items()}),Y=Y)
print(n,len(T)); 
import collections; print(collections.Counter(np.array(names)[own]).most_common(60))
