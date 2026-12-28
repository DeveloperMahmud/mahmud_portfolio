(()=>{
  'use strict';
  const LIMITS=Object.freeze({pages:20,assets:120,concurrency:4});
  const BLOCKED=['/admin','/api','/auth','/account','/login','/logout','/preview','/share','/cron','/health','/page-studio','/homepage-studio','/client-portal','/creative-review','/portal','/private','/reset-password','/widget-qa'];
  const PAGE=/\.(?:html?)$/i,IMAGE=/\.(?:avif|gif|jpe?g|png|svg|webp)$/i,DOWNLOAD=/\.(?:zip|pdf|json|xml|txt|csv|docx?|xlsx?|pptx?)$/i;
  function safeUrl(input,base=location.origin){
    try{
      const url=new URL(input,base);
      if(url.origin!==location.origin||url.username||url.password||url.search)return null;
      url.hash='';url.pathname=url.pathname.replace(/\/{2,}/g,'/');
      const path=url.pathname.toLowerCase();
      if(path.includes('%')||BLOCKED.some(prefix=>path===prefix||['/','.','-'].some(char=>path.startsWith(prefix+char)))||DOWNLOAD.test(path))return null;
      return url;
    }catch{return null}
  }
  function pageUrl(input,base){
    const url=safeUrl(input,base),last=url?.pathname.split('/').pop()||'';
    return !url||IMAGE.test(url.pathname)||(last.includes('.')&&!PAGE.test(last))?null:url;
  }
  function imageUrl(input,base){
    if(!input||/^(?:data:|blob:)/i.test(input))return null;
    const url=safeUrl(input,base);return url&&IMAGE.test(url.pathname)?url:null;
  }
  async function request(url,signal){
    try{
      const response=await fetch(url,{method:'GET',credentials:'omit',cache:'no-store',mode:'same-origin',redirect:'manual',referrerPolicy:'no-referrer',signal:AbortSignal.any([...(signal?[signal]:[]),AbortSignal.timeout(10000)]),headers:{Accept:'text/html,image/*;q=.8'}});
      return {ok:response.ok,status:response.type==='opaqueredirect'?'Redirect':response.status,response};
    }catch(error){if(error?.name==='AbortError')throw error;return {ok:false,status:0,error}}
  }
  async function audit({seeds=['/','/services','/work.html','/blog.html'],maxPages=12,signal,onProgress=()=>{}}={}){
    const queue=[],seen=new Set(),pages=[],issues=[],images=new Map(),started=performance.now();let sampledHtmlBytes=0;
    const addPage=(value,base)=>{
      const url=pageUrl(value,base);
      if(url&&!seen.has(url.href)&&seen.size<Math.min(LIMITS.pages,maxPages)){seen.add(url.href);queue.push(url)}
    };
    seeds.forEach(value=>addPage(value,location.origin));
    while(queue.length&&pages.length<Math.min(LIMITS.pages,maxPages)){
      const url=queue.shift(),result=await request(url.href,signal);
      if(!result.ok){
        issues.push({kind:'PAGE',url:url.pathname,status:result.status});
        pages.push({url:url.pathname,status:result.status,links:0,images:0});onProgress({pages:pages.length});continue;
      }
      const type=result.response.headers.get('content-type')||'';
      if(!type.includes('text/html')){issues.push({kind:'PAGE',url:url.pathname,status:result.status});continue}
      const body=await result.response.text();sampledHtmlBytes+=new TextEncoder().encode(body).byteLength;
      const doc=document.createElement('template');doc.innerHTML=body;
      const links=[...doc.content.querySelectorAll('a[href]')],media=[...doc.content.querySelectorAll('img')];
      links.forEach(link=>addPage(link.getAttribute('href'),url.href));
      media.forEach(image=>{
        const source=image.currentSrc||image.getAttribute('src'),asset=imageUrl(source,url.href);
        if(asset&&images.size<LIMITS.assets)images.set(asset.href,url.pathname);
        if(!source)issues.push({kind:'IMAGE',url:'Missing src',status:'No source',source:url.pathname});
      });
      pages.push({url:url.pathname,status:result.status,links:links.length,images:media.length});onProgress({pages:pages.length});
    }
    const imageQueue=[...images.keys()];
    for(let i=0;i<imageQueue.length;i+=LIMITS.concurrency){
      const batch=imageQueue.slice(i,i+LIMITS.concurrency),results=await Promise.all(batch.map(url=>request(url,signal)));
      results.forEach((result,index)=>{if(!result.ok||!result.response.headers.get('content-type')?.startsWith('image/'))issues.push({kind:'IMAGE',source:images.get(batch[index]),url:new URL(batch[index]).pathname,status:result.ok?'Not an image':result.status});result.response?.body?.cancel().catch(()=>{})});
      onProgress({pages:pages.length,assets:Math.min(i+batch.length,imageQueue.length),assetTotal:imageQueue.length});
    }
    return {pages,issues,assets:imageQueue.length,sampledHtmlBytes,durationMs:Math.round(performance.now()-started),limits:LIMITS};
  }
  function node(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el}
  function mountLinkAudit(container){
    if(!(container instanceof Element))throw new TypeError('A container element is required.');
    container.replaceChildren();container.classList.add('link-audit');
    const style=node('style');style.textContent='.link-audit{--la:#c6ff4c;display:grid;gap:16px;color:#eef2eb}.link-audit *{box-sizing:border-box}.link-audit__head{display:flex;align-items:end;justify-content:space-between;gap:16px;flex-wrap:wrap}.link-audit h3,.link-audit p{margin:0}.link-audit p{color:#9ca59a;line-height:1.55}.link-audit__actions{display:flex;gap:8px}.link-audit button,.link-audit select{min-height:42px;border:1px solid #364235;border-radius:8px;background:#111710;color:#eef2eb;padding:0 14px;font:700 11px Arial;letter-spacing:.06em}.link-audit button{background:var(--la);color:#10140e}.link-audit button:disabled{opacity:.5}.link-audit button:focus-visible,.link-audit select:focus-visible{outline:2px solid var(--la);outline-offset:2px}.link-audit__summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.link-audit__metric,.link-audit__issue{border:1px solid #2d382c;border-radius:10px;background:#0d120d;padding:14px}.link-audit__metric strong{display:block;font:600 24px/1.1 Arial}.link-audit__metric span{color:#9ca59a;font-size:10px}.link-audit__list{display:grid;gap:8px}.link-audit__issue{display:grid;grid-template-columns:80px 1fr auto;gap:10px;align-items:center}.link-audit__issue b{color:#ffcf54}.link-audit__issue code{overflow-wrap:anywhere}.link-audit__empty{padding:20px;border:1px dashed #40503e;border-radius:10px;color:#aab3a8}@media(max-width:700px){.link-audit__summary{grid-template-columns:1fr 1fr}.link-audit__actions{width:100%}.link-audit__actions select,.link-audit__actions button{flex:1}.link-audit__issue{grid-template-columns:1fr}}@media(prefers-reduced-motion:reduce){.link-audit *{scroll-behavior:auto!important;transition:none!important}}';
    const head=node('div',undefined,'link-audit__head'),copy=node('div'),actions=node('div',undefined,'link-audit__actions');
    copy.append(node('h3','Public link & image audit'),node('p','Checks public HTML and local images without cookies. Redirects are flagged for review. Dynamic content, external and query URLs are skipped.'));
    const size=node('select');size.setAttribute('aria-label','Maximum public pages');
    for(const value of [6,12,20])size.add(new Option(value+' pages',String(value),value===12,value===12));
    const run=node('button','RUN AUDIT');run.type='button';const status=node('p','Ready.');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const results=node('div');actions.append(size,run);head.append(copy,actions);let controller=null;
    run.addEventListener('click',async()=>{
      if(controller){controller.abort();return}
      controller=new AbortController();run.textContent='CANCEL';size.disabled=true;results.replaceChildren();status.textContent='Starting safe public-page audit…';
      try{
        const report=await audit({maxPages:Number(size.value),signal:controller.signal,onProgress:s=>status.textContent=s.assetTotal?`Checking image ${s.assets} of ${s.assetTotal}…`:`Checked ${s.pages} page${s.pages===1?'':'s'}…`});
        const summary=node('div',undefined,'link-audit__summary'),sample=(report.sampledHtmlBytes/1024).toFixed(1)+' KB';
        for(const [value,label] of [[report.pages.length,'PAGES'],[report.assets,'IMAGES'],[report.issues.length,'ISSUES'],[sample,'HTML SAMPLE']]){const metric=node('div',undefined,'link-audit__metric');metric.append(node('strong',String(value)),node('span',label));summary.append(metric)}
        const list=node('div',undefined,'link-audit__list');
        if(!report.issues.length)list.append(node('div','No broken same-site page links or images were found in this bounded scan.','link-audit__empty'));
        report.issues.forEach(issue=>{const row=node('div',undefined,'link-audit__issue');row.append(node('b',issue.kind),node('code',issue.url+(issue.source?' · on '+issue.source:'')),node('span',typeof issue.status==='string'?issue.status:issue.status?`HTTP ${issue.status}`:'REQUEST FAILED'));list.append(row)});
        results.append(summary,list);status.textContent=`Audit complete. ${report.pages.length} page${report.pages.length===1?'':'s'} and ${report.assets} image${report.assets===1?'':'s'} checked. HTML sample is scan response size, not CDN bandwidth.`;
      }catch(error){status.textContent=error?.name==='AbortError'?'Audit cancelled.':'Audit could not finish. Check the connection and try again.'}
      finally{controller=null;run.textContent='RUN AUDIT';size.disabled=false}
    });
    container.append(style,head,status,results);return {run:options=>audit(options),cancel:()=>controller?.abort()};
  }
  window.LinkAudit=Object.freeze({audit,limits:LIMITS});window.mountLinkAudit=mountLinkAudit;
})();
