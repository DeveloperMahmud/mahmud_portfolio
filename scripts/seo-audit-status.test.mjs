import {test} from 'node:test';
import assert from 'node:assert/strict';
import {signingKeyReady,searchConsoleReady} from '../dist/src/lib/env.js';
import {db} from '../dist/src/lib/db.js';
import router from '../dist/src/routes/seo.js';

test('release reports validated signing key and complete Google configuration only',()=>{
  for(const value of [undefined,'','  ','short','replace-with-a-long-random-secret'])
    assert.equal(signingKeyReady({JWT_SECRET:value}),false);
  assert.equal(signingKeyReady({JWT_SECRET:'x'.repeat(32)}),true);
  const config=Object.fromEntries(['CLIENT_ID','CLIENT_SECRET','REFRESH_TOKEN','PROPERTY'].map(key=>['GOOGLE_SEARCH_CONSOLE_'+key,'fixture']));
  assert.equal(searchConsoleReady(config),true);
  for(const key of Object.keys(config))assert.equal(searchConsoleReady({...config,[key]:' '}),false);
});

test('audit with no issues survives fresh reads and preserves legacy results',async t=>{
  let run=null, issues=[], body;
  const fixture=(obj,method,fn)=>{const old=obj[method];obj[method]=fn;t.after(()=>{obj[method]=old})};
  for(const table of [db.siteSettings,db.seoSettings,db.entityProfile])fixture(table,'findFirst',async()=>null);
  for(const table of [db.project,db.content])fixture(table,'findMany',async()=>[]);
  fixture(db,'$transaction',async ops=>Promise.all(ops));
  fixture(db.systemCheck,'upsert',async ({create,update})=>{run=run?{...run,...update}:create});
  fixture(db.systemCheck,'findUnique',async ({where})=>where.id===run?.id?run:null);
  fixture(db.seoAuditIssue,'findMany',async()=>issues);
  fixture(db.seoAuditIssue,'deleteMany',async()=>{issues=[]});
  const call=async method=>{
    const handler=router.stack.find(x=>x.route?.path==='/audit'&&x.route.methods[method]).route.stack[0].handle;
    await handler({}, {set(){},json(value){body=value}});
    return body;
  };
  assert.equal((await call('get')).lastChecked,null);
  const old=new Date(0);
  issues=[{checkedAt:old}];
  assert.equal((await call('get')).lastChecked,old);
  const result=await call('post');
  assert.ok(result.checkedAt instanceof Date);
  assert.deepEqual(await call('get'),{issues:[],lastChecked:result.checkedAt});
});
