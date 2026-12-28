'use strict';
(() => {
  const $=s=>document.getElementById(s);
  const stage=$('stage'), options=$('options'), steps=$('steps'), panel=$('payment-form');
  const access='https://t.me/YuliaPeachBot?start=access';
  const profile='https://ig.me/m/pshlnht';
  const returning=new URLSearchParams(location.search).get('return')==='1';
  if(returning)history.replaceState(null,'',location.pathname);
  const readable=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',year:'numeric',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
  const date=t=>readable.format(new Date(t))+' мск';
  const memory=(key,value)=>{
    try{
      if(value===null)sessionStorage.removeItem('yc-'+key);
      if(value!==undefined&&value!==null)sessionStorage.setItem('yc-'+key,JSON.stringify(value));
      return JSON.parse(sessionStorage.getItem('yc-'+key));
    }catch{return null;}
  };
  const channelProblem='Сейчас бот не может выдать приглашение. Новый платёж не создан. Проверь доступ в боте или напиши Юле.';
  const errors={
    rights:channelProblem,not_private:channelProblem,bad_channel:channelProblem,tg_error:channelProblem,tg_offline:channelProblem,
    slow_down:'Слишком много запросов. Подожди несколько минут и попробуй ещё раз.',
    disabled:'Сейчас оплата приостановлена. Если ты уже заплатила, проверь доступ в боте.',
    bad_email:'Проверь адрес почты для чека.',
    consent_required:'Подтверди условия доступа перед оплатой.',
    existing_member:'Ты уже в канале по личному приглашению. Прежде чем оплачивать, уточни у Юли, до какого числа действует твой доступ.',
    ask_trainer:'Сначала уточни у Юли статус своего аккаунта в канале. К оплате пока не переходим.',
    changed:'Срок доступа изменился в другой вкладке. Проверь новую дату перед оплатой.',
    pair_first:'Привязка истекла. Подтверди Telegram заново. Если деньги уже списались, проверь доступ в боте.',
    other_receipt:'У тебя уже есть незавершённый платёж. Вернись в первую вкладку или укажи почту, которую ты вводила в первый раз.',
    pending:'Проверяем предыдущую оплату. Не плати повторно.',
    review:'Платёж требует проверки. Пока не плати снова. Свяжись с Юлей.'
  };
  let pairing=memory('pair'), busy=false, view='', timer, latest, widget, widgetToken='', loader;
  let waitingReturn=returning||!!memory('pending');
  function elem(tag,content='',cls=''){
    const el=document.createElement(tag);
    if(content)el.textContent=content;
    if(cls)el.className=cls;
    return el;
  }
  function link(text,href,cls='link'){
    const a=elem('a',text,cls);
    a.href=href;
    if(href.startsWith('https://')){a.target='_blank';a.rel='noopener noreferrer';}
    return a;
  }
  function action(text,fn,cls='link'){
    const b=elem('button',text,cls);b.type='button';b.onclick=()=>{if(!busy)fn();};return b;
  }
  function warn(text=''){$('error').textContent=text;$('error').hidden=!text;}
  function mainLink(text,href){stage.append(link(text,href,'btn black'));}
  function extra(text,fn){options.append(action(text,fn));}
  function message(text){stage.append(elem('p',text));}
  function dropWidget(){
    widgetToken='';
    try{widget?.destroy();}catch{}
    widget=null;panel.replaceChildren();panel.hidden=true;
  }
  function clearPair(){pairing=null;memory('pair',null);}
  function finished(){waitingReturn=false;memory('pending',null);}
  function render(state,title,step=0){
    if(view===state)return false;
    const editing=stage.contains(document.activeElement)||options.contains(document.activeElement);
    view=state;dropWidget();warn();
    stage.replaceChildren();options.replaceChildren();$('documents').replaceChildren();
    steps.hidden=!step;
    [...steps.children].forEach((item,i)=>{
      item.classList.toggle('done',i+1<step);
      if(i+1===step)item.setAttribute('aria-current','step');else item.removeAttribute('aria-current');
    });
    $('state-title').textContent=title;
    if(editing)$('state-title').focus({preventScroll:true});
    return true;
  }
  function schedule(ms){
    clearTimeout(timer);
    timer=setTimeout(()=>{if(!document.hidden)refresh();},ms);
  }
  async function api(action,data={}){
    const r=await fetch('/api/club/'+action,{method:'POST',headers:{'Content-Type':'application/json'},
      credentials:'same-origin',cache:'no-store',redirect:'error',body:JSON.stringify(data),signal:AbortSignal.timeout(24000)});
    const result=await r.json();
    if(!r.ok)throw Object.assign(new Error('checkout'),{key:result.error});
    if(result.price&&result.price!==990)throw new Error('Price changed');
    return result;
  }
  function unavailable(){
    if(!render('off','Запись через Юлю'))return;
    message('Пока я подключаю оплату на сайте, напиши мне в директ. Расскажу, как попасть в закрытый канал и с какой тренировки начать.');
    mainLink('Написать Юле',profile);
    options.append(link('Посмотреть тренировки','../#club'));
  }
  function recovery(){
    if(!render('recover','Уже оплатила?',3))return;
    message('Проверь сообщения от @YuliaPeachBot. Бот выдаст доступ после подтверждения ЮКассы, даже если ты закрыла сайт. Повторно платить не нужно.');
    mainLink('Проверить доступ в боте',access);
    extra('Начать заново с Telegram',()=>{finished();refresh('reset');});
  }
  function pairingView(){
    if(!render('pair'+pairing.code,'Подтверди свой Telegram',1))return;
    message('Открой бота, нажми «Старт» и сравни код. Если он совпадает, подтверди аккаунт и вернись в эту вкладку.');
    const key=elem('p','Код для сверки  ');
    key.append(elem('span',pairing.code,'code'));stage.append(key);
    mainLink('Открыть @YuliaPeachBot',pairing.link);
    stage.append(elem('small','Ссылка действует 15 минут. Бот пришлёт приглашение именно на этот аккаунт.'));
    extra('Уже подтвердила',()=>refresh('status',{},true));
    extra('Получить новую ссылку',()=>refresh('link'));
  }
  function documents(d){
    for(const [url,text] of [[d.offer,'Оферта'],[d.privacy,'Обработка данных']]){
      if(url&&/^https:\/\//.test(url))$('documents').append(link(text,url));
    }
  }
  function payForm(d){
    if(!render('form'+d.label+d.until+d.receipt+(d.state||''),d.active?'Продлить на месяц':'Доступ на месяц',2))return;
    const who=elem('div','','identity');
    who.append(elem('b',d.label),action('Другой аккаунт',()=>refresh('reset')));stage.append(who);
    message(d.active?'Сейчас доступ до '+date(d.until)+'. После продления — до '+date(d.next)+'.':
      'Месяц начнётся с момента оплаты. В боте придёт личная ссылка. Нажми «Вступить», и бот одобрит заявку с этого аккаунта.');
    if(d.state==='creating')message('Запрос в ЮКассу уже отправлен. Можно безопасно продолжить тот же платёж.');
    const form=elem('form');stage.append(form);
    const mail=elem('input');
    if(d.receipt){
      const label=elem('label','Почта для чека');label.htmlFor='mail';
      Object.assign(mail,{id:'mail',type:'email',required:true,maxLength:254,autocomplete:'email',placeholder:'name@example.ru'});
      form.append(label,mail);
    }
    const label=elem('label','','agree'), ok=elem('input');
    Object.assign(ok,{type:'checkbox',required:true});
    const copy=elem('span','Согласна на оплату 990 ₽ за один месяц без автосписаний');
    if(d.offer)copy.append(' и принимаю ',link('оферту',d.offer));
    copy.append('.');label.append(ok,copy);
    const submit=elem('button',d.state==='creating'?'Продолжить платёж':'Перейти к оплате · 990 ₽','btn black');
    submit.type='submit';
    form.append(label,submit);
    form.onsubmit=async ev=>{
      ev.preventDefault();
      if(busy)return;
      const req={consent:ok.checked,expectedUntil:d.until};
      if(d.receipt)req.email=mail.value.trim();
      const text=submit.textContent;
      submit.disabled=true;submit.textContent='Проверяем заказ…';
      try{await refresh('pay',req);}
      finally{submit.disabled=false;submit.textContent=text;}
    };
    documents(d);
    if(d.active)options.append(link('Открыть свой доступ в боте',access));
  }
  function loadSDK(){
    if(window.YooMoneyCheckoutWidget)return Promise.resolve();
    if(!loader)loader=new Promise((resolve,reject)=>{
      const script=elem('script');
      script.src='https://yookassa.ru/checkout-widget/v1/checkout-widget.js';
      const expire=setTimeout(()=>{script.remove();reject(new Error('timeout'));},15000);
      script.onload=()=>{clearTimeout(expire);resolve();};
      script.onerror=()=>{clearTimeout(expire);reject(new Error('load'));};
      document.head.append(script);
    }).catch(e=>{loader=null;throw e;});
    return loader;
  }
  async function mount(token){
    dropWidget();widgetToken=token;
    function offline(){
      if(token!==widgetToken)return;
      dropWidget();
      $('waiting').hidden=true;
      warn('Форма ЮКассы не открылась. Проверь статус. Если банк уже списал деньги, дождись сообщения в боте, повторять оплату не нужно.');
      extra('Загрузить форму ещё раз',()=>{options.lastElementChild.remove();warn();mount(token);});
    }
    try{
      await loadSDK();
      if(token!==widgetToken)return;
      panel.hidden=false;
      widget=new window.YooMoneyCheckoutWidget({
        confirmation_token:token,
        return_url:location.origin+'/peach/checkout/?return=1',
        customization:{colors:{control_primary:'#7334ED',control_primary_content:'#FFFFFF',background:'#16151E',text:'#FAF9FF'}},
        error_callback:offline
      });
      await widget.render('payment-form');
      if(widgetToken===token)$('waiting').hidden=true;
    }catch{offline();}
  }
  function pending(d){
    waitingReturn=true;memory('pending',true);
    if(render('processing'+(d.widget||''),d.widget?'Оплата через ЮКассу':'Проверяем платёж',2)){
      message(d.label+' · 990 ₽ за календарный месяц');
      const hint=elem('small',d.widget?'Загружаем защищённую форму…':'Подтверждения пока нет. Если деньги уже списаны, дождись сообщения бота. Платить ещё раз не нужно.');
      hint.id='waiting';stage.append(hint);
      if(d.widget)mount(d.widget);
      extra('Проверить оплату',()=>refresh('check',{},true));
      options.append(link('Посмотреть доступ в боте',access));
    }
    schedule(7500);
  }
  function final(d){
    finished();
    if(d.state==='paid'){
      const title=d.active?'Оплата прошла':'Платёж подтверждён';
      if(!d.delivered&&d.active)schedule(9000);
      if(!render('paid'+d.delivered+d.until+d.active,title,3))return;
      if(d.active){
        message(d.label+' · Доступ до '+date(d.until)+'.');
        message(d.delivered?'Открой чат с ботом. Если ты ещё не в канале, нажми на приглашение и отправь заявку. Бот одобрит её автоматически.':'Приглашение готовится. Если его нет, открой бота и отправь /access. Проверь, что бот не заблокирован.');
      }else message('Срок доступа закончился. Проверь статус в боте.');
      mainLink('Открыть бота Юли',access);
      if(d.available)extra('Продлить ещё на месяц',()=>refresh('renew'));
      return;
    }
    const refund=d.state==='refunded',canceled=d.state==='canceled';
    if(!render(d.state,refund?'Оплату вернули':canceled?'Оплата отменена':'Платёж не создан',2))return;
    message(refund?'ЮКасса подтвердила полный возврат. Срок за этот платёж больше не учитывается.':
      canceled?'ЮКасса отменила этот платёж. Можно вернуться к оформлению.':'Проверь данные и попробуй снова. Если ошибка повторится, напиши Юле.');
    if(d.active)message('Текущий доступ сохраняется до '+date(d.until)+'.');
    if(d.available)stage.append(action('К оформлению',()=>refresh('renew'),'btn black'));
    options.append(link('Проверить доступ',access));
  }
  async function paint(d,manual){
    latest=d;
    if(!d.paired){
      if(waitingReturn)return recovery();
      if(!d.available)return unavailable();
      if(!d.link&&(!pairing||!/^https:\/\/t\.me\/YuliaPeachBot\?start=link_[a-f0-9]{32}$/.test(pairing.link)||pairing.linkUntil!==d.linkUntil)){
        if(pairing&&view.startsWith('pair')&&!d.linkUntil){
          clearPair();render('expired','Привязка не найдена',1);
          message('Срок ссылки истёк или в браузере отключены cookie. Открой сайт в обычном браузере и запроси новую ссылку.');
          stage.append(action('Получить ссылку',()=>refresh('link'),'btn black'));
          return;
        }
        d=await api('link');
        if(d.paired)return paint(d,manual);
        if(!d.available)return unavailable();
      }
      if(d.link&&/^https:\/\/t\.me\/YuliaPeachBot\?start=link_[a-f0-9]{32}$/.test(d.link)){
        pairing=d;memory('pair',d);
      }
      if(!pairing)throw new Error('No pairing');
      pairingView();
      if(manual)warn('Подтверждение пока не пришло. В чате с ботом нажми кнопку с этим кодом.');
      schedule(2600);
      return;
    }
    clearPair();
    if(d.state==='pending'){
      pending(d);
      if(manual)warn('ЮКасса пока не подтвердила оплату. Проверим ещё раз автоматически.');
      return;
    }
    if(d.state==='review'){
      if(render('review','Платёж на проверке',2)){
        message(errors.review);mainLink('Написать Юле',profile);
        extra('Проверить статус',()=>refresh());
      }
      return;
    }
    if(['paid','refunded','canceled','failed'].includes(d.state))return final(d);
    if(!d.available)return unavailable();
    if(waitingReturn&&!d.state)return recovery();
    payForm(d);
  }
  async function refresh(action='status',data={},manual=false){
    if(busy)return;
    busy=true;clearTimeout(timer);
    try{
      if(action!=='status'||manual)warn();
      if(action==='status'&&(latest?.state==='pending'||(!latest&&returning)))action='check';
      let d=await api(action,data);
      if(action==='reset'){clearPair();finished();if(d.available)d=await api('link');}
      await paint(d,manual);
    }catch(e){
      const tip=errors[e.key];
      if(e.key==='changed'||e.key==='pair_first'){
        if(e.key==='pair_first'&&waitingReturn){recovery();return;}
        try{await paint(await api('status'));warn(tip);return;}catch{}
      }
      if(!view){
        render('offline','Проверим ещё раз');
        message('Не получилось связаться с сервером. Если уже оплатила, открой бота и проверь приглашение.');
        stage.append(action('Обновить страницу',()=>location.reload(),'btn black'));
        return;
      }
      if(action==='pay'&&!tip){
        warn('Не удалось получить ответ ЮКассы. При повторе продолжим тот же заказ. Если деньги уже списаны, проверь доступ в боте.');
        extra('Проверить статус',()=>refresh('check'));
      }else warn(tip||'Похоже, связь прервалась. Попробуй обновить статус через несколько секунд.');
      if(view.startsWith('pair')||latest?.state==='pending')schedule(9000);
    }finally{busy=false;}
  }
  function returned(){
    if(!document.hidden&&!busy&&(view.startsWith('pair')||['pending','paid','creating'].includes(latest?.state)))refresh();
  }
  document.addEventListener('visibilitychange',returned);
  window.addEventListener('pageshow',e=>{if(e.persisted)returned();});
  window.addEventListener('pagehide',()=>clearTimeout(timer));
  refresh();
})();
