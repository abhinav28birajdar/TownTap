import { performance } from 'node:perf_hooks';
const origin=process.env.TOWNTAP_MEDIA_ORIGIN;
if(!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.appwrite\.run$/.test(origin??''))throw Error('Set the approved Appwrite media origin.');
const start=performance.now();
let healthy=false;
try{
  const response=await fetch(origin+'/health',{redirect:'error',signal:AbortSignal.timeout(12000)});
  healthy=response.ok&&(await response.json()).status==='ok';
}catch{/* Report only the outcome. URLs and response bodies may contain private data. */}
console.log(JSON.stringify({service:'townTapTables',healthy,elapsedMs:Math.round(performance.now()-start),at:new Date().toISOString()}));
if(!healthy)process.exitCode=1;
