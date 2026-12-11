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
      timers.set(section,setTimeout(()=>{delete section.dataset.wrapping},720));
    }
    lastCurrent.set(section,now);
  };
  const observe=()=>root.querySelectorAll('[data-stack-slider]').forEach(section=>{
    if(section.dataset.wrapObserved)return;
    section.dataset.wrapObserved='true';lastCurrent.set(section,currentOf(section));
    new MutationObserver(()=>watch(section)).observe(section,{subtree:true,childList:true,attributes:true,attributeFilter:['data-offset']});
  });
  observe();new MutationObserver(observe).observe(root,{childList:true,subtree:true});
})();
