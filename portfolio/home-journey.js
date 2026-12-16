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
  // Only number visible headings. Hide inactive modules without changing CMS order.
  function renumber(){
    let index=0;
    for(const el of main.children){
      if(!el.offsetHeight||el.matches('.hero,.brand-strip'))continue;
      const label=el.querySelector(':scope > .special-head .kicker, :scope > .amazon-intro .kicker, :scope > .section-head .kicker, :scope > .contact-inner > .kicker, :scope > .kicker, #creativeLabTeaserEyebrow');
      if(!label||!label.offsetHeight||label.children.length)continue;
      const value=label.textContent.replace(/^\s*\d+\s*\/\s*/,'').trim();
      const title=String(++index).padStart(2,'0')+' / '+value;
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
  window.HomeJourney={questions};
})();
