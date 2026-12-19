import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {screen, messageRoute} from './flow.mjs';

const offers={
  club:['990 ₽','месяц','закрытый канал'],
  live:['1 500 ₽','60 минут','онлайн-занятие'],
  plan:['2 900 ₽','4 недели','личный план'],
  coach:['6 500 ₽','4 недели','с ведением']
};
const ids=Object.keys(offers);
const places=['Буду заниматься дома.','Буду заниматься в зале.','Хочу чередовать дом и зал.'];
const goals=['Хочу сделать акцент на ягодицах.','Хочу разобраться с техникой.','Хочу стать сильнее.','Возвращаюсь после перерыва.','Хочу тренироваться регулярно.'];
const pairs=places.flatMap((_,p)=>goals.map((_,g)=>[p,g]));
const dm='https://ig.me/m/pshlnht';
const profile='https://www.instagram.com/pshlnht/';
const site='https://yulia-training.marsel01042002.chatgpt.site/';
const previews=['22','4','5','10'].map(n=>'https://t.me/pshlnht/'+n);
const allowed=new Set([dm,profile,site,...previews]);
const buttons=route=>screen(route).reply_markup.inline_keyboard.flat();
const links=route=>buttons(route).filter(b=>b.url).map(b=>b.url);
const targets=route=>buttons(route).filter(b=>b.callback_data).map(b=>b.callback_data);
const has=(route,target)=>assert.ok(targets(route).includes(target),route+' → '+target);
const copy=route=>{
  const copies=buttons(route).filter(b=>b.copy_text);
  assert.equal(copies.length,1,route);
  return copies[0].copy_text.text;
};

test('Команды и ссылки из шапки сайта, меню и карточек',()=>{
  for(const name of [...ids,'free','prices','quiz','help']){
    for(const msg of ['/'+name,'/start '+name,' /START@YuliaPeachBot '+name+' ','/'+name+'@yuliapeachbot']){
      assert.equal(messageRoute(msg),name,msg);
    }
    assert.equal(screen(name).image,name==='help'?'home':name);
  }
  for(const msg of ['/start','/start site','/start@YuliaPeachBot SITE'])assert.equal(messageRoute(msg),'home');
  for(const target of ['quiz','club','prices','free','help'])has('home',target);
  assert.deepEqual(links('help'),[dm,site]);
  assert.deepEqual(links('unknown'),[dm,site]);
  assert.match(screen('help').caption,/приглашение.*сама Юля/i);
});

test('Все 60 ссылок после подбора на сайте сразу открывают правильную заявку',()=>{
  for(const [p,g] of pairs)for(const id of ids){
    const payload=id+'_'+p+'_'+g;
    const route='order_'+payload;
    for(const cmd of ['/start ','/start@YuliaPeachBot ']){
      assert.equal(messageRoute(cmd+payload),route,payload);
    }
    const text=copy(route);
    assert.ok(text.includes(places[p]),route);
    assert.ok(text.includes(goals[g]),route);
    assert.equal(places.filter(item=>text.includes(item)).length,1);
    assert.equal(goals.filter(item=>text.includes(item)).length,1);
    has(route,payload);
    has(payload,route);
    has(payload,'quiz_'+p+'_'+g);
  }
});

test('Три вопроса в боте, рекомендации и возврат сохраняют выбранные ответы',()=>{
  for(const [p,g] of pairs){
    const suffix='_'+p+'_'+g;
    const q='quiz'+suffix;
    has('quiz','quiz_'+p);
    has('quiz_'+p,'quiz');
    has('quiz_'+p,q);
    has(q,'quiz_'+p);
    assert.equal(targets(q)[0],['club','live','plan','live','coach'][g]+suffix);
    for(const id of ids){
      has(q,id+suffix);
      if(id==='club'){
        has(id+suffix,'free_club'+suffix);
        has('free_club'+suffix,id+suffix);
      }else has(id+suffix,'prices'+suffix);
    }
  }
});

test('Тарифы, длительность, текст заявки и ручная выдача доступа',()=>{
  for(const suffix of ['',...pairs.map(([p,g])=>'_'+p+'_'+g)]){
    const prices='prices'+suffix;
    for(const [id,[price,term,title]] of Object.entries(offers)){
      const item=id+suffix, order='order_'+item;
      const menuBtn=buttons(prices).find(b=>b.callback_data===item);
      assert.ok(menuBtn?.text.includes(price),prices+' '+id);
      assert.ok(buttons(item).some(b=>b.callback_data===order&&b.text.includes(price)),item);
      for(const route of [item,order]){
        assert.equal(screen(route).image,id);
        assert.ok(screen(route).caption.includes(price+' / '+term),route);
      }
      const draft=copy(order),caption=screen(order).caption;
      assert.ok(draft.toLowerCase().includes(title),order);
      assert.ok(draft.includes(price)&&draft.includes(term),order);
      assert.match(draft,/оплатить(?: и получить доступ)?\?$/i);
      assert.ok(caption.includes('<code>'+draft+'</code>'),order);
      assert.ok(caption.includes('href="'+profile+'"'),order);
      assert.match(caption,/скопируй.*отправь.*директ/i);
      assert.deepEqual(links(order),[dm,profile]);
      if(!suffix)assert.ok(![...places,...goals].some(t=>draft.includes(t)));
      if(id==='club'){
        assert.match(caption,/после оплаты я пришлю.*приглашение/i);
        assert.doesNotMatch(caption,/автоматич|заявка отправлена|доступ открыт|оплата получена/i);
      }
    }
  }
});

