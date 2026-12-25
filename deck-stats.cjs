const {books} = require('./games/giltmaw/frontend/src/fixtures/books.json');
const turns = books.flatMap(b => b.events.filter(e => e.type === 'settle'));
console.table({demoRounds:books.length, demoReturnPercent:books.reduce((sum,b)=>sum+b.payoutMultiplier,0)/books.length, turns:turns.length, strikes:turns.filter(t=>t.damage).length,
  breaths:turns.filter(t=>t.fire).length, free:turns.filter(t=>t.usedFree).length,
  victories:books.filter(b=>b.events.at(-1).victory).length});