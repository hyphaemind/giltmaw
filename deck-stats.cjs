const {books} = require('./games/giltmaw/frontend/src/fixtures/books.json');
const {weights}=require('./docs/math-0.6.0.json').artifact.demo;
const mass=books.reduce((n,b)=>n+(b.payoutMultiplier?weights.winning:weights.zero),0);
const turns = books.flatMap(b => b.events.filter(e => e.type === 'settle'));
console.table({demoRounds:books.length, demoReturnPercent:books.reduce((sum,b)=>sum+b.payoutMultiplier,0)*weights.winning/mass, turns:turns.length, strikes:turns.filter(t=>t.damage).length,
  breaths:turns.filter(t=>t.fire).length, free:turns.filter(t=>t.usedFree).length,
  victories:books.filter(b=>b.events.at(-1).victory).length});