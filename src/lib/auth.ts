import { productionRuntime } from './env.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.js';
import {deviceLabel,ipHash} from './admin-access-security.js';

const COOKIE = 'mh_admin_session';
const roles=new Set(['ADMIN','EDITOR','WRITER','MODERATOR','VIEWER']);
const secret = () => {
  const value = process.env.JWT_SECRET?.trim();
  if (value) return value;
  if (productionRuntime()) throw new Error('JWT_SECRET is required in production');
  return 'dev-only-secret-change-me';
};

export async function hashPassword(password: string) { return bcrypt.hash(password, 12); }
export async function verifyPassword(password: string, hash: string) { return bcrypt.compare(password, hash); }

export const IDLE_MS=30*60_000;
const DEFAULT_MS=8*60*60_000;
const KEEP_MS=7*24*60*60_000;
const DEVICE_COOKIE='mh_verified_device';
const cookieOptions=(maxAge=DEFAULT_MS)=>({ httpOnly: true as const, secure: productionRuntime(), sameSite: 'strict' as const, maxAge, path: '/', priority:'high' as const });
export async function setSession(req:Request,res: Response, userId: string, role: string, updatedAt?:Date, keepSignedIn=false) {
  const lifetime=keepSignedIn?KEEP_MS:DEFAULT_MS;
  const userAgent=String(req.get('user-agent')||'').slice(0,500),address=ipHash(req.ip||req.socket.remoteAddress||'unknown'),expiresAt=new Date(Date.now()+lifetime);
  const session=await db.adminSession.create({data:{userId,userAgent,ipHash:address,deviceLabel:deviceLabel(userAgent),expiresAt}});
  const token = jwt.sign({ sub: userId, role,ver:updatedAt?.getTime(),sid:session.id }, secret(), { algorithm:'HS256',expiresIn: lifetime/1000 });
  res.cookie(COOKIE, token, cookieOptions(lifetime));
  return session;
}

export function clearSession(res: Response) { const {maxAge,...options}=cookieOptions();res.clearCookie(COOKIE,options); }

export function readSession(req:Request){
  const token=req.cookies?.[COOKIE];if(!token)return null;
  try{const value=jwt.verify(token,secret(),{algorithms:['HS256']});if(typeof value==='string'||typeof value.sub!=='string'||!value.sub||typeof value.role!=='string'||!roles.has(value.role)||!Number.isSafeInteger(value.iat)||value.ver!==undefined&&!Number.isSafeInteger(value.ver)||!value.sid||typeof value.sid!=='string')return null;return value as {sub:string;role:string;iat:number;ver?:number;sid:string}}catch{return null}
}


type AccountVersion={id:string;updatedAt:Date};
export function rememberDevice(res:Response,user:AccountVersion){
  const token=jwt.sign({sub:user.id,ver:user.updatedAt.getTime(),purpose:'VERIFIED_DEVICE'},secret(),{algorithm:'HS256',expiresIn:'30d'});
  res.cookie(DEVICE_COOKIE,token,cookieOptions(30*86400000));
}
export function knownDevice(req:Request,user:AccountVersion){
  try{
    const value=jwt.verify(req.cookies?.[DEVICE_COOKIE],secret(),{algorithms:['HS256']});
    return typeof value!=='string'&&value.purpose==='VERIFIED_DEVICE'&&value.sub===user.id&&value.ver===user.updatedAt.getTime();
  }catch{return false}
}

type Challenge={sub:string;ver:number;keepSignedIn:boolean;method:'email'|'authenticator';nonce:string};
export function createMfaChallenge(user:AccountVersion,keepSignedIn:boolean,method:Challenge['method'],nonce:string){
  return jwt.sign({sub:user.id,ver:user.updatedAt.getTime(),purpose:'MFA_LOGIN',keepSignedIn,method,nonce},secret(),{algorithm:'HS256',expiresIn:'5m'});
}
export function readMfaChallenge(token:string){
  try{
    const value=jwt.verify(token,secret(),{algorithms:['HS256']});
    if(typeof value==='string'||value.purpose!=='MFA_LOGIN'||typeof value.sub!=='string'||!Number.isSafeInteger(value.ver)||typeof value.nonce!=='string'||typeof value.keepSignedIn!=='boolean'||!['email','authenticator'].includes(value.method))return null;
    return value as Challenge;
  }catch{return null}
}

export async function activeSession(sid:string,userId:string){
  const now=new Date();
  return db.adminSession.findFirst({where:{id:sid,userId,revokedAt:null,expiresAt:{gt:now},lastSeenAt:{gt:new Date(now.getTime()-IDLE_MS)}}});
}

export async function requireRestorePassword(req:Request,res:Response,next:NextFunction){
  const password=req.body?.currentPassword;
  if(req.body&&typeof req.body==='object')delete req.body.currentPassword;
  if(typeof password!=='string'||password.length<8||password.length>128)return res.status(400).json({error:'Enter your current password to restore a backup.'});
  const account=await db.user.findUnique({where:{id:res.locals.user.sub},select:{active:true,role:true,passwordHash:true,updatedAt:true}});
  if(!account?.active||account.role!=='ADMIN'||!sessionMatchesAccount(res.locals.user,account)||!await verifyPassword(password,account.passwordHash)){
    return res.status(403).json({error:'Current administrator password is incorrect.'});
  }
  next();
}

export function createMfaSetup(userId:string,version:Date,setupSecret:string){return jwt.sign({sub:userId,ver:version.getTime(),purpose:'MFA_SETUP',setupSecret},secret(),{algorithm:'HS256',expiresIn:'10m'})}
export function readMfaSetup(token:string){try{const value=jwt.verify(token,secret(),{algorithms:['HS256']});if(typeof value==='string'||value.purpose!=='MFA_SETUP'||typeof value.sub!=='string'||!Number.isSafeInteger(value.ver)||typeof value.setupSecret!=='string')return null;return value as {sub:string;ver:number;setupSecret:string}}catch{return null}}

export function sessionMatchesAccount(payload:{iat:number;ver?:number},user:{active:boolean;updatedAt:Date}|null){
  if(!user?.active)return false;
  if(payload.ver!==undefined)return user.updatedAt.getTime()===payload.ver;
  // Tokens created before account-version claims were introduced still expire
  // after a password, role or active-state update. JWT iat has second precision.
  return user.updatedAt.getTime()<=payload.iat*1000+999;
}

// Mounted on the admin prefix and individual routers. Reuse only within this request.
const authenticated=new WeakSet<Request>();
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  if(authenticated.has(req))return next();
  const payload=readSession(req);if(!payload)return res.status(401).json({error:'Authentication required'});
  try{
    const user=await db.user.findUnique({where:{id:payload.sub},select:{id:true,active:true,role:true,updatedAt:true}});
    if(!user||!sessionMatchesAccount(payload,user)){clearSession(res);return res.status(401).json({error:'Session expired. Sign in again.'})}
    const session=await activeSession(payload.sid,user.id);
    if(!session){clearSession(res);return res.status(401).json({error:'Session expired. Sign in again.'})}
    res.locals.sessionExpiresAt=session.expiresAt;
    res.locals.idleExpiresAt=new Date(Math.min(session.expiresAt.getTime(),session.lastSeenAt.getTime()+IDLE_MS));
    res.locals.user={...payload,role:user.role};
    res.locals.currentUser={id:user.id,role:user.role,active:user.active};
    authenticated.add(req);
    next();
  }catch(error){next(error)}
}
