(() => {
  const icons={STAR:'✦',ARROW:'↗',LAYERS:'❖'};
  function safeImage(value){
    if(typeof value!=='string'||!value||/[\\\s]/.test(value))return '';
    try {
      const url=new URL(value,location.origin);
      if(url.username||url.password)return '';
      if(/^\/(?!\/)/.test(value)&&url.origin===location.origin)return value;
      return /^https:\/\//i.test(value)&&url.protocol==='https:'?url.href:'';
    }catch{return ''}
  }
  const fields={x:['Horizontal',-16,16,0],y:['Vertical',-18,18,0],scale:['Size',75,110,100],rotation:['Rotation',-15,15,-8]};
  function defaults(i){return {x:0,y:0,rotation:i?7:-8,scale:100,image:'',icon:'NONE'}}
  function apply(card,img,src,config,i){
    const options={...defaults(i),...config};
    for(const [key,[,min,max]] of Object.entries(fields)){
      const n=Number.isFinite(options[key])?options[key]:defaults(i)[key];
      const value=Math.min(max,Math.max(min,n));
      card.style.setProperty('--print-'+key,key==='rotation'?value+'deg':key==='scale'?String(value/100):value+'px');
    }
    const icon=Object.hasOwn(icons,options.icon)?icons[options.icon]:'';
    if(icon){
      const badge=document.createElement('b');
      badge.className='print-symbol';
      badge.setAttribute('aria-hidden','true');
      badge.textContent=icon;
      card.append(badge);
    }
    let custom=safeImage(options.image);
    img.onerror=()=>{
      if(custom){custom='';img.src=src;return}
      const parent=card.parentElement;
      card.remove();
      if(parent?.classList.contains('hero-prints')&&!parent.children.length)parent.remove();
    };
    img.src=custom||src;
  }
  window.heroCardStyle={apply,defaults,fields,safeImage};
})();
