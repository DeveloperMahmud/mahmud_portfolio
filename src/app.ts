import {measure} from './lib/hosting.js';
import hostingAdmin from './lib/hosting-admin.js';
import {discoveryInfo,discoverySchema,type Discovery} from './lib/discovery.js';
import {homeStyles} from './lib/home-styles.js';
import { renderHeroImage } from './lib/hero-image.js';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs/promises';
import {runDailyCare} from './lib/scheduled-care.js';
import cmsAi from './routes/cms-ai.js';
import auth from './routes/auth.js';
import publicRoutes from './routes/public.js';
import admin from './routes/admin.js';
import content from './routes/content.js';
import maintenance from './routes/maintenance.js';
import seo from './routes/seo.js';
import operations from './routes/operations.js';
import pageStudio from './routes/page-studio.js';
import creativeToolsAdmin from './routes/creative-tools-admin.js';
import reviewWorkspaces from './routes/review-workspaces.js';
import publicReviews from './routes/public-reviews.js';
import pageStudioPublic, { publicStudioEnabled, sendStudioPage } from './routes/page-studio-public.js';
import { publicAnalytics, adminAnalytics } from './routes/analytics.js';
import { db, retryConnectionRead } from './lib/db.js';
import { allowedOrigins, productionOrigin } from './lib/origin.js';
import { robotsText, socialImage, absolute, metadataHtml, replaceHead, seoContext } from './lib/seo.js';
import { captureIncident } from './lib/monitoring.js';
import { validateEnvironment } from './lib/env.js';
import { featureEnabled, parseFeatureFlags } from './lib/feature-flags.js';
import { requireAuth } from './lib/auth.js';
import { activeSession, readSession, sessionMatchesAccount } from './lib/auth.js';
import { enforceAdminAccess } from './lib/rbac.js';
import { readAdminSecurity } from './lib/admin-security.js';
import { publishedCreativeTool } from './lib/creative-tools.js';
import { Prisma } from '@prisma/client';
import { parseStudioConfig, resolveService, studioServiceRoute, studioServiceRoutes } from './lib/studio.js';
import { parsePresentationConfig, type PresentationMode } from './lib/presentation.js';

