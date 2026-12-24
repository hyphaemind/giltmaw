globalThis.Gilt = (() => {
  const boards = [
    ['KOSCT','CSOTK','OTKKS'], ['SSSKO','ECTKO','OKTSC'],
    ['OCTKS','KKKKS','TOSCE'], ['TEKOS','OCTKS','SCOTE'],
    ['CCCKS','KTOSO','TOSKE'], ['TOKSC','SKOTE','OOOTS'],
    ['KECOT','TSOCK','ECTSO'], ['OTTSC','KOSCT','TTTTT'],
    ['SOTKC','OESCK','KTCOS'], ['KKKCT','OOOOK','SCTOE'],
    ['TECOS','KOTCE','CTSOK'], ['CSKOT','SKOTC','OTKSC']
  ];
  function score(board, charge) {
    const hits = []; let line = 0;
    for (const [row, strip] of board.entries()) {
      let n = 1; while (n < 5 && strip[n] === strip[0]) n++;
      if (n >= 3) { line += [6,12,24][n-3]; hits.push({row,n}); }
    }
    const all = board.join(''), gems = [...all].filter(x => x === 'E').length, crowns = [...all].filter(x => x === 'C').length;
    const fire = Math.floor((charge+gems)/3), bonus = fire*(8+4*crowns);
    return {line,hits,gems,crowns,fire,bonus,charge:(charge+gems)%3,total:line+bonus};
  }
  function shuffle(a,random) {
    const b = [...a]; for(let i=b.length-1;i>0;i--) {const j=Math.floor(random()*(i+1));[b[i],b[j]]=[b[j],b[i]];} return b;
  }
  function raid(random=Math.random) {return shuffle(boards,random).map(b=>shuffle(b,random));}
  return {score, raid};
})();
