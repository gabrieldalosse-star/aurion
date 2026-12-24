// Mobile drill-down from the monthly totals and annual breakdowns.
(() => {
 const all=Object.keys(kinds);
 const combinations=[all,['saving','income'],['expense','card','daily'],['daily']];
 const back='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 12H4m7 7-7-7 7-7"/></svg>';
 const label=k=>k==='card'?'gastos com cartão':kinds[k].plural;
 function openList(cursor,types,origin,tag=''){
  const dialog=$('#dialog'), selected=new Set(types);
  let offset=0;
  function draw(){
   cursor=cappedMonth(cursor);
   const monthText=shortMonth(cursor).replace(/\/(\d\d)(\d\d)$/, '/$2');
   const entries=F.occurrences(state,cappedDate(lastOfMonth(cursor)))
    .filter(t=>t.due>=state.start&&t.due.startsWith(cursor)&&selected.has(kindOf(t))&&(!tag||entryTags(t).includes(tag)))
    .reverse();
   const rows=entries.map((t,i)=>{
    const recurring=repeatCaption(t);
    const chips=typeof tagChips==='function'?tagChips(t):entryTags(t).map(n=>'<span>'+esc(n)+'</span>').join('');
    const k=kindOf(t);
    return `<button type="button" data-record="${i}" class="mv-row">
      <span class="mv-name">${bubble(k)}<span>${esc(t.label||movementNames[k])}</span></span>
      <span class="money">${money(t.amount)}</span>
      <small>${t.due.slice(8,10)}/${t.due.slice(5,7)}</small>
      <small>${recurring?ei('end')+recurring:''}</small>
      ${chips?'<span class="mv-tags">'+chips+'</span>':''}
    </button>`;
   }).join('');
   const days=forecastDays(cursor);
   const projected=origin&&[0,2].includes(origin.metric)&&selected.has('daily')&&state.daily&&days;
   const note=projected?`<div class="mv-prediction">previsão de diário × ${days}<span class="money">${money(state.daily*days)}</span></div>`:'';
   modal('movimentações de '+monthText,`<section class="mv-screen">
    <div class="mv-head">
     <button type="button" data-mv="back" aria-label="Voltar">${back}</button>
     <div><button type="button" data-mv="prev" aria-label="Mês anterior" ${cursor<='1900-01'?'disabled':''}>${ei('prev')}</button>
     <strong aria-live="polite">${monthText}</strong>
     <button type="button" data-mv="next" aria-label="Próximo mês" ${cursor>=maxMonth()?'disabled':''}>${ei('next')}</button></div>
     <button type="button" data-mv="new" aria-label="Adicionar movimentação">${ei('plus')}</button>
    </div>
    ${tag?`<div class="mv-tag-band" style="background:${tagColorFor(tag)}">
      <button type="button" data-mv="filter" aria-label="Filtrar por tipo" aria-expanded="false" class="mv-filter">${esc(tag)}</button>
      <button type="button" data-mv="tag-edit" aria-label="Editar tag">${ei('pen')}</button></div>`:`
    <button type="button" class="mv-filter" data-mv="filter" aria-expanded="false" aria-label="Filtrar movimentações. ${[...selected].map(label).join(', ')}">filtro: ${[...selected].map(bubble).join('')}${ei('down')}</button>`}
    <div class="mv-types" hidden>${tag?`<button type="button" class="mv-saldos" data-mv="saldos">ver nos saldos →</button>`:''}${all.map(k=>`<label>${bubble(k)}${label(k)}<input type="checkbox" value="${k}" ${selected.has(k)?'checked':''}></label>`).join('')}
     <button type="button" data-mv="apply">aplicar</button>
    </div>
    <div class="mv-list">${rows||'<p>sem movimentações por aqui.<br>toque no + para adicionar.</p>'}${note}</div></section>`);
   handler=()=>false;
   const screen=dialog.querySelector('.mv-screen'),list=screen.querySelector('.mv-list');
   const filters=screen.querySelector('.mv-types'),filter=screen.querySelector('.mv-filter');
   list.scrollTop=offset;
   screen.onchange=()=>{filters.querySelector('[data-mv=apply]').disabled=!filters.querySelector(':checked')};
   screen.onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const action=button.dataset.mv;
    if(action==='tag-edit'){
      manageTags(tag,updated=>{tag=updated;offset=list.scrollTop;draw()});
      return;
    }
    if(action==='saldos'){
      sheetTag=tag;selectedMonth=cursor;dayOpen=false;page='home';flow='all';dialog.close();render();return;
    }
    if(action==='back'){
     if(origin&&typeof window.showMetricBreakdown==='function'){
      window.showMetricBreakdown(origin.metric,origin.year);
      dialog.scrollTop=origin.top;
     }else dialog.close();
    }else if(action==='filter'){
     filters.hidden=!filters.hidden;
     filter.setAttribute('aria-expanded',String(!filters.hidden));
     filters.querySelectorAll('input').forEach(box=>box.checked=selected.has(box.value));
     screen.onchange();
    }else if(action==='apply'){
     selected.clear();
     filters.querySelectorAll(':checked').forEach(box=>selected.add(box.value));
     offset=0;draw();
    }else if(action==='prev'||action==='next'){
     cursor=F.addMonth(cursor+'-01',action==='next'?1:-1).slice(0,7);
     offset=0;draw();
    }else if(action==='new'||button.hasAttribute('data-record')){
     offset=list.scrollTop;
     const activeState=state;
     function restoreList(){
       if(state!==activeState||!['reports','tags'].includes(page)||!compact.matches||!$('#auth-gate').hidden)return;
       if(dialog.open){dialog.addEventListener('close',restoreList,{once:true});return}
       draw();
     }
     dialog.addEventListener('close',restoreList,{once:true});
     if(action==='new'){
      const when=cursor===month?today:cursor+'-01';
      if(selected.size===1)referenceEntry([...selected][0],when,undefined,null,tag||sheetTag);
      else addPicker(when,tag||sheetTag);
     }else inspectMovement(entries[Number(button.dataset.record)]);
    }
   };
  }
  draw();
 }
 window.showTagMovements=tag=>openList(selectedMonth,all,null,tag);
 document.addEventListener('click',e=>{
  if(!compact.matches||page!=='reports')return;
  const btn=e.target.closest('.calculations [data-total-kind]');
  if(btn&&all.includes(btn.dataset.totalKind)){
   e.stopPropagation();
   openList(selectedMonth,[btn.dataset.totalKind]);return;
  }
  const row=e.target.closest('.metric-view .metric-month');
  if(!row)return;
  const view=row.closest('.metric-view'),year=+view.dataset.year;
  const metric=Number(view.querySelector('[data-metric]').dataset.metric);
  const index=Array.from(view.querySelectorAll('.metric-month')).indexOf(row);
  const cursor=year+'-'+String(index+1).padStart(2,'0');
  if(cursor>maxMonth()||!combinations[metric])return;
  e.stopPropagation();
  openList(cursor,combinations[metric],{year,metric,top:$('#dialog').scrollTop});
 },true);
 const content=$('#dialog-content');
 new MutationObserver(()=>{
  for(const row of content.querySelectorAll('.metric-view div.metric-month:not([role])')){
   row.setAttribute('role','button');row.tabIndex=0;
   row.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();row.click()}};
  }
 }).observe(content,{childList:true});
})();

