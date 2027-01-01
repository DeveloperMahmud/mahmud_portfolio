(() => {
  'use strict';
  const form = document.querySelector('#inquiryForm');
  const services = document.querySelector('#services .services-list');
  if (form?.elements.intent && form.elements.message) {
    const {intent, message, projectType} = form.elements;
    const choices = document.createElement('fieldset');
    choices.className = 'inquiry-purpose';
    choices.innerHTML = '<legend>What brings you here?</legend>';
    const prompts = {
      GENERAL: ['A question', message.placeholder],
      CLIENT: ['A project', 'What are you making, who is it for, and when do you need it?'],
      RECRUITER: ['Hiring', 'Share the role, team and how you’d like to connect.']
    };
    const recruiterDefault = projectType?.value === 'Recruiter / career conversation';
    const service=form.elements.service;
    const helper=document.createElement('details');
    helper.className='brief-helper';
    helper.innerHTML='<summary>Build a project brief</summary><div><label>1 · Choose a service<select></select></label><p role="status"></p><label>2 · What do you need?<input maxlength="220" placeholder="For example, six images for one product"></label><label>3 · Available material and timing<input maxlength="300" placeholder="Product link, photos, guidelines or deadline"></label><button type="button">Add to my message ↓</button><span role="status"></span></div>';
    const picker=helper.querySelector('select');
    for(const option of service.options)picker.append(option.cloneNode(true));
    const hints={
      'Amazon / E-commerce':'Include the marketplace, number of products, image types and available product photos.',
      'Web / Digital':'List the pages, platform, content and one example of a site you like.',
      'Branding / Graphic':'Include your audience, brand guidelines, formats and where the artwork will appear.',
      'Video / Motion':'Include duration, aspect ratio, storyboard and preferred export format.',
      Engineering:'Include drawings, dimensions, intended use and the required file format.'
    };
    const hint=helper.querySelector('p');
    const status=helper.querySelector('span');
    function updateBrief(){
      if(service.selectedOptions[0]?.hasAttribute('data-custom-service')){
        picker.querySelector('[data-custom-service]')?.remove();
        picker.append(service.selectedOptions[0].cloneNode(true));
      }
      picker.value=service.value;
      hint.textContent=hints[service.value]||'List the audience, deliverables, reference material and target date.';
    }
    picker.onchange=()=>{service.value=picker.value;service.dispatchEvent(new Event('change',{bubbles:true}))};
    helper.querySelector('button').onclick=()=>{
      const [what,when]=helper.querySelectorAll('input');
      if(!what.value.trim()){status.textContent='Add a deliverable to start your brief.';what.focus();return}
      const parts=[service.value,what.value.trim(),when.value.trim()].filter(Boolean);
      const next=[message.value.trim(),parts.join(' — ')].filter(Boolean).join('\n');
      if(next.length>message.maxLength){status.textContent='Shorten your message before adding the brief.';return}
      message.value=next;
      message.dispatchEvent(new Event('input',{bubbles:true}));
      what.value=when.value=status.textContent='';
      helper.open=false;
      message.focus();
    };
    function syncPurpose() {
      helper.hidden=intent.value!=='CLIENT';
      updateBrief();
      for (const button of choices.querySelectorAll('button')) {
        button.setAttribute('aria-pressed', String(button.value === intent.value));
      }
      message.placeholder = prompts[intent.value]?.[1] || prompts.GENERAL[1];
      if (recruiterDefault && intent.value !== 'RECRUITER' && projectType.value === 'Recruiter / career conversation') {
        projectType.value = '';
      }
    }
    for (const [value, [label]] of Object.entries(prompts)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.value = value;
      button.textContent = label;
      button.addEventListener('click', () => {
        intent.value = value;
        syncPurpose();
      });
      choices.append(button);
    }
    form.prepend(choices,helper);
    // The assistant sets intent before dispatching input on the message field.
    message.addEventListener('input', () => {
      if (choices.querySelector('[aria-pressed=true]')?.value !== intent.value) syncPurpose();
    });
    form.elements.service?.addEventListener('change', syncPurpose);
    const initialIntent = intent.value;
    form.addEventListener('reset', () => queueMicrotask(() => {
      helper.open=false;status.textContent='';intent.value = initialIntent;
      syncPurpose();
    }));
    syncPurpose();
  }
  if (form && services) {
    const select = form.elements.service;
    const groups={
      'Amazon / E-commerce':['amazon-premium-a-plus','amazon-listing-images','amazon-brand-store','product-retouching'],
      'Brand / Graphic':['brand-identity-design','social-media-design','packaging-design'],
      'Web / Digital':['wordpress-web-design'],
      'Video / Motion':['motion-graphics-lottie'],
      'Technical / Engineering':['electrical-engineering-design']
    };
    let directory=[];
    function addSpecialties(panel,title){
      if(panel.querySelector('.home-specialties'))return;
      const list=document.createElement('div');
      list.className='home-specialties';
      for(const slug of groups[title]||[]){
        const item=directory.find(entry=>entry.slug===slug);
        if(!item)continue;
        const link=document.createElement('a');
        link.href='/services/'+slug;
        link.textContent=item.title+' ↗';
        list.append(link);
      }
      if(list.childElementCount)panel.append(list);
    }
    (window.homePublicRead||fetch)('/api/public/settings',{cache:'no-store'})
      .then(response=>response.json()).then(({settings})=>{
        if(Array.isArray(settings?.serviceLinks)){
          directory=settings.serviceLinks;
          addActions();
        }
      }).catch(()=>{ /* The main services link remains available. */ });
    function addActions() {
      for (const panel of services.querySelectorAll('.service-accordion-content')) {
        const title = panel.closest('[data-service-item]').querySelector('.service-title').textContent.trim();
        addSpecialties(panel,title);
        if (!title || panel.querySelector('[data-quote-action]') || form.closest('[hidden]')) continue;
        const link = panel.querySelector('a[href="#contact"]') || document.createElement('a');
        link.dataset.quoteAction = '';
        if (!link.isConnected) {
          link.className = 'service-quote';
          link.href = '#contact';
          link.textContent = 'Request a quote ↗';
          link.setAttribute('aria-label', 'Request a quote for ' + title);
          const actions = document.createElement('div');
          actions.className = 'service-actions';
          const related = panel.querySelector(':scope > a');
          if (related) actions.append(related);
          actions.append(link);
          panel.append(actions);
        }
        link.addEventListener('click', event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          const label = title.slice(0,120);
          select.querySelector('[data-custom-service]')?.remove();
          if (![...select.options].some(option => option.value === label)) {
            const option = new Option(label, label);
            option.dataset.customService = '';
            select.add(option);
          }
          select.value = label;
          form.elements.intent.value = 'CLIENT';
          form.querySelector('.inquiry-optional').open = true;
          select.dispatchEvent(new Event('change', {bubbles:true}));
        });
      }
    }
    addActions();
    new MutationObserver(addActions).observe(services, {childList:true});
  }

  function safeImage(value) {
    if (typeof value !== 'string' || !value.trim()) return;
    try {
      const url = new URL(value, location.href);
      if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password &&
          !url.pathname.endsWith('/media-placeholder.svg')) return url.href;
    } catch {}
  }
  function comparison(item) {
    if (!Array.isArray(item.projectBlocks)) return;
    for (const block of item.projectBlocks.filter(b => b?.enabled !== false && b?.type === 'BEFORE_AFTER')
      .sort((a,b) => a.sortOrder - b.sortOrder)) {
      const data = block.data || {};
      const before = safeImage(data.beforeUrl || data.before?.url);
      const after = safeImage(data.afterUrl || data.after?.url);
      if (before && after && before !== after) return {before, after, data};
    }
  }

  function showComparison(item, pair) {
    const modal = document.createElement('dialog');
    modal.className = 'work-compare';
    modal.setAttribute('aria-labelledby','compareTitle');
    modal.innerHTML = '<header><h2 id="compareTitle"></h2><form method="dialog"><button aria-label="Close comparison">×</button></form></header>' +
      '<div class="compare-canvas"><img alt=""><img alt=""><span></span><span></span><i aria-hidden="true">↔</i>' +
      '<input autofocus type="range" min="0" max="100" value="50" aria-label="Reveal before image"></div>' +
      '<p role="status">Drag to compare or use the arrow keys</p>';
    const canvas = modal.querySelector('.compare-canvas');
    const slider = canvas.querySelector('input');
    const labels = canvas.querySelectorAll('span');
    const images = canvas.querySelectorAll('img');
    modal.querySelector('h2').textContent = item.title;
    slider.oninput = () => canvas.style.setProperty('--split', slider.value + '%');
    slider.oninput();
    images.forEach((image, i) => {
      const key = i ? 'after' : 'before';
      labels[i].textContent = image.alt = pair.data[key+'Label'] || (i ? 'After' : 'Before');
      image.onload = () => {
        if ([...images].every(img => img.naturalHeight)) {
          const ratio = Math.max(...[...images].map(img => img.naturalWidth / img.naturalHeight));
          modal.style.setProperty('--image-ratio', String(ratio));
        }
      };
      image.addEventListener('error', () => {
        canvas.hidden = true;
        modal.querySelector('p').textContent = 'Comparison images unavailable.';
        modal.querySelector('button').focus();
      }, {once:true});
      image.src = pair[key];
    });
    modal.onclose = () => modal.remove();
    document.body.append(modal);
    modal.showModal();
  }

  window.syncSpotlight = (root, item) => {
    const stage = root.querySelector('.featured-stage');
    if (!stage) return;
    stage.querySelector('.compare-open')?.remove();
    const pair = comparison(item);
    if (!pair) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'compare-open';
    button.textContent = '↔  Before / After';
    button.setAttribute('aria-haspopup','dialog');
    button.onclick = () => showComparison(item, pair);
    stage.append(button);
  };
})();
