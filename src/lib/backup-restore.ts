import {createHash} from 'node:crypto';

// JSONB can reorder object keys. Array order (including galleries) is significant.
export function orderedBackupJson(payload:unknown,indent?:number){
  return JSON.stringify(payload,(_key,value)=>{
    if(!value || typeof value!=='object' || Array.isArray(value))return value;
    return Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]]));
  },indent);
}

export function backupChecksum(payload:unknown){
  return createHash('sha256').update(orderedBackupJson(payload)).digest('hex');
}

export function matchesBackupChecksum(payload:unknown,provided:unknown){
  if(typeof provided!=='string'||!/^[a-f0-9]{64}$/.test(provided))return false;
  if(backupChecksum(payload)===provided)return true;
  // Original v2 files used the exact object key order of the exported JSON.
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex')===provided;
}

const IMMUTABLE_UPDATE_FIELDS=new Set(['id','createdAt','updatedAt']);

export type StoredBackupHealth={
  status:'HEALTHY'|'DEGRADED'|'UNKNOWN';
  reason:'CURRENT'|'EXPIRED'|'STALE'|'MISSING_CHECKSUM'|'MISSING_COMPLETION'|'MISSING';
};

export function storedBackupHealth(
  record:{completedAt:Date|null;expiresAt:Date|null;checksum:string|null}|null,
  now=new Date(),
  maxAgeDays=30
):StoredBackupHealth{
  if(!record)return {status:'UNKNOWN',reason:'MISSING'};
  if(!record.completedAt)return {status:'DEGRADED',reason:'MISSING_COMPLETION'};
  if(!record.checksum?.trim())return {status:'DEGRADED',reason:'MISSING_CHECKSUM'};
  if(record.expiresAt&&record.expiresAt.getTime()<=now.getTime())return {status:'DEGRADED',reason:'EXPIRED'};
  const maxAge=Math.max(1,maxAgeDays)*86400000;
  if(now.getTime()-record.completedAt.getTime()>maxAge)return {status:'DEGRADED',reason:'STALE'};
  return {status:'HEALTHY',reason:'CURRENT'};
}

export function backupManifestErrors(body:any){
  const errors:string[]=[];
  const data=body?.data;
  const manifest=body?.manifest;
  if(!data||typeof data!=='object'||Array.isArray(data)||!manifest||typeof manifest!=='object')return errors;
  const sections=Object.keys(data).sort();
  const declaredSections=Array.isArray(manifest.includedSections)?[...manifest.includedSections].map(String).sort():null;
  if(!declaredSections||JSON.stringify(declaredSections)!==JSON.stringify(sections))errors.push('Manifest sections do not match backup data.');
  const counts=manifest.recordCounts;
  if(!counts||typeof counts!=='object'||Array.isArray(counts))errors.push('Manifest record counts are missing.');
  else for(const section of sections){
    const rows=data[section];
    if(!Array.isArray(rows)||rows.some(row=>!row||typeof row!=='object'||Array.isArray(row))){
      errors.push(`Invalid record collection for ${section}.`);
      continue;
    }
    if(counts[section]!==rows.length)errors.push(`Manifest count mismatch for ${section}.`);
  }
  const privateData=manifest.includesPrivateData===true;
  if(!privateData&&Object.hasOwn(data,'businessDocuments'))errors.push('Business documents must be private.');
  if(privateData&&!Array.isArray(data.inquiries))errors.push('Private-data backup is missing inquiries.');
  if(!privateData&&Object.prototype.hasOwnProperty.call(data,'inquiries'))errors.push('Private inquiries are present but not declared.');
  if(manifest.mediaManifestIncluded!==true||manifest.mediaFilesIncluded!==false||!Array.isArray(body.mediaManifest))errors.push('Media manifest declaration is invalid.');
  else if(Array.isArray(data.media)&&body.mediaManifest.length!==data.media.length)errors.push('Media manifest count does not match media records.');
  const createdAt=Date.parse(String(manifest.createdAt||''));
  if(!Number.isFinite(createdAt))errors.push('Manifest creation time is invalid.');
  return errors;
}

export function normalizeBackupRow(row:Record<string,unknown>){
  return Object.fromEntries(Object.entries(row).map(([key,value])=>[
    key,
    key.endsWith('At')&&value!==null&&value!==undefined&&!(value instanceof Date)?new Date(String(value)):value
  ]));
}

export function restoreCreateData(row:Record<string,unknown>){
  return normalizeBackupRow(row);
}

export function restoreUpdateData(row:Record<string,unknown>){
  return Object.fromEntries(Object.entries(normalizeBackupRow(row)).filter(([key])=>!IMMUTABLE_UPDATE_FIELDS.has(key)));
}

export function assertMatchingIdentity(collection:string,backupRow:Record<string,unknown>,existing:Record<string,unknown>|null){
  if(existing&&backupRow.id&&existing.id&&backupRow.id!==existing.id){
    throw new Error(`${collection} contains an existing natural-key match with a different id. Restore stopped before writes.`);
  }
}
