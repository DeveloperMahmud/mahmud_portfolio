(()=>{
  'use strict';
  const names={QUOTE:'Quotation',PROPOSAL:'Proposal',INVOICE:'Invoice'};
  const currencies=['USD','BDT','EUR','GBP','CAD','AUD','INR'];
  const esc=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
  const opts=(list,chosen)=>list.map(x=>'<option '+(x===chosen?'selected':'')+'>'+esc(x)+'</option>').join('');
  const button=(id,text)=>'<button type="button" data-do="'+id+'">'+text+'</button>';
  const field=(key,title,value,attrs='required maxlength="150"')=>'<label>'+title+'<input name="'+key+'" value="'+esc(value)+'" '+attrs+'></label>';
  const area=(key,title,value,max)=>'<label>'+title+'<textarea rows="4" name="'+key+'" maxlength="'+max+'">'+esc(value)+'</textarea></label>';
  const row=line=>'<div class="bd-line">'+field('label','Service or deliverable',line.label,'required maxlength="160"')+
    field('qty','Qty',line.qty,'type="number" min="1" max="10000" required')+
    field('rate','Unit price',line.cents==null?'':(line.cents/100).toFixed(2),'type="number" min="0" step=".01" max="10000000" required')+
    '<button type="button" data-do="remove" aria-label="Remove item">×</button></div>';
  window.openLeadDocuments=async(lead,api)=>{
    if(!lead||lead.anonymizedAt||document.body.dataset.cmsRole!=='ADMIN'||document.querySelector('#leadDocs'))return;
    const path='/business/'+encodeURIComponent(lead.id);
    const modal=document.createElement('dialog');
    modal.id='leadDocs';modal.setAttribute('aria-labelledby','bdHeading');
    modal.innerHTML='<header><div><small>LEAD CENTER / DOCUMENTS</small><h2 id="bdHeading">'+esc(lead.name)+'</h2></div>'+button('close','Close')+'</header><p role="status">Loading documents…</p><section></section>';
    document.body.append(modal);modal.showModal();
    const $=s=>modal.querySelector(s),panel=$('section'),message=$('[role=status]');
    let items=[],current=null,dirty=false,busy=false;
    const leave=()=>!busy&&(!dirty||confirm('Discard your unsaved document changes?'));
    modal.oncancel=e=>{if(!leave())e.preventDefault()};
    modal.onclose=()=>modal.remove();
    function library(){
      dirty=false;current=null;message.textContent='Private documents · Nothing is emailed automatically.';
      panel.innerHTML='<nav>'+Object.keys(names).map(k=>button(k,'+ '+names[k])).join('')+'</nav>'+
        (items.length?items.map((d,i)=>'<button class="bd-entry" type="button" data-do="open" data-index="'+i+'"><span>'+names[d.kind]+' · '+esc(d.number)+'<b>'+esc(d.details.title)+'</b></span><small>'+esc(d.status)+' · '+esc(d.details.issued)+' ↗</small></button>').join(''):'<p>Create a quotation or proposal, then convert a saved copy into an invoice.</p>');
    }
    function edit(kind,doc,copy){
      current=doc||{kind};
      const now=new Date(),today=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
      const d=doc?.details||copy||{issuer:'Mahmudul Hassan',client:[lead.name,lead.company,lead.email].filter(Boolean).join(' · '),title:lead.projectType||lead.service||'',lines:[{label:lead.service||'',qty:1}],currency:currencies.includes(lead.currency)?lead.currency:'USD'};
      const number=doc?.number||kind.slice(0,3)+'-'+today.replaceAll('-','')+'-'+crypto.randomUUID().slice(0,6).toUpperCase();
      const states=['DRAFT','SENT',...(kind==='INVOICE'?['PAID']:['ACCEPTED','DECLINED']),'VOID'];
      message.textContent=names[kind]+' · '+(doc?'Saved copy':'New document');
      panel.innerHTML='<nav>'+button('list','← Documents')+(doc&&kind!=='INVOICE'?button('convert','Create invoice from this'):'')+'</nav><form>'+
       '<div class="bd-grid">'+field('number','Document no.',number,'required maxlength="40" pattern="[A-Za-z0-9][A-Za-z0-9_/\\x2d]*"')+
       '<label>Status<select name="status">'+opts(states,doc?.status)+'</select></label>'+
       field('issued','Issued',doc?d.issued:today,'type="date" required')+field('due',kind==='INVOICE'?'Due date':'Valid until',doc?d.due:'','type="date"')+
       field('issuer','From',d.issuer,'required maxlength="200"')+field('client','Prepared for',d.client,'required maxlength="300"')+
       field('title','Project',d.title)+'<label>Currency<select name="currency">'+opts(currencies,d.currency)+'</select></label></div>'+
       area('scope','Scope, deliverables and timeline',d.scope,6000)+'<div class="bd-lines">'+d.lines.map(row).join('')+'</div>'+
       '<nav>'+button('add','+ Add item')+'<output></output></nav>'+area('terms','Terms and payment instructions',d.terms,3000)+
       '<footer><button class="bd-primary" type="submit">Save '+names[kind]+'</button>'+button('print','Print / Save PDF')+'</footer></form>';
      dirty=!!copy;modal.scrollTop=0;sum();
    }
    const money=(n,c)=>new Intl.NumberFormat('en',{style:'currency',currency:c}).format(n/100);
    function values(){
      const f=new FormData($('form')),get=k=>String(f.get(k)||'').trim();
      const lines=[...modal.querySelectorAll('.bd-line')].map(el=>({label:el.querySelector('[name=label]').value.trim(),qty:Number(el.querySelector('[name=qty]').value),cents:Math.round(Number(el.querySelector('[name=rate]').value)*100)}));
      return {kind:current.kind,number:get('number').toUpperCase(),status:get('status'),expectedUpdatedAt:current.updatedAt,details:{issuer:get('issuer'),client:get('client'),title:get('title'),issued:get('issued'),due:get('due')||null,scope:get('scope'),terms:get('terms'),currency:get('currency'),lines}};
    }
    const total=d=>d.lines.reduce((n,l)=>n+l.qty*l.cents,0);
    function sum(){
      const d=values().details;
      $('output').textContent='Total  '+money(total(d),d.currency);
      $('[name=due]').min=d.issued;
      $('[data-do=add]').disabled=d.lines.length>=30;
      for(const b of modal.querySelectorAll('[data-do=remove]'))b.disabled=d.lines.length===1;
    }
    function printDoc(){
      if(!$('form').reportValidity())return;
      const {kind,number,status,details:d}=values();
      const paper=document.createElement('article');paper.id='bdPaper';
      paper.innerHTML='<header>'+esc(d.issuer)+' · '+esc(number)+' · '+esc(status)+'</header><h1>'+names[kind]+'</h1><p>'+esc(d.issued)+(d.due?' · '+(kind==='INVOICE'?'Due ':'Valid until ')+esc(d.due):'')+'</p><p>Prepared for '+esc(d.client)+'</p><h2>'+esc(d.title)+'</h2><p>'+esc(d.scope)+'</p>'+
        '<table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead><tbody>'+d.lines.map(l=>'<tr><td>'+esc(l.label)+'</td><td>'+l.qty+'</td><td>'+money(l.cents,d.currency)+'</td><td>'+money(l.qty*l.cents,d.currency)+'</td></tr>').join('')+'</tbody></table><h2>Total · '+money(total(d),d.currency)+'</h2><p>'+esc(d.terms)+'</p>';
      document.body.append(paper);
      window.addEventListener('afterprint',()=>paper.remove(),{once:true});
      window.print();
    }
    modal.oninput=()=>{dirty=true;sum()};
    modal.onsubmit=async event=>{
      event.preventDefault();if(busy)return;
      const body=JSON.stringify(values());busy=true;panel.inert=true;
      try{
        const result=await api(path+(current.id?'/'+encodeURIComponent(current.id):''),{method:'POST',body});
        items=[result.document,...items.filter(i=>i.id!==result.document.id)];
        edit(current.kind,result.document);
      }catch(e){message.textContent=e.message;modal.scrollTop=0}
      finally{busy=false;panel.inert=false}
    };
    modal.onclick=e=>{
      const b=e.target.closest('[data-do]');if(!b||busy)return;
      const action=b.dataset.do;
      if(action==='close'&&leave())modal.close();
      if(action==='list'&&leave())library();
      if(Object.hasOwn(names,action))edit(action);
      if(action==='open'){const d=items[Number(b.dataset.index)];edit(d.kind,d)}
      if(action==='convert'&&leave())edit('INVOICE',null,current.details);
      if(action==='add'||action==='remove'){
        if(action==='add')$('.bd-lines').insertAdjacentHTML('beforeend',row({label:'',qty:1}));
        else b.closest('.bd-line').remove();
        dirty=true;sum();
      }
      if(action==='print')printDoc();
    };
    try{items=(await api(path)).documents;library()}catch(e){message.textContent=e.message}
  };
})();
window.mountLeadTools=(lead,api)=>{
  const strip=document.querySelector('#leadDetail .lead-contact-strip');
  if(!strip||!lead||lead.anonymizedAt)return;
  const add=(text,click)=>{
    const b=document.createElement('button');b.type='button';b.className='admin-btn';b.textContent=text;
    b.onclick=click;strip.append(b);
  };
  if(document.body.dataset.cmsRole==='ADMIN')add('Quotes & invoices',()=>window.openLeadDocuments(lead,api));
  if(lead.followUpAt)add('Calendar reminder',()=>{
    const date=new Date(lead.followUpAt);
    const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
    const id=lead.id.replace(/[^\w-]/g,'');
    const text=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MH//Lead Center//EN','BEGIN:VEVENT','UID:'+id+'@portfolio','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(date),'DTEND:'+stamp(new Date(date.getTime()+900000)),'SUMMARY:Lead follow-up','DESCRIPTION:Open Lead Center for lead '+id,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Lead follow-up','TRIGGER:-PT15M','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
    const a=document.createElement('a');a.download='follow-up.ics';a.href=URL.createObjectURL(new Blob([text],{type:'text/calendar'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  });
};
