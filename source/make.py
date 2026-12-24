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
nb=lambda t:t.replace(' и ',' и\u00a0').replace(' в ',' в\u00a0').replace(' с ',' с\u00a0').replace(' не ',' не\u00a0').replace(' на ',' на\u00a0')
WHERE=n('where','в MAX или Telegram')
DESC='Юля собирает силовые тренировки на ягодицы в закрытом канале, для дома и зала. 990 ₽ за 30 дней, без автопродления.'
# дом и зал: обложка показывает инвентарь, поэтому тренировку никто не изображает
LES=[('home','d1','Мостик на коврике',25,'Коврик и резинка','Можно с нуля'),
 ('home','d2','Болгарские у дивана',30,'Диван','Не для первого раза'),
 ('home','d3','Румынка с тем, что есть',30,'Гантели или бутылки с водой','Можно с нуля'),
 ('gym','z1','Болгарские выпады',40,'Скамья и гантели','Не для первого раза'),
 ('gym','z2','Ягодичный мост',40,'Скамья и штанга','Не для первого раза'),
 ('gym','z3','Румынская тяга',40,'Гантели','Можно с нуля')]
IN=[('По понедельникам план',v('Пишу','Напишу')+', что делаем во вторник, четверг и субботу. Пропустила день? Догонять не надо.'),
 (v('Новое видео '+n('every','каждую неделю'),'Новые видео'),v(n('lessons',6)+' тренировок открыты сразу, для дома и для зала. Плюс '+n('tech',6)+' коротких разборов техники.','Тренировки для дома и для зала. Плюс короткие разборы техники.')),
 ('По воскресеньям ответы','«Юль, ну как?» '+v('Собираю вопросы за неделю и отвечаю.','Соберу вопросы за неделю и отвечу.'))]
