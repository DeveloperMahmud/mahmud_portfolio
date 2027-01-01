(()=>{
  'use strict';
  const section=document.querySelector('#journal-preview'),grid=document.querySelector('#journalPreviewGrid');
  if(!section||!grid)return;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date=value=>{try{return new Date(value).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}catch{return''}};
  const card=item=>`<article class="journal-preview-card"><a href="/journal/${encodeURIComponent(item.slug)}"><div class="journal-preview-media"><img src="${esc(item.coverImage||'/assets/media-placeholder.svg')}" ${window.mhVariants?.(item.coverImage||'/assets/media-placeholder.svg','card')||''} alt="${esc(item.title||'Journal note')}" loading="lazy" decoding="async"></div><div class="journal-preview-copy"><span>${esc(item.type||'NOTE')} · ${esc(item.category||'JOURNAL')}</span><h3>${esc(item.title||'Untitled note')}</h3><p>${esc(item.excerpt||String(item.body||'').replace(/\s+/g,' ').slice(0,150))}</p><small>${date(item.publishedAt)} <b aria-hidden="true">↗</b></small></div></a></article>`;
  function mount(items,config){
    const limit=Math.max(3,Math.min(7,Number(config.itemLimit)||6)),mode=String(config.mode||'RECENT').toUpperCase(),selected=Array.isArray(config.selectedSlugs)?config.selectedSlugs.map(String):[];
    let list=items;if(mode==='SELECTED'&&selected.length){const order=new Map(selected.map((slug,index)=>[slug,index]));list=items.filter(item=>order.has(String(item.slug))).sort((a,b)=>order.get(String(a.slug))-order.get(String(b.slug)))}list=list.slice(0,limit);if(!list.length)return;
    section.hidden=false;if(list.length<=3){grid.innerHTML=list.map(card).join('');return}
    const viewport=document.createElement('div');viewport.className='journal-carousel-viewport';grid.parentNode.insertBefore(viewport,grid);viewport.append(grid);
    grid.classList.add('is-carousel');viewport.setAttribute('role','region');viewport.setAttribute('aria-roledescription','carousel');viewport.setAttribute('aria-label','Journal notes');
    const controls=document.createElement('div');controls.className='journal-carousel-controls';controls.innerHTML='<button type="button" data-journal-prev aria-label="Previous journal note">←</button><span data-journal-count></span><button type="button" data-journal-next aria-label="Next journal note">→</button>';section.querySelector('.section-head')?.append(controls);
    let current=0,timer=0,busy=false;const count=controls.querySelector('[data-journal-count]'),delay=Math.max(4,Math.min(15,Number(config.interval)||6));
    const visible=()=>matchMedia('(max-width:700px)').matches?1:3;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let paused=false, hovering=false, onScreen=typeof IntersectionObserver==='undefined';
    const render=()=>{const n=visible();grid.style.transition='none';grid.style.transform='translateX(0)';grid.style.setProperty('--journal-visible',n);grid.innerHTML=Array.from({length:n+1},(_,offset)=>card(list[(current+offset)%list.length])).join('');grid.lastElementChild.inert=true;count.textContent=`${String(current+1).padStart(2,'0')} / ${String(list.length).padStart(2,'0')}`};
    const move=(next,direction=1)=>{if(busy)return;if(motion.matches){current=(next+list.length)%list.length;render();return}busy=true;const old=current;current=(next+list.length)%list.length;const step=`calc(-1 * (100% / ${visible()} + ${visible()===1?12:4}px))`;if(direction<0){grid.style.transition='none';grid.innerHTML=card(list[current])+Array.from({length:visible()},(_,offset)=>card(list[(old+offset)%list.length])).join('');grid.style.transform=`translateX(${step})`;grid.getBoundingClientRect();grid.style.transition='transform .7s cubic-bezier(.22,1,.36,1)';grid.style.transform='translateX(0)'}else{grid.style.transition='transform .7s cubic-bezier(.22,1,.36,1)';grid.style.transform=`translateX(${step})`}count.textContent=`${String(current+1).padStart(2,'0')} / ${String(list.length).padStart(2,'0')}`;setTimeout(()=>{busy=false;render()},730)};
    const toggle=document.createElement('button');
    toggle.type='button';
    toggle.dataset.journalPause='';
    controls.append(toggle);
    function play(){
      clearInterval(timer);
      toggle.hidden=config.auto===false||motion.matches;
      toggle.textContent=paused?'▶':'Ⅱ';
      toggle.setAttribute('aria-label',paused?'Resume journal carousel':'Pause journal carousel');
      if(!toggle.hidden&&!paused&&!hovering&&onScreen&&!document.hidden&&!grid.contains(document.activeElement)){
        timer=setInterval(()=>move(current+1),delay*1000);
      }
    }
    toggle.onclick=()=>{paused=!paused;play()};
    controls.querySelector('[data-journal-prev]').onclick=()=>{move(current-1,-1);play()};
    controls.querySelector('[data-journal-next]').onclick=()=>{move(current+1);play()};
    section.addEventListener('mouseenter',()=>{hovering=config.pauseHover!==false;play()});
    section.addEventListener('mouseleave',()=>{hovering=false;play()});
    grid.addEventListener('focusin',play);
    grid.addEventListener('focusout',()=>queueMicrotask(play));
    document.addEventListener('visibilitychange',play);
    motion.addEventListener('change',play);
    if(!onScreen)new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting;play()}).observe(section);
    matchMedia('(max-width:700px)').addEventListener('change',render);
    render();play();
  }
  Promise.all([fetch('/api/public/content?view=cards'),(window.homePublicRead||fetch)('/api/public/settings',{cache:'no-store'})]).then(async([contentResponse,settingsResponse])=>{if(!contentResponse.ok)return;const content=await contentResponse.json(),settings=settingsResponse.ok?await settingsResponse.json():{},items=Array.isArray(content.content)?content.content.filter(item=>item&&item.slug&&item.status==='PUBLISHED'):[],config=settings.settings?.sliderConfig?.journalCarousel||{};const writing=document.getElementById('publishedWriting');
    if(writing && items.length){writing.textContent=items.length+' journal '+(items.length===1?'article':'articles')+' ↗';writing.hidden=false}
    mount(items,config)}).catch(()=>{});
})();
