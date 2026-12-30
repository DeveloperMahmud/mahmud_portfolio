import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import {canSendLoginEmail,loginCodeHash,recoveryHash} from '../dist/src/lib/admin-access-security.js';
import bcrypt from 'bcryptjs';

// Install an isolated fixture before any module imports the database singleton.
const unused=()=>{throw new Error('Unexpected database call')};
globalThis.portfolioPrisma={
  user:{findUnique:unused},$executeRaw:unused,$queryRaw:unused,activityLog:{create:unused},
  passwordResetToken:{create:unused,deleteMany:unused,updateMany:unused},
  adminSession:{create:unused,findFirst:unused,updateMany:unused}
};
const {db,applicationDatabaseUrl,retryConnectionRead}=await import('../dist/src/lib/db.js');
test('settings reads retry unreachable database once and propagate other errors',async()=>{
  let attempts=0;
  assert.equal(await retryConnectionRead(async()=>{
    if(++attempts===1)throw {errorCode:'P1001'};
    return 'ready';
  }),'ready');
  assert.equal(attempts,2);
  for(const code of ['P1001','P2002']){
    attempts=0;
    await assert.rejects(retryConnectionRead(async()=>{attempts++;throw {code}}),{code});
    assert.equal(attempts,code==='P1001'?2:1);
  }
});
const {readSession,sessionMatchesAccount,setSession,requireAuth,requireRestorePassword,IDLE_MS}=await import('../dist/src/lib/auth.js');
const {default:auth}=await import('../dist/src/routes/auth.js');
const {sanitizeIncidentMessage,redact,safeIncident}=await import('../dist/src/lib/monitoring.js');
test('old and new database incidents hide connection details',()=>{
  const row={id:'example',message:"Invalid `prisma.siteSettings.findFirst()` invocation: Can't reach database server at db.example.invalid:5432",context:{reason:'postgresql://user:fixture@db.example.invalid:5432/store'}};
  const clean=safeIncident(row);
  assert.equal(clean.id,row.id);
  assert.match(clean.message,/Database unavailable/);
  assert.doesNotMatch(JSON.stringify(clean),/fixture|example\.invalid|siteSettings/);
  assert.match(row.message,/siteSettings/);
});

test('runtime limits pool bursts without overriding operator limits or TLS settings',()=>{
  const url='postgresql://localhost/demo?sslmode=require&application_name=QA%20one';
  assert.equal(applicationDatabaseUrl(url),url+'&connection_limit=5');
  assert.equal(applicationDatabaseUrl(url+'&connection_limit=2'),url+'&connection_limit=2');
  assert.equal(applicationDatabaseUrl('postgres://localhost/demo'),'postgres://localhost/demo?connection_limit=5');
  assert.equal(applicationDatabaseUrl('prisma://proxy/demo'),'prisma://proxy/demo');
  assert.equal(applicationDatabaseUrl(undefined),undefined);
});

test('new CMS sessions use a strict high-priority cookie and carry an account version',async t=>{
  const original=db.adminSession.create;
  db.adminSession.create=async()=>({id:'session-fixture'});
  t.after(()=>{db.adminSession.create=original});
  process.env.JWT_SECRET='phase-two-test-secret-with-sufficient-entropy';
  const calls=[];const updatedAt=new Date('2026-12-18T12:30:00.123Z');
  await setSession({get:()=>null,ip:"127.0.0.1"},{cookie:(...args)=>calls.push(args)},'owner','ADMIN',updatedAt);
  const [name,token,options]=calls[0];
  assert.equal(name,'mh_admin_session');
  assert.equal(options.maxAge,8*3600000);
  assert.equal(options.httpOnly,true);assert.equal(options.sameSite,'strict');assert.equal(options.priority,'high');
  const payload=jwt.verify(token,process.env.JWT_SECRET,{algorithms:['HS256']});
  assert.equal(payload.exp-payload.iat,8*3600);
  assert.equal(payload.sid,'session-fixture');assert.equal(payload.ver,updatedAt.getTime());assert.equal(payload.role,'ADMIN');
  assert.equal(readSession({cookies:{mh_admin_session:token}}).sub,'owner');
});

