(() => {
  'use strict';
  if (window.mhMediaFallback) return;
  window.mhMediaFallback=true;
  window.setHeroSource = (image,source) => {
    if (image.getAttribute('src')===source) return;
    image.removeAttribute('srcset');
    image.removeAttribute('sizes');
    image.src=source;
  };
  const placeholder='/assets/media-placeholder.svg';
  const special='.skill-icon-wrap,.brand-mark,.brand-logo,.sample-brand-mark,[data-brand-name],.social-inline-icon,[data-skip-placeholder]';
  function restore(image) {
    if (!(image instanceof HTMLImageElement) || image.closest(special)) return;
    if (image.matches('.hero-visual img[srcset]')) {
      image.removeAttribute('srcset');
      image.removeAttribute('sizes');
      return;
    }
    if (image.matches('img[data-social-fallback]') && !image.dataset.fallbackApplied) {
      image.dataset.fallbackApplied='true';
      image.src=image.dataset.socialFallback;
      return;
    }
    if (image.getAttribute('src')===placeholder) return;
    image.dataset.publicFallbackApplied='true';
    image.classList.add('public-image-fallback');
    image.closest('picture')?.querySelectorAll('source').forEach(source=>source.removeAttribute('srcset'));
    image.removeAttribute('srcset');
    image.src=placeholder;
    if (!image.alt) image.alt='Preview temporarily unavailable';
  }
  document.addEventListener('error',event=>restore(event.target),true);
  document.addEventListener('load',({target})=>{
    if(target instanceof HTMLImageElement && target.dataset.publicFallbackApplied && target.getAttribute('src')!==placeholder){
      target.removeAttribute('data-public-fallback-applied');
      target.classList.remove('public-image-fallback');
    }
  },true);
  // A deferred script may run after a failed request, including a cached 404.
  document.querySelectorAll('img[src]').forEach(image=>{
    if(image.complete && !image.naturalWidth)restore(image);
  });
})();
