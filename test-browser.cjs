const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const base = process.argv[2] || pathToFileURL(resolve('index.html')).href;
const edge = process.env.EDGE;
async function play(browser, width, height, mode, id=0) {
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
      for(const el of document.querySelectorAll('button,.value b,.value small')){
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
  if(film)await p.waitForTimeout(2100);
  await p.locator('#enter')[width<600?'tap':'click']();
  await p.waitForTimeout(reduce?20:1150);
  assert.deepEqual(await money(),['1,000.00','1.00','0.00','8']);
  assert.equal(await p.locator('.cell').count(),20);
  if(width>height){
    const left=await p.locator('.portrait').boundingBox(),right=await p.locator('.machine').boundingBox();
    assert(left.x<right.x&&Math.abs(left.height-right.height)<1);
  }
  await fit();
  await p.evaluate(()=>{window.beats=new Set();document.addEventListener('animationstart',e=>beats.add(e.animationName))});
  for(let i=1;i<=10;i++){
    if(i===1)await p.keyboard.press('Enter');else await btn.click();
    if(!reduce&&i===1)await p.keyboard.press('Space');
    if(!reduce&&mode==='phone'&&i===3){await p.waitForSelector('.portrait.charge');await p.waitForTimeout(900);assert(!await btn.isEnabled());}
    if(mode==='skip'&&i===9){await p.waitForSelector('.evo-sweep-layer');await p.waitForTimeout(560);await p.keyboard.press('Escape')}
    await p.waitForFunction(()=>!document.getElementById('spin').disabled);
    assert.deepEqual(errors,[]);
    if(!id){
      if(i===1){
        assert.deepEqual(await money(),['1,005.00','Free','6.00','7 +1']);
        await p.locator('#rules').click();assert(!await btn.isVisible());
        await p.keyboard.press('Escape');assert.deepEqual(await money(),['1,005.00','Free','6.00','7 +1']);
      }
      if(i===2)assert.deepEqual(await money(),['1,005.00','1.00','0.00','7']);
      if(i===9){assert.equal((await money())[3],'1','Only the vault spin remains');assert.equal(await p.locator('body.vault').count(),1);assert.equal((await money())[1],'Free');}
    }
    await fit();
    if(film)await p.waitForTimeout(380);
  }
  const last=await money(),beats=await p.evaluate(()=>[...beats]);
  if(!id){
    assert.deepEqual(last,['1,243.00','–','32.00','0']);
    if(!reduce)for(const cue of ['cast','recoil','bow'])assert(beats.includes(cue),cue);
  }else assert.match(await p.locator('#verdict').innerText(),/holds/);
  if(film)await p.waitForTimeout(900);
  await btn.click();assert.deepEqual(await money(),[last[0],'1.00','0.00','8']);
  assert.equal(await p.locator('body.vault').count(),0);
  const video=p.video();await ctx.close();if(film)await video.saveAs('jade-hall.webm');
  console.log({width,height,mode,id,last,errors});
}
(async()=>{
 const browser=await chromium.launch(edge?{executablePath:edge}:{});
 try{await Promise.all([play(browser,1366,768,process.env.FILM?'film':'desktop'),play(browser,390,844,'phone'),play(browser,844,390,'quiet',18331),play(browser,320,568,'quiet'),play(browser,1024,768,'skip')]);}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
