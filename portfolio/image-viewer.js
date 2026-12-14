(()=>{
  const imageSelector=[
    '.project-image',
    '.modal-hero',
    '.gallery-slide img',
    '.project-detail-hero',
    '.project-detail-gallery img',
    '.case-blocks img',
    '.blog-media img',
    '.article-cover',
    '.article-inline-image img'
  ].join(',');
  let overlay=null, image=null, titleEl=null, countEl=null, current=0, items=[];
  const project=document.querySelector('#projectDetail');
  let opener,zoomButton,stage,drag,dragged=false;
  function fitCanvas(){
    if(!stage||!stage.classList.contains('is-zoomed')||!image.naturalWidth)return;
    const scale=2*Math.min(stage.offsetWidth/image.naturalWidth,stage.offsetHeight/image.naturalHeight);
    stage.firstChild.style.width=Math.round(scale*image.naturalWidth)+'px';
    stage.firstChild.style.height=Math.round(scale*image.naturalHeight)+'px';
    stage.scrollLeft=(stage.scrollWidth-stage.clientWidth)/2;
    stage.scrollTop=(stage.scrollHeight-stage.clientHeight)/2;
  }
  function zoom(enabled){
    image.classList.toggle('magnified',enabled);
    if(!stage)return;
    stage.classList.toggle('is-zoomed',enabled);
    zoomButton.textContent=enabled?'Fit':'Zoom 2×';
    if(enabled)fitCanvas();
    else stage.firstChild.removeAttribute('style');
  }
  function projectControls(){
    overlay.classList.add('project-viewer');
    countEl.setAttribute('aria-live','polite');
    zoomButton=document.createElement('button');
    zoomButton.type='button';
    zoomButton.className='viewer-zoom';
    countEl.after(zoomButton);
    stage=document.createElement('div');
    stage.className='viewer-stage';
    image.before(stage);
    const canvas=document.createElement('div');
    canvas.className='viewer-canvas';
    stage.append(canvas);
    canvas.append(image);
    image.addEventListener('load',fitCanvas);
    new ResizeObserver(fitCanvas).observe(stage);
    zoomButton.onclick=()=>zoom(!image.classList.contains('magnified'));
    stage.addEventListener('pointerdown',e=>{
      dragged=false;
      if(e.pointerType!=='mouse'||e.button!==0||!stage.classList.contains('is-zoomed'))return;
      drag={x:e.clientX,y:e.clientY,left:stage.scrollLeft,top:stage.scrollTop};
    });
    stage.addEventListener('pointermove',e=>{
      if(!drag||!(e.buttons&1))return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!dragged&&Math.hypot(dx,dy)<4)return;
      dragged=true;
      stage.setPointerCapture(e.pointerId);
      stage.scrollTo(drag.left-dx,drag.top-dy);
    });
    image.draggable=false;
    window.addEventListener('pointerup',()=>{drag=null});
    window.addEventListener('pointercancel',()=>{drag=null});
  }
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function ensure(){
    if(overlay)return;
    overlay=document.createElement('div');
    overlay.className='image-viewer';
    overlay.setAttribute('aria-hidden','true');
    overlay.innerHTML=`<div class="image-viewer-backdrop" data-viewer-close></div><div class="image-viewer-panel" role="dialog" aria-modal="true" aria-label="Image viewer"><div class="image-viewer-top"><span class="image-viewer-title"></span><span class="image-viewer-count"></span><button type="button" class="image-viewer-close" aria-label="Close image viewer">×</button></div><button type="button" class="image-viewer-nav image-viewer-prev" aria-label="Previous image">←</button><figure class="image-viewer-figure"><img class="image-viewer-image" alt=""><figcaption></figcaption></figure><button type="button" class="image-viewer-nav image-viewer-next" aria-label="Next image">→</button></div>`;
    document.body.appendChild(overlay);
    image=overlay.querySelector('.image-viewer-image');
    titleEl=overlay.querySelector('.image-viewer-title');
    countEl=overlay.querySelector('.image-viewer-count');
    if(project)projectControls();
    overlay.querySelector('.image-viewer-close').addEventListener('click',close);
    overlay.querySelector('[data-viewer-close]').addEventListener('click',close);
    overlay.querySelector('.image-viewer-prev').addEventListener('click',()=>move(-1));
    overlay.querySelector('.image-viewer-next').addEventListener('click',()=>move(1));
    image.addEventListener('click',e=>{
      e.stopPropagation();
      if(!dragged)zoom(!image.classList.contains('magnified'));
    });
  }
  function sourceItems(img){
    const group=img.closest('.gallery-slider,.project-detail,.article-body');
    const imgs=group?[...group.querySelectorAll(project?imageSelector:'img')].filter(x=>x.src&&!x.closest('.next-project')):[img];
    return imgs.map(x=>({cover:x.classList.contains('project-detail-hero'),src:x.currentSrc||x.src,alt:x.alt||'',title:x.closest('figure')?.querySelector('figcaption')?.textContent||x.alt||''}));
  }
  function render(){
    zoom(false);
    const item=items[current]; if(!item)return;
    image.src=item.src; image.alt=item.alt;
    const caption=overlay.querySelector('figcaption');
    caption.textContent=item.title||'';
    caption.hidden=!item.title||Boolean(project&&(item.title===item.alt||item.cover));
    titleEl.textContent=item.alt||'IMAGE';
    countEl.textContent=items.length>1?`${String(current+1).padStart(2,'0')} / ${String(items.length).padStart(2,'0')}`:'';
    overlay.querySelector('.image-viewer-prev').hidden=items.length<2;
    overlay.querySelector('.image-viewer-next').hidden=items.length<2;
  }
  function open(img){
    if(!img?.src)return;
    ensure();
    opener=img;
    items=sourceItems(img);
    const src=img.currentSrc||img.src;
    current=Math.max(0,items.findIndex(x=>x.src===src));
    render();
    overlay.classList.add('open'); overlay.setAttribute('aria-hidden','false'); document.body.classList.add('image-viewer-open');
    if(project)overlay.querySelector('.image-viewer-close').focus({preventScroll:true});
  }
  function close(){
    if(!overlay)return;
    overlay.classList.remove('open'); overlay.setAttribute('aria-hidden','true'); document.body.classList.remove('image-viewer-open');
    if(project)opener?.focus({preventScroll:true});
  }
  function move(dir){if(items.length<2)return;current=(current+dir+items.length)%items.length;render()}
  document.addEventListener('click',e=>{
    // Homepage project cards and featured slides navigate to case studies.
    // Image zoom remains available inside the destination project's gallery.
    if(e.target.closest?.('.project-card,.featured-slide'))return;
    if(e.target.closest?.('.blog-card a'))return;
    const img=e.target.closest?.(imageSelector);
    if(!img)return;
    e.preventDefault(); e.stopPropagation();
    open(img);
  },true);
  if(project){
    const prepare=()=>project.querySelectorAll(imageSelector).forEach(img=>{
      if(img.closest('button,a')||img.hasAttribute('tabindex'))return;
      img.tabIndex=0;
      img.setAttribute('role','button');
      img.setAttribute('aria-label','Enlarge '+(img.alt||'project image'));
    });
    prepare();
    new MutationObserver(prepare).observe(project,{childList:true,subtree:true});
  }
  document.addEventListener('keydown',e=>{
    if(project?.contains(e.target)&&e.target.matches(imageSelector)&&['Enter',' '].includes(e.key)){
      e.preventDefault();open(e.target);return;
    }
    if(!overlay?.classList.contains('open'))return;
    if(project&&e.key==='Tab'){
      const controls=[...overlay.querySelectorAll('button:not([hidden])')];
      const index=controls.indexOf(document.activeElement);
      e.preventDefault();
      controls[(index+(e.shiftKey?-1:1)+controls.length)%controls.length].focus();
      return;
    }
    if(stage?.classList.contains('is-zoomed')&&e.key.startsWith('Arrow')){
      e.preventDefault();
      const delta={ArrowLeft:[-80,0],ArrowRight:[80,0],ArrowUp:[0,-80],ArrowDown:[0,80]};
      stage.scrollBy(...delta[e.key]);
      return;
    }
    if(e.key==='Escape'){e.preventDefault();close()}
    else if(e.key==='ArrowLeft'){e.preventDefault();move(-1)}
    else if(e.key==='ArrowRight'){e.preventDefault();move(1)}
  });
  let sx=0;
  document.addEventListener('pointerdown',e=>{if(overlay?.classList.contains('open'))sx=e.clientX},{passive:true});
  document.addEventListener('pointerup',e=>{if(!overlay?.classList.contains('open')||stage?.classList.contains('is-zoomed'))return;const dx=e.clientX-sx;if(Math.abs(dx)>50)move(dx<0?1:-1)},{passive:true});
})();
