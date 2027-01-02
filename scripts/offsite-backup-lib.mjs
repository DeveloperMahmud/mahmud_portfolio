import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';
import {Readable} from 'node:stream';
import {spawn} from 'node:child_process';

export const MIN_PASSPHRASE_LENGTH=32;
const ENCRYPTION_MAGIC=Buffer.from('MHBACKUP1'),SALT_BYTES=16,IV_BYTES=12,TAG_BYTES=16;

export function assertPassphrase(value){
  if(typeof value!=='string'||value.length<MIN_PASSPHRASE_LENGTH)throw new Error(`BACKUP_ENCRYPTION_PASSPHRASE must contain at least ${MIN_PASSPHRASE_LENGTH} characters.`);
  return value;
}

export function safeBlobPath(value){
  const source=String(value||'').replaceAll('\\','/').replace(/^\/+/, '');
  const parts=source.split('/').filter(part=>part&&part!=='.'&&part!=='..').map(part=>part.replace(/[^a-zA-Z0-9._-]/g,'-'));
  if(!parts.length)throw new Error('Blob pathname is empty.');
  return parts.join('/');
}

// PGDATABASE is a database name, not the connection URI passed to --dbname.
// Keep passwords out of process arguments and never inherit a different host.
export function postgresEnv(value){
  let url,db,user,password;
  try{
    url=new URL(value);
    db=decodeURIComponent(url.pathname.slice(1));
    user=decodeURIComponent(url.username);
    password=decodeURIComponent(url.password);
  }catch{throw Error('Invalid PostgreSQL connection string.')}
  if(!['postgres:','postgresql:'].includes(url.protocol)||!url.hostname||!user||!db||/[=\/\0]/.test(db)||url.hash)
    throw Error('Expected a PostgreSQL host, user and database name.');
  const env={PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,PGHOST:url.hostname.replace(/^\[|\]$/g,''),
    PGPORT:url.port||'5432',PGDATABASE:db,PGUSER:user,PGPASSWORD:password,PGCONNECT_TIMEOUT:'30'};
  for(const [name,v] of url.searchParams){
    if(name==='sslmode')env.PGSSLMODE=v;
    else if(name==='channel_binding')env.PGCHANNELBINDING=v;
    else if(!['schema','connection_limit','pool_timeout','pgbouncer'].includes(name))
      throw Error('Unsupported backup connection parameter. Use the direct database URL.');
  }
  return env;
}

export function assertLoopbackDatabase(value,productionValue=''){
  let target;
  try{target=new URL(value)}catch{throw new Error('OFFSITE_REHEARSAL_DATABASE_URL must be a valid PostgreSQL URL.');}
  if(!['postgres:','postgresql:'].includes(target.protocol))throw new Error('The rehearsal database must use PostgreSQL.');
  if(!['127.0.0.1','localhost','::1'].includes(target.hostname))throw new Error('Restore rehearsals are restricted to a loopback PostgreSQL server.');
  postgresEnv(value);
  if(productionValue&&value===productionValue)throw new Error('The rehearsal database must never be the production database.');
  return value;
}

export function sha256File(file){
  return new Promise((resolve,reject)=>{
    const hash=crypto.createHash('sha256'),stream=fs.createReadStream(file);
    stream.on('error',reject);stream.on('data',chunk=>hash.update(chunk));stream.on('end',()=>resolve(hash.digest('hex')));
  });
}

function backupKey(passphrase,salt){
  return crypto.scryptSync(assertPassphrase(passphrase),salt,32,{N:131072,r:8,p:1,maxmem:256*1024*1024});
}

export async function encryptFile(source,target,passphrase){
  const salt=crypto.randomBytes(SALT_BYTES),iv=crypto.randomBytes(IV_BYTES),cipher=crypto.createCipheriv('aes-256-gcm',backupKey(passphrase,salt),iv);
  await fsp.mkdir(path.dirname(target),{recursive:true});
  const output=fs.createWriteStream(target,{mode:0o600});output.write(Buffer.concat([ENCRYPTION_MAGIC,salt,iv]));
  await pipeline(fs.createReadStream(source),cipher,output);
  await fsp.appendFile(target,cipher.getAuthTag());
}