test('new browser verification, idle time and restore checks work without a database or mail provider',async t=>{
  const user={id:'owner',email:'owner@example.test',role:'ADMIN',active:true,updatedAt:new Date(1),passwordHash:await bcrypt.hash('correct password',4),recoveryCodeHashes:[]};
  const messages=[],sessions=[],claims=[],cookies={};
  const env={RESEND_API_KEY:'mock',RESEND_FROM_EMAIL:'onboarding@resend.dev',RESEND_OWNER_EMAIL:user.email,JWT_SECRET:'mock-signing-key'};
  for(const [key,value] of Object.entries(env)){
    const old=process.env[key];
    t.after(()=>{if(old===undefined)delete process.env[key];else process.env[key]=old});
    process.env[key]=value;
  }
  assert.equal(canSendLoginEmail('someone@example.test'),false);
  let delivered=true;
  t.mock.method(globalThis,'fetch',async(_,options)=>{messages.push(JSON.parse(options.body));return {ok:delivered}});
  t.mock.method(db.user,'findUnique',async()=>user);
  t.mock.method(db,'$executeRaw',async()=>1);
  t.mock.method(db,'$queryRaw',async()=>[]);
  t.mock.method(db.activityLog,'create',async()=>({}));
  t.mock.method(db.passwordResetToken,'create',async({data})=>claims.push(data));
  t.mock.method(db.passwordResetToken,'deleteMany',async()=>({count:1}));
  t.mock.method(db.passwordResetToken,'updateMany',async({where,data})=>{
    const row=claims.find(x=>x.tokenHash===where.tokenHash&&!x.usedAt&&x.expiresAt>where.expiresAt.gt);
    if(row)Object.assign(row,data);
    return {count:row?1:0};
  });
  t.mock.method(db.adminSession,'create',async({data})=>{
    const session={...data,lastSeenAt:new Date(),id:String(sessions.length)};
    sessions.push(session);return session;
  });
  t.mock.method(db.adminSession,'findFirst',async({where})=>{
    const row=sessions[where.id];
    return row?.lastSeenAt>where.lastSeenAt.gt?row:null;
  });
  const touch=t.mock.method(db.adminSession,'updateMany',async()=>({count:1}));
  const route=path=>auth.stack.find(layer=>layer.route?.path===path).route.stack.at(-1).handle;
  const request=body=>({body,cookies,get:()=>'',ip:'127.0.0.1'});
  const response=()=>({locals:{},cookie(name,value){cookies[name]=value},clearCookie(){},json(data){this.data=data},status(n){this.code=n;return this},end(){}});
  const login=async body=>{const res=response();await route('/login')(request(body),res);return res};
  const credentials={email:user.email,password:'correct password',keepSignedIn:true};
  delivered=false;
  assert.equal((await login(credentials)).code,503);
  delivered=true;
  const first=await login(credentials);
  assert.equal(first.code,202);
  assert.equal(first.data.method,'email');
  assert.equal(sessions.length,0);
  const code=messages.at(-1).text.match(/\b\d{6}\b/)[0];
  const second={challenge:first.data.challenge,code};
  assert.match(claims.at(-1).tokenHash,/^login:/);
  assert.notEqual(loginCodeHash('other',code),claims.at(-1).tokenHash);
  assert.equal((await login(second)).data.user.id,user.id);
  assert.equal(messages.at(-1).subject,'New CMS sign-in');
  const token=jwt.decode(cookies.mh_admin_session);
  assert.equal(token.exp-token.iat,7*86400);
  assert.equal((await login(second)).code,401);
  assert.equal((await login(credentials)).data.user.id,user.id);
  assert.equal(messages.length,3);
  const res=response();
  await requireAuth(request({}),res,()=>{});
  assert.ok(res.locals.user);
  assert.equal(touch.mock.callCount(),0);
  await route('/activity')(request({}),res);
  assert.equal(touch.mock.callCount(),1);
  sessions.at(-1).lastSeenAt=new Date(Date.now()-IDLE_MS);
  await requireAuth(request({}),res,()=>assert.fail('idle request passed'));
  assert.equal(res.code,401);
  let passed=false;
  await requireRestorePassword(request({currentPassword:'incorrect password'}),res,()=>assert.fail());
  assert.equal(res.code,403);
  const restore=request({currentPassword:credentials.password,backup:{}});
  await requireRestorePassword(restore,res,()=>{passed=true});
  assert.ok(passed);
  assert.deepEqual(restore.body,{backup:{}});
  user.twoFactorEnabledAt=new Date();
  user.recoveryCodeHashes=[recoveryHash('123456-ABCDEF')];
  const mfa=await login(credentials);
  assert.equal(mfa.data.method,'authenticator');
  assert.equal((await login({challenge:mfa.data.challenge,code:'123456-ABCDEF'})).data.user.id,user.id);
});

test('session parsing rejects an unexpected role and algorithm',()=>{
  process.env.JWT_SECRET='phase-two-test-secret-with-sufficient-entropy';
  const role=jwt.sign({sub:'owner',role:'ROOT'},process.env.JWT_SECRET,{algorithm:'HS256'});
  const none=jwt.sign({sub:'owner',role:'ADMIN'},'',{algorithm:'none'});
  assert.equal(readSession({cookies:{mh_admin_session:role}}),null);
  assert.equal(readSession({cookies:{mh_admin_session:none}}),null);
});

test('versioned sessions expire when an account is disabled or changed',()=>{
  const payload={iat:1,ver:1000};
  assert.equal(sessionMatchesAccount(payload,{active:true,updatedAt:new Date(1000)}),true);
  assert.equal(sessionMatchesAccount(payload,{active:true,updatedAt:new Date(1001)}),false);
  assert.equal(sessionMatchesAccount(payload,{active:false,updatedAt:new Date(1000)}),false);
});

test('legacy sessions expire after a later account change',()=>{
  const payload={iat:100};
  assert.equal(sessionMatchesAccount(payload,{active:true,updatedAt:new Date(100999)}),true);
  assert.equal(sessionMatchesAccount(payload,{active:true,updatedAt:new Date(101000)}),false);
});

test('incident messages remove credentials and email addresses before persistence or delivery',()=>{
  const message=sanitizeIncidentMessage('Login failed email=owner@example.com password=hunter2 Authorization: Bearer abc.def token=xyz');
  assert.doesNotMatch(message,/owner@example|hunter2|abc\.def|xyz/);
  assert.match(message,/redacted/i);
  assert.doesNotMatch(JSON.stringify(redact({detail:'owner@example.com token=xyz'})),/owner@example|xyz/);
});
