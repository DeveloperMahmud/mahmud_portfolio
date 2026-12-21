(function(){'use strict';
const $=selector=>document.querySelector(selector),list=$('[data-list]'),detail=$('[data-detail]'),message=$('[data-message]');let workspaces=[],active=null;
const api=async(path,options={})=>{const response=await fetch('/api'+path,{credentials:'include',headers:{'content-type':'application/json',accept:'application/json'},...options});const data=response.status===204?{}:await response.json();if(!response.ok)throw new Error(data.error||'Request failed.');return data};
const say=(text,error=false)=>{message.textContent=text;message.style.color=error?'#ff9999':'#c7ff3d';message.hidden=!text};
const node=(tag,text,className)=>{const value=document.createElement(tag);if(text)value.textContent=text;if(className)value.className=className;return value};
function field(labelText,control){const wrapper=node('label'),caption=node('span',labelText);wrapper.append(caption,control);return wrapper}
function milestone(value={}){const row=node('div','', 'milestone');row.dataset.id=value.id||crypto.randomUUID();const label=node('input'),status=node('select'),date=node('input'),note=node('input'),remove=node('button','Remove');label.value=value.label||'';label.placeholder='Milestone';label.maxLength=140;label.required=true;for(const key of ['PENDING','IN_PROGRESS','COMPLETE','BLOCKED']){const option=node('option',key.replaceAll('_',' '));option.value=key;status.append(option)}status.value=value.status||'PENDING';date.type='date';date.value=value.targetDate||'';note.value=value.note||'';note.placeholder='Client-visible note';note.maxLength=500;remove.type='button';remove.setAttribute('aria-label','Remove milestone '+(value.label||''));remove.onclick=()=>row.remove();row.append(field('Milestone',label),field('Status',status),field('Target date',date),field('Client note',note),remove);return row}
function portalConfig(){return{phase:$('[data-progress] [name=phase]').value,progress:Number($('[data-progress] [name=progress]').value),summary:$('[data-progress] [name=summary]').value,milestones:[...$('[data-milestones]').children].map(row=>{const controls=row.querySelectorAll('input,select');return{id:row.dataset.id,label:controls[0].value,status:controls[1].value,targetDate:controls[2].value||null,note:controls[3].value||null}})}}
function records(root,items,render,emptyText){root.replaceChildren(...(items.length?items.map(render):[node('p',emptyText,'record record-empty')]))}
let selection=0;
const copyLink=$('[data-copy-link]'),shareLink=$('[data-share]');
function clearLink(){shareLink.hidden=copyLink.hidden=true;shareLink.textContent=''}
async function select(id){
  const request=++selection;
  clearLink();
  try{
    const {workspace}=await api('/admin/review-workspaces/'+id);
    if(request!==selection)return;
    if(active?.id!==workspace.id){
      $('[data-feedback-version]').replaceChildren();
      $('[data-token]').reset();
      $('[data-version]').reset();
    }
    active=workspace;
    const row=workspaces.find(item=>item.id===id);
    if(row)row.status=workspace.status;
    say('');renderDetail();
    return true;
  }catch(error){if(request===selection)say(error.message,true)}
}
function renderList(){
  const query=$('[data-search]').value.toLowerCase().trim(),status=$('[data-filter]').value;
  const filtered=workspaces.filter(item=>(!status||item.status===status)&&item.title.toLowerCase().includes(query));
  $('[data-count]').textContent=query||status?filtered.length+' of '+workspaces.length:workspaces.length+' total';
  records(list,filtered,item=>{
    const button=node('button',item.title);
    button.append(node('small',item.status==='OPEN'?'Open':'Closed'));
    button.type='button';button.setAttribute('aria-current',String(item.id===active?.id));
    button.onclick=()=>select(item.id);return button;
  },workspaces.length?'No matches. Change your search or status.':'Create a workspace to begin.');
}
$('[data-search]').oninput=renderList;
$('[data-filter]').onchange=renderList;
copyLink.onclick=async()=>{
  try{await navigator.clipboard.writeText(shareLink.textContent);say('Review link copied.')}
  catch{say('Select the link above and copy it manually.',true)}
};
function renderFeedback(){
  const picker=$('[data-feedback-version]'),previous=picker.value;
  picker.replaceChildren(...(active.versions||[]).map(v=>new Option('V'+v.version+' · '+v.label,v.id)));
  if([...picker.options].some(option=>option.value===previous))picker.value=previous;
  picker.disabled=!picker.options.length;
  const items=[...(active.comments||[]),...(active.decisions||[])].filter(item=>item.versionId===picker.value)
    .sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));
  const latest=items.find(item=>item.decision);
  records($('[data-feedback-list]'),items,item=>{
    const row=node('div','','record');
    const type=item.decision==='APPROVED'?'Approved':item.decision?'Changes requested':'Comment';
    row.dataset.kind=item.decision||'COMMENT';
    row.append(node('strong',(item===latest?'Latest decision · ':'')+type+' · '+(item.actorName||item.authorName)),
      node('small',new Date(item.createdAt).toLocaleString()));
    if(item.body||item.note)row.append(node('p',item.body||item.note));
    return row;
  },picker.value?'No feedback for this version yet.':'Add a review version to collect feedback.');
}
$('[data-feedback-version]').onchange=renderFeedback;
$('[data-export-feedback]').onclick=async event=>{
  const button=event.currentTarget,request=selection;
  button.disabled=true;
  try{
    const history=await api('/admin/review-workspaces/'+active.id+'/history');
    if(request!==selection)return;
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(history,null,2)],{type:'application/json'}));
    link.download='review-history-'+active.id+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  }catch(error){say(error.message,true)}
  finally{button.disabled=false}
};
$('[data-refresh-feedback]').onclick=async()=>{
  const request=selection;
  try{
    const {workspace}=await api('/admin/review-workspaces/'+active.id);
    if(request!==selection)return;
    const {versions,comments,decisions}=workspace;
    Object.assign(active,{versions,comments,decisions});
    renderFeedback();
    say('Feedback refreshed.');
  }catch(error){say(error.message,true)}
};
function renderDetail(){if(!active)return;renderFeedback();detail.hidden=false;$('[data-title]').textContent=active.title;$('[data-state]').textContent=active.status+' · UPDATED '+new Date(active.updatedAt).toLocaleString();const config=active.portalConfig||{};$('[name=phase]').value=config.phase||'PLANNING';$('[name=progress]').value=config.progress||0;$('[name=summary]').value=config.summary||'';$('[data-milestones]').replaceChildren(...(config.milestones||[]).map(milestone));const closed=active.status!=='OPEN';$('[data-close]').hidden=closed;detail.querySelectorAll('form input,form textarea,form select,form button').forEach(control=>control.disabled=closed);records($('[data-versions]'),active.versions||[],item=>{const row=node('div','', 'record');row.append(node('strong','V'+item.version+' · '+item.label),node('small',(item.note||'No version note')+' · '+new Date(item.createdAt).toLocaleString()));return row},'No review version has been added.');records($('[data-tokens]'),active.tokens||[],item=>{const row=node('div','', 'record'),label=node('strong',item.label||'Private access'),meta=node('small',(item.revokedAt?'REVOKED':Date.parse(item.expiresAt)<=Date.now()?'EXPIRED · '+new Date(item.expiresAt).toLocaleString():'Expires '+new Date(item.expiresAt).toLocaleString()));row.append(label,meta);if(!item.revokedAt&&Date.parse(item.expiresAt)>Date.now()){const revoke=node('button','Revoke');revoke.onclick=()=>revokeToken(item.id);row.append(revoke)}return row},'No private access link has been issued.');renderList()}
async function load(){try{
  const {user}=await api('/auth/me');
  const canBrowseMedia=user?.role!=='MODERATOR';
  if(!canBrowseMedia){
    const form=$('[data-version]');
    form.hidden=true;
    form.before(node('p','Ask an editor or admin to add a version from the media library.'));
  }
  const [spaces,projects,media]=await Promise.all([api('/admin/review-workspaces'),api('/admin/projects'),canBrowseMedia?api('/admin/media?type=image/&pageSize=100'):{media:[]}]);workspaces=spaces.workspaces||[];const project=$('[data-create] [name=projectId]'),asset=$('[data-version] [name=mediaId]');for(const item of projects.projects||[]){const option=node('option',item.title);option.value=item.id;project.append(option)}for(const item of media.media||[]){if(item.status&&item.status!=='COMPLETE'||item.visibility&&item.visibility!=='PUBLIC')continue;const option=node('option',item.originalName||item.filename);option.value=item.id;asset.append(option)}renderList();if(workspaces[0])select(workspaces[0].id)}catch(error){say('CMS access required. '+error.message,true)}}
