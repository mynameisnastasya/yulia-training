import {readFileSync} from 'node:fs';
const token=process.env.YULIA_BOT_KEY?.trim();
if(!token)throw new Error('Set YULIA_BOT_KEY in the process environment.');
const api=async (method,body={})=>{
  const form=body instanceof FormData;
  try{
    const resp=await fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',headers:form?{}:{'content-type':'application/json'},body: form?body:JSON.stringify(body),signal:AbortSignal.timeout(18000)});
    const data=await resp.json();
    if(data.ok)return data.result;
    console.log(method,data.error_code, data.parameters?.retry_after || '');
  }catch{console.log(method,'network')}
  process.exit(1);
}
const me=await api('getMe');
if(me.username!=='YuliaPeachBot')throw Error('Wrong bot');
const {username,id}=me;
const mode=process.argv[2];
if(mode==='profile'){
 const description='У тебя тоже в сохранёнках куча упражнений на ягодицы, а в зале один вопрос «блин, что сегодня делать?» 😅\n\nДавай разберёмся. Здесь можно посмотреть мою неделю в зале, подобрать тренировки и узнать, как попасть в закрытый канал. Жми «Начать» 🍑';
 const short_description='Тренировки с Юлей 🍑 Закрытый канал, личный план и разборы техники. Начни с бесплатного примера моей недели.';
 const commands=[
  ['start','В начало 🍑'],['access','Мой доступ к каналу'],['club','Закрытый канал · 990 ₽'],['quiz','Подобрать формат'],['free','Посмотреть тренировки Юли'],['prices','Все форматы и цены'],['help','Вопросы и связь с Юлей']
 ].map(([command,description])=>({command,description}));
 await api('setMyDescription',{description});
 await api('setMyShortDescription',{short_description});
 await api('setMyCommands',{commands});
 const f=new FormData();
 f.set('photo',JSON.stringify({type:'static',photo:'attach://avatar'}));
 f.set('avatar',new Blob([readFileSync(new URL('cards/avatar.jpg',import.meta.url))],{type:'image/jpeg'}),'avatar.jpg');
 await api('setMyProfilePhoto',f);
}
if(mode==='webhook'){
 const secret_token=process.env.YULIA_WEBHOOK_SECRET?.trim();
 if(!secret_token)throw new Error('Set YULIA_WEBHOOK_SECRET in the process environment.');
 await api('setWebhook',{url:'https://yulia-training.marsel01042002.chatgpt.site/telegram',secret_token,max_connections:10,allowed_updates:['message','callback_query','chat_join_request']});
}
const w=await api('getWebhookInfo');
console.log({username,webhookConfigured:!!w.url,pending:w.pending_update_count,problem:!!w.last_error_message,lastError:w.last_error_date});
if(mode==='profile'||mode==='check'){
 const [a,b,c,d]=await Promise.all([api('getMyCommands'),api('getMyDescription'),api('getMyShortDescription'),api('getUserProfilePhotos',{user_id:id,limit:1})]);
 console.log({commands:a.map(t=>t.command),description:b.description.length,bio:c.short_description.length,photos:d.total_count});
}
