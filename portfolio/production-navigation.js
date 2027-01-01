(()=>{'use strict';
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const safeUrl=value=>{try{const raw=String(value||'').trim();if(raw.startsWith('/')||raw.startsWith('#'))return raw;const url=new URL(raw,location.origin);return ['http:','https:','mailto:','tel:'].includes(url.protocol)?url.href:''}catch{return''}};
const defaultFlags={productionNavigation:false,motionIcons:true,contactForm:true,cvDownload:true,socialLinks:true,testimonials:true,journal:true,projectArchive:true};
const defaultNavigation=[
  {id:'home',label:'HOME',url:'/',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'work',label:'WORK',url:'/work.html',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'services',label:'SERVICES',url:'/services',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'about',label:'ABOUT',url:'/#about',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'skills',label:'SKILLS',url:'/#skills',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'creative-lab',label:'CREATIVE LAB',url:'/creative-lab',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'journal',label:'JOURNAL',url:'/blog.html',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'contact',label:'CONTACT',url:'/#contact',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'hire',label:'HIRE ME ↗',url:'/hire',enabled:true,desktop:true,mobile:true,style:'CTA'}
];
function allowed(item,flags,device){if(item.enabled===false||item[device]===false)return false;const url=String(item.url||item.href||'');if(!flags.journal&&/blog\.html|\/journal(?:\/|$)/.test(url))return false;if(!flags.projectArchive&&/work\.html/.test(url))return false;return true}
function links(items,flags,device){return items.filter(item=>allowed(item,flags,device)).map(item=>{let url=safeUrl(item.url||item.href)||'/';
  // Older CMS menus used Studio as the services overview.
  if (/^services?$/i.test(String(item.label || '').trim()) && ['/studio','/studio/','#services','/#services'].includes(url)) url='/services';
  return `<a class="${item.style==='CTA'?'nav-managed-cta':''}" href="${esc(url)}" ${item.newTab?'target="_blank" rel="noopener"':''}>${esc(item.label||'LINK')}</a>`}).join('')}
function applyFlags(flags){const map={motionIcons:'motion-off',contactForm:'contact-off',cvDownload:'cv-off',socialLinks:'socials-off',testimonials:'testimonials-off',journal:'journal-off',projectArchive:'archive-off'};Object.entries(map).forEach(([key,name])=>document.body.classList.toggle(`feature-${name}`,flags[key]===false));window.__PORTFOLIO_FEATURE_FLAGS__=flags}
function mountWhatsApp(settings){const footer=settings.footerConfig&&typeof settings.footerConfig==='object'?settings.footerConfig:{},cfg=footer.whatsapp&&typeof footer.whatsapp==='object'&&!Array.isArray(footer.whatsapp)?footer.whatsapp:{};document.querySelectorAll('[data-whatsapp-widget]').forEach(node=>node.remove());if(cfg.enabled===false)return;const phone=String(cfg.phoneNumber||'').replace(/\D/g,'');if(phone.length<7||phone.length>15||phone.startsWith('0'))return;const projectTitle=location.pathname.startsWith('/work/')?document.querySelector('.project-detail h1')?.textContent:'';
const message=projectTitle?'Hi Mahmudul, I would like a quote for a project similar to '+projectTitle.slice(0,160)+'. '+location.origin+location.pathname:String(cfg.defaultMessage||'').trim(),href=`https://wa.me/${phone}${message?`?text=${encodeURIComponent(message)}`:''}`,label=String(cfg.label||'CHAT ON WHATSAPP').trim()||'CHAT ON WHATSAPP',aria=String(cfg.ariaLabel||label).trim()||label,position=['left','right'].includes(cfg.position)?cfg.position:'right',color=/^#[0-9a-f]{6}$/i.test(String(cfg.color||''))?String(cfg.color):'#25d366',size=Math.min(76,Math.max(44,Number(cfg.size)||58)),showLabel=cfg.showLabel!==false;const node=document.createElement('a');node.dataset.whatsappWidget='true';node.className=`whatsapp-widget whatsapp-widget-${position}`;node.href=href;node.target=cfg.newTab===false?'_self':'_blank';node.rel='noopener noreferrer';node.setAttribute('aria-label',aria);node.style.setProperty('--whatsapp-color',color);node.style.setProperty('--whatsapp-size',`${size}px`);node.innerHTML=`<span class="whatsapp-widget-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M20.5 3.5A11.5 11.5 0 0 0 3 18.1L2 22l4-1a11.5 11.5 0 0 0 14.5-17.5Zm-8.6 16a9.6 9.6 0 0 1-4.9-1.3l-.3-.2-2.4.6.6-2.3-.2-.3a9.5 9.5 0 1 1 7.2 3.5Zm5.2-7.1c-.3-.2-1.8-.9-2.1-1s-.5-.2-.7.2c-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-1.6-.8-2.7-1.4-3.8-3.2-.3-.5.3-.5.8-1.7.1-.2 0-.4 0-.5l-.6-1.5c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.3 3.1c.2.2 2.1 3.2 5 4.5 1.9.8 2.3.7 2.7.7.4 0 1.4-.6 1.6-1.1.2-.5.2-1 .1-1.1 0-.2-.2-.3-.5-.5Z"/></svg></span>${showLabel?`<span class="whatsapp-widget-label">${esc(label)}</span>`:''}`;if(location.pathname.startsWith('/work/')&&!projectTitle){
    node.addEventListener('click',()=>{
      const title=document.querySelector('.project-detail h1')?.textContent;
      if(title){const url=new URL(node.href);url.searchParams.set('text','Hi Mahmudul, I would like a quote for a project similar to '+title.slice(0,160)+'. '+location.origin+location.pathname);node.href=url.href}
    });
  }
  document.body.appendChild(node)}
function loadAssistantRuntime(){if(document.querySelector('script[data-ai-assistant-runtime]'))return;const script=document.createElement('script');script.src='/ai-assistant.js?v=public-evidence';script.defer=true;script.dataset.aiAssistantRuntime='true';document.head.appendChild(script)}
async function init(){
  let settings = {};
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await (window.homePublicRead||fetch)('/api/public/settings',{cache:'no-store',signal:controller.signal});
    if (response.ok) settings = (await response.json()).settings || {};
  } catch (error) {
    console.warn('Production navigation settings unavailable; using defaults.',error);
  } finally {
    clearTimeout(timeout);
  }
  try {
    renderNavigation(settings);
  } finally {
    document.body.removeAttribute('data-nav-pending');
  }
  mountWhatsApp(settings);
  loadAssistantRuntime();
}

