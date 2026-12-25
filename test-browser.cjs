const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const base = process.argv[2] || pathToFileURL(resolve('index.html')).href;
const edge = process.env.EDGE;
async function play(browser, width, height, mode, id=56) {
  const film = mode==='film', reduce = mode==='quiet';
  const ctx = await browser.newContext({viewport:{width,height},hasTouch:width<600,reducedMotion:reduce?'reduce':'no-preference',...(film?{recordVideo:{dir:'takes',size:{width,height}}}:{})});
  const p = await ctx.newPage(), errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(`${base}?hunt=${id}`);
  const btn = p.locator('#spin');
  async function money() {
    return p.locator('.value b').allTextContents();
  }
  async function fit() {
    const problems=await p.evaluate(()=>{
      const problems=[];
      for(const el of document.querySelectorAll('button,.value b,.value small,#detail,#verdict')){
        if(!el.offsetWidth) continue;
        let {x,y,width,height,right,bottom}=el.getBoundingClientRect();
        if(right>innerWidth+.5||bottom>innerHeight+1||x<0||y<0||el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)problems.push([el.innerText,x,y,right,bottom,el.scrollWidth,el.clientWidth]);
        if(el.tagName==='BUTTON'&&(width<44||height<44||document.elementFromPoint(x+width*.5,y+height*.5)?.closest('button')!==el))problems.push(['hit',el.id,width,height]);
      }
      return problems;
    });
    assert.deepEqual(problems,[],`${width}x${height} overflow ${JSON.stringify(problems)}`);
  }
  assert.equal(await btn.isVisible(),false);
  assert.equal(await p.locator('#motion').count(),0);
  await p.keyboard.press('Escape');await p.keyboard.press('Space');
  assert(await p.locator('#guide').isVisible());
  await fit();
  assert(await p.locator('#guide').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
  if(film)await p.waitForTimeout(2100);
  await p.locator('#enter')[width<600?'tap':'click']();
  await p.waitForTimeout(reduce?20:1150);
  assert.deepEqual(await money(),['1,000.00','1.00','0.00','0']);
  assert.equal(await p.locator('.cell').count(),20);
  if(width>height){
    const left=await p.locator('.portrait').boundingBox(),right=await p.locator('.machine').boundingBox();
    assert(left.x<right.x&&Math.abs(left.height-right.height)<1);
  }
  await fit();
  await p.evaluate(()=>{window.beats=new Set();document.addEventListener('animationstart',e=>beats.add(e.animationName))});
  const expected={
    56:['1,020.00','1.00','21.00','0'],26:['1,006.60','1.00','7.60','0'],
    1:['999.00','1.00','0.00','0'],36:['999.90','1.00','0.90','0']
  };
  const count=id===56?9:id===26?8:1;
  for(let i=1;i<=count;i++){
    if(i===1)await p.keyboard.press('Enter');else await btn.click();
    if(!reduce&&i===1)await p.keyboard.press('Space');
    if(mode==='skip'&&i===5){await p.waitForSelector('.evo-sweep-layer');await p.waitForTimeout(560);await p.keyboard.press('Escape')}
    await p.waitForFunction(()=>!document.getElementById('spin').disabled);
    assert.deepEqual(errors,[]);
    if(id===56){
      if(i===1){
        const start=['1,003.20','Free','4.20','7'];
        assert.deepEqual(await money(),start);
        await p.locator('#rules').click();assert(!await btn.isVisible());
        await p.keyboard.press('Escape');assert.deepEqual(await money(),start);
      }
      if(i===2)assert.deepEqual(await money(),['1,003.20','Free','4.20','6']);
      if(i===5){assert.deepEqual(await money(),['1,008.00','Free','9.00','4']);assert.equal(await p.locator('body.vault').count(),1);}
      if(i===8)assert.equal((await money())[3],'1');
    }
    await fit();
    if(film)await p.waitForTimeout(380);
  }
  const last=await money(),beats=await p.evaluate(()=>[...beats]);
  assert.deepEqual(last,expected[id]);
  if(id===56&&!reduce)for(const cue of ['cast','recoil','bow'])assert(beats.includes(cue),cue);
  if(id===26)assert.match(await p.locator('#verdict').innerText(),/holds/i);
  if(id===36)assert.match(await p.locator('#detail').innerText(),/-0.10/);
  if(id===1)assert.equal(await p.locator('#verdict').innerText().then(t=>t.toLowerCase()),'no match');
  if(film)await p.waitForTimeout(900);
  assert.equal(await btn.getAttribute('aria-label'),'Spin');
  await btn.click();
  await p.waitForFunction(()=>!document.getElementById('spin').disabled);
  const [balance,,won]=await money();
  const units=s=>Math.round(Number(s.replaceAll(',',''))*100);
  assert.equal(units(balance),units(last[0])-100+units(won));
  assert.equal(await p.locator('body.vault').count(),0);
  assert.deepEqual(errors,[]);
  const video=p.video();await ctx.close();if(film)await video.saveAs('jade-hall.webm');
  console.log({width,height,mode,id,last,errors});
}
(async()=>{
 const browser=await chromium.launch(edge?{executablePath:edge}:{});
 try{await Promise.all([play(browser,1366,768,process.env.FILM?'film':'desktop'),play(browser,390,844,'phone'),play(browser,844,390,'quiet',26),play(browser,320,568,'quiet'),play(browser,375,667,'quiet',1),play(browser,568,320,'quiet',36),play(browser,1024,768,'skip')]);}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});