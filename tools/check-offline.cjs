'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http'), crypto = require('node:crypto');
const { chromium } = require('playwright');
const site = path.resolve(process.argv[2]), manifest = JSON.parse(fs.readFileSync(path.join(site,'offline-manifest.json')));
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
assert.equal(manifest.version, hash(JSON.stringify(manifest.files)));
assert.equal(manifest.totalBytes,manifest.files.reduce((n,f)=>n+f.bytes,0));
for(const f of manifest.files){const bytes=fs.readFileSync(path.join(site,f.path));assert.equal(bytes.length,f.bytes);assert.equal(hash(bytes),f.sha256);}
const fixture = `<!doctype html><iframe id="game" style="width:95vw;height:90vh;border:0"></iframe><script>
window.mode='manual'; window.exitSeen=false;
window.launch=(version,profile)=>document.querySelector('iframe').src='/broom/?hubOffline=1&hubOfflineVersion='+version+'&hubProfile='+profile;
addEventListener('message',e=>{
 const f=document.querySelector('iframe');if(e.source!==f.contentWindow)return;
 const reply=(type,settings)=>f.contentWindow.postMessage({type,settings},location.origin);
 switch(e.data?.type){
 case 'narbe-scan-settings-request':reply('narbe-scan-settings-changed',{autoScan:mode==='auto',autoInput:'single',scanInterval:1000,parking:'off',waitForSpeech:false,spaceBrake:false,inputSensitivity:50});break;
 case 'narbe-voice-settings-request':reply('narbe-voice-settings-changed',{ttsEnabled:false});break;
 case 'switch-hub-display-settings-request':reply('switch-hub-display-settings-changed',{reducedMotion:true});break;
 }
 if(e.data?.action==='focusBackButton'){window.exitSeen=true;f.removeAttribute('src')}
});
</script>`;
const fixtureWorker = `self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open('test-hub-shell');await c.add('/switch/');await self.skipWaiting()})()));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(caches.match('/switch/'))})`;
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.webp':'image/webp'};
let gameNetwork=0;const requests=[];
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),p=url.pathname;
 if(p==='/switch/'){res.setHeader('content-type','text/html');return res.end(fixture)}
 if(p==='/switch/worker.js'){res.setHeader('content-type','text/javascript');return res.end(fixtureWorker)}
 if(!p.startsWith('/broom/')){res.statusCode=404;return res.end()}
 if(p!='/broom/offline-worker.js'){gameNetwork++;requests.push(p)}
 const rel=decodeURIComponent(p.slice(7))||'index.html',file=path.join(site,rel);
 if(!file.startsWith(site+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end()}
 res.setHeader('content-type',types[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));
});
const profile='a'.repeat(32),key='switch-hub-save-v1:'+profile+':broom:progress';
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch(process.env.CHECK_BROWSER?{executablePath:process.env.CHECK_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']}:{});
 const context=await browser.newContext({viewport:{width:1366,height:768},reducedMotion:'reduce'});
 let page=await context.newPage();await page.goto(origin+'/switch/');
 const installed=await page.evaluate(async()=>{
   const m=await (await fetch('/broom/offline-manifest.json')).json();
   const reg=await navigator.serviceWorker.register('/broom/offline-worker.js',{scope:'/broom/'});
   await new Promise((resolve,reject)=>{const check=()=>reg.active?.state==='activated'?resolve():setTimeout(check,50);check();setTimeout(()=>reject(Error('worker activation timed out')),10000)});
   await navigator.serviceWorker.register('/switch/worker.js',{scope:'/switch/'});
   const name='switch-hub-offline-v1:'+m.gameId+':'+m.version,cache=await caches.open(name);
   for(const f of m.files){const url=new URL('/broom/'+f.path,location.origin);const r=await fetch(url);const bytes=await r.clone().arrayBuffer();const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');if(!r.ok||bytes.byteLength!==f.bytes||digest!==f.sha256)throw Error('bad resource '+f.path);await cache.put(url,r)}
   // Deliberately inject unlisted cached response to verify whitelist, not merely cache presence.
   await cache.put('/broom/unlisted.txt',new Response('not part of release'));
   const meta=await caches.open('switch-hub-offline-meta-v1');
   await meta.put('/broom/offline-installed.json',new Response(JSON.stringify({...m,cacheName:name,game:{id:m.gameId}})));
   await navigator.serviceWorker.ready;return name;
 });
 // First ever play is offline: no game page has been opened yet.
 await page.waitForTimeout(500);const count=gameNetwork;await context.setOffline(true);
 const launch=async(mode,version=manifest.version)=>{await page.evaluate(({mode,version,profile})=>{window.mode=mode;window.exitSeen=false;launch(version,profile)},{mode,version,profile});return page.frameLocator('#game')};
 let frame=await launch('manual');await frame.locator('h1').waitFor();assert.match(await frame.locator('h1').textContent(),/Broom/);
 await frame.locator('h1').click();
 const select=async(label,auto=false)=>{const chosen=frame.locator('.scan-hi');for(let i=0;i<80;i++){if(await chosen.count()&& (await chosen.innerText()).replace(/\s+/g,' ').trim().startsWith(label)){await page.keyboard.press('Enter',{delay:20});await page.waitForTimeout(120);return;}if(!auto)await page.keyboard.press('Space',{delay:20});await page.waitForTimeout(auto?300:100)}throw Error('Unreachable: '+label+' on '+await frame.locator('h1').textContent())};
 for(const label of ['Play','2 Gap','Fetch','Stop','Run'])await select(label);
 await frame.getByRole('button',{name:'Next room'}).waitFor({timeout:40000});
 const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);assert(saved.done.includes('topped-up'));
 const gameFrame=page.frames().find(f=>f.url().includes('/broom/'));
 assert.equal(await gameFrame.evaluate(async()=> (await fetch('unlisted.txt')).status),503);
 assert.equal(await gameFrame.evaluate(async()=> (await fetch('css/game.css?cache-bust=1')).status),200);
 assert.equal(gameNetwork,count,'offline game never reached server: '+requests.slice(count));
 const cdp=await context.newCDPSession(page);await cdp.send('ServiceWorker.enable');await cdp.send('ServiceWorker.stopAllWorkers');await cdp.detach();await page.close();
 page=await context.newPage();await page.goto(origin+'/switch/');frame=await launch('auto');await frame.locator('h1').waitFor();await frame.locator('h1').click();await select('Continue',true);
 assert.match(await frame.locator('h1').textContent(),/Room 2/);
 await select('Menu',true);await select('Return to hub',true);await page.waitForFunction(()=>window.exitSeen);
 // Stale and missing pins fail closed; missing file never reaches network.
 frame=await launch('manual','f'.repeat(64));await frame.getByText(/downloaded game is incomplete/).waitFor();
 await page.evaluate(async name=>{await (await caches.open(name)).delete('/broom/index.html')},installed);
 frame=await launch('manual');await frame.getByText(/downloaded game is incomplete/).waitFor();
 assert.equal(gameNetwork,count);
 await context.setOffline(false);
 // After first offline launch, normal online navigation must still ignore a missing cache entry.
 const online=await context.newPage(),beforeOnline=gameNetwork;await online.goto(origin+'/broom/');assert(gameNetwork>beforeOnline);await online.locator('h1').waitFor();await online.close();
 console.log('Offline checks passed: verified manifest, normal network play, offline two-switch solve, persisted one-switch resume after close/reopen, return to fixture, stale pin/unlisted/missing cache rejection.');
 }finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
