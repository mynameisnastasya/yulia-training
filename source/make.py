# собирает index.html: тексты и цены лежат здесь, чтобы страница и разметка для поиска не расходились
# v(открыт, готовится): две версии фразы. Какая видна, решает поле open в config.js
import json
AR='<i class="ar" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg></i>'
OK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
X='target="_blank" rel="noopener"'
v=lambda o,n,t='span':f'<{t} class="o">{o}</{t}><{t} class="n">{n}</{t}>'
n=lambda k,d:f'<span data-v="{k}">{d}</span>'
PRICE=dict(club30=990,club90=2490,live=1990,coach=8900)
rub=lambda x:f'{x:,}'.replace(',',' ')+' ₽'
C={k:rub(x) for k,x in PRICE.items()}
GO=v('Хочу в канал','Позови на открытие')
WHERE=n('where','в MAX или Telegram')
DESC='Юля собирает силовые тренировки на ягодицы в закрытом канале, для дома и зала. 990 ₽ за 30 дней, без автопродления.'
# дом и зал: обложка показывает инвентарь, поэтому тренировку никто не изображает
LES=[('home','d1','Мостик на коврике',25,'Коврик и резинка','Можно с нуля'),
 ('home','d2','Болгарские у дивана',30,'Диван','Не для первого раза'),
 ('home','d3','Румынка с тем, что есть',30,'Гантели или бутылки с водой','Можно с нуля'),
 ('gym','z1','Вторник, болгарские выпады',40,'Скамья и гантели','Не для первого раза'),
 ('gym','z2','Четверг, ягодичный мост',40,'Скамья и штанга','Не для первого раза'),
 ('gym','z3','Суббота, румынская тяга',40,'Гантели','Можно с нуля')]
IN=[(v(n('lessons',6)+' тренировок сразу','Тренировки для дома и для зала'),v('Для дома и для зала. Открываешь нужную и повторяешь за мной.','Открываешь нужную и повторяешь за мной.')),
 (v('Новая '+n('every','каждую неделю'),'Новые видео'),'Чтобы мостик не успел надоесть. Мне он не надоедает.'),
 ('План на неделю','В понедельник пишу, что делаем во вторник, четверг и субботу.'),
 (v(n('tech',6)+' разборов техники','Разборы техники'),'По минуте-две, можно глянуть между подходами.'),
 ('«Юль, ну как?»','По воскресеньям отвечаю на вопросы.')]
FAQ=[('Я никогда не занималась. Разберусь?','Начни с мостика на коврике, нужны только коврик и резинка. Непонятно? Спрашивай, по воскресеньям отвечаю.'),
 ('Нужен зал или инвентарь?','Есть тренировки для дома и для зала. Что понадобится, написано на карточках выше.'),
 ('Сколько времени уходит?',v('Тренировка идёт 25-40 минут. ','')+'В плане три дня. Успеваешь только один? Сделай одну, остальные не догоняй.'),
 ('Бесплатных упражнений полно. Зачем канал?','Полно, у меня самой сохранёнки трещат. В канале готовая неделя: что делать, в каком порядке и сколько раз.'),
 ('А если я делаю неправильно?','В разборах показываю, где обычно ошибаются. По записи я тебя не вижу. Хочешь, чтобы посмотрела, бери созвон.'),
 ('MAX или Telegram?',f'Внутри одно и то же. Telegram сейчас у многих барахлит, особенно видео. Проверь до оплаты: <a href="https://t.me/pshlnht/5" {X}>открой этот пост</a>. Грузится? Выбирай любой. Нет? Бери MAX.'),
 ('Деньги спишутся сами? А вернуть можно?','Сами не спишутся. Уйдёшь, доступ закроется в последний оплаченный день. Чтобы вернуть деньги, просто напиши мне: в первые 7 дней верну всё, позже за оставшиеся дни. За созвон и ведение верну то, что ещё не провели.'),
 ('Есть травма, боль, беременность или недавняя операция?','Сначала к врачу. По видео я не вижу, что болит, а гадать не буду.')]
