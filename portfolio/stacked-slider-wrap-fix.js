(()=>{
  'use strict';
  const root=document.querySelector('#stackedSliderModules');
  if(!root)return;
  const timers=new WeakMap(),lastCurrent=new WeakMap();
  const currentOf=section=>Number((section.querySelector('.stack-slider-count')?.textContent||'').split('/')[0])||0;
  const watch=section=>{
    const now=currentOf(section),previous=lastCurrent.get(section)||now;
    if(previous>now&&previous===Number((section.querySelector('.stack-slider-count')?.textContent||'').split('/')[1])){
      section.dataset.wrapping='true';
      clearTimeout(timers.get(section));
      timers.set(section,setTimeout(()=>{delete section.dataset.wrapping;delete section.dataset.wrapDirection},760));
    }
    lastCurrent.set(section,now);
  };
  const observe=()=>root.querySelectorAll('[data-stack-slider]').forEach(section=>{
    if(section.dataset.wrapObserved)return;
    section.dataset.wrapObserved='true';lastCurrent.set(section,currentOf(section));
    section.addEventListener('click',event=>{
      const control=event.target.closest('[data-stack-next],[data-stack-prev]');
      if(!control)return;
      const count=section.querySelector('.stack-slider-count')?.textContent||'',parts=count.split('/').map(value=>Number(value.trim()));
      const wraps=(control.hasAttribute('data-stack-next')&&parts[0]===parts[1])||(control.hasAttribute('data-stack-prev')&&parts[0]===1);
      if(!wraps)return;
      section.dataset.wrapping='true';section.dataset.wrapDirection=control.hasAttribute('data-stack-next')?'forward':'backward';clearTimeout(timers.get(section));
      timers.set(section,setTimeout(()=>{delete section.dataset.wrapping;delete section.dataset.wrapDirection},760));
    },true);
    new MutationObserver(()=>watch(section)).observe(section,{subtree:true,childList:true,attributes:true,attributeFilter:['data-offset']});
  });
  observe();new MutationObserver(observe).observe(root,{childList:true,subtree:true});
})();
