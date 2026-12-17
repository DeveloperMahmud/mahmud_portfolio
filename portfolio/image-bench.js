(() => {
  const root=document.querySelector('#typePair');
  if(!root)return;
  const get=id=>root.querySelector('#'+id);
  const fonts={
    'Space Grotesk':['"Space Grotesk", Arial, sans-serif',[500,600,700]],
    'DM Sans':['"DM Sans", Arial, sans-serif',[400,500,600,700]],
    System:['system-ui, sans-serif',[400,500,600,700]],
    Georgia:['Georgia, serif',[400,700]],
    Monospace:['ui-monospace, monospace',[400,700]],
    Arial:['Arial, sans-serif',[400,700]],
    'Times New Roman':['"Times New Roman", serif',[400,700]],
    Verdana:['Verdana, sans-serif',[400,700]]
  };
  const presets={
    Studio:[['Space Grotesk',52,700,1.05,-.04],['DM Sans',18,400,1.6,0]],
    Editorial:[['Georgia',60,400,1.1,-.035],['DM Sans',19,400,1.65,0]],
    Technical:[['Monospace',40,700,1.2,-.03],['System',16,400,1.55,.01]],
    Reading:[['DM Sans',44,700,1.15,-.025],['Georgia',20,400,1.75,0]]
  };
  const storageKey='creativeLab.type.v1',status=get('pairStatus'),code=get('pairCode');
  const canvas=root.querySelector('.pair-canvas');
  const groups=['Heading','Body'].map((kind,i)=>{
    const face=get('pair'+kind),weight=get(kind+'Weight'),size=get(i?'bodySize':'pairSize');
    const line=get(kind+'Line'),track=get(kind+'Track');
    Object.keys(fonts).forEach(name=>face.add(new Option(name,name)));
    function weights(value){
      const options=fonts[face.value][1];
      weight.replaceChildren(...options.map(n=>new Option(n,n)));
      weight.value=options.reduce((a,b)=>Math.abs(value-b)<Math.abs(value-a)?b:a);
    }
    face.onchange=()=>{weights(+weight.value);render()};
    return {
      read:()=>[face.value,+size.value,+weight.value,+line.value,+track.value],
      apply:([name,px,w,lh,em])=>{
        face.value=name;weights(w);size.value=px;line.value=lh;track.value=em;
      },
      rules(){
        return 'font-family: '+fonts[face.value][0]+'; font-size: '+size.value+'px; font-weight: '+weight.value+
          '; line-height: '+line.value+'; letter-spacing: '+track.value+'em;';
      }
    };
  });
  const values=()=>groups.map(g=>g.read());
  function render(){
    code.hidden=true;
    const invalid=root.querySelector('input:invalid');
    status.textContent=invalid?'Enter a value between '+invalid.min+' and '+invalid.max+' in steps of '+invalid.step+'.':'';
    get('copyPair').disabled=get('downloadPair').disabled=get('savePair').disabled=!!invalid;
    if(invalid)return;
    groups.forEach((g,i)=>canvas.children[i].style.cssText=g.rules());
    root.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',
      JSON.stringify(values())===JSON.stringify(presets[b.dataset.preset])));
    const imports=[...new Set(values().map(r=>r[0]))].filter(name=>['Space Grotesk','DM Sans'].includes(name))
      .map(name=>'family='+name.replace(' ','+')+':wght@'+fonts[name][1].join(';')).sort();
    code.value=(imports.length?'@import url("https://fonts.googleapis.com/css2?'+imports.join('&')+'&display=swap");\n\n':'')+
      'h1 { '+groups[0].rules()+' }\np { '+groups[1].rules()+' }';
  }
  function apply(rows){groups.forEach((g,i)=>g.apply(rows[i]));render()}
  root.querySelector('.pair-settings').addEventListener('input',render);
  root.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>apply(presets[b.dataset.preset]));
  get('swapPair').onclick=()=>{
    const rows=values();
    [rows[0][0],rows[1][0]]=[rows[1][0],rows[0][0]];
    apply(rows);
  };
  for(const [id,cls] of [['pairLight','light'],['pairNarrow','narrow']]){
    get(id).onclick=()=>get(id).setAttribute('aria-pressed',canvas.classList.toggle(cls));
  }
  get('copyPair').onclick=async()=>{
    try{await navigator.clipboard.writeText(code.value);status.textContent='CSS copied.'}
    catch{code.hidden=false;code.select();status.textContent='Copy the selected CSS below.'}
  };
  get('downloadPair').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([code.value],{type:'text/css'}));
    a.download='type-pair.css';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  get('savePair').onclick=()=>{
    try{localStorage.setItem(storageKey,JSON.stringify(values()));get('loadPair').disabled=false;status.textContent='Style saved on this device.'}
    catch{status.textContent='Local storage unavailable. Save the CSS file instead.'}
  };
  get('loadPair').onclick=()=>{
    try{
      const rows=JSON.parse(localStorage.getItem(storageKey));
      if(!Array.isArray(rows)||rows.length!==2||!rows.every(r=>Array.isArray(r)&&r.length===5&&
        Object.hasOwn(fonts,r[0])&&r.slice(1).every(Number.isFinite)))throw Error();
      apply(rows);
    }catch{status.textContent='Saved style unavailable.'}
  };
  try{get('loadPair').disabled=!localStorage.getItem(storageKey)}catch{}
  apply(presets.Studio);

  // Keep the fixed chat launchers clear of the active work surface.
  const tools=document.querySelectorAll('.image-bench .bench-inner');
  const overlapping=new Set();
  let observer;
  function observeLauncherArea(){
    observer?.disconnect();
    overlapping.clear();
    observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting && entry.boundingClientRect.height)overlapping.add(entry.target);
      else overlapping.delete(entry.target);
    }
    document.body.classList.toggle('bench-at-edge',overlapping.size>0);
    },{rootMargin:'-'+Math.max(0,innerHeight-90)+'px 0px -12px 0px'});
    tools.forEach(tool=>observer.observe(tool));
  }
  observeLauncherArea();
  window.addEventListener('resize',observeLauncherArea);
})();
