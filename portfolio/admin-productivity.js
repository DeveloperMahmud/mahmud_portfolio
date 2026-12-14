(() => {
  window.AdminDraftRecovery.registerAdapter('project',{
    capture:()=>({gallery,projectBlocks,metrics:window.getProjectMetrics?.(),style:window.getCaseStudyStyle?.()}),
    restore:data=>{
      if(!data)return;
      gallery=Array.isArray(data.gallery)?data.gallery:[];
      projectBlocks=Array.isArray(data.projectBlocks)?data.projectBlocks:[];
      window.setProjectMetrics?.(data.metrics||[]);
      window.fillCaseStudyStyle?.(data.style);
      renderGallery();
      renderProjectBlocks();
    }
  });
  window.AdminDraftRecovery.registerAdapter('content',{restore:()=>setEditorPreview()});
  const dialog=document.createElement('dialog');
  dialog.id='cmsFinder';
  dialog.setAttribute('aria-label','Search workspace');
  dialog.innerHTML=`<form method="dialog"><input type="search" autofocus role="combobox" aria-label="Search workspace" placeholder="Search pages, projects and journal…" aria-autocomplete="list" aria-expanded="true" aria-controls="cmsMatches"><button aria-label="Close search">×</button></form>
    <div id="cmsMatches" role="listbox" aria-label="Results"></div><small role="status"></small>`;
  document.body.append(dialog);
  const input=dialog.querySelector('input'), list=dialog.querySelector('[role=listbox]');
  const active=()=>document.body.dataset.cmsRole && !$('#cms').classList.contains('hidden');
  let results=[],index=0;
  function highlight(next){
    if(!results.length)return;
    index=(next+results.length)%results.length;
    [...list.children].forEach((el,i)=>el.setAttribute('aria-selected',i===index));
    input.setAttribute('aria-activedescendant',list.children[index].id);
    list.children[index].scrollIntoView({block:'nearest'});
  }
  function choose(i){
    const item=results[i];
    if(!item || !active() || item.button.hidden || item.button.disabled)return;
    dialog.close();
    item.run();
  }
  function render(){
    const query=input.value.trim().toLowerCase();
    const tabs=$$('.admin-sidebar .tab[data-tab]').filter(b=>!b.hidden&&!b.disabled);
    const items=tabs.map(button=>({button,label:button.textContent.trim(),type:'Page',run:()=>button.click()}));
    for(const button of $$('.dash-actions [data-quick]')){
      if(!button.hidden&&!button.disabled)items.push({button,label:button.textContent.trim(),type:'Action',run:()=>button.click()});
    }
    if(query && ['ADMIN','EDITOR','WRITER'].includes(currentCmsRole)){
      for(const [tab,records,type,edit] of [['projects',projects,'Project',window.editProject],['content',contentItems,'Journal',window.editContent]]){
        const button=tabs.find(b=>b.dataset.tab===tab);
        if(!button)continue;
        for(const row of records||[])if(row.id&&row.title)items.push({button,label:row.title,type,run:()=>{if(window.AdminDraftRecovery.canNavigate())edit(row.id)}});
      }
    }
    results=items.filter(x=>(x.label+' '+x.type).toLowerCase().includes(query));
    list.replaceChildren();
    input.removeAttribute('aria-activedescendant');
    results.forEach(({label,type},i)=>{
      const el=document.createElement('div'),tag=document.createElement('small');
      el.id='cmsMatch'+i;
      el.setAttribute('role','option');
      el.textContent=label;
      tag.textContent=type;
      el.append(tag);
      el.onclick=()=>choose(i);
      list.append(el);
    });
    dialog.querySelector('[role=status]').textContent=results.length?results.length+' results · ↑ ↓ Navigate · Enter Open · Esc Close':'No matches. Try a different title.';
    highlight(0);
  }
  function open(){
    if(!active()||dialog.open||document.querySelector('dialog[open]'))return;
    if($('#adminMenuToggle')?.getAttribute('aria-expanded')==='true')$('#adminMenuToggle').click();
    input.value='';
    dialog.showModal();
    render();
    input.focus();
  }
  dialog.addEventListener('close',()=>{list.replaceChildren();results=[];input.value=''});
  input.oninput=render;
  input.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();choose(index)}
    if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();highlight(index+(e.key==='ArrowDown'?1:-1))}
  };
  document.addEventListener('keydown',e=>{
    if(!active()||e.defaultPrevented||e.isComposing||e.altKey)return;
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open()}
  });
  for(const target of ['.admin-brand','.dash-actions']){
    const button=document.createElement('button');
    button.type='button';
    button.className='admin-btn cms-find';
    button.textContent='Search workspace';
    button.setAttribute('aria-keyshortcuts','Control+k Meta+k');
    button.insertAdjacentHTML('beforeend','<kbd>Ctrl / ⌘ K</kbd>');
    button.onclick=open;
    if(target==='.admin-brand')$(target)?.after(button);
    else $(target)?.append(button);
  }
  for(const [kind,id] of [['project','selectAllProjects'],['content','selectAllContent']]){
    const all=$('#'+id),container=$('#'+kind+'List');
    const clear=document.createElement('button');
    clear.type='button';
    clear.className='admin-btn';
    all.closest('.bulkbar').append(clear);
    function sync(){
      const boxes=container.querySelectorAll('.'+kind+'-select');
      const count=[...boxes].filter(box=>box.checked).length;
      all.checked=count>0&&count===boxes.length;
      all.indeterminate=count>0&&!all.checked;
      clear.hidden=!count;
      clear.textContent='Clear selection ('+count+')';
    }
    clear.onclick=()=>{all.checked=false;all.dispatchEvent(new Event('change',{bubbles:true}))};
    all.addEventListener('change',sync);
    container.addEventListener('change',sync);
    new MutationObserver(sync).observe(container,{childList:true});
    sync();
  }
})();
