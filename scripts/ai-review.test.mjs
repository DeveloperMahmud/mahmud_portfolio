import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {once} from 'node:events';
import {register} from 'tsx/esm/api';

test('AI review endpoint blocks private excerpts, role escalation and invalid categories',async t=>{
  t.after(register());
  const records=[];
  globalThis.portfolioPrisma={systemCheck:{create:async({data})=>records.push(data)}};
  process.env.GEMINI_API_KEY_PRIMARY='example';
  const {default:router}=await import('../src/routes/cms-ai.ts');
  let role='ADMIN',calls=0,answer='{"topic":"WEB","priority":"NORMAL"}';
  const app=express();
  app.use(express.json(),(_req,res,next)=>{res.locals.currentUser={role};next()},router);
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  const local=globalThis.fetch;
  t.after(()=>{globalThis.fetch=local;delete globalThis.portfolioPrisma;server.closeAllConnections();server.close()});
  globalThis.fetch=async()=>{
    calls++;
    return Response.json({usageMetadata:{promptTokenCount:12,candidatesTokenCount:4},candidates:[{content:{parts:[{text:answer}]}}]});
  };
  const post=(body={})=>local('http://127.0.0.1:'+server.address().port+'/suggest',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({task:'CLASSIFY',sourceText:'Need a design',confirmedDisclosure:true,...body})});
  for(const sourceText of ['Email test@example.org','Call +880 100 123456','Visit https://example.com','api_key=hiddenvalue'])assert.equal((await post({sourceText})).status,400);
  role='EDITOR';assert.equal((await post()).status,403);
  role='WRITER';assert.equal((await post({task:'IMAGE_ALT',image:'/9j/4P/Z'})).status,403);
  assert.equal(calls,0);
  role='ADMIN';assert.deepEqual((await (await post()).json()).classification,{topic:'WEB',priority:'NORMAL'});
  answer='{"topic":"WEB","priority":"NORMAL","status":"WON"}';
  assert.equal((await post()).status,502);
  assert.doesNotMatch(JSON.stringify(records),/Need a design|example.org|priority/);
  assert.equal(records[0].metadata.inputTokens,12);
  assert.deepEqual(records.map(r=>r.status),['ANSWERED','FAILED']);
});
