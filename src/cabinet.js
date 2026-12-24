(() => {
  const $=id=>document.getElementById(id), reels=[], names={K:'Key',C:'Crown',S:'Sword',O:'Orb',T:'Torch',E:'Emerald'};
  const glyph=k=>`<svg class="glyph" viewBox="0 0 100 100" role="img" aria-label="${names[k]}"><use href="#${k}"/></svg>`;
  const idle=['KOEST','SCOKT','TOECS'];
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'), wait=ms=>new Promise(r=>setTimeout(r,ms));
  let bank=0,charge=0,turn=0,deck=Gilt.raid(),busy=false;
  for(let c=0;c<5;c++) {let column=document.createElement('div');column.className='reel';for(let r=0;r<3;r++){let cell=document.createElement('div');cell.className='cell';column.append(cell);} $('grid').append(column);reels.push(column);}
  function renderCol(c,b){[...reels[c].children].forEach((cell,r)=>{const k=b[r][c];cell.dataset.relic=k;cell.innerHTML=glyph(k);});}
  function count(){ $('bank').textContent=bank;$('round').textContent=String(turn).padStart(2,'0')+' / 12';$('charge').textContent=charge+' / 3';document.querySelectorAll('.pips i').forEach((p,i)=>p.classList.toggle('lit',i<charge)); }
  function show(a,b){$('verdict').textContent=a;$('detail').textContent=b;}
  function clear(){document.querySelectorAll('.hit,.flame').forEach(e=>e.classList.remove('hit','flame'));$('burst').replaceChildren();$('sweep').className='';document.querySelector('.portrait').classList.remove('awake');}
  function reset(){turn=0;bank=0;charge=0;deck=Gilt.raid();clear();reels.forEach((e,c)=>renderCol(c,idle));count();$('act').textContent='Spin reels';show('The vault is yours to raid.','Three matching relics from the left score treasure.');}
  async function spin(){if(busy)return;if(turn===12){reset();return;}busy=true;$('spin').disabled=true;$('act').textContent='Spinning';clear();show('The vault turns…','Reading the five reels.');const board=deck[turn],res=Gilt.score(board,charge);
    await Promise.all(reels.map(async(col,c)=>{if(!reduce.matches){await wait(c*44);col.classList.remove('land');col.classList.add('travel');let t=0;const timer=setInterval(()=>{renderCol(c,deck[(turn+1+t++)%12]);},105);await wait(450+c*95);clearInterval(timer);}col.classList.remove('travel');renderCol(c,board);col.classList.add('land');}));
    for(const h of res.hits)for(let c=0;c<h.n;c++)reels[c].children[h.row].classList.add('hit');
    if(res.fire){document.querySelector('.portrait').classList.add('awake');for(const cell of document.querySelectorAll('[data-relic="C"],[data-relic="E"]'))cell.classList.add('flame');if(!reduce.matches){$('sweep').className='fly';for(let i=0;i<22;i++){const p=document.createElement('i');p.style.cssText=`--x:${(i*47)%100}%;--d:${(i%4)*55}ms`;$('burst').append(p);}}}
    bank+=res.total;charge=res.charge;turn++;count();
    const detail=[res.line?`Lines +${res.line}`:'',res.fire?`Dragonfire +${res.bonus} (${res.crowns} crowns)`:'',res.gems?`${res.gems} emerald${res.gems===1?'':'s'} found`:''].filter(Boolean).join(' · ')||'No line or emerald on this board.';
    show(turn===12?`Vault closed · ${bank} treasure`:res.fire?`Dragonfire! +${res.total} treasure`:res.line?`Relic line · +${res.line} treasure`:res.gems?'The flame stirs.':'The wyrm sleeps.',detail);
    if(res.fire&&!reduce.matches)await wait(850);$('act').textContent=turn===12?'New raid':'Spin reels';busy=false;$('spin').disabled=false;
  }
  $('rules').onclick=()=>$('guide').showModal();$('spin').onclick=spin;
  $('legend').innerHTML=Object.keys(names).map(glyph).join('');reset();
})();