(function(){
  'use strict';
  const editors={
    project:{form:'#projectForm',type:'PROJECT',fields:[['description','Description'],['challenge','Challenge'],['approach','Approach'],['process','Process'],['results','Results'],['seoDescription','SEO description']]},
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
    let checked=false,pendingTarget=null;
    const task=panel.querySelector('[data-ai-task]'),picker=panel.querySelector('[data-ai-source]');
    if(kind==='project')task.add(new Option('Write project description from notes','PROJECT_DESCRIPTION'));
    const reset=()=>{pendingTarget=null;review.hidden=true;panel.querySelector('[data-ai-consent]').checked=false;message.textContent=task.value==='PROJECT_DESCRIPTION'?'The selected notes will be used to draft the Description field.':task.value==='WRITE_SEO_DESCRIPTION'?'Your selected text will be used to draft the SEO description.':''};
    task.onchange=picker.onchange=reset;
    form.addEventListener('reset',reset);
    form.addEventListener('input',event=>{if(event.target.id===picker.value)reset()});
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
      const chosen=task.value,target=chosen==='PROJECT_DESCRIPTION'?document.getElementById('description'):chosen==='WRITE_SEO_DESCRIPTION'?document.getElementById(kind==='project'?'seoDescription':'contentSeoDescription'):source;
      if(!target){message.textContent='Destination field is unavailable.';return}
      const before=target.value,notes=source.value;
      const record=form.querySelector('input[type=hidden]'),identity=record?.value;
      try{button.disabled=true;message.textContent='Requesting an editorial suggestion…';review.hidden=true;const data=await api('/suggest',{method:'POST',body:JSON.stringify({resourceType:config.type,task:chosen,targetField:targetName(target.id),sourceText:source.value.trim(),confirmedDisclosure:true})});if(picker.value!==sourceId||chosen!==task.value||notes!==source.value||identity!==record?.value||before!==target.value||!consent.checked)return message.textContent='Editor changed. Generate again.';
      pendingTarget={target,before,record,identity,source,notes};consent.checked=false;result.value=data.suggestion;panel.querySelector('[data-ai-disclosure]').textContent=data.disclosure;review.hidden=false;message.textContent='Review before applying to '+(config.fields.find(([id])=>id===target.id)?.[1]||target.id)+'. Nothing has been saved.'}catch(error){message.textContent=error.message}finally{button.disabled=false}
    };
    panel.querySelector('[data-ai-apply]').onclick=()=>{if(!pendingTarget||!result.value.trim())return;const {target:source,before,record,identity}=pendingTarget;if(!source.isConnected||before!==source.value||identity!==record?.value||pendingTarget.source.value!==pendingTarget.notes)return message.textContent='The draft changed. Generate again.';pendingTarget=null;review.hidden=true;source.value=result.value.trim();source.dispatchEvent(new Event('input',{bubbles:true}));source.focus();message.textContent='Applied to the draft field. Save the form when ready.'};
    panel.querySelector('[data-ai-dismiss]').onclick=()=>{result.value='';review.hidden=true;message.textContent='Suggestion discarded. The draft was not changed.'};
  }
  function tools(parent,title,body){
    const box=document.createElement('details');
    box.className='mh-ai-tool';
    box.innerHTML='<summary>'+title+'</summary>'+body+
      '<label><input type="checkbox"> I approve sending the reviewed content to Gemini. No private data is included.</label>'+
      '<button class="admin-btn" type="button" data-request>Generate suggestion</button>'+
      '<p role="status"></p><div hidden data-review></div>';
    parent.after(box);
    return box;
  }
  function connect(box,prepare,review){
    const button=box.querySelector('[data-request]'),notice=box.querySelector('p[role]'),result=box.querySelector('[data-review]'),consent=box.querySelector('input[type=checkbox]');
    let version=0;
    const clear=()=>{version++;consent.checked=false;result.hidden=true;notice.textContent=''};
    box.querySelector('[data-content]')?.addEventListener('input',clear);
    button.onclick=async()=>{
      if(!consent.checked){notice.textContent='Review the disclosure first.';return}
      const ticket=version;
      button.disabled=true;result.hidden=true;notice.textContent='Preparing suggestion…';
      try{
        const request=await prepare();
        if(ticket!==version||!consent.checked||!box.isConnected)return;
        const response=await api('/suggest',{method:'POST',body:JSON.stringify({...request,confirmedDisclosure:true})});
        if(ticket!==version||!box.isConnected)return;
        const apply=review(response,result);
        const use=document.createElement('button');
        use.type='button';use.className='admin-btn';use.textContent='Apply to draft';
        use.onclick=()=>{if(!apply()){notice.textContent='Field changed or empty. Generate again.';return}clear();notice.textContent='Applied. Review and save the form.'};
        result.append(use);result.hidden=false;notice.textContent='Review before applying. No changes saved.';
      }catch(error){notice.textContent=error.message}
      finally{button.disabled=false;consent.checked=false}
    };
  }
  window.mountImageAssist=(media,root)=>{
    const field=root.querySelector('#mediaAlt');
    if(!field||!['ADMIN','EDITOR'].includes(document.body.dataset.cmsRole)||!/^image\/(png|jpeg|webp)$/.test(media.mimeType))return;
    const box=tools(field.closest('label')||field,'Suggest alt text','<p>Send a resized JPEG of this image, up to 768 px. Only use approved public artwork.</p>');
    let original;
    connect(box,async()=>{
      original=field.value;
      const url=new URL(media.url,location.href);
      if(url.origin!==location.origin&&!(url.protocol==='https:'&&url.hostname.endsWith('.public.blob.vercel-storage.com')))throw Error('Choose a local or public Blob image.');
      const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.src=url.href;
      try{await img.decode()}catch{throw Error('Image unavailable for analysis. Check its source or enter alt text manually.')}
      const scale=Math.min(1,768/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const image=canvas.toDataURL('image/jpeg',.78).split(',')[1];
      if(!image||image.length>700000)throw Error('Image too large for this preview.');
      return {task:'IMAGE_ALT',image};
    },(response,result)=>{
      result.innerHTML='<textarea aria-label="Suggested alt text" maxlength="250" rows="3"></textarea>';
      const text=result.querySelector('textarea');text.value=response.suggestion;
      return ()=>{if(field.value!==original||!text.value.trim())return false;field.value=text.value.trim();field.dispatchEvent(new Event('input',{bubbles:true}));return true};
    });
  };
  window.mountInquiryAssist=lead=>{
    const anchor=document.querySelector('#leadDetail .lead-contact-strip');
    if(!anchor||!lead||lead.anonymizedAt||document.body.dataset.cmsRole!=='ADMIN')return;
    const box=tools(anchor,'Suggest topic & priority','<p>Remove names, business secrets and identifying details. Only this excerpt will be sent.</p><textarea rows="4" maxlength="2000" data-content aria-label="Reviewed inquiry excerpt"></textarea>');
    const text=box.querySelector('textarea');
    text.value=String(lead.message||'').replace(/\S+@\S+|(?:https?:\/\/|www\.)\S+|\+?(?:\d[ .()\-]*){7,}/gi,'[removed]').slice(0,2000);
    const priority=document.querySelector('#leadEditPriority'),tags=document.querySelector('#leadEditTags');
    let previous;
    connect(box,()=>{previous=priority.value;return {task:'CLASSIFY',sourceText:text.value.trim()}},({classification:c},result)=>{
      result.textContent=c.topic+' · '+c.priority+' ';
      return ()=>{
        if(priority.value!==previous||![...priority.options].some(o=>o.value===c.priority))return false;
        const list=tags.value.split(',').map(s=>s.trim()).filter(Boolean);
        const next=[...new Set([...list,'topic:'+c.topic.toLowerCase()])];
        if(next.length>20)return false;
        tags.value=next.join(', ');priority.value=c.priority;return true;
      };
    });
  };
  window.renderAiMeter=(root,meter)=>{
    if(!meter)return;
    const box=document.createElement('section');box.className='mh-ai-tool';
    box.innerHTML='<h3>Token usage · today UTC</h3><p>Enter your USD rates per million tokens. Rates stay in this browser. Estimates exclude discounts, free allowances and unmetered requests.</p>';
    for(const item of meter.models){
      const group=document.createElement('div');group.className='mh-rate';
      group.innerHTML='<strong></strong><small></small><label>Input USD<input type="number" min="0" step="any"></label><label>Output USD<input type="number" min="0" step="any"></label><output></output>';
      group.querySelector('strong').textContent=item.model;
      group.querySelector('small').textContent=item.input+' input · '+item.output+' output incl. thinking · '+item.cms+' CMS · '+(item.calls-item.cms)+' Ask MH';
      const fields=[...group.querySelectorAll('input')],key='mh-rates:'+item.model;
      try{const saved=JSON.parse(localStorage.getItem(key));if(Array.isArray(saved))fields.forEach((f,i)=>f.value=saved[i]??'')}catch{}
      const compute=()=>{
        const [a,b]=fields.map(f=>f.valueAsNumber);
        const cost=(a*item.input+b*item.output)/1e6;
        group.querySelector('output').textContent=Number.isFinite(cost)&&a>=0&&b>=0?'Estimated · $'+cost.toFixed(6):'Enter both rates to estimate';
      };
      group.oninput=()=>{compute();try{localStorage.setItem(key,JSON.stringify(fields.map(f=>f.value)))}catch{}};
      compute();box.append(group);
    }
    const note=document.createElement('p');note.textContent=(meter.models.length?'':'No token samples yet. ')+meter.unmetered+' requests without usage data.'+(meter.partial?' Latest 5,000 requests only.':'');box.append(note);root.append(box);
  };

  function init(){for(const [kind,config] of Object.entries(editors))build(kind,config)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
