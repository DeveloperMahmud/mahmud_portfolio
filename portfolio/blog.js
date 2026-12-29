import('/public-media.js');
const enhanceCollection=(()=>{
  'use strict';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);


  function enhance(items,slug,demo) {
    const grid = document.querySelector('#blogGrid');
    if (!grid) return;
      if (slug) {
        const current = items.find(item => item.slug === slug);
        const next=items[(items.indexOf(current)+1)%items.length];
        const related = items.filter(item => item.slug !== slug && item.category === current?.category).concat(items.filter(item => item.slug !== slug && item.category !== current?.category)).filter(item=>item!==next).slice(0, 2);
        if (!related.length || !current) return;
        const insertRelated = () => {
          const article = grid.querySelector('.article');
          if (!article || article.querySelector('.journal-related')) return false;
          const section = document.createElement('section');
          section.className = 'journal-related';
          section.innerHTML = `<span>KEEP READING</span><h2>Related journal notes.</h2><div>${related.map(item => `<a href="/journal/${encodeURIComponent(item.slug)}${demo ? '?demo=1' : ''}"><small>${escapeHtml(item.category || item.type || 'JOURNAL')}</small><strong>${escapeHtml(item.title)}</strong><span>READ ↗</span></a>`).join('')}</div>`;
          const next = article.querySelector('.folio-next');
          article.insertBefore(section, next || null);
          return true;
        };
        const observer = new MutationObserver(() => { if (insertRelated()) observer.disconnect(); });
        if (insertRelated()) return;
        observer.observe(grid, { childList: true, subtree: true });
        return;
      }
      const insertNextStep = () => {
        if (!grid.querySelector('.blog-card') || document.querySelector('.journal-next-step')) return false;
        const section = document.createElement('aside');
        section.className = 'collection-next-step journal-next-step';
        section.innerHTML = '<span>FROM INSIGHT TO APPLICATION</span><h2>See the thinking applied to published work.</h2><div><a class="button button-fill" href="/work.html">EXPLORE WORK ↗</a><a class="button" href="/?sourcePath=/blog.html&updates=journal#contact">REQUEST UPDATES</a></div>';
        grid.after(section);
        return true;
      };
      const observer = new MutationObserver(() => { if (insertNextStep()) observer.disconnect(); });
      if (!items.length || insertNextStep()) return;
      observer.observe(grid, { childList: true, subtree: true });
}

return enhance;
})();

