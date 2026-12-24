require('./engine.js');
const deck=Gilt.raid(()=>0.999999), memo=new Map();
function totals(mask,charge){
  if(!mask)return new Map([[0,1]]);
  const key=mask*3+charge;if(memo.has(key))return memo.get(key);
  const out=new Map();
  deck.forEach((board,i)=>{if(!(mask & 1<<i))return;const s=Gilt.score(board,charge);
    for(const [rest,n] of totals(mask^(1<<i),s.charge))out.set(rest+s.total,(out.get(rest+s.total)||0)+n);
  });memo.set(key,out);return out;
}
const outcomes=totals((1<<deck.length)-1,0), n=[...outcomes.values()].reduce((a,b)=>a+b,0);
const mean=[...outcomes].reduce((s,[pay,p])=>s+pay*p/n,0), std=Math.sqrt([...outcomes].reduce((s,[pay,p])=>s+(pay-mean)**2*p/n,0));
const low=Math.min(...outcomes.keys()),high=Math.max(...outcomes.keys());
console.log(JSON.stringify({orders:n,min:low,max:high,maxOrders:outcomes.get(high),mean:+mean.toFixed(4),std:+std.toFixed(4),lineBoards:deck.filter(b=>Gilt.score(b,0).line>0).length,gems:deck.reduce((sum,b)=>sum+Gilt.score(b,0).gems,0)},null,2));
