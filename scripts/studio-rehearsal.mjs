// Run only on a freshly migrated disposable loopback database. Leaves fixtures for inspection.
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
  for(const model of [db.user,db.brand,db.media,db.siteSettings,db.project,db.content,db.backupRecord]){
    assert.equal(await model.count(),0,'Requires an empty QA database');
  }
  const email='operator@example.test', password=randomBytes(24).toString('hex');
  const user=await db.user.create({data:{email,passwordHash:await hashPassword(password),role:'ADMIN'}});
  server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  let cookie='';
  async function request(path,body,status=200,method='POST'){
    const res=await fetch(base+'/api/'+path,{method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'manual'});
    assert.equal(res.status,status,path+' returned '+res.status);
    if(path==='auth/login')cookie=res.headers.get('set-cookie').split(';')[0];
    return res.json();
  }
  await request('auth/login',{email,password});
  await request('admin/maintenance/control-center',{pageStudio:{cmsEnabled:true,publicEnabled:true}},200,'PATCH');
  const api='admin/page-studio/',home=api+'homepage-studio';
  const get=path=>request(path,undefined,200,'GET');
  const version=record=>({expectedUpdatedAt:record.updatedAt});
  const term=await db.taxonomyTerm.create({data:{name:'Rehearsal',slug:'rehearsal'}});
  const block={id:'title',type:'HEADING',widgetVersion:1,enabled:true,data:{text:'Studio workflow',level:1},children:[],style:{},responsive:{},motion:{}};
  const {page}=await request(api+'pages',{title:'Studio workflow',slug:'workflow',path:'/pages/workflow',blocks:[block],termIds:[term.id]},201);
  const path=api+'pages/'+page.id;
  const live='public/page-studio/pages/workflow';
  await request(live,undefined,404,'GET');
  const first=(await request(path+'/publish',version(page))).page;
  const edited=(await request(path,{...version(first),title:'Edited draft',noIndex:true,termIds:[]},200,'PATCH')).page;
  assert.equal((await get(live)).page.title,page.title);
  const revisions=(await get(path+'/revisions')).revisions;
  const restore=path+'/revisions/'+revisions[0].id+'/restore';
  for(const endpoint of [restore,path+'/publish',path+'/unpublish'])await request(endpoint,version(first),409);
  assert.equal((await get(path+'/revisions')).revisions.length,revisions.length);
  const second=(await request(path+'/publish',version(edited))).page;
  const restored=(await request(restore,version(second))).page;
  assert.equal(restored.noIndex,false);
  assert.equal(restored.taxonomy[0].termId,term.id);
  assert.equal(restored.title,page.title);
  assert.equal((await get(live)).page.title,edited.title);
  await request(path+'/unpublish',version(restored));
  await request(live,undefined,404,'GET');
  console.log('PASS page draft, publish, stale actions, revision, taxonomy, live isolation and unpublish');
  const initial=(await get(home)).state;
  const layout=structuredClone(initial.draft);
  layout.blocks=layout.blocks.filter(row=>row.type!=='PROOF_STRIP'&&row.data.sectionKey!=='creative_lab');
  const saved=(await request(home,{...version(initial),layout},200,'PATCH')).state;
  assert.deepEqual((await get(home)).state.draft,saved.draft);
  const published=(await request(home+'/publish',version(saved))).state;
  const publicHome='public/page-studio/homepage-layout';
  assert.deepEqual((await get(publicHome)).layout,saved.draft);
  const newer=(await request(home,{...version(published),layout:initial.draft},200,'PATCH')).state;
  const homeRevision=async()=>home+'/revisions/'+(await get(home+'/revisions')).revisions[0].id+'/restore';
  const restoreHome=await homeRevision();
  for(const endpoint of [home+'/disable',home+'/publish',restoreHome])await request(endpoint,version(published),409);
  const recovered=(await request(restoreHome,version(newer))).state;
  assert.deepEqual(recovered.draft,saved.draft);
  assert.deepEqual((await get(publicHome)).layout,saved.draft);
  const undo=(await request(await homeRevision(),version(recovered))).state;
  assert.deepEqual(undo.draft,initial.draft);
  await request(home+'/disable',version(undo));
  assert.equal((await get(publicHome)).live,false);
  console.log('PASS homepage exact draft, stale actions, publish, restore, reverse restore and disable');
  await db.user.update({where:{id:user.id},data:{role:'VIEWER'}});
  await request('auth/login',{email,password});
  await request(home+'/publish',version(undo),403);
  await request(path+'/publish',version(restored),403);
  console.log('PASS viewer cannot publish');
}finally{
  if(server)server.close();
  await db.$disconnect();
}
