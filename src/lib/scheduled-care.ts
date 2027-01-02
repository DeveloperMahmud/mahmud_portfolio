import {dailyHosting} from './hosting.js';
import { assistantKeys } from './assistant-keys.js';
import {timingSafeEqual} from 'node:crypto';
import type {Request,Response} from 'express';
import {Prisma} from '@prisma/client';
import {db} from './db.js';
import {featureEnabled} from './feature-flags.js';
import {captureIncident} from './monitoring.js';
import {backupChecksum,backupManifestErrors,storedBackupHealth} from './backup-restore.js';
import type {portableSnapshot} from '../routes/operations.js';

export function validCron(header:string|undefined,secret:string|undefined){
  if(!secret||secret.trim().length<24||!header)return false;
  const expected=Buffer.from('Bearer '+secret),actual=Buffer.from(header);
  return expected.length===actual.length&&timingSafeEqual(actual,expected);
}

type CareObservation={status:string;message:string|null;checkedAt:Date}|null;
export function operationsReadiness(backupEnabled=true,observed?:{daily:CareObservation;digest:CareObservation}){
  const {keys,primary,secondary}=assistantKeys();
  const scheduled=(process.env.CRON_SECRET?.trim().length||0)>=24 && (process.env.VERCEL_ENV==='production'||(!process.env.VERCEL&&!process.env.VERCEL_ENV&&process.env.NODE_ENV==='production'&&process.env.SELF_HOSTED_CRON==='true'));
  const alerts=Boolean(process.env.OPS_ALERT_EMAIL&&process.env.RESEND_API_KEY&&process.env.RESEND_FROM_EMAIL);
  const digestConfigured=alerts&&scheduled&&process.env.ERROR_MONITORING_ENABLED==='true';
  const memory=process.memoryUsage(),cpu=process.cpuUsage();
  return [
    {service:'Daily recovery',status:!backupEnabled||!scheduled?'NOT CONFIGURED':observed?.daily?.status||'CONFIGURED',message:!backupEnabled?'Backup export is disabled in Control Center.':!scheduled?'Production schedule needs CRON_SECRET (24+ characters). Manual copies are available in Backup.':observed?.daily?`${observed.daily.message||'Recorded daily recovery result.'} Last run ${observed.daily.checkedAt.toISOString()}.`:'Daily UTC schedule configured. No recorded run was found yet.'},
    {service:'Incident digest',status:!digestConfigured?'NOT CONFIGURED':observed?.digest?.status||'CONFIGURED',message:!digestConfigured?`Needs ${[!scheduled&&'daily schedule',!process.env.OPS_ALERT_EMAIL&&'OPS_ALERT_EMAIL',(!process.env.RESEND_API_KEY||!process.env.RESEND_FROM_EMAIL)&&'Resend',process.env.ERROR_MONITORING_ENABLED!=='true'&&'incident monitoring'].filter(Boolean).join(', ')||'no additional configuration'}. Digest messages contain counts only.`:observed?.digest?`${observed.digest.message||'Recorded digest result.'} Last check ${observed.digest.checkedAt.toISOString()}.`:'Incident digest configured. No recorded check was found yet. Digest messages contain counts only.'},
    {service:'Function process',status:'INFO',message:Math.round(memory.rss/1048576)+' MiB resident · '+Math.round((cpu.user+cpu.system)/1000)+' ms CPU over '+Math.floor(process.uptime())+'s of process uptime. Host usage unavailable.'},
    {service:'Gemini keys',status:keys.length?'CONFIGURED':'NOT CONFIGURED',message:(keys.length===2?'Backup key available.':secondary && secondary===primary?'Duplicate key. No separate backup.':secondary?'Secondary only. No separate backup.':'No separate backup.')+' Key presence does not verify provider access.'}
  ];
}

const dailyFields={status:true,completedAt:true,expiresAt:true,checksum:true,payload:true,includesPrivateData:true} as const;
type DailyRecord=Prisma.BackupRecordGetPayload<{select:typeof dailyFields}>;
export function verifyDailyCopy(row:DailyRecord,now:Date){
  const body=row.payload;
  if(row.status!=='COMPLETE'||row.includesPrivateData||storedBackupHealth(row,now).status!=='HEALTHY'||
    !body||typeof body!=='object'||Array.isArray(body)||!body.manifest||!body.data){
    throw new Error('Daily recovery copy unavailable');
  }
  const {checksum,...unsigned}=body;
  if(checksum!==row.checksum||backupChecksum(unsigned)!==checksum||backupManifestErrors(body).length){
    throw new Error('Daily recovery copy verification failed');
  }
}

