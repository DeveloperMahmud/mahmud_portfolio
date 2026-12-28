(()=>{
  'use strict';
  const families={
    navigation:new Set(['NAVIGATION','SOCIAL_LINKS']),
    hero:new Set(['HERO','INTERACTIVE_HERO','TYPEWRITER_HEADING','FLOATING_MOCKUP','BENTO_SNAPSHOT']),
    media:new Set(['IMAGE','VIDEO','GALLERY','BEFORE_AFTER','MEDIA_MOSAIC','EDITORIAL_SHOWCASE','SELECTED_WORK','PROJECT_GRID']),
    cards:new Set(['FEATURE_CARDS','SERVICE_CARDS','SERVICE_PACKAGES','COLLECTION_GRID','FLOATING_CARDS','TOOLS_SKILLS','CREATIVE_TOOL','CREATIVE_TOOL_CATALOG']),
    timeline:new Set(['PROCESS_TIMELINE','CASE_STORY','WORK_PROCESS','JOURNEY_STRIP']),
    metrics:new Set(['STATS','ANIMATED_COUNTER','OUTCOME_METRICS','TRUST_STRIP','TRUST_SECTION','BRAND_MARQUEE']),
    quote:new Set(['QUOTE','TESTIMONIALS','FAQ','CONTACT_FORM','AVAILABILITY_CTA','CTA']),
    layout:new Set(['SECTION','COLUMNS','DIVIDER','SPACER','ANIMATED_RIBBON'])
  };

  function previewKind(type=''){
    const value=String(type).toUpperCase();
    for(const [kind,types] of Object.entries(families))if(types.has(value))return kind;
    if(/IMAGE|MEDIA|GALLERY|VIDEO|PROJECT|WORK/.test(value))return 'media';
    if(/CARD|SERVICE|TOOL|SKILL|PACKAGE|COLLECTION/.test(value))return 'cards';
    if(/HERO|HEADING|MOCKUP|BENTO/.test(value))return 'hero';
    if(/STAT|METRIC|COUNTER|TRUST|BRAND/.test(value))return 'metrics';
    if(/PROCESS|TIMELINE|JOURNEY|STORY/.test(value))return 'timeline';
    if(/CTA|QUOTE|FAQ|FORM|TESTIMONIAL/.test(value))return 'quote';
    return 'text';
  }

  function part(className,parent){
    const node=document.createElement('span');
    node.className=className;
    parent.append(node);
    return node;
  }

  function buildPreview(type){
    const kind=previewKind(type),preview=document.createElement('span');
    preview.className='widget-thumb widget-thumb-'+kind;
    preview.dataset.previewKind=kind;
    preview.setAttribute('aria-hidden','true');
    preview.title='';
    if(kind==='navigation'){
      part('thumb-brand',preview);const links=part('thumb-links',preview);for(let i=0;i<4;i++)part('thumb-line',links);part('thumb-action',preview);
    }else if(kind==='hero'){
      const copy=part('thumb-copy',preview);part('thumb-kicker',copy);part('thumb-title',copy);part('thumb-title short',copy);part('thumb-action',copy);part('thumb-visual',preview);
    }else if(kind==='media'){
      part('thumb-picture primary',preview);part('thumb-picture secondary',preview);part('thumb-caption',preview);
    }else if(kind==='cards'){
      for(let i=0;i<3;i++){const card=part('thumb-card',preview);part('thumb-icon',card);part('thumb-line',card);part('thumb-line short',card)}
    }else if(kind==='timeline'){
      const rail=part('thumb-rail',preview);for(let i=0;i<4;i++){const step=part('thumb-step',rail);part('thumb-dot',step);part('thumb-line',step)}
    }else if(kind==='metrics'){
      for(let i=0;i<3;i++){const metric=part('thumb-metric',preview);part('thumb-number',metric);part('thumb-line',metric)}
    }else if(kind==='quote'){
      part('thumb-mark',preview);const copy=part('thumb-copy',preview);part('thumb-title',copy);part('thumb-line',copy);part('thumb-line short',copy);part('thumb-action',preview);
    }else if(kind==='layout'){
      part('thumb-block wide',preview);part('thumb-block',preview);part('thumb-block',preview);
    }else{
      part('thumb-kicker',preview);part('thumb-title',preview);part('thumb-line',preview);part('thumb-line short',preview);
    }
    return preview;
  }

  function decorateCard(card){
    if(!(card instanceof HTMLElement)||card.querySelector(':scope > .widget-thumb'))return;
    const type=card.dataset.widgetType||'';
    const preview=buildPreview(type),handle=card.querySelector(':scope > .widget-drag-handle');
    card.dataset.previewKind=preview.dataset.previewKind;
    if(handle)card.insertBefore(preview,handle);else card.append(preview);
  }

  function decorateRoot(root=document){
    root.querySelectorAll?.('.widget-card[data-widget-type]').forEach(decorateCard);
  }

  const start=()=>{
    const root=document.querySelector('#widgetLibrary');
    if(!root)return;
    decorateRoot(root);
    new MutationObserver(()=>decorateRoot(root)).observe(root,{childList:true,subtree:true});
  };
  window.StudioWidgetPreviews={decorateRoot,previewKind};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
