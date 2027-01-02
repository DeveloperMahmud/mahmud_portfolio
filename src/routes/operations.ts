import {localFileExists} from '../lib/local-inventory.js';
import { signingKeyReady, searchConsoleReady, productionRuntime } from '../lib/env.js';
import {documentInput,documentBackup,documentTotal} from '../lib/business-document.js';
import { assistantKeys } from '../lib/assistant-keys.js';
import { safeIncident } from '../lib/monitoring.js';
import {loadMediaReferenceCatalog,mediaPlan,mediaImpact,applyMediaPlan} from '../lib/media-bulk-refs.js';
import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import ExcelJS from 'exceljs';
import { db } from '../lib/db.js';
import { requireAuth, requireRestorePassword } from '../lib/auth.js';
import { createRevision, safeSnapshot } from '../lib/revisions.js';
import { sendInquiryNotification } from '../lib/email.js';
import { featureEnabled } from '../lib/feature-flags.js';
import { hashShareToken } from '../lib/tokens.js';
import { deleteStoredObject } from '../lib/storage.js';
import { contentPublishIssues, projectPublishIssues } from '../lib/publish-safety.js';
import { studioBlocksSchema } from '../lib/page-studio.js';
import { parseHomepageStudioState } from '../lib/homepage-studio.js';
import { assertMatchingIdentity, backupChecksum, matchesBackupChecksum, orderedBackupJson, backupManifestErrors, restoreCreateData, restoreUpdateData, storedBackupHealth } from '../lib/backup-restore.js';

const router=Router();router.use(requireAuth);
const frontend=path.resolve(process.cwd(),'portfolio');
const FORMAT='mahmudul-portfolio-backup-v2';
const VERSION='2.0';
const actor=(res:any)=>res.locals.user?.sub as string|undefined;
const json=(value:unknown)=>JSON.stringify(value);
const nowFile=()=>new Date().toISOString().replace(/[:.]/g,'-');

async function portableSnapshot(includePrivate=false){
  // One consistent read on one connection, including the optional private section.
  const rawData=await db.$transaction(async tx=>{
    const [projects,projectMetrics,content,brands,settings,testimonials,homepage,seoSettings,entityProfiles,redirectRules,media,customPages,pageTemplates,reusableBlocks,navigationPresets,taxonomyTerms,pageTaxonomyAssignments,trustedEmbedSources,creativeTools]=await Promise.all([
      tx.project.findMany(),tx.projectMetric.findMany(),tx.content.findMany(),tx.brand.findMany(),tx.siteSettings.findMany(),tx.testimonial.findMany(),tx.homepageSection.findMany(),tx.seoSettings.findMany(),tx.entityProfile.findMany(),tx.redirectRule.findMany(),tx.media.findMany(),tx.customPage.findMany(),tx.pageTemplate.findMany(),tx.reusableBlock.findMany(),tx.navigationPreset.findMany(),tx.taxonomyTerm.findMany(),tx.pageTaxonomyAssignment.findMany(),tx.trustedEmbedSource.findMany(),tx.creativeTool.findMany()
    ]);
    const rawData={projects,projectMetrics,content,brands,settings,testimonials,homepage,seoSettings,entityProfiles,redirectRules,media,customPages,pageTemplates,reusableBlocks,navigationPresets,taxonomyTerms,pageTaxonomyAssignments,trustedEmbedSources,creativeTools};
    return includePrivate?{...rawData,inquiries:await tx.inquiry.findMany(),businessDocuments:await tx.businessDocument.findMany()}:rawData;
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,maxWait:5000,timeout:45000});
  const data=safeSnapshot(rawData) as any;
  const mediaManifest=rawData.media.map(m=>({id:m.id,key:m.key,url:m.url,provider:m.provider,originalName:m.originalName,mimeType:m.mimeType,size:m.size,checksum:m.checksum,width:m.width,height:m.height}));
  const recordCounts=Object.fromEntries(Object.entries(data).map(([key,value])=>[key,Array.isArray(value)?value.length:0]));
  const manifest={schemaVersion:VERSION,applicationVersion:process.env.npm_package_version||'8.2.0',createdAt:new Date().toISOString(),environment:process.env.VERCEL_ENV||process.env.NODE_ENV||'development',recordCounts,includedSections:Object.keys(data),mediaManifestIncluded:true,mediaFilesIncluded:false,includesPrivateData:includePrivate};
  const payload={format:FORMAT,manifest,data,mediaManifest};
  return {...payload,checksum:backupChecksum(payload)};
}

function validateBackup(body:any){
  const errors:string[]=[];
  if(!body||body.format!==FORMAT)errors.push(`Unsupported backup format. Expected ${FORMAT}.`);
  if(body?.manifest?.schemaVersion!==VERSION)errors.push(`Unsupported schema version. Expected ${VERSION}.`);
  if(!body?.data||!Array.isArray(body.data.projects)||!Array.isArray(body.data.content))errors.push('Required project/content collections are missing.');
  errors.push(...backupManifestErrors(body));
  if(body?.checksum){const {checksum:provided,...unsigned}=body;if(!matchesBackupChecksum(unsigned,provided))errors.push('Checksum verification failed.');}
  else errors.push('Checksum is missing.');
  const counts=body?.data?Object.fromEntries(Object.entries(body.data).map(([key,value])=>[key,Array.isArray(value)?value.length:0])):{};
  return {valid:errors.length===0,errors,counts,includesPrivateData:Boolean(body?.manifest?.includesPrivateData)};
}

