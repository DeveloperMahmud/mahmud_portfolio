import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {once} from 'node:events';
import {register} from 'tsx/esm/api';

test('Ask MH provider fallback, pause and settings remain isolated from public responses',async t=>{
  t.after(register());
  const config={enabled:true,model:'gemini-fixture',instructions:'Private tone fixture',maxOutputTokens:212};
  const records=[],keyEvents=[];
  globalThis.portfolioPrisma={
    $executeRaw:async()=>1,
    siteSettings:{findFirst:async()=>({siteName:'Demo',aboutConfig:{servicesLanding:{heroTitle:'Services',estimator:{packages:[{unitPrice:200}]}}},securityConfig:{assistant:config}})},
    navigationPreset:{findMany:async()=>[]},
    project:{findMany:async({where})=>{assert.equal(where.clientOnly,false);assert.equal(where.visibility,'PUBLIC');return []}},
    content:{findMany:async({where})=>{assert.equal(where.status,'PUBLISHED');assert.equal(where.deletedAt,null);assert.equal(where.OR[0].scheduledAt,null);return [{title:'User research',slug:'user-research'}]}},
    systemCheck:{create:async({data})=>data.service==='Assistant request'?records.push(data):keyEvents.push(data)}
  };
  const {default:router}=await import('../src/routes/public.ts');
  const app=express();
  app.use(express.json(),router);
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();delete globalThis.portfolioPrisma});
  const origin='http://127.0.0.1:'+server.address().port;
  const localFetch=globalThis.fetch;
  process.env.GEMINI_API_KEY_PRIMARY='primary-fixture';
  process.env.GEMINI_API_KEY_SECONDARY='secondary-fixture';
  process.env.GEMINI_API_KEY='unused-legacy';
  const attempts=[];
  let failBoth=false,primaryStatus=404;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.match(String(url),/models\/gemini-fixture:/);
    assert.equal(JSON.parse(options.body).generationConfig.maxOutputTokens,212);
    const key=options.headers['x-goog-api-key'];
    attempts.push(key);
    if(failBoth||key==='primary-fixture')return Response.json({error:'Private fixture'},{status:primaryStatus,headers:{'Retry-After':'90'}});
    return Response.json({candidates:[{content:{parts:[{text:'Test answer'}]}}]});
  });
  const ask=()=>localFetch(origin+'/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'Private user question'})});
  const {settings}=await (await localFetch(origin+'/settings')).json();
  assert.deepEqual(settings.aboutConfig.servicesLanding,{heroTitle:'Services'});
  assert.equal(settings.securityConfig,undefined);
  const status=await (await localFetch(origin+'/assistant/status')).json();
  assert.equal(status.secondaryConfigured,true);
  assert.doesNotMatch(JSON.stringify(status),/Private|primary-fixture|secondary-fixture/);
  const unavailable=await ask();
  assert.equal(unavailable.status,502);
  assert.doesNotMatch(await unavailable.text(),/Private|fixture|Vercel|GEMINI_MODEL/);
  assert.deepEqual(attempts.splice(0),['primary-fixture']);
  for(primaryStatus of [401,403,429]){
    const reply=await (await ask()).json();
    assert.equal(reply.answer,'Test answer');
    assert.deepEqual(reply.links,[{title:'User research',path:'/journal/user-research'}]);
    assert.deepEqual(attempts.splice(0),['primary-fixture','secondary-fixture']);
  }
  assert.equal((await (await ask()).json()).answer,'Test answer');
  assert.deepEqual(attempts,['secondary-fixture']);
  failBoth=true;
  assert.equal((await ask()).status,429);
  const busy=await ask();
  assert.equal(busy.status,429);
  assert.ok(Number(busy.headers.get('Retry-After'))>0);
  assert.deepEqual(attempts,['secondary-fixture','secondary-fixture']);
  config.enabled=false;
  assert.equal((await (await ask()).json()).code,'AI_DISABLED');
  assert.equal(attempts.length,2);
  assert.equal(keyEvents.length,9);assert.doesNotMatch(JSON.stringify(keyEvents),/Private|fixture|Test answer/);
  assert.deepEqual(records.map(r=>r.status),['FAILED','ANSWERED','ANSWERED','ANSWERED','ANSWERED','LIMITED']);
  assert.deepEqual(records.map(r=>r.metadata.fallback),[false,true,true,true,true,true]);
  assert.doesNotMatch(JSON.stringify(records),/Private|fixture|Test answer/);
});

test('primary aliases, duplicates, cooldown expiry and independent keys',async t=>{
  t.after(register());
  const {assistantKeys,createAssistantBackoff}=await import('../src/lib/assistant-keys.ts');
  const env={GEMINI_API_KEY_PRIMARY:' ',GEMINI_API_KEY:' legacy ',GEMINI_API_KEY_SECONDARY:'legacy'};
  assert.deepEqual(assistantKeys(env).keys,['legacy']);
  assert.deepEqual(assistantKeys({GEMINI_API_KEY_SECONDARY:'b'}).keys,['b']);
  assert.deepEqual(assistantKeys({}).keys,[]);
  let now=0;
  const meter=createAssistantBackoff(()=>now), keys=['a','b'];
  meter.limit('a','20');
  meter.limit('b',new Date(40000).toUTCString());
  assert.equal(meter.retryAfter(keys),20);
  now=20000;
  assert.deepEqual(meter.available(keys),['a']);
  now=40000;
  assert.deepEqual(meter.available(keys),keys);
  meter.limit('a',null);
  assert.equal(meter.retryAfter(['a']),30);
  meter.limit('a','999999');
  assert.equal(meter.retryAfter(['a']),3600);
});
