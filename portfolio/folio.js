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
    const inquiry=document.createElement('a');
    inquiry.className='button button-fill';
    inquiry.href='/?intent=CLIENT&sourcePath='+encodeURIComponent(location.pathname)+'#contact';
    inquiry.textContent='Start a similar project ↗';
    article.insertBefore(inquiry,article.querySelector('.next-project'));
    for(const block of article.querySelectorAll('.case-before-after')){
      if(block.querySelectorAll('img').length!==2)continue;
      const slider=document.createElement('input');
      slider.type='range';
      slider.value='50';
      slider.setAttribute('aria-label','Compare before and after');
      slider.oninput=()=>block.style.setProperty('--split',slider.value+'%');
      const first=block.querySelector('img');
      const size=()=>{if(first.naturalWidth)block.style.setProperty('--compare-ratio',Math.max(.65,Math.min(2,first.naturalWidth/first.naturalHeight)))};
      first.addEventListener('load',size,{once:true});
      size();
      block.classList.add('compare');
      block.append(slider);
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
