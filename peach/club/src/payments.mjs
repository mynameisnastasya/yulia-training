import {config,provider,now,uuid,first,run,ensure,reason,digest,ledger,SKU,PRICE,MIN,HOUR,limit,availability} from './core.mjs';
import {channelCheck} from './telegram.mjs';
import {checkBeforePayment,deliver} from './access.mjs';

const amount = {value:(PRICE/100).toFixed(2),currency:'RUB'};
const description = 'Тренировки с Юлей. Доступ в закрытый канал на один месяц';
const paymentId = s=>typeof s==='string' && /^[a-zA-Z0-9_-]{8,64}$/.test(s);
const internalId = s=>typeof s==='string' && /^[a-f0-9-]{36}$/.test(s);
function price(obj) {
  if (obj?.currency!=='RUB' || typeof obj.value!=='string' || !/^\d{1,8}\.\d\d$/.test(obj.value)) return -1;
  return Number(obj.value.replace('.',''));
}
function payload(order,mail,c) {
  const data={amount,description,confirmation:{type:'embedded'},capture:true,
    metadata:{order_id:order.id,product:SKU}};
  if(c.receipt) data.receipt={customer:{email:mail},items:[{
    description,quantity:1,measure:'piece',amount,vat_code:c.vat,payment_subject:'service',payment_mode:'full_payment'
  }]};
  return data;
}
function valid(p,order,c) {
  return paymentId(p?.id)&&p.test===false&&order.shop===c.shop&&order.channel===c.chan&&
    order.amount===PRICE&&price(p.amount)===order.amount&&p.metadata?.order_id===order.id&&
    p.metadata?.product===SKU&&String(p.recipient?.account_id)===c.shop&&
    (!order.payment_id||order.payment_id===p.id);
}
export async function getOrder(e,id) {
  if(!internalId(id))return null;
  return first(e,'SELECT * FROM yc_payments WHERE id=?',id);
}
// All final states come from GET /payments/{id}, including on widget return.
// A webhook body has no authority to grant access.
export async function reconcile(e,pid,id=null) {
  ensure(paymentId(pid),'unknown_payment');
  const c=config(e);
  const p=await provider(e,'payments/'+pid);
  ensure(p?.id===pid,'wrong_payment',503);
  if(p.metadata?.product!==SKU)return null;
  const order=await getOrder(e,id||p.metadata?.order_id);
  if(!order)return null;
  ensure(valid(p,order,c),'mismatch',409);
  const t=now();
  if(p.status==='canceled'){
    await run(e,`UPDATE yc_payments SET state='canceled',payment_id=?,token=NULL,updated=?
      WHERE id=? AND state IN ('pending','creating','review') AND (payment_id=? OR payment_id IS NULL)`,pid,t,order.id,pid);
    return getOrder(e,order.id);
  }
  if(p.status!=='succeeded'||p.paid!==true) {
    ensure(p.status==='pending'||p.status==='waiting_for_capture','yk_inconsistent',503);
    await run(e,`UPDATE yc_payments SET next_check=?,updated=? WHERE id=? AND state='pending'`,t+MIN,t,order.id);
    return getOrder(e,order.id);
  }
  const refunded=p.refunded_amount==null?0:price(p.refunded_amount);
  ensure(refunded>=0&&refunded<=PRICE,'bad_refund',503);
  const paid=Date.parse(p.captured_at||p.created_at);
  ensure(Number.isFinite(paid)&&paid>=order.created-5*MIN&&paid<=t+5*MIN,'bad_timestamp',503);
  const next=refunded===PRICE?'refunded':'paid';
  // Guard the transition on the primary key and monotonically increasing
  // refund total. The second statement only marks the entitlement dirty if
  // the payment actually changed inside this exact atomic batch.
  const transition=uuid();
  const result=await e.DB.batch([
    e.DB.prepare(`UPDATE yc_payments SET state=?,payment_id=?,paid_at=coalesce(paid_at,?),
      token=NULL,refunded=?,updated=?,transition_id=?
      WHERE id=? AND (payment_id=? OR payment_id IS NULL)
      AND (state IN ('creating','pending','review') OR (state='paid' AND refunded<?))`)
      .bind(next,pid,paid,refunded,t,transition,order.id,pid,refunded),
    e.DB.prepare(`INSERT INTO yc_members(channel,tg,revision,dirty)
      SELECT channel,tg,1,1 FROM yc_payments WHERE id=? AND transition_id=?
      ON CONFLICT(channel,tg) DO UPDATE SET revision=revision+1,dirty=1,retry_at=0`)
      .bind(order.id,transition)
  ]);
  if(result[0].meta.changes){
    // A blocked bot or an outage should never roll back a confirmed payment.
    // The maintenance loop and /access can deliver the durable grant later.
    await deliver(e,order.tg).catch(()=>{});
  }
  return getOrder(e,order.id);
}

