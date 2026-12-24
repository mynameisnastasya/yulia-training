from playwright.sync_api import sync_playwright
import sys,json,urllib.parse as U
base=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8123/index.html'
FL=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];bad=0
def ok(n,c,x=''):
    global bad;bad+=not c;print('ok  ' if c else 'FAIL',n,x)
def cfg(**k):
    import re;s=open('config.js').read()+'\nObject.assign(window.SITE,'+json.dumps(k)+');';return lambda r:r.fulfill(body=s,content_type='text/javascript')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=FL)
    def page(q='',mobile=True,**k):
        c=b.new_context(viewport={'width':390,'height':710} if mobile else {'width':1360,'height':800},permissions=['clipboard-read','clipboard-write'],has_touch=mobile,is_mobile=mobile,reduced_motion='reduce')
        host=U.urlparse(base).netloc
        c.route('**/*',lambda r:r.continue_() if host in r.request.url else r.abort());c.route('**/scene.js*',lambda r:r.abort())
        if k:c.route('**/config.js*',cfg(**k))
        g=c.new_page();g.on('pageerror',lambda e:ok('без ошибок',False,e));g.goto(base+q);g.wait_for_timeout(700);return g
    g=page()
    ok('готовится: кнопка',g.inner_text('.hero .btn.main').strip()=='Позови на открытие');ok('чисел нет','6 тренировок' not in g.inner_text('main') and 'мин' not in g.inner_text('#lessons'))
    g.tap('#burger');g.wait_for_timeout(300);ok('меню',g.is_visible('#nav a[href="#tarify"]'));g.tap('#nav a[href="#vnutri"]');g.wait_for_timeout(500);ok('меню закрылось',not g.is_visible('#nav a[href="#tarify"]'))
    ok('шапка ушла, панель видна',g.evaluate('document.getElementById("top").classList.contains("away")&&panel.classList.contains("up")'))
    ok('дом',[x.inner_text() for x in g.query_selector_all('.les h3') if x.is_visible()][0]=='Мостик на коврике');g.tap('#where label:nth-child(2)');g.wait_for_timeout(200);v=[x.inner_text() for x in g.query_selector_all('.les h3') if x.is_visible()];ok('зал',len(v)==3 and v[0].startswith('Вторник'),v)
    ok('место попало в заявку',g.evaluate('form.elements.place.value')=='gym')
    g.tap('#panel .btn');g.wait_for_timeout(400);ok('заявка открылась',abs(g.evaluate('zayavka.getBoundingClientRect().top'))<130);ok('панель спряталась',not g.evaluate('panel.classList.contains("up")'));print('   ',g.inner_text('#msg'))
    ok('текст',g.inner_text('#msg')=='Юль, привет! Позови меня, когда откроешь закрытый канал. Заниматься буду в зале.')
    ok('Direct запасной',g.get_attribute('#send','href')=='https://ig.me/m/pshlnht' and 'Meta' in g.inner_text('#others'))
    with g.context.expect_page():g.tap('#send')
    g.wait_for_timeout(400);ok('скопировано',g.evaluate('navigator.clipboard.readText()')==g.inner_text('#msg') and 'скопирован' in g.inner_text('#state'),g.inner_text('#state'))
    ok('якоря',g.evaluate('[...document.querySelectorAll(\'a[href^="#"]\')].map(a=>a.hash.slice(1)).filter(h=>h&&!document.getElementById(h))')==[]);ok('ширина',g.evaluate('document.documentElement.scrollWidth')==390,g.evaluate('document.documentElement.scrollWidth'))
    t=g.evaluate('[...document.querySelectorAll("a,button,.chips label,.seg label,summary")].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44&&!e.closest("p")}).map(e=>e.textContent.trim().slice(0,30)+Math.round(e.getBoundingClientRect().height))');ok('зоны касания',not t,t)
    print('   высота',round(g.evaluate('document.documentElement.scrollHeight')/710,1),'экрана')
    g=page('?open=1');ok('открыт: кнопка',g.inner_text('.hero .btn.main').strip()=='Хочу в канал');ok('числа','6 тренировок сразу' in g.inner_text('.list'));ok('метка предпросмотра',g.is_visible('.pretag'));s=g.inner_text('#kak');ok('шаги открытой версии','Пришлю ссылку на оплату' in s and 'до открытия' not in g.inner_text('main') and 'когда открою' not in g.inner_text('main'),s.split('3')[0][-80:])
    g.evaluate('tarify.scrollIntoView()');g.tap('#term label:nth-child(2)');ok('90 дней',g.inner_text('.cost').startswith('2 490'),g.inner_text('.cost').replace('\n',' | '));g.tap('#t-club .btn');g.wait_for_timeout(300);g.tap('#f-place label:nth-child(1)');g.tap('#f-app label:nth-child(1)');ok('текст 90',g.inner_text('#msg')=='Юль, привет! Хочу в закрытый канал на 90 дней за 2 490 ₽. Заниматься буду дома. Приглашение пришли в MAX. Куда оплатить?',g.inner_text('#msg'))
    g.evaluate('document.querySelector("#t-live").scrollIntoView()');g.tap('#t-live summary');g.wait_for_timeout(500);ok('созвон раскрылся',g.is_visible('#t-live .btn'));g.tap('#t-live .btn');ok('созвон',g.inner_text('#msg')=='Юль, привет! Хочу созвон за 1 990 ₽. Занимаюсь дома. Когда у тебя есть время?',g.inner_text('#msg'));ok('площадку не спрашивает',not g.is_visible('#f-app'))
    g=page(open=True,telegram='@yulia_test',max='https://max.ru/u/abc',vk='yulia',email='y@ya.ru');ok('по умолчанию MAX',g.get_attribute('#send','href')=='https://max.ru/u/abc');g.evaluate('zayavka.scrollIntoView()');g.tap('#f-app label:nth-child(2)');h=g.get_attribute('#send','href');ok('Telegram с текстом',h.startswith('https://t.me/yulia_test?text=') and U.unquote(h.split('text=')[1])==g.inner_text('#msg'));ok('остальные',g.inner_text('#others').startswith('Или напиши сюда: MAX, VK, почта'),g.inner_text('#others'));ok('место из заявки не затирается',g.evaluate('(form.elements.place.value="both",form.querySelector("[name=place]:checked").dispatchEvent(new Event("input",{bubbles:true})),document.querySelector("#where [value=gym]").click(),form.elements.place.value)')=='both');ok('нет Instagram','Instagram' not in g.inner_text('body') and not g.is_visible('.pretag'))
    g=page(platforms=['max'],email='y@ya.ru',reply='Отвечаю в течение дня.',about='Строка об опыте.',open=True,when='Планирую открыть в январе.',seller='Иванова Юлия, самозанятая, ИНН 000',offer='o.html');ok('одна площадка','Telegram?' not in g.inner_text('#voprosy') and not g.is_visible('#f-app') and '30 дней, в MAX' in g.inner_text('.note') and 'или Telegram' not in g.inner_text('main'),g.inner_text('.note'));ok('почта',g.get_attribute('#send','href').startswith('mailto:y@ya.ru?subject='));ok('поля',all(x in g.inner_text('body') for x in('Отвечаю в течение дня.','Строка об опыте.','Получатель: Иванова Юлия','Оферта','Условия и возврат')))
    g=page(open=True,lessons='',tech='',every='');x=g.inner_text('main');ok('пустые числа убирают строки','6 ' not in g.inner_text('.list') and 'каждую неделю' not in x and 'Разборы техники' in x)
    g=page(mobile=False);ok('компьютер: ширина',g.evaluate('document.documentElement.scrollWidth')==1360);ok('созвон и ведение раскрыты',g.evaluate('document.querySelectorAll(".more details[open]").length')==2)
    print('ИТОГ: ошибок',bad);b.close()
