(() => {
  const root = document.querySelector('#projectDetail');
  if (!root) return;

  let enhanced = false;
  const labelSection = (heading, index) => {
    if (!heading.id) heading.id = `case-section-${index + 1}`;
    const block = heading.closest('.case-block');
    block?.style.setProperty('--case-index', `'${String(index + 1).padStart(2, '0')}'`);
    return { id: heading.id, label: heading.textContent.trim() };
  };

  const updateProgress = () => {
    const article = root.querySelector('.project-detail');
    const bar = document.querySelector('.case-progress span');
    if (!article || !bar) return;
    const rect = article.getBoundingClientRect();
    const distance = Math.max(1, article.offsetHeight - innerHeight);
    const value = Math.max(0, Math.min(1, -rect.top / distance));
    bar.style.transform = `scaleX(${value})`;
  };

  function enhance() {
    if (enhanced) return;
    const article = root.querySelector('.project-detail');
    if (!article) return;
    enhanced = true;

    const progress = document.createElement('div');
    progress.className = 'case-progress';
    progress.setAttribute('aria-hidden', 'true');
    progress.innerHTML = '<span></span>';
    document.body.append(progress);

    const headings = [...article.querySelectorAll('.case-block h2')]
      .filter(heading => heading.textContent.trim())
      .map(labelSection);
    const hero = article.querySelector('.project-detail-hero-frame');
    const cover = hero?.querySelector('img');
    if (hero) {
      const hideUnavailable = () => { hero.hidden = true; };
      if (!cover || (cover.complete && !cover.naturalWidth)) hideUnavailable();
      else cover.addEventListener('error', hideUnavailable, { once:true });
    }
    const blocks = article.querySelector('.case-blocks, .project-detail-grid, .project-detail-gallery');
    const actions = document.createElement('section');
    actions.className = 'case-study-actions';
    actions.setAttribute('aria-label', 'Case study controls');
    actions.innerHTML = `<div><span>CASE STUDY</span><strong>${headings.length ? `${headings.length} section${headings.length===1?'':'s'}` : 'Project overview'}</strong></div>
      <nav aria-label="Case study sections">
        ${headings.slice(0, 5).map((item, index) => `<a href="#${item.id}"><b>${String(index + 1).padStart(2, '0')}</b>${item.label}</a>`).join('')}
      </nav>
      <div class="case-study-buttons">
        ${blocks ? '<button type="button" data-case-start>Start reading ↓</button>' : ''}
      </div>
      `;
    (hero || article.firstElementChild)?.insertAdjacentElement('afterend', actions);

    actions.querySelector('[data-case-start]')?.addEventListener('click', () => {
      blocks.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      blocks.setAttribute('tabindex', '-1');
      blocks.focus({ preventScroll: true });
    });
    addEventListener('scroll', updateProgress, { passive: true });
    addEventListener('resize', updateProgress, { passive: true });
    updateProgress();
  }

  const observer = new MutationObserver(enhance);
  observer.observe(root, { childList: true });
  enhance();
})();
