import {config,bot,now,digest,limit,first,run,ensure,HOST,HANDLE,MIN,HOUR} from './core.mjs';
import {joinRequest,deliver,notify} from './access.mjs';

export async function channelCheck(e,channel,actor=null) {
  const {bot:token}=config(e);
  const chat_id=String(channel);
  ensure(/^-100[1-9]\d{5,12}$/.test(chat_id),'bad_channel');
  if(actor){
    const who=await bot(e,'getChatMember',{chat_id,user_id:actor});
    ensure(['creator','administrator'].includes(who.status),'not_admin',403);
  }
  const chat=await bot(e,'getChat',{chat_id});
  ensure(chat.type==='channel'&&String(chat.id)===chat_id&&!chat.username&&!chat.active_usernames?.length,'not_private');
  const member=await bot(e,'getChatMember',{chat_id,user_id:Number(token.split(':')[0])});
  ensure(member.status==='administrator'&&member.can_invite_users===true&&member.can_restrict_members===true,'rights');
}
export async function verifyWebhook(e) {
  const {hook}=config(e);
  const me=await bot(e,'getMe');
  ensure(me.username?.toLowerCase()===HANDLE.toLowerCase(),'wrong_bot');
  const endpoint=HOST+'/telegram';
  const expected=['message','callback_query','chat_join_request'];
  const info=await bot(e,'getWebhookInfo');
  // Do not repoint a bot managed somewhere else, and never discard pending updates.
  ensure(info.url===endpoint,'wrong_webhook');
  if(info.allowed_updates?.length&&!expected.every(x=>info.allowed_updates.includes(x))) {
    const allowed_updates=Array.from(new Set([...info.allowed_updates,...expected]));
    await bot(e,'setWebhook',{url:endpoint,secret_token:hook,allowed_updates,
      max_connections:info.max_connections||10,drop_pending_updates:false});
    const current=await bot(e,'getWebhookInfo');
    ensure(current.url===endpoint && (!current.allowed_updates?.length||expected.every(x=>current.allowed_updates.includes(x))),'updates');
  }
}

async function pair(e,actor,token,isCallback) {
  const c=config(e);
  const tg=actor.id;
  const hash=await digest(token);
  const row=c.tg?await first(e,'SELECT * FROM yc_sessions WHERE pairing=? AND channel=?',hash,c.chan):null;
  if(!row||row.link_until<=now()||row.tg) {
    return notify(e,tg,'Ссылка уже использована или истекла. Открой страницу тренировок в том же браузере и проверь, получилось ли привязать аккаунт.');
  }
  if(!isCallback){
    return notify(e,tg,'На странице тренировок показан номер '+token.slice(-4).toUpperCase()+'. Если ты сама открыла сайт и номер совпадает, подтверди свой аккаунт. Никому не пересылай эту ссылку.',
      {text:'Подтвердить Telegram · '+token.slice(-4).toUpperCase(),callback_data:'pair_'+token});
  }
  const username=/^[a-zA-Z0-9_]{1,32}$/.test(actor.username||'')?'@'+actor.username:'Telegram · '+String(actor.id).slice(-4);
  const updated=await first(e,`UPDATE yc_sessions SET tg=?,label=?,pairing=NULL,expires=?
    WHERE pairing=? AND tg IS NULL AND link_until>? AND channel=? RETURNING id`,tg,username,now()+3*HOUR,hash,now(),c.chan);
  await notify(e,tg,updated?'Готово 💜 Вернись на сайт в тот же браузер. Привязка подтверждена, страница обновится сама. Здесь потом появится твоё приглашение.':
    'Эта привязка уже закрыта. Вернись на сайт и проверь, какой аккаунт указан.');
}

