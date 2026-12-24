const tagPalette=['#dbdbdb','#b6daff','#ededaa','#a1e28a','#ffa9a8','#c4aeee','#fec4d4','#e3cfba'];
function tagColorFor(name,colors=state.tagColors||[]){
  const color=colors.find(item=>item.name===name)?.color;
  if(/^#[0-9a-f]{6}$/i.test(color))return color;
  let index=0;
  for(const char of name)index=(index+char.codePointAt(0))%tagPalette.length;
  return tagPalette[index];
}
function tagChips(t,colors=state.tagColors||[]){
  return entryTags(t).map(n=>`<span class="tp-chip" style="background-color:${tagColorFor(n,colors)}">${esc(n)}</span>`).join('');
}
function manageTags(target=false,afterSave){
  showTagPanel([],state.tagColors||[],null,target,afterSave);
}
function pickEntryTags(selected,colors,done){
  showTagPanel(selected,colors,done);
}
function showTagPanel(selected,colors,done,target=false,afterSave){
  if(document.querySelector('#entry-tag-picker[open]'))return;
  const managing=!done, original=state;

  const palette=tagPalette;
  const labels=['cinza','azul','amarelo','verde','vermelho','roxo','rosa','marrom'];
  const chosen=new Set(selected), catalog=new Map();
  for(const item of colors||[]){
    if(item && typeof item.name==='string' && /^#[0-9a-f]{6}$/i.test(item.color))
      catalog.set(item.name,item.color);
  }
  for(const name of [...state.entries.flatMap(entryTags),...chosen])
    if(!catalog.has(name))catalog.set(name,tagColorFor(name,[]));
  const parent=document.querySelector('#dialog'), panel=document.createElement('dialog');
  panel.id='entry-tag-picker';
  panel.setAttribute('aria-labelledby','tp-title');
  document.body.append(panel);
  const find=s=>panel.querySelector(s);
  const close=()=>panel.close();
  // A cloud reload can replace the ledger even when the primary dialog is closed.
  const watch=new MutationObserver(()=>{if(state!==original)close()});
  watch.observe(document.querySelector('#app'),{childList:true});
  parent.addEventListener('close',close);
  panel.onclose=()=>{watch.disconnect();parent.removeEventListener('close',close);panel.remove()};
  const icon=path=>'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="'+path+'"/></svg>';
  const back='<button class="tp-close" aria-label="Fechar">'+icon('M6 6l12 12M6 18L18 6')+'</button>';
  const normalize=s=>s.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  let query='',creating=false;
  const goBack=target?close:list;
  panel.oncancel=e=>{if(creating&&!target){e.preventDefault();list()}};
  function list(){
    creating=false;
    panel.classList.toggle('tp-managing',managing);
    panel.innerHTML=`<div class="tp-head"><strong id="tp-title">${managing?'editar tags':'tags'}</strong>
      <button class="tp-add" aria-label="Criar tag">${icon('M3 11V5h13l5 7-5 7h-4M2 17h8m-4-4v8')}</button>${back}</div>
      <label class="tp-search">${icon('M15 15l6 6M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0')}
      <input type="search" aria-label="Filtrar tags" placeholder="filtrar tags"></label>
      <div class="tp-list"></div>${managing?'':'<div class="tp-foot"><button>salvar</button></div>'}`;
    const search=find('input'),names=[...catalog.keys()].sort((a,b)=>a.localeCompare(b,'pt-BR'));
    const refresh=()=>{
      query=search.value;
      const visible=names.filter(n=>normalize(n).includes(normalize(query.trim())));
      find('.tp-list').innerHTML=visible.map(n=>managing?
        `<div class="tp-manage"><button class="tp-edit"><span style="background:${catalog.get(n)}"></span>${esc(n)}${icon('M4 17v3h3L20 7l-3-3L4 17zm11-11 3 3')}</button><button class="tp-remove" aria-label="Remover ${esc(n)}">${icon('M3 6h18M8 6V3h8v3M6 9v12h12V9M10 10v8m4-8v8')}</button></div>`:
        `<label><span style="background:${catalog.get(n)}"></span>${esc(n)}<input type="checkbox" value="${esc(n)}" ${chosen.has(n)?'checked':''}></label>`
      ).join('')||'<p>nenhuma tag encontrada</p><button class="tp-empty">criar tag</button>';
      panel.querySelectorAll('.tp-edit').forEach((b,i)=>b.onclick=()=>create(visible[i]));
      panel.querySelectorAll('.tp-remove').forEach((b,i)=>b.onclick=()=>removeTag(visible[i]));
      if(find('.tp-empty')) find('.tp-empty').onclick=()=>create();
    };
    search.value=query;
    search.oninput=refresh;
    find('.tp-list').onchange=({target:t})=>t.checked?chosen.add(t.value):chosen.delete(t.value);
    find('.tp-close').onclick=close;
    find('.tp-add').onclick=()=>create();
    if(!managing)
    find('.tp-foot button').onclick=()=>{
      close();
      done([...chosen],Array.from(catalog,([name,color])=>({name,color})));
    };
    refresh();
  }
  function removeTag(name){
    creating=true;
    panel.innerHTML=`<div class="tp-head"><strong id="tp-title">remover tag</strong>${back}</div>
     <div class="tp-removal"><b>${esc(name)}</b><p>A tag será retirada de todos os lançamentos. Os valores e as outras tags serão mantidos.</p>
     <button type="button">remover tag</button><button type="button">cancelar</button></div>`;
    find('.tp-close').onclick=list;
    find('.tp-removal button:last-child').onclick=list;
    find('.tp-removal button').onclick=()=>{
      if(state!==original){close();return}
      const entries=state.entries.map(t=>entryTags(t).includes(name)?{...t,category:entryTags(t).filter(x=>x!==name).join(', ')}:t);
      const next={...state,entries,tagColors:(state.tagColors||[]).filter(c=>c.name!==name)};
      if(!validBackup(next))return;
      state=next;
      if(!save()){if(state===next)state=original;close();return}
      if(sheetTag===name)sheetTag='';
      close();render();
    };
  }
  function create(previous=''){
    let color=catalog.get(previous)||palette[0];
    creating=true;
    panel.innerHTML=`<div class="tp-head"><strong id="tp-title">${previous?'editar':'criar'} tag</strong>${back}</div>
      <div class="tp-editor"><input aria-label="Nome da tag" placeholder="nome" maxlength="30" autocomplete="off">
      <small class="tp-count"></small><div role="alert"></div>
      <div class="tp-colors"><strong>cor de fundo</strong>
        ${labels.map((l,i)=>`<button aria-pressed="${palette[i]===color}" style="background:${palette[i]}">${l}</button>`).join('')}
      </div>
      <details><summary>como a tag é calculada</summary>O valor integral de cada movimentação aparece em todas as tags selecionadas. O saldo considera a movimentação uma única vez.</details>
      <div class="tp-foot"><button>${previous?'salvar':'criar'}</button><small>${previous?'As alterações valem para todos os lançamentos.':catalog.size+' de 100 tags em uso'}</small></div></div>`;
    find('.tp-close').onclick=goBack;
    const name=find('input'), error=find('[role=alert]');
    name.value=previous||query.trim().slice(0,30);
    name.oninput=()=>{find('.tp-count').textContent=name.value.length+'/30';error.textContent=''};
    name.oninput();

    panel.querySelectorAll('.tp-colors button').forEach((b,i)=>b.onclick=()=>{
      find('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      b.setAttribute('aria-pressed','true');
      color=palette[i];
    });
    find('.tp-foot button').onclick=()=>{
      const n=name.value.trim();
      if(!previous&&catalog.size>=100)error.textContent='Você atingiu o limite de 100 tags.';
      else if(!n||n.includes(','))error.textContent='Digite um nome sem vírgulas.';
      else if(n!==previous&&n.length>30)error.textContent='Use até 30 caracteres.';
      else if(n!==previous&&[...catalog.keys()].some(x=>x!==previous&&normalize(x)===normalize(n)))error.textContent='Já existe uma tag com esse nome.';
      else if(managing){
        if(original!==state){close();return}
        const updated=new Map(catalog);
        updated.delete(previous);
        updated.set(n,color);
        const tagColors=Array.from(updated,([name,color])=>({name,color}));
        const entries=previous&&previous!==n?state.entries.map(t=>{
          if(!entryTags(t).includes(previous))return t;
          const category=t.category.split(',').map(part=>part.trim()===previous?n:part.trim()).join(', ');
          return {...t,category};
        }):state.entries;
        const next={...state,entries,tagColors};
        if(!validBackup(next)){error.textContent='Não foi possível validar as alterações.';return}
        state=next;
        if(!save()){
          if(state===next)state=original;
          close();return;
        }
        if(previous&&sheetTag===previous)sheetTag=n;
        close();render();afterSave?.(n);return;
      }
      else{catalog.set(n,color);chosen.add(n);query='';list();return}
      name.focus();
    };
    name.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();find('.tp-foot button').click()}};
  }
  if(target===true)create();
  else if(typeof target==='string'&&catalog.has(target))create(target);
  else list();
  panel.showModal();
}

// Tag totals reflect each assignment once, without changing the account balance.
const desktopTags=tagPage;
tagPage=function(){
 if(!compact.matches)return desktopTags();
 const tags=new Set([...(state.tagColors||[]).map(c=>c.name),...state.entries.flatMap(entryTags)]);
 const totals=new Map();
 for(const t of monthEntries())for(const name of entryTags(t))totals.set(name,(totals.get(name)||0)+t.amount);
 return `<section class="tag-browser"><div class="tag-tools"><b>tags</b>
  <button data-manage-tags aria-label="Editar tags">${ei('pen')}</button>
  <button data-create-tag aria-label="Criar tag"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 11V5h13l5 7-5 7h-4M2 17h8m-4-4v8"/></svg></button></div>
  <label><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 15l6 6M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0"/></svg>
  <input id="tag-search" type="search" placeholder="filtrar tags" aria-label="Filtrar tags"></label>
  <div class="tags-list">${[...tags].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(n=>`<button data-tag="${esc(n)}"><span style="background:${tagColorFor(n)}"></span>${esc(n)}<small class="money">${money(totals.get(n)||0)}</small></button>`).join('')}</div>
  <button class="new-empty-tag" data-create-tag>criar tag</button></section>`;
};
document.addEventListener('click',e=>{
 const tag=e.target.closest('.tag-browser [data-tag]');
 if(tag){e.stopPropagation();window.showTagMovements(tag.dataset.tag);return}
 if(e.target.closest('[data-manage-tags]'))manageTags();
 if(e.target.closest('[data-create-tag]'))manageTags(true);
},true);
