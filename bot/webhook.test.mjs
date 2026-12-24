import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {default:worker}=await import(pathToFileURL(resolve(process.argv[2]||'../gen/worker/index.js')));
const origin='https://example.org', env={YULIA_BOT_KEY:'123:fake', YULIA_WEBHOOK_SECRET:'test-local'};
let calls=[];
globalThis.fetch=async(url,opts)=>{
 const method=url.split('/').pop();const json=opts.body instanceof FormData?Object.fromEntries(opts.body.entries()):JSON.parse(opts.body);
 calls.push({method,json});
 if(json.cover)assert(json.cover.size>30000);
 return Response.json({ok:true,result:method==='answerCallbackQuery'?true:{photo:[{file_id:'abc'}]}})
};
const test=(update,headers={'x-telegram-bot-api-secret-token':'test-local'})=>worker.fetch(new Request(origin+'/telegram',{method:'POST',body:JSON.stringify({update_id:1,...update}),headers}),env,{waitUntil:p=>p});
const user={id:345,is_bot:false},bot={id:123,is_bot:true},message={message_id:8,from:user,chat:{type:'private',id:345},text:'/start site'};
assert.equal((await test({message},{})).status,403);
assert.equal((await test({message},{'x-telegram-bot-api-secret-token':'bad-secret'})).status,403);
assert.equal((await test({message:{...message,chat:{type:'group',id:345}}})).status,200);
assert.equal(calls.length,0);
assert.equal((await test({message})).status,200);
assert.equal(calls[0].method,'sendPhoto');
assert.match(calls[0].json.caption,/Привет, я Юля/);
const cb=data=>({callback_query:{id:'c',data,from:user,message:{...message,from:bot,photo:[{}]}}});
for(const action of ['club','order_club','home','quiz','quiz_1','quiz_1_2','plan_1_2','order_plan_1_2']){
 assert.equal((await test(cb(action))).status,200);
 assert.equal(calls.at(-2).method,'answerCallbackQuery');
 assert.equal(calls.at(-1).method,'editMessageMedia');
}
assert.match(calls.at(-1).json.reply_markup.inline_keyboard[0][0].copy_text.text,/в зале.*сильнее/);
for(const plan of ['club','plan','live','coach'])for(let v=0;v<3;v++)for(let g=0;g<5;g++){
 await test({message:{...message,text:'/start '+plan+'_'+v+'_'+g}});
 const r=calls.at(-1);
 assert.equal(r.method,'sendPhoto');
 const markup=typeof r.json.reply_markup==='string'?JSON.parse(r.json.reply_markup):r.json.reply_markup;
 assert(markup.inline_keyboard[0][0].copy_text.text.length<=256);
}
for(const p of ['/','/cards/club.jpg','/img/yulia.webp','/config.js','/scene.js','/mesh.js','/vendor/three.module.min.js','/fonts/onest-cyrillic-wght-normal.woff2'])assert.equal((await worker.fetch(new Request(origin+p),env,{})).status,200);
for(const p of ['/.token','/worker/index.js','/.openai/hosting.json','/server/index.js','/handler.mjs','/flow.mjs'])assert.equal((await worker.fetch(new Request(origin+p),env,{})).status,404);
globalThis.fetch=async()=>{throw Error('Offline')};
assert.equal((await (await test({message})).json()).method,'sendPhoto');
console.log('Worker tests passed. Private chats, callback transitions, 60 quiz links, bad secrets, static assets and fallback.')
