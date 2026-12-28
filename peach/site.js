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

  const dayButtons = all('.day-choices button');
  const days = all('.workout article');
  dayButtons.forEach((button,index) => {
    button.addEventListener('click', () => {
      dayButtons.forEach((b,i) => b.setAttribute('aria-pressed',String(i===index)));
      days.forEach((article,i) => {article.hidden = i !== index;});
    });
  });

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
    club:['До оплаты разберёмся, какие тренировки подойдут с тем, что есть дома.','Можешь свериться с примером недели в зале на сайте.','До оплаты уточним, какие варианты доступны и для дома, и для зала.'],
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
  function clearQuiz() {place=goal=prev=undefined;}
  function show(mark,title,html,back) {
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
      '<button type="button" class="btn black next">Подготовить заявку</button>'+
      '<button class="btn outline compare" type="button">Сравнить все форматы</button>',
      ()=>pick(2));
    one('.next',panel).onclick=()=>order(id);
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
