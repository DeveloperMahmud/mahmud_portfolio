// Run only on a freshly migrated disposable loopback database. Leaves fixtures for inspection.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import ExcelJS from 'exceljs';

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

  const dashboard=()=>request('admin/maintenance/dashboard',undefined,200,'GET');
  assert.equal((await dashboard()).admin.capacity.publicApi.count,0);
  await request('public/creative-lab',undefined,200,'GET');
  const snapshot=(await dashboard()).admin.capacity.publicApi;
  assert.equal(snapshot.count,1);
  assert.equal(snapshot.serverErrors,0);
  assert.ok(Number.isFinite(snapshot.p95Ms));
  const now=new Date(), old=new Date(Date.now()-45*86400000);
  await db.content.createMany({data:[
    {type:'Blog',publishedAt:old},{type:'Article'},{type:'Case Study',publishedAt:now},
    {type:'Note',publishedAt:now,scheduledAt:new Date(Date.now()+86400000)},
    {type:'BLOG',status:'DRAFT'},{type:'NOTE',deletedAt:now}
  ].map((item,i)=>({title:'Entry '+i,slug:'entry-'+i,body:'Example',status:'PUBLISHED',...item}))});
  const visible=await request('public/content',undefined,200,'GET');
  assert.equal(visible.content.length,3);
  assert.deepEqual((await dashboard()).admin.metrics.journal,{total:5,publishedCurrent:visible.content.length,published30d:1});
  // Exercise the actual XLSX preview endpoints without importing any records.
  const workbook=new ExcelJS.Workbook();
  workbook.addWorksheet('Demo').addRows([['Title','Body','Category'],['Design sample','Demo text','Design']]);
  const sheet=await workbook.xlsx.writeBuffer();
  for(const kind of ['projects','content']){
    const preview=await fetch(base+'/api/admin/import/'+kind+'/preview',{
      method:'POST',headers:{cookie,'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'},body:sheet
    });
    assert.equal(preview.status,200,kind+' preview');
    const result=await preview.json();
    assert.equal(result.count,1);
    assert.equal(result.rows[0].title,'Design sample');
  }
  assert.equal(await db.project.count(),0);
  assert.equal(await db.content.count(),6);
  console.log('PASS XLSX project and journal previews without writes');
  await db.media.createMany({data:['local','vercel-blob','s3'].map((provider,i)=>({
    provider,key:'asset-'+i,url:'/example/'+i,originalName:'sample.jpg',filename:'sample.jpg',
    mimeType:'image/jpeg',deletedAt:i===2?new Date():null
  }))});
  const status=await request('admin/maintenance/status',undefined,200,'GET');
  assert.equal(status.counts.media,2);
  assert.equal(status.counts.media,(await request('admin/media',undefined,200,'GET')).total);
  console.log('PASS maintenance counts active local and remote library assets');
  const moderator='moderator@example.test';
  await db.user.create({data:{email:moderator,passwordHash:await hashPassword(password),role:'MODERATOR'}});
  await request('auth/login',{email:moderator,password});
  assert.ok(!(await dashboard()).admin);
  console.log('PASS empty snapshot, public API timing, admin exclusion and moderator isolation');
}finally{
  server?.close();
  await db.$disconnect();
}
