(() => {
  'use strict';
  const tab = document.querySelector('#mediaTab');
  if (!tab) return;
  const $ = (selector, root = tab) => root.querySelector(selector);
  const $$ = (selector, root = tab) => [...root.querySelectorAll(selector)];
  const escCsv = value => `"${String(value || '').replace(/^(?=\s*[=+@-]|[\t\r])/,"'").replaceAll('"', '""')}"`;
  let lastFocus = null;

  const dialog = document.createElement('dialog');
  dialog.id = 'mediaQuickPreview';
  dialog.className = 'media-quick-preview';
  dialog.innerHTML = `<div class="media-quick-head"><div><span class="kicker">QUICK PREVIEW</span><h2 id="mediaQuickTitle">Asset preview</h2></div><button type="button" class="admin-btn" data-media-preview-close>CLOSE</button></div><div class="media-quick-stage"><img alt=""></div><div class="media-quick-meta"><p id="mediaQuickMeta"></p><div class="admin-actions"><button type="button" class="admin-btn primary" id="mediaQuickCopy">COPY URL</button><a class="admin-btn" id="mediaQuickOpen" target="_blank" rel="noopener">OPEN FILE ↗</a></div><output id="mediaQuickStatus" role="status"></output></div>`;
  document.body.append(dialog);
  const previewImage = $('img', dialog), title = $('#mediaQuickTitle', dialog), meta = $('#mediaQuickMeta', dialog);
  const open = $('#mediaQuickOpen', dialog), status = $('#mediaQuickStatus', dialog);

  function copy(value, message = 'URL copied.') {
    const feedback=dialog.open?status:$('.media-ux-status');
    const finish = () => { feedback.textContent = message; };
    (navigator.clipboard?.writeText(value) || Promise.reject()).then(finish).catch(() => {
      const field = document.createElement('textarea');
      field.value = value; field.setAttribute('readonly', ''); document.body.append(field); field.select();
      try { if(!document.execCommand('copy'))throw Error(); finish(); } catch { feedback.textContent = 'Copy unavailable. Open the file and copy its address.'; }
      field.remove();
    });
  }
  function openPreview(card) {
    if (!card) return;
    const image = card.querySelector('.media-thumb img');
    if (!image?.src) return;
    lastFocus = document.activeElement;
    previewImage.src = image.src;
    previewImage.alt = image.alt || '';
    title.textContent = card.querySelector('.media-meta strong')?.textContent || 'Asset preview';
    meta.textContent = card.querySelector('.media-meta small')?.textContent || '';
    open.href = image.src;
    $('#mediaQuickCopy', dialog).onclick = () => copy(image.src);
    status.textContent = '';
    dialog.showModal();
    $('[data-media-preview-close]', dialog).focus();
  }
  function closePreview() { dialog.close(); lastFocus?.focus?.(); }
  $('[data-media-preview-close]', dialog).onclick = closePreview;
  dialog.addEventListener('click', event => { if (event.target === dialog) closePreview(); });
  dialog.addEventListener('cancel', event => { event.preventDefault(); closePreview(); });

  function enhanceCard(card) {
    if (card.dataset.mediaUx === 'true') return;
    card.dataset.mediaUx = 'true';
    card.tabIndex = 0;
    card.setAttribute('role', 'group');
    card.setAttribute('aria-label', `Media asset: ${card.querySelector('.media-meta strong')?.textContent || 'untitled'}`);
    const actions = document.createElement('div');
    actions.className = 'media-card-quick';
    actions.innerHTML = '<button type="button" data-quick-preview>PREVIEW</button><button type="button" data-quick-copy>COPY URL</button>';
    actions.addEventListener('click', event => event.stopPropagation());
    actions.querySelector('[data-quick-preview]').onclick = () => openPreview(card);
    actions.querySelector('[data-quick-copy]').onclick = () => {
      const url = card.querySelector('.media-thumb img')?.src;
      if (url) copy(url, 'Asset URL copied.');
    };
    card.append(actions);
    card.addEventListener('keydown', event => {
      if (event.target !== card || !['Enter', ' '].includes(event.key)) return;
      event.preventDefault(); card.click();
    });
    const image = card.querySelector('.media-thumb img');
    const broken=()=>{card.classList.add('media-card-broken');actions.querySelector('[data-quick-preview]').disabled=true};
    image?.addEventListener('error',broken,{once:true});
    if(image?.complete&&!image.naturalWidth)broken();
  }

  function exportManifest() {
    const cards = $$('.media-card');
    if (!cards.length) return;
    const rows = [['Name', 'File details', 'URL'], ...cards.map(card => [
      card.querySelector('.media-meta strong')?.textContent,
      card.querySelector('.media-meta small')?.textContent,
      card.querySelector('.media-thumb img')?.src
    ])];
    const blob = new Blob(['\ufeff' + rows.map(row => row.map(escCsv).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'media-library-page.csv'; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }

  function installToolbar() {
    const toolbar = $('.media-toolbar');
    if (!toolbar || $('#mediaUxTools')) return;
    const tools = document.createElement('div');
    tools.id = 'mediaUxTools'; tools.className = 'media-ux-tools';
    tools.innerHTML = `<button type="button" class="admin-btn" id="mediaCopySelectedUrls">COPY SELECTED URLS</button><button type="button" class="admin-btn" id="mediaExportManifest">EXPORT PAGE CSV</button><span class="media-ux-hint">Tip: Enter opens details. Use Preview for a larger view.</span><output class="media-ux-status" role="status"></output>`;
    toolbar.after(tools);
    $('#mediaExportManifest').onclick = exportManifest;
    $('#mediaCopySelectedUrls').onclick = () => {
      const urls = $$('.media-card.selected .media-thumb img').map(image => image.src).filter(Boolean);
      const notice = $('.media-ux-status');
      if (!urls.length) { notice.textContent = 'Select one or more assets first.'; return; }
      (navigator.clipboard?.writeText(urls.join('\n')) || Promise.reject()).then(() => { notice.textContent = `${urls.length} selected asset URL${urls.length === 1 ? '' : 's'} copied.`; }).catch(() => { notice.textContent = 'Clipboard access is unavailable in this browser.'; });
    };

    const drop = document.createElement('div');
    drop.className = 'media-drop-upload'; drop.tabIndex = 0; drop.setAttribute('role', 'button');
    drop.innerHTML = '<strong>DROP IMAGES TO UPLOAD</strong><span>JPG, PNG, WebP, SVG and other browser image formats · max 25 MB each</span>';
    const head = $('.media-head'); head?.after(drop);
    const choose = () => $('#mediaUpload')?.click();
    drop.onclick = choose;
    drop.onkeydown = event => { if (['Enter', ' '].includes(event.key)) { event.preventDefault(); choose(); } };
    ['dragenter', 'dragover'].forEach(name => drop.addEventListener(name, event => { event.preventDefault(); drop.classList.add('dragging'); }));
    ['dragleave', 'drop'].forEach(name => drop.addEventListener(name, event => { event.preventDefault(); drop.classList.remove('dragging'); }));
    drop.addEventListener('drop', event => {
      const input = $('#mediaUpload'), files = [...(event.dataTransfer?.files || [])].filter(file => file.type.startsWith('image/'));
      if (!input || !files.length) { drop.querySelector('span').textContent = 'No compatible image was found in that drop.'; return; }
      const transfer = new DataTransfer(); files.forEach(file => transfer.items.add(file)); input.files = transfer.files; input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  function enhanceDetail() {
    const detail = $('#mediaDetail');
    if (!detail || detail.querySelector('.media-detail-quick') || !detail.querySelector('.media-detail-preview img')) return;
    detail.dataset.mediaUx = 'true';
    const image = detail.querySelector('.media-detail-preview img');
    const bar = document.createElement('div'); bar.className = 'media-detail-quick';
    bar.innerHTML = '<button type="button" class="admin-btn" data-detail-preview>FULL PREVIEW</button><button type="button" class="admin-btn" data-detail-copy>COPY URL</button>';
    bar.querySelector('[data-detail-preview]').onclick = () => openPreview($$('.media-card').find(card => card.querySelector('img')?.src === image.src));
    bar.querySelector('[data-detail-copy]').onclick = () => copy(image.src, 'Asset URL copied.');
    detail.querySelector('.media-detail-preview').after(bar);
    const missing=()=>{
      image.classList.add('media-detail-missing');
      const preview=bar.querySelector('[data-detail-preview]');
      preview.disabled=true;
      preview.textContent='IMAGE UNAVAILABLE';
    };
    image.addEventListener('error',missing,{once:true});
    if(image.complete && !image.naturalWidth)missing();
  }

  installToolbar();
  const observer = new MutationObserver(() => { $$('.media-card').forEach(enhanceCard); enhanceDetail(); });
  observer.observe(tab, { childList: true, subtree: true });
  $$('.media-card').forEach(enhanceCard); enhanceDetail();
})();
