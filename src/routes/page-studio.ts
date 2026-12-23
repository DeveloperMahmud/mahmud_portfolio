import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { db } from '../lib/db.js';
import { requireAuth } from '../lib/auth.js';
import { createRevision, createRevisionInTransaction } from '../lib/revisions.js';
import { navigationPresetSchema, navigationStylesSchema, publicMenuSet } from '../lib/navigation-presets.js';
import { DEFAULT_PAGE_STUDIO_CONFIG, DEFAULT_PAGE_TEMPLATES, PAGE_STUDIO_SCHEMA_VERSION, PAGE_STUDIO_WIDGET_REGISTRY, cloneBlocks, normalizePagePath, pageStudioConfigSchema, pageStudioSystemEnabled, parsePageStudioConfig, publicPageStudioSkills, resolveGlobalBlocks, slugify, studioBlockSchema, studioBlocksSchema, type StudioBlock } from '../lib/page-studio.js';
import { HOMEPAGE_STUDIO_KEY, collectHomepageBlocks, defaultHomepageStudioState, homepageStudioLayoutSchema, parseHomepageStudioState, resolveHomepageStudioSections } from '../lib/homepage-studio.js';
import { pageStudioCreativeTools } from '../lib/page-studio-creative-tools.js';

const router=Router();
router.use(requireAuth);
router.use((_req,res,next)=>pageStudioSystemEnabled()?next():res.status(503).json({error:'Page Studio is disabled by the emergency environment lock.'}));
const actor=(res:any)=>res.locals.user?.sub as string|undefined;
const role=(res:any)=>String(res.locals.currentUser?.role||res.locals.user?.role||'');
const adminOnly=(_req:any,res:any,next:any)=>role(res)==='ADMIN'?next():res.status(403).json({error:'Administrator access is required for global Page Studio controls.'});
const jsonValue=(value:unknown)=>value as Prisma.InputJsonValue;

async function settings(){let row=await db.siteSettings.findFirst();if(!row)row=await db.siteSettings.create({data:{}});return row}
async function config(){return parsePageStudioConfig((await settings()).pageStudioConfig)}
async function seedTemplates(){await db.pageTemplate.createMany({data:DEFAULT_PAGE_TEMPLATES.map(template=>({...template,blocks:jsonValue(template.blocks)})),skipDuplicates:true})}

const nullableUrl=z.union([z.string().url(),z.literal(''),z.null()]).optional().transform(value=>value||null);
const basePageSchema=z.object({
  title:z.string().min(1).max(160),slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),path:z.string().max(240).optional(),status:z.enum(['DRAFT','PUBLISHED','ARCHIVED']).default('DRAFT'),visibility:z.enum(['PUBLIC','UNLISTED','PRIVATE']).default('PUBLIC'),templateKey:z.string().max(80).nullable().optional(),blocks:studioBlocksSchema.default([]),navbarPresetId:z.string().nullable().optional(),seoTitle:z.string().max(180).nullable().optional(),seoDescription:z.string().max(500).nullable().optional(),ogImage:nullableUrl,canonicalUrl:nullableUrl,noIndex:z.boolean().default(false),noFollow:z.boolean().default(false),includeSitemap:z.boolean().default(true),scheduledAt:z.union([z.string().datetime(),z.null()]).optional(),termIds:z.array(z.string()).max(30).default([])
});

