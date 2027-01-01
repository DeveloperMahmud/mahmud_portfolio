import('/public-media.js');
const enhanceCollection=(()=>{
  'use strict';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);


  function imageUrl(project) {
    const raw = String(project.homepageImage || project.coverImage || '').trim();
    return /^(?:https:\/\/|\/(?!\/)|assets\/)/.test(raw) ? raw : '/assets/media-placeholder.svg';
  }

function enhance(projects,demo,editorial) {
    const controls = document.querySelector('.archive-controls');
    const results = document.querySelector('#archiveResults');
    if (!controls || !results || document.querySelector('.archive-featured')) return;
    const candidates=projects.filter(item=>item.slug && imageUrl(item) && !/^test$/i.test(item.title?.trim()));
      const project=candidates.find(item=>item.featured)||candidates[0];
      if(!project)return;
      const section = document.createElement('section');
      section.className = 'archive-featured';
      section.setAttribute('aria-labelledby', 'archiveFeaturedTitle');
      section.innerHTML = `<a href="/work/${encodeURIComponent(project.slug)}${demo ? '?demo=1' : ''}"><div><span>FEATURED CASE STUDY</span><h2 id="archiveFeaturedTitle">${escapeHtml(project.homepageTitle || project.title)}</h2><p>${escapeHtml(project.projectSubtitle || project.description || [project.category, project.service].filter(Boolean).join(' · '))}</p><strong>VIEW CASE STUDY ↗</strong></div><img src="${escapeHtml(imageUrl(project))}" ${window.mhVariants?.(imageUrl(project),'card')||''} alt="${escapeHtml(project.title)}" decoding="async"></a>`;
      controls.before(section);
      const categories=new Map();
      for(const item of candidates){
        if(item.category&&!categories.has(item.category))categories.set(item.category,item);
      }
      if(editorial.enabled!==false && categories.size>1){
        const directions=document.createElement('section');
        directions.className='work-directions';
        directions.innerHTML='<span>'+escapeHtml(editorial.eyebrow||'Selected directions')+'</span><h2>'+escapeHtml(editorial.heading||'Explore by discipline.')+'</h2>';
        const grid=document.createElement('div');
        for(const [category,item] of [...categories].slice(0,3)){
          const link=document.createElement('a');
          const target=new URL('/work.html',location.origin);
          target.searchParams.set('category',category);
          if(demo)target.searchParams.set('demo','1');
          link.href=target.href+'#archiveResults';
          link.innerHTML='<img loading="lazy" alt="" src="'+escapeHtml(imageUrl(item))+'"><strong>'+escapeHtml(category)+' ↗</strong>';
          grid.append(link);
        }
        directions.append(grid);
        controls.before(directions);
      }
      const next = document.createElement('aside');
      next.className = 'collection-next-step';
      next.innerHTML = '<span>HAVE A PROJECT IN MIND?</span><h2>Start with the goal, audience and deliverables.</h2><div><a class="button button-fill" href="/?intent=CLIENT&sourcePath=/work.html&quote=1#contact">REQUEST A QUOTE ↗</a><a class="button" href="/services">EXPLORE SERVICES</a></div>';
      results.after(next);
}

return enhance;
})();

