// Values shared by the public checkout, the bot and the payment verifier.
export const HOST = 'https://yulia-training.marsel01042002.chatgpt.site';
export const GH = 'https://mynameisnastasya.github.io';
export const HANDLE = 'YuliaPeachBot';
export const SKU = 'yulia-club-month-v1';
export const PRICE = 99000; // kopecks
export const MIN = 60000, HOUR = 60*MIN, DAY = 24*HOUR;
export const now = () => Date.now();
export const uuid = () => crypto.randomUUID();
export const random = () => uuid().replaceAll('-','');
export const cookie = '__Host-yulia-club';
export const first = (e,q,...p) => e.DB.prepare(q).bind(...p).first();
export const run = (e,q,...p) => e.DB.prepare(q).bind(...p).run();
export async function rows(e,q,...p) {
  return (await e.DB.prepare(q).bind(...p).all()).results;
}
export function reason(code, status=400) {
  const error = new Error(code);
  error.code=code;
  error.status=status;
  return error;
}
export function ensure(test, code='invalid', status=400) {
  if (!test) throw reason(code,status);
}
export async function digest(text) {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), x=>x.toString(16).padStart(2,'0')).join('');
}
export function equalSecrets(a,b) {
  if (!a || !b || a.length!==b.length) return false;
  let diff=0;
  for(let i=0;i<a.length;i++) diff|=a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
}
export function config(e){
  const trim = k=>String(e['YULIA_'+k]||'').trim();
  const link = k=>{
    try { const u=new URL(trim(k));return u.protocol==='https:'&&!u.username&&!u.password ? u.href : null; }
    catch { return null; }
  };
  const chan=trim('CLUB_ID'), shop=trim('SHOP_ID'), secret=trim('YOOKASSA_KEY');
  const vat=trim('RECEIPT_VAT'), mode=trim('RECEIPT_MODE');
  const bot=e.YULIA_BOT_KEY, hook=e.YULIA_WEBHOOK_SECRET;
  const validChannel=/^-100[1-9]\d{5,12}$/.test(chan) && Number.isSafeInteger(Number(chan));
  const receipt=mode==='service';
  const validReceipt=mode==='external'||(receipt&&/^(?:[1-9]|1[012])$/.test(vat));
  const tg=Boolean(validChannel&&bot&&hook);
  const ready=Boolean(tg && e.DB && /^[1-9]\d{2,15}$/.test(shop) && secret.startsWith('live_') && validReceipt);
  return {chan,shop,secret,bot,hook,tg,ready,receipt,vat:Number(vat),enabled:trim('CHECKOUT')==='live',
    terms:link('OFFER_URL'), privacy:link('PRIVACY_URL')};
}
export async function availability(e) {
  const c=config(e);
  if (!c.ready || !c.enabled) return false;
  const h=await first(e,'SELECT * FROM yc_health WHERE channel=? AND shop=?',c.chan,c.shop);
  return !!h?.ok && h.checked>now()-10*MIN;
}
export async function limit(e,key,max,ms) {
  const t=now();
  const row=await first(e,`INSERT INTO yc_limits(key,hits,reset_at) VALUES(?,1,?)
    ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN reset_at<=? THEN 1 ELSE hits+1 END,
    reset_at=CASE WHEN reset_at<=? THEN excluded.reset_at ELSE reset_at END RETURNING hits`,
    key,t+ms,t,t);
  ensure(row.hits<=max,'slow_down',429);
}
export function stamp(ms){
  const d=new Date(ms+3*HOUR), pad=n=>String(n).padStart(2,'0');
  return pad(d.getUTCDate())+'.'+pad(d.getUTCMonth()+1)+'.'+d.getUTCFullYear()+' в '+pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+' мск';
}
// A calendar month by Moscow time. Clamp short months without losing the original
// day of the month for early renewals (31 Jan -> 28 Feb -> 31 Mar).
export function monthAfter(ms,count=1) {
  const d=new Date(ms+3*HOUR), day=d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth()+count);
  const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
  d.setUTCDate(Math.min(day,last));
  return +d-3*HOUR;
}
export function calculate(orders) {
  let start=0,end=0,count=0,last='';
  for(const row of orders) {
    if(row.state!=='paid')continue;
    if(row.paid_at>=end){start=row.paid_at;count=0;}
    end=monthAfter(start,++count);
    last=row.id;
  }
  return {end,start,count,last};
}
export async function ledger(e,tg,chan=config(e).chan) {
  return calculate(await rows(e,`SELECT id,paid_at,state FROM yc_payments
    WHERE channel=? AND tg=? AND state='paid' ORDER BY paid_at,id`,chan,tg));
}
export async function requestJSON(url,init,service) {
  let r, body;
  try {
    r=await fetch(url,{...init,redirect:'error',signal:AbortSignal.timeout(7000)});
    body=await r.json();
  } catch { throw reason(service+'_offline',503); }
  if(!r.ok || body?.ok===false){
    const bad=reason(service+'_error',503);
    bad.remoteStatus=r.status;
    bad.param=typeof body?.parameter==='string'?body.parameter:'';
    // Avoid propagating API responses, tokens, receipt addresses or full URLs.
    throw bad;
  }
  return body;
}
export async function bot(e,method,body={}) {
  const {bot:token}=config(e);
  ensure(token,'tg_offline',503);
  const data=await requestJSON('https://api.telegram.org/bot'+token+'/'+method,{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)
  },'tg');
  ensure(data?.ok===true && data.result,'tg_error',503);
  return data.result;
}
export async function provider(e,path,orderId,body) {
  const {shop,secret}=config(e);
  ensure(shop&&secret,'payments_offline',503);
  const headers={'Authorization':'Basic '+btoa(shop+':'+secret)};
  if(orderId){
    headers['Idempotence-Key']=orderId;
    headers['Content-Type']='application/json';
  }
  return requestJSON('https://api.yookassa.ru/v3/'+path,{
    method:orderId?'POST':'GET',headers,body:orderId?JSON.stringify(body):undefined
  },'yk');
}
