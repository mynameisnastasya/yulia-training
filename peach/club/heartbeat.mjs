// Optional companion process for a host without native Worker scheduled events.
// No shopper information is sent or written to logs.
const key=process.env.YULIA_MAINTENANCE_SECRET;
if(!key||key.length<32)throw new Error('Missing YULIA_MAINTENANCE_SECRET');
async function tick(){
  const r=await fetch('https://yulia-training.marsel01042002.chatgpt.site/api/club/maintenance',
    {method:'POST',headers:{authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(42000)});
  const result=await r.json();
  if(!r.ok)throw new Error(result.problem || result.issues?.join(',') || 'maintenance_failed');
  return result;
}
do{
  let pause=60000;
  try{
    const {processed,more}=await tick();
    if(more)pause=2500;
    console.log(new Date().toISOString(),'ok',processed);
  }
  catch(error){console.error(new Date().toISOString(),'maintenance failed',error.message);if(process.argv.includes('--once'))process.exitCode=1;}
  if(process.argv.includes('--once'))break;
  await new Promise(resolve=>setTimeout(resolve,pause));
}while(true);
