const assert=require('node:assert/strict');
const {books}=require(process.argv[2]||'./games/giltmaw/frontend/src/fixtures/books.json');
const {scale}=require('./engine.js');
const Demo=require('./src/demo.js');
(async()=>{
  const b=books.find(x=>x.events.at(-1).victory);
  const d=new Demo(`?hunt=${b.id}`,books);
  await d.init();
  const metrics=require('./docs/math-0.6.0.json').artifact.demo;
  assert.equal(d.totalWeight,metrics.counts.total_weight);
  assert.equal(d.draw(0),books[0]);
  assert.equal(d.draw(d.totalWeight-1),books.at(-1));
  let cursor=0;
  for(const b of books){
    assert.equal(d.draw(cursor),b);
    cursor+=b.payoutMultiplier?metrics.weights.winning:metrics.weights.zero;
    assert.equal(d.draw(cursor-1),b);
  }
  const before=d.balance;
  const round=await d.play(2500000);
  assert.deepEqual(round.events,b.events);
  await d.save(1);assert.equal(round.completed,0);
  assert.equal(d.balance,before-2500000);
  await assert.rejects(()=>d.play(2500000));
  await d.finish();
  const end=before-2500000+scale(2500000,b.payoutMultiplier);
  assert.equal(d.balance,end);
  await d.finish();assert.equal(d.balance,end);
  await assert.rejects(()=>d.play(7));
  d.balance=1;
  await assert.rejects(()=>d.play(2500000));
  for(const query of ['?replay=true','?sessionID=demo','?rgs_url=example.org']){
    await assert.rejects(async()=>new Demo(query,books).init());
  }
  console.log('Demo debit, settlement, launch isolation and level checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});