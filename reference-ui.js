/* Interface rebuilt from observed public video frames, 7:17, 10:56, 12:46 and 14:35. */
const kinds={income:{name:'entrada',plural:'entradas',color:'#50a365',symbol:'+'},expense:{name:'saída',plural:'saídas',color:'#dc4b57',symbol:'−'},daily:{name:'diário',plural:'diários',color:'#d648a2',symbol:'D'},saving:{name:'economia',plural:'economias',color:'#a7c83b',symbol:'E'},card:{name:'cartão',plural:'cartão',color:'#8a43ed',symbol:'C'}};
let chosenDay=today,dayOpen=false,sheetTag='',sheetMonths=12;
const originalReports=reports,originalSettings=settings;
const kindOf=t=>t.card?'card':t.type==='income'?'income':t.kind||'expense';
const bubble=k=>`<i aria-hidden="true" class="type-bubble type-${k}" style="--type:${kinds[k].color}"> ${['income','expense'].includes(k)?'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12 12 4 M5 4h7v7"/></svg>':kinds[k].symbol}</i>`;
const shortMonth=m=>F.parse(m+'-01').toLocaleDateString('pt-BR',{month:'short',year:'numeric'}).replace('. de ','/').replace(' de ','/');
nav=function(){const list=[['home','saldos','▥'],['reports','totais','⁙'],['tags','tags','♧'],['settings','menu','☰']];$('#nav').innerHTML=list.map(([p,label,ic])=>`<button data-page="${p}" class="${page===p?'active':''}"><span class="nav-symbol">${ic}</span><span>${label}</span></button>`).join('')+`<div class="nav-divider"></div><button data-ref="add"><span class="nav-symbol plus">＋</span><span>adicionar</span></button><button data-ref="today"><span class="nav-symbol">▦</span><span>ir pra hoje</span></button><button data-page="horizon" class="${page==='horizon'?'active':''}"><span class="mini-grid"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><span>horizonte</span></button>`;$('#crumb').textContent=({home:'saldos',reports:'totais',tags:'tags',settings:'menu',horizon:'horizonte de saldos',cards:'contas e cartões',goals:'economias',diary:'movimentações'})[page]||page;$('.brand').innerHTML='<span class="ref-logo">a</span><span class="brand-name">aurion</span>';$('.brand').href='#';$('.profile').innerHTML='<span>‹</span>';$('.profile').dataset.ref='collapse';delete $('.profile').dataset.page;$('.header-actions').innerHTML=`<div class="reference-range"><button data-ref="year-prev" aria-label="Ano anterior">«</button><button data-action="prev" aria-label="Mês anterior">‹</button><button data-ref="period">${shortMonth(selectedMonth)} - ${shortMonth(F.addMonth(selectedMonth+'-01',sheetMonths-1).slice(0,7))}⌄</button><button data-action="next" aria-label="Próximo mês">›</button><button data-ref="year-next" aria-label="Próximo ano">»</button></div><button class="icon" data-action="privacy" aria-label="Mostrar ou ocultar valores">◉</button><button class="icon" data-page="settings" aria-label="Configurações">☰</button>`};
function sheetData(){let last=F.addMonth(selectedMonth+'-01',sheetMonths);return F.occurrences(state,last).filter(t=>t.due>=state.start&&(!sheetTag||entryTags(t).includes(sheetTag)))}
function forecastThrough(end){let start=state.start,base=state.accounts.reduce((s,a)=>s+a.balance,0),all=F.occurrences(state,end),map=new Map(),date=F.parse(start),byDue=new Map();for(const t of all)byDue.set(t.due,(byDue.get(t.due)||0)+(t.type==="income"?t.amount:-t.amount));for(let i=0;i<15000&&F.iso(date)<=end;i++){let day=F.iso(date);base+=byDue.get(day)||0;if(day>=today)base-=state.daily;map.set(day,base);date.setDate(date.getDate()+1)}return map}
function monthSheet(m,all,balances){let count=new Date(+m.slice(0,4),+m.slice(5),0).getDate(),sum={income:0,expense:0,daily:0,saving:0,card:0},body='';for(let i=1;i<=count;i++){let date=m+'-'+String(i).padStart(2,'0'),dayEs=all.filter(t=>t.due===date),v={income:0,expense:0,daily:0,saving:0,card:0};dayEs.forEach(t=>v[kindOf(t)]+=t.amount);if(date>=today&&!sheetTag)v.daily+=state.daily;let balance=balances.get(date),cls=balance<0?'red':balance<state.reserve?'yellow':'green';body+=`<tr class="${date===today?'is-today':''} ${chosenDay===date&&dayOpen?'is-selected':''}" data-date="${date}"><td class="day-cell"><button data-day="${date}">${i}</button></td>${Object.keys(kinds).map(k=>{sum[k]+=v[k];return `<td><button class="sheet-value ${v[k]?'':'zero'}" data-cell="${date}" data-kind="${k}">${bubble(k)}<span class="money">${money(v[k])}</span></button></td>`}).join('')}<td class="saldo ${balance===undefined?'before-start':cls}"><button class="money" data-day="${date}">${balance===undefined?'—':money(balance)}</button></td></tr>`}return `<section class="month-sheet"><h2>${monthLabel(m)}</h2><table class="ledger"><thead><tr><th>dia</th>${Object.keys(kinds).map(k=>`<th>${bubble(k)}${kinds[k].plural}</th>`).join('')}<th>saldo</th></tr></thead><tbody>${body}</tbody><tfoot><tr><td>Σ</td>${Object.keys(kinds).map(k=>`<td>${bubble(k)}<span class="money">${money(sum[k])}</span></td>`).join('')}<td class="money">${money(balances.get(m+'-'+count)||0)}</td></tr></tfoot></table></section>`}
function monthlyCount(date,until){
  if(!until)return 0;
  const a=F.parse(date),b=F.parse(until);
  const months=12*(b.getFullYear()-a.getFullYear())+b.getMonth()-a.getMonth();
  return months+(F.addMonth(date,months)<=until?1:0);
}
function repetitionLabel(t){
  if(t.repeat!=='monthly')return '';
  const start=state.entries.find(x=>x.id===t.id)?.date||t.date;
  const length=monthlyCount(start,t.until);
  return ' · mensal '+(t.index+1)+(length?'/'+length:'');
}
function dayPanel(){let all=F.occurrences(state,chosenDay).filter(t=>t.due===chosenDay);return `<section class="day-panel"><div class="day-head"><button data-ref="day-prev" aria-label="Dia anterior">‹</button><b>${F.parse(chosenDay).toLocaleDateString('pt-BR',{day:'2-digit',month:'long'})}</b><button data-ref="day-next" aria-label="Próximo dia">›</button><button data-ref="close-day" aria-label="Fechar detalhes">×</button></div><div class="daily-tabs">${Object.keys(kinds).map(k=>`<button title="Adicionar ${kinds[k].name}" data-cell="${chosenDay}" data-kind="${k}">${bubble(k)}<small>${kinds[k].name}</small></button>`).join('')}</div>${all.length?all.map(t=>`<div class="day-entry"><div>${bubble(kindOf(t))}<b>${esc(t.label)}</b><span class="money">${money(t.amount)}</span></div><small>${esc(t.category||'sem tag')}${repetitionLabel(t)} · ${t.paid?'concluído':'previsto'}</small><div class="day-entry-actions"><button data-edit="${esc(t.id)}">editar</button><button data-paid="${esc(t.key)}">${t.paid?'marcar pendente':'concluir'}</button><button data-delete="${esc(t.id)}">excluir</button></div></div>`).join(''):`<div class="day-empty"><button data-ref="add" aria-label="Adicionar movimentação">＋</button><p>sem movimentações por aqui.<br>toque no + para adicionar</p></div>`}<div class="day-note">Previsão diária adicional: <b class="money">${money(chosenDay>=today?state.daily:0)}</b><button data-action="forecast">editar previsão</button></div></section>`}
function saldos(){let all=sheetData(),end=F.addMonth(selectedMonth+'-01',sheetMonths),balances=forecastThrough(end);return `<div class="sheet-toolbar"><span>${state.demo?'<span class="demo-dot"></span> demonstração · valores fictícios':'meu planejamento'}</span><div><button data-page="diary">movimentações</button><button data-action="simulate">simular compra</button><button data-ref="period">${sheetMonths} meses ⌄</button></div></div><div class="sheet-workspace ${dayOpen?'with-day':''}"><div class="sheet-scroll">${Array.from({length:sheetMonths},(_,i)=>monthSheet(F.addMonth(selectedMonth+'-01',i).slice(0,7),all,balances)).join('')}</div>${dayOpen?dayPanel():''}</div><div class="sheet-bottom"><span>${sheetTag?'tag: '+esc(sheetTag)+' · ':''}saldo inicial <b class="money">${money(state.accounts.reduce((s,a)=>s+a.balance,0))}</b> em ${dateLabel(state.start)}</span><span>previsão diária <b class="money">${money(state.daily)}</b> <button data-action="forecast">✎</button></span><button data-action="export-csv">exportar</button></div>`}
function horizonGrid(){let end=F.addMonth(selectedMonth+'-01',12),balances=forecastThrough(end);return `<div class="horizon-heading"><h1>horizonte de saldos</h1><p>seu dinheiro nos próximos 12 meses</p></div><div class="horizon-legend"><span><i class="green"></i>acima da margem</span><span><i class="yellow"></i>abaixo da margem</span><span><i class="red"></i>negativo</span><button data-action="forecast">ajustar margem</button><button data-action="simulate">simular compra</button></div><div class="heatmap-scroll"><div class="heatmap-grid">${Array.from({length:12},(_,i)=>{let m=F.addMonth(selectedMonth+'-01',i).slice(0,7),n=new Date(+m.slice(0,4),+m.slice(5),0).getDate();return `<section><h2>${shortMonth(m)}</h2>${Array.from({length:n},(_,j)=>{let day=m+'-'+String(j+1).padStart(2,'0'),v=balances.get(day);return `<button class="heat-cell ${v===undefined?'before-start':v<0?'red':v<state.reserve?'yellow':'green'}" data-heat="${day}"><span>${j+1}</span><b class="money">${v===undefined?'—':money(v)}</b></button>`}).join('')}</section>`}).join('')}</div></div><p class="ref-note">saldos iniciais + entradas − saídas − diários − economias − faturas. a previsão diária adicional é aplicada a partir de hoje.</p>${simulation?`<section class="panel"><h2>simulação · ${esc(simulation.name)}</h2>${chart(F.horizon(state,today,6,state.daily),F.horizon(state,today,6,state.daily,[simulation]))}<div class="actions"><button data-action="save-simulation">registrar compra</button><button data-action="clear-simulation">descartar</button></div></section>`:''}`}
function referenceTotals(){let es=monthEntries(),vals={income:0,expense:0,daily:0,saving:0,card:0};es.forEach(t=>vals[kindOf(t)]+=t.amount);let days=new Date(+selectedMonth.slice(0,4),+selectedMonth.slice(5),0).getDate(),dailyEstimate=0;for(let i=1;i<=days;i++)if(selectedMonth+'-'+String(i).padStart(2,'0')>=today)dailyEstimate+=state.daily;let life=vals.expense+vals.daily+vals.card+dailyEstimate,performance=vals.income-life-vals.saving,pct=vals.income?vals.saving/vals.income*100:0;return `<section class="calculations"><div class="calc-heading"><h1>cálculos do mês</h1>${monthPicker()}</div><div class="calc-row"><div><h2>resultado</h2><div>${bubble('income')} − ${bubble('expense')} − ${bubble('daily')} − ${bubble('saving')} − ${bubble('card')}</div></div><div><b class="money ${performance<0?'down':'up'}">${money(performance)}</b><small>${performance<0?'déficit previsto':performance===0?'em equilíbrio':'sobra prevista'}</small></div></div><div class="calc-row"><div><h2>economizado</h2><div>${bubble('saving')} <span class="mini-progress"><i style="width:${Math.min(100,pct)}%"></i></span></div></div><div><b>${pct.toFixed(2).replace('.',',')}%</b><small>das entradas do mês</small></div></div><div class="calc-row"><div><h2>custo de vida</h2><div>${bubble('expense')} + ${bubble('daily')} + ${bubble('card')}</div></div><div><b class="money">${money(life)}</b><small>${life>vals.income?'acima da renda':'dentro da renda'}</small></div></div><div class="calc-row"><div><h2>diário médio lançado</h2><div>${bubble('daily')} / ${days}</div></div><div><b class="money">${money(Math.round(vals.daily/days))}</b><small><span class="money">${money(state.daily)}</span> previstos por dia</small></div></div><button data-annual="0" class="total-category">Economias e diários por ano ›</button><button data-action="forecast" class="total-category">Previsão por categoria ›</button><h3>movimentações do mês</h3>${Object.keys(kinds).map(k=>`<button class="total-category" data-total-kind="${k}"><span>${bubble(k)}${kinds[k].plural}</span><b class="money">${money(vals[k])}</b><span>›</span></button>`).join('')}<p class="ref-note">Os totais por tipo mostram os lançamentos previstos e confirmados. O custo de vida e o resultado incluem também a previsão diária adicional. economias aqui são transferências registradas no diário; as metas são acompanhamento separado.</p><button data-action="print">imprimir / PDF</button></section>`}