function allBlocks(blocks:StudioBlock[]){const result:StudioBlock[]=[];const walk=(items:StudioBlock[])=>items.forEach(item=>{result.push(item);walk(item.children||[])});walk(blocks);return result}
function normalizeEmbedUrl(value:unknown){try{const url=new URL(String(value||'').trim());if(url.hostname==='youtu.be'){const id=url.pathname.split('/').filter(Boolean)[0];return id?`https://www.youtube.com/embed/${encodeURIComponent(id)}`:url.href}if(['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname)){const id=url.searchParams.get('v')||(url.pathname.match(/^\/(?:shorts|live)\/([^/]+)/)?.[1]);if(id)return `https://www.youtube.com/embed/${encodeURIComponent(id)}`}return url.href}catch{return String(value||'')}}
async function validateEmbeds(blocks:StudioBlock[]){
  const mediaBlocks=allBlocks(blocks).filter(block=>['EMBED','WEBSITE_EMBED','VIDEO'].includes(block.type)&&String(block.data.url||'').trim());
  mediaBlocks.forEach(block=>block.data.url=normalizeEmbedUrl(block.data.url));
  const embeds=mediaBlocks.filter(block=>['EMBED','WEBSITE_EMBED'].includes(block.type));
  if(!embeds.length)return;
  const sources=await db.trustedEmbedSource.findMany({where:{enabled:true,allowIframe:true},select:{origin:true}}),allowed=new Set(sources.map(x=>x.origin));
  const official=['https://www.youtube.com','https://youtube.com','https://www.youtube-nocookie.com','https://player.vimeo.com','https://www.figma.com'];
  official.forEach(origin=>allowed.add(origin));
  for(const block of embeds){let url:URL;try{url=new URL(String(block.data.url))}catch{throw new Error('Embed widgets require a valid HTTPS URL.')}if(url.protocol!=='https:'||!allowed.has(url.origin))throw new Error(`Embed origin ${url.origin} is not in Trusted Embed Sources.`)}
}

function validateAdvancedBlocks(blocks:StudioBlock[]){
  for(const block of allBlocks(blocks)){
    if(block.type==='LOTTIE'&&block.data.animationData&&JSON.stringify(block.data.animationData).length>500_000)throw new Error('Pasted Lottie JSON must be under 500 KB. Use an external JSON URL for larger animations.');
    if(block.type==='CUSTOM_CODE')for(const key of ['html','css','js'] as const)if(String(block.data[key]||'').length>30_000)throw new Error(`Custom Code ${key.toUpperCase()} is limited to 30 KB.`);
  }
}

type PublishIssue={code:string;severity:'ERROR'|'WARNING';message:string;blockId?:string};
const placeholderPattern=/(?:replace this (?:sample|answer)|demo company|sample client|add clear, useful copy|add your answer here|your headline|lorem ipsum|client notes will appear here|evidence required:)/i;
const technicalCaseStudyEvidenceKeys=['motivation','constraints','architecture','component-library','creation-workflow','qa-reliability','accessibility','security','lessons-tradeoffs','individual-contribution'] as const;
function blockTextValues(value:unknown):string[]{
  if(typeof value==='string')return [value];
  if(Array.isArray(value))return value.flatMap(blockTextValues);
  if(value&&typeof value==='object')return Object.entries(value as Record<string,unknown>).filter(([key])=>!/(?:url|src|image|icon|color|id)$/i.test(key)).flatMap(([,nested])=>blockTextValues(nested));
  return [];
}
async function studioPublishIssues(input:{title?:string;seoTitle?:string|null;seoDescription?:string|null;templateKey?:string|null;blocks:StudioBlock[];homepage?:boolean}){
  const issues:PublishIssue[]=[],add=(code:PublishIssue['code'],severity:PublishIssue['severity'],message:string,blockId?:string)=>issues.push({code,severity,message,blockId});
  const enabled:StudioBlock[]=[];
  const collectVisible=(items:StudioBlock[])=>items.forEach(block=>{if(block.enabled===false)return;enabled.push(block);collectVisible(block.children||[])});
  collectVisible(input.blocks);
  if(!enabled.length)add('EMPTY_PAGE','ERROR','Add at least one visible widget before publishing.');
  const h1Blocks=enabled.filter(block=>['HERO','INTERACTIVE_HERO'].includes(block.type)||(block.type==='HEADING'&&Number(block.data.level)===1));
  if(!h1Blocks.length)add('MISSING_H1','WARNING','Add one clear H1 using a Hero or H1 Heading widget.');
  if(h1Blocks.length>1)h1Blocks.slice(1).forEach(block=>add('MULTIPLE_H1','WARNING','This widget creates an additional H1. Use a lower-level Heading or keep only one Hero.',block.id));
  if(enabled.length>80)add('LARGE_PAGE','WARNING','This page has more than 80 visible widgets. Review performance and split very long content when practical.');
  for(const block of enabled){
    const hasText=(key:string)=>Boolean(String(block.data[key]||'').trim());
    if(['HERO','INTERACTIVE_HERO'].includes(block.type)&&!hasText('heading'))add('MISSING_HEADING','ERROR','Add a heading to this hero.',block.id);
    if(block.type==='HEADING'&&!hasText('text'))add('MISSING_HEADING','ERROR','Enter the heading text.',block.id);
    if(['TEXT','RICH_TEXT'].includes(block.type)&&!hasText('text'))add('MISSING_TEXT','ERROR','Enter the body text for this widget.',block.id);
    if(block.type==='FAQ'&&(!Array.isArray(block.data.items)||!block.data.items.length||block.data.items.some((item:any)=>!String(item?.question||'').trim()||!String(item?.answer||'').trim())))add('INCOMPLETE_FAQ','ERROR','Complete each question and answer, or remove empty FAQ rows.',block.id);
    if(block.type==='IMAGE'&&!hasText('url'))add('MISSING_IMAGE','ERROR','Choose an image for this widget.',block.id);
    if(['VIDEO','EMBED','WEBSITE_EMBED'].includes(block.type)&&!hasText('url'))add('MISSING_MEDIA_URL','ERROR','Add a media or embed URL for this widget.',block.id);
    if(['GALLERY','FLOATING_CARDS','MEDIA_MOSAIC'].includes(block.type)&&(!Array.isArray(block.data.items)||!block.data.items.length))add('EMPTY_GALLERY','ERROR','Add at least one image to this gallery.',block.id);
    if(blockTextValues(block.data).some(value=>placeholderPattern.test(value)))add('PLACEHOLDER_CONTENT','ERROR','Replace sample or placeholder copy before publishing.',block.id);
    if(block.type==='IMAGE'&&String(block.data.url||'').trim()&&!String(block.data.alt||'').trim())add('MISSING_IMAGE_ALT','ERROR','Add alternative text to this image, or remove it if it is decorative.',block.id);
    if(['GALLERY','FLOATING_CARDS','MEDIA_MOSAIC'].includes(block.type)&&Array.isArray(block.data.items)&&block.data.items.some((item:any)=>String(typeof item==='string'?item:item?.url||'').trim()&&!String(typeof item==='object'?item?.alt||'':'').trim()))add('MISSING_GALLERY_ALT','ERROR','Every meaningful gallery image needs alternative text.',block.id);
    if(['HERO','INTERACTIVE_HERO','FLOATING_MOCKUP'].includes(block.type)&&hasText('image')&&!hasText('imageAlt'))add('MISSING_IMAGE_ALT','ERROR','Add alternative text to the hero or mockup image.',block.id);
    if(block.type==='BEFORE_AFTER'&&(!String(block.data.beforeImage||'').trim()||!String(block.data.afterImage||'').trim()))add('INCOMPLETE_COMPARISON','ERROR','Before / after widgets need both images before publishing.',block.id);
    if(block.type==='BEFORE_AFTER'&&(!String(block.data.beforeAlt||'').trim()||!String(block.data.afterAlt||'').trim()))add('MISSING_COMPARISON_ALT','ERROR','Add alternative text for both comparison images.',block.id);
    if(['VIDEO','EMBED','WEBSITE_EMBED'].includes(block.type)&&String(block.data.url||'').trim()&&!String(block.data.title||'').trim())add('MISSING_EMBED_TITLE','ERROR','Add an accessible title to this media or embed widget.',block.id);
    if(block.type==='CUSTOM_CODE'&&(String(block.data.html||'').trim()||String(block.data.css||'').trim()||String(block.data.js||'').trim()))add('CUSTOM_CODE_REVIEW','WARNING','Custom code is isolated, but should still be reviewed on desktop, tablet and mobile before publishing.',block.id);
    if(['BUTTON','CTA','HERO','AVAILABILITY_CTA'].includes(block.type)){
      const label=String(block.data.label||block.data.ctaLabel||block.data.primaryLabel||'').trim(),url=String(block.data.url||block.data.ctaUrl||block.data.primaryUrl||'').trim();
      if(label&&!url)add('BROKEN_CTA','ERROR','A visible CTA label needs a destination URL.',block.id);
    }
    if(['IMAGE','BEFORE_AFTER','MEDIA_MOSAIC'].includes(block.type)&&JSON.stringify(block.data).includes('"url":""'))add('MISSING_MEDIA','WARNING','Review this media widget for empty image slots.',block.id);
  }
  if(!input.homepage&&!String(input.seoTitle||input.title||'').trim())add('MISSING_SEO_TITLE','WARNING','Add a useful SEO title.');
  if(!input.homepage&&!String(input.seoDescription||'').trim())add('MISSING_SEO_DESCRIPTION','WARNING','Add a search description before launch.');
  if(input.templateKey==='page-studio-technical-case-study'){
    const evidenceKeys=new Set(enabled.map(block=>String(block.data.evidenceKey||'')).filter(Boolean));
    const missing=technicalCaseStudyEvidenceKeys.filter(key=>!evidenceKeys.has(key));
    if(missing.length)add('INCOMPLETE_TECHNICAL_CASE_STUDY','ERROR',`Restore and complete the required evidence sections: ${missing.join(', ')}.`);
    if(!enabled.some(block=>['IMAGE','GALLERY','MEDIA_MOSAIC','VIDEO'].includes(block.type)&&JSON.stringify(block.data).match(/https?:\/\/|\/uploads\//)))add('MISSING_CASE_STUDY_EVIDENCE','WARNING','Add at least one authorized screenshot, diagram or inspectable media reference before launch.');
  }
  if(enabled.some(block=>block.type==='TESTIMONIAL_CAROUSEL')&&!await db.testimonial.count({where:{deletedAt:null,published:true}}))add('NO_TESTIMONIALS','WARNING','The testimonial carousel has no published client notes.');
  return issues;
}

async function normalizeInput(input:z.infer<typeof basePageSchema>,pageId?:string){
  const currentConfig=await config();
  const blocks=cloneBlocks(input.blocks);
  if(allBlocks(blocks).length>currentConfig.maxBlocks)throw new Error(`This page exceeds the configured ${currentConfig.maxBlocks}-widget limit.`);
  validateAdvancedBlocks(blocks);
  await validateEmbeds(blocks);
  const normalizedPath=normalizePagePath(input.path||'',input.slug,currentConfig.customPathsEnabled);
  const publishedConflict=await db.customPage.findFirst({where:{publishedPath:normalizedPath,...(pageId?{id:{not:pageId}}:{})},select:{id:true}});
  if(publishedConflict)throw new Error('That URL is already used by another published page.');
  return {...input,path:normalizedPath,blocks};
}

router.use(async(req,res,next)=>{if(req.path==='/bootstrap'||req.path==='/config')return next();try{return (await config()).cmsEnabled?next():res.status(423).json({error:'Page Studio editing is paused in CMS activation settings.'})}catch(error){next(error)}});

router.get('/bootstrap',async(_req,res)=>{
  await seedTemplates();const siteSettings=await settings(),studioConfig=parsePageStudioConfig(siteSettings.pageStudioConfig);
  const [pages,templates,reusableBlocks,taxonomy,navigationPresets,embedSources,mediaCount,mediaBytes,media,projects,content,brands,testimonials,creativeTools]=await Promise.all([
    db.customPage.findMany({where:{deletedAt:null},orderBy:{updatedAt:'desc'},include:{taxonomy:{include:{term:true}}}}),db.pageTemplate.findMany({where:{active:true},orderBy:[{category:'asc'},{name:'asc'}]}),db.reusableBlock.findMany({where:{active:true},orderBy:[{category:'asc'},{name:'asc'}]}),db.taxonomyTerm.findMany({where:{active:true},orderBy:[{type:'asc'},{sortOrder:'asc'},{name:'asc'}]}),db.navigationPreset.findMany({where:{deletedAt:null},orderBy:[{isGlobal:'desc'},{name:'asc'}]}),db.trustedEmbedSource.findMany({orderBy:{name:'asc'}}),db.media.count({where:{deletedAt:null}}),db.media.aggregate({where:{deletedAt:null},_sum:{size:true}}),db.media.findMany({where:{deletedAt:null,status:'COMPLETE',mimeType:{startsWith:'image/'}},orderBy:{createdAt:'desc'},take:200,select:{id:true,url:true,filename:true,originalName:true,mimeType:true,size:true,width:true,height:true,alt:true,title:true}}),db.project.findMany({where:{deletedAt:null,status:'PUBLISHED',visibility:'PUBLIC',clientOnly:false},orderBy:[{featured:'desc'},{sortOrder:'asc'}],take:50,select:{id:true,title:true,slug:true,category:true,service:true,client:true,coverImage:true,homepageImage:true,featured:true,projectSubtitle:true}}),db.content.findMany({where:{deletedAt:null,status:'PUBLISHED'},orderBy:[{featured:'desc'},{publishedAt:'desc'}],take:30,select:{id:true,title:true,slug:true,category:true,excerpt:true,coverImage:true,publishedAt:true}}),db.brand.findMany({where:{deletedAt:null,active:true},orderBy:{sortOrder:'asc'},take:50,select:{id:true,name:true,logoAsset:true,logoDark:true,url:true,industry:true}}),db.testimonial.findMany({where:{deletedAt:null,published:true},orderBy:[{featured:'desc'},{sortOrder:'asc'}],take:30,select:{id:true,client:true,company:true,role:true,quote:true,photo:true,featured:true}}),pageStudioCreativeTools()
  ]);
  const dynamic={projects,content,brands,testimonials,skills:publicPageStudioSkills(siteSettings.skillsConfig),creativeTools,settings:{menuSets:navigationPresets,siteName:siteSettings.siteName,title:siteSettings.title,navigationConfig:siteSettings.navigationConfig,footerConfig:siteSettings.footerConfig,aboutConfig:siteSettings.aboutConfig,socialLinks:siteSettings.socialLinks,featureFlags:siteSettings.featureFlags}};
  const resolvedPages=pages.map(page=>({...page,blocks:resolveGlobalBlocks(studioBlocksSchema.parse(page.blocks),reusableBlocks)}));
  res.json({systemEnabled:true,schemaVersion:PAGE_STUDIO_SCHEMA_VERSION,widgetRegistry:PAGE_STUDIO_WIDGET_REGISTRY,config:studioConfig,permissions:{editContent:['ADMIN','EDITOR'].includes(role(res)),manageGlobalControls:role(res)==='ADMIN'},pages:resolvedPages,templates,reusableBlocks,taxonomy,navigationPresets,embedSources,media,dynamic,usage:{mediaAssets:mediaCount,mediaBytes:mediaBytes._sum.size||0,configuredMediaQuota:Number(process.env.MEDIA_STORAGE_QUOTA_BYTES||1073741824)},limits:{blobWritesOnPageSave:0,mediaCopiedOnDuplicate:false}});
});

router.get('/pages/:id',async(req,res)=>{const [page,masters]=await Promise.all([db.customPage.findFirst({where:{id:req.params.id,deletedAt:null},include:{taxonomy:{include:{term:true}},navbarPreset:true}}),db.reusableBlock.findMany({where:{active:true}})]);if(!page)return res.status(404).json({error:'Page not found.'});res.json({page:{...page,blocks:resolveGlobalBlocks(studioBlocksSchema.parse(page.blocks),masters)}});});
router.post('/pages',async(req,res)=>{
  const parsed=basePageSchema.safeParse({...req.body,status:'DRAFT'});if(!parsed.success)return res.status(400).json({error:parsed.error.flatten()});
  try{const normalized=await normalizeInput(parsed.data);const {termIds,...data}=normalized;const page=await db.customPage.create({data:{...data,blocks:jsonValue(data.blocks),scheduledAt:data.scheduledAt?new Date(data.scheduledAt):null,taxonomy:{create:termIds.map(termId=>({term:{connect:{id:termId}}}))}}});await db.activityLog.create({data:{action:'CREATE',entity:'CUSTOM_PAGE',entityId:page.id,actorId:actor(res),label:page.title}});res.status(201).json({page});}catch(error){res.status(400).json({error:error instanceof Error?error.message:'Could not create page.'})}
});
router.patch('/pages/:id',async(req,res)=>{
  const existing=await db.customPage.findFirst({where:{id:req.params.id,deletedAt:null}});if(!existing)return res.status(404).json({error:'Page not found.'});
  const expectedUpdatedAt=new Date(String(req.body?.expectedUpdatedAt||req.body?.updatedAt||''));
  if(Number.isNaN(expectedUpdatedAt.getTime()))return res.status(428).json({error:'Reload this page before saving so the current draft version can be verified.',code:'EXPECTED_VERSION_REQUIRED'});
  if(existing.updatedAt.getTime()!==expectedUpdatedAt.getTime())return res.status(409).json({error:'This page changed in another tab or session. Reload it before saving to avoid overwriting newer work.',code:'EDIT_CONFLICT',currentUpdatedAt:existing.updatedAt});
  const merged={...existing,...req.body,status:existing.status,blocks:req.body.blocks??existing.blocks,scheduledAt:req.body.scheduledAt===undefined?(existing.scheduledAt?.toISOString()||null):req.body.scheduledAt,termIds:Array.isArray(req.body.termIds)?req.body.termIds:undefined};const parsed=basePageSchema.safeParse(merged);if(!parsed.success)return res.status(400).json({error:parsed.error.flatten()});
  try{const normalized=await normalizeInput(parsed.data,existing.id);const {termIds,status:_ignoredStatus,...data}=normalized;const page=await db.$transaction(async tx=>{const result=await tx.customPage.updateMany({where:{id:existing.id,updatedAt:expectedUpdatedAt},data:{...data,blocks:jsonValue(data.blocks),scheduledAt:data.scheduledAt?new Date(data.scheduledAt):null}});if(result.count!==1)throw new Error('EDIT_CONFLICT');if(Array.isArray(req.body.termIds)){await tx.pageTaxonomyAssignment.deleteMany({where:{pageId:existing.id}});if(termIds.length)await tx.pageTaxonomyAssignment.createMany({data:termIds.map(termId=>({pageId:existing.id,termId})),skipDuplicates:true})}return tx.customPage.findUniqueOrThrow({where:{id:existing.id}})});res.json({page});}catch(error){if(error instanceof Error&&error.message==='EDIT_CONFLICT')return res.status(409).json({error:'This page changed while you were saving. Reload it before trying again.',code:'EDIT_CONFLICT'});res.status(400).json({error:error instanceof Error?error.message:'Could not save page.'})}
});
const staleStudioEdit={code:'EDIT_CONFLICT',error:'This draft changed in another session. Reload and review the current version before continuing.'};
async function commitPageChange(page:{id:string;updatedAt:Date;title:string}, data:Prisma.CustomPageUncheckedUpdateManyInput, actorId:string|undefined, action:'PUBLISH'|'UNPUBLISH'|'RESTORE', retentionCount?:number, restoredTerms?:string[]){
  return db.$transaction(async tx=>{
    const result=await tx.customPage.updateMany({where:{id:page.id,updatedAt:page.updatedAt,deletedAt:null},data});
    if(!result.count)return null;
    const termIds=(await tx.pageTaxonomyAssignment.findMany({where:{pageId:page.id},select:{termId:true}})).map(item=>item.termId);
    if(action!=='UNPUBLISH')await createRevisionInTransaction(tx,'CUSTOM_PAGE',page.id,{...page,termIds},{
      actorId,summary:action==='PUBLISH'?'Published Page Studio page':'Before revision restore',sourceAction:action,retentionCount
    });
    if(restoredTerms){
      await tx.pageTaxonomyAssignment.deleteMany({where:{pageId:page.id}});
      if(restoredTerms.length)await tx.pageTaxonomyAssignment.createMany({data:restoredTerms.map(termId=>({pageId:page.id,termId}))});
    }
    await tx.activityLog.create({data:{action,entity:'CUSTOM_PAGE',entityId:page.id,actorId,label:page.title}});
    return tx.customPage.findUniqueOrThrow({where:{id:page.id},include:{taxonomy:{include:{term:true}}}});
  });
}

router.post('/pages/:id/preflight',async(req,res)=>{
  const page=await db.customPage.findFirst({where:{id:req.params.id,deletedAt:null}});
  if(!page)return res.status(404).json({error:'Page not found.'});
  if(req.body?.expectedUpdatedAt!==page.updatedAt.toISOString())return res.status(409).json(staleStudioEdit);
  const blocks=studioBlocksSchema.parse(page.blocks);
  const issues=await studioPublishIssues({title:page.title,seoTitle:page.seoTitle,seoDescription:page.seoDescription,templateKey:page.templateKey,blocks});
  res.json({issues});
});
router.post('/pages/:id/publish',async(req,res)=>{
  const page=await db.customPage.findFirst({where:{id:req.params.id,deletedAt:null}});
  if(!page)return res.status(404).json({error:'Page not found.'});
  if(req.body?.expectedUpdatedAt!==page.updatedAt.toISOString())return res.status(409).json(staleStudioEdit);
  const blocks=studioBlocksSchema.parse(page.blocks);
  await validateEmbeds(blocks);
  const issues=await studioPublishIssues({title:page.title,seoTitle:page.seoTitle,seoDescription:page.seoDescription,templateKey:page.templateKey,blocks});
  if(issues.some(issue=>issue.severity==='ERROR'))return res.status(422).json({error:'Publish preflight found required fixes.',issues});
  const studioConfig=await config();
  const now=new Date(),{publishedSnapshot:_previousSnapshot,...pageFields}=page;
  const publishedSnapshot=jsonValue(JSON.parse(JSON.stringify({...pageFields,blocks,publishedPath:page.path,publishedAt:page.publishedAt||now,publicModifiedAt:now})));
  const updated=await commitPageChange(page,{status:'PUBLISHED',publishedPath:page.path,publishedSnapshot,publishedAt:page.publishedAt||now,publicModifiedAt:now},actor(res),'PUBLISH',studioConfig.maxRevisions);
  if(!updated)return res.status(409).json(staleStudioEdit);
  res.json({page:updated,url:updated.publishedPath,issues});
});
router.post('/pages/:id/unpublish',async(req,res)=>{
  const page=await db.customPage.findFirst({where:{id:req.params.id,deletedAt:null}});
  if(!page)return res.status(404).json({error:'Page not found.'});
  if(req.body?.expectedUpdatedAt!==page.updatedAt.toISOString())return res.status(409).json(staleStudioEdit);
  const updated=await commitPageChange(page,{status:'DRAFT',publishedPath:null},actor(res),'UNPUBLISH');
  if(!updated)return res.status(409).json(staleStudioEdit);
  res.json({page:updated});
});
router.post('/pages/:id/duplicate',async(req,res)=>{const source=await db.customPage.findFirst({where:{id:req.params.id,deletedAt:null},include:{taxonomy:true}});if(!source)return res.status(404).json({error:'Page not found.'});let slug=`${source.slug}-copy`,index=2;while(await db.customPage.findUnique({where:{slug}}))slug=`${source.slug}-copy-${index++}`;const rekey=(blocks:StudioBlock[]):StudioBlock[]=>blocks.map(block=>({...block,id:crypto.randomUUID(),children:rekey(block.children||[])}));const page=await db.customPage.create({data:{title:`${source.title} — Copy`,slug,path:`/pages/${slug}`,status:'DRAFT',visibility:source.visibility,templateKey:source.templateKey,blocks:jsonValue(rekey(cloneBlocks(source.blocks))),navbarPresetId:source.navbarPresetId,seoTitle:source.seoTitle,seoDescription:source.seoDescription,ogImage:source.ogImage,noIndex:true,noFollow:source.noFollow,includeSitemap:false,taxonomy:{create:source.taxonomy.map(x=>({term:{connect:{id:x.termId}}}))}}});res.status(201).json({page});});
router.delete('/pages/:id',async(req,res)=>{const page=await db.customPage.update({where:{id:req.params.id},data:{deletedAt:new Date(),status:'ARCHIVED'}});await db.activityLog.create({data:{action:'TRASH',entity:'CUSTOM_PAGE',entityId:page.id,actorId:actor(res),label:page.title}});res.status(204).end();});
router.get('/pages/:id/revisions',async(req,res)=>res.json({revisions:await db.contentRevision.findMany({where:{resourceType:'CUSTOM_PAGE',resourceId:req.params.id},orderBy:{revision:'desc'},take:50})}));
router.post('/pages/:id/revisions/:revisionId/restore',async(req,res)=>{const [page,revision]=await Promise.all([db.customPage.findFirst({where:{id:req.params.id,deletedAt:null}}),db.contentRevision.findUnique({where:{id:req.params.revisionId}})]);if(!page||!revision||revision.resourceType!=='CUSTOM_PAGE'||revision.resourceId!==page.id)return res.status(404).json({error:'Page revision not found.'});
  if(req.body?.expectedUpdatedAt!==page.updatedAt.toISOString())return res.status(409).json(staleStudioEdit);
  const snapshot=revision.snapshot as Record<string,unknown>;
  const parsed=basePageSchema.safeParse({...page,scheduledAt:page.scheduledAt?.toISOString()??null,...snapshot});
  if(!parsed.success)return res.status(422).json({error:'This revision is not a valid page draft.'});
  let restored;
  try{
    const {termIds,status:_status,blocks,scheduledAt,...fields}=await normalizeInput(parsed.data,page.id);
    restored=await commitPageChange(page,{...fields,blocks:jsonValue(blocks),scheduledAt:scheduledAt?new Date(scheduledAt):null},
      actor(res),'RESTORE',undefined,Array.isArray(snapshot.termIds)?termIds:undefined);
  }catch(error){
    if(error instanceof Prisma.PrismaClientKnownRequestError && ['P2002','P2003'].includes(error.code))
      return res.status(409).json({error:'A URL or resource in this revision is no longer available. No changes were saved.'});
    return res.status(422).json({error:'Review the revision content and linked resources before restoring.'});
  }
  if(!restored)return res.status(409).json(staleStudioEdit);
  res.json({page:restored,notice:page.status==='PUBLISHED'?'Revision restored to the working draft. The current live snapshot remains unchanged until you publish again.':'Revision restored to the working draft.'});});

const namedBlocksSchema=z.object({name:z.string().min(1).max(120),slug:z.string().optional(),description:z.string().max(500).nullable().optional(),category:z.string().max(60).default('CONTENT'),mode:z.enum(['GLOBAL','COPY']).default('GLOBAL'),block:studioBlockSchema});
router.post('/reusable-blocks',adminOnly,async(req,res)=>{const p=namedBlocksSchema.safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});const slug=p.data.slug?slugify(p.data.slug):slugify(p.data.name);const row=await db.reusableBlock.create({data:{...p.data,slug,block:jsonValue(p.data.block)}});res.status(201).json({reusableBlock:row});});
router.patch('/reusable-blocks/:id',adminOnly,async(req,res)=>{const p=namedBlocksSchema.partial().safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});const current=await db.reusableBlock.findUnique({where:{id:req.params.id}});if(!current)return res.status(404).json({error:'Reusable block not found.'});const {block,slug,...fields}=p.data;const row=await db.reusableBlock.update({where:{id:current.id},data:{...fields,...(slug?{slug:slugify(slug)}:{}),...(block?{block:jsonValue(block),version:{increment:1}}:{})}});res.json({reusableBlock:row});});
router.delete('/reusable-blocks/:id',adminOnly,async(req,res)=>{await db.reusableBlock.update({where:{id:req.params.id},data:{active:false}});res.status(204).end();});

const templateSchema=z.object({name:z.string().min(1).max(120),slug:z.string().optional(),description:z.string().max(500).nullable().optional(),category:z.string().max(60).default('GENERAL'),thumbnail:nullableUrl,blocks:studioBlocksSchema});
router.post('/templates',adminOnly,async(req,res)=>{const p=templateSchema.safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});const row=await db.pageTemplate.create({data:{...p.data,slug:slugify(p.data.slug||p.data.name),blocks:jsonValue(p.data.blocks)}});res.status(201).json({template:row});});
router.delete('/templates/:id',adminOnly,async(req,res)=>{await db.pageTemplate.update({where:{id:req.params.id},data:{active:false}});res.status(204).end();});

const taxonomySchema=z.object({name:z.string().min(1).max(100),slug:z.string().optional(),type:z.enum(['PAGE_CATEGORY','PAGE_TAG','WIDGET_CATEGORY']).default('PAGE_TAG'),description:z.string().max(500).nullable().optional(),parentId:z.string().nullable().optional(),sortOrder:z.number().int().min(0).max(10000).default(0)});
router.post('/taxonomy',adminOnly,async(req,res)=>{const p=taxonomySchema.safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});const term=await db.taxonomyTerm.create({data:{...p.data,slug:slugify(p.data.slug||p.data.name)}});res.status(201).json({term});});
router.patch('/taxonomy/:id',adminOnly,async(req,res)=>{const p=taxonomySchema.partial().safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});if(p.data.parentId===req.params.id)return res.status(400).json({error:'A taxonomy term cannot be its own parent.'});const term=await db.taxonomyTerm.update({where:{id:req.params.id},data:{...p.data,...(p.data.slug?{slug:slugify(p.data.slug)}:{})}});res.json({term});});
router.delete('/taxonomy/:id',adminOnly,async(req,res)=>{await db.taxonomyTerm.update({where:{id:req.params.id},data:{active:false}});res.status(204).end();});

