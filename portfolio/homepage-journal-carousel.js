(()=>{
  'use strict';
  const section=document.querySelector('#journal-preview'),grid=document.querySelector('#journalPreviewGrid');
  if(!section||!grid)return;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date=value=>{try{return new Date(value).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}catch{return''}};
  const card=item=>`<article class="journal-preview-card"><a href="/journal/${encodeURIComponent(item.slug)}"><div class="journal-preview-media">${item.coverImage?`<img src="${esc(item.coverImage)}" alt="${esc(item.title||'Journal note')}" loading="lazy" decoding="async">`:'<span aria-hidden="true">MH</span>'}</div><div class="journal-preview-copy"><span>${esc(item.type||'NOTE')} · ${esc(item.category||'JOURNAL')}</span><h3>${esc(item.title||'Untitled note')}</h3><p>${esc(item.excerpt||String(item.body||'').replace(/\s+/g,' ').slice(0,150))}</p><small>${date(item.publishedAt)} <b aria-hidden="true">↗</b></small></div></a></article>`;
  function mount(items,config){
    const limit=Math.max(3,Math.min(7,Number(config.itemLimit)||3)),mode=String(config.mode||'RECENT').toUpperCase(),selected=Array.isArray(config.selectedSlugs)?config.selectedSlugs.map(String):[];
    let list=items;if(mode==='SELECTED'&&selected.length){const order=new Map(selected.map((slug,index)=>[slug,index]));list=items.filter(item=>order.has(String(item.slug))).sort((a,b)=>order.get(String(a.slug))-order.get(String(b.slug)))}list=list.slice(0,limit);if(!list.length)return;
    grid.innerHTML=list.map(card).join('');section.hidden=false;if(list.length<=3)return;
    grid.classList.add('is-carousel');grid.setAttribute('role','region');grid.setAttribute('aria-roledescription','carousel');grid.setAttribute('aria-label','Journal notes');
    const controls=document.createElement('div');controls.className='journal-carousel-controls';controls.innerHTML='<button type="button" data-journal-prev aria-label="Previous journal note">←</button><span data-journal-count></span><button type="button" data-journal-next aria-label="Next journal note">→</button>';section.querySelector('.section-head')?.append(controls);
    let current=0,timer=0;const cards=[...grid.children],count=controls.querySelector('[data-journal-count]'),delay=Math.max(4,Math.min(15,Number(config.interval)||6));
    const move=next=>{current=(next+cards.length)%cards.length;const visible=matchMedia('(max-width:700px)').matches?1:3;grid.style.setProperty('--journal-index',current);grid.style.setProperty('--journal-visible',visible);count.textContent=`${String(current+1).padStart(2,'0')} / ${String(cards.length).padStart(2,'0')}`};
    const stop=()=>{clearInterval(timer);timer=0},play=()=>{stop();if(config.auto!==false&&!matchMedia('(prefers-reduced-motion: reduce)').matches)timer=setInterval(()=>move(current+1),delay*1000)};
    controls.querySelector('[data-journal-prev]').onclick=()=>{move(current-1);play()};controls.querySelector('[data-journal-next]').onclick=()=>{move(current+1);play()};section.addEventListener('mouseenter',()=>{if(config.pauseHover!==false)stop()});section.addEventListener('mouseleave',()=>{if(config.pauseHover!==false)play()});addEventListener('resize',()=>move(current));move(0);play();
  }
  Promise.all([fetch('/api/public/content',{cache:'no-store'}),fetch('/api/public/settings',{cache:'no-store'})]).then(async([contentResponse,settingsResponse])=>{if(!contentResponse.ok)return;const content=await contentResponse.json(),settings=settingsResponse.ok?await settingsResponse.json():{},items=Array.isArray(content.content)?content.content.filter(item=>item&&item.slug&&item.status==='PUBLISHED'):[],config=settings.settings?.sliderConfig?.journalCarousel||{};mount(items,config)}).catch(()=>{});
})();
