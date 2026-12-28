import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');

test('admin access security has durable lock, MFA, recovery and revocable session contracts',async()=>{
  const [schema,route,auth,migration]=await Promise.all([read('prisma/schema.prisma'),read('src/routes/auth.ts'),read('src/lib/auth.ts'),read('prisma/migrations/0033_admin_access_security/migration.sql')]);
  assert.match(schema,/model AdminSession/);
  assert.match(schema,/twoFactorSecret\s+String\?/);
  assert.match(migration,/CREATE TABLE "AdminSession"/);
  assert.match(route,/failedLoginCount/);
  assert.match(route,/two-factor\/confirm/);
  assert.match(route,/sessions\/:id/);
  assert.match(auth,/sid:session\.id/);
  assert.match(auth,/typeof value\.role!==['"]string['"]/);
  assert.match(auth,/revokedAt:null/);
});

test('CMS exposes accessible login verification and Account security controls',async()=>{
  const [html,login,center,style]=await Promise.all([read('portfolio/admin.html'),read('portfolio/admin-auth.js'),read('portfolio/admin-security-center.js'),read('portfolio/admin-security-center.css')]);
  assert.match(html,/admin-security-center\.js\?v=20261228-1/);
  assert.match(login,/autocomplete="one-time-code"/);
  assert.match(center,/SET UP 2FA/);
  assert.match(center,/REVOKE OTHERS/);
  assert.match(center,/SAVE OFFLINE/);
  assert.match(style,/@media\(max-width:620px\)/);
});

test('Account password requirements match the recovery policy',async()=>{
  const [markup,ui]=await Promise.all([read('portfolio/admin.html'),read('portfolio/admin.js')]);
  assert.match(markup,/Use 12–128 characters/);
  assert.match(ui,/newPass.length<12/);
});