const $=s=>document.querySelector(s),DEMO_REQUESTED=new URLSearchParams(location.search).get('demo')==='1';let DEMO_PREVIEW=false,items=[];const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));
async function applyPageExperience(){if(DEMO_REQUESTED){try{DEMO_PREVIEW=(await fetch('/api/auth/me',{credentials:'include',cache:'no-store'})).ok}catch{}}if(DEMO_PREVIEW){const bar=document.createElement('div');bar.className='demo-preview-banner';bar.innerHTML='<strong>ADMIN DEMO PREVIEW</strong><span>Sample content is private to this preview URL.</span><nav><a href="/?demo=1">HOME</a><a href="/work.html?demo=1">WORK</a><a href="/">EXIT</a></nav>';document.body.prepend(bar);document.body.classList.add('demo-preview-active')}try{const r=await fetch('/api/public/settings',{cache:'no-store'}),d=r.ok?await r.json():{},s=d.settings||{},footer=s.footerConfig||{},about=s.aboutConfig||{};document.body.classList.toggle('nav-always-visible',footer.stickyNavigation!==false);if(about.cvUrl)document.querySelector('.desktop-nav:not([data-managed])')?.insertAdjacentHTML('beforeend',`<a data-public-cv class="nav-cv" href="/api/public/cv" aria-label="${esc(about.cvLabel||'DOWNLOAD CV')}" title="${esc(about.cvLabel||'DOWNLOAD CV')}">CV</a>`)}catch{}}
const demoContent=[
  {slug:'demo-designing-amazon-content',type:'ARTICLE',category:'AMAZON',title:'Designing Amazon content that scans quickly',excerpt:'A practical look at hierarchy, proof and visual pacing for product-detail content.',body:'# Start with the buying question\n\nStrong marketplace content answers the most important customer question first.\n\n## Build a visual rhythm\n\n- Lead with one clear benefit\n- Support it with believable proof\n- Keep each module focused\n\nThis is sample content for the private admin demo preview.',author:'Mahmudul Hassan',publishedAt:'2026-09-18T10:00:00.000Z',coverImage:'/assets/demo-a-plus.svg'},
  {slug:'demo-brand-systems',type:'CASE NOTE',category:'BRANDING',title:'Small brand systems, consistent outcomes',excerpt:'Why a compact set of repeatable decisions can outperform a large collection of disconnected assets.',body:'# Consistency is a design tool\n\nA useful brand system makes everyday decisions faster without making every outcome look identical.\n\n## Define the essentials\n\nTypography, spacing, color and image direction provide a strong working foundation.',author:'Mahmudul Hassan',publishedAt:'2026-08-06T10:00:00.000Z',coverImage:'/assets/demo-brand.svg'},
  {slug:'demo-process-notes',type:'PROCESS',category:'WORKFLOW',title:'A clearer creative review process',excerpt:'How focused review stages reduce revision noise and protect the core idea.',body:'# Review one question at a time\n\nSeparate strategy, structure and polish. Each review then has a clear purpose and a useful decision to make.',author:'Mahmudul Hassan',publishedAt:'2026-06-22T10:00:00.000Z',coverImage:'/assets/demo-web.svg'}
];
function md(v){let h=esc(v||'');h=h.replace(/!\[([^\]]*)\]\(((?:https?:\/\/|\/)[^)]+)\)/g,'<figure class="article-inline-image"><img src="$2" alt="$1"><figcaption>$1</figcaption></figure>').replace(/^### (.*)$/gm,'<h3>$1</h3>').replace(/^## (.*)$/gm,'<h2>$1</h2>').replace(/^# (.*)$/gm,'<h2>$1</h2>').replace(/^> (.*)$/gm,'<blockquote>$1</blockquote>').replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>').replace(/\*(.*?)\*/g,'<em>$1</em>').replace(/\[(.*?)\]\((https?:\/\/[^)]+)\)/g,'<a href="$2" target="_blank" rel="noreferrer">$1</a>');h=h.replace(/(?:^|\n)((?:[-*] .+(?:\n|$))+)/g,m=>'<ul>'+m.trim().split(/\n/).map(x=>'<li>'+x.replace(/^[-*] /,'')+'</li>').join('')+'</ul>').replace(/(?:^|\n)((?:\d+\. .+(?:\n|$))+)/g,m=>'<ol>'+m.trim().split(/\n/).map(x=>'<li>'+x.replace(/^\d+\. /,'')+'</li>').join('')+'</ol>');return h.replace(/\n\n+/g,'</p><p>').replace(/\n/g,'<br>')}
const minutes=c=>Math.max(1,Math.ceil(String(c.body||'').trim().split(/\s+/).length/210));
const readingKey=slug=>'mh:journal:'+slug;
function readState(slug){
  try{return JSON.parse(localStorage.getItem(readingKey(slug))||'{}')||{}}catch{return {}}
}
function readingTools(article,slug){
  const body=article.querySelector('.article-body');
  const heads=[...body.querySelectorAll('h2,h3')];
  const nav=document.createElement('nav');
  nav.className='reading-tools';
  nav.setAttribute('aria-label','Reader tools');
  body.before(nav);
  const state=readState(slug);
  function store(patch){
    try{localStorage.setItem(readingKey(slug),JSON.stringify({...readState(slug),...patch}));return true}catch{return false}
  }
  function action(label,handler){
    const button=document.createElement('button');
    button.type='button';button.textContent=label;button.onclick=handler;
    nav.append(button);return button;
  }
  const bookmark=action(state.saved?'Bookmarked ✓':'Bookmark',()=>{
    const saved=!readState(slug).saved;
    if(!store({saved})){bookmark.textContent='Storage unavailable';return}
    bookmark.textContent=saved?'Bookmarked ✓':'Bookmark';
    bookmark.setAttribute('aria-pressed',String(saved));
  });
  bookmark.setAttribute('aria-pressed',String(!!state.saved));
  if(heads.length>1){
    const toc=document.createElement('details');
    toc.innerHTML='<summary>Contents</summary>';
    heads.forEach((heading,i)=>{
      heading.id='chapter-'+(i+1);
      const link=document.createElement('a');
      link.href='#'+heading.id;link.textContent=heading.textContent;
      link.onclick=()=>toc.open=false;
      toc.append(link);
    });
    nav.append(toc);
  }
  if(state.progress>0.03 && state.progress<.98)action('Continue reading',()=>{
    window.scrollBy({top:body.getBoundingClientRect().top-150+state.progress*body.offsetHeight});
  });
  let timer;
  window.addEventListener('scroll',()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>{
      const rect=body.getBoundingClientRect();
      if(rect.top<150 && rect.height)store({progress:rect.bottom<innerHeight?1:(150-rect.top)/rect.height});
    },250);
  },{passive:true});
  let quote='';
  const share=action('Copy quote',async()=>{
    const text=quote+' — '+location.href;
    try{await navigator.clipboard.writeText(text);share.textContent='Copied ✓'}catch{prompt('Copy quote',text)}
  });
  share.hidden=true;
  document.addEventListener('selectionchange',()=>{
    const selection=getSelection();
    if(selection && body.contains(selection.anchorNode) && body.contains(selection.focusNode)){
      quote=selection.toString().trim().slice(0,500);
      share.hidden=!quote;
      share.textContent='Copy quote';
    }
  });
}
function journalIndex(grid){
  const tools=document.createElement('div');
  tools.className='journal-tools';
  tools.innerHTML='<label>Search journal<input type="search" placeholder="Search stories"></label><label>Topic<select><option value="">All topics</option></select></label><output aria-live="polite"></output>';
  const input=tools.querySelector('input'),select=tools.querySelector('select');
  for(const topic of [...new Set(items.map(c=>c.category).filter(Boolean))].sort()) select.add(new Option(topic,topic));
  const saved=document.createElement('button'),next=document.createElement('button');
  saved.type=next.type='button';
  saved.textContent='Bookmarks';
  saved.setAttribute('aria-pressed','false');
  next.textContent='Next story →';
  const updates=document.createElement('a');
  updates.href='/?sourcePath=/blog.html&updates=journal#contact';
  updates.textContent='Request email updates ↗';
  const reset=document.createElement('button');
  reset.type='button';
  reset.textContent='Clear filters';
  reset.onclick=()=>{
    input.value=select.value='';
    bookmarks=false;
    saved.setAttribute('aria-pressed','false');
    filter();
    input.focus();
  };
  const summary=document.createElement('div');
  summary.className='collection-summary';
  summary.append(tools.querySelector('output'),reset,updates);
  tools.append(saved,next,summary);
  grid.addEventListener('click',event=>{
    const button=event.target.closest('[data-save-story]');
    if(!button)return;
    const slug=button.dataset.saveStory;
    const state=readState(slug);
    try{
      localStorage.setItem(readingKey(slug),JSON.stringify({...state,saved:!state.saved}));
      button.setAttribute('aria-pressed',String(!state.saved));
      if(bookmarks){filter();saved.focus({preventScroll:true})}
    }catch{summary.querySelector('output').textContent='Storage unavailable'}
  });
  let offset=0,bookmarks=false;
  saved.onclick=()=>{bookmarks=!bookmarks;saved.setAttribute('aria-pressed',String(bookmarks));filter()};
  next.onclick=()=>filter(true);
  function filter(advance=false){
    const query=input.value.trim().toLowerCase();
    const results=items.filter(c=>(!bookmarks||readState(c.slug).saved)&&(!select.value||c.category===select.value)&&[c.title,c.category,c.excerpt,c.body].join(' ').toLowerCase().includes(query));
    tools.querySelector('output').textContent=results.length+(results.length===1?' story':' stories');
    offset=advance===true && results.length?(offset+1)%results.length:0;
    next.hidden=results.length<2;
    reset.hidden=!(query||select.value||bookmarks);
    grid.innerHTML=results.slice(offset).concat(results.slice(0,offset)).map(card).join('')||'<p class="notice">No stories found. Try another topic or keyword.</p>';
  }
  input.oninput=select.onchange=filter;
  function syncBookmarks(){
    if(bookmarks){filter();return}
    grid.querySelectorAll('[data-save-story]').forEach(button=>button.setAttribute('aria-pressed',String(Boolean(readState(button.dataset.saveStory).saved))));
  }
  window.addEventListener('pageshow',event=>{if(event.persisted)syncBookmarks()});
  window.addEventListener('storage',event=>{if(!event.key||event.key.startsWith('mh:journal:'))syncBookmarks()});
  grid.before(tools);
  filter();
}
function card(c,index){
  const date=c.publishedAt?' · '+new Date(c.publishedAt).toLocaleDateString():'';
  return `<article class="blog-card">
    <a href="/journal/${encodeURIComponent(c.slug)}${DEMO_PREVIEW?'?demo=1':''}">
      <div class="blog-media"><img src="${esc(c.coverImage||'/assets/media-placeholder.svg')}" ${window.mhVariants?.(c.coverImage||'/assets/media-placeholder.svg','card')||''} alt="${esc(c.title)}" loading="${index===0?'eager':'lazy'}" decoding="async"></div>
      <div class="blog-card-copy"><span>${esc([c.type,c.category].filter(Boolean).join(' · ')||'Journal')}</span><h2>${esc(c.title)}</h2>
        <p>${esc(c.excerpt||String(c.body||'').slice(0,150))}</p><small>${minutes(c)} min read${date} ↗</small></div>
    </a>
    <button type="button" class="collection-save" data-save-story="${esc(c.slug)}" aria-label="Bookmark: ${esc(c.title)}" aria-pressed="${Boolean(readState(c.slug).saved)}"></button>
  </article>`;
}
async function load(){const r=await fetch('/api/public/content',{cache:'no-store'}),d=r.ok?await r.json():{};items=Array.isArray(d.content)&&d.content.length?d.content:(DEMO_PREVIEW?demoContent:[]);const pathSlug=location.pathname.startsWith('/journal/')?decodeURIComponent(location.pathname.split('/').filter(Boolean).pop()||''):'';const slug=pathSlug||new URLSearchParams(location.search).get('slug'),grid=$('#blogGrid');enhanceCollection(items,slug,DEMO_PREVIEW);if(slug){const c=items.find(x=>x.slug===slug);if(!c){grid.innerHTML='<div class="public-empty-state is-error"><span>JOURNAL</span><strong>Content not found.</strong><p>This article may have moved or is no longer published.</p></div>';return}document.title=c.seoTitle||c.title+' — Mahmudul Hassan';const mdm=document.querySelector('meta[name=description]');if(mdm)mdm.setAttribute('content',(c.seoDescription||c.excerpt||c.body.slice(0,160)).slice(0,160));let can=document.querySelector('link[rel=canonical]');if(!can){can=document.createElement('link');can.rel='canonical';document.head.appendChild(can)}can.href=new URL('/journal/'+encodeURIComponent(c.slug),location.origin).href;$('.blog-hero').hidden=true;
grid.classList.add('reading');
grid.innerHTML=`<article class="article"><a class="article-back" href="/blog.html${DEMO_PREVIEW?'?demo=1':''}">← BACK TO JOURNAL</a><span class="kicker">${minutes(c)} MIN READ · ${esc(c.type)} / ${esc(c.category||'JOURNAL')}</span><h1>${esc(c.title)}</h1>${c.excerpt?`<p class="article-excerpt">${esc(c.excerpt)}</p>`:''}<img class="article-cover" fetchpriority="high" decoding="async" src="${esc(c.coverImage||'/assets/media-placeholder.svg')}" ${window.mhVariants?.(c.coverImage||'/assets/media-placeholder.svg','wide')||''} alt="${esc(c.title)}"><div class="article-body">${md(c.body)}</div><div class="article-meta">${esc(c.author||'Mahmudul Hassan')} · ${c.publishedAt?new Date(c.publishedAt).toLocaleDateString():''}</div></article>`;
readingTools(grid.querySelector('.article'),c.slug);
const next=items[(items.indexOf(c)+1)%items.length];
if(next!==c)grid.querySelector('.article').insertAdjacentHTML('beforeend',`<a class="folio-next" href="/journal/${encodeURIComponent(next.slug)}${DEMO_PREVIEW?'?demo=1':''}"><span>Read next ↗</span><strong>${esc(next.title)}</strong></a>`);
return}
if(items.length)return journalIndex(grid);
grid.innerHTML='<div class="public-empty-state"><span>JOURNAL</span><strong>No published stories yet.</strong><p>New notes, case studies and field observations will appear here.</p></div>'}
applyPageExperience().then(load).catch(()=>{$('#blogGrid').innerHTML='<div class="public-empty-state is-error"><span>JOURNAL STATUS</span><strong>Could not load journal content.</strong><p>Please refresh in a moment or return to the homepage.</p></div>'});
const cursor=document.querySelector('.cursor');if(document.body.classList.contains('home-custom-cursor')&&cursor&&matchMedia('(pointer:fine)').matches){let x=innerWidth/2,y=innerHeight/2,tx=x,ty=y;addEventListener('pointermove',e=>{tx=e.clientX;ty=e.clientY});(function f(){x+=(tx-x)*.18;y+=(ty-y)*.18;cursor.style.left=x+'px';cursor.style.top=y+'px';requestAnimationFrame(f)})()}