router.get('/health',async(_req,res)=>{
  const checkedAt=new Date();let database:any={service:'Database',status:'HEALTHY',message:'Connection succeeded.'};try{await db.$queryRaw`SELECT 1`;}catch{database={service:'Database',status:'UNAVAILABLE',message:'Connection failed.'}}
  const storageConfigured=Boolean(process.env.BLOB_READ_WRITE_TOKEN||process.env.S3_BUCKET||process.env.GITHUB_TOKEN);
  const emailConfigured=Boolean(process.env.RESEND_API_KEY&&process.env.RESEND_FROM_EMAIL);
  const monitoringEnabled=(process.env.ERROR_MONITORING_ENABLED??process.env.PRODUCTION_ERROR_MONITORING_ENABLED)==='true';
  const externalMonitoringConfigured=monitoringEnabled&&Boolean(process.env.SENTRY_DSN);
  const [lastBackup,failedEmails,unresolvedErrors,events,seo,dailyCare,digestCare]=await Promise.all([db.backupRecord.findFirst({where:{status:'COMPLETE',payload:{not:Prisma.AnyNull}},orderBy:{completedAt:'desc'},select:{completedAt:true,expiresAt:true,checksum:true}}),db.emailDelivery.count({where:{status:{in:['FAILED_TEMPORARY','FAILED_PERMANENT']}}}),db.errorIncident.count({where:{resolved:false}}),db.analyticsEvent.count().catch(()=>0),db.seoSettings.count().catch(()=>0),db.systemCheck.findFirst({where:{service:'Daily recovery'},orderBy:{checkedAt:'desc'},select:{status:true,message:true,checkedAt:true}}).catch(()=>null),db.systemCheck.findFirst({where:{service:'Incident digest'},orderBy:{checkedAt:'desc'},select:{status:true,message:true,checkedAt:true}}).catch(()=>null)]);
  const backupHealth=storedBackupHealth(lastBackup,checkedAt);
  const backupMessage=backupHealth.reason==='MISSING'?'No stored recovery copy found.':backupHealth.reason==='EXPIRED'?'Latest export has expired. Create and securely retain a new export.':backupHealth.reason==='STALE'?'Latest export is older than 30 days. Create a current export.':backupHealth.reason==='MISSING_CHECKSUM'?'Latest export has no recorded checksum. Create a new verified export.':backupHealth.reason==='MISSING_COMPLETION'?'Latest export has no completion timestamp.':`Last stored recovery copy ${lastBackup!.completedAt!.toISOString()}.`;
  const checks=[{service:'Application/API',status:'HEALTHY',message:'Authenticated operations API is responding.'},database,{service:'Media storage',status:storageConfigured?'HEALTHY':'NOT CONFIGURED',message:storageConfigured?'External storage credentials are configured.':'Using local development storage; configure durable storage for production.'},{service:'Email provider',status:emailConfigured?'HEALTHY':'NOT CONFIGURED',message:emailConfigured?'Resend is configured; delivery status remains provider-reported.':'Inquiry storage continues without email.'},{service:'Analytics',status:'HEALTHY',message:`Collector/reporting data is reachable (${events} stored events).`},{service:'SEO / sitemap',status:seo?'HEALTHY':'DEGRADED',message:seo?'SEO settings and dynamic sitemap are available.':'SEO tables are not initialized.'},{service:'Error monitoring',status:monitoringEnabled?'HEALTHY':'NOT CONFIGURED',message:externalMonitoringConfigured?'Internal incident storage and the external Sentry adapter are enabled.':monitoringEnabled?'Internal incident storage is enabled; no external Sentry adapter is configured.':'Internal incident monitoring is disabled.'},{service:'Latest backup',status:backupHealth.status,message:backupMessage},{service:'Email retries',status:failedEmails?'DEGRADED':'HEALTHY',message:failedEmails?`${failedEmails} delivery attempt(s) need review.`:'No failed delivery attempts.'},{service:'Error incidents',status:unresolvedErrors?'DEGRADED':'HEALTHY',message:unresolvedErrors?`${unresolvedErrors} unresolved incident(s).`:'No unresolved stored incidents.'}];
  await db.systemCheck.createMany({data:checks.map(c=>({service:c.service,status:c.status,message:c.message,checkedAt}))}).catch(()=>{});
  const [usage,heavy,missing,fallbackAnswers]=await Promise.all([
    db.systemCheck.groupBy({by:['status'],where:{service:'Assistant request',checkedAt:{gte:new Date(checkedAt.getTime()-86400000)}},_count:{_all:true}}).catch(()=>null),
    db.media.count({where:{deletedAt:null,mimeType:{startsWith:'image/'},size:{gt:2*1024*1024}}}).catch(()=>null),
    db.project.count({where:{deletedAt:null,status:'PUBLISHED',visibility:'PUBLIC',clientOnly:false,AND:[{OR:[{scheduledAt:null},{scheduledAt:{lte:checkedAt}}]},{OR:[{seoDescription:null},{seoDescription:''}]}]}}).catch(()=>null),
    db.systemCheck.count({where:{service:'Assistant request',status:'ANSWERED',checkedAt:{gte:new Date(checkedAt.getTime()-86400000)},metadata:{path:['fallback'],equals:true}}}).catch(()=>null)
  ]);
  const configured=assistantKeys().keys.length>0;
  const count=(status:string)=>usage?.find(row=>row.status===status)?._count._all??0;
  checks.push(
    {service:'Ask MH · last 24 hours',status:!configured?'NOT CONFIGURED':!usage?'UNKNOWN':count('LIMITED')+count('FAILED')?'DEGRADED':count('ANSWERED')?'HEALTHY':'UNKNOWN',
      message:usage?`${count('ANSWERED')} answered${fallbackAnswers===null?'':' ('+fallbackAnswers+' via fallback)'} · ${count('LIMITED')} rate limited · ${count('FAILED')} failed. Recorded requests only. Provider quota is not reported.`:'Usage unavailable.'},
    {service:'Image weight',status:heavy===null?'UNKNOWN':heavy?'DEGRADED':'HEALTHY',message:heavy===null?'Media counts unavailable.':`${heavy} library images above 2 MiB. Review originals and delivery sizes in Media.`},
    {service:'Project SEO',status:missing===null?'UNKNOWN':missing?'DEGRADED':'HEALTHY',message:missing===null?'Project counts unavailable.':`${missing} public projects without a custom search description.`}
  );
  const {operationsReadiness}=await import('../lib/scheduled-care.js');
  checks.push(...operationsReadiness(await featureEnabled('backupExport'),{daily:dailyCare,digest:digestCare}));
  res.json({checks,checkedAt,release:process.env.SENTRY_RELEASE||process.env.VERCEL_GIT_COMMIT_SHA?.slice(0,12)||null,deployment:process.env.VERCEL_ENV||null});
});

