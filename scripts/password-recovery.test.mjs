import test from 'node:test';
import assert from 'node:assert/strict';
import {newResetToken,passwordResetUrl,resetTokenHash} from '../dist/src/lib/password-reset.js';

test('recovery links stay on the configured origin and keep secrets out of HTTP URLs',()=>{
  process.env.APP_ORIGIN='https://example.test';
  const token=newResetToken();
  assert.notEqual(newResetToken(),token);
  assert.match(resetTokenHash(token),/^[a-f0-9]{64}$/);
  assert.throws(()=>passwordResetUrl('//other.example',token));
  const url=new URL(passwordResetUrl('/private-workspace',token));
  assert.equal(url.origin,'https://example.test');
  assert.equal(url.search,'');
  assert.equal(url.hash,'#reset='+token);
});

test('recovery email uses private path, escapes CMS name and sends to the matched user only', async t=>{
  const {sendPasswordResetEmail}=await import('../dist/src/lib/password-reset.js');
  process.env.RESEND_API_KEY='fixture';process.env.RESEND_FROM_EMAIL='sender@example.test';
  const token=newResetToken();
  let mail;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    mail=JSON.parse(opts.body);
    return Response.json({id:'test'});
  });
  assert.equal((await sendPasswordResetEmail({email:'test@example.test',siteName:'<studio>',adminPath:'/studio-entry',token})).sent,true);
  assert.deepEqual(mail.to,['test@example.test']);
  assert.ok(mail.text.includes('/studio-entry#reset='+token));
  assert.ok(!mail.html.includes('<studio>'));
});
