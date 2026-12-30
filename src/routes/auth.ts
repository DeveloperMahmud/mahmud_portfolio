import { Router } from 'express';
import { z } from 'zod';
import { db, retryConnectionRead } from '../lib/db.js';
import { IDLE_MS, knownDevice, rememberDevice, clearSession, createMfaChallenge, createMfaSetup, hashPassword, readMfaChallenge, readMfaSetup, readSession, setSession, verifyPassword, requireAuth } from '../lib/auth.js';
import { Prisma } from '@prisma/client';
import { updateAdminSecurityCache } from '../lib/admin-security.js';
import { newResetToken, resetTokenHash, sendPasswordResetEmail } from '../lib/password-reset.js';
import {authenticatorUri, decryptSecret, encryptSecret, randomRecoveryCodes, randomSecret, recoveryHash, sendNewDeviceEmail, verifyTotp, deviceLabel, canSendLoginEmail, loginCodeHash, newLoginCode, sendLoginCode} from '../lib/admin-access-security.js';

const router = Router();
const workspaceSchema=z.object({
  name:z.string().trim().min(1).max(42),
  subtitle:z.string().trim().max(64)
}).strict();
function workspaceIdentity(value:unknown){
  const result=workspaceSchema.safeParse((value as {workspace?:unknown}|null)?.workspace);
  return result.success?result.data:{name:'MAHMUDUL',subtitle:'CREATIVE CMS'};
}
const loginSchema = z.object({ keepSignedIn:z.boolean().optional(), email: z.string().email().max(254).optional(), password: z.string().min(8).max(128).optional(), challenge:z.string().max(1500).optional(),code:z.string().trim().min(6).max(32).optional() }).strict();
const newPasswordSchema=z.string().min(12).max(128);
const invalidPasswordHash='$2b$12$AoAR1PRWGAPRx7VcDYVuTOC9/eZLgsb6cTP7yo9DfMOhnltwUnkBW';

router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next()});

const publicUser=(user:{id:string;email:string;role:string})=>({id:user.id,email:user.email,role:user.role});
async function recordAccess(id:string,action:'LOGIN_FAILED'|'LOGIN_LOCKED'|'LOGIN_NEW_DEVICE'|'LOGIN_KNOWN'){
  // Logging failure must never undo a lock or prevent an established session.
  await db.activityLog.create({data:{entity:'ACCOUNT_ACCESS',entityId:id,action}}).catch(()=>console.warn('Account activity unavailable'));
}
async function failedLogin(user:{id:string}){
  const [row]=await db.$queryRaw<{failedLoginCount:number}[]>`UPDATE "User" SET "failedLoginCount"=CASE WHEN "lockUntil" IS NOT NULL AND "lockUntil"<=NOW() THEN 1 ELSE "failedLoginCount"+1 END, "lockUntil"=CASE WHEN (CASE WHEN "lockUntil" IS NOT NULL AND "lockUntil"<=NOW() THEN 1 ELSE "failedLoginCount"+1 END)>=5 THEN NOW()+INTERVAL '15 minutes' ELSE NULL END WHERE id=${user.id} RETURNING "failedLoginCount"`;
  if(row)await recordAccess(user.id,row.failedLoginCount===5?'LOGIN_LOCKED':'LOGIN_FAILED');
}

function emailWarning(email:string){
  if(!canSendLoginEmail(email))return 'Email verification and sign-in alerts are unavailable for this account. Set up authenticator verification in Account security.';
}

