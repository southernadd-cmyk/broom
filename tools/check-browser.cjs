// Plays the game in a real browser with switch key presses, and checks the layout at many sizes.
// node tools/check-browser.cjs [folder whose node_modules has playwright and axe-core]
// CHECK_BROWSER can name another Chromium program to use.
'use strict';
const path = require('path'), { spawn } = require('child_process'), { createRequire } = require('module');
const from = createRequire(path.resolve(process.argv[2] || path.join(__dirname, '../../switch'), 'x.js'));
const { chromium } = from('playwright'), axe = from.resolve('axe-core/axe.min.js');
const { ROOMS, CHAPTERS } = require('../js/rooms.js'), SOLUTIONS = require('../tests/solutions.cjs'), R = require('../js/rules.js');
const PORT = Number(process.env.CHECK_PORT) || 8155, URL = `http://localhost:${PORT}/`, failures = [], ok = (c, m) => { if (!c) { failures.push(m); console.log('  FAIL ' + m); } };
const quiet = { voice: { enabled: false }, audio: { effects: false } };
const solved = (n, spells = {}) => ({ version: 1, rules: ['loop', 'mirror'], done: ROOMS.slice(0, n).map(r => r.id), current: ROOMS[Math.min(n, ROOMS.length - 1)].id, spells });

async function open(browser, { size = [1280, 720], prefs = quiet, progress, master, practice, display, motion = 'reduce', url = URL, localVoice = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, reducedMotion: motion }), page = await ctx.newPage();
  if (localVoice) await page.addInitScript(() => {
    Object.defineProperty(speechSynthesis,'getVoices',{value:()=>[{name:'Test local voice',lang:'en-GB',localService:true}]});
    Object.defineProperty(speechSynthesis,'speak',{value:u=>setTimeout(()=>u.onend?.(),5)});
  });
  page.on('pageerror', e => ok(false, 'page error: ' + e.message)); page.on('console', m => { if (m.type() === 'error') ok(false, 'console: ' + m.text()); });
  await page.goto(URL + 'favicon.svg'); await page.evaluate(s => { for (const k in s) if (s[k]) localStorage.setItem('broom-' + k, JSON.stringify(s[k])); }, { prefs, progress, master, practice, display });
  await page.goto(url); await page.evaluate(() => document.fonts.ready); if (url === URL) await page.waitForSelector('.btn');
  return page;
}
const lit = p => p.evaluate(() => { const e = document.querySelector('.scan-hi'); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; });
const status = p => p.textContent('#status'), title = p => p.textContent('h1'), next = p => p.evaluate(() => { const e = document.querySelector('.next .no'); return e && Number(e.textContent); });
const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('broom-progress')));
const click = (p, start) => p.evaluate(s => { const all = [...document.querySelectorAll('button:not([disabled])')], words = b => b.innerText.replace(/\s+/g, ' ').trim(), b = all.find(b => words(b) === s) || all.find(b => words(b).startsWith(s)); if (!b) throw new Error('no button ' + s + ' on ' + document.querySelector('h1').textContent); b.click(); }, start);

// Two switches: tap Space until the choice is lit, then Enter. Counts every press.
const tap = async (p, k) => { await p.keyboard.down(k); await p.waitForTimeout(8); await p.keyboard.up(k); await p.waitForTimeout(55); p.presses = (p.presses || 0) + 1; };
async function choose(p, start) {
  for (let i = 0; i < 24; i++) { const at = await lit(p); if (at && at.startsWith(start)) { await tap(p, 'Enter'); return; } await tap(p, 'Space'); }
  throw new Error('could not reach "' + start + '" on ' + await title(p));
}
const LABEL = { fetch: 'Fetch', pour: 'Pour', left: 'Left', right: 'Right', stop: 'Stop' };

const FULL = Object.fromEntries(ROOMS.map(r => [r.id, SOLUTIONS[r.id].split(' ')]));
const strip = p => p.evaluate(() => [...document.querySelectorAll('#strip b')].map(b => b.textContent).join(' '));
// Run ends by itself, and then ignores presses for a moment.
const ran = async p => { await p.waitForFunction(() => !document.querySelector('#choices').textContent.startsWith('Pause'), null, { timeout: 40000 }); await p.waitForTimeout(500); };