// Called only AFTER the bot's existing Telegram secret header was verified.
export async function clubUpdate(e,u) {
  if(u.chat_join_request){await joinRequest(e,u.chat_join_request);return true;}
  const c=config(e),cb=u.callback_query,msg=cb?cb.message:u.message;
  const actor=cb?cb.from:msg?.from;
  if(!actor||actor.is_bot||msg?.chat?.type!=='private'||actor.id!==msg.chat.id||!Number.isSafeInteger(actor.id))return false;
  if(cb&&(!msg.from?.is_bot||String(msg.from.id)!==c.bot.split(':')[0]))return false;
  const text=String(msg.text||'').trim();
  const token=cb?/^pair_([a-f0-9]{32})$/.exec(cb.data||''):/^\/start(?:@YuliaPeachBot)?\s+link_([a-f0-9]{32})$/.exec(text);
  const access=cb?cb.data==='access':/^\/(?:access|start\s+access)(?:@YuliaPeachBot)?$/i.test(text);
  const channel=msg.chat_shared?.request_id===701?msg.chat_shared.chat_id:/^\/channel\s+(-100[1-9]\d{5,12})$/i.exec(text)?.[1];
  const setup=!cb&&(/^\/channel(?:@YuliaPeachBot)?$/i.test(text)||channel);
  if(!token&&!access&&!setup)return false;
  if(cb)await bot(e,'answerCallbackQuery',{callback_query_id:cb.id}).catch(()=>{});
  if(e.DB){
    try{await limit(e,'tg:'+actor.id,12,MIN);}
    catch(err){if(err.status===429)return true;throw err;}
  }
  if(token)await pair(e,actor,token[1],Boolean(cb));
  else if(access){
    const exists=c.tg&&await first(e,'SELECT tg FROM yc_members WHERE channel=? AND tg=?',c.chan,actor.id);
    if(!exists)await notify(e,actor.id,'У этого аккаунта пока нет доступа, выданного через сайт. Проверь, какой Telegram ты выбрала. Если Юля добавила тебя вручную, вход остаётся прежним.',
      {text:'Задать вопрос Юле',url:'https://ig.me/m/pshlnht'});
    else{
      const out=await deliver(e,actor.id,{force:true});
      if(out.busy)await notify(e,actor.id,'Проверяю твой доступ. Если приглашение не пришло, через минуту напиши /access.');
    }
  }else if(!channel){
    await bot(e,'sendMessage',{chat_id:actor.id,text:'Для администратора канала. Выбери свой закрытый канал, где я уже администратор. Я покажу его номер и проверю права. Это не меняет настройки.',
      reply_markup:{one_time_keyboard:true,resize_keyboard:true,keyboard:[[{text:'Проверить мой канал',
        request_chat:{request_id:701,chat_is_channel:true,chat_has_username:false,bot_is_member:true}}]]}});
  }else{
    let result;
    try{await channelCheck(e,channel,actor.id);result='Закрытый канал проверен. Права есть. ID для подключения на сервере — '+channel+'.';}
    catch{result='Не смог проверить канал. Убедись, что канал закрытый, ты в нём администратор, а у бота есть права приглашать и блокировать участников.';}
    await bot(e,'sendMessage',{chat_id:actor.id,text:result,reply_markup:{remove_keyboard:true}});
  }
  return true;
}

// Keep purchase and bank details on the standalone website. Telegram is
// responsible for identity, access and support, never card collection.
export function adaptCard(e,route,card){
  for(const buttons of card.reply_markup.inline_keyboard){
    for(const button of buttons){
      if(button.url===HOST+'/')button.url=HOST+'/peach/#club';
    }
  }
  const access={text:'Мой доступ',callback_data:'access'};
  if(route==='home'||route==='help'||route==='unknown')card.reply_markup.inline_keyboard.push([access]);
  if(!config(e).enabled)return;
  if(route==='help'){
    card.caption='Если ты уже оформила доступ на сайте, нажми «Мой доступ». Ссылка личная и работает только для подтверждённого аккаунта. Если нужна помощь, напиши Юле в директ.';
  }
  if(/^order_club(?:_|$)/.test(route)){
    card.caption='Здесь можно получить приглашение в закрытый канал или проверить, сколько ещё действует доступ. Если ты уже подтвердила Telegram на сайте, выбери «Мой доступ».';
    card.reply_markup.inline_keyboard=[[access],[{text:'Нужна помощь',url:'https://ig.me/m/pshlnht'}],[{text:'В начало',callback_data:'home'}]];
  }
  if(/^club(?:_|$)/.test(route)){
    card.reply_markup.inline_keyboard[0]=[access];
  }
}
