const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {resolve}=require('node:path');
const {readFileSync}=require('node:fs');
const {books}=require('./games/giltmaw/frontend/src/fixtures/books.json');
const file=resolve(process.argv[2]||'dist/engine/index.html');
const pageURL='https://jadefang.invalid/';
const rgs='rgsd.engine.io', auth=`?sessionID=local-fixture&rgs_url=${rgs}&social=true&lang=en`;
const game='01996148-eecf-7678-be46-41de88c58951';
const replay=`?replay=true&sessionID=ignored&game=${game}&version=2&mode=base&event=930&rgs_url=${rgs}&amount=500000&social=true&currency=XGC`;
const config={minBet:100000,maxBet:5000000,stepBet:100000,defaultBetLevel:1000000,
  betLevels:[100000,500000,1000000,5000000],jurisdiction:{socialCasino:true,disabledTurbo:true,disabledSpacebar:true}};
const balance=(amount,currency='XSC')=>({amount,currency});
const result=(id,amount=500000,event)=>{
  const {events,payoutMultiplier:m}=books[id-1];
  return {amount,mode:'base',active:m>0,payoutMultiplier:m/100,payout:amount*m/100,state:events,event};
};
const authResult={config,balance:balance(8000000),round:null};
const restricted=/\b(?:bets?|betting|cash|currenc(?:y|ies)|deposit|gambl\w*|bought|buy|paid|pay(?:s|er)?|money|stake|wager|credit|rebet|purchase|withdraw)\b|\$/i;
const waitDone=p=>p.locator('#receipt:enabled').waitFor();
const text=(p,id)=>p.locator('#'+id).textContent();
async function launch(b,query,respond,width=400,height=225){
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'});
 p.setDefaultTimeout(8000);
 const calls=[],errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin===new URL(pageURL).origin)return route.fulfill({path:file,contentType:'text/html'});
  if(url.hostname!==rgs){errors.push('Unexpected host');return route.abort();}
  const path=url.pathname,body=req.postDataJSON();
  calls.push({path,body,method:req.method()});
  const next=respond(path,body,calls.length);
  if(!next){errors.push('Unexpected '+path);return route.abort();}
  if(next.drop)return route.abort('connectionfailed');
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type'};
  return route.fulfill({headers,...(next.status?next:{json:next})});
 });
 await p.goto(pageURL+query);
 await p.locator('#guide[open],#errorBox[open]').waitFor();
 return {p,calls,done:async()=>{assert.deepEqual(errors,[]);await p.close();}};
}
async function normal(b){
 const {p,calls,done}=await launch(b,auth,(path,body,n)=>{
  if(n===1)return authResult;
  if(path==='/wallet/play')return n===2?{balance:balance(7500000),round:result(66)}:{balance:balance(8400000),round:result(2)};
  if(path==='/bet/event')return {event:body.event};
  if(path==='/wallet/end-round')return {balance:balance(8900000)};
 });
 assert.doesNotMatch(await p.locator('#guide').innerText(),/RTP|Maximum|Recorded demo/i);
 await p.click('#learn');
 for(let i=0;i<7;i++){
   assert.doesNotMatch(await p.locator('#book').innerText(),restricted);
   if(i===4)assert.match(await text(p,'paper'),/1,?164\.2×/);
   assert(await p.evaluate(()=>{const s=document.querySelector('#paper');return s.scrollHeight<=s.clientHeight+1}));
   await p.keyboard.press('ArrowRight');
 }
 await p.keyboard.press('Escape');await p.click('#enter');
 assert.equal(await text(p,'balance'),'8.00 SC');
 await p.click('#level');
 assert.deepEqual(await p.locator('#amounts button').allTextContents(),['0.10 SC','0.50 SC','1.00 SC','5.00 SC']);
 assert.doesNotMatch(await p.locator('#picker').innerText(),restricted);
 await p.keyboard.press('Escape');
 assert(!await p.isVisible('#speed'));
 await p.click('#lower');assert.equal(await text(p,'cost'),'0.50 SC');await p.locator('#spin').focus();await p.keyboard.press('Space');
 assert.equal(calls.length,1);
 await p.evaluate(()=>{window.wins=[];const el=document.querySelector('#win');new MutationObserver(()=>wins.push(el.textContent)).observe(el,{childList:true});document.querySelector('#spin').click();document.querySelector('#spin').click()});
 await waitDone(p);
 assert.equal(await text(p,'balance'),'8.90 SC');
 assert.equal(await text(p,'win'),'1.40 SC');
 assert((await p.evaluate(()=>wins)).some(v=>parseFloat(v)>0&&parseFloat(v)<1.4));
 assert.deepEqual(calls.map(c=>c.path),['/wallet/authenticate','/wallet/play','/bet/event','/wallet/end-round']);
 assert.equal(calls[1].body.amount,500000);
 assert.equal(calls[2].body.event,'1');
 await p.click('#spin');await waitDone(p);
 assert.equal(await text(p,'balance'),'8.40 SC');
 assert.equal(await text(p,'win'),'0.00 SC');assert.equal(calls.length,5);
 assert.doesNotMatch(await p.locator('main').innerText(),restricted);
 await done();
}
async function recover(b){
 let step=0,auths=0;
 const {p,calls,done}=await launch(b,auth,(path,body)=>{
  if(path==='/wallet/authenticate')return ++auths===1?authResult:{...authResult,balance:balance(7500000),round:result(930,500000,String(step))};
  if(path==='/wallet/play')return {balance:balance(7500000),round:result(930)};
  if(path==='/bet/event'){
   if(body.event==='4'&&auths===1)return {drop:true};
   step=Number(body.event);return {event:body.event};
  }
  if(path==='/wallet/end-round')return {balance:balance(58950000)};
 },390,844);
 await p.click('#enter');await p.click('#level');await p.click('#amounts [data-amount="500000"]');await p.click('#spin');
 await p.waitForSelector('#errorBox[open]');assert.equal(step,3);
 await p.click('#retry');await p.waitForSelector('#guide[open]');assert.match(await text(p,'enter'),/Resume/);
 await p.click('#enter');await waitDone(p);
 assert.equal(await text(p,'balance'),'58.95 SC');assert.equal(await text(p,'win'),'51.45 SC');
 assert.equal(await text(p,'cost'),'0.50 SC');
 assert.deepEqual(calls.filter(c=>c.path==='/bet/event').map(c=>c.body.event),['1','2','3','4','4','5','6','7','8','9']);
 for(const name of ['/wallet/play','/wallet/end-round'])assert.equal(calls.filter(c=>c.path===name).length,1);
 await done();
}
async function watch(b){
 const round=result(930);
 const {p,calls,done}=await launch(b,replay,()=>({costMultiplier:1,payoutMultiplier:round.payoutMultiplier,state:round.state}));
 assert.match(await text(p,'replayData'),/0\.50 GC/);
 await p.click('#enter');await waitDone(p);
 assert(!await p.isVisible('#balance'));assert(!await p.isVisible('#level'));
 assert(!await p.isVisible('#higher'));assert(!await p.isVisible('#lower'));
 assert.equal(await text(p,'win'),'51.45 GC');assert.match(await text(p,'verdict'),/102.9×/);
 assert.match(await text(p,'spin'),/Play again/);
 assert.match(await text(p,'amountName'),/1×/);
 await p.click('#spin');await waitDone(p);assert.equal(await text(p,'win'),'51.45 GC');
 assert.equal(calls.length,1);assert.equal(calls[0].method,'GET');assert.equal(calls[0].path,`/bet/replay/${game}/2/base/930`);
 assert.doesNotMatch(await p.locator('main').innerText(),restricted);
 await done();
}
async function peak(b){
 const max=require('./games/giltmaw/tests/peak.json');
 const {p,calls,done}=await launch(b,replay.replace('event=930','event='+max.id).replace('amount=500000','amount=1000000'),()=>({costMultiplier:1,payoutMultiplier:1164.2,state:max.events}));
 await p.click('#enter');await waitDone(p);
 assert.equal(await text(p,'win'),'1,164.20 GC');
 assert.match(await text(p,'verdict'),/1164.2×/);
 await p.click('#receipt');assert.match(await text(p,'paper'),/1,100.00 GC/);
 assert.equal(calls.length,1);assert.equal(calls[0].method,'GET');
 assert.equal(await p.evaluate(()=>document.getElementById('paper').scrollHeight<=document.getElementById('paper').clientHeight+1),true);
 await done();
}
async function finalCheckpoint(b){
 const {p,calls,done}=await launch(b,auth,(path)=>path==='/wallet/authenticate'?
   {...authResult,round:result(930,500000,'9')}:{balance:balance(59450000)});
 await p.click('#enter');await waitDone(p);
 assert.deepEqual(calls.map(c=>c.path),['/wallet/authenticate','/wallet/end-round']);
 assert.equal(await text(p,'balance'),'59.45 SC');
 assert.equal(await text(p,'win'),'51.45 SC');
 assert.equal(await p.locator('.cell.hit,.cell.flame').count()>0,true);
 await done();
}
async function failures(b){
 for(const [query,response,match] of [[auth,{status:423,body:''},/unavailable/],[auth,{status:401,body:''},/expired/],[replay,{status:404,body:''},/not be found/],['?hunt=930',null,/invalid/]]){
   const {p,calls,done}=await launch(b,query,()=>response);
   assert.match(await text(p,'reason'),match);assert(!await p.isVisible('main'));assert.equal(calls.length,response?1:0);await done();
 }
 const {p,calls,done}=await launch(b,auth,()=>({...authResult,balance:balance(100000)}));
 await p.click('#enter');await p.click('#spin');await p.waitForSelector('#errorBox[open]');await p.click('#retry');
 assert.equal(calls.length,1);assert(await p.locator('#level').isEnabled());await done();
}
(async()=>{
 const html=readFileSync(file,'utf8');assert(!html.includes('id="records"')&&!html.includes('JadeDemo'));
 const b=await chromium.launch({executablePath:process.env.EDGE});
 try{await Promise.all([normal(b),recover(b),watch(b),peak(b),finalCheckpoint(b),failures(b)]);console.log('Engine browser: levels, social, partial awards, zero, block, dropped checkpoint, resume, replay twice, full-table peak, errors OK');}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});