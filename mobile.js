// Compact views share the ledger, transaction forms and storage with desktop.
const compact = matchMedia('(max-width: 760px)');
const desktopNav = nav, desktopSheet = saldos, desktopRender = render;
let flow = 'all', previousView = '', scrollYLedger = 0;
Object.assign(paths, {
  tags:'M4 4h16v13H4zM8 8h8M8 12h4M3 20h15',
  reports:'M4 6h6M7 3v6M15 4l5 5M20 4l-5 5M4 17h6M15 15h6M15 19h6',
  menu:'M4 6h16M4 12h16M4 18h16',
  eye:'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  add:'M12 4v16M4 12h16',
  ledger:'M4 5h3m4 0h9M4 12h3m4 0h9M4 19h3m4 0h9'
});
const compactMoney = new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const figures = n=>compactMoney.format(n/100);
const flowLabels = {all:'Todas',daily:'Diários',income:'Entradas',expense:'Saídas',saving:'Economias',card:'Cartão'};
nav = function(){
  desktopNav();
  if(!compact.matches)return;
  const tab=(id,label,glyph)=>`<button data-page="${id}" ${page===id?'aria-current="page" class="active"':''}>${icon(glyph)}${label}</button>`;
  $('#nav').innerHTML=tab('home','Saldos','ledger')+tab('reports','Totais','reports')+
    `<button data-ref="add" aria-label="Adicionar movimentação">${icon('add')}</button>`+tab('tags','Tags','tags')+tab('settings','Menu','menu');
  const dated=['home','reports','tags','horizon'].includes(page);
  const calendar=`<button data-mobile="today" aria-label="Ir para hoje"><span class="cal-icon">${Number(today.slice(-2))}</span></button>`;
  const grid=`<span class="balance-icon" aria-hidden="true">${'<i></i>'.repeat(9)}</span>`;
  $('.header-actions').innerHTML=`${page==='home'?calendar:privacyControl()}
    ${dated?`<div class="month-switch"><button data-action="prev" aria-label="Mês anterior">‹</button>
      <button data-mobile="month" aria-label="Escolher mês">${shortMonth(selectedMonth)}</button>
      <button data-action="next" aria-label="Próximo mês">›</button></div>`:`<strong><img src="gabriel-180.png" alt="" width="26" height="26">App do Gabriel</strong>`}
    <button data-page="${page==='horizon'?'home':'horizon'}" aria-label="${page==='horizon'?'Saldos':'Horizonte de saldos'}">${page==='horizon'?icon('ledger'):grid}</button>`;
};
function privacyControl(){
  return `<button aria-label="Mostrar ou ocultar valores" aria-pressed="${document.body.classList.contains('hidden-values')}" data-action="privacy">${icon('eye')}</button>`;
}
function mobileSheet(){
  const end=F.addMonth(selectedMonth+'-01',1), balances=forecastThrough(end);
  const days=new Date(+selectedMonth.slice(0,4),+selectedMonth.slice(5),0).getDate();
  const amounts=new Map();
  for(const t of monthEntries()){
    if(!sheetTag||entryTags(t).includes(sheetTag))
      amounts.set(t.due+kindOf(t),(amounts.get(t.due+kindOf(t))||0)+t.amount);
  }
  let total=0, rowsHTML='';
  for(let i=1;i<=days;i++){
    const date=selectedMonth+'-'+String(i).padStart(2,'0'), balance=balances.get(date);
const cells=(flow==='all'?Object.keys(kinds):[flow]).map(k=>{
      const val=(amounts.get(date+k)||0)+(k==='daily'&&!sheetTag?F.dailyEstimate(date,today,state.daily):0);
      total+=val;
      return `<button data-cell="${date}" data-kind="${k}" ${date<state.start?'disabled':''} aria-label="Adicionar ${kinds[k].name} em ${dateLabel(date)}">${bubble(k)}<span class="money">${val?figures(val):'—'}</span></button>`;
    }).join('');
    const weekday=['dom','seg','ter','qua','qui','sex','sáb'][F.parse(date).getDay()];
    const status=balance===undefined?'inactive':balance<0?'negative':balance<state.reserve?'warning':'safe';
    rowsHTML+=`<div class="m-row ${date===today?'current':''}" data-date="${date}">
      <button class="m-date" data-day="${date}"><b>${i}</b><small>${date===today?'hoje':weekday}</small></button>
      <div class="flow-cells">${cells}</div>
      <button data-day="${date}" class="m-balance ${status}" title="${({inactive:'Antes do saldo inicial',negative:'Saldo negativo',warning:'Abaixo da margem',safe:'Na margem ou acima'})[status]}"><span class="money">${balance===undefined?'—':figures(balance)}</span></button></div>`;
  }
  const final=balances.get(selectedMonth+'-'+days);
  return `<section class="mobile-sheet">
    <div class="m-tools">${privacyControl()}<button data-action="forecast">Previsão <b class="money">${money(state.daily)}</b>/dia</button><button data-action="simulate">Simular</button></div>
    ${sheetTag?`<button class="tag-reset" data-tag="">${esc(sheetTag)} · saldos sem filtro ×</button>`:''}
    <div class="m-row m-heading"><span>Dia</span><label>${flow==='all'?'':bubble(flow)}<select id="flow" aria-label="Tipo de movimentação">${Object.entries(flowLabels).map(([key,name])=>`<option value="${key}" ${key===flow?'selected':''}>${name}</option>`).join('')}</select></label><span>Saldo (R$)</span></div>
    <div class="m-scroll">${rowsHTML}<p>Toque no dia para ver os detalhes ou na coluna do meio para lançar um valor. A previsão diária é adicional.</p><p>Verde indica saldo na margem ou acima dela. Amarelo indica saldo abaixo da margem e vermelho, saldo negativo.</p><button data-action="start">Início · ${state.start.split('-').reverse().join('/')}</button></div>
    <div class="m-row m-total"><span>Mês</span><b class="money">${flow==='all'?'Saldo final':figures(total)}</b><b class="money">${final===undefined?'—':figures(final)}</b></div>
    </section>`;
}
saldos = ()=>compact.matches?mobileSheet():desktopSheet();
const detail=document.createElement('dialog');
detail.id='day-detail';
document.body.append(detail);
detail.addEventListener('cancel',e=>{e.preventDefault();dayOpen=false;render()});
detail.addEventListener('click',e=>{if(e.target===detail){dayOpen=false;render()}});
render = function(){
  selectedMonth=cappedMonth(selectedMonth);
  chosenDay=cappedDate(chosenDay);
  const key=page+selectedMonth, same=key===previousView;
  scrollYLedger=same?($('.m-scroll')?.scrollTop||0):0;
  previousView=key;
  document.body.classList.toggle('in-menu',page==='settings');
  desktopRender();
  if(compact.matches&&page==='horizon'&&simulation){
    const panel=$('#app .panel');
    if(panel){$('.heatmap-scroll').before(panel);window.scrollTo(0,0)}
  }
  const list=$('.m-scroll');
  if(list){
    if(same)list.scrollTop=scrollYLedger;
    else if(selectedMonth===month)centerDay(today);
  }
  if(compact.matches&&page==='home'&&dayOpen){
    detail.innerHTML=dayPanel();
    if(!detail.open)detail.showModal();
    if(!same)centerDay(chosenDay);
  }else if(detail.open)detail.close();
  for(const button of document.querySelectorAll('[data-action="next"],[data-ref="year-next"],[data-ref="day-next"]')){
    const byDay=button.dataset.ref==='day-next';
    const jump=button.dataset.ref==='year-next'?12:1;
    button.disabled=byDay?chosenDay>=forecastLimit():F.addMonth(selectedMonth+'-01',jump).slice(0,7)>maxMonth();
    if(button.disabled)button.title=forecastNotice();
  }
};
function centerDay(date){
  const list=$('.m-scroll'), row=list?.querySelector(`[data-date="${date}"]`);
  if(row)list.scrollTop=row.offsetTop-(list.clientHeight-row.offsetHeight)/2;
}
document.addEventListener('change',e=>{
  if(e.target.id==='flow'){flow=e.target.value;render()}
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.mobile==='today'){
    selectedMonth=month;chosenDay=today;dayOpen=false;render();centerDay(today);
  }
  if(b.dataset.mobile==='month'){
    modal('Escolher mês',field('month','Mês','month',selectedMonth,'required min="1900-01" max="'+maxMonth()+'" '),'Ver mês');
    handler=d=>{selectedMonth=checkMonth(d.month);dayOpen=false;return true};
  }
  if(b.dataset.tag!==undefined){flow='all';render()}
  if(b.dataset.action==='privacy')b.setAttribute('aria-pressed',document.body.classList.contains('hidden-values'));
});
compact.addEventListener('change',()=>render());
new MutationObserver(()=>{if(!document.body.classList.contains('auth-locked'))centerDay(today)}).observe($('#auth-gate'),{attributes:true,attributeFilter:['hidden']});
render();

function refreshDate(){
  const date=F.iso(new Date());
  if(today===date)return;
  today=date;
  month=date.slice(0,7);
  render();
}
document.addEventListener('visibilitychange',refreshDate);
function nextDay(){
  const midnight=new Date();
  midnight.setHours(24,0,0,0);
  setTimeout(()=>{refreshDate();nextDay()},Math.max(100,midnight-Date.now()+50));
}
nextDay();
