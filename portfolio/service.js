(()=>{'use strict';
const $=selector=>document.querySelector(selector),esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const safeUrl=value=>{const raw=String(value||'').trim();if(!raw)return '';if(/^\/(?!\/)/.test(raw)||raw.startsWith('#'))return raw;try{const url=new URL(raw,location.origin);return url.protocol==='https:'?url.href:''}catch{return''}};
const slug=location.pathname.split('/').filter(Boolean).pop()||'';
const fallbacks={
  'amazon-ecommerce':{title:'Amazon & e-commerce creative',summary:'Clear listing visuals, A+ modules and campaign assets built around product benefits and marketplace context.',deliverables:['Listing image systems','A+ content direction','Campaign creative']},
  'brand-systems':{title:'Brand visual systems',summary:'Flexible identity and campaign systems that keep growing content recognizable, consistent and practical to use.',deliverables:['Visual direction','Campaign systems','Reusable brand assets']},
  'digital-experiences':{title:'Digital experiences',summary:'Focused landing pages and portfolio experiences that connect strong hierarchy with clear conversion paths.',deliverables:['Landing-page design','Content hierarchy','Responsive UI direction']}
};
const fallbackProcess=[{title:'Align',summary:'Clarify the audience, business goal, required deliverables and evidence.'},{title:'Design',summary:'Build the core direction and reusable system, then review decisions in context.'},{title:'Refine',summary:'Use focused feedback rounds to improve clarity and production readiness.'},{title:'Handoff',summary:'Deliver organized final assets with clear formats and next-use guidance.'}];
const action=(item,style='')=>{let url=safeUrl(item?.url);if(!url)return'';if(url==='/#contact'||url==='#contact')url=`/?intent=CLIENT&sourcePath=${encodeURIComponent(location.pathname)}&service=${encodeURIComponent(slug)}#contact`;const external=/^https:/i.test(url)&&!url.startsWith(location.origin);return `<a class="button ${style}" href="${esc(url)}"${external?' target="_blank" rel="noopener noreferrer"':''}>${esc(item.label)}</a>`};
const imageUrl=item=>safeUrl(item.homepageImage||item.coverImage)||'/assets/media-placeholder.svg';
function renderProjects(items){const root=$('#serviceProjects');root.innerHTML=items.map(item=>{const image=imageUrl(item),href=`/work/${encodeURIComponent(item.slug)}`;return `<article class="recruiter-project"><a class="recruiter-project__media" href="${href}">${image?`<img src="${esc(image)}" alt="" loading="lazy">`:'<span>CASE STUDY</span>'}</a><div><span>${esc(item.category||item.service||'PROJECT')}</span><h3><a href="${href}">${esc(item.title)}</a></h3>${item.projectSubtitle||item.description?`<p>${esc(item.projectSubtitle||item.description)}</p>`:''}<dl>${item.role?`<div><dt>ROLE</dt><dd>${esc(item.role)}</dd></div>`:''}${item.deliverables?.length?`<div><dt>DELIVERABLES</dt><dd>${esc(item.deliverables.slice(0,4).join(' / '))}</dd></div>`:''}</dl><a class="recruiter-text-link" href="${href}">VIEW CASE STUDY &rarr;</a></div></article>`}).join('');$('#serviceProjectsSection').hidden=!items.length}
function renderProcess(items){const root=$('#serviceProcess');root.innerHTML=items.map((item,index)=>`<article class="experience-step"><span>${String(index+1).padStart(2,'0')}</span><h3>${esc(item.title)}</h3><p>${esc(item.summary)}</p></article>`).join('');root.style.setProperty('--studio-step-count',String(Math.min(4,Math.max(1,items.length))));$('#serviceProcessSection').hidden=!items.length}
function render(data){
  const answers=document.querySelector('#serviceQuestions');
  if(answers)answers.innerHTML=(data.faqs?.length?data.faqs:HomeStructure.questions).map(item=>`<details><summary>${esc(item.question)}</summary><p>${esc(item.answer)}</p></details>`).join('');
const service=data.service||fallbacks[slug];if(!service)return;$('#serviceEyebrow').textContent='SERVICE / '+service.title.toUpperCase();$('#serviceHeading').textContent=service.title;$('#serviceSummary').textContent=service.summary||'';$('#serviceDeliverables').innerHTML=(service.deliverables||[]).map(item=>`<li>${esc(item)}</li>`).join('');const actions=`${action(data.actions?.primary,'button-fill')}${action(data.actions?.secondary)}`;if(actions)$('#serviceActions').innerHTML=actions;$('#serviceFinalActions').innerHTML=actions||'<a class="button button-fill" href="/#contact">START A PROJECT</a><a class="button" href="/services">ALL SERVICES</a>';renderProjects(Array.isArray(data.projects)?data.projects.filter(item=>!/^test$/i.test(item.title?.trim())).slice(0,3):[]);renderProcess(Array.isArray(data.processSteps)?data.processSteps:fallbackProcess);
  if(data.requirements?.length){
    $('#serviceEyebrow').textContent=slug==='electrical-engineering-design'?'TECHNICAL DOCUMENTATION':'SERVICE / PROJECT BRIEF';
    $('#serviceProjectsHeading').textContent='Related work';
    $('#serviceProjectsSection .experience-section__head p').textContent=data.context;
    $('.service-trust-section').hidden=true;
    const brief=$('.service-packages-section');
    brief.innerHTML=`<div class="experience-section__head"><div><span class="kicker">YOUR BRIEF</span><h2>What to send</h2></div>
      <ul class="service-deliverables">${data.requirements.map(item=>'<li>'+esc(item)+'</li>').join('')}</ul></div>
      ${data.guide?'<a class="recruiter-text-link" href="/journal/'+encodeURIComponent(data.guide.slug)+'">Read · '+esc(data.guide.title)+' ↗</a>':''}`;
    $('#serviceProcessSection').after(brief);
    $('.experience-final h2').textContent='Request a quotation';
  }
}
fetch(`/api/public/services/${encodeURIComponent(slug)}`,{cache:'no-store'}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||'Service unavailable');return data}).then(data=>{render(data);document.dispatchEvent(new CustomEvent("service:ready",{detail:data}))}).catch(()=>render({service:fallbacks[slug],processSteps:fallbackProcess,projects:[]}));
})();