function renderNavigation(settings) {
  const flags = {...defaultFlags,...(settings.featureFlags || {})};
  applyFlags(flags);
  const configured=Array.isArray(settings.navigationConfig)&&settings.navigationConfig.length&&flags.productionNavigation?settings.navigationConfig:defaultNavigation;
  const menus=window.PortfolioMenus,sets=settings.menuSets||[];
  const selected=menus?.header(sets),footerMenu=menus?.assigned(sets,'FOOTER');
  const styles={...menus?.defaults,...selected?.styles};
  const header=document.querySelector('.header');
  if(selected&&header){
    header.dataset.menuLook=styles.appearance;
    header.dataset.menuAlign=styles.alignment;
    header.dataset.menuSticky=String(styles.sticky);
    const logo=header.querySelector('.brand');
    if(logo)logo.hidden=!styles.showLogo;
  }
  if(footerMenu){
    const bar=document.createElement('div');
    bar.className='ms-footer';
    if(menus.render(bar,{source:'NAMED',menuSetId:footerMenu.id,sticky:false},settings)){
      const footer=document.querySelector('footer');
      if(footer)footer.before(bar);else document.querySelector('main')?.append(bar);
    }
  }
  const about = settings.aboutConfig || {};
  const cv = flags.cvDownload && about.cvUrl
    ? `<a data-public-cv class="nav-cv" href="/api/public/cv" aria-label="${esc(about.cvLabel || 'DOWNLOAD CV')}">CV</a>`
    : '';
  for (const [selector,device] of [['.desktop-nav','desktop'],['.mobile-menu nav','mobile']]) {
    document.querySelectorAll(selector).forEach(nav => {
      if(selected){
        nav.replaceChildren();
        menus.populate(nav,selected.items,styles,flags);
        if(!nav.childElementCount)nav.innerHTML=links(configured,flags,device);
        nav.insertAdjacentHTML('beforeend',cv);
      }else nav.innerHTML = links(configured,flags,device) + cv;
      nav.dataset.managed = 'true';
    });
  }
  const serviceLink=document.querySelector('.desktop-nav a[href="/services"]');
  if(serviceLink && !serviceLink.parentElement.querySelector(':scope > .ms-toggle') && 'showPopover' in HTMLElement.prototype){
    const toggle=document.createElement('button');
    toggle.className='services-expand';
    toggle.type='button';
    toggle.setAttribute('aria-label','Browse services');
    toggle.innerHTML='<svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4"/></svg>';
    const panel=document.createElement('nav');
    panel.id='serviceShortcuts';
    panel.popover='auto';
    panel.setAttribute('aria-label','Service shortcuts');
    panel.innerHTML='<a href="/services">All services <span aria-hidden="true">→</span></a><a href="/?intent=CLIENT&quote=1#contact">Request a quote <span aria-hidden="true">↗</span></a>';
    toggle.popoverTargetElement=panel;
    document.body.append(panel);
    const group=document.createElement('span');
    group.className='services-group';
    serviceLink.before(group);
    group.append(serviceLink,toggle);
    let closeTimer,hoverOpened=false;
    const isOpen=()=>panel.matches(':popover-open');
    const cancelClose=()=>clearTimeout(closeTimer);
    const scheduleClose=event=>{
      if(event.pointerType!=='mouse'||!hoverOpened)return;
      cancelClose();
      closeTimer=setTimeout(()=>{
        if(hoverOpened&&isOpen()&&!panel.matches(':focus-within')&&!toggle.matches(':focus-visible'))panel.hidePopover();
      },240);
    };
    group.addEventListener('pointerenter',event=>{
      cancelClose();
      if(!styles.dropdownHover||event.pointerType!=='mouse'||isOpen())return;
      hoverOpened=true;
      panel.showPopover({source:toggle});
    });
    group.addEventListener('pointerleave',scheduleClose);
    panel.addEventListener('pointerenter',cancelClose);
    panel.addEventListener('pointerleave',scheduleClose);
    // Keep the first click on a hovered disclosure from toggling it shut.
    toggle.addEventListener('click',event=>{
      if(hoverOpened&&isOpen()){
        event.preventDefault();
        hoverOpened=false;
        cancelClose();
      }
    });
    panel.addEventListener('toggle',()=>group.classList.toggle('expanded',isOpen()));
    let loaded=false;
    panel.addEventListener('beforetoggle',event=>{
      if(event.newState!=='open'){
        cancelClose();
        hoverOpened=false;
        return;
      }
      const rect=group.getBoundingClientRect();
      const top=Math.max(rect.bottom,group.closest('.header')?.getBoundingClientRect().bottom||0)+8;
      panel.style.top=top+'px';
      panel.style.maxHeight='calc(100dvh - '+(top+12)+'px)';
      panel.style.left=Math.max(12,Math.min(innerWidth-284,rect.left))+'px';
      if(loaded)return;
      loaded=true;
      const routes=new Map([['amazon-commerce','amazon-ecommerce'],['brand-systems','brand-systems'],['digital-experiences','digital-experiences']]);
      fetch('/api/public/studio').then(r=>r.ok?r.json():{}).then(({services=[]})=>{
        for(const item of services){
          if(!routes.has(item.serviceId)||!item.title)continue;
          const link=document.createElement('a');
          link.href='/services/'+routes.get(item.serviceId);
          link.textContent=item.title;
          panel.lastElementChild.before(link);
        }
      }).catch(()=>{loaded=false});
    });
    window.addEventListener('resize',()=>{if(panel.matches(':popover-open'))panel.hidePopover()});
  }
  const footer = settings.footerConfig || {};
  if (Object.keys(footer).length) {
    document.body.classList.toggle('nav-always-visible',selected||footer.stickyNavigation !== false);
  }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