const jobs = {
  async 'main menu offline notices and seven choices fit'(b) {
    for (const size of [[1752,720],[1752,690],[1595,650],[1404,566],[1280,666],[853,372],[390,790],[360,586]]) for (const text of [false,true]) {
      for (const offline of [false,true]) {
        const p=await open(b,{size,display:{text},progress:solved(19),prefs:{...quiet,scan:{mode:'manual'}},url:URL+(offline?'?hubOffline=1':''),localVoice:true});
        await p.waitForSelector('.btn');
        const layout=()=>p.evaluate(()=>{
          const box=e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right}};
          const items=[...document.querySelectorAll('#choices button')], selectors=['#screen-title','#title-scan-status','#body',...items.map(e=>'[data-action="'+e.dataset.action+'"]')];
          if(!document.getElementById('title-voice-status').hidden)selectors.splice(2,0,'#title-voice-status');
          const boxes=selectors.map(s=>box(document.querySelector(s)));
          return {boxes,ids:items.map(e=>e.dataset.action).join(' '),label:items[0].innerText,voice:document.getElementById('title-voice-status').innerText,oldBar:getComputedStyle(document.getElementById('bar')).display,overlap:boxes.some((a,i)=>boxes.slice(i+1).some(b=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1)),clipped:[...items,document.querySelector('h1'),document.querySelector('#title-notices')].some(e=>e.scrollWidth>e.clientWidth+1)};
        });
        const before=await layout(), tag=size.join('x')+(text?' large':'')+(offline?' offline':' online');
        ok(before.ids==='play rooms practice how settings credits exit'&&before.label==='Continue: room 20','unchanged menu and save at '+tag);
        ok(before.boxes.every(r=>r.top>=-1&&r.bottom<=size[1]+1&&r.left>=-1&&r.right<=size[0]+1)&&!before.overlap&&!before.clipped,'title, notices and all seven choices fit '+tag);
        ok(before.oldBar==='none','old overlay is not visible '+tag);
        ok(offline?before.voice==='Offline device voice (may vary)':before.voice==='','correct voice notice '+tag);
        await tap(p,'Enter');ok(await title(p)==='Broom, Stop!'&&await lit(p)===null,'blank Select stays neutral '+tag);
        await tap(p,'Space');const after=await layout();ok(await lit(p)==='Continue: room 20'&&JSON.stringify(before.boxes)===JSON.stringify(after.boxes),'first Next highlights Continue without layout movement '+tag);
        await p.context().close();
      }
    }
  },
  async 'workshop lectern preserves choices and board'(b) {
    for (const size of [[1366,768],[1280,720],[853,426],[390,844],[320,568]]) {
      const p = await open(b,{size,prefs:{...quiet,scan:{mode:'manual'}}});
      await choose(p,'Play');
      const layout = () => p.evaluate(() => {
        const rect=id=>document.getElementById(id).getBoundingClientRect().toJSON(),
          ids=['head','lanes','say','strip','choices'], boxes=Object.fromEntries(ids.map(id=>[id,rect(id)]));
        const overlaps=[];
        for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
          const a=boxes[ids[i]],b=boxes[ids[j]];
          if(a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1)overlaps.push(ids[i]+'/'+ids[j]);
        }
        return {boxes,overlaps,actions:[...document.querySelectorAll('#choices button')].map(e=>e.dataset.action),gaps:[...document.querySelectorAll('#strip button')].map(e=>e.textContent.trim()),width:document.documentElement.scrollWidth};
      });
      const before=await layout(), save=JSON.stringify(await saved(p));
      ok(before.actions.join(' ')==='run step menu','same three room controls at '+size);
      ok(before.gaps.length===2,'exactly two editable gaps at '+size);
      ok(before.overlaps.length===0&&before.width<=size[0]+1,'room fits without overlap at '+size);
      if(size[0]>=1200){
        ok(before.boxes.say.right<=before.boxes.strip.left+1,'apprentice note lives beside the spell rack at '+size);
        ok(before.boxes.lanes.height>size[1]*.5,'the stage owns most of the display at '+size);
      }
      await choose(p,'2 Gap');
      const picker=await layout();
      ok(picker.actions.join(' ')==='fetch pour left right stop back','original word and Back order at '+size);
      ok(picker.overlaps.length===0&&picker.width<=size[0]+1,'word rack fits at '+size);
      ok(JSON.stringify(await saved(p))===save,'opening picker does not change progress at '+size);
      if(size[0]>=1200)ok(Math.abs(picker.boxes.lanes.height-before.boxes.lanes.height)<=2,'room does not jump on entering picker at '+size);
      ok(await p.evaluate(()=>getComputedStyle(document.querySelector('.scan-hi')).boxShadow.includes('rgb(255, 210, 63)')),'selected rune has a clear highlight at '+size);
      await choose(p,'Fetch');await choose(p,'Stop');
      ok(await strip(p)==='Pour Fetch Pour Stop','rune selection writes the actual spell at '+size);
      await choose(p,'Step');ok(await next(p)===2,'Step runs only one real word at '+size);
      await choose(p,'Undo');ok(await next(p)===1,'Undo restores first word at '+size);
      if(size[0]===1366){await choose(p,'Run');await ran(p);ok(await title(p)==='Room solved!','same puzzle is solved through new lectern');}
      await p.context().close();
    }
  },
  async 'master challenges switch save and return'(b) {
    const campaign = solved(3, FULL), p = await open(b, {progress: campaign, prefs:{ ...quiet, scan:{mode:'manual'} }});
    const original = await saved(p);
    await choose(p,'Choose a room'); await choose(p,'Master challenges');
    ok(await title(p) === 'Master challenges','Master menu reachable by switches');
    ok(await p.locator('.btn[disabled]').count() === 3,'only mastered original room unlocked');
    await choose(p,'Next challenges');
    ok(await p.locator('.btn[disabled]').count() === 4,'advanced variants are locked before their original rooms');
    await choose(p,'Previous challenges'); await choose(p,'A different delivery'); ok(await title(p)==='Master: A different delivery','Master room opens');
    ok(await strip(p)==='Gap Right Gap Gap Gap Stop','one extra sealed word removed');
    await choose(p,'1 Gap'); await choose(p,'Right');
    await p.reload(); await p.waitForSelector('.btn'); await choose(p,'Choose a room'); await choose(p,'Master challenges'); await choose(p,'A different delivery');
    ok(await strip(p)==='Right Right Gap Gap Gap Stop','unfinished challenge restored independently');
    await choose(p,'3 Gap'); await choose(p,'Pour'); await choose(p,'Left'); await choose(p,'Pour');
    await choose(p,'Run'); await ran(p);
    ok(await title(p)==='Master challenge solved!','unique variant solved on real game UI');
    ok(JSON.stringify(await saved(p))===JSON.stringify(original),'original campaign remains byte-for-byte unchanged');
    const master=await p.evaluate(()=>JSON.parse(localStorage.getItem('broom-master')));
    ok(master.done.includes('master-staggered'),'Master completion persisted separately');
    await choose(p,'Master challenges'); ok(/Solved/.test(await p.locator('.btn').filter({hasText:'A different delivery'}).innerText()),'Master list shows solved');
    await choose(p,'Back'); await choose(p,'Back'); ok((await p.innerText('#choices')).includes('Continue: room 4'),'campaign continue preserved');
    await p.context().close();
    const qAuto=await open(b,{progress:campaign,master:{version:1,done:[],spells:{'master-staggered':['right','right','pour','left','pour','stop']}},prefs:{...quiet,scan:{mode:'auto',interval:1000}}});
    const autoChoose=async label=>{
      await qAuto.waitForFunction(s=>document.querySelector('.scan-hi')?.innerText.replace(/\s+/g,' ').trim().startsWith(s),label,{timeout:20000});
      await tap(qAuto,'Space');
    };
    await autoChoose('Choose a room');await autoChoose('Master challenges');await autoChoose('A different delivery');await autoChoose('Run');await ran(qAuto);
    ok(await title(qAuto)==='Master challenge solved!','one switch alone solves a restored Master challenge');
    await qAuto.context().close();
    for(const [size,text] of [[[1366,768],false],[[1024,600],false],[[1024,600],true],[[844,390],false],[[844,390],true],[[390,844],false],[[360,640],false],[[320,568],false]]){
      const q=await open(b,{size,progress:solved(42),display:{text},prefs:{...quiet,scan:{mode:'manual'}}});
      await click(q,'Choose a room');
      ok(await q.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1),'chapter menu fits '+size);
      await click(q,'Master challenges');
      const fits=await q.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('.btn')].every(e=>e.getBoundingClientRect().bottom<=innerHeight+1));
      ok(fits,'Master menu fits '+size);
      await click(q,'Next challenges');
      ok(await q.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('.btn')].every(e=>e.getBoundingClientRect().bottom<=innerHeight+1&&e.scrollWidth<=e.clientWidth+1)), 'advanced Master menu fits '+size+' large text '+text);
      await click(q,'Previous challenges'); await click(q,'A different delivery');
      ok(await q.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1),'Master room fits '+size);
      await q.context().close();
    }
  },
  async 'advanced master challenges campaign and save isolation'(b) {
    const campaign=solved(42,FULL), id='master-last-word', answer=['right','fetch','left','fetch','pour','right'];
    const master={version:1,done:['master-staggered'],spells:{'master-staggered':['right','right','pour','left','pour','stop']}};
    const p=await open(b,{progress:campaign,master,prefs:{...quiet,scan:{mode:'manual'}}});
    const original=JSON.stringify(await saved(p));
    await choose(p,'Choose a room'); await choose(p,'Master challenges'); await choose(p,'Next challenges');
    ok((await p.innerText('#choices')).includes('Across the workshop'),'second page exposes combined loop and mirror challenge');
    await choose(p,'Across the workshop');
    ok((await strip(p)).startsWith('Gap Gap Gap Gap Gap Gap Round 1'),'all six words missing');
    ok(await p.locator('.lane .who').filter({hasText:'backwards'}).count()===1,'advanced challenge has mirrored Twig');
    await choose(p,'1 Gap'); await choose(p,'Right');
    await p.reload(); await p.waitForSelector('.btn');
    await choose(p,'Choose a room'); await choose(p,'Master challenges'); await choose(p,'Next challenges'); await choose(p,'Across the workshop');
    ok((await strip(p)).startsWith('Right Gap Gap Gap Gap Gap'),'new Master spell restored');
    await choose(p,'2 Gap'); ok(await p.locator('#choices button').filter({hasText:'Stop'}).count()===0,'no Stop in loop variant');
    for(const word of answer.slice(1)) await choose(p,LABEL[word]);
    await choose(p,'Run'); await ran(p);
    ok(await title(p)==='Master challenge solved!'&&(await strip(p)).includes('Round 2'),'combined variant solved through the game');
    await choose(p,'Master challenges');
    ok((await p.innerText('#body')).includes('Page 2 of 2'),'return stays on advanced page');
    ok(/Solved/.test(await p.locator('.btn').filter({hasText:'Across the workshop'}).innerText()),'new Master shows solved');
    const after=await p.evaluate(()=>JSON.parse(localStorage.getItem('broom-master')));
    ok(after.done.includes(id)&&after.done.includes('master-staggered'),'new and prior challenge completions preserved');
    ok(JSON.stringify(await saved(p))===original,'story save remains byte-for-byte unchanged');
    await p.context().close();

    const qAuto=await open(b,{size:[390,844],progress:campaign,
      master:{...master,spells:{...master.spells,[id]:answer}},prefs:{...quiet,scan:{mode:'auto',interval:1000}}});
    const autoChoose=async label=>{
      await qAuto.waitForFunction(s=>document.querySelector('.scan-hi')?.innerText.replace(/\s+/g,' ').trim().startsWith(s),label,{timeout:20000});
      await tap(qAuto,'Space');
    };
    await autoChoose('Choose a room'); await autoChoose('Master challenges'); await autoChoose('Next challenges'); await autoChoose('Across the workshop'); await autoChoose('Run'); await ran(qAuto);
    ok(await title(qAuto)==='Master challenge solved!','one switch alone completes advanced Master');
    await qAuto.context().close();
  },
  async 'advanced practice switch solve and isolated save'(b) {
    const campaign=solved(3,FULL), master={version:1,done:[],spells:{}};
    const p=await open(b,{progress:campaign,master,prefs:{...quiet,scan:{mode:'manual'}}});
    const original=JSON.stringify(await saved(p)), originalMaster=await p.evaluate(()=>localStorage.getItem('broom-master'));
    await choose(p,'Practice rules');ok(await title(p)==='Practice rules','practice opens directly from title');
    await choose(p,'Twice round');ok(await title(p)==='Practice: Twice round','loop practice opens without story unlock');
    ok((await strip(p)).startsWith('Left Gap Gap Pour Round 1'),'loop has sealed first and last words');
    await choose(p,'2 Gap');await choose(p,'Fetch');
    await p.reload();await p.waitForSelector('.btn');await choose(p,'Practice rules');await choose(p,'Twice round');
    ok((await strip(p)).startsWith('Left Fetch Gap Pour'),'unfinished practice spell reloads');
    await choose(p,'3 Gap');ok(await p.locator('#choices button').filter({hasText:'Stop'}).count()===0,'loop picker has no Stop');
    await choose(p,'Right');await choose(p,'Run');await ran(p);
    ok(await title(p)==='Practice solved!'&&(await strip(p)).includes('Round 2'),'loop solved in two actual rounds');
    await choose(p,'Practice rules');await choose(p,'Opposite directions');
    ok(await p.locator('.lane .who').filter({hasText:'backwards'}).count()===1,'one mirrored broom labelled');
    await choose(p,'1 Gap');await choose(p,'Left');await choose(p,'Fetch');await choose(p,'Right');await choose(p,'Run');await ran(p);
    ok(await title(p)==='Practice solved!','mirror solved on actual rules');
    const practice=await p.evaluate(()=>JSON.parse(localStorage.getItem('broom-practice')));
    ok(practice.done.length===2&&practice.done.includes('practice-mirror'),'both practice completions saved');
    ok(JSON.stringify(await saved(p))===original,'campaign remains unchanged');
    ok(await p.evaluate(()=>localStorage.getItem('broom-master'))===originalMaster,'Master save remains unchanged');
    await choose(p,'Practice rules');await choose(p,'Back');ok((await p.innerText('#choices')).includes('Continue: room 4'),'campaign selection unchanged');
    await p.context().close();
    const qAuto=await open(b,{practice:{version:1,done:[],spells:{'practice-loop':['left','fetch','right','pour']}},prefs:{...quiet,scan:{mode:'auto',interval:1000}}});
    const autoChoose=async label=>{
      await qAuto.waitForFunction(s=>document.querySelector('.scan-hi')?.innerText.replace(/\s+/g,' ').trim().startsWith(s),label,{timeout:20000});
      await tap(qAuto,'Space');
    };
    await autoChoose('Practice rules');await autoChoose('Twice round');await autoChoose('Run');await ran(qAuto);
    ok(await title(qAuto)==='Practice solved!','one switch solves saved practice');
    ok(await saved(qAuto)===null,'fresh practice does not create story save');
    await qAuto.context().close();
    for(const [size,text] of [[[1366,768],false],[[1024,600],true],[[844,390],false],[[844,390],true],[[390,844],false],[[320,568],false],[[320,568],true]]){
      const q=await open(b,{size,display:{text},prefs:{...quiet,scan:{mode:'manual'}}});
      const fits=()=>q.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('.btn')].every(e=>e.getBoundingClientRect().bottom<=innerHeight+1));
      ok(await fits(),'title fits with practice entry '+size+' '+text);
      await click(q,'Practice rules');ok(await fits(),'practice list fits '+size+' '+text);
      await click(q,'Opposite directions');ok(await fits(),'practice room fits '+size+' '+text);
      await q.context().close();
    }
  },
  async 'the highlight is always plain to see'(b) {
    for (const contrast of [false, true]) {
      const p = await open(b, { display: { contrast }, prefs: { ...quiet, scan: { mode: 'manual' } } });
      const seen = async where => { ok(await p.evaluate(() => { const e = document.querySelector('.scan-hi'); return !!e && getComputedStyle(e).boxShadow.includes('rgb(255, 210, 63)'); }), 'the highlight shows on ' + where + (contrast ? ' in high contrast' : '')); };
      await tap(p, 'Space'); await seen('a menu'); await click(p, 'Play'); await seen('a gap'); await click(p, '2'); await seen('a word'); await click(p, 'Back'); await click(p, 'Step'); await seen('Step'); await click(p, 'Step'); await seen('the gap the spell stopped at'); await click(p, '2'); await click(p, 'Fetch'); await click(p, 'Stop'); await seen('Run'); await click(p, 'Run'); await seen('Pause');
      await p.context().close();
    }
  },
  async 'one switch solves room 1 after a flood'(b) {
    const p = await open(b, { prefs: { ...quiet, scan: { mode: 'auto', interval: 2000 } } });
    const wait = async start => { await p.waitForFunction(s => { const e = document.querySelector('.scan-hi'); return e && e.innerText.replace(/\s+/g, ' ').trim().startsWith(s); }, start, { timeout: 15000 }); await tap(p, 'Enter'); };
    await wait('Play'); await wait('2 Gap'); await wait('Fetch'); await wait('Fetch'); ok(await lit(p) === 'Run', 'Run is lit when the gaps are full'); await wait('Run'); await ran(p);
    ok(/made Bristle spill/.test(await status(p)), 'without Stop, the brooms flood'); ok(await title(p) === 'The floor is flooded!' && await lit(p) === 'Continue' && await p.locator('button').count() === 1, 'a flood has a message and one choice');
    await wait('Continue'); ok(await lit(p) === '4 Fetch' && await next(p) === 1 && await strip(p) === 'Pour Fetch Pour Fetch', 'Continue goes back to the spell, with the brooms at the start');
    await wait('4 Fetch'); await wait('Stop'); await wait('Run'); await ran(p);
    ok(/It worked/.test(await status(p)), 'room 1 is won with one switch'); await p.waitForFunction(() => document.querySelector('.scan-hi')?.innerText.trim() === 'Next room', null, { timeout: 15000 });
  },
  async 'one switch: Space alone chooses, on every screen'(b) {
    const p = await open(b, { prefs: { ...quiet, scan: { mode: 'auto', interval: 1000 } } });
    const wait = async start => { await p.waitForFunction(s => { const e = document.querySelector('.scan-hi'); return e && e.innerText.replace(/\s+/g, ' ').trim().startsWith(s); }, start, { timeout: 20000 }); await tap(p, 'Space'); };
    await wait('Play'); await wait('2 Gap'); await wait('Fetch'); await wait('Fetch'); ok(await lit(p) === 'Run', 'Run is lit when the gaps are full'); await wait('Run'); await ran(p);
    ok(/made Bristle spill/.test(await status(p)), 'one switch, one key: the whole room is played with Space');
    await wait('Continue'); ok(await lit(p) === '4 Fetch', 'Space leaves a lost room, with the word that ended it lit');
    await wait('4 Fetch'); await wait('Stop'); await wait('Run'); await ran(p);
    ok(/It worked/.test(await status(p)), 'and the room is won'); await wait('Next room');
    ok((await title(p)).startsWith('Room 2'), 'Space goes on to the next room, got ' + await title(p));
  },
  async 'moving brooms ignore extra steps, and nothing happens by itself'(b) {
    const p = await open(b, { motion: 'no-preference', progress: solved(3, FULL), prefs: { ...quiet, scan: { mode: 'auto', interval: 1000 } } });
    const together = (...names) => p.evaluate(names => { for (const n of names) [...document.querySelectorAll('button')].find(b => b.innerText.trim().startsWith(n)).click(); return Number(document.querySelector('.next .no')?.textContent); }, names);   // with no time between them
    await click(p, 'Continue'); await together('Step', 'Step', 'Step');
    ok(await next(p) === 2, 'extra steps while moving are dropped'); await p.waitForTimeout(900); ok(await next(p) === 2, 'and not remembered');
    ok(await together('Step', 'Undo') === 2, 'undo works while moving');
    await together('Step', 'Menu'); ok(await title(p) === 'Room 4 menu', 'the menu opens while moving'); await click(p, 'Back to'); ok(await next(p) === 3, 'coming back keeps the test');
    // Hold the switch down on something: only the release counts, once.
    await p.waitForFunction(() => { const e = document.querySelector('.scan-hi'); return e && e.innerText.includes('Undo'); }); const before = await next(p);
    await p.keyboard.down('Enter'); for (let i = 0; i < 20; i++) { await p.keyboard.down('Enter'); await p.waitForTimeout(40); } ok(await next(p) === before, 'holding Enter does nothing');
    await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await p.keyboard.up('Enter'); ok(await next(p) === before, 'a press is forgotten when the window loses focus');
    await p.waitForTimeout(12000); ok(await next(p) === before, 'left alone, only the highlight moves');
  },
  async 'moving and still brooms: Run can be paused, and a late press is safe'(b) {
    const p = await open(b, { motion: 'no-preference', progress: solved(3, FULL) }); await click(p, 'Continue'); ok(await lit(p) === 'Run', 'a full spell opens on Run');
    await tap(p, 'Enter'); ok(await lit(p) === 'Pause', 'Pause is lit during a run'); await p.waitForFunction(() => document.querySelector('.next .no').textContent === '3', null, { polling: 30 }); await tap(p, 'Enter'); const at = await next(p); ok(at === 3, 'paused after two words, got ' + at);
    await p.waitForTimeout(1500); ok(await next(p) === at, 'and stays paused'); await click(p, 'Run'); await click(p, 'Pause'); await click(p, 'Run'); const from = Date.now(); await p.waitForFunction(() => document.querySelector('.next .no').textContent === '6', null, { polling: 30 }); ok(Date.now() - from > 1900, 'starting again does not run twice as fast');
    await p.keyboard.down('Enter');   // pressed while the run is still going: meant for Pause
    await p.waitForFunction(() => document.querySelector('#choices').textContent.startsWith('Next'));
    await p.keyboard.up('Enter'); ok(await title(p) === 'Room solved!', 'a press begun before the win screen appeared does not choose on it');
    await p.waitForTimeout(120); await tap(p, 'Enter'); ok((await title(p)).startsWith('Room 5'), 'a fresh press goes on at once');
    await click(p, 'Menu'); await click(p, 'Back to'); await click(p, 'Run'); await p.waitForTimeout(500); await p.reload(); ok(await p.waitForSelector('.btn') && (await p.innerText('#choices')).includes('Continue: room 5'), 'leaving in the middle of a run is safe');
  },
  async 'Pause during the result animation reaches the result'(b) {
    const prefs = { ...quiet, scan: { mode: 'manual' } };
    const p = await open(b, { prefs, motion: 'no-preference', progress: solved(1, { 'opposite-ends': ['fetch', 'right', 'stop', 'left', 'pour', 'stop'] }) });
    await choose(p, 'Continue: room 2'); await choose(p, 'Run'); await tap(p, 'Enter');
    ok(await title(p) === 'Room 2: Opposite ends' && await lit(p) === 'Run', 'Pause during normal run still pauses');
    await choose(p, 'Run');
    await p.waitForFunction(() => document.querySelector('#status').textContent.includes('came too soon') && document.querySelector('[data-action="hold"]'));
    await tap(p, 'Enter'); await p.waitForTimeout(900);
    ok(await title(p) === 'They stopped too soon!' && await lit(p) === 'Continue', 'Pause on final failed word opens the actual failure, not Run');
    await choose(p, 'Continue'); ok(await lit(p) === '3 Stop', 'the failed spell is kept and the relevant word highlighted');
    await choose(p, 'Run'); await ran(p);
    ok(await title(p) === 'They stopped too soon!', 'untouched final animation still opens its result');
    await p.context().close();
    const q = await open(b, { prefs, motion: 'no-preference', progress: solved(0, FULL) });
    await choose(q, 'Continue'); await choose(q, 'Run');
    await q.waitForFunction(() => document.querySelector('#status').textContent.includes('It worked') && document.querySelector('[data-action="hold"]'));
    await tap(q, 'Enter'); await q.waitForTimeout(900);
    ok(await title(q) === 'Room solved!' && await lit(q) === 'Next room', 'Pause on final winning word opens the normal win, with Next room highlighted');
    ok((await saved(q)).done.includes('topped-up'), 'winning progress remains recorded');
    await q.context().close();
  },
  async 'failed tests, saves and going back'(b) {
    const p = await open(b, { progress: solved(1, { 'opposite-ends': ['fetch', 'right', 'stop', 'left', 'pour', 'stop'], 'old-room': ['pour'], 'staggered': ['pour', 'left', null, null, 'pour', 'stop'] }) });
    await click(p, 'Continue: room 2'); await click(p, 'Run'); await ran(p);
    ok(/Word 3, Stop, came too soon. Bristle's tub has 0 of 1. Twig's tub has 0 of 1./.test(await status(p)), 'stopping early says what is missing'); ok(await title(p) === 'They stopped too soon!' && await lit(p) === 'Continue', 'stopping early has a message'); await click(p, 'Continue'); ok(await lit(p) === '3 Stop', 'the word that ended the test is lit'); ok(!(await p.innerText('#choices')).includes('Undo'), 'nothing is left to undo');
    await click(p, '3 Stop'); await click(p, 'Pour'); ok(await next(p) === 1 && await lit(p) === 'Run', 'Run is ready after one change'); await click(p, 'Step'); await click(p, 'Step'); await click(p, 'Step'); await click(p, '2'); await click(p, 'Right'); ok(await next(p) === 2, 'changing a word during a test goes back to just before it'); await click(p, 'Undo'); ok(await next(p) === 1 && /^Step/.test(await lit(p)), 'after the last undo, Step is lit'); await p.reload(); await p.waitForSelector('.btn'); await click(p, 'Continue: room 2');
    ok(await strip(p) === 'Fetch Right Pour Left Pour Stop', 'the spell is kept after closing the page');
    await click(p, 'Menu'); await click(p, 'Hint'); ok(/^Hint 1/.test(await status(p)), 'a hint shows'); await click(p, 'Menu'); await click(p, 'Second hint'); ok(/^Hint 2: Word 2 is Right/.test(await status(p)), 'the second hint names a word');
    await click(p, 'Menu'); await click(p, 'Settings'); await click(p, 'Back'); await click(p, 'Choose a room'); ok(await title(p) === 'Choose a chapter' && await p.locator('.btn[disabled]').count() === 6, 'one solved room is not enough to open a chapter'); await click(p, 'The apprentice'); ok(await p.locator('.btn[disabled]').count() === 0, 'every room in an open chapter is open'); ok(/Solve 1 more room here to open The potion pantry/.test(await p.innerText('#body')), 'it says what opens the next chapter');
    await click(p, 'Back'); await click(p, 'Back'); await click(p, 'Back to'); ok(await strip(p) === 'Fetch Right Pour Left Pour Stop', 'the menu leads back to the room'); await click(p, 'Menu'); await click(p, 'Choose a room'); await click(p, 'The apprentice');
    await click(p, '3.'); ok(await strip(p) === 'Gap Right Gap Gap Pour Stop', 'a saved spell that breaks a seal is ignored'); await click(p, 'Run'); ok(/Word 1 is still a gap/.test(await status(p)), 'Run stops at a gap'); ok((await saved(p)).done.length === 1, 'nothing is marked solved by looking');
  },
  async 'the room keeps its furniture'(b) {
    for (const size of [[1280, 720], [390, 844], [1024, 768]]) {
      const p = await open(b, { size, progress: solved(4) }); await p.evaluate(() => { window.widths = new Set(); const draw = BroomScene.drawLane; BroomScene.drawLane = (c, v) => { draw(c, v); if (c.isConnected) widths.add(v.W); }; });
      await click(p, 'Continue'); await click(p, '2'); await click(p, 'Fetch'); await click(p, 'Back'); await click(p, 'Step'); await click(p, 'Step'); await click(p, 'Menu'); await click(p, 'Back to');
      ok(await p.evaluate(() => widths.size === 1 && !widths.has(0) && !widths.has(undefined)), 'the furniture stays put at ' + size.join('x'));
    }
  },
  async 'new rules are explained once, and rooms that loop can fail in their own ways'(b) {
    const some = [...ROOMS.slice(0, 18), ...ROOMS.slice(22, 24), ...ROOMS.slice(28, 30), ...ROOMS.slice(34, 36)].map(r => r.id);
    const p = await open(b, { progress: { version: 1, rules: [], done: some, current: null, spells: {} }, prefs: { ...quiet, scan: { mode: 'manual' } } }); await choose(p, 'Choose a room'); await choose(p, 'Round and round'); await choose(p, '19.');
    ok(await title(p) === 'No more Stop' && await lit(p) === 'Start', 'the rule comes first'); await tap(p, 'Enter'); ok((await title(p)).startsWith('Room 19'), 'then the room');
    await tap(p, 'Enter'); ok(!(await p.innerText('#choices')).includes('Stop'), 'there is no Stop to choose'); for (const w of ['Left', 'Left', 'Left']) await click(p, w); await click(p, 'Run'); await ran(p);
    ok(await title(p) === 'They will never rest!' && /round in circles/.test(await status(p)), 'a spell that gets nowhere is noticed'); await click(p, 'Continue'); ok(await lit(p) === '1 Left', 'and leads back to the first word');
    for (const [n, w] of [['1', 'Fetch'], ['2', 'Pour'], ['3', 'Right']]) { await click(p, n); await click(p, w); } await click(p, 'Run'); await ran(p); ok(await title(p) === 'The floor is flooded!' && /^Round 2, word 2, Pour/.test(await status(p)), 'a flood names the round, got ' + await status(p));
    await click(p, 'Continue'); await click(p, '3'); await click(p, 'Left'); for (let i = 0; i < 3; i++) await click(p, 'Step'); ok(/Round 2/.test(await p.innerText('.round')) && /That was round 1/.test(await status(p)), 'the rounds are counted');
    await click(p, 'Menu'); ok(/There is no Stop/.test(await p.innerText('#body')), 'the menu repeats the rule'); await click(p, 'Choose a room'); await click(p, 'Round and round'); await click(p, '20.'); ok((await title(p)).startsWith('Room 20'), 'the rule is not explained twice');
    await click(p, 'Menu'); await click(p, 'Choose a room'); await click(p, 'Round and backwards'); await click(p, '37.'); ok(await title(p) === 'Twig hears it backwards', 'a chapter with two rules explains only the new one'); await click(p, 'Start'); ok((await title(p)).startsWith('Room 37'), 'and then starts'); await click(p, 'Menu'); ok(/no Stop.*Twig hears/s.test(await p.innerText('#body')), 'its menu repeats both'); await click(p, 'Choose a room'); await click(p, 'Round and round'); await click(p, '20.');
    await p.reload(); await p.waitForSelector('.btn'); await click(p, 'Continue: room 20'); ok((await title(p)).startsWith('Room 20'), 'or after closing the page');
  },
  async 'any two solved rooms open the next chapter'(b) {
    const p = await open(b, { progress: solved(1, FULL) }), shut = () => p.locator('.btn[disabled]').count(); await click(p, 'Continue: room 2'); await tap(p, 'Enter'); await ran(p);
    ok(await p.textContent('#goal') === 'New chapter open: The potion pantry!', 'the win says so, got ' + await p.textContent('#goal')); await click(p, 'Menu'); await click(p, 'Choose a room'); ok(await shut() === 5, 'one more chapter is open');
    await click(p, 'The potion pantry'); ok(await p.locator('.btn').count() === 7 && await shut() === 0, 'with all six of its rooms'); await click(p, '12.'); await click(p, 'Run'); await ran(p); ok(await title(p) === 'Room solved!' && await lit(p) === 'Choose a room', 'the last room does not lead into a locked chapter'); await click(p, 'Choose a room'); ok(await title(p) === 'The potion pantry', 'but back to this one');
    await click(p, '8.'); await click(p, 'Run'); await ran(p); ok(/The laundry/.test(await p.textContent('#goal')), 'any two will do'); await click(p, 'Play again'); await click(p, 'Run'); await ran(p); ok(!/New chapter/.test(await p.textContent('#goal')), 'and it is only said once');
    // Someone who solved a later room before this rule keeps that chapter.
    const old = await open(b, { progress: { version: 1, rules: ['loop'], done: ['never-ending'], current: 'never-ending', spells: {} } }); await click(old, 'Choose'); ok(await old.locator('.btn[disabled]').count() === 5, 'an earlier player keeps what they had');
  },
  async 'neutral announcement and hidden room controls'(b) {
    for (const size of [[1280,720], [390,844], [844,390]]) {
      const p = await open(b, {size, prefs: {...quiet, scan:{mode:'manual'}}});
      await choose(p,'Play'); await choose(p,'Menu'); await choose(p,'Main menu'); await choose(p,'Credits');
      ok(await p.textContent('#announcer') === 'Credits.', 'page announcement survives opening at blank ' + size);
      ok(await p.locator('#strip').isHidden(), 'spell strip is not visible behind Credits ' + size);
      ok(await p.getByRole('list',{name:'The spell'}).count() === 0, 'spell strip is absent from accessible roles ' + size);
      ok(await p.getByRole('button',{name:/Gap/}).count() === 0, 'no stale spell control is accessible ' + size);
      await tap(p,'Space'); ok(await p.textContent('#announcer') === 'Back', 'Back announced ' + size);
      await tap(p,'Space'); ok(await lit(p) === null, 'deliberate blank remains ' + size);
      ok((await p.textContent('#announcer')).includes('Nothing highlighted.'), 'blank replaces last label ' + size);
      await tap(p,'Enter'); ok(await title(p)==='Credits', 'Select at blank remains inert ' + size);
      await tap(p,'Space'); await tap(p,'Enter'); ok(await title(p)==='Broom, Stop!', 'Back still works ' + size);
      await p.context().close();
    }
  },
  async 'Hub explicit Pause safety'(b) {
    const p = await open(b,{url: URL+'switch/',prefs:null}), f=p.frame({url:/index\.html/});
    await f.waitForSelector('.btn'); await p.waitForTimeout(400);
    ok(/Parked/.test(await f.textContent('#scan-status')), 'starts parked');
    await f.locator('h1').focus(); await tap(p,'Space');
    ok((await f.locator('.scan-hi').innerText()).startsWith('Play'), 'Pause resumes at first choice');
    await tap(p,'Space');
    ok(await f.textContent('h1')==='Broom, Stop!' && await f.locator('.scan-paused').count()===1, 'first active Pause cannot choose');
    await tap(p,'Enter'); await f.waitForFunction(()=>document.body.classList.contains('room'));
    ok((await f.textContent('h1')).startsWith('Room 1'), 'Select alone chooses while paused');
    await p.context().close();
  },
  async 'inside a hub'(b) {
    const p = await open(b, { url: URL + 'tools/hub-fixture.html', prefs: null }), f = p.frame({ url: /index\.html/ }); await p.waitForTimeout(400);
    ok(await f.evaluate(() => document.documentElement.classList.contains('hc') && getComputedStyle(document.documentElement).getPropertyValue('--highlight').trim() === '#3fe0ff'), 'the hub\'s display settings are used');
    ok(/Parked/.test(await f.textContent('#scan-status')), 'the hub\'s parking is used');
    await f.evaluate(() => [...document.querySelectorAll('.btn')].find(b => b.textContent === 'Return to hub').click()); await p.waitForTimeout(100);
    ok(await p.evaluate(() => received.some(m => m.action === 'focusBackButton')), 'Return to hub asks the hub to close the game');
  },
  async 'automated accessibility rules'(b) {
    for (const contrast of [false, true]) {
      const p = await open(b, { progress: solved(20, FULL), display: { contrast } }); await p.addScriptTag({ path: axe });
      const check = async where => { const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => v.id + ': ' + v.nodes[0].html.slice(0, 120))); for (const m of v) ok(false, 'axe ' + where + (contrast ? ' (contrast)' : '') + ': ' + m); };
