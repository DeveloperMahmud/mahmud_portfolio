import { searchConsoleReady } from '../lib/env.js';
import { assistantKeys } from '../lib/assistant-keys.js';
import express, { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { db } from '../lib/db.js';
import { requireAuth, requireRestorePassword } from '../lib/auth.js';
import { createRevision } from '../lib/revisions.js';
import { DEFAULT_FEATURE_FLAGS, featureFlagsSchema, parseFeatureFlags } from '../lib/feature-flags.js';
import { pageStudioConfigSchema, parsePageStudioConfig } from '../lib/page-studio.js';
import { recruiterConfigSchema } from '../lib/recruiter.js';
import { specialtyPages, studioConfigSchema } from '../lib/studio.js';
import { presentationConfigSchema } from '../lib/presentation.js';
import { isDeepStrictEqual } from 'node:util';
import { HOMEPAGE_STUDIO_KEY, parseHomepageStudioState } from '../lib/homepage-studio.js';
import { storageConfigured } from "../lib/storage.js";
import { storedBackupHealth } from '../lib/backup-restore.js';
import { dashboardMediaTotals, dashboardReadiness, dashboardUtcRanges } from '../lib/dashboard-readiness.js';
import { publicApiSnapshot } from '../lib/api-snapshot.js';
import { heroConfigSchema } from '../lib/hero-config.js';

const router=Router(); router.use(requireAuth);

router.get('/dashboard', async (_req, res) => {
  const role = res.locals.currentUser?.role;
  if (role !== 'ADMIN' && role !== 'MODERATOR') return res.sendStatus(403);
  const now = new Date();
  // The public journal accepts custom and legacy type names.
  const visibleJournal = {deletedAt:null,status:'PUBLISHED' as const,OR:[{scheduledAt:null},{scheduledAt:{lte:now}}]};
  const dashboardQueryStarted = Date.now();
  const {nextUtc,currentSince:since,previousSince}=dashboardUtcRanges(now);
  const [newInquiries, inquiries, previousInquiries, leads, settings, homepage, backup, seo, projects, journalTotal, journalPublished, journalPublished30d, failedEmails, unresolvedErrors, incompleteMedia, publicationEvents, uploadFailures, emailTest, mediaGroups, contentGalleries] = await Promise.all([
    db.inquiry.count({where:{status:'NEW'}}),
    db.inquiry.count({where:{createdAt:{gte:since,lt:nextUtc}}}),
    db.inquiry.count({where:{createdAt:{gte:previousSince,lt:since}}}),
    db.inquiry.findMany({orderBy:{createdAt:'desc'},take:4,select:{status:true,createdAt:true}}),
    role === 'ADMIN' ? db.siteSettings.findFirst({select:{
      footerConfig:true, navigationConfig:true, featureFlags:true, skillsConfig:true, email:true, inquiryRecipientEmail:true
    }}) : null,
    role === 'ADMIN' ? db.homepageSection.findUnique({where:{key:HOMEPAGE_STUDIO_KEY},select:{config:true}}) : null,
    role === 'ADMIN' ? db.backupRecord.findFirst({where:{status:'COMPLETE',payload:{not:Prisma.AnyNull}},orderBy:{completedAt:'desc'},select:{completedAt:true,expiresAt:true,checksum:true}}) : null,
    role === 'ADMIN' ? db.seoSettings.findFirst({select:{defaultTitle:true,defaultDescription:true,canonicalOrigin:true}}) : null,
    role === 'ADMIN' ? db.project.findMany({where:{deletedAt:null},select:{status:true,seoTitle:true,seoDescription:true,coverImage:true,title:true,gallery:true}}) : [],
    role === 'ADMIN' ? db.content.count({where:{deletedAt:null}}) : 0,
    role === 'ADMIN' ? db.content.count({where:visibleJournal}) : 0,
    role === 'ADMIN' ? db.content.count({where:{...visibleJournal,publishedAt:{gte:since,lte:now}}}) : 0,
    role === 'ADMIN' ? db.emailDelivery.count({where:{status:{in:['FAILED_TEMPORARY','FAILED_PERMANENT']}}}) : 0,
    role === 'ADMIN' ? db.errorIncident.count({where:{resolved:false}}) : 0,
    role === 'ADMIN' ? db.media.count({where:{deletedAt:null,status:{notIn:['COMPLETE','TRASHED']}}}) : 0,
    role === 'ADMIN' ? db.activityLog.findMany({where:{action:'PROJECT_PUBLISHED',entity:'PROJECT',entityId:{not:null},createdAt:{gte:since,lte:now}},distinct:['entityId'],select:{entityId:true}}) : [],
    role === 'ADMIN' ? db.activityLog.count({where:{action:'UPLOAD_FAILED',entity:'MEDIA',createdAt:{gte:since,lte:now}}}) : 0,
    role === 'ADMIN' ? db.activityLog.findFirst({where:{action:'TEST_EMAIL',entity:'SYSTEM'},orderBy:{createdAt:'desc'},select:{createdAt:true,label:true}}) : null,
    // Include retained trash in storage totals, as in /media/quota.
    role === 'ADMIN' ? db.media.groupBy({by:['provider','mimeType'],_count:{_all:true},_sum:{size:true}}) : [],

    role === 'ADMIN' ? db.content.findMany({where:{deletedAt:null},select:{title:true,gallery:true}}) : []
  ]);
  const dashboardQueryMs = Date.now()-dashboardQueryStarted;
  const footer = settings?.footerConfig as {whatsapp?:{enabled?:boolean;phoneNumber?:string}} | null;
  const whatsapp = footer?.whatsapp;
  const state = homepage ? parseHomepageStudioState(homepage.config) : null;
  const skills = Array.isArray(settings?.skillsConfig) ? settings.skillsConfig : [];
  const navigation = Array.isArray(settings?.navigationConfig) ? settings.navigationConfig : [];
  const featureFlags = parseFeatureFlags(settings?.featureFlags);
  const publishedProjects = projects.filter(project=>project.status==='PUBLISHED');
  const draftProjects = projects.filter(project=>project.status==='DRAFT');
  const projectMetadataIssues = publishedProjects.filter(project=>!project.seoTitle?.trim()||!project.seoDescription?.trim()||!project.coverImage?.trim()).length;
  const emailConfigured = Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL && (process.env.INQUIRY_NOTIFICATION_EMAIL || settings?.inquiryRecipientEmail || settings?.email));
  const externalStorageConfigured = storageConfigured() || Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_OWNER && process.env.GITHUB_REPO);
  const backupExpired = Boolean(backup?.expiresAt && backup.expiresAt <= now);
  const backupRecent = storedBackupHealth(backup,now).status==='HEALTHY';
  function galleryRows(rows: Array<{title:string;gallery:unknown}>,kind:string){
    return rows.map(row=>{
      const images=(Array.isArray(row.gallery)?row.gallery:[]).flatMap(item=>{
        const url=typeof item==='string'?item:item?.url;
        return typeof url==='string'&&url.trim()?[url.trim()]:[];
      });
      return {title:row.title,kind,images};
    }).filter(row=>row.images.length>0);
  }
  const projectGalleryRows=galleryRows(projects,'Project');
  const contentGalleryRows=galleryRows(contentGalleries,'Content');
  const galleries=[...projectGalleryRows,...contentGalleryRows];
  const galleryReferences=galleries.flatMap(row=>row.images);
  const media=dashboardMediaTotals(mediaGroups);
  // Match /media/quota, including records retained in trash.
  const mediaQuotaBytes=Number(process.env.MEDIA_STORAGE_QUOTA_BYTES||1073741824)||null;
  const runtimeMemory=process.memoryUsage();
  const checks = role === 'ADMIN' ? dashboardReadiness({
    homepage:{initialized:Boolean(state),published:Boolean(state?.live&&state.published),draftMatchesPublished:Boolean(state?.published&&isDeepStrictEqual(state.draft,state.published))},
    skills:{total:skills.length,visible:skills.filter(item=>item&&typeof item==='object'&&(!('visible' in item)||item.visible!==false)).length},
    navigation:{enabled:featureFlags.productionNavigation,total:navigation.length},
    seo:{initialized:Boolean(seo),metadataComplete:Boolean(seo?.defaultTitle?.trim()&&seo?.defaultDescription?.trim()),canonicalOrigin:Boolean(seo?.canonicalOrigin?.trim())},
    projects:{published:publishedProjects.length,drafts:draftProjects.length,metadataIssues:projectMetadataIssues}
  }) : [];
  res.set('Cache-Control','no-store').json({
    newInquiries, inquiries, previousInquiries, leads, database:true,
    admin: role === 'ADMIN' ? {
      storage: externalStorageConfigured ? 'External storage configured' : 'Local storage',
      email: emailConfigured,
      backup,
      whatsapp: Boolean(whatsapp && whatsapp.enabled !== false && /^[1-9]\d{6,14}$/.test(String(whatsapp.phoneNumber || '').replace(/\D/g,''))),
      homepage: state?.updatedAt && !isDeepStrictEqual(state.draft,state.published) ? 'Draft changes' : state?.live && state.published ? 'Published' : 'Default layout',
      skills:skills.length,
      navigation:featureFlags.productionNavigation ? navigation.length : 0,
      checks,
      metrics:{
        projects:{publishedCurrent:publishedProjects.length,draftsCurrent:draftProjects.length,trackedPublications30d:publicationEvents.length,published30d:null,published30dReason:'Projects do not store a publication timestamp.'},
        journal:{total:journalTotal,publishedCurrent:journalPublished,published30d:journalPublished30d}
      },
      capacity:{
        publicApi:publicApiSnapshot.read(),
        media:{...media,quotaBytes:mediaQuotaBytes,quotaPercent:mediaQuotaBytes?Math.round(media.bytes*1000/mediaQuotaBytes)/10:null},
        galleries:{projects:projectGalleryRows.length,content:contentGalleryRows.length,imageReferences:galleryReferences.length,uniqueReferences:new Set(galleryReferences).size,entries:galleries.map(({title,kind,images})=>({title,kind,count:images.length})).sort((a,b)=>b.count-a.count)},
        delivery:{externalConfigured:externalStorageConfigured,mode:externalStorageConfigured?'External object storage':'Local application storage',note:externalStorageConfigured?'External storage is configured. CDN cache status is unavailable.':'No external object-storage provider is configured.'},
        runtime:{label:process.env.VERCEL?'Vercel function process':'Application process',uptimeSeconds:Math.round(process.uptime()),rssBytes:runtimeMemory.rss,heapUsedBytes:runtimeMemory.heapUsed,dashboardQueryMs,note:'Current process snapshot only. Host CPU, network saturation and CDN cache-hit data are not exposed to this application.'}
      },
      diagnostics:{
        storage:{mode:externalStorageConfigured?'external':'local',configured:externalStorageConfigured,available:null},
        email:{configured:emailConfigured,lastTest:emailTest,failedDeliveries:failedEmails,available:null},
        backup:{recorded:Boolean(backup),recent:backupRecent,expired:backupExpired,checksumRecorded:Boolean(backup?.checksum)},
        media:{failedUploads:uploadFailures,incompleteRecords:incompleteMedia,availability:null,tracking:'Only recorded server upload and media save failures within 30 UTC days are counted.'},
        incidents:{unresolved:unresolvedErrors},
        overall:uploadFailures||failedEmails||incompleteMedia||unresolvedErrors||!backupRecent||!emailConfigured?'ATTENTION':'UNKNOWN',
        note:'Credential configuration is reported separately from service availability; no external service probe runs on this request.'
      }
    } : null
  });
});

