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
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET is required in production');
  return 'dev-only-secret-change-me';
};

export async function hashPassword(password: string) { return bcrypt.hash(password, 12); }
export async function verifyPassword(password: string, hash: string) { return bcrypt.compare(password, hash); }

const cookieOptions=()=>({ httpOnly: true as const, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' as const, maxAge: 7 * 24 * 60 * 60 * 1000, path: '/', priority:'high' as const });
export async function setSession(req:Request,res: Response, userId: string, role: string, updatedAt?:Date) {
  const userAgent=String(req.get('user-agent')||'').slice(0,500),address=ipHash(req.ip||req.socket.remoteAddress||'unknown'),expiresAt=new Date(Date.now()+7*24*60*60*1000);
  const session=await db.adminSession.create({data:{userId,userAgent,ipHash:address,deviceLabel:deviceLabel(userAgent),expiresAt}});
  const token = jwt.sign({ sub: userId, role,ver:updatedAt?.getTime(),sid:session.id }, secret(), { algorithm:'HS256',expiresIn: '7d' });
  res.cookie(COOKIE, token, cookieOptions());
  return session;
}

export function clearSession(res: Response) { const {maxAge,...options}=cookieOptions();res.clearCookie(COOKIE,options); }

export function readSession(req:Request){
  const token=req.cookies?.[COOKIE];if(!token)return null;
  try{const value=jwt.verify(token,secret(),{algorithms:['HS256']});if(typeof value==='string'||typeof value.sub!=='string'||!value.sub||typeof value.role!=='string'||!roles.has(value.role)||!Number.isSafeInteger(value.iat)||value.ver!==undefined&&!Number.isSafeInteger(value.ver)||value.sid!==undefined&&typeof value.sid!=='string')return null;return value as {sub:string;role:string;iat:number;ver?:number;sid?:string}}catch{return null}
}

export function createMfaChallenge(userId:string,version:Date){return jwt.sign({sub:userId,ver:version.getTime(),purpose:'MFA_LOGIN'},secret(),{algorithm:'HS256',expiresIn:'5m'})}
export function readMfaChallenge(token:string){try{const value=jwt.verify(token,secret(),{algorithms:['HS256']});if(typeof value==='string'||value.purpose!=='MFA_LOGIN'||typeof value.sub!=='string'||!Number.isSafeInteger(value.ver))return null;return value as {sub:string;ver:number}}catch{return null}}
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
    if(payload.sid){const session=await db.adminSession.findFirst({where:{id:payload.sid,userId:user.id,revokedAt:null,expiresAt:{gt:new Date()}}});if(!session){clearSession(res);return res.status(401).json({error:'Session expired. Sign in again.'})}if(session.lastSeenAt.getTime()<Date.now()-5*60_000)void db.adminSession.update({where:{id:session.id},data:{lastSeenAt:new Date()}}).catch(()=>{});}
    res.locals.user={...payload,role:user.role};
    res.locals.currentUser={id:user.id,role:user.role,active:user.active};
    authenticated.add(req);
    next();
  }catch(error){next(error)}
}
