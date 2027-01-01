(() => {
  // Only public, unsigned raster assets from the configured Vercel store.
  const allowed = /^https:\/\/mlu9eh7wzxfdj4wf\.public\.blob\.vercel-storage\.com\/portfolio\/[\w./%-]+\.(?:png|jpe?g|webp)$/i;
  const localCover=/^\/assets\/case-studies\/behance\/[a-z0-9-]+\/cover\.webp$/;
  window.mhCardSource=source=>document.documentElement.hasAttribute('data-original-images')||typeof source!=='string'||!localCover.test(source)?source:source.replace('/cover.webp','/card.webp');
  window.mhVariants = (source, mode = 'card') => {
    if(document.documentElement.hasAttribute('data-original-images'))return '';
    if(mode!=='wide'&&window.mhCardSource(source)!==source)return 'data-mh-optimized srcset="'+window.mhCardSource(source)+' 1x"';
    if (typeof source !== 'string' || !allowed.test(source) || /(?:^|\/)\.{1,2}\//.test(source) ||
        !location.hostname.endsWith('.vercel.app')) return '';
    const sizes = mode==='thumb'?'240px':mode==='wide'?'100vw':'(max-width: 680px) 100vw, (max-width: 1024px) 50vw, 34vw';
    const widths = mode==='thumb'?[320,640]:[320,640,1080,1600];
    const variants = widths.map(width=>'/_vercel/image?url='+encodeURIComponent(source)+'&amp;w='+width+'&amp;q=80 '+width+'w');
    return 'data-mh-optimized sizes="'+sizes+'" srcset="'+variants.join(', ')+'"';
  };
  document.addEventListener('error', event=>{
    const img=event.target;
    if(!img.matches?.('img[data-mh-optimized][srcset]'))return;
    event.stopImmediatePropagation();
    img.removeAttribute('data-mh-optimized');
    img.removeAttribute('sizes');
    img.removeAttribute('srcset');
  },true);
})();
