import {Router} from 'express';
import {z} from 'zod';
import {db} from '../lib/db.js';
import {hashReviewToken,newReviewToken} from '../lib/review-access.js';
import {productionOrigin} from '../lib/origin.js';
import {lockReviewWorkspace,parsePortalConfig,portalConfigSchema} from '../lib/client-portal.js';

const router=Router();
router.use((_req,res,next)=>{res.set('Cache-Control','private, no-store');next()});
router.get('/:id/history',async(req,res)=>{
  const workspace=await db.reviewWorkspace.findUnique({
    where:{id:req.params.id},
    select:{
      id:true,title:true,status:true,closedAt:true,
      versions:{orderBy:{version:'asc'},select:{id:true,version:true,label:true,note:true,createdAt:true}},
      comments:{orderBy:{createdAt:'asc'},select:{versionId:true,authorName:true,body:true,anchor:true,createdAt:true}},
      decisions:{orderBy:{createdAt:'asc'},select:{versionId:true,actorName:true,decision:true,note:true,createdAt:true}}
    }
  });
  if(!workspace)return res.status(404).json({error:'Workspace not found.'});
  res.json({exportedAt:new Date(),workspace});
});
type MutationResult={status:number,body:unknown};
async function mutate(id:string,res:import('express').Response,fn:(tx:import('@prisma/client').Prisma.TransactionClient)=>Promise<MutationResult>){
  const result=await db.$transaction(async tx=>{
    await lockReviewWorkspace(tx,id);
    return fn(tx);
  });
  return res.status(result.status).json(result.body);
}
const actor=(res:any)=>res.locals.currentUser?.id||res.locals.user?.sub;
const workspaceSchema=z.object({title:z.string().trim().min(1).max(140),projectId:z.string().trim().max(120).optional().nullable()}).strict();
const versionSchema=z.object({label:z.string().trim().min(1).max(120),mediaId:z.string().min(1),note:z.string().trim().max(1200).optional().nullable()}).strict();
const tokenSchema=z.object({label:z.string().trim().max(80).optional().nullable(),canComment:z.boolean().default(true),canDecide:z.boolean().default(false),expiresInDays:z.number().int().min(1).max(30).default(7)}).strict();

router.get('/',async(_req,res)=>{const rows=await db.reviewWorkspace.findMany({orderBy:{updatedAt:'desc'},include:{_count:{select:{versions:true,tokens:true,comments:true,decisions:true}}}});res.json({workspaces:rows.map(row=>({...row,portalConfig:parsePortalConfig(row.portalConfig)}))})});
router.get('/:id',async(req,res)=>{const workspace=await db.reviewWorkspace.findUnique({where:{id:req.params.id},include:{versions:{orderBy:{version:'desc'}},tokens:{select:{id:true,label:true,canComment:true,canDecide:true,expiresAt:true,revokedAt:true,createdAt:true}},comments:{orderBy:{createdAt:'desc'},take:100},decisions:{orderBy:{createdAt:'desc'},take:100}}});if(!workspace)return res.status(404).json({error:'Review workspace not found.'});res.json({workspace:{...workspace,portalConfig:parsePortalConfig(workspace.portalConfig)}})});
router.post('/',async(req,res)=>{const parsed=workspaceSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Invalid review workspace.',issues:parsed.error.flatten()});if(parsed.data.projectId&&!await db.project.findFirst({where:{id:parsed.data.projectId,deletedAt:null},select:{id:true}}))return res.status(422).json({error:'Select an existing project.'});
  const workspace=await db.reviewWorkspace.create({data:{...parsed.data,createdById:actor(res)}});await db.activityLog.create({data:{action:'REVIEW_WORKSPACE_CREATED',entity:'REVIEW_WORKSPACE',entityId:workspace.id,actorId:actor(res),label:workspace.title}});res.status(201).json({workspace})});
