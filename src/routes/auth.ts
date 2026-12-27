import { Router } from 'express';
import { z } from 'zod';
import { db } from '../lib/db.js';
import { clearSession, hashPassword, setSession, verifyPassword, requireAuth } from '../lib/auth.js';
import { Prisma } from '@prisma/client';
import { updateAdminSecurityCache } from '../lib/admin-security.js';
import { newResetToken, resetTokenHash, sendPasswordResetEmail } from '../lib/password-reset.js';

const router = Router();
const workspaceSchema=z.object({
  name:z.string().trim().min(1).max(42),
  subtitle:z.string().trim().max(64)
}).strict();
function workspaceIdentity(value:unknown){
  const result=workspaceSchema.safeParse((value as {workspace?:unknown}|null)?.workspace);
  return result.success?result.data:{name:'MAHMUDUL',subtitle:'CREATIVE CMS'};
}
const loginSchema = z.object({ email: z.string().email().max(254), password: z.string().min(8).max(128) }).strict();
const newPasswordSchema=z.string().min(12).max(128);
const invalidPasswordHash='$2b$12$AoAR1PRWGAPRx7VcDYVuTOC9/eZLgsb6cTP7yo9DfMOhnltwUnkBW';

router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next()});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid credentials format' });
  const user = await db.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  const passwordValid=await verifyPassword(parsed.data.password,user?.passwordHash||invalidPasswordHash);
  if (!user || !user.active || !passwordValid) return res.status(401).json({ error: 'Invalid email or password' });
  setSession(res, user.id, user.role,user.updatedAt);
  res.json({ user: { id: user.id, email: user.email, role: user.role } });
});

router.post('/forgot-password',async(req,res)=>{
  const started=Date.now(),parsed=z.object({email:z.string().email().max(254)}).strict().safeParse(req.body);
  if(parsed.success){
    const user=await db.user.findUnique({where:{email:parsed.data.email.toLowerCase()},select:{id:true,email:true,active:true}});
    if(user?.active){
      const token=newResetToken(),now=new Date(),expiresAt=new Date(now.getTime()+30*60*1000);
      const settings=await db.siteSettings.findFirst({select:{siteName:true,securityConfig:true}});
      const security=settings?.securityConfig&&typeof settings.securityConfig==='object'&&!Array.isArray(settings.securityConfig)?settings.securityConfig as Record<string,unknown>:{};
      const adminPath=typeof security.adminPath==='string'?security.adminPath:'/manage-portfolio';
      await db.$transaction([
        db.passwordResetToken.deleteMany({where:{userId:user.id,usedAt:null}}),
        db.passwordResetToken.create({data:{userId:user.id,tokenHash:resetTokenHash(token),expiresAt}})
      ]);
      const delivery=await sendPasswordResetEmail({email:user.email,adminPath,token,siteName:settings?.siteName||'Mahmudul Hassan'});
      if(!delivery.sent){
        await db.passwordResetToken.deleteMany({where:{userId:user.id,tokenHash:resetTokenHash(token)}});
        console.warn('Password reset email was not accepted by the provider.');
      }else await db.activityLog.create({data:{action:'PASSWORD_RESET_REQUESTED',entity:'USER',entityId:user.id,label:'One-time recovery email accepted by provider'}});
    }
  }
  const remaining=900-(Date.now()-started);if(remaining>0)await new Promise(resolve=>setTimeout(resolve,remaining));
  return res.status(202).json({message:'If an active account matches that email, a one-time reset link will be sent.'});
});

router.post('/reset-password',async(req,res)=>{
  const parsed=z.object({token:z.string().regex(/^[A-Za-z0-9_-]{40,100}$/),password:newPasswordSchema}).strict().safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Use a valid reset link and a password of at least 12 characters.'});
  const tokenHash=resetTokenHash(parsed.data.token),now=new Date();
  const reset=await db.passwordResetToken.findUnique({where:{tokenHash},include:{user:{select:{id:true,email:true,role:true,active:true}}}});
  if(!reset||reset.usedAt||reset.expiresAt<=now||!reset.user.active)return res.status(400).json({error:'This reset link is invalid or has expired. Request a new one.'});
  const passwordHash=await hashPassword(parsed.data.password);
  try{
    await db.$transaction(async tx=>{
      const claimed=await tx.passwordResetToken.updateMany({where:{id:reset.id,userId:reset.userId,usedAt:null,expiresAt:{gt:now}},data:{usedAt:now}});
      if(claimed.count!==1)throw new Error('RESET_ALREADY_USED');
      await tx.user.update({where:{id:reset.userId},data:{passwordHash}});
      await tx.passwordResetToken.updateMany({where:{userId:reset.userId,usedAt:null},data:{usedAt:now}});
      await tx.activityLog.create({data:{action:'PASSWORD_RESET_COMPLETED',entity:'USER',entityId:reset.userId,label:'Password reset through one-time recovery link'}});
    });
  }catch(error){if(error instanceof Error&&error.message==='RESET_ALREADY_USED')return res.status(409).json({error:'This reset link has already been used.'});throw error;}
  clearSession(res);
  res.json({message:'Password updated. Sign in with your new password.'});
});
router.post('/logout', (_req, res) => { clearSession(res); res.status(204).end(); });
router.get('/me', requireAuth, async (_req, res) => {
  const user = await db.user.findUnique({ where: { id: res.locals.user.sub }, select: { id: true, email: true, role: true, active:true, createdAt: true, updatedAt: true } });
  if (!user?.active) return res.status(401).json({ error: 'Session user is unavailable' });
  const settings=await db.siteSettings.findFirst({select:{securityConfig:true}});
  res.set('Cache-Control','no-store').json({user,workspace:workspaceIdentity(settings?.securityConfig)});
});

