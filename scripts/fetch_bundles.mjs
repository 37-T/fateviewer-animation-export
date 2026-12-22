#!/usr/bin/env node
// Probe and download Atlas Academy JP Servant bundles using Node 18+ fetch.
// Usage:
//   node scripts/fetch_bundles.mjs --kit=D:/dsh/fate_export --ids=101700,9938100
//   node scripts/fetch_bundles.mjs --kit=... --ids-file=ids.txt --concurrency=6
import fs from 'node:fs';
import path from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
const args=Object.fromEntries(process.argv.slice(2).map(a=>{const m=a.match(/^--([^=]+)=(.*)$/);return m?[m[1],m[2]]:[a.replace(/^--/,''),'true'];}));
const KIT=path.resolve(args.kit||process.env.FATEVIEWER_KIT||'D:/dsh/fate_export');
const OUT=path.resolve(args.out||path.join(KIT,'work','bundles'));fs.mkdirSync(OUT,{recursive:true});
let ids=[];if(args.ids)ids=args.ids.split(',');if(args['ids-file'])ids.push(...fs.readFileSync(path.resolve(args['ids-file']),'utf8').split(/\r?\n/).map(x=>x.trim()).filter(Boolean));
ids=[...new Set(ids.map(String).filter(x=>/^\d+$/.test(x)))];if(!ids.length){console.error('No ids. Pass --ids=101700,... or --ids-file=...');process.exit(2);}
const N=parseInt(args.concurrency||'6',10);const BASE=args.base||'https://static.atlasacademy.io/JP/Servants';const status={};
async function probe(id){for(let a=0;a<3;a++){try{const r=await fetch(`${BASE}/${id}/${id}`,{method:'HEAD',signal:AbortSignal.timeout(30000)});if(r.status===200)return {ok:true,len:Number(r.headers.get('content-length')||0)};if(r.status===404)return {ok:false,status:404};if(a===2)return {ok:false,status:r.status};}catch(e){if(a===2)return {ok:false,error:String(e)};}await new Promise(r=>setTimeout(r,500*(a+1)));}return {ok:false};}
const queue=[...ids];let done=0,downloaded=0,skipped=0,failed=[];
async function worker(){for(;;){const id=queue.shift();if(!id)return;const p=await probe(id);status[id]=p;if(!p.ok){failed.push(id);}else{const f=path.join(OUT,id+'.bundle');try{if(!(fs.existsSync(f)&&fs.statSync(f).size===p.len)){const r=await fetch(`${BASE}/${id}/${id}`,{signal:AbortSignal.timeout(180000)});if(!r.ok)throw Error('HTTP '+r.status);const tmp=f+'.part';await pipeline(Readable.fromWeb(r.body),fs.createWriteStream(tmp));if(fs.statSync(tmp).size!==p.len)throw Error('size mismatch');if(fs.existsSync(f))fs.unlinkSync(f);fs.renameSync(tmp,f);downloaded++;}else skipped++;}catch(e){status[id].ok=false;status[id].error=String(e);failed.push(id);}}done++;if(done%10===0||done===ids.length)console.log(`[${done}/${ids.length}] downloaded=${downloaded} cached=${skipped} unavailable=${failed.length}`);}}
await Promise.all(Array.from({length:Math.max(1,N)},worker));
const reportPath=args.report?path.resolve(args.report):path.join(KIT,'work','bundle_probe.json');fs.mkdirSync(path.dirname(reportPath),{recursive:true});fs.writeFileSync(reportPath,JSON.stringify(status,null,2));
console.log(`DONE ids=${ids.length} downloaded=${downloaded} cached=${skipped} unavailable=${failed.length}${failed.length?' unavailable_ids='+failed.join(','):''}`);console.log('probe report: '+reportPath);process.exit(failed.length?3:0);