router.post('/login', async (req, res) => {
  const parsed=loginSchema.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Invalid credentials format'});
  const {email,password,code}=parsed.data;
  const challenge=parsed.data.challenge?readMfaChallenge(parsed.data.challenge):null;
  const expired=()=>res.status(401).json({error:'The verification request expired. Sign in again.'});
  if(parsed.data.challenge&&!challenge)return expired();
  if(!challenge&&(!email||!password))return res.status(400).json({error:'Email and password are required.'});
  const user=await db.user.findUnique({where:challenge?{id:challenge.sub}:{email:email!.toLowerCase()}});
  const validPassword=challenge?true:await verifyPassword(password!,user?.passwordHash||invalidPasswordHash);
  if(user?.lockUntil&&user.lockUntil.getTime()>Date.now())return res.status(423).json({error:'This account is temporarily locked. Try again later or reset the password.'});
  if(!user?.active||!validPassword){
    if(user?.active)await failedLogin(user);
    return res.status(401).json({error:'Invalid email or password'});
  }
  const keepSignedIn=challenge?.keepSignedIn??parsed.data.keepSignedIn??false;
  const known=knownDevice(req,user);
  const device=deviceLabel(String(req.get('user-agent')||'').slice(0,500));
  const method=user.twoFactorEnabledAt?'authenticator':!known&&canSendLoginEmail(user.email)?'email':null;
  if(challenge){
    if(user.updatedAt.getTime()!==challenge.ver||challenge.method!==method||!code)return expired();
    let valid=false;
    if(method==='email'){
      const now=new Date();
      const claim=await db.passwordResetToken.updateMany({
        where:{userId:user.id,tokenHash:loginCodeHash(challenge.nonce,code),usedAt:null,expiresAt:{gt:now}},
        data:{usedAt:now}
      });
      valid=claim.count===1;
    }else{
      if(user.twoFactorSecret)try{valid=verifyTotp(decryptSecret(user.twoFactorSecret),code)}catch{}
      if(!valid){
        const recoveryCodeHash=recoveryHash(code);
        if(user.recoveryCodeHashes.includes(recoveryCodeHash)){
          const consumed=await db.$executeRaw`UPDATE "User" SET "recoveryCodeHashes"=array_remove("recoveryCodeHashes",${recoveryCodeHash}) WHERE id=${user.id} AND ${recoveryCodeHash}=ANY("recoveryCodeHashes")`;
          valid=consumed===1;
        }
      }
    }
    if(!valid){
      await failedLogin(user);
      return res.status(401).json({error:method==='email'?'Invalid or expired email code.':'Invalid authenticator or recovery code.'});
    }
  }else if(method){
    const nonce=newResetToken();
    const token=createMfaChallenge(user,keepSignedIn,method,nonce);
    if(method==='email'){
      const otp=newLoginCode(),tokenHash=loginCodeHash(nonce,otp);
      await db.passwordResetToken.create({data:{userId:user.id,tokenHash,expiresAt:new Date(Date.now()+300000)}});
      if(!await sendLoginCode(user.email,otp,device)){
        await db.passwordResetToken.deleteMany({where:{userId:user.id,tokenHash}});
        return res.status(503).json({error:'The verification email could not be sent. Try again later.'});
      }
    }
    return res.status(202).json({twoFactorRequired:true,method,challenge:token});
  }
  await db.$executeRaw`UPDATE "User" SET "failedLoginCount"=0, "lockUntil"=NULL WHERE id=${user.id}`;
  await setSession(req,res,user.id,user.role,user.updatedAt,keepSignedIn);
  await recordAccess(user.id,known?'LOGIN_KNOWN':'LOGIN_NEW_DEVICE');
  let securityWarning=emailWarning(user.email);
  if(!known){
    if(challenge)rememberDevice(res,user);
    if(!securityWarning&&!await sendNewDeviceEmail({email:user.email,device,occurredAt:new Date()})){
      securityWarning='Sign-in succeeded, but the new-device email alert could not be sent.';
    }
  }
  res.json({user:publicUser(user),securityWarning});
});

router.post('/activity',requireAuth,async(_req,res)=>{
  // Only explicit interaction from the CMS can extend the idle deadline.
  const now=new Date();
  const touched=await db.adminSession.updateMany({
    where:{id:res.locals.user.sid,userId:res.locals.user.sub,revokedAt:null,expiresAt:{gt:now},lastSeenAt:{gt:new Date(now.getTime()-IDLE_MS)}},
    data:{lastSeenAt:now}
  });
  if(!touched.count)return res.status(401).json({error:'Session expired. Sign in again.'});
  res.status(204).end();
});

