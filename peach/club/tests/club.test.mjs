import test from 'node:test';
import assert from 'node:assert/strict';
import {rig,group,actor,browser,cb,postMessage,min} from './fixture.mjs';
import {clubUpdate} from '../src/telegram.mjs';
import {monthAfter,ledger,HOST,GH,DAY} from '../src/core.mjs';
import {reconcile} from '../src/payments.mjs';
const scenario=(label,fn,opts)=>test(label,async()=>{const s=await rig(opts);try{await fn(s);}finally{s.drop();}});
const iso=ms=>new Date(ms).toISOString();
const form={consent:true,expectedUntil:0};
test('Месяц по Москве, високосный год, 31-е число и декабрь',()=>{
  const add=x=>iso(monthAfter(Date.parse(x))).slice(0,16);
  assert.equal(add('2027-01-31T09:10:00Z'),'2027-02-28T09:10');
  assert.equal(add('2028-01-30T22:10:00Z'),'2028-02-28T22:10');
  assert.equal(add('2027-01-31T22:10:00Z'),'2027-02-28T22:10');
  assert.equal(add('2027-12-28T12:30:00Z'),'2028-01-28T12:30');
});
scenario('Нет ключей — форма выключена, статус закрыт, чужой origin и запрос без Telegram отклонены',async s=>{
  const {e,browser:b}=s;
  await b.call('pay',form,401);
  await b.call('link',{},403,{origin:'https://fake.example'});
  await b.call('maintenance',{},403);
  const pub=await b.call('info',{},200,{origin:GH},'GET');
  assert.deepEqual(pub,{available:true,price:990});
  e.YULIA_YOOKASSA_KEY='';
  assert.equal((await b.call('info',{},200,{},'GET')).available,false);
  assert.equal((await b.call('status')).available,false);
  await b.call('link',{},503);await b.call('yookassa',{},503);
  assert.equal(s.billCount,0);
});
scenario('Проверка прав, канала, магазина и allowed_updates сохраняет старые настройки',async s=>{
  assert.ok(s.updates.includes('chat_join_request'));
  assert.equal(s.last('setWebhook').drop_pending_updates,false);
  assert.equal(s.last('setWebhook').url,HOST+'/telegram');
  s.rights={can_invite_users:false};assert.equal((await s.tick()).problem,'rights');
  await s.browser.call('link',{},503);
  s.rights={};s.chat={username:'public'};assert.equal((await s.tick()).problem,'not_private');
  s.chat={};s.shop={test:true};assert.equal((await s.tick()).problem,'wrong_shop');
  s.shop={account_id:'another'};assert.equal((await s.tick()).problem,'wrong_shop');
  s.shop={fiscalization_enabled:true};assert.equal((await s.tick()).problem,'receipt_required');
  s.shop={};s.webhook={url:'https://another.example/telegram'};
  assert.equal((await s.tick()).problem,'wrong_webhook');
  assert.equal(s.allCalls('setWebhook').length,1);
  s.webhook={};assert.ok((await s.tick()).ok);
  s.advance(11*min);assert.equal((await s.browser.call('status')).available,false);
});
scenario('Бот привязывает аккаунт по однократному подтверждению из личного чата',async s=>{
  const b=s.browser;
  const pair=await b.call('link');
  const token=pair.link.split('link_')[1];
  assert.equal(pair.code,token.slice(-4).toUpperCase());
  await clubUpdate(s.e,postMessage('/start link_'+token));
  assert.ok(!JSON.stringify(await b.call('status')).includes(token));
  assert.equal((await b.call('status')).paired,false);
  const bad=cb('pair_'+token);bad.callback_query.message.chat.type='group';
  assert.equal(await clubUpdate(s.e,bad),false);
  assert.equal((await b.call('status')).paired,false);
  await clubUpdate(s.e,cb('pair_'+token));
  assert.equal((await b.call('status')).label,'@tester');
  await clubUpdate(s.e,cb('pair_'+token,{id:888,username:'outsider'}));
  assert.equal((await b.call('status')).label,'@tester');
  assert.equal((await browser(s.e).call('status')).paired,false);
  await b.call('reset');
  const other=await b.call('link');s.advance(16*min);
  await clubUpdate(s.e,cb('pair_'+other.link.split('link_')[1]));
  assert.equal((await b.call('status')).paired,false);
  await s.tick();assert.equal(s.all('SELECT * FROM yc_sessions').length,0);
});
scenario('Сумму, адрес получателя и срок нельзя подменить. Дубли ведут в один и тот же виджет',async s=>{
  const b=s.browser;
  await s.link();
  for(const param of ['amount','tg','user_id','currency','months','return_url']){
    await b.call('pay',{...form,[param]:1},400);
  }
  await b.call('pay',{expectedUntil:0},400);
  assert.equal(s.billCount,0);
  const result=await Promise.all([b.call('pay',form),b.call('pay',form)]);
  assert.equal(result[0].widget,result[1].widget);
  assert.equal(s.billCount,1);
  const data=s.last('payments');
  assert.equal(data.confirmation.type,'embedded');
  assert.equal(data.capture,true);
  assert.deepEqual(data.amount,{value:'990.00',currency:'RUB'});
  assert.equal(data.save_payment_method,undefined);
  assert.equal(data.receipt,undefined);
  assert.ok(!JSON.stringify(data).includes(String(actor.id)));
  assert.equal(s.invite,undefined);
});
scenario('Если создание платежа зависло, повтор использует тот же ключ и не списывает дважды',async s=>{
  await s.link();s.noReply=true;
  await s.browser.call('pay',form,503);
  s.noReply=false;
  assert.ok((await s.browser.call('pay',form)).widget);
  const calls=s.allCalls('payments');
  assert.equal(calls[0].key,calls[1].key);
  assert.equal(s.billCount,1);
});
scenario('Для чека нужен email, он передаётся только в ЮКассу',async s=>{
  await s.link();
  await s.browser.call('pay',form,400);
  await s.browser.call('pay',{...form,email:'bad'},400);
  const email='test@example.com';
  await s.browser.call('pay',{...form,email});
  const {receipt}=s.last('payments');
  assert.equal(receipt.customer.email,email);
  assert.equal(receipt.items[0].payment_subject,'service');
  assert.equal(receipt.items[0].vat_code,1);
  assert.ok(!JSON.stringify(s.all('SELECT * FROM yc_payments')).includes(email));
  assert.ok(!JSON.stringify(await s.browser.call('status')).includes(email));
},{YULIA_RECEIPT_MODE:'service',YULIA_RECEIPT_VAT:'1'});
scenario('Проверка по API блокирует фальшивый webhook, другой магазин, сумму, валюту и тестовый платёж',async s=>{
  await s.link();await s.checkout();const p=s.current();
  await s.hook({...p,paid:true,status:'succeeded'},'payment.succeeded',503);
  assert.equal(s.invite,undefined);
  const source=structuredClone(s.confirm(p));
  for(const patch of [{test:true},{amount:{currency:'RUB',value:'9.90'}},{amount:{currency:'USD',value:'990.00'}},{recipient:{account_id:'1111'}},{metadata:{...p.metadata,order_id:crypto.randomUUID()}},{paid:false}]){
    s.payments[p.id]={...source,...patch};
    await s.hook(p,'payment.succeeded',patch.paid===false?503:409);
    assert.equal(s.invite,undefined);
  }
  s.payments[p.id]=source;
  await s.hook(p);
  assert.ok(s.invite);
});
scenario('Одна оплата, параллельные уведомления, одно персональное приглашение',async s=>{
  await s.link();await s.checkout();s.confirm();
  await Promise.all([s.hook(),s.hook(),s.hook()]);
  const state=await s.browser.call('status');
  assert.equal(state.active,true);assert.equal(state.delivered,true);
  assert.equal(iso(state.until),'2027-02-28T19:00:00.000Z');
  assert.equal(state.widget,undefined);
  assert.equal(s.allCalls('createChatInviteLink').length,1);
  assert.ok(s.invite.creates_join_request);
  assert.equal(s.invite.chat_id,group);
  assert.ok(s.invite.expire_date*1000<=Date.now()+DAY);
  await s.tgJoin({...actor,id:555});
  assert.equal(s.last('declineChatJoinRequest').user_id,555);
  assert.equal(s.allCalls('approveChatJoinRequest').length,0);
  await s.tgJoin(actor,s.invite,'-100987654321');
  assert.equal(s.allCalls('approveChatJoinRequest').length,0);
  await s.tgJoin();
  assert.equal(s.last('approveChatJoinRequest').user_id,actor.id);
  assert.equal(s.last('revokeChatInviteLink').invite_link,s.invite.invite_link);
  assert.equal(s.members[actor.id],'member');
  await s.hook();
  assert.equal(s.allCalls('createChatInviteLink').length,1);
});
scenario('После раннего продления старые дни сохраняются, в конце месяца только один выход',async s=>{
  const first=await s.purchase();
  await s.tgJoin();
  s.advance(6*DAY);
  await s.tick();await s.link();
  await s.browser.call('pay',form,409);
  await s.checkout();s.confirm();await s.hook();
  const second=await s.browser.call('status');
  assert.equal(second.until,first.next);
  assert.equal(iso(second.until),'2027-03-31T19:00:00.000Z');
  s.advance(first.until-Date.now()+1);
  await s.tick();
  assert.equal(s.members[actor.id],'member');
  s.advance(second.until-Date.now());
  await s.tick();await s.tick();
  assert.equal(s.members[actor.id],'left');
  assert.equal(s.allCalls('unbanChatMember').length,1);
  assert.equal(s.last('unbanChatMember').only_if_banned,false);
  await s.link();await s.checkout();s.confirm();await s.hook();await s.tgJoin();
  assert.equal(s.members[actor.id],'member');
});
scenario('Полный возврат снимает свой период, частичный не закрывает доступ',async s=>{
  await s.purchase();await s.tgJoin();
  const p=s.current();
  const refund=amount=>({id:'refund-test',status:'succeeded',payment_id:p.id,amount:{value:amount,currency:'RUB'}});
  s.refs['refund-test']=refund('50.00');
  p.refunded_amount={value:'50.00',currency:'RUB'};
  await s.hook(refund('990.00'),'refund.succeeded');
  assert.equal(s.members[actor.id],'member');
  s.refs['refund-test']=refund('940.00');
  p.refunded_amount={value:'990.00',currency:'RUB'};
  await s.hook(refund('940.00'),'refund.succeeded');
  assert.equal(s.members[actor.id],'left');
  await s.hook(p);
  assert.equal((await ledger(s.e,actor.id)).end,0);
});
scenario('Чужие ручные подписчики, модераторы и заблокированные аккаунты остаются нетронутыми',async s=>{
  await s.link();
  for(const status of ['member','creator','administrator','kicked','restricted']){
    s.members[actor.id]=status;await s.browser.call('pay',form,409);
  }
  assert.equal(s.billCount,0);
  s.members[actor.id]='left';await s.checkout();s.confirm();await s.hook();await s.tgJoin();
  s.members[actor.id]='administrator';s.advance(45*DAY);await s.tick();
  assert.equal(s.members[actor.id],'administrator');
  assert.equal(s.allCalls('unbanChatMember').length,0);
});
scenario('Отмена и новая оплата без webhook. Статус сверяется с провайдером, даже если вкладка закрыта',async s=>{
  await s.link();await s.checkout();
  s.current().status='canceled';await s.hook(s.current(),'payment.canceled');
  assert.equal((await s.browser.call('status')).state,'canceled');
  await s.browser.call('renew');
  await s.checkout();s.confirm();s.advance(2*min);await s.tick();
  assert.equal((await s.browser.call('status')).active,true);
  assert.equal(s.billCount,2);
  assert.equal(s.allCalls('createChatInviteLink').length,1);
});
scenario('Недоступность Telegram, повторная доставка и восстановление истекшего приглашения',async s=>{
  await s.link();await s.checkout();s.confirm();s.fail.sendMessage=503;
  s.advance(min);await s.browser.call('check');
  assert.equal((await s.browser.call('status')).delivered,false);
  const initial=s.invite.invite_link;
  s.fail={};s.advance(2*min);await s.tick();
  assert.equal((await s.browser.call('status')).delivered,true);
  assert.equal(s.allCalls('createChatInviteLink').length,1);
  s.advance(DAY+min);
  await s.tgJoin();assert.equal(s.members[actor.id],undefined);
  await clubUpdate(s.e,postMessage('/access'));
  assert.notEqual(s.invite.invite_link,initial);
  await s.tgJoin();assert.equal(s.members[actor.id],'member');
});