POSTS=[('4','Болгарские выпады','Ноги и ягодицы'),('5','Ягодичный мост','Ягодицы'),('10','Румынская тяга','Ягодицы и задняя поверхность бедра')]
import re
LIVE=bool(re.search(r'^\s*open:\s*true',open('config.js').read(),re.M)) # разметка для поиска повторяет то, что видно на странице
strip=lambda s:re.sub(r'<[^>]+>','',re.sub(r'<span class="%s">.*?</span>'%('n' if LIVE else 'o'),'',s))
off=lambda t,p,d:{"@type":"Offer","name":t,"price":p,"priceCurrency":"RUB","description":d}
LD=[{"@context":"https://schema.org","@type":"Service","name":"Закрытый канал с тренировками на ягодицы","description":DESC,"provider":{"@type":"Person","name":"Юля","sameAs":["https://t.me/pshlnht"]},
 "offers":[{**off("Закрытый канал на 30 дней",990,"Тренировки в записи, план на неделю и разборы техники"),"availability":"https://schema.org/"+("InStock" if LIVE else "PreOrder")},{**off("Закрытый канал на 90 дней",2490,"Тренировки в записи, план на неделю и разборы техники"),"availability":"https://schema.org/"+("InStock" if LIVE else "PreOrder")},off("Созвон",1990,"60 минут один на один"),off("Ведение",8900,"4 недели: личный план и разбор видео")]},
 {"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":strip(a).strip()}} for q,a in FAQ]}]
