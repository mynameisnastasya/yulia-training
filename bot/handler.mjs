// Only public Telegram file IDs are cached in memory. Club state is stored separately.
const fileIds=new Map();
async function telegram(key,method,params){
 const form=params instanceof FormData;
 try{
  const r=await fetch('https://api.telegram.org/bot'+key+'/'+method,{
    method:'POST',redirect:'error',
    headers:form?{}:{'content-type':'application/json'},
    body:form?params:JSON.stringify(params),signal:AbortSignal.timeout(9000)
  });
  const obj=await r.json();
  if(obj.ok)return obj.result;
  if(obj.error_code===400&&obj.description?.includes('message is not modified'))return true;
  throw Object.assign(new Error(method),{status:obj.error_code||r.status});
 }catch(err){throw Object.assign(new Error(method),{status:err.status||503})}
}
function outgoing(card,chat,edit,handle){
 const common={chat_id:chat,reply_markup:card.reply_markup};
 const spec={type:'photo',media:handle,caption:card.caption,parse_mode:'HTML'};
 return edit?{...common,message_id:edit,media:spec}:{...common,photo:handle,caption:card.caption,parse_mode:'HTML'};
}
async function deliver(key,card,chat,edit){
 const method=edit?'editMessageMedia':'sendPhoto';
 const cached=fileIds.get(card.image);
 let payload=outgoing(card,chat,edit,cached||'attach://cover');
 if(!cached){
  const form=new FormData();
  for(const [k,v] of Object.entries(payload))form.set(k,typeof v==='object'?JSON.stringify(v):String(v));
  form.set('cover',new Blob([cardBytes(card.image)],{type:'image/jpeg'}),card.image+'.jpg');
  payload=form;
 }
 try{
  const reply=await telegram(key,method,payload);
  const id=reply?.photo?.at(-1)?.file_id;
  if(id)fileIds.set(card.image,id);
 }catch(e){
  if(e.status===400&&cached){
   fileIds.delete(card.image);
   return deliver(key,card,chat,edit);
  }
  if(e.status===400&&edit)return deliver(key,card,chat,0);
  throw e;
 }
}
export async function handleWebhook(request,env,ctx,club=null){
 const token=env.YULIA_BOT_KEY,secret=env.YULIA_WEBHOOK_SECRET;
 const given=request.headers.get('x-telegram-bot-api-secret-token')||'';
 if(!secret||!token)return new Response(null,{status:503});
 if(given.length!==secret.length)return new Response(null,{status:403});
 let mismatch=0;
 for(let i=0;i<given.length;i++)mismatch|=given.charCodeAt(i)^secret.charCodeAt(i);
 if(mismatch)return new Response(null,{status:403});
 const ok=()=>new Response('ok',{headers:{'cache-control':'no-store'}});
 let update;
 try{update=await request.json()}catch{return new Response(null,{status:400})}
 if(!Number.isSafeInteger(update?.update_id))return ok();
 if(club){
  try{if(await club.clubUpdate(env,update))return ok();}
  catch(error){
   if(error.remoteStatus===403)return ok();
   return new Response(null,{status:503});
  }
 }
 const cb=update.callback_query, msg=cb?cb.message:update.message;
 const actor=cb?cb.from:msg?.from;
 if(!actor||actor.is_bot||msg?.chat?.type!=='private'||actor.id!==msg.chat.id)return ok();
 if(cb){
  if(!msg.from?.is_bot||msg.from.id!==Number(token.split(':')[0]))return ok();
  const ack=telegram(token,'answerCallbackQuery',{callback_query_id:cb.id}).catch(()=>{});
  if(ctx?.waitUntil)ctx.waitUntil(ack);else await ack;
 }
 const route=cb?(typeof cb.data==='string'?cb.data:'home'):messageRoute(msg.text);
 const card=screen(route);
 if(club)club.adaptCard(env,route,card);
 const edit=cb&&msg.photo?.length?msg.message_id:0;
 try{await deliver(token,card,msg.chat.id,edit)}
 catch(e){
  if(e.status===403)return ok();
  if(e.status===429)return new Response(null,{status:503});
  // Telegram also supports returning a Bot API method in the HTTP response.
  // If an outbound API call fails, let Telegram fetch our public card directly.
  const url=website+'cards/'+card.image+'.jpg';
  if(e.status>=500)return Response.json({method:edit?'editMessageMedia':'sendPhoto',...outgoing(card,msg.chat.id,edit,url)});
  return Response.json({method:'sendMessage',chat_id:msg.chat.id,text:card.caption,parse_mode:'HTML',reply_markup:card.reply_markup});
 }
 return ok();
}