(()=>{const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),DEMO_REQUESTED=new URLSearchParams(location.search).get('demo')==='1';let DEMO_PREVIEW=false,projects=[],compact=false,searchTimer;
let editorial={};
async function applyPageExperience(){if(DEMO_REQUESTED){try{DEMO_PREVIEW=(await fetch('/api/auth/me',{credentials:'include',cache:'no-store'})).ok}catch{}}if(DEMO_PREVIEW){const bar=document.createElement('div');bar.className='demo-preview-banner';bar.innerHTML='<strong>ADMIN DEMO PREVIEW</strong><span>Sample content is private to this preview URL.</span><nav><a href="/?demo=1">HOME</a><a href="/blog.html?demo=1">JOURNAL</a><a href="/">EXIT</a></nav>';document.body.prepend(bar);document.body.classList.add('demo-preview-active')}try{const r=await fetch('/api/public/settings',{cache:'no-store'}),d=r.ok?await r.json():{},s=d.settings||{},footer=s.footerConfig||{},about=s.aboutConfig||{};editorial=s.sliderConfig?.editorialHome||{};document.body.classList.toggle('nav-always-visible',footer.stickyNavigation!==false);if(about.cvUrl)document.querySelector('.desktop-nav:not([data-managed])')?.insertAdjacentHTML('beforeend',`<a data-public-cv class="nav-cv" href="/api/public/cv" aria-label="${esc(about.cvLabel||'DOWNLOAD CV')}" title="${esc(about.cvLabel||'DOWNLOAD CV')}">CV</a>`)}catch{}}
const demoProjects=[['demo-premium-a-plus','Premium A+ — Outdoor Hydration','Amazon / E-commerce','Premium A+','2026','/assets/demo-a-plus.svg'],['demo-amazon-listing','Amazon Listing — Smart Kitchen Tool','Amazon / E-commerce','Listing Images','2026','/assets/demo-listing.svg'],['demo-brand-identity','Brand Identity — Northline','Branding','Identity','2025','/assets/demo-brand.svg'],['demo-amazon-storefront','Amazon Storefront — Home & Living','Amazon / E-commerce','Storefront','2025','/assets/demo-store.svg'],['demo-product-motion','Product Motion — Launch Film','Motion','Product Film','2024','/assets/demo-motion.svg'],['demo-landing-page','Landing Page — Product Launch','Web','Landing Page','2024','/assets/demo-web.svg']].map((x,i)=>({slug:x[0],title:x[1],homepageTitle:x[1],category:x[2],service:x[3],year:x[4],coverImage:x[5],sortOrder:i}));
async function load(){try{const response=await fetch('/api/public/projects',{cache:'no-store'}),data=response.ok?await response.json():{};projects=Array.isArray(data.projects)&&data.projects.length?data.projects:(DEMO_PREVIEW?demoProjects:[]);enhanceCollection(projects,DEMO_PREVIEW,editorial);const categories=[...new Set(projects.map(p=>p.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b));$('#archiveCategory').innerHTML='<option value="">ALL CATEGORIES</option>'+categories.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');
restoreFromUrl(categories);render({syncUrl:false})}catch{$('#archiveResults').setAttribute('aria-busy','false');$('#archiveResults').innerHTML='<div class="public-empty-state is-error"><span>ARCHIVE STATUS</span><strong>The project archive is temporarily unavailable.</strong><p>Please refresh in a moment or return to the homepage.</p></div>'}}
let savedOnly=false;
const saved=new Set();
function readSaved(){
  try{
    const stored=JSON.parse(localStorage.getItem('mh:saved-work')||'[]');
    saved.clear();
    if(Array.isArray(stored))stored.forEach(slug=>saved.add(slug));
  }catch{}
}
readSaved();
function syncSaved(){
  readSaved();
  if(savedOnly){render();return}
  document.querySelectorAll('[data-save-work]').forEach(button=>button.setAttribute('aria-pressed',String(saved.has(button.dataset.saveWork))));
}
window.addEventListener('pageshow',event=>{if(event.persisted)syncSaved()});
window.addEventListener('storage',event=>{if(!event.key||event.key==='mh:saved-work')syncSaved()});
const savedFilter=document.createElement('button');
savedFilter.className='folio-switch';
savedFilter.type='button';
savedFilter.textContent='Saved projects';
savedFilter.setAttribute('aria-pressed','false');
savedFilter.onclick=()=>{
  savedOnly=!savedOnly;
  savedFilter.setAttribute('aria-pressed',String(savedOnly));
  render({push:true});
};
const controls=document.querySelector('.archive-controls');
controls.append(savedFilter);
const summary=document.createElement('div');
summary.className='collection-summary';
summary.innerHTML='<output aria-live="polite"></output><button type="button" hidden>Clear filters</button>';
controls.after(summary);
const reset=summary.querySelector('button');
reset.onclick=()=>{
  $('#archiveSearch').value='';
  $('#archiveCategory').value='';
  $('#archiveSort').value='order';
  savedOnly=false;
  savedFilter.setAttribute('aria-pressed','false');
  render({push:true});
  $('#archiveSearch').focus();
};
function restoreFromUrl(categories=[...$('#archiveCategory').options].slice(1).map(option=>option.value)){
  const params=new URLSearchParams(location.search),sort=params.get('sort');
  $('#archiveSearch').value=(params.get('q')||'').slice(0,120);
  $('#archiveCategory').value=categories.includes(params.get('category'))?params.get('category'):'';
  $('#archiveSort').value=['newest','oldest','title'].includes(sort)?sort:'order';
  compact=params.get('view')==='compact';
  savedOnly=params.get('saved')==='1';
  $('#archiveMode').setAttribute('aria-pressed',String(compact));
  savedFilter.setAttribute('aria-pressed',String(savedOnly));
}
function syncUrl(query,category,sort,push){

  const url=new URL(location.href);
  for(const key of ['q','category','sort','view','saved'])url.searchParams.delete(key);
  if(query)url.searchParams.set('q',$('#archiveSearch').value.trim());
  if(category)url.searchParams.set('category',category);
  if(sort!=='order')url.searchParams.set('sort',sort);
  if(compact)url.searchParams.set('view','compact');
  if(savedOnly)url.searchParams.set('saved','1');
  if(url.href!==location.href)history[push?'pushState':'replaceState'](history.state,'',url);
}
$('#archiveResults').addEventListener('click',event=>{
  const button=event.target.closest('[data-save-work]');
  if(!button)return;
  const slug=button.dataset.saveWork;
  try{
    const current=new Set(JSON.parse(localStorage.getItem('mh:saved-work')||'[]'));
    if(current.has(slug))current.delete(slug);else current.add(slug);
    localStorage.setItem('mh:saved-work',JSON.stringify([...current]));
    saved.clear();
    current.forEach(item=>saved.add(item));
    button.setAttribute('aria-pressed',String(saved.has(slug)));
    if(savedOnly){render();savedFilter.focus({preventScroll:true})}
  }catch{summary.querySelector('output').textContent='Storage unavailable'}
});
function render({syncUrl:shouldSync=true,push=false}={}){const query=$('#archiveSearch').value.trim().toLowerCase(),category=$('#archiveCategory').value,sort=$('#archiveSort').value;let rows=projects.filter(p=>(!savedOnly||saved.has(p.slug))&&(!category||p.category===category)&&(!query||[p.title,p.homepageTitle,p.client,p.category,p.service,p.year].some(v=>String(v||'').toLowerCase().includes(query))));rows.sort((a,b)=>sort==='newest'?(b.year||0)-(a.year||0):sort==='oldest'?(a.year||0)-(b.year||0):sort==='title'?String(a.homepageTitle||a.title).localeCompare(String(b.homepageTitle||b.title)):Number(/^test$/i.test(a.title.trim()))-Number(/^test$/i.test(b.title.trim()))||(a.sortOrder||0)-(b.sortOrder||0));const groups=rows.reduce((all,p)=>{const year=sort==='title'?'A–Z':sort==='order'?'Selected':p.year||'UNDATED';(all[year]||=[]).push(p);return all},Object.create(null)),root=$('#archiveResults');root.classList.toggle('compact',compact);
  const filterDescription=[category,query?`matching “${$('#archiveSearch').value.trim()}”`:'',savedOnly?'saved':''].filter(Boolean).join(', ');
  summary.querySelector('output').textContent=rows.length+(rows.length===1?' project':' projects')+(filterDescription?' · '+filterDescription:'');

  root.classList.toggle('by-year',sort==='oldest'||sort==='newest');
  root.setAttribute('aria-busy','false');
  reset.hidden=!(query||category||savedOnly||sort!=='order');
  document.querySelectorAll('.archive-featured,.work-directions').forEach(section=>section.hidden=Boolean(query||category||savedOnly));
  let visibleImages=0;
  root.innerHTML=Object.entries(groups).sort((a,b)=>(sort==='oldest'?1:-1)*String(a[0]).localeCompare(String(b[0]),undefined,{numeric:true})).map(([year,items])=>`<section class="archive-year"><div class="archive-year-label"><span>${esc(year)}</span><small>${items.length} PROJECT${items.length===1?'':'S'}</small></div><div class="archive-grid">${items.map(p=>`<div class="archive-entry"><a class="archive-card" href="/work/${encodeURIComponent(p.slug)}${DEMO_PREVIEW?'?demo=1':''}"><img src="${esc(p.homepageImage||p.coverImage||'/assets/media-placeholder.svg')}" ${window.mhVariants?.(p.homepageImage||p.coverImage||'/assets/media-placeholder.svg','card')||''} alt="${esc((p.sliderImage===(p.homepageImage||p.coverImage) && p.sliderImageAlt)||p.title)}" style="object-position:${p.coverImage===(p.homepageImage||p.coverImage) && /^50% (100|[0-9]{1,2})%$/.test(p.caseStudyStyle?.heroFocalPoint)?p.caseStudyStyle.heroFocalPoint:'50% 50%'}" loading="${visibleImages++<2?'eager':'lazy'}" decoding="async"><div><h2>${esc(p.homepageTitle||p.title)}</h2><p>${esc([p.category,p.service,p.year].filter(Boolean).join(' · '))}</p></div><span aria-hidden="true">VIEW ↗</span><span class="sr-only">View ${esc(p.title)}</span></a><button class="collection-save" type="button" data-save-work="${esc(p.slug)}" aria-label="Save project: ${esc(p.title)}" aria-pressed="${saved.has(p.slug)}"></button></div>`).join('')}</div></section>`).join('')||'<div class="public-empty-state"><span>NO MATCHES</span><strong>No published projects match these filters.</strong><p>Clear filters to return to the full archive.</p></div>';
  if(shouldSync)syncUrl(query,category,sort,push)
}
$('#archiveSearch').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(render,120)});
$('#archiveSearch').addEventListener('keydown',event=>{if(event.key==='Escape'&&event.currentTarget.value){event.preventDefault();event.currentTarget.value='';clearTimeout(searchTimer);render()}});
['archiveCategory','archiveSort'].forEach(id=>$('#'+id).addEventListener('change',()=>render({push:true})));
$('#archiveMode').addEventListener('click',e=>{compact=!compact;e.currentTarget.setAttribute('aria-pressed',String(compact));render({push:true})});
window.addEventListener('popstate',()=>{clearTimeout(searchTimer);restoreFromUrl();render({syncUrl:false})});
applyPageExperience().then(load)})();
