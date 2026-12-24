(() => {
  const $=id=>document.getElementById(id), reels=[], names={K:'Key',C:'Crown',S:'Sword',O:'Orb',T:'Torch',E:'Emerald'};
  const glyph=k=>`<svg class="glyph" viewBox="0 0 100 100" role="img" aria-label="${names[k]}"><use href="#${k}"/></svg>`;
  const idle=['KOEST','SCOKT','TOECS'];
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'), wait=ms=>new Promise(r=>setTimeout(r,ms));
  let bank=0,charge=0,turn=0,deck=Gilt.raid(),busy=false;
  for(let c=0;c<5;c++) {let column=document.createElement('div');column.className='reel';column.style.setProperty('--i',c);for(let r=0;r<3;r++){let cell=document.createElement('div');cell.className='cell';column.append(cell);} $('grid').append(column);reels.push(column);}
  function renderCol(c,b){[...reels[c].children].forEach((cell,r)=>{const k=b[r][c];cell.dataset.relic=k;cell.innerHTML=glyph(k);});}
  function count(){ $('bank').textContent=bank;$('round').textContent=String(turn).padStart(2,'0')+' / 12';$('charge').textContent=charge+' / 3';document.querySelectorAll('.pips i').forEach((p,i)=>p.classList.toggle('lit',i<charge)); }
  function show(a,b){$('verdict').textContent=a;$('detail').textContent=b;}
  function clear(){document.querySelectorAll('.hit,.flame').forEach(e=>e.classList.remove('hit','flame'));$('burst').replaceChildren();$('sweep').className='';document.querySelector('.portrait').classList.remove('awake');}
  function reset(){turn=0;bank=0;charge=0;deck=Gilt.raid();clear();reels.forEach((e,c)=>renderCol(c,idle));count();$('act').textContent='Spin reels';show('The vault is yours to raid.','Three matching relics from the left score treasure.');}
  async function spin(){if(busy)return;if(turn===12){reset();return;}busy=true;$('summon').disabled=true;$('spin').disabled=true;$('act').textContent='Spinning';clear();show('The vault turns…','Reading the five reels.');const board=deck[turn],res=Gilt.score(board,charge);
    await Promise.all(reels.map(async(col,c)=>{
      if(!Stage.quiet()){
        await wait(c*45);
        if(!Stage.quiet()){
          const step=col.children[1].offsetTop-col.children[0].offsetTop, old=[...col.children].map(e=>e.dataset.relic), mid=Array.from({length:9+c},(_,i)=>'KOSCTE'[(i*5+c+turn)%6]);
          const ids=[...board.map(row=>row[c]),...mid,...old], distance=(ids.length-3)*step;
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
    if(res.fire)for(const cell of document.querySelectorAll('.cell[data-relic="C"],.cell[data-relic="E"]'))cell.classList.add('flame');
    bank+=res.total;charge=res.charge;turn++;count();
    const detail=[res.line?`Lines +${res.line}`:'',res.fire?`Dragonfire +${res.bonus} (${res.crowns} crowns)`:'',res.gems?`${res.gems} emerald${res.gems===1?'':'s'} found`:''].filter(Boolean).join(' · ')||'No line or emerald on this board.';
    show(turn===12?`Vault closed · ${bank} treasure`:res.fire?`Dragonfire! +${res.total} treasure`:res.line?`Relic line · +${res.line} treasure`:res.gems?'The flame stirs.':'The wyrm sleeps.',detail);
    const targetBank=bank,previousBank=bank-res.total;
    const roll=res.total&&!Stage.quiet()?new Promise(resolve=>{const start=performance.now();function tick(t){const k=Stage.quiet()||document.hidden?1:Math.min(1,(t-start)/650);$('bank').textContent=Math.round(previousBank+res.total*(1-(1-k)**3));if(k<1)requestAnimationFrame(tick);else resolve()}tick(start)}):Promise.resolve();
    await Promise.all([roll,Stage.present(res)]);$('bank').textContent=targetBank;$('summon').disabled=false;$('act').textContent=turn===12?'New raid':'Spin reels';busy=false;$('spin').disabled=false;
  }
  $('rules').onclick=()=>$('guide').showModal();$('spin').onclick=spin;
  $('summon').onclick=async()=>{if(busy)return;busy=true;$('summon').disabled=true;$('spin').disabled=true;const old=[$('verdict').textContent,$('detail').textContent];show('Dragonfire preview','A bestiary display. No spin or treasure spent.');await Stage.present({hits:[],bonus:0,fire:1},true);if(Stage.quiet())await wait(640);show(...old);busy=false;$('summon').disabled=false;$('spin').disabled=false;};
  document.body.classList.add('boot');setTimeout(()=>document.body.classList.remove('boot'),1200);
  $('legend').innerHTML=Object.keys(names).map(glyph).join('');reset();
})();