function repeatCaption(t){
 if(t.repeat==='installments')return '# '+(t.index+1)+'/'+t.count+' mensais';
 return editorModes[t.repeat]||'';
}
function inspectMovement(t){
 const k=kindOf(t),dialog=$('#dialog');
 const created=typeof t.createdAt==='string'?new Date(t.createdAt):null;
 const dateText=t.due.split('-').reverse().join('/');
 const remove='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18M8 6V3h8v3M6 9v12h12V9M10 10v8m4-8v8"/></svg>';
 modal('detalhes da movimentação',`<section class="inspect">
   <div class="inspect-top"><button type="button" data-action="close" aria-label="Voltar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12H4m7 7-7-7 7-7"/></svg></button>
   <button type="button" aria-label="Apagar movimentação" data-erase>${remove}</button>
   <button type="button" aria-label="Editar movimentação" data-alter>${ei('pen')}</button></div>
   <div class="inspect-body"><strong>${bubble(k)}${movementNames[k]}</strong>
   <h2>${esc(t.name)}</h2><span class="money">${money(t.amount)}</span><p>${dateText.replace(/^0/,'')}</p>
   ${repeatCaption(t)?`<div class="inspect-info"><b>repete</b><p>${ei('end')}${repeatCaption(t)}</p></div>`:''}
   ${t.category?'<div class="inspect-info"><b>tags</b><div class="row-chips">'+tagChips(t)+'</div></div>':''}
   ${created&&Number.isFinite(created.getTime())?'<small>criado em '+created.toLocaleDateString('pt-BR')+' às '+created.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'</small>':''}
   ${t.due<=today?`<button type="button" data-toggle-paid>${t.paid?'marcar pendente':'concluir movimentação'}</button>`:''}</div>
  </section>`);
 handler=()=>false;
 const root=dialog.querySelector('.inspect');
 root.querySelector('[data-toggle-paid]')?.addEventListener('click',()=>{
   state.paid=t.paid?state.paid.filter(x=>x!==t.key):[...new Set([...state.paid,t.key])];
   if(save()){render();inspectMovement({...t,paid:!t.paid})}
 });
 root.querySelector('[data-alter]').onclick=()=>{
   const original=state;
   dialog.addEventListener('close',()=>{
     if(dialog.open||state!==original||!$('#auth-gate').hidden)return;
     const record=state.entries.find(r=>r.id===t.id);
     if(!record)return;
     const updated=F.occurrences({...state,entries:[record]},forecastLimit()).filter(x=>x.due<=forecastLimit());
     const match=updated.find(x=>x.key===t.key)||updated[0];
     if(match)inspectMovement(match);
   },{once:true,capture:true});
   entry(t.id);
 };
 root.querySelector('[data-erase]').onclick=()=>{
   const q=document.createElement('dialog');
   q.className='erase-confirm';
   q.innerHTML=`<h2>apagar movimentação</h2><p>${t.repeat==='once'?'Essa ação não poderá ser desfeita.':'Toda a série será apagada, inclusive as ocorrências anteriores. Essa ação não poderá ser desfeita.'}</p><button type="button">apagar</button><button type="button">cancelar</button>`;
   dialog.append(q);
   const clean=()=>{q.close();q.remove();dialog.removeEventListener('close',clean)};
   dialog.addEventListener('close',clean);
   q.onclose=clean;
   q.lastElementChild.onclick=clean;
   q.querySelector('button').onclick=()=>{
     clean();
     state.entries=state.entries.filter(x=>x.id!==t.id);
     state.paid=state.paid.filter(x=>!x.startsWith(t.id+':'));
     if(save()){dialog.close();render();notifyRecord('movimentação apagada')}
   };
   q.showModal();
   q.lastElementChild.focus();
 };
}
function notifyRecord(text){
 setTimeout(()=>{
  const target=document.querySelector('#dialog[open],#day-detail[open]')||document.body;
  const bar=document.createElement('div');
  bar.className='record-alert';bar.setAttribute('role','status');bar.textContent=text;
  target.append(bar);
  setTimeout(()=>bar.remove(),1850);
 },70);
}
detail.addEventListener('click',e=>{
 const key=e.target.closest('[data-inspect]')?.dataset.inspect;
 if(!key)return;
 const t=F.occurrences(state,chosenDay).find(x=>x.key===key);
 if(t)inspectMovement(t);
});
