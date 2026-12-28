import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {assertLoopbackDatabase,assertPassphrase,decryptFile,encryptFile,safeBlobPath,sha256File,verifyMediaManifest} from './offsite-backup-lib.mjs';

test('backup secrets and restore targets are bounded',()=>{
  assert.throws(()=>assertPassphrase('short'),/at least 32/);
  assert.equal(assertPassphrase('x'.repeat(32)).length,32);
  assert.equal(assertLoopbackDatabase('postgresql://u:p@127.0.0.1:5432/rehearsal'),'postgresql://u:p@127.0.0.1:5432/rehearsal');
  assert.throws(()=>assertLoopbackDatabase('postgresql://u:p@db.example.com/prod'),/loopback/);
  assert.throws(()=>assertLoopbackDatabase('postgresql://u:p@localhost/rehearsal','postgresql://u:p@localhost/rehearsal'),/production/);
});

test('blob paths cannot escape the media root',()=>{
  assert.equal(safeBlobPath('../folder/my image.png'),'folder/my-image.png');
  assert.equal(safeBlobPath('\\folder\\logo.svg'),'folder/logo.svg');
  assert.throws(()=>safeBlobPath('../..'),/empty/);
});

test('backup encryption round-trips and detects tampering',async()=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'offsite-crypto-')),source=path.join(root,'source'),encrypted=path.join(root,'backup.enc'),restored=path.join(root,'restored'),passphrase='correct '.repeat(5);
  try{
    await fs.writeFile(source,'private backup fixture');await encryptFile(source,encrypted,passphrase);await decryptFile(encrypted,restored,passphrase);
    assert.equal(await fs.readFile(restored,'utf8'),'private backup fixture');
    const bytes=await fs.readFile(encrypted);bytes[Math.floor(bytes.length/2)]^=1;await fs.writeFile(encrypted,bytes);
    await assert.rejects(decryptFile(encrypted,restored,passphrase),/authentication failed/);
  }finally{await fs.rm(root,{recursive:true,force:true})}
});

test('manifest verification detects valid, missing and modified media',async()=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'offsite-test-'));
  try{
    const file=path.join(root,'media','brand','logo.svg');await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,'original');
    const manifest={version:1,media:[{pathname:'brand/logo.svg',size:8,sha256:await sha256File(file)}]};
    assert.deepEqual(await verifyMediaManifest(root,manifest),{mediaFiles:1,mediaBytes:8});
    await fs.writeFile(file,'changed!');
    await assert.rejects(verifyMediaManifest(root,manifest),/checksum mismatch/);
  }finally{await fs.rm(root,{recursive:true,force:true})}
});

test('workflow is encrypted, isolated and retention-bounded',async()=>{
  const workflow=await fs.readFile('.github/workflows/offsite-recovery.yml','utf8'),creator=await fs.readFile('scripts/create-offsite-backup.mjs','utf8'),verifier=await fs.readFile('scripts/verify-offsite-backup.mjs','utf8');
  assert.match(workflow,/retention-days: 30/);assert.match(workflow,/127\.0\.0\.1:5432\/rehearsal/);assert.match(workflow,/permissions:\s+contents: read/);
  assert.match(workflow,/postgresql-client-17/);
  assert.match(creator,/encryptFile/);assert.doesNotMatch(creator,/console\.log\([^\n]*(?:DATABASE_URL|BLOB_READ_WRITE_TOKEN|PASSPHRASE)/);
  assert.match(verifier,/assertLoopbackDatabase/);assert.doesNotMatch(verifier,/--clean|--create/);
});
