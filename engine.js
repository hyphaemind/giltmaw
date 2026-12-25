class HuntPlayer {
  constructor(books) {
    this.books = books;
    this.gold = 100000;
  }
  open(id) {
    if (this.events && this.events[this.cursor]?.type !== 'huntEnd') throw Error('Round still active');
    const book = id == null ? this.books[Math.floor(Math.random()*this.books.length)] : this.books.find(b=>b.id===id);
    if (!book) throw Error('Unknown recording');
    this.events = book.events;
    this.cursor = 1;
    return this.events[0].state;
  }
  next() {
    const reveal = this.events?.[this.cursor];
    if (reveal?.type !== 'reveal') throw Error('No spin available');
    const cost = reveal.usedFree ? 0 : 100;
    if (this.gold < cost) throw Error('Not enough gold');
    let i = this.cursor + 1;
    const cues = [];
    while (this.events[i] && this.events[i].type !== 'settle') cues.push(this.events[i++]);
    const result = this.events[i++];
    if (!result || result.usedFree !== reveal.usedFree || !Number.isSafeInteger(result.total) || result.total < 0) throw Error('Invalid settlement');
    const ending = this.events[i]?.type === 'huntEnd' ? this.events[i] : null;
    this.cursor = i;
    this.gold += result.total - cost;
    return { board: reveal.board, result, cues, ending,
      receipt: {cost, win: result.total, balance: this.gold} };
  }
}
if (typeof module !== 'undefined') module.exports = HuntPlayer;
