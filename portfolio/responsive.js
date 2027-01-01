(()=>{[['/theme-runtime.js?v=20261027-studio-v3','themeRuntime'],['/anchor-runtime.js?v=20261215-sections','anchorRuntime']].forEach(([src,key])=>{if(document.querySelector(`script[data-${key.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())}]`))return;const script=document.createElement('script');script.src=src;script.defer=true;script.dataset[key]='true';document.head.appendChild(script)})})();
(() => {
  const isBuilder = location.pathname.endsWith('/admin.html') || location.pathname.includes('page-studio');
  if (!isBuilder) {
    document.body.classList.add('nav-always-visible');
    if (!document.querySelector('link[data-public-capsule-nav]')) {
      const navStyle = document.createElement('link');
      navStyle.rel = 'stylesheet';
      navStyle.href = '/public-capsule-nav.css?v=20261229-layout';
      navStyle.dataset.publicCapsuleNav = 'true';
      document.head.appendChild(navStyle);
    }
    const publicHeader = document.querySelector('.header');
    const publicNav = publicHeader?.querySelector('.desktop-nav');
    if (publicHeader && !publicHeader.querySelector('.menu-toggle')) publicHeader.insertAdjacentHTML('beforeend','<button class="menu-toggle" type="button" aria-expanded="false" aria-label="Open menu"><span></span><span></span><span></span></button>');
    const publicToggle = publicHeader?.querySelector('.menu-toggle');
    if (publicToggle && publicToggle.querySelectorAll('span').length !== 3) publicToggle.innerHTML='<span></span><span></span><span></span>';
    if (publicHeader && !document.querySelector('.mobile-menu')) {
      const mobileMenu = document.createElement('div');
      mobileMenu.className = 'mobile-menu';
      mobileMenu.setAttribute('aria-hidden','true');
      mobileMenu.innerHTML = `<div class="mobile-menu-inner"><div class="mobile-menu-label"><span>NAVIGATION / MENU</span><span>MH / PORTFOLIO</span></div><nav>${publicNav?.innerHTML||''}</nav><div class="mobile-menu-footer"><span>MAHMUDUL HASSAN</span><a href="#contact">START A CONVERSATION ↗</a></div></div>`;
      document.body.appendChild(mobileMenu);
    }
    const runtime = document.createElement('script');
    runtime.src = '/production-navigation.js?v=20261217-sets-brief';
    runtime.defer = true;
    runtime.onerror = () => document.body.removeAttribute('data-nav-pending');
    document.head.appendChild(runtime);
  }
  if (!document.querySelector('script[data-brand-assets-runtime]')) {
    const brandAssets = document.createElement('script');
    brandAssets.src = '/brand-assets.js?v=20261217-mark';
    brandAssets.defer = true;
    brandAssets.dataset.brandAssetsRuntime = 'true';
    document.head.appendChild(brandAssets);
  }

  const main = document.querySelector('main') || document.querySelector('#cms');
  if (main && !main.id) main.id = 'main-content';
  if (main && !document.querySelector('.skip-link')) {
    const skip = document.createElement('a');
    skip.className = 'skip-link';
    skip.href = `#${main.id}`;
    skip.textContent = 'Skip to main content';
    // The site's anchor handler scrolls manually, so also move the keyboard cursor.
    skip.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!main.hasAttribute('tabindex')) main.tabIndex = -1;
      main.focus({preventScroll:true});
    });
    document.body.prepend(skip);
  }

  const button = document.querySelector('.menu-toggle');
  const menu = document.querySelector('.mobile-menu');
  const header = document.querySelector('.header');
  let returnFocus = null;

  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const focusables = () => menu
    ? [...menu.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(el=>el.getClientRects().length)
    : [];

  function setMenu(open, options = {}) {
    if (!menu || !button) return;
    const restoreFocus = options.restoreFocus !== false;
    if (open) {
      returnFocus = document.activeElement;
      menu.classList.add('open');
      menu.setAttribute('aria-hidden', 'false');
      button.setAttribute('aria-expanded', 'true');
      button.setAttribute('aria-label', 'Close menu');
      document.body.classList.add('menu-open');
      main?.setAttribute('inert', '');
      requestAnimationFrame(() => focusables()[0]?.focus({ preventScroll: true }));
      return;
    }

    menu.classList.remove('open');
    menu.setAttribute('aria-hidden', 'true');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', 'Open menu');
    document.body.classList.remove('menu-open');
    main?.removeAttribute('inert');
    if (restoreFocus && returnFocus && returnFocus !== document.body) {
      returnFocus.focus?.({ preventScroll: true });
    }
    returnFocus = null;
  }

  function samePageTarget(link) {
    if (!link?.hash || link.hash === '#') return null;
    let url;
    try { url = new URL(link.href, location.href); } catch { return null; }
    const currentPath = location.pathname.replace(/\/$/, '') || '/';
    const linkPath = url.pathname.replace(/\/$/, '') || '/';
    if (url.origin !== location.origin || linkPath !== currentPath || url.search !== location.search) return null;
    let id;
    try { id = decodeURIComponent(url.hash.slice(1)); } catch { return null; }
    return document.getElementById(id) || (id === 'top' ? document.body : null);
  }

  function scrollToTarget(target, hash, updateHistory = true) {
    if (!target) return;
    if (updateHistory && hash && location.hash !== hash) history.pushState(null, '', hash);
    if (window.__portfolioAnchorRuntime?.navigate && target !== document.body) {
      window.__portfolioAnchorRuntime.navigate();
      return;
    }
    const headerHeight = header?.getBoundingClientRect().height || 0;
    const demoOffset = document.body.classList.contains('demo-preview-active')
      ? (document.querySelector('.demo-preview-banner')?.getBoundingClientRect().height || 0)
      : 0;
    const top = target === document.body
      ? 0
      : Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerHeight - demoOffset - 12);
    const behavior = reduceMotion() || matchMedia('(max-width: 800px)').matches ? 'auto' : 'smooth';
    window.scrollTo({ top, behavior });
  }

  button?.addEventListener('click', () => setMenu(!menu?.classList.contains('open')));

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link) return;
    const target = samePageTarget(link);
    if (!target) {
      if (menu?.classList.contains('open') && menu.contains(link)) setMenu(false, { restoreFocus: false });
      return;
    }
    event.preventDefault();
    const hash = new URL(link.href, location.href).hash;
    if (menu?.classList.contains('open')) setMenu(false, { restoreFocus: false });
    requestAnimationFrame(() => scrollToTarget(target, hash));
  });

  document.addEventListener('keydown', event => {
    if (!menu?.classList.contains('open')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setMenu(false);
      return;
    }
    if (event.key !== 'Tab') return;
    const list = focusables();
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  });

  addEventListener('resize', () => {
    if (innerWidth > 800 && !button?.offsetWidth && menu?.classList.contains('open')) setMenu(false, { restoreFocus: false });
  }, { passive: true });

  addEventListener('load', () => {
    if (!location.hash || window.__portfolioAnchorRuntime?.navigate) return;
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) requestAnimationFrame(() => scrollToTarget(target, location.hash, false));
  }, { once: true });
})();

window.addEventListener('error', event => {
  if (location.pathname.endsWith('/admin.html')) return;
  fetch('/api/public/errors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: event.message || 'Public JavaScript error', source: 'PUBLIC_JS', path: location.pathname }),
    keepalive: true
  }).catch(() => {});
});

window.addEventListener('unhandledrejection', event => {
  if (location.pathname.endsWith('/admin.html')) return;
  fetch('/api/public/errors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: String(event.reason?.message || event.reason || 'Unhandled rejection'), source: 'PUBLIC_JS', path: location.pathname }),
    keepalive: true
  }).catch(() => {});
});

if (!document.body.classList.contains('admin-page') && !document.querySelector('script[data-motion-runtime]')) {
  const motion = document.createElement('script');
  motion.src = '/motion-icons.js';
  motion.defer = true;
  motion.dataset.motionRuntime = 'true';
  document.head.appendChild(motion);
}
