(() => {
  const node=(tag,text)=>{
    const el=document.createElement(tag);
    if(text!=null)el.textContent=text;
    return el;
  };
  const pct=value=>(100*value).toFixed(1)+'%';
  function report(anchor,id,title,caption){
    document.getElementById(id)?.remove();
    const section=node('section');
    section.className='cms-insights';
    section.id=id;
    section.append(node('h3',title),node('p',caption));
    document.querySelector(anchor)?.after(section);
    return section;
  }
  function table(root,headers,rows){
    if(!rows.length){root.append(node('p','No data for this period.'));return}
    const grid=node('table');
    const head=grid.createTHead().insertRow();
    for(const title of headers)head.append(node('th',title));
    const body=grid.createTBody();
    for(const cells of rows){
      const row=body.insertRow();
      for(const [i,value] of cells.entries()){
        const cell=node(i?'td':'th',value);
        cell.dataset.label=headers[i];
        row.append(cell);
      }
    }
    root.append(grid);
  }
  window.addEventListener('cms:conversions',({detail})=>{
    document.getElementById('sessionResults')?.remove();
    if(!detail)return;
    const root=report('#analyticsOverview','sessionResults','Inquiry conversions','First source and landing page observed in this period. Each session counts once per step. Rate = sessions with a successful inquiry ÷ sessions.');
    for(const [name,rows] of [['Source',detail.sources],['Landing page',detail.landings]]){
      table(root,[name,'Sessions','Started','Sent','Rate'],rows.map(r=>[r.label,r.sessions,r.starts,r.converted,pct(r.converted/r.sessions)]));
    }
  });
  window.addEventListener('cms:search',({detail})=>{
    document.getElementById('searchResults')?.remove();
    if(!detail?.queries)return;
    const {range,overview,queries}=detail;
    const root=report('#searchConsoleState','searchResults','Search queries',range.start.slice(0,10)+' – '+range.end.slice(0,10)+' · Top '+queries.length+' queries · '+overview.clicks+' clicks · '+overview.impressions+' impressions · Average position '+overview.averagePosition.toFixed(1));
    table(root,['Query','Clicks','Impressions','CTR','Position'],queries.slice(0,10).map(r=>[r.keys[0],r.clicks,r.impressions,pct(r.ctr),r.position.toFixed(1)]));
    const controls=node('div');
    controls.className='inspection-actions';
    const path=node('select');
    path.setAttribute('aria-label','Public page to inspect');
    for(const url of ['/','/services','/work.html','/blog.html'])path.add(new Option(url,url));
    const inspect=node('button','Check Google index');
    inspect.type='button';
    inspect.className='admin-btn';
    const state=node('p');
    state.setAttribute('role','status');
    inspect.onclick=async()=>{
      inspect.disabled=path.disabled=true;
      state.textContent='Checking Google coverage…';
      try{
        const response=await fetch('/api/admin/seo/search-console?inspect='+encodeURIComponent(path.value),{cache:'no-store'});
        const data=await response.json();
        if(!response.ok||!data.verdict)throw new Error();
        state.textContent=[data.inspectionUrl,data.verdict,data.coverage,data.lastCrawl&&'Last crawl '+data.lastCrawl].filter(Boolean).join(' · ');
      }catch{state.textContent='Inspection unavailable. Check Search Console permissions and property.'}
      finally{inspect.disabled=path.disabled=false}
    };
    controls.append(path,inspect);
    root.append(controls,state);
    const link=node('a','Inspect indexing in Search Console ↗');
    link.href='https://search.google.com/search-console';
    link.target='_blank';
    link.rel='noopener noreferrer';
    root.append(link);
  });
})();
