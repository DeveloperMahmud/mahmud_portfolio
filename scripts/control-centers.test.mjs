import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {formatIndex,discoverySchema} from '../dist/src/lib/discovery.js';
import {robotsText} from '../dist/src/lib/seo.js';
import {band,parseCharges,usageSchema,localMetrics,measure} from '../dist/src/lib/hosting.js';
import {mediaMapper} from './migrate-media.mjs';
import {EventEmitter} from 'node:events';

test('only approved rows can be selected and excluded content stays excluded',()=>{
  const rows=['first','last','hidden'].map(title=>({title,summary:'New\nline',path:'/work/'+title,group:'Projects'}));
  const config=discoverySchema.parse({featured:['/work/last','/work/hidden','/admin'],excluded:['/work/hidden']});
  const result=formatIndex('Example','https://example.org',rows,config,['Private preference']);
  assert.ok(result.indexOf('last')<result.indexOf('first'));
  assert.doesNotMatch(result,/hidden|Private preference|admin/);
  assert.match(result,/New line/);
  assert.match(formatIndex('Example','https://example.org',rows,{...config,includeProfile:true},['Public preference']),/Public preference/);
  assert.throws(()=>discoverySchema.parse({goals:'a'.repeat(601)}));
});
test('search crawlers keep private path exclusions independently of training',()=>{
  const text=robotsText('https://example.org',{claudeSearch:false,perplexity:true});
  assert.match(text,/Claude-SearchBot\nDisallow: \//);
  assert.match(text,/PerplexityBot\nAllow: \/\nDisallow: \/admin.html/);
  assert.match(text,/GPTBot\nDisallow: \//);
});
test('hosting bands and usage rows do not invent unknown readings',()=>{
  assert.deepEqual([0,70,84,85,95,120].map(used=>band({used,limit:100})),[0,70,70,85,95,95]);
  assert.throws(()=>usageSchema.parse({cpu:{used:3,limit:0}}));
  const line=JSON.stringify({ChargeDescription:'Fluid Active CPU',ConsumedQuantity:'1.75',ConsumedUnit:'Hours'});
  assert.deepEqual(parseCharges(line+'\n'+line,{cpu:{used:0,limit:4}}),{cpu:{used:3.5,limit:4}});
  assert.throws(()=>parseCharges('{"ConsumedUnit":"Requests"}',{}));
});
test('runtime stats use route templates and omit query and user agent details',()=>{
  const res=new EventEmitter();
  measure({path:'/api/public/projects/private-slug',method:'GET',get:()=> 'ExampleBot password',route:{path:'/projects/:slug'}},res,()=>{});
  res.emit('finish');
  const stats=localMetrics();
  assert.equal(stats.bots,1);
  assert.doesNotMatch(JSON.stringify(stats),/private-slug|password/);
});
test('media mapping is prefix constrained and repeatable',()=>{
  const map=mediaMapper('https://media.example.com/files/','https://new.example.org/assets/');
  const original={urls:['https://media.example.com/files/a.webp','https://media.example.com.evil/files/a.webp'],nested:{html:'<img src="https://media.example.com/files/a.png">'}};
  const result=map(original);
  assert.deepEqual(map(result),result);
  assert.equal(result.urls[1],original.urls[1]);
  assert.equal(result.nested.html,'<img src="https://new.example.org/assets/a.png">');
  assert.throws(()=>mediaMapper('https://user:pass@example.com/','https://cdn.example.org/'));
});
test('container build uses explicit inputs and non-root runtime',async()=>{
  const docker=await readFile('Dockerfile','utf8');
  assert.match(docker,/USER node/);
  assert.doesNotMatch(docker,/COPY \. /);
  assert.match(await readFile('.dockerignore','utf8'),/\*\*\/\.env\*/);
});

import {validateEnvironment} from '../dist/src/lib/env.js';
test('self hosted S3 requires complete config and cannot bypass Vercel storage checks',()=>{
  const previous=process.env;
  try{
    process.env={NODE_ENV:'production',DATABASE_URL:'fixture',JWT_SECRET:'x'.repeat(48),SELF_HOSTED_STORAGE:'s3'};
    assert.throws(validateEnvironment,/BLOB_READ_WRITE_TOKEN/);
    Object.assign(process.env,{S3_BUCKET:'fixture',S3_ACCESS_KEY_ID:'fixture',S3_SECRET_ACCESS_KEY:'fixture',S3_PUBLIC_BASE_URL:'https://cdn.example.org'});
    assert.doesNotThrow(validateEnvironment);
    process.env.VERCEL_ENV='production';
    assert.throws(validateEnvironment,/BLOB_READ_WRITE_TOKEN/);
  }finally{process.env=previous}
});
test('creative tools have a dedicated section and profile exclusion suppresses preferences',()=>{
  const rows=[{title:'Palette',group:'Creative tools',path:'/creative-lab/palette',summary:''}];
  const text=formatIndex('Example','https://example.org',rows,discoverySchema.parse({includeProfile:true,excluded:['/hire']}),['Private preference']);
  assert.ok(text.includes('## Creative tools\n- [Palette](https://example.org/creative-lab/palette)'));
  assert.doesNotMatch(text,/Private preference/);
});

import {execFileSync} from 'node:child_process';
test('host launcher only prints its plan by default',()=>{
  const plan=execFileSync(process.execPath,['scripts/start-hosting.mjs'],{encoding:'utf8'});
  assert.match(plan,/Preview only/);
  assert.ok(plan.indexOf('validateEnvironment')<plan.indexOf('prisma:deploy'));
  assert.match(plan,/up -d --wait portfolio/);
});

import {freshManualReading,quotaWarnings} from '../dist/src/lib/hosting.js';
test('manual alerts expire and only report authorized usage categories',()=>{
  const row={source:'Manual reading',at:new Date(0),usage:{cpu:{used:3.313,limit:4},storage:{used:99,limit:100}}};
  assert.ok(freshManualReading(row,86399999));
  assert.equal(freshManualReading(row,86400000),false);
  assert.equal(freshManualReading({...row,source:'Vercel'},1),false);
  assert.deepEqual(quotaWarnings(row.usage),['Active CPU ≥ 70% (82.8%, 3.313 / 4 h)']);
  assert.deepEqual(quotaWarnings({transfer:{used:94,limit:100}}),['Fast data transfer ≥ 85% (94.0%, 94 / 100 GB)']);
});

import {localInventory,localFileExists} from '../dist/src/lib/local-inventory.js';
test('local inventory keeps missing Trash separate and rejects paths outside media roots',async()=>{
  const active={filename:'demo.svg',url:'/assets/demo-brand.svg',deletedAt:null};
  const trash={filename:'lost.png',url:'/uploads/lost-qa.png',deletedAt:new Date()};
  assert.deepEqual(await localInventory([active,trash]),{active:1,bundled:1,trashed:1,unresolved:[{filename:'lost.png',trash:true}]});
  assert.equal((await localInventory([{...trash,deletedAt:null}])).bundled,0);
  for(const file of ['/assets/../admin.html','/assets/%2e%2e/admin.html','/admin.html','https://example.com/uploads/media.png','/uploads/%'])assert.equal(await localFileExists(file),false);
});