export async function decryptFile(source,target,passphrase){
  const handle=await fsp.open(source,'r');
  try{
    const stat=await handle.stat(),headerBytes=ENCRYPTION_MAGIC.length+SALT_BYTES+IV_BYTES;
    if(stat.size<=headerBytes+TAG_BYTES)throw new Error('Encrypted backup is truncated.');
    const header=Buffer.alloc(headerBytes),tag=Buffer.alloc(TAG_BYTES);
    await handle.read(header,0,header.length,0);await handle.read(tag,0,tag.length,stat.size-TAG_BYTES);
    if(!crypto.timingSafeEqual(header.subarray(0,ENCRYPTION_MAGIC.length),ENCRYPTION_MAGIC))throw new Error('Unsupported encrypted backup format.');
    const salt=header.subarray(ENCRYPTION_MAGIC.length,ENCRYPTION_MAGIC.length+SALT_BYTES),iv=header.subarray(ENCRYPTION_MAGIC.length+SALT_BYTES),decipher=crypto.createDecipheriv('aes-256-gcm',backupKey(passphrase,salt),iv);decipher.setAuthTag(tag);
    await pipeline(fs.createReadStream(source,{start:headerBytes,end:stat.size-TAG_BYTES-1}),decipher,fs.createWriteStream(target,{mode:0o600}));
  }catch(error){await fsp.rm(target,{force:true});throw new Error(`Backup authentication failed: ${error instanceof Error?error.message:'invalid archive'}`)}finally{await handle.close()}
}

export function run(command,args,{env=process.env,cwd=process.cwd(),capture=false}={}){
  return new Promise((resolve,reject)=>{
    const child=spawn(command,args,{cwd,env,windowsHide:true,stdio:capture?['ignore','pipe','pipe']:'inherit'});
    let stdout='',stderr='';
    if(capture){child.stdout.on('data',chunk=>stdout+=chunk);child.stderr.on('data',chunk=>stderr+=chunk)}
    child.on('error',reject);child.on('close',code=>code===0?resolve({stdout,stderr}):reject(new Error(`${command} exited with ${code}${capture&&stderr?`: ${stderr.trim().slice(-500)}`:''}`)));
  });
}

export async function downloadToFile(url,target,{expectedSize=0,maxBytes=1_073_741_824}={}){
  const response=await fetch(url,{redirect:'follow',signal:AbortSignal.timeout(120_000)});
  if(!response.ok||!response.body)throw new Error(`Media download failed (${response.status}).`);
  const announced=Number(response.headers.get('content-length')||expectedSize||0);
  if(announced>maxBytes)throw new Error('A media file exceeds BACKUP_MAX_MEDIA_BYTES.');
  await fsp.mkdir(path.dirname(target),{recursive:true});
  let received=0;
  const guard=new TransformStream({transform(chunk,controller){received+=chunk.byteLength;if(received>maxBytes)throw new Error('A media file exceeds BACKUP_MAX_MEDIA_BYTES.');controller.enqueue(chunk)}});
  await pipeline(Readable.fromWeb(response.body.pipeThrough(guard)),fs.createWriteStream(target,{mode:0o600}));
  if(expectedSize&&received!==expectedSize)throw new Error(`Media size mismatch for ${path.basename(target)}.`);
  return received;
}

export async function verifyMediaManifest(root,manifest){
  if(!manifest||manifest.version!==1||!Array.isArray(manifest.media))throw new Error('Unsupported or invalid backup manifest.');
  let totalBytes=0;
  for(const entry of manifest.media){
    const relative=safeBlobPath(entry.pathname),file=path.resolve(root,'media',relative),mediaRoot=path.resolve(root,'media')+path.sep;
    if(!file.startsWith(mediaRoot))throw new Error('Unsafe media path in manifest.');
    const stat=await fsp.stat(file);
    if(stat.size!==entry.size)throw new Error(`Media size mismatch: ${relative}`);
    if(await sha256File(file)!==entry.sha256)throw new Error(`Media checksum mismatch: ${relative}`);
    totalBytes+=stat.size;
  }
  return {mediaFiles:manifest.media.length,mediaBytes:totalBytes};
}
