# Причёска: пряди от пробора огибают голову аркой, с уровня глаз завиваются и ложатся на плечи.
# Читает mesh.js, заменяет в нём направляющие прядей.
import json,base64,numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
s=open('mesh.js').read();M=json.loads(s[s.index('=')+1:s.rindex(';')])
def ss(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def un(h):
    return np.frombuffer(base64.b64decode(h['v']),'<i2').reshape(-1,6)[:,:3]/3200,np.frombuffer(base64.b64decode(h['i']),'<u2').reshape(-1,4)
P,q=un(M['body']);T=np.concatenate([q[:,:3],q[:,[0,2,3]]]);fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
N=np.zeros_like(P)
for i in range(3):np.add.at(N,T[:,i],fn)
N/=np.linalg.norm(N,axis=1)[:,None]+1e-9
ok=P[:,1]>2.4;Pb,Nb=P[ok],N[ok];tree=cKDTree(Pb)
rg=np.random.default_rng(11)
zz=np.linspace(-.35,1.3,34)                      # профиль макушки вдоль пробора
m_=(np.abs(Pb[:,0])<.2)&(Pb[:,1]>7.3);z_,y_=Pb[m_,2],Pb[m_,1]
ty=np.array([np.average(y_,weights=np.exp(-((z_-z)/.05)**2)+1e-12) for z in zz])
G=[];E=[]
NS=165;NP=25
for q_ in range(NS*2):
    s_=1 if q_%2 else -1;i=q_//2
    t=((i+rg.uniform(0,1))/NS)**1.12               # 0 у лица, 1 на затылке
    e=rg.uniform(0,1)**.8 if i%3 else rg.uniform(0,.25)  # слой: 0 у кожи, 1 снаружи
    fr=np.exp(-(t/.13)**2)
    zr=1.20-1.25*t**.85+rg.normal()*.015
    r0=np.array([s_*(.015+.13*fr*rg.uniform(0,1)),np.interp(zr,zz,ty)+.03+.05*e*(1-fr*.6),zr])
    a=np.deg2rad(50-138*t**.92+rg.normal()*2.5)      # куда прядь ложится вокруг головы
    ca,sa=np.cos(a),np.sin(a);rz=.72 if sa>0 else 1.02
    out=.03+.15*e*(1-.55*fr)
    eq=np.array([s_*(.92*ca+out*ca),6.86,.44+(rz+out)*sa])
    # середина дуги: по поверхности головы, чуть приподнята
    c=np.array([0,6.95,.47]);d0=(r0-c)/[.80,1.12,1.0];d1=(eq-c)/[.92,1.12,1.0]
    K=[r0]
    for w in(.2,.42,.64,.84):
        d=d0*(1-w)+d1*w;l=np.linalg.norm(d0)*(1-w)+np.linalg.norm(d1)*w;d*=l/np.linalg.norm(d)*(1+.035*np.sin(np.pi*w));K.append(c+d*[.80*(1-w)+.92*w,1.12,1.0])
    # у лица прядь идёт по дуге линии роста, а не по прямой
    ar=np.array([[s_*.20,7.60,1.24],[s_*.375,7.44,1.18],[s_*.50,7.22,1.10],[s_*.575,7.0,1.02]])
    for i_ in range(4):K[i_+1]=K[i_+1]*(1-fr)+(ar[i_]+[s_*.10*e,.07*e,.02*e])*fr
    K.append(eq);b=rg.uniform(-1,1)
    f1=ss(.05,-.6,sa)                               # задние пряди
    v=e*(1-.35*f1)
    yend=rg.uniform(4.45,5.0)+.25*e-.35*f1
    for y,k,pull in((6.35,.02+.13*v,.03),(5.85,.06+.24*v,.05),(5.35,.10+.32*v,.04),(max(4.95,yend+.25),.12+.36*v,0),(yend,.10+.34*v+.05*b,-.02)):
        r=1+k-pull*fr*1.2
        K.append(np.array([s_*(.92*ca*r+.05*fr*(y<5.6)),y,.44+(rz*r)*sa+.06*fr*(y<5.5)]))
    K=np.array(K);tt=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(K,axis=0),axis=1))])
    G.append(CubicSpline(tt,K)(np.linspace(0,tt[-1],NP)));E.append((e,t))
