import sys,json,time,numpy as np,scipy.sparse as sp
from scipy.spatial import cKDTree
from scipy.sparse.csgraph import dijkstra,connected_components
import glbio
from mesh import cc,Mesh,ao
D,src,sex,out=sys.argv[1:5]; t0=time.time(); tick=lambda s:print(f'{time.time()-t0:5.1f}s {s}',flush=True)
z=np.load(src+'.npz',allow_pickle=True); P,Q,S,PW,FW,no,Y,FJ,FT=[z[k] for k in('P','Q','S','PW','FW','no','Y','FJ','FT')]; SN=list(z['SN']); mh={k:np.array(v) for k,v in json.loads(str(z['mh'])).items()}; FJ,FT=FJ*10,FT*10; M_=sex=='male'
aj=dict(sho=np.array([.172,1.40,-.035]))
# --- atlas : muscles visibles (superficiels + quelques profonds qui affleurent)
DEEP={'infraspinatus','teres_minor','semimembranosus'}
_,ms=glbio.meshes(D+'/atlas/male.glb'); AT=[(x[1]['key'],x[1]['side'][0],x[2],x[3]) for x in ms if x[1].get('key') and (x[1].get('layer')=='superficial' or x[1]['key'] in DEEP) and 'serratus_posterior' not in x[1]['key']]
low=lambda k:(lambda v:v[v[:,1]<=np.quantile(v[:,1],.03)].mean(0))(next(v for a,s,v,f in AT if a==k and s=='l'))
aj['sho'][1]=(lambda v:v[v[:,1]>=np.quantile(v[:,1],.97)].mean(0))(next(v for a,s,v,f in AT if a=='deltoid_lateral' and s=='l'))[1]-.025
aj['elb']=(low('triceps_lateral')+low('biceps_brachii_long'))/2; sho,elb=aj['sho'],aj['elb']; hum=lambda t:sho+t*(elb-sho)
tz=sorted((v[:,1].mean(),a) for a,s,v,f in AT if a.startswith('trapezius') and s=='l'); TRAP={tz[2][1]:'tu',tz[1][1]:'tm',tz[0][1]:'tl'}
ZN=['none','chest','shoulders','biceps','triceps','forearms','lats','upper_back','traps','lower_back','abdominals','glutes','abductors','adductors','quadriceps','hamstrings','calves','neck']
# unite : (nom, zone, relief mm, sillon mm)
R=[('pectoralis_major_clav','pc','chest',5,2.2),('pectoralis','pb','chest',9,4),('deltoid_ant','da','shoulders',7,2.6),('deltoid_lat','dl','shoulders',8,2.6),('deltoid_post','dp','shoulders',7,2.8),('biceps_brachii','bi','biceps',8,3),('brachialis','br','biceps',3,2.2),('coracobr','br','biceps',3,2.2),
('triceps_long','to','triceps',7,2.8),('triceps','tt','triceps',8,2.8),('latissimus','la','lats',9,3.2),('teres_major','tj','upper_back',7,2.6),('teres_minor','in','upper_back',6,2.6),('infraspinatus','in','upper_back',6,2.6),('levator','tu','traps',5,2),('serratus_ant','sa','abdominals',4,2.4),('rectus_abd','ra','abdominals',5,2.6),('external_obl','eo','abdominals',4,2.2),
('gluteus_max','gx','glutes',9,3),('gluteus_med','gm','abductors',4,1.5),('tensor','tf','abductors',4,1.4),('rectus_fem','rf','quadriceps',8,2.8),('vastus_lat','vl','quadriceps',9,3.2),('vastus_med','vm','quadriceps',10,3.2),('sartorius','sr','quadriceps',2,1.8),('biceps_fem','bf','hamstrings',8,3),('semi','st','hamstrings',7,3),
('adductor','ad','adductors',5,2.2),('gracilis','ad','adductors',5,2.2),('gastrocnemius_l','gl','calves',8,3),('gastrocnemius_m','gk','calves',10,3.2),('soleus','so','calves',4,2.4),('plantaris','so','calves',4,2.4),('tibialis_ant','ta','calves',5,2.2),('fibul','fi','calves',4,2),('extensor_digitorum_longus','fi','calves',4,2),('extensor_hall','fi','calves',4,2),('flexor_digitorum_longus','so','calves',4,2.4),('flexor_hall','so','calves',4,2.4),
('brachioradialis','bo','forearms',6,2.4),('extensor_carpi_radialis','bo','forearms',6,2.4),('sterno','sc','neck',4,2),('scalen','sc','neck',2,1.5),('splen','tu','traps',5,2)]
TR={'tu':('tu','traps',6,2.4),'tm':('tm','upper_back',5,2),'tl':('tm','upper_back',5,2)}
def unit(k):
    if k in TRAP: return TR[TRAP[k]]
    for r in R:
        if k.startswith(r[0]): return r[1:]
    return ('fx','forearms',5,2.2) if any(s in k for s in('flexor','palmaris','pronator')) else ('ex','forearms',4,2)
