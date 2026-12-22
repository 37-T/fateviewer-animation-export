// FateViewer transparent-GIF recorder.
// Requires Node 18+, playwright-core, a local FateViewer 2.4.4 build, and Chrome/Chromium.
// Environment-specific paths are configurable. --kit defaults to the author's working kit.
const http=require('http'),fs=require('fs'),path=require('path');
const args=Object.fromEntries(process.argv.slice(2).map(a=>{let m=a.match(/^--([^=]+)=(.*)$/);return m?[m[1],m[2]]:[a.replace(/^--/,''),'true'];}));
const KIT=path.resolve(args.kit||process.env.FATEVIEWER_KIT||'D:/dsh/fate_export'),WORK=path.join(KIT,'work'),EX=path.resolve(args.state||process.env.FATEVIEWER_STATE||path.join(KIT,'expansion'));
const ROOT=KIT;
const OUT=path.resolve(args.out||process.env.FATEVIEWER_OUT||path.join(KIT,'output','FateViewer_Export'));
const SITE=path.resolve(args.site||process.env.FATEVIEWER_SITE||path.join(KIT,'site'));
const BUNDLES=path.resolve(args.bundles||process.env.FATEVIEWER_BUNDLES||path.join(WORK,'bundles'));
const META=path.resolve(args.meta||process.env.FATEVIEWER_META||path.join(KIT,'meta'));
const PLAYWRIGHT=args.playwright||process.env.FATEVIEWER_PLAYWRIGHT||path.join(KIT,'browser','node_modules','playwright-core');
const CHROME_PATH=args.chrome||process.env.FATEVIEWER_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe';
let chromium=null;try{({chromium}=require(PLAYWRIGHT));}catch(e){if(args.dryrun!=='1')throw new Error('playwright-core not found at '+PLAYWRIGHT+' (use --playwright=... or install it)');}
const NW=parseInt(args.workers||'8');const stage=args.stage||'run';fs.mkdirSync(EX,{recursive:true});const LOG=path.join(EX,`record_${stage}.log`);
const logmsg=(...a)=>fs.appendFileSync(LOG,new Date().toISOString()+' '+a.join(' ')+'\n');
const TASKS_FILE=path.resolve(args.tasks||path.join(EX,'tasks.json'));
let tasks=JSON.parse(fs.readFileSync(TASKS_FILE,'utf8'));
if(args.variants)tasks=tasks.filter(t=>args.variants.split(',').includes(t.variant));if(args.keys){let s=new Set(args.keys.split(','));tasks=tasks.filter(t=>s.has(t.key));}
const ZOOM_FILE=path.resolve(args.zoom||path.join(EX,'zoom.json')),STATE_FILE=path.resolve(args.zoomstate||path.join(EX,'zoom_state.json'));
if(!fs.existsSync(ZOOM_FILE)){let z={};for(const task of tasks)for(const cat of ['idle','attack','hit'])for(const c of task.clips[cat]||[])z[`${task.key}/${cat}/${c.name}`]=Number(args.initzoom||14);fs.writeFileSync(ZOOM_FILE,JSON.stringify(z,null,1));}
const CLIPZOOM=JSON.parse(fs.readFileSync(ZOOM_FILE,'utf8'));
const STATE=fs.existsSync(STATE_FILE)?JSON.parse(fs.readFileSync(STATE_FILE,'utf8')):{};
function saveState(){fs.writeFileSync(STATE_FILE+'.tmp',JSON.stringify(STATE,null,1));fs.renameSync(STATE_FILE+'.tmp',STATE_FILE);}
const zkey=(t,cat,name)=>`${t.key}/${cat}/${name}`;
if(args.perclip==='1')tasks=tasks.filter(t=>{for(const cat of ['idle','attack','hit'])for(const c of t.clips[cat]){if(Number(CLIPZOOM[zkey(t,cat,c.name)]??0)!==Number(STATE[zkey(t,cat,c.name)]??0))return true;}return false;});
for(const t of tasks)t.dir=path.join(OUT,...t.dir.split('/'));
const MIME={'.html':'text/html','.js':'application/javascript','.wasm':'application/wasm','.css':'text/css','.png':'image/png','.ico':'image/x-icon','.data':'application/octet-stream'};
const server=http.createServer((req,res)=>{let u=decodeURIComponent(req.url.split('?')[0]);if(u==='/')u='/index.html';let p=path.join(SITE,u);if(!p.startsWith(SITE)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);return res.end('nf');}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream','Access-Control-Allow-Origin':'*'});fs.createReadStream(p).pipe(res);});
const cachedMeta={chars:fs.readFileSync(path.join(META,'basic_servant_lang_en.json')),svt:fs.readFileSync(path.join(META,'basic_svt_lang_en.json'))};
async function setupRoutes(context){await context.route('**/*',async route=>{const u=route.request().url();try{if(u.includes('api.atlasacademy.io/export/JP/basic_servant_lang_en.json'))return await route.fulfill({status:200,body:cachedMeta.chars,headers:{'Access-Control-Allow-Origin':'*'}});if(u.includes('api.atlasacademy.io/export/JP/basic_svt_lang_en.json'))return await route.fulfill({status:200,body:cachedMeta.svt,headers:{'Access-Control-Allow-Origin':'*'}});const m=u.match(/static\.atlasacademy\.io\/JP\/Servants\/(\d+)\/\d+/);if(m){const f=path.join(BUNDLES,m[1]+'.bundle');if(fs.existsSync(f))return await route.fulfill({status:200,body:fs.readFileSync(f),headers:{'Access-Control-Allow-Origin':'*'}});}if(/^https?:/.test(u)&&!u.startsWith('http://127.0.0.1'))return await route.abort();return await route.continue();}catch(e){try{await route.abort()}catch{}}});}
function simulateDefault(rs){let st=rs.map(r=>!!r.enabled);let groups={};for(let i=0;i<rs.length;i++){if(!st[i])continue;let parts=rs[i].name.split('_');if(parts.length<3)continue;(groups[parts[0]]??=[]).push(i);}for(const idxs of Object.values(groups)){let best=idxs[0],bk=rs[best].name.split('_')[2];for(const i of idxs.slice(1)){let k=rs[i].name.split('_')[2];if(k>=bk){best=i;bk=k;}}for(const i of idxs)if(i!==best)st[i]=false;}return st;}
function baseTarget(rs){let mins={};for(const r of rs){let m=r.name.match(/_level_([0-9]+(?:_[0-9]+)*)$/i);if(!m)continue;let p=r.name.split('_')[0].toLowerCase();for(const n of m[1].split('_').map(Number))mins[p]=Math.min(mins[p]??99,n);}return rs.map(r=>{let m=r.name.match(/_level_([0-9]+(?:_[0-9]+)*)$/i);if(!m)return !!r.enabled;let p=r.name.split('_')[0].toLowerCase();return m[1].split('_').map(Number).includes(mins[p]);});}
function maxTarget(rs){let mx={};for(const r of rs){let m=r.name.match(/_level_([0-9]+(?:_[0-9]+)*)$/i);if(!m)continue;let p=r.name.split('_')[0].toLowerCase();for(const n of m[1].split('_').map(Number))mx[p]=Math.max(mx[p]??0,n);}return rs.map(r=>{let m=r.name.match(/_level_([0-9]+(?:_[0-9]+)*)$/i);if(!m)return !!r.enabled;let p=r.name.split('_')[0].toLowerCase();return m[1].split('_').map(Number).includes(mx[p]);});}
function togglesFor(task){let rs=task.renderers,def=simulateDefault(rs);let target=(task.variant==='first_play'||task.variant==='monster')?baseTarget(rs):(task.variant==='third_play'?maxTarget(rs):def);let out=[];for(let i=0;i<rs.length;i++)if(!!def[i]!==!!target[i])out.push({i,name:rs[i].name,from:!!def[i],to:!!target[i]});return out;}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));async function waitUntil(fn,timeout=30000,step=100){let t=Date.now();for(;;){let v=await fn();if(v)return v;if(Date.now()-t>timeout)throw new Error('waitUntil timeout');await sleep(step);}}
class Worker{
 constructor(id){this.id=id;this.browser=null;this.context=null;this.stats={clips:0,skipped:0};}
 async init(){if(this.browser)try{await this.browser.close()}catch{}this.browser=await chromium.launch({executablePath:CHROME_PATH,headless:true,args:['--ignore-gpu-blocklist','--enable-gpu','--use-angle=d3d11','--disable-gpu-sandbox']});this.context=await this.browser.newContext({viewport:{width:1400,height:900},deviceScaleFactor:1,acceptDownloads:true});await setupRoutes(this.context);}
 async applyZoom(page,target,zs){let diff=target-zs.n;if(diff===0)return;await page.mouse.move(850,450);for(let k=0;k<Math.abs(diff);k++){await page.mouse.wheel(0,diff>0?100:-100);await sleep(55);}await sleep(420);zs.n=target;}
 async recordClip(page,task,clip,cat,stateIdx,currentIdx,logs,zs){
  let destDir=path.join(task.dir,{idle:'待机',attack:'攻击',hit:'受击'}[cat]);fs.mkdirSync(destDir,{recursive:true});let dest=path.join(destDir,clip.name+'.gif');let zk=zkey(task,cat,clip.name);let targetZoom=Number(CLIPZOOM[zk]??14);
  if(args.skipunchanged==='1'&&Number(STATE[zk]??-1)===targetZoom&&fs.existsSync(dest)&&fs.statSync(dest).size>500){this.stats.skipped++;return currentIdx;}
  if(args.overwrite!=='1'&&fs.existsSync(dest)&&fs.statSync(dest).size>500){this.stats.skipped++;return currentIdx;}
  let clicks=stateIdx-currentIdx;if(clicks<0)throw new Error('index backward');let marker=logs.length;
  for(let k=0;k<clicks;k++){await page.mouse.click(1364,32);await sleep(Math.max(55,Math.floor(170/clicks)));}
  await waitUntil(()=>{let sl=logs.slice(marker);let j=sl.lastIndexOf('----now playing----');return j>=0&&sl[j+1]===clip.name;},15000,80);await sleep(100);
  await this.applyZoom(page,targetZoom,zs);
  let t0=Date.now(),timeout=Math.max(180000,clip.frames*3500);let dlPromise=page.waitForEvent('download',{timeout});await page.mouse.click(200,185);let dl=await dlPromise,tmp=dest+'.part';await dl.saveAs(tmp);let st=fs.statSync(tmp),fd=fs.openSync(tmp,'r'),head=Buffer.alloc(6);fs.readSync(fd,head,0,6,0);fs.closeSync(fd);if(st.size<500||head.toString('ascii','0','6')!=='GIF89a'){try{fs.unlinkSync(tmp)}catch{}throw new Error('invalid gif '+clip.name+' size '+st.size+' head '+head.toString());}
  if(fs.existsSync(dest))fs.unlinkSync(dest);fs.renameSync(tmp,dest);await waitUntil(()=>logs.slice(marker).some(x=>x==='Gif saved!'),5000,100).catch(()=>{});await sleep(100);
  let el=((Date.now()-t0)/1000).toFixed(1);this.stats.clips++;STATE[zk]=targetZoom;saveState();logmsg(`CLIP_DONE\tW${this.id}\t${task.key}\t${cat}\t${clip.name}\t${clip.frames}\t${st.size}\t${el}s\tzoom=${targetZoom}`);return stateIdx;
 }
 async doTask(task){
  if(!this.browser||!this.browser.isConnected())await this.init();let page=await this.context.newPage();let logs=[];page.on('console',m=>logs.push(m.text().trim()));page.on('pageerror',e=>logs.push('PAGEERROR '+e.message));
  try{
   await page.goto(`http://127.0.0.1:${server.address().port}/index.html?id=${task.id}`,{waitUntil:'domcontentloaded',timeout:60000});await waitUntil(()=>logs.includes('----now playing----'),90000,150);await sleep(650);
   await page.mouse.click(70,880);await sleep(1100);let toggles=togglesFor(task);
   let scrolled=false;for(const tg of toggles){let y=Math.round(429+57.5*tg.i);if(tg.i>=8){if(!scrolled){await page.mouse.move(220,600);for(let k=0;k<6;k++){await page.mouse.wheel(0,100);await sleep(140);}await sleep(450);scrolled=true;}y=Math.round(429+57.5*tg.i-59);}if(y>840)logmsg(`WARN_OFFSCREEN\t${task.key}\t${tg.name}@${y}`);await page.mouse.click(24,y);await sleep(320);}
   if(scrolled){await page.mouse.move(220,600);for(let k=0;k<18;k++){await page.mouse.wheel(0,-100);await sleep(90);}await sleep(500);}
   await sleep(600);
   if(args.validate==='1'){fs.mkdirSync(EX+'/validation',{recursive:true});await page.screenshot({path:EX+'/validation/'+task.key.replace('|','_')+'.png',timeout:60000}).catch(e=>logmsg(`screenshot skipped ${task.key}`));}
   if(toggles.length)logmsg(`TOGGLES\tW${this.id}\t${task.key}\t${toggles.map(t=>t.name+':'+t.from+'->'+t.to+'@'+Math.round(429+57.5*t.i)).join(',')}`);
   let zs={n:0};let currentIdx=0;let sorted=[...new Set(task.states)].sort();let wanted=[];for(const cat of ['idle','attack','hit'])for(const c of task.clips[cat])wanted.push({...c,cat,idx:sorted.indexOf(c.name)+1});wanted=wanted.filter(w=>w.idx>0).sort((a,b)=>a.idx-b.idx);if(wanted.length!==task.clips.idle.length+task.clips.attack.length+task.clips.hit.length)logmsg(`WARN_STATE_INDEX\t${task.key}`);
   for(const w of wanted)currentIdx=await this.recordClip(page,task,w,w.cat,w.idx,currentIdx,logs,zs);
   logmsg(`TASK_DONE\tW${this.id}\t${task.key}\tnew=${this.stats.clips}\tskipped=${this.stats.skipped}`);
  }finally{try{await page.close()}catch{}}
 }
 async run(queue,fails){await this.init();while(queue.length){let t=queue.shift();try{await this.doTask(t);}catch(e){logmsg(`TASK_ERROR\tW${this.id}\t${t.key}\t${String(e).slice(0,500)}`);fails.add(t.key);try{await this.init()}catch{}}}try{await this.browser.close()}catch{}}
}
(async()=>{
 if(args.dryrun==='1'){let clips=0,frames=0;for(const t of tasks){const tg=togglesFor(t);console.log(`${t.key}\t${t.name||''}\t${t.variant}\tclips=${Object.values(t.clips).reduce((s,a)=>s+a.length,0)}\ttoggles=${tg.map(x=>x.name+':'+x.to+'@'+Math.round(429+57.5*x.i)).join(',')||'-'}`);for(const a of Object.values(t.clips)){clips+=a.length;frames+=a.reduce((s,c)=>s+c.frames,0);}}console.log(`DRY-RUN tasks=${tasks.length} clips=${clips} frames=${frames} out=${OUT}`);return;}
 await new Promise(r=>server.listen(0,'127.0.0.1',r));logmsg(`START workers=${NW} tasks=${tasks.length} stage=${stage}`);let ws=Array.from({length:NW},(_,i)=>new Worker(i));let buckets=Array.from({length:NW},()=>[]),loads=Array(NW).fill(0);let weighted=tasks.map(t=>({t,w:Object.values(t.clips).flat().reduce((s,c)=>s+c.frames,0)})).sort((a,b)=>b.w-a.w);for(const x of weighted){let mi=loads.indexOf(Math.min(...loads));buckets[mi].push(x.t);loads[mi]+=x.w;}logmsg('LOADS '+loads.join(','));let fails=new Set();await Promise.all(ws.map((w,i)=>w.run(buckets[i],fails)));logmsg(`FINISH fails=${[...fails].join(',')}`);console.log('FINISH tasks',tasks.length,'failed',[...fails]);server.close();process.exit(fails.size?2:0);})().catch(e=>{logmsg('FATAL '+e.stack);console.error(e);process.exit(1)});
