(()=>{
  'use strict';
  let hero={},process={},statementEnvelope={},syncing=false,installed=false,heroPreviewTimer=0;
  const reducedMotionQuery=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const json=(id,fallback)=>{try{return JSON.parse(document.querySelector('#'+id)?.value||JSON.stringify(fallback))}catch{return fallback}};
  const TYPEWRITER_PRESETS={EDITORIAL:{typeSpeed:42,typeRandom:35,pause:2400,eraseSpeed:25,nextDelay:650,startDelay:220,loop:true},QUICK_CUT:{typeSpeed:22,typeRandom:12,pause:1650,eraseSpeed:14,nextDelay:280,startDelay:120,loop:true},CINEMATIC:{typeSpeed:68,typeRandom:38,pause:3600,eraseSpeed:34,nextDelay:900,startDelay:420,loop:true},TERMINAL:{typeSpeed:30,typeRandom:5,pause:2050,eraseSpeed:18,nextDelay:420,startDelay:160,loop:true},QUIET:{typeSpeed:50,typeRandom:18,pause:4200,eraseSpeed:30,nextDelay:1100,startDelay:300,loop:true}};
  const presetFor=config=>Object.entries(TYPEWRITER_PRESETS).find(([,preset])=>Object.entries(preset).every(([key,value])=>config?.[key]===value))?.[0]||'EDITORIAL';
  const heroDefaults=()=>({theme:'CINEMATIC',enabled:true,printLabel:'Selected work',printCount:'2',printMotion:'ONCE',eyebrow:'AMAZON A+ · E-COMMERCE · BRANDING · WEB',leadText:'I DESIGN',phrases:['BRANDS THAT SELL.'],typewriterPreset:'EDITORIAL',typewriterConfig:{preset:'EDITORIAL',...TYPEWRITER_PRESETS.EDITORIAL,phrases:['BRANDS THAT SELL.']},supportingCopy:'Creative design focused on Amazon, e-commerce and visual communication.',desktopImage:'/assets/hero-portrait.png',alt:'Mahmudul Hassan, creative designer',focalPoint:'50% 50%',badge:'MULTIDISCIPLINARY CREATIVE DESIGNER',role:'Creative designer based in Bangladesh',quote:'Creative thinking with technical precision and commercial clarity.',reviewCount:'50+',proofSuffix:'PROJECTS',rating:'FOCUSED CREATIVE PARTNERSHIPS',socialLabel:'FOLLOW MY WORK',socialItems:['BE','IN','DR'],spotlightLabel:'AVAILABLE FOR SELECT PROJECTS',accentColor:'#c6ff4c',showAward:true,showSpotlight:true,showSocial:true,showQuote:true,showProof:true,showTags:true,showTicker:true,tags:['Amazon A+','Brand Design','Web Design','Motion'],ticker:['Amazon Design','Brand Systems','Website Design','Creative Direction'],primaryCta:{label:'VIEW PORTFOLIO',url:'#work'},secondaryCta:{label:'HIRE ME',url:'#contact'}});
  const processDefaults=()=>({enabled:true,eyebrow:'04 / MY PROCESS',heading:'From first question to final delivery.',intro:'A clear, collaborative process that keeps every stage focused and easy to follow.',items:[{icon:'search',title:'Discover',description:'Understand the problem, audience and opportunity.'},{icon:'pencil',title:'Define',description:'Shape the brief, structure and creative direction.'},{icon:'code',title:'Design',description:'Build the visual system and key experiences.'},{icon:'rocket',title:'Refine',description:'Test, review and improve every important detail.'},{icon:'chart',title:'Deliver',description:'Prepare clear files, guidance and a useful handoff.'}]});
  const mergeHero=value=>{const merged={...heroDefaults(),...(value&&typeof value==='object'?value:{}),primaryCta:{...heroDefaults().primaryCta,...(value?.primaryCta||{})},secondaryCta:{...heroDefaults().secondaryCta,...(value?.secondaryCta||{})}};merged.typewriterPreset=value?.typewriterPreset||presetFor(value?.typewriterConfig||{});merged.typewriterConfig={preset:merged.typewriterPreset,...TYPEWRITER_PRESETS[merged.typewriterPreset],phrases:merged.phrases};return merged};
  const mergeProcess=value=>{const source=value?.process&&typeof value.process==='object'?value.process:value;return {...processDefaults(),connectorStyle:'WAVE_DASHED',...(source&&typeof source==='object'?source:{}),items:Array.isArray(source?.items)?source.items:processDefaults().items}};
  function write(){syncing=true;process.items=(process.items||[]).map((item,sortOrder)=>({...item,sortOrder}));hero.typewriterConfig={preset:hero.typewriterPreset||'EDITORIAL',...TYPEWRITER_PRESETS[hero.typewriterPreset||'EDITORIAL'],phrases:hero.phrases};document.querySelector('#heroConfig').value=JSON.stringify(hero,null,2);document.querySelector('#statementConfig').value=JSON.stringify({...statementEnvelope,process},null,2);document.querySelector('#heroConfig').dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#statementConfig').dispatchEvent(new Event('input',{bubbles:true}));syncing=false;renderPreviews()}
  function renderPreviews(){const heroPreview=document.querySelector('#heroThemePreview'),processPreview=document.querySelector('#processManagerPreview');if(heroPreview){const profile=hero.theme==='PROFILE',tags=hero.tags||[],socials=hero.socialItems||[];heroPreview.innerHTML=`<div class="is-${String(hero.theme).toLowerCase()}">${profile?`<i class="preview-person"><img src="${esc(hero.desktopImage||'')}" alt=""></i>${hero.showAward===false?'':`<span class="preview-award">${esc(hero.badge)}</span>`}${hero.showSpotlight===false?'':`<span class="preview-spotlight">${esc(hero.spotlightLabel)}</span>`}${hero.showSocial===false?'':`<span class="preview-social">${esc(hero.socialLabel)}<b>${socials.map(esc).join(' · ')}</b></span>`}${hero.showQuote===false?'':`<span class="preview-quote">“ ${esc(hero.quote)}</span>`}${hero.showProof===false?'':`<span class="preview-proof"><b>${esc(hero.reviewCount)} ${esc(hero.proofSuffix)}</b>${esc(hero.rating)}</span>`}${hero.showTags===false?'':`<span class="preview-tags">${tags.slice(0,4).map(tag=>`<b>${esc(tag)}</b>`).join('')}</span>`}<strong>${esc(hero.leadText)} <mark>${esc(hero.phrases?.[0]||'Mahmudul Hassan')}</mark></strong><em>${esc(hero.role)}</em>${hero.showTicker===false?'':`<span class="preview-ribbon">${(hero.ticker||[]).map(esc).join(' · ')}</span>`}`:`<i class="preview-cinematic-image"><img src="${esc(hero.desktopImage||'')}" alt=""></i><span>${esc(hero.badge||hero.eyebrow)}</span><strong>${esc(hero.leadText||'I DESIGN')}</strong><em>${esc(hero.phrases?.[0]||hero.supportingCopy||'Creative designer')}</em>`}<small>${esc(hero.theme)} · ${esc(hero.typewriterPreset||'EDITORIAL')} · ${hero.enabled===false?'HIDDEN':'ACTIVE'}</small></div>`;heroPreview.firstElementChild?.style.setProperty('--preview-accent',/^#[0-9a-f]{6}$/i.test(hero.accentColor||'')?hero.accentColor:'#c6ff4c')}if(processPreview)processPreview.innerHTML=process.items.filter(x=>x.enabled!==false).map((item,index)=>`<div><b>${esc(item.icon||String(index+1).padStart(2,'0'))}</b><span>${String(index+1).padStart(2,'0')}</span><strong>${esc(item.title)}</strong></div>`).join('')}
  const processIconPaths={search:'<circle cx="11" cy="11" r="6"></circle><path d="m16 16 4 4"></path>',pencil:'<path d="M4 20h4l11-11-4-4L4 16v4Z"></path><path d="m13.5 6.5 4 4"></path>',code:'<path d="m8 9-4 3 4 3"></path><path d="m16 9 4 3-4 3"></path><path d="m14 5-4 14"></path>',rocket:'<path d="M14 5c3-3 6-2 6-2s1 3-2 6l-5 5-4-4 5-5Z"></path><path d="m9 10-4 1-2 2 6 1"></path><path d="m13 14 1 6 2-2 1-4"></path><path d="M8 16c-2 0-3 1-3 3 2 0 3-1 3-3Z"></path>',chart:'<path d="M4 20V10"></path><path d="M10 20V4"></path><path d="M16 20v-7"></path><path d="M22 20H2"></path>',check:'<path d="m5 12 4 4L19 6"></path>'};
  const iconMarkup=(name,index)=>{const key=String(name||'').toLowerCase(),path=processIconPaths[key]||processIconPaths[['search','pencil','code','rocket','chart'][index]||'check'];return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`};
  function animateHeroPreview(){
    clearTimeout(heroPreviewTimer);const preview=document.querySelector('#heroThemePreview'),stage=preview?.firstElementChild;if(!stage)return;
    const phrases=(hero.phrases||[]).filter(Boolean),target=hero.theme==='PROFILE'?stage.querySelector('mark'):stage.querySelector('em');
    if(!target||!phrases.length)return;if(reducedMotionQuery?.matches){target.textContent=phrases[0];stage.classList.add('is-reduced-motion');return}stage.classList.add('is-live-preview');stage.insertAdjacentHTML('afterbegin','<i class="hero-preview-live-dot" aria-hidden="true"></i>');const preset=TYPEWRITER_PRESETS[hero.typewriterPreset]||TYPEWRITER_PRESETS.EDITORIAL;let phraseIndex=0,letter=0,removing=false;
    const tick=()=>{const text=phrases[phraseIndex%phrases.length];target.textContent=text.slice(0,letter);if(!removing&&letter<text.length){letter++;heroPreviewTimer=setTimeout(tick,preset.typeSpeed)}else if(!removing){removing=true;heroPreviewTimer=setTimeout(tick,Math.min(preset.pause,1500))}else if(letter>0){letter--;heroPreviewTimer=setTimeout(tick,preset.eraseSpeed)}else{removing=false;phraseIndex++;heroPreviewTimer=setTimeout(tick,preset.nextDelay)}};
    tick();
  }
  function renderHeroMediaSummary(){
    const url=String(hero.desktopImage||'').trim(),card=document.querySelector('#heroSelectedMediaCard'),image=document.querySelector('#heroSelectedMediaPreview'),name=document.querySelector('#heroSelectedMediaName'),view=document.querySelector('#heroSelectedMediaView');
    if(image){image.hidden=!url;if(url)image.src=url}
    if(card){card.disabled=!url;card.setAttribute('aria-label',url?'Open selected hero image in Media Library':'No hero image selected')}
    if(name)name.textContent=url?(decodeURIComponent(url.split('/').pop()?.split('?')[0]||url)):'No image selected';
    if(view){view.hidden=!url;if(url)view.href=url}
  }
  let cardProjects=[];
  function installPrintEditor(root){
    const style=window.heroCardStyle;
    if(!style)return;
    for(const slot of [0,1]){
      const details=document.createElement('details');
      details.dataset.printEditor=slot;
      details.innerHTML=`<summary>Card ${slot+1} · Artwork and position</summary>
        <div class="print-fields">
          <label>Custom image<input type="text" data-key="image" maxlength="2000" placeholder="/uploads/… or https://…"></label>
          <label>Corner icon<select data-key="icon"><option value="NONE">None</option><option value="STAR">✦ Star</option><option value="ARROW">↗ Arrow</option><option value="LAYERS">❖ Diamond</option></select></label>
          ${Object.entries(style.fields).map(([key,[label,min,max]])=>`<label>${label} <output></output><input type="range" data-key="${key}" min="${min}" max="${max}"></label>`).join('')}
          <button type="button" class="admin-btn">Reset card ${slot+1}</button>
        </div><small>Leave the image blank to use the project cover. Position is relative to the default layout.</small>`;
      const update=patch=>{
        const cards=[0,1].map(i=>({...style.defaults(i),...hero.printCards?.[i]}));
        cards[slot]={...cards[slot],...patch};
        hero.printCards=cards;
        write();
      };
      details.addEventListener('input',event=>{
        const input=event.target,key=input.dataset.key;
        if(!key)return;
        const value=input.type==='range'?input.valueAsNumber:input.value.trim();
        if(key==='image'){
          input.setCustomValidity(value&&!style.safeImage(value)?'Use a local image path or HTTPS URL.':'');
          if(!input.validity.valid){input.reportValidity();return}
        }
        update({[key]:value});
      });
      details.querySelector('button').onclick=()=>{
        details.querySelector('[data-key="image"]').setCustomValidity('');
        update(style.defaults(slot));
        syncPrintEditor(root,true);
      };
      root.insertBefore(details,root.querySelector('[data-print-preview]'));
    }
  }
  function syncPrintEditor(root,reset=false){
    for(const details of root.querySelectorAll('[data-print-editor]')){
      const slot=Number(details.dataset.printEditor);
      details.hidden=hero.showPrints===false||(slot===1&&hero.printCount==='1');
      const values={...window.heroCardStyle.defaults(slot),...hero.printCards?.[slot]};
      for(const input of details.querySelectorAll('[data-key]')){
        const key=input.dataset.key;
        input.disabled=details.hidden;
        if(reset||document.activeElement!==input&&!input.validity.customError){
          input.setCustomValidity('');
          input.value=values[key];
        }
        if(input.type==='range')input.previousElementSibling.value=input.value+(key==='rotation'?'°':key==='scale'?'%':'px');
      }
    }
  }
  function refreshCardPreview(){
    const root=document.querySelector('#heroPrintSettings');
    if(!root)return;
    syncPrintEditor(root);
    const available=[...cardProjects];
    const area=root.querySelector('[data-print-preview]');
    area.replaceChildren();
    area.style.gridTemplateColumns=hero.printCount==='1'?'minmax(0,1fr)':'repeat(2,minmax(0,1fr))';
    const label=document.createElement('strong');
    label.style.gridColumn='1/-1';
    label.textContent=hero.showPrints===false?'Cards hidden':hero.printLabel||'Selected work';
    area.append(label);
    for(const [index,select] of root.querySelectorAll('select[data-print-slot]').entries()){
      const id=hero[select.dataset.heroField]||'';
      if(id&&![...select.options].some(option=>option.value===id))select.add(new Option('Unavailable project · automatic fallback',id));
      select.value=id;
      select.disabled=index===1&&hero.printCount==='1';
      if(select.disabled||hero.showPrints===false||!available.length)continue;
      const chosen=available.findIndex(row=>String(row.id)===id);
      const reserveSecond=index===0&&hero.printCount!=='1'&&available.length>1&&String(available[0].id)===hero.printSecond;
      const [project]=available.splice(chosen<0?(reserveSecond?1:0):chosen,1);
      const img=document.createElement('img');
      img.alt=project.title;
      const cover=project.sliderThumbnail||project.sliderImage||project.homepageImage||project.coverImage||project.img;
      img.style.cssText='width:100%;aspect-ratio:1.45;object-fit:cover;border-radius:8px';
      const item=document.createElement('div');
      item.className='print-sample';
      if(window.heroCardStyle)window.heroCardStyle.apply(item,img,cover,hero.printCards?.[index],index);
      else img.src=cover;
      item.append(img,project.title);
      area.append(item);
    }
  }
  async function loadCardChoices(root){
    try{
      const response=await fetch('/api/public/projects',{cache:'no-store'});
      if(!response.ok)throw Error();
      const data=await response.json();
      cardProjects=data.projects.filter(p=>p.showOnHomepage!==false&&p.title&&(p.sliderThumbnail||p.sliderImage||p.homepageImage||p.coverImage||p.img))
        .sort((a,b)=>Number(!!b.featured)-Number(!!a.featured));
      for(const select of root.querySelectorAll('select[data-print-slot]')){
        select.replaceChildren(new Option('Automatic',''));
        for(const project of cardProjects)select.add(new Option(project.title,project.id));
      }
      refreshCardPreview();
    }catch{
      root.querySelector('[data-print-status]').textContent='Could not load project choices. Existing selections are preserved.';
    }
  }
  const renderStaticPreviews=renderPreviews;
  renderPreviews=function(){
    refreshCardPreview();renderStaticPreviews();document.querySelector('#heroThemePreview')?.firstElementChild?.style.setProperty('--preview-focal',hero.focalPoint||'50% 50%');renderHeroMediaSummary();animateHeroPreview();
    const preview=document.querySelector('#processManagerPreview');if(!preview)return;
    preview.dataset.connector=process.connectorStyle||'WAVE_DASHED';
    preview.innerHTML=process.items.filter(item=>item.enabled!==false).map((item,index)=>`<div class="process-preview-step"><b>${iconMarkup(item.icon,index)}</b><span>${String(index+1).padStart(2,'0')}</span><strong>${esc(item.title)}</strong></div>`).join('');
  };
  reducedMotionQuery?.addEventListener?.('change',()=>renderPreviews());
  function renderProcess(){
    const root=document.querySelector('#processManagerList');if(!root)return;
    const connector=document.querySelector('#processConnectorStyle');if(connector)connector.value=process.connectorStyle||'WAVE_DASHED';
    root.innerHTML=process.items.map((item,index)=>`<article><header><span>${String(index+1).padStart(2,'0')}</span><strong>${esc(item.title||'Process step')}</strong><div><button type="button" class="admin-btn" data-process-up="${index}">↑</button><button type="button" class="admin-btn" data-process-down="${index}">↓</button><button type="button" class="admin-btn danger" data-process-remove="${index}">REMOVE</button></div></header><div><label>ICON STYLE<input data-process-field="icon" data-index="${index}" value="${esc(item.icon||'')}" list="processIconOptions" placeholder="search / pencil / code / rocket / chart"><small>Use search, pencil, code, rocket, chart or a custom symbol.</small></label><label>STEP TITLE<input data-process-field="title" data-index="${index}" value="${esc(item.title||'')}"></label><label class="wide">DESCRIPTION<textarea data-process-field="description" data-index="${index}">${esc(item.description||'')}</textarea></label><label class="theme-check"><input type="checkbox" data-process-enabled="${index}" ${item.enabled===false?'':'checked'}> VISIBLE</label></div></article>`).join('')+'<datalist id="processIconOptions"><option value="search"><option value="pencil"><option value="code"><option value="rocket"><option value="chart"><option value="check"></datalist>';
    root.querySelectorAll('[data-process-field]').forEach(node=>node.oninput=()=>{process.items[Number(node.dataset.index)][node.dataset.processField]=node.value;write()});
    root.querySelectorAll('[data-process-enabled]').forEach(node=>node.onchange=()=>{process.items[Number(node.dataset.processEnabled)].enabled=node.checked;write()});
    root.querySelectorAll('[data-process-remove]').forEach(node=>node.onclick=()=>{process.items.splice(Number(node.dataset.processRemove),1);write();renderProcess()});
    const move=(from,to)=>{if(to<0||to>=process.items.length)return;[process.items[from],process.items[to]]=[process.items[to],process.items[from]];write();renderProcess()};
    root.querySelectorAll('[data-process-up]').forEach(node=>node.onclick=()=>move(Number(node.dataset.processUp),Number(node.dataset.processUp)-1));root.querySelectorAll('[data-process-down]').forEach(node=>node.onclick=()=>move(Number(node.dataset.processDown),Number(node.dataset.processDown)+1));renderPreviews();
  }
  function bindHero(){document.querySelectorAll('[data-hero-theme]').forEach(node=>node.onchange=()=>{if(node.checked){hero.theme=node.dataset.heroTheme;write();bindHero()}});document.querySelectorAll('[data-hero-field]').forEach(node=>node.oninput=()=>{hero[node.dataset.heroField]=node.value;write()});document.querySelectorAll('[data-hero-list]').forEach(node=>node.oninput=()=>{hero[node.dataset.heroList]=node.value.split(/,|\n/).map(x=>x.trim()).filter(Boolean);write()});document.querySelectorAll('[data-hero-toggle]').forEach(node=>node.onchange=()=>{hero[node.dataset.heroToggle]=node.checked;write()});const typewriter=document.querySelector('#heroTypewriterPreset');if(typewriter)typewriter.onchange=()=>{hero.typewriterPreset=typewriter.value;write()};document.querySelectorAll('[data-hero-cta]').forEach(node=>node.oninput=()=>{const [group,key]=node.dataset.heroCta.split('.');hero[group]??={};hero[group][key]=node.value;write()});const enabled=document.querySelector('#heroThemeEnabled');if(enabled)enabled.onchange=()=>{hero.enabled=enabled.checked;write()}}
  async function uploadHero(file){const status=document.querySelector('#heroThemeUploadStatus');if(!file)return;try{status.textContent='Uploading image…';const response=await fetch('/api/admin/media/upload',{method:'POST',credentials:'include',headers:{'Content-Type':file.type,'X-Filename':file.name},body:file}),data=await response.json();if(!response.ok)throw new Error(data.error||'Upload failed');hero.desktopImage=data.publicUrl;document.querySelector('[data-hero-field="desktopImage"]').value=data.publicUrl;write();status.textContent='Image uploaded. Save Site Modules to publish.'}catch(error){status.textContent=error.message}}
  function installHeroMediaManager(heroManager){
    if(!heroManager||heroManager.querySelector('.hero-media-manager'))return;
    const panel=document.createElement('section');panel.className='hero-media-manager';panel.innerHTML='<div class="hero-media-manager-head"><div><span class="kicker">HERO MEDIA</span><h4>Choose, upload and manage the homepage image</h4><p>Select an existing Media Library asset or upload a new image. The selected image remains a draft until Site Modules is saved.</p></div></div><button type="button" class="hero-selected-media" id="heroSelectedMediaCard"><span class="hero-selected-media-thumb"><img id="heroSelectedMediaPreview" alt="" hidden></span><span><strong>SELECTED HERO IMAGE</strong><small id="heroSelectedMediaName">No image selected</small><em>OPEN IN MEDIA LIBRARY ↗</em></span></button><div class="hero-media-manager-fields"></div><div class="hero-media-manager-actions"><a class="admin-btn" id="heroSelectedMediaView" href="#" target="_blank" rel="noopener" hidden>VIEW IMAGE FILE ↗</a></div>';
    heroManager.querySelector('.hero-theme-options')?.insertAdjacentElement('afterend',panel);
    const fields=panel.querySelector('.hero-media-manager-fields'),actions=panel.querySelector('.hero-media-manager-actions');
    ['desktopImage','alt','focalPoint'].forEach(field=>{const label=document.querySelector(`[data-hero-field="${field}"]`)?.closest('label');if(label)fields.append(label)});
    const uploadLabel=document.querySelector('#heroThemeImageUpload')?.closest('label');if(uploadLabel){uploadLabel.childNodes[0].textContent='UPLOAD NEW IMAGE';actions.prepend(uploadLabel)}
    panel.querySelector('#heroSelectedMediaCard').onclick=()=>{const url=String(hero.desktopImage||'').trim();if(!url)return;if(typeof window.openAdminMediaLibrary==='function')window.openAdminMediaLibrary(url);else window.openAdminTab?.('media')};
    renderHeroMediaSummary();
  }
  function install(){
    if(!document.querySelector('script[data-homepage-extras]')){const extras=document.createElement('script');extras.src='/admin-homepage-extras.js?v=20261122-hero-media-1';extras.defer=true;extras.dataset.homepageExtras='true';document.head.appendChild(extras)}
    if(installed||!document.querySelector('#siteConfigForm')||!document.querySelector('#heroConfig'))return;installed=true;const form=document.querySelector('#siteConfigForm'),heroLabel=document.querySelector('#heroConfig').closest('label');
    if(!document.querySelector('#statementConfig')){const label=document.createElement('label');label.innerHTML='PROCESS CONFIG<textarea id="statementConfig" rows="8">{}</textarea>';heroLabel.insertAdjacentElement('afterend',label)}
    const statementLabel=document.querySelector('#statementConfig').closest('label'),heroManager=document.createElement('section');heroManager.className='hero-theme-manager';heroManager.innerHTML=`<div class="theme-manager-head"><div><span class="kicker">HOMEPAGE HERO THEMES</span><h3>Choose one active hero style</h3><p>Select Profile Showcase for the reference-inspired composition. Each surrounding element can be edited or hidden independently.</p></div><label class="theme-check"><input id="heroThemeEnabled" type="checkbox"> SHOW HERO</label></div><div class="hero-theme-options"><label><input type="radio" name="heroTheme" data-hero-theme="CINEMATIC"><span><b>THEME 01</b><strong>Cinematic dark</strong><small>Current full-image portfolio hero</small></span></label><label><input type="radio" name="heroTheme" data-hero-theme="PROFILE"><span><b>THEME 02</b><strong>Profile showcase</strong><small>Centered portrait, side content, proof, tags and ribbon</small></span></label></div><div class="hero-theme-preview-actions"><a class="admin-btn" href="/?hero-theme=CINEMATIC" target="_blank" rel="noopener">VIEW CINEMATIC ↗</a><a class="admin-btn primary" href="/?hero-theme=PROFILE" target="_blank" rel="noopener">VIEW PROFILE SHOWCASE ↗</a><small>Save Site Modules first to preview the latest content.</small></div><div class="hero-theme-layout"><div class="hero-theme-fields"><label>TOP BADGE<input data-hero-field="badge"></label><label>LEAD TEXT<input data-hero-field="leadText"></label><label>NAME / ROTATING HEADLINES<textarea data-hero-list="phrases"></textarea></label><label>ROLE / LOCATION<input data-hero-field="role"></label><label class="wide">SUPPORTING COPY<textarea data-hero-field="supportingCopy"></textarea></label><label class="wide">RIGHT-SIDE QUOTE<textarea data-hero-field="quote"></textarea></label><label>UPPER-RIGHT SPOTLIGHT<input data-hero-field="spotlightLabel"></label><label>LEFT SOCIAL LABEL<input data-hero-field="socialLabel"></label><label>SOCIAL SHORT LABELS<input data-hero-list="socialItems"></label><label>PROOF NUMBER<input data-hero-field="reviewCount"></label><label>PROOF SUFFIX<input data-hero-field="proofSuffix"></label><label>PROOF LABEL<input data-hero-field="rating"></label><label>RIGHT-SIDE TAGS<input data-hero-list="tags"></label><label>BOTTOM RIBBON ITEMS<input data-hero-list="ticker"></label><label>ACCENT COLOR<input data-hero-field="accentColor" type="color"></label><div class="profile-element-toggles wide"><strong>PROFILE ELEMENT VISIBILITY</strong>${[['showAward','TOP BADGE'],['showSpotlight','UPPER-RIGHT SPOTLIGHT'],['showSocial','LEFT SOCIALS'],['showQuote','RIGHT QUOTE'],['showProof','LEFT PROOF'],['showTags','RIGHT TAGS'],['showTicker','BOTTOM RIBBON']].map(([key,label])=>`<label class="theme-check"><input type="checkbox" data-hero-toggle="${key}"> ${label}</label>`).join('')}</div><label>HERO IMAGE URL<input data-hero-field="desktopImage"></label><label>ALT TEXT<input data-hero-field="alt"></label><label>FOCAL POINT<input data-hero-field="focalPoint" placeholder="50% 50%"></label><label>UPLOAD / SELECT IMAGE<input id="heroThemeImageUpload" type="file" accept="image/*"><small id="heroThemeUploadStatus">Uploads stay draft until saved.</small></label><label>PRIMARY CTA LABEL<input data-hero-cta="primaryCta.label"></label><label>PRIMARY CTA URL<input data-hero-cta="primaryCta.url"></label><label>SECONDARY CTA LABEL<input data-hero-cta="secondaryCta.label"></label><label>SECONDARY CTA URL<input data-hero-cta="secondaryCta.url"></label></div><aside><span>LIVE HERO PREVIEW</span><div id="heroThemePreview"></div></aside></div>`;heroLabel.insertAdjacentElement('beforebegin',heroManager);
    const typewriterLabel=document.createElement('label');typewriterLabel.innerHTML='TYPEWRITER MOTION<select id="heroTypewriterPreset"><option value="EDITORIAL">EDITORIAL — Balanced</option><option value="QUICK_CUT">QUICK CUT — Fast</option><option value="CINEMATIC">CINEMATIC — Slow</option><option value="TERMINAL">TERMINAL — Precise</option><option value="QUIET">QUIET — Spacious</option></select><small class="field-hint">Saved with this hero. It replaces the legacy typewriter setting.</small>';document.querySelector('[data-hero-list="phrases"]')?.closest('label')?.insertAdjacentElement('afterend',typewriterLabel);const advanced=document.createElement('details');advanced.className='theme-json-advanced';advanced.innerHTML='<summary>ADVANCED HERO JSON</summary>';heroLabel.insertAdjacentElement('beforebegin',advanced);advanced.append(heroLabel);
    const processManager=document.createElement('section');processManager.className='process-manager';processManager.innerHTML=`<div class="theme-manager-head"><div><span class="kicker">MY PROCESS SECTION</span><h3>Workflow steps</h3><p>Edit the section heading and every step. Reorder or hide individual steps without deleting them.</p></div><button class="admin-btn primary" id="addProcessStep" type="button">+ ADD STEP</button></div><div class="process-manager-settings"><label class="theme-check"><input id="processEnabled" type="checkbox"> SHOW SECTION</label><label>EYEBROW<input id="processEyebrowAdmin"></label><label>HEADING<input id="processHeadingAdmin"></label><label>INTRO<textarea id="processIntroAdmin"></textarea></label></div><div class="process-manager-layout"><div id="processManagerList"></div><aside><span>LAYOUT PREVIEW</span><div id="processManagerPreview"></div></aside></div>`;statementLabel.insertAdjacentElement('beforebegin',processManager);const processAdvanced=document.createElement('details');processAdvanced.className='theme-json-advanced';processAdvanced.innerHTML='<summary>ADVANCED PROCESS JSON</summary>';statementLabel.insertAdjacentElement('beforebegin',processAdvanced);processAdvanced.append(statementLabel);
    document.querySelector('#heroThemeImageUpload').onchange=event=>uploadHero(event.target.files?.[0]);document.querySelector('#openHomepageHeroManager')?.addEventListener('click',()=>{document.querySelector('.side-btn[data-tab="homepage"]')?.click();setTimeout(()=>heroManager.scrollIntoView({behavior:'smooth',block:'start'}),80)});document.querySelector('#addProcessStep').onclick=()=>{process.items.push({icon:'search',title:'New step',description:'Describe this stage.',enabled:true});write();renderProcess()};
    const connectorSelect=document.createElement('label');connectorSelect.innerHTML='CONNECTOR PRESET<select id="processConnectorStyle"><option value="DOTTED">DOTTED JOURNEY</option><option value="WAVE_DASHED">WAVY DASHED</option><option value="SOFT_ARC">SOFT ARCS</option><option value="STRAIGHT_DASHED">STRAIGHT DASHED</option><option value="ZIGZAG">ZIGZAG</option><option value="LOOP">FLOWING LOOPS</option></select><small>Premade SVG stroke snippets; mobile uses a clean dotted vertical path.</small>';document.querySelector('#processEnabled')?.closest('label')?.insertAdjacentElement('afterend',connectorSelect);connectorSelect.querySelector('select').onchange=event=>{process.connectorStyle=event.target.value;write()};
    ['processEyebrowAdmin','processHeadingAdmin','processIntroAdmin'].forEach(id=>document.querySelector('#'+id).oninput=event=>{process[{processEyebrowAdmin:'eyebrow',processHeadingAdmin:'heading',processIntroAdmin:'intro'}[id]]=event.target.value;write()});document.querySelector('#processEnabled').onchange=event=>{process.enabled=event.target.checked;write()};
    form.addEventListener('submit',async event=>{event.preventDefault();event.stopImmediatePropagation();try{write();const payload={};['heroConfig','capabilitiesConfig','statementConfig','navigationConfig','footerConfig','aboutConfig','amazonConfig','socialLinks'].forEach(key=>payload[key]=json(key,['capabilitiesConfig','navigationConfig','socialLinks'].includes(key)?[]:{}));const response=await fetch('/api/admin/maintenance/site-config',{method:'PATCH',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(typeof data.error==='string'?data.error:'Could not save homepage hero controls.');document.querySelector('#siteConfigMsg').className='success';document.querySelector('#siteConfigMsg').textContent='Hero image, typewriter, theme and site modules saved atomically from one control.'}catch(error){document.querySelector('#siteConfigMsg').className='error';document.querySelector('#siteConfigMsg').textContent=error.message}},true);
    const floating=document.createElement('fieldset');
    floating.id='heroPrintSettings';
    floating.style.cssText='min-width:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(195px,100%),1fr));gap:16px;border:1px solid var(--line);border-radius:12px;padding:18px;margin:18px 0';
    floating.innerHTML=`<legend>Floating project cards</legend>
      <p style="grid-column:1/-1">Uses homepage projects with images, prioritising featured work. Each card opens its project.</p>
      <label>Card label<input data-hero-field="printLabel" maxlength="32"></label>
      <label>Cards<select data-hero-field="printCount"><option value="2">Two projects</option><option value="1">One project</option></select></label>
      <label>Movement<select data-hero-field="printMotion"><option value="ONCE">Float once</option><option value="STILL">Still</option><option value="SLOW">Slow drift</option></select></label>
      <label>First project<select data-print-slot data-hero-field="printFirst"><option value="">Automatic</option></select></label>
      <label>Second project<select data-print-slot data-hero-field="printSecond"><option value="">Automatic</option></select></label>
      <div style="grid-column:1/-1;display:flex;flex-wrap:wrap;gap:12px"><label class="theme-check" style="flex:1 1 180px"><input type="checkbox" data-hero-toggle="showPrints"> Show cards</label>
      <label class="theme-check" style="flex:1 1 180px"><input type="checkbox" data-hero-toggle="showMobilePrints"> Show on mobile</label></div>
      <small data-print-status style="grid-column:1/-1">If a selection becomes unavailable or repeats, the next eligible project fills its place.</small>
      <div data-print-preview style="grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;max-width:420px"></div>`;
    heroManager.append(floating);installPrintEditor(floating);loadCardChoices(floating);
    installHeroMediaManager(heroManager);hydrate();window.whenCmsWorkspaceReady(()=>fetch('/api/admin/maintenance/settings',{credentials:'include',cache:'no-store'}).then(response=>response.ok?response.json():null).then(data=>{if(data?.settings)hydrate(data.settings)}).catch(()=>{}));
  }
  function hydrate(settings){const stored=settings?.heroConfig||json('heroConfig',{}),source={...stored},statementSource=settings?.statementConfig||json('statementConfig',{});statementEnvelope=statementSource&&typeof statementSource==='object'?{...statementSource}:{};if(!stored?.desktopImage&&settings?.heroImage)source.desktopImage=settings.heroImage;if(!stored?.leadText&&settings?.heroLeadText)source.leadText=settings.heroLeadText;if(!Array.isArray(stored?.phrases)&&Array.isArray(settings?.heroTypewriterPhrases))source.phrases=settings.heroTypewriterPhrases;if(!stored?.typewriterConfig&&settings?.typewriterConfig)source.typewriterConfig=settings.typewriterConfig;hero=mergeHero(source);process=mergeProcess(statementSource);document.querySelector('#heroConfig').value=JSON.stringify(hero,null,2);document.querySelector('#statementConfig').value=JSON.stringify({...statementEnvelope,process},null,2);document.querySelectorAll('[data-hero-theme]').forEach(node=>node.checked=node.dataset.heroTheme===hero.theme);document.querySelector('#heroThemeEnabled').checked=hero.enabled!==false;document.querySelectorAll('[data-hero-field]').forEach(node=>node.value=hero[node.dataset.heroField]||'');document.querySelectorAll('[data-hero-list]').forEach(node=>node.value=(hero[node.dataset.heroList]||[]).join(', '));document.querySelectorAll('[data-hero-toggle]').forEach(node=>node.checked=hero[node.dataset.heroToggle]!==false);document.querySelectorAll('[data-hero-cta]').forEach(node=>{const [group,key]=node.dataset.heroCta.split('.');node.value=hero[group]?.[key]||''});const typewriter=document.querySelector('#heroTypewriterPreset');if(typewriter)typewriter.value=hero.typewriterPreset;document.querySelector('#processEnabled').checked=process.enabled!==false;document.querySelector('#processEyebrowAdmin').value=process.eyebrow||'';document.querySelector('#processHeadingAdmin').value=process.heading||'';document.querySelector('#processIntroAdmin').value=process.intro||'';bindHero();renderProcess();renderPreviews()}
  document.addEventListener('admin:siteconfigloaded',event=>{install();hydrate(event.detail?.settings||{})});if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