U={};UL=[];um=[]
for k,s,_,_ in AT:
    a=unit(k)
    if (a[0],s) not in U: U[(a[0],s)]=len(UL); UL.append(a)
    um.append(U[(a[0],s)])
for s in 'lr': U[('er',s)]=len(UL); UL.append(('er','lower_back',6,2.8))
um=np.array(um); un=list(U); K=len(un); uz=np.array([ZN.index(a[1]) for a in UL]); uh=np.array([a[2] for a in UL])*1e-3; ug=np.array([a[3] for a in UL])*1e-3; flip=np.array([U[(a,'r' if b=='l' else 'l')] for a,b in un]); isl=np.array([b=='l' for _,b in un]); uid=lambda *a:[i for i,q in enumerate(un) if q[0] in a]
rng=np.random.default_rng(1); sv=[];sl=[]
for i,(k_,s,v,f) in enumerate(AT):
    a=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1)/2; c=max(300,int(a.sum()*420000)); fi=rng.choice(len(f),c,p=a/a.sum()); r=rng.random((c,2)); q=r.sum(1)>1; r[q]=1-r[q]; t=v[f[fi]]
    sv.append(t[:,0]+r[:,:1]*(t[:,1]-t[:,0])+r[:,1:]*(t[:,2]-t[:,0])); sl.append(np.full(c,i))
sv=np.concatenate(sv); sl=np.concatenate(sl); tree=cKDTree(sv); tick(f'atlas {len(sv)}')
# --- etiquettes au niveau 2
m=Mesh(Q,len(P)); n=m.n; N0=m.normals(P); NS=m.normals(m.smooth(P,12)); seg=np.array([x[:2] for x in SN])[S.argmax(1)]; Tor=S[:,SN.index('to')]
d,j=tree.query(Y+NS*.010,k=10,workers=8); H=np.zeros((n,K),np.float32); np.add.at(H,(np.repeat(np.arange(n),10),um[sl[j]].ravel()),(1/(d+.002)).ravel().astype(np.float32)); H/=H.sum(1,keepdims=True)
_,mi=cKDTree(P).query(P*[-1,1,1],workers=8); H=.5*(H+H[mi][:,flip]); side=P[:,0]>=0; H[np.where(side,False,True)[:,None]&isl[None]]=0; H[side[:,None]&~isl[None]]=0
ok={'th':['glutes','abductors','quadriceps','hamstrings','adductors'],'sh':['calves'],'ua':['biceps','triceps','shoulders'],'fa':['forearms'],'to':['chest','lower_back','shoulders','lats','upper_back','traps','abdominals','glutes','abductors','adductors','quadriceps','hamstrings','neck','triceps']}
for g,zs in ok.items(): H[np.ix_(seg==g,~np.isin(uz,[ZN.index(q) for q in zs]))]=0
ax,ay=abs(Y[:,0]),Y[:,1]; fr=NS[:,2]>0; tap=np.interp(ay,[.90,1.0,1.1,1.24],[.03,.055,.066,.070]); ra=(Tor>.5)&fr&(ax<tap)&(ay>.90)&(ay<1.235); lb=(Tor>.5)&~fr&(ax<np.interp(ay,[.95,1.0,1.10,1.20],[.022,.052,.042,.010]))&(ay>.95)&(ay<1.20)
for q,nm in((ra,'ra'),(lb,'er')):
    for s,sd in(('l',side),('r',~side)): w=q&sd; keep=H[w][:,uid('pb')].sum(1) if nm=='ra' else 0; H[w]*=.15; H[w,U[(nm,s)]]=1
