(()=>{
  'use strict';
  if(window.MediaOptimizer)return;
  const maxBytes=25*1024*1024,maxPixels=50_000_000;
  let sourceFile=null,sourceUrl='',resultUrl='',resultBlob=null,sourceImage=null,lastFocus=null,onUploaded=null,run=0;
  const dialog=document.createElement('dialog');
  dialog.id='mediaOptimizerDialog';dialog.className='media-optimizer';
  dialog.setAttribute('aria-labelledby','mediaOptimizerTitle');
  dialog.innerHTML=`<form method="dialog" class="media-opt-shell"><header><div><span class="kicker">SAFE COPY</span><h2 id="mediaOptimizerTitle">Optimize an image.</h2><p>Creates and uploads a new file. The original asset and its references stay unchanged.</p></div><button class="admin-btn" value="close" data-opt-close>CLOSE</button></header><div class="media-opt-body"><section class="media-opt-controls"><label class="media-opt-file">SOURCE IMAGE<input type="file" accept="image/jpeg,image/png,image/webp"></label><div class="media-opt-grid"><label>OUTPUT<select data-opt-format><option value="image/webp">WEBP · transparency supported</option><option value="image/jpeg">JPEG · smaller photos</option></select></label><label>MAXIMUM EDGE<select data-opt-edge><option>640</option><option>960</option><option>1280</option><option>1600</option><option selected>2000</option><option>2400</option><option>3200</option></select></label></div><label>QUALITY <output data-opt-quality-value>82%</output><input data-opt-quality type="range" min="45" max="95" value="82"></label><p class="media-opt-note" data-opt-note>Choose a JPG, PNG or WebP image up to 25 MB.</p><div class="media-opt-summary" aria-live="polite"><span><b data-opt-original>—</b>ORIGINAL</span><span><b data-opt-result>—</b>NEW COPY</span><span><b data-opt-saving>—</b>CHANGE</span></div><div class="admin-actions"><button type="button" class="admin-btn" data-opt-download disabled>DOWNLOAD COPY</button><button type="button" class="admin-btn primary" data-opt-upload disabled>UPLOAD AS NEW</button></div><output class="media-opt-status" role="status"></output></section><section class="media-opt-preview" aria-label="Optimization preview"><div><span>ORIGINAL</span><img data-opt-source alt="Original preview"></div><div><span>NEW COPY</span><img data-opt-preview alt="Optimized preview"></div></section></div></form>`;
  document.body.append(dialog);
  const $=s=>dialog.querySelector(s),input=$('input[type=file]'),format=$('[data-opt-format]'),edge=$('[data-opt-edge]'),quality=$('[data-opt-quality]'),qualityValue=$('[data-opt-quality-value]'),note=$('[data-opt-note]'),status=$('.media-opt-status'),download=$('[data-opt-download]'),upload=$('[data-opt-upload]');
  const readable=n=>n>=1048576?(n/1048576).toFixed(2)+' MB':n>=1024?Math.round(n/1024)+' KB':n+' B';
  const message=(text,error=false)=>{status.textContent=text;status.classList.toggle('error',error)};
  function clearResult(){if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl='';resultBlob=null;$('[data-opt-preview]').removeAttribute('src');download.disabled=upload.disabled=true;$('[data-opt-result]').textContent=$('[data-opt-saving]').textContent='—'}
  function clear(){run++;clearResult();if(sourceUrl)URL.revokeObjectURL(sourceUrl);sourceUrl='';sourceFile=sourceImage=null;input.value='';$('[data-opt-source]').removeAttribute('src');$('[data-opt-original]').textContent='—';note.textContent='Choose a JPG, PNG or WebP image up to 25 MB.';message('')}
  function extension(){return format.value==='image/jpeg'?'.jpg':'.webp'}
  function outputName(){const stem=(sourceFile?.name||'image').replace(/\.[^.]+$/,'').replace(/[^a-z0-9._-]+/gi,'-').replace(/^-+|-+$/g,'').slice(0,120)||'image';return stem+'-optimized'+extension()}
  function detectTransparency(image){const c=document.createElement('canvas'),size=32;c.width=c.height=size;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(image,0,0,size,size);const data=x.getImageData(0,0,size,size).data;for(let i=3;i<data.length;i+=4)if(data[i]<255)return true;return false}
  async function render(){
    const current=++run;clearResult();if(!sourceImage||!sourceFile)return;
    message('Creating preview…');
    await new Promise(resolve=>requestAnimationFrame(resolve));if(current!==run)return;
    const width=sourceImage.naturalWidth,height=sourceImage.naturalHeight,limit=Number(edge.value),scale=Math.min(1,limit/Math.max(width,height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
    const ctx=canvas.getContext('2d',{alpha:format.value!=='image/jpeg'});if(!ctx)return message('Canvas is unavailable in this browser.',true);
    if(format.value==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)}
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(sourceImage,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,format.value,Number(quality.value)/100));
    if(current!==run)return;if(!blob)return message('This browser could not encode that image.',true);
    resultBlob=blob;resultUrl=URL.createObjectURL(blob);$('[data-opt-preview]').src=resultUrl;$('[data-opt-result]').textContent=readable(blob.size);
    const delta=sourceFile.size-blob.size;$('[data-opt-saving]').textContent=(delta>=0?'−':'+')+readable(Math.abs(delta));$('[data-opt-saving]').classList.toggle('worse',delta<0);
    download.disabled=upload.disabled=false;message(`${canvas.width} × ${canvas.height} · ${delta>=0?'smaller':'larger than the original'}`);
  }
  async function select(file){
    clear();if(!file)return;
    const generation=run;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))return message('Animated, vector and unsupported formats are preserved. Choose JPG, PNG or WebP.',true);
    if(file.size>maxBytes)return message('The source is larger than 25 MB.',true);
    if(file.type!=='image/jpeg'){
      const bytes=new DataView(await file.arrayBuffer());
      if(generation!==run)return;
      const webp=file.type==='image/webp';
      for(let i=webp?12:8;i+8<=bytes.byteLength;){
        const length=bytes.getUint32(i+(webp?4:0),webp);
        const tag=bytes.getUint32(i+(webp?0:4));
        if(tag===0x6163544c||tag===0x414e494d)return message('Animated images must be kept in their original format.',true);
        i+=length+(webp?8+(length%2):12);
      }
    }
    sourceFile=file;sourceUrl=URL.createObjectURL(file);const image=new Image();image.decoding='async';image.src=sourceUrl;
    try{await image.decode()}catch{if(generation===run)message('The browser could not decode this image.',true);return}
    if(generation!==run)return;
    if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>maxPixels)return message('The image dimensions are too large for safe browser processing.',true);
    sourceImage=image;$('[data-opt-source]').src=sourceUrl;$('[data-opt-original]').textContent=readable(file.size);
    const transparent=detectTransparency(image);note.textContent=`${image.naturalWidth} × ${image.naturalHeight}${transparent?' · Transparency detected. WebP preserves it. JPEG uses white.':''}`;
    await render();
  }
  input.onchange=()=>select(input.files?.[0]);
  quality.oninput=()=>{qualityValue.textContent=quality.value+'%';render()};format.onchange=render;edge.onchange=render;
  download.onclick=()=>{if(!resultBlob)return;const a=document.createElement('a');a.href=resultUrl;a.download=outputName();a.click()};
  upload.onclick=async()=>{
    if(!resultBlob)return;upload.disabled=download.disabled=true;message('Uploading a new media asset…');
    try{const response=await fetch('/api/admin/media/upload',{method:'POST',credentials:'include',headers:{'Content-Type':resultBlob.type,'X-Filename':encodeURIComponent(outputName())},body:resultBlob});const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Upload failed.');message('New optimized asset uploaded. The original is unchanged.');onUploaded?.(data);window.dispatchEvent(new CustomEvent('media-optimizer:uploaded',{detail:data}));}
    catch(error){message(error.message||'Upload failed.',true);upload.disabled=download.disabled=false}
  };
  dialog.addEventListener('close',()=>{clear();lastFocus?.focus?.()});dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  window.MediaOptimizer={open(options={}){lastFocus=document.activeElement;onUploaded=typeof options.onUploaded==='function'?options.onUploaded:null;clear();dialog.showModal();input.focus();if(options.file)select(options.file)},close(){dialog.close()}};
})();
