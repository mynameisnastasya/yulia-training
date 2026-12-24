from playwright.sync_api import sync_playwright
import cv2,numpy as np,sys
FL=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=FL)
    for kind,w,h in(('m',390,710),('d',1360,800)):
        pg=b.new_page(viewport={'width':w,'height':h});pg.on('pageerror',lambda e:print('ERR',e))
        pg.route('**/scene.js*',lambda r:r.abort());pg.goto('http://localhost:8123/index.html'+(sys.argv[1] if len(sys.argv)>1 else ''));pg.wait_for_timeout(1500)
        top=pg.evaluate('document.getElementById("vnutri").getBoundingClientRect().top+scrollY');H=pg.evaluate('document.documentElement.scrollHeight');F=[];y=top
        while y<H-10:
            pg.evaluate('y=>scrollTo({top:y,behavior:"instant"})',y);pg.wait_for_timeout(350);pg.screenshot(path='/tmp/l.png');F.append(cv2.imread('/tmp/l.png'));y+=h*(.98 if kind=='m' else .92)
        print(kind,len(F),'sw',pg.evaluate('document.documentElement.scrollWidth'))
        if kind=='m':
            while len(F)%7:F.append(F[0]*0)
            cv2.imwrite('LM.png',np.vstack([np.hstack(F[i:i+7]) for i in range(0,len(F),7)]))
        else:
            F=[cv2.resize(x,(816,480),interpolation=cv2.INTER_AREA) for x in F]
            while len(F)%3:F.append(F[0]*0)
            cv2.imwrite('LD.png',np.vstack([np.hstack(F[i:i+3]) for i in range(0,len(F),3)]))
        pg.close()
    b.close()
