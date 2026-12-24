const assert = require('node:assert/strict');
require('./engine.js');
const {score,raid}=globalThis.Gilt;
const r=score(['KKKCE','CSOTE','OSCTK'],0);
assert.equal(r.line,6);assert.deepEqual(r.hits,[{row:0,n:3}]);assert.equal(r.bonus,0);assert.equal(r.charge,2);
const f=score(['KKKCE','CSOTE','OSCTK'],1);
assert.equal(f.bonus,20);assert.equal(f.line,6);assert.equal(f.total,26);assert.equal(f.charge,0);
assert.equal(score(['CSSSS','SOOOO','OTTTC'],0).line,0);
assert.equal(score(['SSSSK','OOOOO','TCKOS'],0).line,36);
for(let i=0;i<500;i++){
 const deck=raid();assert.equal(deck.length,12);assert.equal(new Set(deck.map(b=>[...b].sort().join(':'))).size,12);
 let charge=0,fire=0,gems=0,line=0;
 for(const b of deck){assert.equal(b.length,3);for(const row of b)assert.match(row,/^[KCSOTE]{5}$/);
 const r=score(b,charge);charge=r.charge;fire+=r.fire;gems+=r.gems;line+=r.line;assert.equal(r.total,r.line+r.bonus);}
 assert.equal(fire,Math.floor(gems/3));assert.equal(charge,gems%3);assert.equal(line,72);
}
console.log('Scoring, charge carry, bonus settlement, reachable symbols and 500 complete raids passed.');
