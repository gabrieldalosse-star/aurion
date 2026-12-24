// Totals retain the original monthly results and category actions.
(() => {
  const desktopTotals = referenceTotals;
  const metrics = [
    ['performance','Entradas menos saídas, diários, economias, cartão e previsão diária adicional.'],
    ['economizado','Economias registradas divididas pelas entradas.'],
    ['custo de vida','Saídas, diários, cartão e previsão diária adicional.'],
    ['diário médio','Diários registrados divididos pelo número de dias do mês.']
  ];
  const estimate = '<i class="estimate-dot" role="img" aria-label="previsão diária">D</i>';
  referenceTotals = function(){
    const source = desktopTotals();
    if(!compact.matches) return source;
    const template=document.createElement('template');
    template.innerHTML=source;
    const section=template.content.firstElementChild;
    const rows=section.querySelectorAll('.calc-row');
    if(rows.length!==4)return source;
    rows.forEach((row,i)=>{
      const title=row.querySelector('h2');
      title.innerHTML='<button data-metric="'+i+'" aria-haspopup="dialog">'+metrics[i][0]+'</button>';
      const hint=row.querySelector('small');
      const formula=title.nextElementSibling;
      if(i===0||i===2) formula.insertAdjacentHTML('beforeend',(i===0?' − ':' + ')+estimate);
      if(i===1){
        formula.insertAdjacentHTML('beforeend',' '+bubble('income'));
        row.querySelector('b').classList.add('money');
      }
      if(i===3) hint.innerHTML=estimate+' '+hint.querySelector('.money').outerHTML;
    });
    const note=section.querySelector('.ref-note');
    section.querySelectorAll('[data-annual],[data-action="forecast"]').forEach(b=>section.insertBefore(b,note));
    const first=selectedMonth+'-01';
    const next=F.addMonth(first,1);
    const days=F.repeatCount(first>today?first:today,'daily',F.repeatDate(next,'daily',-1));
    section.querySelector('[data-action="forecast"]').insertAdjacentHTML('beforebegin',
      '<h3>previsão de diários do mês</h3><button class="total-category" data-action="forecast"><span>'+estimate+' previsão de diário × '+days+'</span><b class="money">'+money(days*state.daily)+'</b><span>›</span></button>');
    note.textContent=note.textContent.replace('o resultado','a performance');
    return template.innerHTML;
  };

  function breakdown(metric,year){
    if(!Number.isInteger(year)||year>maxYear()||year<1900)return;
    const months=Array.from({length:year===maxYear()?Number(maxMonth().slice(5)):12},(_,index)=>{
      const key=year+'-'+String(index+1).padStart(2,'0');
      const days=new Date(year,index+1,0).getDate();
      let forecast=0;
      for(let d=1;d<=days;d++)if(key+'-'+String(d).padStart(2,'0')>=today)forecast+=state.daily;
      return {key,days,forecast,income:0,expense:0,daily:0,saving:0,card:0};
    });
    for(const entry of F.occurrences(state,cappedDate(year+'-12-31'))){
      if(entry.due<=forecastLimit()&&entry.due>=state.start && entry.due.startsWith(year+'-'))
        months[Number(entry.due.slice(5,7))-1][kindOf(entry)]+=entry.amount;
    }
    const savingBar=({income,saving})=>{
      const pct=income?saving*100/income:0;
      return '<b class="money">'+pct.toLocaleString('pt-BR',{maximumFractionDigits:2})+'%</b>'+
        '<div class="saving-bar">'+bubble('saving')+'<span class="mini-progress"><i style="width:'+Math.min(100,pct)+'%"></i></span>'+bubble('income')+'</div>'+
        '<div class="saving-labels"><span>economias<br><span class="money">'+money(saving)+'</span></span><span>entradas<br><span class="money">'+money(income)+'</span></span></div>';
    };
    const annualSum=key=>months.reduce((s,m)=>s+m[key],0);
    const lines=months.map(m=>{
      const cost=m.expense+m.daily+m.card+m.forecast;
      const result=[m.income-cost-m.saving,0,cost,Math.round(m.daily/m.days)][metric];
      const value=metric===1?savingBar(m):'<span class="money '+(result<0?'down':'')+'">'+money(result)+'</span>';
      return '<div class="metric-month"><b>'+monthLabel(m.key).split(' ')[0]+'</b>'+value+'</div>';
    }).join('');
    const step=(delta,label)=>'<button type="button" data-metric="'+metric+'" data-step="'+delta+'" aria-label="'+label+'" '+((year+delta<1900||year+delta>maxYear())?'disabled':'')+'>'+(delta<0?'‹':'›')+'</button>';
    modal(metrics[metric][0],'<section class="metric-view" data-year="'+year+'"><div class="metric-year">'+step(-1,'Ano anterior')+'<strong aria-live="polite">'+year+'</strong>'+step(1,'Próximo ano')+'</div>'+
      '<details><summary>como funciona '+(metric===0?'a ':'o ')+metrics[metric][0]+'?</summary>'+metrics[metric][1]+'</details>'+
      (metric===1?'<div class="saving-year">total no ano'+savingBar({income:annualSum('income'),saving:annualSum('saving')})+'</div>':'')+
      '<h3>total por mês</h3>'+lines+'</section>','Fechar');
    handler=()=>true;
    const close=$('#dialog .dialog-head button');
    close.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>';
    close.setAttribute('aria-label','Voltar aos totais');
    close.focus();
  }
  document.addEventListener('click',event=>{
    const target=event.target.closest('[data-metric]');
    if(!target)return;
    const step=Number(target.dataset.step||0);
    const year=Number(target.closest('.metric-view')?.dataset.year||selectedMonth.slice(0,4));
    breakdown(Number(target.dataset.metric),year+step);
    if(step)$('#dialog [data-step="'+step+'"]:enabled')?.focus();
  });
  window.showMetricBreakdown=breakdown;
  if(page==='reports')render();
})();
