import json,struct,numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(p):
    b=open(p,'rb').read(); n=struct.unpack_from('<I',b,12)[0]; js=json.loads(b[20:20+n]); return js,b[20+n+8:]
def acc(js,bn,i):
    a=js['accessors'][i]; bv=js['bufferViews'][a['bufferView']]; t=np.dtype(CT[a['componentType']]); c=NC[a['type']]
    o=bv.get('byteOffset',0)+a.get('byteOffset',0); st=bv.get('byteStride',0) or t.itemsize*c
    r=np.lib.stride_tricks.as_strided(np.frombuffer(bn,np.uint8,offset=o,count=st*(a['count']-1)+t.itemsize*c),(a['count'],t.itemsize*c),(st,1)).copy().view(t).astype(float)
    if a.get('normalized'): r=np.maximum(r/np.iinfo(t).max,-1)
    return r
def mat(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4,4).T
    x,y,z,w=n.get('rotation',[0,0,0,1]); R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    M=np.eye(4); M[:3,:3]=R*np.array(n.get('scale',[1,1,1])); M[:3,3]=n.get('translation',[0,0,0]); return M
def meshes(p):
    js,bn=load(p); out=[]
    def rec(i,M):
        n=js['nodes'][i]; M=M@mat(n)
        if 'mesh' in n:
            for pr in js['meshes'][n['mesh']]['primitives']:
                v=acc(js,bn,pr['attributes']['POSITION'])@M[:3,:3].T+M[:3,3]
                f=acc(js,bn,pr['indices']).astype(int).reshape(-1,3); out.append((n.get('name'),n.get('extras',{}),v,f))
        for c in n.get('children',[]): rec(c,M)
    for r in js['scenes'][js.get('scene',0)]['nodes']: rec(r,np.eye(4))
    return js,out
def save(p,v,f,attrs={},extra={}):
    bl=[];bvs=[];ac=[]
    def add(a,ty,tg,ct):
        b=a.tobytes(); o=sum(map(len,bl)); bl.append(b+b'\0'*(-len(b)%4)); bvs.append(dict(buffer=0,byteOffset=o,byteLength=len(b),target=tg))
        d=dict(bufferView=len(bvs)-1,componentType=ct,count=len(a),type=ty)
        if tg==34962 and ty=='VEC3': d['min']=a.min(0).tolist(); d['max']=a.max(0).tolist()
        ac.append(d); return len(ac)-1
    at={'POSITION':add(v.astype('<f4'),'VEC3',34962,5126)}
    for k,a in attrs.items():
        a=a.astype('<f4'); at[k]=add(a,'SCALAR' if a.ndim==1 else 'VEC%d'%a.shape[1],34962,5126)
    ix=add(f.astype('<u4').ravel(),'SCALAR',34963,5125); bn=b''.join(bl)
    js=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,extras=extra)],meshes=[dict(primitives=[dict(attributes=at,indices=ix)])],accessors=ac,bufferViews=bvs,buffers=[dict(byteLength=len(bn))])
    j=json.dumps(js).encode(); j+=b' '*(-len(j)%4)
    open(p,'wb').write(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(bn))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(bn),b'BIN\0')+bn)
