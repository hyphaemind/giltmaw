(() => {
  const $=id=>document.getElementById(id),reels=[],names=Ledger.names;
  const glyph=k=>`<i class="glyph ${k}" role="img" aria-label="${names[k]}"></i>`;
  const main=document.querySelector('main'), guide=$('guide'), dial=$('spin');
  for(let i=0;i<25;i++){
    const spark=document.createElement('i');
    spark.style.cssText=`left:${(i*47)%100}%;animation-delay:-${i*.81}s;animation-duration:${5+i%6}s`;
    $('sparks').append(spark);
  }
  const idle=['KOEST','SCOKT','TOECS','CTSKO'],wait=ms=>new Promise(r=>setTimeout(r,ms));
  const client=new RoundSource(location.search), sound=$('sound'), speed=$('speed');
  const level=$('level'), higher=$('higher'), lower=$('lower'), steps=$('amountBox').querySelector('.steps');
  const picker=$('picker'), amounts=$('amounts');
  const fmt=n=>Ledger.money(n,client.currency,client.social);
  const times=n=>`${Number((n/100).toFixed(2))}×`;
  const opened=performance.now();
  let busy=false,fast=false,locked=false,round=null,turns=[],accepted=0,net=0,pending=null;
  const replay=client.replay;
  if(replay)$('loading').textContent='Loading replay…';
  const pools=Object.fromEntries(Object.entries(config.rules.weights).map(([mode,weights])=>[mode,Object.entries(weights).map(([key,n])=>key.repeat(n)).join('')]));
  for(let c=0;c<5;c++){const col=document.createElement('div');col.className='reel';col.style.setProperty('--i',c);for(let row=0;row<4;row++){const cell=document.createElement('div');cell.className='cell';col.append(cell);}reels.push(col);$('grid').append(col);}
  function renderCol(c,b){[...reels[c].children].forEach((cell,r)=>{const k=b[r][c];cell.dataset.relic=k;cell.innerHTML=glyph(k);});}
  const tiers=config.rules.multipliers.map(n=>{
    const tag=document.createElement('span');tag.textContent=n+'×';$('tiers').append(tag);return tag;
  });
  function fit(el){
    el.style.removeProperty('font-size');
    if(!el.clientWidth||el.scrollWidth<=el.clientWidth)return;
    const natural=parseFloat(getComputedStyle(el).fontSize);
    el.style.fontSize=Math.max(10,Math.floor(natural*el.clientWidth/el.scrollWidth))+'px';
    if(el.scrollWidth>el.clientWidth && el.matches('.value b'))el.classList.add('wrap');
  }
  function value(key,text){
    const el=$(key);el.classList.remove('wrap');el.textContent=text;fit(el);
  }
  function say(a,b=''){
    value('verdict',a);value('detail',b);
  }
  function display(armor,free,marks){
    $('spins').textContent=free;
    tiers.forEach((el,i)=>el.classList.toggle('current',i===3-armor));
    value('win',fmt(Ledger.scale(accepted,marks)));
  }
  function update(){
    const label=replay?(turns.length?'Play again':'Play'):'Spin';
    dial.firstElementChild.textContent=label;dial.setAttribute('aria-label',label);
    dial.dataset.state=busy?'moving':'ready';dial.disabled=busy;
    $('receipt').disabled=busy||!turns.length;$('rules').disabled=busy;
    const list=client.levels, idx=list.indexOf(client.amount), blocked=busy||replay||Boolean(pending)||locked;
    const active=document.activeElement, wasStep=active===higher||active===lower;
    level.disabled=blocked;
    higher.disabled=blocked||idx<0||idx>=list.length-1;
    lower.disabled=blocked||idx<=0;
    if(wasStep&&active.disabled&&!blocked&&!main.hidden&&!document.querySelector('dialog[open]'))level.focus({preventScroll:true});
    level.setAttribute('aria-label',`Play amount: ${fmt(client.amount)}`);
    if(!replay){
      value('balance',fmt(client.balance));
      for(const btn of amounts.children)btn.setAttribute('aria-pressed',String(Number(btn.dataset.amount)===client.amount));
    }
    value('cost',fmt(client.amount));
    sessionInfo();
  }
  function sessionInfo(){
    const flags=client.jurisdiction,info=[];
    if(flags.displayRTP)info.push(`RTP ${config.rtp}%`);
    if(flags.displayNetPosition)info.push(`Net ${fmt(net)}`);
    if(flags.displaySessionTimer){
      const secs=Math.floor((performance.now()-opened)/1000);
      info.push(`${Math.floor(secs/60)}:${String(secs%60).padStart(2,'0')}`);
    }
    $('sessionInfo').hidden=!info.length;$('sessionInfo').textContent=info.join(' · ');
  }
  function clear(){document.querySelectorAll('.cell.hit,.cell.flame').forEach(e=>e.classList.remove('hit','flame'));}
  function paint(board){reels.forEach((_,c)=>renderCol(c,board));}
  function restore(last){
    clear();
    const state=last?.result.next??{armor:3,free:0,marks:0};
    if(last){paint(last.board);highlight(last.result);}
    Evolution.setVault(!state.armor);Evolution.setArmor(state.armor);
    display(state.armor,state.free,state.marks);
  }
  function highlight(res){
    for(const h of res.hits)for(let c=0;c<h.n;c++)reels[c].children[h.row].classList.add('hit');
    if(res.fire)document.querySelectorAll('.cell[data-relic="C"],.cell[data-relic="E"]').forEach(e=>e.classList.add('flame'));
  }
  async function roll(board,res){
    const pool=pools[res.usedFree?'free':'base'];
    const draw=()=>pool[Math.floor(Math.random()*pool.length)];
    const multiple=fast?2.6:1;
    LairAudio.play('launch');
    await Promise.all(reels.map(async(col,c)=>{
      if(!Stage.quiet()&&!document.hidden){
        await wait(c*45/multiple);
        if(!Stage.quiet()&&!document.hidden){
          const step=col.children[1].offsetTop-col.children[0].offsetTop, old=[...col.children].map(e=>e.dataset.relic), mid=Array.from({length:9+c},draw);
          const ids=[...board.map(row=>row[c]),...mid,...old], distance=(ids.length-board.length)*step;
          const shell=document.createElement('div'),film=document.createElement('div');shell.className='strip-shell';shell.setAttribute('aria-hidden','true');film.className='film';shell.append(film);
          film.innerHTML=ids.map(k=>`<div class="film-cell" style="height:${step}px">${glyph(k)}</div>`).join('');col.classList.remove('lock');col.append(shell);
          const move=y=>`translate3d(0,${y}px,0)`;
          const a=film.animate([{transform:move(-distance),offset:0},{transform:move(-distance-8),offset:.09,easing:'cubic-bezier(.4,0,.76,.56)'},{transform:move(-step*2.9),offset:.67,easing:'cubic-bezier(.12,.6,.32,1)'},{transform:move(5),offset:.93},{transform:move(0)}],{duration:(670+c*125)/multiple,fill:'both'});
          await a.finished.catch(()=>{});shell.remove();
        }
      }
      renderCol(c,board);col.classList.add('lock');
      if(!Stage.quiet()&&!document.hidden)LairAudio.play('stop',c);
    }));
    highlight(res);
  }
  async function count(from,to,ms){
    const start=performance.now();let last=0;
    while(!Stage.quiet()&&!document.hidden&&!Stage.skipped()){
      const elapsed=performance.now()-start;
      if(elapsed>=ms)break;
      const step=Ledger.progress(from,to,1-(1-elapsed/ms)**3);
      $('win').textContent=fmt(Ledger.scale(accepted,step));
      if(elapsed-last>95&&to-from>=500){LairAudio.play('tick',elapsed/ms);last=elapsed;}
      await wait(20);
    }
    value('win',fmt(Ledger.scale(accepted,to)));
  }
  async function present({board,result:res,cues},i){
    clear();
    say(res.usedFree?`Free spin ${i}`:'Dragon hunt',`${res.lineMultiplier}× lines`);
    await roll(board,res);
    await Stage.present(res,cues);
    const {marks,armor,free}=res.next;
    let done=marks-res.total;
    const list=Ledger.parts(res);
    for(const p of list){
      if(!Stage.skipped()){
        if(p.symbol)LairAudio.play('line',p.symbol);
        if(p.name==='Ember Vault')LairAudio.play('gift');
      }
      const amount=Ledger.scale(accepted,done+p.marks)-Ledger.scale(accepted,done);
      say(p.name,'+'+fmt(amount));
      await count(done,done+p.marks,(fast?175:365)+(p.marks>=1000?(fast?180:550):0));
      done+=p.marks;
      if(!document.hidden&&!Stage.skipped())await wait(Stage.quiet()?65:fast?105:210);
    }
    display(armor,free,marks);
    if(free){
      const title=res.freeAward?(armor?'Dragon hunt':'Ember Vault'):res.damage?'Blade Strike':list.length?'Spin total':'No match';
      const extra=res.freeAward?`+${res.freeAward} free · `:list.length?`${fmt(Ledger.scale(accepted,res.total))} · `:'';
      say(title,extra+config.rules.multipliers[3-armor]+'× lines');
      if(!document.hidden)await wait(Stage.quiet()?100:fast?220:res.damage?780:390);
    }
  }
  function fail(e,allowReturn=false){
    if(!allowReturn)locked=true;
    LairAudio.stopAll();$('loading').hidden=true;
    const box=$('errorBox');
    $('problem').textContent=replay?'Replay unavailable':allowReturn?'Check play amount':'Connection interrupted';
    $('reason').textContent=e.code||config.demo||allowReturn?e.message:'The round could not be displayed. Reload to recover.';
    $('retry').textContent=allowReturn?'Return':'Reload';
    $('retry').onclick=()=>allowReturn?box.close():location.reload();
    box.oncancel=e=>{if(!allowReturn)e.preventDefault();};
    box.showModal();
  }
  async function spin(){
    if(busy||main.hidden||document.querySelector('dialog[open]')||dial.disabled)return;
    busy=true;const before=performance.now();
    try{
      LairAudio.unlock();update();
      if(!pending&&!replay&&client.balance<client.amount){
        fail(Error('Not enough balance. Choose a lower play amount.'),true);return;
      }
      if(!pending&&!replay)say('Opening round…');
      round=pending||await client.play(client.amount);
      if(!replay)pending=null;
      turns=Ledger.unpack(round.events);accepted=round.amount;
      restore(turns[round.completed-1]);update();
      for(let i=round.completed;i<turns.length;i++){
        if(document.hidden)await new Promise(resolve=>document.addEventListener('visibilitychange',resolve,{once:true}));
        await present(turns[i],i);
        if(!replay)await client.save(i+1);
      }
      const ending=turns.at(-1).ending;
      const gross=Ledger.scale(accepted,ending.marks), delta=gross-accepted;
      const delay=(client.jurisdiction.minimumRoundDuration||0)-(performance.now()-before);
      if(delay>0)await wait(delay);
      if(!replay){await client.finish();net+=delta;update();}
      if(turns.length>1 && delta>0 && round.completed<turns.length)await Stage.close(ending,fmt(gross));
      else if(delta<=0)LairAudio.play('neutral');
      const result=ending.victory?'Vault opened':turns.length>1?'Hunt over':gross?'Round complete':'No match';
      say(replay?`Replay · ${times(ending.marks)}`:result,replay?`Win ${fmt(gross)}`:`Round net: ${delta>0?'+':''}${fmt(delta)}`);
    }catch(e){
      const recoverable=['ERR_IPB','INVALID_AMOUNT'].includes(e.code);
      say(recoverable?'Choose an amount':'Round interrupted');
      fail(e,recoverable);
    }finally{busy=false;update();}
  }
  function audioState(){
    sound.setAttribute('aria-pressed',String(LairAudio.muted()));
    sound.title=LairAudio.muted()?'Enable sound':'Mute sound';
    sound.setAttribute('aria-label',sound.title);
  }
  function enter(){
    LairAudio.unlock();LairAudio.play('tap');
    guide.close();main.hidden=false;document.body.classList.remove('opening');
    paint(idle);accepted=client.amount;restore();update();
    say('Break three scales',`${config.rules.huntSpins} free spins on a sword line`);
    dial.focus({preventScroll:true});
    if(pending)spin();
  }
  async function boot(){
    pending=await client.init();
    if(pending)Ledger.unpack(pending.events);
    const flags=client.jurisdiction;
    Stage.options(false,!flags.disabledSlamstop);
    speed.hidden=!!flags.disabledTurbo;
    audioState();Guide.overview();
    document.body.classList.toggle('replay',replay);
    $('wallet').hidden=level.hidden=steps.hidden=!!replay;
    if(config.demo&&!client.social)$('balanceName').textContent='Gold';
    $('quest').textContent=pending?replay?'Round replay':'Continue your hunt':'Break three scales. Open the Ember Vault.';
    if(replay){
      $('amountName').textContent=`Base ${pending.costMultiplier}×`;
      const data=$('replayData');data.hidden=false;
      data.textContent=`Base · ${fmt(pending.amount)} × ${pending.costMultiplier} = ${fmt(pending.amount)}`;
      $('enter').textContent='Play';
    }else{
      for(const n of client.levels){
        const btn=document.createElement('button');
        btn.textContent=fmt(n);
        btn.dataset.amount=String(n);
        btn.setAttribute('aria-pressed',String(n===client.amount));
        amounts.append(btn);
      }
      if(pending)$('enter').textContent='Resume';
      if(flags.displaySessionTimer)setInterval(sessionInfo,1000);
    }
    $('loading').hidden=true;guide.showModal();
  }
  function canEdit(){
    return !busy&&!replay&&!pending&&!locked&&!main.hidden&&!document.querySelector('dialog[open]');
  }
  function step(delta){
    if(!canEdit())return;
    const list=client.levels, idx=list.indexOf(client.amount), next=list[idx+delta];
    if(idx<0||next===undefined)return;
    LairAudio.unlock();LairAudio.play('tap');
    client.amount=next;update();
  }
  level.onclick=()=>{
    if(!canEdit())return;
    LairAudio.unlock();LairAudio.play('tap');
    picker.showModal();
    amounts.querySelector('[aria-pressed="true"]')?.focus();
  };
  higher.onclick=()=>step(1);
  lower.onclick=()=>step(-1);
  amounts.onclick=e=>{
    const btn=e.target.closest('button[data-amount]');
    if(!btn||busy||replay||pending||locked||!picker.open)return;
    const next=Number(btn.dataset.amount);
    if(!client.levels.includes(next))return;
    LairAudio.unlock();LairAudio.play('tap');
    client.amount=next;picker.close();update();
  };
  $('closePicker').onclick=()=>{LairAudio.unlock();LairAudio.play('tap');picker.close();};
  picker.addEventListener('close',()=>{if(!main.hidden&&!replay)level.focus({preventScroll:true});});
  guide.oncancel=e=>e.preventDefault();
  $('enter').onclick=enter;
  $('rules').onclick=$('learn').onclick=()=>Guide.rules(client);
  $('receipt').onclick=()=>Guide.receipts(turns,accepted,fmt);
  sound.onclick=()=>{LairAudio.unlock();LairAudio.toggle();audioState();LairAudio.play('tap');};
  speed.onclick=()=>{
    if(client.jurisdiction.disabledTurbo)return;
    fast=!fast;speed.setAttribute('aria-pressed',String(fast));
    Stage.options(fast,!client.jurisdiction.disabledSlamstop);LairAudio.play('tap');
  };
  dial.onclick=spin;
  document.addEventListener('keydown',e=>{
    if(e.repeat&&(e.code==='Space'||e.key==='Enter')){e.preventDefault();return;}
    if(e.code!=='Space'||(e.target!==dial&&e.target!==document.body))return;
    if(document.querySelector('dialog[open]'))return;
    e.preventDefault();
    if(e.altKey||e.metaKey||e.ctrlKey||client.jurisdiction.disabledSpacebar)return;
    if(!replay||e.target===dial)spin();
  });
  addEventListener('resize',()=>{
    if(!main.hidden)for(const el of document.querySelectorAll('.value b,#verdict,#detail')){el.classList.remove('wrap');fit(el);}
  });
  boot().catch(e=>fail(e));
})();