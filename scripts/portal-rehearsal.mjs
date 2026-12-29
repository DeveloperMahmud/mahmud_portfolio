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

  const admin=cookie,api='admin/review-workspaces',pub='public/reviews';
  const lead=await db.inquiry.create({data:{name:'Test',email:'client@example.test',message:'Test'}});
  const business='admin/operations/business/'+lead.id;
  const quote={kind:'QUOTE',status:'DRAFT',number:'TEST-1',details:{
    client:'Test',issuer:'Example',title:'Test brief',currency:'BDT',issued:'2026-12-28',due:null,
    lines:[{label:'Design',qty:3,cents:1999}],scope:'',terms:''
  }};
  await request(business,{...quote,status:'PAID'},400);
  const saved=await request(business,quote);
  assert.equal(saved.totalCents,5997);
  await request(business,quote,409);
  const revision={...quote,status:'ACCEPTED',expectedUpdatedAt:saved.document.updatedAt};
  await request(business+'/'+saved.document.id,revision);
  await request(business+'/'+saved.document.id,{...revision,expectedUpdatedAt:'2000-01-01T00:00:00.000Z'},409);
  const invoice=await request(business,{...quote,kind:'INVOICE',status:'PAID',number:'TEST-2'});
  assert.equal(invoice.document.status,'PAID');
  assert.equal((await request(business,undefined,200,'GET')).documents.length,2);
  await request('admin/operations/inquiries/'+lead.id+'/anonymize',{confirmation:'ANONYMIZE INQUIRY'},409);
  await request('admin/operations/inquiries/'+lead.id+'/anonymize',{confirmation:'ANONYMIZE INQUIRY',includeDocuments:true});
  assert.equal(await db.businessDocument.count({where:{inquiryId:lead.id}}),0);
  await request(business,quote,409);
  const {workspace}=await request(api,{title:'Review rehearsal'},201);
  const path=api+'/'+workspace.id;
  const config={phase:'CLIENT_REVIEW',progress:70,expectedUpdatedAt:workspace.updatedAt};
  await request(path+'/portal',config,200,'PATCH');
  await request(path+'/portal',config,409,'PATCH');
  const media=await db.media.create({data:{key:'review.svg',url:'/assets/demo-brand.svg',filename:'review.svg',originalName:'review.svg',mimeType:'image/svg+xml',size:100}});
  const addVersion=label=>request(path+'/versions',{label,mediaId:media.id},201);
  const versions=(await Promise.all([addVersion('Direction one'),addVersion('Direction two')])).map(r=>r.version).sort((a,b)=>a.version-b.version);
  assert.deepEqual(versions.map(v=>v.version),[1,2]);
  const issue=canDecide=>request(path+'/tokens',{canDecide,canComment:true,expiresInDays:1},201);
  const author=await issue(false),reviewer=await issue(true),expired=await issue(true);
  const exchange=async(link,status=200)=>{
    const res=await fetch(base+'/api/'+pub+'/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:link.rawToken})});
    assert.equal(res.status,status);
    if(status!==200)return;
    const header=res.headers.get('set-cookie');
    assert.match(header,/HttpOnly/i);
    cookie=header.split(';')[0];
    assert.doesNotMatch(await res.text(),/tokenHash|createdById|mediaId|tokenId/);
  };
  const read=(status=200)=>request(pub+'/workspace',undefined,status,'GET');
  const decision={versionId:versions[0].id,actorName:'QA reviewer',decision:'APPROVED'};
  await exchange(author);
  await request(pub+'/comments',{versionId:versions[1].id,authorName:'QA',body:'Second version feedback'},201);
  await request(pub+'/decisions',decision,403);
  await exchange(reviewer);
  const session=cookie;
  await request(pub+'/decisions',decision,201);
  const restored=(await read()).workspace;
  assert.equal(restored.decisions[0].versionId,versions[0].id);
  assert.equal(restored.comments[0].versionId,versions[1].id);
  assert.equal(restored.portalConfig.progress,70);
  await exchange(expired);
  await db.reviewAccessToken.update({where:{id:expired.token.id},data:{expiresAt:new Date(Date.now()-1000)}});
  await read(401);
  await exchange(expired,404);
  cookie=admin;
  const other=(await request(api,{title:'Separate review'},201)).workspace;
  const otherVersion=(await request(api+'/'+other.id+'/versions',{label:'Separate',mediaId:media.id},201)).version;
  cookie=session;
  await request(pub+'/decisions',{...decision,versionId:otherVersion.id},404);
  cookie=admin;
  await request(path+'/tokens/'+reviewer.token.id+'/revoke',{});
  cookie=session;
  await read(401);
  await request(pub+'/decisions',decision,401);
  await exchange(reviewer,404);
  await exchange(author);
  const openSession=cookie;
  cookie=admin;
  await request(path+'/close',{});
  await request(path+'/versions',{label:'Closed',mediaId:media.id},409);
  await request(path+'/tokens',{},409);
  await request(path+'/portal',config,409,'PATCH');
  const result=await request(path,undefined,200,'GET');
  assert.equal(result.workspace.decisions.length,1);
  assert.equal(result.workspace.comments.length,1);
  assert(result.workspace.tokens.every(t=>t.revokedAt));
  const history=await request(path+'/history',undefined,200,'GET');
  assert.equal(history.workspace.versions.length,2);
  assert.equal(history.workspace.comments[0].versionId,versions[1].id);
  assert.equal(history.workspace.decisions[0].versionId,versions[0].id);
  assert.doesNotMatch(JSON.stringify(history),/tokenId|tokenHash|publicUrl|shareUrl|createdById|mediaId/);
  cookie=openSession;
  await read(401);
  await exchange(author,404);
  await request(path+'/history',undefined,401,'GET');
  console.log('PASS concurrent versions, progress conflict, comment-only access, approval isolation, expiry, revocation, close and durable history');
}finally{
  server?.close();
  await db.$disconnect();
}
