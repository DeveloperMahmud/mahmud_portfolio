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
const localFetch=globalThis.fetch;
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

  process.env.GEMINI_API_KEY_PRIMARY='qa-main';
  process.env.GEMINI_API_KEY_SECONDARY='qa-backup';
  process.env.GEMINI_API_KEY='qa-legacy';
  const attempts=[];
  globalThis.fetch=async(url,options)=>{
    if(String(url).startsWith(base+'/'))return localFetch(url,options);
    assert.equal(new URL(url).hostname,'generativelanguage.googleapis.com');
    const key=options.headers['x-goog-api-key'];
    attempts.push(key);
    if(key==='qa-main')return Response.json({},{status:429,headers:{'retry-after':'600'}});
    const classify=JSON.parse(options.body).generationConfig?.responseMimeType==='application/json';
    return Response.json({usageMetadata:{promptTokenCount:30,candidatesTokenCount:10,thoughtsTokenCount:3},candidates:[{content:{parts:[{text:classify?'{"topic":"WEB","priority":"NORMAL"}':'Fixture response'}]}}]});
  };
  const ask=()=>request('public/assistant',{message:'Private inquiry fixture'});
  assert.equal((await ask()).answer,'Fixture response');
  await ask();
  assert.deepEqual(attempts,['qa-main','qa-backup','qa-backup']);
  const health=await request('admin/operations/health',undefined,200,'GET');
  const check=health.checks.find(c=>c.service.startsWith('Ask MH'));
  assert.match(check.message,/2 answered \(2 via fallback\)/);
  const stored=await db.systemCheck.findMany({where:{service:'Assistant request'}});
  assert.equal(stored.length,2);
  const classify={task:'CLASSIFY',sourceText:'Help with a design project',confirmedDisclosure:true};
  await request('admin/ai-content/suggest',{...classify,sourceText:'contact me at test@example.test'},400);
  const suggestion=await request('admin/ai-content/suggest',classify);
  assert.deepEqual(suggestion.classification,{topic:'WEB',priority:'NORMAL'});
  const report=await request('admin/maintenance/assistant-insights',undefined,200,'GET');
  assert.equal(report.meter.models.reduce((sum,m)=>sum+m.input,0),90);
  assert.equal(report.meter.models.reduce((sum,m)=>sum+m.output,0),39);
  assert.doesNotMatch(JSON.stringify([stored,check]),/qa-main|qa-backup|Private inquiry|Fixture response/);
  const beforeLimit=attempts.length;
  for(let i=0;i<18;i++)await request('public/assistant',{message:''},400);
  const limited=await localFetch(base+'/api/public/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'test limit'})});
  assert.equal(limited.status,429);
  assert.equal(attempts.length,beforeLimit);
  console.log('PASS simulated failover, cooldown, health totals, redaction and 20-request local limit');
}finally{
  globalThis.fetch=localFetch;
  server?.close();
  await db.$disconnect();
}
