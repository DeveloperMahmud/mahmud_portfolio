import test from 'node:test';
import assert from 'node:assert/strict';
import {classifySource,sessionConversions} from '../dist/src/lib/session-conversions.js';
import {validCron,operationsReadiness} from '../dist/src/lib/scheduled-care.js';

test('conversion report attributes each tracked session once to its first observed landing',()=>{
  const hit=(sessionHash,eventType,normalizedPath='/',source='DIRECT')=>({sessionHash,eventType,normalizedPath,source});
  const report=sessionConversions([
    hit('a','page_view','/work.html','SEARCH'),hit('a','form_start'),hit('a','form_start'),
    hit('a','inquiry_submit_success'),hit('a','inquiry_submit_success'),
    hit(null,'inquiry_submit_success'),hit('b','page_view')
  ]);
  assert.deepEqual(report.sources[0],{label:'SEARCH',sessions:1,starts:1,converted:1});
  assert.equal(report.landings[0].label,'/work.html');
  assert.equal(report.sources.length,2);
  assert.equal(report.sources[1].converted,0);
});

test('source categories use hostname boundaries',()=>{
  assert.equal(classifySource('google.com.fake.example'),'REFERRAL');
  assert.equal(classifySource('google.com.bd'),'SEARCH');
  assert.equal(classifySource('m.facebook.com'),'SOCIAL');
  assert.equal(classifySource(null),'DIRECT');
});

test('daily recovery fails closed and never shows secrets in readiness',()=>{
  const key='random-test-value-long-enough';
  assert.equal(validCron('Bearer '+key,key),true);
  assert.equal(validCron('Bearer undefined',undefined),false);
  assert.equal(validCron('Bearer tiny','tiny'),false);
  assert.equal(validCron('Bearer '+key+'x',key),false);
  assert.equal(validCron(undefined,key),false);
  const previous=process.env.CRON_SECRET;
  try{
    process.env.CRON_SECRET=key;
    assert.equal(JSON.stringify(operationsReadiness()).includes(key),false);
  }finally{if(previous===undefined)delete process.env.CRON_SECRET;else process.env.CRON_SECRET=previous}
});