def lesson(w,i,t,m,g,l):return f'''<article class="les" data-w="{w}" data-id="{i}"><figure><img src="img/{i}.webp?v=VER" width="640" height="800" loading="lazy" alt=""></figure><h3>{t}</h3><p><span>{g}</span><span>{l}</span><b class="o">{m} мин</b></p></article>'''
css=open('style.css').read();js=open('app.js').read()
page=f'''<!DOCTYPE html>
<html lang="ru" class="soon"><head><meta charset="utf-8">
<title>Юля: тренировки на ягодицы в закрытом канале</title>
<meta name="description" content="{DESC}">
<link rel="canonical" href="https://mynameisnastasya.github.io/yulia-training/"><meta property="og:url" content="https://mynameisnastasya.github.io/yulia-training/"><meta property="og:type" content="website"><meta property="og:locale" content="ru_RU"><meta property="og:title" content="Включай видео и качай ягодицы со мной"><meta property="og:description" content="{DESC}"><meta property="og:image" content="https://mynameisnastasya.github.io/yulia-training/img/share.jpg?v=VER"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#101f13"><link rel="icon" href="img/icon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/unbounded-cyrillic-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
{css}</style>
<script src="config.js?v=VER"></script>
<script>(s=>{{const q=new URLSearchParams(location.search).get('open');s.live=q?q==='1':!!s.open;document.documentElement.className=(s.live?'live':'soon')+(q==='1'&&!s.open?' pre':'')}})(window.SITE||={{}})</script>
<script type="application/ld+json">{json.dumps(LD,ensure_ascii=False)}</script>
</head><body>
<header id="top"><div class="bar"><a class="logo" href="#film">Юля<small class="pretag">предпросмотр: канал открыт</small></a>
<nav id="nav" aria-label="Разделы"><a href="#vnutri">Что внутри</a><a href="#proba"><span class="notrial">Разбор техники</span><span class="hastrial" hidden>Попробовать</span></a><a href="#yulia">Обо мне</a><a href="#tarify">Цены</a><a href="#voprosy">Вопросы</a></nav>
<div class="act"><a class="go" href="#zayavka" data-f="club">{GO} {AR}</a><button id="burger" type="button" aria-expanded="false" aria-controls="nav" aria-label="Меню"><i></i><i></i></button></div></div></header>
<main>
<section id="film" aria-label="Знакомство"><div class="stage" id="stage"><div class="day" id="day"></div>
<picture><source media="(max-aspect-ratio:1/1)" srcset="img/pm.webp?v=VER"><img src="img/pd.webp?v=VER" alt="" fetchpriority="high"></picture><canvas id="scene" role="img" aria-label="Юля стоит в зале со светящимися арками, камера облетает её по кругу"></canvas>
<div class="cap hero" data-a="-1" data-b=".17" data-m="fly" style="opacity:1;visibility:visible"><h1>Включай видео и&nbsp;качай ягодицы со&nbsp;мной</h1>
<div class="foot"><p>{v('Я Юля. В закрытом канале мои силовые тренировки в записи, для дома и для зала.','Я Юля. Готовлю закрытый канал: силовые тренировки в записи, для дома и для зала.')}</p><div class="cta"><a class="btn main" href="#zayavka" data-f="club">{GO} {AR}</a><a class="try" href="#proba"><span class="notrial">Сначала посмотреть разбор техники</span><span class="hastrial" hidden>Сначала попробовать</span></a></div><p class="note">{v(C['club30']+' за 30 дней. В первые 7 дней верну всё.',C['club30']+' за 30 дней. Сейчас платить не надо.')}</p><small class="ai">Ролик сделан нейросетью по моим фото</small></div></div>
<div class="cap line l2" data-a=".23" data-b=".47" data-m="fly"><p class="big">В&nbsp;сохранёнках 48&nbsp;упражнений. А&nbsp;сегодня-то что делать?</p></div>
<div class="cap line ink l3" data-a=".545" data-b=".79" data-m="rise"><p class="big">Вот это. Выбираешь дом или зал и&nbsp;включаешь.</p></div>
<div class="cap line ink l4" data-a=".855" data-b="2" data-m="rise"><p class="big">Дошла. Включила. Сделала.</p><a class="btn main" href="#zayavka" data-f="club">{GO} {AR}</a></div>
</div></section>

<section id="vnutri" class="s" data-show="home"><img class="fly bell" src="img/bell.webp?v=VER" width="394" height="368" alt="" loading="lazy"><div class="in"><div class="two"><h2>{v('Открываешь и&nbsp;сразу видишь, что делать','Вот что готовлю к&nbsp;открытию')}</h2><div><p>{v('Под каждым видео написано','Под каждым видео напишу')}, сколько подходов, что взять и как сделать проще.</p>
<div class="seg" id="where" role="radiogroup" aria-label="Где занимаешься"><label><input type="radio" name="w" value="home" checked><span>Дома</span></label><label><input type="radio" name="w" value="gym"><span>В зале</span></label></div></div></div>
<div class="row" id="lessons">{''.join(lesson(*l) for l in LES)}</div>
<div class="inside"><div class="phone" aria-label="Пример ленты канала"><div class="top"><img src="img/face.webp" alt="" width="42" height="42" loading="lazy"><div><b>Закрытый канал Юли</b><small>{v('так выглядит неделя, пример','так будет выглядеть неделя, пример')}</small></div></div>
<div class="pin"><b>Начни здесь</b><span>Как выбрать первую тренировку</span></div>
<div class="feed"><em>Понедельник</em><div class="msg"><b>План на неделю</b>Вторник: болгарские. Четверг: мостик. Суббота: румынка. Дома или в зале, выбирай. Пропустила? Ничего не догоняем.</div>
<em>Вторник</em><div class="msg pic" data-w="home"><img src="img/d2.webp?v=VER" width="640" height="800" loading="lazy" alt=""><p><b>Болгарские у дивана</b>Диван и свой вес, три подхода. Тяжело? Сделай два.</p></div><div class="msg pic" data-w="gym"><img src="img/z1.webp?v=VER" width="640" height="800" loading="lazy" alt=""><p><b>Болгарские выпады</b>Скамья, гантели, три подхода. Тяжело? Сделай два.</p></div>
<em>Воскресенье</em><div class="msg"><b>Юль, ну как?</b>Собрала вопросы за неделю, отвечаю.</div></div></div>
<div class="list"><ul>{''.join(f'<li><b>{t}</b><span>{d}</span></li>' for t,d in IN)}</ul><a class="btn main" href="#zayavka" data-f="club">{GO} {AR}</a></div></div></div></section>

<section id="proba" class="s"><div class="in try2"><div><h2 class="notrial">Сначала посмотри, как&nbsp;я&nbsp;объясняю</h2><h2 class="hastrial" hidden>Сначала попробуй</h2>
<p class="notrial">Три разбора из моего открытого канала. Денег и&nbsp;почты не&nbsp;прошу.</p><p class="hastrial" hidden>Одна тренировка целиком, прямо тут. Денег и&nbsp;почты не&nbsp;прошу.</p>
<div class="posts notrial">{''.join(f'<a href="https://t.me/pshlnht/{i}" data-goal="proba" {X}><b>{t}</b><span>{m}</span>{AR}</a>' for i,t,m in POSTS)}</div>
<p class="fine notrial">Откроются в Telegram. <span data-if="both">Не грузится? Тогда закрытый канал лучше брать в MAX.</span></p>
<p class="honest"><span class="notrial">Не знаешь, сойдёмся ли? Посмотри один разбор. Если объясняю понятно, приходи в&nbsp;канал.</span><span class="hastrial" hidden>Не знаешь, сойдёмся ли? Сделай пробную. Понравится, приходи в&nbsp;канал.</span></p></div>
<figure class="ph2 notrial"><img src="img/training.webp" width="900" height="1125" loading="lazy" alt="Юля делает упражнение с гантелью на скамье"></figure><div class="player hastrial" id="player" hidden></div></div></section>

<section id="yulia" class="s peach"><div class="in me"><div class="who"><figure class="arch"><img src="img/face.webp" width="998" height="1180" loading="lazy" alt="Портрет Юли: тёмные кудрявые волосы, спокойный взгляд в камеру"></figure><figure class="snap"><img src="img/yulia.webp" width="900" height="1125" loading="lazy" alt="Юля снимает себя в зеркале тренажёрного зала"></figure></div><div><h2>Привет, я&nbsp;Юля</h2>
<blockquote>Залу я как-то поставила 8&nbsp;из&nbsp;10. Минус два балла за то, что там не было тренажёра для ягодичного мостика.</blockquote>
<p>Идеальной недели у меня тоже не бывает. Бывают дни, когда я уже молодец, потому что дошла до зала. Поэтому в канале всё просто: открыла, выбрала, сделала.</p><p data-v="about" hidden></p></div></div></section>

<section id="tarify" class="s dark"><div class="in"><div class="two"><h2>Сколько стоит</h2><p class="n">Канал ещё не открыт. Рассказываю, каким он будет.</p></div>
<div class="tar"><article class="club" id="t-club"><figure><img src="img/z9.webp?v=VER" width="1120" height="630" loading="lazy" alt=""></figure><h3>Закрытый канал</h3><p>Занимаешься сама, но придумывать тренировку не хочешь.</p>
<div class="seg" id="term" role="radiogroup" aria-label="Срок"><label><input type="radio" name="t" value="club30" checked><span>30 дней</span></label><label><input type="radio" name="t" value="club90"><span>90 дней</span></label></div>
<div class="cost"><b data-t="club30">{C['club30']}</b><b data-t="club90" hidden>{C['club90']}</b><small data-t="club30">за 30 дней, это 33 ₽ в день</small><small data-t="club90" hidden>за 90 дней, на 480 ₽ дешевле, чем три раза по 30. Если ты у меня впервые, начни с 30.</small></div>
<ul><li>{v('Все тренировки сразу, новая '+n('every','каждую неделю'),'Все тренировки сразу, потом новые')}</li><li>План на неделю и разборы техники</li><li>Ответы на вопросы по воскресеньям</li><li>Канал {WHERE}, как тебе удобнее</li></ul>
<p class="safe">{OK}<span><b>7 дней на раздумья.</b> Не подойдёт, верну всё. Позже верну за оставшиеся дни.</span></p>
<a class="btn main" href="#zayavka" data-f="club">{GO} {AR}</a><small class="sub">{v('Сам не продлевается, карта не привязывается. За 5 дней до конца напишу.','Сейчас платить не надо. Напишу, когда открою. <span data-v="when"></span>')} <a data-link="offer" hidden {X}>Условия и возврат</a></small></article>
<div class="more"><h3>Нужен мой взгляд?</h3>
<details id="t-live"><summary><b>Созвон</b><span>{C['live']}<small>60 минут</small></span></summary><div><p>«Я вообще правильно делаю румынку?» Вот и посмотрим.</p><ul><li>Видеозвонок один на один</li><li>Поправляю прямо во время подхода</li><li>Объясняю, что повторить самой</li></ul><a class="btn" href="#zayavka" data-f="live">Записаться на созвон {AR}</a></div></details>
<details id="t-coach"><summary><b>Ведение</b><span>{C['coach']}<small>4 недели</small></span></summary><div><p>Скидываешь видео и спрашиваешь: «Юль, ну как?» Я отвечаю.</p><ul><li>План под твой график и инвентарь</li><li>Разбор твоих подходов, до двух видео в неделю</li><li>Правки плана раз в неделю</li><li>Чат со мной</li><li>{v('30 дней закрытого канала','30 дней закрытого канала, когда открою')}</li></ul><a class="btn" href="#zayavka" data-f="coach">Хочу с ведением {AR}</a></div></details>
<p class="back"><b>Передумала?</b> За созвон и ведение верну то, что ещё не провели.</p></div></div>
<div class="nofit yes"><h3>Тебе сюда, если</h3><ul><li><b>Ходишь в зал, но каждый раз придумываешь, что делать.</b> Здесь неделя уже расписана.</li><li><b>Хочешь заниматься дома.</b> Для начала хватит коврика и резинки.</li><li><b>Начинаешь с нуля.</b> Есть тренировки для первого раза и разборы техники.</li></ul></div>
<div class="nofit"><h3>Не подойдёт, если</h3><ul><li><b>Хочешь, чтобы я проверяла каждый подход.</b> Для этого есть созвон и ведение.</li><li><b>Ищешь похудение к дате.</b> Это не ко мне.</li><li><b>Есть травма, или врач ограничил нагрузку.</b> Сначала спроси врача.</li></ul></div></div></section>

<section id="kak" class="s"><div class="in"><h2>{v('Как попасть в&nbsp;канал','Как попасть на&nbsp;открытие')}</h2><ol class="steps">
<li><b>Пишешь мне</b><span>Текст сообщения уже готов.</span></li>
<li><b>{v('Оплачиваешь','Зову, когда всё готово')}</b><span>{v('Пришлю ссылку на оплату. <span data-v="payee"></span>','За канал до открытия денег не беру.')} <span data-v="reply"></span></span></li>
<li><b>{v('Получаешь приглашение','Решаешь, заходить ли')}</b><span>{v('Первое видео в закрепе.','Передумаешь, ничего страшного.')}</span></li></ol>
<p class="first">В первый день тренироваться не надо, только выбери, когда и&nbsp;где. Потом начни с&nbsp;самой короткой. Сделала половину? Считается.</p></div></section>

<section id="voprosy" class="s"><div class="in qa"><div><h2>Вопросы</h2><p class="n">Канал ещё не открыт. Рассказываю, каким он будет.</p></div><div>
{chr(10).join(f'<details{" data-if=both" if q.startswith("MAX") else ""}><summary>{q}</summary><p>{a}</p></details>' for q,a in FAQ)}
</div></div></section>

<section id="zayavka" class="s"><div class="in"><div class="ask"><form id="form"><h2>Напиши мне</h2><p>Отметь, что нужно, а&nbsp;текст я уже набросала.</p>
<fieldset id="f-what"><legend>Что хочешь?</legend></fieldset><fieldset id="f-place"><legend>Где занимаешься?</legend></fieldset><fieldset id="f-app"><legend>Куда прислать приглашение?</legend></fieldset></form>
<div class="send"><div class="chat"><p id="msg"></p></div>
<a class="btn main" id="send" href="https://ig.me/m/pshlnht" {X}><span id="sendt">Написать Юле</span> {AR}</a>
<p class="state" id="state" role="status"></p><p class="fine" id="others"></p></div></div></div></section>
</main>
<footer><img class="fly peach4" src="img/peach.webp?v=VER" width="365" height="373" alt="" loading="lazy"><span class="logo" aria-label="Юля"><i>Ю</i><i>л</i><i>я</i></span><div><p id="seller" hidden></p><a data-link="offer" hidden {X}>Оферта</a><a data-link="privacy" hidden {X}>Политика данных</a><a href="#film">Наверх</a></div></footer>
<div id="panel" aria-hidden="true"><span><b>{C['club30']}</b>за 30 дней</span><a class="btn main" href="#zayavka" data-f="club">{GO}</a></div>
{js}
</body></html>
'''
VER='14'
open('index.html','w').write(page.replace('VER',VER));print(len(page))
