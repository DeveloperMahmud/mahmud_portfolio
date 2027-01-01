(()=>{
  'use strict';
  if(document.querySelector('[data-ai-assistant]'))return;
  const root=document.createElement('div');
  root.dataset.aiAssistant='true';
  root.innerHTML=`<button class="ai-assistant-launcher" type="button" aria-label="Ask MH AI" aria-expanded="false" aria-controls="aiAssistantPanel"><span class="ai-assistant-spark" aria-hidden="true">✦</span><span>ASK MH AI</span></button><section class="ai-assistant-panel" id="aiAssistantPanel" aria-label="AI portfolio assistant" hidden><div class="ai-assistant-head"><div><span class="kicker">MH / AI ASSISTANT</span><h2>Find the right fit.</h2><p>Ask about services, skills, projects or working together.</p></div><button class="ai-assistant-close" type="button" aria-label="Close AI assistant">×</button></div><div class="ai-assistant-messages" aria-live="polite"><div class="ai-assistant-message ai-assistant-message-bot">Hi — I can help you explore Mahmud’s work and services.</div></div><div class="ai-assistant-prompts" aria-label="Suggested questions"><button type="button" data-ai-prompt="What services does Mahmud offer?">SERVICES</button><button type="button" data-ai-prompt="Show me relevant projects for an e-commerce brand.">RELEVANT WORK</button><button type="button" data-ai-prompt="How can I start a project?">START A PROJECT</button></div><form class="ai-assistant-form"><label class="sr-only" for="aiAssistantInput">Ask the portfolio assistant</label><textarea id="aiAssistantInput" rows="2" maxlength="1200" placeholder="What can Mahmud help me with?" required></textarea><button type="submit" class="button button-fill">SEND <span aria-hidden="true">↗</span></button></form><div class="ai-assistant-handoff"><a href="/#contact">CONTACT FORM ↗</a><a data-ai-whatsapp href="#" hidden>CHAT ON WHATSAPP ↗</a></div><p class="ai-assistant-note">AI answers are based on published portfolio information.</p></section>`;
  document.body.appendChild(root);
  const launcher=root.querySelector('.ai-assistant-launcher'),panel=root.querySelector('.ai-assistant-panel'),close=root.querySelector('.ai-assistant-close'),form=root.querySelector('.ai-assistant-form'),input=root.querySelector('#aiAssistantInput'),messages=root.querySelector('.ai-assistant-messages'),send=form.querySelector('button[type="submit"]'),whatsapp=root.querySelector('[data-ai-whatsapp]');
  const consent=document.createElement('label');
  consent.className='ai-share-consent';
  consent.innerHTML='<input type="checkbox"> Share new Q&As with the owner for 30 days to improve replies. Avoid private details.';
  panel.querySelector('.ai-assistant-note').replaceWith(consent);
  const thread=crypto.randomUUID();
  let history=[],busy=false;
  const scrollMessages=()=>{messages.scrollTop=messages.scrollHeight};
  const addMessage=(content,role='bot')=>{const item=document.createElement('div');item.className=`ai-assistant-message ai-assistant-message-${role}`;
    if(role==='bot'){
      // Keep model output inert. Only paired bold markers have visual meaning.
      String(content).split(/\*\*([^*\n]+)\*\*/g).forEach((part,index)=>{
        if(index%2===0)item.append(part);
        else{const bold=document.createElement('strong');bold.textContent=part;item.append(bold)}
      });
    }else item.textContent=content;
    messages.appendChild(item);scrollMessages();return item};
  const syncWhatsApp=()=>{const widget=document.querySelector('[data-whatsapp-widget]');if(!whatsapp)return;if(widget){whatsapp.href=widget.href;whatsapp.target=widget.target;whatsapp.rel=widget.rel;whatsapp.hidden=false}else whatsapp.hidden=true};
  const setOpen=open=>{panel.hidden=!open;launcher.setAttribute('aria-expanded',String(open));if(open){syncWhatsApp();input.focus();scrollMessages()}else launcher.focus()};
  const submitPrompt=prompt=>{if(busy)return;input.value=prompt;form.requestSubmit()};
  launcher.addEventListener('click',()=>setOpen(panel.hidden));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!event.defaultPrevented&&!event.isComposing&&!panel.hidden&&!dialog.open)setOpen(false);
  });
  close.addEventListener('click',()=>setOpen(false));
  root.querySelectorAll('[data-ai-prompt]').forEach(button=>button.addEventListener('click',()=>submitPrompt(button.dataset.aiPrompt||'')));
  input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();form.requestSubmit()}});
  form.addEventListener('submit',async event=>{event.preventDefault();if(busy)return;const message=input.value.trim();if(!message)return;busy=true;input.value='';addMessage(message,'user');const pending=addMessage('Thinking…','bot');send.disabled=true;try{const response=await fetch('/api/public/assistant',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({message,history:history.map(x=>({...x,content:x.content.slice(0,1200)})),...(consent.firstChild.checked?{shareThread:thread}:{})})}),data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'The assistant is temporarily unavailable.');pending.remove();if(data.answer)window.portfolioAnalytics?.track?.('ask_mh_reply');const bubble=addMessage(data.answer||'Please use the contact form or WhatsApp to continue.','bot');
    for(const item of Array.isArray(data.links)?data.links.slice(0,3):[]){
      if(!/^\/(work|journal)\/[a-zA-Z0-9_-]+$/.test(item?.path)||!item.title)continue;
      const link=document.createElement('a');
      link.href=item.path;
      link.textContent=(item.path.startsWith('/work/')?'Project · ':'Journal · ')+item.title+' ↗';
      link.style.cssText='display:block;padding:.7rem 0;border-top:1px solid #ffffff30;margin-top:.5rem;color:var(--lime,#cbff52);overflow-wrap:anywhere';
      bubble.append(link);
    }
    scrollMessages();
    history=[...history,{role:'user',content:message},{role:'assistant',content:data.answer||''}].slice(-8)}catch(error){pending.textContent=error.message||'The assistant is temporarily unavailable. Please use the contact form or WhatsApp.';pending.classList.add('ai-assistant-error')}finally{busy=false;send.disabled=false;if(!panel.hidden)input.focus()}});
  const create=document.createElement('button');
  create.type='button';
  create.textContent='REQUEST QUOTE ↗';
  root.querySelector('.ai-assistant-handoff').append(create);
  const dialog=document.createElement('dialog');
  dialog.className='mh-brief';
  dialog.innerHTML='<form><h2>Plan your project</h2><p>Only the details below go into your draft. Review it in Contact before sending.</p><label>What do you need?<textarea name="scope" required maxlength="1000" rows="4"></textarea></label><label>Budget (optional)<input name="amount" maxlength="70"></label><label>Target date (optional)<input name="due" type="date"></label><button class="button button-fill">Review in Contact ↗</button><button type="button" class="button">Cancel</button><output role="status"></output></form>';
  document.body.append(dialog);
  const draft=dialog.querySelector('form');
  create.onclick=()=>{
    if(!draft.elements.scope.value)draft.elements.scope.value=(input.value||history.findLast(x=>x.role==='user')?.content||'').slice(0,1000);
    dialog.showModal();
  };
  dialog.querySelector('[type=button]').onclick=()=>dialog.close();
  draft.onsubmit=event=>{
    event.preventDefault();
    const {scope,amount,due}=draft.elements;
    const brief=['Quotation request via Ask MH',scope.value.trim(),amount.value&&'Budget: '+amount.value,due.value&&'Target date: '+due.value].filter(Boolean).join('\n');
    const contact=document.querySelector('#inquiryForm');
    if(contact){
      const field=contact.elements.message;
      field.value=[field.value,brief].filter(Boolean).join('\n');
      if(contact.elements.sourcePath)contact.elements.sourcePath.value='/ask-mh';
      if(contact.elements.intent)contact.elements.intent.value='CLIENT';
      field.dispatchEvent(new Event('input',{bubbles:true}));
      dialog.close();setOpen(false);draft.reset();
      contact.scrollIntoView({block:'center'});field.focus({preventScroll:true});
    }else{
      try{
        sessionStorage.setItem('mh:brief',JSON.stringify({brief,expires:Date.now()+120000}));
        location.assign('/?intent=CLIENT&sourcePath=/ask-mh&brief=review#contact');
      }catch{draft.querySelector('output').textContent='Storage unavailable. Copy your text into Contact.'}
    }
  };
  window.setTimeout(syncWhatsApp,0);
})();
