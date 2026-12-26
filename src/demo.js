class JadeDemo {
  constructor(search, books){
    this.params=new URLSearchParams(search);
    this.books=books;
    this.replay=false;
    this.social=this.params.get('social')==='true';
    this.currency=this.social?(this.params.get('currency')==='XSC'?'XSC':'XGC'):'GOLD';
    this.levels=[100000,200000,500000,1000000,2500000,5000000,10000000];
    this.amount=1000000;
    this.balance=1000000000;
    this.mode='base';
    this.jurisdiction={};
  }
  async init(){
    if(['sessionID','rgs_url','replay'].some(k=>this.params.has(k)))throw Error('Use the hosted game link to open a session or replay.');
    if(!this.books){
      const bytes=Uint8Array.from(atob(document.getElementById('records').textContent),c=>c.charCodeAt(0));
      this.books=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
    }
    const weights=typeof module==='undefined'?config.weights:require('../docs/math-0.6.0.json').artifact.demo.weights;
    this.totalWeight=0;
    this.ends=this.books.map(b=>this.totalWeight+=b.payoutMultiplier?weights.winning:weights.zero);
    this.first=this.books.find(b=>b.id===Number(this.params.get('hunt')));
    return null;
  }
  draw(ticket){
    let lo=0,hi=this.ends.length;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(ticket<this.ends[mid])hi=mid;else lo=mid+1;
    }
    return this.books[lo];
  }
  async play(amount){
    if(this.active||!this.levels.includes(amount)||amount>this.balance)throw Error('Check your play amount.');
    const book=this.first||this.draw(Math.floor(Math.random()*this.totalWeight));
    this.first=null;
    this.amount=amount;
    this.balance-=amount;
    this.active={events:book.events,amount,completed:0,costMultiplier:1,payoutMultiplier:book.payoutMultiplier/100,active:true};
    return {...this.active};
  }
  async save(count){if(this.active)this.active.completed=count;}
  async finish(){
    if(!this.active)return;
    const engine=typeof module==='undefined'?Ledger:require('../engine.js');
    this.balance+=engine.scale(this.amount,this.active.events.at(-1).marks);
    this.active=null;
  }
}
if(typeof module!=='undefined')module.exports=JadeDemo;