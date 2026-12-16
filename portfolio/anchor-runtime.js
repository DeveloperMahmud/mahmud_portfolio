(() => {
  'use strict';
  if (window.__portfolioAnchorRuntime) return;
  let cancel = () => {};

  function destination(node) {
    const header = document.querySelector('.header');
    const banner = document.querySelector('.demo-preview-banner');
    const bottom = Math.max(0, header?.getBoundingClientRect().bottom || 0,
      banner?.getBoundingClientRect().bottom || 0);
    // The reveal animation transforms the heading. Measure its stable section instead.
    const inset = ['skills', 'tools', 'about'].includes(node.id)
      ? (parseFloat(getComputedStyle(node).paddingTop) || 0) - 20 : 0;
    return Math.max(0, node.getBoundingClientRect().top + scrollY + inset - bottom);
  }

  function navigate() {
    cancel();
    const hash = location.hash;
    document.body.dataset.navSection = hash.slice(1);
    if (!hash) return;
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
    const controller = new AbortController();
    const options = {signal: controller.signal, passive: true};
    let frame, quiet, expiry;
    function align(behavior) {
      if (controller.signal.aborted || hash !== location.hash) return;
      const node = document.getElementById(id);
      if (!node || node.hidden || !node.getClientRects().length) return;
      const top = destination(node);
      if (Math.abs(scrollY - top) > 2) window.scrollTo({top, behavior});
    }

    // pushState does not fire hashchange. Recheck after scrolling settles and
    // when late CMS sections or lazy media change the landing position.
    function settle() {
      clearTimeout(quiet);
      quiet = setTimeout(() => align('instant'), 150);
    }
    const observer = new ResizeObserver(settle);
    observer.observe(document.body);
    const header = document.querySelector('.header');
    if (header) observer.observe(header);
    cancel = () => {
      controller.abort();
      observer.disconnect();
      clearTimeout(quiet);
      clearTimeout(expiry);
      cancelAnimationFrame(frame);
    };
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
      addEventListener(type, cancel, options);
    }
    addEventListener('scroll', settle, options);
    addEventListener('scrollend', settle, options);
    addEventListener('load', settle, options);
    for (const type of ['homepage:base-ready','homepage-studio:applied','portfolio:content-ready']) {
      document.addEventListener(type, settle, options);
    }
    frame = requestAnimationFrame(() => {
      const instant = matchMedia('(prefers-reduced-motion: reduce), (max-width: 800px)').matches;
      align(instant ? 'instant' : 'smooth');
      settle();
    });
    expiry = setTimeout(cancel, 6000);
  }
  window.__portfolioAnchorRuntime = {navigate};
  addEventListener('hashchange', navigate);
  if (location.hash) navigate();
})();