async function snapshot(){
  const [projects,content,brands,settings,testimonials,activity,inquiries,reviews,projectMetrics,seoSettings,entityProfiles,redirectRules]=await Promise.all([
    db.project.findMany(),db.content.findMany(),db.brand.findMany(),db.siteSettings.findMany(),db.testimonial.findMany(),db.activityLog.findMany({orderBy:{createdAt:'desc'},take:500}),db.inquiry.findMany(),db.projectReview.findMany(),db.projectMetric.findMany(),db.seoSettings.findMany(),db.entityProfile.findMany(),db.redirectRule.findMany()
  ]);
  return {format:'mahmudul-portfolio-backup-v1',createdAt:new Date().toISOString(),notice:'Legacy export. Private inquiries are intentionally excluded; use Operations → Backup & Recovery for checksummed v2 exports.',database:{projects,content,brands,settings,testimonials,activity,inquiries:[],reviews,projectMetrics,seoSettings,entityProfiles,redirectRules},mediaManifest:[...projects.flatMap(p=>[p.coverImage,...(Array.isArray(p.gallery)?(p.gallery as any[]).map(x=>x?.url):[])]),...content.flatMap(c=>[c.coverImage,...(Array.isArray(c.gallery)?(c.gallery as any[]).map(x=>x?.url):[])]),...brands.map(b=>b.logoAsset),...testimonials.map(t=>t.photo)].filter(Boolean)};
}