for it,k in enumerate((14,14,10)):
    H=m.smooth(H,k); u=H.argmax(1)
    if it<2: H=np.eye(K,dtype=np.float32)[u]
for _ in range(2):   # ilots parasites
    k=u[m.e[:,0]]==u[m.e[:,1]]; nc,co=connected_components(sp.coo_matrix((np.ones(k.sum()),(m.e[k,0],m.e[k,1])),(n,n)),directed=False); sz=np.bincount(co); bad=np.zeros(n,bool)
    for i in np.unique(u): q=u==i; bad|=q&(sz[co]<.3*sz[co[q]].max())
    H[bad,u[bad]]=0; H=.5*(H+H[mi][:,flip]); H=m.smooth(H,4); u=H.argmax(1)
tick('etiquettes')
# --- niveau 3
X=np.hstack([P,Y,S,PW,FW,no[:,None],H]).astype(np.float32); X,Q,nb=cc(X,Q); print('bords ouverts',nb); c=np.cumsum([3,3,S.shape[1],PW.shape[1],FW.shape[1],1]); P,Y,S,PW,FW,no,H=np.split(X,c,1); no=no[:,0]; P=P.astype(float); m=Mesh(Q,len(P)); n=m.n; e=m.e; Tor=S[:,SN.index('to')]
H=m.smooth(H,6); u=H.argmax(1).astype(int); G=m.wgraph(P); tick(f'niveau 3 : {n}')
c=u[e[:,0]]!=u[e[:,1]]; a_,b_=e[c,0],e[c,1]; la,lb=u[a_],u[b_]; fa=np.maximum(H[a_,la]-H[a_,lb],0)+1e-6; fb=np.maximum(H[b_,lb]-H[b_,la],0)+1e-6; t=fa/(fa+fb); ln=np.linalg.norm(P[a_]-P[b_],axis=1)
def geo(src,d0,lim):
    G2=sp.bmat([[G,None],[sp.coo_matrix((d0+1e-7,(np.zeros(len(src),int),src)),(1,n)),sp.coo_matrix((1,1))]]).tocsr(); r=dijkstra(G2,indices=n,limit=lim).ravel()[:n]; r[~np.isfinite(r)]=lim; return r
