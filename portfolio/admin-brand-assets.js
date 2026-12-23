(() => {
  'use strict';
  if (document.querySelector('[data-brand-assets-manager]')) return;
  const $ = selector => document.querySelector(selector);
  document.addEventListener('error',event=>{
    const img=event.target;
    if(img instanceof HTMLImageElement && img.closest('#brandList') && !img.dataset.fallback){
      const warning=document.createElement('span');
      warning.className='notice';
      warning.textContent='Logo missing · Edit to replace';
      img.replaceWith(warning);
    }
  },true);
  const upload = window.uploadImage || (async file => {
    const response = await fetch('/api/admin/media/upload', { method: 'POST', credentials: 'include', headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-Filename': file.name }, body: file });
    const payload = await response.json().catch(() => ({})); if (!response.ok) throw new Error(payload.error || 'Image upload failed.'); return payload;
  });
  const endpoint = '/api/admin/maintenance/brand-assets';
  const fields = [['logoUrl','SITE LOGO','Use transparent SVG, PNG or WebP. It replaces the MH mark in public headers.','brandLogo'],['faviconUrl','FAVICON','Square SVG or PNG for browser tabs. Recommended: 512×512 or SVG.','brandFavicon'],['appleTouchIconUrl','APPLE TOUCH ICON','Square PNG for iPhone/iPad home screens. Recommended: 180×180 or larger.','brandApple']];
  const card = document.createElement('section'); card.className = 'settings-card brand-assets-card'; card.dataset.brandAssetsManager = 'true';
  card.innerHTML = `<div class="settings-card-head"><div><span class="kicker">BRAND ASSETS</span><h3>Logo & browser icons.</h3><p class="notice">Upload once to use your visual identity across public headers, browser tabs and Apple home-screen shortcuts.</p></div><span class="settings-badge">GLOBAL</span></div><div class="brand-assets-grid">${fields.map(([,label,hint,id])=>`<div class="brand-asset-field"><div class="brand-asset-preview" id="${id}Preview"><span>${label}</span></div><div class="brand-asset-controls"><label>${label} URL<input id="${id}Url" type="url" placeholder="https://…"></label><label>OR UPLOAD FILE<input id="${id}Upload" type="file" accept="image/svg+xml,image/png,image/webp,image/jpeg"></label><small class="field-hint">${hint}</small></div></div>`).join('')}</div><div class="settings-fields two-col brand-assets-meta"><label>LOGO ALT / BRAND NAME<input id="brandLogoAlt" maxlength="180" placeholder="Mahmudul Hassan"></label><div class="brand-assets-tip"><strong>Social share image</strong><span>Use the existing SEO → OG IMAGE field for Facebook, LinkedIn and other sharing previews. A favicon is intentionally not used as a social preview.</span></div></div><div class="brand-assets-actions"><button class="button button-fill" type="button" id="saveBrandAssets">SAVE BRAND ASSETS</button><button class="button" type="button" id="clearBrandAssets">CLEAR URLs</button><p class="notice" id="brandAssetsMsg" role="status"></p></div>`;
  const host = $('.hero-copy-admin') || $('#settingsForm'); if (!host) return; host.insertAdjacentElement(host.matches('.hero-copy-admin') ? 'afterend' : 'afterbegin', card);
  const message = (text, success = false) => { const node = $('#brandAssetsMsg'); node.textContent = text; node.className = success ? 'success' : 'error'; };
  const preview = id => {
    const target = $(`#${id}Preview`);
    if(!target)return;
    const src=$(`#${id}Url`)?.value.trim() || (id==='brandFavicon'?$('#brandLogoUrl').value.trim()||'/assets/mh-icon.svg':'');
    if(!src){target.textContent=id==='brandLogo'?'LOGO':'APPLE';return}
    const image=document.createElement('img');
    image.alt=id==='brandFavicon'?'Browser tab icon':'Brand preview';
    image.addEventListener('error',()=>{if(target.contains(image))target.textContent='PREVIEW UNAVAILABLE'},{once:true});
    image.src=src;target.replaceChildren(image);
  };
  const apply = assets => { const values = assets && typeof assets === 'object' ? assets : {}; $('#brandLogoUrl').value=values.logoUrl||''; $('#brandFaviconUrl').value=values.faviconUrl||''; $('#brandAppleUrl').value=values.appleTouchIconUrl||''; $('#brandLogoAlt').value=values.logoAlt||''; ['brandLogo','brandFavicon','brandApple'].forEach(preview); };
  const read = () => ({logoUrl:$('#brandLogoUrl').value.trim()||null,faviconUrl:$('#brandFaviconUrl').value.trim()||null,appleTouchIconUrl:$('#brandAppleUrl').value.trim()||null,logoAlt:$('#brandLogoAlt').value.trim()||null});
  fields.forEach(([, , , id]) => { $(`#${id}Url`).addEventListener('input',()=>preview(id)); $(`#${id}Upload`).addEventListener('change',async event=>{const file=event.currentTarget.files?.[0];if(!file)return;if(file.size>3*1024*1024){message('Keep brand assets under 3 MB for fast loading.');return}try{message(`Uploading ${file.name}…`,true);const result=await upload(file);$(`#${id}Url`).value=result.publicUrl||result.media?.url||'';preview(id);message('Upload complete. Save Brand Assets to publish it globally.',true)}catch(error){message(error.message||'Upload failed.')}event.currentTarget.value=''})});
  $('#saveBrandAssets').addEventListener('click',async()=>{const button=$('#saveBrandAssets');button.disabled=true;button.textContent='SAVING…';try{const response=await fetch(endpoint,{method:'PATCH',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(read())});const payload=await response.json().catch(()=>({}));if(!response.ok)throw new Error(typeof payload.error==='string'?payload.error:'Brand Assets could not be saved.');apply(payload.brandAssets);message('Brand Assets saved. Public pages will use them after refresh.',true)}catch(error){message(error.message||'Brand Assets could not be saved.')}button.disabled=false;button.textContent='SAVE BRAND ASSETS'});
  $('#clearBrandAssets').addEventListener('click',()=>{apply({});message('URLs cleared locally. Click Save Brand Assets to apply the removal.',true)});
  window.whenCmsWorkspaceReady(()=>fetch(endpoint,{credentials:'include',cache:'no-store'}).then(response=>response.ok?response.json():Promise.reject(new Error('Brand Assets could not load.'))).then(payload=>apply(payload.brandAssets)).catch(error=>message(error.message)));
})();
