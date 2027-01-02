(()=>{
  'use strict';
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const $=s=>document.querySelector(s);
  const host='/api/admin/operations/hosting', discovery='/api/admin/seo/discovery';
  async function request(path,body){
    const response=await fetch(path,{cache:'no-store',credentials:'same-origin',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(typeof data.error==='string'?data.error:'Check your administrator access and try again.');
    return data;
  }
  function button(action,label,primary=false){
    return '<button type="button" class="admin-btn '+(primary?'primary':'')+'" data-center-action="'+action+'">'+label+'</button>';
  }
  const actions=html=>'<div class="center-actions">'+html+'</div>';
  const tile=(title,value,detail='')=>'<div class="center-tile"><small>'+esc(title)+'</small><strong>'+esc(value)+'</strong><span>'+esc(detail)+'</span></div>';
  const grid=html=>'<div class="center-grid">'+html+'</div>';
  const status='<p role="status" class="center-status"></p>';
  const link=(path,title)=>'<a class="admin-btn" target="_blank" rel="noopener" href="'+esc(path)+'">'+title+' ↗</a>';
  const instant=v=>v?new Date(v).toLocaleString():'No reading';
  const heading=(k,title,description)=>'<span class="kicker">'+k+'</span><h2>'+title+'</h2><p class="notice">'+description+'</p>';
  function geo(data){
    const c=data.config;
    const rows=data.entries.map(e=>'<label class="center-row"><span><small>'+esc(e.group)+'</small>'+esc(e.title)+'</span><select aria-label="Include '+esc(e.title)+'" data-path="'+esc(e.path)+'"><option value="include">Include</option>'+(e.group==='Projects'?'<option value="feature" '+(c.featured.includes(e.path)?'selected':'')+'>Feature first</option>':'')+'<option value="omit" '+(c.excluded.includes(e.path)?'selected':'')+'>Exclude</option></select></label>').join('');
    const field=(name,label,max)=>'<label>'+label+'<textarea rows="3" maxlength="'+max+'" name="'+name+'">'+esc(c[name])+'</textarea></label>';
    return heading('DISCOVERY','AI Search & GEO','Review your published information and manage the optional AI index. These checks cannot predict rankings or citations.')+
      grid(tile('llms.txt',data.enabled?'Enabled':'Off',instant(data.updated))+tile('Eligible links',data.entries.length,'Before exclusions')+tile('Content checks',data.issues.length,'Items to review'))+
      actions(button('crawlers','Crawler settings')+button('entity','Entity & schema')+button('health','SEO audit')+button('flags','Control Center')+link('/robots.txt','Robots')+link('/sitemap.xml','Sitemap')+(data.enabled?link('/llms.txt','Public index'):''))+
      '<details><summary>Saved crawler rules</summary><pre>'+esc(data.robots)+'</pre></details><details><summary>Content recommendations ('+data.issues.length+')</summary><ul>'+data.issues.map(i=>'<li>'+esc(i)+'</li>').join('')+'</ul></details>'+
      '<h3>Public AI introduction</h3><p>Use Control Center → LLMS.TXT to publish or disable. Saving here changes the public file immediately when enabled. Excluding a link only removes it from this file.</p>'+
      field('introduction','Custom introduction',1200)+field('goals','Career objectives',600)+
      '<label class="center-toggle"><input type="checkbox" name="includeProfile" '+(c.includeProfile?'checked':'')+'> Include Entity bio, expertise and recruiter preferences</label><p>'+esc(data.profile.join(' · '))+'</p>'+
      '<details><summary>Manage individual links</summary><input type="search" aria-label="Filter links" placeholder="Find a title or section" data-center-filter><div class="center-list">'+rows+'</div></details>'+
      actions(button('preview','Update preview')+button('save','Save AI index',true))+status+
      '<details open><summary>llms.txt preview</summary><pre data-preview-index>'+esc(data.text)+'</pre></details>';
  }
  const meters={cpu:'Active CPU (hours)',transfer:'Fast data transfer (GB)',storage:'Function storage (GB)'};
  function hosting(d){
    const u=d.usage.usage,m=d.metrics;
    const cards=Object.entries(meters).map(([k,name])=>{
      const r=u[k];if(!r)return tile(name,'No data','Enter a provider reading');
      const p=r.used*100/r.limit;
      const band=[95,85,70].find(t=>p>=t);
      return '<div class="center-tile"><small>'+name+'</small><strong>'+p.toFixed(1)+'%</strong><progress max="100" value="'+Math.min(100,p)+'"></progress><span>'+r.used.toFixed(2)+' / '+r.limit+' · '+Math.max(0,r.limit-r.used).toFixed(2)+' left</span>'+(band?'<b>Reached '+band+'% alert</b>':'')+'</div>';
    }).join('');
    const inputs=Object.entries(meters).map(([k,name])=>'<div class="center-pair"><label>'+name+'<input type="number" min="0" step="any" name="'+k+'" value="'+esc(u[k]?.used)+'"></label><label>Plan limit<input type="number" min="0" step="any" name="'+k+'Limit" value="'+esc(u[k]?.limit??({cpu:4,transfer:100,storage:10})[k])+'"></label></div>').join('');
    return heading('OPERATIONS','Hosting health','Provider readings are separate from the current server process. Confirm plan limits before using alerts.')+
      '<p>'+esc(d.usage.source||'No provider reading')+' · '+instant(d.usage.at)+'</p>'+grid(cards+tile('CDN hit rate',u.hitRate==null?'No data':u.hitRate+'%','Manual reading'))+
      actions(button('refresh','Refresh')+(d.billing?button('sync','Sync Vercel',true):'Billing API not configured')+link('https://vercel.com/dashboard','Vercel'))+
      '<p>Alerts at 70%, 85% and 95%. Daily CPU and transfer email: '+(d.alerts?(d.billing?'Synced usage':'Manual readings less than 24 hours old')+' · requires scheduler':'Not configured')+'. Sync replaces the snapshot with recognized team usage for the last 30 days. Unsupported metrics remain blank.</p>'+
      '<details><summary>Enter a manual snapshot</summary>'+inputs+'<label>CDN hit rate (%)<input name="hitRate" type="number" min="0" max="100" step="any" value="'+esc(u.hitRate)+'"></label>'+button('snapshot','Save snapshot')+'</details>'+status+
      '<h3>Current process</h3><p>Since '+instant(m.since)+'. Samples reset on restart and exclude CDN hits. Bot labels use the user agent.</p>'+
      grid(tile('Database round trip',d.dbMs+' ms')+tile('Process CPU',m.cpuSeconds.toFixed(2)+' s')+tile('Likely bot requests',m.bots,'of '+m.hits+' requests')+tile('CMS media',d.media.reduce((n,v)=>n+v._count,0), (d.media.reduce((n,v)=>n+(v._sum.size||0),0)/1048576).toFixed(1)+' MiB registered'))+
      '<h3>API routes by total response time</h3><p>Elapsed time includes waiting for data. It does not measure billed CPU per route.</p>'+m.routes.map(r=>'<div class="center-row"><code>'+esc(r.route)+'</code><span>'+r.hits+' calls · '+Math.round(r.elapsed)+' ms total</span></div>').join('');
  }
  function migration(d){
    return heading('RECOVERY','Migration center','Prepare a verified package before switching hosts. These checks do not change your live data.')+
      '<h3>Private recovery notes</h3><p>Save your passphrase under a separate notes password on this device. Export the encrypted file and keep the offline reader outside this site.</p>'+
      actions(link('/recovery-notes.html','Open private notes')+'<a class="admin-btn" href="/recovery-notes.html" download="recovery-notes.html">Download offline reader ↓</a>')+
      grid(tile('Runtime',d.host,d.node)+tile('Commit',d.commit||'Unknown')+tile('Last CMS backup',instant(d.backup?.completedAt)))+
      '<h3>Environment checks</h3>'+Object.entries(d.checks).map(([k,v])=>'<div class="center-row">'+esc(k)+'<b>'+(v?'Detected':'Review')+'</b></div>').join('')+
      '<h3>Media inventory</h3>'+grid(d.media.map(r=>tile(r.provider,r._count+' files',((r._sum.size||0)/1048576).toFixed(1)+' MiB')).join('')||tile('Registry','Empty','Check Blob separately'))+
      (d.active==null?'':'<p>Active local files found: '+esc(d.bundled)+' of '+esc(d.active)+' · Trash: '+esc(d.trashed)+' records</p>')+
      [false,true].map(trash=>{
        const rows=d.unresolved?.filter(r=>r.trash===trash)||[];
        return rows.length?'<details><summary>'+rows.length+(trash?' missing originals in Trash':' missing active files')+'</summary><p>Recover the original files from a separate copy before restoring these records.</p>'+rows.map(r=>'<p>'+esc(r.filename)+'</p>').join('')+'</details>':'';
      }).join('')+
      '<h3>Encrypted recovery package</h3><p>Includes main, PostgreSQL and Vercel Blob. Keep other media separately. Download the verified artifact from Workflow runs.</p>'+
      '<div class="recovery-plan"><label>Off-site backup frequency<select name="frequency">'+
      [['daily','Daily · keep 7 days'],['weekly','Weekly · Sunday · keep 30 days'],['manual','Manual only']].map(([key,text])=>'<option value="'+key+'" '+(key===(d.frequency||'daily')?'selected':'')+'>'+text+'</option>').join('')+
      '</select></label><p>Scheduled around 2:45 AM in Bangladesh when GitHub scheduling is enabled. Manual copies last 30 days. Daily CMS snapshots are separate.</p>'+
      '<label>Current administrator password<input autocomplete="current-password" type="password" name="currentPassword"></label>'+
      actions(button('schedule','Save frequency')+(d.canDispatch?button('package','Back up now',true):''))+
      (d.canDispatch?'':'<p>Use Workflow runs to start a manual copy until the production trigger is connected.</p>')+status+'</div>'+
      actions(button('refresh','Recheck')+button('plan','Download checklist')+link(d.workflow,'Workflow runs')+link('https://github.com/DeveloperMahmud/mahmud_portfolio/blob/main/docs/HOSTING_AND_DISCOVERY_BN.md','Migration guide'))+
      '<h3>Before cutover</h3><ol><li>Verify the archive on an empty local PostgreSQL instance.</li><li>Copy media, preview URL replacements and check staging.</li><li>Test login, forms, SEO and backups. Freeze writes and sync changes before switching DNS.</li></ol>';
  }
  async function open(name,force=false){
    const root=$('#'+name+'Center');if(!root||(!force&&root.dataset.loaded))return;
    root.classList.add('mh-center');root.textContent='Loading…';
    try{
      const d=await request(name==='geo'?discovery:host);
      root.innerHTML=({geo,hosting,migration})[name](d);
      root.dataset.loaded='yes';
      root.oninput=e=>{if(e.target.matches('[data-center-filter]'))for(const row of root.querySelectorAll('.center-row'))row.hidden=!row.querySelector('span').textContent.toLowerCase().includes(e.target.value.trim().toLowerCase())};
      root.onclick=async e=>{
        const b=e.target.closest('[data-center-action]');if(!b)return;
        const key=b.dataset.centerAction, say=text=>root.querySelector('[role=status]').textContent=text;
        const value=n=>root.querySelector('[name="'+n+'"]').value;
        if(['crawlers','entity','health'].includes(key))return $('[data-seo-section="'+key+'"]').click();
        if(key==='flags')return $('[data-tab="control-center"]')?.click();
        if(key==='refresh')return open(name,true);
        b.disabled=true;
        try{
          if(key==='plan'){
            const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({host:d.host,node:d.node,commit:d.commit,checks:d.checks,media:d.media,workflow:d.workflow,steps:[...root.querySelectorAll('li')].map(i=>i.textContent)},null,2)],{type:'application/json'}));
            a.download='hosting-checklist.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
          }else if(key==='package'||key==='schedule'){
            const input=root.querySelector('[name=currentPassword]'),currentPassword=input.value;input.value='';
            if(!currentPassword){say('Enter your current administrator password.');input.focus();return}
            const result=await request(host+'/'+key,{currentPassword,frequency:value('frequency')});
            say(key==='schedule'?'Saved frequency: '+result.frequency+'.':'Request accepted. Check Workflow runs for completion.');
          }else if(name==='geo'){
            const selected=mode=>[...root.querySelectorAll('[data-path]')].filter(el=>el.value===mode).map(el=>el.dataset.path);
            const result=await request(discovery+'/'+key,{introduction:value('introduction'),goals:value('goals'),includeProfile:root.querySelector('[name=includeProfile]').checked,excluded:selected('omit'),featured:selected('feature')});
            root.querySelector('[data-preview-index]').textContent=result.text;say(key==='save'?'Saved.':'Preview updated. No changes saved.');
          }else{
            const u={};
            if(key==='snapshot'){
              for(const k of Object.keys(meters))if(value(k)!=='')u[k]={used:Number(value(k)),limit:Number(value(k+'Limit'))};
              if(value('hitRate')!=='')u.hitRate=Number(value('hitRate'));
            }
            await request(host+'/'+key,u);await open(name,true);
          }
        }catch(err){say(err.message)}finally{b.disabled=false}
      };
    }catch(error){root.textContent=error.message;delete root.dataset.loaded}
  }
  document.addEventListener('click',e=>{
    const tab=e.target.closest('[data-seo-section="ai"],[data-ops-pane="hosting"],[data-ops-pane="migration"]');
    if(tab)open(tab.dataset.opsPane||'geo');
  });
})();
