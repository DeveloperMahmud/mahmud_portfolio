(()=>{'use strict';
const form=document.querySelector('#inquiryForm');if(!form)return;
const query=new URLSearchParams(location.search),sameOriginReferrer=(()=>{try{const url=new URL(document.referrer);return url.origin===location.origin?url.pathname:''}catch{return''}})();
const requestedIntent=String(query.get('intent')||'').toUpperCase(),sourcePath=String(query.get('sourcePath')||sameOriginReferrer||'/');
const inferredIntent=sourcePath==='/hire'?'RECRUITER':sourcePath==='/services'||sourcePath==='/studio'||sourcePath.startsWith('/services/')?'CLIENT':'GENERAL',intent=['GENERAL','CLIENT','RECRUITER'].includes(requestedIntent)?requestedIntent:inferredIntent;
const boundedPath=/^\/[a-zA-Z0-9/_-]{0,299}$/.test(sourcePath)?sourcePath:'/';
for(const [name,value] of [['intent',intent],['sourcePath',boundedPath]]){const input=document.createElement('input');input.type='hidden';input.name=name;input.value=value;form.append(input)}
if(boundedPath.startsWith('/work/') && form.elements.message && !form.elements.message.value){
  const reference=query.get('projectTitle')?.trim().slice(0,180)||boundedPath;
  form.elements.message.value='I am interested in a project similar to '+reference+'. ';
}
if(boundedPath==='/services' && query.get('quote')==='1' && form.elements.message && !form.elements.message.value){
  form.elements.message.value='I would like a quote for ';
  form.elements.message.placeholder='Describe your project, deliverables and preferred timeline.';
}
if(query.get('updates')==='journal' && form.elements.message && !form.elements.message.value){
  form.elements.message.value='Please send me email updates when new Journal stories are published.';
}
if(query.get('brief')==='review' && form.elements.message){
  try{
    const draft=JSON.parse(sessionStorage.getItem('mh:brief')||'null');
    sessionStorage.removeItem('mh:brief');
    if(draft?.expires>Date.now() && typeof draft.brief==='string')form.elements.message.value=draft.brief.slice(0,1200);
  }catch{}
}
const serviceMap={motion:'Video / Motion','amazon-ecommerce':'Amazon / E-commerce','brand-systems':'Branding / Graphic','digital-experiences':'Web / Digital'},requestedService=serviceMap[query.get('service')]||'';
if(requestedService){const select=form.elements.service;if(select)select.value=requestedService}
if(intent==='RECRUITER'){const field=form.elements.projectType;if(field&&!field.value)field.value='Recruiter / career conversation'}
})();
