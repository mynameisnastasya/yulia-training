'use strict';
(() => {
  const one = (s, scope = document) => scope.querySelector(s);
  const all = (s, scope = document) => Array.from(scope.querySelectorAll(s));
  const menu = one('#menu');
  const nav = one('#navigation');
  function showNav(open) {
    nav.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.setAttribute('aria-label',open ? 'Закрыть меню' : 'Открыть меню');
  }
  menu.addEventListener('click', () => showNav(!nav.classList.contains('open')));
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) showNav(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      showNav(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', e => {
    if (!e.target.closest('.mast')) showNav(false);
  });

  const slides = all('.photos img');
  const dots = all('.pips i');
  let current = 0;
  function shift(direction) {
    current = (current + direction + slides.length) % slides.length;
    slides.forEach((photo,i) => {
      const active = i === current;
      photo.classList.toggle('active',active);
      photo.setAttribute('aria-hidden',String(!active));
      dots[i].classList.toggle('current',active);
    });
    one('#caption').textContent = (current+1) + ' из ' + slides.length + '. ' + slides[current].alt;
  }
  all('.carousel-controls button').forEach((b,i) => {
    b.addEventListener('click', () => shift(i === 0 ? -1 : 1));
    b.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        shift(e.key === 'ArrowRight' ? 1 : -1);
      }
    });
  });
  let start;
  const scene = one('.scene');
  scene.addEventListener('touchstart', e => {
    start = e.touches.length === 1 && !e.target.closest('a,button') ? e.touches[0] : null;
  }, {passive:true});
  scene.addEventListener('touchend', e => {
    if (!start) return;
    const dx = start.clientX-e.changedTouches[0].clientX;
    const dy = start.clientY-e.changedTouches[0].clientY;
    if (Math.abs(dx)>50 && Math.abs(dx)>1.5*Math.abs(dy)) shift(Math.sign(dx));
    start = null;
  }, {passive:true});

  // All three previews are real, silent training clips from the public channel.
  // Do not fetch any MP4 before the visitor chooses to play it.
  const dayButtons = all('.day-choices button');
  const days = all('.workout article');
  const film = one('#workout-film');
  const play = one('.start-film');
  const fallback = one('.no-film');
  const timeCodes = ['00:36','00:18','00:37'];
  const dayNames = ['во вторник','в четверг','в субботу'];
  const mediaBase = location.hostname.endsWith('.chatgpt.site') ?
    'https://mynameisnastasya.github.io/yulia-training/peach/media/' : 'media/';
  let today = 0, version = 0;
  const chapters = days.map(a=>all('[data-start]',a));
  function mark(t){
    const list=chapters[today];
    let active=-1;
    list.forEach((b,i)=>{if(Number(b.dataset.start)<=t+.016)active=i;});
    list.forEach((el,i)=>{
      if(i===active)el.setAttribute('aria-current','true');
      else el.removeAttribute('aria-current');
    });
  }
  function changeDay(index){
    if(today===index)return;
    ++version;
    film.pause();
    mark(-1);
    film.controls=false;
    film.removeAttribute('src');
    today=index;
    dayButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    days.forEach((article,i)=>{article.hidden=i!==index;});
    film.poster='assets/'+days[index].dataset.video+'.webp';
    film.parentElement.style.setProperty('--frame','url("'+film.poster+'")');
    film.setAttribute('aria-label',one('h3',days[index]).textContent+'. Упражнения Юли без звука');
    film.load();
    play.hidden=false;
    play.setAttribute('aria-label','Смотреть тренировку '+dayNames[index]+', '+timeCodes[index]);
    one('b',play).textContent=timeCodes[index];
    fallback.hidden=true;
    fallback.href='https://t.me/pshlnht/'+days[index].dataset.post;
  }
  function recover(){
    if(!film.hasAttribute('src'))return;
    film.controls=false;
    play.hidden=true;
    fallback.hidden=false;
  }
  function runClip(at){
    const key=++version;
    if(!fallback.hidden){fallback.focus();return;}
    if(!film.hasAttribute('src'))film.src=mediaBase+days[today].dataset.video+'.mp4';
    play.hidden=true;
    film.controls=true;
    if(!film.readyState&&at) {
      film.addEventListener('loadedmetadata',()=>{if(key===version)film.currentTime=at;},{once:true});
    }else film.currentTime=at;
    mark(at);
    const task=film.play();
    const box=film.getBoundingClientRect();
    if(box.top<one('.mast').offsetHeight||box.bottom>innerHeight)
      film.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    task?.catch(err=>{
      if(version!==key||err.name==='AbortError')return;
      if(err.name==='NotAllowedError'){film.focus();return;}
      recover();
    });
  }
  dayButtons.forEach((button,index)=>button.onclick=()=>changeDay(index));
  chapters.flat().forEach(button=>button.onclick=()=>runClip(Number(button.dataset.start)));
  play.onclick=()=>{runClip(0);if(film.controls)film.focus({preventScroll:true});};
  film.addEventListener('error',recover);
  film.addEventListener('timeupdate',()=>{if(film.hasAttribute('src'))mark(film.currentTime);});
  film.addEventListener('ended',()=>{mark(-1);film.controls=false;play.hidden=false;});
  const playerObserver='IntersectionObserver' in window?
    new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)film.pause();}):null;
  playerObserver?.observe(film);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)film.pause();});

  const texts = {
    club: ['Хочу в закрытый канал на месяц','Как оплатить и получить доступ?'],
    live: ['Хочу на онлайн-занятие на 60 минут','Когда есть свободное время?'],
    plan: ['Хочу личный план на 4 недели','Когда можем начать?'],
    coach: ['Хочу тренировки с ведением на 4 недели','Когда можем начать?']
  };
  // Цены берём из видимых карточек. Данные профиля остаются в этой вкладке.
  const formats = {};
  for (const card of all('.offer')) {
    const id = one('[data-order]', card).dataset.order;
    formats[id] = {
      name: one('h3',card).textContent,
      price: one('.price',card).textContent.trim(),
      amount: one('.price strong',card).textContent.replaceAll('\u00a0',' ')
    };
  }
  const places = ['Дома','В зале','И дома, и в зале'];
  const goals = ['Сделать акцент на ягодицах','Разобраться с техникой','Стать сильнее','Вернуться после перерыва','Заниматься регулярно'];
  const where = ['Буду заниматься дома.','Буду заниматься в зале.','Хочу чередовать дом и зал.'];
  const why = ['Хочу сделать акцент на ягодицах.','Хочу разобраться с техникой.','Хочу стать сильнее.','Возвращаюсь после перерыва.','Хочу тренироваться регулярно.'];
  const reasons = {
    club:'Бери готовую тренировку и занимайся, когда удобно. В канале можно обойтись без личного расписания и созвонов.',
    live:'За один видеозвонок я посмотрю, как ты двигаешься, и подскажу, что изменить. Потом сможешь повторить сама.',
    plan:'Соберу для тебя программу на четыре недели. Сразу будешь знать, какие упражнения делать, сколько подходов и повторений.',
    coach:'Разберу твои видео, отвечу в чате и раз в неделю подстрою программу под то, как у тебя идёт тренировка.'
  };
  const venues = {
    club:['Если дома мало инвентаря, перед оплатой напиши мне, чтобы уточнить, какие тренировки подойдут.','Можешь свериться с примером недели в зале на сайте.','Если хочешь тренить и дома, перед оплатой уточни у меня, какой инвентарь пригодится.'],
    live:['Для созвона понадобится телефон и место, где тебя будет видно в полный рост.','Проверь заранее, можно ли поставить телефон в твоём зале.','Для первого занятия выберем одно место, чтобы спокойно разобрать движения.'],
    plan:['Учту, что из инвентаря есть дома.','Учту, какие тренажёры есть в твоём зале.','Разделим занятия между домом и залом.'],
    coach:['Вместе подберём домашние упражнения и ракурс для съёмки.','Покажу, как снять подход в зале, чтобы я могла проверить технику.','План будет учитывать тренировки и дома, и в зале.']
  };
  const recommendation = ['club','live','plan','live','coach'];
  const priorities = [
    ['Сама по готовой тренировке','club'],
    ['Один раз созвониться и всё разобрать','live'],
    ['Хочу свой план, дальше сама','plan'],
    ['Хочу обратную связь каждую неделю','coach'],
    ['Не уверена, посоветуй','auto']
  ];
  const sheet = one('#sheet');
  const panel = one('#panel');
  const icon = name => '<svg class="ico" aria-hidden="true"><use href="#'+name+'"/></svg>';
  const direct = 'https://ig.me/m/pshlnht';
  const bot = 'https://t.me/YuliaPeachBot?start=';
  let place,goal,prev,opener,linkOwner=false;
  // A public price/availability flag is the only cross-origin request.
  // Pairing cookies and all money-related actions stay on the checkout origin.
  const checkoutHost='https://yulia-training.marsel01042002.chatgpt.site';
  const checkout=checkoutHost+'/peach/checkout/';
  const clubLinks=all('a[data-order="club"]');
  const paymentInfo=one('#payment-info'), ratesNote=one('.rates-note');
  const defaultInfo=paymentInfo.textContent,defaultNote=ratesNote.textContent;
  let live=false,lastRead=0;
  function setSales(open){
    if(live===open)return;
    live=open;
    for(const el of clubLinks)el.href=live?checkout:bot+'club';
    ratesNote.textContent=live?'Канал можно оплатить на сайте. Дату и оплату личных тренировок согласуем в переписке.':defaultNote;
    paymentInfo.textContent=live?'Выбери «Хочу в канал». Подтверди свой Telegram у @YuliaPeachBot и вернись в тот же браузер. Оплати 990 ₽ через ЮКассу прямо на сайте. Бот пришлёт личное приглашение и одобрит твою заявку с этого аккаунта. Потеряла ссылку? Напиши боту /access. Доступ действует календарный месяц с момента оплаты. Если продлишь заранее, оставшиеся дни сохранятся. Автосписаний нет. Личные занятия обсудим в переписке.':defaultInfo;
    if(sheet.open&&panel.dataset.kind==='club')order('club');
    if(sheet.open&&one('.next[data-club]',panel))one('.next',panel).textContent=live?'Перейти к оплате':'Подготовить заявку';
  }
  async function readSales(){
    if(Date.now()-lastRead<30000)return;
    lastRead=Date.now();
    try{
      const r=await fetch(checkoutHost+'/api/club/info',{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)});
      const info=await r.json();
      setSales(r.ok&&info.available===true&&info.price===990&&formats.club.amount==='990 ₽');
    }catch{setSales(false);}
  }
  readSales();
  window.addEventListener('pageshow',readSales);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)readSales();});
  function clearQuiz() {place=goal=prev=undefined;}
  function show(mark,title,html,back) {
    panel.dataset.kind='';
    if(!film.paused)film.pause();
    panel.innerHTML = '<div class="tag">'+mark+'</div><h2 id="sheet-title" tabindex="-1">'+title+'</h2>'+html+
      (back?'<button type="button" class="link back">Назад</button>':'');
    if(back)one('.back',panel).onclick=back;
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop = 0;
    one('#sheet-title').focus({preventScroll:true});
    panel.classList.remove('replacement');
    void panel.offsetWidth;
    panel.classList.add('replacement');
  }
  function pick(step){
    const title = ['Где будем тренить?','С чего хочется начать?','Как тебе удобнее?'][step];
    const options=[places,goals,priorities.map(a=>a[0])][step];
    const subtitle=step===2?'<small>'+places[place]+' · '+goals[goal]+'</small>':'';
    show('Подбор · '+(step+1)+' из 3',title,subtitle+
      '<div class="answers">'+options.map(opt=>'<button type="button">'+opt+'</button>').join('')+'</div>',
      step===0?null:()=>pick(step-1));
    all('.answers button',panel).forEach((b,index)=>{
      b.onclick=()=>{
        if(step===0){place=index;return pick(1);}
        if(step===1){goal=index;return pick(2);}
        const choice=priorities[index][1];
        const id=choice==='auto'?recommendation[goal]:choice;
        prev=()=>result(id);
        result(id);
      };
    });
  }
  function result(id) {
    const compatible=id==='club' && [1,3].includes(goal) ? 'Если захочешь, чтобы я проверила технику, лучше начать с разового занятия.' : '';
    show('Тебе подойдёт',formats[id].name,
      '<p>'+reasons[id]+'</p><p>'+venues[id][place]+'</p>'+
      (compatible?'<small>'+compatible+'</small>':'')+
      '<div class="price"><strong>'+formats[id].price+'</strong></div>'+
      '<button type="button" class="btn black next"'+(id==='club'?' data-club':'')+'>'+(id==='club'&&live?'Перейти к оплате':'Подготовить заявку')+'</button>'+
      '<button class="btn outline compare" type="button">Сравнить все форматы</button>',
      ()=>pick(2));
    one('.next',panel).onclick=()=>id==='club'&&live?window.location.assign(checkout):order(id);
    one('.compare',panel).onclick=()=>{
      const target=one('#prices');
      const url=new URL(location.href);
      url.searchParams.delete('format');
      url.hash=target.id;
      // Replace the dialog entry so history restoration cannot undo the scroll.
      sheet.close();
      history.replaceState(null,'',url);
      opener=null;
      linkOwner=false;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'start'});
    };
  }
  function order(id){
    if(id==='club'&&live){
      show('990 ₽ · 1 месяц',formats.club.name,
        '<p>Готовые тренировки в Telegram. Сначала подтвердишь аккаунт в боте, затем оплатишь на сайте через ЮКассу. Приглашение придёт в тот же бот.</p>'+
        '<p>990 ₽ за календарный месяц. Без автосписаний.</p>'+
        '<a class="btn black pay-link" href="'+checkout+'">Оформить доступ за 990 ₽</a>'+
        '<a class="btn outline" target="_blank" rel="noopener" href="'+bot+'access">Уже оплатила. Открыть бота</a>',prev);
      panel.dataset.kind=id;
      return;
    }
    const help=id==='help';
    const product=formats[id];
    const custom=!help && place!==undefined && goal!==undefined;
    const request=help?'':['Юль, привет!',texts[id][0]+' за '+product.amount+'.',custom?where[place]+' '+why[goal]:'',texts[id][1]].filter(Boolean).join(' ');
    const route=id+(custom?'_'+place+'_'+goal:'');
    const message=help?'Напиши в директ, где тренируешься и чего хочешь от занятий. Если пока не знаешь, что выбрать, пройди короткий подбор.':
      (id==='club'?'Я уточню, что подойдёт для твоих условий, и расскажу об оплате. После оплаты пришлю приглашение в Telegram.':
      'В переписке согласуем '+(id==='live'?'время занятия':'дату старта')+' и оплату. Сейчас ничего не спишется.');
    const opts=' target="_blank" rel="noopener"';
    show(help?'Связаться с Юлей':'Заявка · '+product.price,help?'Давай обсудим':product.name,
      '<p>'+message+'</p>'+
      (help?'':'<div class="draft"><p id="request" tabindex="0"></p><button class="copybtn" type="button">'+icon('copy')+'Скопировать заявку</button><small id="copy-msg" role="status"></small></div>')+
      '<a class="btn black instagram" href="'+direct+'"'+opts+'>'+icon('insta')+(help?'Написать в Instagram':'Скопировать и открыть чат')+'</a>'+
      (help?'<button type="button" class="btn outline choose">Помоги выбрать</button>':
      '<a class="btn outline telegram" href="'+bot+route+'"'+opts+'>'+icon('plane')+'Заполнить через бота</a>')+
      '<small>'+(help?'':'Вставь скопированный текст в директ Instagram и нажми «Отправить». Бот тоже подготовит заявку для директа. ')+
      'Если чат не открылся, мой профиль — <a class="link" href="https://www.instagram.com/pshlnht/"'+opts+'>@pshlnht</a>.</small>',prev);
    panel.dataset.kind=id;
    if(help){
      one('.choose',panel).onclick=()=>pick(0);
      return;
    }
    const draft=one('#request');
    draft.textContent=request;
    const chat=one('.instagram',panel);
    const copy=one('.copybtn');
    const feedback=one('#copy-msg');
    async function copyDraft(){
      try{
        await navigator.clipboard.writeText(request);
        feedback.textContent='Скопировано. Теперь вставь текст в директ.';
        chat.innerHTML=icon('insta')+'Открыть чат в Instagram';
        return true;
      }catch{
        const range=document.createRange();
        range.selectNodeContents(draft);
        const selection=window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        feedback.textContent='Текст выделен. Скопируй его вручную или открой бота.';
      }
      return false;
    }
    copy.onclick=copyDraft;
    chat.onclick=async event=>{
      if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
      event.preventDefault();
      const ok=await copyDraft();
      if(ok){window.location.assign(direct);}
      else {
        chat.innerHTML=icon('insta')+'Открыть чат в Instagram';
        chat.onclick=null;
      }
    };
  }
  function openPanel(kind,trigger,initial=false){
    if(kind!=='quiz'&&kind!=='help'&&!Object.hasOwn(formats,kind))return;
    showNav(false);
    clearQuiz();
    opener=trigger;
    linkOwner=!initial;
    if(linkOwner)history.pushState({yulia:kind},'',location.href);
    if(kind==='quiz')pick(0);
    else order(kind);
  }
  function closeSheet(){
    if(!sheet.open)return;
    sheet.close();
    if(linkOwner&&history.state?.yulia)history.back();
    else {
      if(opener?.isConnected)opener.focus({preventScroll:true});
      opener=null;
      const current=new URL(location.href);
      current.searchParams.delete('format');
      history.replaceState(null,'',current);
    }
  }
  one('.dismiss',sheet).onclick=closeSheet;
  sheet.addEventListener('cancel',e=>{e.preventDefault();closeSheet();});
  sheet.addEventListener('click',e=>{if(e.target===sheet)closeSheet();});
  document.addEventListener('click',e=>{
    const target=e.target.closest('[data-quiz],[data-order]');
    if(!target||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||!sheet.showModal)return;
    if(live&&target.dataset.order==='club')return;
    e.preventDefault();
    openPanel(target.dataset.order||'quiz',target);
  });
  window.addEventListener('popstate',e=>{
    if(sheet.open)sheet.close();
    if(e.state?.yulia){
      openPanel(e.state.yulia,null,true);
      linkOwner=true;
    }else if(linkOwner){
      // Restore the trigger after the browser finishes focusing the URL fragment.
      const trigger=opener;
      opener=null;
      linkOwner=false;
      requestAnimationFrame(()=>{
        if(!sheet.open && trigger?.isConnected)trigger.focus({preventScroll:true});
      });
    }
  });
  const selected=new URLSearchParams(location.search).get('format');
  if(selected&&sheet.showModal)openPanel(selected,null,true);
})();
