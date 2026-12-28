function decodeBytes(data) {
  if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(data);
  const raw=atob(data), bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes;
}
function cardBytes(key){return decodeBytes(yuliaAssets['/cards/'+key+'.jpg'].data);}
async function handle(request,env,ctx){
  const url=new URL(request.url);
  const path=url.pathname,method=request.method;
  if(path==='/telegram'){
    if(method!=='POST')return new Response(null,{status:405,headers:{allow:'POST'}});
    return handleWebhook(request,env,ctx,club);
  }
  const endpoint=await club.clubRoute(request,env,ctx);
  if(endpoint)return endpoint;
  if(method!=='GET'&&method!=='HEAD')return new Response(null,{status:405,headers:{allow:'GET, HEAD'}});
  if(path==='/peach'||path==='/peach/checkout'||(path==='/'&&!yuliaAssets['/index.html'])){
    return new Response(null,{status:302,headers:{location:(path==='/'?'/peach/':path+'/')+url.search}});
  }
  const file=path.endsWith('/')?path+'index.html':path;
  const asset=yuliaAssets[file];
  if(!asset||!asset.type)return new Response('Not found',{status:404});
  if(path.startsWith('/peach/')&&asset.type.startsWith('text/html')&&ctx?.waitUntil)ctx.waitUntil(club.maybeFlush(env));
  const headers=new Headers({'content-type':asset.type,'etag':asset.etag,
    'cache-control':'public,max-age=0,must-revalidate','x-content-type-options':'nosniff',
    'referrer-policy':'no-referrer','permissions-policy':'camera=(), microphone=(), geolocation=()'});
  if(path.startsWith('/peach/checkout/')){
    headers.set('x-frame-options','DENY');
    headers.set('cache-control','no-store');
    headers.set('content-security-policy',"frame-ancestors 'none'; base-uri 'none'; object-src 'none'; script-src 'self' https://yookassa.ru https://*.yookassa.ru https://yoomoney.ru https://*.yoomoney.ru");
  }
  if(request.headers.get('if-none-match')===asset.etag&&!path.startsWith('/peach/checkout/'))return new Response(null,{status:304,headers});
  headers.set('content-length',String(asset.size));
  return new Response(method==='HEAD'?null:decodeBytes(asset.data),{headers});
}
export default {
  async fetch(request,env,ctx){
    try{return await handle(request,env,ctx);}
    catch{return new Response('Service unavailable',{status:503,headers:{'Cache-Control':'no-store'}});}
  },
  async scheduled(_,env,ctx){ctx.waitUntil(club.service(env));}
};
