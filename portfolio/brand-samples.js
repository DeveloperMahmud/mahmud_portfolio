(() => {
  // Restrict automatic substitutions to the owner's four legacy demo uploads.
  // A replacement URL or an inactive record immediately retires its sample.
  const samples = new Map([
    ['1790966164947-cc9e4a35-c24e-4e41-a977-d8fe841d5849-copy.png','Google'],
    ['1790966134276-drop.png','Adidas'],
    ['1790966212743-prolux-logo-pink-text.png','Puma'],
    ['1790966146313-crying.png','Nike']
  ]);
  window.brandSample = src => {
    let path;
    try { path = new URL(src,location.origin).pathname; } catch { return null; }
    const name = samples.get(path.split('/').pop());
    if (!name || !path.startsWith('/uploads/portfolio/')) return null;
    const mark=document.createElement('span');
    mark.className='sample-brand-mark';
    const img=document.createElement('img');
    img.src='/assets/sample-marks/'+name.toLowerCase()+'.svg';
    img.alt=name;
    img.width=40;img.height=40;
    mark.title=name+' · Demo only';
    const label=document.createElement('small');
    label.textContent='DEMO';
    mark.append(img,label);
    return mark;
  };
})();