router.patch('/:id/portal',async(req,res)=>mutate(req.params.id,res,async tx=>{
  const {expectedUpdatedAt,...config}=req.body??{};
  const parsed=portalConfigSchema.safeParse(config);
  if(!parsed.success)return {status:400,body:{error:'Invalid client portal progress.',issues:parsed.error.flatten()}};
  const existing=await tx.reviewWorkspace.findUnique({where:{id:req.params.id},select:{id:true,title:true,status:true,updatedAt:true}});
  if(!existing)return {status:404,body:{error:'Review workspace not found.'}};
  if(existing.status!=='OPEN')return {status:409,body:{error:'Closed workspaces cannot be changed.'}};
  if(expectedUpdatedAt!==existing.updatedAt.toISOString())return {status:409,body:{error:'Progress changed in another tab. Copy your edits and reopen the project before saving.'}};
  const workspace=await tx.reviewWorkspace.update({where:{id:existing.id},data:{portalConfig:parsed.data},select:{id:true,title:true,status:true,updatedAt:true,portalConfig:true}});
  await tx.activityLog.create({data:{action:'CLIENT_PORTAL_PROGRESS_UPDATED',entity:'REVIEW_WORKSPACE',entityId:workspace.id,actorId:actor(res),label:`${workspace.title} · ${parsed.data.phase} · ${parsed.data.progress}%`}});
  return {status:200,body:{workspace:{...workspace,portalConfig:parsePortalConfig(workspace.portalConfig)}}};
}));
router.post('/:id/versions',async(req,res)=>mutate(req.params.id,res,async tx=>{
  const parsed=versionSchema.safeParse(req.body);
  if(!parsed.success)return {status:400,body:{error:'Invalid review version.',issues:parsed.error.flatten()}};
  const [workspace,media]=await Promise.all([tx.reviewWorkspace.findUnique({where:{id:req.params.id}}),tx.media.findUnique({where:{id:parsed.data.mediaId}})]);
  if(!workspace||workspace.status!=='OPEN')return {status:409,body:{error:'Review workspace is not open.'}};
  if(!media||media.deletedAt||media.status!=='COMPLETE'||media.visibility!=='PUBLIC')return {status:422,body:{error:'Only an existing public, complete Media Library asset can be reviewed. Confidential delivery is not enabled.'}};
  const latest=await tx.reviewVersion.findFirst({where:{workspaceId:workspace.id},orderBy:{version:'desc'},select:{version:true}});
  const version=await tx.reviewVersion.create({data:{workspaceId:workspace.id,version:(latest?.version||0)+1,label:parsed.data.label,mediaId:media.id,publicUrl:media.url,note:parsed.data.note,createdById:actor(res)}});
  await tx.activityLog.create({data:{action:'REVIEW_VERSION_CREATED',entity:'REVIEW_VERSION',entityId:version.id,actorId:actor(res),label:`${workspace.title} · v${version.version}`}});
  return {status:201,body:{version}};
}));
router.post('/:id/tokens',async(req,res)=>mutate(req.params.id,res,async tx=>{
  const parsed=tokenSchema.safeParse(req.body);
  if(!parsed.success)return {status:400,body:{error:'Invalid review access request.',issues:parsed.error.flatten()}};
  const workspace=await tx.reviewWorkspace.findUnique({where:{id:req.params.id}});
  if(!workspace||workspace.status!=='OPEN')return {status:409,body:{error:'Review workspace is not open.'}};
  const rawToken=newReviewToken(),expiresAt=new Date(Date.now()+parsed.data.expiresInDays*86400000);
  const token=await tx.reviewAccessToken.create({data:{workspaceId:workspace.id,tokenHash:hashReviewToken(rawToken),label:parsed.data.label,canComment:parsed.data.canComment,canDecide:parsed.data.canDecide,expiresAt,createdById:actor(res)},select:{id:true,label:true,canComment:true,canDecide:true,expiresAt:true,createdAt:true}});
  await tx.activityLog.create({data:{action:'REVIEW_TOKEN_CREATED',entity:'REVIEW_ACCESS_TOKEN',entityId:token.id,actorId:actor(res),label:`${workspace.title} · expires ${expiresAt.toISOString()}`}});
  return {status:201,body:{token,shareUrl:`${productionOrigin()}/creative-review.html#${rawToken}`,rawToken}};
}));
router.post('/:id/tokens/:tokenId/revoke',async(req,res)=>mutate(req.params.id,res,async tx=>{
  const token=await tx.reviewAccessToken.findFirst({where:{id:req.params.tokenId,workspaceId:req.params.id}});
  if(!token)return {status:404,body:{error:'Review access token not found.'}};
  if(token.revokedAt)return {status:200,body:{token:{id:token.id,revokedAt:token.revokedAt}}};
  const updated=await tx.reviewAccessToken.update({where:{id:token.id},data:{revokedAt:new Date()}});
  await tx.activityLog.create({data:{action:'REVIEW_TOKEN_REVOKED',entity:'REVIEW_ACCESS_TOKEN',entityId:token.id,actorId:actor(res),label:req.params.id}});
  return {status:200,body:{token:{id:updated.id,revokedAt:updated.revokedAt}}};
}));
router.post('/:id/close',async(req,res)=>mutate(req.params.id,res,async tx=>{
  const prior=await tx.reviewWorkspace.findUnique({where:{id:req.params.id}});
  if(!prior)return {status:404,body:{error:'Workspace not found.'}};
  if(prior.status==='CLOSED')return {status:200,body:{workspace:prior}};
  const workspace=await tx.reviewWorkspace.update({where:{id:req.params.id},data:{status:'CLOSED',closedAt:new Date()}});
  await tx.reviewAccessToken.updateMany({where:{workspaceId:workspace.id,revokedAt:null},data:{revokedAt:new Date()}});
  await tx.activityLog.create({data:{action:'REVIEW_WORKSPACE_CLOSED',entity:'REVIEW_WORKSPACE',entityId:workspace.id,actorId:actor(res),label:workspace.title}});
  return {status:200,body:{workspace}};
}));

export default router;
