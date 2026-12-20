// Run only on a freshly migrated disposable loopback database.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';

const url=new URL(process.env.TEST_DATABASE_URL||'about:blank');
assert(url.protocol==='postgresql:'&&url.hostname==='127.0.0.1'&&url.pathname==='/portfolio_rehearsal'&&!url.search&&!url.hash,
  'Use TEST_DATABASE_URL for a fresh loopback portfolio_rehearsal database');
process.env.DATABASE_URL=url.href;
process.env.NODE_ENV='test';
process.env.JWT_SECRET=randomBytes(40).toString('hex');

const {db}=await import('../dist/src/lib/db.js');
const {hashPassword}=await import('../dist/src/lib/auth.js');
const {default:app}=await import('../dist/src/app.js');
let server;

try{
  for(const model of [db.user,db.creativeTool,db.contentRevision,db.activityLog])
    assert.equal(await model.count(),0,'Requires an empty QA database');

  const password=randomBytes(24).toString('hex');
  const admin=await db.user.create({data:{email:'tools-admin@example.test',passwordHash:await hashPassword(password),role:'ADMIN'}});
  const viewer=await db.user.create({data:{email:'tools-viewer@example.test',passwordHash:await hashPassword(password),role:'VIEWER'}});
  server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;

  async function call(path,{method='GET',cookie,body,status=200}={}){
    const response=await fetch(base+'/api/'+path,{method,headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),redirect:'manual'});
    const text=await response.text();
    let data=null;
    try{data=text?JSON.parse(text):null}catch{data=text}
    assert.equal(response.status,status,method+' '+path+' returned '+response.status+' instead of '+status+'\n'+text);
    return {response,data};
  }
  async function login(email){
    const {response,data}=await call('auth/login',{method:'POST',body:{email,password}});
    const cookie=(response.headers.get('set-cookie')||'').split(';')[0];
    assert(cookie.startsWith('mh_admin_session='),'Authenticated session cookie missing');
    return {cookie,user:data.user};
  }
  const adminSession=await login(admin.email);
  assert.equal(adminSession.user.role,'ADMIN');
  const adminCookie=adminSession.cookie;
  const api='admin/creative-tools';
  const version=tool=>({expectedUpdatedAt:tool.updatedAt});

  async function create(title,slug,kind='MINI'){
    return (await call(api,{method:'POST',cookie:adminCookie,body:{title,slug,kind,category:'QA WORKFLOW'},status:201})).data.tool;
  }
  async function patch(tool,fields){
    return (await call(api+'/'+tool.id,{method:'PATCH',cookie:adminCookie,body:{...version(tool),...fields}})).data.tool;
  }
  async function publish(tool,status=200){
    return (await call(api+'/'+tool.id+'/publish',{method:'POST',cookie:adminCookie,body:version(tool),status})).data;
  }

  const alphaDraft=await create('Alpha workflow','qa-alpha');
  const betaDraft=await create('Beta workflow','qa-beta','FLAGSHIP');
  assert.equal(alphaDraft.status,'DRAFT');
  assert.equal(alphaDraft.visibility,'PRIVATE');
  assert.equal((await call('public/creative-lab/qa-alpha',{status:404})).response.status,404);

  const alpha=await patch(alphaDraft,{
    title:'Alpha workflow edited',shortDescription:'A verified database rehearsal record.',overview:'Created only inside the disposable integration database.',
    visibility:'PUBLIC',visible:true,featured:false,sortOrder:20,noIndex:false,includeSitemap:true,demoMode:'CONCEPT',demoNotice:'QA concept record.',
    demoUrl:'/creative-lab/qa-alpha/demo',primaryLabel:'VIEW CONCEPT DEMO',primaryBehavior:'DEMO'
  });
  const beta=await patch(betaDraft,{
    shortDescription:'A second disposable ordering record.',overview:'Used to verify public ordering.',visibility:'PUBLIC',visible:true,featured:false,
    sortOrder:1,noIndex:false,includeSitemap:true,demoMode:'CONCEPT',demoNotice:'QA concept record.',demoUrl:'/creative-lab/qa-beta/demo',
    primaryLabel:'VIEW CONCEPT DEMO',primaryBehavior:'DEMO'
  });
  await call(api+'/'+alpha.id,{cookie:adminCookie});
  const adminOrder=(await call(api+'?sort=ORDER&pageSize=50',{cookie:adminCookie})).data.tools;
  assert.deepEqual(adminOrder.map(tool=>tool.slug),['qa-beta','qa-alpha']);
  await call(api+'/'+alpha.id,{method:'PATCH',cookie:adminCookie,body:{...version(alphaDraft),title:'Stale overwrite'},status:409});

  const alphaPublished=(await publish(alpha)).tool;
  const betaPublished=(await publish(beta)).tool;
  assert.equal(alphaPublished.status,'PUBLISHED');
  const publicList=(await call('public/creative-lab')).data.tools;
  assert.deepEqual(publicList.map(tool=>tool.publishedSlug),['qa-beta','qa-alpha']);
  assert.equal((await call('public/creative-lab/qa-alpha')).data.tool.title,'Alpha workflow edited');

  const revised=await patch(alphaPublished,{title:'Alpha workflow second draft',sortOrder:0});
  assert.equal((await call('public/creative-lab/qa-alpha')).data.tool.title,'Alpha workflow edited');
  const republished=(await publish(revised)).tool;
  assert.equal((await call('public/creative-lab/qa-alpha')).data.tool.title,'Alpha workflow second draft');
  const revisions=(await call(api+'/'+alpha.id+'/revisions',{cookie:adminCookie})).data.revisions;
  assert(revisions.length>=2,'Expected publish revisions');
  const originalRevision=revisions.at(-1);
  const revision=(await call(api+'/'+alpha.id+'/revisions/'+originalRevision.id,{cookie:adminCookie})).data.revision;
  assert.equal(revision.snapshot.resource,'CREATIVE_TOOL_DRAFT');
  const restored=(await call(api+'/'+alpha.id+'/revisions/'+originalRevision.id+'/restore',{method:'POST',cookie:adminCookie,body:version(republished)})).data.tool;
  assert.equal(restored.title,'Alpha workflow edited');
  assert.equal((await call('public/creative-lab/qa-alpha')).data.tool.title,'Alpha workflow second draft');

  const unpublished=(await call(api+'/'+alpha.id+'/unpublish',{method:'POST',cookie:adminCookie,body:version(restored)})).data.tool;
  assert.equal(unpublished.status,'DRAFT');
  await call('public/creative-lab/qa-alpha',{status:404});
  const remaining=(await call('public/creative-lab')).data.tools;
  assert.deepEqual(remaining.map(tool=>tool.publishedSlug),['qa-beta']);

  const viewerSession=await login(viewer.email);
  assert.equal(viewerSession.user.role,'VIEWER');
  const viewerCookie=viewerSession.cookie;
  const viewerList=(await call(api+'?sort=ORDER',{cookie:viewerCookie})).data;
  assert.equal(viewerList.permissions.readOnly,true);
  assert.equal((await call(api+'/'+betaPublished.id,{cookie:viewerCookie})).data.permissions.canEdit,false);
  await call(api,{method:'POST',cookie:viewerCookie,body:{title:'Denied tool',slug:'denied-tool',kind:'MINI',category:'QA'},status:403});
  await call(api+'/'+betaPublished.id,{method:'PATCH',cookie:viewerCookie,body:{...version(betaPublished),title:'Denied edit'},status:403});
  await call(api+'/'+betaPublished.id+'/publish',{method:'POST',cookie:viewerCookie,body:version(betaPublished),status:403});

  assert.equal(await db.creativeTool.count(),2);
  assert((await db.contentRevision.count({where:{resourceType:'CREATIVE_TOOL'}}))>=4);
  assert((await db.activityLog.count({where:{entity:'CREATIVE_TOOL'}}))>=8);
  console.log('PASS creative tools create, inspect, edit, order, publish, restore, unpublish and public isolation');
  console.log('PASS stale update rejection and Viewer read-only boundary');
}finally{
  if(server){await new Promise(resolve=>server.close(resolve));console.log('server stopped')}
  await db.$disconnect();
}