router.get('/backups',async(_req,res)=>{
  // The history view only needs metadata, even for large recovery snapshots.
  const backups=await db.$queryRaw`
    SELECT "id", "formatVersion", "status", "checksum", "includedData", "recordCounts",
           "requestedById", "includesPrivateData", "createdAt", "completedAt", "expiresAt",
           COALESCE("expiresAt" <= NOW(), FALSE) AS "expired",
           ("payload" IS NOT NULL AND "payload" <> 'null'::jsonb
             AND ("expiresAt" IS NULL OR "expiresAt" > NOW())) AS "downloadable"
    FROM "BackupRecord" ORDER BY "createdAt" DESC LIMIT 25
  `;
  const latest=Array.isArray(backups)?backups[0] as any:null;
  res.json({backups,recoveryLayers:[
    {layer:'CMS data',status:latest?.downloadable?'READY':'ACTION REQUIRED',detail:latest?.downloadable?'A checksum-protected portable copy is stored. Download it off-site.':'Create and download a portable copy.'},
    {layer:'Database provider',status:'VERIFY WITH PROVIDER',detail:'Use the PostgreSQL provider snapshot/PITR for full database disaster recovery.'},
    {layer:'Media files',status:process.env.BLOB_READ_WRITE_TOKEN||process.env.S3_BUCKET||process.env.GITHUB_TOKEN?'MANIFEST READY':'LOCAL ONLY',detail:'Portable JSON contains a media manifest. Keep a separate provider or offline copy of original binaries.'},
    {layer:'Application code',status:process.env.VERCEL_GIT_COMMIT_SHA?'VERSIONED':'VERIFY GIT',detail:'Git and deployment history recover application code; portable backup restores CMS records.'}
  ]});
});
router.get('/backups/recovery-guide',async(_req,res)=>{
  const guide=`# Portfolio disaster recovery guide

Generated ${new Date().toISOString()}

## Keep these layers separately

1. Download a current portable CMS backup from System Health & Recovery. Verify its checksum in the Restore panel.
2. Keep PostgreSQL provider snapshots or point-in-time recovery enabled. A copy stored in the same database cannot recover a lost database.
3. Preserve original media binaries separately. The portable backup contains references and checksums, not Blob/S3/GitHub file bytes.
4. Keep the Git repository and a known-good Vercel deployment available for application-code rollback.
5. Store environment-variable names and provider recovery instructions. Never place secret values in this guide or a backup file.

## Recovery order

1. Restore or provision PostgreSQL and apply additive migrations.
2. Restore the media provider or offline media bundle.
3. Deploy the known-good Git revision with production environment variables.
4. Validate the portable JSON in CMS before restore. Start with SKIP_EXISTING when merging into a populated database.
5. Confirm login, public pages, media, contact storage, email delivery, analytics, sitemap and scheduled recovery.

## Media companion

Use scripts/media-recovery.mjs offline to pack, verify or restore a media bundle against the downloaded manifest. Restore only into a fresh directory.

## Drill cadence

Validate a freshly downloaded backup monthly. Run a complete restore rehearsal in an isolated database at least quarterly and after major schema changes. Never rehearse against production.
`;
  res.type('text/markdown').set('Content-Disposition','attachment; filename="portfolio-recovery-guide.md"').send(guide);
});
router.get('/backups/:id/download',async(req,res)=>{const row=await db.backupRecord.findUnique({where:{id:req.params.id}});if(!row?.payload)return res.status(404).json({error:'Stored recovery payload is unavailable.'});if(row.expiresAt&&row.expiresAt<new Date())return res.status(410).json({error:'Stored recovery payload has expired.'});res.setHeader('Content-Type','application/json');res.setHeader('Content-Disposition',`attachment; filename="pre-restore-${row.createdAt.toISOString().replace(/[:.]/g,'-')}.json"`);res.send(JSON.stringify(row.payload,null,2));});
router.post('/backups/store',async(_req,res)=>{
  const {storeRecovery}=await import('../lib/scheduled-care.js');
  res.set('Cache-Control','no-store').json(await storeRecovery(portableSnapshot,false));
});
router.post('/backups/export',async(req,res)=>{
  if(!await featureEnabled('backupExport'))return res.status(503).json({error:'Backup export is disabled in Control Center.'});
  const p=z.object({includePrivateData:z.boolean().default(false),confirmation:z.string().optional()}).safeParse(req.body||{});if(!p.success)return res.status(400).json({error:'Invalid export request.'});
  if(p.data.includePrivateData&&p.data.confirmation!=='INCLUDE PRIVATE INQUIRIES')return res.status(400).json({error:'Private inquiry export requires the exact confirmation phrase.'});
  const backup=await portableSnapshot(p.data.includePrivateData);const retention=Math.max(1,Math.min(365,Number(process.env.BACKUP_RETENTION_DAYS)||30));
  await db.backupRecord.create({data:{formatVersion:VERSION,status:'COMPLETE',checksum:backup.checksum,includedData:backup.manifest.includedSections as Prisma.InputJsonValue,recordCounts:backup.manifest.recordCounts as Prisma.InputJsonValue,requestedById:actor(res),includesPrivateData:p.data.includePrivateData,completedAt:new Date(),expiresAt:new Date(Date.now()+retention*86400000)}});
  await db.activityLog.create({data:{action:'BACKUP_EXPORT',entity:'SYSTEM',label:p.data.includePrivateData?'Portable export with private inquiries':'Portable CMS export (private inquiries excluded)'}});
  res.setHeader('Content-Type','application/json');res.setHeader('Content-Disposition',`attachment; filename="mahmudul-portfolio-${nowFile()}-v2.json"`);res.send(orderedBackupJson(backup,2));
});
router.post('/backups/validate',async(req,res)=>{const result=validateBackup(req.body);const conflicts:any={};if(result.valid){const d=req.body.data;conflicts.projects=await db.project.count({where:{slug:{in:d.projects.map((x:any)=>x.slug).filter(Boolean)}}});conflicts.content=await db.content.count({where:{slug:{in:d.content.map((x:any)=>x.slug).filter(Boolean)}}});conflicts.brands=await db.brand.count({where:{name:{in:(d.brands||[]).map((x:any)=>x.name).filter(Boolean)}}});}res.status(result.valid?200:400).json({...result,conflicts,writePerformed:false});});
router.post('/backups/restore',requireRestorePassword,async(req,res)=>{
  const p=z.object({backup:z.any(),mode:z.enum(['SKIP_EXISTING','UPDATE_MATCHING','MERGE']).default('SKIP_EXISTING'),confirmation:z.literal('RESTORE VALIDATED BACKUP')}).safeParse(req.body);if(!p.success)return res.status(400).json({error:'A validated backup, safe mode, and exact confirmation are required.'});
  const validation=validateBackup(p.data.backup);if(!validation.valid)return res.status(400).json(validation);
  const d=p.data.backup.data;const before=await portableSnapshot(validation.includesPrivateData);const retention=Math.max(1,Math.min(365,Number(process.env.BACKUP_RETENTION_DAYS)||30));const preRestore=await db.backupRecord.create({data:{formatVersion:VERSION,status:'PRE_RESTORE',checksum:before.checksum,includedData:before.manifest.includedSections as Prisma.InputJsonValue,recordCounts:before.manifest.recordCounts as Prisma.InputJsonValue,payload:before as Prisma.InputJsonValue,requestedById:actor(res),includesPrivateData:validation.includesPrivateData,completedAt:new Date(),expiresAt:new Date(Date.now()+retention*86400000)}});
  const created:Record<string,number>={},updated:Record<string,number>={},skipped:Record<string,number>={};
  try{
    await db.$transaction(async tx=>{
      const restore=async(collection:string,rows:any[],model:any,whereFor:(row:any)=>any,checkIdentity=false)=>{created[collection]=0;updated[collection]=0;skipped[collection]=0;for(const raw of rows||[]){const where=whereFor(raw);const existing=await model.findUnique({where});if(checkIdentity)assertMatchingIdentity(collection,raw,existing);if(existing&&p.data.mode==='SKIP_EXISTING'){skipped[collection]++;continue}if(existing){await model.update({where,data:restoreUpdateData(raw)});updated[collection]++;}else{await model.create({data:restoreCreateData(raw)});created[collection]++;}}};
      await restore('projects',d.projects,tx.project,row=>({slug:row.slug}),true);await restore('content',d.content,tx.content,row=>({slug:row.slug}),true);await restore('brands',d.brands||[],tx.brand,row=>({name:row.name}),true);await restore('media',d.media||[],tx.media,row=>({key:row.key}),true);await restore('creativeTools',d.creativeTools||[],tx.creativeTool,row=>({id:row.id}),true);await restore('navigationPresets',d.navigationPresets||[],tx.navigationPreset,row=>({slug:row.slug}),true);await restore('customPages',d.customPages||[],tx.customPage,row=>({slug:row.slug}),true);await restore('pageTemplates',d.pageTemplates||[],tx.pageTemplate,row=>({slug:row.slug}),true);await restore('reusableBlocks',d.reusableBlocks||[],tx.reusableBlock,row=>({slug:row.slug}),true);await restore('trustedEmbedSources',d.trustedEmbedSources||[],tx.trustedEmbedSource,row=>({origin:row.origin}),true);
      await restore('taxonomyTerms',d.taxonomyTerms||[],tx.taxonomyTerm,row=>({type_slug:{type:row.type,slug:row.slug}}),true);
      await restore('projectMetrics',d.projectMetrics||[],tx.projectMetric,row=>({id:row.id}));await restore('settings',d.settings||[],tx.siteSettings,row=>({id:row.id}));await restore('homepage',d.homepage||[],tx.homepageSection,row=>({key:row.key}),true);await restore('testimonials',d.testimonials||[],tx.testimonial,row=>({id:row.id}));await restore('seoSettings',d.seoSettings||[],tx.seoSettings,row=>({id:row.id}));await restore('entityProfiles',d.entityProfiles||[],tx.entityProfile,row=>({id:row.id}));await restore('redirectRules',d.redirectRules||[],tx.redirectRule,row=>({sourcePath:row.sourcePath}),true);
      await restore('pageTaxonomyAssignments',d.pageTaxonomyAssignments||[],tx.pageTaxonomyAssignment,row=>({pageId_termId:{pageId:row.pageId,termId:row.termId}}));
      if(d.inquiries&&validation.includesPrivateData){
        await restore('inquiries',d.inquiries.map(({documents,...row}:any)=>row),tx.inquiry,row=>({id:row.id}));
        if(d.businessDocuments)await restore('businessDocuments',documentBackup.array().parse(d.businessDocuments),tx.businessDocument,row=>({id:row.id}));
      }
      await tx.activityLog.create({data:{action:'BACKUP_RESTORE',entity:'SYSTEM',label:`Validated restore completed (${p.data.mode})`}});
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,maxWait:5000,timeout:45000});res.json({ok:true,mode:p.data.mode,created,updated,skipped,preRestoreBackupId:preRestore.id,preRestoreChecksum:before.checksum});
  }catch(error){await db.activityLog.create({data:{action:'BACKUP_RESTORE_FAILED',entity:'SYSTEM',label:'Restore failed; transaction rolled back and pre-restore export retained'}}).catch(()=>{});res.status(409).json({error:error instanceof Error?error.message:'Restore failed',created:{},updated:{},skipped:{},rolledBack:true,preRestoreBackupId:preRestore.id,preRestoreChecksum:before.checksum});}
});

