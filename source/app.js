<script>{
const $=i=>document.getElementById(i),all=q=>[...document.querySelectorAll(q)],site=window.SITE,live=site.live;
// счётчик подключается, только если номер вписан в config.js
if(/^\d+$/.test(site.metrika)){window.ym=window.ym||function(){(ym.a=ym.a||[]).push(arguments)};ym.l=+new Date;const s=document.createElement('script');s.async=true;s.src='https://mc.yandex.ru/metrika/tag.js';document.head.append(s);ym(+site.metrika,'init',{clickmap:true,trackLinks:true,accurateTrackBounce:true})}
const goal=n=>{if(site.metrika&&window.ym)ym(+site.metrika,'reachGoal',n)};
// значения из config.js
const apps=(site.platforms||[]).filter(x=>x==='max'||x==='telegram'),APP={max:'MAX',telegram:'Telegram'},both=apps.length!==1;
const V={lessons:site.lessons,tech:site.tech,every:site.every,where:'в '+(both?'MAX или Telegram':APP[apps[0]]),reply:site.reply,about:site.about,when:site.when,payee:site.seller&&'Получатель: '+site.seller+'.'};
all('[data-v]').forEach(e=>{const t=V[e.dataset.v];if(t){e.textContent=t;e.hidden=false}else if(['lessons','tech','every'].includes(e.dataset.v)&&e.closest('.o')){const o=e.closest('.o'),n=o.nextElementSibling;o.remove();n?.classList.remove('n')}});
all('[data-if=both]').forEach(e=>e.hidden=!both);
if(site.seller){$('seller').textContent=site.seller;$('seller').hidden=false}
for(const k of['offer','privacy'])if(site[k])all(`[data-link=${k}]`).forEach(e=>{e.href=site[k];e.hidden=false});
// пробная: открытые разборы, а когда появится ролик, плеер на сайте
const tr=site.trial||{};if(tr.video){all('.notrial').forEach(e=>e.hidden=true);all('.hastrial').forEach(e=>e.hidden=false);if(innerWidth<=900)document.querySelector('.honest').before($('player'));
 const b=document.createElement('button');b.type='button';b.textContent=tr.title||'Включить пробную';if(tr.poster){const i=new Image;i.src=tr.poster;i.alt='';$('player').append(i)}
 b.onclick=()=>{goal('proba');const own=/\.(mp4|webm)(\?|$)/.test(tr.video),e=document.createElement(own?'video':'iframe');if(own){e.controls=e.playsInline=true;e.src=tr.video}else{e.src=tr.video+(tr.video.includes('?')?'&':'?')+'autoplay=1';e.allow='autoplay; fullscreen; encrypted-media';e.allowFullscreen=true;e.title='Пробная тренировка'}$('player').replaceChildren(e);if(own)e.play()};$('player').append(b)}
// отрывки в карточках уроков: без звука, играет та карточка, которая на экране
const eye='IntersectionObserver' in window&&new IntersectionObserver(l=>l.forEach(({target:v,intersectionRatio:r})=>{if(r>.6)v.play().catch(()=>{});else{v.pause();v.muted=true;v.nextSibling.textContent='Со звуком'}}),{threshold:[0,.6,1]});
for(const [id,c] of Object.entries(site.clips||{})){const f=document.querySelector(`.les[data-id="${id}"] figure`);if(!f||!c.video)continue;const v=document.createElement('video'),b=document.createElement('button');Object.assign(v,{src:c.video,muted:true,loop:true,playsInline:true,preload:'none',poster:c.poster||''});b.type='button';b.className='snd';b.textContent='Со звуком';
 b.onclick=()=>{v.muted=!v.muted;if(!v.muted){v.currentTime=0;v.play()}b.textContent=v.muted?'Со звуком':'Без звука'};f.append(v,b);eye&&eye.observe(v)}
// видеокружок
if(site.circle?.video){const b=document.createElement('button'),v=document.createElement('video');b.type='button';b.id='circle';b.setAttribute('aria-label','Видео от Юли');Object.assign(v,{src:site.circle.video,poster:site.circle.poster||'',muted:true,loop:true,playsInline:true,autoplay:true});b.append(v);$('stage').append(b);let on=false;
 v.ontimeupdate=()=>b.style.setProperty('--p',on?v.currentTime/v.duration:1);v.onended=()=>{on=false;b.classList.remove('big1');v.loop=v.muted=true;v.play()};
 b.onclick=()=>{if(on)return v.paused?v.play():v.pause();on=true;b.classList.add('big1');v.loop=v.muted=false;v.currentTime=0;v.play();goal('kruzhok')}}

// заявка
const F=live?{club30:['Канал на 30 дней','Хочу в закрытый канал на 30 дней за 990 ₽.','Куда оплатить?'],club90:['Канал на 90 дней','Хочу в закрытый канал на 90 дней за 2 490 ₽.','Куда оплатить?']}:{club30:['Закрытый канал','Позови меня, когда откроешь закрытый канал.','']};
Object.assign(F,{live:['Созвон','Хочу созвон за 1 990 ₽.','Когда у тебя есть время?'],coach:['Ведение','Хочу ведение на 4 недели за 8 900 ₽.','Когда начнём?'],help:['Помоги выбрать','Не понимаю, что мне подойдёт.','Поможешь?']});
const place=[['home','Дома','дома'],['gym','В зале','в зале'],['both','И там, и там','и дома, и в зале']];
const chips=(box,name,list)=>$(box).insertAdjacentHTML('beforeend','<div class="chips">'+list.map(([v,t])=>`<label><input type="radio" name="${name}" value="${v}"><span>${t}</span></label>`).join('')+'</div>');
chips('f-what','what',Object.entries(F).map(([k,v])=>[k,v[0]]));chips('f-place','place',place);chips('f-app','app',(both?['max','telegram']:apps).map(a=>[a,APP[a]]));
const form=$('form'),val=n=>form.elements[n].value;let text='',way;
// контакты: сначала выбранная площадка, потом первый заполненный, а если пусто, то Instagram Direct
const enc=encodeURIComponent,url=x=>/^https?:/.test(x)?x:'https://'+x,bare=x=>x.trim().replace(/^@|^https?:\/\/[^/]+\//g,'');
const WAY={max:['Написать Юле в MAX',()=>url(site.max.trim())],telegram:['Написать Юле в Telegram',()=>`https://t.me/${bare(site.telegram)}?text=${enc(text)}`],vk:['Написать Юле в VK',()=>`https://vk.me/${bare(site.vk)}`],email:['Написать Юле на почту',()=>`mailto:${site.email.trim()}?subject=${enc('Заявка с сайта')}&body=${enc(text)}`]};
const SHORT={max:'MAX',telegram:'Telegram',vk:'VK',email:'почта'},have=Object.keys(WAY).filter(k=>(site[k]||'').trim());
const calm='Сайт ничего не списывает и не хранит твои ответы.';
function draw(){const w=F[val('what')]?val('what'):'help',c=w.startsWith('club'),p=place.find(x=>x[0]===val('place')),a=val('app');$('f-app').hidden=!c||!both;
 const say=p&&(c?`Заниматься буду ${p[2]}.`:`Занимаюсь ${p[2]}.`),app=c&&both&&a&&`Приглашение пришли в ${APP[a]}.`;
 text=['Юль, привет!',F[w][1],say,app,F[w][2]].filter(Boolean).join(' ');$('msg').textContent=text;
 way=c&&have.includes(a)?a:have[0];const b=$('send'),ready=way==='telegram'||way==='email';
 $('sendt').textContent=way?WAY[way][0]:'Написать Юле';b.href=way?WAY[way][1]():'https://ig.me/m/pshlnht';
 $('state').textContent=ready?'Текст уже подставлен, останется отправить.':way?'Текст скопируется сам. Вставь его в чат и отправь.':'Пока отвечаю в Instagram: @pshlnht. Текст скопируется сам, вставь его в чат.'+(c&&both&&a?` Приглашение придёт в ${APP[a]}.`:'');
 const o=$('others');o.textContent='';if(way){const rest=have.filter(k=>k!==way);if(rest.length){o.append('Или напиши сюда: ');rest.forEach((k,i)=>{const l=document.createElement('a');l.href=WAY[k][1]();l.textContent=SHORT[k];l.target='_blank';l.rel='noopener';o.append(i?', ':'',l)});o.append('. ')}o.append(calm)}else o.textContent=calm+' Instagram принадлежит Meta, её деятельность в РФ запрещена.'}
const set=(n,v)=>{form.elements[n].value=v;draw()};
let chosen=false;form.addEventListener('input',e=>{if(e.target.name==='place')chosen=true;draw()});form.addEventListener('submit',e=>e.preventDefault());set('what','club30');
function copy(t){const a=document.createElement('textarea');a.value=t;a.setAttribute('readonly','');a.style.cssText='position:fixed;top:0;opacity:0;font-size:16px';document.body.append(a);a.select();a.setSelectionRange(0,t.length);let ok=false;try{ok=document.execCommand('copy')}catch{}a.remove();return ok}
$('send').addEventListener('click',()=>{goal('zayavka');const ready=way==='telegram'||way==='email',done=y=>{if(ready)return;$('state').textContent=y?'Текст скопирован. Вставь его в чат и отправь.':'Скопировать не вышло. Выдели сообщение выше и скопируй вручную.';if(!y)getSelection().selectAllChildren($('msg'))};done(copy(text));try{navigator.clipboard.writeText(text).then(()=>done(true),()=>{})}catch{}});

// дом или зал: меняет карточки и сразу отмечает ответ в заявке
const row=$('lessons');$('where').addEventListener('change',e=>{const w=e.target.value;$('vnutri').dataset.show=w;row.scrollLeft=0;row.classList.remove('sw');void row.offsetWidth;row.classList.add('sw');if(!chosen)set('place',w);goal(w==='home'?'dom':'zal')});
// срок канала
let term='club30';$('term').addEventListener('change',e=>{term=e.target.value;all('[data-t]').forEach(x=>x.hidden=x.dataset.t!==term);if(live)set('what',term);if(term==='club90')goal('srok90')});
if(innerWidth>900)all('.more details').forEach(d=>d.open=true);
// меню на телефоне
const head=$('top'),burger=$('burger'),menu=o=>{head.classList.toggle('open',o);burger.setAttribute('aria-expanded',o)};
burger.addEventListener('click',()=>menu(!head.classList.contains('open')));addEventListener('keydown',e=>{if(e.key==='Escape'&&head.classList.contains('open')){menu(false);burger.focus()}});
document.addEventListener('click',e=>{const a=e.target.closest('a');if(!a){if(!e.target.closest('header'))menu(false);return}
 menu(false);if(a.dataset.goal)goal(a.dataset.goal);const f=a.dataset.f;if(f){set('what',f==='club'?(live?term:'club30'):f);goal('hochu')}});
// нижняя панель на телефоне: видна между пролётом и заявкой, у тарифов прячется
const panel=$('panel'),hide=['film','tarify','zayavka'].map($),own=document.querySelector('.list .btn');let pq=0;const pan=()=>{pq=0;const h=innerHeight,up=!hide.some((s,i)=>{const r=s.getBoundingClientRect();return r.top<h*(i?.75:1)&&r.bottom>h*(i===2?.1:.35)})&&$('zayavka').getBoundingClientRect().top>0&&!(b=>b.bottom>0&&b.top<h)(own.getBoundingClientRect());panel.classList.toggle('up',up);panel.setAttribute('aria-hidden',!up);head.classList.toggle('away',$('film').getBoundingClientRect().bottom<80)};
addEventListener('scroll',()=>{pq||=requestAnimationFrame(pan)},{passive:true});addEventListener('resize',pan);pan();
}</script>
<script type="module">
const $=i=>document.getElementById(i),film=$('film'),stage=$('stage'),cv=$('scene'),head=$('top'),day=$('day');
const caps=[...document.querySelectorAll('.cap')].map(el=>({el,a:+el.dataset.a,b:+el.dataset.b,m:el.dataset.m,}));
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,stops=[0,.33,.64,.92];
const prog=()=>{const r=film.getBoundingClientRect();return Math.min(1,Math.max(0,-r.top/(r.height-innerHeight)))};
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
// Всё движется от одной шкалы прокрутки, поэтому любой приём играет и вперёд, и назад.
// fly: текст пролетает мимо камеры, rise: подъём
const F=(x,n=1)=>x.toFixed(n);
function text(p){for(const c of caps){const i=ss(c.a,c.a+.05,p),o=1-ss(c.b-.05,c.b,p),v=i*o,q=1-i,e=1-o,st=c.el.style;st.opacity=v;st.visibility=v>.01?'visible':'hidden';
  if(calm||v<=.01)continue;
  st.filter=v<.995?`blur(${F((1-v)*(c.m==='fly'?14:9))}px)`:'none';
  st.transform=v>.999?'none':c.m==='fly'?`perspective(800px) translate3d(0,${F(q*34)}px,${F(e*330-q*220)}px)`:`translate3d(0,${F(q*46-e*30)}px,0)`}
 day.style.opacity=ss(.42,.60,p);head.classList.toggle('glass',p>.13||film.getBoundingClientRect().bottom<90);document.getElementById('circle')?.classList.toggle('off',p>.2)}
let cur=prog(),mx=0,my=0,tx=0,ty=0,scene,dirty=true,raf=0,last=0,time=0,shown;
// если телефон не успевает, картинка становится чуть проще, а движение остаётся плавным
let level=0,sum=0,cnt=0;const pace=[1,.76,.58];
function watch(dt){if(level>1)return;sum+=Math.min(dt,.25);if(++cnt<50&&(cnt<8||sum<1.5))return;const slow=sum/cnt>.027;sum=cnt=0;if(slow){level++;lw=0;size()}}
function tick(now=0){raf=0;const raw=(now-last)/1000||.016,dt=Math.min(.05,raw);last=now;let p=prog();
 if(calm)p=stops.reduce((a,b)=>Math.abs(b-p)<Math.abs(a-p)?b:a);
 cur=calm||Math.abs(p-cur)>.6?p:cur+(p-cur)*(1-Math.exp(-dt*4.6));if(Math.abs(p-cur)<.00005)cur=p;
 text(calm?prog():cur);
 const f=1-Math.exp(-dt*3);mx+=(tx-mx)*f;my+=(ty-my)*f;time+=dt;
 const seen=film.getBoundingClientRect().bottom>0;
 if(scene&&seen&&(!calm||dirty||p!==shown)){dirty=false;shown=p;scene.frame(scene.at(cur),mx,my,calm?0:time);if(!calm)watch(raw)}
 if(cur!==p||(scene&&seen&&!calm&&!document.hidden))ask()}
const ask=()=>{raf||=requestAnimationFrame(tick)};document.addEventListener('visibilitychange',ask);
let lw=0,lh=0;function size(){const w=stage.clientWidth,h=stage.clientHeight;if(scene&&(w!==lw||h!==lh)){lw=w;lh=h;scene.size(w,h,Math.min(devicePixelRatio||1,w<700?2:1.75)*pace[level]);dirty=true;if(film.getBoundingClientRect().bottom>0)scene.frame(scene.at(cur),mx,my,calm?0:time)}ask()}
addEventListener('scroll',ask,{passive:true});addEventListener('resize',size);
if(!calm&&matchMedia('(hover:hover)').matches)stage.addEventListener('pointermove',e=>{tx=e.clientX/innerWidth*2-1;ty=e.clientY/innerHeight*2-1;ask()});
text(cur);
// разделы под пролётом: k идёт от 0 до 1, пока блок поднимается по экрану
if(!calm){
 const fx=[],on=(q,from,to,step=0)=>document.querySelectorAll(q).forEach((el,n)=>fx.push({el,box:step?el.parentElement:el.matches('.fly')?el.parentElement:el,from:from-step*n,to:to-step*n,k:-1}));
 on('.bell',1,-.5);on('.les',1,.25);on('.arch',.95,.35);on('.snap',.85,.30);on('.ph2',1,-1);on('.steps li',.92,.55);on('footer .logo i',.98,.74,.05);on('.peach4',1,.55);
 let q=0;const run=()=>{q=0;const h=innerHeight,m=new Map();for(const f of fx){if(!m.has(f.box))m.set(f.box,f.box.getBoundingClientRect().top/h)}
  for(const f of fx){const k=Math.round(Math.min(1,Math.max(0,(f.from-m.get(f.box))/(f.from-f.to)))*500)/500;if(k!==f.k){f.k=k;f.el.style.setProperty('--k',k)}}};
 const go=()=>{q||=requestAnimationFrame(run)};addEventListener('scroll',go,{passive:true});addEventListener('resize',go);run();
 // лента канала: сообщения приходят по одному
 const feed=document.querySelector('.feed'),io=new IntersectionObserver(l=>{if(l[0].isIntersecting){io.disconnect();[...feed.children].forEach((e,n)=>e.animate([{opacity:0,transform:'translateY(16px) scale(.94)'},{opacity:1,transform:'none'}],{duration:420,delay:n*170,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'}))}},{threshold:.15});io.observe(feed)}
const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s)});
try{
 const hero=(window.SITE.hero||[]).filter(c=>c.src);
 if(navigator.connection?.saveData);
 else if(hero.length){const m=await import('./film.js?v=VER');scene=await m.start(stage,cv,hero);stage.classList.add(hero[0].from===undefined?'vid':'d3')}
 else{ // сначала текст и фото, потом 3D
  await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,60)));
  const [m]=await Promise.all([import('./scene.js?v=VER'),load('mesh.js?v=VER')]);scene=m.start(cv);stage.classList.add('d3')}
 if(scene){size();stage.classList.add('on');cv.addEventListener('webglcontextrestored',()=>{dirty=true;ask()})}
}catch(e){console.warn(e);stage.classList.add('flat')}
</script>
