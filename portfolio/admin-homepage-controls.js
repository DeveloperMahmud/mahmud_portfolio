/* Homepage proof controls and structured-module previews. Loaded after admin.js. */
const homepageProofDefaults=()=>({eyebrow:'HOW I WORK',heading:'Clear systems. Focused creative.',items:[{value:'05',label:'CREATIVE DISCIPLINES',detail:'Amazon, brand, web, motion and technical.'},{value:'01',label:'CONNECTED PROCESS',detail:'From a focused brief to production-ready delivery.'},{value:'READY',label:'STRUCTURED HANDOFF',detail:'Clear files, reusable systems and documented delivery.'}]});
const homepageCreativeLabDefaults=()=>({eyebrow:'TOOLS I BUILT / CREATIVE LAB',title:'Small tools for clearer creative work.',summary:'Explore practical concept tools for e-commerce visuals, creative planning and production workflows.',ctaLabel:'EXPLORE ALL TOOLS',ctaUrl:'/creative-lab',limit:3});
if(!defaultHomepage.some(item=>item[0]==='proof'))defaultHomepage.splice(2,0,['proof','How I Work / Proof Cards']);
if(!defaultHomepage.some(item=>item[0]==='creative_lab'))defaultHomepage.splice(5,0,['creative_lab','Creative Lab / Tools I Built']);
const homepageEditorRoutes={
 hero:{source:'Hero image & theme',description:'Customize the homepage hero image, crop, focal point, alt text, theme, copy and motion in one place.',tab:'homepage',target:'.hero-theme-manager',action:'CUSTOMIZE HERO',live:'/#top'},
 brands:{source:'Brands collection',description:'Manage client and brand records used by the homepage strip.',tab:'brands',action:'OPEN BRANDS',live:'/#top'},
 featured_slider:{source:'Slider Control + Projects',description:'Tune slider presentation here; each slide still comes from a published project.',tab:'maintenance',panel:'slider',target:'#maintenanceSlider',action:'OPEN SLIDER CONTROL',live:'/#special'},
 featured_case:{source:'Published project',description:'The cover, challenge and approach follow the selected public project.',tab:'projects',action:'OPEN PROJECTS',live:'/#featured-case'},
 before_after:{source:'Published project gallery',description:'Use gallery positions from the same project. Select real before and after images in that order.',tab:'projects',action:'OPEN PROJECTS',live:'/#before-after'},
 selected_work:{source:'Published Projects',description:'Homepage work cards are generated from project visibility, order and layout settings.',tab:'projects',action:'OPEN PROJECTS',live:'/#work'},
 creative_lab:{source:'Published Creative Lab catalog',description:'Teaser copy is editable; cards always come from published public Creative Lab records.',live:'/#creative-lab-teaser'},
 amazon:{source:'Amazon Site Module',description:'Edit the structured Amazon specialization copy without duplicating project data.',tab:'homepage',target:'#amazonConfig',action:'OPEN AMAZON SETTINGS',live:'/#amazon'},
 statement:{source:'Site Modules + Visual Studio',description:'Manage the supporting homepage statement and its placement from the canonical tools.',tab:'homepage',target:'#siteConfigForm',action:'OPEN SITE MODULES',studio:'/homepage-studio.html',live:'/#why-work'},
 capabilities:{source:'Capabilities Site Module',description:'Edit the cards and copy shown in the public capabilities section.',tab:'homepage',target:'#capabilitiesConfig',action:'OPEN CAPABILITIES',live:'/#services'},
 clients:{source:'Testimonials',description:'Manage client quotes and carousel presentation from the testimonial workspace.',tab:'maintenance',panel:'testimonials',target:'#maintenanceTestimonials',action:'OPEN TESTIMONIALS',live:'/#testimonials'},
 about:{source:'About Site Module',description:'Edit biography, CV and supporting About content in one canonical source.',tab:'homepage',target:'#aboutConfig',action:'OPEN ABOUT SETTINGS',live:'/#about'},
 contact:{source:'Site Settings + Lead Center',description:'Manage contact presentation here; submitted messages remain in Lead Center.',tab:'maintenance',panel:'site',target:'#maintenanceSite',action:'OPEN CONTACT SETTINGS',live:'/#contact'}
};
function homepageSourcePanel(section){const route=homepageEditorRoutes[section.key];if(!route)return'';return `<details class="homepage-source-editor"><summary>EDIT CONTENT & SETTINGS</summary><div class="homepage-source-card"><div><span>CONTENT SOURCE</span><strong>${esc(route.source)}</strong><p>${esc(route.description)}</p></div><div class="homepage-source-actions"><button class="admin-btn primary" type="button" data-home-editor="${esc(section.key)}">${esc(route.action)}</button>${route.studio?`<a class="admin-btn" href="${route.studio}" target="_blank" rel="noopener">OPEN VISUAL STUDIO ↗</a>`:''}<a class="admin-btn" href="${route.live}" target="_blank" rel="noopener">VIEW LIVE SECTION ↗</a></div></div></details>`}
function openHomepageEditor(key){const route=homepageEditorRoutes[key];if(!route)return;const tabButton=document.querySelector(`.side-btn.tab[data-tab="${route.tab}"]`);if(!tabButton||tabButton.hidden||tabButton.offsetParent===null){msg($('#homepageMsg'),'Your account role cannot open this content editor.');return}if(typeof window.openAdminTab==='function')window.openAdminTab(route.tab);else tabButton.click();setTimeout(()=>{if(route.panel)document.querySelector(`.maintenance-subtab[data-maintenance-tab="${route.panel}"]`)?.click();setTimeout(()=>{const target=document.querySelector(route.target);if(!target)return;target.scrollIntoView({behavior:'smooth',block:'start'});target.classList.add('homepage-editor-target');setTimeout(()=>target.classList.remove('homepage-editor-target'),1800)},route.panel?140:60)},40)}
function normalizeHomepageProof(section){section.config=section.config&&typeof section.config==='object'?section.config:{};const defaults=homepageProofDefaults();section.config.eyebrow=section.config.eyebrow||defaults.eyebrow;section.config.heading=section.config.heading||defaults.heading;section.config.items=Array.isArray(section.config.items)&&section.config.items.length?section.config.items:defaults.items.map(item=>({...item}));return section.config}
function normalizeHomepageCreativeLab(section){section.config=section.config&&typeof section.config==='object'?section.config:{};const defaults=homepageCreativeLabDefaults();for(const [key,value] of Object.entries(defaults))if(section.config[key]===undefined||section.config[key]===null||section.config[key]==='')section.config[key]=value;section.config.limit=Math.max(1,Math.min(6,Number(section.config.limit)||3));return section.config}
const homepageSourcePanelBase=homepageSourcePanel;
homepageSourcePanel=function(section){
 if(section.key!=='creative_lab')return homepageSourcePanelBase(section);
 const config=normalizeHomepageCreativeLab(section),index=homepageSections.indexOf(section);
 return `<details class="homepage-source-editor homepage-creative-lab-editor"><summary>EDIT CREATIVE LAB TEASER</summary><div class="homepage-source-card"><div><span>CONTENT SOURCE</span><strong>PUBLISHED CREATIVE LAB CATALOG</strong><p>Teaser copy is editable here. Cards always use the published catalog, so draft and private tools cannot leak.</p></div><div class="homepage-source-actions"><a class="admin-btn primary" href="/creative-lab" target="_blank" rel="noopener">OPEN CATALOG</a><a class="admin-btn" href="/#creative-lab-teaser" target="_blank" rel="noopener">VIEW LIVE SECTION</a></div></div><div class="homepage-proof-fields"><label>EYEBROW<input data-lab-field="eyebrow" data-home-index="${index}" value="${esc(config.eyebrow)}"></label><label>HEADING<input data-lab-field="title" data-home-index="${index}" value="${esc(config.title)}"></label><label class="full">SUMMARY<textarea data-lab-field="summary" data-home-index="${index}">${esc(config.summary)}</textarea></label><label>CTA LABEL<input data-lab-field="ctaLabel" data-home-index="${index}" value="${esc(config.ctaLabel)}"></label><label>CTA URL<input data-lab-field="ctaUrl" data-home-index="${index}" value="${esc(config.ctaUrl)}"></label><label>FEATURED CARD COUNT<input data-lab-field="limit" data-home-index="${index}" type="number" min="1" max="6" value="${config.limit}"></label></div><p class="notice">The server accepts internal paths or HTTPS CTA URLs and between one and six cards.</p></details>`;
};
function bindJourneyControls(root){
 const work=root.querySelector('[data-home-section="selected_work"]');
 const section=homepageSections.find(row=>row.key==='selected_work');
 if(work&&section){
   section.config ||= {};
   const field=document.createElement('label');
   field.className='form-label';
   field.textContent='PROJECTS PER FILTER';
   const limit=document.createElement('select');
   for(let n=1;n<=12;n++)limit.add(new Option(String(n),String(n)));
   limit.value=String(section.config.limit||6);
   limit.onchange=()=>{section.config.limit=Number(limit.value)};
   field.append(limit);
   work.append(field);
 }
 for(const key of ['featured_case','before_after']){
   const card=root.querySelector('[data-home-section="'+key+'"]');
   const row=homepageSections.find(item=>item.key===key);
   if(!card||!row)continue;
   row.config ||= {};
   function field(name,label,placeholder,numeric=false){
     const wrap=document.createElement('label'),input=document.createElement('input');
     wrap.className='form-label';wrap.textContent=label;
     if(numeric){input.type='number';input.min='1'}else input.maxLength=160;
     input.placeholder=placeholder;
     input.value=row.config[name]||'';
     input.oninput=()=>{row.config[name]=input.value.trim()};
     wrap.append(input);card.append(wrap);
   }
   field('projectSlug','Published project slug',key==='featured_case'?'round-powder-brush-amazon-premium-a-plus':'color-changing-lip-cheek-tint-amazon-premium-a-plus');
   if(key==='before_after'){
     field('beforeNumber','Before · gallery position (blank uses the Matcha Latte comparison)','1',true);
     field('afterNumber','After · gallery position','2',true);
   }
 }
 const faq=root.querySelector('[data-home-section="faq"]');
 const record=homepageSections.find(row=>row.key==='faq');
 if(!faq||!record)return;
 record.config ||= {};
 if(!Array.isArray(record.config.items))record.config.items=HomeStructure.questions.map(row=>({...row}));
 const items=record.config.items;
 const editor=document.createElement('details');
 editor.className='homepage-source-editor';
 editor.style.gridColumn='1 / -1';
 function draw(){
   editor.innerHTML='<summary>EDIT QUESTIONS & ANSWERS</summary>';
   items.forEach((row,i)=>{
     const group=document.createElement('fieldset');
     group.style.cssText='min-width:0;margin-block:14px;padding:16px;border:1px solid #ffffff26';
     for(const key of ['question','answer']){
       const label=document.createElement('label');
       label.className='form-label';
       label.textContent=(i+1)+' · '+key;
       const input=document.createElement(key==='answer'?'textarea':'input');
       input.value=row[key]||'';
       input.maxLength=key==='answer'?800:180;
       input.oninput=()=>{row[key]=input.value};
       label.append(input);group.append(label);
     }
     const actions=document.createElement('div');
     actions.className='admin-actions';
     for(const [text,offset] of [['Move up',-1],['Move down',1],['Remove',0]]){
       const button=document.createElement('button');
       button.type='button';button.className='admin-btn';button.textContent=text;
       button.disabled=i+offset<0||i+offset>=items.length;
       button.onclick=()=>{items.splice(i,1);if(offset)items.splice(i+offset,0,row);draw()};
       actions.append(button);
     }
     group.append(actions);editor.append(group);
   });
   const add=document.createElement('button');
   add.type='button';add.className='admin-btn';add.textContent='+ Add question';
   add.disabled=items.length>=10;
   add.onclick=()=>{items.push({question:'',answer:''});draw();editor.querySelector('fieldset:last-of-type input')?.focus()};
   editor.append(add);
 }
 draw();faq.append(editor);
}
function renderHomepage(){
 const root=$('#homepageSections');if(!root)return;homepageSections.forEach((x,i)=>x.sortOrder=i);
 root.innerHTML=homepageSections.map((x,i)=>{const proof=x.key==='proof'?normalizeHomepageProof(x):null;return `<article class="homepage-section-card ${proof?'is-proof-manager':''}" draggable="true" data-home-drag="${i}" data-home-section="${esc(x.key)}"><div class="homepage-section-identity"><span class="homepage-section-order">${String(i+1).padStart(2,'0')}</span><div><strong>${esc(x.label)}</strong><small>${esc(x.key)}${proof?` · ${proof.items.length} PROOF CARDS`:''}</small></div></div><label class="homepage-label-field"><span>SECTION LABEL</span><input data-home-label="${i}" value="${esc(x.label)}"></label><div class="homepage-section-actions"><label class="homepage-enabled-toggle"><input type="checkbox" data-home-enabled="${i}" ${x.enabled?'checked':''}><span>${x.enabled?'VISIBLE':'HIDDEN'}</span></label><div class="homepage-move-actions"><button type="button" class="admin-btn" data-home-up="${i}" aria-label="Move ${esc(x.label)} up">↑</button><button type="button" class="admin-btn" data-home-down="${i}" aria-label="Move ${esc(x.label)} down">↓</button></div></div>${proof?`<details class="homepage-proof-editor"><summary>EDIT HEADING & PROOF CARDS</summary><div class="homepage-proof-fields"><label>EYEBROW<input data-proof-field="eyebrow" data-home-index="${i}" value="${esc(proof.eyebrow)}"></label><label>HEADING<input data-proof-field="heading" data-home-index="${i}" value="${esc(proof.heading)}"></label></div><div class="homepage-proof-items">${proof.items.map((item,itemIndex)=>`<article draggable="true" data-proof-drag="${itemIndex}" data-home-index="${i}"><span>${String(itemIndex+1).padStart(2,'0')}</span><label>VALUE<input data-proof-item="value" data-home-index="${i}" data-proof-index="${itemIndex}" value="${esc(item.value||'')}"></label><label>LABEL<input data-proof-item="label" data-home-index="${i}" data-proof-index="${itemIndex}" value="${esc(item.label||'')}"></label><label>DETAIL<textarea data-proof-item="detail" data-home-index="${i}" data-proof-index="${itemIndex}">${esc(item.detail||'')}</textarea></label><div class="homepage-proof-item-actions"><button class="admin-btn" type="button" data-proof-up="${itemIndex}" data-home-index="${i}">↑</button><button class="admin-btn" type="button" data-proof-down="${itemIndex}" data-home-index="${i}">↓</button><button class="admin-btn danger" type="button" data-proof-remove="${itemIndex}" data-home-index="${i}">REMOVE</button></div></article>`).join('')}</div><div class="admin-actions"><button class="admin-btn" type="button" data-proof-add data-home-index="${i}">+ ADD PROOF CARD</button><a class="admin-btn" href="/homepage-studio.html" target="_blank" rel="noopener">OPEN VISUAL STUDIO ↗</a><a class="admin-btn" href="/page-studio.html" target="_blank" rel="noopener">USE PROOF WIDGET ↗</a></div></details>`:''}</article>`}).join('');
 root.querySelectorAll('[data-home-section]').forEach(card=>{const section=homepageSections.find(item=>item.key===card.dataset.homeSection);if(section&&section.key!=='proof')card.insertAdjacentHTML('beforeend',homepageSourcePanel(section))});
 root.querySelectorAll('[data-home-editor]').forEach(button=>button.addEventListener('click',()=>openHomepageEditor(button.dataset.homeEditor)));
 root.querySelectorAll('[data-home-label]').forEach(el=>el.addEventListener('input',()=>homepageSections[Number(el.dataset.homeLabel)].label=el.value));
 root.querySelectorAll('[data-home-enabled]').forEach(el=>el.addEventListener('change',()=>{const item=homepageSections[Number(el.dataset.homeEnabled)];item.enabled=el.checked;const state=el.closest('.homepage-enabled-toggle')?.querySelector('span');if(state)state.textContent=item.enabled?'VISIBLE':'HIDDEN'}));
 bindJourneyControls(root);
 const reopen=()=>root.querySelector('[data-home-section="proof"] details')?.setAttribute('open','');
 const move=(from,to)=>{
   const before=new Map([...root.children].map(card=>[card.dataset.homeSection,card.getBoundingClientRect().top]));
   const [item]=homepageSections.splice(from,1);
   homepageSections.splice(to,0,item);
   renderHomepage();
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
     for(const next of root.children){
       const delta=before.get(next.dataset.homeSection)-next.getBoundingClientRect().top;
       if(delta)next.animate([{transform:'translateY('+delta+'px)'},{transform:'translateY(0)'}],{duration:260,easing:'ease-out'});
     }
   }
   root.children[to]?.querySelector(to<from?'[data-home-up]':'[data-home-down]')?.focus({preventScroll:true});
 };
 root.querySelectorAll('[data-home-up]').forEach(el=>el.addEventListener('click',()=>{const i=Number(el.dataset.homeUp);if(i>0)move(i,i-1)}));root.querySelectorAll('[data-home-down]').forEach(el=>el.addEventListener('click',()=>{const i=Number(el.dataset.homeDown);if(i<homepageSections.length-1)move(i,i+1)}));
 root.querySelectorAll('[data-proof-field]').forEach(el=>el.addEventListener('input',()=>normalizeHomepageProof(homepageSections[Number(el.dataset.homeIndex)])[el.dataset.proofField]=el.value));
 root.querySelectorAll('[data-lab-field]').forEach(el=>el.addEventListener('input',()=>{const config=normalizeHomepageCreativeLab(homepageSections[Number(el.dataset.homeIndex)]);config[el.dataset.labField]=el.type==='number'?Math.max(1,Math.min(6,Number(el.value)||3)):el.value}));
 root.querySelectorAll('[data-proof-item]').forEach(el=>el.addEventListener('input',()=>normalizeHomepageProof(homepageSections[Number(el.dataset.homeIndex)]).items[Number(el.dataset.proofIndex)][el.dataset.proofItem]=el.value));
 root.querySelectorAll('[data-proof-add]').forEach(el=>el.addEventListener('click',()=>{const config=normalizeHomepageProof(homepageSections[Number(el.dataset.homeIndex)]);if(config.items.length<6)config.items.push({value:'NEW',label:'PROOF POINT',detail:'Add a short factual detail.'});renderHomepage();reopen()}));
 root.querySelectorAll('[data-proof-remove]').forEach(el=>el.addEventListener('click',()=>{const config=normalizeHomepageProof(homepageSections[Number(el.dataset.homeIndex)]);if(config.items.length>1)config.items.splice(Number(el.dataset.proofRemove),1);renderHomepage();reopen()}));
 root.querySelectorAll('[data-proof-up],[data-proof-down]').forEach(el=>el.addEventListener('click',()=>{const config=normalizeHomepageProof(homepageSections[Number(el.dataset.homeIndex)]),from=Number(el.dataset.proofUp??el.dataset.proofDown),to=el.hasAttribute('data-proof-up')?from-1:from+1;if(to>=0&&to<config.items.length)[config.items[to],config.items[from]]=[config.items[from],config.items[to]];renderHomepage();reopen()}));
 let draggedSection=null,draggedProof=null;
 root.querySelectorAll('[data-home-drag]').forEach(card=>{card.addEventListener('dragstart',event=>{if(event.target.closest('input,textarea,button,a,details,summary')){event.preventDefault();return}draggedSection=Number(card.dataset.homeDrag);card.classList.add('is-dragging');event.dataTransfer.effectAllowed='move'});card.addEventListener('dragend',()=>{draggedSection=null;card.classList.remove('is-dragging')});card.addEventListener('dragover',event=>{if(draggedSection===null||event.target.closest('[data-proof-drag]'))return;event.preventDefault();card.classList.add('is-drag-target')});card.addEventListener('dragleave',()=>card.classList.remove('is-drag-target'));card.addEventListener('drop',event=>{if(draggedSection===null||event.target.closest('[data-proof-drag]'))return;event.preventDefault();const target=Number(card.dataset.homeDrag);card.classList.remove('is-drag-target');if(target!==draggedSection){move(draggedSection,target)}})});
 root.querySelectorAll('[data-proof-drag]').forEach(card=>{card.addEventListener('dragstart',event=>{if(event.target.closest('input,textarea,button')){event.preventDefault();return}event.stopPropagation();draggedProof={home:Number(card.dataset.homeIndex),index:Number(card.dataset.proofDrag)};card.classList.add('is-dragging');event.dataTransfer.effectAllowed='move'});card.addEventListener('dragend',()=>{draggedProof=null;card.classList.remove('is-dragging')});card.addEventListener('dragover',event=>{if(!draggedProof||draggedProof.home!==Number(card.dataset.homeIndex))return;event.preventDefault();event.stopPropagation();card.classList.add('is-drag-target')});card.addEventListener('dragleave',()=>card.classList.remove('is-drag-target'));card.addEventListener('drop',event=>{if(!draggedProof||draggedProof.home!==Number(card.dataset.homeIndex))return;event.preventDefault();event.stopPropagation();const config=normalizeHomepageProof(homepageSections[draggedProof.home]),target=Number(card.dataset.proofDrag);card.classList.remove('is-drag-target');if(target!==draggedProof.index){const [item]=config.items.splice(draggedProof.index,1);config.items.splice(target,0,item);renderHomepage();reopen()}})});
}

