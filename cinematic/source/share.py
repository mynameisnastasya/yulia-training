from playwright.sync_api import sync_playwright
import cv2,numpy as np
FL=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=FL)
    pg=b.new_page(viewport={'width':1200,'height':630});pg.emulate_media(reduced_motion='reduce');pg.goto('http://localhost:8123/index.html');pg.wait_for_selector('.stage.on',timeout=60000)
    pg.add_style_tag(content='header,.cta,.note{display:none!important}.hero{inset:56px 48px 48px!important}.hero h1{font-size:48px!important}.foot p{font-size:25px!important}');pg.wait_for_timeout(1800);pg.screenshot(path='img/share.jpg',type='jpeg',quality=86)
    # режим роликов: четыре сцены по кругу, кружок, пробная, отрывок в карточке
    import re
    cfg=open('config.js').read()+"\nObject.assign(SITE,{open:true,hero:[1,2,3,4].map(i=>({src:'vt/media/0'+i+'.mp4'})),circle:{video:'vt/media/01.mp4'},trial:{video:'vt/media/02.mp4',poster:'img/training.webp',title:'Мостик на коврике, 7 минут'},clips:{d1:{video:'vt/media/03.mp4'}}});"
    pg=b.new_page(viewport={'width':390,'height':710});pg.on('pageerror',lambda e:print('ERR',e));pg.on('console',lambda m:m.type in('error','warning') and print('CON',m.text[:200]));pg.route('**/config.js*',lambda r:r.fulfill(body=cfg,content_type='text/javascript'));pg.goto('http://localhost:8123/index.html');pg.wait_for_selector('.stage.on',timeout=20000);pg.wait_for_timeout(1500);A=[]
    def s():pg.wait_for_timeout(900);pg.screenshot(path='/tmp/v.png');A.append(cv2.imread('/tmp/v.png'))
    s();pg.click('#circle');s();print('кружок со звуком',pg.evaluate('document.querySelector("#circle video").muted')==False)
    for x in(.36,.66,1):
        pg.evaluate('q=>scrollTo({top:q*(document.getElementById("film").offsetHeight-innerHeight),behavior:"instant"})',x);s();print('играет',pg.evaluate('[...document.querySelectorAll(".stage>video")].map(v=>+!v.paused+(v.classList.contains("now")?"*":""))'))
    pg.evaluate('lessons.scrollIntoView({behavior:"instant"})');s();print('карточка играет',pg.evaluate('!document.querySelector(".les video").paused'))
    pg.evaluate('player.scrollIntoView({behavior:"instant",block:"center"})');s();pg.click('#player button');s();print('пробная',pg.evaluate('document.querySelector("#player video")?.paused'),pg.is_visible('.posts'))
    cv2.imwrite('VM.png',np.hstack(A))
    # авто-упрощение
    pg=b.new_page(viewport={'width':700,'height':600});pg.on('pageerror',lambda e:print('ERR',e));pg.goto('http://localhost:8123/index.html');pg.wait_for_selector('.stage.on',timeout=60000);pg.wait_for_timeout(16000);print('canvas after slow',pg.evaluate('[scene.width,stage.clientWidth]'));b.close()
