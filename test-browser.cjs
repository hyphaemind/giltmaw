const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const target=process.argv[2]||pathToFileURL(path.resolve('index.html')).href;
const expected=new Map([[2,['999.00','0.00']],[8,['999.90','0.90']],[66,['1,001.80','2.80']],[930,['1,101.90','102.90']],[46,['1,068.60','69.60']]]);
const viewports=[[400,225,930],[800,450,66],[320,568,46],[390,844,930],[375,667,8],[1024,768,66],[1366,768,930],[1920,1080,2],[568,320,8],[844,390,46],[1280,720,2],[360,640,66],[414,896,8],[768,1024,46],[800,600,66],[1280,800,8],[960,540,66]];
async function fit(p,sel){
 const bad=await p.evaluate(sel=>[...document.querySelectorAll(sel)].flatMap(el=>{
  const b=el.getBoundingClientRect();if(!b.width||!b.height)return [];
  return b.left<-.6||b.right>innerWidth+.6||b.top<-.6||b.bottom>innerHeight+.6||el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1?[[el.id||el.tagName,Math.round(b.y),Math.round(b.bottom),el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]]:[];
 }),sel);assert.deepEqual(bad,[],JSON.stringify([p.viewportSize(),sel,bad]));
}
async function screen(browser,[width,height,id]){
 const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',hasTouch:width<500});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto(`${target}?hunt=${id}`);
  await p.waitForSelector('#guide[open]',{timeout:5000});
  const enter=p.locator('#enter'), spin=p.locator('#spin');
  assert(!await spin.isVisible());
  await p.keyboard.press('Space');assert(await enter.isVisible());
  assert.doesNotMatch(await p.locator('#guide').innerText(),/Recorded demo|RTP|Maximum/i);
  await fit(p,'#guide,#enter,#learn,.intro');
  await p.locator('#learn').click();
  for(let i=0;i<7;i++){
   await fit(p,'#book,#paper,#chapter,#next');
   if(i===4)assert.match(await p.locator('#paper').innerText(),/RTP 96\.34999%.*117\.8×/);
   await p.keyboard.press('ArrowRight');
  }
  await p.keyboard.press('Escape');await enter.click();
  assert.equal(await p.locator('.cell').count(),20);
  assert.equal(await p.locator('#balance').innerText(),'1,000.00');
  for(const id of ['level','higher','lower']){
   const hit=await p.locator('#'+id).evaluate(el=>{
    const {x,y,width,height}=el.getBoundingClientRect();
    return width>=24&&height>=24&&el.contains(document.elementFromPoint(x+width/2,y+height/2));
   });
   assert(hit,`Amount control ${id} is too small or covered`);
  }
  await p.locator('#rules').press('Space');
  assert(await p.isVisible('#book'),'Space on Game rules must open the book, not start a round');
  await p.keyboard.press('Escape');
  for(const control of ['#sound','#speed']){
   const button=p.locator(control), before=await button.getAttribute('aria-pressed');
   await button.press('Space');
   assert.notEqual(await button.getAttribute('aria-pressed'),before);
   await button.press('Space');
  }
  assert.equal(await p.locator('#balance').innerText(),'1,000.00');
  assert(await p.isDisabled('#receipt'));
  await spin.press('Space');
  await p.waitForFunction(()=>document.querySelector('#spin').dataset.state==='ready'&&document.querySelector('#receipt').disabled===false,null,{timeout:12000});
  const pair=await p.locator('#balance,#win').allTextContents();assert.deepEqual(pair,expected.get(id));
  assert.equal(await p.locator('#spins').innerText(),'0');
  if(id===8)assert.match(await p.locator('#detail').innerText(),/-0.10/);
  if(id===930)assert.equal(await p.locator('body.vault').count(),1);
  await fit(p,'main,.dock,#spin,#rules,#sound,#speed,.value b,.value small,#verdict,#detail');
  await p.locator('#receipt').press('Space');
  assert(await p.isVisible('#book'));
  await fit(p,'#paper,#book,#next');
  if(id===66)assert.match(await p.locator('#paper').innerText(),/Dragonfire/);
  await p.keyboard.press('Escape');
  const net=await p.locator('#detail').innerText();
  await p.click('#level');
  await fit(p,'#picker,#amounts,#amounts button,#closePicker');
  await p.locator('#amounts [data-amount="2500000"]').click();
  assert.equal(await p.locator('#cost').innerText(),'2.50');
  assert.deepEqual(await p.locator('#balance,#win').allTextContents(),pair);
  assert.equal(await p.locator('#detail').innerText(),net);
  await spin.click();
  await p.waitForFunction(()=>!document.getElementById('spin').disabled);
  const units=s=>Math.round(Number(s.replaceAll(',',''))*100);
  assert.equal(units(await p.locator('#balance').innerText()),units(pair[0])-250+units(await p.locator('#win').innerText()));
  assert.deepEqual(errors,[]);
 }catch(e){throw Error([width,height,id,...errors,e.message].join(' '));}finally{await p.close();}
}
async function compactSocial(browser){
 const p=await browser.newPage({viewport:{width:400,height:225},reducedMotion:'reduce',hasTouch:true});
 try{
  await p.goto(`${target}?hunt=930&social=true&currency=XSC`);
  await p.addStyleTag({content:':root{--ui:Arial,sans-serif}'});
  await p.tap('#enter');
  await fit(p,'.dock,.value small,#verdict,#detail');
  await p.tap('#level');
  assert.equal(await p.locator('#amounts button:focus').innerText(),'1.00 SC');
  await p.tap('#amounts [data-amount="100000"]');
  assert(await p.isDisabled('#lower'));
  await p.tap('#higher');
  assert.equal(await p.locator('#cost').innerText(),'0.20 SC');
  await p.locator('#lower').press('Space');
  assert(await p.isDisabled('#lower'));
  assert.equal(await p.evaluate(()=>document.activeElement.id),'level');
  await p.keyboard.press('Space');
  await p.locator('#amounts [data-amount="5000000"]').press('Enter');
  await p.locator('#higher').press('Enter');
  assert(await p.isDisabled('#higher'));
  assert.equal(await p.locator('#cost').innerText(),'10.00 SC');
  await p.tap('#level');await p.tap('#closePicker');
  assert.equal(await p.locator('#cost').innerText(),'10.00 SC');
  await p.tap('#level');await p.tap('#amounts [data-amount="1000000"]');
  assert.equal(await p.locator('#balance').innerText(),'1,000.00 SC');
  assert(await p.isDisabled('#receipt'));
  assert.equal(await p.evaluate(()=>document.activeElement.id),'level');
  await p.tap('#level');
  const afterClose=await p.locator('#picker').evaluate(picker=>new Promise(resolve=>{
   picker.addEventListener('close',()=>resolve(document.activeElement.tagName),{once:true});
   picker.querySelector('#closePicker').click();
   document.querySelector('#level').blur();
  }));
  assert.equal(afterClose,'BODY','A delayed close event stole focus from the page');
  await p.keyboard.press('Space');
  await p.locator('#receipt:enabled').waitFor();
  assert.deepEqual(await p.locator('#balance,#win').allTextContents(),['1,101.90 SC','102.90 SC']);
  await fit(p,'.dock,.value small,.value b,#spin,#verdict,#detail');
  for(const number of await p.locator('.value b').all()){
   const lines=await number.evaluate(el=>{
    const range=document.createRange();
    range.setStart(el.firstChild,0);
    range.setEnd(el.firstChild,el.textContent.split(' ')[0].length);
    return range.getClientRects().length;
   });
   assert.equal(lines,1,'A numeric amount split across lines');
  }
 }finally{await p.close();}
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.EDGE});
 try{await compactSocial(b);console.log('Compact social HUD with fallback fonts passed');for(let i=0;i<viewports.length;i+=4)await Promise.all(viewports.slice(i,i+4).map(v=>screen(b,v)));console.log('Demo layout, amounts, receipts, rounds and keyboard:',viewports.length,'passed');}
 finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});