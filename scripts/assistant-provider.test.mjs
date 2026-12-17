import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {once} from 'node:events';
import {register} from 'tsx/esm/api';

test('Ask MH provider fallback, pause and settings remain isolated from public responses',async t=>{
  t.after(register());
  const config={enabled:true,model:'gemini-fixture',instructions:'Private tone fixture',maxOutputTokens:212};
  const records=[];
  globalThis.portfolioPrisma={
    siteSettings:{findFirst:async()=>({siteName:'Demo',aboutConfig:{servicesLanding:{heroTitle:'Services',estimator:{packages:[{unitPrice:200}]}}},securityConfig:{assistant:config}})},
    navigationPreset:{findMany:async()=>[]},
    project:{findMany:async()=>[]},
    systemCheck:{create:async({data})=>records.push(data)}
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
  delete process.env.GEMINI_API_KEY;
  const attempts=[];
  let failBoth=false;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.match(String(url),/models\/gemini-fixture:/);
    assert.equal(JSON.parse(options.body).generationConfig.maxOutputTokens,212);
    const key=options.headers['x-goog-api-key'];
    attempts.push(key);
    if(failBoth||key==='primary-fixture')return Response.json({},{status:429});
    return Response.json({candidates:[{content:{parts:[{text:'Test answer'}]}}]});
  });
  const ask=()=>localFetch(origin+'/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'Private user question'})});
  const {settings}=await (await localFetch(origin+'/settings')).json();
  assert.deepEqual(settings.aboutConfig.servicesLanding,{heroTitle:'Services'});
  assert.equal(settings.securityConfig,undefined);
  const status=await (await localFetch(origin+'/assistant/status')).json();
  assert.equal(status.secondaryConfigured,true);
  assert.doesNotMatch(JSON.stringify(status),/Private|primary-fixture|secondary-fixture/);
  assert.equal((await (await ask()).json()).answer,'Test answer');
  assert.deepEqual(attempts,['primary-fixture','secondary-fixture']);
  failBoth=true;
  assert.equal((await ask()).status,429);
  config.enabled=false;
  assert.equal((await (await ask()).json()).code,'AI_DISABLED');
  assert.equal(attempts.length,4);
  assert.deepEqual(records.map(r=>r.status),['ANSWERED','LIMITED']);
  assert.doesNotMatch(JSON.stringify(records),/Private|fixture|Test answer/);
});