router.get('/revisions',async(req,res)=>{const type=String(req.query.resourceType||''),id=String(req.query.resourceId||'');res.json({revisions:await db.contentRevision.findMany({where:{...(type?{resourceType:type}:{}),...(id?{resourceId:id}:{})},orderBy:{createdAt:'desc'},take:100,select:{id:true,resourceType:true,resourceId:true,revision:true,summary:true,sourceAction:true,actorId:true,createdAt:true}})});});
router.get('/revisions/:id',async(req,res)=>{const revision=await db.contentRevision.findUnique({where:{id:req.params.id}});if(!revision)return res.status(404).json({error:'Revision not found'});res.json({revision});});
router.get('/revisions/:id/compare',async(req,res)=>{const revision=await db.contentRevision.findUnique({where:{id:req.params.id}});if(!revision)return res.status(404).json({error:'Revision not found'});let current:any=null;if(revision.resourceType==='PROJECT')current=await db.project.findUnique({where:{id:revision.resourceId}});else if(revision.resourceType==='CONTENT')current=await db.content.findUnique({where:{id:revision.resourceId}});else if(revision.resourceType==='CUSTOM_PAGE')current=await db.customPage.findUnique({where:{id:revision.resourceId}});else if(revision.resourceType==='SITE_SETTINGS')current=await db.siteSettings.findUnique({where:{id:revision.resourceId}});else if(revision.resourceType==='SEO_SETTINGS')current=await db.seoSettings.findUnique({where:{id:revision.resourceId}});else if(revision.resourceType==='ENTITY_PROFILE')current=await db.entityProfile.findUnique({where:{id:revision.resourceId}});else if(revision.resourceType==='HOMEPAGE')current=await db.homepageSection.findMany({orderBy:{sortOrder:'asc'}});else if(revision.resourceType==='HOMEPAGE_STUDIO')current=(await db.homepageSection.findUnique({where:{id:revision.resourceId}}))?.config||null;if(!current)return res.status(409).json({error:'Current resource no longer exists.'});const before=revision.snapshot as any,after=safeSnapshot(current) as any;const keys=[...new Set([...Object.keys(Array.isArray(before)?{sections:before}:before),...Object.keys(Array.isArray(after)?{sections:after}:after)])];const changes=keys.filter(key=>json((Array.isArray(before)?{sections:before}:before)[key])!==json((Array.isArray(after)?{sections:after}:after)[key])).map(key=>({field:key,before:(Array.isArray(before)?{sections:before}:before)[key],current:(Array.isArray(after)?{sections:after}:after)[key]}));res.json({revision:{id:revision.id,revision:revision.revision,resourceType:revision.resourceType,createdAt:revision.createdAt},changes});});
router.post('/revisions/:id/restore',async(req,res)=>{
  if(req.body?.confirmation!=='RESTORE REVISION')return res.status(400).json({error:'Exact confirmation is required.'});const rev=await db.contentRevision.findUnique({where:{id:req.params.id}});if(!rev)return res.status(404).json({error:'Revision not found'});const snap=rev.snapshot as any;
  const dates=(data:any)=>Object.fromEntries(Object.entries(data).filter(([key])=>!['id','createdAt','updatedAt','resultMetrics','analyticsEvents'].includes(key)).map(([key,value])=>[key,(key.endsWith('At')&&value)?new Date(String(value)):value]));
  if(rev.resourceType==='PROJECT'){const current=await db.project.findUnique({where:{id:rev.resourceId}});if(!current)return res.status(409).json({error:'Project no longer exists.'});await createRevision('PROJECT',current.id,current,{actorId:actor(res),summary:`Before restoring revision ${rev.revision}`,sourceAction:'RESTORE'});await db.project.update({where:{id:current.id},data:dates(snap)});}else if(rev.resourceType==='CONTENT'){const current=await db.content.findUnique({where:{id:rev.resourceId}});if(!current)return res.status(409).json({error:'Content no longer exists.'});await createRevision('CONTENT',current.id,current,{actorId:actor(res),summary:`Before restoring revision ${rev.revision}`,sourceAction:'RESTORE'});await db.content.update({where:{id:current.id},data:dates(snap)});}else if(rev.resourceType==='CUSTOM_PAGE'){const current=await db.customPage.findUnique({where:{id:rev.resourceId}});if(!current)return res.status(409).json({error:'Custom page no longer exists.'});const blocks=studioBlocksSchema.parse(snap.blocks||[]);await createRevision('CUSTOM_PAGE',current.id,current,{actorId:actor(res),summary:`Before restoring revision ${rev.revision}`,sourceAction:'RESTORE'});await db.customPage.update({where:{id:current.id},data:{title:String(snap.title||current.title),blocks:blocks as unknown as Prisma.InputJsonValue,seoTitle:snap.seoTitle??null,seoDescription:snap.seoDescription??null,ogImage:snap.ogImage??null,canonicalUrl:snap.canonicalUrl??null,noIndex:Boolean(snap.noIndex),noFollow:Boolean(snap.noFollow),includeSitemap:snap.includeSitemap!==false}});}else if(rev.resourceType==='SITE_SETTINGS'){const current=await db.siteSettings.findUnique({where:{id:rev.resourceId}});if(!current)return res.status(409).json({error:'Settings record no longer exists.'});await createRevision('SITE_SETTINGS',current.id,current,{actorId:actor(res),summary:`Before restoring revision ${rev.revision}`,sourceAction:'RESTORE'});await db.siteSettings.update({where:{id:current.id},data:dates(snap)});}else if(rev.resourceType==='HOMEPAGE'){const current=await db.homepageSection.findMany({orderBy:{sortOrder:'asc'}});await createRevision('HOMEPAGE','homepage',current,{actorId:actor(res),summary:`Before restoring revision ${rev.revision}`,sourceAction:'RESTORE'});await db.$transaction((snap as any[]).map(section=>db.homepageSection.upsert({where:{key:section.key},create:{key:section.key,label:section.label,enabled:section.enabled,sortOrder:section.sortOrder,config:section.config as Prisma.InputJsonValue},update:{label:section.label,enabled:section.enabled,sortOrder:section.sortOrder,config:section.config as Prisma.InputJsonValue}})));}else if(rev.resourceType==='HOMEPAGE_STUDIO'){const current=await db.homepageSection.findUnique({where:{id:rev.resourceId}});if(!current)return res.status(409).json({error:'Homepage Studio state no longer exists.'});const currentState=parseHomepageStudioState(current.config),snapshotState=parseHomepageStudioState(snap),next={...currentState,draft:snapshotState.published||snapshotState.draft,updatedAt:new Date().toISOString()};await createRevision('HOMEPAGE_STUDIO',current.id,currentState,{actorId:actor(res),summary:`Before restoring revision ${rev.revision}`,sourceAction:'RESTORE'});await db.homepageSection.update({where:{id:current.id},data:{config:next as unknown as Prisma.InputJsonValue}});}else if(rev.resourceType==='SEO_SETTINGS'){const current=await db.seoSettings.findUnique({where:{id:rev.resourceId}});if(!current)return res.status(409).json({error:'SEO settings no longer exist.'});await createRevision('SEO_SETTINGS',current.id,current,{actorId:actor(res),summary:`Before restoring revision ${rev.revision}`,sourceAction:'RESTORE'});await db.seoSettings.update({where:{id:current.id},data:dates(snap)});}else if(rev.resourceType==='ENTITY_PROFILE'){const current=await db.entityProfile.findUnique({where:{id:rev.resourceId}});if(!current)return res.status(409).json({error:'Entity profile no longer exists.'});await createRevision('ENTITY_PROFILE',current.id,current,{actorId:actor(res),summary:`Before restoring revision ${rev.revision}`,sourceAction:'RESTORE'});await db.entityProfile.update({where:{id:current.id},data:dates(snap)});}else return res.status(400).json({error:'Unsupported revision resource type.'});
  await db.activityLog.create({data:{action:'REVISION_RESTORE',entity:rev.resourceType,entityId:rev.resourceId,label:`Restored revision ${rev.revision}`}});res.json({ok:true});
});