router.get('/status',async(_req,res)=>{
  const [projects,content,brands,testimonials,inquiries,mediaCount]=await Promise.all([
    db.project.count(),db.content.count(),db.brand.count(),db.testimonial.count(),db.inquiry.count(),
    db.media.count({where:{deletedAt:null}})
  ]);
  let dbOk=true; try{await db.$queryRaw`SELECT 1`;}catch{dbOk=false;}
  res.json({ok:true,database:dbOk,storage:process.env.BLOB_READ_WRITE_TOKEN||process.env.S3_BUCKET||process.env.GITHUB_TOKEN?'configured':'local',counts:{projects,content,brands,testimonials,inquiries,media:mediaCount},time:new Date().toISOString()});
});

router.get('/backup',async(_req,res)=>{const data=await snapshot();await db.activityLog.create({data:{action:'BACKUP_DOWNLOAD',entity:'SYSTEM',label:'Full CMS backup downloaded'}});res.setHeader('Content-Type','application/json');res.setHeader('Content-Disposition',`attachment; filename="mahmudul-site-backup-${new Date().toISOString().slice(0,10)}.json"`);res.send(JSON.stringify(data,null,2));});

router.post('/restore',requireRestorePassword,async(req,res)=>{
  const body=req.body;
  if(!body || body.format!=='mahmudul-portfolio-backup-v1' || !body.database) return res.status(400).json({error:'Invalid backup file.'});
  const dbs=body.database;
  if(!Array.isArray(dbs.projects)||!Array.isArray(dbs.content)||!Array.isArray(dbs.brands)) return res.status(400).json({error:'Backup is missing required collections.'});
  const mode=z.object({mode:z.literal('MERGE').default('MERGE')}).safeParse(req.query); const restoreMode=mode.success?mode.data.mode:'MERGE';
  try{
    for(const x of dbs.projects){const {id,createdAt,updatedAt,...data}=x;await db.project.upsert({where:{slug:data.slug},create:{...data,id,createdAt:new Date(createdAt),updatedAt:new Date(updatedAt)},update:data});}
    for(const x of (dbs.projectMetrics||[])){const {id,createdAt,updatedAt,...data}=x;await db.projectMetric.upsert({where:{id},create:{...data,id,createdAt:new Date(createdAt),updatedAt:new Date(updatedAt)},update:data});}
    for(const x of dbs.content){const {id,createdAt,updatedAt,...data}=x;await db.content.upsert({where:{slug:data.slug},create:{...data,id,createdAt:new Date(createdAt),updatedAt:new Date(updatedAt)},update:data});}
    for(const x of dbs.brands){const {id,createdAt,updatedAt,...data}=x;await db.brand.upsert({where:{name:data.name},create:{...data,id,createdAt:new Date(createdAt),updatedAt:new Date(updatedAt)},update:data});}
    for(const x of (dbs.settings||[])){const {id,updatedAt,...data}=x;await db.siteSettings.upsert({where:{id},create:{...data,id,updatedAt:new Date(updatedAt)},update:data});}
    for(const x of (dbs.testimonials||[])){const {id,createdAt,updatedAt,...data}=x;await db.testimonial.upsert({where:{id},create:{...data,id,createdAt:new Date(createdAt),updatedAt:new Date(updatedAt)},update:data});}
    for(const x of (dbs.inquiries||[])){const {id,createdAt,updatedAt,...data}=x;await db.inquiry.upsert({where:{id},create:{...data,id,createdAt:new Date(createdAt),updatedAt:new Date(updatedAt)},update:data});}
    for(const x of (dbs.reviews||[])){const {id,createdAt,...data}=x;await db.projectReview.upsert({where:{id},create:{...data,id,createdAt:new Date(createdAt)},update:data});}
    for(const x of (dbs.seoSettings||[])){const {id,createdAt,updatedAt,...data}=x;await db.seoSettings.upsert({where:{id},create:{...data,id,createdAt:new Date(createdAt),updatedAt:new Date(updatedAt)},update:data});}
    for(const x of (dbs.entityProfiles||[])){const {id,createdAt,updatedAt,...data}=x;await db.entityProfile.upsert({where:{id},create:{...data,id,createdAt:new Date(createdAt),updatedAt:new Date(updatedAt)},update:data});}
    for(const x of (dbs.redirectRules||[])){const {id,createdAt,updatedAt,...data}=x;await db.redirectRule.upsert({where:{sourcePath:data.sourcePath},create:{...data,id,createdAt:new Date(createdAt),updatedAt:new Date(updatedAt)},update:data});}
    await db.activityLog.create({data:{action:'BACKUP_RESTORE',entity:'SYSTEM',label:`Restore completed (${restoreMode})`}});
    res.json({ok:true,mode:restoreMode});
  }catch(e){res.status(400).json({error:e instanceof Error?e.message:'Restore failed'});}
});

