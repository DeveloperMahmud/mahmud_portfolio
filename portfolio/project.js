import('/public-media.js');
(() => {
  const $ = selector => document.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const demoRequested = new URLSearchParams(location.search).get('demo') === '1';let demoPreview=false;
  const slug = new URLSearchParams(location.search).get('slug') || location.pathname.split('/').filter(Boolean).pop();
  const root = $('#projectDetail');
  document.body.classList.add('detail-page-cursor');
async function applyPageExperience(){if(demoRequested){try{demoPreview=(await fetch('/api/auth/me',{credentials:'include',cache:'no-store'})).ok}catch{}}if(demoPreview){const bar=document.createElement('div');bar.className='demo-preview-banner';bar.innerHTML='<strong>ADMIN DEMO PREVIEW</strong><span>Sample content is private to this preview URL.</span><nav><a href="/?demo=1">HOME</a><a href="/work.html?demo=1">WORK</a><a href="/">EXIT</a></nav>';document.body.prepend(bar);document.body.classList.add('demo-preview-active')}try{const r=await fetch('/api/public/settings',{cache:'no-store'}),d=r.ok?await r.json():{},s=d.settings||{},footer=s.footerConfig||{},about=s.aboutConfig||{};document.body.classList.toggle('nav-always-visible',footer.stickyNavigation!==false);if(about.cvUrl)document.querySelector('.desktop-nav:not([data-managed])')?.insertAdjacentHTML('beforeend',`<a data-public-cv class="nav-cv" href="/api/public/cv" aria-label="${esc(about.cvLabel||'DOWNLOAD CV')}" title="${esc(about.cvLabel||'DOWNLOAD CV')}">CV</a>`)}catch{}}

  const demoAssets = {
    'demo-premium-a-plus': ['Premium A+ — Outdoor Hydration', '/assets/demo-a-plus.svg', 'PREMIUM A+'],
    'demo-amazon-listing': ['Amazon Listing — Smart Kitchen Tool', '/assets/demo-listing.svg', 'LISTING IMAGES'],
    'demo-brand-identity': ['Brand Identity — Northline', '/assets/demo-brand.svg', 'BRAND IDENTITY'],
    'demo-amazon-storefront': ['Amazon Storefront — Home & Living', '/assets/demo-store.svg', 'STOREFRONT'],
    'demo-product-motion': ['Product Motion — Launch Film', '/assets/demo-motion.svg', 'VIDEO / MOTION'],
    'demo-landing-page': ['Landing Page — Product Launch', '/assets/demo-web.svg', 'LANDING PAGE'],
    'demo-electrical-sld': ['Electrical SLD — Commercial Building', '/assets/demo-sld.svg', 'ELECTRICAL SLD'],
    'demo-packaging-system': ['Packaging System — Everyday Goods', '/assets/demo-pack.svg', 'PACKAGING']
  };

  function demoProject(key) {
    const asset = demoAssets[key];
    return asset ? { slug: key, title: asset[0], coverImage: asset[1], type: asset[2], year: 'DEMO', category: 'Concept Work', description: 'A demonstration project available only when demo content is explicitly enabled.', gallery: [{ url: asset[1], alt: asset[0] }] } : null;
  }

  function setMeta(project) {
    const title = project.seoTitle || `${project.title} — Mahmudul Hassan`;
    const description = (project.seoDescription || project.description || 'Project case study by Mahmudul Hassan.').slice(0, 160);
    const image = project.ogImage || project.coverImage;
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
    if (image && !document.querySelector('meta[name="twitter:image"]')) document.querySelector('meta[property="og:image"]')?.setAttribute('content', new URL(projectAsset(image), location.href).href);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = project.canonicalUrl || `${location.origin}/work/${encodeURIComponent(project.slug)}`;
    if (project.noIndex) {
      const robots = document.createElement('meta');
      robots.name = 'robots';
      robots.content = 'noindex,nofollow';
      document.head.append(robots);
    }
  }

  function projectAsset(url) {
    return typeof url==='string' ? url.replace(/^(?:\.\/)?assets\//,'/assets/') : url;
  }

  function image(url, alt, className = '') {
    url=projectAsset(url);
    return `<img class="${className}" src="${esc(url||'/assets/media-placeholder.svg')}" ${window.mhVariants?.(url||'/assets/media-placeholder.svg','wide')||''} alt="${esc(alt || '')}" ${className==='project-detail-hero'?'loading="eager" fetchpriority="high"':'loading="lazy"'} decoding="async">`;
  }

  function classifyProjectMedia(scope) {
    scope.querySelectorAll('img').forEach(img => {
      const apply = () => {
        if (!img.naturalWidth || !img.naturalHeight) return;
        const ratio = img.naturalWidth / img.naturalHeight;
        const shape = ratio >= 1.25 ? 'landscape' : ratio >= .82 ? 'square' : ratio >= .56 ? 'portrait' : 'long';
        img.classList.add(`media-${shape}`);
        const frame = img.closest('.project-detail-hero-frame');
        if (frame) frame.classList.add(`is-${shape}`);
        const gallery = img.closest('.case-gallery, .project-detail-gallery');
        if (gallery && shape === 'long') gallery.classList.add('has-long-media');
        const standalone = img.closest('.case-image');
        if (standalone) standalone.classList.add(`is-${shape}`);
        if (standalone && shape === 'long') standalone.classList.add('has-long-media');
      };
      if (img.complete) apply();
      else img.addEventListener('load', apply, { once: true });
    });
  }

  function normalizeCaseStudyStyle(value) {
    const style = value && typeof value === 'object' ? value : {};
    const option = (candidate, allowed, fallback) => allowed.includes(candidate) ? candidate : fallback;
    const pixels = (candidate, fallback, min, max) => Math.min(max, Math.max(min, Number.isFinite(Number(candidate)) ? Math.round(Number(candidate)) : fallback));
    const focal = typeof style.heroFocalPoint === 'string' && (/^\s*(?:100|\d{1,2})(?:\.\d+)?%\s+(?:100|\d{1,2})(?:\.\d+)?%\s*$/.test(style.heroFocalPoint) || style.heroFocalPoint === 'AUTO') ? style.heroFocalPoint.trim() : 'AUTO';
    return {
      heroAspect: option(style.heroAspect, ['AUTO', 'WIDE', 'LANDSCAPE', 'SQUARE', 'PORTRAIT'], 'AUTO'),
      heroFit: option(style.heroFit, ['AUTO', 'COVER', 'CONTAIN'], 'AUTO'),
      heroFocalPoint: focal,
      galleryColumns: option(style.galleryColumns, ['AUTO', 'ONE', 'TWO', 'THREE'], 'AUTO'),
      galleryPreset: option(style.galleryPreset, ['AUTO', 'BEHANCE_STORY', 'DRIBBBLE_SHOTS', 'PINTEREST_MASONRY', 'EDITORIAL_BENTO'], 'AUTO'),
      imageShape: option(style.imageShape, ['AUTO', 'ORIGINAL', 'SQUARE', 'LANDSCAPE', 'WIDE', 'PORTRAIT', 'TALL'], 'AUTO'),
      masonryColumns: pixels(style.masonryColumns, 3, 2, 4),
      galleryMaxWidth: pixels(style.galleryMaxWidth, 900, 480, 1120),
      longBoardMaxWidth: pixels(style.longBoardMaxWidth, 780, 480, 1120),
      galleryGap: pixels(style.galleryGap, 16, 0, 48)
    };
  }

  function galleryPresentation(data = {}, projectStyle = normalizeCaseStudyStyle(project?.caseStudyStyle)) {
    const presets = ['AUTO', 'BEHANCE_STORY', 'DRIBBBLE_SHOTS', 'PINTEREST_MASONRY', 'EDITORIAL_BENTO'];
    const shapes = ['AUTO', 'ORIGINAL', 'SQUARE', 'LANDSCAPE', 'WIDE', 'PORTRAIT', 'TALL'];
    const requestedColumns = data.masonryColumns === undefined ? Number.NaN : Number(data.masonryColumns);
    return {
      preset: presets.includes(data.layoutPreset) ? data.layoutPreset : projectStyle.galleryPreset,
      shape: shapes.includes(data.imageShape) ? data.imageShape : projectStyle.imageShape,
      masonryColumns: Number.isFinite(requestedColumns) ? Math.min(4, Math.max(2, Math.round(requestedColumns))) : projectStyle.masonryColumns
    };
  }

  function normalizeImagePresentation(value = {}) {
    const source = value && typeof value === 'object' ? value : {};
    const mobile = source.mobile && typeof source.mobile === 'object' ? source.mobile : {};
    const option = (candidate, allowed, fallback) => allowed.includes(candidate) ? candidate : fallback;
    const maxWidth = Math.min(1600, Math.max(320, Number.isFinite(Number(source.maxWidth)) ? Math.round(Number(source.maxWidth)) : 900));
    const focal = candidate => typeof candidate === 'string' && (/^\s*(?:100|\d{1,2})(?:\.\d+)?%\s+(?:100|\d{1,2})(?:\.\d+)?%\s*$/.test(candidate) || ['AUTO','INHERIT'].includes(candidate)) ? candidate.trim() : 'AUTO';
    return {
      width: option(source.width, ['AUTO','NARROW','CONTAINER','WIDE','FULL','CUSTOM'], 'AUTO'),
      maxWidth,
      fit: option(source.fit, ['AUTO','ORIGINAL','CONTAIN','COVER'], 'AUTO'),
      aspect: option(source.aspect, ['AUTO','ORIGINAL','SQUARE','LANDSCAPE','WIDE','PORTRAIT','TALL'], 'AUTO'),
      align: option(source.align, ['AUTO','LEFT','CENTER','RIGHT'], 'AUTO'),
      focalPoint: focal(source.focalPoint),
      frame: option(source.frame, ['AUTO','NONE','BORDER','SHADOW','ROUNDED','CARD'], 'AUTO'),
      caption: option(source.caption, ['AUTO','SHOW','HIDE'], 'AUTO'),
      span: option(source.span, ['AUTO','HALF','WIDE','FULL'], 'AUTO'),
      mobileWidth: option(mobile.width, ['INHERIT','CONTAINER','FULL'], 'INHERIT'),
      mobileFit: option(mobile.fit, ['INHERIT','ORIGINAL','CONTAIN','COVER'], 'INHERIT'),
      mobileAspect: option(mobile.aspect, ['INHERIT','ORIGINAL','SQUARE','LANDSCAPE','WIDE','PORTRAIT','TALL'], 'INHERIT'),
      mobileFocalPoint: ['AUTO','INHERIT'].includes(focal(mobile.focalPoint || 'INHERIT')) ? 'INHERIT' : focal(mobile.focalPoint)
    };
  }

  function imagePresentationAttributes(presentation) {
    const focal = presentation.focalPoint === 'AUTO' ? '50% 50%' : presentation.focalPoint;
    const mobileFocal = presentation.mobileFocalPoint === 'INHERIT' ? focal : presentation.mobileFocalPoint;
    return `data-media-width="${presentation.width}" data-media-fit="${presentation.fit}" data-media-aspect="${presentation.aspect}" data-media-align="${presentation.align}" data-media-frame="${presentation.frame}" data-media-caption="${presentation.caption}" data-media-span="${presentation.span}" data-mobile-width="${presentation.mobileWidth}" data-mobile-fit="${presentation.mobileFit}" data-mobile-aspect="${presentation.mobileAspect}" style="--case-image-max:${presentation.maxWidth}px;--case-image-focal:${esc(focal)};--case-mobile-focal:${esc(mobileFocal)}"`;
  }

  function standaloneImageBlock(data, title, fullBleed = false) {
    const presentation = normalizeImagePresentation(data.presentation);
    const caption = presentation.caption === 'HIDE' ? '' : data.caption;
    return `<figure class="case-block case-image${fullBleed ? ' full-bleed' : ''}" ${imagePresentationAttributes(presentation)}>${image(data.url, data.alt || title)}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
  }

  function galleryImage(item, fallbackAlt, defaultShape = 'AUTO') {
    const media = typeof item === 'string' ? { url: item } : item || {};
    const allowed = ['AUTO', 'ORIGINAL', 'SQUARE', 'LANDSCAPE', 'WIDE', 'PORTRAIT', 'TALL'];
    const requested = media.displayShape || media.shape;
    const shape = allowed.includes(requested) && requested !== 'AUTO' ? requested : defaultShape;
    const presentation = normalizeImagePresentation(media.presentation);
    const focal = presentation.focalPoint === 'AUTO' ? '50% 50%' : presentation.focalPoint;
    return media.url ? `<img data-display-shape="${allowed.includes(shape) ? shape : 'AUTO'}" data-media-fit="${presentation.fit}" data-media-frame="${presentation.frame}" data-media-span="${presentation.span}" data-mobile-fit="${presentation.mobileFit}" data-mobile-aspect="${presentation.mobileAspect}" style="--case-image-focal:${esc(focal)};--case-mobile-focal:${esc(presentation.mobileFocalPoint === 'INHERIT' ? focal : presentation.mobileFocalPoint)}" src="${esc(projectAsset(media.url))}" alt="${esc(media.alt || fallbackAlt || '')}" loading="lazy" decoding="async">` : '';
  }

  function safeEmbed(url) {
    try {
      const parsed = new URL(url);
      const allowed = ['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com', 'player.vimeo.com'];
      return allowed.includes(parsed.hostname) ? parsed.href : '';
    } catch { return ''; }
  }

  function mediaUrlKey(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    try { const parsed = new URL(raw, location.origin); return `${parsed.origin === location.origin ? '' : parsed.origin}${parsed.pathname}`.replace(/\/+$/, ''); }
    catch { return raw.split(/[?#]/)[0].replace(/\/+$/, ''); }
  }

  function galleryMediaMap(items) {
    return new Map((Array.isArray(items) ? items : []).map(item => {
      const media = typeof item === 'string' ? { url: item } : item || {};
      return [mediaUrlKey(media.url), media];
    }).filter(([key]) => key));
  }

  function inheritGalleryPresentation(data, galleryMap) {
    const legacy = galleryMap.get(mediaUrlKey(data?.url));
    if (!legacy) return data;
    const inherited = legacy.presentation && typeof legacy.presentation === 'object' ? legacy.presentation : {};
    const current = data.presentation && typeof data.presentation === 'object' ? data.presentation : {};
    const use = (key, fallback = 'AUTO') => !current[key] || current[key] === fallback ? inherited[key] ?? current[key] : current[key];
    const mobileInherited = inherited.mobile && typeof inherited.mobile === 'object' ? inherited.mobile : {};
    const mobileCurrent = current.mobile && typeof current.mobile === 'object' ? current.mobile : {};
    const shape = legacy.displayShape || legacy.shape;
    return {...data,presentation:{...inherited,...current,fit:use('fit'),frame:use('frame'),span:use('span'),focalPoint:use('focalPoint'),aspect:(!current.aspect||current.aspect==='AUTO')&&shape&&shape!=='AUTO'?shape:current.aspect||inherited.aspect||'AUTO',mobile:{...mobileInherited,...mobileCurrent,fit:(!mobileCurrent.fit||mobileCurrent.fit==='INHERIT')?mobileInherited.fit||mobileCurrent.fit:mobileCurrent.fit,aspect:(!mobileCurrent.aspect||mobileCurrent.aspect==='INHERIT')?mobileInherited.aspect||mobileCurrent.aspect:mobileCurrent.aspect,focalPoint:(!mobileCurrent.focalPoint||mobileCurrent.focalPoint==='INHERIT')?mobileInherited.focalPoint||mobileCurrent.focalPoint:mobileCurrent.focalPoint}}};
  }

  function breakdown(title,items){
    const steps=Array.isArray(items)?items.filter(item=>item?.title||item?.description):[];
    if(!steps.length)return '';
    const rows=steps.map((item,index)=>{
      const label=esc(item.title||item.description);
      const heading=`<span>${String(index+1).padStart(2,'0')}</span><strong>${label}</strong>`;
      if(!item.title||!item.description)return `<div class="decision-line">${heading}</div>`;
      return `<details ${index===0?'open':''}><summary class="decision-line">${heading}</summary><p>${esc(item.description)}</p></details>`;
    }).join('');
    return `<section class="case-block design-breakdown"><h2>${esc(title||'Design breakdown')}</h2><div>${rows}</div></section>`;
  }

  function tokenCard(item){
    const value=String(item.value||item.description||'').trim();
    const color=/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(value);
    const contents=`<small>${esc(item.label||item.title)}</small><strong>${esc(value)}</strong>`;
    return color?`<button type="button" class="design-color" data-color="${value}" style="--sample:${value}">${contents}<span aria-live="polite">Copy hex</span></button>`:`<article>${contents}</article>`;
  }

  // The public detail endpoint only selects visible, verified ProjectMetric rows.
  function renderResults(data, title) {
    const available = Array.isArray(project.resultMetrics) ? project.resultMetrics : [];
    const selected = Array.isArray(data.metricIds) && data.metricIds.length
      ? [...new Set(data.metricIds)].map(id => available.find(item => item.id === id))
      : Array.isArray(data.items) ? data.items : available;
    const cards = selected.filter(item => item && item.visible !== false && item.verified !== false)
      .map(item => {
        const value = [item.value, item.afterValue, item.title].find(v => v != null && String(v).trim());
        const label = item.label || item.description;
        if (value == null || !label) return '';
        const change = [item.beforeValue,item.afterValue].every(v => v != null && String(v).trim())
          ? `<small>${esc(item.beforeValue)} → ${esc(item.afterValue)}</small>` : '';
        return `<article><span>${esc(label)}</span><strong>${esc(item.prefix || '')}${esc(value)}${esc(item.suffix || '')}</strong>${change}${item.publicNote ? `<p>${esc(item.publicNote)}</p>` : ''}</article>`;
      }).filter(Boolean).slice(0,6);
    return cards.length ? `<section class="case-block case-results"><h2>${esc(title || 'Project results')}</h2><div>${cards.join('')}</div></section>` : '';
  }

  function renderBlock(block, galleryMap = new Map()) {
    const data = inheritGalleryPresentation(block.data || {}, galleryMap);
    const title = data.heading || data.title || '';
    switch (block.type) {
      case 'TEXT': return `<section class="case-block case-text">${title ? `<h2>${esc(title)}</h2>` : ''}<p>${esc(data.text || data.body || '')}</p></section>`;
      case 'LARGE_IMAGE': return standaloneImageBlock(data, title, false);
      case 'FULL_BLEED_IMAGE': return standaloneImageBlock(data, title, true);
      case 'IMAGE_PAIR': return `<section class="case-block case-pair">${image(data.left?.url || data.leftUrl, data.left?.alt || data.leftAlt)}${image(data.right?.url || data.rightUrl, data.right?.alt || data.rightAlt)}</section>`;
      case 'IMAGE_GRID':
      case 'GALLERY': {
        const items = data.items || data.images || [];
        const layout = galleryPresentation(data);
        return `<section class="case-block case-gallery${items.length === 1 ? ' is-single' : ''}" data-gallery-preset="${layout.preset}" data-image-shape="${layout.shape}" style="--case-masonry-columns:${layout.masonryColumns}">${items.map(item => galleryImage(item, project?.title, layout.shape)).join('')}</section>`;
      }
      case 'VIDEO': {
        const embed = safeEmbed(data.embedUrl || data.url || '');
        if (embed) return `<section class="case-block case-video"><iframe src="${esc(embed)}" title="${esc(title || 'Project video')}" loading="lazy" allowfullscreen></iframe></section>`;
        return data.url ? `<section class="case-block case-video"><video controls preload="metadata" poster="${esc(data.poster || '')}"><source src="${esc(data.url)}"></video></section>` : '';
      }
      case 'BEFORE_AFTER': return `<section class="case-block case-before-after"><figure>${image(data.beforeUrl || data.before?.url, data.beforeLabel || 'Before')}<figcaption>${esc(data.beforeLabel || 'Before')}</figcaption></figure><figure>${image(data.afterUrl || data.after?.url, data.afterLabel || 'After')}<figcaption>${esc(data.afterLabel || 'After')}</figcaption></figure></section>`;
      case 'DESIGN_DECISIONS': return breakdown(title,data.items);
      case 'DESIGN_SYSTEM': return Array.isArray(data.items)&&data.items.length?`<section class="case-block case-system"><h2>${esc(title||'Design system')}</h2><div>${data.items.filter(Boolean).map(tokenCard).join('')}</div></section>`:'';
      case 'QUOTE': return `<blockquote class="case-block case-quote">“${esc(data.quote || data.text || '')}”${data.attribution ? `<cite>${esc(data.attribution)}</cite>` : ''}</blockquote>`;
      case 'RESULTS':
      case 'METRICS': return renderResults(data, title);
      case 'DELIVERABLES':
      case 'CREDITS': return `<section class="case-block case-list">${title ? `<h2>${esc(title)}</h2>` : ''}<ul>${(data.items || []).map(item => `<li>${esc(item.label ? `${item.label}: ${item.value}` : item)}</li>`).join('')}</ul></section>`;
      case 'SPACER': return '<div class="case-block case-spacer" aria-hidden="true"></div>';
      case 'DIVIDER': return '<hr class="case-block case-divider">';
      case 'EMBED': {
        const embed = safeEmbed(data.url || '');
        return embed ? `<section class="case-block case-video"><iframe src="${esc(embed)}" title="${esc(title || 'Embedded media')}" loading="lazy" allowfullscreen></iframe></section>` : '';
      }
      default: return '';
    }
  }

  let project = null;
  function renderGallery(items, fallbackAlt) {
    const layout = galleryPresentation();
    return items?.length ? `<section class="project-detail-gallery${items.length === 1 ? ' is-single' : ''}" data-gallery-preset="${layout.preset}" data-image-shape="${layout.shape}" style="--case-masonry-columns:${layout.masonryColumns}">${items.map(item => { const media=typeof item==='string'?{url:item}:item||{};return `<figure>${galleryImage(media, fallbackAlt, layout.shape)}${media.alt ? `<figcaption>${esc(media.alt)}</figcaption>` : ''}</figure>`}).join('')}</section>` : '';
  }

  function renderLegacy(project) {
    const steps=[['Challenge',project.challenge],['Approach',project.approach],['Process',project.process],['Outcome',project.results]]
      .filter(([,description])=>description).map(([title,description])=>({title,description}));
    const values = [
      ['OVERVIEW', project.description],
      ['ROLE', project.role],
      ['DELIVERABLES', Array.isArray(project.deliverables) ? project.deliverables.join(' · ') : project.deliverables]
    ].filter(([, value]) => value);
    return `<div class="project-detail-grid">${values.map(([label, value]) => `<section><span class="kicker">${label}</span><p>${esc(value)}</p></section>`).join('')}<section><span class="kicker">TOOLS</span><p>${esc(Array.isArray(project.tools) ? project.tools.join(' · ') : project.tools || 'Available on request')}</p>${project.liveUrl ? `<a class="button button-fill" href="${esc(project.liveUrl)}" target="_blank" rel="noreferrer">OPEN LIVE PROJECT ↗</a>` : ''}</section></div>${breakdown('',steps)}`;
  }

  function blockMediaUrls(blocks) {
    const urls = new Set();
    const visit = value => {
      if (!value || typeof value !== 'object') return;
      if (Array.isArray(value)) return value.forEach(visit);
      Object.entries(value).forEach(([key,child]) => {
        if (typeof child === 'string' && (key === 'url' || /Url$/.test(key))) { const normalized = mediaUrlKey(child); if (normalized) urls.add(normalized); }
        else visit(child);
      });
    };
    blocks.forEach(block => visit(block?.data));
    return urls;
  }

  // Original publication links, independent of the optional client website.
  const originals=new Map([
  [
    "tmnt-face-body-glitter-jelly-amazon-listing",
    "https://www.behance.net/gallery/253245669/Amazon-Listing-Images-Face-Body-Glitter-Jelly-Set"
  ],
  [
    "round-powder-brush-amazon-premium-a-plus",
    "https://www.behance.net/gallery/227302865/Makeup-Powder-Brush-EBC-Premium-A-Content-For-Amazon"
  ],
  [
    "divine-face-perfecting-kit-amazon-premium-a-plus",
    "https://www.behance.net/gallery/231897445/Foundation-Face-Kit-EBC-Premium-A-Design"
  ],
  [
    "color-changing-lip-cheek-tint-amazon-premium-a-plus",
    "https://www.behance.net/gallery/232057561/Color-Changing-Lip-tint-Premium-A-Design-for-Amazon"
  ],
  [
    "makeup-setting-spray-amazon-premium-a-plus",
    "https://www.behance.net/gallery/244658335/Makeup-Setting-Spray-EBC-Premium-A-Design"
  ],
  [
    "face-body-shimmer-powder-amazon-premium-a-plus",
    "https://www.behance.net/gallery/231669555/Face-Body-Shimmer-Powder-EBC-Amazon-Premium-A-Design"
  ],
  [
    "candy-crush-lip-oil-amazon-premium-a-plus",
    "https://www.behance.net/gallery/226871509/Design-Amazon-Premium-A-Content"
  ],
  [
    "nude-bliss-eyeshadow-palette-amazon-premium-a-plus",
    "https://www.behance.net/gallery/244657553/Eyeshadow-Palette-EBC-Premium-A-Design"
  ],
  [
    "makeup-products-social-listing-images",
    "https://www.behance.net/gallery/244658991/Makeup-Products-Social-Post-Listing-Image-Amazon"
  ],
  [
    "bottom-feeder-makeup-brushes-amazon-premium-a-plus",
    "https://www.behance.net/gallery/232913329/Amazon-EBC-Premium-A-Design-for-makeup-Brushes"
  ],
  [
    "gothic-handheld-mirror-amazon-premium-a-plus",
    "https://www.behance.net/gallery/244656411/Handheld-Mirror-EBC-Premium-A-Design"
  ],
  [
    "matcha-break-eyeshadow-palette-amazon-premium-a-plus",
    "https://www.behance.net/gallery/244657351/Eyeshadow-Palette-EBC-Premium-A-Design"
  ],
  [
    "casper-eyelash-set-amazon-premium-a-plus",
    "https://www.behance.net/gallery/232913427/Amazon-EBC-Premium-A-ContentDesign-for-Eyelash"
  ],
  [
    "shopisbd-wordpress-woocommerce-website",
    "https://www.behance.net/gallery/232411473/WordPress-Ecommerce-Website-WooCommerce"
  ],
  [
    "xle-4040-water-filtration-amazon",
    "https://www.behance.net/gallery/231672203/Water-Filtration-Product-RO-Membrane-A-Content-Design"
  ],
  [
    "atlanta-legal-wordpress-design",
    "https://www.behance.net/gallery/116176885/Wordpress-Landing-Page-Design-for-a-Lawyer-service"
  ],
  [
    "seasonal-social-campaigns",
    "https://www.behance.net/gallery/231672169/Social-Design-Mothers-day-EID-May-Day-Fathers-Day"
  ],
  [
    "web-services-lottie-animation",
    "https://www.behance.net/gallery/227304711/Making-Custom-Lottie-Animation-for-Web-Services"
  ],
  [
    "petal-perfect-blush",
    "https://www.behance.net/gallery/244658669/Makeup-Blush-EBC-Premium-A-Design"
  ],
  [
    "parallaxy-marketing-interface",
    "https://www.behance.net/gallery/98589663/Its-a-Corporate-design-for-companys"
  ],
  [
    "holiday-goodnight-set",
    "https://www.behance.net/gallery/231671775/Christmas-Gift-Bundle-for-sleeping-Makeup"
  ],
  [
    "gothic-beauty-travel-bag",
    "https://www.behance.net/gallery/226968707/EBC-for-a-bag-Product"
  ],
  [
    "hedwig-pouch-and-balm",
    "https://www.behance.net/gallery/244188969/Amazon-EBC-Designfor-a-Makeup-Pouch-lip-balm"
  ],
  [
    "soft-depth-login-ui",
    "https://www.behance.net/gallery/95817297/Neumorphic-Login-Page"
  ],
  [
    "euphoria-eye-palette",
    "https://www.behance.net/gallery/244659515/Makeup-Palettes-Basic-A-Content-Design-Amazon"
  ],
  [
    "jurassic-park-highlighter",
    "https://www.behance.net/gallery/232515673/EBC-AmazonPremium-A-ContentDesign-Highlighter"
  ],
  [
    "spark-a-move-glitter",
    "https://www.behance.net/gallery/231671955/Amazon-Premium-A-Content-EBC-Face-Body-Glitter"
  ],
  [
    "feel-good-foundation",
    "https://www.behance.net/gallery/231671847/EBC-Premium-A-Content-Amazon-Foundation"
  ]
]);
  function render(project, nextProject, recommendations, reading) {
    setMeta(project);
    const blocks = Array.isArray(project.projectBlocks) ? project.projectBlocks.filter(block => block.enabled !== false).sort((a, b) => a.sortOrder - b.sortOrder) : [];
    const style = normalizeCaseStudyStyle(project.caseStudyStyle);
    const galleryMap = galleryMediaMap(project.gallery);
    const blockUrls = blockMediaUrls(blocks);
    const remainingGallery = Array.isArray(project.gallery) ? project.gallery.filter(item => {
      const url = typeof item === 'string' ? item : item?.url;
      return url && !(url===project.coverImage && project.gallery.length>1 && blockUrls.size) && !blockUrls.has(mediaUrlKey(url));
    }) : [];
    const focal = style.heroFocalPoint === 'AUTO' ? '50% 50%' : style.heroFocalPoint;
    const presentation = `data-hero-aspect="${style.heroAspect}" data-hero-fit="${style.heroFit}" data-hero-focal="${style.heroFocalPoint === 'AUTO' ? 'AUTO' : 'CUSTOM'}" data-gallery-columns="${style.galleryColumns}" data-gallery-preset="${style.galleryPreset}" data-image-shape="${style.imageShape}" style="--case-hero-focal:${focal};--case-gallery-max:${style.galleryMaxWidth}px;--case-long-board-max:${style.longBoardMaxWidth}px;--case-gallery-gap:${style.galleryGap}px;--case-masonry-columns:${style.masonryColumns}"`;
    root.innerHTML = `<article class="project-detail" ${presentation}><a class="article-back" href="/${demoPreview?'work.html?demo=1':'work.html'}">← BACK TO WORK</a><div class="project-detail-kicker">${esc(project.category || 'PROJECT')} / ${esc(project.type || 'CASE STUDY')} / ${esc(project.year || '')}</div><h1>${esc(project.title)}</h1>${project.projectSubtitle ? `<p class="project-detail-subtitle">${esc(project.projectSubtitle)}</p>` : ''}${project.client ? `<p class="project-detail-client">${esc(project.client)}${project.role ? ` · ${esc(project.role)}` : ''}</p>` : ''}<figure class="project-detail-hero-frame">${image(project.coverImage, (project.sliderImage===project.coverImage && project.sliderImageAlt) || project.title, 'project-detail-hero')}<figcaption><span>PROJECT PREVIEW</span><small>${blockUrls.size || remainingGallery.length ? 'Full presentation below' : 'Project artwork'}</small></figcaption></figure>${blocks.length ? `<div class="case-blocks">${blocks.map(block=>renderBlock(block,galleryMap)).join('')}${renderGallery(remainingGallery, project.title)}</div>` : `${renderLegacy(project)}${renderGallery(project.gallery, project.title)}`}${nextProject ? `<a class="next-project" href="/work/${encodeURIComponent(nextProject.slug)}${demoPreview?'?demo=1':''}"><span>NEXT PROJECT</span><strong>${esc(nextProject.title)} →</strong>${image(nextProject.coverImage, '')}</a>` : ''}</article>`;
    const article=root.querySelector('.project-detail');
    const publication=project.liveUrl?.startsWith('https://www.behance.net/gallery/')?project.liveUrl:originals.get(project.slug);
    if (blocks.length && /^https:\/\/www\.behance\.net\/gallery\/\d+\//.test(publication || '')) {
      const source = document.createElement('a');
      source.className = 'button button-fill';
      source.href = publication;
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      source.textContent = project.service === 'Lottie Animation' ? 'Watch animation on Behance ↗' : 'View on Behance ↗';
      article.querySelector('.case-blocks').append(source);
    }
    const contact=document.createElement('a');
    contact.className='button button-fill';
    contact.textContent='Request a quote ↗';
    const discipline=(project.category||'').split(' / ')[0];
    const service=({Amazon:'amazon-ecommerce',Branding:'brand-systems',Web:'digital-experiences',Video:'motion'})[discipline]||'';
    contact.href='/?intent=CLIENT&quote=1&sourcePath='+encodeURIComponent(location.pathname)+'&projectTitle='+encodeURIComponent(project.title||'')+'&service='+encodeURIComponent(service)+'#contact';
    const hasResultBlock = Array.isArray(project.projectBlocks) &&
      project.projectBlocks.some(block => ['RESULTS','METRICS'].includes(block.type));
    const next = article.querySelector('.next-project');
    const finish = document.createElement('section');
    finish.className = 'case-inquiry';
    finish.innerHTML = '<h2>Have a similar project in mind?</h2>';
    finish.append(contact);
    if(Array.isArray(reading)&&reading.length){
      const nav=document.createElement('nav');
      nav.className='case-reading';
      nav.setAttribute('aria-label','Related journal articles');
      const heading=document.createElement('h2');
      heading.textContent='Behind the work';
      nav.append(heading);
      for(const story of reading){
        const link=document.createElement('a');
        link.href='/journal/'+encodeURIComponent(story.slug);
        link.textContent=story.title+' ↗';
        nav.append(link);
      }
      article.insertBefore(nav,next);
    }
    article.insertBefore(finish, next);
    if (!hasResultBlock) finish.insertAdjacentHTML('beforebegin', renderResults({}, 'Project results'));
    classifyProjectMedia(root);
    root.querySelectorAll('.design-color').forEach(button=>{
      button.onclick=async()=>{
        const status=button.querySelector('span');
        try{
          await navigator.clipboard.writeText(button.dataset.color);
          status.textContent='Copied ✓';
        }catch{
          const range=document.createRange();
          range.selectNodeContents(button.querySelector('strong'));
          const selection=getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          status.textContent='Select and copy';
        }
        setTimeout(()=>status.textContent='Copy hex',2400);
      };
    });
    if(Array.isArray(recommendations)&&recommendations.length){
      const group=document.createElement('section');
      group.className='related-work';
      group.innerHTML=`<h2>Related projects</h2><div>${recommendations.map(item=>`<a href="/work/${encodeURIComponent(item.slug)}"><div class="related-cover">${image(item.coverImage,'')}<span aria-hidden="true">↗</span></div><small>${esc(item.category)}</small><strong>${esc(item.title)}</strong></a>`).join('')}</div>`;
      group.querySelectorAll('.related-cover').forEach((cover,index)=>{
        cover.dataset.initial=Array.from(recommendations[index].title.trim())[0]||'';

      });
      root.querySelector('.project-detail').insertBefore(group,root.querySelector('.next-project'));
    }
    if(project.category){
      const related=document.createElement('a');
      related.className='button';
      related.href='/work.html?category='+encodeURIComponent(project.category)+(demoPreview?'&demo=1':'');
      related.textContent='More '+project.category+' work ↗';
      const article=root.querySelector('.project-detail');
      article.insertBefore(related,article.querySelector('.next-project'));
    }
  }

  async function load() {
    try {
      const response = await fetch(`/api/public/projects/${encodeURIComponent(slug)}`, { cache: 'no-store' });
      let nextProject = null;
      let recommendations = [], reading=[];
      if (response.ok) {
        const data = await response.json();
        project = data.project;
        nextProject = data.nextProject;
        recommendations = data.relatedProjects;
        reading = data.reading;
      } else {
        const listing = await fetch('/api/public/projects', { cache: 'no-store' });
        const data = listing.ok ? await listing.json() : {};
        if (data.demoEnabled || demoPreview) project = demoProject(slug);
      }
      if (!project) throw new Error('Project not found');
      render(project, nextProject, recommendations, reading);
      window.portfolioAnalytics?.setProject(project.id);
      window.portfolioAnalytics?.track('project_view',{projectId:project.id,sourceContext:'project'});
    } catch {
      root.innerHTML = '<div class="project-detail-error"><span class="kicker">PROJECT</span><h1>Project unavailable.</h1><p class="notice">This project may be unpublished, private, or the link may be incorrect.</p><a class="button button-fill" href="/#work">BACK TO WORK</a></div>';
    }
  }

  applyPageExperience().then(load);
})();
