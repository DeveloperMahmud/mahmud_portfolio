(()=>{
  'use strict';
  const toolbar=document.querySelector('#mediaUxTools')||document.querySelector('#mediaTab .media-toolbar');
  if(!toolbar)return;
  const allowed=()=>['ADMIN','EDITOR'].includes(document.body.dataset.cmsRole);
  const btn=(label,id)=>'<button class="admin-btn" type="button" id="'+id+'">'+label+'</button>';
  const tools=document.createElement('div');
  tools.className='ml-tools';
  tools.innerHTML=btn('Folders','mlFolders')+btn('Optimize image','mlOptimize')+btn('Check delivery','mlDelivery');
  toolbar.before(tools);
  const sync=()=>tools.hidden=!allowed();
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-cms-role']});
  sync();
  const name=m=>m.originalName||m.filename||'Untitled image';
  const refresh=async()=>{
    mediaCleanupReport=null;
    await loadMedia(1);
    if(document.querySelector('#mediaTab.cleanup-active'))await loadMediaCleanup(true);
  };
  $('#mlOptimize').onclick=()=>window.MediaOptimizer.open({onUploaded:refresh});
  function modal(title,body){
    const d=document.createElement('dialog');
    d.className='ml-window';
    d.setAttribute('aria-label',title);
    d.innerHTML='<div class="ml-heading"><div><span class="kicker">MEDIA LIBRARY</span><h2>'+title+'</h2></div>'+btn('Close','mlClose')+'</div>'+body+'<p class="ml-status" role="status"></p>';
    document.body.append(d);
    d.querySelector('#mlClose').onclick=()=>d.close();
    d.addEventListener('close',()=>d.remove(),{once:true});
    d.showModal();
    return d;
  }
  $('#mlFolders').onclick=async()=>{
    const ids=Array.from(mediaSelected);
    const d=modal('Folders','<p>Filter the library or organize selected files. File URLs stay the same.</p><div class="ml-actions"><label>Browse folder<select id="mlFilter"><option value="">All folders</option></select></label>'+btn('View files','mlFilterApply')+'</div><div class="ml-actions"><label>Move '+ids.length+' selected · existing or new folder<input maxlength="120" placeholder="Campaigns" list="mlFolderNames"></label><datalist id="mlFolderNames"></datalist>'+btn('Move files','mlMove')+btn('Remove from folder','mlUnfile')+'</div>');
    const field=d.querySelector('input'),status=d.querySelector('.ml-status'),filter=d.querySelector('select');
    const move=d.querySelector('#mlMove'),remove=d.querySelector('#mlUnfile');
    move.disabled=remove.disabled=!ids.length;
    if(!ids.length)status.textContent='Select files on the library page to move them.';
    async function assign(folder){
      if(folder===''){status.textContent='Enter a folder name.';return}
      try{
        move.disabled=remove.disabled=true;
        const data=await api('/admin/media/bulk-folder',{method:'POST',body:JSON.stringify({ids,folder})});
        d.close();showToast('Updated '+data.updated+' files.');await refresh();
      }catch(e){status.textContent=e.message;move.disabled=remove.disabled=false}
    }
    move.onclick=()=>assign(field.value.trim());remove.onclick=()=>assign(null);
    filter.onchange=()=>{field.value=filter.value};
    d.querySelector('#mlFilterApply').onclick=()=>{
      tools.dataset.folder=filter.value;
      $('#mlFolders').textContent=filter.value?'Folder · '+filter.value:'Folders';
      d.close();loadMedia(1);
    };
    try{
      const {folders}=await api('/admin/media/folders');
      for(const row of folders){
        filter.add(new Option(row.name+' ('+row.count+')',row.name));
        d.querySelector('datalist').append(new Option(row.name,row.name));
      }
      filter.value=tools.dataset.folder||'';
    }catch{status.textContent='Could not load folders. Select All folders to clear the filter.'}
  };
  function safeUrl(url){
    try{
      const u=new URL(url,location.origin);
      if(u.username||u.password||u.hash&&u.pathname==='/')return null;
      if(u.origin===location.origin&&!/^\/(?:api|admin|auth)(?:[/.]|$)/i.test(u.pathname))return u;
      if(u.protocol==='https:'&&u.origin!==location.origin)return u;
    }catch{}
    return null;
  }
  async function inspect(m,signal){
    const u=safeUrl(m.url);
    if(!u)return {state:'Review',detail:'Unsupported address'};
    try{
      const start=performance.now();
      const r=await fetch(u,{method:'HEAD',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(7000)])});
      const ms=Math.round(performance.now()-start);
      if(!r.ok)return {state:[404,410].includes(r.status)?'Missing':'Review',detail:'HTTP '+r.status};
      if(!r.headers.get('content-type')?.startsWith('image/'))return {state:'Review',detail:'No image content type'};
      const h=r.headers,edge=h.get('x-vercel-cache')||h.get('cf-cache-status')||h.get('x-cache');
      return {state:'Available',detail:ms+' ms · '+(edge?'Cache '+edge:'Cache status unavailable')+(h.has('age')?' · Age '+h.get('age')+'s':'')};
    }catch{return {state:'Review',detail:'Network, redirect or CORS restriction'};}
  }
  $('#mlDelivery').onclick=()=>{
    const images=mediaItems.filter(m=>m.mimeType?.startsWith('image/'));
    const d=modal('Image delivery','<p>Check '+images.length+' images on the current library page. This contacts their hosts without login cookies. Results describe this browser, not site-wide bandwidth.</p><div class="ml-actions">'+btn('Run check','mlRun')+'<select aria-label="Delivery filter"><option value="">All images</option><option>Missing</option><option>Review</option><option>Available</option></select></div><div class="ml-results"></div>');
    const controller=new AbortController(),results=[],run=d.querySelector('#mlRun'),filter=d.querySelector('select'),status=d.querySelector('.ml-status');
    d.addEventListener('close',()=>controller.abort());
    function render(){
      status.textContent=results.length+' / '+images.length+' checked · '+results.filter(x=>x.state==='Missing').length+' missing · '+results.filter(x=>x.state==='Review').length+' to review';
      d.querySelector('.ml-results').innerHTML=results.filter(x=>!filter.value||filter.value===x.state).map(x=>'<div class="ml-result"><div><strong>'+esc(name(x.m))+'</strong><small>'+esc(x.m.provider||'Storage')+' · '+esc(formatBytes(x.m.size))+'</small></div><div><b>'+esc(x.state)+'</b><small>'+esc(x.detail)+'</small></div><button type="button" class="admin-btn" data-review="'+esc(x.m.id)+'">Inspect</button></div>').join('');
    }
    filter.onchange=render;
    d.onclick=e=>{const id=e.target.closest('[data-review]')?.dataset.review;if(id){d.close();openMediaDetail(id);$('#mediaDetail').scrollIntoView({block:'start'})}};
    run.disabled=!images.length;
    run.onclick=async()=>{
      run.disabled=true;results.length=0;render();
      let i=0;
      async function worker(){
        while(i<images.length&&!controller.signal.aborted){
          const m=images[i++];
          results.push({m,...await inspect(m,controller.signal)});render();
        }
      }
      await Promise.all([worker(),worker(),worker()]);run.disabled=false;
    };
    render();
  };

  window.openMediaReplacement=async(id,after)=>{
    if(!allowed())return;
    const path='/admin/operations/media/'+encodeURIComponent(id);
    const d=modal('Replace image','<div class="ml-impact"></div><div class="ml-choices" hidden><div class="ml-actions"><label>Search library<input type="search" placeholder="Name or tag"></label><label>Or upload a new image<input type="file" accept="image/*"></label></div><div class="ml-grid"></div><div class="ml-actions">'+btn('Previous','mlPrev')+'<span class="ml-page"></span>'+btn('Next','mlNext')+'</div><p class="ml-selection"></p><button type="button" class="admin-btn primary" disabled id="mlApply">Replace everywhere</button></div>');
    const q=s=>d.querySelector(s),status=q('.ml-status'),apply=q('#mlApply'),input=q('[type=file]'),search=q('[type=search]');
    status.textContent='Checking draft and published references…';
    let data,selected,file,page=1,request=0,timer,busy=false;
    d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
    d.addEventListener('close',()=>{clearTimeout(timer);request++});
    try{
      data=await api(path+'/impact');
      if(!d.open)return;
      const hits=data.usages.filter(x=>!x.locked).length;
      const labels={publishedSnapshot:'Published version',blocks:'Page blocks',config:'Settings',publicUrl:'File',logoAsset:'Logo',coverImage:'Cover'};
      q('.ml-impact').innerHTML='<strong>'+esc(name(data.media))+'</strong><p>'+hits+(hits===1?' record':' records')+' can change. Published content updates immediately. The original file and client reviews stay intact.</p><ul>'+data.usages.map(x=>'<li>'+esc([x.type,x.label,x.fields?.map(k=>labels[k]||k.replace(/[A-Z]/g,c=>' '+c.toLowerCase())).join(', '),x.locked?'Protected':''].filter(Boolean).join(' · '))+'</li>').join('')+'</ul>';
      if(!hits||!data.replaceAllowed){status.textContent='No editable image references found.';return}
      q('.ml-choices').hidden=false;
    }catch(e){status.textContent=e.message;return}
    function choose(item,upload){
      selected=item;file=upload;apply.disabled=!(item||upload);
      q('.ml-selection').textContent=item?'Selected · '+name(item):upload?'Upload · '+upload.name:'Choose an image to continue.';
      q('.ml-grid').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===item?.id)));
    }
    async function load(n){
      const token=++request;
      status.textContent='Loading images…';
      try{
        const response=await api('/admin/media?type=image%2F&pageSize=20&page='+n+'&q='+encodeURIComponent(search.value.trim()));
        if(token!==request)return;
        const rows=response.media.filter(x=>x.id!==id&&x.url!==data.media.url&&(!x.visibility||x.visibility==='PUBLIC')&&safeUrl(x.url));
        page=response.page||1;
        q('#mlPrev').disabled=page===1;q('#mlNext').disabled=page>=(response.pages||1);
        q('.ml-page').textContent=page+' / '+(response.pages||1);
        q('.ml-grid').innerHTML=rows.map(x=>'<button type="button" data-id="'+esc(x.id)+'" aria-pressed="'+(x.id===selected?.id)+'"><img loading="lazy" referrerpolicy="no-referrer" src="'+esc(x.url)+'" alt=""><span>'+esc(name(x))+'</span></button>').join('');
        q('.ml-grid').onclick=e=>{const b=e.target.closest('[data-id]');if(!b)return;input.value='';choose(rows.find(x=>x.id===b.dataset.id),null)};
        status.textContent=rows.length?'':'No other public images on this page.';
      }catch(e){if(token===request)status.textContent=e.message}
    }
    search.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>load(1),250)};
    q('#mlPrev').onclick=()=>load(page-1);q('#mlNext').onclick=()=>load(page+1);
    input.onchange=()=>choose(null,input.files[0]);
    apply.onclick=async()=>{
      if(busy||!confirm('Apply the replacement to the listed records, including any published pages?'))return;
      busy=true;q('.ml-choices').inert=true;q('#mlClose').disabled=true;
      try{
        if(file){
          if(!file.type.startsWith('image/')||file.size>25*1024*1024)throw Error('Select an image up to 25 MB.');
          status.textContent='Uploading image…';
          const uploaded=await uploadOneWithProgress(file,()=>{});
          if(!uploaded.media?.id)throw Error('Upload failed.');
          choose(uploaded.media,null);
        }
        if(!selected||selected.id===id)throw Error('Choose a different image.');
        status.textContent='Updating references…';
        const result=await api(path+'/replace',{method:'POST',body:JSON.stringify({replacementMediaId:selected.id,impactToken:data.impactToken,confirmation:'REPLACE ASSET EVERYWHERE'})});
        d.close();showToast('Updated '+result.replacedReferences.length+' records. Original kept.');
        $('#mediaDetail').innerHTML='<p class="notice">Select an asset to review its updated usage.</p>';
        await refresh();await after?.();
      }catch(e){status.textContent=e.message}
      finally{busy=false;q('.ml-choices').inert=false;q('#mlClose').disabled=false}
    };
    choose(null,null);await load(1);
  };
})();
