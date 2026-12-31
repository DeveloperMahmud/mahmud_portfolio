(() => {
  const main=document.querySelector('main');
  if(!main)return;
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
    const filter='xle-4040-water-filtration-amazon';
    const source=projects.find(p=>p.slug===(comparison.projectSlug||filter));
    if(!Array.isArray(source?.gallery))return;
    const gallery=source.gallery;
    const after=gallery[Number(comparison.afterNumber||2)-1];
    const before=gallery[Number(comparison.beforeNumber)-1];
    if(!after?.url||before?.url===after.url)return;
    const left=element('div'),right=element('div');
    if(before?.url){
      left.append(element('small','Before'),image(before.url,before.alt||source.title));
    }else if(source.slug===filter&&!Number(comparison.beforeNumber)){
      left.append(element('small','Before / Sample brief'),element('h3','XLE-4040 membrane'),
        element('p','Show the full cartridge, the connection at the end and the dimensions. Help a buyer check the fit without losing sight of the product.'),
        element('p','Illustrative brief written for this comparison.'));
    }else return;
    right.append(element('small','After / Final artwork'),image(after.url,after.alt||source.title));
    left.append(projectLink(source,'View the project'));
    show('before-after',left,right);
  }
  // Only number visible headings. Hide inactive modules without changing CMS order.
  function renumber(){
    let index=0;
    for(const el of main.children){
      if((el.dataset.homeDefaultOff==='true'&&!el.dataset.homeStudioBlock) || el.dataset.homeDisabled==='true'||el.dataset.studioHidden==='true')continue;
      if(el.matches('.hero,.brand-strip')){if(el.offsetHeight)index++;continue}
      if(el.id==='testimonials'&&!el.offsetHeight){index++;continue}
      if(!el.offsetHeight)continue;
      const label=el.querySelector(':scope > .special-head .kicker, :scope > .amazon-intro .kicker, :scope > .section-head .kicker, :scope > .contact-inner > .kicker, :scope > .kicker, #creativeLabTeaserEyebrow');
      if(!label||!label.offsetHeight||label.children.length)continue;
      const value=label.textContent.replace(/^\s*\d+\s*\/\s*/,'').trim();
      const joined=el.id==='tools'&&el.previousElementSibling?.id==='skills'&&el.previousElementSibling.offsetHeight;
      const title=joined?value:String(++index).padStart(2,'0')+' / '+value;
      if(label.textContent!==title)label.textContent=title;
    }
  }
  let frame;
  function refresh(){
    if(frame)return;
    frame=requestAnimationFrame(()=>{frame=null;renumber()});
  }
  const observer=new MutationObserver(records=>{
    if(records.some(({target})=>target===main||target.parentNode===main||target.matches?.('.kicker')))refresh();
  });
  observer.observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','data-home-disabled','data-home-device']});
  for(const event of ['homepage:base-ready','homepage-studio:applied','portfolio:content-ready'])document.addEventListener(event,refresh);
  window.addEventListener('resize',refresh,{passive:true});
  window.HomeJourney={questions,showcase};
})();
