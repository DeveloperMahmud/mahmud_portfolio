(() => {
  const root=document.querySelector('.image-bench:not(#typePair)');
  if(!root)return;
  const find=s=>root.querySelector(s);
  const file=find('input[type=file]'),layout=find('select'),quality=find('input[type=range]');
  const canvas=find('canvas'),ctx=canvas.getContext('2d'),link=find('a'),status=find('output');
  let bitmap,url,revision=0;
  function palette(){
    const sample=document.createElement('canvas');
    sample.width=sample.height=48;
    const brush=sample.getContext('2d');
    brush.drawImage(bitmap,0,0,48,48);
    const pixels=brush.getImageData(0,0,48,48).data,counts=new Map();
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i+3]<128)continue;
      const color='#'+Array.from(pixels.slice(i,i+3),v=>Math.round(v/17).toString(16).repeat(2)).join('');
      counts.set(color,(counts.get(color)||0)+1);
    }
    const target=find('.bench-palette');
    target.replaceChildren();
    for(const [color] of [...counts].sort((a,b)=>b[1]-a[1]).slice(0,5)){
      const button=document.createElement('button');
      button.textContent=color;
      button.style.borderLeft='28px solid '+color;
      button.onclick=async()=>{
        try{await navigator.clipboard.writeText(color);button.textContent='Copied';setTimeout(()=>button.textContent=color,1200)}
        catch{prompt('Copy colour',color)}
      };
      target.append(button);
    }
  }
  function render(){
    if(!bitmap)return;
    const token=++revision;
    link.removeAttribute('href');
    const factor=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
    const device=layout.value==='device';
    const [w,h]=device?[1080,1350]:layout.value==='original'?[bitmap.width,bitmap.height].map(v=>Math.max(1,Math.round(v*factor))):layout.value.split('x').map(Number);
    canvas.width=w;canvas.height=h;
    ctx.fillStyle=device?'#d4ef90':'#fff';
    ctx.fillRect(0,0,w,h);
    ctx.save();
    if(device){
      ctx.fillStyle='#121613';
      ctx.beginPath();ctx.roundRect(249,85,582,1180,84);ctx.fill();
      ctx.beginPath();ctx.roundRect(268,104,544,1142,68);ctx.clip();
      ctx.fillStyle='#fff';ctx.fillRect(268,104,544,1142);
    }
    const ratio=device?Math.max(544/bitmap.width,1142/bitmap.height):Math.min(w/bitmap.width,h/bitmap.height);
    const dw=ratio*bitmap.width,dh=ratio*bitmap.height;
    ctx.drawImage(bitmap,(w-dw)/2,(h-dh)/2,dw,dh);
    if(device){ctx.fillStyle='#111';ctx.beginPath();ctx.roundRect(468,124,144,38,19);ctx.fill()}
    ctx.restore();
    canvas.toBlob(blob=>{
      if(token!==revision)return;
      if(!blob){status.textContent='Export failed. Try a smaller image.';return}
      if(url)URL.revokeObjectURL(url);
      link.href=url=URL.createObjectURL(blob);
      find('.bench-preview').hidden=false;
      status.textContent=bitmap.width+' × '+bitmap.height+' → '+w+' × '+h+' · '+quality.value+'% quality · '+Math.ceil(blob.size/1024)+' KB';
    },'image/jpeg',Number(quality.value)/100);
  }
  file.onchange=async()=>{
    const token=++revision;
    bitmap?.close();bitmap=null;
    find('.bench-preview').hidden=true;
    const input=file.files[0];
    if(!input||input.size>12*1024*1024||!['image/png','image/jpeg','image/webp'].includes(input.type)){
      status.textContent='Choose a JPG, PNG or WebP under 12 MB.';return;
    }
    try{
      status.textContent='Preparing image…';
      const decoded=await createImageBitmap(input);
      if(token!==revision){decoded.close();return}
      if(decoded.width*decoded.height>32000000){decoded.close();throw Error()}
      bitmap=decoded;palette();render();
    }catch{if(token===revision)status.textContent='Cannot read image. Use a compatible image up to 32 megapixels.'}
  };
  layout.onchange=quality.oninput=render;
})();

(() => {
  const root=document.querySelector('#typePair');
  if(!root)return;
  const families={
    'Space Grotesk':'"Space Grotesk", Arial, sans-serif',
    'DM Sans':'"DM Sans", Arial, sans-serif',
    'System':'system-ui, sans-serif',
    'Georgia':'Georgia, serif',
    'Monospace':'ui-monospace, monospace'
  };
  const [head,body]=root.querySelectorAll('select'),size=root.querySelector('#pairSize');
  const [title,paragraph]=root.querySelectorAll('[role=textbox]');
  for(const select of [head,body]){
    for(const [name,stack] of Object.entries(families))select.add(new Option(name,stack));
  }
  body.selectedIndex=1;
  function update(){
    title.style.fontFamily=head.value;
    title.style.fontSize=size.value+'px';
    paragraph.style.fontFamily=body.value;
  }
  root.addEventListener('input',update);
  update();
  const copy=root.querySelector('button');
  copy.onclick=async()=>{
    const css='h1 { font-family: '+head.value+'; font-size: '+size.value+'px; line-height: 1.05; letter-spacing: -.04em; }\np { font-family: '+body.value+'; font-size: 18px; line-height: 1.6; }';
    try{await navigator.clipboard.writeText(css);copy.textContent='Copied ✓';setTimeout(()=>copy.textContent='Copy CSS',1600)}
    catch{prompt('Copy CSS',css)}
  };
})();
