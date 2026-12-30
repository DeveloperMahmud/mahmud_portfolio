import { Prisma } from '@prisma/client';
import { db } from './db.js';

// Production may override shared preview settings without changing preview behavior.
if(process.env.VERCEL_ENV==='production'){
  for(const name of ['ERROR_MONITORING_ENABLED','OPS_ALERT_EMAIL']){
    const value=process.env['PRODUCTION_'+name]?.trim();
    if(value)process.env[name]=value;
  }
}

const sensitive=/authorization|cookie|password|secret|token|api.?key|dsn|message|email|name/i;
const privateValue=/(bearer\s+)[^\s]+|(?:password|secret|token|api[_ -]?key|cookie|authorization)\s*[:=]\s*(?:bearer\s+)?[^\s,;]+|[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi;
export function sanitizeIncidentMessage(value:unknown){
  const text=String(value||'Unknown error');
  if(/can't reach database server|\bP1001\b/i.test(text))return 'Database unavailable. Check connectivity and provider status.';
  if(/invalid[\s`]+prisma\.|PrismaClient(?:KnownRequest|Initialization|Validation)Error/i.test(text))return 'Database request failed. Review the server logs.';
  return text.replace(/\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis[s]?):\/\/[^\s`"']+/gi,'[redacted-connection]')
    .replace(privateValue,match=>match.includes('@')?'[redacted-email]':match.replace(/([:=]\s*|bearer\s+).*/i,'$1[redacted]')).slice(0,1000);
}
// Apply current redaction rules to historical records without rewriting audit history.
export function safeIncident(row:{message:string;context:unknown}){
  return {...row,message:sanitizeIncidentMessage(row.message),context:redact(row.context)};
}
export function redact(input:unknown,depth=0):unknown{
  if(depth>4)return '[truncated]';
  if(Array.isArray(input))return input.slice(0,20).map(x=>redact(x,depth+1));
  if(input&&typeof input==='object')return Object.fromEntries(Object.entries(input as Record<string,unknown>).slice(0,40).map(([key,value])=>[key,sensitive.test(key)?'[redacted]':redact(value,depth+1)]));
  if(typeof input==='string')return input?sanitizeIncidentMessage(input):input;
  return input;
}

export async function captureIncident(error:unknown,source:string,context:Record<string,unknown>={}){
  if(process.env.ERROR_MONITORING_ENABLED!=='true')return;
  const message=sanitizeIncidentMessage(error instanceof Error?error.message:error);
  const environment=process.env.SENTRY_ENVIRONMENT||process.env.VERCEL_ENV||process.env.NODE_ENV||'development';
  await db.errorIncident.create({data:{source,environment,release:process.env.SENTRY_RELEASE||process.env.VERCEL_GIT_COMMIT_SHA?.slice(0,40),message,context:redact(context) as Prisma.InputJsonValue}}).catch(()=>{});
  const dsn=process.env.SENTRY_DSN;
  if(!dsn)return;
  try{
    const u=new URL(dsn);const project=u.pathname.replace(/^\//,'');if(!project||!u.username)return;
    const endpoint=`${u.protocol}//${u.host}/api/${project}/store/?sentry_version=7&sentry_key=${encodeURIComponent(u.username)}`;
    await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message,level:'error',platform:'node',environment,release:process.env.SENTRY_RELEASE,extra:redact(context)}),signal:AbortSignal.timeout(2500)});
  }catch{}
}
