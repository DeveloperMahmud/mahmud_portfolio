import test from 'node:test';
import assert from 'node:assert/strict';
import { createApiSnapshot } from '../dist/src/lib/api-snapshot.js';

test('API window expires, uses nearest ranks and counts only server failures',()=>{
  let now=0;
  const meter=createApiSnapshot(()=>now);
  for(let n=20;n>0;n--)meter.record(n,n===1?503:404);
  assert.deepEqual(meter.read(),{count:20,limit:500,windowMinutes:15,p50Ms:10,p95Ms:19,serverErrors:1});
  now=900000;
  assert.deepEqual(meter.read(),{count:0,limit:500,windowMinutes:15,p50Ms:null,p95Ms:null,serverErrors:0});
});

test('API window only retains the latest 500 completions',()=>{
  const meter=createApiSnapshot();
  meter.record(90,500);
  for(let i=0;i<500;i++)meter.record(25,200);
  assert.equal(meter.read().count,500);
  assert.equal(meter.read().serverErrors,0);
});
