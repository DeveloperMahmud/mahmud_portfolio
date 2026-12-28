(function(){'use strict';const status=document.querySelector('[data-status]'),workspaceNode=document.querySelector('[data-workspace]');let state=null,current=null;const request=async(path,options={})=>{const response=await fetch(`/api/public/reviews${path}`,{credentials:'same-origin',headers:{'content-type':'application/json',accept:'application/json'},...options});const data=response.status===204?{}:await response.json();if(response.status===401)unavailable();if(!response.ok)throw new Error(data.error||'Review request failed.');return data};const text=(selector,value)=>{const node=document.querySelector(selector);if(node)node.textContent=value||''};const label=value=>String(value||'').toLowerCase().replaceAll('_',' ').replace(/\b\w/g,letter=>letter.toUpperCase());function renderProgress(config={}){const panel=document.querySelector('[data-progress-panel]'),milestones=config.milestones||[],progress=Number(config.progress)||0;panel.hidden=false;text('[data-phase]',label(config.phase||'PLANNING'));text('[data-summary]',config.summary||'Project progress and review updates will appear here.');text('[data-progress-value]',`${progress}% complete`);document.querySelector('progress[data-progress]').value=progress;const list=document.querySelector('[data-milestones]');list.replaceChildren(...milestones.map(item=>{const row=document.createElement('li'),marker=document.createElement('span'),copy=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('small');row.dataset.status=item.status||'PENDING';marker.setAttribute('aria-hidden','true');title.textContent=item.label;meta.textContent=[label(item.status),item.targetDate?`Target ${new Date(`${item.targetDate}T00:00:00`).toLocaleDateString()}`:'',item.note||''].filter(Boolean).join(' · ');copy.append(title,meta);row.append(marker,copy);return row}));list.hidden=!milestones.length}
const commentForm=document.querySelector('[data-comment]');
const decisionForm=document.querySelector('[data-decision]');
const drafts=new Map();
let busy=false,expiry;
function unavailable(){
  state=null;
  current=null;
  drafts.clear();
  clearTimeout(expiry);
  workspaceNode.hidden=true;
  document.querySelector('[data-progress-panel]').hidden=true;
  text('[data-title]','Portal unavailable');
  status.textContent='Open the original review link again or ask for a new link.';
}
function changeVersion(version){
  if(busy||version.id===current?.id)return;
  if(current)drafts.set(current.id,{
    body:commentForm.elements.body.value,
    note:decisionForm.elements.note.value,
    decision:decisionForm.elements.decision.value
  });
  const saved=drafts.get(version.id);
  commentForm.elements.body.value=saved?.body||'';
  decisionForm.elements.note.value=saved?.note||'';
  decisionForm.elements.decision.value=saved?.decision||'CHANGES_REQUESTED';
  current=version;
  text('[data-response]','');
  render();
  document.querySelector('[data-versions] [aria-current=true]')?.focus({preventScroll:true});
}
function render(){const workspace=state.workspace,versions=workspace.versions||[];current=current&&versions.find(item=>item.id===current.id)||versions[0];text('[data-title]',workspace.title);renderProgress(workspace.portalConfig);workspaceNode.hidden=false;const nav=document.querySelector('[data-versions]');nav.replaceChildren(...versions.map((version,index)=>{const button=document.createElement('button');button.type='button';button.textContent=`V${version.version} · ${version.label}`;button.setAttribute('aria-label',`Open version ${version.version}: ${version.label}`);button.setAttribute('aria-current',String(version.id===current?.id));button.dataset.versionIndex=String(index);button.onclick=()=>changeVersion(version);return button}));const image=document.querySelector('[data-asset]'),frame=document.querySelector('[data-asset-frame]');frame.classList.remove('is-unavailable');image.hidden=!current;if(current){image.onload=()=>frame.classList.remove('is-unavailable');image.onerror=()=>{image.hidden=true;frame.classList.add('is-unavailable')};image.src=current.publicUrl;image.alt=current.label;text('[data-version-title]',`Version ${current.version} · ${current.label}`);text('[data-version-note]',current.note||'No version note was provided.')}else{image.removeAttribute('src');image.alt='';frame.classList.add('is-unavailable');text('[data-version-title]','No review version published yet');text('[data-version-note]','Your project progress is available above. A review asset will appear here when it is ready.')}const history=document.querySelector('[data-history]');const items=[...(workspace.comments||[]).map(item=>({...item,type:'Comment'})),...(workspace.decisions||[]).map(item=>({...item,type:item.decision.replace('_',' '),body:item.note,authorName:item.actorName}))].filter(item=>!current||item.versionId===current.id).sort((a,b)=>new Date(a.createdAt)-new Date(b.createdAt));history.replaceChildren(...items.map(item=>{const article=document.createElement('article'),strong=document.createElement('strong'),p=document.createElement('p');strong.textContent=`${item.type} · ${item.authorName}`;p.textContent=item.body||'No note provided.';const time=document.createElement('small');time.textContent=new Date(item.createdAt).toLocaleString();article.append(strong,time,p);return article}));text('[data-history-count]',`${items.length} ${items.length===1?'entry':'entries'}`);document.querySelector('[data-history-empty]').hidden=items.length>0;
  const decision=items.filter(item=>item.decision).at(-1);
  const badge=document.querySelector('[data-review-state]');
  badge.dataset.kind=decision?.decision||'PENDING';
  badge.textContent=decision?'Latest decision · '+label(decision.decision):current?'Awaiting feedback':'Progress only';
  text('[data-feedback-title]',current?'Feedback · V'+current.version:'Feedback');
  commentForm.hidden=!current||!state.permissions.canComment;
  decisionForm.hidden=!current||!state.permissions.canDecide;
  const permissionMessage=!current?'Review tools will appear when a version is ready.':state.permissions.canComment&&state.permissions.canDecide?'You can comment and record a decision for this version.':state.permissions.canComment?'You can comment on this version. Decisions are view-only.':state.permissions.canDecide?'You can record a decision for this version. Comments are view-only.':'This review is view-only.';
  text('[data-permission-note]',permissionMessage);
  if(current)decisionForm.querySelector('button').textContent='Record decision for V'+current.version;
  status.textContent='Link expires '+new Date(state.expiresAt).toLocaleString()+'. Feedback is tied to the selected version.';
  clearTimeout(expiry);
  function checkExpiry(){
    const ms=Date.parse(state?.expiresAt)-Date.now();
    if(!Number.isFinite(ms))return;
    if(ms<=0)return unavailable();
    expiry=setTimeout(checkExpiry,Math.min(ms,86400000));
  }
  checkExpiry();
}
async function load(){
  try{
    const raw=location.hash.slice(1);
    if(raw)history.replaceState(null,'',location.pathname);
    state=raw?await request('/session',{method:'POST',body:JSON.stringify({token:raw})}):await request('/workspace');
    render();
  }catch(error){unavailable();status.textContent=error.message}
}
async function submit(event){
  event.preventDefault();
  if(!current||busy)return;
  const form=event.currentTarget,deciding=form===decisionForm;
  const payload={...Object.fromEntries(new FormData(form)),versionId:current.id};
  const version=current.version;
  if(deciding&&!confirm(label(payload.decision)+' for V'+version+' · '+current.label+'?'))return;
  busy=true;
  const controls=workspaceNode.querySelectorAll('button,input,textarea,select');
  controls.forEach(control=>control.disabled=true);
  text('[data-response]','Saving…');
  try{
    const result=await request(deciding?'/decisions':'/comments',{method:'POST',body:JSON.stringify(payload)});
    if(!state)return;
    const key=deciding?'decisions':'comments';
    state.workspace[key]=[...(state.workspace[key]||[]),result.decision||result.comment];
    form.reset();
    drafts.delete(current.id);
    render();
    text('[data-response]',(deciding?'Decision':'Comment')+' recorded for V'+version+'.');
  }catch(error){
    text('[data-response]',error.message);
  }finally{
    controls.forEach(control=>control.disabled=false);
    busy=false;
  }
}
commentForm.addEventListener('submit',submit);
decisionForm.addEventListener('submit',submit);
document.querySelector('[data-versions]').addEventListener('keydown',event=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
  const buttons=[...event.currentTarget.querySelectorAll('button')],index=buttons.indexOf(document.activeElement);
  if(index<0||!buttons.length)return;
  event.preventDefault();
  const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length;
  buttons[next].click();
});
load();
})();