export async function storeRecovery(snapshot:typeof portableSnapshot,daily:boolean){
  if(!await featureEnabled('backupExport'))return {stored:false,disabled:true};
  const now=new Date(),id=daily?'daily-'+now.toISOString().slice(0,10):undefined;
  if(id){
    const existing=await db.backupRecord.findUnique({where:{id},select:dailyFields});
    if(existing){
      verifyDailyCopy(existing,now);
      if(daily)await recordCareCheck('Daily recovery','HEALTHY','Verified today’s existing recovery copy.');
      return {stored:true,reused:true};
    }
  }
  const payload=await snapshot(false);
  const {checksum,...unsigned}=payload;
  if(backupManifestErrors(payload).length||checksum!==backupChecksum(unsigned))throw new Error('Recovery copy verification failed');
  const retention=Math.min(365,Math.max(1,Number(process.env.BACKUP_RETENTION_DAYS)||30));
  const data={id,status:'COMPLETE',formatVersion:payload.manifest.schemaVersion,checksum,
    includedData:payload.manifest.includedSections,recordCounts:payload.manifest.recordCounts,
    payload:payload as Prisma.InputJsonValue,completedAt:now,expiresAt:new Date(+now+retention*86400000),includesPrivateData:false};
  if(id){
    const stored=await db.backupRecord.upsert({where:{id},create:data,update:{},select:dailyFields});
    verifyDailyCopy(stored,now);
    await db.backupRecord.updateMany({where:{id:{startsWith:'daily-'},expiresAt:{lte:now},status:'COMPLETE'},data:{payload:Prisma.DbNull}});
  }else await db.backupRecord.create({data,select:{id:true}});
  if(daily)await recordCareCheck('Daily recovery','HEALTHY','Created and checksum-verified a CMS recovery copy.');
  return {stored:true,reused:false};
}

async function recordCareCheck(service:string,status:string,message:string){
  await db.systemCheck.create({data:{service,status,message,checkedAt:new Date()}}).catch(()=>{});
}

async function sendDigest(failed:boolean){
  const {OPS_ALERT_EMAIL:to,RESEND_FROM_EMAIL:from,RESEND_API_KEY:key}=process.env;
  if(!to||!from||!key||!await featureEnabled('emailNotifications')){
    await recordCareCheck('Incident digest','NOT CONFIGURED','Digest skipped because recipient, Resend, or email notifications are unavailable.');
    return 'disabled';
  }
  const incidents=await db.errorIncident.count({where:{resolved:false,createdAt:{gte:new Date(Date.now()-86400000)}}}).catch(()=>null);
  const due=process.env.LEAD_REMINDERS_ENABLED==='true'?await db.inquiry.count({where:{anonymizedAt:null,followUpAt:{lte:new Date()},status:{notIn:['WON','LOST','CLOSED','SPAM']}}}).catch(()=>0):0;
  if(!failed&&incidents===0&&!due){
    await recordCareCheck('Incident digest','HEALTHY','No unresolved incidents in the last 24 hours; no email was needed.');
    return 'quiet';
  }
  const response=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(6000),
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'portfolio-care-'+new Date().toISOString().slice(0,10)+(failed?'-backup':'')},
    body:JSON.stringify({from,to:[to],subject:'Portfolio CMS needs attention',text:'Daily backup failure: '+failed+'. Unresolved incidents in 24 hours: '+(incidents??'unavailable')+'. Check System Health & Recovery.'+(due?' Lead follow-ups due: '+due+'. Open Lead Center.':'')})});
  if(!response.ok){
    await recordCareCheck('Incident digest','DEGRADED',`Provider rejected the digest (${response.status}).`);
    throw new Error('Incident digest delivery failed');
  }
  await recordCareCheck('Incident digest','HEALTHY','Resend accepted the operational digest.');
  return 'accepted';
}

export async function runDailyCare(req:Request,res:Response){
  res.set('Cache-Control','private, no-store');
  if(req.method!=='GET'||(process.env.VERCEL_ENV!=='production'&&(process.env.VERCEL||process.env.VERCEL_ENV||process.env.SELF_HOSTED_CRON!=='true'||process.env.NODE_ENV!=='production'))||!validCron(req.get('authorization'),process.env.CRON_SECRET))return res.sendStatus(401);
  await db.adminSession.deleteMany({where:{expiresAt:{lt:new Date(Date.now()-30*86400000)}}}).catch(()=>console.warn('Session cleanup failed'));
  await db.passwordResetToken.deleteMany({where:{expiresAt:{lt:new Date()}}}).catch(()=>console.warn('Recovery cleanup failed'));
  await db.assistantTurn.deleteMany({where:{createdAt:{lt:new Date(Date.now()-30*86400000)}}}).catch(()=>console.warn('Assistant history cleanup failed'));
  const hosting=dailyHosting().then(()=>'ok',()=>{console.warn('Hosting sync or alert failed');return 'failed'});
  const {portableSnapshot}=await import('../routes/operations.js');
  let result;
  try{result=await storeRecovery(portableSnapshot,true)}
  catch{
    await recordCareCheck('Daily recovery','DEGRADED','Scheduled recovery copy failed.');
    await captureIncident(new Error('Scheduled CMS backup failed'),'daily-care');
    await sendDigest(true).catch(()=>{});
    return res.status(503).json({stored:false,hosting:await hosting});
  }
  const digest=await sendDigest(false).catch(()=>'failed');
  return res.status(digest==='failed'?502:200).json({...result,digest,hosting:await hosting});
}
