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
    tools.after(toggle);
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