test('Примеры ведут только к выбранным открытым публикациям Юли',()=>{
  for(const route of ['free','free_club',...pairs.map(([p,g])=>'free_club_'+p+'_'+g)]){
    assert.deepEqual(links(route),previews,route);
    has(route,route==='free'?'club':route.slice(5));
  }
});

test('Все доступные кнопки ведут на реальные экраны и соблюдают ограничения Telegram',()=>{
  // Build a route inventory independently of the callbacks so missing buttons also fail.
  const expected=new Map([['home','home'],['help','home'],['unknown','home'],['free','free'],['quiz','quiz']]);
  for(const p of places.keys())expected.set('quiz_'+p,'quiz');
  for(const s of ['',...pairs.map(([p,g])=>'_'+p+'_'+g)]){
    if(s)expected.set('quiz'+s,'quiz');
    expected.set('prices'+s,'prices');
    expected.set('free_club'+s,'free');
    for(const id of ids){
      expected.set(id+s,id);
      expected.set('order_'+id+s,id);
    }
  }
  const reached=new Set(['home','unknown']);
  for(const route of reached){
    const {image,caption,reply_markup}=screen(route);
    assert.ok(expected.has(route),route);
    assert.equal(image,expected.get(route),route);
    if(route!=='home')assert.notEqual(caption,screen('home').caption,route+' fell back to home');
    const size=statSync(new URL('cards/'+image+'.jpg',import.meta.url)).size;
    assert.ok(size>0&&size<=10_000_000,route+' jpg');
    assert.ok(caption.length>0&&caption.length<=1024,route+' caption');
    assert.doesNotMatch(caption,/undefined|\[object Object\]|NaN|t\.me\/\+|joinchat|tg:\/\//);
    for(const [,url] of caption.matchAll(/href="([^"]*)"/g))assert.ok(allowed.has(url),url);
    const rows=reply_markup.inline_keyboard;
    assert.ok(rows.length>0&&rows.flat().length<=100,route);
    for(const row of rows){
      assert.ok(row.length>0&&row.length<=8,route);
      for(const b of row){
        assert.ok(b.text.trim().length>0&&b.text.length<=64,b.text);
        assert.ok([undefined,'primary','success','danger'].includes(b.style));
        const actions=Object.keys(b).filter(k=>!['text','style'].includes(k));
        assert.equal(actions.length,1,route);
        assert.ok(['callback_data','url','copy_text'].includes(actions[0]),actions[0]);
        if('callback_data' in b){
          const to=b.callback_data;
          assert.ok(Buffer.byteLength(to)>=1&&Buffer.byteLength(to)<=64,to);
          assert.ok(expected.has(to)&&to!=='unknown',route+' → '+to);
          assert.notEqual(to,route,route+' self-loop');
          reached.add(to);
        }else if('url' in b){
          assert.ok(allowed.has(b.url),b.url);
        }else{
          assert.ok(route.startsWith('order_'),route);
          const s=b.copy_text.text;
          assert.ok(s.length>=1&&s.length<=256,route);
          assert.doesNotMatch(s,/[<>]|undefined|NaN/);
        }
      }
    }
    if(route!=='home')has(route,'home');
  }
  assert.deepEqual(reached,new Set(expected.keys()));
});

test('Поддельные или повреждённые параметры не становятся заявкой',()=>{
  for(const bad of ['club_3_0','coach_0_5','plan_1','live_02_3','order_plan','order_club_1_2','quiz_0_3','free_club','club_0_0_1','club_0_-1','constructor','__proto__','../../plan','<b>test</b>','a'.repeat(512)]){
    const route=messageRoute('/start '+bad);
    assert.ok(['home','unknown'].includes(route),bad+' → '+route);
    assert.equal(buttons(route).some(b=>b.copy_text),false);
  }
  for(const bad of ['club_3_0','order_club_0_5','order_live_1','plan_1_1_1','quiz_8','quiz_0_9','prices_1_5','free_plan','free_club_3_1','__proto__','constructor','<b>test</b>']){
    assert.deepEqual(screen(bad),screen('home'),bad);
  }
});

test('Свободные вопросы и неизвестные сообщения',()=>{
  for(const [phrase,route] of [
    ['покажи пример','free'],['Хочу в закрытый канал','club'],['сколько стоит?','prices'],
    ['как записаться?','help'],['хочу с ведением','coach'],['хочу созвон','live'],
    ['нужен план','plan'],['как начать?','quiz'],['Привет!','home'],['🎈','unknown'],['','unknown']
  ])assert.equal(messageRoute(phrase),route,phrase);
});
