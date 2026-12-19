// Each callback contains only the screen, offer and numeric choices.
// Returning visitors can continue even if their next request reaches a new worker.
const inbox='https://ig.me/m/pshlnht', profile='https://www.instagram.com/pshlnht/';
const channel='https://t.me/pshlnht/', website='https://yulia-training.marsel01042002.chatgpt.site/';
const go=(text,callback_data,style)=>({text,callback_data,...(style?{style}:{})});
const link=(text,url,style)=>({text,url,...(style?{style}:{})});
const main=()=>go('В начало','home');
const back=(route)=>[go('‹ Назад',route),main()];
const view=(image,caption,...inline_keyboard)=>({image,caption,reply_markup:{inline_keyboard}});
const places=['Дома','В зале','Дома и в зале'];
const where=['Буду заниматься дома.','Буду заниматься в зале.','Хочу чередовать дом и зал.'];
const goals=['Сделать акцент на ягодицах','Разобраться с техникой','Стать сильнее','Вернуться после перерыва','Тренить регулярно'];
const why=['Хочу сделать акцент на ягодицах.','Хочу разобраться с техникой.','Хочу стать сильнее.','Возвращаюсь после перерыва.','Хочу тренироваться регулярно.'];
const formats={
 club:{
  title:'Закрытый канал',price:'990 ₽',term:'месяц',choose:'Хочу готовые тренировки',buy:'Хочу в канал 🍑',
  intro:'Знаешь, когда в сохранёнках 48 упражнений на ягодицы, а в зале стоишь и думаешь «блин, и чё делать-то?» 😅',
  body:'В закрытом тгк я уже собрала тренировки с акцентом на ягодицы. Открываешь, выбираешь и занимаешься, когда удобно.\n\nЭто для самостоятельных тренировок. Если хочешь, чтобы я смотрела твои подходы, выбирай ведение.',
  draft:'Хочу в закрытый канал на месяц за 990 ₽.',ask:'Как оплатить и получить доступ?'
 },
 live:{
  title:'Онлайн-занятие',price:'1 500 ₽',term:'60 минут',choose:'Хочу вместе по видеосвязи',buy:'Записаться на занятие',
  intro:'«Юль, я вообще правильно делаю румынку?» Вот давай как раз и посмотрим 😋',
  body:'На видеозвонке один на один попробуем упражнения. Я посмотрю, как ты двигаешься, подскажу, что поправить прямо во время подхода, и объясню, что повторить потом самой.',
  draft:'Хочу на онлайн-занятие на 60 минут за 1 500 ₽.',ask:'Когда есть свободное время и как оплатить?'
 },
 plan:{
  title:'Личный план',price:'2 900 ₽',term:'4 недели',choose:'Нужен план, дальше сама',buy:'Хочу свой план',
  intro:'Сколько раз в неделю ты реально успеваешь тренить? Вот от этого и оттолкнёмся. Мою идеальную неделю я тоже пока не видела ахах',
  body:'Соберу план на четыре недели под твой график, цель и инвентарь. Распишу, в какой день что делать, сколько подходов и повторений. Добавлю пояснения по технике. Дальше занимаешься сама.',
  draft:'Хочу личный план на 4 недели за 2 900 ₽.',ask:'Когда можем начать и как оплатить?'
 },
 coach:{
  title:'Тренировки с ведением',price:'6 500 ₽',term:'4 недели',choose:'Хочу, чтобы ты смотрела видео',buy:'Хочу с ведением',
  intro:'Тот самый формат, где можно скинуть мне видео с подписью «Юль, ну как?» 😅',
  body:'Составлю тебе план на четыре недели. Ты снимаешь подходы и присылаешь мне, я разбираю технику. Раз в неделю смотрим, что уже легко, где пока сложно и что пора поменять. Между тренировками можно писать мне в чат.',
  draft:'Хочу тренировки с ведением на 4 недели за 6 500 ₽.',ask:'Когда можем начать и как оплатить?'
 }
};
const keys=Object.keys(formats);
const mark=(p)=>'<b>'+p.title+' · '+p.price+' / '+p.term+'</b>';
const choose=()=>go('Помоги мне выбрать','quiz');
const free=()=>go('Глянуть тренировки бесплатно','free');
const menu=()=>go('Все форматы и цены','prices');
const att=(s)=>s?'_'+s:'';
const split=(s)=>s?s.split('_'):[];
function result(id,s,checkout){
 const p=formats[id],route=id+att(s);
 const [venue,goal]=split(s);
 const details=s?where[venue]+' '+why[goal]:'';
 if(checkout){
  const text=['Юль, привет!',p.draft,details,p.ask].filter(Boolean).join(' ');
  const next=id==='club'?'После оплаты я пришлю тебе приглашение в закрытый канал.':'В переписке договоримся о старте и оплате.';
  return view(id,mark(p)+'\n\nСобрала тебе сообщение 💌 Скопируй его и отправь мне в директ <a href="'+profile+'">@pshlnht</a>.\n\n<code>'+text+'</code>\n\n'+next,
   [{text:'1. Скопировать заявку',copy_text:{text},style:'primary'}],
   [link('2. Открыть директ Юли',inbox,'success')],
   [link('Если чат не открылся · профиль',profile)],back(route));
 }
 const tag=s?'<i>'+places[venue]+'  ·  '+goals[goal]+'</i>\n\n':'';
 const qualifier=(id==='club'&&s&&venue==='0')?'\n\nТренишь дома? Перед оплатой уточни у меня, что подойдёт с твоим инвентарём.':'';
 const cta=[go(p.buy+' · '+p.price,'order_'+route,'primary')];
 return view(id,mark(p)+'\n\n'+tag+p.intro+'\n\n'+p.body+qualifier,cta,
  id==='club'?[go('Пример недели и разборы','free_'+route)]:[go('Сравнить форматы','prices'+att(s))],
  s?[go('Изменить выбор','quiz_'+s),main()]:[id==='club'?menu():choose(),main()]);
}
export function screen(route){
 const product=/^(order_)?(club|live|plan|coach)(?:_([0-2]_[0-4]))?$/.exec(route);
 if(product)return result(product[2],product[3],!!product[1]);
 const select=/^quiz(?:_([0-2])(?:_([0-4]))?)?$/.exec(route);
 if(select){
  const [,venue,goal]=select;
  if(venue==null)return view('quiz','<b>1 из 3  /  Где будем тренить?</b>\n\nЕсли в понедельник зал, а в пятницу только коврик в комнате — так и выбирай, что совмещаешь 😋',
   [go('Дома','quiz_0'),go('В зале','quiz_1')],[go('Буду совмещать','quiz_2')],[main()]);
  if(goal==null)return view('quiz','<b>2 из 3  /  Что хочется в первую очередь?</b>\n\nМожно, конечно, всё и сразу. Я такая же ахах. Но с чего начнём?',
   ...goals.map((g,i)=>[go(g,'quiz_'+venue+'_'+i)]),back('quiz'));
  const s=venue+'_'+goal;
  const first=['club','live','plan','live','coach'][goal];
  const ordered=[first,...keys.filter(k=>k!==first)];
  return view('quiz','<b>3 из 3  /  Как тебе удобнее?</b>\n\n'+places[venue]+' · '+goals[goal]+'.\n\n'+[
   'Если хочется открыть тренировку и сразу начать, глянь закрытый тгк 🍑',
   'Чтобы сразу понять, что поправить в движении, я бы начала с видеозвонка.',
   'Можно идти по своему плану и записывать, как меняется нагрузка.',
   'На созвоне вместе разберём, с чего комфортно вернуться.',
   'Если легче заниматься, когда со мной можно свериться каждую неделю, присмотрись к ведению.'
  ][goal],...ordered.map(id=>[go(formats[id].choose,id+'_'+s)]),back('quiz_'+venue));
 }
 const prices=/^prices(?:_([0-2]_[0-4]))?$/.exec(route);
 if(prices){
  const s=prices[1];
  return view('prices','<b>Как часто будем видеться? 😋</b>\n\nВ закрытом тгк ты тренишь сама. Если хочешь разок позаниматься вместе, давай на созвон.\n\nЗа личным расписанием на месяц — в план. За планом и регулярным разбором твоих видео — в ведение.',
    ...keys.map(id=>[go((id==='coach'?'С ведением':formats[id].title)+' · '+formats[id].price,id+att(s))]),[choose(),main()]);
 }
 const sample=/^free(?:_(club(?:_[0-2]_[0-4])?))?$/.exec(route);
 if(sample){
  const club=sample[1]||'club';
  return view('free','<b>Лови мою неделю в зале 🎀</b>\n\nВо вторник у меня болгарские, в четверг любимый мостик, а в субботу румынка. Остальные упражнения и разборы оставила в открытом канале.\n\nИ да, у меня тоже бывают дни, когда я уже молодец, потому что дошла до зала 😋',
  [link('Вся неделя · вт / чт / сб',channel+'22')],[link('Болгарские выпады',channel+'4')],[link('Ягодичный мостик',channel+'5'),link('Румынка',channel+'10')],
  [go('Хочу в закрытый тгк · 990 ₽',club,'primary')],[choose(),main()]);
 }
 if(route==='help'||route==='unknown')return view('home',
  (route==='unknown'?'Я бот Юли 🍑 Могу помочь с выбором, а личные сообщения Юля читает в Instagram.':'<b>Как записаться?</b>\n\nВыбери формат, скопируй заявку и отправь её Юле в директ. Там вы согласуете цену, дату и оплату. Приглашение в закрытый канал пришлёт сама Юля.')+
  '\n\nЗдесь можно посмотреть примеры и выбрать тренировку. Реквизиты и личные данные в бот присылать не нужно.',
  [choose(),menu()],[link('Написать Юле',inbox),link('Сайт',website)],[free()],[main()]);
 return view('home','<b>Привет, я Юля 🎀</b>\n\nКак-то поставила залу 8 из 10. Минус два балла за то, что там не было тренажёра для ягодичного мостика 🥺\n\nДумаю, с акцентом моих тренировок всё понятно ахах\n\nТы уже знаешь, как хочешь заниматься, или вместе прикинем?',
 [go('Хочу в закрытый тгк · 990 ₽','club','primary')],[choose()],[free()],[menu(),go('Как записаться?','help')]);
}
export function messageRoute(text=''){
 const s=text.toLowerCase().trim().slice(0,100);
 const cmd=/^\/([a-z]+)(?:@yuliapeachbot)?(?:\s+([a-z0-9_]+))?$/i.exec(s);
 if(cmd){
  const [,name,arg]=cmd;
  if(name==='start'){
    if(/^(club|live|plan|coach)_[0-2]_[0-4]$/.test(arg))return 'order_'+arg;
    return /^(?:club|live|plan|coach|prices|free|help|quiz)$/.test(arg)?arg:'home';
  }
  return /^(club|live|plan|coach|prices|free|help|quiz)$/.test(name)?name:'home';
 }
 if(/бесплат|пример|румын|болгар|мостик/.test(s))return 'free';
 if(/канал|закрыт|тгк|990/.test(s))return 'club';
 if(/цен|стоит|сколько|прайс|тариф/.test(s))return 'prices';
 if(/связа|написа|вопрос|оплат|запис/.test(s))return 'help';
 if(/видео|ведени|провер/.test(s))return 'coach';
 if(/созвон|заняти|онлайн/.test(s))return 'live';
 if(/план|программ/.test(s))return 'plan';
 if(/хочу|подоб|подбер|выб[ио]|ягодиц|нач[аи]/.test(s))return 'quiz';
 if(/привет|здрав|меню|старт/.test(s))return 'home';
 return 'unknown';
}
