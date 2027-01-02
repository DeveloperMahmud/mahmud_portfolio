import { db } from './db.js';
import { productionOrigin } from './origin.js';

export const escapeHtml=(value:unknown)=>String(value??'').replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':'&quot;',"'":'&#39;'}[char]!));
export const absolute=(value?:string|null,origin=productionOrigin())=>{if(!value)return '';try{return new URL(value,origin).href}catch{return ''}};
export async function seoContext(){const [settings,entity]=await Promise.all([db.seoSettings.findFirst().catch(()=>null),db.entityProfile.findFirst().catch(()=>null)]);const origin=(settings?.canonicalOrigin&&/^https?:\/\//.test(settings.canonicalOrigin)?settings.canonicalOrigin:productionOrigin()).replace(/\/$/,'');return{settings,entity,origin,personId:`${origin}/#${entity?.stableIdentifier||'person'}`,websiteId:`${origin}/#website`}}
export function socialImage(ctx:{origin:string;settings:{defaultOgImage?:string|null}|null},...candidates:(string|null|undefined)[]){
  for(const candidate of [...candidates,ctx.settings?.defaultOgImage]){
    const value=typeof candidate==='string'?candidate.trim():'';
    if(!value || /[\\\x00-\x1f]/.test(value) || value.startsWith('//'))continue;
    try{
      const url=new URL(value,ctx.origin);
      if(!['https:','http:'].includes(url.protocol)||url.username||url.password)continue;
      if(!url.pathname || url.pathname.endsWith('/') || /\.svgz?$/i.test(url.pathname))continue;
      if(/^\/(admin|api\/admin|share|preview|creative-review|client-portal-admin)([./]|$)/i.test(url.pathname))continue;
      return url.href;
    }catch{continue}
  }
  return absolute('/assets/portfolio-share.jpg',ctx.origin);
}
export function robotsText(origin:string,config:Record<string,unknown>){
  const excluded=['/admin.html','/client-portal-admin.html','/creative-review.html','/api/','/share/','/preview/'];
  const group=(agent:string,allow:boolean)=>[
    'User-agent: '+agent,
    ...(allow?['Allow: /',...excluded.map(route=>'Disallow: '+route)]:['Disallow: /']),
    ''
  ];
  return [
    ...group('*',config.googlebot!==false),
    ...group('OAI-SearchBot',config.oaiSearchBot!==false),
    ...group('GPTBot',config.gptBot===true),
    ...group('Bingbot',config.bingbot!==false),
    ...(typeof config.claudeSearch==='boolean'?group('Claude-SearchBot',config.claudeSearch):[]),
    ...(typeof config.perplexity==='boolean'?group('PerplexityBot',config.perplexity):[]),
    'Sitemap: '+origin+'/sitemap.xml',''
  ].join('\n');
}
export function jsonLd(value:unknown){return `<script type="application/ld+json">${JSON.stringify(value).replace(/</g,'\\u003c')}</script>`}
export function metadataHtml(input:{title:string;description:string;canonical:string;image?:string|null;ogTitle?:string|null;ogDescription?:string|null;type?:string;noIndex?:boolean;noFollow?:boolean;twitterCard?:string;verification?:{google?:string|null;bing?:string|null};jsonLd?:unknown[]}){const robots=`${input.noIndex?'noindex':'index'},${input.noFollow?'nofollow':'follow'}`;const image=input.image||'';return `<title>${escapeHtml(input.title)}</title><meta name="description" content="${escapeHtml(input.description)}"><link rel="canonical" href="${escapeHtml(input.canonical)}"><meta name="robots" content="${robots}"><meta property="og:type" content="${escapeHtml(input.type||'website')}"><meta property="og:title" content="${escapeHtml(input.ogTitle||input.title)}"><meta property="og:description" content="${escapeHtml(input.ogDescription||input.description)}"><meta property="og:url" content="${escapeHtml(input.canonical)}">${image?`<meta property="og:image" content="${escapeHtml(image)}">`:''}<meta name="twitter:card" content="${escapeHtml(input.twitterCard||'summary_large_image')}"><meta name="twitter:title" content="${escapeHtml(input.ogTitle||input.title)}"><meta name="twitter:description" content="${escapeHtml(input.ogDescription||input.description)}">${image?`<meta name="twitter:image" content="${escapeHtml(image)}">`:''}${input.verification?.google?`<meta name="google-site-verification" content="${escapeHtml(input.verification.google)}">`:''}${input.verification?.bing?`<meta name="msvalidate.01" content="${escapeHtml(input.verification.bing)}">`:''}${(input.jsonLd||[]).map(jsonLd).join('')}`}
export function replaceHead(html:string,metadata:string){return html.replace(/<title>.*?<\/title>/i,'').replace(/<meta name="description"[^>]*>/i,'').replace(/<link rel="canonical"[^>]*>/i,'').replace(/<meta (?:property|name)="(?:og:[^"]+|twitter:[^"]+|robots|google-site-verification|msvalidate\.01)"[^>]*>/gi,'').replace('</head>',()=>`${metadata}</head>`)}
export const cleanPath=(value:string)=>{try{const u=new URL(value,'https://example.invalid');return('/'+u.pathname).replace(/\/{2,}/g,'/').replace(/\/$/,'')||'/'}catch{return'/'}};

export function seoAuditFilters(now = new Date()) {
  // Moving an item to Trash retains its publication status for restoration.
  const content = {
    status: 'PUBLISHED' as const,
    deletedAt: null,
    OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }]
  };
  return { content, projects: { ...content, visibility: 'PUBLIC' as const, clientOnly: false } };
}
