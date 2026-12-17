(() => {
  const root = document.querySelector('#imageBench');
  const mount = root?.querySelector('.bench-inner');
  if (!root || !mount) return;

  mount.innerHTML = `
    <div class="image-drop" >
      <input class="image-file" type="file" accept="image/jpeg,image/png,image/webp" hidden>
      <span class="image-drop-icon" aria-hidden="true">↥</span>
      <strong>Drop an image here</strong>
      <span>or choose a JPG, PNG or WebP up to 12 MB</span>
      <button type="button" class="bench-btn primary image-choose" aria-describedby="imageBenchPrivacy">Choose image</button>
    </div>
    <p class="bench-note" id="imageBenchPrivacy">Processed locally in your browser. The image never leaves this device.</p>
    <div class="bench-controls" hidden>
      <label>Layout<select class="image-layout">
        <option value="original">Original · max 2400px</option>
        <option value="1080x1080">Square · 1080 × 1080</option>
        <option value="1080x1350">Portrait · 1080 × 1350</option>
        <option value="1080x1920">Story · 1080 × 1920</option>
        <option value="1200x630">Link · 1200 × 630</option>
        <option value="device">Phone mockup</option>
        <option value="custom">Custom size</option>
      </select></label>
      <fieldset class="image-custom" hidden><legend>Custom dimensions</legend>
        <label>Width<input class="image-width" type="number" min="64" max="4800" value="1200" inputmode="numeric"></label>
        <span aria-hidden="true">×</span>
        <label>Height<input class="image-height" type="number" min="64" max="4800" value="1200" inputmode="numeric"></label>
      </fieldset>
      <label>Image fit<select class="image-fit"><option value="contain">Fit · show all</option><option value="cover">Fill · crop edges</option></select></label>
      <label>Export format<select class="image-format"><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option><option value="image/png">PNG</option></select></label>
      <label class="image-quality-label">Quality <span class="image-quality-value">82%</span><input class="image-quality" type="range" min="35" max="98" value="82"></label>
      <label class="image-background-label">Background<select class="image-background"><option value="#ffffff">White</option><option value="#101410">Dark</option><option value="transparent">Transparent</option></select></label>
    </div>
    <output class="image-status" role="status" aria-live="polite">Choose an image to begin.</output>
    <div class="bench-preview" hidden>
      <div class="image-compare">
        <img class="image-original" alt="Original image preview">
        <div class="image-result-wrap"><img class="image-result" alt="Processed image preview"></div>
        <span class="image-compare-label before">Original</span><span class="image-compare-label after">Export</span>
      </div>
      <label class="image-compare-control">Compare original and export<input class="image-compare-range" type="range" min="0" max="100" value="100" aria-label="Reveal processed image"></label>
      <canvas aria-label="Rendered export preview"></canvas>
      <div class="image-bench-result">
        <div><span class="bench-kicker">Export summary</span><strong class="image-saving">—</strong><small class="image-dimensions"></small></div>
        <h3>Dominant colours</h3><div class="bench-palette"></div>
        <div class="bench-actions"><a class="bench-btn primary" download="studio-export.jpg">Download export ↓</a><button type="button" class="bench-btn image-replace">Replace image</button></div>
      </div>
    </div>`;

  const $ = selector => mount.querySelector(selector);
  const file = $('.image-file'), drop = $('.image-drop'), controls = $('.bench-controls');
  const layout = $('.image-layout'), custom = $('.image-custom'), width = $('.image-width'), height = $('.image-height');
  const fit = $('.image-fit'), format = $('.image-format'), quality = $('.image-quality'), qualityValue = $('.image-quality-value');
  const background = $('.image-background'), backgroundLabel = $('.image-background-label');
  const canvas = $('canvas'), ctx = canvas.getContext('2d', { alpha: true });
  const preview = $('.bench-preview'), status = $('.image-status'), download = $('.bench-actions a');
  const original = $('.image-original'), result = $('.image-result'), resultWrap = $('.image-result-wrap');
  let bitmap = null, sourceUrl = '', exportUrl = '', sourceFile = null, revision = 0;

  const fileSize = bytes => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  const release = () => { if (exportUrl) URL.revokeObjectURL(exportUrl); exportUrl = ''; download.removeAttribute('href'); };
  const setStatus = (message, error = false) => { status.textContent = message; status.classList.toggle('error', error); };
  const setCompare = value => {
    resultWrap.style.clipPath = 'inset(0 '+(100-value)+'% 0 0)';
    $('.image-compare-label.before').hidden = Number(value)>80;
    $('.image-compare-label.after').hidden = Number(value)<20;
    $('.image-compare').style.setProperty('--split',value+'%');
  };
  const clampDimension = value => Math.round(Math.min(4800, Math.max(64, Number(value) || 1200)));

  function targetSize() {
    if (layout.value === 'original') {
      const factor = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
      return [Math.max(1, Math.round(bitmap.width * factor)), Math.max(1, Math.round(bitmap.height * factor))];
    }
    if (layout.value === 'device') return [1080, 1350];
    if (layout.value === 'custom') return [clampDimension(width.value), clampDimension(height.value)];
    return layout.value.split('x').map(Number);
  }

  function drawImageBox(x, y, w, h) {
    const scale = fit.value === 'cover' ? Math.max(w / bitmap.width, h / bitmap.height) : Math.min(w / bitmap.width, h / bitmap.height);
    const dw = bitmap.width * scale, dh = bitmap.height * scale;
    ctx.drawImage(bitmap, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  function updatePalette() {
    const sample = document.createElement('canvas'); sample.width = sample.height = 52;
    const brush = sample.getContext('2d', { willReadFrequently: true });
    brush.drawImage(bitmap, 0, 0, 52, 52);
    const pixels = brush.getImageData(0, 0, 52, 52).data, counts = new Map();
    for (let index = 0; index < pixels.length; index += 4) {
      if (pixels[index + 3] < 128) continue;
      const color = '#' + [pixels[index], pixels[index + 1], pixels[index + 2]].map(value => Math.round(value / 17).toString(16).repeat(2)).join('');
      counts.set(color, (counts.get(color) || 0) + 1);
    }
    const palette = $('.bench-palette'); palette.replaceChildren();
    for (const [color] of [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5)) {
      const button = document.createElement('button'); button.type = 'button'; button.innerHTML = `<i style="--swatch:${color}"></i><span>${color}</span>`;
      button.setAttribute('aria-label', `Copy colour ${color}`);
      button.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(color); button.querySelector('span').textContent = 'Copied ✓'; setTimeout(() => button.querySelector('span').textContent = color, 1300); }
        catch { window.prompt('Copy colour', color); }
      });
      palette.append(button);
    }
  }

  function render() {
    if (!bitmap) return;
    clearTimeout(timer);
    const transparent = background.querySelector('[value="transparent"]');
    transparent.disabled = format.value === 'image/jpeg' || layout.value === 'device';
    if (transparent.disabled && background.value === 'transparent') background.value = '#ffffff';
    quality.closest('label').hidden = format.value === 'image/png';
    backgroundLabel.hidden = layout.value === 'device' && fit.value === 'cover';
    const token = ++revision, [w, h] = targetSize();
    width.value = layout.value === 'custom' ? clampDimension(width.value) : width.value;
    height.value = layout.value === 'custom' ? clampDimension(height.value) : height.value;
    canvas.width = w; canvas.height = h; ctx.clearRect(0, 0, w, h);
    const device = layout.value === 'device';
    if (format.value === 'image/jpeg' || background.value !== 'transparent' || device) {
      ctx.fillStyle = device ? '#d4ef90' : background.value === 'transparent' ? '#ffffff' : background.value;
      ctx.fillRect(0, 0, w, h);
    }
    if (device) {
      ctx.save(); ctx.fillStyle = '#121613'; ctx.beginPath(); ctx.roundRect(249, 85, 582, 1180, 84); ctx.fill();
      ctx.beginPath(); ctx.roundRect(268, 104, 544, 1142, 68); ctx.clip();
      if (background.value !== 'transparent') { ctx.fillStyle = background.value; ctx.fillRect(268, 104, 544, 1142); }
      drawImageBox(268, 104, 544, 1142); ctx.restore();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.roundRect(468, 124, 144, 38, 19); ctx.fill();
    } else drawImageBox(0, 0, w, h);
    setStatus('Encoding export…'); release();
    canvas.toBlob(blob => {
      if (token !== revision) return;
      if (!blob || blob.type !== format.value) { setStatus('Export failed. Try a smaller size or another format.', true); return; }
      exportUrl = URL.createObjectURL(blob); download.href = exportUrl; result.src = exportUrl;
      const extension = format.value.split('/')[1].replace('jpeg', 'jpg'); download.download = `studio-export.${extension}`;
      const delta = sourceFile.size ? Math.round((1 - blob.size / sourceFile.size) * 100) : 0;
      $('.image-saving').textContent = delta > 0 ? `${delta}% smaller` : delta < 0 ? `${Math.abs(delta)}% larger` : 'Same file size';
      $('.image-dimensions').textContent = `${fileSize(sourceFile.size)} → ${fileSize(blob.size)} · ${w} × ${h}`;
      setStatus(`${bitmap.width} × ${bitmap.height} → ${w} × ${h} · ${format.value.split('/')[1].toUpperCase()} · ${fileSize(blob.size)}`);
      preview.hidden = false;
    }, format.value, format.value === 'image/png' ? undefined : Number(quality.value) / 100);
  }

  async function loadImage(input) {
    const token = ++revision;
    if (!input || input.size > 12 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(input.type)) {
      setStatus('Choose a JPG, PNG or WebP under 12 MB.', true); return;
    }
    try {
      setStatus('Reading image locally…'); const decoded = await createImageBitmap(input);
      if (token !== revision) { decoded.close(); return; }
      if (decoded.width * decoded.height > 32_000_000) { decoded.close(); throw new Error('Image exceeds 32 megapixels.'); }
      bitmap?.close(); bitmap = decoded; sourceFile = input;
      if (sourceUrl) URL.revokeObjectURL(sourceUrl); sourceUrl = URL.createObjectURL(input); original.src = sourceUrl;
      $('.image-compare-range').value = 100; setCompare(100);
      drop.classList.add('has-image'); controls.hidden = false; updatePalette(); render();
    } catch (error) { setStatus(error.message || 'Cannot read this image. Try another compatible file.', true); }
  }

  $('.image-choose').addEventListener('click', event => { event.stopPropagation(); file.click(); });
  $('.image-replace').addEventListener('click', () => file.click());
  drop.addEventListener('click', event => { if (!event.target.closest('button,input')) file.click(); });
  file.addEventListener('change', () => loadImage(file.files?.[0]));
  for (const name of ['dragenter', 'dragover']) drop.addEventListener(name, event => { event.preventDefault(); drop.classList.add('is-dragging'); });
  for (const name of ['dragleave', 'drop']) drop.addEventListener(name, event => { event.preventDefault(); drop.classList.remove('is-dragging'); });
  drop.addEventListener('drop', event => loadImage(event.dataTransfer?.files?.[0]));
  layout.addEventListener('change', () => { custom.hidden = layout.value !== 'custom'; render(); });
  let timer;
  for (const control of [width, height, fit, format, background]) control.addEventListener('change', render);
  quality.addEventListener('input', () => {
    qualityValue.textContent = quality.value+'%';
    clearTimeout(timer); ++revision; release(); setStatus('Updating preview…');
    timer = setTimeout(render,150);
  });
  $('.image-compare-range').addEventListener('input', event => setCompare(event.target.value));
  setCompare(100);
  window.addEventListener('pagehide', event => { if(event.persisted)return; bitmap?.close(); release(); if (sourceUrl) URL.revokeObjectURL(sourceUrl); }, { once: true });
})();
