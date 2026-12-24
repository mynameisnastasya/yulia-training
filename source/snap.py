import sys,json
from playwright.sync_api import sync_playwright
def run(jobs,url='http://localhost:8123/t.html'):
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg=b.new_page(viewport={'width':1300,'height':900});pg.on('console',lambda m:print(m.text[:600]));pg.on('pageerror',lambda e:print('ERR',e))
        pg.goto(url);pg.wait_for_function('window.ok',timeout=25000)
        for n,pp,w,h,k in jobs:
            d=pg.evaluate('([p,w,h,k])=>{go(p,w,h,k);return document.getElementById("c").toDataURL("image/png")}',[pp,w,h,k])
            import base64;open(n,'wb').write(base64.b64decode(d.split(',')[1]))
        b.close()
if __name__=='__main__':
    import cv2,numpy as np
    J=[(f's{i}.png',p,700,500,None) for i,p in enumerate((0,.14,.34,.55,.78,1))];run(J)
    I=[cv2.imread(j[0],-1).astype(float) for j in J]
    I=[i[...,:3]+(1-i[...,3:]/255)*(np.array([19,31,16]) if 'X' else 0) for i in I]
    cv2.imwrite('sheet.png',np.vstack([np.hstack(I[:3]),np.hstack(I[3:])]).clip(0,255).astype(np.uint8))
