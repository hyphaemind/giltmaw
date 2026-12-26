const Ledger = (() => {
  const names = {S:'Sword',C:'Crown',K:'Key',O:'Orb',T:'Torch',E:'Emerald'};
  const prefix = {USD:'$',CAD:'CA$',JPY:'¥',EUR:'€',RUB:'₽',CNY:'CN¥',PHP:'₱',INR:'₹',IDR:'Rp',KRW:'₩',BRL:'R$',MXN:'MX$',TRY:'₺',PEN:'S/',NGN:'₦',ILS:'₪',TWD:'NT$',KWD:'KD',JOD:'JD',CRC:'₡',SGD:'SG$',MYR:'RM',BHD:'BD',PKR:'₨',NZD:'NZ$',BOB:'Bs',GHS:'GH₵',KES:'KSh',BAM:'KM',TZS:'TSh',UGX:'USh',AUD:'A$',BWP:'P',GEL:'₾',HNL:'L',JMD:'J$',PGK:'K',TTD:'TT$',UAH:'₴',XCD:'EC$'};
  const suffix = {DKK:'kr',NOK:'kr',ISK:'kr',PLN:'zł',VND:'₫',XOF:'CFA',XGC:'GC',XSC:'SC',XEC:'SC',XRC:'SC',WRW:'SC',GOLD:''};
  const decimals = new Map();
  for(const [n,codes] of [[0,'JPY IDR KRW VND CLP ISK UGX XOF SHIB'],[3,'KWD JOD TND OMR BHD'],[4,'APE CRO DOGE EOS LINK POL SAND TRUMP TRX UNI XRP'],[6,'BTC BCH BNB ETH LTC SOL']]){
    for(const code of codes.split(' '))decimals.set(code,n);
  }
  function money(amount, code, social=false){
    if(!Number.isSafeInteger(amount))throw Error('Invalid amount');
    const head=social?'':(prefix[code]??'');
    const tail=head?'':(suffix[code]??code);
    const units=BigInt(Math.abs(amount));
    const frac=String(units%1000000n).padStart(6,'0').replace(/0+$/,'').padEnd(decimals.get(code)??2,'0');
    return (amount<0?'-':'')+head+(units/1000000n).toLocaleString('en-US')+(frac?'.'+frac:'')+(tail?' '+tail:'');
  }
  function scale(amount, marks){
    if(!Number.isSafeInteger(amount)||amount<1||!Number.isSafeInteger(marks)||marks<0)throw Error('Invalid amount');
    const value=Number(BigInt(amount)*BigInt(marks)/100n);
    if(!Number.isSafeInteger(value))throw Error('Amount out of range');
    return value;
  }
  function progress(from,to,t){return from+Math.round((to-from)*Math.max(0,Math.min(1,t)));}
  function parts(r){
    const awards=[];
    if(r.line){
      if(r.hits.every(h=>Number.isSafeInteger(h.win))){
        for(const h of r.hits)awards.push({name:`Row ${h.row+1} · ${h.n} ${names[h.symbol]}${h.symbol==='T'?'es':'s'}`,marks:h.win,symbol:h.symbol});
      }else awards.push({name:'Lines '+r.hits.map(h=>h.row+1).join(', '),marks:r.line,symbol:r.hits[0]?.symbol});
    }
    for(const [key,name] of [['bonus','Dragonfire'],['chest','Chest'],['ignite','Crownfire'],['vault','Ember Vault']]){
      if(r[key])awards.push({name,marks:r[key]});
    }
    return awards;
  }
  function unpack(events){
    function check(ok){if(!ok)throw Error('Incomplete round data');}
    check(Array.isArray(events)&&events[0]?.type==='huntStart'&&events.at(-1)?.type==='huntEnd');
    const turns=[];
    let pos=1,total=0;
    while(pos<events.length-1){
      const reveal=events[pos++], cues=[];
      check(reveal.type==='reveal'&&Array.isArray(reveal.board)&&reveal.board.length===4&&reveal.board.every(row=>typeof row==='string'&&/^[CSKETO]{5}$/.test(row)));
      while(pos<events.length-1&&events[pos].type!=='settle')cues.push(events[pos++]);
      const result=events[pos++];
      check(result?.type==='settle'&&result.usedFree===Boolean(turns.length)&&reveal.usedFree===result.usedFree);
      check(Array.isArray(result.hits)&&result.hits.every(h=>Number.isInteger(h.row)&&h.row>=0&&h.row<4&&[3,4,5].includes(h.n)&&Object.hasOwn(names,h.symbol)));
      const list=parts(result);
      check(list.every(p=>Number.isSafeInteger(p.marks)&&p.marks>=0)&&list.reduce((v,p)=>v+p.marks,0)===result.total);
      total+=result.total;
      const ending=pos===events.length-1?events[pos]:null;
      check(result.next?.marks===total && result.next.done===Boolean(ending));
      check(Number.isInteger(result.next.armor)&&result.next.armor>=0&&result.next.armor<=3&&Number.isSafeInteger(result.next.free)&&result.next.free>=0);
      turns.push({board:reveal.board,result,cues,ending});
    }
    check(turns.length>0 && total===events.at(-1).marks);
    return turns;
  }
  return {money,scale,unpack,names,parts,progress};
})();
if(typeof module!=='undefined')module.exports=Ledger;
