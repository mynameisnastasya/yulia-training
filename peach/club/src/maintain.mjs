import {config,now,provider,first,run,rows,ensure,MIN,HOUR,DAY} from './core.mjs';
import {channelCheck,verifyWebhook} from './telegram.mjs';
import {deliver} from './access.mjs';
import {reconcile} from './payments.mjs';

// Small, retryable batches fit a Worker invocation. Expiration remains active
// even if new sales are deliberately paused or a merchant key has rotated.
export async function service(e,{background=false}={}) {
  const c=config(e),t=now();
  if(!e.DB||!c.tg)return {ok:false,problem:'channel_not_configured'};
  let ok=false,problem='configuration';
  if(!background&&c.ready) {
    try{
      const seller=await provider(e,'me');
      ensure(String(seller.account_id)===c.shop&&seller.test===false&&seller.status==='enabled','wrong_shop');
      const receipts=seller.fiscalization?.enabled??seller.fiscalization_enabled;
      ensure(!receipts||c.receipt,'receipt_required');
      ensure(receipts!==false||!c.receipt,'receipt_disabled');
      if(seller.payment_methods)ensure(seller.payment_methods.length>0,'no_methods');
      await channelCheck(e,c.chan);
      await verifyWebhook(e);
      ok=true;problem='';
    }catch(err){problem=err.code||'upstream';}
    // Only a successful unattended service call can enable new sales.
    await run(e,`INSERT INTO yc_health(channel,shop,checked,ok,problem) VALUES(?,?,?,?,?)
      ON CONFLICT(channel) DO UPDATE SET shop=excluded.shop,checked=excluded.checked,ok=excluded.ok,problem=excluded.problem`,
      c.chan,c.shop,t,Number(ok),problem);
  }
  const issues=[];
  let more=false;
  if(c.ready) {
    const pending=await rows(e,`SELECT id,payment_id FROM yc_payments WHERE channel=? AND shop=?
      AND state='pending' AND next_check<=? ORDER BY next_check LIMIT 3`,c.chan,c.shop,t);
    more=pending.length===3;
    for(const row of pending){
      const got=await first(e,`UPDATE yc_payments SET next_check=? WHERE id=? AND next_check<=? AND state='pending' RETURNING id`,t+3*MIN,row.id,t);
      if(got)try{await reconcile(e,row.payment_id,row.id);}
      catch{issues.push('payment_recheck');}
    }
  }
  const due=await rows(e,`SELECT tg FROM yc_members WHERE channel=? AND lease_until<=? AND retry_at<=?
    AND (dirty=1 OR (until_ms>0 AND until_ms<=?)) ORDER BY until_ms, retry_at LIMIT 4`,c.chan,t,t,t);
  for(const row of due){
    try{await deliver(e,row.tg);}
    catch{issues.push('telegram_retry');}
  }
  if(!background){
    await e.DB.batch([
      e.DB.prepare('DELETE FROM yc_sessions WHERE expires<=?').bind(t),
      e.DB.prepare('DELETE FROM yc_limits WHERE reset_at<=?').bind(t),
      e.DB.prepare(`UPDATE yc_payments SET state='review',updated=? WHERE state='creating' AND created<=?`).bind(t,t-23*HOUR),
      e.DB.prepare(`UPDATE yc_payments SET token=NULL WHERE state='pending' AND created<? AND token IS NOT NULL`).bind(t-DAY)
    ]);
  }
  return {ok:ok&&!issues.length,problem,issues,processed:due.length,more:more||due.length===4};
}
