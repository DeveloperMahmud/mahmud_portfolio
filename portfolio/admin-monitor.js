(()=>{
  const tab=document.querySelector('#analyticsTab'),cms=document.querySelector('#cms');
  if(!tab||!cms||document.querySelector('#siteMonitor'))return;
  const root=document.createElement('section');
  root.id='siteMonitor';
  root.innerHTML=`
    <header><div><small>Site monitor</small><h2>Activity & performance</h2></div>
      <div class="sm-actions"><button type="button" data-refresh>Refresh</button><button type="button" data-poll aria-pressed="true">Pause live</button></div>
    </header>
    <p data-status role="status">Waiting for activity…</p>
    <div class="sm-strip"></div>
    <details><summary>Recent pages <span>Last 5 minutes</span></summary><div data-recent></div></details>
    <details><summary>Weekly report <span>Last 7 days vs previous 7</span></summary>
      <div class="sm-week"></div><p data-note></p>
      <button type="button" data-export disabled>Download weekly CSV</button>
    </details>
    <details data-search><summary>Google Search Console <span>Search traffic</span></summary>
      <p data-google role="status"></p><button type="button" data-query>Check connection</button>
      <button type="button" data-seo>Open SEO settings ↗</button>
    </details>
    <details><summary>Link & image audit <span>On demand</span></summary><div data-audit></div></details>`;
  tab.prepend(root);
  const find=s=>root.querySelector(s),status=find('[data-status]'),download=find('[data-export]');
  const audit=window.mountLinkAudit?.(find('[data-audit]'));
  const node=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n};
  const num=n=>Number.isFinite(n)?n.toLocaleString('en-US'):'—';
  const bytes=n=>{if(!Number.isFinite(n))return '—';const i=Math.min(4,Math.max(0,Math.floor(Math.log(n||1)/Math.log(1024))));return num(+(n/1024**i).toFixed(2))+' '+['B','KiB','MiB','GiB','TiB'][i]};
  let enabled=true,timer,request,search,report,active=false,csv;
  const visible=()=>document.body.dataset.cmsRole==='ADMIN'&&!document.hidden&&!cms.classList.contains('hidden')&&!tab.classList.contains('hidden')&&!!root.getClientRects().length;
  function metric(label,value,caption){
    const card=node('article','');card.append(node('small',label),node('strong',value),node('p',caption));return card;
  }
  function paint(data,elapsed){
    const {database,active:a}=data,{media,weekly:w}=report;
    find('.sm-strip').replaceChildren(
      metric('Active visitors',num(a.visitors),num(a.sessions)+' sessions · last '+a.windowMinutes+' min'+(a.partial?' · sampled':'')),
      metric('API round trip',num(elapsed)+' ms','Server work · '+num(data.serverMs)+' ms'),
      metric('Database',database.online?num(database.responseMs)+' ms':'Unavailable','Single connection check'),
      metric('Media library',bytes(media.bytes),num(media.assets)+' assets · '+media.provider),
      metric('Transfer · 7d',w.current.transferSamples?bytes(w.current.transferBytes):'—',num(w.current.transferSamples)+ (w.current.transferSamples===1?' browser sample':' browser samples')));
    const strip=find('.sm-strip');
    for(const v of report.vitals||[])strip.append(metric(v.name+' · 7d p75',v.count?String(v.p75)+(v.name==='CLS'?'':' ms'):'—',v.count?num(v.count)+' browser samples':'Waiting for visits'));
    const recent=find('[data-recent]');
    recent.replaceChildren(...(a.recentPaths||[]).map(item=>node('p',item.path+' · '+num(item.events)+' events · '+new Date(item.lastSeenAt).toLocaleTimeString())));
    if(!recent.children.length)recent.append(node('p','No recent page activity recorded.'));
    status.textContent=(enabled?'Updates every minute':'Live updates paused')+' · Checked '+new Date(data.generatedAt).toLocaleTimeString();
  }
  function weekly(data){
    const {weekly:w}=data,rows=[['Visitors','visitors'],['Sessions','sessions'],['Page views','pageViews'],['Inquiries','conversions'],['Ask MH replies','aiAnswered'],['AI sessions','aiSessions'],['Ask MH inquiries','aiConversions'],['Rate limited','aiLimited'],['Failed answers','aiFailed'],['Transfer samples','transferSamples'],['Sampled transfer (bytes)','transferBytes']];
    const table=node('table',''),header=table.createTHead().insertRow(),body=table.createTBody();
    ['Metric','Last 7d','Prior 7d','Change'].forEach(label=>header.append(node('th',label)));
    csv=[['Report UTC',data.generatedAt],['Partial',!!w.partial],['Metric','Last 7d','Prior 7d','Change %']];
    for(const [label,key] of rows){
      const transfer=key==='transferBytes',format=transfer?bytes:num;
      const value=period=>transfer&&!period.transferSamples?null:period[key];
      const a=value(w.current),b=value(w.previous),change=w.comparison[key]?.change;
      const valid=!w.partial&&Number.isFinite(a)&&Number.isFinite(b);
      const row=body.insertRow();row.append(node('th',label));
      for(const v of [format(a),format(b),!valid?'—':change==null?'New':(change>0?'+':'')+num(change)+'%'])row.append(node('td',v));
      csv.push([label,a,b,valid?change:null]);
    }
    find('.sm-week').replaceChildren(table);
    find('[data-note]').textContent=(w.partial?'Partial report · latest 25,000 records per source. ' :'')+'Updated '+new Date(data.generatedAt).toLocaleString()+'. Independent of the date filter below. '+(data.limitations||[]).join(' ');
    download.disabled=false;
  }
  async function refresh(live=false){
    if(!visible()||request)return;
    const controller=request=new AbortController(),started=performance.now();
    const timeout=setTimeout(()=>controller.abort(),20000);
    if(!live)status.textContent='Checking site…';
    try{
      const res=await fetch('/api/admin/analytics/monitoring'+(live&&report?'?live=1':''),{cache:'no-store',signal:controller.signal});
      if(!res.ok)throw Error();
      const data=await res.json();const elapsed=Math.round(performance.now()-started);
      if(!visible()||request!==controller)return;
      if(data.enabled===false){status.textContent='Analytics disabled. Check Control Center and analytics configuration.';clearInterval(timer);return}
      if(data.weekly){report=data;weekly(data)}
      paint(data,elapsed);
    }catch{
      if(request===controller)status.textContent='Monitor unavailable. '+(report?'Showing the last successful check. ':'')+'Select Refresh to retry.';
    }finally{clearTimeout(timeout);if(request===controller)request=null}
  }
  function schedule(){
    clearInterval(timer);
    if(enabled&&active)timer=setInterval(()=>refresh(true),60000);
  }
  function sync(){
    if(active===visible())return;
    active=visible();
    if(active)refresh();
    else{audit?.cancel();request?.abort();request=null;search?.abort();search=null}
    schedule();
  }
  const observer=new MutationObserver(sync);
  for(const el of [cms,tab])observer.observe(el,{attributes:true,attributeFilter:['class']});
  observer.observe(document.body,{attributes:true,attributeFilter:['data-cms-role']});
  document.addEventListener('visibilitychange',sync);
  find('[data-refresh]').onclick=()=>refresh();
  find('[data-poll]').onclick=e=>{
    enabled=!enabled;e.currentTarget.textContent=enabled?'Pause live':'Resume live';
    e.currentTarget.setAttribute('aria-pressed',String(enabled));schedule();
    if(enabled)refresh(true);else status.textContent='Live updates paused';
  };
  download.onclick=()=>{
    if(!csv)return;
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([csv.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    link.download='weekly-performance-'+report.generatedAt.slice(0,10)+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  find('[data-seo]').onclick=()=>document.querySelector('.tab[data-tab="seo"]')?.click();
  find('[data-query]').onclick=async()=>{
    if(search||!visible())return;
    const result=find('[data-google]'),controller=search=new AbortController();
    result.textContent='Checking Search Console…';
    try{
      const res=await fetch('/api/admin/seo/search-console?days=7',{signal:controller.signal,cache:'no-store'});
      if(!res.ok)throw Error();
      const d=await res.json();
      result.textContent=d.configured?d.range.start.slice(0,10)+' – '+d.range.end.slice(0,10)+' · Top '+d.queries.length+' queries · '+num(d.overview.clicks)+' clicks · '+num(d.overview.impressions)+' impressions':d.message;
    }catch{result.textContent='No result. Check the connection in SEO settings.'}
    finally{if(search===controller)search=null}
  };
  sync();
})();
