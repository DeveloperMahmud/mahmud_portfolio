(()=>{'use strict';
function sectionPalette(data){
  if(data.visualStyle==='SOFT_FUTURE'&&data.backgroundColor==='#f1f0eb'&&data.textColor==='#111714'){
    return {accentColor:data.accentColor==='#225c4b'?'':data.accentColor};
  }
  return data;
}
const selectors={featured_case:['#featured-case'],before_after:['#before-after'],hero:['.hero'],brands:['.brand-strip'],featured_slider:['#special'],stacked_sliders:['#stackedSliderModules'],selected_work:['#work'],creative_lab:['#creative-lab-teaser'],editorial_modules:['#editorialModules'],amazon:['#amazon'],capabilities:['#services'],trust:['#trust'],tools:['#tools'],skills:['#skills'],process:['#process'],statement:['.statement'],about:['#about'],why_me:['#why-work'],journal:['#journal-preview'],faq:['#faq'],clients:['#testimonials'],contact:['#contact']};
const officialOrigins=['https://www.youtube.com','https://youtube.com','https://www.youtube-nocookie.com','https://player.vimeo.com','https://www.figma.com'];
const proofFallback=[{value:'05',label:'CREATIVE DISCIPLINES',detail:'Amazon, brand, web, motion and technical.'},{value:'01',label:'CONNECTED PROCESS',detail:'From a focused brief to production-ready delivery.'},{value:'READY',label:'STRUCTURED HANDOFF',detail:'Clear files, reusable systems and documented delivery.'}];
let applying=false,studioApplied=false,lastSocialTemplate=null,lastPayload=null;

function safeExternalUrl(value){try{let raw=String(value||'').trim();if(!raw)return'';if(!/^https?:\/\//i.test(raw))raw=`https://${raw.replace(/^\/+/, '')}`;const url=new URL(raw);return url.protocol==='https:'?url.href:''}catch{return''}}
function safeNavigation(value){const raw=String(value||'').trim();if(!raw)return'';if(/^\/?#[-\w]+$/.test(raw)||/^\/[\w./-]*$/.test(raw))return raw;return safeExternalUrl(raw)}
function codeDocument(data={},showErrors=false){const js=String(data.js||'').replace(/<\/script/gi,'<\\/script'),reporter=showErrors?`<script>function reportStudioError(message){var node=document.getElementById('hs-code-error');if(!node){node=document.createElement('pre');node.id='hs-code-error';node.style.cssText='margin:12px;padding:12px;border:1px solid #ff6d6d;background:#2a1010;color:#ffd7d7;white-space:pre-wrap;font:12px/1.45 monospace';document.body.appendChild(node)}node.textContent='Custom JavaScript error: '+message}window.addEventListener('error',function(event){reportStudioError(event.message||'Unknown error')});window.addEventListener('unhandledrejection',function(event){reportStudioError(String(event.reason||'Unhandled promise rejection'))})<\/script>`:'';return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; media-src https: data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src https: data:; connect-src 'none'; form-action 'none'; base-uri 'none'"><style>html,body{margin:0;background:transparent;color:#f6f7f2;font-family:Arial,sans-serif}*{box-sizing:border-box}${String(data.css||'')}</style></head><body>${reporter}${String(data.html||'')}${js?`<script>${js}<\/script>`:''}</body></html>`}
function embedUrl(value){const safe=safeExternalUrl(value);try{const url=new URL(safe);let id='';if(url.hostname==='youtu.be')id=url.pathname.split('/').filter(Boolean)[0]||'';if(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(url.hostname))id=url.searchParams.get('v')||url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1]||'';if(id){const embed=new URL(`https://www.youtube.com/embed/${encodeURIComponent(id)}`);embed.searchParams.set('playsinline','1');embed.searchParams.set('origin',location.origin);embed.searchParams.set('widget_referrer',location.href);return embed.href}return url.href}catch{return safe}}
function safeColor(value){return /^(#[0-9a-f]{3,8}|rgba?\([^)]{1,80}\)|hsla?\([^)]{1,80}\)|transparent)$/i.test(String(value||'').trim())?String(value).trim():''}
function applyBlockLayout(node,data={}){
  const finite=(key,min,max)=>Object.prototype.hasOwnProperty.call(data,key)&&Number.isFinite(Number(data[key]))?Math.max(min,Math.min(max,Number(data[key]))):null;
  node.dataset.hideDesktop=String(data.hideDesktop===true||data.hideDesktop==='true');
  node.dataset.hideTablet=String(data.hideTablet===true||data.hideTablet==='true');
  node.dataset.hideMobile=String(data.hideMobile===true||data.hideMobile==='true');
  const marginTop=finite('marginTop',-160,400),marginBottom=finite('marginBottom',-160,400),paddingTop=finite('paddingTop',0,360),paddingBottom=finite('paddingBottom',0,360),minHeight=finite('minHeight',0,1800);
  for(const [name,value] of [['--home-block-margin-top',marginTop],['--home-block-margin-bottom',marginBottom],['--home-block-padding-top',paddingTop],['--home-block-padding-bottom',paddingBottom],['--home-block-min-height',minHeight]]){
    if(value===null)node.style.removeProperty(name);else node.style.setProperty(name,`${value}px`);
  }
  for(const name of ['marginTop','marginBottom','paddingTop','paddingBottom','minHeight']){
    node.toggleAttribute('data-custom-'+name.toLowerCase(),node.style.getPropertyValue('--home-block-'+name.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase()))!=='');
  }
}
function applySectionOverrides(node,data={},key=''){
  const owns=name=>Object.prototype.hasOwnProperty.call(data,name),target=selector=>node.querySelector(selector);
  const text=(selector,name)=>{const element=target(selector);if(element&&owns(name)&&element.textContent!==String(data[name]??''))element.textContent=String(data[name]??'')};
  const heading=(selector,name='heading')=>{const element=target(selector);if(!element||!owns(name))return;const lines=String(data[name]??'').split(/\r?\n/),accented=Boolean(element.querySelector('em'));element.replaceChildren();lines.forEach((line,index)=>{if(index)element.appendChild(document.createElement('br'));const content=accented&&index===lines.length-1?document.createElement('em'):document.createTextNode('');if(content.nodeType===1){content.textContent=line;element.appendChild(content)}else element.appendChild(document.createTextNode(line))})};
  const link=(selector,labelKey,urlKey)=>{const element=target(selector);if(!element)return;if(owns(labelKey)&&element.textContent!==String(data[labelKey]??''))element.textContent=String(data[labelKey]??'');if(owns(urlKey)){const value=String(data[urlKey]??'').trim();if(value)element.setAttribute('href',value);else element.removeAttribute('href')}};
  if(key==='hero'){
    text('.eyebrow','eyebrow');text('.hero-title>span','leadText');text('.hero-bottom p','description');link('.actions a:nth-child(1)','primaryLabel','primaryUrl');link('.actions a:nth-child(2)','secondaryLabel','secondaryUrl');
    if(owns('phrases')){const phrases=String(data.phrases??'').split(/\r?\n/).map(value=>value.trim()).filter(Boolean),element=target('.hero-typewriter');if(element&&phrases.length){element.dataset.texts=phrases.join(' || ');if(window.setHeroTypewriterConfig)window.setHeroTypewriterConfig({phrases});else element.textContent=phrases[0]}}
    if(owns('image')){const image=target('.hero-visual img'),url=safeExternalUrl(data.image)||(/^(\/|assets\/)/.test(String(data.image||''))?String(data.image):'');if(image&&url){if(window.setHeroSource)window.setHeroSource(image,url);else image.src=url}}
  }else if(key==='brands')text('.brand-strip-head span:first-child','eyebrow');
  else if(key==='before_after'||key==='featured_case'){text('.kicker','eyebrow');heading('h2')}
  else if(key==='featured_slider'){text('.special-head .kicker','eyebrow');heading('.special-head h2')}
  else if(key==='stacked_sliders'){text('.stack-slider-copy > span','eyebrow');heading('.stack-slider-copy h2')}
  else if(key==='selected_work'){text('.section-head .kicker','eyebrow');heading('.section-head h2');text('.section-head>p','description');link('.work-library-tools > a, .work-view-actions > a','primaryLabel','primaryUrl')}
  else if(key==='creative_lab'){text('#creativeLabTeaserEyebrow','eyebrow');heading('#creativeLabTeaserTitle');text('#creativeLabTeaserSummary','description');link('#creativeLabTeaserCta','primaryLabel','primaryUrl')}
  else if(key==='editorial_modules'){text('.editorial-copy .kicker','eyebrow');heading('.editorial-copy h2');text('.editorial-copy>p','description');link('.editorial-actions a:nth-child(1)','primaryLabel','primaryUrl');link('.editorial-actions a:nth-child(2)','secondaryLabel','secondaryUrl')}
  else if(key==='amazon'){text('.amazon-intro .kicker','eyebrow');heading('.amazon-intro h2');text('.amazon-intro p','description')}
  else if(key==='capabilities'||key==='tools'){text('.section-head .kicker','eyebrow');heading('.section-head h2');text('.section-head>p','description')}
  else if(key==='statement'){text('.kicker','eyebrow');heading('h2');text('.statement-note','description')}
  else if(key==='faq'){text('.section-head .kicker','eyebrow');heading('.section-head h2');const p=target('.section-head > p');if(p?.firstChild?.nodeType===3&&owns('description'))p.firstChild.nodeValue=String(data.description||'')+' '}
  else if(key==='about'){text('.section-head .kicker','eyebrow');heading('.section-head h2');text('.about-lead','intro');text('.about-copy p:first-child','description')}
  else if(key==='why_me'){
    text('.section-head .kicker','eyebrow');heading('.section-head h2');text('.section-head>p','description');
    if(owns('items')&&Array.isArray(data.items)){const grid=target('.why-work-grid');if(grid){grid.replaceChildren(...data.items.slice(0,8).map((item,index)=>{const article=document.createElement('article');article.className='why-work-card reveal visible';const number=document.createElement('span'),title=document.createElement('h3'),copy=document.createElement('p');number.textContent=String(index+1).padStart(2,'0');title.textContent=String(item?.title||'');copy.textContent=String(item?.text||'');article.append(number,title,copy);return article}))}}
  }else if(key==='clients'){text('.section-head .kicker','eyebrow');heading('.section-head h2')}
  else if(key==='contact'){text('.contact-inner .kicker','eyebrow');heading('.contact-inner h2');text('.contact-inner>p','description');text('#inquiryForm button[type="submit"]','primaryLabel')}
  else{text('.eyebrow,.kicker','eyebrow');heading('h1,h2');text('.section-head>p','description')}
  node.dataset.homeBackground=String(data.backgroundStyle||'INHERIT');node.dataset.homeVisual=String(data.visualStyle||'DEFAULT');const palette=sectionPalette(data),background=safeColor(palette.backgroundColor),accent=safeColor(palette.accentColor),textColor=safeColor(palette.textColor);if(background)node.style.setProperty('--home-section-bg',background);else node.style.removeProperty('--home-section-bg');if(accent)node.style.setProperty('--home-section-accent',accent);else node.style.removeProperty('--home-section-accent');if(textColor){node.style.setProperty('--text',textColor);node.style.setProperty('--muted',`color-mix(in srgb, ${textColor} 62%, transparent)`)}else{node.style.removeProperty('--text');node.style.removeProperty('--muted')}
}
function sectionNodes(key,main){return (selectors[key]||[]).flatMap(selector=>[...main.querySelectorAll(`:scope > ${selector}`)])}
function blockTitle(block){return String(block.data?.heading||block.data?.label||block.type.replaceAll('_',' '))}
function hasSocialBlock(items=[]){return items.some(block=>block?.type==='SOCIAL_LINKS'||hasSocialBlock(block?.children||[]))}
function placeDefaultSocials(){const socials=document.querySelector('.public-socials:not(.homepage-studio-socials)'),about=document.querySelector('#about .about-copy');if(!socials)return;lastSocialTemplate=socials.cloneNode(true);if(studioApplied&&hasSocialBlock(lastPayload?.layout?.blocks)){document.querySelectorAll('.homepage-studio-socials').forEach(current=>{const replacement=lastSocialTemplate.cloneNode(true);replacement.classList.add('homepage-studio-socials');current.replaceWith(replacement)});socials.remove();return}if(about&&!about.contains(socials))about.appendChild(socials)}

function fallbackSocials(settings={}){
  const items=Array.isArray(settings.socialLinks)?settings.socialLinks:[],root=document.createElement('div');root.className='public-socials homepage-studio-socials';root.setAttribute('aria-label','Social profiles');
  items.filter(item=>item&&item.visible!==false).forEach(item=>{const url=safeExternalUrl(item.url);if(!url)return;const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noreferrer';const badge=document.createElement('span');badge.className='homepage-social-badge';badge.textContent=String(item.label||item.name||'S').trim().slice(0,1).toUpperCase();const label=document.createElement('span');label.textContent=String(item.label||item.name||'Social');link.append(badge,label);root.appendChild(link)});
  return root;
}

function safeAssetUrl(value){const raw=String(value||'').trim();if(!raw)return'';return /^(\/|assets\/|data:image\/)/i.test(raw)?raw:safeExternalUrl(raw)}
function moduleHead(data,fallbackEyebrow,fallbackHeading){const head=document.createElement('div');head.className='homepage-studio-module-head';const eyebrow=document.createElement('span'),heading=document.createElement('h2');eyebrow.textContent=String(data.eyebrow||fallbackEyebrow||'');heading.textContent=String(data.heading||fallbackHeading||'');head.append(eyebrow,heading);return head}
function projectMetric(project){const metric=Array.isArray(project?.resultMetrics)?project.resultMetrics[0]:null;return metric?`${metric.prefix||''}${metric.value||''}${metric.suffix||''} ${metric.label||''}`.trim():String(project?.results||'').split(/\r?\n/).filter(Boolean)[0]||''}
function initProjectExplorer(root,data){const tabs=[...root.querySelectorAll('[data-explorer-index]')],panels=[...root.querySelectorAll('[data-explorer-panel]')];if(!tabs.length)return;let active=0;const select=index=>{active=(index+tabs.length)%tabs.length;tabs.forEach((tab,i)=>{tab.classList.toggle('is-active',i===active);tab.setAttribute('aria-selected',String(i===active));tab.tabIndex=i===active?0:-1});panels.forEach((panel,i)=>{panel.hidden=i!==active;panel.classList.toggle('is-active',i===active)})};tabs.forEach((tab,index)=>{tab.addEventListener('click',()=>select(index));tab.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();select(event.key==='Home'?0:event.key==='End'?tabs.length-1:active+(event.key==='ArrowRight'?1:-1));tabs[active].focus()})});select(0);if(data.auto==='true'&&tabs.length>1&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const delay=Math.max(3,Math.min(20,Number(data.interval)||6))*1000;let paused=false;root.addEventListener('pointerenter',()=>paused=true);root.addEventListener('pointerleave',()=>paused=false);root.addEventListener('focusin',()=>paused=true);root.addEventListener('focusout',()=>paused=false);const timer=setInterval(()=>{if(!root.isConnected)return clearInterval(timer);if(!paused)select(active+1)},delay)}}

function renderDynamic(block,payload,depth=0){
  if(block.enabled===false)return null;const data=block.data||{};
  if(block.type==='NAVIGATION'){
    const wrap=document.createElement('div');
    wrap.dataset.homeStudioBlock=block.id;
    if(!window.PortfolioMenus?.render(wrap,data,payload.settings||{})){
      if(!payload.preview)return null;
      wrap.textContent='Choose a menu set or publish a default menu.';
    }
    return wrap;
  }
  if(block.type==='SOCIAL_LINKS'){
    const wrap=document.createElement('div');wrap.className='homepage-studio-social-block';wrap.dataset.homeStudioBlock=block.id;
    if(data.heading){const heading=document.createElement('h3');heading.textContent=String(data.heading);wrap.appendChild(heading)}
    const socials=lastSocialTemplate?.cloneNode(true)||fallbackSocials(payload.settings||{});socials.classList.add('homepage-studio-socials');wrap.appendChild(socials);return wrap;
  }
  if(block.type==='ANNOUNCEMENT'){
    const wrap=document.createElement('section');wrap.className='homepage-studio-announcement';wrap.dataset.homeStudioBlock=block.id;const copy=document.createElement('span');copy.textContent=String(data.text||'');wrap.appendChild(copy);const href=safeNavigation(data.url);if(String(data.label||'').trim()&&href){const link=document.createElement('a');link.href=href;link.textContent=String(data.label).trim();wrap.appendChild(link)}return wrap;
  }
  if(block.type==='PROOF_STRIP'){
    const wrap=document.createElement('section');wrap.className='homepage-studio-proof';wrap.dataset.homeStudioBlock=block.id;
    const requestedMode=String(data.mode||'OUTCOMES').toUpperCase(),mode=['OUTCOMES','BRANDS','HYBRID'].includes(requestedMode)?requestedMode:'OUTCOMES';
    wrap.dataset.proofMode=mode;wrap.hidden=false;wrap.appendChild(moduleHead(data,'HOW I WORK','Clear systems. Focused creative.'));
    if(mode==='OUTCOMES'||mode==='HYBRID'){const grid=document.createElement('div');grid.className='homepage-studio-proof-grid';const items=Array.isArray(data.items)&&data.items.length?data.items:proofFallback;items.slice(0,6).forEach(item=>{const card=document.createElement('article'),value=document.createElement('strong'),label=document.createElement('span'),detail=document.createElement('p');value.textContent=String(item?.value||'');label.textContent=String(item?.label||'');detail.textContent=String(item?.detail||'');card.append(value,label,detail);grid.appendChild(card)});wrap.appendChild(grid)}const brands=Array.isArray(payload.brands)?payload.brands.filter(brand=>safeAssetUrl(brand.logoDark||brand.logoAsset)):[];if((mode==='BRANDS'||mode==='HYBRID')&&brands.length){const viewport=document.createElement('div'),track=document.createElement('div');viewport.className='homepage-studio-brand-viewport';track.className='homepage-studio-brand-track';track.style.setProperty('--brand-speed',`${Math.max(12,Math.min(90,Number(data.speed)||28))}s`);[...brands,...brands].forEach(brand=>{const item=document.createElement('span'),image=document.createElement('img');image.src=safeAssetUrl(brand.logoDark||brand.logoAsset);image.alt=String(brand.name||'Client');image.addEventListener('error',()=>image.replaceWith(document.createTextNode(image.alt)),{once:true});image.loading='lazy';item.appendChild(image);track.appendChild(item)});viewport.appendChild(track);wrap.appendChild(viewport)}return wrap;
  }
  if(block.type==='PROJECT_EXPLORER'){
    const projects=(Array.isArray(payload.projects)?payload.projects:[]).slice(0,Math.max(1,Math.min(8,Number(data.limit)||5)));const wrap=document.createElement('section');wrap.className='homepage-studio-project-explorer';wrap.dataset.homeStudioBlock=block.id;wrap.appendChild(moduleHead(data,'SELECTED WORK','Explore the work.'));if(!projects.length){const empty=document.createElement('p');empty.className='homepage-studio-empty';empty.textContent='Publish a public project to populate this module.';wrap.appendChild(empty);return wrap}const shell=document.createElement('div'),tabs=document.createElement('div'),stage=document.createElement('div');shell.className='homepage-studio-explorer-shell';tabs.className='homepage-studio-explorer-tabs';tabs.setAttribute('role','tablist');stage.className='homepage-studio-explorer-stage';projects.forEach((project,index)=>{const tab=document.createElement('button');tab.type='button';tab.dataset.explorerIndex=String(index);tab.setAttribute('role','tab');tab.innerHTML=`<span>${String(index+1).padStart(2,'0')}</span><strong></strong>`;tab.querySelector('strong').textContent=String(project.title||'Project');tabs.appendChild(tab);const panel=document.createElement('article');panel.dataset.explorerPanel=String(index);panel.setAttribute('role','tabpanel');const image=safeAssetUrl(project.homepageImage||project.coverImage)||'/assets/media-placeholder.svg',media=document.createElement('div'),copy=document.createElement('div'),eyebrow=document.createElement('span'),title=document.createElement('h3'),description=document.createElement('p'),link=document.createElement('a');media.className='homepage-studio-explorer-media';if(image){const img=document.createElement('img');img.src=image;img.alt=String(project.title||'Project');img.loading=index?'lazy':'eager';media.appendChild(img)}eyebrow.textContent=[project.category,projectMetric(project)].filter(Boolean).join(' · ');title.textContent=String(project.title||'Project');description.textContent=String(project.projectSubtitle||project.description||'').slice(0,260);link.href=`/work/${encodeURIComponent(project.slug||'')}`;link.textContent='VIEW CASE STUDY ↗';copy.append(eyebrow,title,description,link);panel.append(media,copy);stage.appendChild(panel)});shell.append(tabs,stage);wrap.appendChild(shell);queueMicrotask(()=>initProjectExplorer(wrap,data));return wrap;
  }
  if(block.type==='BENTO_SNAPSHOT'){
    const wrap=document.createElement('section');wrap.className='homepage-studio-bento';wrap.dataset.homeStudioBlock=block.id;wrap.appendChild(moduleHead(data,'AT A GLANCE','Creative direction with practical delivery.'));const grid=document.createElement('div');grid.className='homepage-studio-bento-grid';const lead=document.createElement('article');lead.className='is-lead';const availability=document.createElement('span'),title=document.createElement('h3'),copy=document.createElement('p');availability.textContent=String(payload.settings?.availabilityLabel||data.availability||'AVAILABLE FOR SELECT PROJECTS');title.textContent=String(data.heading||'Creative direction with practical delivery.');copy.textContent=String(data.location||'DHAKA / REMOTE');lead.append(availability,title,copy);grid.appendChild(lead);(Array.isArray(data.items)?data.items:[]).slice(0,4).forEach(item=>{const card=document.createElement('article'),value=document.createElement('strong'),label=document.createElement('span'),detail=document.createElement('p');value.textContent=String(item?.value||'');label.textContent=String(item?.label||'');detail.textContent=String(item?.detail||'');card.append(value,label,detail);grid.appendChild(card)});const email=String(payload.settings?.email||'').trim();if(email){const contact=document.createElement('a');contact.className='is-contact';contact.href=`mailto:${email}`;contact.innerHTML='<span>DIRECT CONTACT</span><strong></strong><i>↗</i>';contact.querySelector('strong').textContent=String(data.contactLabel||'START A CONVERSATION');grid.appendChild(contact)}wrap.appendChild(grid);return wrap;
  }
  if(block.type==='CASE_STORY'){
    const wrap=document.createElement('section');wrap.className='homepage-studio-case-story';wrap.dataset.homeStudioBlock=block.id;wrap.appendChild(moduleHead(data,'CASE STORY','The thinking behind the work.'));const grid=document.createElement('div');grid.className='homepage-studio-case-story-grid';(Array.isArray(data.items)?data.items:[]).slice(0,6).forEach((item,index)=>{const article=document.createElement('article'),number=document.createElement('span'),title=document.createElement('h3'),copy=document.createElement('p');number.textContent=String(index+1).padStart(2,'0');title.textContent=String(item?.title||'');copy.textContent=String(item?.detail||item?.text||'');article.append(number,title,copy);grid.appendChild(article)});wrap.appendChild(grid);return wrap;
  }
  if(block.type==='PROCESS_STEPS'){
    const wrap=document.createElement('section');wrap.className='homepage-studio-process';wrap.dataset.homeStudioBlock=block.id;const head=document.createElement('div');head.className='homepage-studio-module-head';const eyebrow=document.createElement('span'),heading=document.createElement('h2');eyebrow.textContent=String(data.eyebrow||'');heading.textContent=String(data.heading||'');head.append(eyebrow,heading);wrap.appendChild(head);const grid=document.createElement('ol');grid.className='homepage-studio-process-grid';(Array.isArray(data.items)?data.items:[]).slice(0,6).forEach((item,index)=>{const row=document.createElement('li'),number=document.createElement('span'),title=document.createElement('h3'),detail=document.createElement('p');number.textContent=String(item?.number||String(index+1).padStart(2,'0'));title.textContent=String(item?.title||'');detail.textContent=String(item?.detail||'');row.append(number,title,detail);grid.appendChild(row)});wrap.appendChild(grid);return wrap;
  }
  if(block.type==='TESTIMONIAL_CAROUSEL'){
    const wrap=document.createElement('section');wrap.className='homepage-studio-testimonials';wrap.dataset.homeStudioBlock=block.id;const head=document.createElement('div');head.className='homepage-studio-module-head';const eyebrow=document.createElement('span'),heading=document.createElement('h2');eyebrow.textContent=String(data.eyebrow||'');heading.textContent=String(data.heading||'');head.append(eyebrow,heading);wrap.appendChild(head);const rail=document.createElement('div');rail.className='homepage-studio-testimonial-rail';rail.setAttribute('aria-label','Client testimonials');(Array.isArray(data.items)?data.items:[]).slice(0,8).forEach(item=>{const card=document.createElement('article'),quote=document.createElement('blockquote'),name=document.createElement('strong'),meta=document.createElement('span');quote.textContent=`“${String(item?.quote||'')}”`;name.textContent=String(item?.name||'');meta.textContent=[item?.role,item?.company].filter(Boolean).map(String).join(' · ');card.append(quote,name,meta);rail.appendChild(card)});wrap.appendChild(rail);if(data.auto!=='false'&&rail.children.length>1&&!matchMedia('(prefers-reduced-motion: reduce)').matches){let paused=false;rail.addEventListener('pointerenter',()=>paused=true);rail.addEventListener('pointerleave',()=>paused=false);const timer=window.setInterval(()=>{if(!rail.isConnected)return clearInterval(timer);if(paused)return;const next=rail.scrollLeft+Math.max(220,rail.clientWidth*.72);rail.scrollTo({left:next>=rail.scrollWidth-rail.clientWidth-8?0:next,behavior:'smooth'})},4200)}return wrap;
  }
  if(block.type==='FAQ'){
    const wrap=document.createElement('section');wrap.className='homepage-studio-faq';wrap.dataset.homeStudioBlock=block.id;const head=document.createElement('div');head.className='homepage-studio-module-head';const eyebrow=document.createElement('span'),heading=document.createElement('h2');eyebrow.textContent=String(data.eyebrow||'');heading.textContent=String(data.heading||'');head.append(eyebrow,heading);wrap.appendChild(head);const list=document.createElement('div');list.className='homepage-studio-faq-list';(Array.isArray(data.items)?data.items:[]).slice(0,12).forEach(item=>{const detail=document.createElement('details'),summary=document.createElement('summary'),answer=document.createElement('p');summary.textContent=String(item?.question||'');answer.textContent=String(item?.answer||'');detail.append(summary,answer);list.appendChild(detail)});wrap.appendChild(list);return wrap;
  }
  if(block.type==='CUSTOM_CODE'){
    const wrap=document.createElement('div');wrap.className='homepage-studio-code';wrap.dataset.homeStudioBlock=block.id;const frame=document.createElement('iframe');frame.title=blockTitle(block)||'Custom HTML, CSS and JavaScript';frame.sandbox='allow-scripts';frame.referrerPolicy='no-referrer';frame.loading='lazy';frame.style.height=`${Math.max(120,Math.min(1200,Number(data.height)||320))}px`;frame.srcdoc=codeDocument(data,Boolean(payload.preview));wrap.appendChild(frame);return wrap;
  }
  if(block.type==='WEBSITE_EMBED'){
    const wrap=document.createElement('div');wrap.className='homepage-studio-embed';wrap.dataset.homeStudioBlock=block.id;const url=embedUrl(data.url),allowed=new Set([...(payload.trustedOrigins||[]),...officialOrigins]);let origin='';try{origin=new URL(url).origin}catch{}
    if(url&&allowed.has(origin)){const frame=document.createElement('iframe');frame.src=url;frame.title=String(data.title||'Embedded website');frame.loading='lazy';frame.referrerPolicy='strict-origin-when-cross-origin';frame.sandbox='allow-scripts allow-same-origin allow-forms allow-popups';frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';frame.style.height=`${Math.max(240,Math.min(1000,Number(data.height)||640))}px`;wrap.appendChild(frame);const link=document.createElement('a');link.className='homepage-studio-embed-link';link.href=url;link.target='_blank';link.rel='noopener';link.textContent=`${String(data.fallbackLabel||'OPEN WEBSITE')} ↗`;wrap.appendChild(link)}else{wrap.classList.add('is-unavailable');wrap.textContent='This website must be added to Trusted Embed Sources before it can be shown.'}
    return wrap;
  }
  if(block.type==='HOME_GROUP'){
    const group=document.createElement(depth===0?'section':'div');group.className='homepage-studio-group';group.dataset.homeStudioBlock=block.id;group.style.setProperty('--home-group-columns',String(Math.max(1,Math.min(6,Number(data.columns)||1))));group.style.setProperty('--home-group-gap',`${Math.max(0,Math.min(100,Number(data.gap)||24))}px`);group.style.setProperty('--home-group-padding',`${Math.max(0,Math.min(180,Number(data.padding)||40))}px`);group.style.setProperty('--home-group-radius',`${Math.max(0,Math.min(120,Number(data.borderRadius)||0))}px`);if(safeColor(data.backgroundColor))group.style.setProperty('--home-group-bg',safeColor(data.backgroundColor));if(data.label&&String(data.showLabel)!=='false'){const heading=document.createElement('h2');heading.className='homepage-studio-group-title';heading.textContent=String(data.label);group.appendChild(heading)}const inner=document.createElement('div');inner.className='homepage-studio-group-inner';(block.children||[]).forEach(child=>{const node=renderDynamic(child,payload,depth+1);if(node){node.dataset.homeVisual=String(child.data?.visualStyle||'DEFAULT');applyBlockLayout(node,child.data||{});inner.appendChild(node)}});group.appendChild(inner);return group;
  }
  return null;
}

function applyLayout(payload){
  if(applying||!payload?.layout?.blocks)return;applying=true;lastPayload=payload;
  try{
    const main=document.querySelector('main');if(!main)return;
    const currentSocial=document.querySelector('.public-socials:not(.homepage-studio-socials)')||document.querySelector('.public-socials');if(currentSocial)lastSocialTemplate=currentSocial.cloneNode(true);
    main.querySelectorAll('.homepage-studio-runtime-group').forEach(node=>node.remove());
    main.querySelectorAll('.homepage-studio-slot').forEach(node=>node.remove());
    document.querySelectorAll('.public-socials').forEach(node=>node.remove());
    for(const node of main.querySelectorAll(':scope > [data-home-studio-block]')){
      delete node.dataset.homeStudioBlock;
      if(node.dataset.studioHidden==='true')node.hidden=false;
      delete node.dataset.studioHidden;
      applyBlockLayout(node,{});
    }
    const ordered=[],used=new Set();
    for(const block of payload.layout.blocks){
      if(block.type==='HOME_SECTION'){
        const key=String(block.data?.sectionKey||''),nodes=sectionNodes(key,main);if(!nodes.length)continue;
        const managed=payload.resolvedSections?.[key]?.fields||{},sectionData={...managed,...(block.data||{})};
        nodes.forEach(node=>{node.dataset.studioHidden=String(block.enabled===false);node.hidden=block.enabled===false;node.dataset.homeStudioBlock=block.id;applySectionOverrides(node,sectionData,key);applyBlockLayout(node,block.data||{});ordered.push(node);used.add(node)});
          if(block.enabled!==false&&(block.children||[]).length){const anchor=nodes[0],target=key==='about'?(anchor.querySelector('.about-copy')||anchor):key==='contact'?(anchor.querySelector('.contact-inner')||anchor):anchor;const slot=document.createElement('div');slot.className=`homepage-studio-slot homepage-studio-slot-${key}`;slot.dataset.homeStudioParent=block.id;(block.children||[]).forEach(child=>{const childNode=renderDynamic(child,payload,1);if(childNode){childNode.dataset.homeVisual=String(child.data?.visualStyle||'DEFAULT');applyBlockLayout(childNode,child.data||{});slot.appendChild(childNode)}});if(slot.childNodes.length)target.appendChild(slot)}
      }else{
        const node=renderDynamic(block,payload,0);if(node){node.dataset.homeVisual=String(block.data?.visualStyle||'DEFAULT');applyBlockLayout(node,block.data||{});node.classList.add('homepage-studio-runtime-group');ordered.push(node);used.add(node)}
      }
    }
    const fallback=[...main.children].filter(node=>node.matches('section')&&!used.has(node)&&!node.classList.contains('homepage-studio-runtime-group'));
    const contactIndex=ordered.findIndex(node=>node.id==='contact');if(contactIndex>=0)ordered.splice(contactIndex,0,...fallback);else ordered.push(...fallback);
    // Older Studio layouts predate the independent stacked slider container.
    const stack=main.querySelector(':scope > #stackedSliderModules');
    if(stack&&!used.has(stack)){
      const featured=ordered.findIndex(node=>node.id==='special');
      ordered.splice(featured<0?ordered.length:featured+1,0,stack);
    }
    // Retain live hero, focus and loaded media when Studio confirms the base order.
    // Preserve the previous append semantics for unrelated children.
    const managedNodes=new Set(ordered);
    const unmanaged=Array.from(main.children).filter(node=>!managedNodes.has(node));
    let cursor=main.firstElementChild;
    for(const node of [...unmanaged,...managedNodes]){
      if(node!==cursor)main.insertBefore(node,cursor);
      cursor=node.nextElementSibling;
    }
    if(!hasSocialBlock(payload.layout.blocks)&&lastSocialTemplate){const about=document.querySelector('#about .about-copy');if(about)about.appendChild(lastSocialTemplate.cloneNode(true))}
    setTimeout(()=>{if(lastPayload!==payload)return;for(const block of payload.layout.blocks){if(block.type!=='HOME_SECTION'||block.enabled===false)continue;const key=String(block.data?.sectionKey||''),managed=payload.resolvedSections?.[key]?.fields||{},data={...managed,...(block.data||{})};sectionNodes(key,main).forEach(node=>applySectionOverrides(node,data,key))}},900);
    studioApplied=true;document.body.classList.toggle('homepage-studio-live',payload.live!==false);document.body.classList.toggle('homepage-studio-preview',Boolean(payload.preview));
    document.dispatchEvent(new CustomEvent('homepage-studio:applied',{detail:{preview:Boolean(payload.preview),blocks:payload.layout.blocks.length}}));
  }finally{applying=false}
}

function mountLegacyProof(homepageSections=[]){const main=document.querySelector('main');if(!main||main.querySelector('[data-home-studio-legacy-proof]'))return;const configured=homepageSections.find(section=>section.key==='proof');if(!configured||configured.enabled===false)return;const data={eyebrow:'HOW I WORK',heading:'Clear systems. Focused creative.',items:proofFallback,...(configured.config||{})},node=renderDynamic({id:'legacy-proof-strip',type:'PROOF_STRIP',enabled:true,data},{});if(!node)return;node.dataset.homeStudioLegacyProof='true';node.classList.add('homepage-studio-runtime-group','homepage-studio-proof-fallback');const ordered=homepageSections.filter(section=>section.enabled!==false).sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0)),proofIndex=ordered.findIndex(section=>section.key==='proof');if(proofIndex>=0){const next=ordered.slice(proofIndex+1).map(section=>sectionNodes(section.key,main)[0]).find(Boolean),previous=[...ordered.slice(0,proofIndex)].reverse().map(section=>sectionNodes(section.key,main)[0]).find(Boolean);if(next)next.insertAdjacentElement('beforebegin',node);else if(previous)previous.insertAdjacentElement('afterend',node);else main.prepend(node)}}
async function loadPublished(){try{const response=await fetch('/api/public/page-studio/homepage-layout',{cache:'no-store'});if(!response.ok){mountLegacyProof();return}const payload=await response.json();if(payload.live&&payload.layout)applyLayout(payload);else mountLegacyProof(payload.homepageSections||[])}catch(error){console.warn('Homepage Studio layout unavailable.',error);mountLegacyProof()}}
function ready(){placeDefaultSocials();if(new URLSearchParams(location.search).get('homepage-studio-preview')==='1'){document.body.classList.add('homepage-studio-preview');parent.postMessage({type:'HOMEPAGE_STUDIO_READY'},location.origin);return}loadPublished()}
window.addEventListener('message',event=>{if(event.origin!==location.origin)return;if(event.data?.type==='HOMEPAGE_STUDIO_PREVIEW')applyLayout({...event.data.payload,preview:true,live:true});if(event.data?.type==='HOMEPAGE_STUDIO_FOCUS'){const target=document.querySelector(`[data-home-studio-block="${CSS.escape(String(event.data.id||''))}"]`);target?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});target?.classList.add('homepage-studio-focus');setTimeout(()=>target?.classList.remove('homepage-studio-focus'),1500)}});
const socialObserver=new MutationObserver(()=>placeDefaultSocials());socialObserver.observe(document.documentElement,{childList:true,subtree:true});
if(document.documentElement.dataset.homeBaseReady)ready();else document.addEventListener('homepage:base-ready',ready,{once:true});
window.HomepageStudioRuntime={applyLayout};
})();
