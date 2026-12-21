import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {backupChecksum,matchesBackupChecksum,backupManifestErrors,storedBackupHealth} from '../dist/src/lib/backup-restore.js';

const now=new Date('2026-12-14T12:00:00.000Z');

test('stored backup health requires a current completed checksummed export',()=>{
  const current={completedAt:new Date('2026-12-13T12:00:00.000Z'),expiresAt:new Date('2027-01-13T12:00:00.000Z'),checksum:'sha256'};
  assert.deepEqual(storedBackupHealth(current,now),{status:'HEALTHY',reason:'CURRENT'});
  assert.deepEqual(storedBackupHealth({...current,expiresAt:now},now),{status:'DEGRADED',reason:'EXPIRED'});
  assert.deepEqual(storedBackupHealth({...current,expiresAt:null,completedAt:new Date('2026-11-01T00:00:00.000Z')},now),{status:'DEGRADED',reason:'STALE'});
  assert.deepEqual(storedBackupHealth({...current,checksum:''},now),{status:'DEGRADED',reason:'MISSING_CHECKSUM'});
  assert.deepEqual(storedBackupHealth(null,now),{status:'UNKNOWN',reason:'MISSING'});
});

test('backup manifest validation detects count, privacy and media inconsistencies',()=>{
  const body={manifest:{createdAt:'2026-12-14T00:00:00.000Z',includedSections:['projects','content','media'],recordCounts:{projects:1,content:0,media:1},includesPrivateData:false,mediaManifestIncluded:true,mediaFilesIncluded:false},data:{projects:[{id:'p1'}],content:[],media:[{id:'m1'}]},mediaManifest:[{id:'m1'}]};
  assert.deepEqual(backupManifestErrors(body),[]);
  assert.match(backupManifestErrors({...body,manifest:{...body.manifest,recordCounts:{...body.manifest.recordCounts,projects:2}}}).join(' '),/projects/);
  assert.match(backupManifestErrors({...body,data:{...body.data,inquiries:[]}}).join(' '),/not declared/);
  assert.match(backupManifestErrors({...body,mediaManifest:[]}).join(' '),/Media manifest count/);
});

test('v2 checksum ignores reordered object keys while preserving gallery order and content',()=>{
  const original={projects:[{slug:'example',gallery:['a','b'],id:'p'}],content:[]};
  const reordered={content:[],projects:[{id:'p',gallery:['a','b'],slug:'example'}]};
  const digest=backupChecksum(original);
  assert.equal(matchesBackupChecksum(reordered,digest),true);
  reordered.projects[0].gallery.reverse();
  assert.equal(matchesBackupChecksum(reordered,digest),false);
  const legacy=createHash('sha256').update(JSON.stringify(original)).digest('hex');
  assert.equal(matchesBackupChecksum(original,legacy),true);
  original.projects[0].slug='changed';
  assert.equal(matchesBackupChecksum(original,legacy),false);
  assert.equal(matchesBackupChecksum(original,digest),false);
});

test('manifest validation rejects malformed collections before conflict lookup',()=>{
  for(const projects of [{},[null],['record'],[[]]]){
    const body={data:{projects},manifest:{includedSections:['projects'],recordCounts:{projects:projects.length||0}}};
    assert.match(backupManifestErrors(body).join(' '),/Invalid record collection for projects/);
  }
});

test('daily recovery checks stored payload before confirming reuse',async()=>{
  const {verifyDailyCopy}=await import('../dist/src/lib/scheduled-care.js');
  const backup={mediaManifest:[],manifest:{createdAt:now.toISOString(),mediaManifestIncluded:true,mediaFilesIncluded:false,includedSections:['brands'],recordCounts:{brands:1}},data:{brands:[{name:'Test'}]}};
  const checksum=backupChecksum(backup);
  const row={status:'COMPLETE',includesPrivateData:false,checksum,completedAt:now,expiresAt:new Date(+now+86400000),payload:{...backup,checksum}};
  assert.doesNotThrow(()=>verifyDailyCopy(row,now));
  for(const change of [{payload:null},{status:'FAILED'},{includesPrivateData:true},{expiresAt:now},{checksum:'other'},
    {payload:{...row.payload,data:{brands:[{name:'Changed'}]}}}]){
    assert.throws(()=>verifyDailyCopy({...row,...change},now));
  }
});
