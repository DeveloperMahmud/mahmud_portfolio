(()=>{'use strict';
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const api=async(path,options={})=>{const r=await fetch(path,{credentials:'include',cache:'no-store',headers:{'Content-Type':'application/json'},...options}),d=r.status===204?{}:await r.json().catch(()=>({}));if(!r.ok)throw new Error(typeof d.error==='string'?d.error:JSON.stringify(d.error||'Request failed'));return d};
const defaults=()=>[['WORK','/#work'],['AMAZON','/#amazon'],['JOURNAL','/blog.html'],['SERVICES','/#services'],['TOOLS','/#skills'],['ABOUT','/#about'],['WHY ME','/#why-work'],['CLIENTS','/#testimonials'],['CONTACT','/#contact'],["LET'S TALK \u2197",'/#contact','CTA']].map(([label,url,style='LINK'])=>({id:crypto.randomUUID(),label,url,style,enabled:true,newTab:false,desktop:true,mobile:true}));
const features=[['productionNavigation','PRODUCTION NAVIGATION','Use the visual menu on the existing public site.'],['analytics','ANALYTICS','Collect privacy-focused first-party events.','analyticsSalt'],['demoContent','ADMIN DEMO CONTENT','Allow authenticated demo preview content.'],['seoAudit','SEO AUDIT','Allow on-demand SEO audits.'],['imageOptimization','RESPONSIVE IMAGES','Use compact portfolio cards and Vercel image sizes where available. Turn off to use originals.'],['llmsTxt','LLMS.TXT','Publish the optional AI-readable content index.'],['backupExport','BACKUP EXPORT','Allow authenticated application backups.'],['motionIcons','MOTION ICONS','Render configured Lottie and SVG motion.'],['contactForm','CONTACT FORM','Accept and store public inquiries.'],['emailNotifications','EMAIL NOTIFICATIONS','Send inquiry notifications.','emailProvider'],['cvDownload','CV DOWNLOAD','Expose the CMS-managed CV.'],['socialLinks','SOCIAL LINKS','Show public social profiles.'],['testimonials','TESTIMONIALS','Show published client testimonials.'],['journal','JOURNAL','Show Journal links in managed navigation.'],['projectArchive','PROJECT ARCHIVE','Show Work archive links in managed navigation.']];
let nav={items:[],footer:{}},control=null;
function install(){const side=$('.admin-sidebar'),home=side?.querySelector('[data-tab="homepage"]');if(!home||$('#production-navigationTab'))return;home.insertAdjacentHTML('afterend','<button class="side-btn tab" data-tab="production-navigation">MENU MANAGER</button><button class="side-btn tab" data-tab="control-center">CONTROL CENTER</button>');$('#accountTab')?.insertAdjacentHTML('beforebegin',`<div id="production-navigationTab" class="hidden"><div class="system-head"><div><span class="kicker">PUBLIC SITE</span><h1>Production navigation.</h1><p class="notice">Customize the existing public site. Its hardcoded menu remains the automatic fallback.</p></div></div><div class="nav-admin-layout"><section class="panel"><div class="panel-heading-row"><div><h2>Menu links</h2><p class="notice">Use /#work-style URLs so links work from every route.</p></div><button class="admin-btn" id="navDefaults">LOAD SAFE DEFAULTS</button></div><div id="navItems" class="project-admin"></div><button class="admin-btn" id="navAdd">+ ADD LINK</button></section><aside class="panel nav-preview"><span class="kicker">RESPONSIVE PREVIEW</span><h2>Navigation preview</h2><div class="nav-preview-stage"><div class="nav-preview-bar"><strong>MH</strong><div id="navPreview" class="nav-preview-links"></div></div></div><label class="toggle-field"><input id="navSticky" type="checkbox"><span><strong>STICKY NAVIGATION</strong><small>Keep the header visible while scrolling.</small></span></label><p class="notice">Activate it from Control Center after previewing.</p></aside></div><div class="system-savebar"><span id="navState" class="notice">Changes are not live until saved.</span><button class="admin-btn primary" id="navSave">SAVE PRODUCTION NAVIGATION</button></div></div><div id="control-centerTab" class="hidden"><div class="system-head"><div><span class="kicker">RUNTIME FEATURES</span><h1>Control Center.</h1><p class="notice">Operational switches apply without redeploy. Secrets remain protected in Environment Variables.</p></div><button class="admin-btn" id="controlDefaults">RESTORE SAFE DEFAULTS</button></div><div id="dependencies" class="dependency-grid"></div><section class="panel"><div id="featureFlags" class="control-grid"></div></section><section class="panel" style="margin-top:16px"><div class="panel-heading-row"><div><span class="kicker">PAGE STUDIO</span><h2>Builder activation</h2><p class="notice">Routine Page Studio activation is managed here.</p></div></div><div id="studioFlags" class="control-grid"></div></section><div class="system-savebar"><span id="controlState" class="notice">Review switches before saving.</span><button class="admin-btn primary" id="controlSave">SAVE CONTROL CENTER</button></div></div>`);side.querySelectorAll('[data-tab="production-navigation"],[data-tab="control-center"]').forEach(b=>b.onclick=()=>window.openAdminTab?.(b.dataset.tab));$('#navAdd').onclick=()=>{nav.items.push({id:crypto.randomUUID(),label:'NEW LINK',url:'/',style:'LINK',enabled:true,newTab:false,desktop:true,mobile:true});renderNav()};$('#navDefaults').onclick=()=>{if(confirm('Load safe default links into the editor?')){nav.items=defaults();renderNav()}};$('#navSticky').onchange=e=>nav.footer.stickyNavigation=e.target.checked;$('#navSave').onclick=saveNav;$('#controlSave').onclick=saveControl;$('#controlDefaults').onclick=()=>{if(control&&confirm('Restore safe feature defaults in the editor?')){control.flags={...control.defaults};renderControl()}}}
function renderNav(){const root=$('#navItems');root.innerHTML=nav.items.map((x,i)=>`<article class="nav-item-editor" data-i="${i}"><label>LABEL<input data-field="label" value="${esc(x.label)}"></label><label>URL<input data-field="url" value="${esc(x.url)}"></label><label>STYLE<select data-field="style"><option ${x.style!=='CTA'?'selected':''}>LINK</option><option ${x.style==='CTA'?'selected':''}>CTA</option></select></label><div class="admin-actions"><button class="admin-btn" data-up>↑</button><button class="admin-btn" data-down>↓</button><button class="admin-btn danger" data-remove>REMOVE</button></div><div class="nav-item-options">${[['enabled','ENABLED'],['desktop','DESKTOP'],['mobile','MOBILE'],['newTab','NEW TAB']].map(([key,label])=>`<label><input type="checkbox" data-check="${key}" ${x[key]!==false&&!(key==='newTab'&&!x[key])?'checked':''}> ${label}</label>`).join('')}</div></article>`).join('')||'<p class="notice">No managed links. Fallback navigation will remain active.</p>';root.querySelectorAll('[data-i]').forEach(row=>{const i=Number(row.dataset.i),item=nav.items[i];row.querySelectorAll('[data-field]').forEach(input=>input.oninput=()=>{item[input.dataset.field]=input.value;preview()});row.querySelectorAll('[data-check]').forEach(input=>input.onchange=()=>{item[input.dataset.check]=input.checked;preview()});row.querySelector('[data-up]').onclick=()=>move(i,-1);row.querySelector('[data-down]').onclick=()=>move(i,1);row.querySelector('[data-remove]').onclick=()=>{nav.items.splice(i,1);renderNav()}});preview()}
function move(i,d){const n=i+d;if(n<0||n>=nav.items.length)return;[nav.items[i],nav.items[n]]=[nav.items[n],nav.items[i]];renderNav()}
function preview(){$('#navPreview').innerHTML=nav.items.filter(x=>x.enabled!==false&&x.desktop!==false).map(x=>`<span class="${x.style==='CTA'?'cta':''}">${esc(x.label)}</span>`).join('')||'<span>FALLBACK NAV</span>'}
async function importLiveNavigation(){try{const response=await fetch('/',{cache:'no-store'});if(!response.ok)throw new Error('Homepage unavailable');const doc=new DOMParser().parseFromString(await response.text(),'text/html'),links=[...doc.querySelectorAll('.desktop-nav a')];if(!links.length)return defaults();return links.map(link=>{const raw=link.getAttribute('href')||'/';return{id:crypto.randomUUID(),label:(link.textContent||'LINK').trim(),url:raw.startsWith('#')?'/'+raw:raw,style:link.classList.contains('nav-cta')?'CTA':'LINK',enabled:true,newTab:link.target==='_blank',desktop:true,mobile:true}})}catch{return defaults()}}
async function loadNav(){window.MenuManager?.mount();try{const s=(await api('/api/admin/maintenance/settings')).settings||{},saved=Array.isArray(s.navigationConfig)?structuredClone(s.navigationConfig):[];nav={items:saved,footer:s.footerConfig&&typeof s.footerConfig==='object'?structuredClone(s.footerConfig):{}};if(!nav.items.length){nav.items=await importLiveNavigation();$('#navState').textContent='Existing live menu imported as an unsaved draft. Review it, then save when ready.'}else{$('#navState').textContent='Saved production navigation loaded.'}$('#navSticky').checked=nav.footer.stickyNavigation!==false;renderNav()}catch(e){$('#navState').textContent=e.message}}
async function saveNav(){try{$('#navState').textContent='Saving…';await api('/api/admin/maintenance/site-config',{method:'PATCH',body:JSON.stringify({navigationConfig:nav.items,footerConfig:{...nav.footer,stickyNavigation:$('#navSticky').checked}})});$('#navState').textContent='Saved. Enable Production Navigation in Control Center when ready.'}catch(e){$('#navState').textContent=e.message}}
function card(key,title,text,on,dep,scope='flag'){const ready=!dep||control.dependencies[dep];
    if(key==='emailNotifications'&&!ready)return '<article class="control-card email-setup"><div><strong>Email notifications</strong><p>Delivery unavailable. Configure the sender and recipient before enabling notifications.</p><small>Saved preference: '+(on?'On':'Off')+'</small></div><button type="button" class="admin-btn" data-open-email>Review email</button></article>';
    return `<article class="control-card"><div><strong>${esc(title)}</strong><p>${esc(text)}</p>${ready?'':`<small>Required service is not configured.</small>`}</div><label class="control-switch"><input type="checkbox" role="switch" aria-label="${esc(title)}" data-${scope}="${key}" ${on&&ready?'checked':''} ${ready?'':'disabled'}><span></span></label></article>`}
function renderControl(){if(!control)return;if(control.assistant)control.assistant={enabled:true,model:'',tone:'WARM',instructions:'',maxOutputTokens:320,...(control.assistant||{})};$('#dependencies').innerHTML=Object.entries(control.dependencies).map(([k,v])=>`<div data-service="${esc(k)}" class="dependency-card ${v?'ready':''}"><strong>${esc(k.replace(/([A-Z])/g,' $1').toUpperCase())}</strong><span>${v?'CONFIGURED':'NOT CONFIGURED'}</span></div>`).join('');$('#featureFlags').innerHTML=features.map(([k,t,d,dep])=>card(k,t,d,control.flags[k],dep)).join('');const studio=[['cmsEnabled','PAGE STUDIO CMS','Allow authenticated editors to use the builder.'],['publicEnabled','PUBLIC CUSTOM PAGES','Serve explicitly published custom pages.'],['customPathsEnabled','CUSTOM TOP-LEVEL PATHS','Allow paths outside /pages/ while protecting reserved routes.']];$('#studioFlags').innerHTML=studio.map(([k,t,d])=>card(k,t,d,control.pageStudio[k],null,'studio')).join('');renderAssistantControls();document.querySelectorAll('[data-flag]').forEach(x=>x.onchange=()=>control.flags[x.dataset.flag]=x.checked);document.querySelectorAll('[data-studio]').forEach(x=>x.onchange=()=>control.pageStudio[x.dataset.studio]=x.checked)}
async function loadControl(){try{control=await api('/api/admin/maintenance/control-center');renderControl()}catch(e){$('#controlState').textContent=e.message}}
async function saveControl(){try{$('#controlState').textContent='Saving…';let assistant; if(control.assistant){const model=$('#assistantModel').value.trim();if(!/^[a-zA-Z0-9._-]*$/.test(model))throw new Error('Model override can use letters, numbers, dot, underscore and dash only.');assistant={...readLibrary(),enabled:$('#assistantEnabled')?.checked??control.assistant.enabled,model,tone:$('#assistantTone').value,knowledge:$('#assistantKnowledge').value.trim(),answerWords:Number($('#assistantWords').value),instructions:$('#assistantInstructions').value.trim(),maxOutputTokens:Number($('#assistantTokens').value)};}const d=await api('/api/admin/maintenance/control-center',{method:'PATCH',body:JSON.stringify({flags:control.flags,pageStudio:control.pageStudio,assistant})});control.flags=d.flags;control.pageStudio=d.pageStudio;control.assistant=d.assistant;renderControl();$('#controlState').textContent='Preferences saved. Features with missing services remain unavailable.'}catch(e){$('#controlState').textContent=e.message}}
window.loadProductionNavigation=loadNav;window.loadControlCenter=loadControl;install();
function renderAssistantControls(){
  let editor=$('#assistantControls');if(editor)editor.closest('.panel').hidden=!control.assistant;
  if(!control.assistant)return;
  if(!editor){$('#studioFlags').closest('.panel').insertAdjacentHTML('afterend','<section class="panel" style="margin-top:16px"><div class="panel-heading-row"><div><span class="kicker">ASK MH</span><h2>Public assistant</h2><p class="notice">Control presentation and response length. Gemini keys remain in protected Environment Variables.</p></div></div><div id="assistantControls" class="control-grid"></div></section>');editor=$('#assistantControls')}
  const ready=control.dependencies.assistantProvider===true;
  const status=ready
    ? cardAssistantSwitch(control.assistant.enabled)
    : `<article class="control-card email-setup"><div><strong>Assistant unavailable</strong><p>Gemini credentials are not configured. Add them in Vercel for this environment and redeploy.</p><small>Saved preference: ${control.assistant.enabled?'On':'Paused'}. It will apply once connected.</small></div></article>`;
  editor.innerHTML=status+`<article class="control-card assistant-settings" style="grid-column:1/-1;display:block"><div style="grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(max(200px,30%),100%),1fr));gap:14px"><label>MODEL OVERRIDE<input id="assistantModel" maxlength="80" pattern="[A-Za-z0-9._-]*" value="${esc(control.assistant.model)}" placeholder="Environment default"></label><label>TONE<select id="assistantTone"><option value="WARM">WARM</option><option value="CONCISE">CONCISE</option><option value="FORMAL">FORMAL</option></select></label><label>ANSWER TOKEN LIMIT<input id="assistantTokens" type="number" min="128" max="512" step="1" value="${Number(control.assistant.maxOutputTokens)||320}"></label><label>EDITORIAL DIRECTION<textarea id="assistantInstructions" maxlength="600" rows="4" placeholder="Optional focus or wording guidance. Do not paste secrets.">${esc(control.assistant.instructions)}</textarea></label><label>ANSWER LENGTH TARGET (WORDS)<input id="assistantWords" type="number" min="40" max="220" value="${Number(control.assistant.answerWords)||120}"></label><label style="grid-column:1/-1">PUBLIC KNOWLEDGE & FAQ<textarea id="assistantKnowledge" rows="8" maxlength="5000" placeholder="Services, project requirements, policies and FAQ">${esc(control.assistant.knowledge||'')}</textarea><output id="knowledgeCount"></output></label><small style="grid-column:1/-1">Visitors may receive these details in answers. Only enter public information.</small></div></article>`;$('#assistantTone').value=control.assistant.tone;
  const facts=$('#assistantKnowledge');
  facts.oninput=()=>$('#knowledgeCount').textContent=facts.value.length+' / 5000 characters';
  facts.oninput();
  renderLibrary(editor,control.assistant);
  const shortcut=$('#dependencies [data-service=assistantProvider]');
  if(shortcut){
    const button=document.createElement('button');button.type='button';button.className='admin-btn';button.textContent='Edit Ask MH';
    button.onclick=()=>{editor.scrollIntoView({block:'start'});facts.focus({preventScroll:true})};
    shortcut.append(button);
  }
  const save=document.createElement('button');save.type='button';save.className='admin-btn primary';save.textContent='Save Control Center settings';
  save.onclick=async()=>{save.disabled=true;await saveControl();save.disabled=false;
    const status=document.createElement('p');status.className='notice';status.setAttribute('role','status');status.textContent=$('#controlState').textContent;editor.querySelector('[role=status]')?.remove();editor.append(status)};
  editor.append(save);
}
function readLibrary(){
  const dailyLimit=Number($('#mhDailyLimit').value);
  if(!Number.isInteger(dailyLimit)||dailyLimit<1||dailyLimit>10000)throw Error('Choose a daily limit from 1 to 10,000.');
  const library=Array.from(document.querySelectorAll('#mhEntries details'),row=>({
    title:row.querySelector('[data-title]').value.trim(),body:row.querySelector('textarea').value.trim(),enabled:row.querySelector('input[type=checkbox]').checked
  }));
  if(library.some(x=>!x.title||!x.body))throw Error('Each knowledge entry needs a title and text. Remove unused entries.');
  return {dailyLimit,library};
}

async function readSource(file){
  if(file.size>5242880)throw Error('Choose a PDF or text file under 5 MB.');
  if(/\.(txt|md)$/i.test(file.name))return file.text();
  if(!/\.pdf$/i.test(file.name))throw Error('Choose a PDF, TXT or Markdown file.');
  const reader=await import('/vendor/pdf-reader/pdf.min.mjs');
  reader.GlobalWorkerOptions.workerSrc='/vendor/pdf-reader/pdf.worker.min.mjs';
  const task=reader.getDocument({data:await file.arrayBuffer(),useWorkerFetch:false,useSystemFonts:true,isEvalSupported:false});
  task.onPassword=()=>task.destroy();
  try{
    const pdf=await task.promise;
    let text='';
    for(let i=1;i<=Math.min(pdf.numPages,15)&&text.length<=3000;i++){
      const page=await pdf.getPage(i);
      text+=(await page.getTextContent()).items.map(x=>x.str||'').join(' ')+'\n';
      page.cleanup();
    }
    return text;
  }finally{await task.destroy()}
}

function renderLibrary(editor,config){
  const block=document.createElement('article');
  block.className='mh-library';
  block.innerHTML=`<style>
  .mh-library{grid-column:1/-1;display:grid;gap:16px;min-width:0;overflow-wrap:anywhere}
  .mh-library :is(details, .mh-meter){padding:16px;border:1px solid var(--line);border-radius:14px;background:#ffffff03;min-width:0}
  .mh-library summary{cursor:pointer;font-weight:600;line-height:1.5}
  .mh-library :is(label,p){display:block;margin:10px 0;font-size:14px;line-height:1.55}
  .mh-library :is(textarea,input:not([type=checkbox])){box-sizing:border-box;margin:5px 0;width:100%;padding:12px;background:#080c0a;color:inherit;border:1px solid var(--line);border-radius:9px;font:inherit;font-size:15px;line-height:1.5}
  .mh-library input[type=checkbox]{width:18px;height:18px;vertical-align:middle;accent-color:var(--lime)}
  .mh-library .mh-tools{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
  .mh-library .mh-counters{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(135px,100%),1fr))}
  .mh-library .mh-meter strong{display:block;font-size:26px;color:var(--lime)}
  #mhEntries,.mh-turns{display:grid;gap:10px;min-width:0}
  .mh-turns{max-height:440px;overflow:auto}
  </style><div><span class="kicker">ASK MH / SOURCES</span><h3>Knowledge base</h3>
  <p>Add up to 20 FAQ, CV or service entries. The four most relevant enabled entries can be shared with Gemini and visitors. Remove private details before saving.</p></div>
  <div class="mh-tools"><button type="button" class="admin-btn" data-new>Add entry</button><label>Import PDF, TXT or MD locally<input type="file" accept=".pdf,.txt,.md" data-file></label></div>
  <output aria-live="polite"></output><div id="mhEntries"></div>
  <label>Daily questions across the site (UTC)<input type="number" id="mhDailyLimit" min="1" max="10000" value="${config.dailyLimit??100}"></label>
  <div class="mh-tools"><h3>Usage & conversations</h3><button class="admin-btn" type="button" data-refresh>Refresh</button></div>
  <div data-report></div>`;
  editor.append(block);
  const entries=block.querySelector('#mhEntries'),note=block.querySelector('output');
  function add(item={},open=true){
    if(entries.children.length>=20){note.textContent='Remove an entry before adding another.';return}
    const row=document.createElement('details');
    row.open=open;
    row.innerHTML='<summary></summary><label>Topic or question<input data-title maxlength="120"></label><label>Public answer or extract<textarea rows="6" maxlength="3000"></textarea></label><label><input type="checkbox"> Use in answers</label><button type="button" class="admin-btn">Remove entry</button>';
    const title=row.querySelector('[data-title]'),toggle=row.querySelector('input[type=checkbox]');
    title.value=item.title||'';toggle.checked=item.enabled===true;
    row.querySelector('textarea').value=item.body||'';
    const rename=()=>row.querySelector('summary').textContent=(toggle.checked?'Active · ':'Off · ')+(title.value||'New entry');
    title.oninput=toggle.onchange=rename;rename();
    row.querySelector('button').onclick=()=>row.remove();
    entries.append(row);if(open){const input=block.querySelector('input[type=search]');if(input){input.value='';input.dispatchEvent(new Event('input'))}title.focus()}
  }
  (config.library||[]).forEach(item=>add(item,false));
  const search=document.createElement('input');
  search.type='search';search.placeholder='Search topics and answers';search.setAttribute('aria-label',search.placeholder);
  entries.before(search);
  const filterEntries=()=>{for(const row of entries.children)row.hidden=![...row.querySelectorAll('[data-title],textarea')].some(el=>el.value.toLowerCase().includes(search.value.trim().toLowerCase()))};
  search.oninput=filterEntries;
  block.querySelector('[data-new]').onclick=()=>add();
  block.querySelector('[data-file]').onchange=async event=>{
    const input=event.target,file=input.files[0];if(!file)return;
    input.disabled=true;note.textContent='Reading locally…';
    try{
      const text=(await readSource(file)).trim();
      if(!text)throw Error('No selectable text found. Paste a text version of the document.');
      note.textContent='Review this extract before enabling. Limited to the first 15 PDF pages and 3,000 characters.';
      add({title:file.name.slice(0,120),body:text.slice(0,3000)});
    }catch(e){note.textContent='Import failed. '+e.message}
    finally{input.value='';input.disabled=false}
  };
  const report=block.querySelector('[data-report]'),url='/api/admin/maintenance/assistant-insights';
  async function refresh(){
    report.textContent='Loading…';
    try{
      const data=await api(url);
      const counters=[['Used today',data.used+' / '+(config.dailyLimit??100)],['Answered',data.results.ANSWERED||0],['Failed',data.results.FAILED||0],['Provider limited',data.results.LIMITED||0],['Quote leads',data.leads],['Needs review · 30d',data.unresolved]];
      report.innerHTML=`<div class="mh-counters">${counters.map(([name,n])=>'<div class="mh-meter"><strong>'+esc(n)+'</strong>'+name+'</div>').join('')}</div><p>Site limit resets at midnight UTC. Provider quotas are separate. Key status shows the last observed response.</p>`+
        data.keys.map((k,i)=>'<p>'+(i?'Secondary':'Primary')+' · '+(!k.configured?'Not configured':k.last?esc(k.last.status)+' · '+esc(new Date(k.last.checkedAt).toLocaleString()):'Configured · No requests yet')+'</p>').join('')+
        '<p>Last 100 voluntarily shared turns from 30 days. Needs review includes errors and answers flagged by the model.</p><label><input type="checkbox"> Needs review only</label><div class="mh-turns"></div>';
      const list=report.querySelector('.mh-turns'),filter=report.querySelector('input');
      window.renderAiMeter?.(report,data.meter);
      const display=()=>{
        list.replaceChildren();
        for(const turn of data.turns.filter(t=>!filter.checked||t.unresolved)){
          const row=document.createElement('details');
          row.innerHTML='<summary>'+esc((turn.unresolved?'Review · ':'')+turn.question)+'</summary><p>'+esc(turn.answer||'No answer')+'</p><p>'+esc(new Date(turn.createdAt).toLocaleString())+' · Conversation '+esc(turn.thread.slice(0,8))+'</p><div class="mh-tools"><button type="button" class="admin-btn">Draft FAQ</button><button type="button" class="admin-btn">Delete turn</button></div>';
          const [draft,remove]=row.querySelectorAll('button');
          draft.onclick=()=>add({title:turn.question.slice(0,120),body:turn.answer});
          remove.onclick=async()=>{if(confirm('Delete this shared question and answer?'))try{await api(url+'/'+encodeURIComponent(turn.id),{method:'DELETE'});await refresh()}catch(e){note.textContent=e.message}};
          list.append(row);
        }
        if(!list.children.length)list.textContent='No shared questions in this view.';
      };
      filter.onchange=display;display();
    }catch{report.textContent='Usage data unavailable. Refresh to try again.'}
  }
  block.querySelector('[data-refresh]').onclick=refresh;refresh();
}
function cardAssistantSwitch(enabled){
  return `<article class="control-card"><div><strong>PUBLIC ASSISTANT</strong><p>Pause or resume public questions without removing provider credentials.</p></div><label class="control-switch"><input id="assistantEnabled" type="checkbox" role="switch" aria-label="Public assistant" ${enabled?'checked':''}><span></span></label></article>`;
}
})();
