import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {assertLoopbackDatabase,assertPassphrase,decryptFile,run,sha256File,verifyMediaManifest,postgresEnv} from './offsite-backup-lib.mjs';

const encrypted=path.resolve(process.argv[2]||'');
if(!process.argv[2]||!(await fs.stat(encrypted).catch(()=>null))?.isFile())throw new Error('Pass the encrypted backup file as the first argument.');
assertPassphrase(process.env.BACKUP_ENCRYPTION_PASSPHRASE);
const rehearsal=assertLoopbackDatabase(process.env.OFFSITE_REHEARSAL_DATABASE_URL||'',process.env.DATABASE_URL||'');
const work=await fs.mkdtemp(path.join(os.tmpdir(),'mahmud-restore-rehearsal-')),archive=path.join(work,'backup.tar.gz');
try{
  await decryptFile(encrypted,archive,process.env.BACKUP_ENCRYPTION_PASSPHRASE);
  await run('tar',['-xzf',archive,'-C',work]);
  const entries=(await fs.readdir(work,{withFileTypes:true})).filter(entry=>entry.isDirectory());
  if(entries.length!==1)throw new Error('Backup archive must contain exactly one recovery directory.');
  const root=path.join(work,entries[0].name),manifest=JSON.parse(await fs.readFile(path.join(root,'manifest.json'),'utf8'));
  const dump=path.join(root,safeDatabaseFile(manifest.database?.file));
  if((await fs.stat(dump)).size!==manifest.database?.size)throw new Error('Database size mismatch.');
  if(await sha256File(dump)!==manifest.database?.sha256)throw new Error('Database checksum mismatch.');
  if(manifest.source&&await sha256File(path.join(root,'source.tar'))!==manifest.source.sha256)throw new Error('Source checksum mismatch.');
  const media=await verifyMediaManifest(root,manifest);
  const targetEnv=postgresEnv(rehearsal);
  const before=await run(process.env.PSQL_BIN||'psql',['-Atqc',`SELECT count(*) FROM pg_catalog.pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema')`],{env:targetEnv,capture:true});
  if(Number(before.stdout.trim())!==0)throw new Error('The rehearsal database is not empty. Refusing to restore.');
  await run(process.env.PG_RESTORE_BIN||'pg_restore',['--exit-on-error','--no-password','--no-owner','--no-acl','--dbname',targetEnv.PGDATABASE,dump],{env:targetEnv});
  const after=await run(process.env.PSQL_BIN||'psql',['-Atqc',`SELECT count(*) FROM pg_catalog.pg_tables WHERE schemaname='public'`],{env:targetEnv,capture:true});
  const tables=Number(after.stdout.trim());if(!Number.isSafeInteger(tables)||tables<1)throw new Error('Restore completed without application tables.');
  // Exercise representative restored data without logging private records.
  await run(process.env.PSQL_BIN||'psql',['-X','-v','ON_ERROR_STOP=1','-Atqc',
    'SELECT (SELECT count(*) FROM public."Project"), (SELECT count(*) FROM public."Content"), (SELECT count(*) FROM public."Media"), (SELECT count(*) FROM public."SiteSettings")'],
    {env:targetEnv,capture:true});
  if(manifest.source){
    const files=new Set((await run('tar',['-tf',path.join(root,'source.tar')],{capture:true})).stdout.split('\n'));
    const result=await run(process.env.PSQL_BIN||'psql',['-X','-Atqc',
      `SELECT json_build_array(url, "deletedAt" IS NOT NULL) FROM public."Media" WHERE provider='local'`],
      {env:targetEnv,capture:true});
    const local={tracked:0,missingAssets:0,missingUploads:0,other:0,missingInTrash:0};
    for(const line of result.stdout.split('\n').filter(Boolean)){
      const [url,trash]=JSON.parse(line);
      if(files.has('portfolio'+url)){local.tracked++;continue}
      if(trash)local.missingInTrash++;
      if(url.startsWith('/assets/'))local.missingAssets++;
      else if(url.startsWith('/uploads/'))local.missingUploads++;
      else local.other++;
    }
    const tablesToCheck=['Project','Content','HomepageSection','Brand','SiteSettings','SeoSettings','CustomPage','PageTemplate','ReusableBlock','NavigationPreset','Testimonial','CreativeTool','EntityProfile'];
    const content=tablesToCheck.map(table=>`SELECT to_jsonb(t)::text AS body FROM public."${table}" t WHERE to_jsonb(t)->>'deletedAt' IS NULL`).join(' UNION ALL ');
    const references=await run(process.env.PSQL_BIN||'psql',['-X','-Atqc',
      `SELECT count(*) FROM public."Media" m WHERE m.provider='local' AND m."deletedAt" IS NOT NULL
       AND m.url LIKE '/uploads/%' AND EXISTS (SELECT 1 FROM (${content}) c WHERE strpos(c.body,m.url)>0)`],
      {env:targetEnv,capture:true});
    console.log(JSON.stringify({local,trashedUploadsReferenced:Number(references.stdout.trim())}));
  }
  if(process.env.RECOVERY_EXPORT_DIR){
    const output=path.resolve(process.env.RECOVERY_EXPORT_DIR);
    await fs.mkdir(output,{mode:0o700});
    await fs.cp(root,output,{recursive:true,force:false,errorOnExist:true});
  }
  console.log(JSON.stringify({verified:true,tables,...media,createdAt:manifest.createdAt}));
}finally{await fs.rm(work,{recursive:true,force:true})}

function safeDatabaseFile(value){
  if(value!=='database.dump')throw new Error('Unexpected database dump path.');
  return value;
}
