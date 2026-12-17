(() => {
  'use strict';
  if(window.PortfolioMenus)return;
  const defaults={appearance:'GLASS_CAPSULE',alignment:'RIGHT',showLogo:true,showCta:true,dropdownHover:true,sticky:true};
  const locations={work:'WORK',services:'SERVICES',service:'SERVICES',studio:'STUDIO',hire:'HIRE',blog:'JOURNAL',journal:'JOURNAL',project:'WORK','creative-lab':'CREATIVE_LAB','creative-tool':'CREATIVE_LAB',index:'HOME'};
  function assigned(sets,location){
    return sets.find(set=>set.styles?.locations?.includes(location));
  }
  function header(sets,path=location.pathname){
    const key=path.split('/')[1].replace(/\.html$/,'')||'index';
    return assigned(sets,locations[key])||assigned(sets,'DEFAULT');
  }
  function valid(url){
    return typeof url==='string'&&!/[\s\\\u0000-\u001f]/.test(url)&&/^(?:\/(?!\/)|#.+|https?:\/\/[^/]|mailto:|tel:)/i.test(url);
  }
  function node(tag,cls,text){
    const el=document.createElement(tag);
    el.className=cls;
    if(text)el.textContent=text;
    return el;
  }
  function disclosure(parent,content,label,hover){
    const button=node('button','ms-toggle','⌄');
    button.type='button';
    button.setAttribute('aria-label',label);
    const set=open=>{
      button.setAttribute('aria-expanded',String(open));
      content.hidden=!open;
    };
    set(false);
    let timer,transient=false;
    function close(){clearTimeout(timer);set(false);transient=false}
    button.onclick=()=>{
      clearTimeout(timer);
      if(!transient)set(content.hidden);
      transient=false;
    };
    parent.append(button,content);
    if(hover){
      parent.addEventListener('pointerenter',e=>{
        clearTimeout(timer);
        if(e.pointerType==='mouse'&&content.hidden){transient=true;set(true)}
      });
      parent.addEventListener('pointerleave',()=>{
        if(transient)timer=setTimeout(()=>{if(!parent.contains(document.activeElement))close()},200);
      });
    }
    parent.addEventListener('focusout',e=>{if(!parent.contains(e.relatedTarget))close()});
    parent.addEventListener('focusin',cancel);
    function cancel(){clearTimeout(timer)}
    parent.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!content.hidden){e.stopPropagation();close();button.focus()}
    });
    content.addEventListener('click',e=>{if(e.target.closest('a'))close()});
  }
  function populate(root,items,styles,flags={},device,depth=0){
    if(depth>4)return;
    for(const item of items||[]){
      if(!item||!valid(item.url)||!item.label||item.enabled===false||item[device]===false)continue;
      if(item.style==='CTA'&&!styles.showCta)continue;
      if(flags.journal===false&&/blog\.html|\/journal(?:\/|$)/.test(item.url))continue;
      if(flags.projectArchive===false&&/^\/work(?:\.html)?(?:[?#]|$)/.test(item.url))continue;
      const row=node('div','ms-entry');
      for(const d of ['desktop','tablet','mobile'])if(item[d]===false)row.classList.add('ms-hide-'+d);
      const a=node('a','ms-link'+(item.style==='CTA'?' nav-managed-cta':''));
      a.href=item.url;
      if(item.newTab){a.target='_blank';a.rel='noopener noreferrer'}
      if(item.icon){
        const image=/^(?:https:\/\/|\/(?!\/))/.test(item.icon)&&valid(item.icon);
        const icon=image?node('img','ms-icon'):node('span','ms-icon',item.icon);
        if(image){icon.src=item.icon;icon.alt='';icon.width=18;icon.height=18;icon.loading='lazy'}
        icon.setAttribute('aria-hidden','true');
        a.append(icon);
      }
      a.append(document.createTextNode(item.label));
      if(item.badge)a.append(node('span','ms-badge',item.badge));
      row.append(a);
      if(item.children?.length){
        const sub=node('div','ms-sub');
        populate(sub,item.children,styles,flags,device,depth+1);
        if(sub.childElementCount)disclosure(row,sub,'Show links for '+item.label,styles.dropdownHover);
      }
      root.append(row);
    }
  }
  function render(target,data={},context={}){
    const settings=context.settings||context;
    const sets=settings.menuSets||settings.navigationPresets||[];
    const set=data.source==='NAMED'?sets.find(s=>s.id===data.menuSetId):
      sets.find(s=>s.isGlobal)||assigned(sets,'DEFAULT');
    if(!set?.items?.length)return false;
    const styles={...defaults,...set.styles,...data};
    const nav=node('nav','ms-menu');
    nav.dataset.look=styles.appearance;
    nav.dataset.align=styles.alignment;
    nav.setAttribute('aria-label',set.name);
    if(styles.showLogo){
      const brand=node('a','ms-brand',settings.siteName||'MH');
      brand.href='/';
      nav.append(brand);
    }
    const links=node('div','ms-links');
    populate(links,set.items,styles,settings.featureFlags,context.device);
    if(!links.children.length)return false;
    if(styles.appearance==='OVERLAY'){
      disclosure(nav,links,'Toggle menu',false);
      nav.querySelector('.ms-toggle').textContent='Menu ☰';
    }else nav.append(links);
    target.classList.add('ms-shell');
    target.classList.toggle('ms-sticky',!!styles.sticky);
    target.replaceChildren(nav);
    return true;
  }
  window.PortfolioMenus={render,header,assigned,populate,valid,defaults};
})();