sd=np.full(n,1.); np.minimum.at(sd,a_,t*ln); np.minimum.at(sd,b_,(1-t)*ln); q=np.flatnonzero(sd<1); dist=m.smooth(geo(q,sd[q],.05),2)
neutral=no>.5; Ru=np.array([max(2e-3,np.quantile(dist[(u==i)&~neutral],.93)) if ((u==i)&~neutral).sum()>9 else .01 for i in range(K)]); belly=np.sin(np.clip(dist/Ru[u],0,1)*np.pi/2)
fade=m.smooth(np.clip(1-no*1.5,0,1),24); gain=.5 if M_ else .36; # relief discret : muscles visibles, pas une seche de competition
NS=m.normals(m.smooth(P,30)); tick('distances')
# relief propre a l'atlas : hauteur signee, filtree passe-haut
YN=m.normals(Y); YN=np.where((YN*NS).sum(1,keepdims=True)<.2,NS,YN); d,j=tree.query(Y+YN*.006,k=8,workers=8); w=1/(d+.0015); hd=(((sv[j]-Y[:,None])*YN[:,None]).sum(2)*w).sum(1)/w.sum(1); hd=np.clip(hd,-.012,.012); hd=m.smooth(hd,8); hp=np.clip(hd-m.smooth(hd,110),-.003,.003); hp=.5*(hp+hp[cKDTree(P).query(P*[-1,1,1],workers=8)[1]]); tick(f'relief atlas {np.std(hp)*1e3:.2f} mm')
h=belly*uh[u]*.8*gain-np.exp(-(dist/.0040)**2)*ug[u]*gain
wa=np.where(np.isin(u,uid('ra','er','eo')),.25,1.); wa[np.isin(u,uid('eo'))]=.6; wa[np.isin(u,uid('tf','gm','ad'))]=.35; h+=m.smooth(wa,10)*hp*(.6 if M_ else .4)
# abdominaux : ligne blanche + 3 intersections
ra=m.smooth(np.isin(u,uid('ra')),3); ax,ay=abs(Y[:,0]),Y[:,1]; g=np.exp(-(ax/.0045)**2)*.0042
cuts=(1.040,1.102,1.163); yy=ay-ax*.12
for yc in cuts: g=np.maximum(g,np.exp(-((yy-yc)/.0048)**2)*.0042*np.clip((ax-.002)/.01,0,1)*np.clip((.070-ax)/.012,0,1))
cell=np.minimum.reduce([abs(yy-yc) for yc in cuts]); h+=ra*(-g+np.sin(np.clip(cell/.026,0,1)*np.pi/2)*.0032*np.clip(ax/.012,0,1))*gain
# gouttiere vertebrale
bk=(m.normals(m.smooth(P,60))[:,2]<-.3)&(Tor>.5); h-=m.smooth(bk,8)*np.exp(-(P[:,0]/.010)**2)*.0035*gain*np.clip((ay-.93)/.05,0,1)
h=m.smooth(h*fade,2)
# gonflement
zz=uz[u].astype(int); zz[neutral]=0; bz=np.unique(e[zz[e[:,0]]!=zz[e[:,1]]]); dz=geo(bz,np.zeros(len(bz)),.09)
Rz=np.array([max(2e-3,np.quantile(dz[zz==i],.88)) if (zz==i).sum()>9 else .01 for i in range(len(ZN))])[zz]; xz=np.clip(dz/Rz,0,1); xz=xz*xz*(3-2*xz)
AMP=dict(none=0,chest=18,shoulders=10,biceps=14,triceps=14,forearms=6,lats=16,upper_back=10,traps=9,lower_back=6,abdominals=5,glutes=15,abductors=7,adductors=8,quadriceps=17,hamstrings=14,calves=5,neck=5); amp=np.array([AMP[k] for k in ZN])*1e-3*(1 if M_ else .76)
Rm=np.array([np.quantile(dz[zz==i],.95) if (zz==i).sum()>9 else 0 for i in range(len(ZN))]); amp=np.minimum(amp,Rm*.62); print('ampleur mm',dict(zip(ZN,np.round(amp*1e3,1)))); sw=m.smooth(xz*(.75+.25*belly)*fade*(zz>0),60)*amp[zz]; tick('gonflement')
P2=P+NS*h[:,None]
hd_=m.smooth(np.clip((P[:,1]-(mh['sho'][1]+.115))/.05,0,1),20)[:,None]; P2=P2*(1-.55*hd_)+m.smooth(P2,70)*.55*hd_   # visage simplifie
# --- tenue : distance signee au bord du tissu (metres)
hy,sy=mh['hip'][1],mh['sho'][1]; arm=S[:,[i for i,q in enumerate(SN) if q[:2] in('ua','fa','ha')]].sum(1); yy=P[:,1]; ax=abs(P[:,0]); ty=hy+.080-.02*np.clip(P[:,2]/.1,-1,1); sdv=np.minimum(np.minimum(ty-yy,yy-(hy-.135)),(.06-arm)*.2)
if not M_:
    f=P[:,2]>np.median(P[Tor>.8,2]); top=sy-.045-np.where(f,.02,.0)*np.cos(np.clip(ax/.07,0,1)*np.pi/2); body=np.minimum(np.minimum(top-yy+.012,yy-(sy-.222)),(.30-arm)*.12)
    xc=np.where(f,.080,np.interp(yy,[sy-.12,sy-.02,sy+.05],[.022,.040,.080])); strap=np.minimum.reduce([.018-abs(ax-xc),yy-(sy-.13),sy+.12-yy,(.22-arm)*.12]); kk=.02; h_=np.clip(.5+.5*(body-strap)/kk,0,1); sdv=np.maximum(sdv,strap*(1-h_)+body*h_+kk*h_*(1-h_))
