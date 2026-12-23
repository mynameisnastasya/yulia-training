import numpy as np, json, base64, trimesh
D='/home/claude/dl/mh/makehuman/data/'
V=[];F={};g=None
for l in open(D+'3dobjs/base.obj'):
    if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
    elif l[0]=='g':g=l.split()[1]
    elif l[0]=='f':F.setdefault(g,[]).append([int(x.split('/')[0])-1 for x in l.split()[1:]])
V=np.array(V)
def tgt(n,k):
    for l in open(D+'targets/'+n+'.target'):
        if l[0]=='#' or not l.strip():continue
        a=l.split();V[int(a[0])]+=k*np.array([float(x) for x in a[1:4]])
M='macrodetails/'
for r,k in(('caucasian',.92),('african',.04),('asian',.04)):tgt(M+r+'-female-young',k)
tgt(M+'universal-female-young-maxmuscle-averageweight',.62)
tgt(M+'universal-female-young-averagemuscle-averageweight',.38)
tgt(M+'proportions/female-young-maxmuscle-averageweight-idealproportions',.8)
tgt('buttocks/buttocks-volume-incr',1.0)
import os
for n,k in(('measure/measure-hips-circ-incr',.24),('measure/measure-thigh-circ-incr',.26),('measure/measure-calf-circ-incr',.12),('measure/measure-waist-circ-decr',.20)):
    tgt(n,k)
rest0=V.copy()  # координаты до правок лица: по ним рисуются брови, губы и линия волос
# черты лица: мягкий овал, полные губы, прямой нос, миндалевидные глаза
for n,k in(('head/head-oval',.55),('head/head-round',.10),('head/head-fat-incr',.10),('chin/chin-width-decr',.25),('chin/chin-prominent-decr',.15),('cheek/l-cheek-inner-incr',.1),('cheek/r-cheek-inner-incr',.1),
 ('mouth/mouth-upperlip-volume-incr',.55),('mouth/mouth-lowerlip-volume-incr',.45),('mouth/mouth-upperlip-height-incr',.40),('mouth/mouth-lowerlip-height-incr',.35),('mouth/mouth-scale-horiz-decr',.22),('mouth/mouth-cupidsbow-incr',.25),
 ('nose/nose-scale-horiz-decr',.18),('nose/nose-hump-decr',.25),('nose/nose-point-up',.12),('nose/nose-nostrils-width-decr',.2),('nose/nose-scale-vert-decr',.08),
 ('forehead/forehead-scale-vert-incr',.18),('eyebrows/eyebrows-trans-down',.15),
 *[(f'eyes/{s}-eye-{t}',k) for s in 'lr' for t,k in(('height2-decr',.12),('corner2-up',.15),('scale-incr',.05))],
 *[(f'cheek/{s}-cheek-{t}',k) for s in 'lr' for t,k in(('volume-incr',.22),('bones-decr',.15))]):
    tgt(n,k)
rest=V.copy()
sk=json.load(open(D+'rigs/default.mhskel'))['bones'];J=json.load(open(D+'rigs/default.mhskel'))['joints']
W=json.load(open(D+'rigs/default_weights.mhw'))['weights']
jp=lambda n:rest[J[n]].mean(0)
def R(ax,deg):
    a=np.radians(deg);c,s=np.cos(a),np.sin(a);x,y,z=ax
    return np.array([[c+x*x*(1-c),x*y*(1-c)-z*s,x*z*(1-c)+y*s],[y*x*(1-c)+z*s,c+y*y*(1-c),y*z*(1-c)-x*s],[z*x*(1-c)-y*s,z*y*(1-c)+x*s,c+z*z*(1-c)]])
X,Y,Z=np.eye(3)
arm=jp(sk['wrist.L']['head'])-jp(sk['upperarm01.L']['head']);print('arm angle',np.degrees(np.arctan2(-arm[1],arm[0])))
P={'clavicle.L':R(Z,-4),'clavicle.R':R(Z,4),
 'upperarm01.L':R(X,10)@R(Z,-20),'upperarm01.R':R(X,10)@R(Z,20),
 'lowerarm01.L':R(X,-6),'lowerarm01.R':R(X,-6),
 'upperleg01.L':R(Z,-7.5),'upperleg01.R':R(Z,7.5)}