scenario('Проверка /channel показывает ID только администратору и не меняет настройки',async s=>{
  await clubUpdate(s.e,postMessage('/channel'));
  const picker=s.last('sendMessage').reply_markup.keyboard[0][0].request_chat;
  assert.equal(picker.chat_is_channel,true);
  assert.equal(picker.chat_has_username,false);
  assert.equal(picker.bot_is_member,true);
  const selection=postMessage('');selection.message.chat_shared={request_id:701,chat_id:Number(group)};
  await clubUpdate(s.e,selection);
  assert.ok(!s.last('sendMessage').text.includes(group));
  s.members[actor.id]='administrator';
  await clubUpdate(s.e,selection);
  assert.ok(s.last('sendMessage').text.includes(group));
  s.rights={can_restrict_members:false};
  await clubUpdate(s.e,postMessage('/channel '+group));
  assert.ok(!s.last('sendMessage').text.includes(group));
  assert.equal(s.allCalls('createChatInviteLink').length,0);
  assert.equal(s.allCalls('setWebhook').length,1);
});
scenario('Бот потерял права между открытием формы и нажатием кнопки. Заказ не создан',async s=>{
  await s.link();
  s.rights={can_invite_users:false};
  await s.browser.call('pay',form,400);
  assert.equal(s.billCount,0);
  s.rights={};s.chat={username:'public'};
  await s.browser.call('pay',form,400);
  assert.equal(s.billCount,0);
});
scenario('Актуальные фискальные настройки и доступные способы оплаты проверены до запуска',async s=>{
  s.shop={fiscalization:{enabled:true},fiscalization_enabled:false};
  assert.equal((await s.tick()).problem,'receipt_required');
  s.e.YULIA_RECEIPT_MODE='service';s.e.YULIA_RECEIPT_VAT='12';
  assert.equal((await s.tick()).ok,true);
  s.shop={fiscalization:{enabled:false}};
  assert.equal((await s.tick()).problem,'receipt_disabled');
  s.shop={fiscalization:{enabled:true},payment_methods:[]};
  assert.equal((await s.tick()).problem,'no_methods');
});
scenario('Telegram с query_id ставит стороннюю заявку в очередь, пропускает только владельца',async s=>{
  await s.purchase();
  const join=(person,invite)=>clubUpdate(s.e,{chat_join_request:{
    query_id:'query_1',chat:{type:'channel',id:Number(group)},from:person,invite_link:invite
  }});
  await join(actor,{invite_link:'https://t.me/+different',creator:{id:55555}});
  assert.equal(s.last('answerChatJoinRequestQuery').result,'queue');
  await join({...actor,id:222222},s.invite);
  assert.equal(s.last('answerChatJoinRequestQuery').result,'decline');
  await join(actor,s.invite);
  assert.equal(s.last('answerChatJoinRequestQuery').result,'approve');
  assert.equal(s.allCalls('approveChatJoinRequest').length,0);
});
scenario('Закрытая вкладка не мешает выдаче. Чужая заявка по устаревшей ссылке не одобряется',async s=>{
  await s.link();await s.checkout();
  await s.browser.call('reset');
  s.confirm();await s.hook();
  assert.ok(s.invite.invite_link);
  assert.equal((await s.browser.call('status')).paired,false);
  const old=s.invite;s.advance(DAY+min);
  await clubUpdate(s.e,postMessage('/access'));
  assert.notEqual(s.invite.invite_link,old.invite_link);
  await s.tgJoin(actor,old);
  assert.equal(s.members[actor.id],undefined);
  await s.tgJoin();assert.equal(s.members[actor.id],'member');
});
scenario('При возврате только второго платежа сохраняется остаток первого. Продажи можно выключить',async s=>{
  const first=await s.purchase();await s.tgJoin();
  const original=s.current();
  s.advance(DAY);await s.tick();await s.link();await s.checkout();s.confirm();await s.hook();
  const later=s.current();
  assert.notEqual(later.id,original.id);
  const ref=s.refs['refund-two']={id:'refund-two',status:'succeeded',payment_id:later.id,amount:{value:'990.00',currency:'RUB'}};
  later.refunded_amount=ref.amount;
  await s.hook(ref,'refund.succeeded');
  const restored=await s.browser.call('status');
  assert.ok(restored.active);assert.equal(restored.until,first.until);
  assert.equal(s.members[actor.id],'member');
  s.e.YULIA_CHECKOUT='off';s.advance(first.until-Date.now()+min);
  await s.tick();assert.equal(s.members[actor.id],'left');
  assert.equal(s.allCalls('unbanChatMember').length,1);
});
scenario('Одновременная покупка в другом браузере не создаёт второй счёт',async s=>{
  const other=browser(s.e);
  await s.link();await s.link(other);
  const [a,b]=await Promise.all([s.browser.call('pay',form),other.call('pay',form)]);
  assert.ok(a.widget);assert.equal(b.widget,a.widget);
  s.confirm();await s.hook();
  assert.equal(s.billCount,1);
  assert.equal((await other.call('status')).active,true);
  assert.equal(s.allCalls('sendMessage').filter(x=>x.data.text.startsWith('Твои тренировки открыты')).length,1);
});