# корни вдоль линии роста: волосы поднимаются ото лба и уходят в стороны
arch=lambda x:6.5+.95*np.clip(1-(x/.57)**2,0,1)**.385+.055
face_=(Pb[:,1]>7.0)&(Pb[:,2]>.8)
ft=cKDTree(Pb[face_][:,:2]);fz=Pb[face_][:,2]
def onface(x,y):
    d,j=ft.query([x,y],k=4);w=1/(d+1e-3);return (fz[j]*w).sum()/w.sum()
for q_ in range(84):
    s_=1 if q_%2 else -1;x0=(q_//2+rg.uniform(0,1))/42*.46;y0=arch(x0)+rg.uniform(-.012,.02);z0=onface(s_*x0,y0)
    a=np.deg2rad(47-26*rg.uniform(0,1));ca,sa=np.cos(a),np.sin(a);e=rg.uniform(.15,.7);o_=.05+.13*e
    eq=np.array([s_*(.92+o_)*ca,6.86,.44+(.72+o_)*sa]);r0=np.array([s_*x0,y0,z0+.01])
    n0=(r0-[0,6.95,.47]);n0/=np.linalg.norm(n0)
    K=[r0,r0+n0*.05+np.array([s_*(.01+.13*x0),.07-.05*x0,-.07]),r0+n0*.09+np.array([s_*(.03+.42*x0),.09-.30*x0,-.20+.2*x0])]
    m_=K[-1]
    for w in(.4,.75):
        d=(m_-[0,6.95,.47])*(1-w)+(eq-[0,6.95,.47])*w;l=np.linalg.norm(m_-[0,6.95,.47])*(1-w)+np.linalg.norm(eq-[0,6.95,.47])*w;K.append(np.array([0,6.95,.47])+d/np.linalg.norm(d)*l*1.03)
    K.append(eq);yend=rg.uniform(4.5,5.1)
    for y,k in((6.35,.03+.12*e),(5.85,.07+.2*e),(5.35,.11+.28*e),(yend,.12+.3*e)):K.append(np.array([s_*.92*ca*(1+k),y,.44+.72*(1+k)*sa]))
    K=np.array(K);tt=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(K,axis=0),axis=1))])
    G.append(CubicSpline(tt,K)(np.linspace(0,tt[-1],NP)));E.append((e,.10+.1*rg.uniform(0,1)))
C=np.array(G);E=np.array(E)
u=np.linspace(0,1,NP)[None,:,None];f=rg.uniform(.9,2.4,(len(C),1,3));ph=rg.uniform(0,6.28,(len(C),1,3))
C=C+.055*ss(.4,.75,u)*np.sin(u*6.28*f+ph)*[1,.3,1]
X=C.reshape(-1,3);lay=np.repeat(E[:,0],NP);uu=np.tile(u[0,:,0],len(C))
for _ in range(10):
    _,j=tree.query(X);dist=np.einsum('ij,ij->i',X-Pb[j],Nb[j]);need=.045+.05*lay*ss(0,.12,uu)+.05*ss(.35,.6,uu)-dist
    h=need>0;X[h]+=Nb[j][h]*np.minimum(need[h,None],.25)*.7
    Y=X.reshape(C.shape);Y[:,1:-1]=Y[:,1:-1]*.8+.1*(Y[:,:-2]+Y[:,2:]);X=Y.reshape(-1,3)
C=X.reshape(C.shape);k_=(np.abs(C[:,:,0]).max(1)<1.42);C=C[k_];E=E[k_]
o_=np.argsort(-(E[:,0]>.55).astype(float)-(E[:,0]>.25)*.5-(np.arange(len(E))%2)*1e-3,kind='stable')   # внешние пряди рисуются первыми и закрывают внутренние
C=C[o_];E=E[o_]
M['locks']=dict(m=len(C),n=NP,p=base64.b64encode((C*3200).round().astype('<i2').tobytes()).decode(),v=[int(x*100) for x in E[:,0]],t=[int(x*100) for x in E[:,1]])
open('mesh.js','w').write('window.MESH='+json.dumps(M,separators=(',',':'))+';\n')
print('locks',C.shape,C.reshape(-1,3).min(0).round(2),C.reshape(-1,3).max(0).round(2),len(M['locks']['p']))
