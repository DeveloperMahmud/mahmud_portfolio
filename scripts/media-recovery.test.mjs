import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {recover} from './media-recovery.mjs';
import {backupChecksum} from '../dist/src/lib/backup-restore.js';

async function fixture(t){
  const root=await mkdtemp(join(tmpdir(),'media-test-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const file=join(root,'export.json'),source=join(root,'source'),vault=join(root,'vault'),out=join(root,'out');
  await mkdir(join(source,'photos'),{recursive:true});
  await writeFile(join(source,'photos','a.jpg'),'file');
  const row={id:'one',key:'photos/a.jpg',size:4,checksum:createHash('sha256').update('file').digest('hex')};
  const payload={format:'mahmudul-portfolio-backup-v2',manifest:{schemaVersion:'2.0',createdAt:new Date().toISOString(),includedSections:['media'],recordCounts:{media:1},mediaManifestIncluded:true,mediaFilesIncluded:false},data:{media:[row]},mediaManifest:[row]};
  const save=()=>writeFile(file,JSON.stringify({...payload,checksum:backupChecksum(payload)}));
  await save();
  return {source,file,vault,out,row,save};
}
test('media recovery restores only into a fresh directory and verifies original bytes',async t=>{
  const {source,file,vault,out}=await fixture(t);
  assert.equal((await recover('pack',file,source,vault)).files,1);
  await recover('verify',file,vault);
  await recover('restore',file,vault,out);
  assert.equal(await readFile(join(out,'photos','a.jpg'),'utf8'),'file');
  await assert.rejects(recover('restore',file,vault,out),{code:'EEXIST'});
  await writeFile(join(vault,'photos','a.jpg'),'fake');
  await assert.rejects(recover('verify',file,vault),/checksum mismatch/);
});
test('media recovery refuses unsafe keys, missing originals, wrong size and nested output',async t=>{
  const {source,file,vault,row,save}=await fixture(t);
  await assert.rejects(recover('pack',file,source,join(source,'copy')),/separate private/);
  for(const key of ['../escape','X:/file','a\\b','/abs','nul.txt','media-recovery.json']){
    row.key=key;await save();
    await assert.rejects(recover('pack',file,source,vault),/Unsupported|Conflicting/);
  }
  row.key='gone';await save();
  await assert.rejects(recover('pack',file,source,vault),{code:'ENOENT'});
  row.key='photos/a.jpg';row.size=20;await save();
  await assert.rejects(recover('pack',file,source,vault),/size mismatch/);
});
test('legacy media without original digest is counted and subsequent corruption detected',async t=>{
  const {source,file,vault,out,row,save}=await fixture(t);
  row.checksum=null;await save();
  assert.equal((await recover('pack',file,source,vault)).withoutOriginalChecksum,1);
  await writeFile(join(vault,'photos','a.jpg'),'fake');
  await assert.rejects(recover('restore',file,vault,out),/bundle mismatch/);
});