router.get('/trash',async(_req,res)=>{const [projects,content,media,brands,testimonials,customPages]=await Promise.all([db.project.findMany({where:{deletedAt:{not:null}},orderBy:{deletedAt:'desc'}}),db.content.findMany({where:{deletedAt:{not:null}},orderBy:{deletedAt:'desc'}}),db.media.findMany({where:{deletedAt:{not:null}},orderBy:{deletedAt:'desc'}}),db.brand.findMany({where:{deletedAt:{not:null}},orderBy:{deletedAt:'desc'}}),db.testimonial.findMany({where:{deletedAt:{not:null}},orderBy:{deletedAt:'desc'}}),db.customPage.findMany({where:{deletedAt:{not:null}},orderBy:{deletedAt:'desc'}})]);res.json({projects,content,media,brands,testimonials,customPages,automaticPurge:false});});
router.post('/trash/:type/:id/restore',async(req,res)=>{
  if(req.params.type==='media'){
    const row=await db.media.findUnique({where:{id:req.params.id}});
    if(!row?.deletedAt)return res.status(409).json({error:'Choose a trashed media record.'});
    if(row.provider==='local'&&!await localFileExists(row.url)){
      return res.status(409).json({error:'Original file missing. Recover the original upload before restoring this record.'});
    }
  }
  let item:any;if(req.params.type==='customPage')item=await db.customPage.update({where:{id:req.params.id},data:{deletedAt:null,status:'DRAFT',publishedPath:null}});else{const models:any={project:db.project,content:db.content,media:db.media,brand:db.brand,testimonial:db.testimonial};const model=models[req.params.type];if(!model)return res.status(400).json({error:'Unsupported resource type.'});item=await model.update({where:{id:req.params.id},data:{deletedAt:null}})}await db.activityLog.create({data:{action:'RESTORE_FROM_TRASH',entity:req.params.type.toUpperCase(),entityId:req.params.id,label:item.title||item.name||item.filename||item.client}});res.json({item});});
router.delete('/trash/:type/:id',async(req,res)=>{if(req.body?.confirmation!=='DELETE PERMANENTLY')return res.status(400).json({error:'Exact permanent-delete confirmation is required.'});const {type,id}=req.params;if(type==='media'){const item=await db.media.findUnique({where:{id}});if(!item?.deletedAt)return res.status(409).json({error:'Only trashed media can be permanently deleted.'});const references=await mediaUsage(item.url);if(references.length)return res.status(409).json({error:'Media is still referenced.',references});await deleteStoredObject(item.key,item.provider);await db.media.delete({where:{id}});}else if(type==='project'){const item=await db.project.findUnique({where:{id}});if(!item?.deletedAt)return res.status(409).json({error:'Only trashed projects can be permanently deleted.'});await db.$transaction([db.projectReview.deleteMany({where:{projectId:id}}),db.project.delete({where:{id}})]);}else if(type==='content'){const item=await db.content.findUnique({where:{id}});if(!item?.deletedAt)return res.status(409).json({error:'Only trashed content can be permanently deleted.'});await db.content.delete({where:{id}});}else if(type==='brand'){const item=await db.brand.findUnique({where:{id}});if(!item?.deletedAt)return res.status(409).json({error:'Only trashed brands can be permanently deleted.'});await db.brand.delete({where:{id}});}else if(type==='testimonial'){const item=await db.testimonial.findUnique({where:{id}});if(!item?.deletedAt)return res.status(409).json({error:'Only trashed testimonials can be permanently deleted.'});await db.testimonial.delete({where:{id}});}else if(type==='customPage'){const item=await db.customPage.findUnique({where:{id}});if(!item?.deletedAt)return res.status(409).json({error:'Only trashed custom pages can be permanently deleted.'});await db.$transaction([db.contentRevision.deleteMany({where:{resourceType:'CUSTOM_PAGE',resourceId:id}}),db.customPage.delete({where:{id}})]);}else return res.status(400).json({error:'Unsupported resource type.'});await db.activityLog.create({data:{action:'PERMANENT_DELETE',entity:type.toUpperCase(),entityId:id,label:'Confirmed permanent deletion'}});res.status(204).end();});

router.get('/previews',async(_req,res)=>res.json({previews:await db.previewToken.findMany({where:{revokedAt:null,expiresAt:{gt:new Date()}},orderBy:{createdAt:'desc'},take:100,select:{id:true,resourceType:true,resourceId:true,createdById:true,expiresAt:true,createdAt:true}})}));
router.post('/previews',async(req,res)=>{const p=z.object({resourceType:z.enum(['PROJECT','CONTENT']),resourceId:z.string().min(1),hours:z.number().int().min(1).max(168).default(24)}).safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});const exists=p.data.resourceType==='PROJECT'?await db.project.findUnique({where:{id:p.data.resourceId}}):await db.content.findUnique({where:{id:p.data.resourceId}});if(!exists)return res.status(404).json({error:'Resource not found'});const token=randomBytes(32).toString('base64url'),expiresAt=new Date(Date.now()+p.data.hours*3600000);const row=await db.previewToken.create({data:{tokenHash:hashShareToken(token),resourceType:p.data.resourceType,resourceId:p.data.resourceId,createdById:actor(res),expiresAt}});res.status(201).json({preview:{id:row.id,url:`/preview/${token}`,expiresAt}});});
router.delete('/previews/:id',async(req,res)=>{await db.previewToken.update({where:{id:req.params.id},data:{revokedAt:new Date()}});res.status(204).end();});

