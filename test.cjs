const assert = require('node:assert/strict');
const {money, scale, unpack, parts, progress} = require('./engine.js');
const {books} = require(process.argv[2] || './games/giltmaw/frontend/src/fixtures/books.json');
assert.equal(money(1500000,'XSC'), '1.50 SC');
assert.equal(money(151000,'XGC'), '0.151 GC');
assert.equal(money(1000000,'BTC'),'1.000000 BTC');
assert.equal(money(12000000,'JPY'),'¥12');
assert.equal(money(1400,'USDT'),'0.0014 USDT');
assert.equal(money(11400000,'CAD'),'CA$11.40');
assert.equal(money(10000,'MXN'),'MX$0.01');
assert.equal(money(10000,'RUB'),'₽0.01');
assert.equal(money(-100000,'EUR'),'-€0.10');
assert.equal(money(50000,'USD',true),'0.05 USD');
assert.equal(money(503,'ABCDEF'),'0.000503 ABCDEF');
assert.equal(scale(100000,90),90000);
assert.equal(scale(1000,10),100);
assert.throws(()=>scale(20,-1));
assert.throws(()=>scale(Number.MAX_SAFE_INTEGER,300));
assert.deepEqual([0,.25,.5,1].map(t=>progress(10,30,t)),[10,15,20,30]);
const torch=unpack(books[37].events)[0].result;
assert.equal(parts(torch)[0].name,'Row 4 · 4 Torches');
const broken=structuredClone(books[0].events);
broken.at(-1).marks++;
assert.throws(()=>unpack(broken));
assert.throws(()=>unpack(books[0].events.slice(0,-1)));
assert.throws(()=>unpack([...books[0].events,books[0].events[0]]));
let count=0, vault=0,partial=0;
for(const b of books){
 const turns=unpack(b.events);
 assert(!turns[0].result.usedFree);
 assert(turns.slice(1).every(t=>t.result.usedFree));
 let sum=0;
 for(const t of turns){
   const list=parts(t.result);
   assert.equal(list.reduce((n,p)=>n+p.marks,0),t.result.total);
   sum+=t.result.total;
   assert.equal(sum,t.result.next.marks);
   if(t.result.vault)vault++;
   count++;
 }
 assert.equal(turns.at(-1).ending.marks,b.payoutMultiplier);
 assert.equal(sum,b.payoutMultiplier);
 if(sum>0&&sum<100)partial++;
}
assert(partial&&vault);
console.log({rounds:books.length,turns:count,vault,partial});
