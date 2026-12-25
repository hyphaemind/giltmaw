const assert = require('node:assert/strict');
const Player = require('./engine.js');
const {books} = require('./games/giltmaw/frontend/src/fixtures/books.json');
const player = new Player(books);
const endings = new Set();
let turns = 0;
for (const book of books) {
  const prior = player.gold;
  let state = player.open(book.id);
  assert.deepEqual(state, book.events[0].state);
  for (const [i, event] of book.events.entries()) assert.equal(event.index, i);
  while (!state.done) {
    const {board, result, cues, ending} = player.next();
    assert.equal(board.length, 4);
    for (const row of board) assert.match(row, /^[KSOTEC]{5}$/);
    assert.equal(result.usedFree, state.free > 0);
    assert.equal(result.next.marks, state.marks + result.total);
    assert.equal(result.next.free, state.free - Number(result.usedFree) + result.freeAward);
    assert.equal(result.next.armor, state.armor - result.damage);
    assert.equal(cues.some(e=>e.type === 'bladeStrike'), result.damage > 0);
    assert.equal(cues.some(e=>e.type === 'dragonfire'), result.fire);
    assert.equal(Boolean(ending), result.next.done);
    if (ending) {
      assert.equal(ending.marks, result.next.marks);
      endings.add(ending.victory);
      assert.equal(player.gold, prior - 100 + book.payoutMultiplier);
    }
    state = result.next;
    turns++;
  }
  assert.throws(()=>player.next());
}
assert.equal(endings.size, 2);
const wallet = new Player(books);
wallet.open(56);
assert.equal(wallet.gold, 100000);
assert.deepEqual(wallet.next().receipt, {cost:100, win:420, balance:100320});
assert.throws(()=>wallet.open(1));
for(let i=1;i<9;i++)assert.equal(wallet.next().receipt.cost,0);
assert.equal(wallet.gold,102000);
assert.throws(()=>wallet.next());
wallet.open(36);
assert.deepEqual(wallet.next().receipt,{cost:100,win:90,balance:101990});
wallet.gold=99;
wallet.open(1);
assert.throws(()=>wallet.next());
assert.equal(wallet.gold,99);
console.log({books:books.length, turns, endings:endings.size});
