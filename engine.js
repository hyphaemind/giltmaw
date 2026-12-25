class HuntPlayer {
  constructor(books, id = 0) {
    this.books = books;
    this.gold = 1000;
    this.index = Math.max(0, books.findIndex(b => b.id === id));
  }
  open() {
    const book = this.books[this.index];
    this.events = book.events;
    this.cursor = 1;
    this.index = this.index + 1 === this.books.length ? 1 : this.index + 1;
    return this.events[0].state;
  }
  next() {
    const reveal = this.events[this.cursor];
    if (reveal?.type !== 'reveal') throw Error('No spin available');
    this.cursor++;
    const cues = [];
    while (this.events[this.cursor].type !== 'settle') cues.push(this.events[this.cursor++]);
    const result = this.events[this.cursor++];
    const ending = this.events[this.cursor]?.type === 'huntEnd' ? this.events[this.cursor] : null;
    const cost = result.usedFree ? 0 : 1;
    this.gold += result.total - cost;
    return { board: reveal.board, result, cues, ending,
      receipt: {cost, win: result.total, balance: this.gold} };
  }
}
if (typeof module !== 'undefined') module.exports = HuntPlayer;