export async function startPayment(e,session,input) {
  const c=config(e),t=now();
  ensure(session?.tg&&session.channel===c.chan,'pair_first',401);
  ensure(await availability(e),'disabled',503);
  ensure(input?.consent===true,'consent_required');
  ensure(!['amount','tg','user_id','price','months','currency','channel','order_id','return_url'].some(k=>k in input),'bad_parameters');
  const address=c.receipt?String(input.email||'').trim():'';
  ensure(!c.receipt || (address.length<=254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)),'bad_email');
  const {end}=await ledger(e,session.tg);
  ensure(Number.isSafeInteger(input.expectedUntil)&&input.expectedUntil===end,'changed',409);
  if(session.order_id){
    const prior=await getOrder(e,session.order_id);
    if(['paid','refunded','failed','canceled'].includes(prior?.state))return prior;
  }
  await limit(e,'pay:'+session.tg,12,10*MIN);
  // The periodic status is only a storefront signal. Check permissions again
  // while creating the order, even if the status is very recent.
  await channelCheck(e,c.chan);
  await checkBeforePayment(e,session.tg);
  const receiptHash=await digest([session.tg,address,c.vat,c.receipt].join('|'));
  const proposed=uuid();
  // A single live checkout per account across browsers. The extra check on the
  // ledger prevents a second order after another tab paid seconds earlier.
  const db=e.DB;
  const last=await first(e,`SELECT count(*) n FROM yc_payments WHERE tg=? AND channel=? AND state='paid'`,session.tg,c.chan);
  ensure((await ledger(e,session.tg)).end===end,'changed',409);
  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO yc_payments
      (id,tg,channel,shop,amount,created,receipt_hash,state,updated,next_check)
      SELECT ?,?,?,?,?,?,?,'creating',?,? WHERE
      (SELECT count(*) FROM yc_payments WHERE tg=? AND channel=? AND state='paid')=?`)
      .bind(proposed,session.tg,c.chan,c.shop,PRICE,t,receiptHash,t,t+MIN,session.tg,c.chan,last.n),
    db.prepare(`UPDATE yc_sessions SET order_id=(
      SELECT id FROM yc_payments WHERE tg=? AND channel=? AND state IN ('pending','creating','review') LIMIT 1)
      WHERE id=? AND tg=?`).bind(session.tg,c.chan,session.id,session.tg)
  ]);
  let order=await first(e,'SELECT p.* FROM yc_payments p JOIN yc_sessions s ON p.id=s.order_id WHERE s.id=?',session.id);
  ensure(order && order.tg===session.tg&&order.shop===c.shop,'changed',409);
  ensure(order.receipt_hash===receiptHash,'other_receipt',409);
  if(order.state==='pending') {
    if(t-order.created>MIN)return reconcile(e,order.payment_id,order.id);
    return order;
  }
  if(order.state==='paid')return order;
  ensure(order.state==='creating'&&t-order.created<23*HOUR,'review',409);
  let p;
  try {p=await provider(e,'payments',order.id,payload(order,address,c));}
  catch(err) {
    // Definitively rejected payloads can be corrected. Transport ambiguity must
    // reuse exactly the same request + key within the provider's 24h window.
    if([400,401,403,422].includes(err.remoteStatus)){
      await run(e,`UPDATE yc_payments SET state='failed',updated=? WHERE id=? AND state='creating'`,now(),order.id);
    }
    throw err;
  }
  ensure(valid(p,order,c),'mismatch',503);
  const token=p.confirmation?.type==='embedded'?p.confirmation.confirmation_token:null;
  ensure(p.status!=='pending'||(typeof token==='string'&&token.length>8),'no_widget',503);
  await run(e,`UPDATE yc_payments SET payment_id=?,state='pending',token=?,updated=?,next_check=?
    WHERE id=? AND state='creating'`,p.id,token||null,now(),now()+MIN,order.id);
  if(p.status!=='pending')return reconcile(e,p.id,order.id);
  return getOrder(e,order.id);
}

export async function notification(e,event){
  const {event:kind,object:obj}=event||{};
  if(!['payment.succeeded','payment.canceled','refund.succeeded'].includes(kind))return;
  ensure(event.type==='notification'&&paymentId(obj?.id),'bad_notice');
  let pid=obj.id;
  if(kind==='refund.succeeded'){
    if(!paymentId(obj.payment_id))return;
    const known=await first(e,'SELECT id FROM yc_payments WHERE payment_id=?',obj.payment_id);
    if(!known)return;
    const ref=await provider(e,'refunds/'+obj.id);
    ensure(ref.id===obj.id&&ref.payment_id===obj.payment_id&&ref.status==='succeeded'&&price(ref.amount)>0,'refund_unverified',503);
    pid=ref.payment_id;
    const order=await reconcile(e,pid,known.id);
    ensure(order && order.refunded>=price(ref.amount),'refund_not_ready',503);
    return;
  }
  const known=await first(e,'SELECT id FROM yc_payments WHERE payment_id=?',pid);
  // A notification can win the race with the POST response. Ignore unrelated
  // payments in a shared shop without making requests for arbitrary IDs.
  const pending=!known&&obj.metadata?.product===SKU?await getOrder(e,obj.metadata?.order_id):null;
  if(!known&&(!pending||pending.payment_id||!['creating','review'].includes(pending.state)))return;
  const order=await reconcile(e,pid,(known||pending).id);
  if(!order || order.state==='pending')throw reason('not_ready',503);
}
