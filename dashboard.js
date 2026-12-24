// Touch ledger and per-day view share the financial engine and desktop actions.
(() => {
  const colors={income:'#458c45',expense:'#b9370c',daily:'#d42069',saving:'#81d219',card:'#6e31e7'};
  Object.keys(colors).forEach(k=>kinds[k].color=colors[k]);
  const types=Object.keys(kinds);
  const label=k=>k==='all'?'todas':k==='card'?'gastos com cartão':kinds[k].plural;
  const badge=k=>k==='all'?'<i class="all-types" aria-hidden="true"></i>':bubble(k);
  const filter=(k,id)=>`<button class="flow-picker" id="${id}" aria-label="Mostrar ${label(k)}" aria-haspopup="dialog">${badge(k)}${k==='card'&&id==='flow'?'cartão':label(k)}<i class="picker-arrow"></i></button>`;
  const desktopDay=dayPanel, originalNav=nav;
  const shortDate=d=>d.slice(-2)+'/'+d.slice(5,7);
  let dayFlow='all';
  const arrow=direction=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><path d="${direction<0?'M15 7l-5 5 5 5':'M9 7l5 5-5 5'}"/></svg>`;
  const back='<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12H5m7-7-7 7 7 7"/></svg>';
  const headerMonth=m=>shortMonth(m).replace(/\/(\d\d)(\d\d)$/, '/$2');
  const status=$('#cloud-status');
  const syncStatus=()=>$('#cloud-bar').classList.toggle('synced',status.textContent==='sincronizado');
  new MutationObserver(syncStatus).observe(status,{childList:true});
  syncStatus();
  const originalHorizon=horizonGrid;
  const compactAmount=new Intl.NumberFormat('en-US',{maximumSignificantDigits:3,useGrouping:false});
  function shortBalance(cents){
    const n=Number((Math.abs(cents)/100).toPrecision(3));
    const [scale,suffix]=n>=1e9?[1e9,'B']:n>=1e6?[1e6,'M']:n>=1000?[1000,'K']:[1,''];
    return (cents<0?'−':'')+compactAmount.format(n/scale)+suffix;
  }
  let horizonGuide='';
  function showGuide(){
    modal('horizonte de saldos',horizonGuide,'fechar');
    handler=()=>true;
  }
  function dailyControl(){
    const bar=document.createElement('form');
    bar.className='daily-adjust';
    bar.innerHTML=`<label for="day-cost">previsão diária (R$) · amanhã em diante</label>
      <button type="button" class="options">opções</button>
      <div><button type="button" aria-label="Diminuir um real">−</button>
      <input id="day-cost" inputmode="decimal" autocomplete="off" required value="${(state.daily/100).toFixed(2).replace('.',',')}">
      <button type="button" aria-label="Aumentar um real">+</button>
      <button type="button" class="undo">cancelar</button><button type="submit">salvar</button></div>
      ${state.budget?'<small>Ao salvar, a diária manual substitui a mensal. O plano fica guardado em opções.</small>':''}`;
    $('.heatmap-scroll').before(bar);
    const input=bar.querySelector('input'),buttons=bar.querySelectorAll(':scope > div > button');
    const cells=Array.from(document.querySelectorAll('[data-heat]')).filter(c=>c.dataset.heat>today);
    function preview(){
      const raw=input.value.trim().replace(',','.');
      const valid=/^[0-9]{1,9}([.][0-9]{0,2})?$/.test(raw);
      input.setCustomValidity(valid?'':'Informe um valor diário com até duas casas decimais.');
      const daily=valid?cents(raw):state.daily;
      const map=forecastThrough(forecastLimit(),daily);
      for(const c of cells){
        const value=map.get(c.dataset.heat);
        c.dataset.band=balanceBand(value);
        c.querySelector('b').textContent=shortBalance(value);
      }
      return daily;
    }
    input.oninput=preview;
    input.onfocus=()=>input.select();
    [0,1].forEach(i=>buttons[i].onclick=()=>{
      const next=Math.min(99999999999,Math.max(0,preview()+(i?100:-100)));
      input.value=(next/100).toFixed(2).replace('.',',');preview();
    });
    buttons[2].onclick=()=>render();
    bar.querySelector('.options').onclick=()=>{render();showGuide()};
    bar.onsubmit=e=>{
      e.preventDefault();
      const daily=preview();
      if(!input.reportValidity())return;
      if(daily!==state.daily){
        if(state.budget){
          state.monthlyPlan={...state.budget,daily:state.daily};
          delete state.budget;
        }
        state.daily=daily;
        if(!save())return;
      }
      render();
    };
  }
  horizonGrid=function(){
    const source=originalHorizon();
    if(!compact.matches)return source;
    const tpl=document.createElement('template');
    tpl.innerHTML=source;
    const frag=tpl.content;
    frag.querySelector('.horizon-heading').remove();
    const legend=frag.querySelector('.horizon-legend'), note=frag.querySelector('.ref-note');
    horizonGuide=legend.outerHTML+note.outerHTML;
    legend.remove();
    note.remove();
    const viewport=frag.querySelector('.heatmap-scroll');
    viewport.setAttribute('aria-label','Horizonte de saldos de 12 meses');
    viewport.setAttribute('role','region');
    viewport.dataset.start=month;
    const grid=viewport.querySelector('.heatmap-grid');
    const columns=Array.from(grid.children);
    // One horizontal snap target and an independent vertical scroller per trio.
    for(let i=0;i<columns.length;i+=3){
      const group=document.createElement('div');
      group.className='horizon-trio';
      const trio=columns.slice(i,i+3);
      trio.forEach((section,j)=>{
        section.querySelector('h2').textContent=headerMonth(F.addMonth(month+'-01',i+j).slice(0,7));
      });
      group.setAttribute('role','group');
      group.setAttribute('aria-label',trio[0].querySelector('h2').textContent+' a '+trio[2].querySelector('h2').textContent);
      group.append(...trio);
      grid.append(group);
    }
    for(const cell of grid.querySelectorAll('[data-heat]')){
      const value=cell.querySelector('b');
      value.textContent=shortBalance(Number(cell.dataset.cents));
      if([0,6].includes(F.parse(cell.dataset.heat).getDay()))cell.classList.add('weekend');
      if(cell.dataset.heat===today)cell.setAttribute('aria-current','date');
    }
    return tpl.innerHTML;
  };
  // A save or a live update rebuilds the ledger. Keep the same place in all four pages.
  const renderLedger=render;
  render=function(){
    const prev=compact.matches&&page==='horizon'&&$('.heatmap-scroll');
    const restore=prev&&prev.dataset.start===month&&prev.clientWidth;
    const index=restore?Math.round(prev.scrollLeft/prev.clientWidth):0;
    const offsets=restore?Array.from(prev.querySelectorAll('.horizon-trio'),g=>g.scrollTop):[];
    renderLedger();
    if(compact.matches&&page==='horizon')bindHorizonTouch($('.heatmap-scroll'));
    if(restore){
      const next=$('.heatmap-scroll');
      next.scrollLeft=index*next.clientWidth;
      next.querySelectorAll('.horizon-trio').forEach((g,i)=>g.scrollTop=offsets[i]||0);
    }
  };
  nav=function(){
    originalNav();
    document.body.classList.toggle('view-horizon',page==='horizon');
    const grid=$(compact.matches?'.header-actions .balance-icon':'#nav .mini-grid');
    if(grid){
      const days=Array.from({length:9},(_,i)=>F.repeatDate(today,'daily',i));
      const balances=forecastThrough(days[8]);
      grid.querySelectorAll('i').forEach((tile,i)=>tile.dataset.band=balanceBand(balances.get(days[i])));
      const lows=days.filter(d=>balances.get(d)<state.reserve).length;
      grid.parentElement.setAttribute('aria-label','Horizonte de saldos. '+lows+' de 9 dias abaixo da margem');
    }
    if(!compact.matches)return;
    if(page==='horizon'){
      $('.header-actions').innerHTML=`<button data-page="home" aria-label="Saldos">${back}</button><button class="horizon-title" aria-label="Horizonte de saldos, ajustar diária e ver opções" data-horizon-guide>horizonte de saldos</button><button data-horizon-add aria-label="Adicionar movimentação">${icon('add')}</button>`;
    }
    const monthButton=$('[data-mobile="month"]');
    if(page==='reports'||page==='tags'){
      $('.header-actions [data-action=privacy]').outerHTML='<button data-mobile="today" aria-label="Ir para hoje"><span class="cal-icon">'+Number(today.slice(-2))+'</span></button>';
    }
    if(monthButton){
      monthButton.textContent=headerMonth(selectedMonth);
      $('.month-switch [data-action=prev]').innerHTML=arrow(-1);
      $('.month-switch [data-action=next]').innerHTML=arrow(1);
    }
    $('#nav [data-page=home] svg').innerHTML='<path d="M2 5h20M2 10h20M2 15h20M4 19h18M7 5v14M14 5v14"/>';
    $('#nav [data-page=tags] svg').innerHTML='<path d="M7 5h10l3 5-3 5H7zM3 9v10h13"/>';
    $('#nav [data-page=settings] svg').innerHTML='<path d="M5 5h15M5 10h12M5 15h12M5 19h15"/>';
  };
  mobileSheet=function(){
    const balances=forecastThrough(F.addMonth(selectedMonth+'-01',1));
    const days=new Date(+selectedMonth.slice(0,4),+selectedMonth.slice(5),0).getDate();
    const amounts=new Map();
    for(const t of monthEntries()){
      if(sheetTag&&!entryTags(t).includes(sheetTag))continue;
      const key=t.due+kindOf(t);
      amounts.set(key,(amounts.get(key)||0)+t.amount);
    }
    let html='';
    for(let i=1;i<=days;i++){
      const date=selectedMonth+'-'+String(i).padStart(2,'0'), balance=balances.get(date);
      const cells=(flow==='all'?types:[flow]).map(k=>{
        const amount=(amounts.get(date+k)||0)+(k==='daily'&&!sheetTag?F.dailyEstimate(date,today,state.daily):0);
        return `<button data-day="${date}" data-kind="${k}" class="${amount?'':'is-zero'}"><span class="sr-ledger">${label(k)}, ${dateLabel(date)}</span>${bubble(k)}<span class="money">${money(amount)}</span></button>`;
      }).join('');
      const tone=balance===undefined?'inactive':balance<0?'negative':balance<state.reserve?'warning':'safe';
      html+=`<div class="m-row ${date===today?'current':''} ${[0,6].includes(F.parse(date).getDay())?'weekend':''}" data-date="${date}">
        <button class="m-date" data-day="${date}" aria-label="Detalhes de ${dateLabel(date)}">${i}</button>
        <div class="flow-cells">${cells}</div>
        <button data-day="${date}" data-band="${balanceBand(balance)}" class="m-balance ${tone}"><span class="sr-ledger">Saldo em ${dateLabel(date)}</span><span class="money">${money(balance??0)}</span></button></div>`;
    }
    return `<section class="mobile-sheet ${flow==='all'?'show-all':''}">
      ${sheetTag?`<button class="tag-reset" data-tag="">${esc(sheetTag)} · saldos sem filtro ×</button>`:''}
      <div class="m-row m-heading"><span>dia</span>${filter(flow,'flow')}<span>saldos</span></div>
      <div class="m-scroll">${html}</div></section>`;
  };
  dayPanel=function(){
    if(!compact.matches)return desktopDay();
    const all=F.occurrences(state,chosenDay).filter(t=>t.due===chosenDay&&(!sheetTag||entryTags(t).includes(sheetTag))&&(dayFlow==='all'||kindOf(t)===dayFlow));
    const plus=`<button data-add-day aria-label="Adicionar ${dayFlow==='all'?'movimentação':kinds[dayFlow].name}">${icon('add')}</button>`;
    return `<section class="day-panel">
      <div class="day-head"><button data-ref="close-day" aria-label="Fechar detalhes">${back}</button>
        <div class="month-switch"><button data-ref="day-prev" aria-label="Dia anterior">${arrow(-1)}</button><b>${shortDate(chosenDay)}</b><button data-ref="day-next" aria-label="Próximo dia">${arrow(1)}</button></div>${plus}</div>
      <div class="day-filter">${filter(dayFlow,'day-flow')}</div>
      ${(dayFlow==='daily'||dayFlow==='all')&&!sheetTag&&F.dailyEstimate(chosenDay,today,state.daily)?`
        <button type="button" class="daily-info" data-action="forecast">
          <span class="daily-info-title"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1a7 7 0 0 1 0 14M6 4.5h2a3.5 3.5 0 1 1 0 7H6z"/><path d="M8 15a7 7 0 0 1 0-14" stroke-dasharray=".1 3.5"/></svg>
          <b>previsão de diário</b><span class="money">${money(state.daily)}</span></span>
          <span class="daily-tip">este valor é uma previsão do diário já cadastrado por você.</span>
          <span class="daily-tip">ele zera automaticamente todos os dias à meia-noite.</span>
          <span class="daily-tip">para editar o valor, toque aqui para alterar a previsão mensal.</span>
        </button>`:''}
      ${all.length?all.map(t=>`<div class="day-entry">
       <button type="button" data-inspect="${esc(t.key)}">
        <b>${bubble(kindOf(t))}${esc(t.name)}</b><span class="money">${money(t.amount)}</span>
        <small>${shortDate(chosenDay)}${t.paid?' · concluído':''}</small><small>${repeatCaption(t)}</small>
        ${t.category?'<span class="row-chips">'+tagChips(t)+'</span>':''}
       </button></div>`).join(''):
        `<div class="day-empty">${plus}<p>sem movimentações por aqui.<br>toque no + para adicionar.</p></div>`}
    </section>`;
  };
  detail.setAttribute('aria-label','Movimentações do dia');
  function chooseFlow(k,day){
    $('#dialog').close();
    if(day){dayFlow=k;render();return}
    const list=$('.m-scroll');
    const row=[...list.children].find(r=>r.offsetTop+r.offsetHeight>list.scrollTop);
    const before=flow;
    flow=k;
    render();
    const updated=$('.m-scroll');
    if(row)updated.scrollTop=updated.querySelector(`[data-date="${row.dataset.date}"]`).offsetTop;
    if(before!==k&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      updated.querySelectorAll('.flow-cells button').forEach(btn=>btn.animate([{transform:'translateX(65%)',opacity:.2},{transform:'translateX(0)',opacity:1}],{duration:230,easing:'ease-out'}));
    }
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!compact.matches||!b)return;
    if(b.hasAttribute('data-horizon-guide')){
      if(!simulation&&!document.body.classList.contains('hidden-values')){
        if($('.daily-adjust'))render();else dailyControl();
        return;
      }
      showGuide();
      return;
    }
    if(b.hasAttribute('data-horizon-add'))addPicker(today);
    if(b.dataset.day||b.dataset.heat)dayFlow=b.dataset.kind||flow;
    if(b.hasAttribute('data-add-day')){
      if(dayFlow==='all')addPicker(chosenDay);
      else referenceEntry(dayFlow,chosenDay);
    }
    if(b.id==='flow'||b.id==='day-flow'){
      const day=b.id==='day-flow';
      handler=()=>false;
      modal('mostrar',`<div class="flow-options">${[...types,'all'].map(k=>`<button type="button" data-flow="${k}" aria-pressed="${k===(day?dayFlow:flow)}">${badge(k)}${label(k)}</button>`).join('')}</div>`);
      $('.flow-options').onclick=event=>{
        const option=event.target.closest('[data-flow]');
        if(option)chooseFlow(option.dataset.flow,day);
      };
    }
  },true);
  render();
})();

// Keep account and backup actions available below the mobile shortcuts.
(() => {
 const standardMenu=menuPage;
 menuPage=function(){
  if(!compact.matches)return standardMenu();
  const shortcuts=[
   ['annual','0','meu '+selectedMonth.slice(0,4)+' no App do Gabriel','M12 2v20M2 12h20M5 5l14 14M5 19 19 5'],
   ['action','forecast','previsão de diário','M4 5a10 10 0 1 1 0 14M7 8h3a4 4 0 0 1 0 8H7z'],
   ['page','cards','contas e cartões','M3 5h18v14H3zM3 10h18'],
   ['page','goals','minhas economias','M21 12a9 9 0 1 1-9-9v9h9ZM16 2v6h6z'],
   ['page','diary','todas as movimentações','M4 5h16M4 11h11M4 17h16'],
   ['page','horizon','horizonte de saldos','M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18'],
   ['action','simulate','simular compra','M4 20V5m0 15h17M7 15l5-5 3 3 6-8'],
   ['action','help','ajuda','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17h.01']
  ];
  return '<section class="menu-page"><div class="menu-links">'+shortcuts.map(([key,value,name,path])=>
   `<button data-${key}="${value}"><svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${path}"/></svg>${name}<span>›</span></button>`).join('')+'</div></section>'+originalSettings();
 };
})();
