import {config,ledger,bot,now,random,first,run,ensure,stamp,MIN,DAY} from './core.mjs';

export async function notify(e,tg,text,button) {
  const options={chat_id:tg,text,link_preview_options:{is_disabled:true}};
  if(button)options.reply_markup={inline_keyboard:[[button]]};
  return bot(e,'sendMessage',options);
}
export async function memberState(e,tg) {
  const status=(await bot(e,'getChatMember',{chat_id:config(e).chan,user_id:tg})).status;
  ensure(['member','administrator','creator','restricted','left','kicked'].includes(status),'unknown_member',503);
  return status;
}
export async function checkBeforePayment(e,tg) {
  const status=await memberState(e,tg);
  if(status==='left')return;
  if(status==='member'){
    const managed=await first(e,'SELECT managed FROM yc_members WHERE tg=? AND channel=?',tg,config(e).chan);
    if(managed?.managed)return;
    throw Object.assign(new Error('existing_member'),{code:'existing_member',status:409});
  }
  ensure(false,'ask_trainer',409);
}
async function revoke(e,record) {
  if(!record.invited || record.link_end<=now())return;
  try {
    await bot(e,'revokeChatInviteLink',{chat_id:record.channel,invite_link:record.invited});
  } catch(err) {
    // A link can already have expired or been revoked. Join requests are still
    // checked against the *current* individual invite and the paid ledger.
    if(err.remoteStatus!==400)throw err;
  }
}
function validLink(link) {
  return /^https:\/\/t\.me\/(?:\+|joinchat\/)[a-zA-Z0-9_-]{5,}$/.test(link||'');
}
function sameActor(link,token){
  return String(link?.creator?.id)===token.split(':')[0];
}
export async function deliver(e,tg,{force=false,join=null}={}) {
  const c=config(e), t=now(), key=random();
  ensure(c.tg,'tg_unavailable',503);
  const record=await first(e,`UPDATE yc_members SET lease=?, lease_until=?
    WHERE tg=? AND channel=? AND lease_until<=? RETURNING *`,key,t+2*MIN,tg,c.chan,t);
  if(!record)return {busy:true};
  const update=(fields,...values)=>run(e,`UPDATE yc_members SET ${fields}
    WHERE channel=? AND tg=? AND lease=?`,...values,c.chan,tg,key);
  let done=false,retry=MIN;
  try {
    const {end,last}=await ledger(e,tg);
    const nextExpiry=end>now()?end:0;
    if(join){
      if(!nextExpiry || record.tg!==join.from.id || record.invited!==join.invite_link?.invite_link || record.link_end<=now()){
        await decline(e,join);
        return {declined:true};
      }
      // Store ownership before approving so a lost API response never leaves an
      // untracked channel member. Repeated updates are safe.
      await update('managed=1,dirty=1');
      try{
        if(join.query_id)await answerRequest(e,join,'approve');
        else await bot(e,'approveChatJoinRequest',{chat_id:c.chan,user_id:tg});
      }catch(err){
        if((await memberState(e,tg))!=='member')throw err;
      }
      await revoke(e,record);
      await update('invited=NULL,link_end=0,until_ms=?',end);
      done=true;
      return {joined:true};
    }

    if(!nextExpiry) {
      await revoke(e,record);
      if(record.managed) {
        const status=await memberState(e,tg);
        // Only remove a member previously admitted through this paid flow.
        // Do not demote admins or undo moderation bans.
        if(status==='member'){
          const latest=await first(e,'SELECT revision FROM yc_members WHERE tg=? AND channel=?',tg,c.chan);
          if(latest?.revision!==record.revision || (await ledger(e,tg)).end>now())return {changed:true};
          // Telegram guarantees that unbanChatMember removes a current member
          // without leaving a permanent ban when only_if_banned is false.
          await bot(e,'unbanChatMember',{chat_id:c.chan,user_id:tg,only_if_banned:false});
        }
      }
      await update("managed=0,invited=NULL,link_end=0,until_ms=0,delivered=''");
      done=true;
      if(force||record.until_ms){
        const text=record.until_ms>now()
          ?'Оплату за доступ вернули. Если остались вопросы, напиши Юле.'
          :record.until_ms?'Месяц тренировок закончился. Автоматических списаний нет.':'Сейчас на этом аккаунте нет активного доступа. Если оплата уже прошла, проверь, тот ли Telegram ты подтвердила на сайте.';
        await notify(e,tg,text).catch(()=>{});
      }
      return {end:0};
    }
    const stampKey=last+'-'+end;
    if(!force && record.delivered===stampKey && record.until_ms===end){
      done=true;return {end};
    }
    await update('until_ms=?',end);
    const status=await memberState(e,tg);
    const prefix=record.until_ms && end>record.until_ms?'Продлила твой доступ':'Твои тренировки открыты';
    const until=' до '+stamp(end)+'.';
    let message=prefix+until;
    let button;
    if(status==='left'){
      let link=record.invited;
      if(!validLink(link)||record.link_end<now()+2*MIN||record.link_end>end) {
        await revoke(e,record);
        const maxTime=Math.floor(Math.min(end,now()+DAY)/1000);
        const data=await bot(e,'createChatInviteLink',{chat_id:c.chan,creates_join_request:true,
          expire_date:maxTime,name:'yc-'+random().slice(0,16)});
        ensure(validLink(data.invite_link)&&data.creates_join_request===true&&data.is_revoked!==true,'bad_invite',503);
        link=data.invite_link;
        await update('invited=?,link_end=?',link,maxTime*1000);
      }
      button={text:'Вступить в канал Юли',url:link};
      message+='\n\nНажми «Вступить» и отправь заявку в канал с этого аккаунта. Я одобрю её автоматически. Если ссылка устареет, напиши /access.';
    }else if(status==='kicked'||status==='restricted'){
      message+=' С входом нужна помощь Юли. Напиши ей в директ.';
      button={text:'Написать Юле',url:'https://ig.me/m/pshlnht'};
    }else{
      if(record.invited){
        await revoke(e,record);
        await update('invited=NULL,link_end=0');
      }
      message+=' Ты уже в канале. Тренировки на месте 💜';
    }
    await notify(e,tg,message,button);
    await update('delivered=?',stampKey);
    done=true;
    return {end};
  } catch(error) {
    // Do not contact a person every minute after they blocked the bot.
    // A new payment or an explicit /access overrides this retry time.
    if(error.remoteStatus===403){
      const remaining=(await ledger(e,tg)).end-now();
      retry=remaining>0?Math.min(6*60*MIN,Math.max(MIN,remaining)):MIN;
    }
    throw error;
  } finally {
    await update(`lease=NULL,lease_until=0,
      dirty=CASE WHEN revision=? AND ?=1 THEN 0 ELSE 1 END,
      retry_at=CASE WHEN revision=? AND ?=0 THEN ? ELSE 0 END`,
      record.revision,Number(done),record.revision,Number(done),now()+retry);
  }
}
async function answerRequest(e,q,result) {
  return bot(e,'answerChatJoinRequestQuery',{chat_join_request_query_id:q.query_id,result});
}
async function deferRequest(e,q){
  if(q.query_id)await answerRequest(e,q,'queue');
}
async function decline(e,q) {
  try {
    if(q.query_id)await answerRequest(e,q,'decline');
    else await bot(e,'declineChatJoinRequest',{chat_id:config(e).chan,user_id:q.from.id});
  }
  catch(err){if(err.remoteStatus!==400)throw err;}
}
export async function joinRequest(e,q){
  const c=config(e);
  if(!c.tg || String(q?.chat?.id)!==c.chan||q.chat.type!=='channel'||!Number.isSafeInteger(q?.from?.id))return;
  const link=q.invite_link;
  if(!validLink(link?.invite_link))return deferRequest(e,q);
  const row=await first(e,'SELECT tg FROM yc_members WHERE channel=? AND invited=?',c.chan,link.invite_link);
  // Other administrators' invitations are independent of this subscription.
  if(!row){
    if(sameActor(link,c.bot) && link.name?.startsWith('yc-'))return decline(e,q);
    return deferRequest(e,q);
  }
  if(q.from.is_bot || row.tg!==q.from.id){ await decline(e,q);return; }
  const result=await deliver(e,row.tg,{join:q});
  ensure(!result.busy,'busy',503);
}
