
(()=>{
  'use strict';
  const $=selector=>document.querySelector(selector);
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const safeUrl=value=>{
    const source=String(value||'').trim();
    if(!source)return'';
    try{
      if(source.startsWith('/')){
        if(source.startsWith('//')||source.includes('\\'))return'';
        const url=new URL(source,location.origin);
        return url.origin===location.origin?`${url.pathname}${url.search}${url.hash}`:'';
      }
      const url=new URL(source);
      return url.protocol==='https:'&&!url.username&&!url.password?url.href:'';
    }catch{return''}
  };
  const serviceRoutes={'amazon-commerce':'amazon-ecommerce','brand-systems':'brand-systems','digital-experiences':'digital-experiences'};
  const iconNames=new Set(['spark','commerce','brand','screen','motion','layers','target','pen','grid','arrow','check','image']);
  const iconPaths={
    spark:'M12 2l1.5 5.1L18 10l-4.5 2.9L12 18l-1.5-5.1L6 10l4.5-2.9L12 2z',
    commerce:'M3 6h18l-2 13H5L3 6zm4 0V4h10v2M8 10h8',
    brand:'M12 3l8 5v8l-8 5-8-5V8l8-5zm0 0v18M4 8l8 5 8-5',
    screen:'M3 5h18v12H3V5zm6 16h6M12 17v4',
    motion:'M5 12h12M13 8l4 4-4 4M7 5L3 9m4 10-4-4',
    layers:'M12 3l9 5-9 5-9-5 9-5zm-9 10l9 5 9-5M3 17l9 5 9-5',
    target:'M12 3a9 9 0 110 18 9 9 0 010-18zm0 5a4 4 0 100 8 4 4 0 000-8zm0 3v2',
    pen:'M4 20l1-5L16 4l4 4L9 19l-5 1zm10-14l4 4',
    grid:'M4 4h6v6H4V4zm10 0h6v6h-6V4zM4 14h6v6H4v-6zm10 0h6v6h-6v-6z',
    arrow:'M5 12h14M14 7l5 5-5 5',
    check:'M4 12l5 5L20 6',
    image:'M4 5h16v14H4V5zm0 10l4-4 4 4 3-3 5 5M8 9h.01'
  };
  const icon=name=>{const key=iconNames.has(String(name))?String(name):'spark';return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${iconPaths[key]}"/></svg>`};
  const text=(value,fallback='',max=220)=>typeof value==='string'&&value.trim()?value.trim().slice(0,max):fallback;
  const quoteAction='<a class="button button-fill" href="/?intent=CLIENT&amp;sourcePath=/services&amp;quote=1#contact">Request a quote ↗</a>';
  const jumpSections=[
    ['servicesCatalogSection','Services'],['servicesWorkSection','Work'],
    ['servicesProcessSection','Process'],['servicesFaqSection','FAQ']
  ];
  let jumpObserver;
  function renderJump(){
    const root=$('#servicesJump');if(!root)return;
    const available=jumpSections.filter(([id])=>!document.getElementById(id)?.hidden);
    root.hidden=!available.length;
    root.innerHTML=available.map(([id,label],index)=>`<a href="#${id}"><span>${String(index+1).padStart(2,'0')}</span>${label}</a>`).join('')+`<a class="is-quote" href="/?intent=CLIENT&amp;sourcePath=/services&amp;quote=1#contact">Request a quote ↗</a>`;
    jumpObserver?.disconnect();
    if(available.length&&'IntersectionObserver'in window){
      const links=new Map(available.map(([id])=>[id,root.querySelector(`a[href="#${id}"]`)]));
      jumpObserver=new IntersectionObserver(entries=>{
        const visible=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
        if(!visible)return;
        links.forEach((link,id)=>id===visible.target.id?link.setAttribute('aria-current','location'):link.removeAttribute('aria-current'));
      },{rootMargin:'-22% 0px -60%',threshold:[0,.1,.4]});
      available.forEach(([id])=>jumpObserver.observe(document.getElementById(id)));
    }
    const target=location.hash&&document.getElementById(location.hash.slice(1));
    if(target&&!target.hidden)requestAnimationFrame(()=>target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'}));
  }
  const defaults={
    heroBadge:'CREATIVE SERVICES / DESIGNED AROUND THE BRIEF',
    heroTitle:'Design systems that make the next decision clearer.',
    heroDescription:'Focused creative direction and production for commerce, brand and digital experiences.',
    deviceCaption:'Selected work, framed for every screen.',
    floatingCards:[
      {id:'scope',title:'Clear scope',body:'Focused deliverables',icon:'target',position:'top-left',visible:true},
      {id:'systems',title:'Reusable systems',body:'Built for the next use',icon:'layers',position:'top-right',visible:true},
      {id:'responsive',title:'Responsive thinking',body:'Desktop + mobile',icon:'screen',position:'bottom-left',visible:true},
      {id:'handoff',title:'Practical handoff',body:'Organized final assets',icon:'check',position:'bottom-right',visible:true}
    ]
  };
  const allowedPositions=new Set(['top-left','top-right','middle-left','middle-right','bottom-left','bottom-right']);
  const normalizeFloat=(item,index)=>({
    id:text(item?.id,`card-${index+1}`,60).replace(/[^a-z0-9-]/gi,'-'),
    title:text(item?.title,'Service highlight',80),body:text(item?.body,'',160),
    icon:iconNames.has(String(item?.icon))?String(item.icon):'spark',
    imageUrl:safeUrl(item?.imageUrl),imageAlt:text(item?.imageAlt,'',160),
    position:allowedPositions.has(String(item?.position))?String(item.position):['top-left','top-right','bottom-left','bottom-right'][index%4],
    visible:item?.visible!==false
  });
  function applyImage(selector,value,alt,fallback){
    const image=$(selector),url=safeUrl(value)||safeUrl(fallback?.coverImage||fallback?.homepageImage||'')||'/assets/media-placeholder.svg';
    if(!image)return;
    image.hidden=!url;
    if(url){image.src=url;image.alt=text(alt,fallback?.title||'',180)}else image.removeAttribute('src');
  }
  function renderFloating(items){
    const root=$('#servicesFloatingCards');if(!root)return;
    root.innerHTML=items.map(normalizeFloat).filter(item=>item.visible).slice(0,6).map(item=>`<article class="services-float-card is-${esc(item.position)}">${item.imageUrl?`<img src="${esc(item.imageUrl)}" alt="${esc(item.imageAlt)}" loading="eager" decoding="async">`:`<span class="services-float-icon">${icon(item.icon)}</span>`}<div><strong>${esc(item.title)}</strong>${item.body?`<small>${esc(item.body)}</small>`:''}</div></article>`).join('');
  }
  function renderServices(items,iconChoices){
    const root=$('#servicesCatalog');if(!root)return;
    const choices=new Map((Array.isArray(iconChoices)?iconChoices:[]).map(item=>[String(item?.serviceId||''),iconNames.has(String(item?.icon))?String(item.icon):'spark']));
    root.innerHTML=items.map((item,index)=>{const route=serviceRoutes[item.serviceId],choice=choices.get(String(item.serviceId))||['commerce','brand','screen','motion'][index%4];return `<article class="services-card"><div class="services-card-top"><span class="services-card-icon">${icon(choice)}</span><b>${String(index+1).padStart(2,'0')}</b></div><h3>${esc(item.title)}</h3><p>${esc(item.summary)}</p><ul>${(item.deliverables||[]).map(deliverable=>`<li>${esc(deliverable)}</li>`).join('')}</ul>${route?`<a href="/services/${route}">EXPLORE SERVICE ${icon('arrow')}</a>`:''}</article>`}).join('');
  }
  function renderProjects(projects){
    const section=$('#servicesWorkSection'),root=$('#servicesWork');section.hidden=!projects.length;
    root.innerHTML=projects.map(project=>{const url=safeUrl(project.coverImage||project.homepageImage||'')||'/assets/media-placeholder.svg';return `<a href="/work/${encodeURIComponent(project.slug)}"><div>${url?`<img src="${esc(url)}" alt="${esc(project.title)}" loading="lazy" decoding="async">`:'<span>MH</span>'}</div><strong>${esc(project.title)}</strong><small>${esc(project.category||'PROJECT')} ↗</small></a>`}).join('');
  }
  Promise.all([fetch('/api/public/studio',{cache:'no-store'}),fetch('/api/public/settings',{cache:'no-store'})]).then(async([studioResponse,settingsResponse])=>{
    if(!studioResponse.ok)throw new Error('Services unavailable');
    const data=await studioResponse.json(),settings=settingsResponse.ok?await settingsResponse.json():{},layout=settings.settings?.aboutConfig?.servicesLanding||{},profile=data.profile||{},services=Array.isArray(data.services)?data.services:[],steps=Array.isArray(data.processSteps)?data.processSteps:[],projects=Array.isArray(data.projects)?data.projects:[],faqs=data.faqs?.length?data.faqs:HomeStructure.questions;
    $('#servicesEyebrow').textContent=text(layout.heroBadge,profile.eyebrow||defaults.heroBadge,120);
    $('#servicesHeading').textContent=text(layout.heroTitle,profile.headline||defaults.heroTitle,260);
    $('#servicesIntroduction').textContent=text(layout.heroDescription,profile.introduction||defaults.heroDescription,700);
    for(const [key,selector] of Object.entries({servicesTitle:'#servicesCatalogSection h2',processTitle:'#servicesProcessSection h2',workTitle:'#servicesWorkSection h2',faqTitle:'#servicesFaqSection h2',closingTitle:'.services-end h2',visualLabel:'#servicesVisualLabel'}))if(typeof layout[key]==='string'&&layout[key].trim())$(selector).textContent=layout[key].trim().slice(0,180);
    $('#servicesActions').innerHTML=quoteAction+(services.length?'<a class="button services-secondary-action" href="#servicesCatalogSection">Explore services ↓</a>':'');$('#servicesFinalActions').innerHTML=quoteAction;
    const trustAction=$('#servicesTrust .button');
    if(trustAction){trustAction.textContent='Request a quote ↗';trustAction.href='/?intent=CLIENT&sourcePath=/services&quote=1#contact'}
    const primaryProject=projects[0],secondaryProject=projects[1]||primaryProject,tertiaryProject=projects[2]||secondaryProject;
    applyImage('#servicesDeviceImage',layout.deviceImageUrl,layout.deviceImageAlt,primaryProject);applyImage('#servicesSecondaryImage',layout.secondaryImageUrl,layout.secondaryImageAlt,secondaryProject);applyImage('#servicesTertiaryImage',layout.tertiaryImageUrl,layout.tertiaryImageAlt,tertiaryProject);applyImage('#servicesTrustImage',layout.trustImageUrl,layout.trustImageAlt,secondaryProject);
    $('#servicesDeviceFallback').hidden=!$('#servicesDeviceImage').hidden;$('#servicesDeviceCaption').textContent=text(layout.deviceCaption,defaults.deviceCaption,180);
    renderFloating(Array.isArray(layout.floatingCards)?layout.floatingCards:defaults.floatingCards);
    $('#servicesCatalogSection').hidden=!services.length;renderServices(services,layout.serviceIcons);
    const directory=$('#specialtyDirectory');
    if(directory && data.specialties?.length){
      const card=(item,i)=>`<a href="/services/${encodeURIComponent(item.slug)}"><span>${String(i+1).padStart(2,'0')}</span><div><h3>${esc(item.title)}</h3><p>${esc(item.detail)}</p></div><b aria-hidden="true">↗</b></a>`;
      const specialist=data.specialties.filter(item=>item.slug==='electrical-engineering-design');
      const creative=data.specialties.filter(item=>!specialist.includes(item));
      directory.innerHTML='<h3>Browse by deliverable</h3><div>'+creative.map(card).join('')+'</div>'+
        (specialist.length?'<h3>Technical documentation</h3><div>'+card(specialist[0],creative.length)+'</div>':'');
      directory.hidden=false;
      $('#servicesCatalogSection').hidden=false;
    }

    $('#servicesProcessSection').hidden=!steps.length;$('#servicesProcess').innerHTML=steps.map((step,index)=>`<article><span>${String(index+1).padStart(2,'0')}</span><div class="services-process-icon">${icon(['target','pen','layers','check'][index%4])}</div><h3>${esc(step.title)}</h3><p>${esc(step.summary)}</p></article>`).join('');
    const ribbon=[...new Set(services.flatMap(service=>service.deliverables||[]))].slice(0,12);$('#servicesRibbon').hidden=!ribbon.length;$('#servicesRibbon').innerHTML=[...ribbon,...ribbon].map(item=>`<span>${esc(item)} <b aria-hidden="true">✳</b></span>`).join('');
    $('#servicesTrust').hidden=!(profile.scopeNoteTitle||profile.scopeNote);$('#servicesTrustTitle').textContent=profile.scopeNoteTitle||'';$('#servicesTrustBody').textContent=profile.scopeNote||'';

    renderProjects(projects.filter(item=>!/^test$/i.test(item.title?.trim())).slice(0,4));
    if(data.testimonials?.length){
      const notes=document.createElement('section');
      notes.className='services-panel';
      notes.innerHTML='<div class="services-title"><h2>Client notes.</h2></div>'+data.testimonials.slice(0,3).map(item=>`<blockquote><p>${esc(item.quote)}</p><cite>${esc(item.client)}</cite></blockquote>`).join('');
      $('#servicesFaqSection').before(notes);
    }
    $('#servicesFaqSection').hidden=!faqs.length;$('#servicesFaq').innerHTML=faqs.map(faq=>`<details><summary>${esc(faq.question)}<span aria-hidden="true">+</span></summary><p>${esc(faq.answer)}</p></details>`).join('');
    $('#servicesFaq').querySelectorAll('details').forEach(opened=>opened.querySelector('summary')?.addEventListener('click',()=>{
      $('#servicesFaq').querySelectorAll('details[open]').forEach(item=>{if(item!==opened)item.open=false});
    }));
    renderJump();
  }).catch(()=>{$('#servicesIntroduction').textContent='Services are temporarily unavailable. You can still request a quote or try again shortly.';renderJump()});
})();