import { publicApiSnapshot } from './lib/api-snapshot.js';
validateEnvironment();
const app=express(),frontend=path.resolve(process.cwd(),'portfolio');
app.use('/api/public', publicApiSnapshot.measure);
app.set('trust proxy',1);app.use(helmet({crossOriginResourcePolicy:false,contentSecurityPolicy:false}));app.use(cors({origin(origin,callback){if(!origin||allowedOrigins().has(origin))return callback(null,true);callback(new Error('Origin is not allowed'))},credentials:true}));app.use(express.json({limit:'2mb'}));app.use(cookieParser());app.use(morgan('tiny',{skip:req=>req.path.startsWith('/share/')||req.path.startsWith('/api/public/share/')}));
if(process.env.VERCEL_ENV==='preview')app.use((_req,res,next)=>{res.set('X-Robots-Tag','noindex, nofollow');next()});
app.use('/api/auth/login',rateLimit({windowMs:15*60*1000,limit:8,standardHeaders:'draft-8',legacyHeaders:false}));app.use('/api/auth/forgot-password',rateLimit({windowMs:30*60*1000,limit:4,standardHeaders:'draft-8',legacyHeaders:false}));app.use('/api/auth/reset-password',rateLimit({windowMs:30*60*1000,limit:8,standardHeaders:'draft-8',legacyHeaders:false}));
app.use('/api/auth/activity',rateLimit({windowMs:60_000,limit:30,standardHeaders:'draft-8',legacyHeaders:false}));
app.use(['/api/admin/operations/backups/restore','/api/admin/maintenance/restore'],rateLimit({windowMs:15*60_000,limit:8,standardHeaders:'draft-8',legacyHeaders:false}));
app.use('/api/auth',rateLimit({skip:req=>/^\/activity\/?$/i.test(req.path),windowMs:15*60*1000,limit:20,standardHeaders:'draft-8',legacyHeaders:false}));app.use('/api/public/assistant',rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:'draft-8',legacyHeaders:false}));app.use('/api/public/inquiries',rateLimit({windowMs:15*60*1000,limit:8,standardHeaders:'draft-8',legacyHeaders:false}));app.use('/api/public/errors',rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:'draft-8',legacyHeaders:false}));app.use('/api/public/reviews',rateLimit({windowMs:15*60*1000,limit:40,standardHeaders:'draft-8',legacyHeaders:false}));app.use('/api/public/share',rateLimit({windowMs:15*60*1000,limit:24,standardHeaders:'draft-8',legacyHeaders:false}));app.use('/api/analytics/events',rateLimit({windowMs:15*60*1000,limit:180,standardHeaders:'draft-8',legacyHeaders:false}));app.use('/api/admin/operations',rateLimit({windowMs:15*60*1000,limit:90,standardHeaders:'draft-8',legacyHeaders:false}));
app.use(['/api/admin','/api/auth'],(req,res,next)=>{if(['GET','HEAD','OPTIONS'].includes(req.method))return next();const origin=req.get('origin');if(origin&&!allowedOrigins().has(origin))return res.status(403).json({error:'Cross-site request blocked'});next()});
app.use(measure);
app.get('/api/cron/daily-care',rateLimit({windowMs:60000,limit:10}),runDailyCare);
app.use('/api/admin',requireAuth,enforceAdminAccess);
app.use('/api/admin/seo/discovery',rateLimit({windowMs:15*60*1000,limit:120,standardHeaders:'draft-8',legacyHeaders:false}));
app.get('/api/admin/seo/discovery',async(_req,res)=>{
  res.set('Cache-Control','private, no-store').json({...await buildDiscovery(),enabled:await featureEnabled('llmsTxt')});
});
app.post('/api/admin/seo/discovery/:action',async(req,res)=>{
  res.set('Cache-Control','private, no-store');
  const parsed=discoverySchema.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Review your introduction, career goals and selection.'});
  const info=await buildDiscovery(parsed.data);
  if(req.params.action==='preview')return res.json({text:info.text});
  if(req.params.action!=='save')return res.sendStatus(404);
  if(res.locals.user?.role!=='ADMIN')return res.sendStatus(403);
  const data={service:'AI discovery',status:'SAVED',metadata:parsed.data,checkedAt:new Date()};
  const id='discovery-settings';
  await db.$transaction([
    db.systemCheck.upsert({where:{id},create:{id,...data},update:data}),
    db.activityLog.create({data:{action:'DISCOVERY_UPDATE',entity:'SEO',entityId:id,label:'AI discovery settings saved'}})
  ]);
  res.json({text:info.text});
});
app.use('/api/admin/operations/hosting',hostingAdmin);
app.use('/api/admin/ai-content',cmsAi);
const health=(_req:express.Request,res:express.Response)=>res.json({ok:true,service:'mahmudul-portfolio-v8',time:new Date().toISOString()});app.get('/api/health',health);app.get('/health',health);app.get('/:key.txt',(req,res,next)=>{const key=process.env.INDEXNOW_KEY?.trim();if(key&&req.params.key===key)return res.type('text/plain').send(key);next()});
app.get('/robots.txt',async(_req,res)=>{
  res.type('text/plain');
  if(process.env.VERCEL_ENV==='preview')return res.send('User-agent: *\nDisallow: /\n');
  const settings=await db.seoSettings.findFirst({select:{canonicalOrigin:true,crawlerConfig:true}}).catch(()=>null);
  const origin=(settings?.canonicalOrigin&&/^https?:\/\//.test(settings.canonicalOrigin)?settings.canonicalOrigin:productionOrigin()).replace(/\/$/,'');
  res.send(robotsText(origin,(settings?.crawlerConfig||{}) as Record<string,unknown>));
});
app.get('/sitemap.xml',async(_req,res)=>{
  const origin=(await seoContext()).origin,now=new Date(),urls:{loc:string;lastmod?:Date}[]=[{loc:`${origin}/`},{loc:`${origin}/work.html`},{loc:`${origin}/blog.html`},{loc:`${origin}/hire`},{loc:`${origin}/studio`},{loc:`${origin}/services`},{loc:`${origin}/creative-lab`}];
  try{
    const projects=await db.project.findMany({where:{deletedAt:null,status:'PUBLISHED',visibility:'PUBLIC',clientOnly:false,noIndex:false,includeSitemap:true,OR:[{scheduledAt:null},{scheduledAt:{lte:now}}]},select:{slug:true,updatedAt:true,publicModifiedAt:true,canonicalUrl:true}});
    urls.push(...projects.map(x=>({loc:x.canonicalUrl||`${origin}/work/${encodeURIComponent(x.slug)}`,lastmod:x.publicModifiedAt||x.updatedAt})));
    const articles=await db.content.findMany({where:{deletedAt:null,status:'PUBLISHED',noIndex:false,includeSitemap:true,OR:[{scheduledAt:null},{scheduledAt:{lte:now}}]},select:{slug:true,updatedAt:true,publicModifiedAt:true,canonicalUrl:true}});
    urls.push(...articles.map(x=>({loc:x.canonicalUrl||`${origin}/journal/${encodeURIComponent(x.slug)}`,lastmod:x.publicModifiedAt||x.updatedAt})));
  }catch{}
  try{
    const tools=await db.creativeTool.findMany({where:{deletedAt:null,status:'PUBLISHED',publishedSlug:{not:null},publishedSnapshot:{not:Prisma.JsonNull}},select:{publishedSnapshot:true,visibility:true,visible:true,scheduledAt:true,updatedAt:true,publicModifiedAt:true}});
    urls.push(...tools.flatMap(row=>{const published=publishedCreativeTool(row.publishedSnapshot,row,now);if(!published?.eligible||published.visibility!=='PUBLIC'||published.tool.seo.noIndex||!published.tool.seo.includeSitemap)return[];return[{loc:published.tool.seo.canonicalUrl||`${origin}/creative-lab/${encodeURIComponent(published.tool.publishedSlug)}`,lastmod:row.publicModifiedAt||row.updatedAt}]}));
  }catch{}
  try{const settings=await retryConnectionRead(()=>db.siteSettings.findFirst({select:{aboutConfig:true}})),studio=parseStudioConfig(settings?.aboutConfig),published=new Set(studio.services.filter(x=>x.isPublished).map(x=>x.serviceId));urls.push(...studioServiceRoutes.filter(route=>published.has(route.serviceId)).filter(route=>resolveService(studio,route)?.isPublished).map(route=>({loc:`${origin}/services/${encodeURIComponent(route.slug)}`})))}catch{}
  try{if(await publicStudioEnabled()){const pages=await db.customPage.findMany({where:{deletedAt:null,status:'PUBLISHED',publishedPath:{not:null}},select:{publishedPath:true,publishedSnapshot:true,updatedAt:true,publicModifiedAt:true}});urls.push(...pages.flatMap(x=>{const snapshot=x.publishedSnapshot as any,scheduled=snapshot?.scheduledAt?new Date(snapshot.scheduledAt).getTime():0;if(!snapshot||snapshot.visibility!=='PUBLIC'||snapshot.noIndex||snapshot.includeSitemap===false||scheduled>now.getTime())return[];return[{loc:snapshot.canonicalUrl||`${origin}${x.publishedPath}`,lastmod:x.publicModifiedAt||x.updatedAt}]}))}}catch{}
  const unique=[...new Map(urls.filter(({loc})=>{try{const u=new URL(loc);return u.origin===new URL(origin).origin&&!u.username&&!u.password&&!u.hash&&!/^\/(admin|api|share|preview|creative-review|client-portal-admin)([./]|$)/i.test(u.pathname)}catch{return false}}).map(item=>[item.loc,item])).values()],xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+unique.map(x=>`<url><loc>${x.loc.replace(/&/g,'&amp;')}</loc>${x.lastmod?`<lastmod>${x.lastmod.toISOString()}</lastmod>`:''}</url>`).join('')+'</urlset>';
  res.type('application/xml').send(xml);
});
app.use('/api/auth',auth);app.use('/api/public/reviews',publicReviews);app.use('/api/public',publicRoutes);app.use('/api/analytics',publicAnalytics);app.use('/api/admin/creative-tools',creativeToolsAdmin);app.use('/api/admin/review-workspaces',reviewWorkspaces);app.use('/api/admin',admin);app.use('/api/admin/analytics',adminAnalytics);app.use('/api/admin/seo',rateLimit({windowMs:15*60*1000,limit:120,standardHeaders:'draft-8',legacyHeaders:false}),seo);app.use('/api/admin/maintenance',maintenance);app.use('/api/admin/operations',operations);app.use('/api/admin/page-studio',rateLimit({windowMs:15*60*1000,limit:240,standardHeaders:'draft-8',legacyHeaders:false}),pageStudio);app.use('/api/public/page-studio',pageStudioPublic);app.use('/api',content);
app.use(async(req,res,next)=>{
  if(req.method!=='GET'&&req.method!=='HEAD')return next();
  // Only the exact canonical filename can enter the public file handler.
  try{
    const normalized=path.posix.normalize(decodeURIComponent(req.path).replaceAll('\\','/')).toLowerCase();
    if(normalized==='/admin.html'&&req.path!=='/admin.html')return res.sendStatus(404);
  }catch{return res.sendStatus(400);}
  const adminHeaders={'X-Robots-Tag':'noindex,nofollow,noarchive','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
  try{
    const config=await readAdminSecurity();
    if(req.path===`${config.adminPath}/`)return res.redirect(308,config.adminPath);
    if(req.path===config.adminPath){
      res.set(adminHeaders);
      return res.sendFile(path.join(frontend,'admin.html'));
    }
    if(['/admin','/admin/'].includes(req.path))return res.status(404).sendFile(path.join(frontend,'404.html'));
    if(req.path==='/admin.html'&&config.hideCanonicalAdmin){
      res.set(adminHeaders);
      const session=readSession(req);
      const account=session&&await db.user.findUnique({where:{id:session.sub},select:{active:true,updatedAt:true}});
      if(!session||!sessionMatchesAccount(session,account)||!await activeSession(session.sid,session.sub))return res.status(404).sendFile(path.join(frontend,'404.html'));
      return res.redirect(302,config.adminPath);
    }
    if(req.path==='/admin.html')res.set(adminHeaders);
    next();
  }catch(error){
    if(req.path==='/admin.html')return next(error);
    next();
  }
});
app.get('/share/:token',(_req,res)=>res.set({'X-Robots-Tag':'noindex,nofollow,noarchive','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}).sendFile(path.join(frontend,'share.html')));
app.get('/client-portal-admin.html',(_req,res)=>res.set({'X-Robots-Tag':'noindex,nofollow,noarchive','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}).sendFile(path.join(frontend,'client-portal-admin.html')));
app.get('/creative-review.html',(_req,res)=>res.set({'X-Robots-Tag':'noindex,nofollow,noarchive','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}).sendFile(path.join(frontend,'creative-review.html')));
app.get('/preview/:token',(_req,res)=>res.set({'X-Robots-Tag':'noindex,nofollow,noarchive','Cache-Control':'private, no-store'}).sendFile(path.join(frontend,'preview.html')));
app.use(async(req,res,next)=>{if(/\.(?:js|css|woff2?)$/i.test(req.path)||req.path.startsWith('/api/')||['/robots.txt','/sitemap.xml','/health'].includes(req.path))return next();try{const rule=await db.redirectRule.findUnique({where:{sourcePath:req.path}});if(rule?.enabled){void db.redirectRule.update({where:{id:rule.id},data:{hitCount:{increment:1}}}).catch(()=>{});return res.redirect(rule.statusCode,rule.destination)}}catch{}next()});
// Share the same immutable files across requests in a production instance.
let styleBundle: ReturnType<typeof homeStyles> | undefined;
function readStyles(){
  return styleBundle ??= homeStyles(frontend).catch(error=>{styleBundle=undefined; throw error});
}
app.get('/home-delivery.css',async(req,res)=>{
  const {css,version}=await readStyles();
  res.set('Cache-Control',req.query.v===version?'public, max-age=31536000, immutable':'no-store').type('css').send(css);
});
async function staticSeo(file:string,input:{title:string;description:string;route:string}){const [ctx,source,hero]=await Promise.all([
    seoContext(),file==='index.html'&&(process.env.NODE_ENV==='production'||process.env.VERCEL==='1')
      ?readStyles().then(b=>b.template).catch(()=>fs.readFile(path.join(frontend,file),'utf8'))
      :fs.readFile(path.join(frontend,file),'utf8'),
    ['index.html','work.html','blog.html'].includes(file)?retryConnectionRead(()=>db.siteSettings.findFirst({select:{heroConfig:file==='index.html',heroImage:file==='index.html',featureFlags:true}})).catch(()=>null):null
  ]);
  const optimized=parseFeatureFlags(hero?.featureFlags).imageOptimization;
  const template=optimized?source:source.replace('<html ','<html data-original-images ');
  const html=hero&&file==='index.html'?renderHeroImage(template,hero,optimized&&process.env.VERCEL==='1'):template;
  const title=input.route==='/'&&ctx.settings?.defaultTitle?ctx.settings.defaultTitle:input.title,description=input.route==='/'&&ctx.settings?.defaultDescription?ctx.settings.defaultDescription:input.description,image=socialImage(ctx);
  const graph=[{"@type":"WebSite","@id":ctx.websiteId,url:`${ctx.origin}/`,name:ctx.settings?.siteName||'Mahmudul Hassan',inLanguage:ctx.settings?.siteLanguage||'en',publisher:{"@id":ctx.personId}},{"@type":"Person","@id":ctx.personId,name:ctx.entity?.publicName||'Mahmudul Hassan',alternateName:ctx.entity?.alternateName||undefined,jobTitle:ctx.entity?.professionalTitle||'Amazon & E-commerce Creative Designer',description:ctx.entity?.shortBio||'Mahmudul Hassan designs Amazon listing images, Premium A+ Content, brand identities, websites and motion graphics.',image:absolute(ctx.entity?.portrait,ctx.origin)||undefined,url:absolute(ctx.entity?.profilePath||'/#about',ctx.origin),sameAs:ctx.entity?.socialProfiles||[]}];
  const profilePage={'@type':'ProfilePage','@id':ctx.origin+'/hire#profile',url:ctx.origin+'/hire',mainEntity:{'@id':ctx.personId}};
  if(file==='hire.html')Object.assign(graph[1],{knowsAbout:['Amazon A+ Content','E-commerce design','Brand identity','WordPress','Motion graphics']});
  return replaceHead(html,metadataHtml({title,description,canonical:`${ctx.origin}${input.route}`,image,twitterCard:ctx.settings?.twitterCard,verification:{google:ctx.settings?.googleVerification||process.env.GOOGLE_SITE_VERIFICATION,bing:ctx.settings?.bingVerification||process.env.BING_SITE_VERIFICATION},jsonLd:[{"@context":"https://schema.org","@graph":file==='hire.html'?[...graph,profilePage]:graph}]}))}
app.get('/',async(_req,res,next)=>{try{res.type('html').send(await staticSeo('index.html',{title:'Mahmudul Hassan — Amazon & E-commerce Creative Designer',description:'Portfolio of Mahmudul Hassan, a visual and e-commerce designer specializing in Amazon creative, branding and digital experiences.',route:'/'}))}catch(e){next(e)}});
// Keep shared archive filters and legacy article links when using short URLs.
app.get(['/work','/journal'],(req,res)=>{
  const target=req.path.replace(/\/$/,'').toLowerCase()==='/work'?'/work.html':'/blog.html';
  const query=req.originalUrl.indexOf('?');
  res.redirect(301,target+(query<0?'':req.originalUrl.slice(query)));
});
app.get('/work.html',async(_req,res,next)=>{try{res.type('html').send(await staticSeo('work.html',{title:'Selected Work — Mahmudul Hassan',description:'Browse selected branding, e-commerce, Amazon, digital and motion design projects by Mahmudul Hassan.',route:'/work.html'}))}catch(e){next(e)}});
app.get('/blog.html',async(req,res,next)=>{if(typeof req.query.slug==='string')return res.redirect(301,`/journal/${encodeURIComponent(req.query.slug)}`);try{res.type('html').send(await staticSeo('blog.html',{title:'Journal — Mahmudul Hassan',description:'Articles on design, Amazon creative, visual communication and the thinking behind the work.',route:'/blog.html'}))}catch(e){next(e)}});
app.get('/hire',async(_req,res,next)=>{try{res.type('html').send(await staticSeo('hire.html',{title:'Hire Mahmudul Hassan — Amazon & E-commerce Designer',description:'A focused recruiter view of Mahmudul Hassan’s commercial design work, creative systems, process and professional capabilities.',route:'/hire'}))}catch(e){next(e)}});
app.get('/studio',async(_req,res,next)=>{try{res.type('html').send(await staticSeo('studio.html',{title:'Creative Studio — Mahmudul Hassan',description:'Explore Amazon creative, brand systems and digital design services for products, brands and agencies.',route:'/studio'}))}catch(e){next(e)}});
async function sendPresentation(mode:PresentationMode,res:express.Response,next:express.NextFunction){try{const settings=await retryConnectionRead(()=>db.siteSettings.findFirst({select:{aboutConfig:true}})),config=parsePresentationConfig(settings?.aboutConfig)[mode];if(!config.enabled)return res.status(404).sendFile(path.join(frontend,'404.html'));const ctx=await seoContext(),route=mode==='recruiter'?'/hire/presentation':'/studio/presentation',canonical=`${ctx.origin}${route}`;let html=await fs.readFile(path.join(frontend,'presentation.html'),'utf8');html=replaceHead(html,metadataHtml({title:`${config.title} — ${ctx.settings?.siteName||'Mahmudul Hassan'}`,description:config.subtitle,canonical,image:socialImage(ctx),noIndex:config.noIndex,noFollow:false,twitterCard:ctx.settings?.twitterCard,jsonLd:[{"@context":"https://schema.org","@type":"PresentationDigitalDocument",name:config.title,description:config.subtitle,url:canonical,creator:{"@id":ctx.personId}}]}));if(config.noIndex)res.set('X-Robots-Tag','noindex,follow');res.type('html').send(html)}catch(error){next(error)}}
app.get('/hire/presentation',(_req,res,next)=>sendPresentation('recruiter',res,next));
app.get('/studio/presentation',(_req,res,next)=>sendPresentation('client',res,next));
app.get('/services',async(_req,res,next)=>{try{res.type('html').send(await staticSeo('services.html',{title:'Creative Services — Mahmudul Hassan',description:'Explore published creative services, process and selected work.',route:'/services'}))}catch(e){next(e)}});
app.get('/services/amazon-creative',(_req,res)=>res.redirect(301,'/services/amazon-ecommerce'));
app.get('/services/:slug',async(req,res,next)=>{try{const route=studioServiceRoute(String(req.params.slug||''));if(!route)return res.status(404).sendFile(path.join(frontend,'404.html'));const settings=await retryConnectionRead(()=>db.siteSettings.findFirst({select:{aboutConfig:true}})),config=parseStudioConfig(settings?.aboutConfig),service=resolveService(config,route);if(!service?.isPublished)return res.status(404).sendFile(path.join(frontend,'404.html'));const ctx=await seoContext(),canonical=`${ctx.origin}/services/${route.slug}`;let html=await fs.readFile(path.join(frontend,'service.html'),'utf8');html=replaceHead(html,metadataHtml({title:`${service.title} — ${ctx.settings?.siteName||'Mahmudul Hassan'}`,description:(service.summary||route.seoDescription).slice(0,300),canonical,image:socialImage(ctx),twitterCard:ctx.settings?.twitterCard,jsonLd:[{"@context":"https://schema.org","@type":"Service",name:service.title,description:service.summary,url:canonical,provider:{"@id":ctx.personId}}]}));res.type('html').send(html)}catch(e){next(e)}});
app.get('/creative-lab',async(_req,res,next)=>{try{res.type('html').send(await staticSeo('creative-lab.html',{title:'Creative Lab — Mahmudul Hassan',description:'Explore honest concept demos and creative workflow tools for Amazon, e-commerce, brand systems, design QA and delivery.',route:'/creative-lab'}))}catch(e){next(e)}});
async function sendCreativeToolPage(req:express.Request,res:express.Response,next:express.NextFunction,demo=false){try{const slug=String(req.params.slug||''),now=new Date(),row=await db.creativeTool.findFirst({where:{deletedAt:null,status:'PUBLISHED',publishedSlug:slug,publishedSnapshot:{not:Prisma.JsonNull}},select:{publishedSnapshot:true,visibility:true,visible:true,scheduledAt:true}}),published=row?publishedCreativeTool(row.publishedSnapshot,row,now):null,tool=published?.tool;if(!published?.eligible||!['PUBLIC','UNLISTED'].includes(published.visibility)||!tool)return res.status(404).sendFile(path.join(frontend,'404.html'));const ctx=await seoContext(),route=`/creative-lab/${encodeURIComponent(tool.publishedSlug)}${demo?'/demo':''}`,canonical=demo?`${ctx.origin}${route}`:(tool.seo.canonicalUrl||`${ctx.origin}${route}`),image=socialImage(ctx,tool.seo.ogImage,tool.coverImage),title=demo?`${tool.title} Concept Demo — Creative Lab`:(tool.seo.title||`${tool.title} — Creative Lab`),description=(tool.seo.description||tool.shortDescription||tool.problemStatement||'Creative Lab tool concept.').slice(0,300),noIndex=demo||published.visibility==='UNLISTED'||tool.seo.noIndex;let html=await fs.readFile(path.join(frontend,'creative-tool.html'),'utf8');const schema={"@context":"https://schema.org","@type":"CreativeWork",name:tool.title,description,url:canonical,isPartOf:{"@id":`${ctx.origin}/#website`},creator:{"@id":ctx.personId}};html=replaceHead(html,metadataHtml({title,description,canonical,image,noIndex,noFollow:demo?false:tool.seo.noFollow,type:'article',twitterCard:ctx.settings?.twitterCard,jsonLd:[schema]}));if(noIndex)res.set('X-Robots-Tag','noindex,follow');return res.type('html').send(html)}catch(error){next(error)}}
app.get('/creative-lab/:slug/demo',(req,res,next)=>sendCreativeToolPage(req,res,next,true));
app.get('/creative-lab/:slug',(req,res,next)=>sendCreativeToolPage(req,res,next,false));
app.get('/project.html',(req,res)=>{const slug=typeof req.query.slug==='string'?req.query.slug.trim():'';return res.redirect(301,slug?`/work/${encodeURIComponent(slug)}`:'/work.html')});
function detailBreadcrumb(origin:string,archive:'work'|'blog',title:string,url:string){
  return {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
    {'@type':'ListItem',position:1,name:'Home',item:origin+'/'},
    {'@type':'ListItem',position:2,name:archive==='work'?'Work':'Journal',item:origin+'/'+archive+'.html'},
    {'@type':'ListItem',position:3,name:title,item:url}
  ]};
}
app.get('/work/:slug',async(req,res,next)=>{try{const ctx=await seoContext(),slug=Array.isArray(req.params.slug)?req.params.slug[0]:req.params.slug,now=new Date(),project=await db.project.findFirst({where:{deletedAt:null,slug,status:'PUBLISHED',visibility:'PUBLIC',clientOnly:false,OR:[{scheduledAt:null},{scheduledAt:{lte:now}}]}});if(!project)return res.status(404).sendFile(path.join(frontend,'404.html'));let html=await fs.readFile(path.join(frontend,'project.html'),'utf8');const title=project.seoTitle||`${project.title} — ${ctx.settings?.siteName||'Mahmudul Hassan'}`,description=(project.seoDescription||project.description||'Project case study by Mahmudul Hassan.').slice(0,300),image=socialImage(ctx,project.ogImage,project.coverImage),canonical=project.canonicalUrl||`${ctx.origin}/work/${encodeURIComponent(project.slug)}`,schema={"@context":"https://schema.org","@type":"CreativeWork","@id":`${canonical}#creativework`,name:project.title,headline:project.projectSubtitle||undefined,description,image:image||undefined,dateModified:(project.publicModifiedAt||project.updatedAt).toISOString(),creator:{"@id":ctx.personId},url:canonical};html=replaceHead(html,metadataHtml({title,description,canonical,image,ogTitle:project.ogTitle,ogDescription:project.ogDescription,type:'article',noIndex:project.noIndex,noFollow:project.noFollow,twitterCard:ctx.settings?.twitterCard,jsonLd:[schema,detailBreadcrumb(ctx.origin,'work',project.title,canonical)]}));res.type('html').send(html)}catch(e){next(e)}});
app.get('/journal/:slug',async(req,res,next)=>{try{const ctx=await seoContext(),slug=Array.isArray(req.params.slug)?req.params.slug[0]:req.params.slug,article=await db.content.findFirst({where:{deletedAt:null,slug,status:'PUBLISHED',OR:[{scheduledAt:null},{scheduledAt:{lte:new Date()}}]}});if(!article)return res.status(404).sendFile(path.join(frontend,'404.html'));let html=await fs.readFile(path.join(frontend,'blog.html'),'utf8');const title=article.seoTitle||`${article.title} — ${ctx.settings?.siteName||'Mahmudul Hassan'}`,description=(article.seoDescription||article.excerpt||article.body.slice(0,300)).slice(0,300),image=socialImage(ctx,article.ogImage,article.coverImage),canonical=article.canonicalUrl||`${ctx.origin}/journal/${encodeURIComponent(article.slug)}`,schema={"@context":"https://schema.org","@type":"BlogPosting","@id":`${canonical}#article`,headline:article.title,description,image:image||undefined,datePublished:article.publishedAt?.toISOString(),dateModified:(article.publicModifiedAt||article.updatedAt).toISOString(),author:{"@id":ctx.personId},mainEntityOfPage:canonical};html=replaceHead(html,metadataHtml({title,description,canonical,image,ogTitle:article.ogTitle,ogDescription:article.ogDescription,type:'article',noIndex:article.noIndex,noFollow:article.noFollow,twitterCard:ctx.settings?.twitterCard,jsonLd:[schema,detailBreadcrumb(ctx.origin,'blog',article.title,canonical)]}));res.type('html').send(html)}catch(e){next(e)}});
app.get('/pages/:slug',sendStudioPage);
app.use(async(req,res,next)=>{if(req.method!=='GET'||req.path.includes('.')||req.path.startsWith('/api/'))return next();return sendStudioPage(req,res,next)});
app.get('/llms.txt',async(_req,res)=>{
  if(process.env.VERCEL_ENV==='preview'||!await featureEnabled('llmsTxt'))return res.set('Cache-Control','no-store').status(404).type('text').send('Not enabled');
  const {text}=await buildDiscovery();
  res.set('Cache-Control','public, max-age=0, must-revalidate').type('text/plain').send(text);
});
async function buildDiscovery(draft?:Discovery){
  const ctx=await seoContext(),now=new Date(),[projects,articles,toolRows]=await Promise.all([
    db.project.findMany({where:{deletedAt:null,status:'PUBLISHED',visibility:'PUBLIC',clientOnly:false,noIndex:false,includeSitemap:true,OR:[{scheduledAt:null},{scheduledAt:{lte:now}}]},select:{title:true,slug:true,description:true}}),
    db.content.findMany({where:{deletedAt:null,status:'PUBLISHED',noIndex:false,includeSitemap:true,OR:[{scheduledAt:null},{scheduledAt:{lte:now}}]},select:{title:true,slug:true,excerpt:true}}),
    db.creativeTool.findMany({where:{deletedAt:null,status:'PUBLISHED',publishedSlug:{not:null},publishedSnapshot:{not:Prisma.JsonNull}},select:{publishedSnapshot:true,visibility:true,visible:true,scheduledAt:true}})
  ]);
  const tools=toolRows.flatMap(row=>{const published=publishedCreativeTool(row.publishedSnapshot,row,now);return published?.eligible&&published.visibility==='PUBLIC'&&!published.tool.seo.noIndex&&published.tool.seo.includeSitemap?[published.tool]:[]});
  return discoveryInfo(ctx,[
    ...[['Services','/services'],['Professional profile','/hire'],['Client / Studio Mode','/studio'],['Creative Lab','/creative-lab'],['Contact','/#contact']].map(([title,path])=>({group:'Resources',title,path,summary:''})),
    ...projects.map(x=>({group:'Projects',title:x.title,path:'/work/'+encodeURIComponent(x.slug),summary:x.description||''})),
    ...articles.map(x=>({group:'Journal',title:x.title,path:'/journal/'+encodeURIComponent(x.slug),summary:x.excerpt||''})),
    ...tools.map(x=>({group:'Creative tools',title:x.title,path:'/creative-lab/'+encodeURIComponent(x.publishedSlug),summary:x.shortDescription||''}))
  ],draft);
}
app.use(express.static(frontend,{etag:true,maxAge:0,setHeaders(res,file){if(file.startsWith(path.join(frontend,'assets')+path.sep)&&/\.(?:png|jpe?g|webp|avif|svg|woff2?)$/i.test(file))res.setHeader('Vercel-CDN-Cache-Control','public, max-age=86400, stale-while-revalidate=604800');if(/\.(?:png|jpe?g|webp|avif|svg|woff2?)$/i.test(file))res.setHeader('Cache-Control','public, max-age=86400, stale-while-revalidate=604800');else if(/\.(?:css|js)$/i.test(file))res.setHeader('Cache-Control','public, max-age=3600, stale-while-revalidate=86400')}}));app.use((req,res,next)=>{if(req.path.startsWith('/api/'))return next();res.status(404).sendFile(path.join(frontend,'404.html'))});app.use((err:unknown,req:express.Request,res:express.Response,_next:express.NextFunction)=>{void captureIncident(err,'SERVER',{method:req.method,path:req.path,status:500});console.error('Unhandled request error',{method:req.method,path:req.path});res.status(500).json({error:'Internal server error'})});
export default app;
