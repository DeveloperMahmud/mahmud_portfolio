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

export function operationsReadiness(backupEnabled=true){
  const {keys,primary,secondary}=assistantKeys();
  const scheduled=(process.env.CRON_SECRET?.trim().length||0)>=24 && process.env.VERCEL_ENV==='production';
  const alerts=Boolean(process.env.OPS_ALERT_EMAIL&&process.env.RESEND_API_KEY&&process.env.RESEND_FROM_EMAIL);
  const memory=process.memoryUsage(),cpu=process.cpuUsage();
  return [
    {service:'Daily recovery',status:scheduled&&backupEnabled?'CONFIGURED':'NOT CONFIGURED',message:!backupEnabled?'Backup export is disabled in Control Center.':scheduled?'Daily UTC schedule · see Backup for actual runs.':'Production schedule needs CRON_SECRET (24+ characters). Manual copies are available in Backup.'},
    {service:'Incident digest',status:alerts&&scheduled&&process.env.ERROR_MONITORING_ENABLED==='true'?'CONFIGURED':'NOT CONFIGURED',message:'Requires daily recovery, incident monitoring, OPS_ALERT_EMAIL and Resend. Counts only.'},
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
  return {stored:true,reused:false};
}

async function sendDigest(failed:boolean){
  const {OPS_ALERT_EMAIL:to,RESEND_FROM_EMAIL:from,RESEND_API_KEY:key}=process.env;
  if(!to||!from||!key||!await featureEnabled('emailNotifications'))return 'disabled';
  const incidents=await db.errorIncident.count({where:{resolved:false,createdAt:{gte:new Date(Date.now()-86400000)}}}).catch(()=>null);
  if(!failed&&incidents===0)return 'quiet';
  const response=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(6000),
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'portfolio-care-'+new Date().toISOString().slice(0,10)+(failed?'-backup':'')},
    body:JSON.stringify({from,to:[to],subject:'Portfolio CMS needs attention',text:'Daily backup failure: '+failed+'. Unresolved incidents in 24 hours: '+(incidents??'unavailable')+'. Check System Health & Recovery.'})});
  if(!response.ok)throw new Error('Incident digest delivery failed');
  return 'accepted';
}

export async function runDailyCare(req:Request,res:Response){
  res.set('Cache-Control','private, no-store');
  if(req.method!=='GET'||process.env.VERCEL_ENV!=='production'||!validCron(req.get('authorization'),process.env.CRON_SECRET))return res.sendStatus(401);
  const {portableSnapshot}=await import('../routes/operations.js');
  let result;
  try{result=await storeRecovery(portableSnapshot,true)}
  catch{
    await captureIncident(new Error('Scheduled CMS backup failed'),'daily-care');
    await sendDigest(true).catch(()=>{});
    return res.status(503).json({stored:false});
  }
  const digest=await sendDigest(false).catch(()=>'failed');
  return res.status(digest==='failed'?502:200).json({...result,digest});
}
