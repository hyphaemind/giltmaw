const Guide = (()=>{
  const $=id=>document.getElementById(id), book=$('book'), r=config.rules;
  const symbol=k=>`<i class="inline-icon ${k}" aria-hidden="true"></i>`;
  const times=n=>`${Number((n/100).toFixed(2))}×`;
  let pages=[],index=0;
  function stats(){return `RTP ${config.rtp}% · Maximum ${config.max}×`;}
  function overview(){
    $('blades').textContent=`A base sword line breaks one scale and starts ${r.huntSpins} free spins. Break all three to open the Ember Vault.`;
    $('flames').textContent=`${r.fireThreshold}+ emeralds anywhere release fire. Each crown adds ${times(r.fireCrown)} to the ${times(r.fireBase)} reward.`;
    $('summary').textContent=`${config.demo?'Recorded demo':'Base'} · ${stats()}`;
  }
  function rules(client){
    const names=Ledger.names;
    const table=Object.keys(r.pays).map(k=>`<tr><th>${symbol(k)}${names[k]}</th>${r.pays[k].map(n=>`<td>${times(n)}</td>`).join('')}</tr>`).join('');
    const env=config.demo?'Demo only. Virtual coins have no real value and reset on reload. This library is a subset of the full game and has its own return and maximum.':client.replay?'Replay only. No balance changes.':'One play includes the entire round. Only the server determines and settles the result.';
    const a=[
      ['Relic values',`<table><thead><tr><th>Symbol</th><th>3</th><th>4</th><th>5</th></tr></thead><tbody>${table}</tbody></table>`],
      ['Scoring',`<p>Four horizontal lines. On each row, the longest run of 3–5 identical symbols from the left wins once. All values multiply your play amount. Line wins add together.</p><p>Each power applies once per spin. A key line adds ${times(r.chest)}. An orb line multiplies all line wins by ${r.orb}, including free spin boosts. A torch line adds ${times(r.ignite)} per column with a crown.</p>`],
      ['Dragon hunt',`<p>A sword line breaks one scale at most per spin. The first strike grants ${r.huntSpins} free spins. Line strength starts at 1× and changes to ${r.multipliers.slice(1).join('×, ')}× on spins after each broken scale.</p><p>${r.fireThreshold}+ emeralds anywhere on one board add ${times(r.fireBase)} plus ${times(r.fireCrown)} per crown, even without a matching row. Only line wins multiply.</p>`],
      ['Ember Vault',`<p>Break the last scale to add one free spin. Play all spins left. The final spin reveals one vault prize in addition to its other wins.</p><p class="prizes">${r.vault.map(times).join(' · ')}</p><p>No further extensions. Every round resets all three scales.</p>`],
      ['Base · 1×',`<p class="math">${stats()}</p><p>${env}</p><p>Return is a long-run average, not a prediction for this session. A win below the play amount is a net loss.</p>`],
      ['Controls',client.replay?'<p>Play starts the recording. Play again repeats it. Win shows the round total. Select it to review each spin. The speaker toggles sound. The arrows change animation speed when available.</p>':`<p>Spin${client.jurisdiction.disabledSpacebar?'':' or Space'} starts one round. Select Play to change the amount. Free spins follow automatically and never start another round.</p><p>Win shows the gross round total. Tap it for details. The book opens this guide. The speaker toggles sound. Arrows change animation speed where allowed.</p>`],
      ['Game notice',`<p>A malfunction cancels all plays and wins. A stable internet connection is required for connected play. If disconnected, reload to complete any unfinished round.</p><p>Returns reflect many rounds. Graphics are illustrative, not a physical device. In connected play, the remote game server alone settles wins, never the browser. TM and © 2026 Engine.</p>`]
    ];
    open(a,0);
  }
  function receipts(turns,amount,fmt){
    const rows=turns.map(({result:t},i)=>{
      const start=t.next.marks-t.total;
      let through=start;
      const awards=Ledger.parts(t).map(p=>{
        const before=Ledger.scale(amount,through);through+=p.marks;
        return `<div class="item"><span>${p.name}</span><b>${fmt(Ledger.scale(amount,through)-before)}</b></div>`;
      }).join('');
      const extra=[t.line?`${t.lineMultiplier}× lines`:'',t.orb>1?`Orb ×${t.orb}`:'',t.damage?'Blade strike':'',t.freeAward?`+${t.freeAward} free`:''].filter(Boolean).join(' · ');
      return [`Spin ${i+1} of ${turns.length}`,`<div class="slip">${awards||'<p>No match</p>'}${extra?`<small>${extra}</small>`:''}<div class="item total"><span>Spin total</span><b>${fmt(Ledger.scale(amount,through)-Ledger.scale(amount,start))}</b></div></div>`];
    });
    open(rows,rows.length-1);
  }
  function render(){
    const [title,body]=pages[index];
    $('chapter').textContent=title;
    $('paper').innerHTML=body;
    $('pageNo').textContent=`${index+1} / ${pages.length}`;
    $('previous').disabled=$('next').disabled=pages.length===1;
    const p=$('paper');
    p.style.removeProperty('font-size');
    let size=parseFloat(getComputedStyle(p).fontSize);
    while(size>10 && (p.scrollHeight>p.clientHeight+1 || p.scrollWidth>p.clientWidth+1))p.style.fontSize=`${--size}px`;
  }
  function open(list,n){
    pages=list;index=n;
    book.showModal();render();
  }
  function move(n){index=(index+pages.length+n)%pages.length;render();}
  $('previous').onclick=()=>move(-1);
  $('next').onclick=()=>move(1);
  book.querySelector('.exit').onclick=()=>book.close();
  book.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1);});
  addEventListener('resize',()=>{if(book.open)render();});
  return {rules,receipts,overview,stats};
})();