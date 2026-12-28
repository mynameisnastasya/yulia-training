// Build a single ESM Worker without a dependency on a particular package manager.
// Only the public file allowlist is served. SQL and server sources stay private.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve,dirname,extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const page=resolve(here,'..'), bot=resolve(here,'../../bot');
const output=resolve(process.argv[2]||'build/club.mjs');
const source=(...parts)=>readFileSync(resolve(...parts),'utf8');
const legacy=process.argv[3]?JSON.parse(source(process.argv[3])):{};
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.png':'image/png','.txt':'text/plain; charset=utf-8'};
function add(path,file){
  const bytes=readFileSync(file), type=types[extname(file)];
  if(!type)throw new Error('Unsupported asset '+file);
  legacy[path]={type,etag:'"'+createHash('sha256').update(bytes).digest('hex')+'"',size:bytes.length,data:bytes.toString('base64')};
}
for(const name of ['index.html','style.css','site.js','checkout/index.html','checkout/checkout.js','checkout/checkout.css']){
  add('/peach/'+name,resolve(page,name));
}
for(const dir of ['fonts','assets','cards']){
  const base=resolve(dir==='cards'?bot:page,dir);
  for(const f of readdirSync(base).sort()){
    if(!/^[\w.-]+\.(?:woff2|webp|jpg|svg|png|txt)$/i.test(f))continue;
    add((dir==='cards'?'/':'/peach/')+dir+'/'+f,resolve(base,f));
  }
}
const modules=['core','access','payments','telegram','maintain','api'];
const club=modules.map(k=>source(here,'src',k+'.mjs').replace(/^import [^\n]+$/gm,'').replace(/^export /gm,'')).join('\n');
const bundle=[
  '// Generated Worker. See peach/club/build.mjs and the corresponding source modules.',
  'const yuliaAssets = '+JSON.stringify(legacy)+';',
  source(bot,'flow.mjs'),source(bot,'handler.mjs'),
  'const club=(()=>{',club,'return {clubRoute,clubUpdate,service,adaptCard,maybeFlush};})();',
  source(here,'src','worker.mjs')
].join('\n');
mkdirSync(dirname(output),{recursive:true});
writeFileSync(output,bundle);
console.log('Built',Object.keys(legacy).length,'public files,',Buffer.byteLength(bundle),'bytes in',output);
