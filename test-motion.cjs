const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const target=process.argv[2]||pathToFileURL(path.resolve('index.html')).href;
async function play(browser){
 const p=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
 p.setDefaultTimeout(48000);p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
  window.peaks=[];
  const fn=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(to,...extra){
   if(to===this.context.destination){
    const meter=this.context.createAnalyser(), data=new Float32Array(meter.fftSize);
    fn.call(this,meter);
    setInterval(()=>{meter.getFloatTimeDomainData(data);peaks.push(Math.max(...data.map(Math.abs)))},25);
   }
   return fn.call(this,to,...extra);
  };
 });
 await p.goto(target+'?hunt=930');await p.waitForSelector('#enter');
 assert.equal(await p.evaluate(()=>peaks.length),0);
 await p.click('#enter');await p.click('#speed');
 await p.evaluate(()=>{
   window.log=[];
   const play=LairAudio.play;
   LairAudio.play=(name,n)=>{log.push([name,n]);play(name,n)};
 });
 await p.click('#spin');
 await p.waitForSelector('.strip-shell');
 assert.equal(await p.locator('#level:disabled,#higher:disabled,#lower:disabled').count(),3);
 await p.waitForSelector('.portrait[data-armor="2"]');
 await p.setViewportSize({width:844,height:390});
 await p.waitForSelector('#receipt:enabled, #errorBox[open]');
 assert(!await p.isVisible('#errorBox'),await p.locator('#reason').textContent());
 assert.deepEqual(await p.locator('#balance,#win').allTextContents(),['1,101.90','102.90']);
 assert.equal(await p.locator('.evo-plate.is-broken').count(),3);
 const {peaks,log}=await p.evaluate(()=>({peaks:window.peaks,log:window.log}));
 const count=k=>log.filter(([name])=>name===k).length;
 assert.equal(count('launch'),9);assert.equal(count('strike'),3);assert.equal(count('stop'),45);
 assert.equal(count('gift'),1);assert.equal(count('vault'),1);assert.equal(count('finish'),1);
 assert(count('fire')>0&&count('line')>0);
 assert(Math.max(...peaks)>.001&&Math.max(...peaks)<1);
 await p.click('#sound');await p.waitForTimeout(150);
 assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'true');
 await p.goto(target+'?hunt=8');await p.click('#enter');
 assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'true');
 await p.click('#spin');await p.waitForSelector('.strip-shell');
 await p.emulateMedia({reducedMotion:'reduce'});await p.waitForSelector('#receipt:enabled');
 assert.deepEqual(await p.locator('#balance,#win').allTextContents(),['999.90','0.90']);
 assert.equal(await p.evaluate(()=>Math.max(0,...window.peaks)),0);
 assert.deepEqual(errors,[]);
 console.log('Motion, rotation, free spins, live audio and persisted mute OK',{peak:Math.max(...peaks),starts:count('launch'),stops:count('stop'),hits:count('strike')});
}
(async()=>{const b=await chromium.launch({executablePath:process.env.EDGE});try{await play(b)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
