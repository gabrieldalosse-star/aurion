// One editor for all widths. Keep changes in the draft until final confirmation.
const entryIcons={
 account:'M3 5h18v14H3zM3 10h18M6 15h4',
 pen:'M4 17 16 5l3 3L7 20H4z M18 3l3 3', date:'M4 5h16v16H4z M4 9h16 M8 3v4 M16 3v4 M9 13h3v3H9z',
 repeat:'M10 20H4V5h15v5M4 9h15M8 3v4M16 3v4M14 14a5 5 0 1 1-1 5M14 11v4h4',
 end:'M12 7a7 7 0 1 1-7 7 M15 3l-4 4 4 4',tag:'M4 6h12l5 6-5 6H4z',
 down:'M7 10l5 5 5-5',close:'M6 6l12 12 M18 6 6 18',minus:'M6 12h12',plus:'M6 12h12 M12 6v12',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17h.01',
 hash:'M9 4 6 20M18 4l-3 16M4 9h17M3 15h17',prev:'M14 7l-5 5 5 5',next:'M10 7l5 5-5 5'
};
const ei=k=>`<svg aria-hidden="true" class="ei ei-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${entryIcons[k]}"/></svg>`;
const entryButton=(action,body,label='',disabled=false)=>`<button ${disabled?'disabled ':''}type="button" data-editor="${action}" ${label?'aria-label="'+esc(label)+'"':''}>${body}</button>`;
const entryHeader=(title,extra='')=>`<div class="e-head"><strong>${title}</strong>${extra}${entryButton('close',ei('close'),'Fechar')}</div>`;
const movementNames={income:'entrada',expense:'saída',daily:'diário',saving:'economia',card:'gasto com cartão'};
const movementHints={income:'salário, comissão, vales',expense:'gastos fixos, boletos, aluguel',daily:'gastos variáveis, compras',saving:'reserva, investimento',card:'gastos ou total da fatura'};
const movementOptions=()=>Object.keys(movementNames).map(k=>entryButton(k,bubble(k)+`<span>${movementNames[k]}<small>${movementHints[k]}</small></span>`)).join('');
function entrySheet(title,body,choose){
 const q=document.createElement('dialog'),parent=$('#dialog');
 q.className='e-sheet';q.setAttribute('aria-label',title);
 q.innerHTML=entryHeader(title)+body;
 parent.append(q);
 const cleanup=()=>{q.close();q.remove();parent.removeEventListener('close',cleanup)};
 parent.addEventListener('close',cleanup);
 q.onclose=cleanup;
 q.onclick=e=>{
   const a=e.target.closest('[data-editor]')?.dataset.editor;
   if(a==='close'||(e.target===q&&e.clientY<q.getBoundingClientRect().top))cleanup();
   else if(a&&choose(a,q)!==false)cleanup();
 };
 q.showModal();return q;
}
function addPicker(date=dayOpen?chosenDay:selectedMonth===month?today:selectedMonth+'-01',presetTag=sheetTag){
 modal('adicionar',`<section class="e-picker">${entryHeader('adicionar',entryButton('help',ei('help'),'Ajuda'))}<div class="e-options">${movementOptions()}</div></section>`);
 handler=()=>false;
 $('.e-picker').onclick=e=>{
  const a=e.target.closest('[data-editor]')?.dataset.editor;
  if(a==='close')$('#dialog').close();
  else if(a==='help')entrySheet('como adicionar','<p>Escolha o tipo e digite o valor em centavos. Para parcelar, informe o total. Para repetir, informe o valor de cada lançamento.</p>');
  else if(Object.hasOwn(movementNames,a))referenceEntry(a,date,undefined,null,presetTag);
 };
}
function entryCalendar(value,min,done){
 let cursor=cappedMonth(value.slice(0,7))+'-01',picked=cappedDate(value);
 function draw(){
   const start=F.repeatDate(cursor,'daily',-F.parse(cursor).getDay());
   const days=F.parse(F.repeatDate(F.addMonth(cursor,1),'daily',-1)).getDate();
   const size=Math.ceil((days+F.parse(cursor).getDay())/7)*7;
   return `<div class="e-month"><b>${F.parse(cursor).toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</b>
   <label>${ei('date')}<input type="month" aria-label="Mês" max="${maxMonth()}" value="${cursor.slice(0,7)}"></label>${entryButton('prev',ei('prev'),'Mês anterior')}${entryButton('next',ei('next'),'Próximo mês',cursor.slice(0,7)>=maxMonth())}</div>
   <div class="e-days">${['dom.','seg.','ter.','qua.','qui.','sex.','sáb.'].map(d=>'<small>'+d+'</small>').join('')}
   ${Array.from({length:size},(_,i)=>{
    const d=F.repeatDate(start,'daily',i);
    return `<button type="button" data-editor="${d}" aria-label="${d}" aria-pressed="${d===picked}" class="${d===today?'now ':''}${d.slice(0,7)!==cursor.slice(0,7)?'outer':''}" ${d<min||d>forecastLimit()?'disabled':''}><span>${+d.slice(-2)}</span></button>`;
   }).join('')}</div>${entryButton('accept','salvar')}`;
 }
 const q=entrySheet('data','<div class="e-calendar">'+draw()+'</div>',a=>{
   if(a==='accept'){if(picked>forecastLimit())return false;done(picked);return}
   if(a==='prev'||a==='next')cursor=F.addMonth(cursor,a==='prev'?-1:1);
   else{picked=a;cursor=a.slice(0,7)+'-01'}
   q.querySelector('.e-calendar').innerHTML=draw();return false;
 });
 q.onchange=e=>{if(/^\d{4}-\d\d$/.test(e.target.value)){cursor=cappedMonth(e.target.value)+'-01';q.querySelector('.e-calendar').innerHTML=draw()}};
}
const editorModes={monthly:'mensalmente',weekly:'semanalmente',daily:'diariamente',installments:'parcelado'};
const editorLimits={open:'a perder de vista',times:'número de repetições',date:'até uma data'};
function referenceEntry(kind,date=chosenDay,id,draft=null,presetTag=sheetTag){
 const original=state.entries.find(x=>x.id===id);
 if(id&&!original){toast('Movimentação indisponível.');return}
 const t=draft||{...(original||{name:'',date,repeat:'once',account:state.accounts[0].id,category:presetTag||''}),amount:original?figures(original.amount):'',colors:state.tagColors||[]};
 if(kind==='card'&&!state.cards.length){
   card();const storeCard=handler;
   handler=d=>{if(storeCard(d))referenceEntry(kind,date,id,t);return false};
   toast('Cadastre o cartão para continuar com a compra.');return;
 }
 const cycles=F.repeatCount(t.date,t.repeat,t.until);
 const exact=cycles>0&&cycles<=1200&&F.repeatDate(t.date,t.repeat,cycles-1)===t.until;
 t.schedule??=exact?'times':t.until?'date':'open';
 t.times??=exact?cycles:2;
 if(t.repeat!=='installments')t.count=2;
 const title=(id?'salvar ':'adicionar ')+movementNames[kind];
 const options=(items,val)=>items.map(x=>`<option value="${esc(x.id)}" ${val===x.id?'selected':''}>${esc(x.name)}</option>`).join('');
 modal(title,`<section class="e-entry" style="--accent:${kinds[kind].color}">
  <label class="e-value">R$<input id="f-amount" name="amount" aria-label="Valor" type="text" inputmode="numeric" autocomplete="off" value="${esc(t.amount)}" placeholder="0,00"></label>
  <div class="e-scroll">
   ${entryButton('kind',bubble(kind)+movementNames[kind]+ei('down'))}
   <label>${ei('pen')}<input id="f-name" name="name" aria-label="Descrição" maxlength="100" placeholder="descrição (opcional)" aria-required="false" autocomplete="off" value="${esc(t.name)}"></label>
   ${entryButton('date',ei('date')+'data<span></span>'+ei('down'))}
   ${!original?'<div class="e-terms"></div>':''}
   ${entryButton('tags',ei('tag')+'tags'+ei('down')+'<span class="editor-chips"></span>')}
   ${original?'<details class="entry-recurrence"><summary>repetição <span></span></summary><div class="e-terms"></div></details>':''}
   <label ${state.accounts.length===1?'hidden':''}>${ei('account')}conta<select name="account">${options(state.accounts,t.account)}</select></label>
   ${kind==='card'?`<label>${ei('account')}cartão<select name="card">${options(state.cards,t.card)}</select></label>`:''}
   <div class="e-note"></div>
   ${original&&original.repeat!=='once'?'<p>A edição vale para toda a série, inclusive lançamentos anteriores.</p>':''}
   <button type="submit">${title}</button>${entryButton('close','cancelar')}
  </div></section>`);
 const form=$('#modal-form'),input=$('#f-amount'),dialog=$('#dialog');
 form.dataset.recordAction=id?'salva':'adicionada';
 const read=()=>({...t,...Object.fromEntries(new FormData(form))});
 function preview(){
   const hint=$('.e-note'),amount=Number(input.value.replace(/\D/g,'')),count=t.repeat==='installments'?t.count:t.times;
   const number=form.querySelector('.e-count span');
   hint.textContent='';
   if(number){
    const split=t.repeat==='installments',v=split?Math.ceil(amount/count):amount,extra=split?amount%count:0;
    number.textContent=extra?`${extra} de R$ ${figures(v)} + ${count-extra} de R$ ${figures(v-1)}`:`${count} de R$ ${figures(v)}`;
   }
   if(kind==='card'){
    const first=F.occurrences({...state,entries:[{...read(),amount,repeat:'once',id:'preview'}]},t.date)[0];
    if(first)hint.textContent=first.due>forecastLimit()?'A primeira fatura ficará fora da previsão atual.':'Primeiro vencimento em '+first.due.split('-').reverse().join('/');
   }
 }
 const short=d=>d.split('-').reverse().join('/').replace(/^0/,'');
 function draw(){
  form.querySelector('[data-editor=date] span').textContent=short(t.date);
  form.querySelector('[data-editor=tags] span').innerHTML=tagChips(t,t.colors);
  const once=t.repeat==='once',split=t.repeat==='installments';
  const label=once?'não repete':(split?'':'repete ')+editorModes[t.repeat];
  if(original)form.querySelector('.entry-recurrence summary span').textContent=once?'não repete':editorModes[t.repeat];
  const n=split?t.count:t.times;
  $('.e-terms').innerHTML=`<div>${entryButton('repeat',ei('repeat')+label+ei('down'))}${once?'':entryButton('clear',ei('close'),'Não repetir')}</div>
   ${once||split?'':entryButton('limit',ei('end')+editorLimits[t.schedule]+ei('down'))}
   ${!once&&!split&&t.schedule==='date'?entryButton('until',ei('date')+'até<span>'+short(t.until||t.date)+'</span>'+ei('down')):''}
   ${split||(!once&&t.schedule==='times')?`<div class="e-count"><label>${ei('hash')}<span></span><input aria-label="Quantidade" type="number" required min="1" max="${split?360:1200}" inputmode="numeric" value="${n}"></label>${entryButton('minus',ei('minus'),'Diminuir')}${entryButton('plus',ei('plus'),'Aumentar')}</div>`:''}`;
  preview();
 }
 function quantity(n){
  const split=t.repeat==='installments';
  if(Number.isInteger(n)&&n>=1&&n<=(split?360:1200))t[split?'count':'times']=n;
  preview();
 }
 form.onclick=e=>{
  const a=e.target.closest('[data-editor]')?.dataset.editor;
  if(!a)return;
  $('#form-message')?.remove();
  if(a==='close')dialog.close();
  if(a==='date'||a==='until')entryCalendar(t[a]||t.date,a==='date'?state.start:t.date,d=>{t[a]=d;draw()});
  if(a==='kind')entrySheet('tipo',`<div class="e-options">${movementOptions()}</div>`,k=>referenceEntry(k,t.date,id,read()));
  if(a==='tags')pickEntryTags(entryTags(t),t.colors,(selected,colors)=>{t.category=selected.join(', ');t.colors=colors;draw()});
  if(a==='repeat')entrySheet('repetir',`<div class="e-options">${Object.entries(editorModes).map(([k,l])=>entryButton(k,`<span>${l}<small>${k==='installments'?'divide o valor pelo número de parcelas':'repete o mesmo valor '+l}</small></span>`)).join('')}</div>`,k=>{t.repeat=k;draw()});
  if(a==='limit')entrySheet('até quando',`<div class="e-options">${Object.entries(editorLimits).map(([k,l])=>entryButton(k,l)).join('')}</div>`,k=>{t.schedule=k;if(k==='date')t.until=t.until||t.date;draw()});
  if(a==='clear'){t.repeat='once';t.schedule='open';t.until='';draw()}
  if(a==='minus'||a==='plus'){quantity((t.repeat==='installments'?t.count:t.times)+(a==='plus'?1:-1));draw()}
 };
 form.onfocusin=e=>{if(e.target.closest('.e-count'))e.target.select()};
 form.oninput=e=>{
  $('#form-message')?.remove();
  if(e.target===input){
   const digits=input.value.replace(/\D/g,'').replace(/^0+/,'');
   if(digits.length>11||Number(digits)>1e10){input.value='';toast('Valor acima do limite de R$ 100.000.000,00.');return}
   input.value=digits?figures(Number(digits)):'';
  }
  if(e.target.closest('.e-count'))quantity(+e.target.value);
  else preview();
 };
 input.onpaste=e=>{
  const raw=e.clipboardData.getData('text').replace(/^\s*R\$\s*/,'').trim();
  e.preventDefault();
  const v=raw.includes(',')?raw.replaceAll('.','').replace(',','.'):raw;
  if(!/^\d+(\.\d{1,2})?$/.test(v)||Number(v)>1e8)return toast('Confira o valor colado.');
  input.value=figures(Math.round(Number(v)*100));input.dispatchEvent(new Event('input',{bubbles:true}));
 };
 draw();
 if(!id)input.focus({preventScroll:true});
 handler=()=>{
    const d=read();
    if(d.date>forecastLimit()&&d.date!==original?.date)throw Error(forecastNotice());
    if(!d.name.trim())d.name=movementNames[kind];
    const v={...(original?original.createdAt?{createdAt:original.createdAt}:{}:{createdAt:new Date().toISOString()}),id:id||uid(),name:d.name.trim(),...entryTerms(d),date:d.date,type:kind==='income'?'income':'expense',kind:kind==='card'?'expense':kind,account:d.account,card:kind==='card'?d.card:'',category:entryTags(d).join(', ')};
    if(original&&JSON.stringify(state.entries.find(x=>x.id===id))!==JSON.stringify(original))throw Error('O lançamento mudou. Feche e abra novamente para conferir.');
    const entries=id?state.entries.map(x=>x.id===id?v:x):[...state.entries,v];
    if(!validBackup({...state,entries,tagColors:t.colors}))throw Error('Confira a data, a conta, o cartão e o limite de lançamentos.');
    state.entries=entries;state.tagColors=t.colors;
    if(!save())return false;
    if(!id&&page==='home'&&compact.matches&&!dayOpen){
      const due=v.card?F.occurrences({...state,entries:[v]},v.date)[0]?.due:v.date;
      if(due&&due<=forecastLimit()){selectedMonth=due.slice(0,7);chosenDay=due;if(flow!=='all')flow=kind;if(sheetTag&&!entryTags(v).includes(sheetTag))sheetTag='';
        requestAnimationFrame(()=>{if(page==='home')centerDay(due)});
      }
    }
    return true;
  };
}
// On iOS the software keyboard changes the visual viewport independently of dvh.
function editorViewport(){
 const v=window.visualViewport;
 if(v){
  $('#dialog').style.setProperty('--visible',Math.round(v.height)+'px');
  $('#dialog').style.setProperty('--offset',Math.round(v.offsetTop)+'px');
 }
}
window.visualViewport?.addEventListener('resize',editorViewport);
window.visualViewport?.addEventListener('scroll',editorViewport);
editorViewport();