sdv=m.smooth(sdv,3); core=np.clip(sdv/.02,0,1); core=m.smooth(core*core*(3-2*core),20)[:,None]*(.6 if M_ else .75); P2=P2*(1-core)+m.smooth(P2,60)*core
if not M_:   # le tissu est tendu : aucun relief a la pointe de la poitrine
    for s_ in (1,-1):
        c_=np.flatnonzero((zz==ZN.index('chest'))&(P[:,0]*s_>.04)); c_=P[c_[P[c_,2].argmax()]]; w_=np.clip(1.6-np.linalg.norm(P-c_,axis=1)/.035,0,1); w_=m.smooth(w_*w_*(3-2*w_),10)[:,None]; P2=P2*(1-w_)+m.smooth(P2,260)*w_
# le short est tendu d'une fesse a l'autre : le pli de l'entrejambe ne se dessine pas, et rien n'y gonfle
c_=np.flatnonzero((ax<.0015)&(yy<hy+.05)&(yy>hy-.3)); c_=P[c_[yy[c_].argmin()]]; w_=np.clip(1.7-np.linalg.norm((P-c_-[0,.030,-.065])/[.045,.050,.070],axis=1),0,1); w_=m.smooth(w_*w_*(3-2*w_),10); P2=P2*(1-w_[:,None])+m.smooth(P2,500)*w_[:,None]; sw=sw*(1-.8*w_)
P2+=m.normals(P2)*(np.clip(sdv/.0035+.5,0,1)*.0024)[:,None]; cl=np.clip(sdv,-.03,.03)
# --- fibres : 2 coordonnees perpendiculaires a la direction du muscle (repere atlas, cote gauche)
YL=Y*np.where(P[:,:1]>=0,1,-1)**np.array([[1,0,0]]); FO={'pc':hum(.30),'pb':hum(.30),'la':hum(.14),'tm':sho+[-.012,.03,-.01],'tu':sho+[-.012,.03,-.01],'da':hum(.62),'dl':hum(.62),'dp':hum(.62),'gx':np.array([.145,.80,-.03]),'in':sho+[-.01,.005,-.01],'tj':hum(.16)}; AX={'ra':[0,1,0],'er':[.06,1,0],'eo':[-.62,-.78,.1],'sa':[.8,-.5,.3]}
fib=np.zeros((n,2))
for i,(nm,s) in enumerate(un):
    w=u==i
    if not w.any(): continue
    pt=np.concatenate([v for (a,b,v,f),k in zip(AT,um) if un[k]==(nm,'l')]) if nm not in('er',) else YL[w]; c0=pt.mean(0)
    if nm in FO: F0=np.asarray(FO[nm]); a=c0-F0; r0=np.linalg.norm(a); a/=r0
    else: a=np.array(AX[nm],float) if nm in AX else np.linalg.svd(pt-c0,full_matrices=False)[2][0]; a/=np.linalg.norm(a)
    b1=np.cross(a,[0,0,1] if abs(a[2])<.8 else [1,0,0]); b1/=np.linalg.norm(b1); b2=np.cross(a,b1)
    if nm in FO: v=YL[w]-F0; v=v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),.02)*r0
    else: v=YL[w]-c0
    fib[w]=np.stack([v@b1,v@b2],1)
U0=P2.copy(); SG=np.array([x[:2] for x in SN])[S.argmax(1)]   # avant la pose, pour measure.py
# --- posture
def rot(P,c,axs,a):
    w=np.flatnonzero(np.abs(a)>1e-5)
    if len(w)<len(P): R_=P.copy(); R_[w]=rot_(P[w],c,axs,a[w]); return R_
    return rot_(P,c,axs,a)
def rot_(P,c,axs,a): k=np.array(axs,float); k/=np.linalg.norm(k); v=P-c; ca,sa=np.cos(a)[:,None],np.sin(a)[:,None]; return c+v*ca+np.cross(k,v)*sa+k*(v@k)[:,None]*(1-ca)
CS=1; CURL={1:(6,14,14),2:(26,34,22),3:(32,38,24),4:(36,40,26),5:(38,42,26)}
for i,s in enumerate((1,-1)):
    b=i*15; wr=FJ[30+i]; kn=lambda f,k:FJ[b+(f-1)*3+k-1]; pn=np.cross(kn(2,1)-wr,kn(5,1)-wr); pn/=np.linalg.norm(pn)
    for f in range(1,6):
        fd=FT[b+(f-1)*3+2]-kn(f,1); axf=np.cross(pn,fd)
        for k in(3,2,1): P2=rot(P2,kn(f,k),axf,CS*s*np.radians(CURL[f][k-1])*FW[:,b+(f-1)*3+k-1])
