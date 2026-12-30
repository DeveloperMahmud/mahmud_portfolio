(() => {
  const grid = document.querySelector('#grid.project-grid');
  const tools = document.querySelector('.work-library-tools');
  if (grid && tools) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'folio-switch';
    toggle.setAttribute('aria-controls', grid.id);
    toggle.setAttribute('aria-pressed', 'false');
    toggle.textContent = '☷  List view';
    toggle.onclick = () => {
      const list = grid.classList.toggle('folio-list');
      toggle.setAttribute('aria-pressed', String(list));
      toggle.textContent = list ? '⊞  Grid view' : '☷  List view';
    };
    const actions = document.createElement('div');
    actions.className = 'work-view-actions';
    const archive = tools.querySelector('a');
    if (archive) actions.append(archive);
    actions.append(toggle);
    tools.append(actions);
  }

  function projectTools(article,row){
    const slug=decodeURIComponent(location.pathname.split('/').filter(Boolean).pop());
    const save=document.createElement('button');
    save.type='button';
    const key='mh:saved-work';
    function refresh(toggle=false){
      try{
        const saved=new Set(JSON.parse(localStorage.getItem(key)||'[]'));
        if(toggle){
          if(saved.has(slug))saved.delete(slug);else saved.add(slug);
          localStorage.setItem(key,JSON.stringify([...saved]));
        }
        save.textContent=saved.has(slug)?'Saved ✓':'Save project';
        save.setAttribute('aria-pressed',String(saved.has(slug)));
      }catch{save.disabled=true;save.textContent='Storage unavailable'}
    }
    save.onclick=()=>refresh(true);
    refresh();
    row.append(save);
    const chapters = new Map([
      ['design-breakdown','Process'], ['case-before-after','Compare'],
      ['case-system','Design system'], ['case-results','Results'],
      ['case-gallery','Gallery'], ['project-detail-gallery','Gallery'],
      ['related-work','Related work']
    ]);
    const nav = document.createElement('nav');
    nav.className = 'case-chapters';
    nav.setAttribute('aria-label','In this project');
    const seen = new Set();
    for (const section of article.querySelectorAll('.case-block,.project-detail-gallery,.related-work')) {
      const label = chapters.get([...section.classList].find(name => chapters.has(name)));
      if (!label || seen.has(label)) continue;
      seen.add(label);
      section.id = 'case-' + label.toLowerCase().replaceAll(' ','-');
      section.tabIndex = -1;
      const link = document.createElement('a');
      link.href = '#' + section.id;
      link.textContent = label + ' ↓';
      nav.append(link);
    }
    if (seen.size > 1) article.querySelector('.project-detail-hero-frame')?.before(nav);
    for(const block of article.querySelectorAll('.case-before-after')){
      const images = [...block.querySelectorAll('img')];
      if(images.length!==2 || images[0].src===images[1].src ||
         images.some(img=>img.src.endsWith('/media-placeholder.svg')))continue;
      const slider=document.createElement('input');
      slider.type='range';
      slider.value='50';
      slider.setAttribute('aria-label','Compare before and after');
      slider.oninput=()=>{
        block.style.setProperty('--split',slider.value+'%');
        slider.setAttribute('aria-valuetext',slider.value+'% '+images[0].alt+', '+(100-slider.value)+'% '+images[1].alt);
      };
      slider.oninput();
      const first=block.querySelector('img');
      const size=()=>{if(first.naturalWidth)block.style.setProperty('--compare-ratio',Math.min(3,first.naturalWidth/first.naturalHeight))};
      first.addEventListener('load',size,{once:true});
      size();
      block.classList.add('compare');
      const grip = document.createElement('span');
      grip.className = 'compare-grip';
      grip.setAttribute('aria-hidden','true');
      grip.textContent = '↔';
      grip.onpointerdown = event => {
        if (!event.isPrimary || event.button !== 0) return;
        event.preventDefault();
        grip.setPointerCapture(event.pointerId);
        slider.focus({preventScroll:true});
      };
      // A fast release can arrive before the last coalesced move.
      grip.onpointerup = grip.onpointermove = event => {
        if (!grip.hasPointerCapture(event.pointerId)) return;
        const rect = first.getBoundingClientRect();
        slider.value = String(100 * (event.clientX - rect.left) / rect.width);
        slider.oninput();
      };
      block.append(slider,grip);
      for (const img of images) img.addEventListener('error',()=>{
        block.classList.remove('compare');
        slider.remove();
        grip.remove();
      },{once:true});
    }
  }

  const root = document.querySelector('#projectDetail, #blogGrid');
  if (!root) return;
  function enhance() {
    const article = root.querySelector('.project-detail, .article');
    const back = article?.querySelector('.article-back');
    if (!back) return;
    observer.disconnect();
    const row = document.createElement('div');
    row.className = 'folio-actions';
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.textContent = 'Copy link ↗';
    copy.setAttribute('aria-live','polite');
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        copy.textContent = 'Link copied ✓';
        setTimeout(() => copy.textContent = 'Copy link ↗', 2200);
      } catch { window.prompt('Copy this link', location.href); }
    };
    back.before(row);
    row.append(back,copy);
    if(article.classList.contains('project-detail')) projectTools(article,row);
    const bar = document.createElement('div');
    bar.className = 'folio-progress';
    bar.setAttribute('aria-hidden','true');
    document.body.append(bar);
    function progress() {
      const rect = article.getBoundingClientRect();
      const fraction = Math.min(1,Math.max(0,-rect.top / Math.max(1,rect.height-innerHeight)));
      bar.style.transform = 'scaleX(' + fraction + ')';
    }
    addEventListener('scroll',progress,{passive:true});
    addEventListener('resize',progress);
    new ResizeObserver(progress).observe(article);
    progress();
  }
  const observer = new MutationObserver(enhance);
  observer.observe(root,{childList:true,subtree:true});
  enhance();
})();
