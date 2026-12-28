import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { clubRoute } from '../src/api.mjs';
import { clubUpdate } from '../src/telegram.mjs';
import { service } from '../src/maintain.mjs';
import { HOST } from '../src/core.mjs';

// D1-compatible test adapter around real SQLite. All external APIs are simulated.
export function db() {
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../drizzle/0000_yulia_club.sql',import.meta.url),'utf8'));
  return {
    raw:db,
    prepare(q){
      const stmt=db.prepare(q);let args=[];
      return {bind(...a){args=a;return this;},first(){return stmt.get(...args)||null;},
        all(){return {results:stmt.all(...args)};},run(){return {meta:stmt.run(...args)};}};
    },
    batch(queries){
      db.exec('BEGIN IMMEDIATE');
      try{const result=queries.map(q=>q.run());db.exec('COMMIT');return result;}
      catch(err){db.exec('ROLLBACK');throw err;}
    }
  };
}
export const group='-1001234567890';
export const actor={is_bot:false,id:1812222,username:'tester'};
export const telegramBot={id:901,is_bot:true,username:'YuliaPeachBot'};
export const min=60000;
export const postMessage=(text,a=actor)=>({update_id:4,message:{message_id:10,from:a,text,chat:{type:'private',id:a.id}}});
export const cb=(data,a=actor)=>({update_id:7,callback_query:{id:'u11',from:a,data,message:{message_id:11,from:telegramBot,chat:{type:'private',id:a.id}}}});
export function browser(e,wrapper) {
  let cookie='';
  return {
    get cookie(){return cookie;},
    async call(action,body={},status=200,headers={},method='POST'){
      const verify=action==='yookassa';
      const url=HOST+(verify?'/v1/yookassa/webhook':'/api/club/'+action);
      const req=new Request(url,{method,headers:{'Content-Type':'application/json',Origin:HOST,Cookie:cookie,...headers},
        body:method==='POST'?JSON.stringify(body):undefined});
      const response=wrapper?await wrapper.fetch(req,e,{}):await clubRoute(req,e,{});
      if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
      const text=await response.text();
      if(status)assert.equal(response.status,status,action+' '+text);
      return text==='ok'?text:JSON.parse(text);
    }
  };
}
export async function rig(opts={}) {
  const e={
    DB:db(), YULIA_BOT_KEY:'901:offline-test',YULIA_WEBHOOK_SECRET:'local-only',
    YULIA_MAINTENANCE_SECRET:'m'.repeat(40), YULIA_CLUB_ID:group,YULIA_SHOP_ID:'5728912',
    YULIA_YOOKASSA_KEY:'live_'+'local-test', YULIA_CHECKOUT:'live', YULIA_RECEIPT_MODE:'external',...opts
  };
  const original={fetch:globalThis.fetch,now:Date.now};
  let time=Date.parse('2027-01-31T19:00:00Z');
  Date.now=()=>time;
  const s={e,advance:ms=>{time+=ms;},calls:[],payments:{},members:{},fail:{},refs:{},initial:true,updates:['message','callback_query'],billCount:0,
    drop(){globalThis.fetch=original.fetch;Date.now=original.now;e.DB.raw.close();},
    one:q=>e.DB.raw.prepare(q).get(),all:q=>e.DB.raw.prepare(q).all(),
    allCalls:m=>s.calls.filter(x=>x.m===m),last:m=>s.allCalls(m).at(-1)?.data};
  globalThis.fetch=async(url,opts={})=>{
    const u=new URL(url), data=opts.body instanceof FormData?Object.fromEntries(opts.body):JSON.parse(opts.body||'{}');
    const m=u.pathname.split('/').at(-1);
    const error=status=>Response.json({ok:false,error_code:status},{status});
    const key=opts.headers?.['Idempotence-Key'];
    s.calls.push({m,data,key});
    if(s.fail[m])return error(s.fail[m]);
    if(u.origin==='https://api.yookassa.ru'){
      if(opts.headers.Authorization!=='Basic '+btoa(e.YULIA_SHOP_ID+':'+e.YULIA_YOOKASSA_KEY))return error(401);
      if(m==='me')return Response.json({account_id:e.YULIA_SHOP_ID,test:false,status:'enabled',...s.shop});
      if(m==='payments'){
        const pid='payment-'+key;
        if(!s.payments[pid]){
          s.billCount++;
          s.payments[pid]={...data,id:pid,created_at:new Date(Date.now()).toISOString(),status:'pending',paid:false,
            test:false,recipient:{account_id:e.YULIA_SHOP_ID},confirmation:{type:'embedded',confirmation_token:'ct-local-'+key}};
        }
        if(s.noReply)throw new Error('network interrupted');
        return Response.json(s.payments[pid]);
      }
      if(!s.payments[m]&&!s.refs[m])return error(404);
      return Response.json(s.payments[m]||s.refs[m]);
    }
    if(u.origin!=='https://api.telegram.org'||!u.pathname.startsWith('/bot901:offline-test/'))throw new Error('Unmocked API');
    let result=true;
    switch(m){
      case 'getMe':result=telegramBot;break;
      case 'getWebhookInfo':result={url:HOST+'/telegram',allowed_updates:s.updates,...s.webhook};break;
      case 'setWebhook':s.updates=data.allowed_updates;break;
      case 'getChat':result={id:Number(group),type:'channel',...s.chat};break;
      case 'getChatMember':result=data.user_id===telegramBot.id?{status:'administrator',can_invite_users:true,can_restrict_members:true,...s.rights}:{status:s.members[data.user_id]||'left'};break;
      case 'createChatInviteLink':result={...data,creator:telegramBot,invite_link:'https://t.me/+test_'+s.calls.length};s.invite=result;break;
      case 'approveChatJoinRequest':s.members[data.user_id]='member';break;
      case 'unbanChatMember':s.members[data.user_id]='left';break;
      case 'sendPhoto':result={photo:[{file_id:'mocked'}]};break;
      case 'sendMessage':result={message_id:123};break;
      case 'answerChatJoinRequestQuery':break;
      case 'declineChatJoinRequest':case 'revokeChatInviteLink':case 'answerCallbackQuery':case 'editMessageMedia':break;
      default:throw new Error('Unexpected operation '+m);
    }
    return Response.json({ok:true,result});
  };
  s.browser=browser(e);
  s.link=async(b=s.browser,user=actor)=>{
    const pair=await b.call('link');
    const token=new URL(pair.link).searchParams.get('start').slice(5);
    await clubUpdate(e,postMessage('/start link_'+token,user));
    await clubUpdate(e,cb('pair_'+token,user));
    return b.call('status');
  };
  s.checkout=async(b=s.browser,data={})=>{
    const before=await b.call('status');
    return b.call('pay',{consent:true,expectedUntil:before.until,...data});
  };
  s.tgJoin=async(who=actor,invite=s.invite,channel=group)=>clubUpdate(e,{chat_join_request:{chat:{type:'channel',id:Number(channel)},from:who,invite_link:invite}});
  s.current=()=>Object.values(s.payments).at(-1);
  s.confirm=(p=s.current())=>Object.assign(p,{paid:true,status:'succeeded',captured_at:new Date(time).toISOString()});
  s.hook=async(p=s.current(),event='payment.succeeded',status=200)=>s.browser.call('yookassa',{type:'notification',event,object:p},status);
  s.purchase=async()=>{
    await s.link();await s.checkout();s.confirm();await s.hook();
    return s.browser.call('status');
  };
  s.tick=()=>service(e);
  await s.tick();
  return s;
}