G={}
def world(b):
    if b in G:return G[b]
    p=sk[b]['parent'];A,t=world(p) if p else(np.eye(3),np.zeros(3))
    if b in P:
        h=jp(sk[b]['head']);r=P[b];A2=A@r;t=A@(h-r@h)+t;A=A2
    G[b]=(A,t);return G[b]
acc=np.zeros_like(V);tw=np.zeros(len(V));armw=np.zeros(len(V))
for b,l in W.items():
    if not l:continue
    A,t=world(b);i=np.array([x[0] for x in l]);w=np.array([x[1] for x in l]);ok=i<len(V);i,w=i[ok],w[ok]
    np.add.at(acc,i,w[:,None]*(rest[i]@A.T+t));np.add.at(tw,i,w)
    if any(k in b for k in('upperarm','lowerarm','wrist','finger','metacarp')):np.add.at(armw,i,w)
print('unweighted',(tw<.5).sum())
n0=tw>1e-6;armw[n0]/=tw[n0];V[n0]=acc[n0]/tw[n0,None]
for n in('spine05','spine03','spine01','neck01','head','upperarm01.L','upperleg01.L','lowerleg01.L','eye.L','foot.L'):print(n,jp(sk[n]['head']).round(2))
def cc(P_,Q):
    # catmull-clark on attribute matrix; first 3 cols smoothed same as others
    Q=np.array([q if len(q)==4 else q+[q[2]] for q in Q]);tri=Q[:,3]==Q[:,2]
    nv,nf=len(P_),len(Q);fp=np.where(tri[:,None],P_[Q[:,:3]].mean(1),P_[Q].mean(1))
    e=np.stack([Q,np.roll(Q,-1,1)],-1).reshape(-1,2);fi=np.repeat(np.arange(nf),4)
    es=np.sort(e,1);u,inv=np.unique(es,axis=0,return_inverse=True);inv=inv.ravel();ne=len(u)
    cnt=np.bincount(inv,minlength=ne);fs=np.zeros((ne,P_.shape[1]));np.add.at(fs,inv,fp[fi])
    mid=P_[u].mean(1);ep=np.where((cnt==2)[:,None],(P_[u].sum(1)+fs)/4,mid)
    val=np.bincount(Q.ravel(),minlength=nv).astype(float)
    Fv=np.zeros_like(P_);np.add.at(Fv,Q.ravel(),np.repeat(fp,4,0));Fv/=np.maximum(val,1)[:,None]
    Ev=np.zeros_like(P_);ec=np.zeros(nv);np.add.at(Ev,u.ravel(),np.repeat(mid,2,0));np.add.at(ec,u.ravel(),1);Ev/=np.maximum(ec,1)[:,None]
    n=np.maximum(val,1)[:,None];vp=(Fv+2*Ev+(n-3)*P_)/n
    b=cnt==1;bv=np.zeros(nv,bool);bv[u[b].ravel()]=1
    Bs=np.zeros_like(P_);np.add.at(Bs,u[b].ravel(),np.repeat(mid[b],2,0))
    vp[bv]=Bs[bv]/4+P_[bv]/2
    ei=inv.reshape(nf,4)+nv+nf;f=np.arange(nf)+nv
    q=np.concatenate([np.stack([Q[:,k],ei[:,k],f,ei[:,k-1]],1) for k in range(4)])
    return np.concatenate([vp,fp,ep]),q
def sub(faces,n=1,extra=None):
    A=np.concatenate([V,rest,armw[:,None]],1) if extra is None else extra
    Q=[list(q) for q in faces];u=np.unique(np.concatenate(Q));m=np.full(len(A),-1);m[u]=np.arange(len(u))
    A=A[u];Q=[[int(m[i]) for i in q] for q in Q]
    for _ in range(n):A,q=cc(A,Q);Q=q.tolist()
    q=np.array(Q);T=np.concatenate([q[:,:3],q[:,[0,2,3]]]);return A,T
