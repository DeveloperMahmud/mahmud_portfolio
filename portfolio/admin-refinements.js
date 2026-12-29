(() => {
  const byId=id=>document.getElementById(id);
  let identity={name:'MAHMUDUL',subtitle:'CREATIVE CMS'};
  window.applyCmsIdentity=value=>{
    identity=value||identity;
    const brand=document.querySelector('.admin-sidebar .admin-brand');
    if(!brand)return;
    const subtitle=document.createElement('small');
    subtitle.textContent=identity.subtitle;
    brand.replaceChildren(identity.name,subtitle);
    if(byId('workspaceName')){
      byId('workspaceName').value=identity.name;
      byId('workspaceSubtitle').value=identity.subtitle;
    }
  };

  function mountIdentity(){
    const root=byId('control-centerTab');
    if(!root||byId('workspaceIdentity')||currentCmsRole!=='ADMIN')return;
    const section=document.createElement('section');
    section.id='workspaceIdentity';
    section.className='panel';
    section.innerHTML='<h2>Workspace appearance</h2><p class="notice">These two lines appear in the sidebar for everyone on your CMS team.</p><form><label>Workspace name<input required maxlength="42" id="workspaceName"></label><label>Subtitle<input maxlength="64" id="workspaceSubtitle"></label><button class="admin-btn primary">Save sidebar</button></form><p role="status"></p><button type="button" class="admin-btn" data-open-type>Site fonts and theme →</button>';
    root.querySelector('.system-head').after(section);
    window.applyCmsIdentity(identity);
    section.querySelector('form').onsubmit=async event=>{
      event.preventDefault();
      const status=section.querySelector('[role=status]'),button=event.currentTarget.querySelector('button');
      const workspace={name:byId('workspaceName').value.trim(),subtitle:byId('workspaceSubtitle').value.trim()};
      button.disabled=true;
      try{
        const result=await api('/auth/admin-config',{method:'PATCH',body:JSON.stringify({workspace})});
        window.applyCmsIdentity(result.workspace);
        status.textContent='Sidebar saved.';
      }catch(error){status.textContent=error.message}
      finally{button.disabled=false}
    };
  }

  function mountTypography(){
    const heading=byId('themeHeadingFont'),body=byId('themeBodyFont'),swatch=byId('themeSwatch');
    if(!heading||!body||!swatch||byId('siteTypography'))return;
    const group=document.createElement('section');
    group.id='siteTypography';
    group.tabIndex=-1;
    group.innerHTML='<h3>Site typography</h3><p class="notice">Compare the heading and body fonts below. Save the global theme to apply your selection.</p><div class="font-pair"></div>';
    swatch.before(group);
    group.querySelector('.font-pair').append(heading.closest('label'),body.closest('label'));
    group.append(swatch);
    const sample=document.createElement('p');
    sample.textContent='A closer look at selected projects, design decisions and the work behind them. 0123456789';
    swatch.append(sample);
  }

  document.addEventListener('admin:tabchange',()=>{
    mountIdentity();
    mountTypography();
  });
  document.addEventListener('click',event=>{
    if(event.target.closest('[data-new-testimonial]'))byId('testimonialClient')?.focus();
    if(event.target.closest('[data-open-email]')){
      openAdminTab('operations');
      const tab=document.querySelector('[data-ops-pane="leads"]');
      tab?.click();tab?.focus();
    }
    if(event.target.closest('[data-open-type]')){
      openAdminTab('maintenance');switchMaintenancePanel('site');mountTypography();
      byId('siteTypography')?.focus();
      byId('siteTypography')?.scrollIntoView({block:'center'});
    }
  });

  window.prepareInquiryFilter=(list,items,previous)=>{
    if(!items.length)return;
    const bar=document.createElement('div'),label=document.createElement('label');
    const filter=document.createElement('select'),count=document.createElement('small');
    bar.className='inbox-filters';filter.id='inquiryFilter';label.textContent='Show inquiries';
    filter.add(new Option('All statuses',''));
    for(const status of new Set(items.map(item=>item.status).filter(Boolean)))filter.add(new Option(status,status));
    if([...filter.options].some(option=>option.value===previous))filter.value=previous;
    count.setAttribute('role','status');
    function apply(){
      let matches=0;
      list.querySelectorAll('.inbox-entry').forEach(row=>{
        row.hidden=Boolean(filter.value&&row.querySelector('.inquiry-status').value!==filter.value);
        if(!row.hidden)matches++;
      });
      count.textContent=matches+' of '+items.length;
    }
    filter.onchange=apply;label.append(filter);bar.append(label,count);list.prepend(bar);apply();
  };

  window.renderCmsActivity=entries=>{
    const root=byId('activityList');
    const input=document.createElement('input');
    input.type='search';input.placeholder='Filter activity by action, item or date';
    input.setAttribute('aria-label','Filter activity');
    const summary=document.createElement('small'),list=document.createElement('ol');
    summary.setAttribute('role','status');
    list.tabIndex=0;
    list.setAttribute('aria-label','Recent events');
    const rows=entries.map(entry=>{
      const row=document.createElement('li'),copy=document.createElement('div');
      const title=document.createElement('strong'),detail=document.createElement('small'),time=document.createElement('time');
      title.textContent=String(entry.action||'Update').replaceAll('_',' ');
      detail.textContent=[entry.entity,entry.label].filter(Boolean).join(' · ');
      const date=new Date(entry.createdAt);
      if(Number.isFinite(date.getTime())){
        time.dateTime=date.toISOString();
        time.textContent=date.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
      }
      copy.append(title,detail);row.append(copy,time);return row;
    });
    function filter(){
      const query=input.value.trim().toLowerCase();
      const matches=rows.filter(row=>row.textContent.toLowerCase().includes(query));
      list.replaceChildren(...matches);
      list.scrollTop=0;
      summary.textContent=entries.length?matches.length+' of '+entries.length+' recent events':'No activity yet.';
    }
    input.oninput=filter;root.replaceChildren(input,summary,list);filter();
  };
})();
