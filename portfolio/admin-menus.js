(()=>{
 'use strict';
 const apiPath='/api/admin/page-studio/navigation';
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const locations={DEFAULT:'Default header',HOME:'Homepage',WORK:'Work',SERVICES:'Services',HIRE:'Hire me',STUDIO:'Studio',JOURNAL:'Journal',CREATIVE_LAB:'Creative Lab',FOOTER:'Footer'};
 const looks=['GLASS_CAPSULE','MINIMAL','SOLID','FLOATING','CENTERED','SIDEBAR','OVERLAY'];
 const standard=[['Home','/'],['Work','/work.html'],['Services','/services'],['About','/#about'],['Skills','/#skills'],['Creative Lab','/creative-lab'],['Journal','/blog.html'],['Contact','/#contact'],['Hire me ↗','/hire']];
 const empty=(label='New link',url='/')=>({id:crypto.randomUUID(),label,url,style:'LINK',desktop:true,tablet:true,mobile:true,enabled:true,newTab:false,children:[]});
 let root,sets=[],draft,dirty=false,busy=false,drag=null,device='desktop';
 const $=s=>root.querySelector(s);
 async function api(path='',method='GET',body){
   const res=await fetch(apiPath+path,{method,credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
   const result=await res.json().catch(()=>({}));
   if(!res.ok)throw Error(typeof result.error==='string'?result.error:Object.values(result.error?.fieldErrors||{}).flat().join(' ')||'Unable to load menus. Check access and try again.');
   return result;
 }
 const button=(action,title,cls='')=>'<button type="button" class="admin-btn '+cls+'" data-action="'+action+'">'+title+'</button>';
 const input=(key,label,v,max=80)=>'<label>'+label+'<input data-key="'+key+'" value="'+esc(v)+'" maxlength="'+max+'" '+(key==='url'?'list="menuDestinations"':'')+'></label>';
 const check=(key,label,v)=>'<label class="mm-check"><input type="checkbox" data-key="'+key+'" '+(v?'checked':'')+'>'+esc(label)+'</label>';
 const options=(values,selected)=>values.map(([key,title])=>'<option value="'+esc(key)+'" '+(key===selected?'selected':'')+'>'+esc(title)+'</option>').join('');
 const select=(key,label,values,v)=>'<label>'+label+'<select data-key="'+key+'">'+options(values.map(k=>[k,k.replaceAll('_',' ')]),v)+'</select></label>';
 function locate(id,items=draft.items,depth=0){
   for(const [index,item] of items.entries()){
     if(item.id===id)return {item,index,items,depth};
     const found=locate(id,item.children||[],depth+1);
     if(found)return found;
   }
 }
 function row(item,depth=0){
   return '<article data-item="'+esc(item.id)+'" class="mm-row" style="--level:'+depth+'">'+
    '<div class="mm-tools"><span draggable="true" title="Drag to reorder">⠿</span>'+button('up','↑')+button('down','↓')+
    (depth<2?button('child','+ Submenu'):'')+button('remove','Remove')+'</div>'+
    '<div class="mm-fields">'+input('label','Link label',item.label)+input('url','Destination',item.url,500)+select('style','Style',['LINK','CTA'],item.style)+'</div>'+
    '<div class="mm-line">'+['enabled','desktop','tablet','mobile','newTab'].map(k=>check(k,k==='newTab'?'New tab':k,k==='newTab'?item[k]:item[k]!==false)).join('')+'</div>'+
    (!depth&&item.url==='/services'&&!item.children?.length?button('shortcuts','Edit automatic service links'):'')+
    '<details><summary>Icon & badge'+(item.icon||item.badge?' · '+esc([item.icon,item.badge].filter(Boolean).join(' ')):'')+'</summary><div class="mm-grid">'+input('icon','Icon symbol or HTTPS image',item.icon,500)+input('badge','Badge',item.badge,32)+'</div></details></article>'+
    (item.children||[]).map(child=>row(child,depth+1)).join('');
 }
 function notify(message){$('#mmStatus').textContent=message}
 function preview(){
   const el=$('#mmPreview');
   el.replaceChildren();
   const id=draft.id||'preview';
   if(!PortfolioMenus.render(el,{source:'NAMED',menuSetId:id,sticky:false},{device,menuSets:[{...draft,id}]}))el.textContent='No visible links for this device.';
   el.querySelectorAll('.ms-entry').forEach(row=>row.classList.remove('ms-hide-mobile','ms-hide-desktop','ms-hide-tablet'));
   el.querySelectorAll('a').forEach(link=>link.onclick=e=>e.preventDefault());
 }
 function mark(){dirty=true;notify('Unsaved changes');preview()}
 function filterLinks(){
   const query=$('#mmSearch').value.trim().toLowerCase();
   const rows=[...root.querySelectorAll('#mmRows [data-item]')];
   const visible=new Set();
   function visit(items){
     let found=false;
     for(const item of items){
       const child=visit(item.children||[]);
       if(child||[item.label,item.url].some(value=>String(value||'').toLowerCase().includes(query))){
         visible.add(item.id);
         found=true;
       }
     }
     return found;
   }
   visit(draft.items);
   rows.forEach(el=>el.hidden=!visible.has(el.dataset.item));
   $('#mmCount').textContent=visible.size?visible.size+' of '+rows.length+' links visible':'No matching links';
 }
 function render(){
   const s=draft.styles,u=draft.usage||{};
   const used=[...(u.locations||[]).map(l=>locations[l]),...(u.isGlobal?['Custom page default']:[]),...(u.pages||[]).map(p=>p.title),...(u.widgets||[]).map(w=>w.title)];
   root.innerHTML='<div class="mm-line"><h1>Menu Manager</h1>'+button('new','+ New menu','primary')+button('copy','Duplicate')+button('delete','Delete')+'</div>'+
    '<nav class="mm-line mm-jumps" aria-label="Menu editor shortcuts"><button type="button" class="admin-btn primary" data-jump="mmSearch">Find &amp; edit links</button><button type="button" class="admin-btn" data-jump="mmDevice">Preview</button><button type="button" class="admin-btn" data-jump="mmLocations">Locations</button></nav>'+existing()+
    '<p class="notice">Save a draft to preview it in Studio. Publish to update every placement using this menu.</p>'+
    '<div class="mm-grid"><label>Menu set<select id="mmSet">'+options([...(draft.id?[]:[['',draft.name+' · unsaved']]),...sets.map(x=>[x.id,x.name+(x.publishedSnapshot?' · live':' · draft')])],draft.id||'')+'</select></label>'+input('name','Menu name',draft.name,120)+'</div>'+
    '<div class="mm-line">'+button('save','Save draft')+button('publish','Publish menu','primary')+button('history','History')+button('check','Check links')+'<span id="mmStatus" role="status"></span></div>'+
    '<div id="mmHistory"></div><div class="mm-panel"><div class="mm-line"><strong>Preview</strong><select aria-label="Preview device" id="mmDevice">'+options(['desktop','tablet','mobile'].map(d=>[d,d]),device)+'</select></div><div id="mmPreview"></div></div>'+
    '<div class="mm-panel"><h2>Appearance</h2><div class="mm-grid">'+select('appearance','Style',looks,s.appearance)+select('alignment','Alignment',['LEFT','CENTER','RIGHT'],s.alignment)+'</div>'+
    '<div class="mm-line">'+check('sticky','Sticky',s.sticky)+check('showLogo','Show logo',s.showLogo)+check('showCta','Show CTA',s.showCta)+check('dropdownHover','Hover dropdowns',s.dropdownHover)+'</div></div>'+
    '<div id="mmLocations" tabindex="-1" class="mm-panel"><h2>Locations</h2><p>Publishing replaces the menu at each checked location. Unassigned pages inherit the default header.</p><div class="mm-line">'+Object.entries(locations).map(([key,title])=>check('loc-'+key,title,s.locations.includes(key))).join('')+check('isGlobal','Custom page default',draft.isGlobal)+'</div><p>Used by · '+esc(used.join(' · ')||'No saved placements')+'</p></div>'+
    '<datalist id="menuDestinations">'+standard.map(([label,url])=>'<option value="'+url+'">'+label+'</option>').join('')+'</datalist>'+
    '<div class="mm-line"><h2>Links</h2>'+button('add','+ Add link')+'</div><div class="mm-line mm-search"><input id="mmSearch" type="search" aria-label="Find a menu link" placeholder="Find a label or destination"><span id="mmCount" role="status"></span></div><div id="mmRows"></div><div class="mm-line">'+button('add','+ Add link')+button('save','Save draft')+button('publish','Publish menu','primary')+'</div>';
   $('#mmRows').innerHTML=draft.items.map(i=>row(i)).join('');
   filterLinks();
   preview();
   notify(dirty?'Unsaved changes':draft.publishedSnapshot?'Live · edits stay in draft until published':'Draft');
 }
 function choose(value){
   draft=structuredClone(value);
   draft.styles={...PortfolioMenus.defaults,locations:[],...draft.styles};
   dirty=!draft.id;
   render();
 }
 let settings=null;
 const prior=()=>Array.isArray(settings?.navigationConfig)?settings.navigationConfig:[];
 const usingPrior=()=>!!settings?.featureFlags?.productionNavigation&&prior().length>0;
 const assigned=key=>sets.find(m=>m.usage?.locations?.includes(key));
 const source=key=>assigned(key)||(key!=='FOOTER'&&assigned('DEFAULT'));
 function existing(){
   const choices=Object.entries(locations).map(([key,title])=>{
     const m=source(key);
     const label=m?.publishedSnapshot?.name||m?.name||(key==='FOOTER'?'No menu assigned':!settings?'Unavailable':usingPrior()?'Site Settings':'Built-in header');
     return [key,title+' · '+label+(key!=='DEFAULT'&&key!=='FOOTER'&&!assigned(key)?' (inherited)':'')];
   });
   return '<section class="mm-panel mm-existing"><div class="mm-line"><h2>Existing menus</h2>'+button('refresh','Refresh')+'</div>'+
     '<div class="mm-line"><label>Live menu by location<select id="mmLocation">'+options(choices,'DEFAULT')+'</select></label>'+button('open','Edit menu')+'</div>'+
     '<p>Inherited pages share the default header. Duplicate a menu and select one location to change only that page.</p>'+
     '<div class="mm-line">'+(prior().length?button('prior','Import Site Settings · '+prior().length+' links'):'')+
     '<p>'+(!settings?'Header settings unavailable. Reload to retry.':prior().length?(usingPrior()?'Fallback when no named header is assigned.':'Saved links are inactive. Import to create a separate draft.'):'No saved Site Settings links.')+'</p></div></section>';
 }
 function convert(x){
   let url=String(x.url||x.href||'').trim();
   if(/^services?$/i.test(String(x.label).trim())&&['/studio','/studio/','#services','/#services'].includes(url))url='/services';
   if(/^[\w.-]+(?:[/?#]|$)/.test(url)&&!url.startsWith('..'))url='/'+url.replace(/^\.\//,'');
   return {...empty(),label:x.label,url,enabled:x.enabled!==false,newTab:!!x.newTab,desktop:x.desktop!==false,
     tablet:x.tablet??(x.desktop!==false),mobile:x.mobile!==false,style:x.style==='CTA'?'CTA':'LINK',
     icon:x.icon,badge:x.badge,children:Array.isArray(x.children)?x.children.map(convert):[]};
 }
 function openLocation(key){
   const menu=source(key);
   if(menu)choose(menu);
   else if(key==='FOOTER')choose({name:'Footer navigation',items:[empty('Contact','/#contact')],styles:{locations:['FOOTER']}});
   else importHeader();
   $('#mmLocation').value=key;
   if(menu&&!draft.styles.locations.includes(assigned(key)?key:'DEFAULT'))notify('The saved draft removes this live location. Review Locations before publishing.');
 }
 async function load(id){
   const [data,config]=await Promise.all([api(),fetch('/api/admin/maintenance/settings',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null)]);
   settings=config?.settings||null;
   sets=data.presets||[];
   const found=sets.find(x=>x.id===id)||assigned('DEFAULT')||sets.find(x=>!x.publishedSnapshot&&x.styles?.locations?.includes('DEFAULT'));
   if(found)return choose(found);
   if(!settings)return choose(sets[0]||{name:'New menu',items:[]});
   importHeader();
 }
 function importHeader(saved=false){
   if(!settings)throw Error('Header settings unavailable. Reload before importing.');
   const items=saved||usingPrior()?prior().map(convert):standard.map(([label,url])=>({...empty(label.toUpperCase(),url),style:url==='/hire'?'CTA':'LINK'}));
   const base=saved?'Site Settings navigation':'Main Navigation';
   let name=base;
   for(let n=2;sets.some(m=>m.name.toLowerCase()===name.toLowerCase());n++)name=base+' '+n;
   choose({name,items,styles:{locations:assigned('DEFAULT')?[]:['DEFAULT'],sticky:settings.footerConfig?.stickyNavigation!==false}});
   dirty=false;
   notify('Unsaved copy · Review links and locations before publishing.');
 }
 async function shortcuts(item){
   const res=await fetch('/api/public/studio',{cache:'no-store'});
   if(!res.ok)throw Error('Could not load service links.');
   const routes=new Map([['amazon-commerce','amazon-ecommerce'],['brand-systems','brand-systems'],['digital-experiences','digital-experiences']]);
   const links=(await res.json()).services?.filter(x=>routes.has(x.serviceId)&&x.title);
   if(!links?.length)throw Error('No service links available. Automatic shortcuts retained.');
   item.children=[empty('All services','/services'),...links.map(x=>empty(x.title,'/services/'+routes.get(x.serviceId))),empty('Request a quote','/?intent=CLIENT&quote=1#contact')];
 }
 async function checkLinks(){
   const issues=[],links=new Set();
   function walk(items){for(const item of items){if(item.enabled){links.add(item.url);walk(item.children||[])}}}
   walk(draft.items);
   notify('Checking internal links…');
   for(const href of links){
     if(!PortfolioMenus.valid(href)){issues.push(href||'Missing URL');continue}
     if(!href.startsWith('/')&&!href.startsWith('#'))continue;
     const url=new URL(href,location.origin+'/');
     if(/^\/(?:api|admin|auth)(?:\/|\.|$)/i.test(url.pathname))continue;
     try{
       const res=await fetch(url,{method:url.hash?'GET':'HEAD',credentials:'omit',redirect:'manual',signal:AbortSignal.timeout(5000)});
       if(res.type==='opaqueredirect')continue;
       if(!res.ok)issues.push(href);
       else if(url.hash&&!new DOMParser().parseFromString(await res.text(),'text/html').getElementById(decodeURIComponent(url.hash.slice(1))))issues.push(href+' (verify dynamic anchor)');
     }catch{issues.push(href)}
   }
   notify(issues.length?'Review · '+issues.join(', '):'Internal routes checked. External links checked for format only.');
 }
 async function action(name,record){
   const ok=()=>!dirty||confirm('Discard unsaved edits?');
   if(name==='refresh'){if(ok())await load(draft.id);return}
   if(name==='prior'){if(ok())importHeader(true);return}
   if(name==='open'){if(ok())openLocation($('#mmLocation').value);return}
   if(name==='new'){if(ok())choose({name:'New menu',items:[empty('Home','/')]});return}
   if(name==='copy'){choose({name:draft.name+' copy',items:draft.items,styles:{...draft.styles,locations:[]}});return}
   if(name==='check')return checkLinks();
   if(name==='save'||name==='publish'){
     if(!draft.name.trim())throw Error('Enter a menu name.');
     const conflicts=sets.filter(set=>set.id!==draft.id&&((set.usage?.isGlobal&&draft.isGlobal)||set.usage?.locations?.some(key=>draft.styles.locations.includes(key))));
     if(name==='publish'&&!confirm('Publish '+draft.name+' to all linked pages and selected locations?'+(conflicts.length?' This replaces assignments from '+conflicts.map(m=>m.name).join(', ')+'.':'')))return;
     const {items,styles,name:title,isGlobal,description}=draft;
     notify('Saving…');
     const {preset}=await api(draft.id?'/'+draft.id:'',draft.id?'PATCH':'POST',{name:title,items,styles,isGlobal:!!isGlobal,description,enabled:true,expectedUpdatedAt:draft.id?draft.updatedAt:undefined});
     draft.id=preset.id;
     draft.updatedAt=preset.updatedAt;
     dirty=false;
     if(name==='publish'){
       try{await api('/'+preset.id+'/publish','POST',{expectedUpdatedAt:preset.updatedAt})}
       catch(error){await load(preset.id);throw Error('Draft saved. Publish failed. '+error.message)}
     }
     await load(preset.id);
     notify(name==='publish'?'Published':'Draft saved');
     return;
   }
   if(name==='history'||name==='delete'||name==='restore'){
     if(!draft.id)throw Error('Save a draft first.');
     const path='/'+draft.id;
     if(name==='history'){
       const data=await api(path+'/revisions');
       $('#mmHistory').innerHTML=data.revisions.map(r=>'<p><button class="admin-btn" data-action="restore" data-rev="'+esc(r.id)+'">Restore #'+esc(r.revision)+'</button> '+esc(r.summary)+' · '+esc(new Date(r.createdAt).toLocaleString())+'</p>').join('')||'No previous versions.';
       return;
     }
     if(name==='delete'){
       if(draft.usage?.canDelete===false)throw Error('Remove saved locations and widget assignments before deleting. Publish your changes first.');
       if(confirm('Delete '+draft.name+'?')){await api(path,'DELETE',{expectedUpdatedAt:draft.updatedAt});await load()}
     }else if(confirm('Replace this draft with the selected revision?')){
       await api(path+'/revisions/'+record+'/restore','POST',{expectedUpdatedAt:draft.updatedAt});
       await load(draft.id);notify('Restored to draft');
     }
     return;
   }
   const found=record&&locate(record);
   if(name==='add'||name==='child')$('#mmSearch').value='';
   if(name==='add')draft.items.push(empty());
   else if(found){
     const {item,index,items}=found;
     if(name==='shortcuts')await shortcuts(item);
     if(name==='child')(item.children??=[]).push(empty());
     if(name==='remove')items.splice(index,1);
     if(name==='up'||name==='down'){
       const to=index+(name==='up'?-1:1);
       if(to<0||to>=items.length)return;
       items.splice(to,0,...items.splice(index,1));
     }
   }
   $('#mmRows').innerHTML=draft.items.map(i=>row(i)).join('');
   filterLinks();mark();
   if(name==='add')$('#mmRows').lastElementChild?.scrollIntoView({block:'nearest'});
 }
 function mount(){
   if(root?.isConnected)return;
   const tab=document.querySelector('#production-navigationTab');
   if(!tab)return;
   root=document.createElement('section');root.id='menuManager';
   const legacy=document.createElement('details');
   legacy.innerHTML='<summary>Legacy production navigation · fallback</summary>';
   legacy.append(...tab.children);
   tab.append(root,legacy);
   root.innerHTML='<p id="mmStatus" role="status">Loading menus…</p>';
   root.oninput=e=>{
     if(e.target.id==='mmSearch'){filterLinks();return}
     const el=e.target,key=el.dataset.key;
     if(!key)return;
     const value=el.type==='checkbox'?el.checked:el.value;
     const id=el.closest('[data-item]')?.dataset.item;
     if(id)locate(id).item[key]=value;
     else if(key.startsWith('loc-'))draft.styles.locations=[...root.querySelectorAll('[data-key^="loc-"]:checked')].map(x=>x.dataset.key.slice(4));
     else if(Object.hasOwn(PortfolioMenus.defaults,key))draft.styles[key]=value;
     else draft[key]=value;
     mark();
   };
   root.onchange=e=>{
     if(e.target.id==='mmSet'){
       if(dirty&&!confirm('Discard unsaved edits?')){e.target.value=draft.id||'';return}
       const found=sets.find(m=>m.id===e.target.value);
       if(found)choose(found);
     }
     if(e.target.id==='mmDevice'){device=e.target.value;preview()}
   };
   root.onclick=async e=>{
     const jump=e.target.closest('[data-jump]');
     if(jump){
       const target=document.getElementById(jump.dataset.jump);
       target.scrollIntoView({block:'center'});
       target.focus({preventScroll:true});
       return;
     }
     const button=e.target.closest('[data-action]');
     if(!button||busy)return;
     busy=true;root.inert=true;
     try{await action(button.dataset.action,button.dataset.rev||button.closest('[data-item]')?.dataset.item)}
     catch(error){notify(error.message)}
     finally{
       root.inert=false;busy=false;
       if(['publish','save','new','copy','history','restore','delete','check','open','prior'].includes(button.dataset.action))$('#mmStatus').scrollIntoView({block:'nearest'});
     }
   };
   root.ondragstart=e=>{
     if(!e.target.matches('[draggable]'))return;
     drag=locate(e.target.closest('[data-item]').dataset.item);
     e.dataTransfer.setData('text/plain',drag.item.id);
   };
   root.ondragover=e=>{if(drag&&e.target.closest('[data-item]'))e.preventDefault()};
   root.ondragend=()=>{drag=null};
   root.ondrop=e=>{
     const target=e.target.closest('[data-item]');
     if(!target||!drag)return;
     e.preventDefault();
     const dest=locate(target.dataset.item);
     if(dest.items!==drag.items){notify('Drag between links at the same level.');return}
     dest.items.splice(dest.index,0,...drag.items.splice(drag.index,1));
     drag=null;render();mark();
   };
   window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue=''}});
   window.whenCmsWorkspaceReady(()=>load(new URLSearchParams(location.search).get('menuSet')).catch(err=>notify(err.message)));
 }
 document.addEventListener('click',event=>{
   if(event.target.closest('[data-open-menus]'))document.querySelector('.tab[data-tab="production-navigation"]')?.click();
 });
 window.MenuManager={mount};
})();
