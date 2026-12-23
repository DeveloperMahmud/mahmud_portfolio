import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {once} from 'node:events';

// This test creates records in the isolated rehearsal database only.
assert.equal(process.env.DATABASE_URL,'postgresql://postgres@127.0.0.1:55898/portfolio_rehearsal');
process.env.NODE_ENV='test';
process.env.JWT_SECRET=randomBytes(48).toString('hex');
const {db}=await import('../dist/src/lib/db.js');
const {default:app}=await import('../dist/src/app.js');
const {hashPassword}=await import('../dist/src/lib/auth.js');
const run=randomUUID(),email=run+'@example.test',password=randomBytes(24).toString('hex');
const block=(type,data)=>({id:randomUUID(),type,widgetVersion:1,enabled:true,data,style:{},responsive:{},motion:{},children:[]});
const hero=block('HERO',{eyebrow:'',heading:'Portfolio',text:'',ctaLabel:'',ctaUrl:'',image:'',imageAlt:''});
const second=block('INTERACTIVE_HERO',{...hero.data,heading:'Second introduction'});
const text=block('TEXT',{text:''}),image=block('IMAGE',{url:'',alt:''});
let server;
try{
  await db.user.create({data:{email,passwordHash:await hashPassword(password),role:'ADMIN'}});
  server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;process.env.APP_ORIGIN=base;
  let cookie='';
  async function request(path,method='GET',body){
    const response=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',Origin:base,...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return {response,data:await response.json()};
  }
  const login=await request('/auth/login','POST',{email,password});assert.equal(login.response.status,200);
  cookie=login.response.headers.getSetCookie()[0].split(';')[0];
  const created=await request('/admin/page-studio/pages','POST',{title:'Local review fixture',slug:'review-'+run,visibility:'PRIVATE',seoTitle:'Portfolio',seoDescription:'Local test',blocks:[hero,second,text,image]});
  assert.equal(created.response.status,201,JSON.stringify(created.data));let page=created.data.page;
  const path='/admin/page-studio/pages/'+page.id;
  const review=await request(path+'/preflight','POST',{expectedUpdatedAt:page.updatedAt});assert.equal(review.response.status,200);
  assert(review.data.issues.some(issue=>issue.code==='MULTIPLE_H1'&&issue.blockId===second.id));
  assert(review.data.issues.some(issue=>issue.code==='MISSING_TEXT'&&issue.blockId===text.id));
  assert(review.data.issues.some(issue=>issue.code==='MISSING_IMAGE'&&issue.blockId===image.id));
  assert.equal((await request(path+'/publish','POST',{expectedUpdatedAt:page.updatedAt})).response.status,422);
  const fixed=[hero,block('HEADING',{text:'Details',level:2}),{...text,data:{text:'A useful paragraph.'}}];
  const saved=await request(path,'PATCH',{expectedUpdatedAt:page.updatedAt,blocks:fixed});assert.equal(saved.response.status,200,JSON.stringify(saved.data));page=saved.data.page;
  const checked=await request(path+'/preflight','POST',{expectedUpdatedAt:page.updatedAt});assert.equal(checked.response.status,200);
  assert.equal(checked.data.issues.filter(issue=>issue.severity==='ERROR'||issue.code==='MULTIPLE_H1').length,0);
  const published=await request(path+'/publish','POST',{expectedUpdatedAt:page.updatedAt});assert.equal(published.response.status,200,JSON.stringify(published.data));
  console.log('Local Page Studio review, blocked publish, correction and publish passed.');
}finally{server?.close();server?.closeAllConnections();await db.$disconnect()}
