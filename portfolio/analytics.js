(() => {
  if (new URLSearchParams(location.search).get('slider-preview')==='1') return;
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  const endpoint='/api/analytics/events';
  const blocked=location.pathname.startsWith('/admin')||location.pathname.startsWith('/share/')||location.pathname.startsWith('/health');
  if(blocked||/^\/(creative-review|client-portal-admin|preview)([./]|$)/i.test(location.pathname))return;
  const entryHost=(()=>{try{const ref=new URL(document.referrer);return ref.hostname===location.hostname?'':ref.hostname.toLowerCase()}catch{return ''}})();
  let active=null,started=Date.now(),projectId=null,pending=[];
  const random=()=>crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  function visitor(){try{const key='mh_analytics_visitor',raw=localStorage.getItem(key),saved=raw?JSON.parse(raw):null;if(saved?.id&&saved.expires>Date.now())return saved.id;const value={id:random(),expires:Date.now()+90*86400000};localStorage.setItem(key,JSON.stringify(value));return value.id}catch{return random()}}
  function session(){try{const key='mh_analytics_session';let id=sessionStorage.getItem(key);if(!id){id=random();sessionStorage.setItem(key,id)}return id}catch{return random()}}
  const visitorId=visitor(),sessionId=session(),pageContext=location.pathname.startsWith('/hire')?'hire':location.pathname.startsWith('/studio')?'studio':location.pathname.startsWith('/services/')?'service':location.pathname.startsWith('/creative-lab/')?'tool':location.pathname==='/creative-lab'?'creative_lab':undefined;
  function send(eventType,properties={}){if(active===null){pending.push([eventType,properties]);return}if(!active)return;const {keepalive=false,...allowed}=properties;const body=JSON.stringify({eventType,path:location.pathname,pageTitle:document.title.slice(0,180),visitorId,sessionId,entryHost,...allowed,...(projectId&&!allowed.projectId?{projectId}:{})});try{if(keepalive&&navigator.sendBeacon){navigator.sendBeacon(endpoint,new Blob([body],{type:'application/json'}));return}fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive,credentials:'same-origin'}).catch(()=>{})}catch{}}
  const vitals={};
  function sampleVitals(){
    if(!window.PerformanceObserver||window.top!==window)return;
    const script=document.createElement('script');
    script.src='/web-vitals-5.3.0.js';
    script.onload=()=>{
      for(const metric of ['LCP','INP','CLS'])window.webVitals?.['on'+metric]?.(({value})=>{
        if(Number.isFinite(value)&&value>=0)vitals[metric]=Math.min(600000,Math.round(value*(metric==='CLS'?1000:1)));
      },{reportAllChanges:true});
    };
    document.head.append(script);
  }
  window.portfolioAnalytics={track:send,setProject(id){projectId=id||null}};
  fetch('/api/analytics/config',{credentials:'same-origin'}).then(r=>r.ok?r.json():null).then(config=>{active=!!config?.enabled;if(!active){pending=[];return}sampleVitals();const queued=pending;pending=[];send('page_view');queued.forEach(args=>send(...args));const contact=document.querySelector('#contact');if(contact&&'IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){send('contact_view',{sourceContext:'contact'});observer.disconnect()}},{threshold:.25});observer.observe(contact)}}).catch(()=>{active=false;pending=[]});
  document.addEventListener('click',event=>{const link=event.target.closest('a,button');if(!link)return;const href=link.getAttribute('href')||'',text=(link.dataset.analytics||link.textContent||'').trim().slice(0,80),toolAction=link.dataset.toolAction;if(toolAction)send(toolAction==='live'?'tool_live_open':toolAction==='demo'?'tool_demo_open':'tool_detail_open',{ctaId:text,targetType:toolAction==='demo'?'demo':'tool',sourceContext:'creative_lab'});else if(link.closest('[data-tool-primary]'))send(location.pathname.endsWith('/demo')?'tool_demo_open':/^https?:/i.test(href)?'tool_live_open':'tool_detail_open',{ctaId:text,targetType:location.pathname.endsWith('/demo')?'demo':'tool',sourceContext:'tool'});else if(pageContext==='hire'&&(link.matches('.button,[class*="cta"]')||href==='#contact'))send('recruiter_cta',{ctaId:text,targetType:/#contact/.test(href)?'contact':'navigation',sourceContext:'hire'});else if(link.matches('.featured-primary-cta,.featured-secondary-cta,.featured-slide-link'))send('featured_slider_project_open',{ctaId:text,sourceContext:'slider',targetType:'project'});else if(link.matches('.next-project'))send('project_next_click',{ctaId:text,sourceContext:'project',targetType:'project'});else if(/linkedin|behance|dribbble|instagram|github|facebook|twitter|x\.com/i.test(href))send('social_link_click',{ctaId:text,targetType:'social',...(pageContext?{sourceContext:pageContext}:{})});else if(/\.pdf($|\?)/i.test(href)||/cv|resume/i.test(text))send('download_cv',{ctaId:text,targetType:'download',...(pageContext?{sourceContext:pageContext}:{})});else if(link.matches('.button,[class*="cta"]')||href==='#contact')send('cta_click',{ctaId:text,targetType:/#contact/.test(href)?'contact':'navigation',...(pageContext?{sourceContext:pageContext}:{})});if(/^https?:/i.test(href)&&!href.startsWith(location.origin)&&toolAction!=='live')send('external_project_click',{ctaId:text,targetType:'external',...(pageContext?{sourceContext:pageContext}:{})})});
  const featured=document.querySelector('#featuredSlider');if(featured&&'IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting&&x.intersectionRatio>=.35)){send('featured_slider_view',{sourceContext:'slider'});observer.disconnect()}},{threshold:[.35]});observer.observe(featured)}
  const cards=[...document.querySelectorAll('[data-tool-card]')];if(cards.length&&'IntersectionObserver'in window){const seen=new Set(),observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting&&entry.intersectionRatio>=.5&&!seen.has(entry.target)){seen.add(entry.target);send('tool_card_view',{ctaId:entry.target.dataset.toolCard?.slice(0,80),sourceContext:'creative_lab',targetType:'tool'});observer.unobserve(entry.target)}}),{threshold:[.5]});cards.forEach(card=>observer.observe(card))}
  if(location.pathname.startsWith('/creative-lab/')&&!location.pathname.endsWith('/demo'))send('tool_detail_open',{sourceContext:'tool',targetType:'tool'});if(location.pathname.endsWith('/demo'))send('tool_demo_open',{sourceContext:'tool',targetType:'demo'});
  let formStarted=false;document.addEventListener('input',event=>{if(!formStarted&&event.target.closest('#inquiryForm')){formStarted=true;send('form_start',{sourceContext:'contact'})}},{passive:true});
  // Report only a total. Resource names, URLs and individual timings stay in the browser.
  function transferSample(){
    try{
      const navigation=performance.getEntriesByType('navigation')[0];
      if(!Number.isFinite(navigation?.transferSize))return {};
      const bytes=performance.getEntriesByType('resource').reduce((sum,item)=>sum+(item.transferSize||0),navigation.transferSize);
      return Number.isSafeInteger(bytes)&&bytes>=0&&bytes<=1e9?{transferBytes:bytes}:{};
    }catch{return {}}
  }
  addEventListener('pagehide',()=>send('engagement',{...transferSample(),...vitals,engagementMs:Math.min(1800000,Date.now()-started),keepalive:true}));
})();
