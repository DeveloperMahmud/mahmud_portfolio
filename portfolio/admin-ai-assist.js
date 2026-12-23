(function(){
  'use strict';
  const editors={
    project:{form:'#projectForm',type:'PROJECT',fields:[['description','Description'],['challenge','Challenge'],['approach','Approach'],['process','Process'],['results','Results']]},
    journal:{form:'#contentForm',type:'JOURNAL',fields:[['contentExcerpt','Excerpt'],['contentBody','Body'],['contentSeoDescription','SEO description']]}
  };
  const taskLabels={IMPROVE_CLARITY:'Improve clarity',PROOFREAD:'Proofread',WRITE_EXCERPT:'Write excerpt',WRITE_SEO_DESCRIPTION:'Write SEO description',CREATE_OUTLINE:'Create outline'};
  const targetName=id=>({contentExcerpt:'excerpt',contentBody:'body',contentSeoDescription:'seoDescription'}[id]||id);
  const api=async(path,options={})=>{
    const response=await fetch('/api/admin/ai-content'+path,{credentials:'include',cache:'no-store',headers:{'Content-Type':'application/json'},...options});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(typeof data.error==='string'?data.error:'AI assistance failed.');
    return data;
  };
  function build(kind,config){
    const form=document.querySelector(config.form);
    if(!form||form.querySelector('[data-cms-ai]'))return;
    const panel=document.createElement('section');
    panel.className='cms-ai-assist';panel.dataset.cmsAi=kind;
    panel.innerHTML=`<div class="cms-ai-head"><div><span>OPTIONAL EDITOR TOOL</span><h3>AI editorial assist</h3><p>Choose one field. Only that field is sent to Gemini after you confirm. The suggestion stays local until you apply and save it.</p></div><b data-ai-state>CHECKING</b></div><div class="cms-ai-controls"><label>SOURCE FIELD<select data-ai-source>${config.fields.map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label><label>TASK<select data-ai-task>${Object.entries(taskLabels).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label></div><label class="cms-ai-confirm"><input type="checkbox" data-ai-consent> I checked this field and it contains no credentials, private client information or unpublished confidential material.</label><button type="button" class="admin-btn" data-ai-generate>GENERATE SUGGESTION</button><div class="cms-ai-review" hidden><label>SUGGESTION<textarea data-ai-result rows="8"></textarea></label><p data-ai-disclosure></p><div><button type="button" class="admin-btn primary" data-ai-apply>APPLY TO FIELD</button><button type="button" class="admin-btn" data-ai-dismiss>DISCARD</button></div></div><p class="cms-ai-message" role="status" aria-live="polite"></p>`;
    form.prepend(panel);
    const state=panel.querySelector('[data-ai-state]'),message=panel.querySelector('.cms-ai-message'),review=panel.querySelector('.cms-ai-review'),result=panel.querySelector('[data-ai-result]');
    let checked=false;
    const syncRole=()=>{
      const allowed=document.body.classList.contains('cms-workspace-active')&&['ADMIN','EDITOR','WRITER'].includes(String(document.body.dataset.cmsRole||''));
      panel.hidden=!allowed;
      if(allowed&&!checked){checked=true;api('/status').then(data=>{state.textContent=data.configured?'READY':'NOT CONFIGURED';panel.dataset.configured=String(data.configured)}).catch(()=>{state.textContent='UNAVAILABLE'})}
    };
    new MutationObserver(syncRole).observe(document.body,{attributes:true,attributeFilter:['data-cms-role','class']});syncRole();
    panel.querySelector('[data-ai-generate]').onclick=async()=>{
      const button=panel.querySelector('[data-ai-generate]'),sourceId=panel.querySelector('[data-ai-source]').value,source=document.getElementById(sourceId),consent=panel.querySelector('[data-ai-consent]');
      if(!consent.checked)return message.textContent='Confirm the privacy disclosure first.';
      if(!source?.value?.trim()||source.value.trim().length<20)return message.textContent='Choose a field containing at least 20 characters.';
      try{button.disabled=true;message.textContent='Requesting an editorial suggestion…';review.hidden=true;const data=await api('/suggest',{method:'POST',body:JSON.stringify({resourceType:config.type,task:panel.querySelector('[data-ai-task]').value,targetField:targetName(sourceId),sourceText:source.value.trim(),confirmedDisclosure:true})});result.value=data.suggestion;panel.querySelector('[data-ai-disclosure]').textContent=data.disclosure;review.hidden=false;message.textContent='Review the suggestion. Nothing has been saved.'}catch(error){message.textContent=error.message}finally{button.disabled=false}
    };
    panel.querySelector('[data-ai-apply]').onclick=()=>{const source=document.getElementById(panel.querySelector('[data-ai-source]').value);if(!source||!result.value.trim())return;source.value=result.value.trim();source.dispatchEvent(new Event('input',{bubbles:true}));source.focus();message.textContent='Applied to the draft field. Save the form when ready.'};
    panel.querySelector('[data-ai-dismiss]').onclick=()=>{result.value='';review.hidden=true;message.textContent='Suggestion discarded. The draft was not changed.'};
  }
  function init(){for(const [kind,config] of Object.entries(editors))build(kind,config)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