async function mediaUsage(url:string){
  return mediaPlan(await loadMediaReferenceCatalog(db),url).map(p=>p.usage);
}
router.get('/media/maintenance',async(req,res)=>{
  const page=Math.max(1,Math.min(100000,Math.floor(Number(req.query.page)||1)));
  const take=Math.min(500,Math.max(10,Math.floor(Number(req.query.pageSize)||500)));
  const [media,catalog,active,retained]=await Promise.all([
    db.media.findMany({where:{deletedAt:null},orderBy:[{createdAt:'desc'},{id:'desc'}],skip:(page-1)*take,take}),
    loadMediaReferenceCatalog(db),db.media.count({where:{deletedAt:null}}),db.media.count({where:{deletedAt:{not:null}}})
  ]);
  const counts=new Map<string,number>();
  for(const item of media)counts.set(item.url,(counts.get(item.url)||0)+1);
  const report=[];
  for(const item of media){
    const usages=mediaPlan(catalog,item.url).map(p=>p.usage);
    let broken=false,reason='';
    try{
      const u=new URL(item.url,'http://local');
      if(item.url.startsWith('/')&&!item.url.startsWith('//')){
        const target=path.resolve(frontend,decodeURIComponent(u.pathname).slice(1));
        if(!target.startsWith(frontend+path.sep)||!(await fs.stat(target).catch(()=>null))?.isFile()){
          broken=true;reason='Local file missing. Check the public URL before replacing.';
        }
      }else if(!/^https?:\/\//i.test(item.url)){broken=true;reason='Invalid media URL.'}
    }catch{broken=true;reason='Invalid media URL.'}
    report.push({...item,usageCount:usages.length,usages,unused:!usages.length&&!item.keep,broken,brokenReason:reason,duplicate:(counts.get(item.url)||0)>1});
  }
  const unused=report.filter(x=>x.unused);
  res.set('Cache-Control','private, no-store').json({page,pages:Math.max(1,Math.ceil(active/take)),media:report,
    summary:{active,retained,total:report.length,unused:unused.length,broken:report.filter(x=>x.broken).length,estimatedReclaimBytes:unused.reduce((s,x)=>s+x.size,0)},remoteAssetsRequireManualReview:true});
});
router.get('/media/:id/impact',async(req,res)=>{
  const item=await db.media.findFirst({where:{id:req.params.id,deletedAt:null}});
  if(!item)return res.status(404).json({error:'Active image not found.'});
  const impact=mediaImpact(mediaPlan(await loadMediaReferenceCatalog(db),item.url),item.id,item.url);
  res.set('Cache-Control','private, no-store').json({media:item,...impact,replaceAllowed:impact.replaceAllowed&&item.mimeType.startsWith('image/')});
});
router.post('/media/:id/replace',async(req,res)=>{
  const input=z.object({replacementMediaId:z.string().min(1),impactToken:z.string().length(64),confirmation:z.literal('REPLACE ASSET EVERYWHERE')}).safeParse(req.body);
  if(!input.success)return res.status(400).json({error:'Review the affected records and confirm the replacement.'});
  const {replacementMediaId,impactToken}=input.data;
  const id=String(req.params.id);
  const result=await db.$transaction(async tx=>{
    const [from,to]=await Promise.all([id,replacementMediaId].map(key=>tx.media.findFirst({where:{id:key,deletedAt:null}})));
    if(!from||!to||!from.mimeType.startsWith('image/')||!to.mimeType.startsWith('image/')||to.visibility!=='PUBLIC'||to.status!=='COMPLETE'||from.url===to.url||!/^\/(?!\/)|^https:\/\//.test(to.url))
      return {error:'Choose a different, active public image.'};
    const plan=mediaPlan(await loadMediaReferenceCatalog(tx),from.url,to.url);
    const impact=mediaImpact(plan,id,from.url);
    if(!impact.replaceAllowed||impact.impactToken!==impactToken)return {error:'Usage changed. Close and review this image again.'};
    await applyMediaPlan(tx,plan);
    const replacedReferences=impact.usages.filter(u=>!u.locked);
    await tx.activityLog.create({data:{action:'MEDIA_REPLACE',entity:'MEDIA',entityId:id,actorId:actor(res),label:from.filename+' → '+to.filename+' · '+replacedReferences.length+' records'}});
    return {ok:true,replacedReferences,previousAssetRetained:true};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:30000});
  res.status('error' in result?409:200).json(result);
});

router.use('/business',(_req,res,next)=>{
  res.set('Cache-Control','private, no-store');
  if(res.locals.currentUser?.role!=='ADMIN')return res.sendStatus(403);
  next();
});
router.get('/business/:id',async(req,res)=>{
  const documents=await db.businessDocument.findMany({where:{inquiryId:req.params.id,inquiry:{anonymizedAt:null}},orderBy:{createdAt:'desc'}});
  res.json({documents});
});
router.post(['/business/:id','/business/:id/:doc'],async(req,res)=>{
  const input=documentInput.safeParse(req.body);
  if(!input.success)return res.status(400).json({error:'Check document number, dates, status, descriptions and amounts.'});
  const {expectedUpdatedAt,...values}=input.data;
  const inquiryId=String(req.params.id||''),doc=String(req.params.doc||'');
  if(!inquiryId||!!doc!==!!expectedUpdatedAt)return res.status(400).json({error:'Missing document version.'});
  try{
    const saved=await db.$transaction(async tx=>{
      const active=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "Inquiry" WHERE id=${inquiryId} AND "anonymizedAt" IS NULL FOR UPDATE`;
      if(!active.length)return null;
      if(doc){
        const change=await tx.businessDocument.updateMany({where:{id:doc,inquiryId,kind:values.kind,updatedAt:new Date(expectedUpdatedAt!)},data:values});
        if(!change.count)return null;
      }
      const result=doc?await tx.businessDocument.findUniqueOrThrow({where:{id:doc}}):await tx.businessDocument.create({data:{inquiryId,...values}});
      await tx.activityLog.create({data:{action:doc?'DOCUMENT_UPDATED':'DOCUMENT_CREATED',entity:'BUSINESS_DOCUMENT',entityId:result.id,actorId:actor(res),label:values.kind+' · '+values.status}});
      return result;
    });
    if(!saved)return res.status(409).json({error:'Lead or document changed. Reopen the document before editing.'});
    return res.json({document:saved,totalCents:documentTotal(values.details)});
  }catch(error){
    if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002')return res.status(409).json({error:'That document number is already in use.'});
    throw error;
  }
});

router.get('/inquiries',async(req,res)=>{const page=Math.max(1,Number(req.query.page)||1),pageSize=Math.min(100,Math.max(10,Number(req.query.pageSize)||50)),status=String(req.query.status||'');const where=status?{status}:{};const [inquiries,total]=await Promise.all([db.inquiry.findMany({where,orderBy:{createdAt:'desc'},skip:(page-1)*pageSize,take:pageSize}),db.inquiry.count({where})]);const inquiryIds=inquiries.map(x=>x.id);const [deliveries,activities]=await Promise.all([db.emailDelivery.findMany({where:{inquiryId:{in:inquiryIds}},orderBy:{createdAt:'desc'}}),db.inquiryActivity.findMany({where:{inquiryId:{in:inquiryIds}},orderBy:{createdAt:'desc'},take:500})]);res.json({inquiries:inquiries.map(x=>({...x,emailDeliveries:deliveries.filter(d=>d.inquiryId===x.id),activities:activities.filter(a=>a.inquiryId===x.id)})),total,page,pageSize});});
router.get('/errors',async(req,res)=>{
  const resolved=String(req.query.resolved||'false')==='true';
  const rows=await db.errorIncident.findMany({where:{resolved},orderBy:{createdAt:'desc'},take:100});
  res.json({incidents:rows.map(safeIncident)});
});
router.patch('/errors/:id',async(req,res)=>{
  const p=z.object({resolved:z.boolean()}).safeParse(req.body);
  if(!p.success)return res.status(400).json({error:'Resolved state required.'});
  const row=await db.errorIncident.update({where:{id:req.params.id},data:p.data});
  res.json({incident:safeIncident(row)});
});
router.get('/activity',async(req,res)=>{const page=Math.max(1,Number(req.query.page)||1),pageSize=Math.min(100,Math.max(10,Number(req.query.pageSize)||50)),action=String(req.query.action||''),entity=String(req.query.entity||''),actorId=String(req.query.actorId||''),result=String(req.query.result||'');const where={...(action?{action:{contains:action,mode:'insensitive' as const}}:{}),...(entity?{entity}: {}),...(actorId?{actorId}:{}),...(result?{result}:{})};const [activity,total]=await Promise.all([db.activityLog.findMany({where,orderBy:{createdAt:'desc'},skip:(page-1)*pageSize,take:pageSize}),db.activityLog.count({where})]);res.json({activity,total,page,pageSize});});
router.get('/inquiries.csv',async(_req,res)=>{const rows=await db.inquiry.findMany({orderBy:{createdAt:'desc'}});const esc=(v:any)=>`"${String(v??'').replaceAll('"','""')}"`;const fields=['createdAt','name','email','company','service','budget','timeline','status','priority','tags','followUpAt','estimatedValue','currency','proposalStatus','proposalDate','outcomeReason'];const csv=[fields.join(','),...rows.map(row=>fields.map(key=>esc(key==='tags'?(row.tags||[]).join('|'):(row as any)[key])).join(','))].join('\r\n');await db.activityLog.create({data:{action:'INQUIRY_EXPORT',entity:'INQUIRY',label:`Sensitive CSV export (${rows.length} records)`}});res.setHeader('Content-Type','text/csv; charset=utf-8');res.setHeader('Content-Disposition',`attachment; filename="inquiries-${nowFile()}.csv"`);res.send(csv);});
router.get('/inquiries.xlsx',async(_req,res)=>{const rows=await db.inquiry.findMany({orderBy:{createdAt:'desc'}}),activities=rows.length?await db.inquiryActivity.findMany({where:{inquiryId:{in:rows.map(row=>row.id)}},orderBy:{createdAt:'desc'}}):[],contactById=new Map(rows.map(row=>[row.id,row.name]));const workbook=new ExcelJS.Workbook(),leads=workbook.addWorksheet('Leads'),activity=workbook.addWorksheet('Activity');leads.columns=[['Created','createdAt',22],['Name','name',24],['Email','email',32],['Company','company',24],['Service','service',22],['Project type','projectType',22],['Budget','budget',18],['Timeline','timeline',18],['Status','status',18],['Priority','priority',14],['Tags','tags',28],['Follow up','followUpAt',22],['Estimated value','estimatedValue',18],['Currency','currency',12],['Proposal status','proposalStatus',20],['Proposal date','proposalDate',22],['Outcome / next step','outcomeReason',42],['Message','message',60],['Internal notes','internalNotes',48]].map(([header,key,width])=>({header:String(header),key:String(key),width:Number(width)}));leads.addRows(rows.map(row=>({...row,tags:(row.tags||[]).join(', ')})));activity.columns=[{header:'Lead ID',key:'inquiryId',width:28},{header:'Contact',key:'contact',width:28},{header:'Action',key:'action',width:24},{header:'Note',key:'note',width:60},{header:'Created',key:'createdAt',width:22}];activity.addRows(activities.map(item=>({inquiryId:item.inquiryId,contact:contactById.get(item.inquiryId)||'',action:item.action,note:item.note,createdAt:item.createdAt})));for(const sheet of workbook.worksheets){sheet.views=[{state:'frozen',ySplit:1}];sheet.autoFilter={from:'A1',to:`${sheet.getColumn(sheet.columnCount).letter}1`};sheet.getRow(1).font={bold:true,color:{argb:'FF111111'}};sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFC6FF4C'}};sheet.eachRow(row=>{row.alignment={vertical:'top',wrapText:true}})}await db.activityLog.create({data:{action:'INQUIRY_EXPORT',entity:'INQUIRY',label:`Sensitive XLSX export (${rows.length} records)`}});const out=Buffer.from(await workbook.xlsx.writeBuffer());res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition',`attachment; filename="leads-${nowFile()}.xlsx"`);res.send(out);});
router.patch('/inquiries/:id',async(req,res)=>{const p=z.object({status:z.enum(['NEW','READ','REPLIED','QUALIFIED','PROPOSAL_SENT','WON','LOST','CLOSED','SPAM']).optional(),priority:z.enum(['LOW','NORMAL','HIGH','URGENT']).optional(),tags:z.array(z.string().max(40)).max(20).optional(),assigneeId:z.string().nullable().optional(),followUpAt:z.string().datetime().nullable().optional(),estimatedValue:z.number().int().nonnegative().nullable().optional(),currency:z.string().length(3).optional(),proposalStatus:z.string().max(60).nullable().optional(),proposalDate:z.string().datetime().nullable().optional(),outcomeReason:z.string().max(500).nullable().optional(),internalNote:z.string().max(3000).optional()}).safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});const {internalNote,followUpAt,proposalDate,...rest}=p.data;const inquiry=await db.inquiry.update({where:{id:req.params.id},data:{...rest,followUpAt:followUpAt===undefined?undefined:followUpAt?new Date(followUpAt):null,proposalDate:proposalDate===undefined?undefined:proposalDate?new Date(proposalDate):null,readAt:rest.status&&rest.status!=='NEW'?new Date():undefined}});if(internalNote)await db.inquiryActivity.create({data:{inquiryId:inquiry.id,action:'NOTE_ADDED',note:internalNote}});await db.activityLog.create({data:{action:'INQUIRY_UPDATE',entity:'INQUIRY',entityId:inquiry.id,label:`Status ${inquiry.status}; priority ${inquiry.priority}`}});res.json({inquiry});});
router.post('/inquiries/:id/retry-email',async(req,res)=>{const inquiry=await db.inquiry.findUnique({where:{id:req.params.id}});if(!inquiry||inquiry.anonymizedAt)return res.status(404).json({error:'Inquiry not found.'});const latest=await db.emailDelivery.findFirst({where:{inquiryId:inquiry.id,type:'ADMIN_NOTIFICATION'},orderBy:{createdAt:'desc'}});const result=await sendInquiryNotification(inquiry,latest?.id);await db.activityLog.create({data:{action:'EMAIL_RETRY',entity:'INQUIRY',entityId:inquiry.id,label:result.status}});res.status(result.sent?200:502).json(result);});
router.post('/inquiries/:id/anonymize',async(req,res)=>{if(req.body?.confirmation!=='ANONYMIZE INQUIRY')return res.status(400).json({error:'Exact confirmation is required.'});const inquiry=await db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "Inquiry" WHERE id=${req.params.id} FOR UPDATE`;
  if((res.locals.currentUser?.role!=='ADMIN'||req.body.includeDocuments!==true)&&await tx.businessDocument.count({where:{inquiryId:req.params.id}}))return null;
  return tx.inquiry.update({where:{id:req.params.id},data:{name:'Anonymized contact',email:`anonymized-${req.params.id}@invalid.local`,company:null,message:'[anonymized]',attachment:null,internalNotes:null,documents:{deleteMany:{}},anonymizedAt:new Date(),tags:[]}})});if(!inquiry)return res.status(409).json({error:"Administrator confirmation is required to remove linked business documents."});await db.inquiryActivity.deleteMany({where:{inquiryId:inquiry.id}});await db.activityLog.create({data:{action:'INQUIRY_ANONYMIZE',entity:'INQUIRY',entityId:inquiry.id,label:'Personal fields removed'}});res.json({ok:true});});
router.post('/email/test',async(req,res)=>{const p=z.object({email:z.string().email()}).safeParse(req.body);if(!p.success)return res.status(400).json({error:'Valid destination required.'});if(!process.env.RESEND_API_KEY||!process.env.RESEND_FROM_EMAIL)return res.status(503).json({error:'Email provider is not configured.'});const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({from:`Portfolio Website <${process.env.RESEND_FROM_EMAIL}>`,to:[p.data.email],subject:'Portfolio email delivery test',text:'This message confirms that the portfolio email provider accepted a test request.'}),signal:AbortSignal.timeout(8000)});await db.activityLog.create({data:{action:'TEST_EMAIL',entity:'SYSTEM',label:response.ok?'Provider accepted test email':`Provider rejected test (${response.status})`}});res.status(response.ok?200:502).json({ok:response.ok,status:response.ok?'SENT':'FAILED_PERMANENT'});});

router.get('/quality/:type/:id',async(req,res)=>{const type=req.params.type.toUpperCase();const item=type==='PROJECT'?await db.project.findUnique({where:{id:req.params.id}}):await db.content.findUnique({where:{id:req.params.id}});if(!item)return res.status(404).json({error:'Content not found.'});const checks:any[]=[];const add=(label:string,pass:boolean,severity='WARNING')=>checks.push({label,pass,severity});if(type==='PROJECT'){const p=item as any;add('Title and client information',Boolean(p.title&&p.client));add('Role and services',Boolean(p.role&&p.service));add('Objective or challenge',Boolean(p.challenge||p.description));add('Approach or design decisions',Boolean(p.approach||p.process));add('Deliverables',Boolean(p.deliverables?.length));add('Hero/project media',Boolean(p.coverImage));add('SEO metadata',Boolean(p.seoTitle&&p.seoDescription));add('Internal next-project path',Boolean(p.nextProjectId||p.relatedProjectIds?.length));}else{const c=item as any;add('Headline and summary',Boolean(c.title&&c.excerpt));add('Author',Boolean(c.author));add('Meaningful article body',Boolean(c.body&&c.body.length>300));add('Cover or OG image',Boolean(c.coverImage||c.ogImage));add('SEO metadata',Boolean(c.seoTitle&&c.seoDescription));add('Sources where needed',Boolean(Array.isArray(c.references)&&c.references.length)||true,'MANUAL');add('Related content',Boolean(c.relatedContentIds?.length));}const failed=checks.filter(x=>!x.pass&&x.severity!=='MANUAL').length;res.json({status:failed===0?'READY':failed<=3?'WARNINGS':'INCOMPLETE',checks,nonBlocking:true});});
router.get('/publish-checklist',async(_req,res)=>{const [projects,content]=await Promise.all([db.project.findMany({where:{deletedAt:null,status:'PUBLISHED'},orderBy:{updatedAt:'desc'},select:{id:true,title:true,slug:true,category:true,coverImage:true,gallery:true,homepageImage:true,sliderImage:true,ogImage:true,description:true,challenge:true,approach:true,process:true,results:true}}),db.content.findMany({where:{deletedAt:null,status:'PUBLISHED'},orderBy:{updatedAt:'desc'},select:{id:true,title:true,slug:true,body:true,excerpt:true,coverImage:true,ogImage:true,gallery:true}})]);const check=async(type:'PROJECT'|'CONTENT',row:any)=>{const issues=type==='PROJECT'?await projectPublishIssues(row):await contentPublishIssues(row);return {id:row.id,type,title:row.title,slug:row.slug,issues}};const entries=(await Promise.all([...projects.map(row=>check('PROJECT',row)),...content.map(row=>check('CONTENT',row))])).filter(item=>item.issues.length);const errors=entries.reduce((sum,item)=>sum+item.issues.filter(issue=>issue.severity==='ERROR').length,0),warnings=entries.reduce((sum,item)=>sum+item.issues.filter(issue=>issue.severity==='WARNING').length,0);res.json({summary:{publishedProjects:projects.length,publishedContent:content.length,items:entries.length,errors,warnings},items:entries,notice:'This report is read-only. Resolve or unpublish a listed item from its CMS editor; no production content is changed automatically.'});});
router.get('/accessibility',async(_req,res)=>{const files=['index.html','work.html','project.html','blog.html','share.html','admin.html','preview.html'];const issues:any[]=[];for(const file of files){const html=await fs.readFile(path.join(frontend,file),'utf8').catch(()=>'');if(!html){issues.push({page:file,severity:'ERROR',code:'MISSING_PAGE',message:'Page file is missing.'});continue}if(!/<html[^>]+lang=/i.test(html))issues.push({page:file,severity:'ERROR',code:'LANG',message:'Document language is missing.'});const ids=[...html.matchAll(/\sid=["']([^"']+)["']/gi)].map(x=>x[1]);for(const id of new Set(ids))if(ids.filter(x=>x===id).length>1)issues.push({page:file,severity:'WARNING',code:'DUPLICATE_ID',message:`Duplicate id: ${id}`});if(!/<h1[\s>]/i.test(html))issues.push({page:file,severity:'WARNING',code:'H1',message:'No static H1 detected; confirm runtime output.'});for(const img of html.matchAll(/<img\b[^>]*>/gi))if(!/\salt=/i.test(img[0]))issues.push({page:file,severity:'ERROR',code:'IMAGE_ALT',message:'Image is missing an alt attribute.'});}const media=await db.media.findMany({where:{deletedAt:null,decorative:false,OR:[{alt:null},{alt:''}]},take:100,select:{id:true,filename:true}});for(const m of media)issues.push({page:'Media Library',resourceId:m.id,severity:'ERROR',code:'MEDIA_ALT',message:`${m.filename} needs alternative text or decorative status.`});res.json({issues,summary:{errors:issues.filter(x=>x.severity==='ERROR').length,warnings:issues.filter(x=>x.severity==='WARNING').length},manualReview:['Keyboard-only use','Visible focus','200% zoom','Screen-reader smoke test','Touch targets','Reduced motion','Status announcements','Color-independent states'],notice:'Automated checks do not prove WCAG conformance. Manual review is required.',target:'WCAG 2.2 AA'});});
router.get('/release',async(_req,res)=>{
  res.set('Cache-Control','private, no-store');
  const rotation = res.locals.user.role === 'ADMIN' ? {
    separateMfaKey: Boolean(process.env.MFA_ENCRYPTION_KEY?.trim()),
    enrolledAccounts: await db.user.count({where:{twoFactorEnabledAt:{not:null}}})
  } : undefined;
  res.json({checks:[{name:'Dependency install',command:'npm ci',required:true},{name:'Prisma generation',command:'npx prisma generate',required:true},{name:'Typecheck',command:'npm run typecheck',required:true},{name:'Production build',command:'npm run build',required:true},{name:'Migration deployment',command:'npx prisma migrate deploy',required:true},{name:'Read-only smoke tests',command:'npm run test:smoke',required:true}],environment:{rotation,required:{DATABASE_URL:Boolean(process.env.DATABASE_URL),JWT_SECRET:signingKeyReady(),PRODUCTION_VALIDATION:productionRuntime(),NODE_ENV_PRODUCTION:process.env.NODE_ENV==='production'},optional:{ERROR_MONITORING_ENABLED:process.env.ERROR_MONITORING_ENABLED==='true',SENTRY_DSN:Boolean(process.env.SENTRY_DSN),RESEND:Boolean(process.env.RESEND_API_KEY&&process.env.RESEND_FROM_EMAIL),INDEXNOW:Boolean(process.env.INDEXNOW_KEY),SEARCH_CONSOLE:searchConsoleReady()},release:process.env.SENTRY_RELEASE||process.env.VERCEL_GIT_COMMIT_SHA?.slice(0,12)||null},rollbackWarning:'Application code can be rolled back independently. Database changes may require a provider restore or forward-fix; never use migrate reset in production.'});
});

export {portableSnapshot};
export default router;
