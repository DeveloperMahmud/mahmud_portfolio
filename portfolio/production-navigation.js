(()=>{'use strict';
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const safeUrl=value=>{try{const raw=String(value||'').trim();if(raw.startsWith('/')||raw.startsWith('#'))return raw;const url=new URL(raw,location.origin);return ['http:','https:','mailto:','tel:'].includes(url.protocol)?url.href:''}catch{return''}};
const defaultFlags={productionNavigation:false,motionIcons:true,contactForm:true,cvDownload:true,socialLinks:true,testimonials:true,journal:true,projectArchive:true};
const defaultNavigation=[
  {id:'home',label:'HOME',url:'/',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'work',label:'WORK',url:'/work.html',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'services',label:'SERVICES',url:'/studio',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'creative-lab',label:'CREATIVE LAB',url:'/creative-lab',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'skills',label:'SKILLS',url:'/#skills',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'journal',label:'JOURNAL',url:'/blog.html',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'about',label:'ABOUT',url:'/#about',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'contact',label:'CONTACT',url:'/#contact',enabled:true,desktop:true,mobile:true,style:'LINK'},
  {id:'hire',label:'HIRE ME ↗',url:'/hire',enabled:true,desktop:true,mobile:true,style:'CTA'}
];
function allowed(item,flags,device){if(item.enabled===false||item[device]===false)return false;const url=String(item.url||item.href||'');if(!flags.journal&&/blog\.html|\/journal(?:\/|$)/.test(url))return false;if(!flags.projectArchive&&/work\.html/.test(url))return false;return true}
function links(items,flags,device){return items.filter(item=>allowed(item,flags,device)).map(item=>{const url=safeUrl(item.url||item.href)||'/';return `<a class="${item.style==='CTA'?'nav-managed-cta':''}" href="${esc(url)}" ${item.newTab?'target="_blank" rel="noopener"':''}>${esc(item.label||'LINK')}</a>`}).join('')}
function applyFlags(flags){const map={motionIcons:'motion-off',contactForm:'contact-off',cvDownload:'cv-off',socialLinks:'socials-off',testimonials:'testimonials-off',journal:'journal-off',projectArchive:'archive-off'};Object.entries(map).forEach(([key,name])=>document.body.classList.toggle(`feature-${name}`,flags[key]===false));window.__PORTFOLIO_FEATURE_FLAGS__=flags}
async function init(){let settings={},flags={...defaultFlags};try{const response=await fetch('/api/public/settings',{cache:'no-store'});if(response.ok){const data=await response.json();settings=data.settings||{};flags={...defaultFlags,...(settings.featureFlags||{})}}}catch(error){console.warn('Production navigation settings unavailable; using default navigation.',error)}applyFlags(flags);const configured=Array.isArray(settings.navigationConfig)&&settings.navigationConfig.length&&flags.productionNavigation?settings.navigationConfig:defaultNavigation;const about=settings.aboutConfig&&typeof settings.aboutConfig==='object'?settings.aboutConfig:{},cv=flags.cvDownload&&about.cvUrl?`<a data-public-cv class="nav-cv" href="/api/public/cv" aria-label="${esc(about.cvLabel||'DOWNLOAD CV')}">CV â†“</a>`:'';document.querySelectorAll('.desktop-nav').forEach(nav=>{nav.innerHTML=links(configured,flags,'desktop')+cv;nav.dataset.managed='true'});document.querySelectorAll('.mobile-menu nav').forEach(nav=>{nav.innerHTML=links(configured,flags,'mobile')+cv;nav.dataset.managed='true'});const footer=settings.footerConfig&&typeof settings.footerConfig==='object'?settings.footerConfig:{};if(Object.keys(footer).length)document.body.classList.toggle('nav-always-visible',footer.stickyNavigation!==false)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
