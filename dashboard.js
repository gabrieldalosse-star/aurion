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
  horizonGrid=function(){
    const source=originalHorizon();
    if(!compact.matches)return source;
    const tpl=document.createElement('template');
    tpl.innerHTML=source;
    const frag=tpl.content;
    frag.querySelector('.horizon-heading').remove();
    frag.querySelector('.heatmap-scroll').after(frag.querySelector('.horizon-legend'));
    frag.querySelectorAll('.heatmap-grid section').forEach((section,i)=>{
      section.querySelector('h2').textContent=headerMonth(F.addMonth(selectedMonth+'-01',i).slice(0,7));
    });
    frag.querySelectorAll('[data-heat]').forEach(cell=>{
      const value=cell.querySelector('b');
      const n=Number(value.textContent.replace(/[^0-9,-]/g,'').replace(',','.'));
      const magnitude=Math.abs(n);
      if(magnitude>=1000){
        const unit=magnitude>=1e9?[1e9,'B']:magnitude>=1e6?[1e6,'M']:[1000,'K'];
        value.title=value.textContent;
        value.textContent=Number((n/unit[0]).toFixed(2))+unit[1];
      }else if(value.textContent!=='—')value.textContent=String(n).replace('.',',');
      if([0,6].includes(F.parse(cell.dataset.heat).getDay()))cell.classList.add('weekend');
    });
    return tpl.innerHTML;
  };
  nav=function(){
    originalNav();
    document.body.classList.toggle('view-horizon',page==='horizon');
    if(!compact.matches)return;
    if(page==='horizon'){
      $('.header-actions').innerHTML=`<button data-page="home" aria-label="Saldos">${back}</button><b>horizonte de saldos</b><button data-ref="add" aria-label="Adicionar movimentação">${icon('add')}</button>`;
    }
    const monthButton=$('[data-mobile="month"]');
    if(page==='reports'){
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
        const amount=(amounts.get(date+k)||0)+(k==='daily'&&date>=today&&!sheetTag?state.daily:0);
        return `<button data-day="${date}" data-kind="${k}" class="${amount?'':'is-zero'}"><span class="sr-ledger">${label(k)}, ${dateLabel(date)}</span>${bubble(k)}<span class="money">${money(amount)}</span></button>`;
      }).join('');
      const tone=balance===undefined?'inactive':balance<0?'negative':balance<state.reserve?'warning':'safe';
      html+=`<div class="m-row ${date===today?'current':''} ${[0,6].includes(F.parse(date).getDay())?'weekend':''}" data-date="${date}">
        <button class="m-date" data-day="${date}" aria-label="Detalhes de ${dateLabel(date)}">${i}</button>
        <div class="flow-cells">${cells}</div>
        <button data-day="${date}" class="m-balance ${tone}"><span class="sr-ledger">Saldo em ${dateLabel(date)}</span><span class="money">${balance===undefined?'—':money(balance)}</span></button></div>`;
    }
    return `<section class="mobile-sheet ${flow==='all'?'show-all':''}">
      ${sheetTag?`<button class="tag-reset" data-tag="">${esc(sheetTag)} · saldos sem filtro ×</button>`:''}
      <div class="m-row m-heading"><span>dia</span>${filter(flow,'flow')}<span>saldos</span></div>
      <div class="m-scroll">${html}</div></section>`;
  };
  dayPanel=function(){
    if(!compact.matches)return desktopDay();
    const all=F.occurrences(state,chosenDay).filter(t=>t.due===chosenDay&&(dayFlow==='all'||kindOf(t)===dayFlow));
    const plus=`<button data-add-day aria-label="Adicionar ${dayFlow==='all'?'movimentação':kinds[dayFlow].name}">${icon('add')}</button>`;
    return `<section class="day-panel">
      <div class="day-head"><button data-ref="close-day" aria-label="Fechar detalhes">${back}</button>
        <div class="month-switch"><button data-ref="day-prev" aria-label="Dia anterior">${arrow(-1)}</button><b>${shortDate(chosenDay)}</b><button data-ref="day-next" aria-label="Próximo dia">${arrow(1)}</button></div>${plus}</div>
      <div class="day-filter">${filter(dayFlow,'day-flow')}</div>
      ${all.length?all.map(t=>`<div class="day-entry"><div>${bubble(kindOf(t))}<b>${esc(t.label)}</b><span class="money">${money(t.amount)}</span></div>
        <small>${esc(entryTags(t).join(', ')||'sem tag')}${repetitionLabel(t)} · ${t.paid?'concluído':'previsto'}</small>
        <div class="day-entry-actions"><button data-edit="${esc(t.id)}">editar</button><button data-paid="${esc(t.key)}">${t.paid?'marcar pendente':'concluir'}</button><button data-delete="${esc(t.id)}">excluir</button></div></div>`).join(''):
        `<div class="day-empty">${plus}<p>sem movimentações por aqui.<br>toque no + para adicionar.</p></div>`}
      ${(dayFlow==='daily'||dayFlow==='all')&&chosenDay>=today&&state.daily?`<div class="day-note">Previsão adicional <b class="money">${money(state.daily)}</b><button data-action="forecast">editar previsão</button></div>`:''}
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
   ['annual','0','meu '+selectedMonth.slice(0,4)+' no Aurion','M12 2v20M2 12h20M5 5l14 14M5 19 19 5'],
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
