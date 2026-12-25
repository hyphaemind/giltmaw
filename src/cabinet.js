(() => {
  const $=id=>document.getElementById(id),reels=[],names={K:'Key',C:'Crown',S:'Sword',O:'Orb',T:'Torch',E:'Emerald'};
  const glyph=k=>`<svg class="glyph" viewBox="0 0 100 100" role="img" aria-label="${names[k]}"><use href="#${k}"/></svg>`;
  const idle=['KOEST','SCOKT','TOECS','CTSKO'],wait=ms=>new Promise(r=>setTimeout(r,ms));let state,turn=0,busy=false;
  const player=new HuntPlayer(library.books,Number(new URLSearchParams(location.search).get('hunt')));
  for(let c=0;c<5;c++){const col=document.createElement('div');col.className='reel';col.style.setProperty('--i',c);for(let row=0;row<4;row++){const cell=document.createElement('div');cell.className='cell';col.append(cell);}reels.push(col);$('grid').append(col);}
  function renderCol(c,b){[...reels[c].children].forEach((cell,r)=>{const k=b[r][c];cell.dataset.relic=k;cell.innerHTML=glyph(k);});}
  function say(a,b=''){$('verdict').textContent=a;$('detail').textContent=b;}
  function update(){const s=state,spin=$('spin'),label=s.done?'New hunt':s.free?'Play free spin':'Spin';spin.setAttribute('aria-label',label);spin.title=label;spin.dataset.state=s.done?'end':s.free?'free':'ready';$('free').hidden=!s.free;$('free').textContent=s.free?'FREE':'';spin.querySelector('svg').style.display=s.free?'none':'';$('resources').textContent=`Armor ${s.armor} / 3 · Provisions ${s.supply} / 8 · Free spins ${s.free} · Marks ${s.marks}`;}
  function clear(){document.querySelectorAll('.cell.hit,.cell.flame').forEach(e=>e.classList.remove('hit','flame'));}
  function reset(){state=player.open();Evolution.setVault(false);Evolution.setArmor(state.armor);turn=0;clear();reels.forEach((_,c)=>renderCol(c,idle));say('Break the dragon’s armor.','Line up three swords from the left.');update();}
  async function spin(){if(busy||$('guide').open)return;if(state.done){reset();return;}busy=true;$('spin').disabled=true;$('spin').dataset.state='moving';clear();say(state.free?(state.armor?'Free spin':'Ember Vault'):'Hunting…',state.free?'Double line marks':'');const {board,result:res,cues,ending}=player.next();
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
    try {
      await Stage.present(res,cues,ending);
    } finally {
      update();
      const entering=cues.some(e=>e.type==='vaultEnter');
      const power=[res.chest?'Chest':'',res.orb>1?'Orb ×2':'',res.ignite?'Crownfire':''].filter(Boolean).join(' + ');
      const label=state.done?(state.armor?'The dragon holds.':'The dragon yields.'):entering?'Ember Vault':res.damage?'Blade Strike':res.fire?'Emerald breath':power||(res.hits.length?'Relics aligned':'No match');
      const detail=state.done?`${res.vault?`Vault +${res.vault} · `:''}${state.marks} total · New hunt`:[
        entering?'Final free spin':res.damage?`${res.damage} scale broken · ${state.armor} left · +1 free spin`:'',
        res.fire?`Breath · ${res.crowns} crowns`:'',
        res.ignite?`${res.columns.length} columns lit`:'',
        res.chest?`Chest +${res.chest}`:'',
        res.total?`+${res.total} marks`:'No damage'
      ].filter(Boolean).join(' · ');
      say(label,detail);
      busy=false;
      $('spin').disabled=false;
    }
  }
  document.addEventListener('keydown',event=>{if(event.code==='Space'&&!event.repeat&&!$('guide').open&&event.target===document.body){event.preventDefault();spin();}});
  $('spin').onclick=spin;$('rules').onclick=()=>$('guide').showModal();reset();document.body.classList.add('boot');setTimeout(()=>document.body.classList.remove('boot'),1200);
})();