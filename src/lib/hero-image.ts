import { escapeHtml } from './seo.js';

export function renderHeroImage(html:string, settings:{heroConfig:unknown;heroImage:string|null}|null, optimize:boolean) {
  const config=settings?.heroConfig;
  const desktop=config && typeof config==='object' && 'desktopImage' in config ? config.desktopImage : null;
  const source=typeof desktop==='string' && desktop.trim() ? desktop.trim() : settings?.heroImage?.trim();
  if(!source || !/^https:\/\//i.test(source) || /[\s\\]/.test(source))return html;
  let url:URL;
  try { url=new URL(source); } catch {return html}
  if(url.username || url.password || url.search || url.hash ||
    url.host!=='mlu9eh7wzxfdj4wf.public.blob.vercel-storage.com' ||
    !/^\/portfolio\/[\w./%-]+\.(png|jpe?g|webp)$/i.test(url.pathname))return html;

  // The preload and the visible image must select the exact same resource.
  const variants=[640,1080,1600].map(width=>
    '/_vercel/image?url='+encodeURIComponent(source)+'&w='+width+'&q=80 '+width+'w'
  ).join(', ');
  const sizes='(max-width: 950px) 100vw, 70vw';
  const attributes=(prefix:string)=>optimize
    ? ' '+prefix+'srcset="'+escapeHtml(variants)+'" '+prefix+'sizes="'+sizes+'"' : '';
  return html.replace('href="assets/hero-portrait.webp"',()=> 'href="'+escapeHtml(source)+'"'+attributes('image'))
    .replace('src="assets/hero-portrait.webp"',()=> 'src="'+escapeHtml(source)+'"'+attributes(''));
}