router.post('/password', requireAuth, async (req, res) => {
  const parsed = z.object({ currentPassword: z.string().min(8).max(128), newPassword: newPasswordSchema }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'New password must be between 12 and 128 characters.' });
  if (parsed.data.currentPassword === parsed.data.newPassword) return res.status(400).json({ error: 'New password must be different from the current password.' });
  const user = await db.user.findUnique({ where: { id: res.locals.user.sub } });
  if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) return res.status(401).json({ error: 'Current password is incorrect.' });
  const passwordHash = await hashPassword(parsed.data.newPassword);
  const [updated] = await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordHash } }),
    db.passwordResetToken.deleteMany({where:{userId:user.id}})
  ]);
  setSession(res, updated.id, updated.role,updated.updatedAt);
  res.json({ user: { id: updated.id, email: updated.email, role: updated.role } });
});

const roles=['ADMIN','EDITOR','WRITER','MODERATOR','VIEWER'] as const;
async function requireAdminUser(res:any){const user=await db.user.findUnique({where:{id:res.locals.user.sub},select:{id:true,role:true,active:true}});return user?.active&&user.role==='ADMIN'?user:null}
router.get('/users',requireAuth,async(_req,res)=>{if(!await requireAdminUser(res))return res.status(403).json({error:'Administrator access is required.'});const users=await db.user.findMany({orderBy:[{role:'asc'},{email:'asc'}],select:{id:true,email:true,role:true,active:true,createdAt:true,updatedAt:true}});res.json({users,roles,permissions:{ADMIN:'Full CMS, security and user management',EDITOR:'Projects, journal, brands, media and page builders',WRITER:'Projects and journal drafts',MODERATOR:'Leads, testimonials and client review workflows',VIEWER:'Read-only CMS access'}})});
router.post('/users',requireAuth,async(req,res)=>{if(!await requireAdminUser(res))return res.status(403).json({error:'Administrator access is required.'});const parsed=z.object({email:z.string().email(),password:newPasswordSchema,role:z.enum(roles).default('VIEWER')}).safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Use a valid email, a password of at least 12 characters and an allowed role.'});try{const user=await db.user.create({data:{email:parsed.data.email.toLowerCase(),passwordHash:await hashPassword(parsed.data.password),role:parsed.data.role},select:{id:true,email:true,role:true,active:true,createdAt:true,updatedAt:true}});await db.activityLog.create({data:{action:'USER_CREATED',entity:'USER',entityId:user.id,actorId:res.locals.user.sub,label:`${user.email} · ${user.role}`}});res.status(201).json({user})}catch{return res.status(409).json({error:'That email already has an account.'})}});
router.patch('/users/:id',requireAuth,async(req,res)=>{const admin=await requireAdminUser(res);if(!admin)return res.status(403).json({error:'Administrator access is required.'});const parsed=z.object({role:z.enum(roles).optional(),active:z.boolean().optional(),password:newPasswordSchema.optional()}).refine(value=>Object.keys(value).length>0).safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Invalid account update. Temporary passwords must be at least 12 characters.'});const target=await db.user.findUnique({where:{id:String(req.params.id)}});if(!target)return res.status(404).json({error:'User not found.'});if(target.id===admin.id&&(parsed.data.active===false||parsed.data.role&&parsed.data.role!=='ADMIN'))return res.status(400).json({error:'You cannot remove your own administrator access.'});if(target.role==='ADMIN'&&(parsed.data.active===false||parsed.data.role&&parsed.data.role!=='ADMIN')){const activeAdmins=await db.user.count({where:{role:'ADMIN',active:true}});if(activeAdmins<=1)return res.status(400).json({error:'At least one active administrator is required.'})}const {password,...data}=parsed.data;const user=await db.user.update({where:{id:target.id},data:{...data,...(password?{passwordHash:await hashPassword(password)}:{})},select:{id:true,email:true,role:true,active:true,createdAt:true,updatedAt:true}});await db.activityLog.create({data:{action:'USER_UPDATED',entity:'USER',entityId:user.id,actorId:res.locals.user.sub,label:`${user.email} · ${user.role} · ${user.active?'ACTIVE':'DISABLED'}`}});res.json({user})});

const themeSchema=z.object({preset:z.enum(['MIDNIGHT_LIME','GRAPHITE_BLUE','WARM_EDITORIAL','CUSTOM']).default('MIDNIGHT_LIME'),background:z.string().regex(/^#[0-9a-f]{6}$/i).default('#090a09'),panel:z.string().regex(/^#[0-9a-f]{6}$/i).default('#0d0f0e'),text:z.string().regex(/^#[0-9a-f]{6}$/i).default('#f3f4ef'),muted:z.string().regex(/^#[0-9a-f]{6}$/i).default('#8e948d'),accent:z.string().regex(/^#[0-9a-f]{6}$/i).default('#c6ff4c'),grainStyle:z.enum(['FINE','FILM','PAPER','OFF']).default('FINE'),grainOpacity:z.number().min(0).max(.18).default(.045),grainScale:z.number().min(.5).max(3).default(1),headingFont:z.enum(['SPACE_GROTESK','DM_SANS','SYSTEM','EDITORIAL_SERIF']).default('SPACE_GROTESK'),bodyFont:z.enum(['DM_SANS','SPACE_GROTESK','SYSTEM','EDITORIAL_SERIF']).default('DM_SANS'),containerWidth:z.number().int().min(960).max(1600).default(1320),sectionSpacing:z.number().int().min(48).max(180).default(96),radiusBase:z.number().int().min(0).max(40).default(0),motionScale:z.number().min(0).max(2).default(1)}).strict();
const securitySchema=z.object({adminPath:z.string().regex(/^\/[a-z0-9][a-z0-9-]{5,60}$/).default('/manage-portfolio'),hideCanonicalAdmin:z.boolean().default(false)}).strict();
const themeDefaults=themeSchema.parse({}),securityDefaults=securitySchema.parse({});
type ConfigRow={themeConfig:Prisma.JsonValue;securityConfig:Prisma.JsonValue};
function adminConfig(settings:ConfigRow){
  const storedSecurity=settings.securityConfig as Partial<typeof securityDefaults>|null;
  return {
    workspace:workspaceIdentity(settings.securityConfig),
    theme:{...themeDefaults,...(settings.themeConfig as object||{})},
    security:{
      adminPath:storedSecurity?.adminPath??securityDefaults.adminPath,
      hideCanonicalAdmin:storedSecurity?.hideCanonicalAdmin??securityDefaults.hideCanonicalAdmin
    }
  };
}

router.get('/admin-config',requireAuth,async(_req,res)=>{
  if(!await requireAdminUser(res))return res.status(403).json({error:'Administrator access is required.'});
  const settings=await db.siteSettings.findFirst()??await db.siteSettings.create({data:{}});
  res.json(adminConfig(settings));
});

router.patch('/admin-config',requireAuth,async(req,res)=>{
  if(!await requireAdminUser(res))return res.status(403).json({error:'Administrator access is required.'});
  const parsed=z.object({
    theme:themeSchema.optional(),security:securitySchema.optional(),workspace:workspaceSchema.optional()
  }).strict().refine(value=>value.theme||value.security||value.workspace).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:parsed.error.flatten()});
  const {theme,security,workspace}=parsed.data;
  const reserved=new Set(['/admin','/admin.html','/api','/assets','/work','/services','/studio','/hire','/journal','/pages','/health','/share','/preview','/creative-lab','/creative-review','/client-portal-admin','/page-studio','/homepage-studio','/sitemap','/robots','/llms']);
  if(security&&reserved.has(security.adminPath))return res.status(400).json({error:'Choose a different private admin path.'});
  const settings=await db.$transaction(async tx=>{
    const record=await tx.siteSettings.findFirst({select:{id:true}})??await tx.siteSettings.create({data:{},select:{id:true}});
    // Read the latest JSON under a row lock so simultaneous identity and security edits both survive.
    const [current]=await tx.$queryRaw<ConfigRow[]>`SELECT "themeConfig","securityConfig" FROM "SiteSettings" WHERE id=${record.id} FOR UPDATE`;
    const existingTheme=current.themeConfig as object||{};
    const privateSettings=current.securityConfig as object||{};
    return tx.siteSettings.update({where:{id:record.id},data:{
      ...(theme?{themeConfig:{...existingTheme,...theme} as Prisma.InputJsonValue}:{}),
      ...(security||workspace?{securityConfig:{...privateSettings,...security,...(workspace?{workspace}:{})} as Prisma.InputJsonValue}:{})
    }});
  });
  const config=adminConfig(settings);
  if(security)updateAdminSecurityCache(config.security);
  res.json(config);
});
export default router;

export { hashPassword };
