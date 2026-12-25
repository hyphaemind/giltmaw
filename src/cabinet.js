(() => {
  const $=id=>document.getElementById(id),reels=[],names={K:'Key',C:'Crown',S:'Sword',O:'Orb',T:'Torch',E:'Emerald'};
  const glyph=k=>`<i class="glyph ${k}" role="img" aria-label="${names[k]}"></i>`;
  const main=document.querySelector('main'), guide=$('guide'), dial=$('spin');
  const gold=n=>(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  let started=false;
  for(let i=0;i<25;i++){
    const spark=document.createElement('i');
    spark.style.cssText=`left:${(i*47)%100}%;animation-delay:-${i*.81}s;animation-duration:${5+i%6}s`;
    $('sparks').append(spark);
  }
  const idle=['KOEST','SCOKT','TOECS','CTSKO'],wait=ms=>new Promise(r=>setTimeout(r,ms));let state,turn=0,busy=false;
  const player=new HuntPlayer(library.books);
  const replay=Number(new URLSearchParams(location.search).get('hunt'));
  const first=library.books.find(b=>b.id===replay)?.id;
  for(let c=0;c<5;c++){const col=document.createElement('div');col.className='reel';col.style.setProperty('--i',c);for(let row=0;row<4;row++){const cell=document.createElement('div');cell.className='cell';col.append(cell);}reels.push(col);$('grid').append(col);}
  function renderCol(c,b){[...reels[c].children].forEach((cell,r)=>{const k=b[r][c];cell.dataset.relic=k;cell.innerHTML=glyph(k);});}
  function say(a,b=''){$('verdict').textContent=a;$('detail').textContent=b;}
  function showSpins(){
    $('spins').textContent=state.free;
  }
  function update(){
    const label=state.free?'Free spin':'Spin';
    dial.setAttribute('aria-label',label);
    dial.title=label;
    dial.dataset.state=state.free?'free':'ready';
    dial.firstElementChild.textContent=label;
    $('balance').textContent=gold(player.gold);
    $('cost').textContent=state.free?'Free':gold(100);
    $('win').textContent=gold(state.marks);
    showSpins();
    $('rules').disabled=busy;
    dial.disabled=busy||(!state.free&&player.gold<100);
    if(!busy&&dial.disabled)say('Demo over','Reload to reset virtual gold.');
  }
  function clear(){document.querySelectorAll('.cell.hit,.cell.flame').forEach(e=>e.classList.remove('hit','flame'));}
  function reset(id){
    state=player.open(id);Evolution.setVault(false);Evolution.setArmor(state.armor);
    turn=0;clear();
  }
  async function spin(){
    if(!started||busy||guide.open||main.hidden)return;
    if(dial.disabled)return;
    if(state.done)reset();
    busy=dial.disabled=$('rules').disabled=true;
    dial.dataset.state='moving';
    clear();
    say(state.free?(state.armor?'Free spin':'Ember Vault'):'Hunting…',state.free?'Double line wins':'');
    const {board,result:res,cues,ending,receipt}=player.next();
    $('balance').textContent=gold(receipt.balance-receipt.win);
    $('win').textContent=gold(state.marks);
    await Promise.all(reels.map(async(col,c)=>{
      if(!Stage.quiet()){
        await wait(c*45);
        if(!Stage.quiet()){
          const step=col.children[1].offsetTop-col.children[0].offsetTop, old=[...col.children].map(e=>e.dataset.relic), mid=Array.from({length:9+c},(_,i)=>'KOSCTE'[(i*5+c+turn)%6]);
          const ids=[...board.map(row=>row[c]),...mid,...old], distance=(ids.length-board.length)*step;
          const shell=document.createElement('div'),film=document.createElement('div');shell.className='strip-shell';shell.setAttribute('aria-hidden','true');film.className='film';shell.append(film);
          film.innerHTML=ids.map(k=>`<div class="film-cell" style="height:${step}px">${glyph(k)}</div>`).join('');col.classList.remove('lock');col.append(shell);
          const move=y=>`translate3d(0,${y}px,0)`;
          const a=film.animate([{transform:move(-distance),offset:0},{transform:move(-distance-8),offset:.09,easing:'cubic-bezier(.4,0,.76,.56)'},{transform:move(-step*2.9),offset:.67,easing:'cubic-bezier(.12,.6,.32,1)'},{transform:move(5),offset:.93},{transform:move(0)}],{duration:670+c*125,fill:'both'});
          await a.finished.catch(()=>{});shell.remove();
        }
      }
      renderCol(c,board);col.classList.add('lock');
    }));
    for(const h of res.hits)for(let c=0;c<h.n;c++)reels[c].children[h.row].classList.add('hit');
    if(res.fire)document.querySelectorAll('.cell[data-relic="C"],.cell[data-relic="E"]').forEach(e=>e.classList.add('flame'));
    state=res.next;
    turn++;
    $('balance').textContent=gold(receipt.balance);
    $('win').textContent=gold(state.marks);
    showSpins();
    try {
      await Stage.present(res,cues,ending);
    } finally {
      const entering=cues.some(e=>e.type==='vaultEnter');
      const power=res.chest?'Chest':res.orb>1?'Orb ×2':res.ignite?'Crownfire':'';
      const label=ending&&res.usedFree?(ending.victory?'The dragon yields':'The dragon holds'):
        entering?'Ember Vault':res.freeAward?'7 free spins':res.damage?'Blade Strike':
        res.fire?'Dragonfire':power||(res.hits.length?'Relics aligned':'No match');
      const net=state.marks-100;
      const detail=state.done?`Round net: ${net>0?'+':''}${gold(net)}`:
        entering?'+1 spin · +12 on last spin':state.armor?`${state.armor} ${state.armor===1?'scale':'scales'} left · +${gold(res.total)}`:
        `Vault · +${gold(res.total)}`;
      say(label,detail);
      busy=false;
      update();
    }
  }
  function showGuide(){
    if(busy||guide.open)return;
    $('enter').textContent=started?'Back to the hunt':'Enter the lair';
    document.body.classList.add('opening');
    main.hidden=true;
    guide.showModal();
    guide.scrollTop=0;
  }
  function enter(){
    guide.close();
    main.hidden=false;
    document.body.classList.remove('opening');
    if(!started){
      started=true;reset(first);
      reels.forEach((_,c)=>renderCol(c,idle));
      say(first?`Replay #${first}`:'Dragon hunt','Sword line: 7 free spins');update();
      document.body.classList.add('boot');
      setTimeout(()=>document.body.classList.remove('boot'),1200);
    }
    dial.focus({preventScroll:true});
  }
  guide.addEventListener('cancel',e=>{e.preventDefault();if(started)enter();});
  document.addEventListener('keydown',e=>{
    if(guide.open&&e.code==='Space'&&e.target!==$('enter'))e.preventDefault();
    if(e.repeat&&(e.code==='Space'||e.key==='Enter'))e.preventDefault();
    if(!e.repeat&&e.code==='Space'&&!guide.open&&e.target===document.body){e.preventDefault();spin();}
  });
  dial.onclick=spin;
  $('enter').onclick=enter;
  $('rules').onclick=showGuide;
  showGuide();
})();
