const assert = require('node:assert/strict');
const Player = require('./engine.js');
const {books} = require('./games/giltmaw/frontend/src/fixtures/books.json');
const player = new Player(books);
const endings = new Set();
let turns = 0;
for (const book of books) {
  let state = player.open();
  assert.deepEqual(state, book.events[0].state);
  for (const [i, event] of book.events.entries()) assert.equal(event.index, i);
  while (!state.done) {
    const {board, result, cues, ending} = player.next();
    assert.equal(board.length, 4);
    for (const row of board) assert.match(row, /^[KSOTEC]{5}$/);
    assert.equal(result.usedFree, state.free > 0);
    assert.equal(result.next.marks, state.marks + result.total);
    assert.equal(result.next.supply, state.supply - Number(!result.usedFree));
    assert.equal(result.next.armor, state.armor - result.damage);
    assert.equal(cues.some(e=>e.type === 'bladeStrike'), result.damage > 0);
    assert.equal(cues.some(e=>e.type === 'dragonfire'), result.fire);
    assert.equal(Boolean(ending), result.next.done);
    if (ending) {
      assert.equal(ending.marks, result.next.marks);
      endings.add(ending.victory);
    }
    state = result.next;
    turns++;
  }
  assert.throws(()=>player.next());
}
assert.equal(endings.size, 2);
const showcase = new Player(books);
showcase.open();
assert.equal(showcase.next().result.freeAward, 1);
assert.equal(showcase.next().result.usedFree, true);
assert.equal(showcase.next().result.fire, true);
console.log({books:books.length, turns, endings:endings.size});
const wallet = new Player(books);
wallet.open();
assert.equal(wallet.gold, 1000);
assert.deepEqual(wallet.next().receipt, {cost:1, win:6, balance:1005});
assert.deepEqual(wallet.next().receipt, {cost:0, win:0, balance:1005});
for (let n=2; n<10; n++) wallet.next();
assert.equal(wallet.gold, 1243);
assert.throws(() => wallet.next());
wallet.open();
assert.equal(wallet.gold, 1243);