router.get('/settings',async(_req,res)=>{let settings=await db.siteSettings.findFirst();if(!settings)settings=await db.siteSettings.create({data:{}});res.json({settings});});
const brandAssetsSchema=z.object({logoUrl:z.string().max(1000).nullable().optional(),logoAlt:z.string().max(180).nullable().optional(),faviconUrl:z.string().max(1000).nullable().optional(),appleTouchIconUrl:z.string().max(1000).nullable().optional()}).strict();
const asRecord=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
import {assistantLimits,insights} from '../lib/assistant-insights.js';
router.get('/assistant-insights',async(_req,res)=>{
  if(res.locals.currentUser?.role!=='ADMIN')return res.sendStatus(403);
  res.set('Cache-Control','private, no-store').json(await insights());
});
router.delete('/assistant-insights/:id',async(req,res)=>{
  if(res.locals.currentUser?.role!=='ADMIN')return res.sendStatus(403);
  await db.assistantTurn.deleteMany({where:{id:req.params.id}});
  res.sendStatus(204);
});
const assistantSettingsSchema=z.object({...assistantLimits,
  enabled:z.boolean().default(true),
  model:z.string().trim().regex(/^[a-zA-Z0-9._-]*$/,'Use only letters, numbers, dot, underscore and dash.').max(80).default(''),
  tone:z.enum(['WARM','CONCISE','FORMAL']).default('WARM'),
  knowledge:z.string().trim().max(5000).default(''),answerWords:z.number().int().min(40).max(220).default(120),instructions:z.string().trim().max(600).default(''),
  maxOutputTokens:z.number().int().min(128).max(512).default(320)
}).strict();
const parseAssistantSettings=(value:unknown)=>{const parsed=assistantSettingsSchema.safeParse(asRecord(value));return parsed.success?parsed.data:assistantSettingsSchema.parse({})};
router.get('/brand-assets',async(_req,res)=>{let settings=await db.siteSettings.findFirst();if(!settings)settings=await db.siteSettings.create({data:{}});const theme=asRecord(settings.themeConfig);res.json({brandAssets:asRecord(theme.brandAssets)});});
router.patch('/brand-assets',async(req,res)=>{const parsed=brandAssetsSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:parsed.error.flatten()});let settings=await db.siteSettings.findFirst();if(!settings)settings=await db.siteSettings.create({data:{}});await createRevision('SITE_SETTINGS',settings.id,settings,{actorId:res.locals.user?.sub,summary:'Global brand assets updated',sourceAction:'SAVE'});const theme=asRecord(settings.themeConfig),brandAssets={logoUrl:parsed.data.logoUrl||null,logoAlt:parsed.data.logoAlt||null,faviconUrl:parsed.data.faviconUrl||null,appleTouchIconUrl:parsed.data.appleTouchIconUrl||null};settings=await db.siteSettings.update({where:{id:settings.id},data:{themeConfig:{...theme,brandAssets} as Prisma.InputJsonValue}});await db.activityLog.create({data:{action:'BRAND_ASSETS_UPDATE',entity:'SITE_SETTINGS',entityId:settings.id,label:'Global logo and browser icons updated'}});res.json({brandAssets});});
router.get('/control-center',async(_req,res)=>{let settings=await db.siteSettings.findFirst();if(!settings)settings=await db.siteSettings.create({data:{}});const security=asRecord(settings.securityConfig);res.json({flags:parseFeatureFlags(settings.featureFlags),pageStudio:parsePageStudioConfig(settings.pageStudioConfig),assistant:res.locals.currentUser?.role==='ADMIN'?parseAssistantSettings(security.assistant):undefined,dependencies:{database:Boolean(process.env.DATABASE_URL),mediaStorage:Boolean(process.env.BLOB_READ_WRITE_TOKEN||process.env.S3_BUCKET||process.env.GITHUB_TOKEN),emailProvider:Boolean(process.env.RESEND_API_KEY&&process.env.RESEND_FROM_EMAIL&&(process.env.INQUIRY_NOTIFICATION_EMAIL||settings.inquiryRecipientEmail||settings.email)),analyticsSalt:(process.env.ANALYTICS_SALT?.trim().length||0)>=16,errorMonitoring:process.env.ERROR_MONITORING_ENABLED==='true',searchConsole:searchConsoleReady(),turnstile:Boolean(process.env.TURNSTILE_SITE_KEY?.trim()&&process.env.TURNSTILE_SECRET_KEY?.trim()),assistantProvider:assistantKeys().keys.length>0},defaults:DEFAULT_FEATURE_FLAGS});});
router.patch('/control-center',async(req,res)=>{if(res.locals.currentUser?.role!=='ADMIN')return res.sendStatus(403);const parsed=z.object({flags:featureFlagsSchema.partial().default({}),pageStudio:pageStudioConfigSchema.partial().default({}),assistant:assistantSettingsSchema.optional()}).strict().safeParse(req.body);if(!parsed.success)return res.status(400).json({error:parsed.error.flatten()});let settings=await db.siteSettings.findFirst();if(!settings)settings=await db.siteSettings.create({data:{}});const flags=parseFeatureFlags({...parseFeatureFlags(settings.featureFlags),...parsed.data.flags}),pageStudio=parsePageStudioConfig({...parsePageStudioConfig(settings.pageStudioConfig),...parsed.data.pageStudio}),security=asRecord(settings.securityConfig),assistant=parsed.data.assistant?parseAssistantSettings({...parseAssistantSettings(security.assistant),...req.body.assistant}):parseAssistantSettings(security.assistant);await createRevision('SITE_SETTINGS',settings.id,settings,{actorId:res.locals.user?.sub,summary:'Feature Control Center updated',sourceAction:'SAVE'});settings=await db.siteSettings.update({where:{id:settings.id},data:{featureFlags:flags as Prisma.InputJsonValue,pageStudioConfig:pageStudio as Prisma.InputJsonValue,securityConfig:{...security,assistant} as Prisma.InputJsonValue}});await db.activityLog.create({data:{action:'FEATURE_FLAGS_UPDATE',entity:'SITE_SETTINGS',entityId:settings.id,label:'Runtime feature controls updated'}});res.json({flags,pageStudio,assistant});});
const isSafeSliderUrl=(value:string)=>{try{if(value.startsWith('/'))return !value.startsWith('//')&&!value.includes('\\')&&new URL(value,'https://portfolio.invalid').origin==='https://portfolio.invalid';const parsed=new URL(value);return parsed.protocol==='https:'&&!parsed.username&&!parsed.password}catch{return false}};
const stackedSliderModuleSchema=z.object({id:z.string().regex(/^[a-z0-9_-]+$/i).max(48),enabled:z.boolean(),eyebrow:z.string().max(80),headline:z.string().min(1).max(180),description:z.string().max(400),ctaLabel:z.string().min(1).max(60),ctaUrl:z.string().max(500).refine(isSafeSliderUrl,'CTA URL must be a same-site path or HTTPS URL.'),projectIds:z.array(z.string().min(1).max(100)).max(8),autoplay:z.boolean(),loop:z.boolean(),showDots:z.boolean(),interval:z.number().min(3).max(15),transition:z.enum(['STACK','SLIDE','FADE']),order:z.number().int().min(0).max(99)}).strict().superRefine((module,ctx)=>{if(module.enabled&&module.projectIds.length<2)ctx.addIssue({code:'custom',path:['projectIds'],message:'Enabled sliders require at least two projects.'});if(new Set(module.projectIds).size!==module.projectIds.length)ctx.addIssue({code:'custom',path:['projectIds'],message:'A project can appear only once in a slider.'})});
router.use('/settings',(req,res,next)=>{if(req.method!=='PATCH'||!req.body?.sliderConfig)return next();const c=req.body.sliderConfig as Record<string,unknown>;const clamp=(key:string,min:number,max:number)=>{if(c[key]!==undefined){const n=Number(c[key]);if(!Number.isFinite(n))return false;c[key]=Math.max(min,Math.min(max,n))}return true};if(!clamp('interval',3,15)||!clamp('mobileInterval',3,15)||!clamp('reflectionDuration',500,2000)||!clamp('reflectionDelay',0,1500)||!clamp('reflectionWidth',8,40)||!clamp('reflectionAngle',-30,30))return res.status(400).json({error:'Slider timing and reflection controls must be valid numbers.'});if(c.reflectionDirection&&!['LEFT_TO_RIGHT','RIGHT_TO_LEFT'].includes(String(c.reflectionDirection)))return res.status(400).json({error:'Invalid reflection direction.'});if(c.reflectionIntensity&&!['SUBTLE','MEDIUM','STRONG'].includes(String(c.reflectionIntensity)))return res.status(400).json({error:'Invalid reflection intensity.'});for(const key of ['eyebrow','headline','description'])if(typeof c[key]==='string')c[key]=String(c[key]).slice(0,key==='eyebrow'?80:key==='headline'?240:600);if(c.stackedModules!==undefined){const parsed=z.array(stackedSliderModuleSchema).min(2).max(4).safeParse(c.stackedModules);if(!parsed.success)return res.status(400).json({error:parsed.error.flatten()});c.stackedModules=parsed.data}next()});
router.patch('/settings',async(req,res)=>{const allowed=z.object({siteName:z.string().optional(),title:z.string().optional(),email:z.string().nullable().optional(),inquiryRecipientEmail:z.string().email().nullable().optional(),inquirySubject:z.string().max(180).nullable().optional(),sliderConfig:z.record(z.string(),z.unknown()).optional(),skillsConfig:z.array(z.object({id:z.string().optional(),name:z.string().min(1).max(80),kind:z.enum(['TOOL','CORE']).default('TOOL'),iconSize:z.enum(['small','medium','large']).optional(),iconStyle:z.enum(['tile','circle','plain']).optional(),category:z.string().min(1).max(60),icon:z.string().max(500).nullable().optional(),level:z.string().max(40).nullable().optional(),description:z.string().max(240).nullable().optional(),sortOrder:z.number().int().default(0),visible:z.boolean().default(true),featured:z.boolean().default(true)})).optional(),phone:z.string().nullable().optional(),location:z.string().nullable().optional(),availability:z.boolean().optional(),availabilityLabel:z.string().nullable().optional(),linkedin:z.string().nullable().optional(),behance:z.string().nullable().optional(),dribbble:z.string().nullable().optional(),instagram:z.string().nullable().optional(),github:z.string().nullable().optional(),metaTitle:z.string().nullable().optional(),metaDescription:z.string().nullable().optional(),ogImage:z.string().nullable().optional(),heroImage:z.string().nullable().optional(),heroLeadText:z.string().max(120).optional(),heroTypewriterPhrases:z.array(z.string().min(1).max(160)).min(1).max(12).optional(),typewriterConfig:z.object({enabled:z.boolean().default(true),phrases:z.array(z.string().min(1).max(180)).min(1).max(12),typeSpeed:z.number().int().min(10).max(150).default(42),typeRandom:z.number().int().min(0).max(100).default(35),pause:z.number().int().min(300).max(10000).default(2400),eraseSpeed:z.number().int().min(10).max(120).default(25),nextDelay:z.number().int().min(0).max(5000).default(650),startDelay:z.number().int().min(0).max(5000).default(220),loop:z.boolean().default(true)}).optional(),homepageOrder:z.string().nullable().optional()}).safeParse(req.body);if(!allowed.success)return res.status(400).json({error:allowed.error.flatten()});const data={...allowed.data,sliderConfig:allowed.data.sliderConfig as Prisma.InputJsonValue|undefined,skillsConfig:allowed.data.skillsConfig as Prisma.InputJsonValue|undefined,heroTypewriterPhrases:allowed.data.heroTypewriterPhrases as Prisma.InputJsonValue|undefined,typewriterConfig:allowed.data.typewriterConfig as Prisma.InputJsonValue|undefined};let settings=await db.siteSettings.findFirst();if(settings)await createRevision('SITE_SETTINGS',settings.id,settings,{actorId:res.locals.user?.sub,summary:'Site settings saved',sourceAction:'SAVE'});settings=settings?await db.siteSettings.update({where:{id:settings.id},data}):await db.siteSettings.create({data});await db.activityLog.create({data:{action:'UPDATE',entity:'SETTINGS',label:'Site settings updated'}});res.json({settings});});

