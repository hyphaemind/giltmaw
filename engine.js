globalThis.Gilt = (() => {
  const base=[
    ['KOSCT','CSOTK','OTKKS','TCKOS'], ['SSSKO','ECTKO','OKTSC','SKOTC'],
    ['OCTKS','KKKKS','TOSCE','KOTES'], ['TEKOS','OCTKS','SCOTE','KETOS'],
    ['CCCKS','KTOSO','TOSKE','OSKTC'], ['TOKSC','SKOTE','OOOTS','SSSCK'],
    ['KECOT','TSOCK','ECTSO','CEKOS'], ['OTTSC','KOSCT','TTTTT','CTKOS'],
    ['SOTKC','OESCK','KTCOS','SSSSK'], ['KKKCT','OOOOK','SCTOE','OTKSC'],
    ['TECOS','KOTCE','CTSOK','SETKO'], ['CSKOT','SKOTC','OTKSC','SSSKO']
  ];
  const extra=[['CCCKE','OKTSC','KOSTC','TSCEK'],['OSKET','TOCES','EKCSO','KSTOC'],['KTSCO','OOOOE','TOSCK','CKOST'],['CTKOS','EKOSC','STCOK','TKECS']];
  function shuffle(a,r){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
  function deck(r=Math.random){return {base:shuffle(base,r).map(b=>shuffle(b,r)),extra:shuffle(extra,r).map(b=>shuffle(b,r))};}
  const start=()=>({armor:3,supply:8,free:0,marks:0,done:false});
  function settle(state,board){
    if(state.done)throw Error('Hunt is closed');
    const usedFree=state.free>0,hits=[];let line=0;
    for(const [row,strip] of board.entries()){
      const symbol=strip[0];let n=1;while(n<5&&strip[n]===symbol)n++;
      if(n>=3){hits.push({row,n,symbol});line+=[6,12,24][n-3]*(usedFree?2:1);}
    }
    const all=board.join(''),gems=[...all].filter(x=>x==='E').length,crowns=[...all].filter(x=>x==='C').length;
    const damage=Math.min(state.armor,hits.filter(h=>h.symbol==='S').length),freeAward=usedFree?0:damage,fire=gems>=3,bonus=fire?8+4*crowns:0,total=line+bonus;
    const armor=state.armor-damage,supply=state.supply-(usedFree?0:1),free=state.free-(usedFree?1:0)+freeAward;
    const next={armor,supply,free,marks:state.marks+total,done:free===0&&(supply===0||armor===0)};
    return {hits,line,fire,bonus,damage,freeAward,gems,crowns,total,usedFree,next};
  }
  return {deck,start,settle};
})();