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
  await fit(p,'#guide,#enter,#learn,#summary,.intro');
  await p.locator('#learn').click();
  for(let i=0;i<7;i++){
   await fit(p,'#book,#paper,#chapter,#next');
   await p.keyboard.press('ArrowRight');
  }
  await p.keyboard.press('Escape');await enter.click();
  assert.equal(await p.locator('.cell').count(),20);
  assert.equal(await p.locator('#balance').innerText(),'1,000.00');
  await p.locator('#rules').focus();await p.keyboard.press('Space');
  await p.waitForFunction(()=>document.querySelector('#spin').dataset.state==='ready'&&document.querySelector('#receipt').disabled===false,null,{timeout:12000});
  const pair=await p.locator('#balance,#win').allTextContents();assert.deepEqual(pair,expected.get(id));
  assert.equal(await p.locator('#spins').innerText(),'0');
  if(id===8)assert.match(await p.locator('#detail').innerText(),/-0.10/);
  if(id===930)assert.equal(await p.locator('body.vault').count(),1);
  await fit(p,'main,.dock,#spin,#rules,#sound,#speed,.value b,.value small,#verdict,#detail');
  await p.locator('#receipt').click();
  await fit(p,'#paper,#book,#next');
  if(id===66)assert.match(await p.locator('#paper').innerText(),/Dragonfire/);
  await p.keyboard.press('Escape');
  await p.locator('#level').selectOption('2500000');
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
  await p.tap('#spin');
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