router.patch('/recruiter-profile',async(req,res)=>{const parsed=z.object({recruiterConfig:recruiterConfigSchema}).strict().safeParse(req.body);if(!parsed.success)return res.status(400).json({error:parsed.error.flatten()});let settings=await db.siteSettings.findFirst();if(!settings)settings=await db.siteSettings.create({data:{}});const about=settings.aboutConfig&&typeof settings.aboutConfig==='object'&&!Array.isArray(settings.aboutConfig)?settings.aboutConfig as Record<string,unknown>:{};await createRevision('SITE_SETTINGS',settings.id,settings,{actorId:res.locals.user?.sub,summary:'Recruiter Mode profile saved',sourceAction:'SAVE'});settings=await db.siteSettings.update({where:{id:settings.id},data:{aboutConfig:{...about,recruiterConfig:parsed.data.recruiterConfig} as Prisma.InputJsonValue}});await db.activityLog.create({data:{action:'RECRUITER_PROFILE_UPDATE',entity:'SITE_SETTINGS',entityId:settings.id,actorId:res.locals.user?.sub,label:'Recruiter Mode profile updated'}});res.json({settings});});

router.get('/studio-profile/specialties',(_req,res)=>{
  res.set('Cache-Control','no-store').json({pages:specialtyPages(studioConfigSchema.parse({}))});
});
router.patch('/studio-profile',async(req,res)=>{const parsed=z.object({studioConfig:studioConfigSchema}).strict().safeParse(req.body);if(!parsed.success)return res.status(400).json({error:parsed.error.flatten()});let settings=await db.siteSettings.findFirst();if(!settings)settings=await db.siteSettings.create({data:{}});const about=settings.aboutConfig&&typeof settings.aboutConfig==='object'&&!Array.isArray(settings.aboutConfig)?settings.aboutConfig as Record<string,unknown>:{};await createRevision('SITE_SETTINGS',settings.id,settings,{actorId:res.locals.user?.sub,summary:'Client / Studio Mode profile saved',sourceAction:'SAVE'});settings=await db.siteSettings.update({where:{id:settings.id},data:{aboutConfig:{...about,studioConfig:parsed.data.studioConfig} as Prisma.InputJsonValue}});await db.activityLog.create({data:{action:'STUDIO_PROFILE_UPDATE',entity:'SITE_SETTINGS',entityId:settings.id,actorId:res.locals.user?.sub,label:'Client / Studio Mode profile updated'}});res.json({settings});});

