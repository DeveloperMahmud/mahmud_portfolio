(() => {
  const main=document.querySelector('main');
  if(!main)return;
  // Anchor the two independent launchers to the compact header, clear of page copy.
  const menu=document.querySelector('header.header .menu-toggle');
  if(menu){
    const dock=()=>{
      const rect=menu.getBoundingClientRect();
      const active=rect.width>0 && innerWidth<=960;
      document.body.classList.toggle('home-chat-docked',active);
      if(!active)return;
      document.body.style.setProperty('--chat-right',innerWidth-rect.left+8+'px');
      document.body.style.setProperty('--chat-top',rect.top+rect.height/2-22+'px');
    };
    new ResizeObserver(dock).observe(menu.closest('header'));
    window.addEventListener('resize',dock,{passive:true});
    document.fonts.ready.then(dock);

  }
  function questions(items){
    const list=document.querySelector('#homeQuestions');
    const rows=Array.isArray(items)?items:HomeStructure.questions;
    list.replaceChildren();
    for(const row of rows.slice(0,10)){
      if(!row?.question?.trim?.()||!row.answer?.trim?.())continue;
      const details=document.createElement('details');
      const summary=document.createElement('summary');
      const answer=document.createElement('p');
      summary.textContent=row.question;
      answer.textContent=row.answer;
      details.append(summary,answer);
      list.append(details);
    }
  }
  async function showcase(featured,comparison){
    const response=await (window.homePublicRead||fetch)('/api/public/projects',{cache:'no-store'}).catch(()=>null);
    if(!response?.ok)return;
    const {projects}=await response.json().catch(()=>({}));
    if(!Array.isArray(projects))return;
    const published=document.getElementById('publishedWork');
    if(published && projects.length){
      published.textContent=projects.length+' published project'+(projects.length===1?'':'s')+' ↗';
      published.hidden=false;
    }
    function element(tag,text){
      const node=document.createElement(tag);
      node.textContent=text||'';
      return node;
    }
    function image(asset,alt){
      const img=element('img');
      img.alt=alt;
      img.loading='lazy';
      img.decoding='async';
      img.src=asset;
      return img;
    }
    function projectLink(item,label){
      const link=element('a',label+' ↗');
      link.className='button button-fill';
      link.href='/work/'+encodeURIComponent(item.slug);
      return link;
    }
    function show(id,...children){
      const section=document.getElementById(id);
      if(!section)return;
      section.querySelector('.case-layout').replaceChildren(...children);
      if(section.dataset.studioHidden!=='true')section.hidden=false;
    }
    const brush='round-powder-brush-amazon-premium-a-plus';
    const item=projects.find(p=>p.slug===(featured.projectSlug||brush));
    if(item?.coverImage){
      const copy=element('div');
      copy.append(element('small',item.category),element('h3',item.title));
      if(item.challenge)copy.append(element('strong','The challenge'),element('p',item.challenge));
      if(item.approach||item.description)copy.append(element('strong','The approach'),element('p',item.approach||item.description));
      copy.append(projectLink(item,'View case study'));
      const art=projectLink(item,'');
      art.className='case-art';
      art.replaceChildren(image(item.coverImage,item.title));
      show('featured-case',art,copy);
    }
    const tint='color-changing-lip-cheek-tint-amazon-premium-a-plus';
    const source=projects.find(p=>p.slug===(comparison.projectSlug||tint));
    if(!Array.isArray(source?.gallery))return;
    const after=source.gallery[Number(comparison.afterNumber||2)-1];
    const before=source.gallery[Number(comparison.beforeNumber)-1];
    if(!after?.url||before?.url===after.url)return;
    const left=element('div'),right=element('div');
    left.append(element('small','Before'));
    right.append(element('small','After'));
    if(before?.url){
      left.append(image(before.url,before.alt||source.title));
      right.append(image(after.url,after.alt||source.title));
    }else if(source.slug===tint&&!Number(comparison.beforeNumber)&&after.url.endsWith('/color-changing-lip-tint/full-board.webp')){
      // These two photos are embedded in one original 1464 × 3600 A+ board.
      for(const [panel,caption] of [[left,'Lips before application'],[right,'Lips after applying the Matcha Latte tint']]){
        const frame=element('div');
        frame.className='tint-detail';
        frame.append(image(after.url,caption));
        panel.append(frame);
      }
    }else return;
    const footer=element('div');
    footer.className='comparison-caption';
    footer.append(element('strong',source.title),projectLink(source,'See full project'));
    show('before-after',left,right,footer);
  }
  // Only number visible headings. Hide inactive modules without changing CMS order.
  // ResizeObserver reports visible section sizes after the browser has laid out
  // the page. Numbering must not force layout while CMS content is mounting.
  const sized=new WeakSet();
  const sizes=new ResizeObserver(entries=>{
    let changed=false;
    for(const entry of entries){
      const visible=(entry.borderBoxSize?.[0]?.blockSize??entry.contentRect.height)>0;
      if(visible===sized.has(entry.target))continue;
      if(visible)sized.add(entry.target);else sized.delete(entry.target);
      changed=true;
    }
    if(changed)refresh();
  });
  function renumber(){
    let index=0;
    const updates=[];
    for(const el of main.children){
      sizes.observe(el);
      if((el.dataset.homeDefaultOff==='true'&&!el.dataset.homeStudioBlock) || el.dataset.homeDisabled==='true'||el.dataset.studioHidden==='true')continue;
      if(el.matches('.hero,.brand-strip')){if(sized.has(el)||el.id==='brandSamples')index++;continue}
      if(el.id==='testimonials'&&!sized.has(el)){index++;continue}
      if(!sized.has(el))continue;
      const label=el.querySelector(':scope > .special-head .kicker, :scope > .amazon-intro .kicker, :scope > .section-head .kicker, :scope > .contact-inner > .kicker, :scope > .kicker, #creativeLabTeaserEyebrow');
      if(!label||label.hidden||label.children.length)continue;
      const value=label.textContent.replace(/^\s*\d+\s*\/\s*/,'').trim();
      const joined=el.id==='tools'&&el.previousElementSibling?.id==='skills'&&sized.has(el.previousElementSibling);
      const title=joined?value:String(++index).padStart(2,'0')+' / '+value;
      if(label.textContent!==title)updates.push([label,title]);
    }
    for(const [label,title] of updates){
      label.textContent=title;
      label.dataset.numbered=title;
    }
  }
  let frame;
  let ready=Boolean(document.documentElement.dataset.homeBaseReady);
  function refresh(){
    if(!ready)return;
    clearTimeout(frame);
    frame=setTimeout(renumber,60);
  }
  // Wait for visibility/order changes to settle before measuring sections.
  const observer=new MutationObserver(records=>{
    if(records.some(({target})=>target===main||target.parentNode===main||target.matches?.('.kicker')&&target.dataset.numbered!==target.textContent))refresh();
  });
  observer.observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','data-home-disabled','data-home-device']});
  function startNumbering(){
    ready=true;
    refresh();
  }
  for(const event of ['homepage:base-ready','homepage-studio:applied'])document.addEventListener(event,startNumbering);
  document.addEventListener('portfolio:content-ready',refresh);
  window.addEventListener('load',startNumbering,{once:true});
  window.addEventListener('resize',refresh,{passive:true});
  refresh();
  window.HomeJourney={questions,showcase};
})();
