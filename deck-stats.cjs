require('./engine.js');
const deck=Gilt.deck(()=>.999999),normal=Gilt.start();
for(const [mode,boards] of Object.entries(deck)){
 const state=mode==='extra'?{...normal,free:1}:normal,results=boards.map(b=>Gilt.settle(state,b));
 console.log(mode,{boards:boards.length,swordBoards:results.filter(s=>s.damage).length,breathBoards:results.filter(s=>s.fire).length,lineBoards:results.filter(s=>s.line).length});
}