const siteModulePreviewDefinitions=[['heroConfig','HERO'],['capabilitiesConfig','CAPABILITIES'],['navigationConfig','NAVIGATION'],['footerConfig','FOOTER'],['aboutConfig','ABOUT'],['amazonConfig','AMAZON'],['socialLinks','SOCIAL LINKS']];
function siteModuleValue(id){try{return JSON.parse($('#'+id)?.value||(['capabilitiesConfig','navigationConfig','socialLinks'].includes(id)?'[]':'{}'))}catch{return null}}
function renderSiteModulePreview(id='heroConfig',overrideValue){
 const canvas=$('#siteModulePreviewCanvas'),value=overrideValue===undefined?siteModuleValue(id):overrideValue,label=siteModulePreviewDefinitions.find(item=>item[0]===id)?.[1]||'MODULE';if(!canvas)return;$$('[data-site-module-preview]').forEach(button=>button.classList.toggle('active',button.dataset.siteModulePreview===id));if(value===null){canvas.innerHTML=`<div class="site-module-preview-error"><strong>${esc(label)}</strong><p>Fix the JSON syntax to restore this preview.</p></div>`;return}
 const list=Array.isArray(value)?value:[],object=value&&typeof value==='object'&&!Array.isArray(value)?value:{};const text=(...keys)=>keys.map(key=>object[key]).find(item=>typeof item==='string'&&item.trim())||'';
 if(id==='heroConfig')canvas.innerHTML=`<div class="module-preview-hero"><span>${esc(text('eyebrow')||'HERO')}</span><h3>${esc(text('leadText','heading')||'Homepage hero')}</h3><p>${esc(text('supportingCopy','description')||'Supporting copy appears here.')}</p><b>${esc(object.primaryCta?.label||'PRIMARY ACTION')}</b></div>`;
 else if(id==='capabilitiesConfig')canvas.innerHTML=`<div class="module-preview-grid"><header><span>CAPABILITIES</span><h3>${list.length||'0'} managed cards</h3></header>${list.slice(0,4).map((item,index)=>`<article><b>${String(index+1).padStart(2,'0')}</b><strong>${esc(item.title||item.name||'Capability')}</strong><p>${esc(item.description||item.text||'')}</p></article>`).join('')||'<p>No capability records yet.</p>'}</div>`;
 else if(id==='navigationConfig')canvas.innerHTML=`<div class="module-preview-nav"><strong>MH</strong><nav>${list.slice(0,6).map(item=>`<span>${esc(item.label||item.title||'LINK')}</span>`).join('')||'<span>FALLBACK NAVIGATION</span>'}</nav></div>`;
 else if(id==='socialLinks')canvas.innerHTML=`<div class="module-preview-social"><span>FIND ME ONLINE</span>${list.slice(0,8).map(item=>`<b>${esc(item.label||item.name||'SOCIAL')}</b>`).join('')||'<p>No social profiles configured.</p>'}</div>`;
 else canvas.innerHTML=`<div class="module-preview-copy"><span>${esc(label)}</span><h3>${esc(text('heading','title','eyebrow')||`${label} module`)}</h3><p>${esc(text('description','copy','shortIntro','longBio')||`${Object.keys(object).length} structured fields ready.`)}</p><small>${Array.isArray(value)?value.length:Object.keys(object).length} ITEMS / FIELDS</small></div>`;
}
document.addEventListener('site-module-preset-preview',event=>{const detail=event.detail||{};if(detail.target)renderSiteModulePreview(detail.target,detail.data)});
function ensureSiteModulePreview(){const form=$('#siteConfigForm');if(!form||$('#siteModulesWorkspace'))return;const section=form.parentElement,workspace=document.createElement('div'),editor=document.createElement('div'),preview=document.createElement('aside');workspace.id='siteModulesWorkspace';workspace.className='site-modules-workspace';editor.className='site-modules-editor';preview.className='site-module-preview';preview.innerHTML=`<div class="site-module-preview-head"><span>VISUAL PREVIEW</span><strong>See structured content before saving.</strong></div><div class="site-module-preview-tabs">${siteModulePreviewDefinitions.map(([id,label])=>`<button type="button" data-site-module-preview="${id}">${label}</button>`).join('')}</div><div id="siteModulePreviewCanvas" class="site-module-preview-canvas"></div><p>Preview is illustrative. The public theme keeps final typography and responsive rules.</p>`;section.insertBefore(workspace,form);editor.appendChild(form);workspace.append(editor,preview);$$('[data-site-module-preview]').forEach(button=>{button.addEventListener('click',()=>renderSiteModulePreview(button.dataset.siteModulePreview));button.addEventListener('mouseenter',()=>renderSiteModulePreview(button.dataset.siteModulePreview))});siteModulePreviewDefinitions.forEach(([id])=>$('#'+id)?.addEventListener('input',()=>{if($(`[data-site-module-preview="${id}"]`)?.classList.contains('active'))renderSiteModulePreview(id)}));renderSiteModulePreview()}
document.addEventListener('admin:siteconfigloaded',()=>setTimeout(ensureSiteModulePreview,0));
setTimeout(ensureSiteModulePreview,0);
const loadHomepageBase=loadHomepage;
loadHomepage=async function(){await loadHomepageBase();if(!homepageSections.some(item=>item.key==='proof'))homepageSections.splice(Math.min(2,homepageSections.length),0,{key:'proof',label:'How I Work / Proof Cards',enabled:true,sortOrder:2,config:homepageProofDefaults()});renderHomepage();ensureSiteModulePreview();renderSiteModulePreview()};