function menuPage(){return `<section class="menu-page"><h1>menu</h1><div class="menu-links"><button data-page="horizon">Horizonte de saldos <span>›</span></button><button data-action="simulate">Simular compra <span>›</span></button><button data-action="export-csv">Exportar mês em CSV <span>›</span></button><button data-page="cards">▤ contas e cartões <span>›</span></button><button data-page="goals">◎ minhas economias <span>›</span></button><button data-page="diary">≡ todas as movimentações <span>›</span></button><button data-action="forecast">◷ previsão diária e margem <span>›</span></button><button data-action="help">ⓘ como funciona <span>›</span></button></div></section>`+originalSettings()}
render=function(){nav();document.body.classList.add('reference-ui');$('#app').innerHTML=({home:saldos,horizon:horizonGrid,reports:referenceTotals,tags:tagPage,settings:menuPage,cards,goals,diary}[page]||saldos)();document.body.classList.toggle('sheet-page',page==='home');};
const oldEntry=entry;
entry=function(id,sim=false){if(sim){oldEntry(id,true);return}let t=state.entries.find(t=>t.id===id);if(t)referenceEntry(kindOf(t),t.date,id);else addPicker()};
// One form for all types. Only the final confirmation changes the ledger.
const movementNames={income:'entrada',expense:'saída',daily:'diário',saving:'economia',card:'compra no cartão'};
const movementHints={income:'Dinheiro que você recebe',expense:'Contas e pagamentos',daily:'Gastos do dia a dia',saving:'Dinheiro que você separa',card:'À vista ou parcelada'};
function addPicker(date=dayOpen?chosenDay:selectedMonth===month?today:selectedMonth+'-01',draft=null){
  const dialog=$('#dialog');
  modal('adicionar movimentação',`<div class="add-types">${Object.keys(kinds).map(k=>`
    <button type="button" data-cell="${date}" data-kind="${k}">${bubble(k)}
     <span>${kinds[k].name}<small>${movementHints[k]}</small></span>
     <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
    </button>`).join('')}</div>`);
  handler=()=>false;
  $('#modal-form .form-actions').hidden=true;
  dialog.setAttribute('aria-label','Adicionar movimentação');
  $('.add-types').addEventListener('click',e=>{
    const button=e.target.closest('[data-kind]');
    if(!button)return;
    e.stopPropagation();
    referenceEntry(button.dataset.kind,date,undefined,draft);
  });
}
function referenceEntry(kind,date=chosenDay,id,draft=null){
  const original=state.entries.find(x=>x.id===id);
  if(id&&!original){toast('Movimentação indisponível.');return}
  const t=original||draft||{name:'',amount:'',date,repeat:'once',count:2,account:state.accounts[0].id,category:sheetTag||'',until:''};
  if(kind==='card'&&!state.cards.length){
    card();
    const storeCard=handler;
    handler=d=>{
      if(!storeCard(d))return false;
      referenceEntry(kind,date,id,draft);
      return false;
    };
    toast('Cadastre o cartão para continuar com a compra.');
    return;
  }
  const moneyValue=original?(t.amount/100).toFixed(2).replace('.',','):t.amount;
  const tags=[...new Set(state.entries.slice().reverse().flatMap(entryTags).filter(Boolean))];
  const title=`${id?'editar':'adicionar'} ${movementNames[kind]}`;
  const modes=[['once','Uma vez'],['monthly','Mensal'],['installments','Parcelado']];
  const cycles=t.repeat==='monthly'?monthlyCount(t.date,t.until):0;
  const exact=cycles>0&&cycles<=1200&&F.addMonth(t.date,cycles-1)===t.until;
  const schedule=t.schedule||(exact?'times':t.until?'date':'open');
  const inputAmount=field('amount','Valor','text',moneyValue,'required inputmode="decimal" maxlength="18" placeholder="0,00" autocomplete="off"');
  modal(esc(title),`<section class="movement" style="--kind:${kinds[kind].color}">
    <div class="cashbox">${bubble(kind)}<span>R$</span>${inputAmount}</div>
    ${field('name','Descrição','text',t.name,'required maxlength="100" placeholder="Ex.: '+({income:'salário',expense:'aluguel',daily:'almoço',saving:'viagem',card:'supermercado'})[kind]+'" autocomplete="off"')}
    <div class="movement-pair">
      ${field('date',kind==='card'?'Data da compra':'Data','date',t.date,'required')}
      ${select('account','Conta',state.accounts.map(a=>[a.id,a.name]),t.account)}
    </div>
    ${kind==='card'?select('card','Cartão',state.cards.map(c=>[c.id,c.name]),t.card||state.cards[0].id):''}
    <div class="mode-switch" role="group" aria-label="Repetição">${modes.map(([value,label])=>`<button type="button" data-mode="${value}">${label}</button>`).join('')}</div>
    <div hidden>${select('repeat','Repetição',modes,t.repeat)}</div>
    <div class="movement-pair limits">
      ${select('schedule','Repetir mensalmente',[['open','Sem fim'],['times','Por quantidade'],['date','Até uma data']],schedule)}
      ${field('times','Repetições','number',t.times||(exact?cycles:2),'min="1" max="1200" required inputmode="numeric"')}
      ${field('until','Último dia','date',t.until,'required')}
      ${field('count','Número de parcelas','number',t.repeat==='installments'?t.count:2,'min="1" max="360" required inputmode="numeric"')}
    </div>
    <div class="terms-preview" aria-live="polite"></div>
    ${field('category','Tags · separe por vírgula','text',t.category,'maxlength="240" placeholder="Ex.: Casa, Mercado" autocomplete="off"')}
    <div class="tag-choices"></div>
    ${id&&original.repeat!=='once'?'<p class="ref-note">A edição vale para toda a série, inclusive lançamentos anteriores. As confirmações seguem a ordem das repetições.</p>':''}
    </section>`,id?'salvar alterações':title);
  const dialog=$('#dialog'),form=$('#modal-form'),mode=$('#f-repeat'),duration=$('#f-schedule');
  dialog.setAttribute('aria-label',title);
  const values=()=>Object.fromEntries(new FormData(form));
  const tag=$('#f-category');
  function suggestions(){
    const query=tag.value.split(',').pop().trim().toLocaleLowerCase('pt-BR');
    $('.tag-choices').innerHTML=tags.filter(x=>x.toLocaleLowerCase('pt-BR').includes(query)&&!entryTags({category:tag.value}).includes(x))
      .slice(0,8).map(x=>`<button type="button" data-suggestion="${esc(x)}">${esc(x)}</button>`).join('');
  }
  if(!id){
    const back=document.createElement('button');
    back.type='button';back.className='entry-back';back.setAttribute('aria-label','Voltar aos tipos');
    back.textContent='‹';
    back.onclick=()=>{const current=values();addPicker(current.date||date,current)};
    $('#dialog .dialog-head').prepend(back);
  }
  function visibility(){
    const monthly=mode.value==='monthly';
    for(const [name,visible] of Object.entries({count:mode.value==='installments',schedule:monthly,times:monthly&&duration.value==='times',until:monthly&&duration.value==='date'})){
      const input=$('#f-'+name);
      input.disabled=!visible;
      input.parentElement.hidden=!visible;
    }
    form.querySelectorAll('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.mode===mode.value)));
  }
  function preview(){
    const d=values(),hint=$('.terms-preview');
    const text={once:'',monthly:'Informe o valor de cada mês.',installments:'Informe o valor total da compra.'};
    hint.textContent=text[d.repeat];
    if(!d.amount)return;
    try{
      const terms=entryTerms(d);
      const item={...terms,repeat:'once',count:1,date:d.date,id:'preview',name:'',card:d.card||''};
      const end=d.date;
      const entries=F.occurrences({...state,entries:[item],paid:[]},end);
      const first=entries[0];
      if(!first)return;
      let note='';
      if(d.repeat==='monthly'){
        note=d.schedule==='times'?`${d.times} × ${money(terms.amount)} · total ${money(terms.amount*Number(d.times))}`:`${money(terms.amount)} por mês`;
        if(terms.until)note+=' até '+terms.until.split('-').reverse().join('/');
      }
      if(d.repeat==='installments'){
        const extra=terms.amount%terms.count,firstPart=Math.ceil(terms.amount/terms.count);
        note=extra?`${extra} × ${money(firstPart)} + ${terms.count-extra} × ${money(firstPart-1)}`:`${terms.count} × ${money(firstPart)}`;
        note+=' · total '+money(terms.amount);
      }
      if(d.card)note+=(note?' · ':'')+'Primeiro vencimento em '+first.due.split('-').reverse().join('/');
      hint.textContent=note;
    }catch(error){hint.textContent=error.message}
  }
  form.addEventListener('click',e=>{
    const button=e.target.closest('button');if(!button)return;
    if(button.dataset.mode){
      mode.value=button.dataset.mode;
      visibility();preview();
    }
    if(button.dataset.suggestion){
      const parts=tag.value.split(',');
      if(parts.at(-1).trim()&&!tags.includes(parts.at(-1).trim()))parts.pop();
      tag.value=entryTags({category:[...parts,button.dataset.suggestion].join(',')}).join(', ')+', ';
      tag.focus();
      suggestions();
    }
  });
  form.addEventListener('change',()=>{visibility();preview()});
  form.addEventListener('input',e=>{
    $('#form-message')?.remove();
    if(e.target===tag)suggestions();
    else preview();
  });
  visibility();suggestions();preview();
  if(!id)$('#f-amount').focus();
  handler=d=>{
    if(!d.name.trim())throw Error('Informe a descrição.');
    const v={id:id||uid(),name:d.name.trim(),...entryTerms(d),date:d.date,type:kind==='income'?'income':'expense',kind:kind==='card'?'expense':kind,account:d.account,card:kind==='card'?d.card:'',category:entryTags(d).join(', ')};
    if(original&&JSON.stringify(state.entries.find(x=>x.id===id))!==JSON.stringify(original))throw Error('O lançamento mudou. Feche e abra novamente para conferir.');
    const entries=id?state.entries.map(x=>x.id===id?v:x):[...state.entries,v];
    if(!validBackup({...state,entries}))throw Error('Confira a data, a conta, o cartão e o limite de lançamentos.');
    state.entries=entries;
    if(!save())return false;
    if(!id&&page==='home'&&compact.matches&&!dayOpen){
      const due=v.card?F.occurrences({...state,entries:[v]},v.date)[0]?.due:v.date;
      if(due){selectedMonth=due.slice(0,7);chosenDay=due;if(flow!=='all')flow=kind;if(sheetTag&&!entryTags(v).includes(sheetTag))sheetTag='';
        requestAnimationFrame(()=>{if(page==='home')centerDay(due)});
      }
    }
    return true;
  };
}
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;let d=b.dataset;if(d.cell){referenceEntry(d.kind,d.cell);return}if(d.day){chosenDay=d.day;dayOpen=true;render();return}if(d.heat){chosenDay=d.heat;selectedMonth=d.heat.slice(0,7);dayOpen=true;page='home';render();return}if(d.tag!==undefined){dayOpen=false;sheetTag=d.tag;page='home';render();return}if(d.totalKind){let es=monthEntries().filter(t=>kindOf(t)===d.totalKind);modal(kinds[d.totalKind].plural,rows(es,1000),'fechar');handler=()=>true;return}switch(d.ref){case'add':addPicker();break;case'today':selectedMonth=month;chosenDay=today;dayOpen=true;page='home';render();$('.sheet-scroll')?.querySelector(`[data-date="${today}"]`)?.scrollIntoView({block:'center',inline:'start'});break;case'close-day':dayOpen=false;render();break;case'day-prev':case'day-next':{let dt=F.parse(chosenDay);dt.setDate(dt.getDate()+(d.ref==='day-next'?1:-1));chosenDay=F.iso(dt);selectedMonth=chosenDay.slice(0,7);render();break}case'year-prev':case'year-next':selectedMonth=F.addMonth(selectedMonth+'-01',d.ref==='year-next'?12:-12).slice(0,7);render();break;case'collapse':document.body.classList.toggle('compact-nav');break;case'period':modal('período',field('month','mês inicial','month',selectedMonth,'required')+select('count','meses na grade',[['1','1 mês'],['3','3 meses'],['6','6 meses'],['12','12 meses']],String(sheetMonths)));handler=d=>{selectedMonth=d.month;sheetMonths=+d.count;return true};break;}});


