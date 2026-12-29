(() => {
  'use strict';
  const root = document.querySelector('#dashboardTab');
  if (!root) return;
  const get = id => document.getElementById(id);
  // Decorative line icons leave button names and permission checks intact.
  const paths = {
    dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    projects:'M2 19V5h7l2 3h9v3 M2 19l3-8h17l-3 8z',
    published:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M7 12l3 3 7-7',
    drafts:'M5 2h9l5 5v15H5z M14 2v6h5',
    content:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
    leads:'M2 4h20v16H2z M2 6l10 8 10-8',
    analytics:'M4 20v-8m8 8V4m8 16V9',
    visitors:'M2 19l7-9 5 5 8-11m-7 0h7v7',
    homepage:'M2 4h20v14H2z M12 18v4m-4 0h8',
    skills:'M12 2l10 6-10 6L2 8z M2 12l10 6 10-6M2 16l10 6 10-6',
    preview:'M1 12Q12-5 23 12 12 29 1 12z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    add:'M12 2v20M2 12h20',
    whatsapp:'M12 2L1 21h22z M12 9v5m0 3v.5',
    database:'M3 6a9 4 0 1 0 18 0 9 4 0 1 0-18 0v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0',
    storage:'M2 14l3-10h14l3 10v6H2z M2 14h20M6 17h1m3 0h1',
    sync:'M21 4v6h-6M3 20v-6h6M4 9a9 9 0 0 1 17 1M3 14a9 9 0 0 0 17 1',
    account:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2c0-7 16-7 16 0v2',
    logout:'M10 3H3v18h7M9 12h13m-5-5 5 5-5 5',
    media:'M2 4h20v16H2z M2 17l6-6 4 4 4-5 6 7M15 8h.1',
    imports:'M12 16V2m-5 5 5-5 5 5M3 15v6h18v-6',
    navigation:'M9 2h6v6H9z M12 8v4M5 16v-4h14v4M2 16h6v6H2z M16 16h6v6h-6z',
    settings:'M3 6h5m4 0h9M3 18h10m4 0h4M8 3h4v6H8z M13 15h4v6h-4z',
    seo:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 7 7'
  };
  const icon = name => '<svg class="cms-line-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="' + paths[name] + '"/></svg>';
  const aliases = {activity:'visitors','production-navigation':'navigation','homepage-studio':'skills','preview-site':'preview',
    'new-project':'add','new-content':'drafts',brands:'skills',operations:'sync',motion:'visitors','creative-tools':'media'};
  function decorateNavigation() {
    document.querySelectorAll('.admin-sidebar .side-btn').forEach(button => {
      if (button.querySelector('.cms-line-icon')) return;
      const key = button.dataset.tab || button.dataset.quick || button.id;
      button.insertAdjacentHTML('afterbegin', icon(aliases[key] || (paths[key] ? key : 'settings')));
    });
  }
  const sidebar = document.querySelector('.admin-sidebar');
  if (sidebar) {
    decorateNavigation();
    // Optional CMS modules add or relabel links after the first dashboard render.
    new MutationObserver(decorateNavigation).observe(sidebar, {childList:true, subtree:true});
  }
  root.querySelectorAll('.dash-actions [data-quick]').forEach(button => {
    button.insertAdjacentHTML('afterbegin', icon(aliases[button.dataset.quick]));
  });
  get('dashboardRefresh').firstElementChild.outerHTML = icon('sync');
  for (const [id,name] of Object.entries({dashProjects:'projects',dashPublished:'published',dashDrafts:'drafts',dashContent:'content',dashInquiries:'leads',dashVisitors:'visitors'})) {
    get(id).previousElementSibling.insertAdjacentHTML('afterbegin', icon(name));
  }
  const format = new Intl.NumberFormat();
  const shortDate = new Intl.DateTimeFormat(undefined, {dateStyle:'medium'});
  const dateTime = new Intl.DateTimeFormat(undefined, {dateStyle:'medium', timeStyle:'short'});
  const note = message => '<p class="notice">' + esc(message) + '</p>';
  const time = value => value ? dateTime.format(new Date(value)) : '—';
  const item = (title, description, action, label, symbol = aliases[action] || action) =>
    '<div class="dashboard-row">' + (symbol ? icon(symbol) : '') + '<div><strong>' + esc(title) + '</strong><small>' + esc(description) +
    '</small></div>' + (action ? '<button type="button" class="admin-btn" data-dashboard-action="' + action + '">' + label + ' →</button>' : '') + '</div>';
  const metric = (id, value) => { get(id).textContent = value == null ? '—' : format.format(value); };
  const day = 86400000;
  const rangeDays = () => Number(get('trafficRange').value);
  const relative = new Intl.RelativeTimeFormat('en',{numeric:'auto'});
  function ago(value) {
    const seconds = (Date.parse(value)-Date.now())/1000;
    if (!Number.isFinite(seconds)) return 'Unknown time';
    if (Math.abs(seconds)<60) return 'just now';
    const [unit,scale] = Math.abs(seconds)<3600 ? ['minute',60] : Math.abs(seconds)<86400 ? ['hour',3600] : ['day',86400];
    return relative.format(Math.trunc(seconds/scale),unit);
  }
  const stamp = value => '<time datetime="'+esc(value)+'" title="'+esc(time(value))+'">'+ago(value)+'</time>';
  const calendar=new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric'});
  function updateTimes(){
    get('dashboardDate').textContent=calendar.format(new Date());
    document.querySelectorAll('#dashboardTab time[datetime],#activityFeed time[datetime]').forEach(el=>{el.textContent=ago(el.dateTime)});
  }
  updateTimes();
  setInterval(updateTimes,30000);

  function comparison(current,previous,days) {
    if (!Number.isFinite(current)||!Number.isFinite(previous)) return 'Comparison unavailable';
    const change = previous ? ((current-previous)*100/previous) : null;
    const label = change===null ? (current?'New':'No change') : (change>0?'+':'')+format.format(Math.round(change*10)/10)+'%';
    return label+' vs prior '+days+'d ('+format.format(previous)+')';
  }
  function bytes(value){
    if(!Number.isFinite(value))return 'Unknown';
    const units=['B','KB','MB','GB','TB'];let size=Math.max(0,value),unit=0;
    while(size>=1024&&unit<units.length-1){size/=1024;unit++}
    return new Intl.NumberFormat(undefined,{maximumFractionDigits:size<10&&unit?1:0}).format(size)+' '+units[unit];
  }
  function duration(seconds){
    if(!Number.isFinite(seconds))return 'Unknown process age';
    if(seconds<60)return format.format(seconds)+' sec process age';
    if(seconds<3600)return format.format(Math.floor(seconds/60))+' min process age';
    return format.format(Math.floor(seconds/3600))+' hr process age';
  }

  function renderCapacity(state){
    let target=get('dashboardCapacity');
    if(!state?.capacity){target?.remove();return}
    if(!target){
      target=document.createElement('section');target.id='dashboardCapacity';target.className='dashboard-capacity';
      get('diagnosticNotes').before(target);
    }
    const {media,galleries,delivery,runtime,publicApi:api}=state.capacity;
    const sampled=api?.count>0;
    const provider=media.providers?.length?media.providers.map(item=>item.name+' · '+format.format(item.records)).join(', '):'No stored assets';
    const quota=media.quotaBytes?bytes(media.bytes)+' / '+bytes(media.quotaBytes)+' · '+format.format(media.quotaPercent)+'%':bytes(media.bytes)+' · quota not configured';
    const card=(label,value,detail,action,iconName)=>'<'+(action?'button':'article')+(action?' type="button" data-dashboard-action="'+action+'"':'')+' class="capacity-card">'+icon(iconName)+'<span><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong><em>'+esc(detail)+'</em></span></'+(action?'button':'article')+'>';
    target.innerHTML='<div class="capacity-heading"><div><small>Measured now</small><h3>Capacity snapshot</h3></div><p>Storage includes retained media records. Memory and query time reflect this refresh.</p></div><div class="capacity-grid">'+
      card('Media library',format.format(media.records)+' assets',format.format(media.images)+' image files','media','media')+
      card('Gallery images',format.format(galleries.imageReferences)+' gallery entries',format.format(galleries.uniqueReferences)+' unique · '+format.format(galleries.projects)+' project · '+format.format(galleries.content)+' content galleries',null,'projects')+
      card('Recorded storage',quota,provider,'media','storage')+
      card('Asset delivery',delivery.mode,delivery.note,'operations','sync')+
      card('Runtime memory',bytes(runtime.rssBytes)+' RSS',bytes(runtime.heapUsedBytes)+' heap · '+duration(runtime.uptimeSeconds)+' · '+runtime.label,null,'database')+
      card('Dashboard database read',format.format(runtime.dashboardQueryMs)+' ms','Query elapsed time for this dashboard refresh',null,'analytics')+
      card('Public API · median',sampled?format.format(api.p50Ms)+' ms':'No sample',sampled?'Half of responses finished within this time':'Waiting for public API traffic',null,'analytics')+
      card('Public API · P95',sampled?format.format(api.p95Ms)+' ms':'No sample',sampled?'95% of responses finished within this time':'No timing available',null,'sync')+
      card('Server errors · 5xx',sampled?format.format(api.serverErrors)+' of '+format.format(api.count):'No sample','Review incidents in Operations','operations','database')+
      '</div><p class="capacity-note">'+(api?'Last '+format.format(api.windowMinutes)+' minutes · up to '+format.format(api.limit)+' completed public API responses on this process. Resets on restart. ':'')+esc(runtime.note)+'</p>';
    if(galleries.entries?.length){
      const details=document.createElement('details');
      details.className='gallery-breakdown';
      details.innerHTML='<summary>Images by gallery ('+format.format(galleries.entries.length)+')</summary><ul>'+
        galleries.entries.map(row=>'<li><span>'+esc(row.kind)+' · '+esc(row.title)+'</span><strong>'+format.format(row.count)+'</strong></li>').join('')+'</ul>';
      target.append(details);
    }
    if(media.quotaPercent!=null){
      const bar=document.createElement('progress');bar.max=100;bar.value=Math.min(100,media.quotaPercent);bar.setAttribute('aria-label','Recorded media quota used');
      target.querySelector('.capacity-grid').insertAdjacentElement('afterend',bar);
    }
  }
  function detail(id,label,count,total){
    const card=get(id).parentElement;
    let line=card.querySelector('.metric-detail');
    if(!line){line=document.createElement('div');line.className='metric-detail';card.append(line)}
    line.textContent=label;
    if(total>0){
      const bar=document.createElement('progress');
      bar.max=total;bar.value=count;bar.setAttribute('aria-label',id==='dashPublished'?'Published share of projects':label);
      line.append(bar);
    }
  }

  // Preferences affect presentation only. Role visibility remains authoritative.
  function configurePanels(role){
    const choices=get('widgetChoices');
    const key='cms.panels.'+(document.body.dataset.panelOwner||'local')+'.'+role;
    if(choices.dataset.key===key)return;
    choices.dataset.key=key;
    let disabled=[];
    try {const saved=JSON.parse(localStorage.getItem(key));if(Array.isArray(saved))disabled=saved}catch{}
    choices.replaceChildren();
    root.querySelectorAll('.dashboard-card').forEach(panel=>{
      panel.classList.remove('widget-off');
      if(panel.hidden)return;
      const name=panel.querySelector('h2,summary').textContent;
      const label=document.createElement('label'),box=document.createElement('input');
      if(panel.id==='systemPanel')box.id='showSystemPanel';
      box.type='checkbox';box.checked=!disabled.includes(name);
      panel.classList.toggle('widget-off',!box.checked);
      box.onchange=()=>{
        panel.classList.toggle('widget-off',!box.checked);
        disabled=disabled.filter(x=>x!==name);
        if(!box.checked)disabled.push(name);
        try{localStorage.setItem(key,JSON.stringify(disabled))}catch{}
      };
      label.append(box,name);choices.append(label);
    });
  }
  document.addEventListener('click',event=>{
    const settings=root.querySelector('.widget-settings');
    if(!settings.contains(event.target))settings.open=false;
  });
  document.addEventListener('keydown',event=>{
    const settings=root.querySelector('.widget-settings');
    if(event.key==='Escape'&&settings.open){settings.open=false;settings.querySelector('summary').focus()}
  });

  get('dashboardHealth').addEventListener('click',()=>{
    const panel=get('systemPanel'),toggle=get('showSystemPanel');
    if(panel.hidden)return;
    if(toggle&&!toggle.checked)toggle.click();
    panel.focus({preventScroll:true});
    panel.scrollIntoView({block:'center'});
  });

  let events=[];
  const eventRow=entry=>'<div class="dashboard-row">'+icon('visitors')+'<div><strong>'+esc(entry.label||entry.action)+'</strong><small>'+esc(entry.action||'')+'</small></div>'+stamp(entry.createdAt)+'</div>';

  const activityGroups=[
    ['Security','account',/LOGIN|PASSWORD|SESSION|MFA|TWO_FACTOR|ACCOUNT|USER/],
    ['Messages','leads',/EMAIL|INQUIRY|LEAD|CONTACT/],
    ['SEO','seo',/SEO|INDEXNOW|REDIRECT|SITEMAP/],
    ['Projects','projects',/PROJECT/],
    ['Content','content',/CONTENT|JOURNAL|PAGE|MEDIA|BRAND|POST|SKILL/],
    ['System','settings',/.*/]
  ];
  const category=get('eventCategory');
  const eventSearch=get('activitySearch');
  for(const [name] of activityGroups)category.add(new Option(name,name));
  const describe=value=>String(value||'').replaceAll('_',' ').toLowerCase().replace(/^./,c=>c.toUpperCase()).replace(/\bseo\b/gi,'SEO');
  function filterActivity(){
    const query=eventSearch.value.trim().toLowerCase();
    const today=new Date(),yesterday=new Date();
    yesterday.setDate(today.getDate()-1);
    const groups=new Map();
    let count=0;
    for(const entry of events){
      const [name,glyph]=activityGroups.find(([, ,pattern])=>pattern.test([entry.action,entry.entity].join(' ').toUpperCase()));
      const title=entry.label||describe(entry.action)||'Activity recorded';
      if(category.value&&category.value!==name)continue;
      if(![name,title,entry.action,describe(entry.action),entry.entity].join(' ').toLowerCase().includes(query))continue;
      const date=new Date(entry.createdAt);
      const valid=Number.isFinite(date.getTime());
      const day=!valid?'Date unavailable':date.toDateString()===today.toDateString()?'Today':date.toDateString()===yesterday.toDateString()?'Yesterday':date.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
      if(!groups.has(day))groups.set(day,[]);
      const detail=[entry.action,entry.result,valid?time(entry.createdAt):''].filter(Boolean).join(' · ');
      groups.get(day).push('<details><summary>'+icon(glyph)+'<span><strong>'+esc(title)+'</strong><small>'+name+'</small></span>'+(valid?stamp(entry.createdAt):'<span></span>')+'</summary><p>'+esc(detail)+'</p></details>');
      count++;
    }
    get('eventClear').hidden=!(query||category.value);
    get('eventCount').textContent=count+' of '+events.length+' recent events';
    get('activityFeed').innerHTML=Array.from(groups,([day,items])=>'<section><h2>'+esc(day)+' <span>'+items.length+'</span></h2>'+items.join('')+'</section>').join('')||note(events.length?'No matching events.':'No activity recorded.');
  }
  get('eventClear').onclick=()=>{category.value='';eventSearch.value='';filterActivity();eventSearch.focus()};
  category.onchange=filterActivity;
  async function loadActivity(){
    if(!['ADMIN','MODERATOR'].includes(currentCmsRole))return;
    const reload=get('activityReload');
    reload.disabled=category.disabled=eventSearch.disabled=get('eventClear').disabled=true;
    get('eventCount').textContent='Loading activity…';
    try{events=(await api('/admin/maintenance/activity')).activity;filterActivity()}
    catch{get('eventCount').textContent=events.length?'Refresh failed. Showing previous results.':'Activity unavailable. Try refreshing.'}
    finally{reload.disabled=category.disabled=eventSearch.disabled=get('eventClear').disabled=false}
  }
  document.addEventListener('admin:tabchange',e=>{if(e.detail.name==='activity')loadActivity()});
  get('activitySearch').oninput=filterActivity;
  get('activityReload').onclick=loadActivity;
  get('trafficRange').onchange=()=>window.refreshCmsDashboard();

  function readiness(group){
    const checks=group.checks||[];
    const passed=checks.filter(c=>c.pass===true).length;
    const unknown=checks.filter(c=>c.pass==null).length;
    const percent=checks.length?Math.round(100*passed/checks.length):0;
    const status=unknown?unknown+' unverified':passed===checks.length&&checks.length?'Ready':(checks.length-passed)+' to review';
    const action=group.action;
    const symbol=aliases[action]||action;
    return '<div class="dashboard-row">'+icon(group.label==='Homepage'?'homepage':paths[symbol]?symbol:'settings')+
      '<div><strong>'+esc(group.label)+'</strong><details><summary><span class="readiness-status" data-ready="'+(percent===100)+'">'+status+'</span> · '+passed+'/'+checks.length+' passed</summary>'+
      checks.map(c=>'<small>'+(c.pass==null?'Unknown':c.pass?'Passed':'Review')+' · '+esc(c.label)+'</small>').join('')+
      '</details><progress aria-label="'+esc(group.label)+' checks passed" max="100" value="'+percent+'"></progress> '+percent+'%</div>'+
      '<button class="admin-btn" data-dashboard-action="'+esc(action)+'">Manage →</button></div>';
  }
  let revision = 0;

  function projectCover(value) {
    if (!value) return '';
    try {
      const url = new URL(value, location.origin);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
      return '';
    }
  }

  function renderProjectsAndAttention(summary, isAdmin) {
    const drafts = projects.filter(project => project.status === 'DRAFT').length;
    metric('dashProjects', projects.length);
    const published=projects.filter(p=>p.status==='PUBLISHED').length;
    const cutoff=Math.floor(Date.now()/day)*day-29*day;
    const recent=entry=>Date.parse(entry.publishedAt)>=cutoff && Date.parse(entry.publishedAt)<=Date.now();
    const journal=contentItems.filter(c=>['BLOG','ARTICLE','NOTE'].includes(c.type)&&c.status==='PUBLISHED');
    metric('dashPublished',published);
    metric('dashDrafts',drafts);
    metric('dashContent',summary?.admin?.metrics?.journal?.published30d ?? journal.filter(recent).length);
    detail('dashProjects',format.format(published)+' published · '+format.format(drafts)+(drafts===1?' draft':' drafts'));
    const tracked=summary?.admin?.metrics?.projects?.trackedPublications30d;
    detail('dashPublished',tracked==null?'Share of all projects':format.format(tracked)+' in 30d · tracked only',published,projects.length);
    get('dashPublished').parentElement.title='Current published projects. The bar shows their share of all projects. The 30-day count includes distinct projects with recorded publication events only.';
    detail('dashDrafts','Share of all projects',drafts,projects.length);
    detail('dashContent',format.format(summary?.admin?.metrics?.journal?.publishedCurrent ?? journal.length)+' published in total');
    const ops = isAdmin || currentCmsRole === 'MODERATOR';
    const canEdit = ['ADMIN','EDITOR','WRITER'].includes(currentCmsRole);
    const latest = [...projects].sort((a,b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt)).slice(0,3);
    get('dashboardProjects').innerHTML = latest.map(project => {
      const cover = projectCover(project.coverImage)||'/assets/media-placeholder.svg';
      const edit = canEdit && (currentCmsRole !== 'WRITER' || project.status === 'DRAFT');
      return '<div class="dashboard-row dashboard-project-row">' +
        '<div class="dashboard-thumb">' + (cover ? '<img alt="" loading="lazy" src="' + esc(cover) + '">' : icon('projects')) + '</div>' +
        '<div><strong>' + esc(project.title) + '</strong><small class="project-state '+(project.status==='PUBLISHED'?'live':'')+'">' + esc(project.status) + '</small></div>' +
        (edit ? '<button type="button" class="admin-btn" data-dashboard-project="' + esc(project.id) + '">Edit</button>' : '') + '</div>';
    }).join('') || note('No projects yet.');
    get('dashboardProjects').querySelectorAll('img').forEach(image=>{
      const fallback=()=>{if(image.getAttribute('src')!=='/assets/media-placeholder.svg')image.src='/assets/media-placeholder.svg'};
      image.addEventListener('error',fallback,{once:true});
      if(image.complete&&!image.naturalWidth)fallback();
    });
    root.querySelector('[data-dashboard-action="projects"]').hidden = currentCmsRole === 'MODERATOR';
    const rows = [];
    if (summary?.newInquiries) rows.push(item(format.format(summary.newInquiries) + (summary.newInquiries === 1 ? ' new inquiry' : ' new inquiries'), 'Unread in Leads', 'leads', 'View inquiries'));
    if (drafts && currentCmsRole !== 'MODERATOR') rows.push(item(format.format(drafts) + (drafts === 1 ? ' draft project' : ' draft projects'), 'Open the draft list to review', 'drafts', 'Review drafts'));
    if (isAdmin && summary?.admin?.whatsapp === false) rows.push(item('WhatsApp contact is inactive', 'Enable the contact button and add a valid number', 'whatsapp', 'Configure'));
    for(const group of summary?.admin?.checks||[]){
      const failed=group.checks.filter(c=>c.pass===false);
      if(failed.length)rows.push(item(group.label+' · '+failed.length+' to review',failed.map(c=>c.label).join(' · '),group.action,'Review',paths[group.action]?group.action:'settings'));
    }
    const diagnostics=summary?.admin?.diagnostics;
    if(diagnostics){
      const {backup,email,media,incidents}=diagnostics;
      if(diagnostics.storage?.mode==='local')rows.push(item('Local media storage','Check that uploads persist across deployments.','operations','Operations','storage'));
      if(!backup.recent)rows.push(item('Backup needs review',backup.expired?'The latest export expired.':'No current export within 30 days.','operations','Check backups','sync'));
      if(!email.configured||email.failedDeliveries)rows.push(item('Review email delivery',email.configured?email.failedDeliveries+' failed delivery records':'Email is not configured','operations','Operations','leads'));
      if(media.failedUploads)rows.push(item('Upload errors',media.failedUploads+' logged in the last 30 days','media','Media','media'));
      if(media.incompleteRecords)rows.push(item('Incomplete media',media.incompleteRecords+' incomplete records','media','Media','media'));
      if(incidents.unresolved)rows.push(item('Open incidents',incidents.unresolved+' unresolved errors','operations','Operations','whatsapp'));
    }
    const fallback = ops && !summary ? 'Inquiry and settings checks unavailable.' : 'No outstanding items in the available checks.';
    get('dashboardAttention').innerHTML = rows.length ? rows.slice(0,3).join('') + (rows.length>3?'<details><summary>'+ (rows.length-3)+' more to review</summary>'+rows.slice(3).join('')+'</details>':'') : note(fallback);
  }

  function renderOperations(summary,traffic) {
    const state=summary?.admin, diagnostics=state?.diagnostics;
    metric('dashInquiries',summary?.inquiries);
    detail('dashInquiries',comparison(summary?.inquiries,summary?.previousInquiries,30));
    const unread=get('leadNavCount');
    if(unread)unread.textContent=summary?format.format(summary.newInquiries):'—';
    const health=get('dashboardHealth');
    const warning=diagnostics && (diagnostics.storage?.mode==='local' || !state.email || !state.whatsapp || diagnostics.email.lastTest?.label?.includes('rejected') || !diagnostics.backup.recent || diagnostics.email.failedDeliveries ||
      diagnostics.media.failedUploads || diagnostics.media.incompleteRecords || diagnostics.incidents.unresolved || !traffic?.enabled || traffic.partial);
    health.classList.remove('online');
    health.dataset.check=warning?'warning':'info';
    health.textContent=!summary?.database?'Status unavailable':!state?'Database online':
      warning?'System needs attention':'Database online · services unverified';
    get('dashboardLeads').innerHTML=summary ? (
      summary.leads.map(lead=>'<div class="dashboard-row">'+icon('leads')+'<div><strong class="'+(lead.status==='NEW'?'new-lead':'')+'">'+
        (lead.status==='NEW'?'New inquiry':'Inquiry · '+esc(lead.status))+'</strong></div>'+stamp(lead.createdAt)+'</div>').join('')||note('No inquiries yet.')
    ):note('Inquiries unavailable.');
    const cards=summary?[['Database',summary.database ? 'Online' : 'Unavailable','database',!!summary.database]]:[];
    if(state){
      const backup=diagnostics?.backup;
      const backupDate=state.backup?.completedAt?shortDate.format(new Date(state.backup.completedAt)):'No export';
      cards.push(['Storage',state.storage||'Unknown','storage',diagnostics?.storage?.mode==='local'?false:null],
        ['Email',state.email?'Configured':'Not configured','leads',state.email?null:false],
        ['Backup',backup?.expired?'Expired':backupDate,'sync',backup?.recent??null],
        ['Analytics',traffic?.enabled?(traffic.partial?'Partial report':'Enabled'):traffic?'Disabled':'Unavailable','analytics',traffic?.enabled&&!traffic.partial],
        ['WhatsApp',state.whatsapp?'Configured':'Inactive','leads',state.whatsapp?null:false]);
    }
    const destinations={
      Database:['operations','health','Open database diagnostics'],
      Storage:['operations','media','Open media maintenance'],
      Email:['operations','leads','Open email delivery and tests'],
      Backup:['operations','backup','Open backup and recovery'],
      Analytics:['analytics','','Open analytics report'],
      WhatsApp:['whatsapp','','Open WhatsApp settings']
    };
    get('dashboardStatus').innerHTML=cards.map(([label,value,name,ok])=>{
      const [action,pane,title]=destinations[label];
      const status=icon(name)+'<small>'+esc(label)+'</small><strong>'+esc(value)+'</strong>';
      const content=currentCmsRole==='ADMIN'
        ? '<button type="button" class="service-link" data-dashboard-action="'+action+'" data-service-pane="'+pane+'" title="'+title+'">'+status+'</button>'
        : status;
      return '<div data-check="'+(ok==null?'info':ok?'ok':'warning')+'">'+content+'</div>';
    }).join('')||note('System checks unavailable.');
    const info=get('diagnosticNotes');
    info.innerHTML=diagnostics?'<details><summary>Service checks and backup details</summary>'+
      note('Storage and email configuration do not confirm current availability.')+
      note(diagnostics.email.lastTest?'Last email test · '+time(diagnostics.email.lastTest.createdAt)+' · '+diagnostics.email.lastTest.label:'No email test recorded.')+
      note('Upload errors logged in 30 days: '+(diagnostics.media.failedUploads??'Unknown')+'. Only server upload and media save errors recorded since tracking began are included.')+
      note('Failed deliveries: '+diagnostics.email.failedDeliveries+' · Incomplete media: '+diagnostics.media.incompleteRecords+' · Open incidents: '+diagnostics.incidents.unresolved)+
      note('Backup reminder after 30 days. Expiry: '+(state.backup?.expiresAt?time(state.backup.expiresAt):'Not recorded')+
        '. Checksum recorded: '+(diagnostics.backup.checksumRecorded?'Yes':'No')+'. Restore not tested.')+
      '<button class="admin-btn" data-dashboard-action="operations">Open operations →</button></details>':'';
    get('dashboardReadiness').innerHTML=state?.checks?.map(readiness).join('')||note('Publish readiness unavailable.');
    renderCapacity(state);
  }

  function renderTraffic(data) {
    const target=get('dashboardPerformance');
    const count=rangeDays();
    const badge=get('dashVisitors').nextElementSibling;
    badge.textContent=count+'d';
    badge.title='Last '+count+' UTC days';
    metric('dashVisitors',data?.enabled?data.overview?.visitors:null);
    detail('dashVisitors',data?.partial?'Partial report':comparison(data?.overview?.visitors,data?.comparisons?.visitors?.previous,count));
    if(!data?.enabled||!data.range){
      target.innerHTML=note(data?'Analytics collection is disabled.':'Analytics unavailable.');
      return;
    }
    const values=new Map(data.timeseries.map(row=>[row.date,row.pageViews]));
    const start=Date.parse(data.range.from.slice(0,10));
    const days=Array.from({length:count},(_,i)=>{
      const date=new Date(start+i*day).toISOString().slice(0,10);
      return {date,views:values.get(date)||0};
    });
    const peak=Math.max(1,...days.map(d=>d.views));
    const step=10**Math.floor(Math.log10(peak));
    const max=Math.ceil(peak/step)*step;
    const ticks=max<4?[max,0]:[max,max*.75,max*.5,max*.25,0];
    const top=(data.projects||[]).filter(p=>p.views>0).slice(0,3);
    const totals=data.conversions?.totals;
    const conversion=totals?.sessions?
      '<p class="dashboard-traffic-label">'+format.format(totals.sessions)+' tracked sessions · '+format.format(totals.starts)+' with form starts · '+format.format(totals.converted)+' with submissions'+
      (data.partial?' · Partial sample':' · '+new Intl.NumberFormat(undefined,{style:'percent',maximumFractionDigits:2}).format(totals.converted/totals.sessions)+' submitted')+'</p>':
      note('No tracked session data for this period.');
    target.innerHTML='<p class="dashboard-traffic-label">'+days[0].date+' – '+days.at(-1).date+' UTC<br>'+
      format.format(data.overview.pageViews)+' page views · '+(data.partial?'Partial report':comparison(data.overview.pageViews,data.comparisons?.pageViews?.previous,count))+'</p>'+
      conversion+'<div class="chart-layout" aria-hidden="true"><div class="chart-axis">'+ticks.map(n=>'<span>'+format.format(n)+'</span>').join('')+
      '</div><div class="dashboard-chart" style="--days:'+count+'">'+days.map(d=>'<span title="'+d.date+' · '+format.format(d.views)+' views" style="--bar:'+(100*d.views/max)+'%"></span>').join('')+
      '</div></div><details><summary>Daily counts (UTC)</summary><ul class="dashboard-days">'+days.map(d=>'<li>'+d.date+'<strong>'+format.format(d.views)+'</strong></li>').join('')+'</ul></details>'+
      '<details><summary>Top projects</summary>'+(top.map(p=>item(p.title,format.format(p.views)+' project views')).join('')||note('No project views recorded.'))+'</details>';
  }

  window.refreshCmsDashboard = async function (refreshCollections = false) {
    const run = ++revision;
    const role = currentCmsRole;
    const admin = role === 'ADMIN';
    const ops = admin || role === 'MODERATOR';
    root.querySelectorAll('[data-dashboard-admin]').forEach(node => { node.hidden = !admin; });
    root.querySelectorAll('[data-dashboard-ops]').forEach(node => { node.hidden = !ops; });
    configurePanels(role);
    get('dashboardHealth').disabled=!ops;
    get('dashboardHealth').title=ops?'Show system health':'';
    get('dashboardRefresh').title='Refresh dashboard';
    const button = get('dashboardRefresh');
    button.disabled = true;
    get('dashboardSyncLabel').textContent = 'Refreshing…';
    get('dashboardHealth').classList.remove('online');
    get('dashboardHealth').textContent = ops ? 'Checking system…' : 'Role-scoped workspace';
    const today = new Date();
    const start = new Date(today.getTime() - (rangeDays()-1) * day);
    const analyticsRange = '?from=' + start.toISOString().slice(0,10) + '&to=' + today.toISOString().slice(0,10);
    try {
      const results = await Promise.allSettled([
        refreshCollections ? refreshAdminCollection('projects') : null,
        refreshCollections ? refreshAdminCollection('content') : null,
        ops ? api('/admin/maintenance/dashboard') : null,
        ops ? api('/admin/maintenance/activity?limit=6') : null,
        admin ? api('/admin/analytics/report' + analyticsRange) : null
      ]);
      if (run !== revision || role !== currentCmsRole) return;
      const [, , summary, activity, traffic] = results.map(result => result.status === 'fulfilled' ? result.value : null);
      renderProjectsAndAttention(summary, admin);
      if (ops) renderOperations(summary,traffic);
      if (admin) renderTraffic(traffic);
      get('dashboardActivity').innerHTML = activity ? (
        activity.activity.slice(0,6).map(eventRow).join('') || note('No activity recorded.')
      ) : note('Activity unavailable.');

      const partial = results.some(result => result.status === 'rejected');
      get('dashboardSyncLabel').innerHTML = partial ? 'Retry incomplete refresh' : 'Updated ' + stamp(new Date().toISOString());
    } catch(error) {
      get('dashboardSyncLabel').textContent='Retry incomplete refresh';
      console.error('Dashboard refresh failed',error);
    } finally {
      if(run===revision)button.disabled=false;
    }
  };

  get('dashboardRefresh').addEventListener('click', () => window.refreshCmsDashboard(true));
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.dashboardProject) {
      editProject(button.dataset.dashboardProject);
      return;
    }
    const action = button.dataset.dashboardAction;
    if(button.matches('.service-link') || action==='whatsapp'){
      if(currentCmsRole!=='ADMIN')return;
      const pane=button.dataset.servicePane;
      openAdminTab(action==='whatsapp'?'maintenance':action);
      if(pane)document.querySelector('[data-ops-pane="'+pane+'"]')?.click();
      if(action==='whatsapp'){
        switchMaintenancePanel('site');
        ensureExperienceControls();
      }
      const target=pane?document.querySelector('[data-ops-panel="'+pane+'"] h2'):
        action==='whatsapp'?get('settingWhatsappEnabled'):document.querySelector('#analyticsTab h2');
      if(target){
        for(let parent=target.closest('details');parent;parent=parent.parentElement?.closest('details'))parent.open=true;
        if(target.matches('h2'))target.tabIndex=-1;
        target.focus({preventScroll:true});
        target.scrollIntoView({block:action==='whatsapp'?'center':'start'});
      }
      return;
    }
    if (action === 'homepage-studio') {
      location.href = '/homepage-studio.html';
    } else if (action === 'skills') {
      openAdminTab('maintenance');
      switchMaintenancePanel('skills');
    } else if (action === 'projects' || action === 'drafts') {
      openAdminTab('projects');
      const search = get('projectSearch');
      search.value = '';
      get('projectStatusFilter').value = action === 'drafts' ? 'DRAFT' : '';
      renderProjects();
      get('projectStatusFilter').focus();
    } else if (['analytics','leads','production-navigation','activity','seo','operations','media'].includes(action)) {
      openAdminTab(action);
    }
  });
})();