await check('title'); await click(p, 'Continue'); await check('room'); await click(p, 'Step'); await check('step'); await click(p, '2'); await check('picker'); await click(p, 'Back'); await click(p, 'Menu'); await check('menu'); await click(p, 'Choose'); await check('chapters'); await click(p, 'Round'); await check('rooms'); await click(p, '19.'); await check('loop room'); await click(p, 'Menu'); await click(p, 'Settings'); await check('settings');
    }
  },
};
// The rooms in four parts, to run side by side. Every word is chosen by scanning, then Run plays them.
for (const [first, end] of [[0, 4], [4, 8], [8, 12], [12, 16], [16, 20], [20, 25], [25, 30], [30, 34], [34, 38], [38, 42]]) jobs[`two switches solve rooms ${first + 1} to ${end}`] = async b => {
  const p = await open(b, { progress: first ? solved(first) : undefined, prefs: { ...quiet, scan: { mode: 'manual' } } });   // two switches: Next steps, Select chooses
  await choose(p, first ? 'Continue' : 'Play');
  for (let i = first; i < end; i++) {
    const room = ROOMS[i], start = p.presses, want = FULL[room.id], gaps = R.gaps(room);
    ok((await title(p)).startsWith('Room ' + (i + 1)), 'room ' + (i + 1) + ' opens'); ok(await lit(p) === (gaps[0] + 1) + ' Gap', 'the first gap is lit'); await tap(p, 'Enter');
    for (const g of gaps) { ok(await p.textContent('.editing .no') === String(g + 1), 'word ' + (g + 1) + ' opens by itself'); await choose(p, LABEL[want[g]]); }
    ok(await lit(p) === 'Run', 'Run is lit'); await tap(p, 'Enter'); const presses = p.presses - start; await ran(p);
    ok(/It worked/.test(await status(p)), 'room ' + (i + 1) + ' is won'); ok((await saved(p)).done.includes(room.id), 'room ' + (i + 1) + ' is saved');
    console.log(`  room ${i + 1}: ${gaps.length} gaps, ${presses} presses to fill and run`);
    ok(/Next room|Finish/.test(await lit(p)), 'the way on is lit'); await tap(p, 'Enter');
    if (i === 17) { ok(await title(p) === 'The master is impressed', 'the story has its ending'); await choose(p, 'Try a new rule'); }
  }
  if (end === ROOMS.length) ok(await title(p) === 'Choose a chapter', 'the last room leads back to the chapters');
};
// Each size is a job of its own, so the sizes can be checked side by side.
for (const size of [[1920, 1080], [1280, 720], [1024, 768], [1024, 600], [768, 1024], [844, 390], [390, 844], [390, 664], [360, 640]]) jobs['every screen fits at ' + size.join('x')] = async b => {
  for (const text of [false, true]) for (const contrast of [false, true]) {
    if (contrast && size[0] !== 1280) continue;
    const tag = size.join('x') + (text ? ' large' : '') + (contrast ? ' contrast' : '');
    const p = await open(b, { size, progress: solved(ROOMS.length, { ...FULL, 'topped-up': ['pour', 'fetch', 'pour', 'fetch'] }), display: { text, contrast } });
    if (size[0] !== 1280) await p.evaluate(() => BroomScene.slow());   // the layout is the same with the simpler picture, and quicker to check
    const check = async where => {
      const bad = await p.evaluate(() => {
        const out = [], de = document.documentElement, mayScroll = de.classList.contains('large-text') && innerWidth < 760 && innerHeight <= 760; if (!mayScroll && de.scrollHeight > innerHeight + 1) out.push('scrolls by ' + (de.scrollHeight - innerHeight)); if (de.scrollWidth > innerWidth + 1) out.push('too wide');
        for (const e of document.querySelectorAll('.btn, .card, #status, #goal, h1, .result, .who')) { const r = e.getBoundingClientRect(); if (!r.width) continue; if ((!mayScroll && r.bottom > innerHeight + 1) || r.right > innerWidth + 1 || (!mayScroll && r.top < -1)) out.push('off screen: ' + e.textContent); if (e.scrollWidth > e.clientWidth + 1) out.push('clipped: ' + e.textContent); }
        for (const e of document.querySelectorAll('.card')) { const w = e.querySelector('b').getBoundingClientRect(), n = e.querySelector('.no').getBoundingClientRect(), c = e.getBoundingClientRect(); if (w.right > c.right || w.left < c.left || (n.right > w.left && n.bottom > w.top && n.top < w.bottom)) out.push('card words collide: ' + e.textContent); }
        for (const e of document.querySelectorAll('.lane .view')) if (e.offsetParent && e.clientHeight < (innerHeight < 400 || de.classList.contains('large-text') ? 70 : 88)) out.push('picture only ' + e.clientHeight + ' high');
        for (const c of document.querySelectorAll('.lane canvas')) { const v = c.parentNode; if (v.offsetParent && c.height / c.width * v.clientWidth > v.clientHeight * 1.02) { /* the top of the wall may be cropped */ } else if (v.offsetParent && v.clientHeight * c.width / c.height > v.clientWidth * 1.02) out.push('the sides of a room are cropped'); }
        // The workshop uses a side-by-side lectern on roomy displays. Check
        // actual intersections of every visible area, not vertical ordering.
        const regions = ['head', 'lanes', 'say', 'strip', 'body', 'choices'].map(id => ({id,r:document.getElementById(id).getBoundingClientRect()})).filter(({r})=>r.height&&r.width);
        for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++){
          const a=regions[i],b=regions[j];if(a.r.left<b.r.right-1&&a.r.right>b.r.left+1&&a.r.top<b.r.bottom-1&&a.r.bottom>b.r.top+1)out.push('overlap '+a.id+'/'+b.id);
        }
        // The name plates sit over the picture: they must fit, and stay clear of the ticks above the tubs.
        for (const e of document.querySelectorAll('.lane')) { if (!e.offsetParent) continue; const v = e.querySelector('.view').getBoundingClientRect(), w = e.querySelector('.who').getBoundingClientRect(); if (w.bottom - v.top > v.height * .32) out.push('name plates cover ' + Math.round((w.bottom - v.top) / v.height * 100) + '% of the picture'); }
        return [...new Set(out)];
      });
      for (const m of bad) ok(false, tag + ', ' + where + ': ' + m);
    };
    await check('title'); await click(p, 'Choose a room'); await check('chapters'); await click(p, 'The laundry'); await check('rooms'); await click(p, '18.'); await check('room 18'); await click(p, 'Menu'); await check('menu'); await click(p, 'Hint'); await check('hint 1'); await click(p, 'Menu'); await click(p, 'Second'); await check('hint 2');
    await click(p, '4'); await check('picker'); await click(p, 'Back'); for (let i = 0; i < 10; i++) { await click(p, 'Step'); await check('step ' + (i + 1)); }
    await click(p, 'Finish'); await check('ending');
    for (const [i, r] of ROOMS.entries()) { await click(p, 'Choose a room'); await click(p, CHAPTERS[r.chapter].name); if (i % 6 === 0) await check('chapter ' + r.chapter); await click(p, (i + 1) + '.'); await check('room ' + (i + 1)); if (!i) { for (let k = 0; k < 5; k++) await click(p, 'Step'); await check('flood'); await p.waitForTimeout(500); await click(p, 'Continue'); await check('after a flood'); } await click(p, 'Menu'); }
    await click(p, 'Settings'); await check('settings'); await click(p, 'Back'); await click(p, 'Main menu'); await click(p, 'How'); for (let i = 0; i < 5; i++) { await check('how ' + i); await click(p, 'Next page'); } await click(p, 'Back'); await click(p, 'Credits'); await check('credits');
    for (const c of ['Round', 'Backwards']) { await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('broom-progress')); s.rules = []; localStorage.setItem('broom-progress', JSON.stringify(s)); }); await p.reload(); await p.waitForSelector('.btn'); await click(p, 'Choose'); await click(p, c); await click(p, c === 'Round' ? '19.' : '25.'); await check('rule: ' + c); }
    await p.context().close();
    const q = await open(b, { size, progress: solved(1), display: { text, contrast } }); await click(q, 'Choose'); const locked = await q.evaluate(() => ({ scroll: document.documentElement.scrollHeight - innerHeight, low: Math.max(...[...document.querySelectorAll('.btn')].map(b => b.getBoundingClientRect().bottom)) - innerHeight, clip: [...document.querySelectorAll('.btn')].some(b => b.scrollWidth > b.clientWidth + 1) })); ok((text && size[0] < 760 && size[1] <= 760) || (locked.low < 1 && !locked.clip), tag + ': chapters with locks do not fit ' + JSON.stringify(locked)); await q.context().close();
  }
};
(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, 'serve.cjs'), PORT], { stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => server.stdout.once('data', r));
  const browser = await chromium.launch(process.env.CHECK_BROWSER ? { executablePath: process.env.CHECK_BROWSER } : {}), only = new RegExp(process.env.CHECK_ONLY || '');
  const queue = Object.entries(jobs).filter(([name]) => only.test(name)).sort(([a], [b]) => /switch|moving/.test(b) - /switch|moving/.test(a));   // the longest first
  const worker = async () => { for (let next; (next = queue.shift());) { const [name, job] = next, at = Date.now(); try { await job(browser); } catch (e) { ok(false, name + ': ' + e.message.split('\n')[0]); } console.log(`${name}: ${((Date.now() - at) / 1000).toFixed(0)}s`); } };
  await Promise.all(Array.from({ length: Number(process.env.CHECK_WORKERS) || 4 }, worker));   // four at a time, or fewer on a computer short of memory
  await browser.close(); server.kill();
  console.log(failures.length ? failures.length + ' problems' : 'All good'); process.exitCode = failures.length ? 1 : 0;
})();