const NAVIGATION_REVISION='NAVIGATION_PRESET';
function menuDraft(value:any){return navigationPresetSchema.safeParse({name:value?.name,slug:value?.slug,description:value?.description,isGlobal:value?.isGlobal,enabled:value?.enabled,items:value?.items,styles:value?.styles})}
function hasMenuSet(value:unknown,id:string):boolean{
  if(!value||typeof value!=='object')return false;
  const data=value as Record<string,unknown>;
  return data.menuSetId===id||Object.values(data).some(child=>hasMenuSet(child,id));
}
async function menuReferences(){
  const [pages,homepage,blocks]=await Promise.all([
    db.customPage.findMany({where:{deletedAt:null},select:{id:true,title:true,path:true,status:true,navbarPresetId:true,blocks:true,publishedSnapshot:true}}),
    db.homepageSection.findUnique({where:{key:HOMEPAGE_STUDIO_KEY},select:{id:true,label:true,config:true}}),
    db.reusableBlock.findMany({where:{active:true},select:{id:true,name:true,block:true}})
  ]);
  return (preset:Prisma.NavigationPresetGetPayload<{}>)=>{
    const id=preset.id,live=publicMenuSet(preset.publishedSnapshot);
    const pagesUsing=pages.filter(p=>p.navbarPresetId===id||(p.publishedSnapshot as {navbarPresetId?:string}|null)?.navbarPresetId===id)
      .map(({id,title,path,status})=>({id,title,path,status}));
    const widgets=[
      ...pages.filter(p=>hasMenuSet(p.blocks,id)||hasMenuSet(p.publishedSnapshot,id)).map(p=>({surface:'PAGE',id:p.id,title:p.title})),
      ...blocks.filter(b=>hasMenuSet(b.block,id)).map(b=>({surface:'REUSABLE',id:b.id,title:b.name})),
      ...(homepage&&hasMenuSet(homepage.config,id)?[{surface:'HOMEPAGE',id:homepage.id,title:homepage.label}]:[])
    ];
    const locations=live?.styles.locations||[];
    const isGlobal=Boolean(live?.isGlobal),total=pagesUsing.length+widgets.length+locations.length+Number(isGlobal);
    return{isGlobal,locations,pages:pagesUsing,widgets,total,canDelete:total===0};
  };
}
async function navigationUsage(id:string){
  const preset=await navigationRecord(id);
  if(!preset)throw new Error('Menu no longer available.');
  return (await menuReferences())(preset);
}
async function navigationRecord(id:string){return db.navigationPreset.findFirst({where:{id,deletedAt:null}})}
// Serialize assignment transfers with saves and restores. Recheck after the lock,
// because an earlier transaction may have reassigned this menu in the meantime.
const staleMenu={code:'EDIT_CONFLICT',error:'Menu changed in another session. Copy any unsaved edits, then refresh the menu before trying again.'};
async function lockMenu(tx:Prisma.TransactionClient,id:string,expected:unknown){
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(723841) IS NULL AS locked`;
  const row=await tx.navigationPreset.findFirst({where:{id,deletedAt:null}});
  return row && typeof expected==='string' && row.updatedAt.toISOString()===expected ? row : null;
}

async function reviseMenu(id:string,expected:unknown,data:Prisma.NavigationPresetUncheckedUpdateInput,actorId:string|undefined,summary:string,sourceAction:string){
  return db.$transaction(async tx=>{
    const current=await lockMenu(tx,id,expected);
    if(!current)return null;
    await createRevisionInTransaction(tx,NAVIGATION_REVISION,id,current,{actorId,summary,sourceAction});
    return tx.navigationPreset.update({where:{id},data});
  });
}
router.get('/navigation',adminOnly,async(_req,res)=>{const presets=await db.navigationPreset.findMany({where:{deletedAt:null},orderBy:[{isGlobal:'desc'},{name:'asc'}]});const usage=await menuReferences();res.json({presets:presets.map(preset=>({...preset,usage:usage(preset)}))})});
router.post('/navigation',adminOnly,async(req,res)=>{const p=navigationPresetSchema.safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});try{const {slug,...data}=p.data,preset=await db.navigationPreset.create({data:{...data,slug:slugify(slug||data.name)||crypto.randomUUID(),items:jsonValue(data.items),styles:jsonValue(data.styles),status:'DRAFT'}});await db.activityLog.create({data:{action:'CREATE',entity:NAVIGATION_REVISION,entityId:preset.id,actorId:actor(res),label:preset.name}});res.status(201).json({preset,usage:await navigationUsage(preset.id)})}catch(error){if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002')return res.status(409).json({error:'A menu set with that name or slug already exists.'});throw error}});
router.patch('/navigation/:id',adminOnly,async(req,res)=>{const current=await navigationRecord(req.params.id);if(!current)return res.status(404).json({error:'Menu set not found.'});const {expectedUpdatedAt,...changes}=req.body||{};
  if(expectedUpdatedAt!==current.updatedAt.toISOString())return res.status(409).json(staleMenu);
  const merged={name:current.name,slug:current.slug,description:current.description,isGlobal:current.isGlobal,enabled:current.enabled,items:current.items,styles:current.styles,...changes},p=navigationPresetSchema.safeParse(merged);if(!p.success)return res.status(400).json({error:p.error.flatten()});
  const {items,styles,slug,...fields}=p.data;
  const preset=await reviseMenu(current.id,expectedUpdatedAt,{...fields,slug:slugify(slug||fields.name),items:jsonValue(items),styles:jsonValue(styles)},actor(res),'Menu set draft saved','SAVE');
  if(!preset)return res.status(409).json(staleMenu);
  res.json({preset,usage:await navigationUsage(preset.id)})});
router.post('/navigation/:id/publish',adminOnly,async(req,res)=>{const current=await navigationRecord(req.params.id);if(!current)return res.status(404).json({error:'Menu set not found.'});const parsed=menuDraft(current);if(!parsed.success)return res.status(422).json({error:'Resolve menu validation errors before publishing.',issues:parsed.error.flatten()});if(!parsed.data.items.some(item=>item.enabled))return res.status(422).json({error:'Enable at least one link before publishing.'});const now=new Date(),requested=new Set(parsed.data.styles.locations),snapshot={...parsed.data,id:current.id,slug:current.slug,publishedAt:(current.publishedAt||now).toISOString(),publicModifiedAt:now.toISOString()};const preset=await db.$transaction(async tx=>{
    if(req.body?.expectedUpdatedAt!==current.updatedAt.toISOString()||!await lockMenu(tx,current.id,req.body.expectedUpdatedAt))return null;
    const others=await tx.navigationPreset.findMany({where:{id:{not:current.id},deletedAt:null,status:'PUBLISHED'}});
    for(const other of others){const published=publicMenuSet(other.publishedSnapshot),draft=menuDraft(other);if(!published&&!draft.success)continue;const oldLocations=published?.styles.locations||[],nextLocations=oldLocations.filter(location=>!requested.has(location));const losesGlobal=parsed.data.isGlobal&&Boolean(published?.isGlobal||other.isGlobal);if(nextLocations.length===oldLocations.length&&!losesGlobal)continue;const nextPublished=published?{...published,isGlobal:losesGlobal?false:published.isGlobal,styles:{...published.styles,locations:nextLocations}}:other.publishedSnapshot;const nextStyles=draft.success?{...draft.data.styles,locations:draft.data.styles.locations.filter(location=>!requested.has(location))}:other.styles;await createRevisionInTransaction(tx,NAVIGATION_REVISION,other.id,other,{actorId:actor(res),summary:'Before reassignment to '+current.name,sourceAction:'REASSIGN'});
      await tx.navigationPreset.update({where:{id:other.id},data:{publicModifiedAt:now,isGlobal:losesGlobal?false:other.isGlobal,styles:jsonValue(nextStyles),publishedSnapshot:jsonValue(nextPublished)}})}
    await createRevisionInTransaction(tx,NAVIGATION_REVISION,current.id,current,{actorId:actor(res),summary:'Menu set published',sourceAction:'PUBLISH'});
    return tx.navigationPreset.update({where:{id:current.id},data:{status:'PUBLISHED',publishedSnapshot:jsonValue(snapshot),publishedAt:current.publishedAt||now,publicModifiedAt:now}})
  });if(!preset)return res.status(409).json(staleMenu);
  await db.activityLog.create({data:{action:'PUBLISH',entity:NAVIGATION_REVISION,entityId:preset.id,actorId:actor(res),label:preset.name}});res.json({preset,menuSet:publicMenuSet(preset.publishedSnapshot),usage:await navigationUsage(preset.id)})});
router.get('/navigation/:id/usage',adminOnly,async(req,res)=>{if(!await navigationRecord(req.params.id))return res.status(404).json({error:'Menu set not found.'});res.json({usage:await navigationUsage(req.params.id)})});
router.get('/navigation/:id/revisions',adminOnly,async(req,res)=>{if(!await navigationRecord(req.params.id))return res.status(404).json({error:'Menu set not found.'});res.json({revisions:await db.contentRevision.findMany({where:{resourceType:NAVIGATION_REVISION,resourceId:req.params.id},orderBy:{revision:'desc'},take:50,select:{id:true,revision:true,summary:true,sourceAction:true,actorId:true,createdAt:true}})})});
router.get('/navigation/:id/revisions/:revisionId',adminOnly,async(req,res)=>{const revision=await db.contentRevision.findFirst({where:{id:req.params.revisionId,resourceType:NAVIGATION_REVISION,resourceId:req.params.id}});if(!revision)return res.status(404).json({error:'Menu revision not found.'});res.json({revision})});
router.post('/navigation/:id/revisions/:revisionId/restore',adminOnly,async(req,res)=>{const [current,revision]=await Promise.all([navigationRecord(req.params.id),db.contentRevision.findFirst({where:{id:req.params.revisionId,resourceType:NAVIGATION_REVISION,resourceId:req.params.id}})]);if(!current||!revision)return res.status(404).json({error:'Menu revision not found.'});const snapshot=menuDraft(revision.snapshot);if(!snapshot.success)return res.status(422).json({error:'This revision cannot be restored because its menu data is invalid.'});
  const {items,styles,slug,...fields}=snapshot.data;
  const preset=await reviseMenu(current.id,req.body?.expectedUpdatedAt,{...fields,slug:slugify(slug||fields.name),items:jsonValue(items),styles:jsonValue(styles)},actor(res),'Before restoring revision '+revision.revision,'RESTORE');
  if(!preset)return res.status(409).json(staleMenu);
  res.json({preset,notice:current.status==='PUBLISHED'?'Revision restored to the working draft. The live menu stays unchanged until you publish again.':'Revision restored to the working draft.'})});
router.delete('/navigation/:id',adminOnly,async(req,res)=>{const preset=await navigationRecord(req.params.id);if(!preset)return res.status(404).json({error:'Menu set not found.'});const usage=await navigationUsage(preset.id);if(!usage.canDelete)return res.status(409).json({error:'Remove this menu set from every location, page and widget before deleting it.',usage});
  const removed=await reviseMenu(preset.id,req.body?.expectedUpdatedAt,{enabled:false,isGlobal:false,deletedAt:new Date()},actor(res),'Menu set moved to trash','DELETE');
  if(!removed)return res.status(409).json(staleMenu);
  res.status(204).end()});

const embedSchema=z.object({name:z.string().min(1).max(120),origin:z.string().url(),enabled:z.boolean().default(true),allowIframe:z.boolean().default(true),allowRemoteJson:z.boolean().default(false)});
function normalizeEmbedOrigin(value:string){const url=new URL(value);if(url.protocol!=='https:')throw new Error('Trusted embed origins must use HTTPS.');return url.origin}
router.post('/embed-sources',adminOnly,async(req,res)=>{const p=embedSchema.safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});try{const source=await db.trustedEmbedSource.create({data:{...p.data,origin:normalizeEmbedOrigin(p.data.origin)}});res.status(201).json({source});}catch(error){res.status(400).json({error:error instanceof Error?error.message:'Could not add embed source.'})}});
router.patch('/embed-sources/:id',adminOnly,async(req,res)=>{const p=embedSchema.partial().safeParse(req.body);if(!p.success)return res.status(400).json({error:p.error.flatten()});try{const data={...p.data,...(p.data.origin?{origin:normalizeEmbedOrigin(p.data.origin)}:{})};const source=await db.trustedEmbedSource.update({where:{id:req.params.id},data});res.json({source});}catch(error){res.status(400).json({error:error instanceof Error?error.message:'Could not update embed source.'})}});
router.delete('/embed-sources/:id',adminOnly,async(req,res)=>{await db.trustedEmbedSource.update({where:{id:req.params.id},data:{enabled:false}});res.status(204).end();});

async function homepageStudioRow(){
  return db.homepageSection.upsert({
    where:{key:HOMEPAGE_STUDIO_KEY},
    create:{key:HOMEPAGE_STUDIO_KEY,label:'Homepage Studio State',enabled:false,sortOrder:100,config:jsonValue(defaultHomepageStudioState())},
    update:{}
  });
}

async function validateHomepageEmbeds(layout:z.infer<typeof homepageStudioLayoutSchema>){
  const embeds=collectHomepageBlocks(layout).filter(block=>block.type==='WEBSITE_EMBED'&&String(block.data.url||'').trim());
  if(!embeds.length)return;
  const sources=await db.trustedEmbedSource.findMany({where:{enabled:true,allowIframe:true},select:{origin:true}});
  const allowed=new Set(sources.map(source=>source.origin));
  ['https://www.youtube.com','https://youtube.com','https://www.youtube-nocookie.com','https://player.vimeo.com','https://www.figma.com'].forEach(origin=>allowed.add(origin));
  for(const block of embeds){
    let url:URL;
    try{url=new URL(String(block.data.url||''))}catch{throw new Error('Website embed blocks require a valid HTTPS URL.')}
    if(url.protocol!=='https:'||!allowed.has(url.origin))throw new Error(`Embed origin ${url.origin} is not in Trusted Embed Sources.`);
  }
}

router.get('/homepage-studio',async(_req,res)=>{
  const [row,embedSources,site,projectCount,brandCount,testimonialCount,projects,brands,homepageSections]=await Promise.all([
    homepageStudioRow(),
    db.trustedEmbedSource.findMany({where:{enabled:true,allowIframe:true},orderBy:{name:'asc'}}),
    settings(),
    db.project.count({where:{deletedAt:null}}),
    db.brand.count({where:{deletedAt:null,active:true}}),
    db.testimonial.count({where:{deletedAt:null}}),
    db.project.findMany({where:{deletedAt:null,status:'PUBLISHED',visibility:'PUBLIC',clientOnly:false},orderBy:[{featured:'desc'},{sortOrder:'asc'}],take:12,select:{id:true,title:true,slug:true,category:true,service:true,client:true,coverImage:true,homepageImage:true,featured:true,projectSubtitle:true,description:true,results:true,resultMetrics:{where:{verified:true,visible:true},orderBy:{sortOrder:'asc'},take:3,select:{id:true,label:true,value:true,prefix:true,suffix:true,publicNote:true}}}}),
    db.brand.findMany({where:{deletedAt:null,active:true},orderBy:{sortOrder:'asc'},take:30,select:{id:true,name:true,logoAsset:true,logoDark:true,url:true,industry:true}}),
    db.homepageSection.findMany({where:{key:{not:HOMEPAGE_STUDIO_KEY}},orderBy:{sortOrder:'asc'}})
  ]);
  const resolvedSections=resolveHomepageStudioSections(site as unknown as Record<string,any>,homepageSections);
  resolvedSections.brands.managedCount=brandCount;
  resolvedSections.featured_slider.managedCount=projectCount;
  resolvedSections.selected_work.managedCount=projectCount;
  resolvedSections.editorial_modules.managedCount=projectCount;
  resolvedSections.clients.managedCount=testimonialCount;
  res.json({state:parseHomepageStudioState(row.config),permissions:{editContent:['ADMIN','EDITOR'].includes(role(res))},embedSources,resolvedSections,projects,brands,settings:{menuSets:await db.navigationPreset.findMany({where:{deletedAt:null},select:{id:true,name:true,items:true,styles:true,isGlobal:true,status:true}}),siteName:site.siteName,socialLinks:site.socialLinks,aboutConfig:site.aboutConfig,email:site.email,availability:site.availability,availabilityLabel:site.availabilityLabel}});
});

router.patch('/homepage-studio',async(req,res)=>{
  const parsed=homepageStudioLayoutSchema.safeParse(req.body?.layout);if(!parsed.success)return res.status(400).json({error:parsed.error.flatten()});
  try{
    await validateHomepageEmbeds(parsed.data);
    const row=await homepageStudioRow(),current=parseHomepageStudioState(row.config),now=new Date().toISOString();
    const expected=req.body?.expectedUpdatedAt??null;
    if(current.updatedAt!==expected)return res.status(409).json({error:'The homepage draft changed in another tab or session. Reload before saving to protect the newer version.',code:'EDIT_CONFLICT',currentUpdatedAt:current.updatedAt});
    const next={...current,draft:parsed.data,updatedAt:now};
    const result=await db.homepageSection.updateMany({where:{id:row.id,updatedAt:row.updatedAt},data:{config:jsonValue(next)}});
    if(result.count!==1)return res.status(409).json({error:'The homepage draft changed while saving. Reload before trying again.',code:'EDIT_CONFLICT'});
    res.json({state:next});
  }catch(error){res.status(400).json({error:error instanceof Error?error.message:'Could not save Homepage Studio draft.'})}
});

router.post('/homepage-studio/publish',async(req,res)=>{
  try{
    const row=await homepageStudioRow(),current=parseHomepageStudioState(row.config),layout=homepageStudioLayoutSchema.parse(req.body?.layout||current.draft);
    const expected=req.body?.expectedUpdatedAt??null;
    if(current.updatedAt!==expected)return res.status(409).json({error:'The homepage draft changed before publish. Reload and review the latest version first.',code:'EDIT_CONFLICT',currentUpdatedAt:current.updatedAt});
    await validateHomepageEmbeds(layout);
    const issues=await studioPublishIssues({homepage:true,blocks:collectHomepageBlocks(layout) as unknown as StudioBlock[]}),blocking=issues.filter(issue=>issue.severity==='ERROR');
    if(blocking.length)return res.status(422).json({error:'Homepage publish preflight found required fixes.',issues});
    const studioConfig=await config();
    const now=new Date().toISOString(),next={live:true,draft:layout,published:layout,updatedAt:now,publishedAt:now};
    const saved=await db.$transaction(async tx=>{
      const result=await tx.homepageSection.updateMany({where:{id:row.id,updatedAt:row.updatedAt},data:{config:jsonValue(next)}});
      if(!result.count)return false;
      await createRevisionInTransaction(tx,'HOMEPAGE_STUDIO',row.id,current,{actorId:actor(res),summary:'Published Homepage Studio layout',sourceAction:'PUBLISH',retentionCount:studioConfig.maxRevisions});
      await tx.activityLog.create({data:{action:'PUBLISH',entity:'HOMEPAGE_STUDIO',entityId:row.id,actorId:actor(res),label:'Homepage Studio layout published'}});
      return true;
    });
    if(!saved)return res.status(409).json(staleStudioEdit);
    res.json({state:next,issues});
  }catch(error){res.status(400).json({error:error instanceof Error?error.message:'Could not publish Homepage Studio.'})}
});

router.post('/homepage-studio/disable',async(req,res)=>{
  const row=await homepageStudioRow(),current=parseHomepageStudioState(row.config),next={...current,live:false,updatedAt:new Date().toISOString()};
  if(req.body?.expectedUpdatedAt!==current.updatedAt)return res.status(409).json(staleStudioEdit);
  const result=await db.homepageSection.updateMany({where:{id:row.id,updatedAt:row.updatedAt},data:{config:jsonValue(next)}});
  if(!result.count)return res.status(409).json(staleStudioEdit);
  await db.activityLog.create({data:{action:'UNPUBLISH',entity:'HOMEPAGE_STUDIO',entityId:row.id,actorId:actor(res),label:'Homepage Studio layout disabled'}});
  res.json({state:next});
});

router.get('/homepage-studio/revisions',async(_req,res)=>{
  const row=await homepageStudioRow();
  res.json({revisions:await db.contentRevision.findMany({where:{resourceType:'HOMEPAGE_STUDIO',resourceId:row.id},orderBy:{revision:'desc'},take:50})});
});

router.post('/homepage-studio/revisions/:revisionId/restore',async(req,res)=>{
  const [row,revision]=await Promise.all([homepageStudioRow(),db.contentRevision.findUnique({where:{id:req.params.revisionId}})]);
  if(!revision||revision.resourceType!=='HOMEPAGE_STUDIO'||revision.resourceId!==row.id)return res.status(404).json({error:'Homepage Studio revision not found.'});
  const current=parseHomepageStudioState(row.config),snapshot=parseHomepageStudioState(revision.snapshot),next={...current,draft:revision.sourceAction==='RESTORE'?snapshot.draft:snapshot.published||snapshot.draft,updatedAt:new Date().toISOString()};
  if(req.body?.expectedUpdatedAt!==current.updatedAt)return res.status(409).json(staleStudioEdit);
  const saved=await db.$transaction(async tx=>{
    const result=await tx.homepageSection.updateMany({where:{id:row.id,updatedAt:row.updatedAt},data:{config:jsonValue(next)}});
    if(!result.count)return false;
    await createRevisionInTransaction(tx,'HOMEPAGE_STUDIO',row.id,current,{actorId:actor(res),summary:'Before homepage revision restore',sourceAction:'RESTORE'});
    return true;
  });
  if(!saved)return res.status(409).json(staleStudioEdit);
  res.json({state:next,notice:'Revision restored to draft. Publish when the preview is ready.'});
});

router.patch('/config',adminOnly,async(req,res)=>{const current=await config(),parsed=pageStudioConfigSchema.safeParse({...current,...req.body});if(!parsed.success)return res.status(400).json({error:parsed.error.flatten()});const row=await settings();await createRevision('SITE_SETTINGS',row.id,row,{actorId:actor(res),summary:'Page Studio configuration saved',sourceAction:'SAVE'});const updated=await db.siteSettings.update({where:{id:row.id},data:{pageStudioConfig:jsonValue(parsed.data)}});res.json({config:parsePageStudioConfig(updated.pageStudioConfig)});});

export default router;