router.patch('/presentation-profile',async(req,res)=>{const parsed=z.object({presentationConfig:presentationConfigSchema}).strict().safeParse(req.body);if(!parsed.success)return res.status(400).json({error:parsed.error.flatten()});let settings=await db.siteSettings.findFirst();if(!settings)settings=await db.siteSettings.create({data:{}});const about=settings.aboutConfig&&typeof settings.aboutConfig==='object'&&!Array.isArray(settings.aboutConfig)?settings.aboutConfig as Record<string,unknown>:{};await createRevision('SITE_SETTINGS',settings.id,settings,{actorId:res.locals.user?.sub,summary:'Presentation Mode settings saved',sourceAction:'SAVE'});settings=await db.siteSettings.update({where:{id:settings.id},data:{aboutConfig:{...about,presentationConfig:parsed.data.presentationConfig} as Prisma.InputJsonValue}});await db.activityLog.create({data:{action:'PRESENTATION_PROFILE_UPDATE',entity:'SITE_SETTINGS',entityId:settings.id,actorId:res.locals.user?.sub,label:'Recruiter/client presentation settings updated'}});res.json({settings});});

router.get('/testimonials',async(_req,res)=>res.json({testimonials:await db.testimonial.findMany({where:{deletedAt:null},orderBy:[{sortOrder:'asc'},{createdAt:'desc'}]})}));
router.post('/testimonials',async(req,res)=>{const p=z.object({client:z.string().min(1),company:z.string().nullable().optional(),role:z.string().nullable().optional(),quote:z.string().min(1),photo:z.string().nullable().optional(),projectId:z.string().nullable().optional(),featured:z.boolean().default(false),published:z.boolean().default(true),sortOrder:z.number().int().default(0)}).safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});const x=await db.testimonial.create({data:p.data});res.status(201).json({testimonial:x});});
router.patch('/testimonials/:id',async(req,res)=>{const p=z.object({client:z.string().min(1).optional(),company:z.string().nullable().optional(),role:z.string().nullable().optional(),quote:z.string().min(1).optional(),photo:z.string().nullable().optional(),projectId:z.string().nullable().optional(),featured:z.boolean().optional(),published:z.boolean().optional(),sortOrder:z.number().int().optional()}).safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});res.json({testimonial:await db.testimonial.update({where:{id:req.params.id},data:p.data})});});
router.delete('/testimonials/:id',async(req,res)=>{await db.testimonial.update({where:{id:req.params.id},data:{deletedAt:new Date()}});res.status(204).end()});
router.get('/activity',async(req,res)=>{
  const limit=Number(req.query.limit);
  const take=Number.isInteger(limit)&&limit>0?Math.min(limit,100):100;
  res.json({activity:await db.activityLog.findMany({orderBy:{createdAt:'desc'},take})});
});
router.get('/inquiries',async(_req,res)=>res.json({inquiries:await db.inquiry.findMany({orderBy:{createdAt:'desc'},take:100})}));
router.get('/reviews',async(_req,res)=>res.json({reviews:await db.projectReview.findMany({orderBy:{createdAt:'desc'},take:200})}));
router.patch('/inquiries/:id',async(req,res)=>{const p=z.object({status:z.enum(['NEW','READ','REPLIED','QUALIFIED','WON','CLOSED']).optional(),internalNotes:z.string().max(5000).nullable().optional()}).refine(v=>v.status!==undefined||v.internalNotes!==undefined).safeParse(req.body);if(!p.success)return res.status(400).json({error:'Invalid inquiry update'});const inquiry=await db.inquiry.update({where:{id:req.params.id},data:{...p.data,readAt:p.data.status&&p.data.status!=='NEW'?new Date():undefined}});await db.inquiryActivity.create({data:{inquiryId:inquiry.id,action:p.data.status?`STATUS_${p.data.status}`:'NOTE_UPDATED',note:p.data.internalNotes}});res.json({inquiry});});

