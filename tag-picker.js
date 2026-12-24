function pickEntryTags(selected,colors,done){
  const palette=['#dbdbdb','#b6daff','#ededaa','#a1e28a','#ffa9a8','#c4aeee','#fec4d4','#e3cfba'];
  const labels=['cinza','azul','amarelo','verde','vermelho','roxo','rosa','marrom'];
  const chosen=new Set(selected), catalog=new Map();
  for(const item of colors||[]){
    if(item && typeof item.name==='string' && /^#[0-9a-f]{6}$/i.test(item.color))
      catalog.set(item.name,item.color);
  }
  for(const name of [...state.entries.flatMap(entryTags),...chosen])
    if(!catalog.has(name))catalog.set(name,palette[catalog.size%palette.length]);
  const parent=document.querySelector('#dialog'), panel=document.createElement('dialog');
  panel.id='entry-tag-picker';
  panel.setAttribute('aria-labelledby','tp-title');
  document.body.append(panel);
  const find=s=>panel.querySelector(s);
  const close=()=>panel.close();
  parent.addEventListener('close',close);
  panel.onclose=()=>{parent.removeEventListener('close',close);panel.remove()};
  const icon=path=>'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="'+path+'"/></svg>';
  const back='<button class="tp-close" aria-label="Fechar">'+icon('M6 6l12 12M6 18L18 6')+'</button>';
  const normalize=s=>s.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  let query='',creating=false;
  panel.oncancel=e=>{if(creating){e.preventDefault();list()}};
  function list(){
    creating=false;
    panel.innerHTML=`<div class="tp-head"><strong id="tp-title">tags</strong>
      <button class="tp-add" aria-label="Criar tag">${icon('M3 11V5h13l5 7-5 7h-4M2 17h8m-4-4v8')}</button>${back}</div>
      <label class="tp-search">${icon('M15 15l6 6M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0')}
      <input type="search" aria-label="Filtrar tags" placeholder="filtrar tags"></label>
      <div class="tp-list"></div><div class="tp-foot"><button>salvar</button></div>`;
    const search=find('input'),names=[...catalog.keys()].sort((a,b)=>a.localeCompare(b,'pt-BR'));
    const refresh=()=>{
      query=search.value;
      find('.tp-list').innerHTML=names.filter(n=>normalize(n).includes(normalize(query.trim()))).map(n=>
        `<label><span style="background:${catalog.get(n)}"></span>${esc(n)}<input type="checkbox" value="${esc(n)}" ${chosen.has(n)?'checked':''}></label>`
      ).join('')||'<p>nenhuma tag encontrada</p><button class="tp-empty">criar tag</button>';
      if(find('.tp-empty')) find('.tp-empty').onclick=create;
    };
    search.value=query;
    search.oninput=refresh;
    find('.tp-list').onchange=({target:t})=>t.checked?chosen.add(t.value):chosen.delete(t.value);
    find('.tp-close').onclick=close;
    find('.tp-add').onclick=create;
    find('.tp-foot button').onclick=()=>{
      close();
      done([...chosen],Array.from(catalog,([name,color])=>({name,color})));
    };
    refresh();
  }
  function create(){
    creating=true;
    panel.innerHTML=`<div class="tp-head"><strong id="tp-title">criar tag</strong>${back}</div>
      <div class="tp-editor"><input aria-label="Nome da tag" placeholder="nome" maxlength="30" autocomplete="off">
      <small class="tp-count"></small><div role="alert"></div>
      <div class="tp-colors"><strong>cor de fundo</strong>
        ${labels.map((l,i)=>`<button aria-pressed="${i===0}" style="background:${palette[i]}">${l}</button>`).join('')}
      </div>
      <details><summary>como a tag é calculada</summary>O valor integral de cada movimentação aparece em todas as tags selecionadas. O saldo considera a movimentação uma única vez.</details>
      <div class="tp-foot"><button>criar</button><small>${catalog.size} de 100 tags em uso</small></div></div>`;
    find('.tp-close').onclick=list;
    const name=find('input'), error=find('[role=alert]');
    name.value=query.trim().slice(0,30);
    name.oninput=()=>{find('.tp-count').textContent=name.value.length+'/30';error.textContent=''};
    name.oninput();
    let color=palette[0];
    panel.querySelectorAll('.tp-colors button').forEach((b,i)=>b.onclick=()=>{
      find('[aria-pressed=true]').setAttribute('aria-pressed','false');
      b.setAttribute('aria-pressed','true');
      color=palette[i];
    });
    find('.tp-foot button').onclick=()=>{
      const n=name.value.trim();
      if(catalog.size>=100)error.textContent='Você atingiu o limite de 100 tags.';
      else if(!n||n.includes(','))error.textContent='Digite um nome sem vírgulas.';
      else if([...catalog.keys()].some(x=>normalize(x)===normalize(n)))error.textContent='Já existe uma tag com esse nome.';
      else{catalog.set(n,color);chosen.add(n);query='';list();return}
      name.focus();
    };
    name.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();find('.tp-foot button').click()}};
  }
  list();
  panel.showModal();
}
