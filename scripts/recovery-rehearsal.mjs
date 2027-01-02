// Run only on a freshly migrated disposable loopback database. Leaves fixtures for inspection.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp,writeFile,mkdir,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {recover} from './media-recovery.mjs';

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
    if(path==='auth/login'&&res.ok)cookie=res.headers.get('set-cookie').split(';')[0];
    return res.json();
  }
  await request('auth/login',{email,password:randomBytes(24).toString('hex')},401);
  await request('auth/login',{email,password});
  await db.activityLog.create({data:{entity:'ACCOUNT_ACCESS',entityId:'other-account',action:'LOGIN_FAILED'}});
  const {activity}=await request('auth/security',undefined,200,'GET');
  assert.deepEqual(activity.counts,{LOGIN_FAILED:1,LOGIN_NEW_DEVICE:1});
  assert.equal(activity.recent.length,2);
  assert.ok(activity.recent.every(event=>Object.keys(event).sort().join(',')==='action,createdAt'));
  await request('admin/maintenance/control-center',{flags:{backupExport:true}},200,'PATCH');
  const backupCall=(name,body,status)=>request('admin/operations/backups/'+name,body,status);
  const staging=await mkdtemp(join(tmpdir(),'portfolio-rehearsal-'));
  const original=join(staging,'original'),vault=join(staging,'vault'),out=join(staging,'restored'),file=join(staging,'cms.json');
  await mkdir(original);
  const image=await readFile(new URL('../portfolio/assets/media-placeholder.svg',import.meta.url));
  await writeFile(join(original,'sample.svg'),image);
  const media=await db.media.create({data:{key:'sample.svg',url:'/uploads/sample.svg',filename:'sample.svg',originalName:'sample.svg',mimeType:'image/svg+xml',size:image.length}});
  await db.brand.createMany({data:[{name:'QA One'},{name:'QA Two'}]});
  const backup=await backupCall('export',{includePrivateData:false});
  assert.equal((await backupCall('validate',backup)).valid,true);
  await writeFile(file,JSON.stringify(backup));
  await recover('pack',file,original,vault);
  await recover('verify',file,vault);
  await recover('restore',file,vault,out);
  assert.deepEqual(await readFile(join(out,'sample.svg')),image);
  const [first,second]=backup.data.brands;
  const payload={backup,mode:'UPDATE_MATCHING',confirmation:'RESTORE VALIDATED BACKUP'};
  await backupCall('restore',payload,400);
  const restore=(status=200)=>backupCall('restore',{...payload,currentPassword:password},status);
  await db.brand.delete({where:{id:first.id}});
  await db.brand.delete({where:{id:second.id}});
  const conflict=await db.brand.create({data:{name:second.name}});
  const failed=await restore(409);
  assert.equal(failed.rolledBack,true);
  assert.equal(await db.brand.count({where:{id:first.id}}),0,'Earlier insert must roll back');
  assert.ok((await db.backupRecord.findUnique({where:{id:failed.preRestoreBackupId}}))?.payload);
  await db.brand.delete({where:{id:conflict.id}});
  await db.media.delete({where:{id:media.id}});
  const restored=await restore();
  assert.equal(restored.created.brands,2);
  assert.equal(restored.created.media,1);
  assert.equal((await db.media.findUnique({where:{id:media.id}})).key,'sample.svg');
  await db.brand.update({where:{id:first.id},data:{description:'Edited'}});
  assert.equal((await restore()).updated.brands,2);
  assert.equal((await db.brand.findUnique({where:{id:first.id}})).description,first.description);
  const target=await db.media.create({data:{key:'other.svg',url:'/uploads/other.svg',filename:'other.svg',originalName:'other.svg',mimeType:'image/svg+xml',size:image.length}});
  const page=await db.customPage.create({data:{title:'Media QA',slug:'media-qa',path:'/pages/media-qa',
    blocks:[{id:'qa-image',type:'IMAGE',widgetVersion:1,enabled:true,style:{},responsive:{},motion:{},children:[],
      data:{src:media.url,similar:media.url+'.webp'}}],publishedSnapshot:{cover:media.url+'?w=300'}}});
  const path='admin/operations/media/'+media.id;
  const impact=()=>request(path+'/impact',undefined,200,'GET');
  const replace=(preview,status)=>request(path+'/replace',{impactToken:preview.impactToken,replacementMediaId:target.id,confirmation:'REPLACE ASSET EVERYWHERE'},status);
  const initial=await impact();
  assert.equal(initial.usageCount,1);
  await request('admin/media/'+media.id,undefined,409,'DELETE');
  await db.brand.update({where:{id:first.id},data:{logoAsset:media.url}});
  await replace(initial,409);
  assert.equal((await replace(await impact(),200)).replacedReferences.length,2);
  const result=await db.customPage.findUnique({where:{id:page.id}});
  assert.equal(result.blocks[0].data.src,target.url);
  assert.equal(result.blocks[0].data.similar,media.url+'.webp');
  assert.equal(result.publishedSnapshot.cover,target.url+'?w=300');
  assert.equal((await db.media.findUnique({where:{id:media.id}})).deletedAt,null);
  assert.equal((await request('admin/media?usage=used',undefined,200,'GET')).media[0].id,target.id);
  assert.equal((await request('admin/operations/media/maintenance',undefined,200,'GET')).summary.unused,1);
  console.log('PASS media replacement, stale review rejection, Studio snapshots, usage and deletion guard');
  assert.equal((await request('admin/media/bulk-folder',{ids:[media.id,target.id],folder:'Campaign'})).updated,2);
  assert.equal((await request('admin/media/folders',undefined,200,'GET')).folders[0].count,2);
  assert.equal((await request('admin/media?folder=Other',undefined,200,'GET')).total,0);
  assert.equal((await request('admin/media?folder=Campaign',undefined,200,'GET')).total,2);
  console.log('PASS folder assignment and exact folder filter');
  // Exercise the production-only cron handler on this disposable loopback server.
  process.env.VERCEL_ENV='production';
  process.env.CRON_SECRET=randomBytes(32).toString('hex');
  delete process.env.OPS_ALERT_EMAIL;
  process.env.ERROR_MONITORING_ENABLED='false';
  const cron=()=>fetch(base+'/api/cron/daily-care',{headers:{authorization:'Bearer '+process.env.CRON_SECRET}});
  assert.equal((await fetch(base+'/api/cron/daily-care')).status,401);
  await request('admin/maintenance/control-center',{flags:{backupExport:false}},200,'PATCH');
  const health=await request('admin/operations/health',undefined,200,'GET');
  assert.equal(health.checks.find(x=>x.service==='Daily recovery').status,'NOT CONFIGURED');
  assert.equal((await (await cron()).json()).disabled,true);
  await request('admin/maintenance/control-center',{flags:{backupExport:true}},200,'PATCH');
  const created=await (await cron()).json();
  assert.equal(created.stored,true);
  assert.equal(created.reused,false);
  assert.equal((await (await cron()).json()).reused,true);
  const daily=await db.backupRecord.findMany({where:{id:{startsWith:'daily-'}}});
  assert.equal(daily.length,1);
  const row=daily[0],where={id:row.id};
  assert.equal(row.includesPrivateData,false);
  assert.equal((await backupCall('validate',row.payload)).valid,true);
  const {Prisma}=await import('@prisma/client');
  for(const change of [{expiresAt:new Date(0)},{payload:{...row.payload,data:{}}},{status:'FAILED'},{payload:Prisma.DbNull}]){
    await db.backupRecord.update({where,data:change});
    assert.equal((await cron()).status,503);
    await db.backupRecord.update({where,data:{expiresAt:row.expiresAt,payload:row.payload,status:row.status}});
  }
  assert.equal((await (await cron()).json()).reused,true);
  console.log('PASS cron authorization, export switch, daily reuse, expired, altered and failed backup handling');
  await db.user.update({where:{id:user.id},data:{role:'VIEWER'}});
  await request('auth/me',undefined,401,'GET');
  console.log('PASS restore, rollback, retained safety copy, original media bytes and session invalidation');
}finally{
  if(server)await new Promise(done=>server.close(done));
  await db.$disconnect();
}