FAQ=[('Я никогда не занималась. Разберусь?','Начни с мостика на коврике, нужны только коврик и резинка. Непонятно? Спрашивай, по воскресеньям отвечаю.'),
 ('Это для похудения?','Нет, здесь силовые на ягодицы. Похудение к дате не ко мне.'),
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
def lesson(w,i,t,m,g,l):return f'''<article class="les" data-w="{w}" data-id="{i}"><figure><img src="img/{i}.webp?v=VER" width="1040" height="1291" loading="lazy" alt=""></figure><div class="lt"><h3>{t}</h3><p>{g}. {l}<span class="o">, {m}&nbsp;минут</span></p></div></article>'''
css=open('style.css').read();js=open('app.js').read()
page=f'''<!DOCTYPE html>
<html lang="ru" class="soon"><head><meta charset="utf-8">
<title>Юля: тренировки на ягодицы в закрытом канале</title>
<meta name="description" content="{DESC}">
<link rel="canonical" href="https://mynameisnastasya.github.io/yulia-training/"><meta property="og:url" content="https://mynameisnastasya.github.io/yulia-training/"><meta property="og:type" content="website"><meta property="og:locale" content="ru_RU"><meta property="og:title" content="Качай ягодицы со мной"><meta property="og:description" content="{DESC}"><meta property="og:image" content="https://mynameisnastasya.github.io/yulia-training/img/share.jpg?v=VER"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#111d11"><link rel="icon" href="img/icon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/sofia-xcond-800.woff2" as="font" type="font/woff2" crossorigin>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
{css}</style>
<script src="config.js?v=VER"></script>
<script>(s=>{{const q=new URLSearchParams(location.search).get('open');s.live=q?q==='1':!!s.open;document.documentElement.className=(s.live?'live':'soon')+(q==='1'&&!s.open?' pre':'')}})(window.SITE||={{}})</script>
<script type="application/ld+json">{json.dumps(LD,ensure_ascii=False)}</script>
</head><body>
<header id="top"><div class="bar"><a class="logo" href="#film">Юля<small class="pretag">предпросмотр</small></a>
<nav id="nav" aria-label="Разделы"><a href="#vnutri">Что внутри</a><a href="#proba">Как объясняю</a><a href="#yulia">Обо мне</a><a href="#tarify">Цена</a><a href="#voprosy">Вопросы</a></nav>
<div class="act"><a class="go" href="#zayavka" data-f="club">{GO}</a><button id="burger" type="button" aria-expanded="false" aria-controls="nav" aria-label="Меню"><i></i><i></i></button></div></div></header>
<main>
<section id="film" aria-label="Знакомство"><div class="stage" id="stage"><div class="day" id="day"></div>
<picture><source media="(max-aspect-ratio:1/1)" srcset="img/pm.webp?v=VER"><img src="img/pd.webp?v=VER" alt="" fetchpriority="high"></picture><canvas id="scene" role="img" aria-label="Юля стоит в зале со светящимися арками, камера облетает её по кругу"></canvas>
<div class="cap hero" data-a="-1" data-b=".2" style="opacity:1;visibility:visible"><h1><span class="ln"><span>Качай </span></span><span class="ln"><span>ягодицы </span></span><span class="ln"><span>со&nbsp;мной</span></span></h1>
<div class="foot"><p>{v('Силовые тренировки в&nbsp;записи и&nbsp;план на&nbsp;каждую неделю. Для дома и&nbsp;для зала.','Готовлю закрытый канал: силовые тренировки в&nbsp;записи и&nbsp;план на&nbsp;неделю. Для дома и&nbsp;для зала.')}</p><div class="cta"><a class="btn main" href="#zayavka" data-f="club">{GO}</a><p class="note">{v(C['club30']+' за&nbsp;30&nbsp;дней. <br>В первые 7 дней верну всё.','Будет стоить '+C['club30']+' за&nbsp;30&nbsp;дней. <br>Сейчас платить не надо.')}</p></div></div><small class="ai">Ролик сделан нейросетью по моим фото</small></div>
<div class="cap line l2" data-a=".25" data-b=".52"><p class="big">48 упражнений в&nbsp;сохранёнках. И&nbsp;что сегодня делать?</p></div>
<div class="cap line ink l3" data-a=".6" data-b="2"><p class="big">{v('План на&nbsp;неделю уже есть. Включай видео.','План на&nbsp;неделю напишу я. Ты включаешь видео.')}</p><a class="btn main" href="#zayavka" data-f="club">{GO}</a></div>
</div></section>

<section id="vnutri" class="s sage" data-show="home"><div class="in top2"><h2>{v('Неделя уже расписана','Так будет выглядеть неделя')}</h2><div><p>Вторник, четверг, суббота. {v('Под каждым видео написано','Под каждым видео напишу')}, сколько подходов, что взять и&nbsp;как сделать проще.</p>
<div class="seg" id="where" role="radiogroup" aria-label="Где занимаешься"><label><input type="radio" name="w" value="home" checked><span>Дома</span></label><label><input type="radio" name="w" value="gym"><span>В&nbsp;зале</span></label></div></div></div>
<div class="row" id="lessons">{''.join(lesson(*l) for l in LES)}</div><p class="in tiny">Часть кадров на&nbsp;сайте сделана нейросетью по&nbsp;моим фото.</p></section>

<section id="nedelya" class="s cream"><div class="in inside"><div class="phone" aria-label="Пример ленты канала"><div class="top"><img src="img/face.webp?v=VER" alt="" width="42" height="42" loading="lazy"><div><b>Закрытый канал Юли</b><small>{v('так выглядит неделя, пример','так будет выглядеть неделя, пример')}</small></div></div>
<div class="feed"><em>Понедельник</em><div class="msg"><b>План на неделю</b>Вторник: болгарские. Четверг: мостик. Суббота: румынка. Дома или в зале, выбирай.</div>
<em>Вторник</em><div class="msg pic" data-w="home"><img src="img/d2.webp?v=VER" width="1040" height="1291" loading="lazy" alt=""><p><b>Болгарские у дивана</b>Диван и свой вес, три подхода. Тяжело? Сделай два.</p></div><div class="msg pic" data-w="gym"><img src="img/z1.webp?v=VER" width="1040" height="1291" loading="lazy" alt=""><p><b>Болгарские выпады</b>Скамья, гантели, три подхода. Тяжело? Сделай два.</p></div>
<em>Воскресенье</em><div class="msg"><b>Юль, ну как?</b>Собрала вопросы за неделю, отвечаю.</div></div></div>
<div class="facts">{''.join(f'<div><h3>{t}</h3><p>{d}</p></div>' for t,d in IN)}</div></div></section>

<section id="proba" class="choco"><div class="say"><h2 class="notrial">Посмотри, как&nbsp;я&nbsp;объясняю</h2><h2 class="hastrial" hidden>Сначала попробуй</h2>
<p class="notrial">Три разбора из&nbsp;моего открытого канала, бесплатно. Если понятно, в&nbsp;закрытом будет так&nbsp;же.</p><p class="hastrial" hidden>Одна тренировка целиком, прямо тут.</p>
<div class="posts notrial">{''.join(f'<a href="https://t.me/pshlnht/{i}" data-goal="proba" {X}><b>{t}</b><span>{m}</span>{AR}</a>' for i,t,m in POSTS)}</div>
<p class="fine notrial">Откроются в&nbsp;Telegram. <span data-v="openstat" hidden></span></p></div>
<figure class="ph2 notrial"><img src="img/talk.webp?v=VER" width="1040" height="1291" loading="lazy" alt="Юля сидит на скамье в зале и смотрит в камеру"></figure><div class="player hastrial" id="player" hidden></div></section>

<section id="yulia" class="stone"><h2 aria-label="Я Юля"><span aria-hidden="true">Я&nbsp;Юля</span></h2><img class="face" src="img/face.webp?v=VER" width="998" height="826" loading="lazy" alt="Портрет Юли: тёмные кудрявые волосы, спокойный взгляд в камеру">
<div class="in bio"><blockquote>Залу я&nbsp;как-то поставила 8&nbsp;из&nbsp;10. Минус два балла за&nbsp;то, что там не&nbsp;было тренажёра для ягодичного мостика.</blockquote>
<div><p>Я&nbsp;больше практик, чем теоретик. В&nbsp;открытом канале показываю технику, а&nbsp;в&nbsp;закрытом собираю из&nbsp;неё готовую неделю.</p><p>Идеальной недели у&nbsp;меня тоже не&nbsp;бывает. Бывают дни, когда я&nbsp;уже молодец, потому что дошла до&nbsp;зала. Поэтому пропуски в&nbsp;канале не&nbsp;догоняем.</p><p data-v="about" hidden></p></div></div></section>

<section id="tarify" class="choco"><div class="price" id="t-club"><div class="in"><h2>{v('Закрытый канал','Сколько будет стоить')}</h2>
<div class="cost"><b data-t="club30">{C['club30'].replace('₽','<span class="rub">₽</span>')}</b><b data-t="club90" hidden>{C['club90'].replace('₽','<span class="rub">₽</span>')}</b></div>
<div class="pay"><div><div class="seg" id="term" role="radiogroup" aria-label="Срок"><label><input type="radio" name="t" value="club30" checked><span>30 дней</span></label><label><input type="radio" name="t" value="club90"><span>90 дней</span></label></div>
<p class="per"><span data-t="club30">Ты у&nbsp;меня впервые? Начни с&nbsp;30&nbsp;дней.</span><span data-t="club90" hidden>На&nbsp;480&nbsp;₽ дешевле, чем три раза по&nbsp;30.</span></p></div>
<ul><li>{v('Все тренировки, для дома и&nbsp;для зала','Тренировки для дома и&nbsp;для зала')}</li><li>План на&nbsp;неделю</li><li>Разборы техники</li><li>Ответы по&nbsp;воскресеньям</li></ul></div>
<p class="safe"><b>В&nbsp;первые 7&nbsp;дней верну всё.</b> Позже верну за&nbsp;оставшиеся дни.</p>
<a class="btn main" href="#zayavka" data-f="club">{v('<span data-t="club30">Беру 30 дней</span><span data-t="club90" hidden>Беру 90 дней</span>','Позови на открытие')}</a><small class="sub">{v('Сам не продлевается, карта не привязывается. За 5 дней до конца напишу.','До открытия денег за канал не беру. <span data-v="when"></span>')} <a data-link="offer" hidden {X}>Условия и возврат</a></small></div>
<figure class="ph3"><img src="img/yulia.webp" width="900" height="1125" loading="lazy" alt="Юля снимает себя в зеркале тренажёрного зала"></figure></div>
<div class="in more"><h3>Хочешь, чтобы я&nbsp;посмотрела на&nbsp;тебя?</h3><div>
<details id="t-live"><summary><b>Созвон</b><span>{C['live']}<small>60 минут</small></span></summary><div><p>«Я вообще правильно делаю румынку?» Вот и посмотрим. Видеозвонок один на один: поправляю прямо во время подхода и объясняю, что повторить самой.</p><a class="btn" href="#zayavka" data-f="live">Записаться на созвон</a></div></details>
<details id="t-coach"><summary><b>Ведение</b><span>{C['coach']}<small>4 недели</small></span></summary><div><p>План под твой график и инвентарь, правки раз в неделю и чат со мной. Разбираю твои подходы, до двух видео в неделю. {v('30 дней закрытого канала внутри.','30 дней закрытого канала внутри, когда открою.')}</p><a class="btn" href="#zayavka" data-f="coach">Хочу с ведением</a></div></details>
<p class="back">Передумала? Верну за то, что ещё не провели.</p></div></div>
<div class="in fit"><div><h3>Тебе сюда</h3><p>Ходишь в&nbsp;зал, но&nbsp;каждый раз придумываешь, что делать.</p><p>Хочешь заниматься дома. Для начала хватит коврика и&nbsp;резинки.</p><p>Начинаешь с&nbsp;нуля. Есть тренировки для первого раза.</p></div>
<div><h3>Не&nbsp;сюда</h3><p>Нужна проверка каждого подхода. Для этого созвон и&nbsp;ведение.</p><p>Ищешь похудение к&nbsp;дате.</p><p>Есть травма или запрет врача на&nbsp;нагрузку. Сначала спроси врача.</p></div></div></section>

<section id="voprosy" class="s cream"><div class="in qa"><h2>Что обычно спрашивают</h2><div>
{chr(10).join(f'<details{" data-if=both" if q.startswith("MAX") else ""}><summary>{q}</summary><p>{a}</p></details>' for q,a in FAQ)}
</div></div></section>

<section id="zayavka" class="s sage"><div class="in ask"><div id="kak"><h2>{v('Напиши мне, и&nbsp;начнём','Позову на&nbsp;открытие')}</h2><ol class="steps">
<li>{v('Отправляешь мне сообщение, оно уже готово.','Отправляешь мне сообщение, оно уже готово.')}</li><li>{v('Присылаю ссылку на оплату. <span data-v="payee"></span>','Зову, когда всё готово. Денег до открытия не беру.')} <span data-v="reply"></span></li><li>{v('Получаешь приглашение в канал. Начни с самой короткой тренировки.','Смотришь, что внутри, и решаешь.')}</li></ol></div>
<form id="form"><fieldset id="f-what"><legend>Что хочешь?</legend></fieldset><fieldset id="f-place"><legend>Где занимаешься?</legend></fieldset><fieldset id="f-app"><legend>Куда прислать приглашение?</legend></fieldset>
<div class="send"><div class="chat"><p id="msg"></p></div>
<a class="btn main" id="send" href="https://ig.me/m/pshlnht" {X}><span id="sendt">Написать Юле</span></a>
<p class="state" id="state" role="status"></p><p class="fine" id="others"></p></div></form></div></section>
</main>
<footer class="choco"><span class="logo">Юля</span><p id="seller" hidden></p><div><a data-link="offer" hidden {X}>Оферта</a><a data-link="privacy" hidden {X}>Политика данных</a><a href="https://t.me/pshlnht" {X}>Открытый канал</a><a href="#film">Наверх</a></div></footer>
<div id="panel" aria-hidden="true"><span class="o"><b>{C['club30']}</b> за 30 дней</span><span class="n">Канал ещё не открыт</span><a class="btn main" href="#zayavka" data-f="club">{GO}</a></div>
{js}
</body></html>
'''
VER='17'
open('index.html','w').write(page.replace('VER',VER));print(len(page))
