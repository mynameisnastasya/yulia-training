import sys,numpy as np,trimesh,cv2
# quick ortho lambert via embree
def shot(v,T,fn,yaw=0,cx=0,cy=0,h=17,s=700,ar=.5):
    a=np.radians(yaw);R=np.array([[np.cos(a),0,-np.sin(a)],[0,1,0],[np.sin(a),0,np.cos(a)]]);v=v@R.T
    m=trimesh.Trimesh(v,T,process=False);H=s;W=int(s*ar)
    xs=cx+(np.arange(W)/W-.5)*h*ar;ys=cy-(np.arange(H)/H-.5)*h;gx,gy=np.meshgrid(xs,ys)
    o=np.stack([gx,gy,np.full_like(gx,20)],-1).reshape(-1,3);d=np.tile([0,0,-1.],(len(o),1))
    loc,ri,ti=m.ray.intersects_location(o,d,multiple_hits=False);vn=m.vertex_normals
    b=trimesh.triangles.points_to_barycentric(m.triangles[ti],loc);n=(vn[T[ti]]*b[...,None]).sum(1);n/=np.linalg.norm(n,axis=1)[:,None]
    img=np.zeros(H*W);img[ri]=40+200*np.clip(n@np.array([.6,.5,.62]),0,1)
    return img.reshape(H,W).astype(np.uint8)
if __name__=='__main__':
    z=np.load('raw.npz');b,T=z['body'][:,:3],z['bT']
    c=z['body'][:,3:6]
    cv2.imwrite('v.png',np.hstack([shot(b,T,0,0),shot(b,T,0,120),shot(b,T,0,180),shot(z['ti'][:,:3],z['tT'],0,0),shot(z['ti'][:,:3],z['tT'],0,180),shot(b,T,0,15,0,float(b[:,1].max())-1,3,ar=.8)]))
