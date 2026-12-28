import {HOST,GH,cookie,now,random,config,availability,equalSecrets,MIN,DAY,digest,first,run,ensure,reason,limit,ledger,monthAfter,PRICE,HANDLE} from './core.mjs';
import {getOrder,startPayment,notification,reconcile} from './payments.mjs';
import {service} from './maintain.mjs';

const base='/api/club/';
const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const json=(content,status=200,extra={})=>Response.json(content,{status,headers:{...headers,...extra}});
const setCookie=(token,age)=>({'Set-Cookie':cookie+'='+token+'; Path=/; Max-Age='+age+'; HttpOnly; SameSite=Lax; Secure'});
async function bodyOf(req){
  ensure((req.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()==='application/json','json',415);
  ensure(Number(req.headers.get('content-length')||0)<=32768,'size',413);
  const reader=req.body?.getReader();
  ensure(reader,'empty');
  const decoder=new TextDecoder();let size=0,data='';
  for(;;) {
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>32768){await reader.cancel();throw reason('size',413);}
    data+=decoder.decode(value,{stream:true});
  }
  try {
    const obj=JSON.parse(data+decoder.decode());
    ensure(obj&&typeof obj==='object'&&!Array.isArray(obj),'json');
    return obj;
  }catch{throw reason('json');}
}
async function sessionFrom(e,req){
  const raw=(req.headers.get('cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookie+'='));
  if(!raw)return null;
  const key=raw.slice(cookie.length+1);
  if(!/^[a-f0-9]{32}$/.test(key))return null;
  return first(e,'SELECT * FROM yc_sessions WHERE id=? AND expires>? AND channel=?',await digest(key),now(),config(e).chan);
}
async function details(e,session,order,active){
  const c=config(e);
  const result={available:active,price:PRICE/100,receipt:c.receipt,offer:c.terms,privacy:c.privacy};
  if(!session?.tg)return {...result,paired:false,linkUntil:session?.link_until||0};
  const {end,start,count}=await ledger(e,session.tg);
  const next=end>now()?monthAfter(start,count+1):monthAfter(now());
  const status=await first(e,'SELECT dirty,delivered,until_ms FROM yc_members WHERE tg=? AND channel=?',session.tg,c.chan);
  Object.assign(result,{paired:true,label:session.label,until:end,next,active:end>now(),delivered:!!status?.delivered&&!status.dirty&&status.until_ms===end});
  if(order && order.tg===session.tg && order.channel===c.chan) {
    result.state=order.state;
    // A verification token is confined to this HttpOnly session and only sent
    // to the same-origin checkout, never in a link or public status endpoint.
    if(active && order.shop===c.shop && order.state==='pending' && order.created>now()-DAY && order.token)
      result.widget=order.token;
  }
  return result;
}
async function handle(request,e,ctx,path) {
  const c=config(e),origin=request.headers.get('origin'),method=request.method;
  if(path===base+'info'){
    ensure(method==='GET','method',405);
    const h=origin===GH?{'Access-Control-Allow-Origin':GH,'Vary':'Origin'}:{Vary:'Origin'};
    const ok=await availability(e);
    if(c.tg&&ctx?.waitUntil)ctx.waitUntil(maybeFlush(e));
    return json({available:ok,price:PRICE/100},200,h);
  }
  ensure(method==='POST','method',405);
  if(path==='/v1/yookassa/webhook'){
    ensure(e.DB&&c.ready,'not_configured',503);
    const body=await bodyOf(request);
    await notification(e,body);
    return new Response('ok',{headers});
  }
  if(path===base+'maintenance'){
    const secret=e.YULIA_MAINTENANCE_SECRET;
    ensure(secret?.length>=32&&equalSecrets(request.headers.get('authorization'),'Bearer '+secret),'denied',403);
    const result=await service(e);
    return json(result,result.ok?200:503);
  }
  ensure(origin===HOST && new URL(request.url).origin===HOST,'origin',403);
  const input=await bodyOf(request);
  ensure(['link','status','pay','check','reset','renew'].includes(path.slice(base.length)),'missing',404);
  const active=await availability(e);
  if(!c.tg||!e.DB)return json({available:false,paired:false,price:PRICE/100});
  let session=await sessionFrom(e,request);
  if(path===base+'link') {
    ensure(active,'disabled',503);
    const ip=request.headers.get('cf-connecting-ip');
    if(ip)await limit(e,await digest(ip+'|'+c.hook),40,10*MIN);
    if(session?.tg) return json(await details(e,session,await getOrder(e,session.order_id),active));
    const id=random(),start=random(),expires=now()+15*MIN;
    await e.DB.batch([
      e.DB.prepare('DELETE FROM yc_sessions WHERE id=? AND tg IS NULL').bind(session?.id||''),
      e.DB.prepare('INSERT INTO yc_sessions(id,pairing,link_until,expires,channel) VALUES(?,?,?,?,?)')
        .bind(await digest(id),await digest(start),expires,expires,c.chan)
    ]);
    return json({available:true,paired:false,linkUntil:expires,code:start.slice(-4).toUpperCase(),
      link:'https://t.me/'+HANDLE+'?start=link_'+start},200,setCookie(id,10800));
  }
  if(path===base+'reset') {
    if(session)await run(e,'DELETE FROM yc_sessions WHERE id=?',session.id);
    return json({available:active,paired:false},200,setCookie('',0));
  }
  if(path===base+'status') {
    return json(await details(e,session,await getOrder(e,session?.order_id),active));
  }
  ensure(session?.tg,'pair_first',401);
  let order=await getOrder(e,session.order_id);
  if(path===base+'pay')order=await startPayment(e,session,input);
  if(path===base+'renew') {
    ensure(order&&['paid','refunded','canceled','failed'].includes(order.state),'pending',409);
    await run(e,'UPDATE yc_sessions SET order_id=NULL WHERE id=? AND order_id=?',session.id,order.id);
    order=null;
  }
  if(path===base+'check'&&order?.state==='pending'&&order.payment_id&&c.ready) {
    const t=now();
    const guard=await first(e,`UPDATE yc_payments SET updated=? WHERE id=? AND updated<=? AND state='pending' RETURNING id`,
      t,order.id,t-5000);
    if(guard)order=await reconcile(e,order.payment_id,order.id);
  }
  return json(await details(e,session,order,active));
}
let lastFlush=0;
export async function maybeFlush(e) {
  if(!e.DB||!config(e).tg||now()-lastFlush<MIN)return;
  lastFlush=now();
  await service(e,{background:true}).catch(()=>{});
}
const knownErrors=new Set(['slow_down','disabled','not_configured','pair_first','bad_email','consent_required','changed','existing_member','ask_trainer','other_receipt','review','pending','bad_parameters','rights','not_private','bad_channel','tg_error','tg_offline']);
export async function clubRoute(req,e,ctx) {
  const path=new URL(req.url).pathname;
  if(!path.startsWith(base)&&path!=='/v1/yookassa/webhook')return null;
  try{return await handle(req,e,ctx,path);}
  catch(error){
    return json({error:knownErrors.has(error.code)?error.code:'unavailable'},error.status||503);
  }
}
