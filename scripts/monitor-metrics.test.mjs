import test from 'node:test';
import assert from 'node:assert/strict';
import {tsImport} from 'tsx/esm/api';

test('monitor comparisons preserve new and comparable states',async()=>{
  const {compareWindows,percentChange}=await tsImport('../src/lib/monitor-metrics.ts',import.meta.url);
  assert.deepEqual(percentChange(4,0),{current:4,previous:0,change:null,state:'new'});
  assert.equal(percentChange(15,10).change,50);
  const metrics={visitors:1,sessions:2,pageViews:3,conversions:4,aiSessions:5,aiConversions:1,transferBytes:100,transferSamples:1,aiAnswered:5,aiLimited:6,aiFailed:7};
  assert.equal(compareWindows(metrics,metrics).pageViews.change,0);
});

test('monitor helpers deduplicate hashes and disclose storage honestly',async()=>{
  const {distinct,storageAvailability}=await tsImport('../src/lib/monitor-metrics.ts',import.meta.url);
  assert.equal(distinct(['a','a','b',null]),2);
  assert.deepEqual(storageAvailability({}),{provider:'local',configured:false});
  assert.deepEqual(storageAvailability({S3_BUCKET:'bucket'}),{provider:'s3-compatible',configured:true});
});
