// Offline companion to a v2 export. Never downloads URLs or mutates the CMS.
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {copyFile, constants, lstat, mkdir, readFile, realpath, writeFile} from 'node:fs/promises';
import {basename, dirname, join, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {backupManifestErrors,matchesBackupChecksum} from '../dist/src/lib/backup-restore.js';

const indexName='media-recovery.json';
function check(value,message){if(!value)throw Error(message)}
function parts(key){
  check(typeof key==='string'&&key.length<=1024,'Invalid media key');
  const fields=key.split('/');
  for(const f of fields)check(/^[A-Za-z0-9_.-]+$/.test(f)&&!f.endsWith('.')&&!/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(f),'Unsupported media path');
  return fields;
}
async function inspect(root,row){
  let file=root;
  for(const field of parts(row.key)){
    file=join(file,field);
    const stat=await lstat(file);
    check(!stat.isSymbolicLink()&&(stat.isFile()||stat.isDirectory()),'Unexpected file type');
  }
  const stat=await lstat(file);
  check(stat.isFile()&&stat.size===row.size,'Media size mismatch');
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(file))hash.update(chunk);
  const checksum=hash.digest('hex');
  check(!row.checksum||row.checksum===checksum,'Media checksum mismatch');
  return {key:row.key,size:stat.size,checksum};
}
async function copy(root,target,row){
  const dest=join(target,...parts(row.key));
  await mkdir(dirname(dest),{recursive:true,mode:0o700});
  await copyFile(join(root,row.key),dest,constants.COPYFILE_EXCL);
  await inspect(target,row);
}
export async function recover(mode,exportFile,source,destination){
  check(['pack','verify','restore'].includes(mode)&&source&&exportFile&&(mode==='verify'?!destination:destination),
    'Usage: node scripts/media-recovery.mjs pack|verify|restore <export.json> <source> [new-directory]');
  const {checksum,...payload}=JSON.parse(await readFile(exportFile,'utf8'));
  check(payload.format==='mahmudul-portfolio-backup-v2'&&payload.manifest?.schemaVersion==='2.0'&&
    Array.isArray(payload.data?.media)&&Array.isArray(payload.mediaManifest)&&
    !backupManifestErrors(payload).length&&matchesBackupChecksum(payload,checksum),'Invalid v2 backup');
  const root=await realpath(source);
  const rows=payload.data.media, seen=new Set();
  const manifest=new Map(payload.mediaManifest.map(m=>[m.id,m]));
  const packing=mode==='pack';
  const index=packing?null:JSON.parse(await readFile(join(root,indexName),'utf8'));
  if(!packing)check(index?.backup===checksum&&index.files?.length===rows.length,'Wrong or incomplete media bundle');
  const files=[];
  for(const [i,row] of rows.entries()){
    parts(row.key);
    const key=row.key.toLowerCase();
    check(!seen.has(key)&&key.split('/')[0]!==indexName,'Conflicting media keys');
    seen.add(key);
    const m=manifest.get(row.id);
    check(m&&m.key===row.key&&m.size===row.size&&m.checksum===row.checksum,'Media metadata mismatch');
    const info=await inspect(root,row);
    if(!packing)check(index.files[i]?.key===row.key&&index.files[i]?.checksum===info.checksum,'Media bundle mismatch');
    files.push(info);
  }
  if(destination){
    const dest=resolve(destination);
    const target=join(await realpath(dirname(dest)),basename(dest));
    const publicRoot=await realpath(fileURLToPath(new URL('../portfolio/',import.meta.url)));
    for(const blocked of [publicRoot,root]){
      check(!(target.toLowerCase()+sep).startsWith(blocked.toLowerCase()+sep),'Use a separate private destination');
    }
    // A fresh directory only. No overwrites, even during recovery.
    await mkdir(target,{mode:0o700});
    for(const file of files)await copy(root,target,file);
    if(packing)await writeFile(join(target,indexName),JSON.stringify({backup:checksum,files}),{flag:'wx',mode:0o600});
  }
  return {mode,files:files.length,bytes:files.reduce((n,row)=>n+row.size,0),withoutOriginalChecksum:rows.filter(r=>!r.checksum).length};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{console.log(JSON.stringify(await recover(...process.argv.slice(2))))}
  catch(error){console.error('Media recovery failed:',error.code||error.message);process.exitCode=1}
}
