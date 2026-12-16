
  'use strict';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);


  function imageUrl(project) {
    const raw = String(project.homepageImage || project.coverImage || '').trim();
    return /^(?:https:\/\/|\/(?!\/))/.test(raw) ? raw : '';
  }

export function enhance(projects,demo,editorial) {
    const controls = document.querySelector('.archive-controls');
    const results = document.querySelector('#archiveResults');
    if (!controls || !results || document.querySelector('.archive-featured')) return;
    const candidates=projects.filter(item=>item.slug && imageUrl(item) && !/^test$/i.test(item.title?.trim()));
      const project=candidates.find(item=>item.featured)||candidates[0];
      if(!project)return;
      const section = document.createElement('section');
      section.className = 'archive-featured';
      section.setAttribute('aria-labelledby', 'archiveFeaturedTitle');
      section.innerHTML = `<a href="/work/${encodeURIComponent(project.slug)}${demo ? '?demo=1' : ''}"><div><span>FEATURED CASE STUDY</span><h2 id="archiveFeaturedTitle">${escapeHtml(project.homepageTitle || project.title)}</h2><p>${escapeHtml(project.projectSubtitle || project.description || [project.category, project.service].filter(Boolean).join(' · '))}</p><strong>VIEW CASE STUDY ↗</strong></div><img src="${escapeHtml(imageUrl(project))}" alt="${escapeHtml(project.title)}" decoding="async"></a>`;
      if(!new URLSearchParams(location.search).has('category'))controls.before(section);
      const categories=new Map();
      for(const item of candidates){
        if(item.category&&!categories.has(item.category))categories.set(item.category,item);
      }
      if(editorial.enabled!==false && categories.size>1 && !new URLSearchParams(location.search).has('category')){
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
