import {readFileSync} from 'node:fs';
import {clearSession,IDLE_MS} from '../dist/src/lib/auth.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {productionRuntime,validateEnvironment} from '../dist/src/lib/env.js';
import {allowedOrigins} from '../dist/src/lib/origin.js';
import {clearReviewSession} from '../dist/src/lib/review-access.js';

test('a production deployment cannot opt out through NODE_ENV', t=>{
  const original=process.env;
  t.after(()=>{process.env=original});
  process.env={NODE_ENV:'development',VERCEL_ENV:'production',APP_ORIGIN:'https://example.org',DATABASE_URL:'fixture'};
  assert.equal(productionRuntime(),true);
  assert.throws(validateEnvironment,/JWT_SECRET/);
  process.env.JWT_SECRET='x'.repeat(40);
  assert.throws(validateEnvironment,/BLOB_READ_WRITE_TOKEN/);
  process.env.BLOB_READ_WRITE_TOKEN='fixture';
  assert.doesNotThrow(validateEnvironment);
  assert.deepEqual([...allowedOrigins()],['https://example.org']);
  let cookie;
  clearReviewSession({clearCookie:(_,options)=>{cookie=options}});
  assert.equal(cookie.secure,true);
  assert.equal(cookie.httpOnly,true);
  clearSession({clearCookie:(_,options)=>{cookie=options}});
  assert.equal(cookie.secure,true);
  assert.equal(cookie.sameSite,'strict');
  assert.equal(cookie.httpOnly,true);
  assert.equal(IDLE_MS,30*60_000);
  assert.equal(productionRuntime({NODE_ENV:'production'}),true);
  assert.equal(productionRuntime({NODE_ENV:'development'}),false);
});

test('production build installs PDF reader assets and TypeScript tooling',()=>{
  const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
  assert.equal(config.installCommand,'npm ci --include=dev');
});