LEG=3.4 if M_ else 2.6
for i,s in enumerate((1,-1)):
    c=PW[:,i*5:(i+1)*5]; mm=np.array([s,1,1.]); jo,el,wr=mh['sho']*mm,mh['elb']*mm,mh['wri']*mm; fd=wr-el; ha=S[:,[SN.index(('ha'+'LR'[i]))]].ravel(); fa_=np.clip(c[:,4],0,1); al=np.clip(((P2-el)@fd)/(fd@fd),0,1)
    P2=rot(P2,el,fd,-s*np.radians(40)*fa_*al)                       # pronation : paumes vers les cuisses
    P2=rot(P2,el,np.cross([0,0,1],fd),-np.radians(0)*fa_) ; P2=rot(P2,el,(1,0,0),-np.radians(9)*fa_)
    P2=rot(P2,jo,(0,0,1),-s*np.radians(29 if M_ else 31)*(.3*c[:,1]+.7*c[:,2])); P2=rot(P2,jo,(1,0,0),np.radians(3)*c[:,2])
for s,k in((1,'L'),(-1,'R')):
    mm=np.array([s,1,1.]); c=m.smooth(sum(S[:,SN.index(q+k)] for q in('th','sh','fo')),50); P2=rot(P2,mh['hip']*mm,(0,0,1),-s*np.radians(LEG)*c); f=m.smooth(S[:,SN.index('fo'+k)],16); an=rot((mh['ank']*mm)[None],mh['hip']*mm,(0,0,1),np.array([-s*np.radians(LEG)]))[0]; P2=rot(P2,an,(0,0,1),s*np.radians(LEG)*f)
P2[:,1]-=P2[:,1].min(); P2[:,2]-=(P2[:,2].min()+P2[:,2].max())/2
N=m.normals(P2); g=m.grad(P2,sw); occ=m.smooth(ao(P2,N),2); cv=((m.smooth(P2,10)-P2)*N).sum(1); br=((m.smooth(P2,90)-P2)*N).sum(1); cav=np.clip(cv*420+br*70,-1,1); tick('posture + occlusion')
edge=np.clip(dist/.006,0,1); thin=np.clip(m.smooth(sum(S[:,[SN.index(q+k)]].ravel() for q in('ha',) for k in 'LR'),6),0,1)
q0=np.unique(e[(zz[e[:,0]]==0)!=(zz[e[:,1]]==0)]); rim=np.clip(geo(q0,np.zeros(len(q0)),.03)/.018-.12,0,1); belly*=fade*m.smooth(rim*rim*(3-2*rim),6)*(zz>0)   # la couleur s'eteint avant la tete, les mains et les pieds
np.savez(out,P=P2.astype(np.float32),T=m.T.astype(np.uint32),N=N.astype(np.float32),zone=zz.astype(np.uint8),unit=u.astype(np.uint8),belly=belly,edge=edge,sw=sw,g=g,occ=occ,cav=cav,cloth=cl,fib=fib,thin=thin,fade=fade,U0=U0.astype(np.float32),SG=SG,mh=json.dumps({k:v.tolist() for k,v in mh.items()}),names=np.array(ZN))
json.dump(dict(n=int(n),t=int(len(m.T)),height=float(np.ptp(P2[:,1])),zones=ZN),open(out+'.json','w'))
V=np.hstack([P2,N,zz[:,None],belly[:,None],edge[:,None],sw[:,None],g,occ[:,None],cav[:,None],cl[:,None],fib,thin[:,None],u[:,None]]).astype('<f4'); V.tofile(out+'.v.bin'); m.T.astype('<u4').tofile(out+'.i.bin')
tick('fin'); print(sex,n,{ZN[i]:int((zz==i).sum()) for i in range(len(ZN))},'h',round(float(np.ptp(P2[:,1])),3),'occ',np.round(np.quantile(occ,[.05,.5,.95]),2))
