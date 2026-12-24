# кадры с включёнными анимациями: python3 shots.py m|d 0,.05,.. [файл]
from playwright.sync_api import sync_playwright
import cv2,numpy as np,sys
FL=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
kind=sys.argv[1];S=[float(x) for x in sys.argv[2].split(',')];out=sys.argv[3] if len(sys.argv)>3 else 'SH.png'
w,h=(390,710) if kind=='m' else (1360,800)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=FL)
    pg=b.new_page(viewport={'width':w,'height':h},is_mobile=False);pg.on('pageerror',lambda e:print('ERR',e));pg.on('console',lambda m:m.type in('error','warning') and 'GPU' not in m.text and print('CON',m.text[:300]))
    pg.route('**/index.html',lambda r:r.fulfill(body=open('index.html').read().replace('dt*4.6','dt*900').replace('if(slow){level++','if(0){level++'),content_type='text/html'))
    pg.goto('http://localhost:8123/index.html');pg.wait_for_selector('.stage.on',timeout=80000);F=[]
    for q in S:
        pg.evaluate('q=>{scrollTo({top:q*(document.getElementById("film").offsetHeight-innerHeight),behavior:"instant"});window.__f=0;const t=()=>{window.__f++;requestAnimationFrame(t)};t()}',q)
        pg.wait_for_function('window.__f>4',timeout=60000);pg.wait_for_timeout(900);pg.screenshot(path='/tmp/s.png');F.append(cv2.imread('/tmp/s.png'))
    b.close()
if kind=='d':
    F=[cv2.resize(x,(850,500),interpolation=cv2.INTER_AREA) for x in F]
    while len(F)%3:F.append(F[0]*0)
    cv2.imwrite(out,np.vstack([np.hstack(F[i:i+3]) for i in range(0,len(F),3)]))
else: cv2.imwrite(out,np.hstack(F))
