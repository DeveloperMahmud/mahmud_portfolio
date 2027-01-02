import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {list} from '@vercel/blob';
import {assertPassphrase,downloadToFile,encryptFile,run,safeBlobPath,sha256File,postgresEnv} from './offsite-backup-lib.mjs';

const databaseUrl=process.env.DATABASE_URL?.trim(),blobToken=process.env.BLOB_READ_WRITE_TOKEN?.trim();
assertPassphrase(process.env.BACKUP_ENCRYPTION_PASSPHRASE);
if(!databaseUrl)throw new Error('DATABASE_URL is required.');
if(!blobToken)throw new Error('BLOB_READ_WRITE_TOKEN is required to preserve original media.');
const root=path.resolve(process.env.OFFSITE_BACKUP_ROOT||path.join(os.tmpdir(),'mahmud-offsite-backup'));
const stamp=new Date().toISOString().replace(/[:.]/g,'-'),plain=path.join(root,`portfolio-${stamp}`),databaseDump=path.join(plain,'database.dump');
const archive=path.join(root,`portfolio-${stamp}.tar.gz`),encrypted=`${archive}.enc`;
const maxMediaBytes=Math.max(1,Number(process.env.BACKUP_MAX_MEDIA_BYTES||1_073_741_824));

await fs.mkdir(plain,{recursive:true,mode:0o700});
try{
  await run(process.env.PG_DUMP_BIN||'pg_dump',['--no-password','--format=custom','--compress=6','--no-owner','--no-acl','--file',databaseDump],{env:postgresEnv(databaseUrl)});
  const media=[],mediaPaths=new Set();let cursor,mediaBytes=0;
  do{
    const page=await list({token:blobToken,cursor,limit:1000});
    for(const blob of page.blobs){
      const pathname=safeBlobPath(blob.pathname),target=path.resolve(plain,'media',pathname),remaining=maxMediaBytes-mediaBytes;
      if(mediaPaths.has(pathname))throw new Error(`Two Blob objects resolve to the same safe backup path: ${pathname}`);mediaPaths.add(pathname);
      if(remaining<=0)throw new Error('Media backup exceeds BACKUP_MAX_MEDIA_BYTES.');
      const size=await downloadToFile(blob.downloadUrl||blob.url,target,{expectedSize:Number(blob.size||0),maxBytes:remaining});
      mediaBytes+=size;
      media.push({pathname,size,sha256:await sha256File(target),uploadedAt:blob.uploadedAt||null});
    }
    cursor=page.hasMore?page.cursor:undefined;
  }while(cursor);
  const database={file:'database.dump',size:(await fs.stat(databaseDump)).size,sha256:await sha256File(databaseDump)};
  const manifest={version:1,createdAt:new Date().toISOString(),database,media,totals:{mediaFiles:media.length,mediaBytes}};
  if(process.env.INCLUDE_TRACKED_SOURCE==='true'){
    const source=path.join(plain,'source.tar');
    await run('git',['archive','--format=tar','--output='+source,'HEAD']);
    manifest.source={file:'source.tar',sha256:await sha256File(source),commit:process.env.GITHUB_SHA||null};
  }
  await fs.writeFile(path.join(plain,'manifest.json'),JSON.stringify(manifest,null,2),{mode:0o600});
  await run('tar',['-czf',archive,'-C',root,path.basename(plain)]);
  await encryptFile(archive,encrypted,process.env.BACKUP_ENCRYPTION_PASSPHRASE);
  const output={encryptedFile:encrypted,databaseBytes:database.size,mediaFiles:media.length,mediaBytes};
  if(process.env.GITHUB_OUTPUT)await fs.appendFile(process.env.GITHUB_OUTPUT,`encrypted_file=${encrypted}\n`);
  console.log(JSON.stringify(output));
}finally{
  await fs.rm(plain,{recursive:true,force:true});
  await fs.rm(archive,{force:true});
}