function entryTags(t){
  return [...new Set(t.category.split(',').map(x=>x.trim()).filter(Boolean))];
}
function tagPage(){
  const totals=new Map();
  for(const t of monthEntries())for(const tag of entryTags(t))
    totals.set(tag,(totals.get(tag)||0)+t.amount);
  return `<section class="tag-page"><h1>Tags</h1>${monthPicker()}
    <p>Volume por tag no mês. Um lançamento pode aparecer em várias tags.</p>
    <input type="search" id="tag-search" aria-label="Filtrar tags" placeholder="Filtrar tags">
    <div class="tags-list">${[...new Set(state.entries.flatMap(entryTags))].sort().map((tag,i)=>
      `<button data-tag="${esc(tag)}"><span style="background:${Object.values(kinds)[i%5].color}"></span>${esc(tag)}<small class="money">${money(totals.get(tag)||0)}</small><b>›</b></button>`).join('')||'<p>Adicione tags ao registrar uma movimentação.</p>'}</div>
    <button data-tag="">Ver todos os saldos</button></section>`;
}
document.addEventListener('input',e=>{
  if(e.target.id==='tag-search')for(const b of document.querySelectorAll('.tags-list [data-tag]'))
    b.style.display=b.dataset.tag.toLowerCase().includes(e.target.value.trim().toLowerCase())?'':'none';
});
function validBudget(b,daily){
  return b&&Number.isInteger(b.days)&&b.days>=1&&b.days<=31&&Array.isArray(b.items)&&b.items.length<=100&&
    b.items.every(i=>i&&typeof i.name==='string'&&i.name.trim()&&Number.isSafeInteger(i.amount)&&i.amount>=0)&&
    Math.round(b.items.reduce((s,i)=>s+i.amount,0)/b.days)===daily;
}
function openBudget(){
  const budget=state.budget||{days:30,items:[{name:state.daily?'Previsão anterior':'',amount:state.daily*30}]};
  modal('Previsão de diário',`<p class="ref-note">Inclua gastos ainda não lançados. A previsão é adicional aos lançamentos e deixa de contar à meia-noite de cada dia.</p>
    <div id="budget-items"></div><button type="button" id="budget-add">＋ Categoria</button>
    ${field('days','Dividir por quantos dias?','number',budget.days,'required min="1" max="31"')}
    <output class="budget-summary money" aria-live="polite"></output>
    ${field('reserve','Margem de segurança (R$)','number',state.reserve/100,'required min="0" step="0.01"')}`);
  const list=$('#budget-items'),form=$('#modal-form');
  function read(){
    const items=Array.from(list.children,row=>({name:row.children[0].value.trim(),amount:cents(row.children[1].value)})).filter(i=>i.name||i.amount);
    const days=Number($('#f-days').value),total=items.reduce((s,i)=>s+i.amount,0);
    return {items,days,total,daily:Math.round(total/days)};
  }
  function preview(){
    const {total,daily,days}=read();
    $('.budget-summary').textContent=days>=1&&days<=31?money(total)+' ÷ '+days+' = '+money(daily)+'/dia':'Escolha de 1 a 31 dias';
  }
  function add(i={name:'',amount:0}){
    if(list.children.length>=100)return toast('Limite de 100 categorias.');
    const row=document.createElement('div');
    row.innerHTML=`<input aria-label="Categoria" placeholder="Categoria" maxlength="70" value="${esc(i.name)}"><input aria-label="Valor mensal" type="number" inputmode="decimal" min="0" step="0.01" placeholder="R$ 0,00" value="${i.amount?i.amount/100:''}"><button type="button" aria-label="Remover categoria">×</button>`;
    row.lastElementChild.onclick=()=>{row.remove();preview()};
    list.append(row);
  }
  budget.items.forEach(add);
  $('#budget-add').onclick=()=>{add();list.lastElementChild?.firstElementChild.focus()};
  form.oninput=preview;preview();
  handler=d=>{
    const {items,days,daily,total}=read(),reserve=cents(d.reserve);
    if(!Number.isSafeInteger(total)||!Number.isSafeInteger(reserve)||!validBudget({days,items},daily))throw Error('Confira os valores e dê um nome a cada categoria.');
    state.budget={items,days};state.daily=daily;state.reserve=reserve;
    return save();
  };
}
function annual(year){
  const months=Array.from({length:12},(_,i)=>({label:year+'-'+String(i+1).padStart(2,'0'),income:0,saving:0,daily:0}));
  for(const t of F.occurrences(state,year+'-12-31')){
    const k=kindOf(t);
    if(t.due>=state.start&&t.due.startsWith(year+'-')&&['income','saving','daily'].includes(k))
      months[Number(t.due.slice(5,7))-1][k]+=t.amount;
  }
  const sum=k=>months.reduce((s,m)=>s+m[k],0);
  const pct=(a,b)=>b?(100*a/b).toFixed(1).replace('.',',')+'%':'—';
  modal('Resumo de '+year,`<div class="year-controls"><button type="button" data-annual="${year-1}">‹ ${year-1}</button><button type="button" data-annual="${year+1}">${year+1} ›</button></div>
    <p>Economia anual · <b class="money">${money(sum('saving'))} (${pct(sum('saving'),sum('income'))})</b></p>
    <p class="ref-note">Lançamentos previstos e confirmados, sem a previsão adicional. Média por dia do mês.</p>
    <div class="annual"><b>Mês</b><b>Economizado</b><b>Diário médio</b>
    ${months.map(m=>`<span>${shortMonth(m.label)}</span><span class="money">${pct(m.saving,m.income)}</span><span class="money">${money(Math.round(m.daily/new Date(year,+m.label.slice(5),0).getDate()))}</span>`).join('')}</div>`,'Fechar');
  handler=()=>true;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-annual]');
  if(b)annual(+b.dataset.annual||+selectedMonth.slice(0,4));
});
