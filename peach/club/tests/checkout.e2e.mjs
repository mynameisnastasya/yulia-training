// Full GitHub client + compiled handler. Every browser request is intercepted.
// No production token, Telegram message, network API or money is involved.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {rig,postMessage,cb,actor,group} from './fixture.mjs';
import {HOST,GH,DAY} from '../src/core.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const server=(await import(pathToFileURL(resolve(process.argv[2]||'build/club.mjs')))).default;
const b=await chromium.launch(process.env.BROWSER_BIN?{executablePath:process.env.BROWSER_BIN}:{});
const seller=HOST+'/peach/checkout/',catalog=GH+'/yulia-training/peach/';
let s;
const run=async(uri,method='GET',headers={},data)=>{
  const input=new Request(uri,{method,headers,body:data});
  return server.fetch(input,s.e,{});
};
const tg=async update=>{
  const response=await run(HOST+'/telegram','POST',{'content-type':'application/json',
    'x-telegram-bot-api-secret-token':s.e.YULIA_WEBHOOK_SECRET},JSON.stringify(update));
  assert.equal(response.status,200);
};
const notice=async(event='payment.succeeded',object=s.current())=>{
  const response=await run(HOST+'/v1/yookassa/webhook','POST',{'content-type':'application/json'},
    JSON.stringify({type:'notification',event,object}));
  assert.equal(response.status,200);
};
const check=async(mode)=>{
  s=await rig({YULIA_OFFER_URL:'https://example.org/offer',YULIA_PRIVACY_URL:'https://example.org/privacy',
    ...(mode==='receipt'?{YULIA_RECEIPT_MODE:'service',YULIA_RECEIPT_VAT:'1'}:{})});
  if(mode==='off')s.e.YULIA_CHECKOUT='';
  const context=await b.newContext({locale:'ru-RU',viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
  try{
    const page=await context.newPage();
    const errors=[],hooks=[];
    page.setDefaultTimeout(6500);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{if(msg.type()==='error'&&msg.text().includes('Content Security Policy'))errors.push(msg.text());});
    await context.route('**/*',async route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.href==='https://yookassa.ru/checkout-widget/v1/checkout-widget.js'){
        hooks.push('sdk');
        return route.fulfill({contentType:'text/javascript',body:`
          window.YooMoneyCheckoutWidget=class {
            constructor(o){
              if(!o.confirmation_token.startsWith('ct-local-')||o.return_url!==location.origin+'/peach/checkout/?return=1')throw Error('Invalid widget parameters');
              window.confirmUrl=o.return_url;
            }
            async render(id){
              const p=document.createElement('p');
              p.id='checkout-loaded';
              p.textContent='Изолированная проверка виджета';
              document.getElementById(id).append(p);
            }
            destroy(){document.querySelector('#checkout-loaded')?.remove();}
          };`});
      }
      if(![HOST,GH].includes(u.origin)){
        errors.push('unexpected origin '+u.origin);
        return route.abort();
      }
      if(u.origin===GH)u.pathname=u.pathname.replace(/^\/yulia-training/,'');
      const path=HOST+u.pathname+u.search;
      if(u.pathname.startsWith('/api/'))hooks.push(u.pathname.split('/').pop());
      const reqHeaders=await req.allHeaders();
      const out=await run(path,req.method(),reqHeaders,req.postData()||undefined);
      return route.fulfill({status:out.status,headers:Object.fromEntries(out.headers),body:Buffer.from(await out.arrayBuffer())});
    });
    const assertFit=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      for(const width of [320,390,768,1120]){
        await page.setViewportSize({width,height:844});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),name+' overflow '+width);
        if(process.env.E2E_SHOTS&&(width===390||width===1120)){
          await page.screenshot({path:resolve(process.env.E2E_SHOTS,mode+'-'+name+'-'+width+'.jpg'),type:'jpeg',quality:90,fullPage:true});
        }
      }
      await page.setViewportSize({width:390,height:844});
    };
    const heading=async text=>page.locator('#state-title').getByText(text,{exact:true}).or(page.getByRole('heading',{name:text,exact:true})).first().waitFor();
    const pair=async()=>{
      await heading('Подтверди свой Telegram');
      const entry=page.locator('a[href*="start=link_"]');
      const arg=new URL(await entry.getAttribute('href')).searchParams.get('start');
      await tg(postMessage('/start '+arg));
      const button=s.last('sendMessage').reply_markup.inline_keyboard[0][0];
      assert.ok(button.text.endsWith(await page.locator('.code').textContent()));
      await tg(cb(button.callback_data));
      await page.getByText('Уже подтвердила',{exact:true}).click();
      await page.getByText('@tester',{exact:true}).waitFor();
      assert.ok(!(await page.evaluate(()=>document.cookie)).includes('yulia-club'));
      assert.equal(await page.evaluate(()=>sessionStorage.getItem('yc-pair')),null);
    };
    const pay=async()=>{
      const req=page.locator('input[type=checkbox]');
      await req.waitFor();
      assert.equal(await page.locator('input[type=email]').count(),mode==='receipt'?1:0);
      if(mode==='receipt')await page.locator('#mail').fill('tester@example.org');
      await page.locator('button[type="submit"]').click();
      assert.equal(await page.locator('#checkout-loaded').count(),0);
      await req.check();
      await page.locator('button[type="submit"]').click();
      await page.locator('#checkout-loaded').waitFor();
    };
    await page.goto(catalog);
    const hero=page.locator('.intro a[data-order="club"]');
    if(mode==='off'){
      await hero.click();await page.locator('#request').waitFor();
      await page.goto(seller);await heading('Запись через Юлю');await assertFit('off');
      assert.deepEqual(hooks,['info','status']);assert.equal(s.billCount,0);
      console.log('Disabled checkout + registration fallback passed');return;
    }
    await page.waitForFunction(url=>document.querySelector('.intro [data-order="club"]').href===url,seller);
    await hero.click();await page.waitForURL(seller);
    await heading('Подтверди свой Telegram');await assertFit('link');
    const code=await page.locator('.code').textContent();
    await page.reload();await heading('Подтверди свой Telegram');
    assert.equal(await page.locator('.code').textContent(),code);
    assert.equal(hooks.filter(x=>x==='link').length,1);
    await pair();
    if(mode==='receipt'){
      await page.getByText('Другой аккаунт').click();await pair();
    }
    await assertFit('pay');await pay();
    assert.equal(s.billCount,1);
    assert.equal(hooks.filter(x=>x==='pay').length,1);
    assert.equal(s.invite,undefined);
    assert.equal(s.last('payments').amount.value,'990.00');
    if(mode==='receipt'){
      s.current().status='canceled';await notice('payment.canceled');
      await page.goto(await page.evaluate(()=>window.confirmUrl));
      await heading('Оплата отменена');
      assert.equal(s.invite,undefined);
      await page.getByText('К оформлению',{exact:true}).click();
      await pay();assert.equal(s.billCount,2);
      assert.equal(s.last('payments').receipt.customer.email,'tester@example.org');
    }
    s.confirm();s.advance(8000);
    if(mode!=='receipt')await Promise.all([notice(),notice()]);
    await page.goto(await page.evaluate(()=>window.confirmUrl));
    await heading('Оплата прошла');
    await assertFit('paid');
    assert.equal(await page.locator('#checkout-loaded').count(),0);
    assert.equal(s.allCalls('createChatInviteLink').length,1);
    assert.ok(!(await page.content()).includes(s.invite.invite_link));
    assert.ok(!(await page.content()).includes(s.e.YULIA_YOOKASSA_KEY));
    const join=who=>tg({update_id:17,chat_join_request:{chat:{type:'channel',id:Number(group)},from:who,invite_link:s.invite}});
    await join({...actor,id:99991});
    assert.equal(s.members[99991],undefined);
    await join(actor);assert.equal(s.members[actor.id],'member');
    await tg(postMessage('/access'));
    assert.match(s.last('sendMessage').text,/уже в канале/i);
    if(mode!=='receipt'){
      await page.getByText('Продлить ещё на месяц').click();
      await heading('Продлить на месяц');
      assert.match(await page.locator('#stage').innerText(),/31 марта/);
      await pay();s.confirm();await notice();
      await page.getByText('Проверить оплату',{exact:true}).click();
      await heading('Оплата прошла');
      assert.equal(s.billCount,2);s.advance(30*DAY);await s.tick();assert.equal(s.members[actor.id],'member');
      s.advance(31*DAY);await s.tick();assert.equal(s.members[actor.id],'left');
    }else{
      const pid=s.current().id;
      const refund={id:'refund-0001',payment_id:pid,status:'succeeded',amount:{value:'990.00',currency:'RUB'}};
      s.refs[refund.id]=refund;s.current().refunded_amount=refund.amount;
      await notice('refund.succeeded',refund);await page.reload();await heading('Оплату вернули');
      assert.equal(s.members[actor.id],'left');
    }
    console.log(mode, 'passed. Orders:',s.billCount,'browser actions:',hooks.join(' '));
    assert.deepEqual(errors,[]);
  }finally{await context.close();s.drop();}
};
try{
 for(const m of ['off','live','receipt'])await check(m);
}finally{await b.close();}
