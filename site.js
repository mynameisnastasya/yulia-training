(() => {
  'use strict';
  const one = sel => document.querySelector(sel);
  const many = sel => Array.from(document.querySelectorAll(sel));
  const header=one('.header'),toggle=one('#toggle'),root=document.documentElement;
  const onScroll=()=>header.classList.toggle('solid',scrollY>16);
  function menu(open){
    root.classList.toggle('open',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');
  }
  onScroll();
  addEventListener('scroll',onScroll,{passive:true});
  toggle.onclick=()=>menu(!root.classList.contains('open'));
  document.addEventListener('click',e=>{
    if(root.classList.contains('open')&&!toggle.contains(e.target))menu(false);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&root.classList.contains('open')){menu(false);toggle.focus()}
  });
  header.addEventListener('focusout',e=>{
    if(e.relatedTarget&&!header.contains(e.relatedTarget))menu(false);
  });
  matchMedia('(max-width: 920px)').addEventListener('change',()=>menu(false));

  const pics=many('.scene'),thumbs=many('[data-slide]');
  let index=0,initialTouch;
  function show(i){
    index=(i+pics.length)%pics.length;
    pics.forEach((pic,n)=>{
      pic.classList.toggle('visible',n===index);
      pic.setAttribute('aria-hidden',String(n!==index));
      thumbs[n].setAttribute('aria-pressed',String(n===index));
    });
  }
  thumbs.forEach((b,i)=>b.onclick=()=>show(i));
  one('.gallery').onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    show(index+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1));
    thumbs[index].focus({preventScroll:true});
  };
  const area=one('.hero');
  area.addEventListener('touchstart',e=>{
    initialTouch=e.touches.length===1&&!e.target.closest('a,button')?e.touches[0]:null;
  },{passive:true});
  area.addEventListener('touchend',e=>{
    if(!initialTouch)return;
    const dx=e.changedTouches[0].clientX-initialTouch.clientX;
    const dy=e.changedTouches[0].clientY-initialTouch.clientY;
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.6)show(index+(dx<0?1:-1));
    initialTouch=null;
  },{passive:true});

  const modal=one('#booking');
  if(!modal.showModal)return;
  const plans={club:{title:'Закрытый канал',cost:one('.clubcost strong').textContent,time:'месяц'}};
  many('[data-plan]').forEach(link=>{
    const card=link.closest('.tariff');
    plans[link.dataset.plan]={
      title:card.querySelector('h3').textContent,
      cost:card.querySelector('.price b').textContent,
      time:card.querySelector('.price span').textContent.replace('/ ','')
    };
  });

  // Only the chosen type of support determines the price. The remaining
  // answers are included in the draft so Yulia has context for her reply.
  const questions=[
    {title:'Где хочешь заниматься?',answers:[
      ['Дома','Планирую заниматься дома.'],['В зале','Планирую заниматься в зале.'],
      ['Буду совмещать','Хочу чередовать дом и зал.']]},
    {title:'Что для тебя главное?',answers:[
      ['Укрепить ягодицы','Хочу сделать акцент на ягодицах.'],
      ['Научиться технике','Хочу разобраться с техникой.'],
      ['Стать сильнее','Моя цель — стать сильнее.'],
      ['Вернуться после перерыва','Хочу вернуться к занятиям после паузы.'],
      ['Тренироваться регулярно','Хочу выстроить регулярный график.']]},
    {title:'Как удобнее работать?',answers:[
      ['Готовые тренировки в Telegram','club'],
      ['Вместе по видеосвязи','live'],
      ['Самостоятельно по плану','plan'],
      ['По плану с проверкой моих видео','coach']]}
  ];
  const result=one('.result'),caption=one('#caption'),title=one('#question'),options=one('.options'),
        back=one('.back'),message=one('#message'),status=one('.helper'),copy=one('.copy'),
        handoff=one('.handoff'),bot=one('.handoff a'),direct=one('.direct');
  const instructions='Скопируй текст и отправь его Юле в Instagram.';
  let answers=[],fixed='',step=0;
  function sizeDraft(){
    if(!direct.open||result.hidden)return;
    message.style.height='auto';
    message.style.height=Math.min(message.scrollHeight+3,228)+'px';
  }
  direct.ontoggle=sizeDraft;
  function focusTitle(){
    title.focus({preventScroll:true});modal.scrollTop=0;
  }
  function render(){
    const total=fixed==='club'?0:fixed?2:3;
    const done=step===total;
    options.replaceChildren();options.hidden=done;result.hidden=!done;
    back.hidden=step===0;
    if(done){
      const id=fixed||questions[2].answers[answers[2]][1];
      const plan=plans[id];
      handoff.hidden=fixed==='club';
      direct.open=handoff.hidden;
      // Pass just the format, venue and goal codes. Never append the editable draft.
      const start=step ? [id,answers[0],answers[1]].join('_') : id;
      bot.href='https://t.me/YuliaPeachBot?start='+start;
      caption.textContent=fixed==='club'?'Заявка в Instagram':fixed?'Заявка на тренировку':'Твой формат';
      title.textContent=plan.title;
      one('.amount').textContent=plan.cost+' / '+plan.time;
      one('.advice').textContent={
        club:'Готовые тренировки с акцентом на ягодицы. После оплаты Юля пришлёт ссылку для входа в Telegram.',
        live:'На видеозвонке можно сразу попробовать упражнения и получить подсказки.',
        plan:'Ты получишь график и упражнения, а время для занятий выберешь самостоятельно.',
        coach:'Я разберу видео твоих подходов и буду менять программу по ходу занятий.'
      }[id];
      const request={live:'записаться на онлайн-занятие',plan:'заказать личный план',coach:'начать тренировки с ведением'}[id];
      const details=questions.slice(0,Math.min(step,2)).map((q,i)=>q.answers[answers[i]][1]).join(' ');
      message.value=id==='club'
        ? 'Юля, привет! Хочу в закрытый Telegram-канал с тренировками на месяц за '+plan.cost+'. '+(details?details+' ':'')+'Как оплатить и получить доступ?'
        : 'Юля, привет! Хочу '+request+' ('+plan.time+', '+plan.cost+'). '+details+' Когда можно начать и как оплатить?';
      sizeDraft();
      status.textContent=instructions;
      enableCopy();
    }else{
      const q=questions[step];
      caption.textContent=(fixed?plans[fixed].title:'Подбор формата')+' · '+(step+1)+' из '+total;
      title.textContent=q.title;
      q.answers.forEach(([label],i)=>{
        const button=document.createElement('button');
        button.type='button';button.textContent=label;
        if(answers[step]===i)button.classList.add('selected');
        button.onclick=()=>{answers[step++]=i;render()};
        options.append(button);
      });
    }
    focusTitle();
  }
  many('[data-plan],[data-quiz],[data-club]').forEach(link=>{
    link.setAttribute('aria-haspopup','dialog');
    link.onclick=e=>{
      if(e.metaKey||e.altKey||e.ctrlKey||e.shiftKey)return;
      e.preventDefault();
      fixed=link.hasAttribute('data-club')?'club':link.dataset.plan||'';answers=[];step=0;
      modal.showModal();render();
    };
  });
  back.onclick=()=>{if(step>0){step--;render()}};
  one('.close').onclick=()=>modal.close();
  modal.onclick=e=>{
    if(e.target!==modal)return;
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
  };
  modal.onclose=()=>{if(!modal.open){message.value='';answers=[];bot.removeAttribute('href')}};
  function enableCopy(){
    copy.disabled=!message.value.trim();
    copy.lastChild.textContent='Скопировать текст';
  }
  message.oninput=()=>{enableCopy();status.textContent=instructions};
  copy.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(message.value);
      copy.lastChild.textContent='Скопировано';
      status.textContent='Открой чат и вставь текст в сообщение Юле.';
    }catch{
      message.focus();message.select();
      status.textContent='Текст выделен. Скопируй его вручную и вставь в чат с Юлей.';
    }
  };
})();