router.post('/forgot-password',async(req,res)=>{
  const started=Date.now(),parsed=z.object({email:z.string().email().max(254)}).strict().safeParse(req.body);
  if(parsed.success){
    const user=await db.user.findUnique({where:{email:parsed.data.email.toLowerCase()},select:{id:true,email:true,active:true}});
    if(user?.active){
      const token=newResetToken(),now=new Date(),expiresAt=new Date(now.getTime()+30*60*1000);
      const settings=await retryConnectionRead(()=>db.siteSettings.findFirst({select:{siteName:true,securityConfig:true}}));
      const security=settings?.securityConfig&&typeof settings.securityConfig==='object'&&!Array.isArray(settings.securityConfig)?settings.securityConfig as Record<string,unknown>:{};
      const adminPath=typeof security.adminPath==='string'?security.adminPath:'/manage-portfolio';
      await db.$transaction([
        db.passwordResetToken.deleteMany({where:{userId:user.id,usedAt:null,NOT:{tokenHash:{startsWith:'login:'}}}}),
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
      await tx.user.update({where:{id:reset.userId},data:{passwordHash,failedLoginCount:0,lockUntil:null}});
      await tx.passwordResetToken.updateMany({where:{userId:reset.userId,usedAt:null},data:{usedAt:now}});
      await tx.adminSession.updateMany({where:{userId:reset.userId,revokedAt:null},data:{revokedAt:now}});
      await tx.activityLog.create({data:{action:'PASSWORD_RESET_COMPLETED',entity:'USER',entityId:reset.userId,label:'Password reset through one-time recovery link'}});
    });
  }catch(error){if(error instanceof Error&&error.message==='RESET_ALREADY_USED')return res.status(409).json({error:'This reset link has already been used.'});throw error;}
  clearSession(res);
  res.json({message:'Password updated. Sign in with your new password.'});
});
router.post('/logout', async (req, res) => {const session=readSession(req);if(session?.sid)await db.adminSession.updateMany({where:{id:session.sid,userId:session.sub},data:{revokedAt:new Date()}});clearSession(res);res.status(204).end(); });
router.get('/me', requireAuth, async (_req, res) => {
  const user = await db.user.findUnique({ where: { id: res.locals.user.sub }, select: { id: true, email: true, role: true, active:true, twoFactorEnabledAt:true, createdAt: true, updatedAt: true } });
  if (!user?.active) return res.status(401).json({ error: 'Session user is unavailable' });
  const settings=await retryConnectionRead(()=>db.siteSettings.findFirst({select:{securityConfig:true}}));
  res.set('Cache-Control','no-store').json({user,sessionExpiresAt:res.locals.sessionExpiresAt,idleExpiresAt:res.locals.idleExpiresAt,securityWarning:emailWarning(user.email),workspace:workspaceIdentity(settings?.securityConfig)});
});

router.get('/security',requireAuth,async(req,res)=>{const user=await db.user.findUnique({where:{id:res.locals.user.sub},select:{twoFactorEnabledAt:true,recoveryCodeHashes:true}}),current=readSession(req),now=new Date();const sessions=await db.adminSession.findMany({where:{userId:res.locals.user.sub,revokedAt:null,expiresAt:{gt:now},lastSeenAt:{gt:new Date(now.getTime()-IDLE_MS)}},orderBy:{lastSeenAt:'desc'},select:{id:true,deviceLabel:true,createdAt:true,lastSeenAt:true,expiresAt:true}});
  const where={entity:'ACCOUNT_ACCESS',entityId:res.locals.user.sub,createdAt:{gte:new Date(now.getTime()-86400000)}};
  const activity=await Promise.all([
    db.activityLog.groupBy({by:['action'],where,_count:{_all:true}}),
    db.activityLog.findMany({where,orderBy:{createdAt:'desc'},take:5,select:{action:true,createdAt:true}})
  ]).then(([rows,recent])=>({counts:Object.fromEntries(rows.map(row=>[row.action,row._count._all])),recent})).catch(()=>null);
  res.json({activity,twoFactorEnabled:Boolean(user?.twoFactorEnabledAt),recoveryCodesRemaining:user?.recoveryCodeHashes.length||0,currentSessionId:current?.sid||null,sessions})});
router.post('/two-factor/begin',requireAuth,async(req,res)=>{const parsed=z.object({password:z.string().min(8).max(128)}).strict().safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Current password is required.'});const user=await db.user.findUnique({where:{id:res.locals.user.sub}});if(!user||!await verifyPassword(parsed.data.password,user.passwordHash))return res.status(401).json({error:'Current password is incorrect.'});if(user.twoFactorEnabledAt)return res.status(409).json({error:'Two-factor authentication is already enabled.'});const secret=randomSecret(),issuer='Mahmud Portfolio CMS';res.json({secret,uri:authenticatorUri(secret,user.email,issuer),setupToken:createMfaSetup(user.id,user.updatedAt,secret),expiresInMinutes:10})});
router.post('/two-factor/confirm',requireAuth,async(req,res)=>{const parsed=z.object({setupToken:z.string().max(2000),code:z.string().regex(/^\d{6}$/)}).strict().safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Use the six-digit code from your authenticator app.'});const setup=readMfaSetup(parsed.data.setupToken);if(!setup||setup.sub!==res.locals.user.sub)return res.status(400).json({error:'The setup session expired. Start again.'});const user=await db.user.findUnique({where:{id:setup.sub}});if(!user||user.updatedAt.getTime()!==setup.ver||!verifyTotp(setup.setupSecret,parsed.data.code))return res.status(400).json({error:'The authenticator code is invalid or expired.'});const codes=randomRecoveryCodes(),[updated]=await db.$transaction([db.user.update({where:{id:user.id},data:{twoFactorSecret:encryptSecret(setup.setupSecret),twoFactorEnabledAt:new Date(),recoveryCodeHashes:codes.map(recoveryHash)}}),db.activityLog.create({data:{action:'TWO_FACTOR_ENABLED',entity:'USER',entityId:user.id,actorId:user.id,label:'Authenticator two-factor authentication enabled'}})]);const current=readSession(req);await db.adminSession.updateMany({where:{revokedAt:null,userId:user.id},data:{revokedAt:new Date()}});await setSession(req,res,updated.id,updated.role,updated.updatedAt);res.json({enabled:true,recoveryCodes:codes})});
router.post('/two-factor/disable',requireAuth,async(req,res)=>{const parsed=z.object({password:z.string().min(8).max(128),code:z.string().trim().min(6).max(32)}).strict().safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Password and authenticator or recovery code are required.'});const user=await db.user.findUnique({where:{id:res.locals.user.sub}});if(!user||!await verifyPassword(parsed.data.password,user.passwordHash))return res.status(401).json({error:'Current password is incorrect.'});let valid=false,recoveryIndex=-1;if(user.twoFactorSecret)try{valid=verifyTotp(decryptSecret(user.twoFactorSecret),parsed.data.code)}catch{}if(!valid){recoveryIndex=user.recoveryCodeHashes.indexOf(recoveryHash(parsed.data.code));valid=recoveryIndex>=0}if(!valid)return res.status(401).json({error:'Authenticator or recovery code is incorrect.'});const [updated]=await db.$transaction([db.user.update({where:{id:user.id},data:{twoFactorSecret:null,twoFactorEnabledAt:null,recoveryCodeHashes:[]}}),db.activityLog.create({data:{action:'TWO_FACTOR_DISABLED',entity:'USER',entityId:user.id,actorId:user.id,label:'Two-factor authentication disabled'}})]);const current=readSession(req);if(current?.sid)await db.adminSession.updateMany({where:{id:current.sid,userId:user.id},data:{revokedAt:new Date()}});await setSession(req,res,updated.id,updated.role,updated.updatedAt);res.json({enabled:false})});
router.post('/two-factor/recovery-codes',requireAuth,async(req,res)=>{const parsed=z.object({password:z.string().min(8).max(128),code:z.string().regex(/^\d{6}$/)}).strict().safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Password and current authenticator code are required.'});const user=await db.user.findUnique({where:{id:res.locals.user.sub}});let valid=false;if(user?.twoFactorSecret)try{valid=verifyTotp(decryptSecret(user.twoFactorSecret),parsed.data.code)}catch{}if(!user||!await verifyPassword(parsed.data.password,user.passwordHash)||!valid)return res.status(401).json({error:'Password or authenticator code is incorrect.'});const codes=randomRecoveryCodes(),updated=await db.user.update({where:{id:user.id},data:{recoveryCodeHashes:codes.map(recoveryHash)}});const current=readSession(req);if(current?.sid)await db.adminSession.updateMany({where:{id:current.sid,userId:user.id},data:{revokedAt:new Date()}});await setSession(req,res,updated.id,updated.role,updated.updatedAt);res.json({recoveryCodes:codes})});
router.delete('/sessions/:id',requireAuth,async(req,res)=>{const id=String(req.params.id),current=readSession(req);const changed=await db.adminSession.updateMany({where:{id,userId:res.locals.user.sub,revokedAt:null},data:{revokedAt:new Date()}});if(!changed.count)return res.status(404).json({error:'Session not found.'});if(current?.sid===id)clearSession(res);res.status(204).end()});
router.delete('/sessions',requireAuth,async(req,res)=>{const current=readSession(req),now=new Date();await db.adminSession.updateMany({where:{userId:res.locals.user.sub,revokedAt:null},data:{revokedAt:now}});const updated=await db.user.update({where:{id:res.locals.user.sub},data:{updatedAt:now}});await setSession(req,res,updated.id,updated.role,updated.updatedAt);res.status(204).end()});

router.post('/password', requireAuth, async (req, res) => {
  const parsed = z.object({ currentPassword: z.string().min(8).max(128), newPassword: newPasswordSchema }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'New password must be between 12 and 128 characters.' });
  if (parsed.data.currentPassword === parsed.data.newPassword) return res.status(400).json({ error: 'New password must be different from the current password.' });
  const user = await db.user.findUnique({ where: { id: res.locals.user.sub } });
  if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) return res.status(401).json({ error: 'Current password is incorrect.' });
  const passwordHash = await hashPassword(parsed.data.newPassword);
  const [updated] = await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordHash,failedLoginCount:0,lockUntil:null } }),
    db.passwordResetToken.deleteMany({where:{userId:user.id}}),
    db.adminSession.updateMany({where:{userId:user.id,revokedAt:null},data:{revokedAt:new Date()}})
  ]);
  await setSession(req,res, updated.id, updated.role,updated.updatedAt);
  res.json({ user: { id: updated.id, email: updated.email, role: updated.role } });
});

const roles=['ADMIN','EDITOR','WRITER','MODERATOR','VIEWER'] as const;
async function requireAdminUser(res:any){const user=await db.user.findUnique({where:{id:res.locals.user.sub},select:{id:true,role:true,active:true}});return user?.active&&user.role==='ADMIN'?user:null}
router.get('/users',requireAuth,async(_req,res)=>{if(!await requireAdminUser(res))return res.status(403).json({error:'Administrator access is required.'});const users=await db.user.findMany({orderBy:[{role:'asc'},{email:'asc'}],select:{id:true,email:true,role:true,active:true,createdAt:true,updatedAt:true}});res.json({users,roles,permissions:{ADMIN:'Full CMS, security and user management',EDITOR:'Projects, journal, brands, media and page builders',WRITER:'Projects and journal drafts',MODERATOR:'Leads, testimonials and client review workflows',VIEWER:'Read-only CMS access'}})});
router.post('/users',requireAuth,async(req,res)=>{if(!await requireAdminUser(res))return res.status(403).json({error:'Administrator access is required.'});const parsed=z.object({email:z.string().email(),password:newPasswordSchema,role:z.enum(roles).default('VIEWER')}).safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Use a valid email, a password of at least 12 characters and an allowed role.'});try{const user=await db.user.create({data:{email:parsed.data.email.toLowerCase(),passwordHash:await hashPassword(parsed.data.password),role:parsed.data.role},select:{id:true,email:true,role:true,active:true,createdAt:true,updatedAt:true}});await db.activityLog.create({data:{action:'USER_CREATED',entity:'USER',entityId:user.id,actorId:res.locals.user.sub,label:`${user.email} · ${user.role}`}});res.status(201).json({user})}catch{return res.status(409).json({error:'That email already has an account.'})}});
router.patch('/users/:id',requireAuth,async(req,res)=>{const admin=await requireAdminUser(res);if(!admin)return res.status(403).json({error:'Administrator access is required.'});const parsed=z.object({role:z.enum(roles).optional(),active:z.boolean().optional(),password:newPasswordSchema.optional()}).refine(value=>Object.keys(value).length>0).safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Invalid account update. Temporary passwords must be at least 12 characters.'});const target=await db.user.findUnique({where:{id:String(req.params.id)}});if(!target)return res.status(404).json({error:'User not found.'});if(target.id===admin.id&&(parsed.data.active===false||parsed.data.role&&parsed.data.role!=='ADMIN'))return res.status(400).json({error:'You cannot remove your own administrator access.'});if(target.role==='ADMIN'&&(parsed.data.active===false||parsed.data.role&&parsed.data.role!=='ADMIN')){const activeAdmins=await db.user.count({where:{role:'ADMIN',active:true}});if(activeAdmins<=1)return res.status(400).json({error:'At least one active administrator is required.'})}const {password,...data}=parsed.data;const [user]=await db.$transaction([db.user.update({where:{id:target.id},data:{...data,...(password?{passwordHash:await hashPassword(password)}:{})},select:{id:true,email:true,role:true,active:true,createdAt:true,updatedAt:true}}),
    db.adminSession.updateMany({where:{userId:target.id,revokedAt:null},data:{revokedAt:new Date()}}),
    db.passwordResetToken.deleteMany({where:{userId:target.id}})
  ]);await db.activityLog.create({data:{action:'USER_UPDATED',entity:'USER',entityId:user.id,actorId:res.locals.user.sub,label:`${user.email} · ${user.role} · ${user.active?'ACTIVE':'DISABLED'}`}});res.json({user})});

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
  const settings=await retryConnectionRead(()=>db.siteSettings.findFirst())??await db.siteSettings.create({data:{}});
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
