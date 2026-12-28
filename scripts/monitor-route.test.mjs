import test from 'node:test';
import assert from 'node:assert/strict';
import {tsImport} from 'tsx/esm/api';

test('monitor respects roles, deduplicates visits and keeps live refresh lightweight',async()=>{
  let probes=0,full=0;
  const now=new Date(Date.now()-5000),prior=new Date(Date.now()-8*86400000);
  const base={visitorHash:'secret-visitor',sessionHash:'secret-session',normalizedPath:'/work.html',occurredAt:now};
  globalThis.portfolioPrisma={
    $queryRaw:async()=>{probes++},
    analyticsEvent:{findMany:async()=>[
      {...base,eventType:'page_view'},{...base,eventType:'ask_mh_reply'},
      {...base,eventType:'engagement',metadata:{transferBytes:1234}}
    ]},
    inquiry:{findMany:async()=>[{createdAt:now,tags:['source:/ask-mh']},{createdAt:prior,tags:[]}]},
    media:{aggregate:async()=>{full++;return {_count:{_all:1},_sum:{size:42}}}},
    systemCheck:{findMany:async query=>{
      assert.equal(query.where.service,'Assistant request');
      return [{checkedAt:prior,status:'LIMITED'},{checkedAt:now,status:'ANSWERED'}];
    }}
  };
  const {adminAnalytics}=await tsImport('../src/routes/analytics.ts',import.meta.url);
  const handler=adminAnalytics.stack.find(layer=>layer.route?.path==='/monitoring').route.stack.at(-1).handle;
  const res={locals:{currentUser:{role:'VIEWER'}},setHeader(k,v){this[k]=v},sendStatus(status){this.code=status},json(body){this.body=body}};
  await handler({query:{}},res);
  assert.equal(res.code,403);
  assert.equal(probes,0);
  res.locals.currentUser.role='ADMIN';
  await handler({query:{live:'1'}},res);
  assert.equal(full,0);
  assert.equal(res['Cache-Control'],'private, no-store');
  assert.equal(res.body.active.visitors,1);
  assert.equal(res.body.active.sessions,1);
  assert.equal(res.body.active.recentPaths[0].events,3);
  await handler({query:{}},res);
  assert.equal(full,1);
  assert.equal(res.body.weekly.current.transferBytes,1234);
  assert.equal(res.body.weekly.current.aiConversions,1);
  assert.equal(res.body.weekly.current.aiAnswered,1);
  assert.equal(res.body.weekly.previous.aiLimited,1);
  assert.equal(res.body.weekly.previous.aiConversions,0);
  assert.equal(res.body.weekly.current.aiSessions,1);
  assert.doesNotMatch(JSON.stringify(res.body),/secret-/);
  delete globalThis.portfolioPrisma;
});
