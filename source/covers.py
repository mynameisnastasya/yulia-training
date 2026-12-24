# обложки уроков: python3 covers.py [d1,z2]
from playwright.sync_api import sync_playwright
import cv2,numpy as np,base64,sys
V={'d1':[31,[0,4.6,13.6],[0,2.75,0]],'d2':[30,[0,4.8,15.5],[0,2.8,0]],'d3':[31,[0,4.2,13.6],[0,2.75,0]],'z1':[33,[0,4.6,14],[0,2.75,0]],'z2':[31,[0,4.4,14.6],[0,2.75,0]],'z3':[31,[0,4.2,13.8],[0,2.75,0]],'z9':[30,[0,3.5,15],[0,2.75,0]]}
want=sys.argv[1].split(',') if len(sys.argv)>1 else list(V)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page();pg.on('pageerror',lambda e:print('ERR',e));pg.on('console',lambda m:'GPU' in m.text or print(m.text[:500]));pg.goto('http://localhost:8123/covers.html');pg.wait_for_function('window.ok',timeout=30000)
    for n in want:
        w,h=(1600,900) if n=='z9' else (960,1200)
        d=pg.evaluate('([n,w,h,v])=>shot(n,w,h,v)',[n,w,h,V[n]]);i=cv2.imdecode(np.frombuffer(base64.b64decode(d.split(',')[1]),np.uint8),1)
        i=cv2.resize(i,(1120,630) if n=='z9' else (640,800),interpolation=cv2.INTER_AREA);cv2.imwrite(f'img/{n}.webp',i,[cv2.IMWRITE_WEBP_QUALITY,80]);cv2.imwrite(f'/tmp/c_{n}.png',i)
    if len(sys.argv)<2:
        for n,k,a in(('peach','peach',(.12,-.45,-.12)),('bell','bell',(.35,.55,.5))):
            d=pg.evaluate('([n,x,y,z])=>cut(n,1000,x,y,z)',[k,*a]);i=cv2.imdecode(np.frombuffer(base64.b64decode(d.split(',')[1]),np.uint8),-1);ys,xs=np.where(i[...,3]>2);i=i[ys.min():ys.max()+1,xs.min():xs.max()+1];i=cv2.resize(i,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);cv2.imwrite(f'img/{n}.webp',i,[cv2.IMWRITE_WEBP_QUALITY,84]);print(n,i.shape);bg=np.full((*i.shape[:2],3),240,np.uint8);a_=i[...,3:]/255;cv2.imwrite(f'/tmp/c_{n}.png',(i[...,:3]*a_+bg*(1-a_)).astype(np.uint8))
    b.close()
I=[cv2.resize(cv2.imread(f'/tmp/c_{n}.png'),(400,500)) for n in ('d1','d2','d3','z1','z2','z3')]
cv2.imwrite('CV.png',np.vstack([np.hstack(I[:3]),np.hstack(I[3:])]))