$('[data-create]').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget,values=new FormData(form);try{const data=await api('/admin/review-workspaces',{method:'POST',body:JSON.stringify({title:values.get('title'),projectId:values.get('projectId')||null})});workspaces.unshift(data.workspace);$('[data-filter]').value='';$('[data-search]').value='';form.reset();await select(data.workspace.id);say('Workspace created. Add progress and a review version before sharing.')}catch(error){say(error.message,true)}};
$('[data-add-milestone]').onclick=()=>{const row=milestone();$('[data-milestones]').append(row);row.querySelector('input').focus()};
$('[data-progress]').onsubmit=async event=>{event.preventDefault();try{const request=selection;const data=await api('/admin/review-workspaces/'+active.id+'/portal',{method:'PATCH',body:JSON.stringify({...portalConfig(),expectedUpdatedAt:active.updatedAt})});if(request!==selection)return;active={...active,...data.workspace};renderDetail();say('Client-visible progress saved.')}catch(error){say(error.message,true)}};
$('[data-version]').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget,values=new FormData(form);try{const request=selection;await api('/admin/review-workspaces/'+active.id+'/versions',{method:'POST',body:JSON.stringify({label:values.get('label'),mediaId:values.get('mediaId'),note:values.get('note')||null})});if(request!==selection)return;form.reset();await select(active.id);say('Immutable review version added.')}catch(error){say(error.message,true)}};
$('[data-token]').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget,values=new FormData(form);try{const owner=active.id,request=selection;const data=await api('/admin/review-workspaces/'+owner+'/tokens',{method:'POST',body:JSON.stringify({label:values.get('label')||null,expiresInDays:Number(values.get('expiresInDays')),canComment:values.get('canComment')==='on',canDecide:values.get('canDecide')==='on'})});if(request!==selection || !await select(owner))return;shareLink.textContent=data.shareUrl;shareLink.hidden=copyLink.hidden=false;say('Private link created. Copy it before switching workspaces.')}catch(error){say(error.message,true)}};
async function revokeToken(id){try{await api('/admin/review-workspaces/'+active.id+'/tokens/'+id+'/revoke',{method:'POST'});await select(active.id);say('Access revoked.')}catch(error){say(error.message,true)}}
$('[data-close]').onclick=async()=>{if(!confirm('Close this portal and revoke every active link?'))return;try{await api('/admin/review-workspaces/'+active.id+'/close',{method:'POST'});await select(active.id);say('Portal closed and active links revoked.')}catch(error){say(error.message,true)}};
load()})();