const creativeLabTeaserConfigSchema=z.object({eyebrow:z.string().trim().min(1).max(80),title:z.string().trim().min(1).max(160),summary:z.string().trim().min(1).max(400),ctaLabel:z.string().trim().min(1).max(80),ctaUrl:z.string().trim().max(500).refine(value=>/^\/[a-z0-9/_-]*(?:[?#][^\s]*)?$/i.test(value)||/^https:\/\/[^\s]+$/i.test(value),'CTA URL must be an internal path or an HTTPS URL.'),limit:z.number().int().min(1).max(6)}).strict();
const homepageSectionSchema=z.object({key:z.string().regex(/^[a-z0-9_]+$/),label:z.string().min(1).max(80),enabled:z.boolean(),sortOrder:z.number().int().min(0).max(100),config:z.record(z.string(),z.unknown()).default({})}).superRefine((section,ctx)=>{if(section.key!=='creative_lab')return;const parsed=creativeLabTeaserConfigSchema.safeParse(section.config);if(!parsed.success)for(const issue of parsed.error.issues)ctx.addIssue({code:'custom',path:['config',...issue.path],message:issue.message})});
router.get('/homepage',async(_req,res)=>{res.json({sections:await db.homepageSection.findMany({where:{key:{not:'homepage_studio_state'}},orderBy:[{sortOrder:'asc'},{label:'asc'}]})});});
router.put('/homepage',async(req,res)=>{const p=z.object({sections:z.array(homepageSectionSchema).min(1).max(30)}).safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});const current=await db.homepageSection.findMany({orderBy:{sortOrder:'asc'}});await createRevision('HOMEPAGE','homepage',current,{actorId:res.locals.user?.sub,summary:'Homepage structure saved',sourceAction:'SAVE'});const sections=await db.$transaction(p.data.sections.map(section=>db.homepageSection.upsert({where:{key:section.key},create:{...section,config:section.config as Prisma.InputJsonValue},update:{label:section.label,enabled:section.enabled,sortOrder:section.sortOrder,config:section.config as Prisma.InputJsonValue}})));await db.activityLog.create({data:{action:'UPDATE',entity:'HOMEPAGE',label:`${sections.length} sections updated`}});res.json({sections:sections.sort((a,b)=>a.sortOrder-b.sortOrder)});});

const siteConfigSchema=z.object({heroConfig:heroConfigSchema.optional(),capabilitiesConfig:z.array(z.unknown()).optional(),amazonConfig:z.record(z.string(),z.unknown()).optional(),statementConfig:z.record(z.string(),z.unknown()).optional(),aboutConfig:z.record(z.string(),z.unknown()).optional(),socialLinks:z.array(z.unknown()).optional(),navigationConfig:z.array(z.unknown()).optional(),footerConfig:z.record(z.string(),z.unknown()).optional(),seoConfig:z.record(z.string(),z.unknown()).optional(),inquiryConfig:z.record(z.string(),z.unknown()).optional()});
const servicesLandingImageUrl=z.string().max(2000).refine(value=>!value||isSafeSliderUrl(value),'Image URL must be a same-site path or HTTPS URL.');
const servicesLandingIcon=z.enum(['spark','commerce','brand','screen','motion','layers','target','pen','grid','arrow','check','image']);
const servicesEstimatorSchema=z.object({
  enabled:z.boolean().optional(),
  currency:z.enum(['USD','BDT','EUR','GBP','AED']).optional(),
  packages:z.array(z.object({
    name:z.string().trim().min(1).max(80),description:z.string().trim().max(240),
    unitPrice:z.number().finite().min(0).max(10_000_000),days:z.number().int().min(1).max(365)
  }).strict()).max(12).optional()
}).strict();
const servicesLandingSchema=z.object({
  heroBadge:z.string().max(180).optional(),heroTitle:z.string().max(180).optional(),heroDescription:z.string().max(500).optional(),deviceCaption:z.string().max(180).optional(),
  servicesTitle:z.string().max(180).optional(),processTitle:z.string().max(180).optional(),workTitle:z.string().max(180).optional(),faqTitle:z.string().max(180).optional(),closingTitle:z.string().max(180).optional(),visualLabel:z.string().max(180).optional(),
  deviceImageUrl:servicesLandingImageUrl.optional(),deviceImageAlt:z.string().max(180).optional(),secondaryImageUrl:servicesLandingImageUrl.optional(),secondaryImageAlt:z.string().max(180).optional(),tertiaryImageUrl:servicesLandingImageUrl.optional(),tertiaryImageAlt:z.string().max(180).optional(),trustImageUrl:servicesLandingImageUrl.optional(),trustImageAlt:z.string().max(180).optional(),
  floatingCards:z.array(z.object({id:z.string().max(80),title:z.string().max(70),body:z.string().max(100),icon:servicesLandingIcon,position:z.enum(['top-left','top-right','middle-left','middle-right','bottom-left','bottom-right']),imageUrl:servicesLandingImageUrl.optional(),imageAlt:z.string().max(180).optional(),visible:z.boolean()}).strict()).max(6).optional(),
  serviceIcons:z.array(z.object({serviceId:z.string().max(180),icon:servicesLandingIcon}).strict()).max(30).optional(),
  estimator:servicesEstimatorSchema.optional()
}).passthrough();
router.patch('/site-config',async(req,res)=>{const p=siteConfigSchema.safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});if(p.data.aboutConfig?.servicesLanding!==undefined){const parsed=servicesLandingSchema.safeParse(p.data.aboutConfig.servicesLanding);if(!parsed.success)return res.status(400).json({error:parsed.error.flatten()});p.data.aboutConfig={...p.data.aboutConfig,servicesLanding:parsed.data}}const data:Record<string,unknown>=Object.fromEntries(Object.entries(p.data).map(([key,value])=>[key,value as Prisma.InputJsonValue]));const hero=p.data.heroConfig;if(hero){if(typeof hero.desktopImage==='string')data.heroImage=hero.desktopImage||null;if(typeof hero.leadText==='string')data.heroLeadText=hero.leadText;const phrases=Array.isArray(hero.phrases)?hero.phrases.filter((item):item is string=>typeof item==='string'&&Boolean(item.trim())).slice(0,12):null;if(phrases?.length)data.heroTypewriterPhrases=phrases as Prisma.InputJsonValue;if(hero.typewriterConfig&&typeof hero.typewriterConfig==='object'&&!Array.isArray(hero.typewriterConfig))data.typewriterConfig=hero.typewriterConfig as Prisma.InputJsonValue}let settings=await db.siteSettings.findFirst();if(settings)await createRevision('SITE_SETTINGS',settings.id,settings,{actorId:res.locals.user?.sub,summary:'Navigation, footer, homepage modules or global configuration saved',sourceAction:'SAVE'});settings=settings?await db.siteSettings.update({where:{id:settings.id},data}):await db.siteSettings.create({data});await db.activityLog.create({data:{action:'UPDATE',entity:'SITE_CONFIG',label:'Structured site configuration updated'}});res.json({settings});});

export default router;
