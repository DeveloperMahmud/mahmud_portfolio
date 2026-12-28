(()=>{
  'use strict';

  const DEVICES=['desktop','tablet','mobile'];
  const PRESETS={
    typography:['INHERIT','DISPLAY','EDITORIAL','COMPACT','BODY'],
    color:['INHERIT','LIME','PAPER','INK','SOFT'],
    spacing:['INHERIT','TIGHT','BALANCED','AIRY','EDGE_TO_EDGE']
  };
  const FIELDS=[
    ['fontSize','FONT SIZE',10,160,1,'px'],
    ['lineHeight','LINE HEIGHT',.7,3,.05,''],
    ['letterSpacing','LETTER SPACING',-10,30,.1,'px'],
    ['maxWidth','MAX WIDTH',200,1800,10,'px'],
    ['gap','GRID / CARD GAP',0,160,1,'px'],
    ['paddingX','HORIZONTAL PADDING',0,300,1,'px'],
    ['paddingY','VERTICAL PADDING',0,300,1,'px'],
    ['marginTop','MARGIN TOP',-120,400,1,'px'],
    ['marginBottom','MARGIN BOTTOM',-120,400,1,'px']
  ];

  function ensureStyles(){
    if(document.querySelector('style[data-studio-responsive-styles]'))return;
    const style=document.createElement('style');
    style.dataset.studioResponsiveStyles='true';
    style.textContent=`
      .studio-responsive-controls .responsive-preset-grid{display:grid;grid-template-columns:1fr;gap:8px}
      .studio-responsive-controls .responsive-device-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:14px 0 10px}
      .studio-responsive-controls .responsive-device-tabs button{min-height:38px;padding:8px;border:1px solid var(--line,#344034);background:transparent;color:inherit;font:700 9px/1 "DM Sans",sans-serif;letter-spacing:.1em}
      .studio-responsive-controls .responsive-device-tabs button[aria-selected=true]{border-color:var(--accent,#c6ff4c);background:rgba(198,255,76,.1);color:var(--accent,#c6ff4c)}
      .studio-responsive-controls .responsive-device-panel{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      .studio-responsive-controls .responsive-field{min-width:0}
      .studio-responsive-controls .responsive-field>span:first-child{color:#bac4b7;font-size:10px}
      .studio-responsive-controls .responsive-field input{font-size:13px}
      .studio-responsive-controls .responsive-actions button{background:#151c14;color:var(--text,#eee);border:1px solid var(--line,#344034);padding:10px;border-radius:7px;font:600 11px/1.4 Arial,sans-serif}
      .studio-responsive-controls .responsive-actions button:is(:hover,:focus-visible){color:var(--accent,#c6ff4c);border-color:currentColor}
      .studio-responsive-controls .responsive-field input{width:100%}
      .studio-responsive-controls .responsive-unit{position:relative}
      .studio-responsive-controls .responsive-unit input::-webkit-inner-spin-button{appearance:none}
      .studio-responsive-controls .responsive-unit small{position:absolute;right:12px;bottom:12px;pointer-events:none;font-size:10px;color:#a6afa3}
      .studio-responsive-controls .responsive-unit input{padding-right:28px;appearance:textfield}
      .studio-responsive-controls .responsive-actions{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}
      .studio-responsive-controls .responsive-note{margin:10px 0 0;color:var(--muted,#929a91);font-size:12px;line-height:1.5}
      @media(max-width:1180px){.studio-responsive-controls .responsive-preset-grid{grid-template-columns:1fr}.studio-responsive-controls .responsive-device-panel{grid-template-columns:1fr}}
    `;
    document.head.appendChild(style);
  }

  function optionNodes(select,items,current){
    items.forEach(value=>{
      const option=document.createElement('option');
      option.value=value;
      option.textContent=value.replaceAll('_',' ');
      option.selected=value===current;
      select.appendChild(option);
    });
  }

  function cleanDevice(settings){
    if(!settings||typeof settings!=='object'||Array.isArray(settings))return {};
    return Object.fromEntries(Object.entries(settings).filter(([,value])=>value!==''&&value!==null&&value!==undefined&&Number.isFinite(Number(value))));
  }

  function mount({form,block,remember,changed,toast,initialDevice='desktop',onDevice}={}){
    if(!form||!block||typeof remember!=='function'||typeof changed!=='function')return null;
    const existing=form.querySelector('.studio-responsive-controls');
    if(existing)return existing;
    ensureStyles();
    block.style=block.style&&typeof block.style==='object'?block.style:{};
    block.responsive=block.responsive&&typeof block.responsive==='object'?block.responsive:{};

    const panel=document.createElement('section');
    panel.className='inspector-section studio-responsive-controls';
    panel.innerHTML='<h3>Design system & devices</h3><p class="responsive-note">Apply a shared preset, then override only the values that need to change at each breakpoint.</p><div class="responsive-preset-grid"></div><div class="responsive-device-tabs" role="tablist" aria-label="Responsive device"></div><div class="responsive-device-panel" role="tabpanel"></div><div class="responsive-actions"><button type="button" data-copy-device>COPY DESKTOP</button><button type="button" data-reset-device>RESET DEVICE</button></div><p class="responsive-note" aria-live="polite">Blank values inherit from the wider device, then from the shared preset.</p>';
    const visibility=[...form.querySelectorAll('.inspector-section')].find(section=>section.querySelector('h3')?.textContent==='Responsive visibility');
    if(visibility)visibility.before(panel);else form.appendChild(panel);

    const presetGrid=panel.querySelector('.responsive-preset-grid');
    [['typography','typographyPreset','TYPOGRAPHY'],['color','colorPreset','COLOR'],['spacing','spacingPreset','SPACING']].forEach(([kind,key,label])=>{
      const wrapper=document.createElement('label'),select=document.createElement('select');
      wrapper.append(label,select);
      select.dataset.studioPreset=key;
      optionNodes(select,PRESETS[kind],String(block.style[key]||'INHERIT').toUpperCase());
      select.addEventListener('change',()=>{remember();block.style[key]=select.value;changed()});
      wrapper.appendChild(select);presetGrid.appendChild(wrapper);
    });

    const tabs=panel.querySelector('.responsive-device-tabs'),fields=panel.querySelector('.responsive-device-panel'),note=panel.querySelector('[aria-live]');
    let device='desktop';
    DEVICES.forEach((name,index)=>{
      const button=document.createElement('button');
      button.type='button';button.role='tab';button.dataset.overrideDevice=name;button.textContent=name.toUpperCase();button.setAttribute('aria-selected',String(index===0));button.tabIndex=index===0?0:-1;
      button.addEventListener('click',()=>onDevice(name));
      button.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const current=DEVICES.indexOf(device),next=event.key==='Home'?0:event.key==='End'?2:(current+(event.key==='ArrowRight'?1:-1)+DEVICES.length)%DEVICES.length;onDevice(DEVICES[next]);tabs.querySelector(`[data-override-device="${DEVICES[next]}"]`)?.focus()});
      tabs.appendChild(button);
    });

    function renderFields(){
      fields.replaceChildren();
      const values=cleanDevice(block.responsive[device]);
      FIELDS.forEach(([key,label,min,max,step,unit])=>{
        const wrapper=document.createElement('label'),caption=document.createElement('span'),unitBox=document.createElement('span'),input=document.createElement('input');
        wrapper.className='responsive-field';caption.textContent=label;unitBox.className='responsive-unit';
        input.type='number';input.min=String(min);input.max=String(max);input.step=String(step);input.placeholder='INHERIT';input.value=values[key]??'';input.dataset.deviceStyle=key;
        let snapshot=false;
        input.addEventListener('focus',()=>{if(!snapshot){remember();snapshot=true}});
        input.addEventListener('blur',()=>{snapshot=false;input.value=block.responsive[device]?.[key]??''});
        input.addEventListener('input',()=>{
          block.responsive[device]=cleanDevice(block.responsive[device]);
          if(input.value==='')delete block.responsive[device][key];
          else{
            const value=Math.max(Number(min),Math.min(Number(max),Number(input.value)));
            if(Number.isFinite(value))block.responsive[device][key]=step===1?Math.round(value):value;
          }
          if(!Object.keys(block.responsive[device]).length)delete block.responsive[device];
          changed();
        });
        unitBox.appendChild(input);
        if(unit){const suffix=document.createElement('small');suffix.textContent=unit;unitBox.appendChild(suffix)}
        wrapper.append(caption,unitBox);fields.appendChild(wrapper);
      });
      note.textContent=`${device.toUpperCase()} overrides · blank values inherit from ${device==='desktop'?'the widget preset':device==='tablet'?'desktop':'tablet, then desktop'}.`;
    }

    function selectDevice(next){
      device=next;
      tabs.querySelectorAll('[data-override-device]').forEach(button=>{const selected=button.dataset.overrideDevice===device;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1});
      renderFields();
    }

    panel.querySelector('[data-copy-device]').addEventListener('click',()=>{
      if(device==='desktop'){toast?.('Desktop is already the source preset. Choose tablet or mobile to copy it.');return}
      remember();
      block.responsive[device]={...cleanDevice(block.responsive.desktop)};
      changed();renderFields();toast?.(`Desktop overrides copied to ${device}.`);
    });
    panel.querySelector('[data-reset-device]').addEventListener('click',()=>{
      if(!block.responsive[device]||!Object.keys(cleanDevice(block.responsive[device])).length)return;
      remember();delete block.responsive[device];changed();renderFields();toast?.(`${device[0].toUpperCase()+device.slice(1)} overrides reset.`);
    });
    panel.selectDevice=selectDevice;selectDevice(initialDevice);
    return panel;
  }

  window.PageStudioResponsive={mount,cleanDevice,devices:[...DEVICES],presets:PRESETS};
})();
