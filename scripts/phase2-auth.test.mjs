import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import {readSession,sessionMatchesAccount,setSession} from '../dist/src/lib/auth.js';
import {sanitizeIncidentMessage,redact} from '../dist/src/lib/monitoring.js';
import {db,applicationDatabaseUrl} from '../dist/src/lib/db.js';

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
  assert.equal(options.httpOnly,true);assert.equal(options.sameSite,'strict');assert.equal(options.priority,'high');
  const payload=jwt.verify(token,process.env.JWT_SECRET,{algorithms:['HS256']});
  assert.equal(payload.sid,'session-fixture');assert.equal(payload.ver,updatedAt.getTime());assert.equal(payload.role,'ADMIN');
  assert.equal(readSession({cookies:{mh_admin_session:token}}).sub,'owner');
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
