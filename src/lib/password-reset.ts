import crypto from 'node:crypto';
import { productionOrigin } from './origin.js';

const cleanHeader=(value:string)=>value.replace(/[\r\n]+/g,' ').trim().slice(0,180);
const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,character=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[character]||character));

export const resetTokenHash=(token:string)=>crypto.createHash('sha256').update(token).digest('hex');
export const newResetToken=()=>crypto.randomBytes(32).toString('base64url');

export function passwordResetUrl(adminPath:string,token:string){
  if(!/^\/[a-z0-9][a-z0-9-]{5,60}$/.test(adminPath))throw new Error('Invalid admin path');
  const url=new URL(adminPath,productionOrigin());
  url.hash=new URLSearchParams({reset:token}).toString();
  return url.href;
}

export async function sendPasswordResetEmail(input:{email:string;adminPath:string;token:string;siteName:string}){
  const apiKey=process.env.RESEND_API_KEY?.trim(),fromEmail=process.env.RESEND_FROM_EMAIL?.trim();
  if(!apiKey||!fromEmail)return {sent:false,error:'Email provider is not configured.'};
  const siteName=cleanHeader(input.siteName||'Portfolio CMS'),resetUrl=passwordResetUrl(input.adminPath,input.token);
  const subject=`Reset your ${siteName} CMS password`;
  const text=[
    `A password reset was requested for ${siteName}.`,
    '',
    `Open this one-time link within 30 minutes: ${resetUrl}`,
    '',
    'If you did not request this, ignore this message. Your password has not changed.'
  ].join('\n');
  const html=`<!doctype html><html><body style="margin:0;background:#090a09;color:#f3f4ef;font-family:Arial,sans-serif"><div style="max-width:560px;margin:0 auto;padding:40px 24px"><p style="color:#c6ff4c;font-size:12px;letter-spacing:.16em">PRIVATE CMS</p><h1 style="font-size:30px;line-height:1.1">Reset your password.</h1><p style="color:#adb3ad;line-height:1.7">A password reset was requested for ${escapeHtml(siteName)}. This one-time link expires in 30 minutes.</p><p style="margin:32px 0"><a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#c6ff4c;color:#091006;padding:15px 20px;text-decoration:none;font-weight:700">RESET PASSWORD</a></p><p style="color:#7f867f;font-size:13px;line-height:1.6">If you did not request this, ignore this message. Your password has not changed.</p></div></body></html>`;
  try{
    const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'},body:JSON.stringify({from:`${cleanHeader(process.env.RESEND_FROM_NAME||siteName)} <${fromEmail}>`,to:[input.email],subject,text,html}),signal:AbortSignal.timeout(8000)});
    const payload=await response.json().catch(()=>({})) as {id?:string;message?:string};
    return response.ok?{sent:true,providerId:payload.id}:{sent:false,error:payload.message||`Provider returned ${response.status}`};
  }catch(error){return {sent:false,error:error instanceof Error?error.message:'Email request failed'};}
}