rest=rest0
body,bT=sub(F['body']);ti,tT=sub(F['helper-tights'])
np.savez('raw.npz',body=body,bT=bT,ti=ti,tT=tT,**{k.replace('-','_'):sub(F[k])[0] for k in('helper-l-eye','helper-r-eye')})
la,lT=sub(F['helper-l-eyelashes-1']+F['helper-l-eyelashes-2']+F['helper-r-eyelashes-1']+F['helper-r-eyelashes-2'],0)
np.savez('lash.npz',v=la,T=lT)
print(body.shape,bT.shape,ti.shape,ti[:,3:6].min(0),ti[:,3:6].max(0))
# ---------- export ----------
def ss(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def garment(p):
    x,y,z=np.abs(p[:,0]),p[:,1],p[:,2]
    leg=np.minimum(1.95-y,y+7.0)
    xs=np.where(z<.2,.80,.90)
    strap=np.minimum(.055-np.abs(x-xs),y-3.3)
    band=np.minimum(y-2.95,np.where(z<.2,3.72,3.95+.32*np.clip(x-.1,0,1))-y)
    bra=np.maximum(np.minimum(strap,y-2.95),band)
    return leg,bra
def adj(fs,n):
    e=np.concatenate([np.array(fs)[:,[i,(i+1)%4]] for i in range(4)]);return np.concatenate([e,e[:,::-1]])
def smooth(P_,e,w,it):
    for _ in range(it):
        s=np.zeros_like(P_);np.add.at(s,e[:,0],P_[e[:,1]]);c=np.bincount(e[:,0],minlength=len(P_))[:,None]
        P_=P_+(np.where(c>0,s/np.maximum(c,1),P_)-P_)*w[:,None]*.5
    return P_
tf=[q if len(q)==4 else q+[q[2]] for q in F['helper-tights']]
bf=[q if len(q)==4 else q+[q[2]] for q in F['body']]
leg,bra=garment(rest);ga=np.where(armw>.5,-1,np.maximum(leg,bra))
# fabric tension: relax cloth over the cleft, crotch and navel
x,y,z=rest.T
w=np.exp(-(x/.55)**2)*ss(-1.9,-.8,y)*(1-ss(1.6,2.4,y))
e=adj(tf,len(V));VT=smooth(V,e,np.clip(w,0,1),14)
VT=smooth(VT,e,np.full(len(V),.35)*(y>2.5)*(y<4.6),4)
tm=trimesh.Trimesh(VT,np.concatenate([np.array(tf)[:,:3],np.array(tf)[:,[0,2,3]]]),process=False)
VT=VT+tm.vertex_normals*.025
tq=[q for q in tf if ga[q].max()>-.35]
bq=[q for q in bf if ga[q].min()<.12]
# inner mouth etc. are fine; drop nothing else
EY=[(V[np.unique(F[k])].min(0),V[np.unique(F[k])].max(0)) for k in('helper-l-eye','helper-r-eye')]
print('eyes',EY)
occ=trimesh.util.concatenate([trimesh.Trimesh(V,np.concatenate([np.array(bf)[:,:3],np.array(bf)[:,[0,2,3]]]),process=False)])
rng=np.random.default_rng(1);d=rng.normal(size=(96,3));d/=np.linalg.norm(d,axis=1)[:,None]
def ao(P_,N):
    o=np.zeros(len(P_));c=np.zeros(len(P_))
    for k in d:
        co=N@k;i=np.where(co>.05)[0];h=occ.ray.intersects_any(P_[i]+N[i]*.05,np.tile(k,(len(i),1)))
        o[i]+=co[i]*~h;c[i]+=co[i]
    return o/np.maximum(c,1e-6)
occ.fix_normals
def pack(Pp,quads):
    quads=np.array(quads);u=np.unique(quads);m=np.full(len(Pp),0);m[u]=np.arange(len(u));T=np.concatenate([quads[:,:3],quads[:,[0,2,3]]])
    N=trimesh.Trimesh(Pp,T,process=False).vertex_normals
    a=ao(Pp[u],N[u]);S=3200
    v=np.concatenate([Pp[u]*S,rest[u]*S],1).round().astype('<i2')
    aa=np.stack([a*255,np.clip(armw[u],0,1)*255],1).round().astype('u1')
    print(len(u),len(quads),a.min(),a.mean())
    return dict(n=len(u),q=len(quads),v=base64.b64encode(v.tobytes()).decode(),a=base64.b64encode(aa.tobytes()).decode(),i=base64.b64encode(m[quads].astype('<u2').tobytes()).decode())
hy=rest[:,1];hq=[q for q in bf if hy[q].min()>5.5]
out=dict(body=pack(V,bq),cloth=pack(VT,tq),head=pack(V,hq))
lq=[q if len(q)==4 else q+[q[2]] for k in F if 'lashes' in k for q in F[k]]
out['lash']=pack(V,lq)
out['eyes']=[[*((a+b)/2).round(4),round(float((b-a)[0]/2),4),round(float(b[2]),4)] for a,b in EY]
# long curly hair: locks fall from the scalp and slide over the body
from scipy.spatial import cKDTree
sb=body[:,:3];sm=trimesh.Trimesh(sb,bT,process=False);sn=np.array(sm.vertex_normals);ok=sb[:,1]>1;tree=cKDTree(sb[ok]);sbo,sno=sb[ok],sn[ok]
def hf(p):
    y,z=p[:,1],p[:,2]
    yh=5.95+.45*ss(-.25,.2,z)+.2*ss(.2,.6,z)+.45*ss(.6,.78,z)+.4*ss(.78,1.2,z)
    return np.minimum(y-yh,(np.hypot((z-.41)/.21,(y-6.66)/.3)-1)*.2)
rs_=body[:,3:6];cand=np.where((hf(rs_)>.05)&(rs_[:,1]>6.3)&(np.abs(sb[:,0])<.95)&(np.einsum('ij,ij->i',sn,sb-np.array([0,6.9,.35]))>.2))[0]
sel=[cand[np.argmax(sb[cand,1])]];dm=np.full(len(cand),9.)
for _ in range(249):
    dm=np.minimum(dm,np.linalg.norm(sb[cand]-sb[sel[-1]],axis=1));sel.append(cand[dm.argmax()])
sel=np.array(sel);rg=np.random.default_rng(4);p=sb[sel]+sn[sel]*.03;n=sn[sel];m=len(sel)
sx=np.where(p[:,0]>=0,1,-1);front=ss(.0,.62,p[:,2])
d=n*.55+np.stack([sx*(.12+.88*front)+rg.normal(size=m)*.35*(1-front),.12*np.ones(m),-.25-.25*front],1);d/=np.linalg.norm(d,axis=1)[:,None]
L=3.55+rg.uniform(-.55,.45,m)-.5*front;N=40;st=(L/N)[:,None];layer=rg.uniform(.10,.34,m)*ss(6.0,7.6,p[:,1])+.09
P_=[p.copy()];zm=rg.uniform(.2,.62,m)
for i in range(N):
    d=d*.86+np.array([0,-.2,0])+rg.normal(size=(m,3))*.03;d/=np.linalg.norm(d,axis=1)[:,None];p=p+d*st
    for _ in range(3):
        _,j=tree.query(p);dist=np.einsum('ij,ij->i',p-sbo[j],sno[j]);need=layer*min(1,.25+i/8)-dist;h=need>0;p[h]+=sno[j][h]*need[h,None]*.8
        face=(p[:,2]>.25)&(p[:,1]<7.3)&(p[:,1]>5.6)&(np.abs(p[:,0])<.76);p[face,0]+=(sx*.76-p[:,0])[face]*.6
        fz=(p[:,1]<7.45)&(p[:,1]>5.3)&(p[:,2]>zm);p[fz,2]+=(zm-p[:,2])[fz]*.35
    d=(p-P_[-1]);d/=np.linalg.norm(d,axis=1)[:,None];P_.append(p.copy())
C=np.stack(P_,1);C[:,2:-1]=(C[:,1:-2]+2*C[:,2:-1]+C[:,3:])/4
C=C[:,::2];print('locks',C.shape,C.reshape(-1,3).min(0),C.reshape(-1,3).max(0))
out['locks']=dict(m=m,n=C.shape[1],p=base64.b64encode((C*3200).round().astype('<i2').tobytes()).decode())
open('mesh.js','w').write('window.MESH='+json.dumps(out,separators=(',',':'))+';\n');import os;print(os.path.getsize('mesh.js'))
import view,cv2
def shade(P_,Q,**k):
    Q=np.array(Q);return view.shot(P_,np.concatenate([Q[:,:3],Q[:,[0,2,3]]]),**k)
cv2.imwrite('v.png',np.hstack([shade(VT,tq,fn=0,yaw=0),shade(VT,tq,fn=0,yaw=180),shade(V,bq,fn=0),shade(V,hq,fn=0,yaw=90,cy=7,h=3,ar=.8),shade(V,hq,fn=0,yaw=0,cy=7,h=3,ar=.8)]))
