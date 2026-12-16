
  'use strict';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);


  export function enhance(items,slug,demo) {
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
